const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
let Planning;const window={FTDesign:{current:{profile:'modern_dark'},themeFor:()=>({card:'#1c2b2d',card2:'#26393a',ink:'#edf9f7'}),readable:c=>c,contrast:()=> '#fff'}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../panel/planning_ui.js'),'utf8'),{window,HTMLElement:class{},customElements:{get:()=>null,define:(_,c)=>Planning=c}});
const h=Object.create(Planning.prototype);h.getRootNode=()=>({});h.month='2027-03';
const flow=[865000,-405000,460000,866892,-405953,460939],stock=[16500000,16900000,17423796];
const overlaps=[{income:865000,expense:-405000,net:460000,stockMin:16500000,stockMax:16624000},{income:866892,expense:-405953,net:460939,stockMin:16776000,stockMax:17062368},{income:866892,expense:-405953,net:460939,stockMin:17261428,stockMax:17423796}];
const scale=(v,d)=>(v-d.lo)/(d.hi-d.lo);
function check(flows,stocks,overlap=[]){
 const {primary:p,secondary:s}=h.balanceAxisDomains(flows,stocks,overlap);
 for(const d of [p,s]){
  assert(Number.isFinite(d.lo)&&Number.isFinite(d.hi)&&d.hi>d.lo);
  assert(d.lo<=0&&d.hi>=0);
  assert.equal(d.ticks[0],d.lo);assert.equal(d.ticks.at(-1),d.hi);
  assert(d.ticks.every((v,i)=>!i||v-d.ticks[i-1]===d.step));
 }
 assert.equal(p.hi,-p.lo);assert.equal(scale(0,p),.5);assert(p.ticks.includes(0));assert(p.ticks.length<=7);
 assert(flows.every(v=>v>=p.lo&&v<=p.hi));assert(stocks.every(v=>v>=s.lo&&v<=s.hi));return {p,s};
}
const {p,s}=check(flow,stock,overlaps);
assert.equal(p.hi,1500000);assert.equal(s.hi,20000000);
for(const o of overlaps)assert(scale(o.stockMin,s)>scale(o.income,p)+.025);
const unpaired=check(flow,stock);assert(unpaired.p.hi<p.hi,'no unnecessary expansion without comparable points');
check([],[]);check([0],[0]);check([1,-1],[1]);check([-500000,-200000],[-1000000,-2000000]);
check([1000000,-1000000,0],[-1000000,1000000],[{income:1000000,expense:-1000000,net:0,stockMin:-1000000,stockMax:1000000}]);
check([1e12,-1e10],[1e13,-1e11]);check([1],[]);check([],[-500000]);
let seed=123456;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
for(let i=0;i<200;i++){
 const flows=Array.from({length:6},()=>Math.round((random()-.5)*10**(2+random()*11)));
 const stocks=Array.from({length:3},()=>Math.round((random()-.5)*10**(2+random()*12)));
 const overlap=stocks.map((v,j)=>({income:Math.abs(flows[j*2]),expense:-Math.abs(flows[j*2+1]),net:flows[j*2]+flows[j*2+1],stockMin:Math.min(v,stocks[Math.min(2,j+1)]),stockMax:Math.max(v,stocks[Math.min(2,j+1)])}));
 check(flows,stocks,overlap);
}
h.data={timeline:['2027-01','2027-02','2027-03'].flatMap(period=>[{period,kind:'income',amount:865000},{period,kind:'expense',amount:-405000}]),account_trends:{accounts:[{id:'a',points:stock.map((balance_cents,i)=>({period:'2027-0'+(i+1),balance_cents,source:'Buchungsstand'}))}]}};
h.trendMonths=new Set(['2027-01','2027-02','2027-03']);h.balanceHidden=new Set();
let html=h.monthlyBalanceMarkup();
assert(html.includes('Gesamtkontostand als Fläche auf linker Achse'));
assert(html.includes('<text class="ft-balance-axis-title" x="4" y="12">Kontostand'));
assert(html.includes('<text x="356" y="12" text-anchor="end">Monat'));
assert(html.includes('<g class="ft-balance-secondary-axis"><line x1="48" x2="48"'));
const zeroLine=html.match(/<line x1="48" x2="312" y1="([^"]+)" y2="[^"]+" stroke="[^"]+" stroke-opacity="0.85"/);
assert(zeroLine);const frame=html.match(/<g class="ft-balance-secondary-axis"><line x1="48" x2="48" y1="([^"]+)" y2="([^"]+)"/);assert(frame);assert.equal(Number(zeroLine[1]),(Number(frame[1])+Number(frame[2]))/2);
const labels=html.match(/<text x="317" y="[^"]+" text-anchor="start">[^<]+<\/text>/g);
assert(labels.length>=5);assert(labels.some(x=>x.endsWith('>0</text>')));
h.balanceHidden.add('income');h.balanceHidden.add('account');html=h.monthlyBalanceMarkup();
assert.deepEqual(html.match(/<text x="317" y="[^"]+" text-anchor="start">[^<]+<\/text>/g),labels,'fixed axes while hiding series');
console.log('PASS: axis swap, symmetric zero, screenshot-like clearance, all signs, empty, extreme and 200 random datasets, stable axes on filters');
