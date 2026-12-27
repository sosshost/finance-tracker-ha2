"""Plan decisions, transfers, open and archived records via the public WS commands."""

from qa_ha import main, asyncio
from qa_month import M, seed
import uuid


async def flow(hass, entry, admin, user, reader):
    a, b, _, item, _ = await seed(user)
    props = (await reader("proposals", "list", dict(month=M)))["proposals"]
    row = next(x for x in props if x["kind"] == "expense")
    assert row["remaining_cents"] == 3000
    data = dict(
        month=M,
        source_name=row["source_name"],
        kind=row["kind"],
        action="confirm",
        booked=M + "-18",
        amount_cents=500,
        account_id=a,
        position_id=row["position_id"],
        expected_actual_cents=12000,
        expected_plan_cents=15000,
    )
    answers = await asyncio.gather(
        admin.ask("proposals", "decide", data), user.ask("proposals", "decide", data)
    )
    assert sum(r["success"] for r in answers) == 1, answers
    props = (await reader("proposals", "list", dict(month=M)))["proposals"]
    row = next(x for x in props if x["kind"] == "expense")
    assert row["remaining_cents"] == 2500 and len(row["transaction_ids"]) == 2
    print("PASS concurrent partial proposal, multiple links")
    await admin("category_admin", "add_group", dict(name="Kategorie", kind="saving_transfer"))
    gid = next(
        g["id"]
        for g in (await reader("category_admin", "list", {}))["groups"]
        if g["name"] == "Kategorie"
    )
    await admin("category_admin", "add_sub", dict(name="Sparziel", group_id=gid))
    cid = next(
        t["category_id"]
        for t in (await reader("category_admin", "list", {}))["categories"]
        if t["group_id"] == gid
    )
    m = "2026-12"
    await user("plan_edit", "create", dict(month=m))
    pid = (
        await user(
            "plan_edit",
            "add_position",
            dict(
                month=m,
                name="Test",
                account_id=a,
                to_account_id=b,
                kind="saving_transfer",
                category_id=cid,
                amount_cents=1000,
            ),
        )
    )["position_id"]
    await user("plan_edit", "release", dict(month=m))
    decision = dict(month=m, source_name="Test", kind="saving_transfer")
    await user("proposals", "decide", dict(**decision, action="skip"))
    assert (await reader("proposals", "list", dict(month=m)))["proposals"][0]["status"] == "skipped"
    await user("proposals", "decide", dict(**decision, action="reopen"))
    tx = dict(
        from_id=a,
        to_id=b,
        kind="transfer",
        category_id=cid,
        booked=m + "-01",
        amount_cents=1000,
        description="Test",
    )
    payload = dict(tx, new_plan_position=pid, new_plan_amount_cents=1000, request_id=uuid.uuid4().hex)
    transfer = await user("v2", "transfer", payload)
    assert transfer == await user("v2", "transfer", payload)
    view = await reader("v2", "overview", dict(month=m))
    assert {t["category_id"] for t in view["account_transactions"]} == {cid} and len(
        view["account_transactions"]
    ) == 2
    assert (await reader("plan_actual", "list", dict(month=m)))["links"][0]["transaction_id"] == transfer[
        "from_transaction_id"
    ]
    await user(
        "v2",
        "edit_transfer",
        dict(tx, description="Sparen", expected=tx, reason="Prüfung", id=transfer["to_transaction_id"]),
    )
    assert not (
        await user.ask(
            "v2", "void_transaction", dict(id=transfer["from_transaction_id"], reason="test", expected=tx)
        )
    )["success"]
    mode = await reader("category_admin", "inspect_remove", dict(category_id=cid))
    assert mode["mode"] == "archive"
    await admin("category_admin", "remove", dict(category_id=cid, mode="archive"))
    assert not (await user.ask("v2", "transfer", tx))["success"]
    await admin("category_admin", "restore", dict(category_id=cid))
    assert (
        await user(
            "v2",
            "void_transaction",
            dict(
                id=transfer["from_transaction_id"],
                reason="Prüfung",
                expected=dict(tx, description="Sparen"),
            ),
        )
    )["voided"] == 2
    assert not (await reader("v2", "overview", dict(month=m)))["transactions"]
    print(
        "PASS skip/reopen, transfer category, atomic outgoing link, retry, edit, archive, restore and both legs void"
    )
    stub = (
        await user("v2", "add_account", dict(name="Temporär", opening_date="2026-01-01", opening_cents=0))
    )["id"]
    await user("v2", "archive_account", dict(id=stub))
    assert not (await user.ask("v2", "add_transaction", dict(item, account_id=stub)))["success"]
    await user("v2", "reactivate_account", dict(id=stub))
    await user("v2", "delete_account", dict(id=stub))
    assert not (await user.ask("v2", "delete_account", dict(id=a)))["success"]
    await user("v2", "add_transaction", dict(item, booked="2027-01-01"))
    assert (await reader("v2", "year_summary", dict(year=2027)))["expense_cents"] == 12000
    assert not (await reader("v2", "month_summary", dict(month="2027-02")))["totals"]
    tpl = (
        await admin(
            "templates",
            "save",
            dict(name="Vorlage", months=["02"], amount_cents=1000, kind="income", account_id=b),
        )
    )["id"]
    mm = dict(month="2027-02")
    for op in ("create", "release", "revise", "delete"):
        await user("plan_edit", "annual_" + op, dict(mm, template_ids=[tpl]))
    assert len((await reader("v2", "overview", dict(month="2027-01")))["transactions"]) == 1
    print("PASS inactive account, no plan, empty month, year boundary and annual actions")


if __name__ == "__main__":
    main(flow)
