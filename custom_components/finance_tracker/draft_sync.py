"""Compare a single draft to recurring templates without recreating the plan."""
import json
from homeassistant.exceptions import HomeAssistantError
from .closing_balance import closing_progress
from .direct_debit import save as save_debit, _validate
from .plan_templates import verify
from .ledger import now


def reconcile(db, month, data, apply, admin, only=None):
    # Re-read both sides within the same transaction as the writes.
    if only is None:
        db.execute('BEGIN IMMEDIATE' if apply else 'BEGIN')
    plan = db.execute('SELECT status,created FROM ft3_plan_months WHERE month=?', (month,)).fetchone()
    if not plan or plan['status'] != 'draft':
        raise HomeAssistantError('Nur vorhandene Planentwürfe können aktualisiert werden.')
    tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    if closing_progress(db, month, tables)[0]:
        raise HomeAssistantError('Der Monat ist abgeschlossen.')
    required = {'ft4_plan_transfer_targets','ft4_transfer_template_targets','ft5_debit_templates'}
    if not required <= tables:
        raise HomeAssistantError('Bitte zuerst die Monatsvorlage öffnen und erneut versuchen.')
    protected = set()
    for table in ('ft4_plan_actual_links','ft_interest_plan','ft5_debit_runs'):
        if table in tables:
            protected.update(r[0] for r in db.execute(
                f'SELECT position_id FROM {table} WHERE month=?', (month,)))
    decisions = set()
    if 'ft3_proposal_decisions' in tables:
        decisions = {tuple(r) for r in db.execute(
            'SELECT source_name,kind FROM ft3_proposal_decisions WHERE month=?', (month,))}
    accounts = dict(db.execute('SELECT id,name FROM ft_accounts'))
    categories = dict(db.execute('SELECT id,name FROM ft_categories'))
    archived = {r[0] for r in db.execute('SELECT id FROM ft_category_archive')}
    items = {r['template_id']:r for r in db.execute(
        'SELECT * FROM ft3_template_plan_items WHERE month=?', (month,))}
    targets = dict(db.execute('SELECT template_id,to_account_id FROM ft4_plan_transfer_targets WHERE month=?',(month,)))
    desired = dict(db.execute('SELECT template_id,to_account_id FROM ft4_transfer_template_targets'))
    debits = {r['position_id']:r for r in db.execute('SELECT * FROM ft5_debit_positions WHERE month=?',(month,))}
    defaults = {r['template_id']:r for r in db.execute('SELECT * FROM ft5_debit_templates')}

    def values(row, target, debit):
        enabled = bool(debit and debit['enabled'])
        return dict(amount_cents=row['amount_cents'],category_id=row['category_id'],
                    account_id=row['account_id'],to_account_id=target,
                    account=accounts.get(row['account_id']),target=accounts.get(target),
                    category=categories.get(row['category_id']),debit_enabled=enabled,
                    debit_day=debit['day'] if enabled else None,
                    debit_automatic=bool(enabled and debit['automatic']))

    changes = []
    query = 'SELECT * FROM ft3_templates'
    for t in db.execute(query + (' WHERE id=?' if only else ' ORDER BY name,id'), (only,) if only else ()):
        tid, kind = t['id'], t['kind']
        pid = 'tpl:' + tid
        item = items.get(tid)
        active = t['active'] and not t['deleted'] and month[5:] in json.loads(t['months'])
        old = values(item, targets.get(tid), debits.get(pid, defaults.get(tid))) if item else None
        new = values(t, desired.get(tid) if kind=='saving_transfer' else None, defaults.get(tid)) if active else None
        if old == new:
            continue
        reason = ''
        if pid in protected or (t['name'],kind) in decisions:
            reason = 'Zuordnung, Buchung oder Vorschlagsentscheidung vorhanden'
        elif not admin and any(v and v['debit_enabled'] for v in (old,new)):
            reason = 'Lastschrift erfordert Administratorrechte'
        elif new:
            try:
                aid, target = new['account_id'], new['to_account_id']
                verify(db,kind,new['category_id'],aid)
                if new['category_id'] in archived:
                    raise HomeAssistantError('Kategorie archiviert')
                if kind=='saving_transfer':
                    if not aid or not target or target==aid:
                        raise HomeAssistantError('Umbuchung benötigt zwei unterschiedliche Konten')
                    verify(db,kind,None,target)
                _validate(db,kind,new['debit_enabled'],new['debit_day'],new['debit_automatic'],aid,target)
                if new['debit_enabled'] and (defaults[tid]['account_id'],defaults[tid]['to_account_id'])!=(aid,target):
                    raise HomeAssistantError('Lastschriftkonto in der Vorlage prüfen')
            except HomeAssistantError as exc:
                reason = str(exc)
        changes.append(dict(id=tid,name=t['name'],kind=kind,old=old,new=new,
                            custom=bool(item and item['customized']),blocked=reason))

    preview = dict(month=month,created=plan['created'],changes=changes)
    if not apply:
        return preview
    if data.get('preview') != preview:
        raise HomeAssistantError('Entwurf oder Vorlage hat sich geändert. Bitte erneut vergleichen.')
    selected = data.get('selected')
    allowed = {c['id']:c for c in changes if not c['blocked']}
    if not isinstance(selected,list) or not selected or any(
            not isinstance(i,str) or i not in allowed for i in selected) or len(set(selected))!=len(selected):
        raise HomeAssistantError('Ungültige Auswahl für den Vorlagenabgleich.')
    for tid in selected:
        change = allowed[tid]
        new = change['new']
        pid = 'tpl:' + tid
        db.execute('DELETE FROM ft4_plan_transfer_targets WHERE month=? AND template_id=?',(month,tid))
        if new is None:
            db.execute('DELETE FROM ft5_debit_positions WHERE month=? AND position_id=?',(month,pid))
            db.execute('DELETE FROM ft3_template_plan_items WHERE month=? AND template_id=?',(month,tid))
            continue
        db.execute('''INSERT INTO ft3_template_plan_items
            (month,template_id,amount_cents,category_id,account_id,customized) VALUES(?,?,?,?,?,0)
            ON CONFLICT(month,template_id) DO UPDATE SET amount_cents=excluded.amount_cents,
            category_id=excluded.category_id,account_id=excluded.account_id,customized=0''',
            (month,tid,new['amount_cents'],new['category_id'],new['account_id']))
        if new['to_account_id']:
            db.execute('INSERT INTO ft4_plan_transfer_targets VALUES(?,?,?)',(month,tid,new['to_account_id']))
        save_debit(db,month,pid,change['kind'],new)
    db.execute('UPDATE ft3_plan_months SET updated=? WHERE month=?',(now(),month))
    return {'updated':len(selected)}


