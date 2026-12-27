"""Finance Tracker 4.0: explicit plan/actual allocations, no ledger mutation."""
import sqlite3
from datetime import date
from uuid import uuid4
from homeassistant.exceptions import HomeAssistantError
from .ledger import Ledger,now,validate_month
from .finance_planning import planning_rows
from .closing_balance import closing_progress

SCHEMA="""CREATE TABLE IF NOT EXISTS ft4_plan_actual_links(
 id TEXT PRIMARY KEY,month TEXT NOT NULL,position_id TEXT NOT NULL,
 transaction_id TEXT NOT NULL REFERENCES ft_transactions(id),
 amount_cents INTEGER NOT NULL CHECK(amount_cents>0),created TEXT NOT NULL,
 UNIQUE(month,position_id,transaction_id));
CREATE INDEX IF NOT EXISTS ft4_link_transaction ON ft4_plan_actual_links(transaction_id);
CREATE INDEX IF NOT EXISTS ft4_link_month ON ft4_plan_actual_links(month);"""

def active_links(db, month, position_id):
 """Canonical active allocation lookup; caller owns the database snapshot."""
 return db.execute("""SELECT l.amount_cents,t.account_id,t.kind,t.amount_cents AS signed,
                          l.transaction_id,t.booked,t.transfer_id
                   FROM ft4_plan_actual_links l JOIN ft_transactions t ON t.id=l.transaction_id
                   WHERE l.month=? AND l.position_id=? AND t.voided=0""",(month,position_id)).fetchall()


def _open(hass):
 db=sqlite3.connect(hass.config.path('finance/household_v2.db'),timeout=10)
 db.row_factory=sqlite3.Row
 db.execute('PRAGMA foreign_keys=ON')
 db.execute('PRAGMA busy_timeout=5000')
 db.executescript(SCHEMA)
 return db

