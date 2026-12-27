"""Closing values and group submission, no personal or production data."""

from qa_browser import start, settled, async_playwright, main, seed, M, os


async def run_close(hass, entry, admin, user, reader):
    a, b, _, _, _ = await seed(user)
    await user(
        "v2",
        "add_transaction",
        dict(kind="income", amount_cents=500, booked="2026-12-01", account_id=a, description="Test"),
    )
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv("FT_CHROME") or None)
        p = await start(browser, admin, 390, 844)
        await p.evaluate("""async()=>{await ft.selectTab('closing',{native:true});window.c=child('closing');
           window.summary=()=>Array.from(c.shadowRoot.querySelectorAll('.closing-summary-card strong'),x=>x.textContent.trim());
           window.FTDialog.confirm=async()=>true;}""")

        async def change(m):
            await p.evaluate("async m=>{c.month=m;c.view='accounts';await c.refresh()}", m)
            await settled(p)
            assert await p.evaluate("c.report.month===c.month && !c.busy && !c.error")
            return await p.evaluate("summary()")

        dec = await change("2026-12")
        print("Missing plan", dec)
        assert dec[1] == "—", dec
        assert await p.evaluate(
            "c.shadowRoot.querySelector('.closing-summary-card').innerText.includes('Kein Monatsplan')"
        )
        await user("plan_edit", "create", dict(month="2026-12"))
        zero = await change("2026-12")
        print("Existing empty plan", zero)
        assert "5,00" in zero[1]
        nov = await change(M)
        assert "1.880,00" in nov[0] and "30,00" in nov[1]
        await p.locator("[data-owner]:visible").first.click()
        for aid, text in [(a, "2.580,00"), (b, "800.00")]:
            await p.locator('[data-actual="' + aid + '"]').fill(text)
        await p.locator("[data-save-owner]:visible").click()
        await p.wait_for_function("!c.busy && c.report.accounts.every(x=>x.confirmed_cents!==null)")
        assert await p.evaluate("!c.error && c.report.ready")
        await p.locator('.ft-harmonized-actions [data-view="checks"]:visible').click()
        await settled(p)
        await p.locator('.ft-harmonized-actions [data-view="finish"]:visible').click()
        await p.locator("[data-finish]:visible").click()
        await p.wait_for_function("!c.busy && c.report.closed")
        assert "1.880,00" in (await p.evaluate("summary()"))[0]
        await p.locator("[data-reopen-closing]:visible").click()
        await p.wait_for_function("!c.busy && !c.report.closed")
        assert await p.evaluate(
            "!c.error && c.view==='accounts' && c.report.accounts.every(x=>x.confirmed_cents===x.calculated_cents)"
        )
        print("PASS enter group, review, close and reopen in browser")
        assert not p.faults and not await p.evaluate("errors"), (p.faults, await p.evaluate("errors"))
        await browser.close()


if __name__ == "__main__":
    main(run_close)
