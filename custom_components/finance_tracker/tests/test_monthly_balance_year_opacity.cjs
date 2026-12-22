const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'../panel'),unified=fs.readFileSync(path.join(root,'unified.js'),'utf8');
let Planning;const window={};
const context=vm.createContext({window,HTMLElement:class{},customElements:{get:()=>null,define:(_,c)=>Planning=c}});
vm.runInContext(unified.slice(unified.indexOf('  window.FTDisplayDate'),unified.indexOf('  window.FTMonthDialog')),context);
vm.runInContext(fs.readFileSync(path.join(root,'planning_ui.js'),'utf8'),context);
const h=Object.create(Planning.prototype);h.getRootNode=()=>({});h.month='2027-03';
const months=['2026-11','2026-12',...Array.from({length:10},(_,i)=>'2027-'+String(i+1).padStart(2,'0'))];
const net=[823000,491600,397900,479400,460900,782100,481400,492600];
h.data={timeline:months.slice(0,net.length).flatMap((period,i)=>[{period,kind:'income',amount:net[i]+380000},{period,kind:'expense',amount:-380000}]),account_trends:{accounts:[{id:'a',points:months.slice(0,net.length).map((period,i)=>({period,balance_cents:15500000+i*500000,source:'Buchungsstand'}))}]}};
h.trendMonths=new Set(months);h.balanceHidden=new Set();
const metrics=h.balanceArrowMetrics([100,500,1000,-1000,0],22);
assert.equal(metrics(0).opacity,.43);assert.equal(metrics(1000).opacity,.95);assert.equal(metrics(-1000).opacity,metrics(1000).opacity);assert(metrics(100).opacity<metrics(500).opacity&&metrics(500).opacity<metrics(1000).opacity);
const labels=html=>[...html.matchAll(/data-balance-year="(\d{4})"/g)].map(m=>m[1]);
const boundaries=html=>[...html.matchAll(/data-balance-year-boundary="([^"]+)"/g)].map(m=>m[1]);
const opacity=html=>[...html.matchAll(/class="ft-balance-net-arrow"[^>]+>\s*<polygon[^>]+fill-opacity="([^"]+)"/g)].map(m=>Number(m[1]));
assert.equal(h.balanceYearAxis([],48,22,218,'#000').markup,'');
assert.equal(h.balanceYearAxis(['2027-01','2027-12'],48,132,218,'#000').markup,'');
const compact=h.balanceYearAxis(['2025-12','2026-11',...Array.from({length:10},(_,i)=>'2027-'+String(i+1).padStart(2,'0'))],48,22,218,'#fff');
assert.deepEqual(labels(compact.markup),['2025','2026','2027']);assert.deepEqual(boundaries(compact.markup),['2025-2026','2026-2027']);
assert.equal(compact.extra,31);assert(compact.markup.includes('textLength="20"'));assert(compact.markup.includes('M70 222.5 V229.5'));assert(compact.markup.includes('M68 226 H62.08'));assert(compact.markup.includes('M72 226 H77.92'));
for(const profile of Object.keys(window.FTDesign.profiles)){
 const settings={...window.FTDesign.defaults,profile};
 if(profile==='custom')settings.custom={card:'#ffffff',card2:'#172338',card3:'#efdfff',button:'#eeeeee',subheader:'#102020',group:'#eeeeee',start:'#f0f0f0',end:'#ffffff'};
 window.FTDesign.current=settings;
 const html=h.monthlyBalanceMarkup(),op=opacity(html);
 assert.deepEqual(labels(html),['2026','2027']);assert.deepEqual(boundaries(html),['2026-2027']);
 assert(!html.includes("<tspan")&&!html.includes("'26</")&&!html.includes("'27</"));
 assert.equal(op.length,net.length);assert.equal(op[0],.95);assert(op[2]<op[1]&&op[1]<op[0]);
 assert.equal((html.match(/paint-order:stroke fill/g)||[]).length,net.length);
 assert(!/NaN|Infinity/.test(html));
 h.balanceHidden.add('account');assert.deepEqual(opacity(h.monthlyBalanceMarkup()),op);h.balanceHidden.add('net');assert.equal(opacity(h.monthlyBalanceMarkup()).length,0);assert.deepEqual(labels(h.monthlyBalanceMarkup()),['2026','2027']);h.balanceHidden.clear();
 if(process.env.FT_PREVIEW_DIR&&['modern','modern_dark'].includes(profile)){
  const svg=html.match(/<svg class="ft-trend-svg ft-balance-svg"[\s\S]*?<\/svg>/)[0],height=Number(svg.match(/viewBox="0 0 360 (\d+)"/)[1]),theme=window.FTDesign.themeFor(settings),bg=theme.card2,ink=window.FTDesign.readable(theme.ink,bg),color=html.match(/--balance-account:(#[a-f0-9]{6})/i)[1];
  const standalone=svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="360" height="'+height+'" ').replace('><text','><style>text{font-family:sans-serif;font-size:12px;fill:'+ink+'}.ft-balance-secondary-axis text,.ft-balance-axis-title{fill:'+color+'}.ft-balance-highlight{visibility:hidden}.ft-balance-hit[aria-pressed=true] .ft-balance-highlight{visibility:visible}</style><rect width="360" height="'+height+'" fill="'+bg+'"/><text');
  fs.writeFileSync(path.join(process.env.FT_PREVIEW_DIR,'year_'+profile+'.svg'),standalone);
 }
}
// Consistent MMM labels across all counts, both sides of a year boundary,
// sparse selections, and completely unavailable data. Only density adjusts size.
const monthNames=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
const monthAxis=html=>[...html.matchAll(/data-balance-month-label="([^"]+)" x="([^"]+)" y="([^"]+)" style="font-size:([^"]+)px" text-anchor="middle">([^<]+)<\/text>/g)];
const data=h.data;
for(const start of ['2026-01','2026-11','2028-07'])for(let count=1;count<=12;count++){
 const selection=Array.from({length:count},(_,i)=>h.shiftMonth(start,i));h.trendMonths=new Set(selection);
 for(const source of [data,{}]){h.data=source;const html=h.monthlyBalanceMarkup(),axis=monthAxis(html);
  assert.deepEqual(axis.map(m=>m[1]),selection);assert.deepEqual(axis.map(m=>m[5]),selection.map(m=>monthNames[Number(m.slice(5))-1]));
  assert(axis.every(m=>Number(m[4])<=12&&Number(m[4])>=10));assert(!html.includes('MM ·'));
  if(count>1)assert(axis.every((m,i)=>!i||Number(m[2])-Number(axis[i-1][2])>=2.2*Number(m[4])-1e-8));
 }
}
h.data=data;h.trendMonths=new Set(['2026-12','2027-02','2027-05']);assert.deepEqual(monthAxis(h.monthlyBalanceMarkup()).map(m=>m[5]),['Dez','Feb','Mai']);
h.trendMonths.clear();assert.deepEqual(monthAxis(h.monthlyBalanceMarkup()),[]);
console.log('PASS: absolute dynamic opacity, stable filters, opaque labels, single/two/multiple years, exact boundary positions, narrow year groups, all 10 profiles');
