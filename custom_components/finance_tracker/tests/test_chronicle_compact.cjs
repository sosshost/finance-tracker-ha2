const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const registry = new Map();
const window = {addEventListener(){}, FTDisplayDate:s=>s, FTChronicle:{amountClass:(k,n)=>k==='transfer'?'chronicle-transfer':n<0?'negative':'positive',card:({title,actions,cells})=>`<article>${title}${actions}${cells.map(c=>c.value).join('|')}</article>`,actions:c=>c.map(x=>`<button ${x.attrs}>${x.label}</button>`).join('')}};
const ctx=vm.createContext({window, HTMLElement:class {}, customElements:{get:k=>registry.get(k),define:(k,v)=>registry.set(k,v)}, console});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../panel/entrypoint.js'),'utf8'),ctx);
const p=Object.create(registry.get('finance-tracker-panel-v452').prototype);
Object.assign(p,{month:'2026-12',historyAccount:'',historyOwner:'',changeGroupsOpen:new Set(['chronicle:2026-12-10']), accountMeta:{}, data:{accounts:[],closings:[],locked_accounts:[],transactions:[
{id:'a',booked:'2026-12-10',created:'1',kind:'expense',account_id:'1',description:'Einkauf <Test>',amount_cents:-1234,category_name:'Lebensmittel'},
{id:'b',booked:'2026-12-12',created:'2',kind:'transfer',account_id:'1',from_id:'1',to_id:'2',from_name:'Giro',to_name:'Sparen',transfer_id:'t',description:'Sparen',amount_cents:-5000},
{id:'c',booked:'2026-11-12',kind:'income',account_id:'2',description:'Alt',amount_cents:100}
]}});
p.transactionAccountLabel=(id,name)=>name||'Konto '+id;
let html=p.renderBookingChronicle(p.data);
assert.match(html,/data-chronicle-view="compact" aria-pressed="true"/);
p.chronicleView="cards"; html=p.renderBookingChronicle(p.data);
assert.match(html,/data-chronicle-view="cards" aria-pressed="true"/);
assert.match(html,/Einkauf &lt;Test&gt;/);
p.chronicleView='compact';
html=p.renderBookingChronicle(p.data);
assert.match(html,/data-chronicle-view="compact" aria-pressed="true"/);
assert(html.indexOf('data-chronicle-detail="b"')<html.indexOf('data-chronicle-detail="a"'));
assert(!html.includes('>Alt<'));
assert.match(html,/chronicle-transfer/);
assert(!html.includes('data-change-edit='));
p.chronicleDetail='a'; html=p.renderBookingChronicle(p.data);
assert.match(html,/data-change-edit="a"/);
const opened=html.match(/<button[^>]*data-chronicle-detail="a"[^>]*>/)[0];
assert.match(opened,/aria-expanded="true"/);
assert.match(opened,/Details einklappen/);
assert(!/aria-label="[^"]*schließen/i.test(opened), 'Globale Schließen-Regel darf nicht greifen');
assert.match(html,/data-change-void="a"/);
p.data.locked_accounts=['1']; html=p.renderBookingChronicle(p.data);
assert(!html.includes('data-change-edit='));
p.historyAccount='2';html=p.renderBookingChronicle(p.data);
assert(html.includes('data-chronicle-detail="b"'));
assert(!html.includes('data-chronicle-detail="a"'));
p.historyAccount='3';html=p.renderBookingChronicle(p.data);
assert.match(html,/Keine Buchungen für die aktuelle Auswahl/);
const globalCss=fs.readFileSync(path.join(__dirname,'../panel/unified.js'),'utf8');
assert.match(globalCss, /button\[aria-label\*="schließen" i\]:not\(\.ft22-quick-backdrop\):not\(\.ft-compact-row\)/);
console.log('Kompakte Chronik: OK');
