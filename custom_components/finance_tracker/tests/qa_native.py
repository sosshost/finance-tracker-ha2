"""HA frontend with real Lovelace, real sidebar and a disposable test admin session."""

import os, json
from qa_ha import main
from qa_month import seed
from playwright.async_api import async_playwright


async def native(hass, entry, admin, user, reader):
    await seed(admin)
    await admin.ws.send_json(dict(id=admin.n + 1, type="http/config/promote"))
    admin.n += 1
    assert (await admin.ws.receive_json())["success"]
    if "onboarding" in hass.data:
        hass.data["onboarding"].onboarded = True
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.environ.get("FT_CHROME") or None)
        context = await browser.new_context(
            viewport=dict(width=1440, height=900),
            locale="de-DE",
            timezone_id="Europe/Berlin",
            has_touch=True,
        )
        tokens = json.dumps(
            dict(
                access_token=admin.token,
                hassUrl=admin.base,
                expires_in=1800,
                token_type="Bearer",
                expires=4102444800000,
                clientId=admin.base + "/",
            )
        )
        await context.add_init_script(
            "if(location.origin==="
            + json.dumps(admin.base)
            + ")localStorage.setItem('hassTokens',"
            + json.dumps(tokens)
            + ")"
        )
        await context.add_init_script(
            """window.addEventListener('unhandledrejection', event=>console.error('rejection',event.reason?.code, event.reason?.message?.slice(0,100)))"""
        )
        p = await context.new_page()
        await p.route(
            "**/*", lambda r: r.continue_() if r.request.url.startswith(admin.base + "/") else r.abort()
        )
        faults = []

        def watch(ws):
            ids = {}

            def send(f):
                if isinstance(f, str):
                    m = json.loads(f)
                    if "id" in m:
                        ids[m["id"]] = m.get("type")

            def receive(f):
                if not isinstance(f, str):
                    return
                result = json.loads(f)
                for m in result if isinstance(result, list) else [result]:
                    if m.get("success") is False:
                        cmd = ids.get(m.get("id"))
                        print("WS error", cmd, m.get("error", {}).get("code"))
                        faults.append(cmd)

            ws.on("framesent", send)
            ws.on("framereceived", receive)

        p.on("websocket", watch)
        p.set_default_timeout(12000)
        p.on("pageerror", lambda e: faults.append(str(e)[:160]))
        p.on(
            "console",
            lambda msg: (
                print("CONSOLE", msg.type, msg.text[:135]) if msg.type in ("warning", "error") else None
            ),
        )
        p.on(
            "response",
            lambda r: (
                print("ASSET", r.status, r.url.split("/ui/")[-1].split("&")[0])
                if "/finance_tracker/ui/" in r.url
                else None
            ),
        )
        try:
            for path, w, h in [
                ("/finance", 1440, 900),
                ("/dashboard-finanzen/monatsuebersicht", 390, 844),
                ("/dashboard-finanzen/buchungen", 844, 390),
            ]:
                await p.set_viewport_size(dict(width=w, height=h))
                await p.goto(admin.base + path, wait_until="domcontentloaded")
                core = p.locator("finance-tracker-unified-panel-v452").first
                await core.wait_for(state="visible")
                await p.wait_for_timeout(1200)
                print(
                    "NATIVE",
                    path,
                    await core.evaluate(
                        "el=>[el.active,el.ready,el.dashboardMode,el._section(),el.shadowRoot.querySelector('#ledger > *')?.data?.month,document.characterSet]"
                    ),
                )
                assert await core.evaluate(
                    "el=>el.ready && el.shadowRoot.querySelector('#ledger > *')?.data?.month!=null"
                )
                if os.getenv("FT_SHOTS"):
                    await p.screenshot(path=f"logs/native{w}.png")
            assert not faults, faults
        except Exception:
            print(
                "PAGE",
                await p.evaluate(
                    "[location.pathname,document.title,document.body.innerText.slice(0,120)]"
                ),
            )
            if os.getenv("FT_SHOTS"):
                await p.screenshot(path="logs/native_error.png")
            raise
        finally:
            await browser.close()


if __name__ == "__main__":
    main(native)
