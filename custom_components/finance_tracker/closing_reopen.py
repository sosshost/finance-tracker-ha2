"""Reopen one month's closing atomically, retaining entered bank balances."""
import json
from uuid import uuid4
from homeassistant.exceptions import HomeAssistantError
from .ledger import now, validate_month


def reopen_closing(ledger, db, data):
    # Called inside Ledger._operation's BEGIN IMMEDIATE transaction.
    if ledger.read_only:
        raise HomeAssistantError('Schreibberechtigung zum Aufheben des Monatsabschlusses erforderlich')
    month = validate_month(data.get('month'))
    closings = [dict(row) for row in db.execute(
        'SELECT * FROM ft_closings WHERE month=? ORDER BY account_id', (month,))]
    if not closings:
        raise HomeAssistantError('Für diesen Monat ist kein Abschluss zum Aufheben vorhanden')
    stamp = now()
    for row in closings:
        aid = row['account_id']
        # A newer, explicitly saved draft must not be overwritten.
        db.execute('INSERT INTO ft_closing_drafts(month,account_id,actual_cents) VALUES(?,?,?) '
                   'ON CONFLICT(month,account_id) DO NOTHING', (month, aid, row['actual_cents']))
        actual = db.execute('SELECT actual_cents FROM ft_closing_drafts WHERE month=? AND account_id=?',
                            (month, aid)).fetchone()[0]
        payload = {'month': month, 'account_id': aid, 'closing_snapshot': row,
                   'before': {'actual': row['actual_cents'], 'calculated': row['calculated_cents']},
                   'after': {'actual': actual, 'calculated': row['calculated_cents']},
                   'status': 'reopened', 'actor': ledger.actor}
        ledger._audit(db, 'reopen_closing', payload)
        db.execute('INSERT INTO ft_closing_history VALUES(?,?,?,?,?,?)',
                   (uuid4().hex, month, stamp, data.get('_actor', ''), 'reopen_closing',
                    json.dumps(payload, ensure_ascii=False)))
    db.execute('DELETE FROM ft_closings WHERE month=?', (month,))
    return {'reopened': True, 'month': month, 'accounts': len(closings), 'balances_retained': True}
