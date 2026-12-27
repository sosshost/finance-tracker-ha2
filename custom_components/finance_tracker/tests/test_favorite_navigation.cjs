const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(require('path').join(__dirname,'../panel/unified.js'),'utf8');
const start=src.indexOf("  const cardTag='finance-tracker-card';"),end=src.lastIndexOf('})();');assert(start>0&&end>start);
const store=new Map(), listeners={};let definitions={}, instances=[];
const location={pathname:'/dashboard-finanzen/auswertungen'};
const history={replaceState(_a,_b,p){location.pathname=p},pushState(_a,_b,p){location.pathname=p}};
const window={addEventListener(n,f){(listeners[n]??=[]).push(f)},dispatchEvent(e){for(const f of listeners[e.type]||[])f(e)}};
class HTMLElement{constructor(){this.isConnected=true;this.style={};this.parentNode=null}append(el){el.parentNode=this}remove(){this.parentNode=null}}
const customElements={get:n=>definitions[n],define:(n,v)=>definitions[n]=v};
const document={createElement(){const core={active:'ledger',ready:true,selectCalls:[],setAttribute(){},remove(){},_applyFavorite(f){this.favorite=f;this[f.view+'Subview']=f.sub},_restoreNativeView(v){this.selectTab(v)},selectTab(v){this.active=v;this.displayedSubview=this[v+'Subview'];this.selectCalls.push(v)}};instances.push(core);return core}};
class CustomEvent{constructor(type,options){this.type=type;this.detail=options?.detail}}
const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
const context={HTMLElement,customElements,document,window,history,location,CustomEvent,localStorage,tag:'test-core',Object};vm.createContext(context);vm.runInContext(src.slice(start,end),context);
const Card=definitions['finance-tracker-card'];const hass={user:{id:'test-user'}};
function attach(view){const c=new Card();c.setConfig({view,dashboard_path:'dashboard-finanzen'});c.hass=hass;return c}
function move(path){location.pathname=path;window.dispatchEvent(new CustomEvent('location-changed'))}
store.set('ft_start_view_v1:test-user:dashboard-finanzen',JSON.stringify({view:'ledger',sub:'balances'}));
attach('analysis');assert.equal(location.pathname,'/dashboard-finanzen/monatsuebersicht','cold start from restored non-default route');attach('ledger');assert.equal(instances[0].favorite.sub,'balances');
move('/dashboard-finanzen/auswertungen');attach('analysis');assert.equal(location.pathname,'/dashboard-finanzen/auswertungen','normal internal navigation stays intact');
move('/config');move('/dashboard-finanzen/auswertungen');attach('analysis');assert.equal(location.pathname,'/dashboard-finanzen/monatsuebersicht','return from another app');attach('ledger');
move('/config');move('/dashboard-finanzen/monatsuebersicht');attach('ledger');assert.equal(instances[0].ledgerSubview,'balances','same-view subview restored');
instances[0].ledgerSubview='changes';instances[0].displayedSubview='changes';instances[0].active='ledger';
move('/config');move('/dashboard-finanzen/auswertungen');attach('analysis');
assert.equal(location.pathname,'/dashboard-finanzen/monatsuebersicht');
assert.equal(instances[0].displayedSubview,'balances','favorite updates displayed child even when redirecting to its already active main view');
attach('ledger');assert.equal(instances[0].displayedSubview,'balances');
move('/config');const stale=attach('analysis');assert.equal(location.pathname,'/config','stale card ignored');
store.delete('ft_start_view_v1:test-user:dashboard-finanzen');move('/dashboard-finanzen/auswertungen');attach('analysis');assert.equal(location.pathname,'/dashboard-finanzen/auswertungen','without favorite existing route remains');
console.log('PASS: cold start, restored route, return from another app, same-view subview, internal navigation, stale card, no favorite');
// A fresh user can open Design directly, without a prior month or finance data.
hass.user={id:'fresh-test-user'};
move('/dashboard-finanzen/design');attach('design');assert.equal(location.pathname,'/dashboard-finanzen/design');assert.equal(instances.at(-1).active,'design');
move('/dashboard-finanzen/monatsuebersicht');attach('ledger');assert.equal(instances.at(-1).active,'ledger');
move('/dashboard-finanzen/design');attach('design');assert.equal(instances.at(-1).active,'design');
console.log('PASS: standalone Design route for a fresh user and subsequent navigation');
