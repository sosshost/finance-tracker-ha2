const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
let Planning;
const window={scrollY:240,scrollTo(opts){this.scrollY=opts.top;}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../panel/planning_ui.js'),'utf8'),{window,queueMicrotask,HTMLElement:class{},customElements:{get:()=>null,define:(_,c)=>Planning=c}});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const make=()=>{
 const obj=Object.create(Planning.prototype),requests=[],waiting=new Map(),renders=[];
 const parent={scrollTop:727,scrollHeight:2200,clientHeight:640,parentNode:null};
 const icon={textContent:'⌄'},button={title:'',setAttribute(k,v){this[k]=v;},querySelector:()=>icon},cursor={id:'next',focus(opts){assert(opts.preventScroll);}};
 let main={scrollTop:53};
 Object.assign(obj,{section:'development',month:'2026-12',data:{month:'2026-12',periods:[],timeline:[]},planInfo:{month:'2026-12'},devOpen:new Set(['monthly','accounts']),trendYear:2026,trendPage:2,trendMonths:new Set(['2026-09','2026-11','2026-12']),trendHidden:new Set(['expense:abc']),balanceHidden:new Set(['net']),balanceInspectMonth:'2026-11',accountTrendHidden:new Set(['a']),accountTrendPage:1,accountTrendAnchor:'2026-12',parentNode:{host:parent,getRootNode(){return this;}},shadowRoot:{activeElement:cursor,getElementById(id){return id==='month-open'?button:cursor;},querySelector:()=>main,querySelectorAll:()=>[]},_hass:{callWS(msg){requests.push(msg);if(msg.type==='finance_tracker/planning_v3'){const d=deferred();waiting.set(msg.month,d);return d.promise;}return Promise.resolve(msg.type==='finance_tracker/plan_edit'?{month:msg.data.month,status:'released'}:{});}}});
 obj.render=()=>{renders.push({month:obj.month,open:[...obj.devOpen],data:obj.data?.month});parent.scrollTop=0;window.scrollY=0;main={scrollTop:0};queueMicrotask(()=>{parent.scrollTop=1;window.scrollY=1;});};
 return {obj,requests,waiting,renders,parent,button,icon,main:()=>main};
};
const payload=month=>({month,periods:[],timeline:[]});
(async()=>{
 const t=make(), {obj:h}=t;
 const p=h.changeHeaderMonth(1);
 assert.equal(h.month,'2026-12');assert.equal(h.data.month,'2026-12');assert.equal(t.renders.length,0);assert.equal(t.icon.textContent,'…');assert(t.button.title.includes('Januar 2027'));
 // Scrolling and toggling a card while a request is pending must be respected.
 t.parent.scrollTop=901;window.scrollY=285;t.main().scrollTop=72;h.devOpen.delete('accounts');h.devOpen.add('categories');
 t.waiting.get('2027-01').resolve(payload('2027-01'));await p;
 assert.equal(h.month,'2027-01');assert.equal(h.data.month,'2027-01');assert.equal(h.trendYear,2027);assert.equal(h.trendPage,2);
 assert.deepEqual([...h.trendMonths],['2026-10','2026-12','2027-01']);assert.equal(h.balanceInspectMonth,'2026-12');
 assert.deepEqual([...h.devOpen],['monthly','categories']);assert.deepEqual([...h.trendHidden],['expense:abc']);assert.deepEqual([...h.balanceHidden],['net']);assert.deepEqual([...h.accountTrendHidden],['a']);assert.equal(h.accountTrendPage,1);
 assert.equal(t.renders.length,1);assert.equal(t.parent.scrollTop,901);assert.equal(window.scrollY,285);assert.equal(t.main().scrollTop,72);assert.equal(h.busy,false);
 // Two rapid events use the latest requested month, not a stale render's index.
 const a=h.changeHeaderMonth(1),b=h.changeHeaderMonth(1);
 t.waiting.get('2027-03').resolve(payload('2027-03'));await b;
 t.waiting.get('2027-02').resolve(payload('2027-02'));await a;
 assert.equal(h.month,'2027-03');assert.deepEqual([...h.trendMonths],['2026-12','2027-02','2027-03']);assert.equal(t.renders.length,2);
 // Reverse shift; errors must leave the visible month and its filters intact.
 const back=h.changeHeaderMonth(-1);t.waiting.get('2027-02').resolve(payload('2027-02'));await back;
 assert.deepEqual([...h.trendMonths],['2026-11','2027-01','2027-02']);
 const bad=h.changeHeaderMonth(1);t.waiting.get('2027-03').reject(Error('offline'));await bad;
 assert.equal(h.month,'2027-02');assert.equal(h.data.month,'2027-02');assert(h.error.includes('offline'));assert.deepEqual([...h.trendMonths],['2026-11','2027-01','2027-02']);
 // Nonmatching payload and cancelled view transition cannot overwrite committed state.
 const mismatch=h.changeHeaderMonth(1);t.waiting.get('2027-03').resolve(payload('2027-04'));await mismatch;assert.equal(h.month,'2027-02');assert(h.error.includes('Monatsdaten'));
 const cancel=h.changeHeaderMonth(1);h.abortTransient();t.waiting.get('2027-03').resolve(payload('2027-03'));await cancel;assert.equal(h.month,'2027-02');assert.equal(h.busy,false);
 // Selection size, order, empty set, year crossing and boundary years.
 h.trendMonths=new Set(Array.from({length:12},(_,i)=>'2026-'+String(i+1).padStart(2,'0')));h.shiftDevelopmentSelection('2027-01','2026-12');assert.equal(h.trendMonths.size,12);assert(h.trendMonths.has('2026-01'));assert(h.trendMonths.has('2026-12'));
 h.trendMonths=new Set(['2024-12','2027-12']);h.shiftDevelopmentSelection('2026-12','2027-01');assert.deepEqual([...h.trendMonths],['2024-01','2027-01']);assert.equal(h.trendYear,2027);
 h.trendMonths=new Set(['2024-06']);assert.equal(h.trendPageLimits()[0],-1);h.trendMonths.clear();h.shiftDevelopmentSelection('2027-01','2026-12');assert.equal(h.trendMonths.size,0);
 // Screenshot scenario: header April, shifted selection would be February–April,
 // but the new header May must be the last selected month.
 const d=make(),o=d.obj;o.month=o.data.month='2027-04';o.trendYear=2027;o.trendMonths=new Set(['2027-01','2027-02','2027-03']);
 const go=o.changeHeaderMonth(1);d.waiting.get('2027-05').resolve(payload('2027-05'));await go;
 assert.equal(o.month,'2027-05');assert.deepEqual([...o.trendMonths],['2027-03','2027-04','2027-05']);assert.equal(o.balanceInspectMonth,'2027-05');
 assert.deepEqual([...o.devOpen],['monthly','accounts']);assert.deepEqual([...o.trendHidden],['expense:abc']);
 const again=o.changeHeaderMonth(1);d.waiting.get('2027-06').resolve(payload('2027-06'));await again;
 assert.deepEqual([...o.trendMonths],['2027-04','2027-05','2027-06']);
 // Header before the range, sparse internal holes on either side, ties,
 // one selected month, reverse direction, year change and no net movement.
 for(const [from,to,input,expected] of [
  ['2027-05','2027-04',['2027-06','2027-07','2027-08'],['2027-04','2027-05','2027-06']],
  ['2027-04','2027-05',['2027-01','2027-03'],['2027-03','2027-05']],
  ['2027-04','2027-05',['2027-03','2027-09'],['2027-05','2027-11']],
  ['2027-04','2027-05',['2027-01','2027-09'],['2027-05','2028-01']],
  ['2027-04','2027-05',['2027-01','2027-07'],['2026-11','2027-05']],
  ['2027-04','2027-03',['2027-01','2027-07'],['2027-03','2027-09']],
  ['2026-12','2027-01',['2026-02'],['2027-01']],
  ['2027-01','2026-12',['2027-02','2027-04'],['2026-12','2027-02']],
  ['2027-04','2027-04',['2027-01'],['2027-01']]
 ]){h.trendMonths=new Set(input);h.shiftDevelopmentSelection(from,to);assert.deepEqual([...h.trendMonths],expected,`${from} -> ${to}: ${input}`);assert.equal(h.trendMonths.size,input.length);}
 // Exhaustively check representative sparse masks across a year boundary.
 for(let mask=1;mask<256;mask++)for(const step of [-2,-1,1,2]){
  const from='2026-12',to=h.shiftMonth(from,step),input=Array.from({length:8},(_,i)=>h.shiftMonth(from,i-4)).filter((_,i)=>mask&(1<<i));
  h.trendMonths=new Set(input);h.shiftDevelopmentSelection(from,to);const result=[...h.trendMonths];
  assert(result.includes(to));assert.equal(result.length,input.length);
  assert.deepEqual(result.map(m=>h.monthIndex(m)-h.monthIndex(result[0])),input.map(m=>h.monthIndex(m)-h.monthIndex(input[0])));
  if(!input.includes(from))assert(result[0]===to||result.at(-1)===to);
  else assert.deepEqual(result,input.map(m=>h.shiftMonth(m,step)));
 }
 // Other views keep their normal transactional load / reset behavior.
 const n=make();n.obj.section='planning';const normal=n.obj.changeHeaderMonth(-1);assert.equal(n.obj.month,'2026-11');assert.equal(n.obj.data,null);assert.equal(n.obj.devOpen.size,0);n.waiting.get('2026-11').resolve(payload('2026-11'));await normal;assert.equal(n.obj.data.month,'2026-11');assert.equal(n.obj.busy,false);
 console.log('PASS: cursor shifts, sparse/full/empty selections & calendar edges, filter/open states, nested scroll restoration, rapid/stale responses, errors, cancelled loads, normal planning path');
})().catch(err=>{console.error(err);process.exitCode=1;});
