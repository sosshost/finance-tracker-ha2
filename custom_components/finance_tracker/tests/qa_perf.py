"""Fresh app instances, then repeated measurements. No clearing of OS cache."""

from qa_ha import main, patch
from qa_month import seed, M
import sqlite3, time, os
from qa_browser import start, async_playwright


def load(path, aid):
    with sqlite3.connect(path) as db:
        db.execute("UPDATE ft_accounts SET opening_date='2023-11-01' WHERE id=?", (aid,))
        for i in range(36):
            m = f"{2023 + (10 + i) // 12}-{(10 + i) % 12 + 1:02d}"
            db.executemany(
                "INSERT INTO ft_transactions VALUES(?,?,?,NULL,?,?,?,NULL,?,0)",
                [
                    (
                        f"t{i}-{j}",
                        m + "-10",
                        aid,
                        "expense" if j % 2 else "income",
                        -1000 if j % 2 else 1000,
                        "Test",
                        m + "-10",
                    )
                    for j in range(50)
                ],
            )
            db.execute(
                "INSERT OR REPLACE INTO ft_closings VALUES(?,?,?,?,?,0,0)",
                (m, aid, 100000, 100000, m + "-28"),
            )
        assert db.execute("pragma integrity_check").fetchone() == ("ok",)


async def test(hass, entry, admin, user, reader):
    aid, _, _, _, _ = await seed(user)
    path = hass.config.path("finance/household_v2.db")
    db_open = sqlite3.connect
    sql = []

    def measured(*a, **kw):
        conn = db_open(*a, **kw)
        if str(a[0]).split("?")[0].endswith("household_v2.db"):
            conn.set_trace_callback(lambda s: sql.append(s.strip().split()[0] if s.strip() else ""))
        return conn

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv("FT_CHROME") or None)
        if repeats := int(os.getenv("FT_STARTS", "0")):
            # Profile page initialization separately from repeated view switches.
            for i in range(repeats):
                sql.clear()
                with patch.object(sqlite3, "connect", measured):
                    page = await start(browser, admin, 1440, 900)
                    data = await page.evaluate(
                        "[qaBoot,qaMounted-qaBoot,qaLastReply-qaMounted,performance.now()-85,calls.length]"
                    )
                    assert not page.faults and not await page.evaluate("errors")
                    assert await page.evaluate("!!child('ledger').data")
                    print("OPEN", i, *[round(x, 1) for x in data], len(sql))
                    await page.close()
            await browser.close()
            return
        for size in ("S", "L"):
            if size == "L":
                await hass.async_add_executor_job(load, path, aid)
            with patch.object(sqlite3, "connect", measured):
                for i in range(3):
                    sql.clear()
                    p = await start(browser, admin, 1440, 900)
                    t, n = await p.evaluate(
                        "[performance.now(),calls.filter(x=>x.startsWith('finance_tracker/')).length]"
                    )
                    print("PERF", size, "start", i, round(t - 85, 1), n, len(sql))
                    if i < 2:
                        await p.close()
                for i in range(8):
                    for op, expr in [
                        ("month", "child('ledger').month='2026-11';await child('ledger').refresh()"),
                        ("bookings", "await ft.selectTab('bookings')"),
                        ("analysis", "await ft.selectTab('analysis')"),
                        ("summary", "await ft.selectTab('ledger')"),
                    ]:
                        sql.clear()
                        t, n = await p.evaluate(
                            "async()=>{calls.length=0;let start=performance.now();"
                            + expr
                            + ";return [performance.now()-start,calls.length]}"
                        )
                        print("PERF", size, op, i, round(t, 1), n, len(sql))
                        if op in ("summary", "month"):
                            assert await p.evaluate(
                                "child('ledger').data.month==='2026-11' && child('ledger').data.total_cents===338000"
                            )
                    sql.clear()
                    t = time.perf_counter()
                    await user(
                        "v2", "save_closing_draft", dict(month=M, account_id=aid, actual_cents=258000)
                    )
                    print(
                        "PERF", size, "save", i, round(1000 * (time.perf_counter() - t), 1), 1, len(sql)
                    )
                    row = await reader("v2", "overview", dict(month=M))
                    assert (
                        row["income_cents"] == 200000
                        and row["expense_cents"] == 12000
                        and row["total_cents"] == 338000
                    )
                    await p.evaluate(
                        "async()=>{child('ledger').month='2026-12';await child('ledger').refresh()}"
                    )
                assert not p.faults and not await p.evaluate("errors"), (
                    p.faults,
                    await p.evaluate("errors"),
                )
                await p.close()
        await browser.close()


if __name__ == "__main__":
    main(test)
