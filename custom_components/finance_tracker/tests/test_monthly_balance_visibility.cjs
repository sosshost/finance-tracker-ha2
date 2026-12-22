const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'../panel'),unified=fs.readFileSync(path.join(root,'unified.js'),'utf8');
let Planning;const window={};
const context=vm.createContext({window,HTMLElement:class{},customElements:{get:()=>null,define:(_,c)=>Planning=c}});
vm.runInContext(unified.slice(unified.indexOf('  window.FTDisplayDate'),unified.indexOf('  window.FTMonthDialog')),context);
vm.runInContext(fs.readFileSync(path.join(root,'planning_ui.js'),'utf8'),context);
const h=Object.create(Planning.prototype);h.getRootNode=()=>({});h.month='2027-03';
const months=['2027-01','2027-02','2027-03','2027-04','2027-05','2027-06','2027-07','2027-08','2027-09','2027-10','2027-11','2027-12'];
const stock={value:17300000,count:1,income:800000,expense:-400000,posted:0,interest_adjustment:0};
h.data={timeline:months.slice(0,3).flatMap(period=>[{period,kind:'income',amount:865000},{period,kind:'expense',amount:-405000}]),historical_months:[{period:'2027-01',source:'closing',income:865000,expense:-405000}],account_trends:{accounts:[{id:'a',points:[{period:'2027-01',balance_cents:16500000,source:'Abschluss'}]}]},stock_forecast:{'2027-02':{...stock,value:16900000},'2027-03':stock}};
h.trendMonths=new Set(months);h.balanceHidden=new Set();
for(const profile of Object.keys(window.FTDesign.profiles)){
 const settings={...window.FTDesign.defaults,profile};
 if(profile==='custom')settings.custom={card:'#ffffff',card2:'#172338',card3:'#efdfff',button:'#eeeeee',subheader:'#102020',group:'#eeeeee',start:'#f0f0f0',end:'#ffffff'};
 window.FTDesign.current=settings;
 const html=h.monthlyBalanceMarkup();
 const idx=marker=>html.indexOf('class="'+marker+'"');
 assert(idx('ft-balance-account-area')>=0&&idx('ft-balance-account-area')<idx('ft-balance-bar')&&idx('ft-balance-bar')<idx('ft-balance-account-outline')&&idx('ft-balance-account-outline')<idx('ft-balance-net-arrow')&&idx('ft-balance-net-arrow')<idx('ft-balance-hit'));
 assert.equal((html.match(/class="ft-balance-account-area"/g)||[]).length,2);
 assert.equal((html.match(/class="ft-balance-account-outline"/g)||[]).length,2);
 assert(html.includes('fill-opacity="0.44"')&&html.includes('fill-opacity="0.34"'));
 assert(html.includes('fill-opacity="0.78"')&&html.includes('fill-opacity="0.58"'));
 assert(html.includes('stroke-width="2.6"')&&html.includes('stroke-width="4.6"')&&html.includes('stroke-dasharray="4 3"'));
 const group=html.match(/<g class="ft-balance-account-outline"[^>]*>.*?<\/g>/g);
 assert(!group[0].includes('stroke-dasharray'));assert.equal((group[1].match(/stroke-dasharray/g)||[]).length,2);assert(group[1].includes('stroke-linecap="butt"'));
 assert(!/NaN|Infinity/.test(html));
 const color=html.match(/--balance-account:(#[a-f0-9]{6})/i)[1];
 assert.match(color,/^#[a-f0-9]{6}$/i);
 if(process.env.FT_PREVIEW_DIR&&['modern','modern_dark'].includes(profile)){
  const svg=html.match(/<svg class="ft-trend-svg ft-balance-svg"[\s\S]*?<\/svg>/)[0];
  const theme=window.FTDesign.themeFor(settings),bg=theme.card2,ink=window.FTDesign.readable(theme.ink,bg);
  // SVG-only rendering with the same chart colors, axis labels and selected hit style.
  const svgHeight=Number(svg.match(/viewBox="0 0 360 (\d+)"/)[1]);const standalone=svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="360" height="'+svgHeight+'" ').replace('role="group"','role="group"') .replace('><text','><style>text{font-family:sans-serif;font-size:12px;fill:'+ink+'}.ft-balance-secondary-axis text,.ft-balance-axis-title{fill:'+color+'}.ft-balance-highlight{visibility:hidden}.ft-balance-hit[aria-pressed=true] .ft-balance-highlight{visibility:visible}</style><rect width="360" height="'+svgHeight+'" fill="'+bg+'"/><text');
  fs.writeFileSync(path.join(process.env.FT_PREVIEW_DIR,profile+'.svg'),standalone);
 }
}
h.balanceHidden.add('account');let html=h.monthlyBalanceMarkup();assert(!html.includes('class="ft-balance-account-area"')&&!html.includes('class="ft-balance-account-outline"')&&!html.includes('class="ft-balance-secondary-axis"'));assert(html.includes('class="ft-balance-bar"'));
h.balanceHidden.clear();h.trendMonths=new Set(['2027-03']);html=h.monthlyBalanceMarkup();assert.equal((html.match(/class="ft-balance-account-outline"/g)||[]).length,1);assert(html.includes('stroke-dasharray="4 3"'));
h.trendMonths=new Set(['2027-01','2027-03']);html=h.monthlyBalanceMarkup();assert.equal((html.match(/class="ft-balance-account-area"/g)||[]).length,2);assert.equal((html.match(/class="ft-balance-account-outline"/g)||[]).length,2);
console.log('PASS: 10 palettes, actual/forecast opacity and stroke, layer order, single month, missing months, toggle and no invalid geometry');
