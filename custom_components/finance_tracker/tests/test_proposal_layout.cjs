const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const classes=new Map();
const source=fs.readFileSync(path.join(__dirname,'../panel/entrypoint.js'),'utf8');
const window={FTInterest:{styles:''},FTChronicleStyles:'',FTButtonStyles:'',FTDisclosureStyles:'',FTBackgroundStyles:'',addEventListener(){}};
vm.runInNewContext(source,{HTMLElement:class{},customElements:{get:k=>classes.get(k),define:(k,v)=>classes.set(k,v)},window,console,Date,Set,Map,Event:class{}});
const p=Object.create(classes.get('finance-tracker-panel-v452').prototype);
const proposals=[
 {source_name:'Amazon Music',kind:'expense',status:'open',planned_cents:-1699,actual_cents:0,remaining_cents:1699},
 {source_name:'Teilzahlung',kind:'expense',status:'open',planned_cents:-10000,actual_cents:2500,remaining_cents:7500},
 {source_name:'Gehalt',kind:'income',status:'confirmed',planned_cents:10000,actual_cents:10000},
 {source_name:'Entfallen',kind:'expense',status:'skipped',planned_cents:-2000,actual_cents:0}
];
Object.assign(p,{tab:'proposals',context:'ledger',month:'2026-12',availablePlanMonths:['2026-12'],data:{month:'2026-12',accounts:[],categories:[],transactions:[],locked_accounts:[]},proposals:{released:true,proposals},proposalStatusOpen:new Set(['open','confirmed','skipped']),changeGroupsOpen:new Set(),accountMeta:{},accountOwners:[],message:'',shadowRoot:{innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],getElementById:()=>null}});
p.render();let html=p.shadowRoot.innerHTML;
assert(!html.includes('Planpositionen werden mit ausdrücklich zugeordneten Ist-Buchungen abgeglichen'));
assert(html.includes('proposal-summary proposal-summary-open'));
assert(html.includes('data-proposal-edit="Amazon Music"'));
assert(html.includes('data-proposal-skip="Amazon Music"'));
assert(!html.includes('data-proposal-skip="Teilzahlung"'));
assert(!html.includes('data-proposal-afterwork="Gehalt"'));
p.proposalKindTab='income';p.render();assert(p.shadowRoot.innerHTML.includes('data-proposal-afterwork="Gehalt"'));assert(!p.shadowRoot.innerHTML.includes('data-proposal-edit="Amazon Music"'));
p.proposalKindTab='expense';p.render();html=p.shadowRoot.innerHTML;
assert(html.includes('data-proposal-afterwork="Entfallen"'));
assert(html.includes('bereits gebucht'));
assert(html.includes('75,00'));
assert.match(source,/grid-template-columns:minmax\(0,3fr\) minmax\(0,2fr\)/);
assert.match(source,/proposal-item>\.proposal-name\{background:var\(--ft-card/);
const help=fs.readFileSync(path.join(__dirname,'../panel/unified.js'),'utf8');
assert(help.includes('Planpositionen werden mit ausdrücklich zugeordneten Ist-Buchungen abgeglichen'));
p.proposalEdit={name:'Amazon Music',kind:'expense'};p.render();html=p.shadowRoot.innerHTML;assert(html.includes('id="confirm-proposal"'));assert(html.includes('id="cancel-proposal"'));
p.proposalEdit=null;p.proposals={released:false,proposals:[]};p.render();html=p.shadowRoot.innerHTML;
assert(html.includes('Für diesen Monat ist kein freigegebener Plan vorhanden'));
console.log('Buchungsvorschläge: Status, Beträge, Aktionen und Hilfetext OK');
(async()=>{
 proposals.push({source_name:'Sparrate',kind:'saving_transfer',status:'open',planned_cents:5000,actual_cents:0,remaining_cents:5000});
 p.proposals={released:true,proposals};p.proposalKindTab='transfer';p.render();let display=p.shadowRoot.innerHTML;
 assert(display.includes('data-proposal-edit="Sparrate"'));
 assert(!display.includes('data-proposal-edit="Amazon Music"'));
 assert.match(display,/data-proposal-tab="transfer" aria-selected="true"/);
 assert.match(display,/data-proposal-status="open"[^>]*>Zu prüfen \(1\)/);
 proposals.push({source_name:'Unbekannt',kind:'future_type',status:'open',planned_cents:100,actual_cents:0,remaining_cents:100});p.proposalKindTab='expense';p.render();assert(p.shadowRoot.innerHTML.includes('Weitere Positionen · Art nicht zugeordnet'));assert(p.shadowRoot.innerHTML.includes('data-proposal-edit="Unbekannt"'));
 p.proposalKindTab='transfer';
 const nodes=['expense','income','transfer'].map(id=>({dataset:{proposalTab:id},events:{},addEventListener(k,f){this.events[k]=f},focus(){this.focused=true}}));
 p.shadowRoot.querySelectorAll=s=>s==='[data-proposal-tab]'?nodes:[];
 p.proposalKindTab='expense';p.proposalEdit={name:'Amazon Music',kind:'expense'};
 window.FTDialog={confirm:async()=>false};p.render();
 await nodes[1].events.click();assert.equal(p.proposalKindTab,'expense');assert(p.proposalEdit);
 window.FTDialog.confirm=async()=>true;
 await nodes[1].events.click();assert.equal(p.proposalKindTab,'income');assert.equal(p.proposalEdit,null);assert(nodes[1].focused);
 let prevented=false;nodes[1].events.keydown({key:'ArrowRight',preventDefault(){prevented=true}});
 await Promise.resolve();assert(prevented);assert.equal(p.proposalKindTab,'transfer');
 console.log('Register: Kategorien, Zählung, Tastatur und Entwurfsschutz OK');
})().catch(err=>{console.error(err);process.exitCode=1;});
