"""Chromium, original HA static assets and WS. Local harness hosts panel/card."""

import os
from qa_ha import main
from qa_month import seed, M
from playwright.async_api import async_playwright

BOOT = """async ({token,id,card})=>{
 window.qaBoot=performance.now();
 const sock=new WebSocket(location.origin.replace(/^http/,'ws')+'/api/websocket');
 const waiting=new Map();let seq=0;
 window.calls=[];window.errors=[];window.pending=0;
 await new Promise((ok,fail)=>{
   sock.onerror=()=>fail(Error('WebSocket disconnected'));sock.onmessage=e=>{let m=JSON.parse(e.data);if(m.type==='auth_required')sock.send(JSON.stringify({type:'auth',access_token:token}));
   if(m.type==='auth_ok')ok();if(m.type==='auth_invalid')fail(Error('auth'));
   if(m.type==='result'){let f=waiting.get(m.id);waiting.delete(m.id);window.pending--;window.qaLastReply=performance.now();
     if(!m.success)errors.push([f.name,m.error.code,m.error.message]);m.success?f.ok(m.result):f.fail(m.error);}
   };});
 window.hass={user:{id,is_admin:true},language:'de',states:{},themes:{},callWS:msg=>new Promise((ok,fail)=>{
   const name=msg.type+'/'+(msg.op||msg.scope||'');calls.push(name);pending++;
   waiting.set(++seq,{name,ok,fail});sock.send(JSON.stringify({...msg,id:seq}));})};
 window.qaMounted=performance.now();
 window.host=document.createElement(card?'finance-tracker-card':'finance-tracker-unified-panel-v452');
 if(card)host.setConfig({view:'ledger',dashboard_path:'dashboard-finanzen'});
 document.body.appendChild(host);host.hass=hass;
 window.ft=card?host.firstElementChild:host;
 window.child=k=>ft.shadowRoot.querySelector('#'+k+' > *');
}"""


async def settled(p):
    await p.wait_for_function("window.ft?.ready && !!window.child?.('ledger') && pending===0")
    await p.wait_for_timeout(85)
    await p.wait_for_function("pending===0")


async def start(browser, c, width, height, card=False):
    p = await browser.new_page(
        viewport=dict(width=width, height=height),
        has_touch=True,
        locale="de-DE",
        timezone_id="Europe/Berlin",
    )
    p.set_default_timeout(9000)
    p.faults = []
    p.on("pageerror", lambda e: p.faults.append(str(e)))
    p.on(
        "console",
        lambda msg: print("CONSOLE", msg.text[:180]) if msg.type in ("warning", "error") else None,
    )
    url = c.base + ("/dashboard-finanzen/monatsuebersicht" if card else "/finance")
    await p.goto(c.base + "/ft-qa", wait_until="domcontentloaded")
    await p.evaluate("url=>history.replaceState(null,'',url)", url)
    await p.add_script_tag(url=c.base + "/api/finance_tracker/ui/main.js")
    await p.evaluate(BOOT, dict(token=c.token, id=c.user.id, card=card))
    await settled(p)
    return p


