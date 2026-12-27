"""Reopen the panel, exercise search and go back through an editor on a phone viewport."""

from qa_browser import start, settled, async_playwright, main, seed, M, os, BOOT


async def navigation(hass, entry, admin, user, reader):
    a, b, tid, item, t = await seed(admin)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv("FT_CHROME") or None)
        p = await start(browser, admin, 390, 844)
        mark = p.locator('button[data-sub="balances"]:visible').first
        await mark.press("Shift+F10")
        assert await p.evaluate("ft._favorite()?.sub==='balances'")
        await p.goto(admin.base + "/ft-qa")
        await p.evaluate("history.replaceState(null,'','/finance')")
        await p.add_script_tag(url=admin.base + "/api/finance_tracker/ui/main.js")
        await p.evaluate(BOOT, dict(token=admin.token, id=admin.user.id, card=False))
        await settled(p)
        assert await p.evaluate("ft.active==='ledger'&&ft._section()==='balances'")
        await mark.press("Shift+F10")
        print("PASS favorite on same-origin reentry")
        await p.evaluate("async m=>{window.l=child('ledger');l.month=m;await l.refresh()}", M)
        await settled(p)
        await p.locator("#header-booking-search:visible").first.click()
        field = p.locator(".ft-search-input:visible")
        await field.fill("120,00")
        result = p.locator('[data-search-id="' + tid + '"]:visible').first
        await result.wait_for()
        assert "Testaufwand" in await result.inner_text()
        await result.click()
        editor = p.locator('form[data-op="edit_transaction"]:visible')
        await editor.wait_for()
        assert await editor.locator("[name=id]").input_value() == tid
        await p.keyboard.press("Escape")
        await p.wait_for_timeout(300)
        assert not await editor.is_visible()
        assert await p.evaluate("l.month==='2026-11' && l.tab==='balances'")
        print("PASS search by amount, edit by ID, Escape, period retained")
        await p.evaluate(
            "async()=>{ft.bookingSubview='changes';await ft.selectTab('bookings',{native:true})}"
        )
        await settled(p)
        for aid in (a, b):
            await p.evaluate(
                "a=>{const sel=l.shadowRoot.querySelector('#history-account');sel.value=a;sel.dispatchEvent(new Event('change'))}",
                aid,
            )
            await settled(p)
            shown = await p.evaluate(
                "Array.from(l.shadowRoot.children).filter(el=>el.offsetWidth).map(el=>el.innerText).join(' ')"
            )
            assert "300,00" in shown and ("Testaufwand" in shown) == (aid == a), shown[:500]
            assert await p.evaluate("l.month==='2026-11' && l.historyAccount===" + repr(aid))
        assert not p.faults and not await p.evaluate("errors"), (p.faults, await p.evaluate("errors"))
        print("PASS A and B in history with transfer")
        await browser.close()


if __name__ == "__main__":
    main(navigation)
