"""Non-destructive checks, exclusively in the local disposable instance."""

from qa_ha import main, install, FT, frontend, asyncio
from qa_month import M, seed, snapshot
import uuid
from unittest.mock import patch

WRITE = {
    "v2": "add_account update_account delete_account archive_account reactivate_account add_category add_transaction transfer close_month save_closing_draft confirm_closing reopen_closing edit_transaction edit_transfer void_transaction add_recurring set_recurring_active post_recurring set_budget",
    "category_admin": "add_group rename_group add_sub save_sub remove restore",
    "account_meta": "save owner_add owner_save owner_delete",
    "proposals": "decide",
    "templates": "save apply propagate delete import_from_plan",
    "plan_actual": "assign remove remove_transaction",
    "plan_edit": "create save add_position exclude release revise delete drafts_preview drafts_apply template_preview template_sync annual_create annual_release annual_revise annual_delete",
    "interest": "save_settings save_mapping save_tax delete_tax confirm",
    "direct_debit": "global run",
    "notifications": "save",
}


async def guards(hass, entry, admin, user, reader):
    failures = []

    def expect(name, ok):
        print("PASS" if ok else "FAIL", name)
        if not ok:
            failures.append(name)

    path = hass.config.path("finance/household_v2.db")
    from custom_components.finance_tracker import planning_edit

    try:
        await hass.async_add_executor_job(planning_edit.action, hass, "info", dict(month=M))
    except Exception as e:
        print("first plan info", type(e).__name__, str(e))
        expect("first plan", False)
    else:
        expect("first plan", True)
    a, b, tid, item, t = await seed(user)
    sig = lambda: hass.async_add_executor_job(snapshot, path)
    old = await sig()
    denied = 0
    total = 0
    if (await reader("v2", "overview", dict(month=M))).get("booking_revision") == 2:
        WRITE["v2"] += " save_closing_group"
    for cmd, ops in WRITE.items():
        for op in ops.split():
            data = {"name": "Test", "opening_date": "2027-01-01"} if op == "add_account" else {}
            reply = await reader.ask(cmd, op, data)
            denied += int(reply.get("error", {}).get("code") == "unauthorized")
            total += 1
    print("read-only", denied, total)
    expect("role matrix", denied == total)
    expect("read-only database unchanged", old == await sig())
    expect(
        "admin restrictions",
        all(
            [
                not (await user.ask(cmd, op, d))["success"]
                for cmd, op, d in [
                    ("notifications", "save", {"event": "posted", "enabled": False}),
                    ("direct_debit", "run", {}),
                ]
            ]
        ),
    )
    await user("templates", "list", {})
    await user("plan_edit", "create", dict(month="2026-09"))
    month = "2026-12"
    tpl = dict(name="Schutz", kind="expense", amount_cents=765, months=["12"], account_id=a)
    tplid = (await admin("templates", "save", tpl))["id"]
    await user("plan_edit", "create", dict(month=month, template_ids=[tplid]))
    pid = (
        await user(
            "plan_edit",
            "add_position",
            dict(
                month=month,
                name="Wechsel",
                kind="saving_transfer",
                account_id=a,
                to_account_id=b,
                amount_cents=800,
            ),
        )
    )["position_id"]
    await user("plan_edit", "release", dict(month=month))
    incoming = await user(
        "v2", "transfer", dict(booked=month + "-01", amount_cents=800, from_id=a, to_id=b)
    )
    badlink = await user.ask(
        "plan_actual",
        "assign",
        dict(
            month=month, transaction_id=incoming["to_transaction_id"], position_id=pid, amount_cents=800
        ),
    )
    expect("incoming leg rejected", not badlink["success"])
    reply = await admin.ask("templates", "save", dict(tpl, id=tplid, kind="income"))
    expect("template kind preserved", not reply["success"])
    # Two requests with the very same intent and a different request for a legitimate second booking.
    payload = dict(item, booked="2026-12-03", request_id=uuid.uuid4().hex)
    first, second = await asyncio.gather(
        user("v2", "add_transaction", payload), admin.ask("v2", "overview", dict(month=M))
    )
    retry = await user("v2", "add_transaction", payload)
    expect("booking retry", first["id"] == retry["id"])
    changed = await user.ask("v2", "add_transaction", dict(payload, amount_cents=123))
    expect("modified retry", not changed["success"])
    other = await user("v2", "add_transaction", dict(payload, request_id=uuid.uuid4().hex))
    expect("separate intent", other["id"] != first["id"])
    edit = dict(payload, id=first["id"], reason="test", amount_cents=12222)
    expected = {
        k: payload[k]
        for k in ("booked", "description", "kind", "account_id", "category_id", "amount_cents")
    }
    await admin("v2", "edit_transaction", dict(edit, expected=expected))
    expect(
        "stale booking",
        not (await user.ask("v2", "edit_transaction", dict(edit, amount_cents=13222, expected=expected)))[
            "success"
        ],
    )
    before = await sig()
    stale = await user.ask(
        "v2",
        "add_transaction",
        dict(
            item,
            request_id=uuid.uuid4().hex,
            new_plan_position="no-longer-present",
            new_plan_amount_cents=12000,
        ),
    )
    expect("failed link rolls back", not stale["success"] and before == await sig())
    # Account closure and correction via official WS.
    for aid, balance in [(a, 258000), (b, 80000)]:
        await user("v2", "save_closing_draft", dict(month=M, account_id=aid, actual_cents=balance))
    await user("v2", "confirm_closing", dict(month=M))
    expect("closed plan protected", not (await user.ask("plan_edit", "revise", dict(month=M)))["success"])
    expect(
        "stale closing correction",
        not (
            await user.ask(
                "v2",
                "close_month",
                dict(month=M, account_id=a, expected_actual_cents=257500, actual_cents=259000),
            )
        )["success"],
    )
    # Confirmed legs and cross-month edits must fail under the same lock.
    for op, data in [
        ("add_transaction", item),
        ("transfer", dict(from_id=b, to_id=a, amount_cents=500, booked=M + "-02")),
        ("void_transaction", dict(id=tid, reason="test")),
        (
            "edit_transfer",
            dict(
                id=t["from_transaction_id"],
                from_id=a,
                to_id=b,
                amount_cents=1,
                description="Test",
                reason="test",
                booked="2026-12-01",
            ),
        ),
        ("edit_transaction", dict(item, id=other["id"], reason="test")),
    ]:
        r = await user.ask("v2", op, data)
        expect("closed " + op, not r["success"] and "abschluss" in r["error"]["message"].lower())
    prior = await sig()
    runtime = hass.data[FT]
    names = lambda: sorted(k for k in hass.data["websocket_api"] if k.startswith(FT + "/"))
    assert len(names()) == 17
    expected_assets = set(runtime["registered_assets"])
    assert await hass.config_entries.async_unload(entry)
    expect(
        "timer cleanup",
        not any(
            k in runtime for k in ("debit_scheduler", "liquidity_scheduler", "liquidity_start_listener")
        ),
    )
    expect("unloaded API inactive", not (await user.ask("v2", "overview", dict(month=M)))["success"])
    expect("unloaded panel removed", "finance" not in hass.data[frontend.DATA_PANELS])
    with (
        patch("custom_components.finance_tracker.run_debits", return_value={}) as debit,
        patch("custom_components.finance_tracker.async_check_liquidity") as liq,
    ):
        assert await hass.config_entries.async_setup(entry)
        await hass.async_block_till_done()
        expect("single reload tasks", (debit.call_count, liq.await_count) == (1, 1))
        expect(
            "reloaded once",
            len(names()) == 17
            and expected_assets == runtime["registered_assets"]
            and "finance" in hass.data[frontend.DATA_PANELS],
        )
    await hass.config_entries.async_remove(entry)
    expect("removed API inactive", not (await user.ask("planning_v3", month=M))["success"])
    await install(hass)
    expect("reinstall intact", prior == await sig() and len(names()) == 17)
    assert not failures, failures


if __name__ == "__main__":
    main(guards)
