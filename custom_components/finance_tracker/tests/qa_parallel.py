"""Interleaved WS requests, lock timeout with a live web server and atomic grouped balances."""

from qa_ha import main, Client, aiohttp, asyncio
from qa_month import M, seed, snapshot
import sqlite3, uuid, time
from threading import Event


def hold(path, locked, release):
    with sqlite3.connect(path) as db:
        db.execute("BEGIN IMMEDIATE")
        locked.set()
        release.wait(12)
    db.close()


async def parallel(hass, entry, admin, user, reader):
    a, b, _, item, _ = await seed(user)
    path = hass.config.path("finance/household_v2.db")
    sig = lambda: hass.async_add_executor_job(snapshot, path)
    old = await sig()
    locked, release = Event(), Event()
    worker = hass.async_add_executor_job(hold, path, locked, release)
    try:
        assert await hass.async_add_executor_job(locked.wait, 3)
        started = time.perf_counter()
        task = asyncio.create_task(user.ask("v2", "add_transaction", item))
        await asyncio.sleep(0.2)
        async with aiohttp.ClientSession() as s:
            async with s.get(admin.base + "/api/finance_tracker/ui/main.js") as reply:
                assert reply.status == 200
                assert not task.done()
        t1 = time.perf_counter() - started
        result = await task
        assert result.get("error", {}).get("code") == "database_busy", result
        print(
            "PASS lock timeout s", round(time.perf_counter() - started, 2), "HTTP alive s", round(t1, 2)
        )
    finally:
        release.set()
        await worker
    assert old == await sig()
    payload = dict(item, amount_cents=500, request_id=uuid.uuid4().hex)
    async with aiohttp.ClientSession() as session:
        twin = await Client(user.base, user.user, user.token).open(session)
        res = await asyncio.gather(
            user("v2", "add_transaction", payload), twin("v2", "add_transaction", payload)
        )
        assert res[0]["id"] == res[1]["id"]
        await twin.ws.close()
    assert len((await sig())["ft_transactions"]) == len(old["ft_transactions"]) + 1
    assert not (await admin("v2", "booking_receipt", dict(request_id=payload["request_id"])))["receipt"]
    assert (await user("v2", "booking_receipt", dict(request_id=payload["request_id"])))["receipt"][
        "id"
    ] == res[0]["id"]
    print("PASS parallel same intent and scoped receipt")
    expected = {k: v for k, v in payload.items() if k != "request_id"}
    job = dict(id=res[0]["id"], expected=expected, reason="Prüfung", **expected)
    results = await asyncio.gather(
        *[
            c.ask("v2", "edit_transaction", dict(job, amount_cents=n))
            for c, n in [(admin, 600), (user, 700)]
        ]
    )
    assert sum(r["success"] for r in results) == 1
    print("PASS parallel edits, only one winner")
    grp = (await reader("month_validation", month=M))["owners"][0]["owner"]

    async def save(c, first, second, expected=None):
        rows = [
            dict(account_id=i, actual_cents=n, expected_actual_cents=x, closed_at=None)
            for i, n, x in [(a, first, None), (b, second, expected)]
        ]
        return await c.ask("v2", "save_closing_group", dict(month=M, owner=grp, rows=rows))

    await admin("v2", "save_closing_draft", dict(month=M, account_id=b, actual_cents=80000))
    before = await sig()
    assert not (await save(user, 258000, 81000))["success"]
    assert before == await sig()
    assert (await save(reader, 258000, 81000, 80000))["error"]["code"] == "unauthorized"
    reply = await save(user, 258000, 81000, 80000)
    assert reply["success"], reply
    assert {r[1]: r[2] for r in (await sig())["ft_closing_drafts"]} == {a: 258000, b: 81000}
    report = await user("month_validation", month=M)
    ea = {
        r["account_id"]: [r["confirmed_cents"], r["calculated_cents"], r["closed_at"], r["owner"]]
        for r in report["accounts"]
    }
    await admin("v2", "add_transaction", dict(item, amount_cents=1))
    response = await user.ask("v2", "confirm_closing", dict(month=M, expected_accounts=ea))
    assert not response["success"] and "inzwischen" in response["error"]["message"]
    print("PASS group rollback, permission, retry and stale confirmation")


if __name__ == "__main__":
    main(parallel)
