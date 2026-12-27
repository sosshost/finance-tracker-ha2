"""Read-only three-day cash forecast and persistent daily push suppression."""
from __future__ import annotations

import asyncio
import json
import logging
import sqlite3
from collections import defaultdict
from contextlib import closing
from datetime import date, timedelta
from pathlib import Path
from tempfile import NamedTemporaryFile
from threading import RLock

from homeassistant.util import dt as dt_util

from .closing_balance import balance
from .const import DOMAIN
from .finance_planning import planning_rows
from .interest import _allocated_amount
from .ledger import Ledger
from .notification_settings import enabled
from .plan_actual import _plan_meta, active_links

_LOGGER = logging.getLogger(__name__)
THRESHOLD_CENTS = 10_000
HORIZON_DAYS = 3
ADAPTER = 'ha20_finance_tracker_kontowarnung'
_LOCK = RLock()


def _debit_date(db, tables, month, pid):
    row = None
    if 'ft5_debit_positions' in tables:
        row = db.execute('SELECT enabled,day FROM ft5_debit_positions WHERE month=? AND position_id=?', (month, pid)).fetchone()
    if row is None and pid.startswith('tpl:') and 'ft5_debit_templates' in tables:
        row = db.execute('SELECT enabled,day FROM ft5_debit_templates WHERE template_id=?', (pid[4:],)).fetchone()
    if not row or not row['enabled'] or not row['day']:
        return None
    first = date.fromisoformat(month + '-01')
    last = (first.replace(day=28) + timedelta(days=4)).replace(day=1) - timedelta(days=1)
    return first.replace(day=min(row['day'], last.day))


def forecast(db, today):
    """One read snapshot; preserve all stored plans, allocations and transactions."""
    end = today + timedelta(days=HORIZON_DAYS)
    tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    accounts = {r['id']: dict(r) for r in db.execute('SELECT * FROM ft_accounts')}
    meta = {r['account_id']: dict(r) for r in db.execute('SELECT * FROM ft_account_meta')} if 'ft_account_meta' in tables else {}
    def monitoring(aid):
        m=meta.get(aid,{})
        configured=m.get('monitor_enabled')
        return bool(configured) if configured is not None else m.get('account_type')=='Girokonto'
    giro = {aid for aid, a in accounts.items() if a['active'] and a['opening_date'] <= today.isoformat() and monitoring(aid)}
    movements = defaultdict(list)
    undated = defaultdict(list)
    unresolved = []
    months = sorted({(today + timedelta(days=i)).isoformat()[:7] for i in range(HORIZON_DAYS + 1)})
    released = {r[0] for r in db.execute("SELECT month FROM ft3_plan_months WHERE status='released'")} if 'ft3_plan_months' in tables else set()
    # Already entered future transactions retain their value dates and must not
    # be counted again through the allocated part of a plan position.
    for t in db.execute('SELECT id,booked,account_id,amount_cents,description,kind FROM ft_transactions WHERE voided=0 AND booked>? AND booked<=?', (today.isoformat(), end.isoformat())):
        if t['account_id'] in giro:
            movements[t['account_id']].append({'id':t['id'], 'date':t['booked'], 'amount_cents':t['amount_cents'],
                'name':t['description'], 'kind':t['kind'], 'source':'future_transaction', 'overdue':False})
    for month in months:
        if month not in released:
            continue
        _, assigned, manual, template = _plan_meta(db, month)
        skipped = {(r[0],r[1]) for r in db.execute("SELECT source_name,kind FROM ft3_proposal_decisions WHERE month=? AND status='skipped'",(month,))} if 'ft3_proposal_decisions' in tables else set()
        for p in planning_rows(db, month, tables):
            pid, kind = p['position_id'], p['kind']
            if kind not in ('expense','income','saving_transfer') or not p.get('amount_cents'):
                continue
            links = active_links(db,month,pid) if 'ft4_plan_actual_links' in tables else []
            remaining = max(0,abs(p['amount_cents'])-_allocated_amount(links))
            if not remaining or (not links and (p['name'],kind) in skipped):
                continue
            source = assigned.get(pid)
            target = (template if pid.startswith('tpl:') else manual).get(pid)
            day = _debit_date(db,tables,month,pid)
            legs = [(source,remaining if kind=='income' else -remaining)]
            if kind=='saving_transfer':
                legs.append((target,remaining))
            # Never credit a transfer with a missing/inactive opposite leg.
            if any(not accounts.get(aid) or not accounts[aid]['active'] or
                   accounts[aid]['opening_date'] > (day or end).isoformat() for aid,_ in legs) or (kind=='saving_transfer' and source==target):
                unresolved.append({'month':month,'position_id':pid,'name':p['name']})
                continue
            if day and day>end:
                continue
            for aid,signed in legs:
                if aid not in giro:
                    continue
                item={'id':pid,'date':max(day,today).isoformat() if day else None,
                      'planned_date':day.isoformat() if day else None,'amount_cents':signed,
                      'name':p['name'],'kind':kind,'source':'open_plan','overdue':bool(day and day<today)}
                (movements if day else undated)[aid].append(item)
    rows=[]
    for aid in sorted(giro):
        a, m = accounts[aid], meta[aid]
        threshold=m.get('monitor_threshold_cents')
        threshold=THRESHOLD_CENTS if threshold is None else int(threshold)
        current = balance(db,a,today.isoformat())
        value=current; daily=[];first_breach=None;minimum=current
        flows=sorted(movements[aid],key=lambda x:(x['date'],x['amount_cents'],x['name'],x['id']))
        for i in range(HORIZON_DAYS+1):
            day=(today+timedelta(days=i)).isoformat()
            value+=sum(p['amount_cents'] for p in flows if p['date']==day)
            daily.append({'date':day,'balance_cents':value})
            minimum=min(minimum,value)
            if first_breach is None and value<threshold and value<current:
                first_breach={'date':day,'balance_cents':value}
        causing=[p for p in flows if first_breach and p['date']<=first_breach['date'] and p['amount_cents']<0]
        rows.append({'account_id':aid,'account_name':m.get('display_name') or a['name'],
                     'bank':m.get('bank') or '', 'owner':m.get('owner') or '',
                     'threshold_cents':threshold,'current_cents':current,'minimum_cents':minimum,'end_cents':value,
                     'daily':daily,'movements':flows,'undated':undated[aid],
                     'risk':bool(first_breach and causing),'first_breach':first_breach,
                     'causing':causing})
    alerts = []
    remaining_days = ((today.replace(day=28)+timedelta(days=4)).replace(day=1)-today).days-1
    month = today.isoformat()[:7]
    for aid, m in meta.items():
        a = accounts.get(aid)
        if not m.get('inflow_enabled') or not a or not a['active'] or a['opening_date'] > today.isoformat():
            continue
        if not (m['inflow_final'] if remaining_days == 0 else remaining_days <= m['inflow_days']):
            continue
        received = db.execute("""SELECT COALESCE(SUM(amount_cents),0) FROM ft_transactions
            WHERE account_id=? AND voided=0 AND booked BETWEEN ? AND ?
            AND kind IN ('income','transfer') AND amount_cents>0""",
            (aid,month+'-01',today.isoformat())).fetchone()[0]
        if received < m['inflow_goal']:
            alerts.append(dict(account_id=aid, owner=m.get('owner') or '',
                account_name=m.get('display_name') or a['name'], bank=m.get('bank') or '',
                received=received, goal=m['inflow_goal'], phase='final' if not remaining_days else 'early'))
    return {'inflow_alerts':alerts,'as_of':today.isoformat(),'through':end.isoformat(),'accounts':rows,'missing_plan_months':[m for m in months if m not in released],
            'unresolved':unresolved, 'source':'Finance Tracker – gebuchte Kontostände und freigegebene Planreste'}