def position_in_snapshot(db,month,pid):
 tables={r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
 return next((p for p in planning_rows(db,month,tables)
              if p['position_id']==pid and p.get('amount_cents') is not None),None)


def _plan_meta(db,month):
 cats={r['position_id']:r['category_id'] for r in db.execute('SELECT position_id,category_id FROM ft3_plan_categories WHERE month=?',(month,))} if _table(db,'ft3_plan_categories') else {}
 if _table(db,'ft3_category_mapping'):
  for r in db.execute('SELECT p.id,m.category_id FROM ft3_positions p JOIN ft3_category_mapping m ON p.name=m.source_name AND p.kind=m.source_kind'):
   cats.setdefault(r['id'],r['category_id'])
 accounts={r['position_id']:r['account_id'] for r in db.execute('SELECT position_id,account_id FROM ft3_plan_accounts WHERE month=?',(month,))} if _table(db,'ft3_plan_accounts') else {}
 manual_targets={r['position_id']:r['to_account_id'] for r in db.execute('SELECT position_id,to_account_id FROM ft4_manual_plan_targets WHERE month=?',(month,))} if _table(db,'ft4_manual_plan_targets') else {}
 template_targets={'tpl:'+r['template_id']:r['to_account_id'] for r in db.execute('SELECT template_id,to_account_id FROM ft4_plan_transfer_targets WHERE month=?',(month,))} if _table(db,'ft4_plan_transfer_targets') else {}
 if _table(db,'ft3_template_plan_items'):
  for r in db.execute('SELECT template_id,category_id,account_id FROM ft3_template_plan_items WHERE month=?',(month,)):
   pid='tpl:'+r['template_id'];cats[pid]=r['category_id'];accounts[pid]=r['account_id']
 return cats,accounts,manual_targets,template_targets

def _table(db,name):return bool(db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",(name,)).fetchone())

def _plan_status(db, month, positions, tables):
 status_row=db.execute('SELECT status FROM ft3_plan_months WHERE month=?',(month,)).fetchone() if 'ft3_plan_months' in tables else None
 return status_row[0] if status_row else ('imported' if positions else 'none')


def monthly_summary(db, month, positions, transactions, tables, today):
 """Cash-flow projection, not a balance forecast. All amounts are positive cents."""
 status=_plan_status(db, month, positions, tables)
 closed=closing_progress(db,month,tables)[0]
 skipped={(r[0],r[1]) for r in db.execute("SELECT source_name,kind FROM ft3_proposal_decisions WHERE month=? AND status='skipped'",(month,))} if 'ft3_proposal_decisions' in tables else set()
 mapped={r[0] for r in db.execute('SELECT position_id FROM ft_interest_plan WHERE month=?',(month,))} if 'ft_interest_plan' in tables else set()
 cutoff=today.isoformat()
 # Retain the same breakdown for filtered and unfiltered projections.
 def empty():
  return dict(plan=0, booked=0, scheduled=0, remaining=0, skipped=0, unassigned=0)
 totals={k:empty() for k in ('income','expense')}
 parts={}
 def part(row):
  key=(row['kind'],row.get('account_id'),row.get('category_id'))
  return parts.setdefault(key,empty())
 for t in transactions:
  if t['kind'] not in totals:continue
  bucket=part(t)
  bucket['booked' if t['booked']<=cutoff or closed else 'scheduled']+=t['amount_cents']
  bucket['unassigned']+=t['unallocated_cents']
 for p in positions:
  if p['kind'] not in totals:continue
  bucket=part(p)
  bucket['plan']+=p['plan_cents']
  rest=max(0,p['plan_cents']-p['actual_cents'])
  if not p['actual_cents'] and p['position_id'] not in mapped and (p['name'],p['kind']) in skipped:
   bucket['skipped']+=rest
  else:
   bucket['remaining']+=rest
 breakdown=[]
 for (kind,account,category),values in parts.items():
  for field,value in values.items():
   totals[kind][field]+=value
  breakdown.append(dict(kind=kind,account_id=account,category_id=category,values=values))
 return {'revision':1,'parts':breakdown,'month':month,'as_of':cutoff,'plan_status':status,'closed':closed,
         'can_forecast':status=='released' and not closed and month>=cutoff[:7],
         'totals':totals}

def action(hass,op,data,actor=None):
 ledger=Ledger(hass,actor)
 month=validate_month(data.get('month'))
 include_summary=op=='list' and data.get('include_summary') is True
 with _open(hass) as db:
  if op=='list':
   db.execute('BEGIN')
   tables={r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
   positions=[r for r in planning_rows(db,month,tables) if r['kind'] in ('income','expense','saving_transfer') and r.get('amount_cents') is not None]
   cats,accounts,manual_targets,template_targets=_plan_meta(db,month)
   links=[dict(r) for r in db.execute('SELECT l.*,t.description,t.kind,t.booked,t.category_id,t.account_id FROM ft4_plan_actual_links l JOIN ft_transactions t ON t.id=l.transaction_id WHERE l.month=? AND t.voided=0 ORDER BY t.booked',(month,))]
   byposition={}
   for l in links:byposition.setdefault(l['position_id'],[]).append(l)
   debits={r['position_id']:dict(enabled=r['enabled'],day=r['day'],automatic=r['automatic'])
           for r in db.execute('SELECT position_id,enabled,day,automatic FROM ft5_debit_positions WHERE month=?',(month,))} if 'ft5_debit_positions' in tables else {}
   item_list=[]
   for p in positions:
    amt=abs(p['amount_cents']);actual=sum(x['amount_cents'] for x in byposition.get(p['position_id'],[]))
    item_list.append({'position_id':p['position_id'],'name':p['name'],'kind':p['kind'],'plan_cents':amt,'actual_cents':actual,'remaining_cents':amt-actual,'category_id':cats.get(p['position_id']),'account_id':accounts.get(p['position_id']),'to_account_id':(manual_targets.get(p['position_id']) if p['position_id'].startswith('manual:') else template_targets.get(p['position_id'])),'links':byposition.get(p['position_id'],[]),'lastschrift':debits.get(p['position_id'])})
   transactions=[dict(r) for r in db.execute("SELECT t.id,t.booked,t.description,t.kind,t.category_id,t.account_id,t.transfer_id,ABS(t.amount_cents) AS amount_cents,c.name AS category_name FROM ft_transactions t LEFT JOIN ft_categories c ON c.id=t.category_id WHERE t.booked LIKE ? AND t.voided=0 AND (t.kind IN ('income','expense') OR (t.kind='transfer' AND t.amount_cents<0)) ORDER BY t.booked DESC,t.created DESC",(month+'%',))]
   # Include the target for display filters, without duplicating linked amounts.
   targets = {r[0]:r[1] for r in db.execute(
       "SELECT transfer_id,account_id FROM ft_transactions WHERE booked LIKE ? AND kind='transfer' AND amount_cents>0 AND voided=0 AND transfer_id IS NOT NULL", (month+'%',))}
   alloc={r['transaction_id']:r['total'] for r in db.execute('SELECT transaction_id,SUM(amount_cents) AS total FROM ft4_plan_actual_links GROUP BY transaction_id')}
   for t in transactions:
    transfer=t.pop('transfer_id',None)
    if transfer in targets:t['to_id']=targets[transfer]
    t['allocated_cents']=alloc.get(t['id'],0)
    t['unallocated_cents']=max(0,t['amount_cents']-t['allocated_cents'])
    t['suggestions']=[]
    if t['unallocated_cents']:
     for p in item_list:
      if p['kind']!=('saving_transfer' if t['kind']=='transfer' else t['kind']):continue
      score=(50 if p['category_id'] and p['category_id']==t['category_id'] else 0)+(25 if p['account_id'] and p['account_id']==t['account_id'] else 0)+(18 if p['name'].casefold() in t['description'].casefold() else 0)
      distance=abs(p['remaining_cents']-t['unallocated_cents'])
      score+=round(10*max(0,1-distance/max(1,p['plan_cents'],t['unallocated_cents'])))
      if score>=10:t['suggestions'].append({'position_id':p['position_id'],'name':p['name'],'score':score})
     t['suggestions'].sort(key=lambda s:-s['score'])
   result={'month':month,'positions':item_list,'transactions':transactions,'links':links,'unassigned_count':sum(1 for t in transactions if t['unallocated_cents']>0),'unassigned_cents':sum(t['unallocated_cents'] for t in transactions),'status':'linked_only','note':'Ist-Werte je Planposition umfassen ausschließlich ausdrücklich zugeordnete Buchungen.'}
   if include_summary:result['monthly_summary']=monthly_summary(db,month,item_list,transactions,tables,date.today())
   result['plan_status']=(result['monthly_summary']['plan_status'] if include_summary
                          else _plan_status(db, month, item_list, tables))
   return result
  if op not in ('assign','remove','remove_transaction'):raise HomeAssistantError('Unbekannte Zuordnungsaktion')
  db.execute('BEGIN IMMEDIATE')
  def unlocked(ident):
   tx=db.execute('SELECT account_id,transfer_id FROM ft_transactions WHERE id=?',(ident,)).fetchone()
   if tx:
    ids=[tx['account_id']]
    if tx['transfer_id']:
     ids.extend(r[0] for r in db.execute('SELECT account_id FROM ft_transactions WHERE transfer_id=?',(tx['transfer_id'],)))
    ledger._ensure_open(db,month,ids)
  if op=='remove_transaction':
   tid=str(data.get('transaction_id') or '')
   if not tid:raise HomeAssistantError('Buchung nicht angegeben')
   unlocked(tid)
   existing=[dict(r) for r in db.execute('SELECT * FROM ft4_plan_actual_links WHERE month=? AND transaction_id=?',(month,tid))]
   db.execute('DELETE FROM ft4_plan_actual_links WHERE month=? AND transaction_id=?',(month,tid))
   if existing:ledger._audit(db,'plan_actual_remove_transaction',{'month':month,'transaction_id':tid,'links':existing})
   return {'removed':True,'count':len(existing),'transaction_id':tid}
  if op=='remove':
   link=db.execute('SELECT * FROM ft4_plan_actual_links WHERE id=? AND month=?',(str(data.get('link_id') or ''),month)).fetchone()
   if not link:raise HomeAssistantError('Zuordnung nicht gefunden')
   unlocked(link['transaction_id'])
   link_data=dict(link)
   db.execute('DELETE FROM ft4_plan_actual_links WHERE id=?',(link['id'],))
   ledger._audit(db,'plan_actual_remove',{'month':month,'link_id':link_data['id'],'position_id':link_data['position_id'],'transaction_id':link_data['transaction_id'],'amount_cents':link_data['amount_cents']})
   return {'removed':True}
  pid=str(data.get('position_id') or '');tid=str(data.get('transaction_id') or '')
  p=position_in_snapshot(db,month,pid)
  if not p:raise HomeAssistantError('Planposition nicht vorhanden')
  tx=db.execute("SELECT * FROM ft_transactions WHERE id=? AND voided=0 AND kind IN ('expense','income','transfer')",(tid,)).fetchone()
  if not tx:raise HomeAssistantError('Aktive Buchung nicht gefunden')
  unlocked(tid)
  if tx['kind']=='transfer' and tx['amount_cents']>=0:raise HomeAssistantError('Nur die Ausgangsseite der Umbuchung zuordnen.')
  if tx['booked'][:7]!=month or ('saving_transfer' if tx['kind']=='transfer' else tx['kind'])!=p['kind']:raise HomeAssistantError('Buchung und Planposition müssen Monat und Buchungsart teilen')
  amount=data.get('amount_cents')
  if type(amount)!=int or amount<=0:raise HomeAssistantError('Ungültiger Zuordnungsbetrag')
  already=db.execute('SELECT COALESCE(SUM(amount_cents),0) FROM ft4_plan_actual_links WHERE transaction_id=?',(tid,)).fetchone()[0]
  if amount>abs(tx['amount_cents'])-already:raise HomeAssistantError('Der Buchungsbetrag darf nicht mehrfach angerechnet werden')
  if db.execute('SELECT 1 FROM ft4_plan_actual_links WHERE month=? AND position_id=? AND transaction_id=?',(month,pid,tid)).fetchone():raise HomeAssistantError('Zuordnung bereits vorhanden; zunächst entfernen')
  ident=uuid4().hex
  created=now()
  db.execute('INSERT INTO ft4_plan_actual_links VALUES(?,?,?,?,?,?)',(ident,month,pid,tid,amount,created))
  ledger._audit(db,'plan_actual_assign',{'month':month,'link_id':ident,'position_id':pid,'position_name':p.get('name'),'transaction_id':tid,'amount_cents':amount,'origin':str(data.get('origin') or '')})
  return {'id':ident,'assigned':True}
