"""Automatic processes under synthetic dates, real WS and local-only service double."""

import sys
from pathlib import Path

# This test registers a simulated script service outside the shipped integration.
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "custom_components" / "finance_tracker" / "tests"))

from qa_ha import main, core, patch, asyncio
from types import SimpleNamespace
from datetime import datetime, date
from zoneinfo import ZoneInfo


async def checks(hass, entry, admin, user, reader):
    from custom_components.finance_tracker import direct_debit as dd, liquidity as liq

    async def account(owner, opened, auto=False):
        a = (
            await user(
                "v2", "add_account", dict(name="Gemeinsam", opening_date=opened, opening_cents=100000)
            )
        )["id"]
        await user("account_meta", "owner_add", dict(name=owner))
        await admin(
            "account_meta",
            "save",
            dict(
                owner=owner,
                account_id=a,
                account_type="Girokonto",
                bank=owner + "bank",
                display_name="Testkonto",
                automatic_debit=auto,
                monitor_enabled=auto,
                monitor_threshold_cents=10000,
                inflow_enabled=auto,
                inflow_goal=100000,
                inflow_days=3,
                inflow_final=True,
            ),
        )
        return a

    a = await account("West", "2024-01-01", True)
    b = await account("Ost", "2024-01-01")
    assert a != b
    cid = (await user("v2", "add_category", dict(name="Automatik", kind="expense")))["id"]

    async def debit(m, day, n):
        await user("plan_edit", "create", dict(month=m))
        row = dict(month=m, kind="expense", amount_cents=n, account_id=a, category_id=cid)
        item = await user("plan_edit", "add_position", dict(name="Prüfung", **row))
        await admin(
            "plan_edit",
            "save",
            dict(
                position_id=item["position_id"],
                **row,
                debit_enabled=True,
                debit_automatic=True,
                debit_day=day,
            ),
        )
        await user("plan_edit", "release", dict(month=m))

    await debit("2024-02", 31, 95000)
    events = []

    @core.callback
    def capture(e):
        events.append(e.data)

    off = hass.bus.async_listen(dd.EVENT_TYPE, capture)
    run = lambda when: hass.async_add_executor_job(dd.run, hass, date.fromisoformat(when))
    assert not (await run("2024-02-28"))["posted"]
    res = await asyncio.gather(run("2024-02-29"), run("2024-02-29"))
    await hass.async_block_till_done()
    print("DEBITS", res, len(events))
    assert sum(x["posted"] for x in res) == 1 and len(events) == 1 and events[0]["booked"] == "2024-02-29"
    tx = events[0]["transaction_id"]
    await user("v2", "void_transaction", dict(id=tx, reason="Prüfung"))
    assert not (await run("2024-02-29"))["posted"]
    assert (await reader("v2", "overview", dict(month="2024-02")))["total_cents"] == 200000
    print("PASS twin accounts, leap day, duplicate debit, event and void")
    await debit("2024-03", 15, 5000)
    await admin("notifications", "save", dict(event="posted", enabled=False))
    assert (await run("2024-03-19"))["posted"] == 1
    assert (await reader("v2", "overview", dict(month="2024-03")))["transactions"][0][
        "booked"
    ] == "2024-03-15"
    await hass.async_block_till_done()
    assert len(events) == 1
    off()
    print("PASS catch-up within month, opt-out")
    service = []

    async def fake(call):
        service.append(call.data)
        return {"empfaenger": ["Test"]}

    hass.services.async_register(
        "script", liq.ADAPTER, fake, supports_response=core.SupportsResponse.ONLY
    )
    await user("v2", "transfer", dict(from_id=b, to_id=a, amount_cents=3000, booked="2026-03-28"))
    await debit("2026-03", 31, 93000)
    zone = ZoneInfo("Europe/Berlin")

    async def check(day, hour):
        now = datetime(2026, 3, day, hour, 10, tzinfo=zone)
        with patch.object(liq, "dt_util", SimpleNamespace(now=lambda: now)):
            report = await hass.async_add_executor_job(liq.preview, hass)
            await asyncio.gather(liq.async_check(hass), liq.async_check(hass))
            await liq.async_check(hass)
            return report

    r = await check(29, 7)
    assert not service
    assert r["inflow_alerts"][0]["received"] == 3000 and r["inflow_alerts"][0]["phase"] == "early"
    assert r["accounts"][0]["minimum_cents"] == 5000 and r["accounts"][0]["risk"]
    await check(29, 10)
    assert len(service) == 2, len(service)
    await hass.config_entries.async_reload(entry)
    await hass.async_block_till_done()
    await check(29, 11)
    assert len(service) == 2
    r = await check(31, 10)
    assert r["inflow_alerts"][0]["phase"] == "final" and len(service) == 4
    await user(
        "v2",
        "add_transaction",
        dict(account_id=a, amount_cents=97000, kind="income", booked="2026-03-31", description="Ziel"),
    )
    r = await check(31, 18)
    assert not r["inflow_alerts"] and not r["accounts"][0]["risk"] and len(service) == 4
    print(
        "PASS DST business window, adapter fixture, daily dedup, early/final, transfer, reload and exact goal"
    )
    z = await account("Nord", "2025-01-01")
    await user(
        "interest",
        "save_settings",
        dict(
            account_id=z,
            enabled=True,
            accrual="daily",
            credit="monthly",
            method="ACT/365",
            rates=[
                dict(effective="2025-01-01", yearly_rate="3,65"),
                dict(effective="2025-01-11", yearly_rate="7,30"),
            ],
        ),
    )
    jan = dict(month="2025-01")
    proposal = (await reader("interest", "closing_review", jan))["open"][0]
    assert proposal["gross_cents"] == 520, proposal["gross_cents"]
    assert not (await reader("v2", "overview", jan))["transactions"]
    title = proposal["title"]
    money = dict(kind="income", description=title, account_id=z, booked="2025-01-31", amount_cents=420)
    tid = (await user("v2", "add_transaction", money))["id"]
    record = dict(index=0, gross_cents=520, capital_tax_cents=100, booked=money["booked"])
    proposal = (await reader("interest", "closing_review", jan))["open"][0]
    confirm = dict(**jan, account_id=z, key=proposal["key"], items=[record])
    assert not (await user.ask("interest", "confirm", confirm))["success"]
    record.update(transaction_id=tid)
    await user("interest", "confirm", confirm)
    assert not (await user.ask("interest", "confirm", confirm))["success"]
    assert len((await reader("v2", "overview", jan))["transactions"]) == 1
    await user(
        "interest",
        "save_tax",
        dict(
            year=2025,
            label="Test",
            owners=["Nord"],
            allowance_cents=100000,
            orders=[dict(bank="Nordbank", amount_cents=100000)],
        ),
    )
    report = await reader("interest", "report", dict(year=2025))
    assert report["tax_groups"][0]["allowance_cents"] == 100000
    feb = dict(month="2025-02")
    prop = (await reader("interest", "closing_review", feb))["open"][0]
    await user(
        "interest",
        "confirm",
        dict(
            **feb,
            account_id=z,
            key=prop["key"],
            items=[dict(index=0, gross_cents=prop["gross_cents"], booked="2025-03-01")],
        ),
    )
    assert len((await reader("v2", "overview", dict(month="2025-03")))["transactions"]) == 1
    assert not (await reader("v2", "overview", feb))["transactions"]
    print(
        "PASS rate change 520 gross, 420 net, duplicate and existing interest, tax group, shifted value date"
    )
    march = dict(month="2025-03")
    prop = (await reader("interest", "closing_review", march))["open"][0]
    await user(
        "interest",
        "confirm",
        dict(
            **march,
            account_id=z,
            key=prop["key"],
            items=[dict(index=0, gross_cents=1, capital_tax_cents=1, booked="2025-03-31")],
        ),
    )
    report = await reader("month_validation", **march)
    assert not any(x["code"] == "BK-02" for x in report["findings"])
    print("PASS zero net interest backed by gross and withholding")
    item = dict(
        kind="expense",
        account_id=b,
        category_id=cid,
        amount_cents=1111,
        name="Regel",
        description="Regel",
        day_of_month=31,
        start_month="2025-02",
    )
    rid = (await user("v2", "add_recurring", item))["id"]
    await user("v2", "set_budget", dict(**feb, category_id=cid, amount_cents=1200))
    await user("v2", "post_recurring", dict(id=rid, **feb))
    assert not (await user.ask("v2", "post_recurring", dict(id=rid, **feb)))["success"]
    sums = await reader("v2", "budget_summary", feb)
    assert (sums["budget_cents"], sums["actual_cents"]) == (1200, 1111)
    assert (await reader("v2", "overview", feb))["transactions"][0]["booked"] == "2025-02-28"
    await user("v2", "set_recurring_active", dict(id=rid, active=False))
    assert not (await user.ask("v2", "post_recurring", dict(id=rid, month="2025-03")))["success"]
    print("PASS recurring, short month and budget")


if __name__ == "__main__":
    main(checks)
