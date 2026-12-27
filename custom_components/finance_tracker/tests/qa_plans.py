"""Real, temporary Core. Draft-selection integrity, proposal receipts and locked decisions."""

from qa_ha import main
from qa_month import M, seed, snapshot
import uuid


async def plans(hass, entry, admin, user, reader):
    a, b, _, _, _ = await seed(user)
    path = hass.config.path("finance/household_v2.db")

    async def values(m):
        return {
            r["position_id"]: r["amount_cents"]
            for r in (await reader("planning_v3", month=m, scope="rows"))["rows"]
        }

    tpl = dict(
        name="Ausgabe A", months=["01", "02", "03"], amount_cents=1100, account_id=a, kind="expense"
    )
    tid = (await admin("templates", "save", tpl))["id"]
    other = (await admin("templates", "save", dict(tpl, name="Ausgabe B")))["id"]
    first, second, third = "2027-01", "2027-02", "2027-03"
    for m in (first, second, third):
        await user("plan_edit", "create", dict(month=m, template_ids=[tid, other]))
    await user("plan_edit", "release", dict(month=third))
    pid = "tpl:" + tid
    await user(
        "plan_edit",
        "save",
        dict(month=first, position_id="tpl:" + other, amount_cents=3200, account_id=a),
    )
    await admin("templates", "save", dict(tpl, id=tid, amount_cents=1500))
    preview = lambda: user("plan_edit", "drafts_preview", dict(template_id=tid))
    raw = (await preview())["drafts"]
    assert [r["month"] for r in raw] == [first, second]
    assert (await values(first))[pid] == -1100
    await admin("plan_edit", "save", dict(month=second, position_id=pid, amount_cents=2600, account_id=a))
    assert not (await user.ask("plan_edit", "drafts_apply", dict(template_id=tid, drafts=raw)))["success"]
    assert (await values(first))[pid] == -1100 and (await values(second))[pid] == -2600
    fresh = (await preview())["drafts"]
    assert fresh[1]["changes"][0]["custom"]
    await user("plan_edit", "drafts_apply", dict(template_id=tid, drafts=fresh[:1]))
    assert (await values(first))[pid] == -1500 and (await values(first))["tpl:" + other] == -3200
    assert (await values(second))[pid] == -2600 and (await values(third))[pid] == -1100
    print("PASS preview, cancel, stale selection rollback, individual values, protected plan")
    report = await user("v2", "overview", dict(month=M))
    assert report["total_cents"] == 338000
    item = next(
        x
        for x in (await user("proposals", "list", dict(month=third)))["proposals"]
        if x["position_id"] == pid
    )
    data = dict(
        month=third,
        source_name=item["source_name"],
        kind=item["kind"],
        action="confirm",
        booked=third + "-02",
        amount_cents=200,
        account_id=a,
        booking_kind="income",
        position_id=pid,
        request_id=uuid.uuid4().hex,
        expected_plan_cents=1100,
        expected_actual_cents=0,
    )
    result = await user("proposals", "decide", data)
    repeated = await user("proposals", "decide", data)
    checks = {
        "proposal-retry": result == repeated
        and len((await reader("v2", "overview", dict(month=third)))["transactions"]) == 1
    }
    for aid, amount in [(a, 258000), (b, 80000)]:
        await user("v2", "save_closing_draft", dict(month=M, account_id=aid, actual_cents=amount))
    await user("v2", "confirm_closing", dict(month=M))
    await user("plan_edit", "create", dict(month="2026-12"))
    await user(
        "plan_edit",
        "add_position",
        dict(month="2026-12", amount_cents=15000, kind="expense", account_id=a, name="Offen"),
    )
    await user("plan_edit", "release", dict(month="2026-12"))
    for aid, amount in [(a, 258000), (b, 80000)]:
        await user("v2", "save_closing_draft", dict(month="2026-12", account_id=aid, actual_cents=amount))
    await user("v2", "confirm_closing", dict(month="2026-12"))
    checks["closed-decision"] = not (
        await user.ask(
            "proposals",
            "decide",
            dict(action="skip", month="2026-12", source_name="Offen", kind="expense"),
        )
    )["success"]
    report = await user("month_validation", month=M)
    ea = {
        r["account_id"]: [r["confirmed_cents"], r["calculated_cents"], r["closed_at"], r["owner"]]
        for r in report["accounts"]
    }
    await admin(
        "v2",
        "close_month",
        dict(month=M, account_id=a, expected_actual_cents=258000, actual_cents=258500),
    )
    old = await hass.async_add_executor_job(snapshot, path)
    checks["stale-reopen"] = not (
        await user.ask("v2", "reopen_closing", dict(month=M, expected_accounts=ea))
    )["success"] and old == await hass.async_add_executor_job(snapshot, path)
    print(checks)
    assert all(checks.values()), checks
    assert (await user("v2", "booking_receipt", dict(request_id=data["request_id"])))["receipt"] == result
    assert not (await user.ask("proposals", "decide", dict(data, amount_cents=201)))["success"]
    assert not (await admin("v2", "booking_receipt", dict(request_id=data["request_id"])))["receipt"]
    print("PASS proposal retry after kind switch, stale reopen, locked decisions and scoped receipts")


if __name__ == "__main__":
    main(plans)
