"""Form checks in Chromium backed by real HA, including an unacknowledged proposal."""

from qa_browser import start, settled, async_playwright, main, seed, M, os


async def book(hass, entry, admin, user, reader):
    a, b, tid, item, _ = await seed(user)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv("FT_CHROME") or None)
        p = await start(browser, admin, 390, 844)
        await p.evaluate(
            """async m=>{window.l=child('ledger');l.month=m;await l.refresh();
            window.alerts=[];FTDialog.alert=async(...values)=>{alerts.push(values.join(' '))};FTDialog.confirm=async()=>true;
            ft.bookingSubview='changes';await ft.selectTab('bookings',{native:true});}""",
            M,
        )
        await settled(p)
        for aid, other in [(a, b), (b, a)]:
            await p.evaluate("a=>{l.historyAccount=a;l.render()}", aid)
            assert await p.evaluate(
                "([a,b])=>l.historyMatches([a])&&!l.historyMatches([b])", [aid, other]
            )
        await p.evaluate(
            "id=>{l.historyAccount='';l.historyOwner='';l.render();l.openBookingEditor(id)}", tid
        )
        form = p.locator('form[data-op="edit_transaction"]:visible')
        await form.locator("[name=amount_eur]").fill("125,00")
        await form.locator("[data-allocation-id]").fill("125,00")
        await form.locator("[name=reason]").fill("Kontrolle")
        await form.locator("[type=submit]").click()
        await settled(p)
        assert not await p.evaluate("errors.length"), await p.evaluate("[alerts,errors]")
        assert (await reader("v2", "overview", dict(month=M)))["total_cents"] == 337500
        print("PASS account filter predicate, editor and plan allocation")
        await p.evaluate(
            """async m=>{l.month=m;ft.ledgerSubview='proposals';await ft.selectTab('ledger',{native:true});
          const ws=hass.callWS;hass.callWS=async msg=>{
          const result=await ws(msg);if(msg.op==='decide'&&msg.data.action==='confirm')throw Error('lost');return result;
          };alerts=[];calls=[];}""",
            M,
        )
        await settled(p)
        await p.locator('[data-proposal-edit="Testaufwand"]:visible').click()
        q = p.locator("#confirm-proposal:visible")
        await q.locator("[name=amount_eur]").fill("5,00")
        await q.locator("[type=submit]").click()
        await p.locator("#propagate-confirm:visible").evaluate("el=>{el.click();el.click()}")
        await p.wait_for_function("!l._bookingBusy")
        await settled(p)
        print(await p.evaluate("[alerts,errors,!!l.pendingBooking()]"))
        assert await p.evaluate(
            "!!l.pendingBooking() && calls.filter(x=>x.endsWith('/decide')).length===1 && alerts.join(' ').includes('unklar')"
        )
        await p.evaluate("async()=>{await l.refresh()}")
        await settled(p)
        assert await p.evaluate("!l.pendingBooking()&&alerts.join(' ').includes('Buchung gespeichert')")
        assert (await reader("v2", "overview", dict(month=M)))["total_cents"] == 337000
        prop = next(
            r
            for r in (await reader("proposals", "list", dict(month=M)))["proposals"]
            if r["kind"] == "expense"
        )
        assert prop["remaining_cents"] == 2000
        assert not p.faults and not await p.evaluate("errors"), (p.faults, await p.evaluate("errors"))
        print("PASS proposal, double tap, lost reply, partial amount and receipt")
        await browser.close()


if __name__ == "__main__":
    main(book)
