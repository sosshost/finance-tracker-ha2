"""Reproducible, synthetic control month via actual Core WebSockets."""

from qa_ha import main
import sqlite3
from contextlib import closing

M = "2026-11"


def snapshot(path):
    with closing(sqlite3.connect(path)) as db:
        assert db.execute("pragma integrity_check").fetchone() == ("ok",)
        assert not db.execute("pragma foreign_key_check").fetchall()
        tables = (
            "ft_accounts",
            "ft_transactions",
            "ft4_plan_actual_links",
            "ft_closings",
            "ft_closing_drafts",
            "ft_closing_history",
            "ft3_plan_months",
            "ft_audit",
            "ft3_plan_values",
        )
        return {t: db.execute(f"SELECT * FROM {t} ORDER BY rowid").fetchall() for t in tables}


async def seed(c):
    ids = []
    for name, value in [("A", 100000), ("B", 50000)]:
        aid = (
            await c("v2", "add_account", dict(name=name, opening_date="2026-10-01", opening_cents=value))
        )["id"]
        ids.append(aid)
        await c("v2", "save_closing_draft", dict(month="2026-10", account_id=aid, actual_cents=value))
    await c("v2", "confirm_closing", dict(month="2026-10"))
    a, b = ids
    await c("plan_edit", "create", dict(month=M))
    rows = []
    for kind, name, value in [("income", "Testzufluss", 200000), ("expense", "Testaufwand", 15000)]:
        cid = (await c("v2", "add_category", dict(name=name, kind=kind)))["id"]
        item = dict(account_id=a, category_id=cid, kind=kind, amount_cents=value)
        pid = (await c("plan_edit", "add_position", dict(month=M, name=name, **item)))["position_id"]
        rows.append((pid, dict(item, booked=M + "-04", description=name)))
    await c("plan_edit", "release", dict(month=M))
    for (pid, item), amount in zip(rows, [200000, 12000]):
        item["amount_cents"] = amount
        tx = await c("v2", "add_transaction", item)
        await c(
            "plan_actual",
            "assign",
            dict(month=M, position_id=pid, transaction_id=tx["id"], amount_cents=amount),
        )
    transfer = await c("v2", "transfer", dict(booked=M + "-10", from_id=a, to_id=b, amount_cents=30000))
    return a, b, tx["id"], item, transfer


async def month(hass, entry, admin, user, reader):
    c = user
    a, b, tid, item, transfer = await seed(c)
    path = hass.config.path("finance/household_v2.db")

    async def verify(expense, closed):
        view = await reader("v2", "overview", dict(month=M))
        assert (view["income_cents"], view["expense_cents"]) == (200000, expense)
        assert {r["id"]: r["month_end_cents"] for r in view["accounts"]} == {
            a: 270000 - expense,
            b: 80000,
        }
        assert view["total_cents"] == 350000 - expense
        assert len(view["transactions"]) == 3 and len(view["account_transactions"]) == 4
        legs = {
            t["account_id"]: t["amount_cents"]
            for t in view["account_transactions"]
            if t["kind"] == "transfer"
        }
        assert legs == {a: -30000, b: 30000}
        for aid, delta in [(a, 170000 - expense), (b, 30000)]:
            assert (
                sum(t["amount_cents"] for t in view["account_transactions"] if t["account_id"] == aid)
                == delta
            )
        plan = await c("plan_actual", "list", dict(month=M, include_summary=True))
        assert len(plan["links"]) == 2
        position = next(p for p in plan["positions"] if p["kind"] == "expense")
        assert [position[k] for k in ("plan_cents", "actual_cents", "remaining_cents")] == [
            15000,
            expense,
            15000 - expense,
        ]
        assert plan["monthly_summary"]["closed"] == closed
        annual = (await reader("annual_planning", months=[M]))["months"][0]
        result = annual["balance_result"]
        assert result["source"] == ("closing" if closed else "plan")
        assert sum(p["net"] for p in result["parts"]) == (200000 - expense if closed else 185000)
        if closed:
            assert {p["account_id"]: p["net"] for p in result["parts"]} == {a: 170000 - expense, b: 30000}
        report = await c("month_validation", month=M)
        assert report["closed"] == closed and report["balance_result"] == (result if closed else None)
        development = await c("planning_v3", month=M)
        assert result in development["balance_results"]
        db = await hass.async_add_executor_job(snapshot, path)
        assert sorted(t[5] for t in db["ft_transactions"]) == sorted([200000, -expense, -30000, 30000])
        assert sorted(t[4] for t in db["ft4_plan_actual_links"]) == [expense, 200000]
        print(
            "CONTROL",
            expense,
            closed,
            view["total_cents"],
            result["source"],
            sum(p["net"] for p in result["parts"]),
            position["remaining_cents"],
            annual["status"],
        )
        return db

    first = await verify(12000, False)
    for aid, amount in [(a, 258000), (b, 80000)]:
        await c(
            "v2",
            "save_closing_draft",
            dict(month=M, account_id=aid, actual_cents=amount, expected_actual_cents=None),
        )
    await c("v2", "confirm_closing", dict(month=M))
    before = await verify(12000, True)
    await c("v2", "reopen_closing", dict(month=M))
    assert {
        t[1]: t[2] for t in (await hass.async_add_executor_job(snapshot, path))["ft_closing_drafts"]
    } == {a: 258000, b: 80000}
    link = next(t[0] for t in before["ft4_plan_actual_links"] if t[3] == tid)
    await c(
        "v2",
        "edit_transaction",
        dict(
            item,
            id=tid,
            amount_cents=12500,
            reason="Prüfkorrektur",
            allocations=[dict(id=link, previous_cents=12000, amount_cents=12500)],
        ),
    )
    report = await reader("month_validation", month=M)
    account = next(p for p in report["accounts"] if p["account_id"] == a)
    assert (account["calculated_cents"], account["confirmed_cents"], account["difference_cents"]) == (
        257500,
        258000,
        500,
    )
    print("DIFFERENCE", account["difference_cents"])
    await verify(12500, False)
    await c(
        "v2",
        "save_closing_draft",
        dict(month=M, account_id=a, actual_cents=257500, expected_actual_cents=258000),
    )
    await c("v2", "confirm_closing", dict(month=M))
    last = await verify(12500, True)
    assert [r[0] for r in first["ft4_plan_actual_links"]] == [r[0] for r in last["ft4_plan_actual_links"]]
    history = await c("v2", "closing_history", dict(month=M))
    assert sorted(x["action"] for x in history) == ["initial_close"] * 4 + ["reopen_closing"] * 2
    assert (await c("v2", "transaction_detail", dict(id=tid)))["transaction"]["amount_cents"] == -12500
    assert await hass.config_entries.async_reload(entry)
    await hass.async_block_till_done()
    assert await verify(12500, True) == last
    print("PASS control/reload · WS calls", sum(u.n for u in (admin, user, reader)))


if __name__ == "__main__":
    main(month)
