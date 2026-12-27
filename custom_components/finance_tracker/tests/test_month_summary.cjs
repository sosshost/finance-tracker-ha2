const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const classes=new Map(),window={addEventListener(){},FTDisplayDate:String};
const ctx=vm.createContext({window,console,HTMLElement:class{},customElements:{get:k=>classes.get(k),define:(k,v)=>classes.set(k,v)},Date,Set,Map,Event:class{}});
vm.runInContext(fs.readFileSync(__dirname+'/../panel/entrypoint.js','utf8'),ctx);
const month='2026-12',p=Object.assign(Object.create(classes.get('finance-tracker-panel-v452').prototype),{
 month,monthListReady:true,availablePlanMonths:[month],money:c=>(c/100).toFixed(2)+' €',esc:String,
 planActual:{month,positions:[],transactions:[],monthly_summary:{revision:1,month,as_of:'2026-12-25',plan_status:'released',closed:false,can_forecast:true,totals:{
 income:{plan:800000,booked:530000,scheduled:0,remaining:300000,skipped:0,unassigned:30000},
 expense:{plan:400000,booked:450000,scheduled:10000,remaining:20000,skipped:0,unassigned:35000}
 }},},proposals:{proposals:[]}
});
const data={accounts:[],income_cents:530000,expense_cents:460000};
const render=()=>p.renderMonthSummary(data);
const row=(html,name)=>{const r=html.match(new RegExp('<tr[^>]*><th scope="row">'+name+'</th>(.*?)</tr>'));assert(r,name);return r[1].replace(/<[^>]+>/g,' ');};
let h=render();assert.match(row(h,'Monatsplan'),/8000\.00.*4000\.00.*4000\.00/);
assert.match(row(h,'Bisher gebucht'),/5300\.00.*4500\.00.*800\.00/);
assert.match(row(h,'Noch anstehend'),/3000\.00.*300\.00.*2700\.00/);
assert.match(row(h,'Monatsendprognose'),/8300\.00.*4800\.00.*3500\.00/);
assert.match(row(h,'Abweichung zum Plan'),/300\.00.*800\.00.*-500\.00/);
assert.match(h,/300\.00 €.*350\.00 €/);assert.match(h,/Bitte Zuordnungen prüfen/);
assert.match(row(h,'Davon vordatiert'),/100\.00/);
assert.match(row(h,'Davon Planreste'),/200\.00/);
const m=p.planActual.monthly_summary;
m.can_forecast=false;m.plan_status='draft';p.availablePlanMonths=[];h=render();
assert.match(row(h,'Monatsendprognose'),/—/);assert.match(h,/Prognose erst nach Planfreigabe/);
m.plan_status='released';p.availablePlanMonths=[month];m.closed=true;m.totals.expense.booked+=10000;m.totals.expense.scheduled=0;
h=render();assert.match(row(h,'Monatsergebnis'),/5300\.00.*4600\.00.*700\.00/);assert.doesNotMatch(h,/Monatsendprognose|Noch anstehend/);
m.closed=false;m.as_of='2027-01-01';h=render();assert.match(h,/Vergangener, nicht abgeschlossener Monat/);assert.match(row(h,'Offene Planreste'),/3000\.00/);
data.expense_cents++;h=render();assert.match(h,/abweichender Datenstand/);assert.match(row(h,'Monatsendprognose'),/—/);
console.log('PASS month summary rows, future split, signed prognostic variance, assignment warning, draft/past/closed/snapshot mismatch');

// Real shared predicate, two owners and two expense groups, one future payment.
const shared=fs.readFileSync(__dirname+'/../panel/unified.js','utf8');
vm.runInContext(shared.slice(shared.indexOf('  const sessions=new Map();'),shared.indexOf('  function groupedFilters')),ctx);
const values=(plan,booked,scheduled,remaining,skipped,unassigned)=>({plan,booked,scheduled,remaining,skipped,unassigned});
const parts=[
 {kind:'income',account_id:'a',category_id:'i',values:values(1000,700,0,300,0,100)},
 {kind:'expense',account_id:'a',category_id:'e',values:values(500,200,100,200,0,50)},
 {kind:'expense',account_id:'a',category_id:'f',values:values(600,300,0,0,300,100)},
 {kind:'expense',account_id:'b',category_id:'e',values:values(700,400,0,300,0,0)},
 {kind:'income',account_id:null,values:values(800,0,0,800,0,0)}
];
const transactions=parts.flatMap(x=>['booked','scheduled'].filter(k=>x.values[k]).map(k=>({...x,amount_cents:x.values[k],booked:month+(k==='booked'?'-10':'-29'),unallocated_cents:k==='scheduled'?0:x.values.unassigned})));
const sample={income_cents:700,expense_cents:1000,transactions,accounts:[{id:'a',month_end_cents:12345},{id:'b',month_end_cents:70000}],closings:[{account_id:'b'}],categories:[{id:'e',filter_group_id:'home'},{id:'f',filter_group_id:'food'}]};
Object.assign(p,{month,data:sample,availablePlanMonths:[month],monthListReady:true,liquidityReport:{accounts:[{account_id:'b',risk:true}]},proposals:{proposals:parts.map(x=>({...x,status:'open'}))},planActual:{month,positions:[],transactions,monthly_summary:{revision:1,month,as_of:month+'-25',closed:false,can_forecast:true,plan_status:'released',parts,totals:{income:values(1800,700,0,1100,0,100),expense:values(1800,900,100,500,300,150)}}}});
const filters=window.FTFilters.selection(p),summary=()=>p.renderMonthSummary(sample);
const original=summary();
filters.accounts.add('b');filters.missing=true;filters.categories.add('expense:food');
const result=summary();
assert(result.includes('123.45 €')&&!result.includes('Unterdeckung'));
assert.match(row(result,'Monatsplan'),/10\.00.*5\.00/);
assert.match(row(result,'Bisher gebucht'),/7\.00.*2\.00/);
assert.match(row(result,'Noch anstehend'),/3\.00.*3\.00/);
assert.match(row(result,'Monatsendprognose'),/10\.00.*5\.00/);
assert(result.includes('2 Buchungen nicht')&&result.includes('2 Planvorschläge offen')&&result.includes('0.50 €'));
filters.accounts.add('a');assert.match(row(summary(),'Bisher gebucht'),/0\.00.*0\.00/);
filters.accounts.clear();filters.missing=false;assert(summary().includes('823.45 €'));
filters.categories.clear();assert.equal(summary(),original);