def preview(hass, today=None):
    today=today or dt_util.now().date()
    path=Ledger(hass).path
    with closing(sqlite3.connect(path.as_uri()+'?mode=ro',uri=True,timeout=5)) as db, db:
        db.row_factory=sqlite3.Row
        db.execute('PRAGMA query_only=ON')
        db.execute('BEGIN')
        return forecast(db,today)


def _money(cents):
    return ('−' if cents<0 else '')+f'{abs(cents)//100:,}'.replace(',','.')+f',{abs(cents)%100:02d} €'


def _day(value):
    return date.fromisoformat(value).strftime('%d.%m.%Y')


def message(row, report):
    if 'phase' in row:
        title = 'Mindestgeldeingang · ' + ('Monatsende' if row['phase']=='final' else 'Vorwarnung')
        identity = ' · '.join(filter(None,[row['owner'],row['bank'],row['account_name']]))
        body = (f"{identity} · Stand {_day(report['as_of'])}\n"
                f"Gebucht {_money(row['received'])} von {_money(row['goal'])}. "
                f"Es fehlen {_money(row['goal']-row['received'])}.")
        return dict(kontoinhaber=row['owner'],titel=title,nachricht=body,push_nachricht=body)
    breach=row['first_breach']
    title='Kontostand: unter '+_money(row['threshold_cents'])+' erwartet'
    identity=' · '.join(x for x in [row['owner'],row['bank'],row['account_name']] if x)
    short=[identity, f"FT-Stand {_money(row['current_cents'])} → {_money(breach['balance_cents'])} am {_day(breach['date'])}"]
    incoming=sum(p['amount_cents'] for p in row['movements'] if p['date']<=breach['date'] and p['amount_cents']>0)
    if incoming:short.append('Berücksichtigte Eingänge: '+_money(incoming))
    for p in row['causing'][:3]:
        short.append(f"{_day(p['date'])}: {p['name']} {_money(p['amount_cents'])}")
    if len(row['causing'])>3:
        short.append(f"+ {len(row['causing'])-3} weitere Belastungen; Details in der Mitteilungszentrale.")
    detailed=[identity,f"Stand im Finance Tracker am {_day(report['as_of'])}: {_money(row['current_cents'])}",
              f"Erste erwartete Unterschreitung: {_day(breach['date'])} – {_money(breach['balance_cents'])}",
              f"Niedrigster erwarteter Tagesendstand bis {_day(report['through'])}: {_money(row['minimum_cents'])}",
              '', 'Berücksichtigte Buchungen (zeitlich geordnet):']
    for p in row['movements']:
        notes=[]
        if p['overdue']: notes.append('überfällig seit '+_day(p['planned_date']))
        notes.append('offener Planrest' if p['source']=='open_plan' else 'bereits erfasste zukünftige Buchung')
        detailed.append(f"{_day(p['date'])} · {p['name']} · {_money(p['amount_cents'])} ({'; '.join(notes)})")
    notes=[]
    if row['undated']:
        notes.append(f"{len(row['undated'])} offene Position(en) ohne belastbaren Termin nicht in der Dreitagesrechnung: "+'; '.join(p['name']+' '+_money(p['amount_cents']) for p in row['undated']))
    if report['missing_plan_months']:
        notes.append('Kein freigegebener Monatsplan für '+', '.join(report['missing_plan_months']))
    if report['unresolved']:
        notes.append(f"{len(report['unresolved'])} Planposition(en) wegen ungeklärter Kontozuordnung nicht berücksichtigt.")
    if any(p['overdue'] for p in row['movements']):
        notes.append('Überfällige offene Planreste sind vorsorglich heute angesetzt.')
    detailed+=['','Planvorschau anhand des Finance Trackers, kein abgerufener Banksaldo. Tagesendsalden; die Reihenfolge innerhalb eines Tages ist unbekannt.']
    if notes:
        detailed+=['','Einschränkungen:',*notes]
        short.append('Vorschau unvollständig – Details in der Mitteilungszentrale.')
    return {'kontoinhaber':row['owner'],'titel':title,'nachricht':'\n'.join(detailed),'push_nachricht':'\n'.join(short)}


