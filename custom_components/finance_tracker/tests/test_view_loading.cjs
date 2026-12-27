// No network and no local storage. Exercise the installed classes against delayed reads.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const classes=new Map(),window={addEventListener(){}};
const context=vm.createContext({window,console,HTMLElement:class{},customElements:{
  get:k=>classes.get(k),define:(k,v)=>classes.set(k,v)
}});
for(const file of ['unified','entrypoint','planning_ui','templates_ui','closing_ui']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','panel',file+'.js'),'utf8'),context);
}
const panel=name=>Object.create(classes.get('finance-tracker-'+name+'panel-v452').prototype);
const month='2026-12',next='2027-01';
const key=q=>q.type.split('/').pop()+'.'+(q.op||q.scope||'full');
const response=q=>{
  const m=q.data?.month||q.month;
  if(q.type.endsWith('/planning_v3'))return {month:m,released_plan_months:[m],periods:[{period:m,status:'released'}]};
  if(q.op==='info')return {month:m,status:'released'};
  return {month:m,accounts:[],categories:[],positions:[],transactions:[],templates:[],id:m};
};
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {resolve,promise};};
const make=(name='',props={})=>{
  const el=panel(name),calls=[];
  Object.assign(el,{month,tab:'overview',context:'ledger',section:'development',
    render(){this.repaints=(this.repaints||0)+1;},expandedGroups:new Set(),
    shadowRoot:{querySelector(){return null;},querySelectorAll(){return [];}},
    _hass:{callWS:async q=>{calls.push(key(q));return response(q);}},...props});
  return [el,calls];
};
(async()=>{
  for(const name of ['','planning-','closing-','templates-']){
    const [el,calls]=make(name,{managedByTracker:true});
    el.hass=el._hass; el.connectedCallback?.();
    assert.equal(calls.length,0); assert(!el.repaints);
  }
  const [book,calls]=make();
  await book.refresh();
  assert.deepEqual(calls,['v2.overview','planning_v3.periods','plan_actual.list','account_meta.list']);
  assert.equal(book.repaints,2);
  assert(book.availablePlanMonths.includes(month));
  for(const [tab,extra] of [['audit','v2.audit_log'],['proposals','proposals.list'],['summary','proposals.list']]){
    calls.length=0;book.tab=tab;await book.refresh();
    assert.equal(calls.length,tab==='summary'&&month===new Date().toLocaleDateString('sv-SE').slice(0,7)?6:5);assert(calls.includes(extra));
  }
  calls.length=0;book.tab='changes';await book.refresh();assert(!calls.includes('v2.audit_log'));
  calls.length=0;book.tab='accounts';book.context='master';await book.refresh();
  assert.deepEqual(calls,['v2.overview','account_meta.list']);
  book.tab='categories';calls.length=0;await book.refresh();
  assert.deepEqual(calls,['v2.overview','account_meta.list','category_admin.list']);
  calls.length=0;book.tab='design';await book.refresh();assert(!calls.length);
  const [charts,reads]=make('planning-');
  await charts.refresh();assert.deepEqual(reads,['planning_v3.full']);
  reads.length=0;charts.section='owners';await charts.refresh();
  assert.deepEqual(reads,['planning_v3.periods','v2.overview','account_meta.list']);
  reads.length=0;charts.section='planning';await charts.refresh();
  assert.equal(reads.length,7);assert(reads.includes('planning_v3.month'));
  assert(reads.includes('category_summary.full')&&reads.includes('plan_actual.list'));
  reads.length=0;charts.section='actual';await charts.refresh();
  assert.equal(reads.length,5);assert(!reads.includes('templates.list'));
  for(const name of ['','planning-','templates-']){
    const gate=deferred(),[el]=make(name);
    el._hass.callWS=async q=>{
      if((q.data?.month||q.month)===month)await gate.promise;
      return response(q);
    };
    const stale=el.refresh();el.month=next;await el.refresh();
    const repaints=el.repaints;
    gate.resolve();await stale;
    assert.equal(el.repaints,repaints);
    if(name!=='templates-')assert.equal(el.data.month,next);
  }
  const [failed]=make();
  failed._hass.callWS=async q=>{
    if(q.scope||q.type.endsWith('plan_actual'))throw Error('offline');
    return response(q);
  };
  await failed.refresh();
  assert.equal(failed.monthListReady,false);assert.equal(failed.planActual,null);
  assert(failed.message.includes('offline'));
  const [legacy]=make();
  legacy._hass.callWS=async q=>{if(q.scope)throw {code:'invalid_format'};return response(q);};
  await legacy.refresh();assert(legacy.availablePlanMonths.includes(month));
  const [discarded]=make();const pending=discarded.refresh();
  discarded.abortTransient(false);await pending;
  assert.equal(discarded.data,null);assert.equal(discarded.repaints,1);
  console.log('PASS: view-specific reads, reconnects, late replies, optional errors and older backend');
})().catch(error=>{console.error(error);process.exitCode=1;});
