const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'../panel'),unified=fs.readFileSync(path.join(root,'unified.js'),'utf8'),window={};
let Planning;
const context=vm.createContext({window,HTMLElement:class{},customElements:{get:()=>null,define:(_,c)=>Planning=c}});
vm.runInContext(unified.slice(unified.indexOf('  window.FTDisplayDate'),unified.indexOf('  window.FTMonthDialog')),context);
vm.runInContext(fs.readFileSync(path.join(root,'planning_ui.js'),'utf8'),context);
const h=Object.create(Planning.prototype);h.getRootNode=()=>({});h.month='2026-12';h.balanceHidden=new Set();
const months=['2026-11','2026-12',...Array.from({length:10},(_,i)=>'2027-'+String(i+1).padStart(2,'0'))];
const net=[823000,510400,375700,-175000,-100,0,320000,190000,-245000,590000,160000,-50000];
h.data={timeline:months.flatMap((period,i)=>[{period,kind:'income',amount:net[i]+380000},{period,kind:'expense',amount:-380000}]),account_trends:{accounts:[{id:'a',points:months.map((period,i)=>({period,balance_cents:15500000+i*500000,source:'Buchungsstand'}))}]},stock_forecast:{'2026-12':{value:16000000,count:1},'2027-01':{value:16400000,count:1}}};
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const lum=c=>rgb(c).map(i=>i/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
const custom=(card,card2)=>({card,card2,card3:card,button:card,subheader:card,group:card,start:card,end:card});
const settings=Object.keys(window.FTDesign.profiles).map(profile=>({...window.FTDesign.defaults,profile,...(profile==='custom'?{custom:custom('#7b7b7b','#ffffff')}:{})}));
settings.push({...window.FTDesign.defaults,profile:'custom',custom:custom('#fefefe','#101728')},{...window.FTDesign.defaults,profile:'custom',custom:custom('#151515','#f6eeee')});
for(const [i,prefs] of settings.entries()){
 const theme=window.FTDesign.themeFor(prefs),bg=prefs.profile==='custom'?theme.card:theme.card2,min=prefs.profile==='contrast'?7:4.5;
 for(const card_title of ['inside','frame']){
  const vars={},element={style:{setProperty:(k,v)=>vars[k]=v},dataset:{}};
  window.FTDesign.paint(element,{...prefs,card_title});
  const spacing={heading:0,subtitle:-0.5,button:0.2,tile:-0.3,number:2,body:0.1};
  window.FTDesign.paint(element,{...prefs,card_title,spacing});
  for(const [k,v] of Object.entries(spacing))assert.equal(vars['--ft-space-'+k],v+'px');
  assert.equal(vars['--ft-title-spacing'],card_title==='frame'?'-0.3px':'calc(.12em + -0.3px)');
  window.FTDesign.paint(element,{...prefs,card_title});
  assert.equal(vars['--ft-space-subtitle'],'0px');
  const bg=vars['--ft-title-bg'],ink=vars['--ft-title-ink'];
  assert.match(bg,/^#[a-f0-9]{6}$/i);
  assert(ratio(ink,bg)>=min,prefs.profile+' '+card_title);
  assert.equal(vars['--ft-title-case'],card_title==='inside'?'uppercase':'none');
  if(card_title==='frame')assert(ratio(vars['--ft-title-edge'].split(' ').pop(),bg)>=3);
 }
 window.FTDesign.current=prefs;
 for(const n of [3,12]){
  h.trendMonths=new Set(months.slice(0,n));const html=h.monthlyBalanceMarkup();
  const prop=k=>html.match(new RegExp('--'+k+':(#[a-f0-9]{6})','i'))?.[1];
  for(const key of ['income','expense','net','account','up','down']){
   assert(ratio(prop('balance-'+key),theme.card)>=min-1e-8,prefs.profile+' summary '+key);
   assert(ratio(prop('balance-plot-'+key),bg)>=min-1e-8,prefs.profile+' plot '+key);
  }
  for(const key of ['ft-plot-text','ft-plot-muted'])assert(ratio(prop(key),bg)>=min-1e-8);
  assert.notEqual(prop('balance-plot-income'),prop('balance-plot-up'));
  const arrows=[...html.matchAll(/class="ft-balance-net-arrow"[^>]+>\s*<polygon[^>]+fill="([^"]+)" fill-opacity="([^"]+)" stroke="([^"]+)"[^>]*\/><text[^>]+style="fill:([^;]+);[^"]*?stroke:([^;]+);[^"]*?paint-order:stroke fill"/g)];
  assert.equal(arrows.length,n===3?3:11);assert.equal(Number(arrows[0][2]),.95);
  for(const a of arrows){assert(ratio(a[4],a[5])>=10);assert.equal(a[1],a[3]);assert(ratio(a[3],bg)>=(prefs.profile==='contrast'?4.5:3)-1e-8);}
  assert.equal(arrows[1][4],arrows[0][4]);assert(Number(arrows[1][2])<Number(arrows[0][2]));
  assert(html.includes('stroke-width=".6" stroke-opacity=".9"'));assert(html.includes('var(--balance-plot-up)'));
  if(process.env.FT_PREVIEW_DIR){
   const svg=html.match(/<svg class="ft-trend-svg ft-balance-svg"[\s\S]*?<\/svg>/)[0],height=Number(svg.match(/viewBox="0 0 360 (\d+)"/)[1]);
   const standalone=svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="360" height="'+height+'" ').replace('><text','><style>text{font-family:sans-serif;font-size:12px;fill:'+prop('ft-plot-text')+'}.ft-balance-secondary-axis text,.ft-balance-axis-title{fill:'+prop('balance-plot-account')+'}.ft-balance-highlight{visibility:hidden}.ft-balance-hit[aria-pressed=true] .ft-balance-highlight{visibility:visible}</style><rect width="360" height="'+height+'" fill="'+bg+'"/><text');
   fs.writeFileSync(path.join(process.env.FT_PREVIEW_DIR,prefs.profile+'_'+i+'_'+n+'.svg'),standalone);
  }
 }
 for(const intensity of [0,25,100,200]){
  const vars={},element={style:{setProperty:(k,v)=>vars[k]=v},dataset:{}};
  window.FTDesign.paint(element,{...prefs,card_shadow_intensity:intensity});
  assert(!vars['--ft-frame-shadow'].includes('inset'),prefs.profile);
  if(!intensity)assert.equal(vars['--ft-frame-shadow'],'none');
  if(intensity&&['glass','studio'].includes(prefs.profile)){
   assert(vars['--ft-elevation'].startsWith('inset '));
   assert(vars['--ft-elevation'].endsWith(vars['--ft-frame-shadow']));
  }
 }
}
assert(unified.includes('fieldset.panel::before{box-shadow:var(--ft-frame-shadow,none)'));
assert(unified.includes('fieldset:is(.panel,.ft22-position,.plan-actual-item,.ft-month-selection)>legend{position:relative;z-index:1'));
assert(unified.includes('fieldset.panel::before{box-shadow:none}'));
assert(unified.includes('fieldset.ft-month-selection{box-shadow:var(--ft-frame-shadow,none)!important}'));
console.log('PASS: theme palette contrast, opaque sign label/halo, unchanged dynamic arrow opacity, colored outlines, all 10 profiles + 2 custom variants, 3/12 months, frame shadow separation at 0/25/100/200');

// Shared disclosure styling across the four panel hosts and embedded interest reports.
const curve=window.FTBackgroundStyles.split('/* The lower border')[1].split('/* Rows do not')[0];
for(const selector of ['.tpl-group-head','.ft-list-group-toggle','.owner-toggle','.ft-owner-toggle','.change-type-toggle','.ftir-group','.finish-details','.ft-debit-finding','.ft22-position-head','[data-dev-filter]'])assert(curve.includes(selector),selector);
assert(curve.includes('border-radius:0 0 var(--ft-inset-radius,10px) var(--ft-inset-radius,10px)'));
assert(curve.includes('border-bottom:1px solid var(--ft-divider'));
assert(curve.includes('min-height:36px')&&curve.includes('height:auto')&&curve.includes(':focus-visible'));
assert(!curve.includes('.ft-compact-row')&&!curve.includes('.ft-quick-advanced'));
for(const file of ['planning_ui','templates_ui','entrypoint','closing_ui'])assert(fs.readFileSync(path.join(root,file+'.js'),'utf8').includes('window.FTBackgroundStyles'));
