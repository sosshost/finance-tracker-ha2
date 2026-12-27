"""Real Chromium gestures and form, wire-level replies locally dropped before/after dispatch."""

from qa_browser import start, settled, async_playwright, main, seed, M, os


async def touch(page):
    c = await page.context.new_cdp_session(page)

    async def gesture(delta, dy=0):
        for i, d in enumerate([0, *delta]):
            await c.send(
                "Input.dispatchTouchEvent",
                dict(
                    type="touchMove" if i else "touchStart",
                    touchPoints=[dict(x=310 - d, y=440 - int(dy * i / len(delta)), id=1)],
                ),
            )
            await page.wait_for_timeout(65)
            if i == 2 and not dy:
                assert await page.evaluate("!!ft._cubeRun"), await page.evaluate(
                    "[ft.active,ft._cubeAvailable(),!!ft._cubeTouch]"
                )
                await page.wait_for_timeout(170)
                assert await page.evaluate("!!ft._cubeRun")
        await c.send("Input.dispatchTouchEvent", dict(type="touchEnd", touchPoints=[]))
        await page.wait_for_timeout(520)
        await settled(page)
        return await page.evaluate("ft.active")

    assert await gesture([25, 151, 81, 18]) == "ledger"
    assert await gesture([30, 80, 110]) == "ledger"
    assert await gesture([35, 92, 123]) == "bookings"
    print("PASS hold, reversal, under/over 30 percent")
    assert await gesture([0, 2, 4, 5], 165) == "bookings"
    print("PASS vertical drag, no view change")


async def interaction(hass, entry, admin, user, reader):
    a, b, _, _, _ = await seed(admin)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv("FT_CHROME") or None)
        p = await start(browser, admin, 390, 844)
        await p.evaluate(
            "async m=>{window.l=child('ledger');l.month=m;await l.refresh();window.$l=k=>l.shadowRoot.querySelector(k)}",
            M,
        )
        await settled(p)
        await p.locator("#help-open:visible").first.click()
        await p.locator("#help-overlay").wait_for(state="visible")
        await p.keyboard.press("Escape")
        await p.locator("#help-overlay").wait_for(state="hidden")
        print("PASS help, Escape")
        await p.evaluate("""()=>{window.alerts=[];window.realWS=hass.callWS;window.mode='';
          window.FTDialog.alert=async(...values)=>{alerts.push(values.join(' '))};
          window.FTDialog.confirm=async(...values)=>{alerts.push(values.join(' '));return true};
          hass.callWS=async m=>{
            if(m.op==='add_transaction'){
                if(mode==='before')throw Error('offline');
                const res=await realWS(m);
                if(mode==='after')throw Error('lost');
                return res;
            }
            return realWS(m);
          }}""")

        async def submit(mode):
            await p.evaluate("m=>{mode=m;alerts.length=0;calls.length=0}", mode)
            if not await p.locator("#quick-amount").is_visible():
                await p.locator("#toggle-quick").first.click()
            await p.locator("#quick-amount").wait_for(state="visible")
            await p.locator("#quick-amount").fill("12,34")
            await p.keyboard.press("Tab")
            assert await p.evaluate("l.shadowRoot.activeElement?.id==='quick-description'")
            await p.locator("#quick-description").fill("Testaufwand")
            await p.locator("#quick-date").fill("2026-11-12")
            await p.locator("#quick-account").evaluate(
                "(el,a)=>{el.value=a;el.dispatchEvent(new Event('change'))}", a
            )
            await p.wait_for_timeout(480)
            assert await p.evaluate("$l('#quick-plan-position').options.length>1")
            await p.locator("#quick-plan-position").evaluate(
                "el=>{el.selectedIndex=1;el.dispatchEvent(new Event('change'))}"
            )
            assert await p.evaluate("!!$l('#quick-plan-position').value")
            if mode == "ok":
                await p.set_viewport_size(dict(width=390, height=490))
                await p.wait_for_timeout(120)
                assert await p.locator("#quick-save").is_visible()
                if os.getenv("FT_SHOTS"):
                    await p.screenshot(path="logs/keyboard.png")
                await p.set_viewport_size(dict(width=390, height=844))
                await p.wait_for_timeout(120)
            await p.locator("#quick-save").evaluate("el=>{el.click();el.click()}")
            await p.wait_for_function("!l._bookingBusy")
            await settled(p)
            print(
                "Submit",
                mode,
                await p.evaluate(
                    "[alerts,calls.filter(x=>x.endsWith('/add_transaction')).length,!!l.pendingBooking()]"
                ),
            )
            assert await p.evaluate("calls.filter(x=>x.endsWith('/add_transaction')).length") == (
                0 if mode == "before" else 1
            )

        async def verify(n):
            data = await reader("v2", "overview", dict(month=M))
            assert data["total_cents"] == 338000 - 1234 * n, data["total_cents"]
            plan = await reader("plan_actual", "list", dict(month=M))
            line = next(x for x in plan["positions"] if x["kind"] == "expense")
            assert line["actual_cents"] == 12000 + 1234 * n

        await submit("ok")
        await verify(1)
        for mode, expected in [("before", 1), ("after", 2)]:
            await submit(mode)
            assert await p.evaluate("!!l.pendingBooking()&&alerts.join(' ').includes('unklar')")
            await p.evaluate("async()=>{mode='';await l.refresh()}")
            await settled(p)
            assert await p.evaluate("!l.pendingBooking()")
            assert await p.evaluate(
                "alerts.join(' ').includes("
                + ("'Buchung gespeichert'" if mode == "after" else "'Buchung fehlt'")
                + ")"
            )
            await verify(expected)
        print("PASS double click, atomic plan, before/after receipt check")
        assert not p.faults and not await p.evaluate("errors"), (p.faults, await p.evaluate("errors"))
        await p.close()
        p = await start(browser, admin, 390, 844)
        await touch(p)
        assert not p.faults and not await p.evaluate("errors"), (p.faults, await p.evaluate("errors"))
        await browser.close()


if __name__ == "__main__":
    main(interaction)
