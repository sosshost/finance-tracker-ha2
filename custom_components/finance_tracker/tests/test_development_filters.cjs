const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
let Planning;const window={FTDesign:{current:{profile:'modern_dark'},themeFor:()=>({card:'#1c2b2d',card2:'#26393a',ink:'#edf9f7'}),readable:c=>c,contrast:()=> '#fff'}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../panel/planning_ui.js'),'utf8'),{window,HTMLElement:class{},customElements:{get:()=>null,define:(_,c)=>Planning=c}});
const p=Object.create(Planning.prototype);p.getRootNode=()=>({});p.section='development';p.month='2026-12';p.trendYear=2026;p.trendPage=2;p.trendMonths=new Set(['2026-11','2026-12']);p.trendHidden=new Set();p.devOpen=new Set();p.balanceHidden=new Set();
const g=(account_id,kind,id,amount_cents)=>({account_id,kind,id,name:id,amount_cents});
const a=g('a','income','A',10000),b=g('b','expense','B',3000),u=g(null,'expense','Unassigned',700);
p.data={account_filter_revision:1,category_trends:[{period:'2026-11',source:'closing',groups:[a,b],account_groups:[a,b]},{period:'2026-12',source:'plan',groups:[a,b,u],account_groups:[a,b,u]}],
timeline:[{period:'2026-12',kind:'income',amount:10000},{period:'2026-12',kind:'expense',amount:-3700}],historical_months:[{period:'2026-11',source:'closing',income:10000,expense:-3000}],
account_trends:{accounts:['a','b'].map((id,i)=>({id,name:'Konto '+id,owner:'Test',bank:'Bank',active:true,points:[{period:'2026-11',balance_cents:(i+1)*10000,source:'Abschluss'}]}))},
interest_income:{'2026-12':{adjustment_cents:100,accounts:{a:{adjustment_cents:100}}}},closing_differences_by_account:{'2026-11':{a:20,b:30}},closing_differences:{'2026-11':50},
stock_forecast:{'2026-12':{value:35000,count:2}},stock_forecast_by_account:{'2026-12':{a:{value:15000,count:1,income:5000},b:{value:20000,count:1}}}};
let html=p.developmentFilters();assert.equal((html.match(/data-dev-filter="[^"]+"[^>]*aria-expanded="false"/g)||[]).length,2);assert.equal((html.match(/data-dev-filter-body="[^"]+" hidden/g)||[]).length,2);
assert(p.devCard('categories','Kategorieentwicklung','body').includes('<legend>Kategorieentwicklung</legend>'));assert(!p.devCard('monthly','Monatsbilanz','body').includes('hidden'));
assert.equal(p.balanceSelection().totals.income,20100);assert.equal(p.balanceAccountTotals().get('2026-12').value,35000);
p.accountTrendHidden.add('b');p.unassignedTrendHidden=true;assert.equal(p.balanceSelection().totals.income,20100);assert.equal(p.balanceSelection().totals.expense,0);
assert.equal(p.balanceAccountTotals().get('2026-11').value,10000);assert.equal(p.balanceAccountTotals().get('2026-12').value,15000);
assert(!p.categoryTrend().includes('expense:B'));assert(p.categoryTrend().includes('income:A'));assert(!p.accountTrendMarkup().includes('Konto b'));assert(p.accountTrendMarkup().includes('Konto a'));
assert(p.balanceMonthDetail('2026-11',p.balanceRows()).includes(p.balanceSigned(20)));
p.unassignedTrendHidden=false;assert.equal(p.balanceSelection().totals.expense,-700);
p.accountTrendHidden.add('a');p.unassignedTrendHidden=true;assert.equal(p.balanceSelection().available.length,0);assert.equal(p.balanceAccountTotals().size,0);assert(!/NaN|Infinity/.test(p.monthlyBalanceMarkup()+p.categoryTrend()+p.accountTrendMarkup()));
p.accountTrendHidden.clear();p.unassignedTrendHidden=false;assert.equal(p.balanceSelection().totals.expense,-6700);
p.devOpen.add('accounts');html=p.developmentFilters();assert(html.includes('data-dev-filter-body="accounts" >'));assert(html.includes('data-dev-filter-body="months" hidden'));
p.section='annual';p._annualMonths=new Set(['2026-12']);p._annualYear=2026;p._annualPage=2;assert(!p.trendSelection().includes('Kontenauswahl'));
assert.match(html,/data-owner-expand="Test"[^>]+aria-expanded="false"/);
assert.match(html,/id="ft-owner-accounts-0"[^>]+hidden/);
p.openAccountOwners.add('Test');
p.accountTrendHidden.add('a');
html=p.accountSelection();
assert.match(html,/data-owner-visibility="Test" aria-pressed="mixed"/);
assert.match(html,/data-owner-expand="Test"[^>]+aria-expanded="true"/);
assert.match(html,/<small>1\/2<\/small>/);
assert(!html.match(/id="ft-owner-accounts-0"[^>]+hidden/));
p.accountTrendHidden.add('b');
assert.match(p.accountSelection(),/data-owner-visibility="Test" aria-pressed="false"/);
p.accountTrendHidden.clear();
assert.match(p.accountSelection(),/data-owner-visibility="Test" aria-pressed="true"/);
console.log('PASS: collapsed filters, permanent cards, account/filter sums, forecast, differences, unassigned/empty/all, chart content, annual independence');
