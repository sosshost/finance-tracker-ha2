const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
let Planning;const window={FTDesign:{current:{profile:'modern_dark'},themeFor:()=>({card:'#1c2b2d',card2:'#26393a',ink:'#edf9f7'}),readable:c=>c,contrast:()=> '#fff'}};
const context={window,HTMLElement:class{},customElements:{get:()=>null,define:(_,c)=>Planning=c}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../panel/planning_ui.js'),'utf8'),context);
const h=Object.create(Planning.prototype);h.getRootNode=()=>({});h.month='2026-12';
h.data={timeline:[{period:'2026-10',kind:'income',amount:100000},{period:'2026-10',kind:'expense',amount:-60000},{period:'2026-11',kind:'income',amount:900000},{period:'2026-11',kind:'expense',amount:-100},{period:'2026-12',kind:'income',amount:20000},{period:'2026-12',kind:'expense',amount:-80000},{period:'2026-12',kind:'saving_transfer',amount:-5555},{period:'2026-09',kind:'income',amount:999999},{period:'2025-12',kind:'income',amount:0},{period:'2025-12',kind:'expense',amount:0}],interest_income:{'2026-10':{adjustment_cents:500},'2026-11':{adjustment_cents:10000}},historical_months:[{period:'2026-11',source:'closing',income:50000,expense:-30000}],closing_differences:{'2026-11':500}};
h.trendMonths=new Set(['2026-10','2026-11','2026-12','2026-08']);
let sel=h.balanceSelection();assert.equal(sel.totals.income,170500);assert.equal(sel.totals.expense,-170000);assert.equal(sel.totals.net,500);assert.equal(sel.closed,1);assert.equal(sel.available.length,3);
let html=h.monthlyBalanceMarkup();assert(html.includes('3/4 Monate mit Daten'));assert(html.includes('Fehlende Monate nicht eingerechnet'));assert(html.includes(h.balanceSigned(-170000)));assert.equal((html.match(/class="ft-balance-bar"/g)||[]).length,6);
assert.equal((html.match(/class="ft-balance-net-arrow"/g)||[]).length,3);assert(!html.includes('class="ft-balance-net-line"'));
assert(h.balanceMonthDetail('2026-11',sel.rows).includes('Kontendifferenz (separat)'));assert(h.balanceMonthDetail('2026-12',sel.rows).includes(h.balanceSigned(-60000)));assert.equal(h.balanceInspectMonth,'2026-12');
h.balanceHidden=new Set(['income','expense','net']);html=h.monthlyBalanceMarkup();assert(!html.includes('class="ft-balance-bar"'));assert(html.includes(h.balanceSigned(500)));assert.equal((html.match(/data-balance-point=/g)||[]).length,3);
h.balanceHidden.clear();h.trendMonths=new Set(['2025-12','2026-12']);html=h.monthlyBalanceMarkup();assert.equal((html.match(/class="ft-balance-net-arrow"/g)||[]).length,2);assert(html.includes("2025–2026"));assert(!/NaN|Infinity/.test(html));assert.equal(h.balanceSelection().totals.net,-60000);
h.trendMonths=new Set(['2025-12']);html=h.monthlyBalanceMarkup();assert(html.includes('0,00'));assert(!/NaN|Infinity/.test(html));assert.equal(h.balanceInspectMonth,'2025-12');
h.trendMonths=new Set(['2026-08']);html=h.monthlyBalanceMarkup();assert(html.includes('Keine Daten für die Auswahl'));assert(html.includes('—'));assert(!html.includes('data-balance-point='));assert(/text-anchor="middle">Aug<\/text>/.test(html));
h.trendMonths.clear();html=h.monthlyBalanceMarkup();assert(html.includes('Keine Monate ausgewählt'));
console.log('PASS: selected cents, signs, closing precedence, interest, transfers excluded, missing, zero, negative, nonconsecutive, mixed-year, toggles, separate closing difference');
// The stock comes from all account points (not selected-account filters or flow totals).
h.data.account_trends={accounts:[
 {id:'a',points:[{period:'2026-09',balance_cents:50000,source:'Berechnet'},{period:'2026-10',balance_cents:120000,source:'Abschluss'},{period:'2026-11',balance_cents:130000,source:'Abschluss'},{period:'2026-12',balance_cents:140000,source:'Buchungsstand'}]},
 {id:'b',points:[{period:'2026-10',balance_cents:-20000,source:'Abschluss'},{period:'2026-11',balance_cents:-150000,source:'Berechnet'},{period:'2026-12',balance_cents:-20000,source:'Buchungsstand'}]}]};
h.accountTrendHidden=new Set(['b']);
h.trendMonths=new Set(['2026-10','2026-11','2026-12']);h.balanceHidden.clear();
let stock=h.balanceAccountTotals();assert.equal(stock.get('2026-10').value,100000);assert.equal(stock.get('2026-11').value,-20000);assert.equal(stock.get('2026-12').value,120000);
assert.equal(h.balanceAccountSource(stock.get('2026-10')),'Abschluss');assert.equal(h.balanceAccountSource(stock.get('2026-11')),'Abschluss / berechnet');assert.equal(h.balanceAccountSource(stock.get('2026-12')),'Stand heute');
html=h.monthlyBalanceMarkup();assert.equal((html.match(/class="ft-balance-account-area"/g)||[]).length,1);assert(html.includes('class="ft-balance-secondary-axis"'));assert(html.indexOf('class="ft-balance-account-area"')<html.indexOf('class="ft-balance-bar"'));assert(html.includes(h.money(120000)));assert.equal(h.balanceSelection().totals.net,500);
assert(h.balanceMonthDetail('2026-11',h.balanceRows()).includes(h.money(-20000)));
h.balanceHidden.add('account');html=h.monthlyBalanceMarkup();assert(!html.includes('class="ft-balance-account-area"'));assert(!html.includes('class="ft-balance-secondary-axis"'));assert(html.includes(h.money(120000)));
h.balanceHidden.clear();h.trendMonths=new Set(['2026-10','2026-12','2027-01']);html=h.monthlyBalanceMarkup();assert.equal((html.match(/class="ft-balance-account-area"/g)||[]).length,2);assert(html.includes('2/3 Monate'));assert(!html.includes('data-balance-point="2027-01"'));
h.data.timeline=[];h.data.historical_months=[];h.trendMonths=new Set(['2026-09']);html=h.monthlyBalanceMarkup();assert(html.includes('data-balance-point="2026-09"'));assert(html.includes('Keine Monatsbilanz'));assert(html.includes(h.money(50000)));
h.data.account_trends.accounts[0].points.push({period:'2026-09',balance_cents:null});assert(!h.balanceAccountTotals().has('2026-09'));
console.log('PASS: all-account stock, signed debts, source, dual axis, area behind bars, gaps, toggle, stock-only month, invalid values, independent filters and flow totals');
h.data.stock_forecast={'2026-12':{value:123456,count:2,income:4000,expense:-1000,posted:0,interest_adjustment:100}};h.trendMonths=new Set(['2026-11','2026-12']);html=h.monthlyBalanceMarkup();assert(html.includes('Forecast Monatsende'));assert(html.includes('stroke-dasharray="4 3"'));assert.equal(h.balanceAccountTotals().get('2026-12').value,123456);// Freeze the local calendar to test the default selection across year boundaries.
for(const [year,month,day,expected] of [
 [2026,11,31,['2026-11','2026-12','2027-01']],
 [2027,0,1,['2026-12','2027-01','2027-02']],
 [2028,1,29,['2028-01','2028-02','2028-03']]
]){
 context.Date=class extends Date{constructor(...args){super(...(args.length?args:[year,month,day,12]));}};
 for(let i=2;i<=10;i++)expected.push(new Date(year,month+i,1,12).toLocaleDateString('sv-SE').slice(0,7));
 h.resetTrendMonths();assert.equal(h.trendMonths.size,12);assert.deepEqual([...h.trendMonths],expected);
 h.shiftDevelopmentSelection(expected[1],h.shiftMonth(expected[1],1));
 assert.deepEqual([...h.trendMonths],expected.map(m=>h.shiftMonth(m,1)));
}
delete context.Date;
console.log('PASS: forecast series, twelve-month default, December/January, leap year and cursor shift');