def template_drafts(db, data, apply, admin):
    """One template across selected drafts, with a single commit or rollback."""
    tid = data.get('template_id')
    if not isinstance(tid, str) or not tid:
        raise HomeAssistantError('Vorlagen-ID fehlt.')
    db.execute('BEGIN IMMEDIATE' if apply else 'BEGIN')
    if not db.execute('SELECT 1 FROM ft3_templates WHERE id=? AND deleted=0', (tid,)).fetchone():
        raise HomeAssistantError('Vorlage nicht mehr vorhanden.')
    if not apply:
        previews = []
        months = db.execute("SELECT month FROM ft3_plan_months WHERE status='draft' ORDER BY month")
        for (month,) in months:
            if closing_progress(db, month)[0]:
                continue
            preview = reconcile(db, month, {}, False, admin, only=tid)
            if preview['changes']:
                previews.append(preview)
        return {'drafts': previews}
    chosen = data.get('drafts')
    if not isinstance(chosen, list) or not chosen:
        raise HomeAssistantError('Bitte mindestens einen Entwurf auswählen.')
    seen = set()
    for preview in chosen:
        month = preview.get('month') if isinstance(preview, dict) else None
        if not isinstance(month, str) or month in seen:
            raise HomeAssistantError('Ungültige Monatsauswahl.')
        seen.add(month)
        reconcile(db, month, {'preview': preview, 'selected': [tid]}, True, admin, only=tid)
    return {'updated': len(seen)}
