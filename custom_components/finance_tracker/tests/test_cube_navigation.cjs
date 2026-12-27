const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const classes=new Map(),listener={},created=[],calls=[],frames=new Map(),events=new Map();let frameId=0,now=0;
const location={pathname:'/dashboard-finanzen/monatsuebersicht'};
const window={addEventListener(n,f){events.set(n,f)},removeEventListener(n){events.delete(n)},innerHeight:800,innerWidth:390,matchMedia:()=>({matches:false})};
function node(tag='div'){
 const n={tag,style:{setProperty(k,v){this[k]=v}},dataset:{},children:[],classList:{toggle(){}},setAttribute(){},append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a},remove(){this.removed=true},attachShadow(){return this.shadowRoot=node('shadow')},querySelector(){return null},getElementById(){return null},cloneNode(){return node(tag)},get childNodes(){return this.children}};
 if(tag.startsWith('finance-tracker-')){n.abortTransient=()=>{n.aborted=true};n.refresh=async()=>{n.refreshCalled=true;};n.attachShadow();}
 created.push(n);return n;
}
const content=Object.assign(node('content'),{clientWidth:390,getBoundingClientRect:()=>({left:0,right:390,width:390,height:1500,top:-200,bottom:1300}),addEventListener(n,f){listener[n]=f},setPointerCapture(){this.captured=true},releasePointerCapture(){this.captured=false}});
const panel=Object.assign(node('panel'),{month:'2026-12',getBoundingClientRect:()=>({top:-200})});panel.attachShadow().append(node('style'),node('main'));
const root={getElementById:()=>content,querySelector:()=>panel};
const document={documentElement:{clientWidth:390},body:node('body'),createElement:node,addEventListener(){},removeEventListener(){}};
const context=vm.createContext({window,location,document,console,HTMLElement:class{},customElements:{get:k=>classes.get(k),define:(k,v)=>classes.set(k,v)},Date,Set,Map,Event:class{},setTimeout,clearTimeout,getComputedStyle:()=>({length:0}),requestAnimationFrame:f=>{frames.set(++frameId,f);return frameId},cancelAnimationFrame:id=>frames.delete(id)});
vm.runInContext(fs.readFileSync(__dirname+'/../panel/unified.js','utf8'),context);
const proto=classes.get('finance-tracker-unified-panel-v452').prototype;
const app=Object.assign(Object.create(proto),{ready:true,isConnected:true,active:'ledger',shadowRoot:root,style:{},_topOverlay:()=>null,dashboardMode:false,_hass:{user:{id:'u'},callWS:async()=>({})},ledgerSubview:'summary',bookingSubview:'changes',analysisSubview:'development',planningSubview:'planning',selectTab(target,options){calls.push([target,options.cube]);this.active=target;}});
const from=()=>app.active;
const e=(x,y,extra={})=>({pointerType:'pen',pointerId:1,isPrimary:true,clientX:x,clientY:y,composedPath:()=>[{matches:()=>false},content],cancelable:true,preventDefault(){this.prevented=true},...extra});
const t=(x,y,extra={})=>({identifier:1,clientX:x,clientY:y,...extra});
const touch=(x,y,extra={})=>({...e(x,y),touches:[t(x,y)],changedTouches:[t(x,y)],...extra});
const up=(x,y)=>touch(x,y,{touches:[]});
const tick=async()=>{await Promise.resolve();const queue=[...frames];frames.clear();now+=70;for(const [,f]of queue)f(now);await Promise.resolve();};
async function drain(){for(let i=0;i<15;i++)await tick();}
const swipe=(x,y,extra={})=>{listener.touchstart(touch(190,100,extra));listener.touchmove(touch(x,y));listener.touchend(up(x,y));};
(async()=>{
 app._installCubeGestures();assert.equal(Object.keys(listener).length,11);
 assert.equal(app._cubeTarget(-1,['planning','ledger','bookings']), 'planning');
 assert.equal(app._cubeTarget(1,['planning','ledger','analysis']), 'analysis');
 assert.equal(app._cubeTarget(1,['planning','ledger']),null);
 // Vertical/diagonal, protected form, system edge, pending editor.
 for(const [x,y,ex] of [[180,400,{}],[110,200,{}],[80,100,{composedPath:()=>[{matches:()=>true},content]}]]){
  swipe(x,y,ex);await drain();assert.equal(from(),'ledger');assert.equal(app._cubeRun,undefined);
 }
 listener.touchstart(touch(10,100));listener.touchmove(touch(150,100));listener.touchend(up(150,100));await drain();assert.equal(from(),'ledger');
 panel.editId='dirty';swipe(60,100);await drain();assert.equal(from(),'ledger');delete panel.editId;
 // 30% = 117 px at 390px. Slow motion has no timer-based completion.
 listener.touchstart(touch(250,100));listener.touchmove(touch(235,100));const run=app._cubeRun;
 assert(run.stage,'independent stage must exist');assert.equal(run.outgoing.scrollTop,200);
 assert.equal(run.stage.style['--ft-sticky-top'],'0px');
 // Android sends compatibility pointer events for a touch; they must never
 // acquire capture or cancel the live touch stream, including descendant loss.
 listener.pointerdown(e(235,100,{pointerType:'touch'}));
 listener.pointermove(e(220,100,{pointerType:'touch'}));
 listener.lostpointercapture(e(220,100,{pointerType:'touch'}));
 listener.pointercancel(e(220,100,{pointerType:'touch'}));
 assert.equal(app._cubeRun,run);assert.equal(app._cubeTouch.kind,'touch');assert(!content.captured);
 // Vertical viewport resize (address bar) must not cancel the horizontal drag.
 events.get('resize')();assert.equal(app._cubeRun,run);

 listener.touchmove(touch(180,100));const a=run.progress;assert(a>0&&a<.5);assert.match(run.outgoing.style.transform,/rotateY\(-/);assert.match(run.incoming.style.transform,/rotateY\(/);
 await drain();assert.equal(run.progress,a,'holding finger does not animate');assert.equal(from(),'ledger');
 listener.touchmove(touch(210,100));assert(run.progress<a,'moving finger back reverses angle');
 listener.touchend(up(210,100));await drain();assert.equal(from(),'ledger');assert.equal(app._cubeRun,null);assert(run.stage===null);
 // Exact threshold commits, but only on release after finishing the cube.
 listener.touchstart(touch(250,100));listener.touchmove(touch(133,100));assert.equal(app._cubeRun.progress,.5);assert.equal(from(),'ledger');
 const committing=app._cubeRun;listener.lostpointercapture(e(133,100,{pointerType:'touch'}));assert.equal(app._cubeRun,committing);listener.touchend(up(133,100));assert.equal(from(),'ledger');await drain();assert.equal(from(),'bookings');assert.deepEqual(calls.at(-1),['bookings',true]);assert.equal(committing.stage,null);
 // A gesture beyond threshold can be pulled back before releasing (no navigation).
 listener.touchstart(touch(250,100));listener.touchmove(touch(100,100));assert(app._cubeRun.progress>.5);
 listener.touchmove(touch(170,100));listener.touchend(up(170,100));await drain();assert.equal(from(),'bookings');
 // Pointer cancellation and second finger.
 listener.touchstart(touch(250,100));listener.touchmove(touch(100,100));listener.touchcancel(touch(100,100));await drain();assert.equal(from(),'bookings');
 listener.touchstart(touch(250,100));listener.touchmove(touch(100,100));listener.touchstart(touch(80,100,{touches:[t(100,100),t(80,100,{identifier:2})]}));await drain();assert.equal(from(),'bookings');
 // Pen can transfer capture, but only loss on the capture owner cancels it.
 listener.pointerdown(e(250,100));listener.pointermove(e(100,100));const penRun=app._cubeRun;
 listener.lostpointercapture(e(100,100));assert.equal(app._cubeRun,penRun);
 listener.lostpointercapture(e(100,100,{composedPath:()=>[content]}));await drain();assert.equal(from(),'bookings');
 // Reduced motion preserves the user-controlled stage, but skips autonomous settling.
 window.matchMedia=()=>({matches:true});listener.touchstart(touch(80,100));listener.touchmove(touch(210,100));assert.equal(app._cubeRun.reduceSettle,true);assert(app._cubeRun.stage);assert.equal(from(),'bookings');listener.touchend(up(210,100));assert.equal(from(),'ledger');await drain();
 window.matchMedia=()=>({matches:false});
 // Trackpad requires 30% too, and one transition per burst.
 const wheel=()=>({deltaX:120,deltaY:0,deltaMode:0,cancelable:true,composedPath:()=>[content],preventDefault(){this.prevented=true}});
 listener.wheel(wheel());await drain();assert.equal(from(),'bookings');listener.wheel(wheel());await drain();assert.equal(from(),'bookings');
 // Preview may read but cannot run a mutation. It must not outlive cancellation.
 listener.touchstart(touch(250,100));listener.touchmove(touch(180,100));const preview=app._cubeRun.previews.get('planning')._preview;
 assert(preview.refreshCalled);await assert.rejects(preview.hass.callWS({type:'finance_tracker/v2',op:'add_transaction'}),/nur lesender/);
 await preview.hass.callWS({type:'finance_tracker/v2',op:'overview'});app._cancelCube();assert(preview.aborted);
 await assert.rejects(preview.hass.callWS({type:'finance_tracker/v2',op:'overview'}),/nur lesender/);
 // Keep the stage through an asynchronous real-route refresh; do not remove it at the navigation event.
 app.active='bookings';const originalSelect=app.selectTab;let resolveRefresh;
 app.selectTab=function(target,options){originalSelect.call(this,target,options);return new Promise(r=>resolveRefresh=r);};
 listener.touchstart(touch(250,100));listener.touchmove(touch(120,100));const pending=app._cubeRun;
 listener.touchend(up(120,100));for(let i=0;i<8;i++)await tick();
 assert.equal(from(),'planning');assert(pending.committed);assert(pending.stage,'completed face remains until live refresh');
 resolveRefresh();await drain();assert.equal(app._cubeRun,null);assert.equal(pending.stage,null);app.selectTab=originalSelect;
 // Development charts accept main navigation except on independent gesture controls.
 const pathFor=(...classes)=>({composedPath:()=>[...classes.map(cls=>({matches:selectors=>selectors.split(',').includes('.'+cls)})),content]});
 app.active='analysis';
 for(const name of ['ft-trend-pages','owner-chart','owner-flow-overlay']){
  swipe(320,100,pathFor(name));await drain();assert.equal(app.active,'analysis',name);
 }
 for(const name of ['ft-trend-heading','ft-trend-plot','ft-balance-plot','ft-account-plot','ftir-chart']){
  app.active='analysis';
  swipe(320,100,pathFor(name,'ft-trend-chart'));await drain();assert.equal(app.active,'planning',name);
 }
 // Route order and hidden views.
 app.dashboardMode=true;app._hass={user:{id:'u'},callWS:async()=>({views:[{path:'finanzplanung',visible:[{user:'u'}]},{path:'monatsuebersicht'},{path:'buchungen',visible:[{user:'other'}]},{path:'auswertungen'},{path:'design',subview:true}]})};
 const routes=await app._loadCubeRoutes();assert.deepEqual(Array.from(routes),['planning','ledger','analysis']);app.active='planning';assert.equal(app._cubeTarget(1,routes),'ledger');
 app._hass={user:{id:'different'},callWS:async()=>{throw Error('offline')}};assert.equal(await app._loadCubeRoutes(),null);assert.equal(app._cubeTarget(1,null),null);
 console.log('PASS Android touch / implicit capture regression, pen capture, continuous 3D progress, threshold, pause, reversal, cancellation, preview read guard, reduced motion, route order, trackpad');
})().catch(err=>{console.error(err);process.exit(1)});
