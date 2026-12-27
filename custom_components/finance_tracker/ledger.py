"""Finance Tracker 2.0: independent household cash ledger.

All monetary amounts are signed integer cents; transfer pairs are atomic.
"""
from __future__ import annotations
from contextlib import contextmanager

import sqlite3
from datetime import date, datetime, timezone
from pathlib import Path
from uuid import uuid4
from homeassistant.exceptions import HomeAssistantError
from .finance_v3 import SCHEMA_V3
from .const import LEDGER_READS
from .booking_guard import check_expected, intent_key, receipt, signature

SCHEMA = '''
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS ft_accounts(id TEXT PRIMARY KEY,name TEXT NOT NULL,kind TEXT NOT NULL,opening_cents INTEGER NOT NULL,opening_date TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ft_categories(id TEXT PRIMARY KEY,name TEXT NOT NULL,kind TEXT NOT NULL,UNIQUE(name,kind));
CREATE TABLE IF NOT EXISTS ft_transactions(id TEXT PRIMARY KEY,booked TEXT NOT NULL,account_id TEXT NOT NULL,category_id TEXT,kind TEXT NOT NULL,amount_cents INTEGER NOT NULL,description TEXT NOT NULL,transfer_id TEXT,created TEXT NOT NULL,voided INTEGER NOT NULL DEFAULT 0,FOREIGN KEY(account_id) REFERENCES ft_accounts(id),FOREIGN KEY(category_id) REFERENCES ft_categories(id));
CREATE TABLE IF NOT EXISTS ft_transaction_creators(transaction_id TEXT PRIMARY KEY REFERENCES ft_transactions(id) ON DELETE CASCADE,user_id TEXT,display_name TEXT,automatic INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_ft_transactions_date ON ft_transactions(booked);
CREATE INDEX IF NOT EXISTS idx_ft_transactions_account ON ft_transactions(account_id);
CREATE TABLE IF NOT EXISTS ft_closings(month TEXT NOT NULL,account_id TEXT NOT NULL,actual_cents INTEGER NOT NULL,calculated_cents INTEGER NOT NULL,closed TEXT NOT NULL,PRIMARY KEY(month,account_id),FOREIGN KEY(account_id) REFERENCES ft_accounts(id));
CREATE TABLE IF NOT EXISTS ft_audit(id TEXT PRIMARY KEY,at TEXT NOT NULL,action TEXT NOT NULL,payload TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ft_recurring(id TEXT PRIMARY KEY,name TEXT NOT NULL,account_id TEXT NOT NULL,category_id TEXT,kind TEXT NOT NULL,amount_cents INTEGER NOT NULL,description TEXT NOT NULL,day_of_month INTEGER NOT NULL,start_month TEXT NOT NULL,end_month TEXT,active INTEGER NOT NULL DEFAULT 1,created TEXT NOT NULL,FOREIGN KEY(account_id) REFERENCES ft_accounts(id));
CREATE TABLE IF NOT EXISTS ft_recurring_runs(template_id TEXT NOT NULL,month TEXT NOT NULL,transaction_id TEXT NOT NULL,PRIMARY KEY(template_id,month),FOREIGN KEY(template_id) REFERENCES ft_recurring(id),FOREIGN KEY(transaction_id) REFERENCES ft_transactions(id));
CREATE TABLE IF NOT EXISTS ft_budgets(month TEXT NOT NULL,category_id TEXT NOT NULL,amount_cents INTEGER NOT NULL CHECK(amount_cents>=0),PRIMARY KEY(month,category_id),FOREIGN KEY(category_id) REFERENCES ft_categories(id));
'''


def now():
    return datetime.now(timezone.utc).isoformat()


def validate_day(value):
    try:
        return date.fromisoformat(str(value)).isoformat()
    except ValueError as exc:
        raise HomeAssistantError('Ungültiges Datum (JJJJ-MM-TT)') from exc


def validate_month(value):
    value = str(value)
    if len(value) != 7 or value[4] != '-':
        raise HomeAssistantError('Ungültiger Monat')
    try:
        date.fromisoformat(value + '-01')
    except ValueError as exc:
        raise HomeAssistantError('Ungültiger Monat') from exc
    return value


from .closing_balance import balance, differences

