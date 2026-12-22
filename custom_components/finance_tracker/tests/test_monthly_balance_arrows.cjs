const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'../panel'),unified=fs.readFileSync(path.join(root,'unified.js'),'utf8');
let Planning;const window={};
const context=vm.createContext({window,HTMLElement:class{},customElements:{get:()=>null,define:(_,c)=>Planning=c}});
vm.runInContext(unified.slice(unified.indexOf('  window.FTDisplayDate'),unified.indexOf('  window.FTMonthDialog')),context);
vm.runInContext(fs.readFileSync(path.join(root,'planning_ui.js'),'utf8'),context);
const h=Object.create(Planning.prototype);h.getRootNode=()=>({});h.month='2027-03';
const months=Array.from({length:12},(_,i)=>'2027-'+String(i+1).padStart(2,'0'));
const balances=[320000,-120000,0,480000,-350000,1,-1,90000,170000,-40000,230000,-50000];
const stocks=[16500000,16900000,17400000,20000000,0,-200000,10000000,null,16000000,15000000,16000000,16000000];
h.data={timeline:months.flatMap((period,i)=>[{period,kind:'income',amount:Math.max(500000+balances[i],0)},{period,kind:'expense',amount:-500000}]),account_trends:{accounts:[{id:'a',points:months.flatMap((period,i)=>stocks[i]===null?[]:[{period,balance_cents:stocks[i],source:'Buchungsstand'}])}]}};
h.trendMonths=new Set(months);h.balanceHidden=new Set();
const groups=html=>[...html.matchAll(/<g class="ft-balance-net-arrow" data-balance-month="([^"]+)" data-balance-anchor="([^"]+)" data-balance-direction="([^"]+)" data-balance-length="([^"]+)" transform="translate\(([^ ]+) ([^)]+)\)"[^>]*>(.*?)<\/g>/g)].map(m=>({month:m[1],anchor:m[2],direction:m[3],length:Number(m[4]),x:Number(m[5]),y:Number(m[6]),inner:m[7]}));
const metrics=h.balanceArrowMetrics(balances,22);
assert(metrics(1).length<metrics(320000).length&&metrics(320000).length<metrics(480000).length);
assert(metrics(1).width<metrics(480000).width);assert.equal(metrics(0).length,0);assert(metrics(480000).width<22);
assert.equal(metrics(1).label,'+0,01');assert.equal(metrics(-1).label,'-0,01');assert.equal(metrics(320000).label,'+3.200');assert(h.balanceArrowLabel(1e12).includes('Mrd.'));
for(const profile of Object.keys(window.FTDesign.profiles)){
 const settings={...window.FTDesign.defaults,profile};
 if(profile==='custom')settings.custom={card:'#ffffff',card2:'#172338',card3:'#efdfff',button:'#eeeeee',subheader:'#102020',group:'#eeeeee',start:'#f0f0f0',end:'#ffffff'};
 window.FTDesign.current=settings;
 const html=h.monthlyBalanceMarkup(),g=groups(html);
 assert.equal(g.length,12);assert(!html.includes('ft-balance-net-line'));
 assert.equal(g[0].direction,'up');assert.equal(g[1].direction,'down');assert.equal(g[2].direction,'zero');assert(g[2].inner.includes('<line'));
 assert(g[0].inner.includes('rotate(-90)')&&g[1].inner.includes('rotate(-90)'));assert(g[1].inner.includes('scale(1 -1)'));
 assert(g[0].inner.includes('+3.200')&&g[1].inner.includes('-1.200'));assert(g[7].anchor==='fallback'&&g[7].inner.includes('stroke-dasharray'));
 const contour=html.match(/<g class="ft-balance-account-outline"[^>]*><polyline points="([^"]+)"/)[1].split(' ').map(v=>v.split(',').map(Number));
 assert.equal(g[0].x,contour[0][0]);assert.equal(g[0].y,contour[0][1]);
 const viewHeight=Number(html.match(/viewBox="0 0 360 (\d+)"/)[1]);
 for(const a of g){assert(a.y-a.length/2>=19);assert(a.y+a.length/2<=viewHeight-19);assert(!/NaN|Infinity/.test(a.inner));}
 const saved=g.map(({month,x,y,length})=>[month,x,y,length]);
 h.balanceHidden.add('account');assert.deepEqual(groups(h.monthlyBalanceMarkup()).map(({month,x,y,length})=>[month,x,y,length]),saved);
 h.balanceHidden.add('income');assert.deepEqual(groups(h.monthlyBalanceMarkup()).map(({month,x,y,length})=>[month,x,y,length]),saved);
 h.balanceHidden.add('net');assert.equal(groups(h.monthlyBalanceMarkup()).length,0);h.balanceHidden.clear();
 if(process.env.FT_PREVIEW_DIR&&['modern','modern_dark'].includes(profile)){
  const svg=html.match(/<svg class="ft-trend-svg ft-balance-svg"[\s\S]*?<\/svg>/)[0],theme=window.FTDesign.themeFor(settings),bg=theme.card2,ink=window.FTDesign.readable(theme.ink,bg),color=html.match(/--balance-account:(#[a-f0-9]{6})/i)[1];
  const standalone=svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="360" height="'+viewHeight+'" ').replace('><text','><style>text{font-family:sans-serif;font-size:12px;fill:'+ink+'}.ft-balance-secondary-axis text,.ft-balance-axis-title{fill:'+color+'}.ft-balance-highlight{visibility:hidden}.ft-balance-hit[aria-pressed=true] .ft-balance-highlight{visibility:visible}</style><rect width="360" height="'+viewHeight+'" fill="'+bg+'"/><text');
  fs.writeFileSync(path.join(process.env.FT_PREVIEW_DIR,'arrows_'+profile+'.svg'),standalone);
 }
}
h.trendMonths=new Set([months[0]]);assert.equal(groups(h.monthlyBalanceMarkup()).length,1);
h.trendMonths.clear();assert.equal(groups(h.monthlyBalanceMarkup()).length,0);
console.log('PASS: independent length/width, signed labels, 10 design palettes, mixed signs, zeros, cents, missing stock, centered on stock contour, margins, 12 months and stable filters');
