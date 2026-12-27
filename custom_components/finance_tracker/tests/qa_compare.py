"""Public query results before/after, one disposable DB, no production data."""

import importlib, sys, types, json, sqlite3
from pathlib import Path
from unittest.mock import patch
from qa_ha import main
from qa_month import seed, M
from qa_perf import load


def compare(path, aid, other):
    from custom_components.finance_tracker import finance_planning as current

    ref = Path(sys.argv[1]).resolve()
    assert json.loads((ref / "manifest.json").read_text())["version"] == "4.6.0-dev.13"
    package = types.ModuleType("control_ft")
    package.__path__ = [str(ref)]
    sys.modules[package.__name__] = package
    old = importlib.import_module("control_ft.finance_planning")
    original = sqlite3.connect
    statements = []

    def traced(*args, **kw):
        conn = original(*args, **kw)
        conn.set_trace_callback(lambda s: statements.append(s.split()[0]))
        return conn

    def queries(dataset):
        counts = []
        for month in ("2024-02", "2025-11", M, "2026-12", "2027-01"):
            with patch.object(sqlite3, "connect", traced):
                statements.clear()
                before = old.read_planning(path, month)
                n = len(statements)
                statements.clear()
                after = current.read_planning(path, month)
                counts.append((n, len(statements)))
                assert before == after, (dataset, month, [k for k in before if before[k] != after[k]])
        print("PASS 5 full reports", dataset, counts)
        return counts

    queries("small")
    load(path, aid)
    large = queries("36 months")
    with sqlite3.connect(path) as db:
        db.execute("DELETE FROM ft_closings WHERE month='2024-01'")
        db.execute("INSERT INTO ft_closing_drafts VALUES('2024-01',?,123)", (aid,))
        db.execute("UPDATE ft_accounts SET opening_date='2025-12-01' WHERE id=?", (other,))
        db.execute("UPDATE ft_transactions SET voided=1 WHERE id='t4-0'")
        db.execute("UPDATE ft_closings SET actual_cents=0 WHERE month='2025-04'")
        db.execute("UPDATE ft_closings SET actual_cents=-200 WHERE month='2025-06'")
        db.execute("INSERT INTO ft3_plan_months VALUES('2027-01','draft','x','x')")
        db.execute("INSERT INTO ft3_plan_months VALUES('2025-12','draft','x','x')")
        db.execute("INSERT INTO ft_closings VALUES('2025-12',?,50000,50000,'x',0,0)", (other,))
    queries("gaps, partial closing, same-month opening, zero plan")
    assert all(now < then for then, now in large), "no reduction in calls"


async def baseline(hass, entry, admin, user, reader):
    aid, b, *_ = await seed(user)
    await hass.async_add_executor_job(compare, hass.config.path("finance/household_v2.db"), aid, b)


if __name__ == "__main__":
    main(baseline)
