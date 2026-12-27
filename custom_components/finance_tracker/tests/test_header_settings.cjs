const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/../panel/unified.js','utf8');
const classes=new Map();
class Element{
  constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.style={setProperty(){}};this.events={};this.classList={toggle(){}};}
  append(...els){this.children.push(...els);}
  appendChild(el){this.append(el);}
  setAttribute(k,v){this[k]=v;}
  addEventListener(k,v){this.events[k]=v;}
  querySelector(sel){return this.children.find(e=>'.'+e.className===sel)||null;}
  insertAdjacentElement(_,el){main.append(el);}
  remove(){main.children=main.children.filter(e=>e!==this);}
}
const main=new Element('main'),header=new Element('header');main.append(header);
main.querySelector=function(s){if(s.includes('.ft-page-head')||s.includes('header'))return header;return Element.prototype.querySelector.call(this,s);};
const styles=new Map(),root={querySelector:s=>s==='main.wrap'?main:null,querySelectorAll:()=>[],getElementById:k=>styles.get(k),append:s=>styles.set(s.id,s),appendChild:s=>styles.set(s.id,s)};
const ctx=vm.createContext({window:{addEventListener(){}},document:{createElement:t=>new Element(t)},console,HTMLElement:class{},customElements:{get:k=>classes.get(k),define:(k,v)=>classes.set(k,v)},Date,Set,Map,Event:class{}});
vm.runInContext(source,ctx);
const p=Object.create(classes.get('finance-tracker-unified-panel-v452').prototype);
let settings=0,help=0,favorite=null,tab=null;
Object.assign(p,{active:'ledger',ledgerSubview:'summary',dashboardMode:true,_favorite:()=>null,_openSettings:()=>settings++,_setFavorite:s=>favorite=s,selectTab:s=>tab=s,shadowRoot:{getElementById:k=>k==='help-open'?{click:()=>help++}:{hidden:false},querySelector:()=>({shadowRoot:root})}});
p._placeSubnav('ledger');
const actions=header.querySelector('.ft-header-actions');
assert(actions);assert.equal(actions.children.length,2);
assert.equal(actions.children[0].title,'Einstellungen');assert.equal(actions.children[1].textContent,'?');
actions.children[0].onclick();actions.children[1].onclick();assert.equal(settings,1);assert.equal(help,1);
assert.equal(main.querySelector('.ft-ux-utility'),null);
p._placeSubnav('ledger');assert.equal(header.children.length,1);
const nav=main.querySelector('.ft-inline-subnav');
nav.events.keydown({target:{closest:()=>({dataset:{sub:'balances'}})},shiftKey:true,key:'F10',preventDefault(){}});assert.equal(favorite,'balances');
p.active='master';p.masterSubview='accounts';p._placeSubnav('ledger');assert(main.querySelector('.ft-ux-utility'));main.querySelector('.ft-ux-utility').children[0].onclick();assert.equal(tab,'ledger');
p.active='ledger';p._placeSubnav('ledger');assert.equal(main.querySelector('.ft-ux-utility'),null);
assert.match(source,/setTimeout\(\(\)=>\{press=null;suppress=true;this\._setFavorite\(b\.dataset\.sub\);\},650\)/);
// Closing owns its actual 3-step navigation; it must not be hidden by generic subnav.
p.active='closing';p._closingOrigin='planning';nav.hidden=false;
p._placeSubnav('closing');assert.equal(nav.hidden,false);
let back=main.querySelector('.ft-ux-utility').children[0];assert.match(back.innerHTML,/Zur Jahresplanung/);back.onclick();assert.equal(tab,'planning');assert.equal(p.planningSubview,'annual');
p._closingOrigin='annual';back.onclick();assert.equal(tab,'annual');
p.active='annual';p._placeSubnav('planning');assert.equal(nav.hidden,true);assert.match(main.querySelector('.ft-ux-utility').children[0].innerHTML,/Zum Monat/);
console.log('PASS header gear/help, idempotent reinsertion, keyboard favorite, contextual back');
