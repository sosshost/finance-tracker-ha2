const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const panel=path.join(__dirname,'../panel');
const src=name=>fs.readFileSync(path.join(panel,name),'utf8');
const cases=[
 ['expense',5620,6300,'bad','Überzogen',100],
 ['expense',5620,5620,'accent','Erfüllt',100],
 ['expense',10000,1,'accent','Teilweise erfüllt',0],
 ['expense',10000,10001,'bad','Überzogen',100],
 ['expense',10000,6500,'accent','Teilweise erfüllt',65],
 ['expense',10000,0,'accent','Offen',0],
 ['expense',0,0,'accent','Kein Planwert',0],
 ['expense',0,100,'warn','Ungeplant',100],
 ['income',10000,10001,'good','Über Plan',100],
 ['income',0,50,'good','Über Plan',100],
 ['income',10000,10000,'accent','Erfüllt',100],
 ['income',10000,5000,'accent','Teilweise erfüllt',50],
 ['saving_transfer',100,101,'bad','Überzogen',100],
 ['saving_transfer',0,100,'warn','Ungeplant',100],
];

const unified=src('unified.js');
const window={},classes={};
const context=vm.createContext({window,HTMLElement:class{},customElements:{get:name=>classes[name],define:(name,cls)=>classes[name]=cls}});
vm.runInContext(unified.slice(unified.indexOf('  window.FTDisplayDate'),unified.indexOf('  window.FTMonthDialog')),context);
for(const name of ['entrypoint.js','planning_ui.js'])vm.runInContext(src(name),context);
const p=Object.create(classes['finance-tracker-planning-panel-v452'].prototype);
const l=Object.create(classes['finance-tracker-panel-v452'].prototype);
const css=window.FTBackgroundStyles;
for(const tone of ['accent','good','bad','warn']){
 assert(css.includes('[data-ft-plan-tone='+tone+']{--ft-plan-tone:var(--ft-sem-'+tone+')}'));
}
assert(css.includes(':is(.ft22-track,.plan-actual-track)[data-ft-plan-tone]>*{background:var(--ft-plan-tone)!important}'));
assert(css.includes('[data-ft-plan-tone=good]>*{box-shadow:0 0 7px var(--ft-plan-tone)!important}'));
const render=(kind,plan,actual)=>{
 const item={kind,name:'Test Plan-Ist',position_id:'x',plan_cents:plan,actual_cents:actual,remaining_cents:plan-actual,links:[]};
 p.planActual=l.planActual={positions:[item],transactions:[]};
 return [p.actualGroupsMarkup(x=>p.money(x)),l.renderPlanWorkspace()];
};
for(const [kind,plan,actual,tone,label,width] of cases){
 const x=window.FTPlanActualState(kind,plan,actual);
 assert.equal(x.tone,tone);assert.equal(x.label,label);assert.equal(x.width,width);
 const [analysis,ledger]=render(kind,plan,actual);
 assert(analysis.includes('class="badge ft-plan-status" data-ft-plan-tone="'+tone+'">'+label));
 assert(analysis.includes('class="plan-actual-track" data-ft-plan-tone="'+tone+'" title="'+label+'"><div style="width:'+width+'%"'));
 assert(analysis.includes('class="plan-actual-track ft-actual-group-track" data-ft-plan-tone="'+tone+'"'));
 assert(analysis.includes('aria-valuenow="'+width+'" aria-valuetext="'+label+'"'));
 assert(ledger.includes('data-ft-plan-tone="'+tone+'" title="'+label+'"><span style="width:'+width+'%"'));
 assert(ledger.includes('class="ft22-remaining ft-plan-status" data-ft-plan-tone="'+tone+'"'));
 assert(!/NaN|Infinity/.test(analysis+ledger));
}
for(const profile of Object.keys(window.FTDesign.profiles)){
 const settings={...window.FTDesign.defaults,profile};
 if(profile==='custom')settings.custom={card:'#ffffff',card2:'#172338',card3:'#efdfff',button:'#eeeeee',subheader:'#102020',group:'#eeeeee',start:'#f0f0f0',end:'#ffffff'};
 const vars={};window.FTDesign.paint({style:{setProperty:(name,value)=>vars[name]=value},dataset:{}},settings);
 for(const surface of ['card','card2','card3','group']){
  const colors=['accent','good','bad','warn'].map(t=>vars['--ft-'+surface+'-'+t]);
  for(const color of colors)assert.match(color,/^#[0-9a-f]{6}$/i);
 }
}
console.log('PASS: 14 exact-cent cases in both real markup renderers, group state, semantic CSS mappings and all 10 profile palettes (static/VM, not browser).');