async def check(hass, entry, admin, user, reader):
    await seed(admin)
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(
            executable_path=os.environ.get("FT_CHROME") or None, args=["--disable-dev-shm-usage"]
        )
        print("BROWSER", browser.version)
        for w, h, card in [(1440, 900, False), (390, 844, True), (844, 390, True)]:
            p = await start(browser, admin, w, h, card)
            print("START", w, card, await p.evaluate("[ft.active,ft._section(),calls,errors]"))
            await p.evaluate("async m=>{child('ledger').month=m;await child('ledger').refresh()}", M)
            await settled(p)
            visible = await p.evaluate(
                "Array.from(child('ledger').shadowRoot.children).filter(el=>el.offsetWidth).map(el=>el.innerText).join(' ')"
            )
            assert all(
                x in visible
                for x in (
                    "3.380,00",
                    "2.000,00",
                    "150,00",
                    "120,00",
                    "30,00",
                    "1.850,00",
                    "1.880,00",
                    "November 2026",
                )
            )
            values = await p.evaluate("""async()=>{
              const lum=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
              let min=22,n=0;
              const old=ft._preferences;
              for(const profile of Object.keys(FTDesign.profiles).filter(x=>x!=='custom')){
                FTDesign.apply(ft,{...FTDesign.defaults,profile});
                await new Promise(requestAnimationFrame);
                let style=getComputedStyle(ft);
                for(const k of ['card','card2','card3','button','subheader','group','start','end']){
                  const color=t=>lum(style.getPropertyValue('--ft-'+k+t).trim());
                  for(const role of ['text','muted','accent','good','bad','warn','transfer']){
                    const a=color(''),b=color('-'+role);
                    min=Math.min(min,(Math.max(a,b)+.05)/(Math.min(a,b)+.05));n++;
                  }
                }
                if(document.documentElement.scrollWidth>innerWidth)throw Error(profile);
              }
              FTDesign.apply(ft,old);return [n,min];
            }""")
            print("COLOURS", w, values)
            assert values[0] == 504 and values[1] >= 4.5
            assert await p.evaluate("child('ledger').data.total_cents===338000")
            if os.environ.get("FT_SHOTS"):
                await p.screenshot(path=f"logs/{w}.png")
            for view, subs in [
                ("ledger", ["summary", "overview", "balances", "proposals"]),
                ("bookings", ["changes", "audit"]),
                ("planning", ["planning", "annual", "templates"]),
                ("analysis", ["development", "owners", "interest", "actual"]),
                ("master", ["accounts", "owners", "categories", "notifications"]),
                ("closing", [""]),
                ("annual", [""]),
                ("design", [""]),
            ]:
                for sub in subs:
                    value = await p.evaluate(
                        """async ([v,s])=>{
                        const t=performance.now();calls.length=0;
                        if(s)ft[({analysis:'analysis',bookings:'booking',master:'master',ledger:'ledger',planning:'planning'})[v]+'Subview']=s;
                        await ft.selectTab(v,{native:true});
                        return Math.round(performance.now()-t)}""",
                        [view, sub],
                    )
                    await settled(p)
                    result = await p.evaluate(
                        "[ft._section(),calls.length,document.documentElement.scrollWidth-innerWidth,errors.splice(0)]"
                    )
                    print(w, view, sub, value, result)
                    assert result[2:] == [0, []] and (not sub or result[0] == sub) and not p.faults, (
                        result,
                        p.faults,
                    )
            if w == 390:
                await admin(
                    "v2",
                    "add_account",
                    dict(
                        name="Gemeinschaftskonto-" + "A" * 60,
                        opening_date="2026-01-01",
                        opening_cents=9876543210,
                    ),
                )
                await p.evaluate(
                    "async()=>{ft.ledgerSubview='balances';await ft.selectTab('ledger',{native:true})}"
                )
                await settled(p)
                assert await p.evaluate(
                    "document.documentElement.scrollWidth<=innerWidth && !errors.length"
                )
                await p.locator("[data-balance-owner]:visible").first.click()
                await settled(p)
                assert await p.evaluate(
                    "Array.from(child('ledger').shadowRoot.querySelectorAll('.ft-balance-row')).some(x=>x.innerText.includes('Gemeinschaftskonto'))"
                )
                assert await p.evaluate("document.documentElement.scrollWidth<=innerWidth")
                if os.environ.get("FT_SHOTS"):
                    await p.screenshot(path="logs/long.png", full_page=True)
                await p.evaluate(
                    "async()=>{ft.ledgerSubview='summary';await ft.selectTab('ledger',{native:true})}"
                )
                await settled(p)
                assert await p.evaluate("document.documentElement.scrollWidth<=innerWidth")
                break_id = next(
                    x["id"]
                    for x in (await reader("v2", "overview", dict(month=M)))["accounts"]
                    if x["name"].startswith("Gemeinschaftskonto-")
                )
                await admin(
                    "v2",
                    "update_account",
                    dict(id=break_id, name="Test", opening_date="2026-01-01", opening_cents=0),
                )
                await admin("v2", "delete_account", dict(id=break_id))
            await p.close()
        await browser.close()


if __name__ == "__main__":
    main(check)
