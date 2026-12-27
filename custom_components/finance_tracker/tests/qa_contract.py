"""Contract of dev.13 plus the two explicit v2 additions, lifecycle and isolated preferences."""

import asyncio
from threading import Event
from unittest.mock import patch
from homeassistant.config_entries import SOURCE_USER
from qa_ha import main, FT
from qa_month import seed, M, snapshot

CONTRACT = {
    "account_meta": ["list", "save", "owner_add", "owner_save", "owner_delete"],
    "annual_planning": [],
    "booking_suggestions": [],
    "category_admin": [
        "list",
        "add_group",
        "rename_group",
        "add_sub",
        "save_sub",
        "inspect_remove",
        "remove",
        "restore",
    ],
    "category_summary": [],
    "design": ["get", "save", "get_profile", "save_profile", "get_filters", "save_filters"],
    "direct_debit": ["info", "global", "run"],
    "interest": [
        "report",
        "settings",
        "mapping",
        "closing",
        "closing_review",
        "save_settings",
        "save_mapping",
        "save_tax",
        "delete_tax",
        "confirm",
    ],
    "liquidity": [],
    "month_validation": [],
    "notifications": ["info", "save"],
    "plan_actual": ["list", "assign", "remove", "remove_transaction"],
    "plan_edit": [
        "info",
        "create",
        "save",
        "add_position",
        "exclude",
        "release",
        "revise",
        "delete",
        "drafts_preview",
        "drafts_apply",
        "template_preview",
        "template_sync",
        "annual_create",
        "annual_release",
        "annual_revise",
        "annual_delete",
    ],
    "planning_v3": [],
    "proposals": ["list", "decide"],
    "templates": ["list", "save", "apply", "propagate", "delete", "source", "import_from_plan"],
    "v2": [
        "overview",
        "add_account",
        "update_account",
        "delete_account",
        "archive_account",
        "reactivate_account",
        "add_category",
        "add_transaction",
        "transfer",
        "close_month",
        "save_closing_draft",
        "confirm_closing",
        "reopen_closing",
        "closing_history",
        "edit_transaction",
        "edit_transfer",
        "void_transaction",
        "transaction_detail",
        "audit_log",
        "month_summary",
        "add_recurring",
        "set_recurring_active",
        "post_recurring",
        "set_budget",
        "budget_summary",
        "year_summary",
    ],
}


async def contract(hass, entry, admin, user, reader):
    from custom_components import finance_tracker as ft

    rt = hass.data[FT]
    entries = hass.config_entries
    reply = await entries.flow.async_init(FT, context={"source": SOURCE_USER})
    assert reply["type"] == "abort"
    print("PASS duplicate config entry rejected")
    commands = {
        k.split("/", 1)[1]: v for k, v in hass.data["websocket_api"].items() if k.startswith(FT + "/")
    }
    assert commands.keys() == CONTRACT.keys()
    expected = {key: list(ops) for key, ops in CONTRACT.items()}
    expected["v2"].extend(["booking_receipt", "save_closing_group"])
    for key, (_, schema) in commands.items():
        valid = {} if schema is False else schema.schema
        actual = valid["op"].container if "op" in valid else ()
        assert sorted(actual) == sorted(expected[key]), (key, actual)
    print("PASS schemas", len(commands), "commands", sum(map(len, expected.values())), "named operations")
    path = hass.config.path("finance/household_v2.db")
    a, b, _, _, _ = await seed(user)
    sig = lambda: hass.async_add_executor_job(snapshot, path)
    old = await sig()
    await reader("design", "save_filters", {"accounts":["demo"]})
    assert (await reader("design", "get_filters"))["accounts"] == ["demo"]
    assert not (await admin("design", "get_filters")).get("accounts")
    await reader("design", "save_filters", {})
    assert not (await reader("design", "get_filters"))["accounts"]
    await reader("design", "save_profile", dict(profile="studio", font="system"))
    assert (await admin("design", "get_profile"))["profile"] == "elegant"
    assert (await reader("design", "get_profile"))["profile"] == "studio"
    assert not (await reader.ask("design", "save_profile", dict(profile="wrong", font="system")))[
        "success"
    ]
    assert await sig() == old
    print("PASS independent user designs")
    for aid, owner in [(a, "Nord"), (b, "Süd")]:
        await user("account_meta", "owner_add", dict(name=owner))
        await admin(
            "account_meta",
            "save",
            dict(owner=owner, account_id=aid, account_type="Girokonto", display_name="Giro", bank="Test"),
        )
    for aid, amount in [(a, 258000), (b, 80000)]:
        await user("v2", "save_closing_draft", dict(month=M, account_id=aid, actual_cents=amount))
    r = await user("month_validation", month=M)
    assert {g["owner"]: g["transfer_cents"] for g in r["owners"]} == {"Nord": -30000, "Süd": 30000}
    await user("v2", "confirm_closing", dict(month=M, owner="Nord"))
    assert not (await user("month_validation", month=M))["closed"]
    assert not (
        await user.ask("v2", "transfer", dict(booked=M + "-13", amount_cents=50, from_id=b, to_id=a))
    )["success"]
    await user("v2", "confirm_closing", dict(month=M, owner="Süd"))
    assert (await user("month_validation", month=M))["closed"]
    print("PASS owner-specific movements, partial lock and final confirmation")
    started, release = Event(), Event()
    original = ft.Ledger.execute

    def pause(self, op, data):
        if op == "overview":
            started.set()
            assert release.wait(5)
        return original(self, op, data)

    with patch.object(ft.Ledger, "execute", pause):
        job = asyncio.create_task(user("v2", "overview", dict(month=M)))
        assert await hass.async_add_executor_job(started.wait, 3)
        unload = asyncio.create_task(entries.async_unload(entry))
        try:
            async with asyncio.timeout(3):
                while rt["active"]:
                    await asyncio.sleep(0.01)
            assert not unload.done()
            assert (await reader.ask("v2", "overview", dict(month=M)))["error"]["code"] == "not_loaded"
        finally:
            release.set()
        assert (await job)["total_cents"] == 338000
        assert await unload and not rt["pending"]
    with (
        patch.object(ft, "run_debits", return_value={}) as debit,
        patch.object(ft, "async_check_liquidity") as liq,
    ):
        assert await entries.async_setup(entry)
        await hass.async_block_till_done()
        assert debit.call_count == liq.await_count == 1
    assert (await reader("design", "get_profile"))["profile"] == "studio"
    print("PASS unload waits for accepted work, no new requests, reload once")


if __name__ == "__main__":
    main(contract)
