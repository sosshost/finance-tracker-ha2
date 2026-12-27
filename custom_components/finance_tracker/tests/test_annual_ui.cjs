const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const classes={};
const context={customElements:{get:n=>classes[n],define:(n,v)=>classes[n]=v},HTMLElement:class{},Date,Set,Map,window:{}};
vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(__dirname,'../panel/planning_ui.js'),'utf8'),context);
const p=Object.create(classes['finance-tracker-planning-panel-v452'].prototype);
p.month='2026-12';p.section='development';p.trendMonths=new Set(['2026-11']);p.trendYear=2026;p.trendPage=2;
p.section='annual';p.ensureAnnualSelection();assert.equal(p.trendMonths.size,12);assert(p.trendMonths.has(new Date().toLocaleDateString('sv-SE').slice(0,7)));
for(const [now,start,end] of [['2026-12','2026-11','2027-10'],['2027-01','2026-12','2027-11'],['2028-02','2028-01','2028-12']]){
 p.resetAnnualSelection(now);const months=[...p.trendMonths];assert.equal(months.length,12);assert.equal(months[0],start);assert.equal(months[11],end);assert.equal(p.annualOpen.size,0);
 p.annualOpen.add('months');p.trendMonths.clear();p.ensureAnnualSelection();assert.equal(p.trendMonths.size,0);
}
p.resetAnnualSelection('2026-12');
p.trendMonths=new Set(['2026-12','2027-01']);p.section='development';assert.deepEqual([...p.trendMonths],['2026-11']);p.section='annual';assert.equal(p.trendMonths.size,2);
p.annualRows=[{month:'2026-12',status:'closing_started',planned:true,released:true,booking_started:true,booked:false,closing_started:true,closed:false,plan_income:100000,plan_expense:25000,actual_income:90000,actual_expense:25000,remaining:1,covered:1,positions:2,closing_required:4,closing_entered:1},{month:'2027-01',status:'none',planned:false,released:false,booked:false,closed:false,actual_income:0,actual_expense:0}];
const html=p.annualBody();assert(html.includes('annual-year-break'));assert(html.includes('Dez'));assert(html.includes('Jan'));assert(html.includes('Ungeplant'));assert(html.includes('Plan 1/2'));assert.equal((html.match(/data-annual-stage=/g)||[]).length,10);assert(html.includes('750,00'));assert(html.includes('annual-progress'));assert(html.includes('Im Abschluss'));assert.equal((html.match(/class="annual-stage annual-partial"/g)||[]).length,2);assert.equal((html.match(/class="annual-stage annual-done"/g)||[]).length,2);assert.equal((html.match(/class="annual-stage annual-pending"/g)||[]).length,4);assert(html.includes('data-annual-stage="closed" class="annual-current"'));
context.window.FTInterest={styles:'',planSummary:()=>''};
p.shadowRoot={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],getElementById:()=>null};
p.render();assert(p.shadowRoot.innerHTML.includes('data-annual-body'));assert(p.shadowRoot.innerHTML.includes('annual-year-break'));assert(!p.shadowRoot.innerHTML.includes('Noch kein Planentwurf vorhanden'));assert(p.shadowRoot.innerHTML.includes('data-trend-month'));
assert(!p.shadowRoot.innerHTML.includes('data-annual-options'));
p.closingOnly=true;p.render();
const closingOnly=p.shadowRoot.innerHTML;
assert(closingOnly.includes('Monatsabschlüsse'));assert(closingOnly.includes('1/4 Konten'));
assert(!closingOnly.includes('data-annual-bulk'));assert(!closingOnly.includes('class="annual-kpis"'));
assert(!/data-annual-stage="(?:planned|released|booked)"/.test(closingOnly));
assert.equal((closingOnly.match(/data-annual-stage="closed"/g)||[]).length,2);
p.closingOnly=false;p.render();
const layout=p.shadowRoot.innerHTML;
assert(layout.indexOf('class="annual-kpis"')<layout.indexOf('data-dev-filter="months"'));
assert(layout.indexOf('data-dev-filter="months"')<layout.indexOf('class="panel annual-matrix-card"'));
assert(layout.includes('data-dev-filter-body="months" hidden'));assert(!layout.includes('data-dev-filter="accounts"'));
p.annualOpen.add('months');p.render();assert(p.shadowRoot.innerHTML.includes('data-dev-filter="months" aria-expanded="true"'));
// Calendar navigation moves selection, preserves gaps/count, and does not change analysis.
p.trendMonths=new Set(['2026-11','2026-12','2027-02']);p.shiftAnnualSelection('2026-12','2027-01');
assert.deepEqual([...p.trendMonths],['2026-12','2027-01','2027-03']);assert.equal(p.trendYear,2027);
p.trendMonths=new Set(['2026-01','2026-03']);p.shiftAnnualSelection('2026-12','2027-01');assert(p.trendMonths.has('2027-01'));assert.equal(p.trendMonths.size,2);
p.trendMonths.clear();p.shiftAnnualSelection('2027-01','2027-02');assert.equal(p.trendMonths.size,0);
p.section='development';assert.deepEqual([...p.trendMonths],['2026-11']);p.section='annual';
const today=new Date().toLocaleDateString('sv-SE').slice(0,7);
p.annualRows=[{month:today,status:'closed',closed:true,planned:false,released:false,booked:false,actual_income:0,actual_expense:0}];
const closedHtml=p.annualBody();assert.equal((closedHtml.match(/class="annual-stage annual-done"/g)||[]).length,4);assert(closedHtml.includes('annual-today'));assert(closedHtml.includes('aria-current="date"'));assert(closedHtml.includes('panel hero'));assert(closedHtml.includes('class="cards"'));assert.equal(p.annualTargets('create').length,0);
p.updateAnnualBody=()=>{};
(async()=>{
 const month='2026-12';
 // Header arrows and direct month-picker changes follow the same anchor.
 const nav=Object.create(Object.getPrototypeOf(p));nav.section='annual';nav.month='2026-12';nav._annualAnchor='2026-12';nav.trendMonths=new Set(['2026-11','2026-12','2027-01']);nav._hass={};nav.render=()=>{};nav.loadAnnualSelection=async()=>{};
 await nav.changeHeaderMonth(1);assert.equal(nav.month,'2027-01');assert.deepEqual(Array.from(nav.trendMonths),['2026-12','2027-01','2027-02']);
 nav.month='2027-03';await nav.refreshAnnual();assert.deepEqual(Array.from(nav.trendMonths),['2027-02','2027-03','2027-04']);
 p.trendMonths=new Set([month]);
 let requested=[];
 p._hass={callWS:async req=>{
  requested.push(req.type);
  if(req.type==='finance_tracker/annual_planning')throw {code:'unknown_command',message:'Unknown command.'};
  if(req.type==='finance_tracker/plan_edit')return {month,status:'released'};
  if(req.type==='finance_tracker/plan_actual')return {month,positions:[{position_id:'x',kind:'income',plan_cents:10000,actual_cents:50},{position_id:'y',kind:'expense',plan_cents:8000,actual_cents:100}],transactions:[{kind:'income',amount_cents:50},{kind:'expense',amount_cents:100}]};
  if(req.type==='finance_tracker/month_validation')return {month,closed:false,accounts:[{confirmed_cents:0},{confirmed_cents:null}]};
  throw Error('unexpected command');
 }};
 await p.loadAnnualSelection();
 assert.equal(p.annualError,'');assert.equal(p.annualRows[0].booked,true);assert.equal(p.annualRows[0].closing_started,true);assert.equal(p.annualRows[0].status,'closing_started');assert.equal(p.annualRows[0].closing_entered,1);
 assert.equal(p.annualRows[0].plan_income,10000);assert.equal(requested.length,4);
 // A previous backend revision is also compatible; unexpected API failures are not masked.
 p._hass={callWS:async req=>req.type==='finance_tracker/annual_planning'?{revision:2,months:[]}:Promise.reject(Error('unexpected fallback'))};
 await p.loadAnnualSelection();assert(p.annualError.includes('unvollständig'));
 p._hass={callWS:async()=>{throw {code:'unauthorized',message:'Keine Berechtigung'}}};
 await p.loadAnnualSelection();assert.equal(p.annualError,'Keine Berechtigung');
 p.trendMonths.clear();await p.loadAnnualSelection();assert.equal(p.annualRows.length,0);
 // Bulk targets are only selected, non-closed and appropriate-status months.
 p.annualRows=[{month:'2027-01',planned:false,closed:false},{month:'2027-02',planned:true,released:false,closed:false},{month:'2027-03',planned:true,released:true,closed:false},{month:'2027-04',planned:false,closed:true},{month:'2027-05',planned:false,closed:false}];
 assert.deepEqual(Array.from(p.annualTargets('create')),['2027-01','2027-05']);assert.deepEqual(Array.from(p.annualTargets('release')),['2027-02']);
 const calls=[],alerts=[];context.window.FTDialog={confirm:async()=>true,alert:async(_t,m)=>alerts.push(m),choose:async(_t,opts)=>opts[0].id};
 p._hass={callWS:async req=>{
  if(req.type==='finance_tracker/templates')return {templates:[{id:'jan',active:true,months:['01']},{id:'both',active:true,months:['01','05']},{id:'inactive',active:false,months:['05']}]};
  calls.push(req);
  if(req.data.month==='2027-05')throw Error('test failure');
  return {};
 }};
 p.loadAnnualSelection=async()=>{};
 await p.annualBulk('create');assert.deepEqual(Array.from(calls.map(x=>x.op)),['annual_create','annual_create']);assert.deepEqual(Array.from(calls[0].data.template_ids),['jan','both']);assert.deepEqual(Array.from(calls[1].data.template_ids),['both']);assert(alerts[0].includes('1 von 2'));assert(alerts[0].includes('test failure'));
 await p.annualBulk('release');assert.equal(calls.at(-1).op,'annual_release');assert.equal(calls.at(-1).data.month,'2027-02');
 await p.annualOptions('2027-03','released');assert.equal(calls.at(-1).op,'annual_revise');
 await p.annualOptions('2027-02','planned');assert.equal(calls.at(-1).op,'annual_delete');
 p.closingOnly=true;const guarded=calls.length;
 await p.annualRun('release',[{month:'2027-02'}]);await p.annualBulk('create');await p.annualOptions('2027-03','released');assert.equal(calls.length,guarded);
 p.closingOnly=false;
 const prior=calls.length;p.annualNavigate=()=>{};await p.annualOptions('2027-04','planned');assert.equal(calls.length,prior);
 console.log('PASS annual filter, segmented colors, partial booking/closing, unknown-command fallback, validation and empty selection');
})().catch(e=>{console.error(e);process.exit(1)});