def _state_path(hass):
    return Path(hass.config.path('finance/liquidity_notifications.json'))


def pending(hass, report):
    with _LOCK:
        try: state=json.loads(_state_path(hass).read_text(encoding='utf-8'))
        except FileNotFoundError: state={}
        if not isinstance(state,dict): raise ValueError('Ungültiger Kontowarnungsstatus')
        out=[]
        for row in report['accounts']:
            old=state.get(row['account_id'],{})
            stage=2 if row['minimum_cents']<0 else 1
            if row['risk'] and (old.get('date')!=report['as_of'] or old.get('owner')!=row['owner'] or stage>old.get('stage',0)):
                out.append(row)
        for row in report.get('inflow_alerts', []):
            key = 'inflow:'+row['phase']+':'+row['account_id']
            if state.get(key,{}).get('date','')[:7] != report['as_of'][:7]:
                out.append(row)
        return out


def mark_attempted(hass, row, today):
    with _LOCK:
        path=_state_path(hass)
        try: state=json.loads(path.read_text(encoding='utf-8'))
        except FileNotFoundError: state={}
        if not isinstance(state,dict): raise ValueError('Ungültiger Kontowarnungsstatus')
        if 'phase' in row:
            state['inflow:'+row['phase']+':'+row['account_id']]={'date':today}
        else:
            state[row['account_id']]={'date':today,'owner':row['owner'],'stage':2 if row['minimum_cents']<0 else 1}
        path.parent.mkdir(parents=True,exist_ok=True)
        temp=None
        try:
            with NamedTemporaryFile(mode='w',encoding='utf-8',dir=path.parent,delete=False) as f:
                temp=Path(f.name);json.dump(state,f,ensure_ascii=False)
            temp.replace(path)
        finally:
            if temp is not None:temp.unlink(missing_ok=True)


async def async_check(hass, _now=None):
    """Serialise startup/hourly checks; mark only accepted adapter calls."""
    runtime=hass.data.setdefault(DOMAIN,{})
    lock=runtime.setdefault('liquidity_lock',asyncio.Lock())
    if lock.locked(): return
    async with lock:
        local=dt_util.now()
        if not 8<=local.hour<=20 or not await hass.async_add_executor_job(enabled,hass,'liquidity'):
            return
        if not hass.services.has_service('script',ADAPTER):
            if not runtime.get('liquidity_adapter_missing'):
                _LOGGER.warning('Finance Tracker Kontowarnung: Script %s fehlt; kein Versand',ADAPTER)
                runtime['liquidity_adapter_missing']=True
            return
        runtime['liquidity_adapter_missing']=False
        try:
            report=await hass.async_add_executor_job(preview,hass)
            rows=await hass.async_add_executor_job(pending,hass,report)
            for row in rows:
                try:
                    result=await hass.services.async_call('script',ADAPTER,message(row,report),blocking=True,return_response=True)
                    if isinstance(result,dict) and result.get('empfaenger'):
                        await hass.async_add_executor_job(mark_attempted,hass,row,report['as_of'])
                except Exception as exc:
                    _LOGGER.error('Finance Tracker Kontowarnung konnte nicht zugestellt werden (%s)', type(exc).__name__)
        except Exception as exc:
            _LOGGER.error('Finance Tracker Kontovorschau fehlgeschlagen (%s)', type(exc).__name__)
