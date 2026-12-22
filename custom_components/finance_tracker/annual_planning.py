"""Read-only annual planning matrix, based on explicit plans and active ledger data."""
from contextlib import closing
from datetime import date
import calendar
from pathlib import Path
import sqlite3

from .finance_planning import planning_rows, monthly_result
from .closing_balance import closing_progress


def read_annual(path, months):
    if not isinstance(months, list) or len(months) > 12:
        raise ValueError("Maximal 12 Monate auswählen")
    for month in months:
        if not isinstance(month, str) or len(month) != 7 or date.fromisoformat(month + "-01").isoformat()[:7] != month:
            raise ValueError("Ungültiger Monat")
    with closing(sqlite3.connect(Path(path).resolve().as_uri() + '?mode=ro', uri=True, timeout=5)) as db:
        db.row_factory = sqlite3.Row
        db.execute('PRAGMA query_only=ON')
        db.execute('BEGIN')
        tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        result = []
        for month in sorted(set(months)):
            plan = db.execute('SELECT status FROM ft3_plan_months WHERE month=?', (month,)).fetchone() if 'ft3_plan_months' in tables else None
            planned = bool(plan and plan['status'] in ('draft', 'released'))
            released = bool(plan and plan['status'] == 'released')
            rows = planning_rows(db, month, tables) if planned else []
            positions = [r for r in rows if r['kind'] in ('income', 'expense', 'saving_transfer') and r.get('amount_cents')]
            links = dict(db.execute("""SELECT l.position_id,SUM(l.amount_cents) FROM ft4_plan_actual_links l
                JOIN ft_transactions t ON t.id=l.transaction_id WHERE l.month=? AND t.voided=0 GROUP BY l.position_id""", (month,))) if 'ft4_plan_actual_links' in tables else {}
            skipped = {(r[0],r[1]) for r in db.execute("SELECT source_name,kind FROM ft3_proposal_decisions WHERE month=? AND status='skipped'", (month,))} if 'ft3_proposal_decisions' in tables else set()
            mapped = {r[0] for r in db.execute('SELECT position_id FROM ft_interest_plan WHERE month=?', (month,))} if 'ft_interest_plan' in tables else set()
            # A position is covered once an active allocation exists, however small.
            # Explicitly skipped proposals are waived, not outstanding requirements.
            covered = sum(links.get(r['position_id'], 0) > 0 or (r['position_id'] not in mapped and (r['name'], r['kind']) in skipped)
                          for r in positions) if released else 0
            remaining = len(positions) - covered if released else None
            booked = released and bool(positions) and remaining == 0
            closed, closing_entered, closing_required = closing_progress(db, month, tables)
            closing_started = not closed and closing_entered > 0
            actual = db.execute("""SELECT COALESCE(SUM(CASE WHEN kind='income' THEN amount_cents ELSE 0 END),0),
                COALESCE(SUM(CASE WHEN kind='expense' THEN amount_cents ELSE 0 END),0), COUNT(*)
                FROM ft_transactions WHERE booked LIKE ? AND voided=0""", (month+'%',)).fetchone()
            booking_started = released and (covered > 0 or actual[2] > 0) and not booked
            status = 'closed' if closed else 'closing_started' if closing_started else 'booked' if booked else 'booking_started' if booking_started else 'released' if released else 'planned' if planned else 'none'
            result.append(dict(month=month, planned=planned, released=released, booked=booked, closed=closed,
                status=status, remaining=remaining, positions=len(positions), covered=covered,
                booking_started=booking_started, closing_started=closing_started, closing_entered=closing_entered, closing_required=closing_required,
                plan_income=sum(r['amount_cents'] or 0 for r in rows if r['kind']=='income') if planned else None,
                plan_expense=sum(abs(r['amount_cents'] or 0) for r in rows if r['kind']=='expense') if planned else None,
                actual_income=int(actual[0]), actual_expense=abs(int(actual[1])),
                balance_result=monthly_result(db,month,tables,planned=planned,rows=rows)))
        return {'revision': 2, 'balance_revision': 1, 'months': result}