class Ledger:
    def __init__(self, hass, actor=None, *, read_only=False):
        self.actor = actor
        self.read_only = read_only
        self.hass = hass
        self.path = Path(hass.config.path('finance/household_v2.db'))

    def _db(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        db = sqlite3.connect(self.path)
        db.row_factory = sqlite3.Row
        db.execute('PRAGMA busy_timeout=5000')
        db.executescript(SCHEMA)
        db.executescript(SCHEMA_V3)
        db.execute('CREATE TABLE IF NOT EXISTS ft_category_archive(id TEXT PRIMARY KEY)')
        db.execute('CREATE TABLE IF NOT EXISTS ft_amount_expressions(transaction_id TEXT PRIMARY KEY,expression TEXT NOT NULL,FOREIGN KEY(transaction_id) REFERENCES ft_transactions(id))')
        # V2.3: retain every recurring execution, including voided transactions.
        # Existing UNIQUE(template_id,month) must be removed without losing rows.
        cols = [r['name'] for r in db.execute('PRAGMA table_info(ft_recurring_runs)')]
        if 'id' not in cols:
            with db:
                db.execute('BEGIN IMMEDIATE')
                db.execute('ALTER TABLE ft_recurring_runs RENAME TO ft_recurring_runs_legacy')
                db.execute('CREATE TABLE ft_recurring_runs(id TEXT PRIMARY KEY,template_id TEXT NOT NULL,month TEXT NOT NULL,transaction_id TEXT NOT NULL UNIQUE,FOREIGN KEY(template_id) REFERENCES ft_recurring(id),FOREIGN KEY(transaction_id) REFERENCES ft_transactions(id))')
                for row in db.execute('SELECT template_id,month,transaction_id FROM ft_recurring_runs_legacy').fetchall():
                    db.execute('INSERT INTO ft_recurring_runs VALUES(?,?,?,?)',(uuid4().hex,row['template_id'],row['month'],row['transaction_id']))
                db.execute('DROP TABLE ft_recurring_runs_legacy')
        db.execute('CREATE INDEX IF NOT EXISTS idx_ft_recurring_runs_month ON ft_recurring_runs(template_id,month)')
        cols_closing={r['name'] for r in db.execute('PRAGMA table_info(ft_closings)')}
        if 'tolerance_cents' not in cols_closing: db.execute('ALTER TABLE ft_closings ADD COLUMN tolerance_cents INTEGER NOT NULL DEFAULT 0')
        if 'difference_cents' not in cols_closing: db.execute('ALTER TABLE ft_closings ADD COLUMN difference_cents INTEGER NOT NULL DEFAULT 0')
        db.execute('CREATE TABLE IF NOT EXISTS ft_closing_drafts(month TEXT,account_id TEXT,actual_cents INTEGER NOT NULL,PRIMARY KEY(month,account_id))')
        db.execute('CREATE TABLE IF NOT EXISTS ft_closing_history(id TEXT PRIMARY KEY,month TEXT,created TEXT,actor TEXT,action TEXT,payload TEXT)')
        db.commit()
        return db

    def _attach_expressions(self, db, transactions):
        ids=[t['id'] for t in transactions if t.get('id')]
        if not ids:return
        for start in range(0,len(ids),500):
            batch=ids[start:start+500]
            rows=db.execute('SELECT transaction_id,expression FROM ft_amount_expressions WHERE transaction_id IN ('+','.join('?' for _ in batch)+')',batch).fetchall()
            lookup={r['transaction_id']:r['expression'] for r in rows}
            for t in transactions:
                if t.get('id') in lookup:t['amount_expression']=lookup[t['id']]

    def _save_expression(self,db,ident,data,amount):
        expression=str(data.get('amount_expression') or '').strip()
        if not expression:return
        import ast
        from decimal import Decimal, ROUND_HALF_UP, InvalidOperation
        if len(expression)>160:raise HomeAssistantError('Berechnung zu lang')
        import re
        # A dot is a grouping separator in explicit German decimal tokens.
        def number(match):
            raw = match.group()
            if ',' in raw and '.' in raw:
                if not re.fullmatch(r'\d{1,3}(?:\.\d{3})+,\d+',raw):
                    raise HomeAssistantError('Ungültige Tausendergruppierung')
                raw=raw.replace('.','')
            return raw.replace(',','.')
        expr=re.sub(r'[0-9.,]+',number,expression.replace(':','/'))
        try:
            node=ast.parse(expr,mode='eval')
            def calc(n,depth=0):
                if depth>25:raise ValueError()
                if isinstance(n,ast.Expression):return calc(n.body,depth+1)
                if isinstance(n,ast.Constant) and type(n.value) in (int,float):return Decimal(ast.get_source_segment(expr,n))
                if isinstance(n,ast.UnaryOp) and isinstance(n.op,(ast.UAdd,ast.USub)):
                    v=calc(n.operand,depth+1);return -v if isinstance(n.op,ast.USub) else v
                if isinstance(n,ast.BinOp) and isinstance(n.op,(ast.Add,ast.Sub,ast.Mult,ast.Div)):
                    a,b=calc(n.left,depth+1),calc(n.right,depth+1)
                    if isinstance(n.op,ast.Add):return a+b
                    if isinstance(n.op,ast.Sub):return a-b
                    if isinstance(n.op,ast.Mult):return a*b
                    return a/b
                raise ValueError()
            result=calc(node)
            computed=int((abs(result)*100).quantize(Decimal('1'),rounding=ROUND_HALF_UP))
            if computed!=amount:raise ValueError()
        except (ValueError,SyntaxError,InvalidOperation,ArithmeticError,OverflowError) as exc:
            raise HomeAssistantError('Betragsgleichung ist ungültig oder stimmt nicht mit dem Buchungsbetrag überein') from exc
        db.execute('INSERT OR REPLACE INTO ft_amount_expressions(transaction_id,expression) VALUES(?,?)',(ident,expression))

    def record_creator(self, db, transaction_id):
        if self.actor:
            db.execute('INSERT INTO ft_transaction_creators VALUES(?,?,?,?)',
                       (transaction_id, self.actor.get('id'), self.actor.get('name'), int(bool(self.actor.get('automatic')))))

    @staticmethod
    def actor_label(actor, names):
        if not actor:
            return None
        if actor.get('automatic'):
            return 'Automatisch erfasst'
        return names.get(actor.get('id')) or actor.get('name') or None

    def _audit(self, db, action, payload, *, event_id=None):
        import json
        if self.actor:
            payload = {**payload, "actor": self.actor}
        db.execute('INSERT INTO ft_audit VALUES(?,?,?,?)',(event_id or uuid4().hex,now(),action,json.dumps(payload,ensure_ascii=False)))

    def _ensure_open(self, db, booked, account_ids):
        for aid in account_ids:
            if db.execute('SELECT 1 FROM ft_closings WHERE month=? AND account_id=?',
                          (booked[:7],aid)).fetchone():
                raise HomeAssistantError('Konto für diesen Monat bestätigt. Bitte zuerst den Monatsabschluss aufheben.')

    def audit_booking(self, db, op, data, payload, result):
        key = intent_key(self.actor, data)
        if key:
            payload = dict(payload, request_digest=signature(op, data), receipt=result)
        self._audit(db, op, payload, event_id=key)

    def _record_booking(self, db, op, data, payload, result):
        self.audit_booking(db, op, data, payload, result)
        if data.get('new_plan_position'):
            ident = result.get('from_transaction_id') or result['id']
            kind = payload['kind']
            self._edit_plan_allocations(db, ident, payload['booked'], kind, kind,
                                        abs(payload['amount_cents']), 'Neubuchung', data, creating=True)
        return result

    def _account(self, db, account_id):
        row = db.execute('SELECT * FROM ft_accounts WHERE id=? AND active=1',(account_id,)).fetchone()
        if row is None:
            raise HomeAssistantError('Konto nicht gefunden oder inaktiv')
        return row

    def _balance(self, db, account, through=None):
        return balance(db,account,through)

    @contextmanager
    def _operation(self, op, data):
        import json
        db=self._db()
        try:
            with db:
                mutations={'add_transaction','transfer','edit_transaction','edit_transfer','void_transaction','post_recurring','close_month','save_closing_group','confirm_closing','reopen_closing','interest_confirm'}
                track=op in mutations
                db.execute('BEGIN' if op in LEDGER_READS else 'BEGIN IMMEDIATE')
                before=differences(db) if track else {}
                audit_before=db.execute('SELECT COALESCE(MAX(rowid),0) FROM ft_audit').fetchone()[0] if track else 0
                yield db
                if track:
                    after=differences(db)
                    events=[dict(r) for r in db.execute('SELECT * FROM ft_audit WHERE rowid>?',(audit_before,))]
                    for key,new in after.items():
                        old=before.get(key)
                        if old != new:
                            db.execute('UPDATE ft_closings SET calculated_cents=?,difference_cents=? WHERE month=? AND account_id=?',(new['calculated'],new['actual']-new['calculated'],*key))
                        if old is not None and (old!=new or any(key[0] in str(e) and key[1] in str(e) for e in events)):
                            db.execute('INSERT INTO ft_closing_history VALUES(?,?,?,?,?,?)',(uuid4().hex,key[0],now(),data.get('_actor',''),'closing_reference_changed' if op=='reopen_closing' else ('close_month' if op=='save_closing_group' else op),json.dumps({'account_id':key[1],'before':old,'after':new,'events':events},ensure_ascii=False)))
                        elif old is None:
                            db.execute('INSERT INTO ft_closing_history VALUES(?,?,?,?,?,?)',(uuid4().hex,key[0],now(),data.get('_actor',''), 'initial_close',json.dumps({'account_id':key[1],'before':new,'after':new,'events':events},ensure_ascii=False)))
        finally:
            db.close()

    def _transaction(self, db, transaction_id):
        row = db.execute('SELECT * FROM ft_transactions WHERE id=? AND voided=0', (transaction_id,)).fetchone()
        if row is None:
            raise HomeAssistantError('Buchung nicht gefunden oder bereits storniert')
        return row

    def _validate_category(self, db, category_id, kind, existing=None):
        if category_id:
            if category_id != existing and db.execute('SELECT 1 FROM ft_category_archive WHERE id=?',(category_id,)).fetchone():raise HomeAssistantError('Kategorie ist archiviert')
            category = db.execute('SELECT kind FROM ft_categories WHERE id=?', (category_id,)).fetchone()
            if category is None or category['kind'] != kind:
                raise HomeAssistantError('Kategorie passt nicht zur Buchung')

    def _edit_plan_allocations(self, db, ident, booked, kind, original_kind, amount, reason, data, *, creating=False):
        from .plan_actual import SCHEMA as LINK_SCHEMA, position_in_snapshot
        if not db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ft4_plan_actual_links'").fetchone():
            if not data.get('new_plan_position'): return
            # Do not use executescript: it would commit the enclosing edit transaction.
            for statement in LINK_SCHEMA.split(';'):
                if statement.strip(): db.execute(statement)
        if 'allocations' in data:
            old_links = {r['id']: dict(r) for r in db.execute('SELECT * FROM ft4_plan_actual_links WHERE transaction_id=?',(ident,))}
            changes = data['allocations']
            if not isinstance(changes, list) or any(not isinstance(x,dict) for x in changes):
                raise HomeAssistantError('Ungültige Zuordnungen')
            if len(changes)!=len(old_links) or {x.get('id') for x in changes}!=set(old_links):
                raise HomeAssistantError('Zuordnungen wurden zwischenzeitlich geändert. Bitte aktualisieren.')
            for x in changes:
                old = old_links[x['id']]
                n = x.get('amount_cents')
                if type(n) is not int or n<0 or x.get('previous_cents')!=old['amount_cents']:
                    raise HomeAssistantError('Ungültige oder zwischenzeitlich geänderte Zuordnung')
                if n and (old['month']!=booked[:7] or kind!=original_kind):
                    raise HomeAssistantError('Bei Monats- oder Artwechsel Zuordnungen entfernen.')
                if n!=old['amount_cents']:
                    if n: db.execute('UPDATE ft4_plan_actual_links SET amount_cents=? WHERE id=?',(n,old['id']))
                    else: db.execute('DELETE FROM ft4_plan_actual_links WHERE id=?',(old['id'],))
                    self._audit(db,'plan_actual_edit' if n else 'plan_actual_remove',{'month':old['month'],'position_id':old['position_id'],'transaction_id':ident,'link_id':old['id'],'amount_cents':n,'before_cents':old['amount_cents'],'reason':reason})
        pid = str(data.get('new_plan_position') or '')
        if pid:
            if creating and not db.execute(
                "SELECT 1 FROM ft3_plan_months WHERE month=? AND status='released'", (booked[:7],)
            ).fetchone():
                raise HomeAssistantError('Plan nicht mehr freigegeben. Bitte Buchung und Planbezug prüfen.')
            position = position_in_snapshot(db, booked[:7], pid)
            if not position or position['kind'] != ('saving_transfer' if kind=='transfer' else kind):
                raise HomeAssistantError('Planposition passt nicht zu Monat oder Buchungsart')
            n = data.get('new_plan_amount_cents')
            if type(n) is not int or n<=0: raise HomeAssistantError('Ungültiger Zuordnungsbetrag')
            if db.execute('SELECT 1 FROM ft4_plan_actual_links WHERE month=? AND position_id=? AND transaction_id=?',(booked[:7],pid,ident)).fetchone():
                raise HomeAssistantError('Planposition bereits zugeordnet')
            link_id=uuid4().hex
            db.execute('INSERT INTO ft4_plan_actual_links VALUES(?,?,?,?,?,?)',(link_id,booked[:7],pid,ident,n,now()))
            self._audit(db,'plan_actual_assign',{'month':booked[:7],'position_id':pid,'transaction_id':ident,'link_id':link_id,'amount_cents':n,'reason':reason,'origin':'booking_create' if creating else 'booking_edit'})
        links=db.execute('SELECT month,amount_cents FROM ft4_plan_actual_links WHERE transaction_id=?',(ident,)).fetchall()
        if any(r['month']!=booked[:7] for r in links) or (kind!=original_kind and links and not pid):
            raise HomeAssistantError('Bei Monats- oder Artwechsel bisherige Zuordnungen entfernen.')
        if sum(r['amount_cents'] for r in links)>amount:
            raise HomeAssistantError('Zuordnungssumme überschreitet den Buchungsbetrag.')

    def execute(self, op, data):
        if self.read_only and op not in LEDGER_READS:
            raise HomeAssistantError('Schreibberechtigung erforderlich.')
        with self._operation(op,data) as db:
            if op == 'booking_receipt':
                return {'receipt': receipt(db, intent_key(self.actor, data))}
            if op in ('add_transaction','transfer') and 'request_id' in data:
                saved = receipt(db, intent_key(self.actor, data), op, data)
                if saved:
                    return saved
            if op == 'overview':
                accounts = [dict(r) for r in db.execute('SELECT * FROM ft_accounts ORDER BY name')]
                for a in accounts:
                    a['balance_cents'] = self._balance(db,a)
                categories = [dict(r) for r in db.execute('SELECT c.*, EXISTS(SELECT 1 FROM ft_category_archive a WHERE a.id=c.id) AS archived FROM ft_categories c ORDER BY kind,name')]
                # Same group identifiers as finance_planning.category_trends.
                if db.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name IN ('ft3_category_hierarchy','ft3_category_groups')").fetchone()[0] == 2:
                    groups = {r[0]: (r[1], r[2]) for r in db.execute(
                        'SELECT h.category_id,g.id,g.name FROM ft3_category_hierarchy h JOIN ft3_category_groups g ON g.id=h.group_id')}
                    for category in categories:
                        if category['id'] in groups:
                            category['filter_group_id'], category['filter_group_name'] = groups[category['id']]
                month = validate_month(data.get('month') or date.today().strftime('%Y-%m'))
                first = date.fromisoformat(month + '-01')
                from datetime import timedelta
                previous = (first - timedelta(days=1)).strftime('%Y-%m')
                today = date.today().isoformat()
                cutoff = today if month == today[:7] else month + '-31'
                import calendar
                cutoff_label = today if month == today[:7] else month + '-' + str(calendar.monthrange(first.year,first.month)[1])
                for a in accounts:
                    a['month_start_cents'] = self._balance(db, a, previous + '-31') if a['opening_date'] < month + '-01' else 0
                    a['month_end_cents'] = self._balance(db, a, cutoff) if a['opening_date'] <= cutoff else 0
                transactions = [dict(r) for r in db.execute('''SELECT t.*,a.name AS account_name,c.name AS category_name FROM ft_transactions t JOIN ft_accounts a ON a.id=t.account_id LEFT JOIN ft_categories c ON c.id=t.category_id WHERE t.booked LIKE ? AND t.voided=0 ORDER BY t.booked DESC,t.created DESC''',(month+'%',))]
                creators = {r['transaction_id']: dict(r) for r in db.execute(
                    'SELECT c.* FROM ft_transaction_creators c JOIN ft_transactions t ON t.id=c.transaction_id WHERE t.booked LIKE ?', (month+'%',))}
                if db.execute("SELECT 1 FROM sqlite_master WHERE name='ft_interest_credits'").fetchone():
                    details = {r['transaction_id']: dict(r) for r in db.execute(
                        'SELECT i.* FROM ft_interest_credits i JOIN ft_transactions t ON t.id=i.transaction_id '
                        'WHERE t.booked LIKE ? AND t.voided=0', (month+'%',))}
                    for tx in transactions:
                        if tx['id'] in details:
                            tx['interest'] = details[tx['id']]
                for tx in transactions:
                    creator = creators.get(tx['id'])
                    if creator:
                        tx['creator_name'] = self.actor_label({'id':creator['user_id'],'name':creator['display_name'],'automatic':creator['automatic']}, data.get('_actor_names', {}))
                # Account view requires both signed legs; category overview retains the
                # historical single logical transfer representation.
                if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ft4_plan_actual_links'").fetchone():
                    by_tx = {}
                    for link in db.execute('SELECT l.* FROM ft4_plan_actual_links l JOIN ft_transactions t ON t.id=l.transaction_id WHERE t.booked LIKE ?', (month+'%',)):
                        by_tx.setdefault(link['transaction_id'], []).append(dict(link))
                    for tx in transactions:
                        tx['allocations'] = by_tx.get(tx['id'], [])
                account_transactions = [dict(tx) for tx in transactions]
                transfer_pairs = {}
                for tx in account_transactions:
                    if tx['kind'] == 'transfer' and tx['transfer_id']:
                        transfer_pairs.setdefault(tx['transfer_id'], []).append(tx)
                for pair in transfer_pairs.values():
                    if len(pair) != 2 or sum(t['amount_cents'] for t in pair) != 0:
                        continue
                    outgoing = next(t for t in pair if t['amount_cents'] < 0)
                    incoming = next(t for t in pair if t['amount_cents'] > 0)
                    for leg in pair:
                        leg.update(from_id=outgoing['account_id'], to_id=incoming['account_id'],
                                   from_name=outgoing['account_name'], to_name=incoming['account_name'])
                # One visual record for each atomic transfer pair. Ledger rows remain intact.
                transfers={}
                combined=[]
                for tx in transactions:
                    if tx['kind']!='transfer':
                        combined.append(tx)
                        continue
                    pair=transfers.setdefault(tx['transfer_id'],[])
                    pair.append(tx)
                for pair in transfers.values():
                    if len(pair)!=2 or sum(t['amount_cents'] for t in pair)!=0:
                        # Corrupt/partial transfers remain visible rather than disappearing.
                        combined.extend(pair)
                        continue
                    outgoing=next(t for t in pair if t['amount_cents']<0)
                    incoming=next(t for t in pair if t['amount_cents']>0)
                    displayed=dict(outgoing)
                    displayed.update(from_id=outgoing['account_id'],to_id=incoming['account_id'],
                                     from_name=outgoing['account_name'],to_name=incoming['account_name'],
                                     amount_cents=abs(outgoing['amount_cents']))
                    combined.append(displayed)
                transactions=sorted(combined,key=lambda t:(t['booked'],t['created']),reverse=True)
                self._attach_expressions(db, transactions)
                income = sum(t['amount_cents'] for t in transactions if t['kind']=='income')
                expense = -sum(t['amount_cents'] for t in transactions if t['kind']=='expense')
                closings = [dict(r) for r in db.execute('SELECT * FROM ft_closings WHERE month=?',(month,))]
                closing_drafts = [dict(r) for r in db.execute('SELECT account_id,actual_cents FROM ft_closing_drafts WHERE month=? AND actual_cents IS NOT NULL',(month,))]
                locked_accounts = [row['account_id'] for row in closings]
                recurring = [dict(r) for r in db.execute('SELECT * FROM ft_recurring ORDER BY name')]
                audit_count = db.execute('SELECT COUNT(*) AS n FROM ft_audit').fetchone()['n']
                return {'booking_revision':2,'recurring':recurring,'audit_count':audit_count,'accounts':accounts,'categories':categories,'transactions':transactions,'account_transactions':account_transactions,'closings':closings,'closing_drafts':closing_drafts,'month':month,'income_cents':income,'expense_cents':expense,'total_cents':sum(a['balance_cents'] for a in accounts),'balance_cutoff':cutoff,'balance_cutoff_label':cutoff_label,'balance_future':month>today[:7],'transactions_truncated':False,'locked_accounts':locked_accounts}
            if op == 'audit_log':
                limit = min(max(int(data.get('limit',300)),1),500)
                month_raw=data.get('month')
                month=validate_month(month_raw) if month_raw else None
                import json
                scope=str(data.get('scope') or '')
                if scope=='booking_changes':
                    account_names={r['id']:r['name'] for r in db.execute('SELECT id,name FROM ft_accounts')}
                    category_names={r['id']:r['name'] for r in db.execute('SELECT id,name FROM ft_categories')}
                    kind_names={'expense':'Ausgabe','income':'Einnahme','transfer':'Umbuchung'}
                    def account_name(ident):
                        return account_names.get(ident) if ident else 'Ohne Konto'
                    def category_name(ident):
                        return category_names.get(ident) if ident else 'Ohne Kategorie'
                    def position_name(ident,month_hint=None):
                        ident=str(ident or '')
                        if not ident:return 'Ohne Planbezug'
                        if ident.startswith('tpl:'):
                            row=db.execute('SELECT name FROM ft3_templates WHERE id=?',(ident[4:],)).fetchone() if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ft3_templates'").fetchone() else None
                        else:
                            row=db.execute('SELECT name FROM ft3_positions WHERE id=?',(ident,)).fetchone() if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ft3_positions'").fetchone() else None
                        return row['name'] if row else ident
                    def tx_row(ident):
                        if not ident:return None
                        row=db.execute('SELECT * FROM ft_transactions WHERE id=?',(str(ident),)).fetchone()
                        return dict(row) if row else None
                    def event_month_match(action,payload):
                        if not month:return True
                        candidates=set()
                        if action=='edit_transaction':
                            for obj in (payload.get('before') or {},payload.get('after') or {}):
                                booked=obj.get('booked') if isinstance(obj,dict) else None
                                if isinstance(booked,str) and len(booked)>=7:candidates.add(booked[:7])
                        elif action=='edit_transfer':
                            before=payload.get('before') or []
                            for obj in before if isinstance(before,list) else []:
                                booked=obj.get('booked') if isinstance(obj,dict) else None
                                if isinstance(booked,str) and len(booked)>=7:candidates.add(booked[:7])
                            booked=(payload.get('after') or {}).get('booked') if isinstance(payload.get('after'),dict) else None
                            if isinstance(booked,str) and len(booked)>=7:candidates.add(booked[:7])
                        elif action=='void_transaction':
                            for obj in payload.get('before') or []:
                                booked=obj.get('booked') if isinstance(obj,dict) else None
                                if isinstance(booked,str) and len(booked)>=7:candidates.add(booked[:7])
                        elif action.startswith('plan_actual_'):
                            m=payload.get('month')
                            if isinstance(m,str):candidates.add(m[:7])
                        return month in candidates
                    def initial_plan_assignment(row,payload):
                        if payload.get('origin')=='booking_create':return True
                        tx=tx_row(payload.get('transaction_id'))
                        if not tx or not tx.get('created') or not row.get('at'):return False
                        try:
                            return abs((datetime.fromisoformat(row['at'])-datetime.fromisoformat(tx['created'])).total_seconds())<=30
                        except (TypeError,ValueError):
                            return False
                    events=[]
                    def add_change(row,change_type,label,subject,before_text='',after_text='',reason='',booked=None,amount_cents=None,transaction_id=None,payload=None):
                        snapshot = payload or {}
                        account_ids = set()
                        for side in ('before', 'after'):
                            values = snapshot.get(side) or []
                            for item in values if isinstance(values, list) else [values]:
                                if isinstance(item, dict):
                                    account_ids.update(str(item[k]) for k in ('account_id', 'from_id', 'to_id') if item.get(k))
                        if not account_ids:
                            tx = tx_row(transaction_id)
                            if tx:
                                if tx.get('transfer_id'):
                                    account_ids.update(str(a['account_id']) for a in db.execute('SELECT account_id FROM ft_transactions WHERE transfer_id=?', (tx['transfer_id'],)))
                                elif tx.get('account_id'):
                                    account_ids.add(str(tx['account_id']))
                        events.append({'account_ids':sorted(account_ids),'id':f"{row['id']}:{change_type}:{len(events)}",'at':row['at'],'action':row['action'],
                                       'actor_name':self.actor_label((payload or {}).get('actor'),data.get('_actor_names',{})),
                                       'change_type':change_type,'change_label':label,'subject':subject or 'Buchung',
                                       'before_text':str(before_text or ''),'after_text':str(after_text or ''),'reason':str(reason or '').strip(),
                                       'booked':booked,'amount_cents':amount_cents,'transaction_id':transaction_id,'payload':payload or {}})
                    for raw in db.execute('SELECT * FROM ft_audit ORDER BY at DESC,id DESC'):
                        row=dict(raw);payload=json.loads(row['payload']);action=row['action']
                        if action not in ('edit_transaction','edit_transfer','void_transaction','plan_actual_assign','plan_actual_remove','plan_actual_remove_transaction'):
                            continue
                        if not event_month_match(action,payload):continue
                        reason=str(payload.get('reason') or '').strip()
                        if action=='edit_transaction':
                            before=payload.get('before') or {};after=payload.get('after') or {}
                            if not isinstance(before,dict) or not isinstance(after,dict):continue
                            subject=str(after.get('description') or before.get('description') or 'Buchung')
                            tid=payload.get('id');booked=after.get('booked') or before.get('booked')
                            if before.get('account_id')!=after.get('account_id'):
                                add_change(row,'account','Konto',subject,account_name(before.get('account_id')),account_name(after.get('account_id')),reason,booked,transaction_id=tid,payload=payload)
                            if int(before.get('amount_cents') or 0)!=int(after.get('amount_cents') or 0):
                                add_change(row,'amount','Wert',subject,str(int(before.get('amount_cents') or 0)),str(int(after.get('amount_cents') or 0)),reason,booked,amount_cents=int(after.get('amount_cents') or 0),transaction_id=tid,payload=payload)
                            if before.get('category_id')!=after.get('category_id'):
                                add_change(row,'category','Kategorie',subject,category_name(before.get('category_id')),category_name(after.get('category_id')),reason,booked,transaction_id=tid,payload=payload)
                            if before.get('booked')!=after.get('booked'):
                                add_change(row,'date','Datum',subject,before.get('booked') or '',after.get('booked') or '',reason,after.get('booked'),transaction_id=tid,payload=payload)
                            if str(before.get('description') or '')!=str(after.get('description') or ''):
                                add_change(row,'description','Beschreibung',subject,before.get('description') or '',after.get('description') or '',reason,booked,transaction_id=tid,payload=payload)
                            if before.get('kind')!=after.get('kind'):
                                add_change(row,'kind','Buchungsart',subject,kind_names.get(before.get('kind'),before.get('kind') or ''),kind_names.get(after.get('kind'),after.get('kind') or ''),reason,booked,transaction_id=tid,payload=payload)
                        elif action=='edit_transfer':
                            before=payload.get('before') or [];after=payload.get('after') or {}
                            if not isinstance(before,list) or not isinstance(after,dict):continue
                            outgoing=next((x for x in before if int(x.get('amount_cents') or 0)<0),before[0] if before else {})
                            incoming=next((x for x in before if int(x.get('amount_cents') or 0)>0),before[-1] if before else {})
                            subject=str(after.get('description') or outgoing.get('description') or 'Umbuchung');tid=payload.get('transfer_id')
                            old_accounts=f"{account_name(outgoing.get('account_id'))} → {account_name(incoming.get('account_id'))}"
                            new_accounts=f"{account_name(after.get('from_id'))} → {account_name(after.get('to_id'))}"
                            if old_accounts!=new_accounts:
                                add_change(row,'account','Konto',subject,old_accounts,new_accounts,reason,after.get('booked'),transaction_id=tid,payload=payload)
                            old_amount=abs(int(outgoing.get('amount_cents') or 0));new_amount=abs(int(after.get('amount_cents') or 0))
                            if old_amount!=new_amount:
                                add_change(row,'amount','Wert',subject,str(old_amount),str(new_amount),reason,after.get('booked'),amount_cents=new_amount,transaction_id=tid,payload=payload)
                            if outgoing.get('booked')!=after.get('booked'):
                                add_change(row,'date','Datum',subject,outgoing.get('booked') or '',after.get('booked') or '',reason,after.get('booked'),transaction_id=tid,payload=payload)
                            if str(outgoing.get('description') or '')!=str(after.get('description') or ''):
                                add_change(row,'description','Beschreibung',subject,outgoing.get('description') or '',after.get('description') or '',reason,after.get('booked'),transaction_id=tid,payload=payload)
                        elif action=='void_transaction':
                            before=payload.get('before') or []
                            if not isinstance(before,list) or not before:continue
                            first=before[0];subject=str(first.get('description') or 'Buchung')
                            amount=sum(int(x.get('amount_cents') or 0) for x in before) if len(before)==1 else abs(int(first.get('amount_cents') or 0))
                            add_change(row,'void','Storno',subject,'Aktiv','Storniert',reason,first.get('booked'),amount_cents=amount,transaction_id=first.get('id'),payload=payload)
                        elif action=='plan_actual_assign':
                            if initial_plan_assignment(row,payload):continue
                            tx=tx_row(payload.get('transaction_id'));subject=str((tx or {}).get('description') or 'Buchung')
                            add_change(row,'plan_position','Planentwurfsposition',subject,'Ohne diese Zuordnung',position_name(payload.get('position_id'),payload.get('month')),reason,(tx or {}).get('booked'),amount_cents=int(payload.get('amount_cents') or 0),transaction_id=payload.get('transaction_id'),payload=payload)
                        elif action=='plan_actual_remove':
                            tx=tx_row(payload.get('transaction_id'));subject=str((tx or {}).get('description') or 'Buchung')
                            add_change(row,'plan_position','Planentwurfsposition',subject,position_name(payload.get('position_id'),payload.get('month')),'Zuordnung entfernt',reason,(tx or {}).get('booked'),amount_cents=int(payload.get('amount_cents') or 0),transaction_id=payload.get('transaction_id'),payload=payload)
                        elif action=='plan_actual_remove_transaction':
                            tx=tx_row(payload.get('transaction_id'));subject=str((tx or {}).get('description') or 'Buchung')
                            links=payload.get('links') or []
                            for link in links if isinstance(links,list) else []:
                                add_change(row,'plan_position','Planentwurfsposition',subject,position_name(link.get('position_id'),payload.get('month')),'Zuordnung entfernt',reason,(tx or {}).get('booked'),amount_cents=int(link.get('amount_cents') or 0),transaction_id=payload.get('transaction_id'),payload=payload)
                    events.sort(key=lambda e:(e.get('at') or '',e.get('id') or ''),reverse=True)
                    truncated=len(events)>limit
                    return {'month':month,'scope':'booking_changes','events':events[:limit],'truncated':truncated,'count':len(events)}
                action_labels={
                    'add_transaction':'Buchung angelegt','transfer':'Umbuchung angelegt',
                    'edit_transaction':'Buchung geändert','edit_transfer':'Umbuchung geändert',
                    'void_transaction':'Buchung storniert','post_recurring':'Wiederkehrende Buchung gebucht',
                    'close_month':'Monatsabschluss','reopen_closing':'Monatsabschluss aufgehoben','set_budget':'Budget geändert',
                    'proposal_confirm':'Planungsvorschlag gebucht','proposal_skip':'Planungsvorschlag entfällt',
                    'proposal_reopen':'Planungsvorschlag wieder geöffnet',
                    'plan_actual_assign':'Plan-Ist-Zuordnung erstellt',
                    'plan_actual_remove':'Plan-Ist-Zuordnung entfernt',
                    'plan_actual_remove_transaction':'Plan-Ist-Zuordnungen entfernt',
                }
                tx_cache={}
                def tx_by_id(ident):
                    if not ident:return None
                    key=('id',str(ident))
                    if key not in tx_cache:
                        row=db.execute('''SELECT t.*,a.name AS account_name,c.name AS category_name
                                          FROM ft_transactions t JOIN ft_accounts a ON a.id=t.account_id
                                          LEFT JOIN ft_categories c ON c.id=t.category_id WHERE t.id=?''',(str(ident),)).fetchone()
                        tx_cache[key]=dict(row) if row else None
                    return tx_cache[key]
                def tx_by_transfer(ident):
                    if not ident:return None
                    key=('transfer',str(ident))
                    if key not in tx_cache:
                        row=db.execute('''SELECT t.*,a.name AS account_name,c.name AS category_name
                                          FROM ft_transactions t JOIN ft_accounts a ON a.id=t.account_id
                                          LEFT JOIN ft_categories c ON c.id=t.category_id
                                          WHERE t.transfer_id=? ORDER BY t.amount_cents ASC LIMIT 1''',(str(ident),)).fetchone()
                        tx_cache[key]=dict(row) if row else None
                    return tx_cache[key]
                def payload_months(payload,action):
                    months=set()
                    def walk(value):
                        if isinstance(value,dict):
                            m=value.get('month')
                            if isinstance(m,str) and len(m)>=7 and m[4]=='-':months.add(m[:7])
                            b=value.get('booked')
                            if isinstance(b,str) and len(b)>=7 and b[4]=='-':months.add(b[:7])
                            for nested in value.values():
                                if isinstance(nested,(dict,list)):walk(nested)
                        elif isinstance(value,list):
                            for nested in value:walk(nested)
                    walk(payload)
                    txs=[]
                    for key in ('transaction_id','id'):
                        ident=payload.get(key)
                        tx=tx_by_id(ident)
                        if tx:txs.append(tx)
                    for ident in payload.get('ids') or []:
                        tx=tx_by_id(ident)
                        if tx:txs.append(tx)
                    transfer_id=payload.get('transfer_id')
                    if transfer_id:
                        tx=tx_by_transfer(transfer_id)
                        if tx:txs.append(tx)
                    if action=='transfer' and payload.get('id'):
                        tx=tx_by_transfer(payload.get('id'))
                        if tx:txs.append(tx)
                    for tx in txs:
                        booked=tx.get('booked')
                        if booked:months.add(booked[:7])
                    return months,txs
                events=[]
                audited_link_ids=set()
                for raw in db.execute('SELECT * FROM ft_audit ORDER BY at DESC,id DESC'):
                    row=dict(raw);payload=json.loads(row['payload']);action=row['action']
                    months,txs=payload_months(payload,action)
                    if month and month not in months:continue
                    if action=='plan_actual_assign' and payload.get('link_id'):audited_link_ids.add(str(payload['link_id']))
                    tx=txs[0] if txs else None
                    subject=str(payload.get('source_name') or payload.get('position_name') or (tx or {}).get('description') or '')
                    if action=='close_month':
                        account=db.execute('SELECT name FROM ft_accounts WHERE id=?',(payload.get('account_id'),)).fetchone()
                        subject=account['name'] if account else 'Monatsabschluss'
                    elif action=='set_budget':
                        cat=db.execute('SELECT name FROM ft_categories WHERE id=?',(payload.get('category_id'),)).fetchone()
                        subject=cat['name'] if cat else 'Budget'
                    reason=str(payload.get('reason') or '').strip()
                    detail=''
                    if action=='proposal_confirm':
                        detail='Planungsvorschlag als Ist-Buchung übernommen'
                    elif action=='proposal_skip':detail='Planungsvorschlag als entfallen markiert'
                    elif action=='proposal_reopen':detail='Entfallene Position wieder geöffnet'
                    elif action=='close_month':
                        detail=f"Kontostand {int(payload.get('balance_cents',0))/100:.2f} € · Abweichung {int(payload.get('difference_cents',0))/100:.2f} €"
                    elif action.startswith('plan_actual_'):
                        detail='Plan-Ist-Zuordnung geändert'
                    elif reason:detail=reason
                    amount=None
                    if tx:amount=int(tx.get('amount_cents') or 0)
                    elif payload.get('amount_cents') is not None:amount=int(payload.get('amount_cents') or 0)
                    elif payload.get('actual_after_cents') is not None:
                        sign=-1 if payload.get('kind')=='expense' else 1
                        amount=sign*int(payload.get('actual_after_cents') or 0)
                    event={'id':row['id'],'at':row['at'],'action':action,'title':action_labels.get(action,action.replace('_',' ').title()),
                           'subject':subject,'detail':detail,'reason':reason,'amount_cents':amount,
                           'booked':(tx or {}).get('booked'),'kind':(tx or {}).get('kind') or payload.get('kind'),'payload':payload}
                    events.append(event)
                # Existing plan/actual links predate audit logging. Surface them as historical
                # creation events so the month feed is complete for currently active links.
                if month and db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ft4_plan_actual_links'").fetchone():
                    for link in db.execute('''SELECT l.*,t.description,t.kind,t.booked FROM ft4_plan_actual_links l
                                              JOIN ft_transactions t ON t.id=l.transaction_id
                                              WHERE l.month=? AND t.voided=0''',(month,)):
                        if str(link['id']) in audited_link_ids:continue
                        signed=int(link['amount_cents'])*(1 if link['kind']=='income' else -1 if link['kind']=='expense' else 1)
                        events.append({'id':'link:'+str(link['id']),'at':link['created'],'action':'plan_actual_assign',
                                       'title':'Plan-Ist-Zuordnung erstellt','subject':link['description'],
                                       'detail':'Bestehende Plan-Ist-Zuordnung','reason':'','amount_cents':signed,
                                       'booked':link['booked'],'kind':link['kind'],
                                       'payload':{'month':month,'link_id':link['id'],'position_id':link['position_id'],
                                                  'transaction_id':link['transaction_id'],'amount_cents':link['amount_cents']}})
                events.sort(key=lambda e:(e.get('at') or '',e.get('id') or ''),reverse=True)
                truncated=len(events)>limit
                return {'month':month,'events':events[:limit],'truncated':truncated,'count':len(events)}
            if op == 'transaction_detail':
                ident = str(data.get('id',''))
                row = db.execute('SELECT t.*,a.name AS account_name,c.name AS category_name FROM ft_transactions t JOIN ft_accounts a ON a.id=t.account_id LEFT JOIN ft_categories c ON c.id=t.category_id WHERE t.id=?',(ident,)).fetchone()
                if not row:
                    raise HomeAssistantError('Buchung nicht gefunden')
                import json
                events=[]
                for item in db.execute('SELECT at,action,payload FROM ft_audit ORDER BY at DESC'):
                    payload=json.loads(item['payload'])
                    if payload.get('id')==ident or ident in payload.get('ids',[]):
                        events.append({'at':item['at'],'action':item['action'],'payload':payload})
                transaction=dict(row)
                if db.execute("SELECT 1 FROM sqlite_master WHERE name='ft_interest_credits'").fetchone():
                    credit = db.execute('SELECT * FROM ft_interest_credits WHERE transaction_id=?',(ident,)).fetchone()
                    if credit:
                        transaction['interest'] = dict(credit)
                if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ft4_plan_actual_links'").fetchone():
                    transaction['allocations']=[dict(r) for r in db.execute('SELECT * FROM ft4_plan_actual_links WHERE transaction_id=?',(ident,))]
                locked=bool(db.execute('''SELECT 1 FROM ft_closings c JOIN ft_transactions t
                    ON c.account_id=t.account_id AND c.month=substr(t.booked,1,7)
                    WHERE t.id=? OR t.transfer_id=?''',(ident,row['transfer_id'])).fetchone())
                return {'transaction':transaction,'events':events,'locked':locked}
            if op == 'month_summary':
                month=validate_month(data.get('month') or date.today().strftime('%Y-%m'))
                totals=db.execute("SELECT kind,COALESCE(SUM(amount_cents),0) AS amount,COUNT(*) AS n FROM ft_transactions WHERE booked LIKE ? AND voided=0 GROUP BY kind",(month+'%',)).fetchall()
                categories=[dict(r) for r in db.execute("SELECT COALESCE(c.name,'Ohne Kategorie') AS name,t.kind,COUNT(*) AS count,SUM(ABS(t.amount_cents)) AS amount_cents FROM ft_transactions t LEFT JOIN ft_categories c ON t.category_id=c.id WHERE t.booked LIKE ? AND t.voided=0 AND t.kind IN ('income','expense') GROUP BY c.name,t.kind ORDER BY amount_cents DESC",(month+'%',))]
                return {'month':month,'totals':[dict(r) for r in totals],'categories':categories}
            if op == 'set_budget':
                month=validate_month(data.get('month'))
                category_id=str(data.get('category_id',''))
                amount=int(data.get('amount_cents',-1))
                category=db.execute('SELECT * FROM ft_categories WHERE id=? AND kind="expense"',(category_id,)).fetchone()
                if not category or amount<0:
                    raise HomeAssistantError('Ausgabenkategorie und Budgetbetrag erforderlich')
                db.execute('INSERT INTO ft_budgets(month,category_id,amount_cents) VALUES(?,?,?) ON CONFLICT(month,category_id) DO UPDATE SET amount_cents=excluded.amount_cents',(month,category_id,amount))
                self._audit(db,op,{'month':month,'category_id':category_id,'amount_cents':amount})
                return {'saved':True}
            if op == 'budget_summary':
                month=validate_month(data.get('month') or date.today().strftime('%Y-%m'))
                rows=[dict(r) for r in db.execute('''SELECT c.id AS category_id,c.name,COALESCE(b.amount_cents,0) AS budget_cents,COALESCE(x.actual_cents,0) AS actual_cents FROM ft_categories c LEFT JOIN ft_budgets b ON b.category_id=c.id AND b.month=? LEFT JOIN (SELECT category_id,SUM(-amount_cents) AS actual_cents FROM ft_transactions WHERE kind='expense' AND voided=0 AND booked LIKE ? GROUP BY category_id) x ON x.category_id=c.id WHERE c.kind='expense' ORDER BY c.name''',(month,month+'%'))]
                return {'month':month,'categories':rows,'budget_cents':sum(r['budget_cents'] for r in rows),'actual_cents':sum(r['actual_cents'] for r in rows)}
            if op == 'year_summary':
                year=str(data.get('year') or date.today().year)
                if len(year)!=4 or not year.isdigit() or int(year)<1900 or int(year)>2200:
                    raise HomeAssistantError('Ungültiges Jahr')
                rows=[dict(r) for r in db.execute('''SELECT substr(booked,1,7) AS month,SUM(CASE WHEN kind='income' THEN amount_cents ELSE 0 END) AS income_cents,SUM(CASE WHEN kind='expense' THEN -amount_cents ELSE 0 END) AS expense_cents FROM ft_transactions WHERE booked>=? AND booked<? AND voided=0 GROUP BY substr(booked,1,7)''',(year+'-01-01',str(int(year)+1)+'-01-01'))]
                by_month={r['month']:r for r in rows}
                months=[]
                for m in range(1,13):
                    key=f'{year}-{m:02d}'
                    r=by_month.get(key,{'income_cents':0,'expense_cents':0})
                    months.append({'month':key,'income_cents':r['income_cents'],'expense_cents':r['expense_cents'],'net_cents':r['income_cents']-r['expense_cents']})
                return {'year':year,'months':months,'income_cents':sum(r['income_cents'] for r in months),'expense_cents':sum(r['expense_cents'] for r in months)}
            if op == 'add_recurring':
                name=str(data.get('name','')).strip()
                account_id=str(data.get('account_id',''))
                kind=str(data.get('kind',''))
                amount=abs(int(data.get('amount_cents',0)))
                description=str(data.get('description','')).strip()
                day=int(data.get('day_of_month',1))
                start=validate_month(data.get('start_month'))
                end=validate_month(data['end_month']) if data.get('end_month') else None
                category_id=data.get('category_id') or None
                if not name or len(name)>100 or kind not in ('income','expense') or amount<=0 or day<1 or day>31 or not description or len(description)>240 or (end and end<start):
                    raise HomeAssistantError('Ungültige wiederkehrende Buchung')
                account=self._account(db,account_id)
                self._validate_category(db,category_id,kind)
                if end and end<account['opening_date'][:7]:
                    raise HomeAssistantError('Vor Kontoeröffnung')
                ident=uuid4().hex
                db.execute('INSERT INTO ft_recurring VALUES(?,?,?,?,?,?,?,?,?,?,1,?)',(ident,name,account_id,category_id,kind,amount,description,day,start,end,now()))
                self._audit(db,op,{'id':ident,'name':name})
                return {'id':ident}
            if op == 'set_recurring_active':
                ident=str(data.get('id',''))
                active=data.get('active')
                if type(active) is not bool:
                    raise HomeAssistantError('Aktiv muss wahr oder falsch sein')
                row=db.execute('SELECT * FROM ft_recurring WHERE id=?',(ident,)).fetchone()
                if not row:
                    raise HomeAssistantError('Vorlage nicht gefunden')
                db.execute('UPDATE ft_recurring SET active=? WHERE id=?',(int(active),ident))
                self._audit(db,op,{'id':ident,'active':active})
                return {'updated':True}
            if op == 'post_recurring':
                from calendar import monthrange
                ident=str(data.get('id',''))
                month=validate_month(data.get('month'))
                row=db.execute('SELECT * FROM ft_recurring WHERE id=? AND active=1',(ident,)).fetchone()
                if not row:
                    raise HomeAssistantError('Aktive Vorlage nicht gefunden')
                if month<row['start_month'] or (row['end_month'] and month>row['end_month']):
                    raise HomeAssistantError('Monat außerhalb der Laufzeit')
                if db.execute('SELECT 1 FROM ft_recurring_runs r JOIN ft_transactions t ON t.id=r.transaction_id WHERE r.template_id=? AND r.month=? AND t.voided=0',(ident,month)).fetchone():
                    raise HomeAssistantError('Diese Vorlage wurde im Monat bereits gebucht')
                booked=f"{month}-{min(row['day_of_month'],monthrange(int(month[:4]),int(month[5:]))[1]):02d}"
                account=self._account(db,row['account_id'])
                if booked<account['opening_date']:
                    raise HomeAssistantError('Buchung vor Kontoeröffnung')
                self._ensure_open(db,booked,[row['account_id']])
                amount=row['amount_cents'] if row['kind']=='income' else -row['amount_cents']
                transaction_id=uuid4().hex
                db.execute('INSERT INTO ft_transactions VALUES(?,?,?,?,?,?,?,?,?,0)',(transaction_id,booked,row['account_id'],row['category_id'],row['kind'],amount,row['description'],None,now()))
                self.record_creator(db,transaction_id)
                db.execute('INSERT INTO ft_recurring_runs VALUES(?,?,?,?)',(uuid4().hex,ident,month,transaction_id))
                self._audit(db,op,{'id':transaction_id,'template_id':ident,'month':month,'amount_cents':amount,'repost_after_void':bool(db.execute('SELECT 1 FROM ft_recurring_runs WHERE template_id=? AND month=? AND transaction_id<>?',(ident,month,transaction_id)).fetchone())})
                return {'id':transaction_id,'booked':booked}
            if op == 'add_account':
                name = str(data.get('name','')).strip()
                kind = str(data.get('kind','checking'))
                opening = int(data.get('opening_cents',0))
                opened = validate_day(data.get('opening_date') or date.today().isoformat())
                if not name or len(name)>100 or kind not in ('checking','savings','cash'):
                    raise HomeAssistantError('Ungültiges Konto')
                if abs(opening)>100000000000:
                    raise HomeAssistantError('Eröffnungsbestand ist außerhalb des zulässigen Bereichs')
                ident=uuid4().hex
                db.execute('INSERT INTO ft_accounts VALUES(?,?,?,?,?,1,?)',(ident,name,kind,opening,opened,now()))
                self._audit(db,op,{'id':ident,'name':name,'kind':kind,'opening_cents':opening,'opening_date':opened})
                return {'id':ident}
            if op == 'update_account':
                ident=str(data.get('id',''))
                row=db.execute('SELECT * FROM ft_accounts WHERE id=?',(ident,)).fetchone()
                if not row:
                    raise HomeAssistantError('Konto nicht gefunden')
                name=str(data.get('name',row['name'])).strip()
                kind=str(data.get('kind',row['kind']))
                opening=int(data.get('opening_cents',row['opening_cents']))
                opened=validate_day(data.get('opening_date') or row['opening_date'])
                if not name or len(name)>100 or kind not in ('checking','savings','cash'):
                    raise HomeAssistantError('Ungültiges Konto')
                if abs(opening)>100000000000:
                    raise HomeAssistantError('Eröffnungsbestand ist außerhalb des zulässigen Bereichs')
                first_tx=db.execute('SELECT MIN(booked) FROM ft_transactions WHERE account_id=? AND voided=0',(ident,)).fetchone()[0]
                if first_tx and opened>first_tx:
                    raise HomeAssistantError('Eröffnungsdatum darf nicht nach der ersten vorhandenen Buchung liegen')
                if (opening!=row['opening_cents'] or opened!=row['opening_date']) and db.execute('SELECT 1 FROM ft_closings WHERE account_id=? LIMIT 1',(ident,)).fetchone():
                    raise HomeAssistantError('Eröffnungsdatum und Eröffnungsbestand können nach einem Monatsabschluss nicht mehr geändert werden')
                before={'name':row['name'],'kind':row['kind'],'opening_cents':row['opening_cents'],'opening_date':row['opening_date']}
                after={'name':name,'kind':kind,'opening_cents':opening,'opening_date':opened}
                db.execute('UPDATE ft_accounts SET name=?,kind=?,opening_cents=?,opening_date=? WHERE id=?',(name,kind,opening,opened,ident))
                self._audit(db,op,{'id':ident,'before':before,'after':after})
                return {'updated':True,'id':ident}
            if op in ('delete_account','archive_account','reactivate_account'):
                ident=str(data.get('id',''))
                row=db.execute('SELECT * FROM ft_accounts WHERE id=?',(ident,)).fetchone()
                if not row:
                    raise HomeAssistantError('Konto nicht gefunden')
                if op == 'reactivate_account':
                    db.execute('UPDATE ft_accounts SET active=1 WHERE id=?',(ident,))
                    self._audit(db,op,{'id':ident})
                    return {'reactivated':True}
                reference_columns={'account_id','to_account_id','from_account_id','source_account_id','target_account_id','from_id','to_id'}
                references=[]
                for table_row in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"):
                    table=table_row['name']
                    if table.startswith('ft_interest_') and op=='archive_account':
                        continue  # Retain interest history on archived accounts.
                    if table in {'ft_accounts','ft_account_meta','ft_account_owners','ft_audit','ft5_debit_account_settings'}:
                        continue
                    quoted='"'+table.replace('"','""')+'"'
                    columns=[c['name'] for c in db.execute(f'PRAGMA table_info({quoted})')]
                    for column in columns:
                        if table in {'ft_interest_accounts','ft_interest_rates','ft_interest_plan'} and column=='account_id':
                            continue  # Owned configuration is removed by the account FK.
                        if column not in reference_columns:
                            continue
                        qcol='"'+column.replace('"','""')+'"'
                        count=db.execute(f'SELECT COUNT(*) FROM {quoted} WHERE {qcol}=?',(ident,)).fetchone()[0]
                        if count:
                            references.append((table,column,count))
                if op == 'archive_account':
                    if db.execute('SELECT 1 FROM ft_transactions WHERE account_id=? AND booked>? AND voided=0',(ident,date.today().isoformat())).fetchone():
                        raise HomeAssistantError('Zukünftige Buchungen zuerst bereinigen')
                    if self._balance(db,row) != 0:
                        raise HomeAssistantError('Konto muss vor Archivierung ausgeglichen sein')
                    blockers=[r for r in references if r[0] not in {'ft_transactions','ft_closings'}]
                    if blockers:
                        raise HomeAssistantError('Weitere Kontoreferenzen zuerst bereinigen: '+', '.join(sorted({r[0] for r in blockers})))
                    db.execute('UPDATE ft_accounts SET active=0 WHERE id=?',(ident,))
                    if db.execute("SELECT 1 FROM sqlite_master WHERE name='ft5_debit_account_settings'").fetchone():
                        db.execute('UPDATE ft5_debit_account_settings SET automatic=0 WHERE account_id=?',(ident,))
                    self._audit(db,op,{'id':ident})
                    return {'archived':True}
                if row['opening_cents']:
                    raise HomeAssistantError('Konto mit Eröffnungsbestand kann nicht gelöscht werden')
                if references:
                    total=sum(item[2] for item in references)
                    raise HomeAssistantError(f'Konto wird noch in {total} gespeicherten Datensatz/Datensätzen verwendet und kann nicht gelöscht werden')
                if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ft_account_meta'").fetchone():
                    db.execute('DELETE FROM ft_account_meta WHERE account_id=?',(ident,))
                if db.execute("SELECT 1 FROM sqlite_master WHERE name='ft5_debit_account_settings'").fetchone():
                    db.execute('DELETE FROM ft5_debit_account_settings WHERE account_id=?',(ident,))
                db.execute('DELETE FROM ft_accounts WHERE id=?',(ident,))
                self._audit(db,op,{'id':ident,'name':row['name'],'opening_cents':row['opening_cents'],'opening_date':row['opening_date']})
                return {'deleted':True,'id':ident}
            if op == 'add_category':
                name=str(data.get('name','')).strip()
                kind=str(data.get('kind','expense'))
                if not name or len(name)>100 or kind not in ('income','expense'):
                    raise HomeAssistantError('Ungültige Kategorie')
                ident=uuid4().hex
                try:
                    db.execute('INSERT INTO ft_categories VALUES(?,?,?)',(ident,name,kind))
                except sqlite3.IntegrityError as exc:
                    raise HomeAssistantError('Kategorie bereits vorhanden') from exc
                self._audit(db,op,{'id':ident,'name':name})
                return {'id':ident}
            if op == 'add_transaction':
                booked=validate_day(data.get('booked'))
                account_id=str(data.get('account_id',''))
                kind=str(data.get('kind',''))
                amount=abs(int(data.get('amount_cents',0)))
                description=str(data.get('description','')).strip()
                category_id=data.get('category_id') or None
                if kind not in ('income','expense') or amount<=0 or not description or len(description)>240:
                    raise HomeAssistantError('Ungültige Buchung')
                account=self._account(db,account_id)
                if booked<account['opening_date']:
                    raise HomeAssistantError('Buchung vor Kontoeröffnung')
                self._ensure_open(db,booked,[account_id])
                self._validate_category(db,category_id,kind)
                ident=uuid4().hex
                signed=amount if kind=='income' else -amount
                db.execute('INSERT INTO ft_transactions VALUES(?,?,?,?,?,?,?,?,?,0)',(ident,booked,account_id,category_id,kind,signed,description,None,now()))
                self.record_creator(db,ident)
                self._save_expression(db,ident,data,amount)
                return self._record_booking(db,op,data,{'id':ident,'booked':booked,'account_id':account_id,'category_id':category_id,'kind':kind,'amount_cents':signed,'description':description},
                                            {'id':ident})
            if op == 'transfer':
                booked=validate_day(data.get('booked'))
                source=str(data.get('from_id',''))
                target=str(data.get('to_id',''))
                amount=abs(int(data.get('amount_cents',0)))
                description=str(data.get('description') or 'Umbuchung').strip()
                if source==target or amount<=0 or not description or len(description)>240:
                    raise HomeAssistantError('Ungültige Umbuchung')
                a=self._account(db,source)
                b=self._account(db,target)
                if booked<max(a['opening_date'],b['opening_date']):
                    raise HomeAssistantError('Umbuchung vor Kontoeröffnung')
                self._ensure_open(db,booked,[source,target])
                category_id=data.get('category_id') or None
                self._validate_category(db,category_id,'saving_transfer')
                transfer_id=uuid4().hex
                ids=[]
                for account_id,signed in ((source,-amount),(target,amount)):
                    row_id=uuid4().hex;ids.append(row_id)
                    db.execute('INSERT INTO ft_transactions VALUES(?,?,?,?,?,?,?,?,?,0)',(row_id,booked,account_id,category_id,'transfer',signed,description,transfer_id,now()))
                    self.record_creator(db,row_id)
                return self._record_booking(db,op,data,{'id':transfer_id,'category_id':category_id,'booked':booked,'from_id':source,'to_id':target,'kind':'transfer','amount_cents':amount,'description':description},
                                            {'id':transfer_id,'from_transaction_id':ids[0],'to_transaction_id':ids[1]})
            if op == 'void_transaction':
                ident = str(data.get('id', ''))
                reason = str(data.get('reason', '')).strip()
                if not reason or len(reason) > 240:
                    raise HomeAssistantError('Bitte einen Stornogrund (maximal 240 Zeichen) angeben')
                original = self._transaction(db, ident)
                check_expected(db, original, data)
                if self.read_only and db.execute(
                    "SELECT 1 FROM sqlite_master WHERE name='ft_interest_credits'"
                ).fetchone() and db.execute(
                    "SELECT 1 FROM ft_interest_credits WHERE transaction_id=?", (ident,)
                ).fetchone():
                    raise HomeAssistantError('Schreibberechtigung für Zinsgutschriften erforderlich')
                if original['kind'] == 'transfer':
                    rows = db.execute('SELECT * FROM ft_transactions WHERE transfer_id=? AND voided=0', (original['transfer_id'],)).fetchall()
                    if len(rows) != 2:
                        raise HomeAssistantError('Umbuchung ist unvollständig; keine Änderung vorgenommen')
                else:
                    rows = [original]
                for row in rows:
                    self._ensure_open(db, row['booked'], [row['account_id']])
                for row in rows:
                    db.execute('UPDATE ft_transactions SET voided=1 WHERE id=?', (row['id'],))
                    if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ft4_plan_actual_links'").fetchone():
                        links=[dict(x) for x in db.execute('SELECT * FROM ft4_plan_actual_links WHERE transaction_id=?',(row['id'],))]
                        if links: self._audit(db,'plan_actual_remove_transaction',{'month':row['booked'][:7],'transaction_id':row['id'],'links':links})
                        db.execute('DELETE FROM ft4_plan_actual_links WHERE transaction_id=?',(row['id'],))
                self._audit(db, op, {'ids': [r['id'] for r in rows], 'reason': reason,
                                      'before': [dict(r) for r in rows]})
                return {'voided': len(rows)}
            if op == 'edit_transfer':
                ident=str(data.get('id') or '')
                original=self._transaction(db,ident)
                check_expected(db, original, data)
                if original['kind']!='transfer' or not original['transfer_id']:
                    raise HomeAssistantError('Dies ist keine Umbuchung')
                pair=db.execute('SELECT * FROM ft_transactions WHERE transfer_id=? AND voided=0',(original['transfer_id'],)).fetchall()
                if len(pair)!=2 or sum(r['amount_cents'] for r in pair)!=0:
                    raise HomeAssistantError('Umbuchung unvollständig; keine Änderung vorgenommen')
                outgoing=next(r for r in pair if r['amount_cents']<0)
                incoming=next(r for r in pair if r['amount_cents']>0)
                booked=validate_day(data.get('booked'))
                from_id=str(data.get('from_id') or '')
                to_id=str(data.get('to_id') or '')
                amount=abs(int(data.get('amount_cents',0)))
                description=str(data.get('description') or '').strip()
                reason=str(data.get('reason') or '').strip()
                if from_id==to_id or amount<=0 or amount>100000000000 or not description or len(description)>240:
                    raise HomeAssistantError('Ungültige Umbuchung')
                if not reason or len(reason)>240:raise HomeAssistantError('Bitte Änderungsgrund angeben')
                src=self._account(db,from_id);dst=self._account(db,to_id)
                if booked<max(src['opening_date'],dst['opening_date']):raise HomeAssistantError('Umbuchung vor Kontoeröffnung')
                self._ensure_open(db,outgoing['booked'],[outgoing['account_id'],incoming['account_id']])
                self._ensure_open(db,booked,[from_id,to_id])
                category_id=data.get('category_id',outgoing['category_id']) or None
                self._validate_category(db,category_id,'saving_transfer',outgoing['category_id'])
                self._edit_plan_allocations(db, outgoing['id'], booked, 'transfer', 'transfer', amount, reason, data)
                if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ft4_plan_actual_links'").fetchone():
                    total=db.execute('SELECT COALESCE(SUM(amount_cents),0) FROM ft4_plan_actual_links WHERE transaction_id IN (?,?)',(outgoing['id'],incoming['id'])).fetchone()[0]
                    if total>amount or db.execute('SELECT 1 FROM ft4_plan_actual_links WHERE transaction_id=? AND month<>?',(incoming['id'],booked[:7])).fetchone():
                        raise HomeAssistantError('Planbezug widerspricht der Umbuchung')
                db.execute('UPDATE ft_transactions SET booked=?,account_id=?,amount_cents=?,description=?,category_id=? WHERE id=?',
                           (booked,from_id,-amount,description,category_id,outgoing['id']))
                db.execute('UPDATE ft_transactions SET booked=?,account_id=?,amount_cents=?,description=?,category_id=? WHERE id=?',
                           (booked,to_id,amount,description,category_id,incoming['id']))
                self._audit(db,op,{'transfer_id':original['transfer_id'],'reason':reason,
                         'before':[dict(r) for r in pair],
                         'after':{'category_id':category_id,'booked':booked,'from_id':from_id,'to_id':to_id,'amount_cents':amount,'description':description}})
                return {'updated':True,'transfer_id':original['transfer_id']}
            if op == 'edit_transaction':
                ident = str(data.get('id', ''))
                original = self._transaction(db, ident)
                check_expected(db, original, data)
                if original['kind'] == 'transfer':
                    raise HomeAssistantError('Umbuchungen bitte vollständig stornieren und neu anlegen')
                booked = validate_day(data.get('booked'))
                account_id = str(data.get('account_id', ''))
                kind = str(data.get('kind', ''))
                amount = abs(int(data.get('amount_cents', 0)))
                description = str(data.get('description', '')).strip()
                category_id = data.get('category_id') or None
                reason = str(data.get('reason', '')).strip()
                credit = None
                if db.execute("SELECT 1 FROM sqlite_master WHERE name='ft_interest_credits'").fetchone():
                    credit = db.execute('SELECT * FROM ft_interest_credits WHERE transaction_id=?',(ident,)).fetchone()
                if credit:
                    if self.read_only:
                        raise HomeAssistantError('Schreibberechtigung für Zinsgutschriften erforderlich')
                    from .interest import TAX_FIELDS, _money, today_for
                    if kind != 'income' or booked > today_for(self.hass).isoformat():
                        raise HomeAssistantError('Zinsgutschriften benötigen eine Einnahme und ein tatsächliches Wertstellungsdatum')
                    taxes = {k: _money(data.get(k, credit[k]), 'Steuerabzug') for k in TAX_FIELDS}
                    if amount + sum(taxes.values()) <= 0:
                        raise HomeAssistantError('Zinsgutschrift benötigt einen Bruttoertrag')
                    if any(taxes[k] != credit[k] for k in TAX_FIELDS):
                        db.execute('UPDATE ft_interest_credits SET capital_tax_cents=?,solidarity_cents=?,church_cents=? WHERE transaction_id=?',
                                   (*taxes.values(),ident))
                        self._audit(db,'interest_tax_edit',{'id':ident,'before':{k:credit[k] for k in TAX_FIELDS},'after':taxes})
                if kind not in ('income', 'expense') or (amount <= 0 and not credit) or not description or len(description) > 240:
                    raise HomeAssistantError('Ungültige Buchungsdaten')
                if not reason or len(reason) > 240:
                    raise HomeAssistantError('Bitte einen Änderungsgrund angeben')
                account = self._account(db, account_id)
                if booked < account['opening_date']:
                    raise HomeAssistantError('Buchung vor Kontoeröffnung')
                self._ensure_open(db, original['booked'], [original['account_id']])
                self._ensure_open(db, booked, [account_id])
                self._validate_category(db, category_id, kind, original['category_id'])
                self._edit_plan_allocations(db, ident, booked, kind, original['kind'], amount, reason, data)
                signed = amount if kind == 'income' else -amount
                db.execute("UPDATE ft_transactions SET booked=?,account_id=?,category_id=?,kind=?,amount_cents=?,description=? WHERE id=?",
                           (booked, account_id, category_id, kind, signed, description, ident))
                self._save_expression(db,ident,data,amount)
                self._audit(db, op, {'id': ident, 'reason': reason, 'before': dict(original),
                                     'after': {'booked': booked, 'account_id': account_id, 'category_id': category_id,
                                               'kind': kind, 'amount_cents': signed, 'description': description}})
                return {'updated': True}
            if op == 'closing_history':
                return [{**dict(r), 'actor_name': data.get('_actor_names', {}).get(r['actor'])} for r in db.execute('SELECT * FROM ft_closing_history WHERE month=? ORDER BY created DESC,rowid DESC',(validate_month(data.get('month')),))]
            if op == 'reopen_closing':
                from .closing_reopen import reopen_closing
                if 'expected_accounts' in data:
                    from .month_validation import validate_month_report
                    report = validate_month_report(self.hass, validate_month(data.get('month')), connection=db)
                    self._check_closing_snapshot(report, data)
                return reopen_closing(self, db, data)
            if op == 'save_closing_group':
                # Resolve every comparison and every update under this one write lock.
                from .month_validation import validate_month_report
                month = validate_month(data.get('month'))
                changes = data.get('rows')
                report = validate_month_report(self.hass, month, connection=db)
                allowed = {r['account_id']: r for r in report['accounts'] if r['owner'] == data.get('owner')}
                if not isinstance(changes, list) or not 1 <= len(changes) <= len(allowed):
                    raise HomeAssistantError('Kontenauswahl prüfen.')
                for row in changes:
                    if not isinstance(row, dict) or type(row.get('actual_cents')) is not int:
                        raise HomeAssistantError('Kontostand ungültig.')
                    account = allowed.pop(str(row.get('account_id')), None)
                    if (not account or row.get('closed_at') != account['closed_at']
                            or 'expected_actual_cents' not in row
                            or row['expected_actual_cents'] != account['confirmed_cents']):
                        raise HomeAssistantError('Kontenabgleich inzwischen geändert. Gruppe neu prüfen.')
                    action = 'close_month' if account['closed_at'] else 'save_closing_draft'
                    self._write_balance(db, action, {**row, 'month': month})
                return {'saved': True}
            if op in ('save_closing_draft', 'confirm_closing', 'close_month'):
                return self._write_balance(db, op, data)
            raise HomeAssistantError('Unbekannte Aktion')

    @staticmethod
    def _check_closing_snapshot(report, data):
        if 'expected_accounts' not in data:
            return
        current = {r['account_id']: [r['confirmed_cents'], r['calculated_cents'], r['closed_at'], r['owner']]
                   for r in report['accounts']}
        if current != data['expected_accounts']:
            raise HomeAssistantError('Kontenabgleich inzwischen geändert. Bitte neu laden und prüfen.')

    def _write_balance(self, db, op, data):
        if op == 'save_closing_draft':
            month=validate_month(data.get('month'));aid=str(data.get('account_id',''));actual=int(data['actual_cents'])
            account=self._account(db,aid)
            if month<account['opening_date'][:7]: raise HomeAssistantError('Monat vor Kontoeröffnung')
            if 'expected_actual_cents' in data:
                # Quick capture is an optimistic, atomic draft update, never a confirmed-balance correction.
                if month > date.today().strftime('%Y-%m'):
                    raise HomeAssistantError('Kontostand für einen zukünftigen Monat kann nicht erfasst werden')
                if db.execute('SELECT 1 FROM ft_closings WHERE month=? AND account_id=?',(month,aid)).fetchone():
                    raise HomeAssistantError('Konto bereits bestätigt. Bitte Monatsabschluss prüfen.')
                expected=data['expected_actual_cents']
                row=db.execute('SELECT actual_cents FROM ft_closing_drafts WHERE month=? AND account_id=?',(month,aid)).fetchone()
                if (expected is not None and type(expected) is not int) or (row[0] if row else None)!=expected:
                    raise HomeAssistantError('Kontostand wurde zwischenzeitlich geändert. Bitte Ansicht aktualisieren.')
            db.execute('INSERT INTO ft_closing_drafts VALUES(?,?,?) ON CONFLICT(month,account_id) DO UPDATE SET actual_cents=excluded.actual_cents',(month,aid,actual))
            return {'saved':True}
        if op in ('confirm_closing','close_month'):
            month=validate_month(data.get('month'))
            accounts=[dict(r) for r in db.execute('SELECT * FROM ft_accounts WHERE opening_date<=? AND (active=1 OR id IN (SELECT account_id FROM ft_closings WHERE month=?) OR id IN (SELECT account_id FROM ft_closing_drafts WHERE month=?))',(month+'-31',month,month))]
            existing={r['account_id']:r['actual_cents'] for r in db.execute('SELECT * FROM ft_closings WHERE month=?',(month,))}
            drafts={r['account_id']:r['actual_cents'] for r in db.execute('SELECT * FROM ft_closing_drafts WHERE month=?',(month,))}
            if op=='close_month':
                aid=str(data.get('account_id','')); self._account(db,aid)
                if 'expected_actual_cents' in data and existing.get(aid)!=data['expected_actual_cents']:
                    raise HomeAssistantError('Kontostand inzwischen geändert. Bitte neu laden.')
                if aid not in existing: raise HomeAssistantError('Bitte zunächst Monatsabschluss bestätigen')
                drafts={aid:int(data['actual_cents'])};accounts=[a for a in accounts if a['id']==aid]
            if op=='confirm_closing':
                from .month_validation import validate_month_report
                report=validate_month_report(self.hass,month,connection=db)
                self._check_closing_snapshot(report, data)
                owner=data.get('owner')
                if owner is not None:
                    group=next((g for g in report['owners'] if g['owner']==owner),None)
                    if not group or not group['ready']: raise HomeAssistantError('Kontoinhaber nicht abschlussbereit')
                    accounts=[a for a in accounts if a['id'] in group['account_ids']]
                elif not report['ready']: raise HomeAssistantError('Monat nicht abschlussbereit')
                accounts=[a for a in accounts if a['id'] not in existing]
                if not accounts: return {'closed':True}
            values={**existing,**drafts}
            if not accounts or any(a['id'] not in values for a in accounts): raise HomeAssistantError('Kontenabgleich nicht vollständig')
            for account in accounts:
                aid=account['id'];actual=values[aid];calculated=balance(db,account,month+'-31',False)
                db.execute('INSERT INTO ft_closings(month,account_id,actual_cents,calculated_cents,closed,tolerance_cents,difference_cents) VALUES(?,?,?,?,?,?,?) ON CONFLICT(month,account_id) DO UPDATE SET actual_cents=excluded.actual_cents,calculated_cents=excluded.calculated_cents,difference_cents=excluded.difference_cents',(month,aid,actual,calculated,now(),next((a['tolerance_cents'] for a in report['accounts'] if a['account_id']==aid),0) if op=='confirm_closing' else 0,actual-calculated))
                self._audit(db,op,{'month':month,'account_id':aid,'before':existing.get(aid),'actual_cents':actual,'calculated_cents':calculated})
            if op=='confirm_closing': db.executemany('DELETE FROM ft_closing_drafts WHERE month=? AND account_id=?',[(month,a['id']) for a in accounts])
            return {'closed':True}
