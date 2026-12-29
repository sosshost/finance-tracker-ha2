/* Finance Tracker · Finanzplanung und Auswertungen */
(()=>{
const tag='finance-tracker-planning-panel-v452';if(customElements.get(tag))return;
class Planning extends HTMLElement{
 constructor(){super();this.attachShadow({mode:'open'});this.shadowRoot.addEventListener('click',event=>{
  const button=event.composedPath().find(x=>x instanceof HTMLElement&&x.matches?.('button'));
  if(!button)return;
  if(button.matches('[data-plan-edit],[data-match-position],[data-match-transaction],#add-plan-position,#plan-create')){
    this.editPosition=null;this.matchPosition='';this.matchTransaction='';this.addPlanOpen=false;this.showDraftPicker=false;
  }
  if(button.matches('#month-open')){
    this.editPosition=null;this.matchPosition='';this.matchTransaction='';this.addPlanOpen=false;this.showDraftPicker=false;
    this.shadowRoot.querySelectorAll('.draft-overlay,#plan-position-editor,#plan-actual-form').forEach(x=>x.hidden=true);
  }
  if(button.matches('[data-edit],[data-plan-edit],[data-edit-account],[data-proposal-edit],[data-match-position],[data-match-transaction],[data-planlink],[data-detail],#new,#add-plan-position,#plan-create,#month-open,#month-grid-open,[data-account-open],[data-plan-open],[data-tpl-account],#choose-category')){
   this.dispatchEvent(new CustomEvent('ft-dialog-request',{bubbles:true,composed:true,detail:{owner:this}}));
  }
 },true);this.month='';this.data=null;this.busy=false;this.error='';this.view='overview';this.section='planning';this.positionTab='expense';this.expanded=false;this.categoryData=null;this.planInfo=null;this.editPosition=null;this.accountMeta={};this.accountOwners=[];this.templates=[];this.showDraftPicker=false;this.showTemplateEditor=false;this.editTemplateId=null;this.planActual=null;this.matchPosition='';this.matchTransaction='';this.matchAmount='';this.addPlanOpen=false;this.addPlanMode='manual';}

 abortTransient(redraw=true){
  this._annualSequence=(this._annualSequence||0)+1;
  if(!redraw||this._pendingDevelopmentMonth){this._pendingDevelopmentMonth=null;this._refreshSequence=(this._refreshSequence||0)+1;this.busy=false;}
  this.shadowRoot.querySelectorAll('dialog.ft-interest[open],dialog.owner-dialog[open]').forEach(d=>d.close());
  this.editPosition=null;this.matchPosition='';this.matchTransaction='';this.showDraftPicker=false;this.addPlanOpen=false;
  this.shadowRoot.querySelectorAll('.ft-month-overlay,.match-overlay').forEach(x=>{x.hidden=true;});
  if(!redraw)this.interestRequest=(this.interestRequest||0)+1;
  if(redraw&&this.data)this.render();
 }
 set hass(h){this._hass=h;if(h&&!this.managedByTracker&&!this.started){this.started=true;this.refresh();}}
 connectedCallback(){if(!this.managedByTracker)this.render();}
 esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
 money(c){return c==null?'—':(this._euros??=new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'})).format(Number(c)/100);}
 short(c){return (this._whole??=new Intl.NumberFormat('de-DE',{maximumFractionDigits:0})).format(Number(c||0)/100);}
 label(m){const [y,n]=m.split('-');return (this._monthLabel??=new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric'})).format(new Date(+y,+n-1,1));}
 status(s){return ({confirmed:'Historisch erfasst',unverified:'Noch ungeprüft',planned:'Planung',draft:'Entwurf',released:'Freigegeben',closed:'Abgeschlossen',imported:'Übernommen'})[s]||s;}
 // Calendar arithmetic uses month indices, independent of DST and month length.
 monthIndex(month){return Number(month.slice(0,4))*12+Number(month.slice(5,7))-1;}
 shiftMonth(month,delta){const n=this.monthIndex(month)+delta;return String(Math.floor(n/12)).padStart(4,'0')+'-'+String((n%12+12)%12+1).padStart(2,'0');}
 shiftDevelopmentSelection(from,to){
  const delta=this.monthIndex(to)-this.monthIndex(from);
  if(!this.trendMonths)this.resetTrendMonths();
  let shift=delta;
  const months=[...this.trendMonths].sort();
  let shifted=months.map(m=>this.shiftMonth(m,shift));
  // Preserve the sparse selection pattern and count. If the header month
  // would be missing, translate the entire selection to its nearest edge.
  // A deliberately cleared selection stays empty; manual filtering is unchanged.
  if(delta&&shifted.length&&!shifted.includes(to)){
   const first=this.monthIndex(shifted[0]),last=this.monthIndex(shifted.at(-1)),target=this.monthIndex(to);
   const left=target-first,right=target-last;
   const correction=Math.abs(left)<Math.abs(right)?left:Math.abs(right)<Math.abs(left)?right:delta>0?right:left;
   shift+=correction;
   shifted=months.map(m=>this.shiftMonth(m,shift));
   this.balanceInspectMonth=to;
  }else if(this.balanceInspectMonth)this.balanceInspectMonth=this.shiftMonth(this.balanceInspectMonth,shift);
  this.trendMonths=new Set(shifted);
  this.trendYear=Number(to.slice(0,4));
  // Keep the account-series filters and chart page, not just the open cards.
  this.accountTrendAnchor=to;
 }
 trendPageLimits(){
  const pages=[0,3,this.trendPage??2,...[...(this.trendMonths||[])].map(m=>Number(m.slice(0,4))-this.trendYear+2)];
  return [Math.min(...pages),Math.max(...pages)];
 }
 changeHeaderMonth(step){
  if(this.section==='annual'){
   const target=this.shiftMonth(this.month,step);
   if(/^\d{4}-(0[1-9]|1[0-2])$/.test(target)){this.month=target;return this.refresh();}
   return;
  }
  if(this.section==='development'&&this.data?.month){
   // The pending target is separate from the visible month and its dataset.
   const target=this.shiftMonth(this._pendingDevelopmentMonth||this.month,step);
   if(/^\d{4}-(0[1-9]|1[0-2])$/.test(target))return this.refresh({developmentTarget:target});
   return;
  }
  const months=this.trend(),idx=months.findIndex(x=>x.period===this.month);
  if(idx>=0&&months[idx+step]){this.month=months[idx+step].period;return this.refresh();}
 }
 markDevelopmentLoading(target){
  const button=this.shadowRoot.getElementById('month-open');
  if(button){
   button.setAttribute('aria-busy','true');
   button.title='Lade '+this.label(target)+' · bisherige Daten: '+this.label(this.month);
   button.setAttribute('aria-label',button.title);
   const icon=button.querySelector('span');if(icon)icon.textContent='…';
  }
 }
 captureDevelopmentScroll(){
  const scrollers=[];
  // HA may scroll the page or a parent inside one or more shadow roots.
  let node=this;
  while(node){
   if(typeof node.scrollTop==='number'&&node.scrollHeight>node.clientHeight+1)scrollers.push([node,node.scrollTop]);
   node=node.parentNode||node.getRootNode?.()?.host;
  }
  const main=this.shadowRoot.querySelector('main.wrap');
  return {scrollers,pageY:window.scrollY,mainTop:main?.scrollTop||0,focus:['prev','next'].includes(this.shadowRoot.activeElement?.id)?this.shadowRoot.activeElement.id:null};
 }
 renderDevelopmentInPlace(seq){
  const snapshot=this.captureDevelopmentScroll();
  this.render();
  const restore=()=>{
   if(seq!==this._refreshSequence||this.section!=='development')return;
   const main=this.shadowRoot.querySelector('main.wrap');
   if(main&&snapshot.mainTop)main.scrollTop=snapshot.mainTop;
   for(const [el,top] of snapshot.scrollers)el.scrollTop=top;
   if(window.scrollY!==snapshot.pageY)window.scrollTo({top:snapshot.pageY,behavior:'instant'});
  };
  if(snapshot.focus)this.shadowRoot.getElementById(snapshot.focus)?.focus({preventScroll:true});
  restore();
  // The unified panel reinserts the sticky header/subnavigation via MutationObserver.
  queueMicrotask(restore);
 }
 async refresh({developmentTarget}={}){
  if(!this._hass)return;
  const section=this.section;
  if(window.FTFilters?.load){
    await window.FTFilters.load(this);
    if(section!==this.section)return;
    if(section==='interest'&&!this.interestYear)this.interestYear=window.FTFilters.selection(this).year;
  }
  if(section==='annual'||(section==='development'&&!developmentTarget))window.FTFilters?.restoreMonths(this);
  if(section==='annual')return this.refreshAnnual();
  if(section==='interest'){
   this._pendingDevelopmentMonth=null;
   this._refreshSequence=(this._refreshSequence||0)+1;
   this.month=this.month||new Date().toLocaleDateString('sv-SE').slice(0,7);
   return window.FTInterest.loadReport(this);
  }
  const preserve=section==='development'&&!!developmentTarget&&!!this.data?.month;
  const seq=this._refreshSequence=(this._refreshSequence||0)+1;
  const month=preserve?developmentTarget:(this.month||new Date().toLocaleDateString('sv-SE').slice(0,7));
  const current=()=>seq===this._refreshSequence&&this.section===section&&(preserve?this._pendingDevelopmentMonth===month:this.month===month);
  this.busy=true;this.error='';
  if(preserve){
   this._pendingDevelopmentMonth=month;
   this.markDevelopmentLoading(month);
  }else{
   this._pendingDevelopmentMonth=null;
   this.month=month;
   this.expandedPositionGroups?.clear();this.unmappedOpen=false;this.expanded=false;this.devOpen=new Set();
   // Editable views must never expose previous-month state under a new header.
   this.data=null;this.planInfo=null;this.categoryData=null;this.planActual=null;this.ownerOverview=null;this.ownerError='';
   this.editPosition=null;this.addPlanOpen=false;this.showDraftPicker=false;
   this.render();
  }
  try{
   // The charts already contain their accounts, periods and balances. Avoid
   // loading editing, debit and booking data for this read-only view.
   if(section==='development'){
    const data=await this._hass.callWS({type:'finance_tracker/planning_v3',month});
    if(!current())return;
    if(data.month!==month)throw Error('Monatsdaten stimmen nicht mit der Auswahl überein');
    if(preserve){this.shiftDevelopmentSelection(this.month,month);this.month=month;}
    this.data=data;
    return;
   }
   const editing=section==='planning',owners=section==='owners';
   // Only the explicit plan record authorizes draft/release controls.
   const loadError=error=>({_loadError:error?.message||String(error)});
   const [data,info,overview,meta,templates]=await Promise.all([
    window.FTReadPlanning?.(this._hass,month,editing?'month':'periods')??this._hass.callWS({type:'finance_tracker/planning_v3',month}),
    owners?null:this._hass.callWS({type:'finance_tracker/plan_edit',op:'info',data:{month}}),
    this._hass.callWS({type:'finance_tracker/v2',op:'overview',data:{month}}).catch(loadError),
    this._hass.callWS({type:'finance_tracker/account_meta',op:'list',data:{}}).catch(loadError),
    editing?this._hass.callWS({type:'finance_tracker/templates',op:'list',data:{}}).catch(()=>({templates:[]})):null
   ]);
   if(!current())return;
   if(data.month!==month||(!owners&&info?.month!==month)||(overview.month&&overview.month!==month))
    throw Error('Monatsdaten stimmen nicht mit der Auswahl überein');
   const state=['draft','released'].includes(info?.status)?info.status:'none';
   const [categories,actual]=state==='none'?[]:await Promise.all([
    editing?this._hass.callWS({type:'finance_tracker/category_summary',month}).catch(()=>null):null,
    this._hass.callWS({type:'finance_tracker/plan_actual',op:'list',data:{month}}).catch(()=>null)
   ]);
   if(!current())return;
   if(actual?.month&&actual.month!==month)throw Error('Plan-Ist-Daten gehören zu einem anderen Monat');
   this.planInfo=info?{...info,status:state}:null;
   this.data=state==='none'?{...data,rows:[],balances:[],totals_cents:{}}:data;
   this.templates=templates?.templates||[];
   this.filterOverview=overview;this.templateCategories=overview.categories||[];
   if(owners){this.ownerOverview=overview;this.ownerError=overview._loadError||meta._loadError||'';}
   this.accountMeta=Object.fromEntries((meta.accounts||[]).map(x=>[x.account_id,x]));
   this.accountOwners=meta.owners||[];this.accountMetaError=meta._loadError||'';
   this.categoryData=categories||null;this.planActual=actual||null;
   // For archived accounts the plan editor has no entry. Use the overview
   // already loaded for category names instead of fetching all account trends.
   if(section==='actual')this.data.account_trends={accounts:overview.accounts||[]};
  }catch(e){
   if(current()){
    this.error=preserve?'Monatswechsel fehlgeschlagen: '+(e.message||String(e)):(e.message||String(e));
    if(!preserve){this.data=null;this.planInfo=null;}
   }
  }finally{
   if(current()){
    this._pendingDevelopmentMonth=null;this.busy=false;
    if(preserve)this.renderDevelopmentInPlace(seq);else this.render();
   }
  }
 }


 ownerGroups(){
  const accounts=(this.ownerOverview?.accounts||[]).filter(a=>window.FTFilters?.matches(this,{account_id:a.id},false)!==false), tx=this.ownerOverview?.account_transactions||this.ownerOverview?.transactions||[];
  const groups=new Map();
  for(const a of accounts){const m=this.accountMeta?.[a.id]||{},owner=m.owner||'Nicht zugeordnet';if(!groups.has(owner))groups.set(owner,[]);groups.get(owner).push({id:a.id,name:m.display_name||a.name,bank:m.bank||'',income:0,expense:0});}
  const byId=new Map([...groups.values()].flat().map(a=>[a.id,a]));
  for(const t of tx){if(window.FTFilters?.matches(this,t)===false)continue;const a=byId.get(t.account_id);if(!a)continue;if(t.kind==='income')a.income+=Number(t.amount_cents||0);if(t.kind==='expense')a.expense-=Number(t.amount_cents||0);}
  return [...groups].map(([owner,accounts])=>({owner,accounts:accounts.sort((a,b)=>(a.bank+' '+a.name).localeCompare(b.bank+' '+b.name,'de')),income:accounts.reduce((v,a)=>v+a.income,0),expense:accounts.reduce((v,a)=>v+a.expense,0)})).sort((a,b)=>a.owner.localeCompare(b.owner,'de'));
 }
 ownerSelection(groups){
  const names=groups.map(g=>g.owner), key='finance_tracker.owner_selection.'+(this._hass?.user?.id||'local');
  if(this.ownerSelectionKey!==key){this.ownerSelectionKey=key;try{const saved=JSON.parse(localStorage.getItem(key)||'[]');this.ownerSelected=Array.isArray(saved)?saved:[];}catch(_){this.ownerSelected=[];}}
  this.ownerSelected=[...new Set((this.ownerSelected||[]).filter(n=>names.includes(n)))].slice(0,3);
  for(const name of names)if(this.ownerSelected.length<3&&!this.ownerSelected.includes(name))this.ownerSelected.push(name);
  return this.ownerSelected;
 }
 swapOwner(name,slot){
  const groups=this.ownerGroups(), selected=this.ownerSelection(groups);if(!groups.some(g=>g.owner===name)||selected.includes(name)||slot<0||slot>=selected.length)return;
  selected[slot]=name;try{localStorage.setItem(this.ownerSelectionKey,JSON.stringify(selected));}catch(_){}this.ownerPending=null;this.render();
 }
 ownerTransfers(selected){
  const accounts=this.ownerOverview?.accounts||[], ownerById=new Map(accounts.map(a=>[a.id,this.accountMeta?.[a.id]?.owner||'Nicht zugeordnet'])), pairs=new Map();
  for(const t of this.ownerOverview?.account_transactions||[]){if(t.kind!=='transfer')continue;const key=t.transfer_id;if(!key){pairs.set(Symbol(),[t]);continue;}if(!pairs.has(key))pairs.set(key,[]);pairs.get(key).push(t);}
  const edges=new Map();let incomplete=0;
  for(const pair of pairs.values()){
   if(pair.length!==2){incomplete++;continue;}const out=pair.find(t=>Number(t.amount_cents)<0),inc=pair.find(t=>Number(t.amount_cents)>0);
   if(!out||!inc||Number(out.amount_cents)+Number(inc.amount_cents)!==0||!ownerById.has(out.account_id)||!ownerById.has(inc.account_id)){incomplete++;continue;}
   if(window.FTFilters?.matches(this,{...out,to_id:inc.account_id})===false)continue;
   const from=ownerById.get(out.account_id),to=ownerById.get(inc.account_id),amount=-Number(out.amount_cents),fromSlot=selected.indexOf(from),toSlot=selected.indexOf(to);
   if(from===to)continue;
   if(fromSlot<0&&toSlot<0)continue;
   const key=JSON.stringify([from,to]);if(!edges.has(key))edges.set(key,{from,to,amount:0,fromSlot,toSlot,count:0,transactions:[]});const e=edges.get(key);e.amount+=amount;e.count++;e.transactions.push({booked:out.booked||inc.booked||'',description:out.description||inc.description||'',fromAccount:out.account_id,toAccount:inc.account_id,amount});
  }
  return {edges:[...edges.values()].sort((a,b)=>a.from.localeCompare(b.from,'de')||a.to.localeCompare(b.to,'de')),incomplete};
 }
 ownerTransferVisual(selected){
  const {edges,incomplete}=this.ownerTransfers(selected),inside=edges.filter(e=>e.fromSlot>=0&&e.toSlot>=0),external=edges.filter(e=>e.fromSlot<0||e.toSlot<0);
  this.ownerFlowDetails=[];const addDetail=(description,items)=>{const index=this.ownerFlowDetails.length;this.ownerFlowDetails.push({description,items});return index;};
  const groups=this.ownerGroups(),visible=selected.map(n=>groups.find(g=>g.owner===n)),barMax=Math.max(1,...visible.filter(Boolean).flatMap(g=>[g.income,g.expense])),occupied=visible.filter(Boolean).flatMap(g=>[g.income,g.expense].map(v=>182-Math.max(1,Math.max(0,v)/barMax*150)-11)),used=[];
  const max=Math.max(1,...edges.map(e=>e.amount)),thick=e=>2+Math.min(1,Math.sqrt(e.amount/max))*4.5,x=i=>(i+.5)*100,description=e=>`${e.from} → ${e.to}: ${this.money(e.amount)}`;
  const line=inside.map((e,i)=>{const a=x(e.fromSlot),b=x(e.toSlot),dir=b>a?1:-1,desired=20+(i+.5)*138/Math.max(1,inside.length),candidates=Array.from({length:29},(_,n)=>18+n*5).sort((a,b)=>{const score=v=>occupied.reduce((s,p)=>s+(Math.abs(v-10-p)<12?80:0),0)+used.reduce((s,p)=>s+(Math.abs(v-p)<20?100:0),0)+Math.abs(v-desired)*.1;return score(a)-score(b);}),y=candidates[0],w=thick(e),head=Math.max(7,w*1.9),tip=b-dir*11,base=tip-dir*head,mid=(a+tip)/2,label=this.money(e.amount),lw=Math.min(80,Math.max(38,label.length*5.7)),detail=addDetail(description(e),e.transactions);used.push(y);return `<g class="owner-flow" aria-label="${this.esc(description(e))}"><title>${this.esc(description(e))}</title><line x1="${a+dir*11}" y1="${y}" x2="${base}" y2="${y}" stroke-width="${w}"/><polygon points="${tip},${y} ${base},${y-head*.58} ${base},${y+head*.58}"/><g class="owner-flow-hit" data-owner-flow="${detail}" role="button" tabindex="0" aria-label="${this.esc(description(e))} – Buchungsdetails öffnen"><rect x="${mid-lw/2}" y="${y-20}" width="${lw}" height="20" rx="5"/><text x="${mid}" y="${y-5}" text-anchor="middle">${this.esc(label)}</text></g></g>`;}).join('');
  const svg=inside.length?`<svg class="owner-flow-overlay" viewBox="0 0 300 182" preserveAspectRatio="none" role="group" aria-label="Umbuchungen zwischen dargestellten Kontoinhabern">${line}</svg>`:'';
  const outside=selected.map((name,slot)=>{const values=['in','out'].map(direction=>{const es=external.filter(e=>direction==='in'?e.toSlot===slot:e.fromSlot===slot);if(!es.length)return '';const total=es.reduce((v,e)=>v+e.amount,0),w=thick({amount:total}),head=Math.max(6,w*1.8),up=direction==='in',tip=up?5:21,base=up?5+head:21-head,label=es.map(description).join(' · '),detail=addDetail(label,es.flatMap(e=>e.transactions));return `<button type="button" class="owner-external-flow" data-owner-flow="${detail}" aria-label="${this.esc(label)} – Buchungsdetails öffnen" title="${this.esc(label)}"><svg viewBox="0 0 24 26" aria-hidden="true"><line x1="12" y1="${up?23:3}" x2="12" y2="${base}" stroke-width="${w}"/><polygon points="12,${tip} ${12-head*.58},${base} ${12+head*.58},${base}"/></svg><span>${this.money(total)}</span></button>`;}).join('');return `<div class="owner-external-slot">${values}</div>`;}).join('');
  return {svg,outside:external.length?`<div class="owner-external-row" aria-label="Umbuchungen zu oder von anderen Kontoinhabern">${outside}</div>`:'',note:incomplete?`<p class="owner-transfer-note" role="status">${incomplete} Umbuchungspaar(e) unvollständig oder nicht eindeutig – nicht als Pfeil dargestellt.</p>`:''};
 }
 ownerChartMarkup(){
  if(this.busy)return '<section class="panel">Finanzdaten werden geladen …</section>';
  if(this.error||this.ownerError||!this.ownerOverview)return `<section class="panel" role="alert">Auswertung konnte nicht geladen werden: ${this.esc(this.error||this.ownerError||'Daten nicht verfügbar')}</section>`;
  const groups=this.ownerGroups(),selected=this.ownerSelection(groups),visible=selected.map(n=>groups.find(g=>g.owner===n)),remaining=groups.filter(g=>!selected.includes(g.owner)),max=Math.max(1,...visible.flatMap(g=>[g.income,g.expense])),flows=this.ownerTransferVisual(selected);
  return `<section class="panel owner-report"><h2>Bilanz nach Kontoinhaber</h2><p class="owner-caption">Einnahmen · Ausgaben · Umbuchungen</p>${groups.length?`<div class="owner-chart" role="group" aria-label="Einnahmen und Ausgaben je Kontoinhaber">${visible.map((g,slot)=>`<div class="owner-group" data-owner-slot="${slot}"><div class="owner-bars">${[['income','Einnahmen'],['expense','Ausgaben']].map(([k,label])=>`<button type="button" class="owner-bar-button" data-owner-index="${groups.indexOf(g)}" aria-label="${this.esc(g.owner)}: ${label} ${this.esc(this.money(g[k]))}. Konten anzeigen"><span class="owner-value">${this.money(g[k])}</span><span class="owner-bar ${k}" style="height:${Math.max(1,Math.max(0,g[k])/max*150)}px"></span></button>`).join('')}</div><button type="button" class="owner-name" data-owner-target="${slot}" aria-label="${this.esc(g.owner)} als Austauschziel auswählen">${this.esc(g.owner)}</button></div>`).join('')}${flows.svg}</div>${flows.outside}<div class="owner-legend"><span><i class="income"></i>Einnahmen</span><span><i class="expense"></i>Ausgaben</span></div>${flows.note}${remaining.length?`<div class="owner-remaining"><strong>Weitere Kontoinhaber</strong><p>Namen ins Diagramm ziehen oder erst den neuen, dann den bisherigen Inhaber antippen.</p><div class="owner-options">${remaining.map(g=>`<button type="button" class="owner-option" data-owner-source="${this.esc(g.owner)}" aria-pressed="${this.ownerPending===g.owner}"><span class="owner-handle" aria-hidden="true"></span><span>${this.esc(g.owner)}</span></button>`).join('')}</div><div class="owner-status" aria-live="polite">${this.ownerPending?`${this.esc(this.ownerPending)} ausgewählt – Inhaber im Diagramm antippen.`:''}</div></div>`:''}`:'<p class="note">Keine Konten vorhanden.</p>'}</section>`;
 }
 bindOwnerChart(){
  const root=this.shadowRoot;
  root.querySelectorAll('[data-owner-flow]').forEach(b=>{const open=()=>this.showOwnerTransferDialog(Number(b.dataset.ownerFlow));b.addEventListener('click',open);if(b.getAttribute('role')==='button')b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});});
  root.querySelectorAll('[data-owner-index]').forEach(b=>b.addEventListener('click',()=>{if(!this.ownerDragging)this.showOwnerDialog(Number(b.dataset.ownerIndex));}));
  root.querySelectorAll('[data-owner-target]').forEach(b=>b.addEventListener('click',()=>{if(this.ownerPending)this.swapOwner(this.ownerPending,Number(b.dataset.ownerTarget));}));
  root.querySelectorAll('[data-owner-source]').forEach(b=>{
   b.addEventListener('click',()=>{if(this.ownerSuppressClick){this.ownerSuppressClick=false;return;}this.ownerPending=this.ownerPending===b.dataset.ownerSource?null:b.dataset.ownerSource;this.render();});
   b.addEventListener('pointerdown',e=>{if(e.button!==0)return;const startX=e.clientX,startY=e.clientY,name=b.dataset.ownerSource;let moving=false,hover=null;try{b.setPointerCapture(e.pointerId);}catch(_){}
    const clear=()=>{root.querySelectorAll('[data-owner-slot]').forEach(x=>x.classList.remove('owner-drop'));b.classList.remove('dragging');this.ownerDragging=false;};
    const move=ev=>{if(ev.pointerId!==e.pointerId)return;if(!moving&&Math.hypot(ev.clientX-startX,ev.clientY-startY)<8)return;moving=true;this.ownerDragging=true;b.classList.add('dragging');ev.preventDefault();hover=[...root.querySelectorAll('[data-owner-slot]')].find(x=>{const r=x.getBoundingClientRect();return ev.clientX>=r.left&&ev.clientX<=r.right&&ev.clientY>=r.top&&ev.clientY<=r.bottom;})||null;root.querySelectorAll('[data-owner-slot]').forEach(x=>x.classList.toggle('owner-drop',x===hover));};
    const finish=ev=>{if(ev.pointerId!==e.pointerId)return;b.removeEventListener('pointermove',move);b.removeEventListener('pointerup',finish);b.removeEventListener('pointercancel',cancel);const slot=hover?Number(hover.dataset.ownerSlot):null;clear();if(moving){this.ownerSuppressClick=true;if(slot!==null)this.swapOwner(name,slot);setTimeout(()=>{this.ownerSuppressClick=false;},0);}};
    const cancel=ev=>{if(ev.pointerId!==e.pointerId)return;b.removeEventListener('pointermove',move);b.removeEventListener('pointerup',finish);b.removeEventListener('pointercancel',cancel);clear();};
    b.addEventListener('pointermove',move);b.addEventListener('pointerup',finish);b.addEventListener('pointercancel',cancel);
   });
  });
 }
 showOwnerTransferDialog(index){
  const detail=this.ownerFlowDetails?.[index];if(!detail)return;
  const accounts=new Map((this.ownerOverview?.accounts||[]).map(a=>[a.id,a])),account=id=>{const a=accounts.get(id),meta=this.accountMeta?.[id]||{};return [meta.bank,meta.display_name||a?.name||'Unbekanntes Konto'].filter(Boolean).join(' · ');};
  const items=detail.items.slice().sort((a,b)=>String(b.booked).localeCompare(String(a.booked))),total=items.reduce((sum,t)=>sum+t.amount,0);
  this.dispatchEvent(new CustomEvent('ft-dialog-request',{bubbles:true,composed:true,detail:{owner:this}}));
  const dialog=document.createElement('dialog');dialog.className='sim-report owner-dialog owner-transfer-dialog';
  dialog.innerHTML=`<header><div><h2>Umbuchungen</h2><p>${this.esc(this.label(this.month))} · ${this.esc(detail.description)}</p></div><button type="button" data-close aria-label="Schließen">×</button></header><div class="owner-dialog-body"><div class="owner-transfer-total"><span>${items.length} ${items.length===1?'Buchung':'Buchungen'}</span><strong>${this.money(total)}</strong></div><div class="owner-transfer-cards">${items.map(t=>`<article class="owner-transfer-card"><div><strong>${this.esc(t.description||'Umbuchung')}</strong><strong>${this.money(t.amount)}</strong></div><small>${this.esc(t.booked?window.FTDisplayDate?.(t.booked)||t.booked:'Datum nicht verfügbar')}</small><p><span>Von</span> ${this.esc(account(t.fromAccount))}</p><p><span>Nach</span> ${this.esc(account(t.toAccount))}</p></article>`).join('')}</div></div>`;
  this.shadowRoot.append(dialog);dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
 }
 showOwnerDialog(index){
  const g=this.ownerGroups()[index];if(!g)return;
  this.dispatchEvent(new CustomEvent('ft-dialog-request',{bubbles:true,composed:true,detail:{owner:this}}));
  const dialog=document.createElement('dialog');dialog.className='sim-report owner-dialog';
  dialog.innerHTML=`<header><div><h2>${this.esc(g.owner)}</h2><p>${this.esc(this.label(this.month))} · Einnahmen und Ausgaben</p></div><button type="button" data-close aria-label="Schließen">×</button></header><div class="owner-dialog-body"><p class="note">Gebuchte Werte · ohne Umbuchungen. Der Kategoriefilter gilt hier nur für die Kategorieentwicklung.</p><table><thead><tr><th>Konto</th><th>Einnahmen</th><th>Ausgaben</th></tr></thead><tbody>${g.accounts.map(a=>`<tr><td>${this.esc(a.name)}${a.bank?`<small>${this.esc(a.bank)}</small>`:''}</td><td>${this.money(a.income)}</td><td>${this.money(a.expense)}</td></tr>`).join('')}</tbody><tfoot><tr><th>Summe</th><td>${this.money(g.income)}</td><td>${this.money(g.expense)}</td></tr></tfoot></table></div>`;
  this.shadowRoot.append(dialog);dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
 }
 eligiblePeriods(){
  const chosen=this.month||new Date().toLocaleDateString('sv-SE').slice(0,7);
  const year=Number(chosen.slice(0,4));
  const result=new Map((this.data?.periods||[]).map(p=>[p.period,p]));
  for(let y=year-1;y<=year+1;y++)for(let m=1;m<=12;m++){
   const period=y+'-'+String(m).padStart(2,'0');
   if(!result.has(period))result.set(period,{period,status:'available'});
  }
  return [...result.values()].sort((a,b)=>a.period.localeCompare(b.period));
 }

 trend(){const map=new Map();for(const p of this.eligiblePeriods())map.set(p.period,{period:p.period,status:p.status,income:0,expense:0});for(const r of this.data?.timeline||[]){const x=map.get(r.period);if(x&&(r.kind==='income'||r.kind==='expense'))x[r.kind]=Number(r.amount||0);}for(const [month,interest] of Object.entries(this.data?.interest_income||{})){const item=map.get(month);if(item)item.income+=interest.adjustment_cents;}return [...map.values()];}
 devCard(id,title,body){return `<fieldset class="panel ft-card-frame ft-development-card"><legend>${this.esc(title)}</legend><div data-dev-body="${id}">${body}</div></fieldset>`;}
 developmentAccounts(){return (this.data?.account_trends?.accounts||[]).slice().sort((a,b)=>(a.owner||'').localeCompare(b.owner||'','de')||(a.bank||'').localeCompare(b.bank||'','de')||(a.name||'').localeCompare(b.name||'','de'));}
 accountColor(i){const colors=['#38a6d1','#e5a34b','#a78bfa','#34b399','#f472b6','#eab308','#818cf8','#fb923c','#67c9de','#dc9265','#c6acdf','#c4cf6b'];const prefs=this.getRootNode().host?._preferences||window.FTDesign.current,theme=window.FTDesign.themeFor(prefs),bg=prefs.profile==='custom'?theme.card:theme.card2;return window.FTDesign.readable(window.FTDesign.readable(colors[i%colors.length],bg),theme.card);}
 accountFilterActive(){return this.data?.account_filter_revision===1&&(this.developmentAccounts().some(a=>this.accountTrendHidden?.has(a.id))||this.unassignedTrendHidden===true);}
 accountIncluded(id){return id==null?!this.unassignedTrendHidden:!this.accountTrendHidden?.has(id);}
 filteredCategoryRows(){
  const data=this.data?.category_trends||[];
  if(!this.accountFilterActive())return data;
  if(!this.developmentAccounts().some(a=>this.accountIncluded(a.id))&&this.unassignedTrendHidden)return [];
  return data.map(r=>{const groups=new Map();for(const g of r.account_groups||[]){if(!this.accountIncluded(g.account_id))continue;const key=JSON.stringify([g.kind,g.id]);const old=groups.get(key)||{kind:g.kind,id:g.id,name:g.name,amount_cents:0};old.amount_cents+=Number(g.amount_cents||0);groups.set(key,old);}return {...r,groups:[...groups.values()]};});
 }
 filterCount(id){
  if(id==='months')return 'Monatsauswahl · '+(this.trendMonths?.size||0)+'/12';
  const accounts=this.developmentAccounts();return 'Kontenauswahl · '+accounts.filter(a=>this.accountIncluded(a.id)).length+'/'+accounts.length+(this.unassignedTrendHidden?' · ohne Konto: aus':'');
 }
 accountSelection(){
  this.accountTrendHidden??=new Set();
  if(this.data?.account_filter_revision!==1)return '<p class="note">Kontenfilter benötigt den aktuellen Backend-Stand. Home Assistant bitte neu starten.</p>';
  const rows=this.developmentAccounts(),groups=new Map();
  rows.forEach((a,i)=>{const owner=a.owner||'Nicht zugeordnet';if(!groups.has(owner))groups.set(owner,[]);groups.get(owner).push({a,i});});
  const chip=({a,i})=>`<button type="button" class="ft-dev-account-chip" data-account-series="${this.esc(a.id)}" aria-pressed="${this.accountIncluded(a.id)}" style="--series-color:${this.accountColor(i)}"><span class="ft-trend-dot" aria-hidden="true"></span><span>${this.esc(a.name)}${a.bank||!a.active?`<small>${this.esc([a.bank,!a.active?'Archiv':''].filter(Boolean).join(' · '))}</small>`:''}</span><ha-icon icon="${this.accountIncluded(a.id)?'mdi:check':'mdi:minus'}"></ha-icon></button>`;
  // Disclosure is independent of selection. Keep the open groups when the chips redraw.
  const expanded=this.openAccountOwners??=new Set();
  const group=([owner,items],i)=>{
    const count=items.filter(({a})=>this.accountIncluded(a.id)).length;
    const pressed=count===items.length?'true':count?'mixed':'false';
    const name=this.esc(owner),open=expanded.has(owner),id='ft-owner-accounts-'+i;
    return `<div class="ft-owner-filter">
      <div class="ft-owner-filter-head">
        <button type="button" class="ft-dev-owner" data-owner-visibility="${name}" aria-pressed="${pressed}">
          <span aria-hidden="true">${pressed==='true'?'✓':count?'−':'○'}</span>
          <span>${name}</span><small>${count}/${items.length}</small>
        </button>
        <button type="button" data-owner-expand="${name}" aria-label="Konten von ${name}" aria-controls="${id}" aria-expanded="${open}"><span class="ft-list-group-symbol" aria-hidden="true"></span></button>
      </div>
      <div class="ft-dev-account-grid" id="${id}" role="group" aria-label="Konten von ${name}" ${open?'':'hidden'}>${items.map(chip).join('')}</div>
    </div>`;
  };
  return `<div class="ft-dev-account-actions"><button type="button" data-account-select="all">Alle</button><button type="button" data-account-select="invert">Umkehren</button><button type="button" data-account-select="clear">Leeren</button></div><div class="ft-dev-account-groups">${[...groups].map(group).join('')||'<p class="note">Keine Konten vorhanden.</p>'}<button type="button" class="ft-dev-owner" data-account-unassigned aria-pressed="${!this.unassignedTrendHidden}"><span>Planpositionen ohne Konto</span><ha-icon icon="${this.unassignedTrendHidden?'mdi:minus':'mdi:check'}"></ha-icon></button></div>`;
 }
 developmentFilters(){
  // Initialize the month selection before rendering the collapsed summary.
  const monthMarkup=this.trendSelection(),annual=this.section==='annual';
  const openFilters=annual?(this.annualOpen??=new Set()):(this.devOpen??=new Set());
  const part=(id,markup,icon)=>{const open=openFilters.has(id);return `<div class="ft-dev-filter"><button type="button" class="ft-list-group-toggle" data-dev-filter="${id}" aria-expanded="${open}" aria-controls="ft-dev-filter-${id}"><span><ha-icon icon="${icon}"></ha-icon><span data-dev-count="${id}">${this.esc(this.filterCount(id))}</span></span><span class="ft-list-group-symbol" aria-hidden="true">${open?'−':'+'}</span></button><div id="ft-dev-filter-${id}" data-dev-filter-body="${id}" ${open?'':'hidden'}>${markup}</div></div>`;};
  return `<section class="panel ft-dev-filters">${part('months',monthMarkup,'mdi:calendar-month-outline')}${annual?'':part('accounts',this.accountSelection(),'mdi:wallet-outline')}</section>`;
 }
 bindDevelopmentAccounts(){
  const body=this.shadowRoot.querySelector('[data-dev-filter-body="accounts"]');if(!body)return;
  body.querySelectorAll('[data-owner-expand]').forEach(button=>button.addEventListener('click',()=>{
   const owner=button.dataset.ownerExpand,grid=button.parentElement.nextElementSibling;
   const open=grid.hidden;
   if(open)this.openAccountOwners.add(owner);else this.openAccountOwners.delete(owner);
   grid.hidden=!open;
   button.setAttribute('aria-expanded',String(open));
  }));
  body.querySelectorAll('[data-account-series],[data-owner-visibility],[data-account-select],[data-account-unassigned]').forEach(button=>button.addEventListener('click',()=>{
   const ids=this.developmentAccounts(),hidden=this.accountTrendHidden??=new Set();
   if(button.hasAttribute('data-account-series')){const id=button.dataset.accountSeries;if(hidden.has(id))hidden.delete(id);else hidden.add(id);if(!this.unassignedTrendExplicit)this.unassignedTrendHidden=ids.some(a=>hidden.has(a.id));}
   else if(button.hasAttribute('data-owner-visibility')){const group=ids.filter(a=>(a.owner||'Nicht zugeordnet')===button.dataset.ownerVisibility),all=group.every(a=>this.accountIncluded(a.id));for(const a of group){if(all)hidden.add(a.id);else hidden.delete(a.id);}if(!this.unassignedTrendExplicit)this.unassignedTrendHidden=ids.some(a=>hidden.has(a.id));}
   else if(button.hasAttribute('data-account-unassigned')){this.unassignedTrendExplicit=true;this.unassignedTrendHidden=!this.unassignedTrendHidden;}
   else {const op=button.dataset.accountSelect;for(const a of ids){if(op==='clear'||(op==='invert'&&!hidden.has(a.id)))hidden.add(a.id);else hidden.delete(a.id);}this.unassignedTrendHidden=op==='clear'||(op==='invert'&&!this.unassignedTrendHidden);this.unassignedTrendExplicit=op==='invert';}
   const attr=['data-account-series','data-owner-visibility','data-account-select','data-account-unassigned'].find(k=>button.hasAttribute(k)),value=button.getAttribute(attr);
   window.FTFilters?.saveAccounts(this);body.innerHTML=this.accountSelection();this.bindDevelopmentAccounts();
   const count=this.shadowRoot.querySelector('[data-dev-count="accounts"]');if(count)count.textContent=this.filterCount('accounts');
   this.redrawDevelopmentCharts();
   [...body.querySelectorAll('['+attr+']')].find(el=>el.getAttribute(attr)===value)?.focus({preventScroll:true});
  }));
 }
 redrawDevelopmentCharts(){
  for(const [id,markup,bind] of [['categories',()=>this.categoryTrend(),()=>this.bindCategoryTrend()],['monthly',()=>this.monthlyBalanceMarkup(),()=>this.bindBalanceControls()],['accounts',()=>this.accountTrendMarkup(),()=>this.bindAccountTrend()]]){const body=this.shadowRoot.querySelector(`[data-dev-body="${id}"]`);if(body){body.innerHTML=markup();bind();}}
  this._refreshGroups?.();
 }
 resultRow(result,filtered=false){
  if(!result||result.source==='none')return null;
  const parts=(result.parts||[]).filter(p=>!filtered||this.accountIncluded(p.account_id));
  const row={period:result.period,source:result.source,income:0,expense:0,net:0,missing:0};
  for(const p of parts){row.income+=Number(p.income||0);row.expense+=Number(p.expense||0);if(p.net==null)row.missing++;else row.net+=Number(p.net);}
  if(row.missing||(!parts.length&&result.source==='closing'))row.net=null;
  row.adjustment=row.net==null?null:row.net-row.income-row.expense;
  return row;
 }
 balanceNet(row){return row?(Object.hasOwn(row,'net')?row.net:Number(row.income||0)+Number(row.expense||0)):null;}
 balanceRows(){
  const rows=new Map();
  if(this.data?.balance_revision===1){
   const filtered=this.accountFilterActive();
   if(filtered&&!this.developmentAccounts().some(a=>this.accountIncluded(a.id))&&this.unassignedTrendHidden)return rows;
   for(const result of this.data.balance_results||[]){const row=this.resultRow(result,filtered);if(row)rows.set(row.period,row);}return rows;
  }
  if(this.accountFilterActive()){
   if(!this.developmentAccounts().some(a=>this.accountIncluded(a.id))&&this.unassignedTrendHidden)return rows;
   for(const r of this.filteredCategoryRows()){const row={period:r.period,source:r.source,income:0,expense:0};for(const g of r.groups){if(g.kind==='income')row.income+=g.amount_cents;else if(g.kind==='expense')row.expense-=g.amount_cents;}if(r.source!=='closing')for(const [id,v] of Object.entries(this.data?.interest_income?.[r.period]?.accounts||{})){if(this.accountIncluded(id||null))row.income+=Number(v.adjustment_cents||0);}rows.set(r.period,row);}return rows;
  }
  for(const item of this.data?.timeline||[]){if(!['income','expense'].includes(item.kind))continue;const row=rows.get(item.period)||{period:item.period,income:0,expense:0,source:'plan'};row[item.kind]=Number(item.amount||0);rows.set(item.period,row);}
  for(const [month,interest] of Object.entries(this.data?.interest_income||{})){const row=rows.get(month);if(row)row.income+=Number(interest.adjustment_cents||0);}
  for(const item of this.data?.historical_months||[]){if(item.source==='closing')rows.set(item.period,{...item,income:Number(item.income||0),expense:Number(item.expense||0)});else if(!rows.has(item.period))rows.set(item.period,{...item,source:'plan'});}
  return rows;
 }
 balanceSigned(c){
  return c==null?'—':(Number(c)/100).toLocaleString('de-DE',{style:'currency',currency:'EUR',signDisplay:'exceptZero'});
 }
 balanceSelection(){
  const months=[...(this.trendMonths||[])].sort(),rows=this.balanceRows(),available=months.filter(m=>this.balanceNet(rows.get(m))!=null);
  const totals=available.reduce((sum,m)=>{const r=rows.get(m);sum.income+=Number(r.income||0);sum.expense+=Number(r.expense||0);sum.net+=this.balanceNet(r);return sum;},{income:0,expense:0,net:0});
  totals.adjustment=totals.net-totals.income-totals.expense;
  return {months,rows,available,totals,closed:available.filter(m=>rows.get(m).source==='closing').length};
 }
 balanceAccountTotals(){
  const totals=new Map(),invalid=new Set();
  for(const a of this.data?.account_trends?.accounts||[]){
   if(this.accountFilterActive()&&!this.accountIncluded(a.id))continue;
   const seen=new Set();
   for(const p of a.points||[]){
    const m=p.period,v=p.balance_cents;
    if(seen.has(m)||v==null||!Number.isSafeInteger(Number(v))){invalid.add(m);continue;}
    seen.add(m);
    const total=totals.get(m)||{value:0,count:0,closed:0,booked:0,calculated:0};
    total.value+=Number(v);total.count++;
    if(p.source==='Abschluss')total.closed++;else if(p.source==='Buchungsstand')total.booked++;else total.calculated++;
    totals.set(m,total);
   }
  }
  for(const m of invalid)totals.delete(m);
  if(!this.accountFilterActive())for(const [m,f] of Object.entries(this.data?.stock_forecast||{})){if(Number.isSafeInteger(f.value))totals.set(m,{...f,forecast:true,actual:totals.get(m)?.value});}
  if(this.accountFilterActive())for(const [m,parts] of Object.entries(this.data?.stock_forecast_by_account||{})){
   const entries=Object.entries(parts).filter(([id])=>this.accountIncluded(id));
   if(!entries.some(([,v])=>!v.closed))continue;
   const aggregate={value:0,count:0,income:0,expense:0,posted:0,transfers:0,interest_adjustment:0,forecast:true,actual:totals.get(m)?.value,interest_failed:false};
   for(const [,v] of entries){for(const k of ['value','count','income','expense','posted','transfers','interest_adjustment'])aggregate[k]+=Number(v[k]||0);aggregate.interest_failed||=!!v.interest_failed;}
   for(const a of this.developmentAccounts()){if(!this.accountIncluded(a.id)||Object.hasOwn(parts,a.id))continue;const point=(a.points||[]).find(p=>p.period===m);if(point&&point.balance_cents!=null&&Number.isSafeInteger(Number(point.balance_cents))){aggregate.value+=Number(point.balance_cents);aggregate.count++;}}
   totals.set(m,aggregate);
  }
  return totals;
 }
 balanceAccountSource(total){
  if(!total)return 'Kein Kontostand verfügbar';
  if(total.forecast)return 'Forecast Monatsende'+(total.interest_failed?' · Zinsen nicht verfügbar':'');
  if(total.closed===total.count)return 'Abschluss';
  if(total.booked)return 'Stand heute';
  if(total.closed)return 'Abschluss / berechnet';
  return 'Berechnet';
 }
 balanceMonthDetail(m,rows,accountTotals=this.balanceAccountTotals()){
  const row=rows.get(m),account=accountTotals.get(m);
  if(!row&&!account)return '<p class="note">Keine Daten für den ausgewählten Monat.</p>';
  const income=row?Number(row.income||0):null,expense=row?Number(row.expense||0):null;
  const diff=row?.source==='closing'&&this.data?.balance_revision!==1?(this.accountFilterActive()?Object.entries(this.data?.closing_differences_by_account?.[m]||{}).filter(([id])=>this.accountIncluded(id)).reduce((sum,[,v])=>sum+v,0):this.data?.closing_differences?.[m]):null;
  return `<div class="ft-balance-detail-head"><strong>${this.esc(this.label(m))}</strong><span>${row?(row.source==='closing'?(this.data?.balance_revision===1?'Bestandsänderung aus Abschluss':'Ist aus Abschluss'):'Plan'):'Keine Monatsbilanz'}</span></div><div class="ft-balance-month-values">${[['Einnahmen',income,'income'],['Ausgaben',expense,'expense'],['Bilanz',this.balanceNet(row),'net']].map(([label,v,k])=>`<div><span>${label}</span><strong style="color:var(--balance-plot-${k==='net'&&v!==null&&v!==0?(v>0?'up':'down'):k})">${this.balanceSigned(v)}</strong></div>`).join('')}</div><div class="ft-balance-account-detail"><span>Gesamtkontostand<small>${this.balanceAccountSource(account)}${account?' · '+account.count+' '+(account.count===1?'Konto':'Konten'):''}</small></span><strong>${this.money(account?.value??null)}</strong></div>${account?.forecast?`<p class="note">${account.actual!=null?'Stand heute: '+this.money(account.actual)+' · ':''}Offene Einnahmen ${this.balanceSigned(account.income)} · offene Ausgaben ${this.balanceSigned(account.expense)} · terminierte Buchungen ${this.balanceSigned(account.posted)} · Zinskorrektur ${this.balanceSigned(account.interest_adjustment)}${account.transfers?' · geplante Umbuchungen '+this.balanceSigned(account.transfers):''}</p>`:''}${this.data?.balance_revision===1&&row?.source==='closing'?`<p class="note ft-balance-difference">${row.net==null?'Bestandsänderung nicht verfügbar: bestätigter Anfangs- oder Endbestand fehlt.':'Bestandsabweichung zu Buchungsbilanz: '+this.balanceSigned(row.adjustment)}</p>`:''}${diff!=null?`<p class="note ft-balance-difference">Kontendifferenz (separat): ${this.balanceSigned(diff)}</p>`:''}`;
 }
 balanceScale(values){
  const low=Math.min(0,...values),high=Math.max(0,...values),span=Math.max(10000,high-low),power=10**Math.floor(Math.log10(span/5)),step=Math.max(100,[1,2,2.5,5,10].map(v=>v*power).find(v=>v>=span/5)||10*power),lo=Math.floor(low/step)*step,hi=Math.max(lo+step,Math.ceil(high/step)*step);
  return {lo,hi,step,ticks:Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>lo+i*step)};
 }
 // Independent linear axes with rounded limits. Keep zero included on the stock axis.
 // Pick a compact symmetric monthly domain, then consider modest expansion to separate the series.
 balanceAxisDomains(flowValues,stockValues,overlaps){
  const domain=(lo,hi,step)=>({lo,hi,step,ticks:Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>lo+i*step)});
  const steps=reference=>{
   const exp=Math.floor(Math.log10(Math.max(100,reference)));
   return [...new Set([exp-1,exp,exp+1].flatMap(e=>[1,2,2.5,5].map(m=>Math.round(m*10**e))).filter(v=>v>=100))].sort((a,b)=>a-b);
  };
  const maxFlow=Math.max(5000,...flowValues.map(Math.abs)),flowCandidates=steps(maxFlow/2).flatMap(step=>[2,3].map(n=>domain(-n*step,n*step,step))).filter(d=>d.hi>=maxFlow*1.05).sort((a,b)=>a.hi-b.hi||a.ticks.length-b.ticks.length);
  const flowBase=flowCandidates[0],flowOptions=flowCandidates.filter(d=>d.hi<=flowBase.hi*2);
  const stockBase=this.balanceScale(stockValues),stockMin=Math.min(0,...stockValues),stockMax=Math.max(0,...stockValues);
  const span=d=>d.hi-d.lo;
  const stockCandidates=steps(Math.max(10000,stockMax-stockMin)/4).map(step=>domain(Math.floor(stockMin/step)*step,Math.max(Math.floor(stockMin/step)*step+step,Math.ceil(stockMax/step)*step),step)).filter(d=>d.ticks.length>=4&&d.ticks.length<=7&&d.lo<=stockMin&&d.hi>=stockMax);
  stockCandidates.push(stockBase);
  stockCandidates.sort((a,b)=>span(a)-span(b)||Math.abs(a.ticks.length-5)-Math.abs(b.ticks.length-5));
  const stockCompact=stockCandidates[0],stockOptions=stockCandidates.filter(d=>span(d)<=span(stockCompact)*1.25);
  // All visible/hidden series retain these same domains. Only comparable months
  // with both stock and flow data affect the collision assessment.
  if(!overlaps.length)return {primary:flowBase,secondary:stockBase};
  let best=null;
  for(const primary of flowOptions)for(const secondary of stockOptions){
   const monthly=v=>(v-primary.lo)/span(primary),stock=v=>(v-secondary.lo)/span(secondary);
   const costs=overlaps.map(o=>{
    const lo=monthly(Math.min(0,o.income,o.expense)),hi=monthly(Math.max(0,o.income,o.expense));
    if(hi-lo<.001)return 0;
    const a=stock(o.stockMin),b=stock(o.stockMax);
    const clearance=a>hi?a-hi:b<lo?lo-b:-Math.min(hi-a,b-lo);
    return Math.max(0,.045-clearance);
   });
   // Prefer separation, but do not flatten the monthly series or create excessive empty space.
   const penalty=Math.max(0,...costs)+costs.reduce((sum,c)=>sum+c,0)/costs.length;
   const expansion=.055*(primary.hi/flowBase.hi-1)+.055*(span(secondary)/span(stockCompact)-1);
   const score=penalty+expansion;
   if(!best||score<best.score-1e-9)best={primary,secondary,score};
  }
  return {primary:best.primary,secondary:best.secondary};
 }
 // Independent magnitude scale, with a readable minimum size for the vertical label.
 // The label is compact on the plot; the selected-month detail retains exact cents.
 balanceArrowLabel(c){
  if(c===0)return '0';
  const euro=c/100,abs=Math.abs(euro),format=(v,d)=>v.toLocaleString('de-DE',{minimumFractionDigits:0,maximumFractionDigits:d,signDisplay:'always'});
  if(abs>=1e9)return format(euro/1e9,2)+' Mrd.';
  if(abs>=1e6)return format(euro/1e6,2)+' Mio.';
  if(abs>=100000)return format(euro/1000,1)+' T€';
  return format(euro,abs>=1000?0:2);
 }
 balanceArrowMetrics(values,slot){
  const max=Math.max(1,...values.map(Math.abs)),labels=values.filter(v=>v!==0).map(v=>this.balanceArrowLabel(v));
  const minLength=Math.max(36,...labels.map(label=>label.length*6.4+19)),maxLength=minLength+27;
  const maxWidth=Math.min(34,slot*.80),minWidth=Math.min(maxWidth,15);
  return value=>{
   const ratio=Math.abs(value)/max;
   return {length:value===0?0:minLength+(maxLength-minLength)*ratio,width:minWidth+(maxWidth-minWidth)*ratio,opacity:.43+.52*ratio,label:this.balanceArrowLabel(value)};
  };
 }
 // One four-digit year per contiguous year group, with outward arrows at each
 // actual group boundary. Narrow one-month groups get a separate arrow row.
 balanceYearAxis(months,left,slot,axisY,ink){
  const groups=[];
  months.forEach((m,i)=>{
   const year=m.slice(0,4),last=groups.at(-1);
   if(last?.year===year)last.end=i+1;else groups.push({year,start:i,end:i+1});
  });
  if(groups.length<2)return {markup:'',extra:7};
  const narrow=groups.some(g=>(g.end-g.start)*slot<42),yearY=axisY+(narrow?23:14),arrowY=axisY+(narrow?8:10);
  const items=groups.map((g,i)=>{
   const lo=left+g.start*slot,hi=left+g.end*slot,width=hi-lo;
   const edgeInset=narrow?Math.min(width/2,26):Math.min(width-14,26);
   const cx=i===0?hi-edgeInset:i===groups.length-1?lo+edgeInset:(lo+hi)/2;
   return {...g,lo,hi,width,cx};
  });
  const labels=items.map(g=>`<text class="ft-balance-year-label" data-balance-year="${this.esc(g.year)}" x="${g.cx}" y="${yearY}" text-anchor="middle" style="font-size:10.5px;font-weight:600"${g.width<26?` textLength="${g.width-2}" lengthAdjust="spacingAndGlyphs"`:''}>${this.esc(g.year)}</text>`).join('');
  const arrows=items.slice(1).map((g,i)=>{
   const prev=items[i],boundary=g.lo,fromL=boundary-2,fromR=boundary+2;
   const toL=narrow?boundary-Math.min(11,prev.width*.36):prev.cx+14;
   const toR=narrow?boundary+Math.min(11,g.width*.36):g.cx-14;
   const path=(from,to)=>{const head=to<from?3:-3;return `M${from} ${arrowY} H${to} M${to+head} ${arrowY-2.5} L${to} ${arrowY} L${to+head} ${arrowY+2.5}`;};
   return `<g class="ft-balance-year-boundary" data-balance-year-boundary="${this.esc(prev.year+'-'+g.year)}" stroke="${ink}" stroke-opacity=".72" stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M${boundary} ${arrowY-3.5} V${arrowY+3.5}"/><path d="${path(fromL,toL)}"/><path d="${path(fromR,toR)}"/></g>`;
  }).join('');
  return {markup:`<g class="ft-balance-year-axis" pointer-events="none">${arrows}${labels}</g>`,extra:narrow?31:22};
 }
 monthlyBalanceMarkup(){
  const {months,rows,available,totals,closed}=this.balanceSelection(),accountTotals=this.balanceAccountTotals(),accountMonths=months.filter(m=>accountTotals.has(m)),inspectable=months.filter(m=>rows.has(m)||accountTotals.has(m));
  const prefs=this.getRootNode().host?._preferences||window.FTDesign.current,theme=window.FTDesign.themeFor(prefs),card=theme.card,bg=prefs.profile==='custom'?card:theme.card2,light=window.FTDesign.contrast(bg)==='#000000',minimum=prefs.profile==='contrast'?7:4.5;
  const ink=window.FTDesign.readable(theme.ink||window.FTDesign.contrast(bg),bg,minimum),muted=window.FTDesign.readable(theme.muted||ink,bg,minimum);
  // Separate cyan/teal income columns from emerald balance arrows, preserving
  // red expense/loss and purple stock semantics in light and dark palettes.
  const names={income:'Einnahmen',expense:'Ausgaben',net:'Bilanz',account:'Gesamtkontostand'},keys=['income','expense','net'];
  const colors=light?{income:'#087784',expense:'#b43b50',net:'#246e91',account:'#7450b3',up:'#087044',down:'#a51e39'}:{income:'#43c5d5',expense:'#ff939b',net:'#7fcfff',account:'#c3a6ff',up:'#64dfa0',down:'#ff8398'};
  const plotColor=k=>window.FTDesign.readable(colors[k],bg,minimum);
  // Graphic outlines need 3:1 (4.5:1 in the high-contrast profile).
  // Keep the hue where a mid-tone custom background requires nearly black/white text.
  const markMinimum=prefs.profile==='contrast'?4.5:3,markColor=k=>window.FTDesign.readable(colors[k],bg,markMinimum);
  const color=k=>window.FTDesign.readable(colors[k],card,minimum),accountColor=markColor('account');
  const style=[...keys,'account','up','down'].map(k=>`--balance-${k}:${color(k)};--balance-plot-${k}:${plotColor(k)}`).join(';');
  this.balanceHidden??=new Set();
  const val=(r,k)=>k==='income'?Number(r.income||0):k==='expense'?Number(r.expense||0):this.balanceNet(r);
  // Both independent domains are fixed when a series is hidden. Stock is not a sum over time.
  const left=48,right=312,baseTop=25,baseBottom=202,slot=(right-left)/Math.max(1,months.length),barWidth=Math.min(42,slot*.62);
  const adjacent=(a,b)=>a&&b&&(Number(b.slice(0,4))*12+Number(b.slice(5)))-(Number(a.slice(0,4))*12+Number(a.slice(5)))===1;
  const overlaps=months.flatMap((m,i)=>{
   const row=rows.get(m),account=accountTotals.get(m);if(!row||!account||this.balanceNet(row)==null)return [];
   // Evaluate the outline over the full column width, including connected neighbouring points.
   const values=[account.value],fraction=barWidth/(2*slot);
   for(const j of [i-1,i+1]){
    const neighbour=months[j],other=accountTotals.get(neighbour);
    if(!other||!(j<i?adjacent(neighbour,m):adjacent(m,neighbour)))continue;
    // The existing stock renderer does not connect a forecast back to an actual point.
    if(j<i?other.forecast&&!account.forecast:account.forecast&&!other.forecast)continue;
    values.push(account.value+(other.value-account.value)*fraction);
   }
   return [{income:val(row,'income'),expense:val(row,'expense'),net:val(row,'net'),stockMin:Math.min(...values),stockMax:Math.max(...values)}];
  });
  const {primary,secondary}=this.balanceAxisDomains(available.flatMap(m=>['income','expense'].map(k=>val(rows.get(m),k))),accountMonths.map(m=>accountTotals.get(m).value),overlaps);
  const metrics=this.balanceArrowMetrics(available.map(m=>val(rows.get(m),'net')),slot);
  const baseAnchor=m=>accountTotals.has(m)?baseTop+(secondary.hi-accountTotals.get(m).value)*(baseBottom-baseTop)/(secondary.hi-secondary.lo):(baseTop+baseBottom)/2;
  const arrows=new Map(available.map(m=>[m,metrics(val(rows.get(m),'net'))]));
  // Reserve only the extra room needed by the centered arrows. Never move an arrow
  // off its real stock coordinate to fit it; keep the chart stable when filters change.
  const padTop=Math.ceil(Math.max(0,...available.map(m=>20-baseAnchor(m)+arrows.get(m).length/2)));
  const padBottom=Math.ceil(Math.max(0,...available.map(m=>baseAnchor(m)+arrows.get(m).length/2+13-218)));
  const top=baseTop+padTop,bottom=baseBottom+padTop,axisY=218+padTop+padBottom;
  const netTone=v=>v>0?markColor('up'):v<0?markColor('down'):ink;
  const x=i=>left+slot*(i+.5),scale=(v,d)=>top+(d.hi-v)*(bottom-top)/(d.hi-d.lo),y=v=>scale(v,primary),sy=v=>scale(v,secondary),zero=y(0),accountZero=sy(0),labels=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
  const selected=inspectable.includes(this.balanceInspectMonth)?this.balanceInspectMonth:inspectable.at(-1);
  this.balanceInspectMonth=selected;
  const axisUnit=d=>Math.max(Math.abs(d.lo),Math.abs(d.hi))>=100000?'T€':'€';
  const tickLabel=(v,d)=>(v/(axisUnit(d)==='T€'?100000:100)).toLocaleString('de-DE',{maximumFractionDigits:axisUnit(d)==='T€'?3:2,signDisplay:'exceptZero'});
  const ticks=available.length?primary.ticks.map(v=>`<line x1="${left}" x2="${right}" y1="${y(v)}" y2="${y(v)}" stroke="${ink}" stroke-opacity="${v===0?.85:.22}" stroke-width="${v===0?1.4:.7}" ${v===0?'':'stroke-dasharray="3 4"'} vector-effect="non-scaling-stroke"/><text x="${right+5}" y="${y(v)+3.5}" text-anchor="start">${this.esc(tickLabel(v,primary))}</text>`).join(''):'';
  const accountAxis=accountMonths.length&&!this.balanceHidden.has('account')?`<g class="ft-balance-secondary-axis"><line x1="${left}" x2="${left}" y1="${top}" y2="${bottom}" stroke="${accountColor}" stroke-opacity=".7" vector-effect="non-scaling-stroke"/>${secondary.ticks.map(v=>`<line x1="${left}" x2="${left-3}" y1="${sy(v)}" y2="${sy(v)}" stroke="${accountColor}"/><text x="${left-5}" y="${sy(v)+3.5}" text-anchor="end">${this.esc(tickLabel(v,secondary))}</text>`).join('')}</g>`:'';
  // Split area into consecutive runs; never interpolate absent/unselected months.
  const runs=[];
  months.forEach((m,i)=>{if(!accountTotals.has(m))return;const last=runs.at(-1);if(last&&adjacent(last.at(-1).m,m)&&!!accountTotals.get(last.at(-1).m).forecast===!!accountTotals.get(m).forecast)last.push({m,i});else if(last&&adjacent(last.at(-1).m,m)&&accountTotals.get(m).forecast)runs.push([last.at(-1),{m,i}]);else runs.push([{m,i}]);});
  // Paint the stock fill behind the columns, but the stock edge above them.
  // Both layers use the same runs, points and secondary scale.
  const stockGraphics=this.balanceHidden.has('account')?[]:runs.map(run=>{
   const forecast=!!accountTotals.get(run.at(-1).m).forecast, dash=forecast?'stroke-dasharray="4 3"':'', opacity=forecast?.34:.44;
   const pts=run.map(({m,i})=>[x(i),sy(accountTotals.get(m).value)]);
   let fill,edge;
   if(pts.length===1){
    const [cx,cy]=pts[0],w=Math.min(slot*.72,42);
    fill=`<rect x="${cx-w/2}" y="${Math.min(cy,accountZero)}" width="${w}" height="${Math.abs(cy-accountZero)}" fill="${accountColor}" fill-opacity="${opacity}"/>`;
    edge=`<line x1="${cx-w/2}" x2="${cx+w/2}" y1="${cy}" y2="${cy}"`;
   }else{
    const points=pts.map(([px,py])=>`${px},${py}`).join(' '),first=pts[0][0],last=pts.at(-1)[0];
    fill=`<polygon points="${first},${accountZero} ${points} ${last},${accountZero}" fill="${accountColor}" fill-opacity="${opacity}"/>`;
    edge=`<polyline points="${points}"`;
   }
   const stroke=`fill="none" ${dash} stroke-linejoin="round" stroke-linecap="${forecast?'butt':'round'}" vector-effect="non-scaling-stroke"`;
   return {area:`<g class="ft-balance-account-area" pointer-events="none">${fill}</g>`,
    outline:`<g class="ft-balance-account-outline" pointer-events="none">${edge} stroke="${bg}" stroke-width="4.6" stroke-opacity=".86" ${stroke}/>${edge} stroke="${accountColor}" stroke-width="2.6" ${stroke}/></g>`};
  });
  const area=stockGraphics.map(g=>g.area).join(''),accountOutline=stockGraphics.map(g=>g.outline).join('');
  const marks=months.map((m,i)=>{
   const row=rows.get(m);if(!row||!arrows.has(m))return '';
   return ['income','expense'].filter(k=>!this.balanceHidden.has(k)).map(k=>{const v=val(row,k),h=Math.abs(y(v)-zero);return `<rect class="ft-balance-bar" x="${x(i)-barWidth/2}" y="${Math.min(zero,y(v))}" width="${barWidth}" height="${h}" rx="1" fill="${markColor(k)}" fill-opacity="${row.source==='closing'?.78:.58}" stroke="${markColor(k)}" stroke-width=".6" stroke-opacity=".9" vector-effect="non-scaling-stroke"/>`;}).join('');
  }).join('');
  const net=this.balanceHidden.has('net')?'':months.map((m,i)=>{
   const row=rows.get(m);if(!row||!arrows.has(m))return '';
   const value=val(row,'net'),{length,width,opacity,label}=arrows.get(m),cx=x(i),cy=baseAnchor(m)+padTop,anchor=accountTotals.has(m)?'stock':'fallback';
   // The arrow body remains translucent. Text and its dark backing halo are
   // opaque and independent of the actual mixed colors underneath the arrow.
   const tone=netTone(value),textColor='#ffffff',textHalo=value>0?'#082e22':'#420d1c',direction=value>0?'up':value<0?'down':'zero';
   const group=`<g class="ft-balance-net-arrow" data-balance-month="${this.esc(m)}" data-balance-anchor="${anchor}" data-balance-direction="${direction}" data-balance-length="${length}" transform="translate(${cx} ${cy})" pointer-events="none">`;
   if(!value)return `${group}<line x1="${-width/2}" x2="${width/2}" y1="0" y2="0" stroke="${tone}" stroke-width="2.4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></g>`;
   const half=length/2,head=11,shoulder=-half+head,shaft=width*.38;
   const polygon=`0,${-half} ${width/2},${shoulder} ${shaft},${shoulder} ${shaft},${half} ${-shaft},${half} ${-shaft},${shoulder} ${-width/2},${shoulder}`;
   return `${group}<polygon points="${polygon}" transform="scale(1 ${value>0?1:-1})" fill="${tone}" fill-opacity="${opacity.toFixed(3)}" stroke="${tone}" stroke-width="1" stroke-opacity="1" vector-effect="non-scaling-stroke" stroke-linejoin="round" ${anchor==='fallback'?'stroke-dasharray="2 2"':''}/><text transform="translate(0 ${value>0?head/2:-head/2}) rotate(-90)" text-anchor="middle" dominant-baseline="central" style="fill:${textColor};font-size:11px;font-weight:700;stroke:${textHalo};stroke-width:2.4px;stroke-linejoin:round;stroke-linecap:round;paint-order:stroke fill">${this.esc(label)}</text></g>`;
  }).join('');
  const hits=months.map((m,i)=>{const row=rows.get(m),account=accountTotals.get(m);if(!row&&!account)return '';const label=`${this.label(m)} · ${row?(row.source==='closing'?'Ist':'Plan')+' · '+keys.map(k=>names[k]+' '+this.balanceSigned(val(row,k))).join(' · '):'Keine Monatsbilanz'} · Gesamtkontostand ${this.money(account?.value??null)} · ${this.balanceAccountSource(account)}`;return `<g class="ft-balance-hit" data-balance-point="${this.esc(m)}" tabindex="0" role="button" aria-pressed="${m===selected}" aria-label="${this.esc(label)}"><title>${this.esc(label)}</title><rect x="${left+i*slot+1}" y="${Math.min(top,baseAnchor(m)+padTop-(arrows.get(m)?.length||0)/2-2)}" width="${Math.max(1,slot-2)}" height="${Math.max(bottom,baseAnchor(m)+padTop+(arrows.get(m)?.length||0)/2+2)-Math.min(top,baseAnchor(m)+padTop-(arrows.get(m)?.length||0)/2-2)}" rx="2" fill="transparent"/><rect class="ft-balance-highlight" x="${left+i*slot+1}" y="${top}" width="${Math.max(1,slot-2)}" height="${bottom-top}" rx="2" fill="none" stroke="${ink}" stroke-width="1" stroke-dasharray="3 3" pointer-events="none"/></g>`;}).join('');
  const mixed=months.some(m=>m.slice(0,4)!==months[0]?.slice(0,4));
  // Match the other development charts: always use the German three-letter month.
  // Only the label size depends on the available slot width, never on a year change.
  const monthFont=Math.min(12,Math.floor(slot/2.2*10)/10);
  const axis=months.map((m,i)=>`<text data-balance-month-label="${this.esc(m)}" x="${x(i)}" y="${axisY}" style="font-size:${monthFont}px" text-anchor="middle">${labels[Number(m.slice(5))-1]}</text>`).join('');
  const yearAxis=this.balanceYearAxis(months,left,slot,axisY,ink);
  const legendButton=k=>`<button type="button" data-trend-series="balance:${k}" data-balance-series="${k}" aria-pressed="${!this.balanceHidden.has(k)}" aria-label="${names[k]} im Diagramm ein- oder ausblenden" style="--series-color:${window.FTDesign.readable(colors[k],card,markMinimum)}"><span class="${k==='net'?'ft-balance-arrow-key':'ft-trend-dot ft-balance-square'}">${k==='net'?'↕':''}</span><span class="ft-trend-name">${k==='net'?'= ':''}${names[k]}</span></button>`;
  const summary=keys.map(k=>`<div class="ft-balance-row ${k==='net'?'ft-balance-result':''}">${legendButton(k)}<strong data-balance-total="${k}" style="color:${k==='net'?(totals[k]>0?color('up'):totals[k]<0?color('down'):window.FTDesign.readable(theme.ink||window.FTDesign.contrast(card),card,minimum)):'var(--balance-'+k+')'}">${this.balanceSigned(available.length?totals[k]:null)}</strong></div>`).map((html,i)=>i===2&&this.data?.balance_revision===1&&totals.adjustment?`<div class="ft-balance-row"><span>Bestandsabweichung</span><strong>${this.balanceSigned(totals.adjustment)}</strong></div>`+html:html).join('');
  const accountMonth=accountMonths.at(-1),lastAccount=accountTotals.get(accountMonth);
  const accountSummary=`<div class="ft-balance-row ft-balance-stock-row">${legendButton('account')}<strong data-balance-total="account" style="color:var(--balance-account)">${this.money(lastAccount?.value??null)}</strong></div><p class="note ft-balance-stock-note">${lastAccount?`Letzter verfügbarer Stand: ${this.esc(this.label(accountMonth))} · ${this.balanceAccountSource(lastAccount)} · ${accountMonths.length}/${months.length} Monate`:'Kein Kontostand in der Auswahl verfügbar.'}</p>`;
  const yearLabel=months.length?(mixed?months[0].slice(0,4)+'–'+months.at(-1).slice(0,4):months[0].slice(0,4)):'';
  const coverage=months.length?`${available.length}/${months.length} Monate mit Daten · ${closed} Ist · ${available.length-closed} Plan`:'Keine Monate ausgewählt';
  const missingClose=months.filter(m=>rows.get(m)?.source==='closing'&&this.balanceNet(rows.get(m))==null).length;
  return `<p class="section-sub">${this.data?.balance_revision===1?'Bilanz: Bestandsänderung nach Abschluss · sonst ausschließlich Plan. Säulen: Einnahmen/Ausgaben. Kontostand: gestrichelt = separater Forecast.':'Ist nach Abschluss · sonst Plan · ohne Umbuchungen. Kontendifferenzen separat. Kontostand: gestrichelt = Forecast. (Für die neue Bilanzlogik HA neu starten.)'}${this.accountFilterActive()?' Bei Kontenteilwahl: Forecast nur mit zugeordneten Planpositionen.':''} Bilanzpfeile: eigene Größenskala, in € (ab 1.000 € gerundet).${available.some(m=>!accountTotals.has(m))?' Ohne Kontostand: Pfeil in Diagrammmitte.':''}</p><section class="ft-trend-chart ft-balance-chart" style="--ft-plot-bg:${bg};--ft-plot-text:${ink};--ft-plot-muted:${muted};${style}"><div class="ft-balance-summary"><div class="ft-balance-detail-head"><strong>Summe der Auswahl</strong><span>${months.length} ${months.length===1?'Monat':'Monate'}${yearLabel?' · '+yearLabel:''}</span></div><div class="ft-trend-legend ft-balance-ledger" style="--ft-trend-inactive:${window.FTDesign.readable('#929ba6',card)}">${summary}<p class="note ft-balance-coverage">${coverage}${available.length<months.length?' · Fehlende Monate nicht eingerechnet.':''}${missingClose?' · '+missingClose+' Abschluss ohne bestätigten Referenzbestand.':''}</p>${accountSummary}</div></div><div class="ft-trend-plot ft-balance-plot" data-balance-plot><svg data-zoom="${left},${right},${top},${bottom},${primary.lo},${primary.hi},${secondary.lo},${secondary.hi}" data-periods="${months.join(',')}" class="ft-trend-svg ft-balance-svg" viewBox="0 0 360 ${axisY+yearAxis.extra}" role="group" aria-label="Monatsbilanz: Einnahmen und Ausgaben als Säulen, Bilanz als unabhängig skalierte Pfeile, Gesamtkontostand als Fläche auf linker Achse">${!inspectable.length?`<text x="180" y="108" text-anchor="middle">Keine Daten für die Auswahl.</text>${axis}${yearAxis.markup}`:`<text x="356" y="12" text-anchor="end">Monat · ${axisUnit(primary)}</text>${accountAxis?`<text class="ft-balance-axis-title" x="4" y="12">Kontostand · ${axisUnit(secondary)}</text>`:''}${ticks}${accountAxis}<g data-series-layer="">${area}${marks}${accountOutline}${net}${hits}</g>${axis}${yearAxis.markup}`}</svg>${inspectable.length?`<p class="note ft-balance-hint">Monat antippen · Zeilen oben filtern das Diagramm</p><div class="ft-balance-month" data-balance-detail aria-live="polite">${this.balanceMonthDetail(selected,rows,accountTotals)}</div>`:''}</div></section>`;
 }
 bindBalanceControls(){
  window.FTBindZoom?.(this.shadowRoot);
  const body=this.shadowRoot.querySelector('[data-dev-body="monthly"]');if(!body)return;
  const redraw=()=>{body.innerHTML=this.monthlyBalanceMarkup();this.bindBalanceControls();};
  body.querySelectorAll('[data-balance-series]').forEach(b=>b.addEventListener('click',()=>{const id=b.dataset.balanceSeries;if(this.balanceHidden.has(id))this.balanceHidden.delete(id);else this.balanceHidden.add(id);redraw();body.querySelectorAll('[data-balance-series]').forEach(el=>{if(el.dataset.balanceSeries===id)el.focus({preventScroll:true});});}));
  const plot=body.querySelector('[data-balance-plot]'),inspect=e=>{const p=e.target.closest?.('[data-balance-point]');if(!p)return;this.balanceInspectMonth=p.dataset.balancePoint;plot.querySelectorAll('[data-balance-point]').forEach(el=>el.setAttribute('aria-pressed',String(el===p)));body.querySelector('[data-balance-detail]').innerHTML=this.balanceMonthDetail(this.balanceInspectMonth,this.balanceRows());};
  plot?.addEventListener('click',inspect);plot?.addEventListener('focusin',inspect);plot?.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)&&e.target.closest?.('[data-balance-point]')){e.preventDefault();inspect(e);}});
 }

 refreshTrendTheme(){
  if(!this.shadowRoot.querySelector('[data-trend-plot]'))return;
  const next=document.createElement('template');next.innerHTML=this.categoryTrend();
  for(const selector of ['[data-trend-plot]','.ft-trend-legend','[data-trend-series]','.ft-trend-series-line','.ft-trend-bar','.ft-trend-dot-mark']){
   const nodes=this.shadowRoot.querySelector('[data-dev-body="categories"]')?.querySelectorAll(selector)||[];
   next.content.querySelectorAll(selector).forEach((item,index)=>{
    const node=nodes[index];if(!node)return;
    for(const name of ['style','stroke','fill'])if(item.hasAttribute(name))node.setAttribute(name,item.getAttribute(name));
   });
  }
  const monthly=this.shadowRoot.querySelector('[data-dev-body="monthly"]');if(monthly){monthly.innerHTML=this.monthlyBalanceMarkup();this.bindBalanceControls();}
  const accounts=this.shadowRoot.querySelector('[data-dev-body="accounts"]');if(accounts){accounts.innerHTML=this.accountTrendMarkup();this.bindAccountTrend();}
  const filter=this.shadowRoot.querySelector('[data-dev-filter-body="accounts"]');if(filter){filter.innerHTML=this.accountSelection();this.bindDevelopmentAccounts();}
 }
 bindCategoryTrend(){
  window.FTBindZoom?.(this.shadowRoot);
 this.shadowRoot.querySelectorAll('[data-trend-plot]').forEach(plot=>{const inspect=event=>{const point=event.target.closest?.('[data-trend-point]');if(!point)return;const detail=plot.querySelector('.ft-trend-detail');if(detail)detail.textContent=point.dataset.trendPoint;};plot.addEventListener('click',inspect);plot.addEventListener('focusin',inspect);plot.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)&&event.target.matches?.('[data-trend-point]')){event.preventDefault();inspect(event);}});});
 this.shadowRoot.querySelectorAll('[data-trend-series]:not([data-account-series]):not([data-balance-series])').forEach(b=>b.addEventListener('click',()=>{const id=b.dataset.trendSeries;if(this.trendHidden.has(id))this.trendHidden.delete(id);else this.trendHidden.add(id);const template=document.createElement('template');template.innerHTML=this.categoryTrend();const kind=id.split(':',1)[0];const plot=this.shadowRoot.querySelector(`[data-trend-plot="${kind}"]`);const next=template.content.querySelector(`[data-trend-plot="${kind}"]`);if(plot&&next)plot.replaceChildren(...next.childNodes);b.setAttribute('aria-pressed',String(!this.trendHidden.has(id)));}));
 }
 categoryTrend(){
  const year=Number(this.month.slice(0,4))||new Date().getFullYear();
  if(this.trendYear!==year||!this.trendMonths){this.trendYear=year;this.resetTrendMonths();window.FTFilters?.hydrate(this);}
  const months=[...this.trendMonths].sort(),data=new Map(this.filteredCategoryRows().map(r=>[r.period,r]));
  const labels=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
  const colors=['#38a6d1','#e5a34b','#a78bfa','#34b399','#f472b6','#eab308','#818cf8','#fb923c','#67c9de','#dc9265','#c6acdf','#c4cf6b'];
  const preferences=this.getRootNode().host?._preferences||window.FTDesign.current;
  const theme=window.FTDesign.themeFor(preferences),card=theme.card;
  const light=window.FTDesign?.contrast(card)==='#000000',plotBg=preferences.profile==='custom'?card:theme.card2,plotText=window.FTDesign.readable(theme.ink||window.FTDesign.contrast(plotBg),plotBg);
  const colorAt=i=>window.FTDesign?.readable?window.FTDesign.readable(window.FTDesign.readable(colors[i%colors.length],plotBg),card):colors[i%colors.length];
  const chart=kind=>{
    const groups=new Map();for(const r of data.values())for(const g of r.groups)if(g.kind===kind)groups.set(g.id,g.name);
    const originalGroups=new Map();for(const r of this.data?.category_trends||[])for(const g of r.groups)if(g.kind===kind)originalGroups.set(g.id,g.name);const originalOrder=[...originalGroups].sort((a,b)=>a[1].localeCompare(b[1],'de')).map(([id])=>id),seriesColor=id=>colorAt(Math.max(0,originalOrder.indexOf(id)));
    const series=[...groups].sort((a,b)=>a[1].localeCompare(b[1],'de')),visible=series.filter(([id])=>!this.trendHidden.has(kind+':'+id));
    const value=(m,id)=>data.has(m)?(data.get(m).groups.find(g=>g.kind===kind&&g.id===id)?.amount_cents||0):null;
    const hasData=months.some(m=>data.has(m));
    const total=id=>hasData?months.reduce((sum,m)=>sum+(value(m,id)??0),0):null;
    const grandTotal=hasData?visible.reduce((sum,[id])=>sum+total(id),0):null;
    const vals=visible.flatMap(([id])=>months.map(m=>value(m,id))).filter(v=>v!==null);
    const rawLo=Math.min(0,...vals),rawHi=Math.max(10000,...vals),step=Math.max(10000,Math.ceil((rawHi-rawLo)/50000)*10000);
    const lo=Math.floor(rawLo/step)*step,hi=Math.ceil(rawHi/step)*step;
    const bars=months.length>0&&months.length<=2;
    const x=i=>bars?(months.length===1?200:128+i*144):56+i*288/Math.max(1,months.length-1),y=v=>12+(hi-v)*132/(hi-lo);
    const barSlot=Math.min(24,112/Math.max(visible.length,1)),barWidth=Math.max(.5,barSlot*.82);
    const range=months.length?(months[0].slice(0,4)===months.at(-1).slice(0,4)?months[0].slice(0,4):months[0].slice(0,4)+' – '+months.at(-1).slice(0,4)):'—';
    return `<section class="ft-trend-chart"><div class="ft-trend-heading"><h3>${kind==='expense'?'Ausgaben':'Einnahmen'}</h3><span data-trend-summary="${kind}"><span class="ft-trend-range">${range}</span><strong>${series.length===visible.length?'Gesamt':'Auswahl'} ${this.money(grandTotal)}</strong></span></div><div class="ft-trend-plot" data-trend-plot="${kind}" style="--ft-plot-bg:${plotBg};--ft-plot-text:${plotText}"><svg data-zoom="56,344,12,144,${lo},${hi}" data-periods="${months.join(',')}" class="ft-trend-svg" viewBox="0 0 360 152" role="img" aria-label="${kind==='expense'?'Ausgaben':'Einnahmen'} nach Oberkategorie">${!months.length||!vals.length?'<text x="180" y="78" text-anchor="middle">Keine Vergleichsdaten für die Auswahl.</text>':`${Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>{const v=lo+i*step;return `<line class="ft-trend-gridline" x1="56" x2="344" y1="${y(v)}" y2="${y(v)}" stroke="var(--ft-card-good)" stroke-opacity="${preferences.profile==='contrast' ? .45 : light ? .22 : .14}" stroke-width=".7" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/><text x="50" y="${y(v)+3}" text-anchor="end">${this.esc(this.short(v))} €</text>`;}).join('')}<g data-series-layer="">${series.map(([id],j)=>{
      if(this.trendHidden.has(kind+':'+id))return '';const color=seriesColor(id);
      return months.map((m,i)=>{const v=value(m,id);if(v===null)return '';const prev=i?value(months[i-1],id):null;
        const source=data.get(m).source==='closing'?'Ist aus Abschluss':'Plan';
        const detail=`${groups.get(id)} · ${labels[Number(m.slice(5))-1]} ${m.slice(0,4)} · ${this.money(v)} · ${source}`;
        if(bars){
          const slot=visible.findIndex(([visibleId])=>visibleId===id),bx=x(i)+(slot-(visible.length-1)/2)*barSlot-barWidth/2,by=Math.min(y(0),y(v)),height=Math.abs(y(v)-y(0));
          return `<g class="ft-trend-point" data-trend-point="${this.esc(detail)}" tabindex="0" role="button" aria-label="${this.esc(detail)}"><title>${this.esc(detail)}</title><rect class="ft-trend-bar" x="${bx}" y="${by}" width="${barWidth}" height="${height}" fill="${color}"/><rect x="${bx}" y="${height<6?y(0)-3:by}" width="${barWidth}" height="${Math.max(height,6)}" fill="transparent"/></g>`;
        }
        return `${prev!==null&&(Number(m.slice(0,4))*12+Number(m.slice(5)))-(Number(months[i-1].slice(0,4))*12+Number(months[i-1].slice(5)))===1?`<line class="ft-trend-series-line" x1="${x(i-1)}" x2="${x(i)}" y1="${y(prev)}" y2="${y(v)}" stroke="${color}" stroke-width="1.1" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`:''}<g class="ft-trend-point" data-trend-point="${this.esc(detail)}" tabindex="0" role="button" aria-label="${this.esc(detail)}"><title>${this.esc(detail)}</title><circle cx="${x(i)}" cy="${y(v)}" r="6" fill="transparent"/><circle class="ft-trend-dot-mark" cx="${x(i)}" cy="${y(v)}" r="1.6" fill="${color}" stroke="${plotBg}" stroke-width=".5"/></g>`;
      }).join('');
    }).join('')}</g>`}</svg><div class="ft-trend-axis" aria-label="Monate">${months.map((m,i)=>`<span style="left:${x(i)/360*100}%" title="${this.esc(m)}">${labels[Number(m.slice(5))-1]}</span>`).join('')}</div><p class="ft-trend-detail" aria-live="polite">${bars?'Säule':'Punkt'} antippen: Betrag und Datenbasis.</p></div><div class="ft-trend-legend" style="--ft-trend-inactive:${window.FTDesign.readable(light?'#686c72':'#929ba6',card)}">${series.map(([id,name],j)=>`<button type="button" data-trend-series="${this.esc(kind+':'+id)}" aria-pressed="${!this.trendHidden.has(kind+':'+id)}" title="${this.esc(name)} · ${this.esc(this.money(total(id)))}" aria-label="${this.esc(name)} · ${this.esc(this.money(total(id)))}" style="--series-color:${seriesColor(id)}"><span class="ft-trend-dot" aria-hidden="true"></span><span class="ft-trend-name">${this.esc(name)}</span><span class="ft-trend-amount">${this.money(total(id))}</span></button>`).join('')}</div></section>`;
  };
  return `<p class="section-sub">Ist nach Abschluss · sonst Plan · ohne Umbuchungen. Der Kategoriefilter gilt hier nur für die Kategorieentwicklung.</p>${chart('expense')}${chart('income')}`;
 }
 get trendMonths(){return this.section==='annual'?this._annualMonths:this._trendMonths;}
 set trendMonths(v){if(this.section==='annual')this._annualMonths=v;else this._trendMonths=v;}
 get trendYear(){return this.section==='annual'?this._annualYear:this._trendYear;}
 set trendYear(v){if(this.section==='annual')this._annualYear=v;else this._trendYear=v;}
 get trendPage(){return this.section==='annual'?this._annualPage:this._trendPage;}
 set trendPage(v){if(this.section==='annual')this._annualPage=v;else this._trendPage=v;}
 defaultMonths(today){return new Set(Array.from({length:12},(_,i)=>this.shiftMonth(today,i-1)));}
 resetAnnualSelection(today=new Date().toLocaleDateString('sv-SE').slice(0,7)){
  this.month=this._annualAnchor=today;
  this._annualMonths=this.defaultMonths(today);
  this._annualYear=Number(today.slice(0,4));this._annualPage=2;
  this.annualOpen=new Set();this.annualRows=null;this.annualError='';
 }
 ensureAnnualSelection(){
  if(!this.trendMonths)this.resetAnnualSelection();
  const year=Number(this.month.slice(0,4));
  if(this.trendYear!==year){this.trendYear=year;this.trendPage=2;}
 }
 shiftAnnualSelection(from,to){
  if(!this.trendMonths||from===to)return;
  const delta=this.monthIndex(to)-this.monthIndex(from);
  let shifted=[...this.trendMonths].sort().map(m=>this.shiftMonth(m,delta));
  if(shifted.length&&!shifted.includes(to)){
   const target=this.monthIndex(to),left=target-this.monthIndex(shifted[0]),right=target-this.monthIndex(shifted.at(-1));
   const correction=Math.abs(left)<Math.abs(right)?left:Math.abs(right)<Math.abs(left)?right:delta>0?right:left;
   shifted=shifted.map(m=>this.shiftMonth(m,correction));
  }
  this.trendMonths=new Set(shifted);
  this.trendYear=Number(to.slice(0,4));this.trendPage=2;
 }
 annualTargets(op){
  return (this.annualRows||[]).filter(r=>!r.closed&&(op==='create'?!r.planned:r.planned&&!r.released)).map(r=>r.month);
 }
 async annualRun(op,entries){
  if(this.closingOnly||this._annualActionBusy||!entries.length)return;
  this._annualActionBusy=true;this.updateAnnualBody();
  const successes=[],failures=[];
  try{
   for(const entry of entries){
    try{
     await this._hass.callWS({type:'finance_tracker/plan_edit',op:'annual_'+op,data:entry});
     successes.push(entry.month);
    }catch(error){failures.push(this.label(entry.month)+': '+(error.message||String(error)));}
   }
  }finally{
   this._annualActionBusy=false;
   if(this.section==='annual')await this.loadAnnualSelection();
  }
  if(failures.length||entries.length>1){
   await window.FTDialog.alert('Jahresplanung',successes.length+' von '+entries.length+' Monaten verarbeitet.'+(failures.length?'\n\n'+failures.join('\n')+'\n\nBei unbekannter Aktion: HA vollständig neu starten.':''));
  }
 }
 async annualBulk(op){
  if(this.closingOnly||this._annualActionBusy||!['create','release'].includes(op))return;
  const months=this.annualTargets(op);
  if(!months.length)return;
  try{
   let entries=months.map(month=>({month}));
   if(op==='create'){
    const data=await this._hass.callWS({type:'finance_tracker/templates',op:'list',data:{}});
    if(!Array.isArray(data.templates))throw Error('Monatsvorlagen konnten nicht geladen werden');
    entries=months.map(month=>({month,mode:'template',template_ids:data.templates.filter(t=>t.active&&!t.deleted&&Array.isArray(t.months)&&t.months.includes(month.slice(5))).map(t=>t.id)}));
   }
   if(this.section!=='annual')return;
   const title=op==='create'?'Monatsplanungen anlegen':'Monatsplanungen freigeben';
   const details=entries.map(e=>this.label(e.month)+(op==='create'?' · '+e.template_ids.length+' Vorlagenpositionen':'')).join('\n');
   const note=op==='create'?'Alle aktiven und für den jeweiligen Monat gültigen Vorlagen werden übernommen. Keine bestehenden Pläne werden überschrieben. Monate ohne Vorlagen erhalten einen leeren Entwurf.':'Nur bereits vorhandene, nicht freigegebene Entwürfe werden freigegeben. Dadurch werden Buchungsvorschläge und gegebenenfalls die bestehende Lastschrift-Automatik verfügbar; es wird keine direkte Buchung ausgelöst.';
   if(!await window.FTDialog.confirm(title,details+'\n\n'+note))return;
   if(this.section==='annual'){const current=new Set(this.annualTargets(op));await this.annualRun(op,entries.filter(e=>current.has(e.month)));}
  }catch(error){await window.FTDialog.alert('Jahresplanung',error.message||String(error));}
 }

 async refreshAnnual(){
  if(!this._hass)return;
  this._refreshSequence=(this._refreshSequence||0)+1;
  this.month=this.month||new Date().toLocaleDateString('sv-SE').slice(0,7);
  this.data=null;this.planInfo=null;this.error='';this.busy=false;this.showDraftPicker=false;this.addPlanOpen=false;
  if(this._annualAnchor&&this._annualAnchor!==this.month)this.shiftAnnualSelection(this._annualAnchor,this.month);
  this._annualAnchor=this.month;this.ensureAnnualSelection();this.annualRows=null;this.annualError='';this.render();
  await this.loadAnnualSelection();
 }
 // Compatibility path for an HA process that has not loaded the new backend yet.
 // Only established read endpoints are used; no guessing or mutation of monthly data.
 async annualCompatibilityRow(month){
  const [info,actual,closing]=await Promise.all([
   this._hass.callWS({type:'finance_tracker/plan_edit',op:'info',data:{month}}),
   this._hass.callWS({type:'finance_tracker/plan_actual',op:'list',data:{month}}),
   this._hass.callWS({type:'finance_tracker/month_validation',month})
  ]);
  if(info.month!==month||actual.month!==month||closing.month!==month||!Array.isArray(actual.positions)||!Array.isArray(actual.transactions)||!Array.isArray(closing.accounts))throw Error('Monatsdaten unvollständig: '+this.label(month));
  const planned=['draft','released'].includes(info.status),released=info.status==='released';
  const positions=planned?actual.positions.filter(p=>Number(p.plan_cents)!==0):[];
  let waived=new Set();
  if(released&&positions.some(p=>!(Number(p.actual_cents)>0))){
   const proposals=await this._hass.callWS({type:'finance_tracker/proposals',op:'list',data:{month}});
   if(proposals.month!==month||!Array.isArray(proposals.proposals))throw Error('Buchungsvorschläge unvollständig: '+this.label(month));
   waived=new Set(proposals.proposals.filter(p=>p.status==='skipped').map(p=>p.position_id));
  }
  const covered=released?positions.filter(p=>Number(p.actual_cents)>0||waived.has(p.position_id)).length:0;
  const booked=released&&positions.length>0&&covered===positions.length,booking_started=released&&(covered>0||actual.transactions.length>0)&&!booked;
  const closing_required=closing.accounts.length,closing_entered=closing.accounts.filter(a=>a.confirmed_cents!=null||a.closed_at).length;
  const closed=Boolean(closing.closed),closing_started=!closed&&closing_entered>0;
  const sum=(list,kind,key)=>list.filter(r=>r.kind===kind).reduce((a,r)=>a+Math.abs(Number(r[key])||0),0);
  return {month,planned,released,booked,booking_started,closed,closing_started,closing_entered,closing_required,covered,positions:positions.length,remaining:released?positions.length-covered:null,
   status:closed?'closed':closing_started?'closing_started':booked?'booked':booking_started?'booking_started':released?'released':planned?'planned':'none',
   plan_income:planned?sum(positions,'income','plan_cents'):null,plan_expense:planned?sum(positions,'expense','plan_cents'):null,
   actual_income:sum(actual.transactions,'income','amount_cents'),actual_expense:sum(actual.transactions,'expense','amount_cents'),balance_result:closing.balance_result||null};
 }
 async annualCompatibility(months,seq){
  const results=[];
  // Bound load to two months in parallel; abandon superseded selections.
  for(let i=0;i<months.length;i+=2){
   if(this.section!=='annual'||seq!==this._annualSequence)return null;
   results.push(...await Promise.all(months.slice(i,i+2).map(m=>this.annualCompatibilityRow(m))));
  }
  return {revision:2,months:results};
 }

 async loadAnnualSelection(){
  const seq=this._annualSequence=(this._annualSequence||0)+1,months=[...this.trendMonths].sort();
  this.annualRows=null;this.annualError='';this.updateAnnualBody();
  try{
   let result={revision:2,months:[]};
   if(months.length){
    try{result=await this._hass.callWS({type:'finance_tracker/annual_planning',months});}
    catch(error){if(error?.code!=='unknown_command'&&!/unknown command/i.test(error?.message||String(error)))throw error;result=null;}
    if(this.section!=='annual'||seq!==this._annualSequence)return;
    if(!result||result.revision!==2)result=await this.annualCompatibility(months,seq);
   }
   if(!result)return;
   if(this.section!=='annual'||seq!==this._annualSequence)return;
   if(!Array.isArray(result.months)||result.months.map(r=>r.month).join()!==months.join())throw Error('Monatsdaten unvollständig');
   this.annualRows=result.months;
  }catch(error){if(this.section==='annual'&&seq===this._annualSequence)this.annualError=error.message||String(error);}
  if(this.section==='annual'&&seq===this._annualSequence)this.updateAnnualBody();
 }
 annualBody(part='all'){
  const rows=this.annualRows;
  if(part==='summary'&&(this.annualError||!rows?.length))return '';
  if(this.annualError)return '<section class="panel" role="alert">'+this.esc(this.annualError)+'</section>';
  if(!rows)return '<section class="panel" role="status">Jahresplanung wird geladen …</section>';
  if(!rows.length)return '<section class="panel">Keine Monate ausgewählt.</section>';
  const labels={none:'Ungeplant',planned:'Geplant',released:'Freigegeben',booking_started:'In Bearbeitung',booked:'Bearbeitet',closing_started:'Im Abschluss',closed:'Abgeschlossen'};
  const stages=[['planned','Geplant','mdi:clipboard-text-outline'],['released','Freigegeben','mdi:check-decagram-outline'],['booked','Bearbeitet','mdi:book-check-outline'],['closed','Abgeschlossen','mdi:lock-check-outline']];
  const planned=rows.filter(r=>r.planned),sum=(list,key)=>list.reduce((a,r)=>a+Number(r[key]||0),0);
  const pi=sum(planned,'plan_income'),pe=sum(planned,'plan_expense'),ai=sum(rows,'actual_income'),ae=sum(rows,'actual_expense');
  const results=rows.map(r=>this.resultRow(r.balance_result)||(!r.closed&&r.planned?{source:'plan',income:Number(r.plan_income||0),expense:-Number(r.plan_expense||0),net:Number(r.plan_income||0)-Number(r.plan_expense||0)}:null));
  const available=results.filter(r=>r&&r.net!=null),closedCount=available.filter(r=>r.source==='closing').length;
  const net=sum(available,'net'),income=sum(available,'income'),expense=sum(available,'expense'),adjustment=net-income-expense;
  const missing=rows.filter((r,i)=>r.closed&&results[i]?.net==null).length;
  const sub=(label,value)=>`<div class="annual-actual"><span>${label}</span><strong>${this.money(value)}</strong></div>`;
  const metric=(label,main,plan,actual,tone)=>`<section class="panel"><div class="eyebrow">${label}</div><strong class="${tone}">${available.length?this.money(main):'—'}</strong>${sub('Plan',planned.length?plan:null)}${sub('Gebucht',actual)}</section>`;
  const kpis=`<div class="annual-kpis" aria-label="Summen der gewählten Monate"><section class="panel hero"><div class="statusline"><span class="eyebrow">Ergebnis aus Abschluss + Plan</span><span class="badge">${closedCount} Abschluss · ${available.length-closedCount} Plan</span></div><strong class="${net>=0?'good':'bad'}" data-annual-result>${available.length?this.money(net):'—'}</strong><div class="ft-hero-comparison"><div><span>Plan ${planned.length}/${rows.length}</span><strong>${planned.length?this.money(pi-pe):'—'}</strong></div><div><span>Gebucht</span><strong class="${ai-ae>=0?'good':'bad'}">${this.money(ai-ae)}</strong></div></div>${adjustment?sub('Bestandsabweichung',adjustment):''}${available.length<rows.length?`<p class="note">${available.length}/${rows.length} Monate bilanziert${missing?' · '+missing+' Abschluss ohne bestätigten Referenzbestand':''}.${rows.some(r=>r.closed&&!r.balance_result)?' HA neu starten.':''}</p>`:''}</section><div class="cards">${metric('Einnahmen',income,pi,ai,'accent')}${metric('Ausgaben',-expense,pe,ae,'')}</div></div>`;
  const today=new Date().toLocaleDateString('sv-SE').slice(0,7);
  const years=[...new Set(rows.map(r=>r.month.slice(0,4)))];
  const btn=(r,stage,label,icon)=>{
   const progress=(r.closed||r[stage])?'done':(stage==='booked'&&r.booking_started||stage==='closed'&&r.closing_started)?'partial':'pending';
   const detail=stage==='booked'&&r.remaining!=null?' · '+(r.covered??r.positions-r.remaining)+'/'+r.positions+' Planpositionen angebucht/entfallen':stage==='closed'&&r.closing_required!=null?' · '+r.closing_entered+'/'+r.closing_required+' Kontostände erfasst':'';
   const desc=this.label(r.month)+' · '+label+' · '+(r.closed?'Monatsabschluss erfolgt':({done:'erreicht',partial:'in Bearbeitung',pending:'noch offen'}[progress])+detail);
   return '<button type="button" class="annual-stage annual-'+progress+'" data-annual-month="'+r.month+'" data-annual-stage="'+stage+'" title="'+this.esc(desc+(!r.closed&&['planned','released'].includes(stage)?' · lange drücken: Optionen':''))+'" aria-label="'+this.esc(desc)+'"><ha-icon icon="'+icon+'" aria-hidden="true"></ha-icon></button>';
  };
  const action=(op,label,icon)=>{const count=this.annualTargets(op).length;return '<button type="button" class="annual-stage annual-bulk-action '+(count?'annual-done':'annual-pending')+'" data-annual-bulk="'+op+'" '+(!count||this._annualActionBusy?'disabled':'')+'><ha-icon icon="'+icon+'" aria-hidden="true"></ha-icon><span>'+label+' ('+count+')</span></button>';};
  if(this.closingOnly){
   if(part==='summary')return '';
   const state=r=>r.closed?'Abgeschlossen':r.closing_entered>0?'Im Abschluss':'Offen';
   return '<section class="panel annual-matrix-card"><h2 class="section-title">Monatsabschlüsse</h2><p class="note">Monat auswählen, Kontostände erfassen und speichern. Danach können die Prüfbefunde und der Abschluss bearbeitet werden.</p><div class="annual-matrix" aria-label="Monatsabschlüsse">'+years.map((year,idx)=>'<div class="annual-year '+(idx?'annual-year-break':'')+'"><div class="annual-year-rail" aria-label="'+year+'"><span>'+year+'</span></div><div class="annual-year-rows">'+rows.filter(r=>r.month.startsWith(year+'-')).map(r=>'<div data-annual-period="'+r.month+'" class="annual-row annual-closing-row'+(r.month===today?' annual-today':'')+'"'+(r.month===today?' aria-current="date"':'')+'><span class="annual-month">'+['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'][Number(r.month.slice(5))-1]+'</span><button type="button" class="annual-stage annual-closing-link annual-'+(r.closed?'done':r.closing_entered>0?'partial':'pending')+'" data-annual-month="'+r.month+'" data-annual-stage="closed" aria-label="'+this.esc(this.label(r.month)+' · '+state(r))+'"><ha-icon icon="mdi:lock-check-outline" aria-hidden="true"></ha-icon><span>'+state(r)+(r.closing_required!=null?' · '+r.closing_entered+'/'+r.closing_required+' Konten':'')+'</span><ha-icon icon="mdi:chevron-right" aria-hidden="true"></ha-icon></button></div>').join('')+'</div></div>').join('')+'</div></section>';
  }
  if(part==='summary')return kpis;
  return (part==='matrix'?'':kpis)+'<section class="panel annual-matrix-card"><p class="note">Bearbeitet bedeutet: alle Planpositionen wurden angebucht oder als entfallen markiert; nicht zwingend vollständig bezahlt.</p><div class="annual-matrix" aria-label="Monatsstatus">'+years.map((year,idx)=>'<div class="annual-year '+(idx?'annual-year-break':'')+'"><div class="annual-year-rail" aria-label="'+year+'"><span>'+year+'</span></div><div class="annual-year-rows">'+rows.filter(r=>r.month.startsWith(year+'-')).map(r=>'<div data-annual-period="'+r.month+'" class="annual-row'+(r.month===today?' annual-today':'')+'"'+(r.month===today?' aria-current="date"':'')+'><span class="annual-month">'+['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'][Number(r.month.slice(5))-1]+'</span><div class="annual-progress" role="group" aria-label="Fortschritt '+this.esc(this.label(r.month))+'">'+stages.map(([stage,label,icon])=>btn(r,stage,label,icon)).join('')+'</div><button type="button" data-annual-month="'+r.month+'" data-annual-stage="'+({booking_started:'booked',closing_started:'closed'}[r.status]||r.status)+'" class="annual-current" title="'+this.esc(this.label(r.month)+' · '+labels[r.status]+(!r.closed&&r.remaining!=null?' · '+r.remaining+' noch nicht angebuchte Planpositionen von '+r.positions:''))+'">'+labels[r.status]+'</button></div>').join('')+'</div></div>').join('')+'</div><div class="annual-progress annual-bulk" role="group" aria-label="Monatsübergreifende Aktionen">'+action('create','Planungen anlegen','mdi:clipboard-plus-outline')+action('release','Freigaben erteilen','mdi:check-decagram-outline')+'</div>'+(this._annualActionBusy?'<p class="note" role="status">Monate werden verarbeitet …</p>':'')+'</section>';

 }
 updateAnnualBody(){const body=this.shadowRoot.querySelector('[data-annual-body]');if(!body)return;const summary=this.shadowRoot.querySelector('[data-annual-summary]');if(summary)summary.innerHTML=this.annualBody('summary');body.innerHTML=this.annualBody('matrix');this.bindAnnualButtons();}
 annualNavigate(month,stage){if(this.closingOnly&&stage!=='closed')return;this.dispatchEvent(new CustomEvent('ft-annual-navigate',{bubbles:true,composed:true,detail:{month,stage}}));}
 async annualOptions(month,stage){
  const row=this.annualRows?.find(r=>r.month===month);if(this.closingOnly||!row||this._annualActionBusy)return;
  const action=stage==='planned'&&!row.planned&&!row.closed?'create':stage==='released'&&row.planned&&!row.released&&!row.closed?'release':null;
  const opts=[{id:'open',name:'Monatsplanung öffnen'}];
  if(action)opts.unshift({id:action,name:action==='create'?'Plan aus Monatsvorlage anlegen':'Plan freigeben'});
  if(!row.closed&&stage==='released'&&row.released)opts.unshift({id:'revise',name:'Freigabe zurücknehmen'});
  if(!row.closed&&stage==='planned'&&row.planned&&!row.released)opts.unshift({id:'delete',name:'Monatsplanung zurücknehmen'});
  const selected=await window.FTDialog.choose(this.label(month)+' · '+(stage==='planned'?'Planung':'Freigabe'),opts,null);
  if(this.section!=='annual'||!selected)return;
  if(selected==='open'){this.annualNavigate(month,stage);return;}
  try{
   if(selected==='create'){
    const data=await this._hass.callWS({type:'finance_tracker/templates',op:'list',data:{}});
    if(this.section!=='annual')return;
    this.dispatchEvent(new CustomEvent('ft-dialog-request',{bubbles:true,composed:true,detail:{owner:this}}));this.templates=data.templates||[];this.draftTarget=month;this.showDraftPicker=true;this.render();
   }else if(['release','revise','delete'].includes(selected)){
    const msg=selected==='release'?' verbindlich freigeben?':selected==='revise'?' – Freigabe zurücknehmen? Bestehende Buchungen und Plan-Ist-Zuordnungen bleiben erhalten.':' – Monatsentwurf wirklich löschen? Individuelle Planwerte und übernommene Positionen werden entfernt. Bestehende Buchungen und Vorlagen bleiben erhalten; Zuordnungen oder Entscheidungen sperren das Löschen.';
    if(await window.FTDialog.confirm('Jahresplanung',this.label(month)+msg)&&this.section==='annual')await this.annualRun(selected,[{month}]);
   }
  }catch(error){await window.FTDialog.alert('Jahresplanung',error.message||String(error));}
 }
 bindAnnualButtons(){
  for(const button of this.shadowRoot.querySelectorAll('[data-annual-bulk]'))button.addEventListener('click',()=>this.annualBulk(button.dataset.annualBulk));
  for(const button of this.shadowRoot.querySelectorAll('[data-annual-stage]')){
   const {annualMonth:month,annualStage:stage}=button.dataset,hold=button.classList.contains('annual-stage')&&['planned','released'].includes(stage);
   let timer=null,start=null,long=false;
   const cancel=()=>{clearTimeout(timer);timer=null;start=null;};
   const options=()=>{cancel();long=true;this.annualOptions(month,stage);};
   if(hold){
    button.addEventListener('pointerdown',e=>{if(e.button!==0)return;cancel();long=false;start=[e.clientX,e.clientY];timer=setTimeout(()=>{if(button.isConnected&&this.section==='annual')options();},550);});
    button.addEventListener('pointermove',e=>{if(start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>9)cancel();});
    for(const ev of ['pointerup','pointercancel','pointerleave','lostpointercapture'])button.addEventListener(ev,cancel);
    button.addEventListener('contextmenu',e=>{e.preventDefault();if(!long)options();});
    button.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();options();}});
   }
   button.addEventListener('click',e=>{if(long){long=false;e.preventDefault();return;}this.annualNavigate(month,stage);});
  }
 }

 resetTrendMonths(){
  const today=new Date().toLocaleDateString('sv-SE').slice(0,7);
  this.trendMonths=this.defaultMonths(today);
  this.trendPage=Number(today.slice(0,4))-(this.trendYear||Number(today.slice(0,4)))+2;
  this.trendHidden=new Set();if(this.section==='development')window.FTFilters?.hydrate(this);
 }
 trendSelection(){
  const year=Number(this.month.slice(0,4))||new Date().getFullYear();
  const key=(y,i)=>`${y}-${String(i+1).padStart(2,'0')}`;
  if(this.section==='annual')this.ensureAnnualSelection();else if(this.trendYear!==year||!this.trendMonths){this.trendYear=year;this.resetTrendMonths();}
  const [minPage,maxPage]=this.trendPageLimits();this.trendPage=Math.max(minPage,Math.min(maxPage,this.trendPage));
  const months=[...this.trendMonths].sort(),labels=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
  return `<fieldset class="ft-month-selection ft-trend-selection"><legend data-trend-count>Monatsauswahl · ${months.length}/12</legend><div class="ft-trend-actions"><button type="button" data-trend-action="all">Alle im Jahr</button><button type="button" data-trend-action="invert">Umkehren</button><button type="button" data-trend-action="clear">Leeren</button></div><div class="ft-trend-year-nav"><button type="button" data-trend-year-nav="-1" aria-label="Vorheriges Auswahljahr" ${this.trendPage===minPage?'disabled':''}>‹</button><strong data-trend-year-label>${year-2+this.trendPage}</strong><button type="button" data-trend-year-nav="1" aria-label="Nächstes Auswahljahr" ${this.trendPage===maxPage?'disabled':''}>›</button></div><div class="ft-trend-pages"><div class="months" aria-label="${year-2+this.trendPage}">${labels.map((label,i)=>{const m=key(year-2+this.trendPage,i);return `<label class="month-chip"><input type="checkbox" data-trend-month="${m}" aria-label="${label} ${year-2+this.trendPage}" ${this.trendMonths.has(m)?'checked':''} ${months.length>=12&&!this.trendMonths.has(m)?'disabled':''}><span>${label}</span></label>`;}).join('')}</div></div><p class="note" data-trend-note>${months.length===12?'Maximal 12 Monate · zum Wechseln erst abwählen.':'Jahr wechseln: Pfeile oder wischen'}</p></fieldset>`;

 }
 accountTrendMarkup(){
  this.accountTrendHidden??=new Set();this.accountTrendAnchor=this.month;if(this.data?.account_filter_revision!==1)this.accountTrendHidden.clear();
  const months=[...(this.trendMonths||[])].sort();
  const rows=this.developmentAccounts();
  const prefs=this.getRootNode().host?._preferences||window.FTDesign.current,theme=window.FTDesign.themeFor(prefs),card=theme.card,bg=prefs.profile==='custom'?card:theme.card2,ink=window.FTDesign.readable(theme.ink||window.FTDesign.contrast(bg),bg);
  const color=i=>this.accountColor(i);
  const latestMonth=months[months.length-1],latestValue=a=>{const point=(a.points||[]).find(p=>p.period===latestMonth);return point&&point.balance_cents!=null&&Number.isFinite(Number(point.balance_cents))?Number(point.balance_cents):null;};
  // Fix one order for the full selected time range; missing newest values go last.
  const visible=rows.filter(a=>!this.accountTrendHidden.has(a.id)).sort((a,b)=>{const av=latestValue(a),bv=latestValue(b);if(av===null)return bv===null?0:1;if(bv===null)return -1;return bv-av;});
  const data=months.map(m=>{let positive=0,negative=0;const layers=new Map();for(const a of visible){const point=(a.points||[]).find(p=>p.period===m);if(!point)continue;const value=Number(point.balance_cents),positiveBase=positive,negativeBase=negative;positive+=Math.max(0,value);negative+=Math.min(0,value);layers.set(a.id,{point,value,positiveBase,negativeBase,positiveTop:positive,negativeTop:negative});}return {positive,negative,layers};});
  const vals=data.flatMap(d=>[d.positive,d.negative]).filter((_,i)=>data[Math.floor(i/2)].layers.size),rawLo=Math.min(0,...vals),rawHi=Math.max(0,...vals),rough=Math.max(100,(rawHi-rawLo)/5),power=10**Math.floor(Math.log10(rough)),step=([1,2,2.5,5,10].find(n=>n*power>=rough)||10)*power,lo=Math.floor(rawLo/step)*step,hi=Math.max(lo+step,Math.ceil(rawHi/step)*step);
  const x=i=>months.length===1?200:64+i*276/Math.max(1,months.length-1),y=v=>14+(hi-v)*170/(hi-lo);
  const labels=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
  const consecutive=(a,b)=>(Number(b.slice(0,4))*12+Number(b.slice(5)))-(Number(a.slice(0,4))*12+Number(a.slice(5)))===1;
  const sameCoverage=(a,b)=>a.layers.size===b.layers.size&&[...a.layers.keys()].every(id=>b.layers.has(id));
  const line=rows.map((a,j)=>{if(this.accountTrendHidden.has(a.id))return '';return months.map((m,i)=>{const layer=data[i].layers.get(a.id);if(!layer)return '';const prev=i&&consecutive(months[i-1],m)&&sameCoverage(data[i-1],data[i])?data[i-1].layers.get(a.id):null;
    const detail=`${a.owner} · ${a.bank} ${a.name} · ${labels[Number(m.slice(5))-1]} ${m.slice(0,4)} · ${this.money(layer.value)} · ${layer.point.source}`;
    const area=prev?['positive','negative'].map(side=>{const base=side+'Base',top=side+'Top';if(prev[base]===prev[top]&&layer[base]===layer[top])return '';return `<polygon points="${x(i-1)},${y(prev[base])} ${x(i)},${y(layer[base])} ${x(i)},${y(layer[top])} ${x(i-1)},${y(prev[top])}" fill="url(#ft-account-gradient-${j})" stroke="${color(j)}" stroke-opacity=".8" stroke-width="1" vector-effect="non-scaling-stroke"/>`;}).join(''):'';
    const top=layer.value<0?layer.negativeTop:layer.positiveTop;
    return `${area}<g class="ft-trend-point" data-account-point="${this.esc(detail)}" tabindex="0" role="button" aria-label="${this.esc(detail)}"><title>${this.esc(detail)}</title><circle cx="${x(i)}" cy="${y(top)}" r="7" fill="transparent"/><circle cx="${x(i)}" cy="${y(top)}" r="1.7" fill="${color(j)}"/></g>`;}).join('');}).join('');
  const gradients=rows.map((a,j)=>`<linearGradient id="ft-account-gradient-${j}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${color(j)}" stop-opacity=".76"/><stop offset="100%" stop-color="${color(j)}" stop-opacity=".24"/></linearGradient>`).join('');
  this.accountTrendDetails=months.map((month,i)=>{const d=data[i];if(!d.layers.size)return `<strong>${this.esc(this.label(month))}</strong><p>Keine Kontostände vorhanden.</p>`;const items=rows.map((a,j)=>({a,j,layer:d.layers.get(a.id)})).filter(x=>x.layer);const missing=visible.length-items.length;return `<div class="ft-account-popup-head"><strong>${this.esc(this.label(month))}</strong><button type="button" data-account-popup-close aria-label="Details schließen">×</button></div><div class="ft-account-popup-rows">${items.map(({a,j,layer})=>`<div><span style="color:${color(j)}">${this.esc([a.owner,a.bank,a.name].filter(Boolean).join(' · '))}</span><strong>${this.money(layer.value)}</strong><small>${this.esc(layer.point.source||'')}</small></div>`).join('')}</div><div class="ft-account-popup-total"><span>Summe sichtbarer Konten</span><strong>${this.money(d.positive+d.negative)}</strong></div>${missing?`<small>${missing} Konten ohne Wert in diesem Monat.</small>`:''}`;});
  return `<p class="section-sub">Abgeschlossene Monate: bestätigter Kontostand · sonst berechneter Buchungsstand. Aktueller Monat: Stand heute. Positive und negative Kontostände getrennt gestapelt; fehlende Werte unterbrechen die Fläche.</p><section class="ft-trend-chart"><div class="ft-trend-plot ft-account-plot" data-account-plot style="--ft-plot-bg:${bg};--ft-plot-text:${ink}"><svg data-zoom="64,340,14,184,${lo},${hi}" data-periods="${months.join(',')}" class="ft-trend-svg" viewBox="0 0 360 194" role="img" aria-label="Gestapelte Kontostände nach Monat"><defs>${gradients}</defs>${!vals.length?'<text x="180" y="98" text-anchor="middle">Keine Daten für die Auswahl.</text>':`${Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>{const v=lo+i*step;return `<line x1="64" x2="340" y1="${y(v)}" y2="${y(v)}" stroke="var(--ft-card-good)" stroke-opacity=".25" stroke-dasharray="3 4"/><text x="59" y="${y(v)+3.5}" text-anchor="end">${this.esc(this.short(v))} €</text>`;}).join('')}<g data-series-layer="">${line}<line data-account-crosshair x1="0" x2="0" y1="14" y2="184" stroke="${ink}" stroke-opacity=".6" stroke-width=".8" visibility="hidden"/>${months.map((m,i)=>`<rect data-account-month="${i}" data-account-x="${x(i)}" x="${i===0?64:(x(i-1)+x(i))/2}" y="14" width="${months.length===1?276:(i===months.length-1?340:(x(i)+x(i+1))/2)-(i===0?64:(x(i-1)+x(i))/2)}" height="170" fill="transparent" tabindex="0" role="button" aria-label="${this.esc(this.label(m))}: Kontostände anzeigen"/>`).join('')}</g>`}</svg><div class="ft-trend-axis" aria-label="Ausgewählte Monate">${months.map((m,i)=>`<span style="left:${x(i)/360*100}%" title="${this.esc(this.label(m))}">${labels[Number(m.slice(5))-1]}</span>`).join('')}</div><p class="ft-trend-detail">Monat antippen: Konten und Summe anzeigen.</p><div class="ft-account-popup" data-account-popup hidden></div></div></section>`;
 }
 bindAccountTrend(){
  window.FTBindZoom?.(this.shadowRoot);
  const body=this.shadowRoot.querySelector('[data-dev-body="accounts"]');if(!body)return;
  const plot=body.querySelector('[data-account-plot]'),popup=plot?.querySelector('[data-account-popup]'),cross=plot?.querySelector('[data-account-crosshair]');
  const show=target=>{if(!target||!popup)return;const i=Number(target.dataset.accountMonth);if(!Number.isInteger(i)||!this.accountTrendDetails?.[i])return;popup.innerHTML=this.accountTrendDetails[i];popup.hidden=false;cross?.setAttribute('x1',target.dataset.accountX);cross?.setAttribute('x2',target.dataset.accountX);cross?.setAttribute('visibility','visible');popup.querySelector('[data-account-popup-close]')?.addEventListener('click',()=>{popup.hidden=true;cross?.setAttribute('visibility','hidden');});};
  plot?.querySelectorAll('[data-account-month]').forEach(target=>{target.addEventListener('click',()=>show(target));target.addEventListener('focus',()=>show(target));target.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')show(target);});target.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show(target);}if(e.key==='Escape'){popup.hidden=true;cross?.setAttribute('visibility','hidden');}});});
 }

 planStatusLabel(status){return ({none:'Kein Entwurf',draft:'Entwurf',released:'Freigegeben'})[status]||(status?'Unbekannt':'Lädt …');}
 previousMonth(m){const [y,n]=m.split('-').map(Number);return n===1?`${y-1}-12`:`${y}-${String(n-1).padStart(2,'0')}`;}
 nextMonth(m){const [y,n]=m.split('-').map(Number);return n===12?`${y+1}-01`:`${y}-${String(n+1).padStart(2,'0')}`;}
 templateComparison(preview){
  const describe=v=>[this.money(v.amount_cents),v.category||'Ohne Kategorie',v.account||'Ohne Konto',v.target?'→ '+v.target:'',v.debit_enabled?'Lastschrift am '+v.debit_day+'. · '+(v.debit_automatic?'automatisch':'manuell'):''].filter(Boolean).join(' · ');
  const kinds={income:'Einnahme',expense:'Ausgabe',saving_transfer:'Umbuchung'};
  const rows=preview.changes.map((c,i)=>{
   const action=!c.old?'Ergänzen':!c.new?'Entfernen':'Aktualisieren';
   const checked=c.old&&c.new&&!c.custom&&!c.blocked&&!c.old.debit_enabled&&!c.new.debit_enabled;
   return `<label class="sync-row"><input type="checkbox" value="${i}" ${c.blocked?'disabled':checked?'checked':''}><span><strong>${action} · ${this.esc(c.name)}</strong><small>${kinds[c.kind]}${c.custom?' · Individuell angepasst':''}</small>
    ${c.old?`<span>Entwurf · ${this.esc(describe(c.old))}</span>`:''}
    ${c.new?`<span>Vorlage · ${this.esc(describe(c.new))}</span>`:'<small>Für diesen Monat nicht mehr gültig</small>'}
    ${c.blocked?`<small>Geschützt · ${this.esc(c.blocked)}</small>`:''}</span></label>`;
  }).join('');
  return `<div class="statusline"><h2 class="section-title">Vorlagenabgleich · ${this.esc(this.label(preview.month))}</h2><button type="button" data-sync-close aria-label="Schließen">×</button></div>
   <p class="note">Nur markierte Positionen werden übernommen. Prüfe Ergänzungen, auch früher abgewählte Vorlagen können hier erscheinen. Manuell hinzugefügte Positionen bleiben erhalten.</p>
   ${rows}<div class="ft-harmonized-actions"><button type="button" data-sync-close>Abbrechen</button><button type="button" class="primary" data-sync-apply>Übernehmen</button></div>`;
 }
 async compareTemplate(button){
  const month=this.month,root=this.shadowRoot;
  const call=(op,extra={})=>this._hass.callWS({type:'finance_tracker/plan_edit',op,data:{month,...extra}});
  const current=()=>button.isConnected&&this.section==='planning'&&this.month===month;
  button.disabled=true;
  try{
   const preview=await call('template_preview');
   if(!current())return;
   if(!preview.changes.length){await window.FTDialog.alert('Monatsvorlage','Für '+this.label(month)+' gibt es keine Abweichungen zur Monatsvorlage.');return;}
   const box=document.createElement('section');
   box.className='panel sync-preview';box.tabIndex=-1;box.id='template-comparison';
   box.innerHTML=this.templateComparison(preview);
   button.closest('.plan-status-card').after(box);
   const apply=box.querySelector('[data-sync-apply]');
   const selected=()=>[...box.querySelectorAll('input:checked:not(:disabled)')].map(b=>preview.changes[Number(b.value)].id);
   const update=()=>{const count=selected().length;apply.disabled=!count;apply.textContent='Übernehmen ('+count+')';};
   const close=()=>{box.remove();button.disabled=false;button.focus({preventScroll:true});};
   box.querySelectorAll('[data-sync-close]').forEach(b=>b.onclick=close);
   box.onchange=update;update();
   box.onkeydown=e=>{if(e.key==='Escape'&&!box.inert)close();};
   apply.onclick=async()=>{
    const ids=selected();if(!current()||!ids.length||box.inert)return;
    box.inert=true;
    try{
     if(!await window.FTDialog.confirm('Entwurf aktualisieren',this.label(month)+' · '+ids.length+' ausgewählte Änderungen übernehmen? Der Plan bleibt ein Entwurf.'))return;
     if(!current()||!box.isConnected)return;
     const result=await call('template_sync',{preview,selected:ids});
     if(current()){close();await this.refresh();}
     await window.FTDialog.alert('Entwurf aktualisiert',this.label(month)+' · Übernommene Änderungen: '+result.updated);
    }catch(err){if(current())close();await window.FTDialog.alert('Vorlagenabgleich',err.message||String(err));}
    finally{box.inert=false;}
   };
   box.focus({preventScroll:true});box.scrollIntoView({block:'start'});
  }catch(err){if(current())await window.FTDialog.alert('Vorlagenabgleich',err.message||String(err));}
  finally{if(!root.getElementById('template-comparison'))button.disabled=false;}
 }
 async planAction(op,extra={}){try{await this._hass.callWS({type:'finance_tracker/plan_edit',op,data:{month:this.month,...extra}});await this.refresh();}catch(e){await window.FTDialog.alert('Finanzplanung',e.message||String(e));}}
 async createSelectedPlan(target){const annual=this.section==='annual';if(annual&&this._annualActionBusy)return;const tids=[...this.shadowRoot.querySelectorAll('[data-include-template]:checked')].map(x=>x.value);if(annual){this.showDraftPicker=false;this.render();await this.annualRun('create',[{month:target,template_ids:tids,mode:'template'}]);return;}try{await this._hass.callWS({type:'finance_tracker/plan_edit',op:'create',data:{month:target,template_ids:tids,mode:'template'}});if(annual&&this.section!=='annual')return;this.showDraftPicker=false;if(!annual)this.month=target;await this.refresh();}catch(e){await window.FTDialog.alert('Finanzplanung',e.message||String(e));}}
 monthGrid(chosen=[],start=this.month,count=18){let a=[];let d=new Date(+start.slice(0,4),+start.slice(5)-1,1);for(let i=0;i<count;i++){const x=new Date(d.getFullYear(),d.getMonth()+i,1);const m=x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0');a.push(`<label style="display:inline-flex;gap:5px;align-items:center;padding:6px 9px;border:1px solid var(--ft-divider);border-radius:9px"><input type="checkbox" name="months" value="${m}" ${chosen.includes(m)?'checked':''}>${this.esc(this.label(m))}</label>`);}return `<div style="display:flex;flex-wrap:wrap;gap:6px">${a.join('')}</div>`;}

 planAccountChoices(chosen){if(this.accountMetaError)return '<option value="" disabled>Kontenstammdaten nicht verfügbar – erneut laden</option>';const accounts=this.planInfo?.accounts||[];const owner=a=>this.accountMeta[a.id]?.owner||'Nicht zugeordnet';const bank=a=>this.accountMeta[a.id]?.bank||'Ohne Bankangabe';const label=a=>this.accountMeta[a.id]?.display_name||a.name;const owners=[...new Set([...(this.accountOwners||[]).map(o=>o.name),...accounts.map(owner)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de',{sensitivity:'base'}));return owners.map(o=>{const arr=accounts.filter(a=>owner(a)===o).sort((a,b)=>bank(a).localeCompare(bank(b),'de')||label(a).localeCompare(label(b),'de'));return arr.length?`<optgroup label="${this.esc(o)}">${arr.map(a=>`<option value="${this.esc(a.id)}" ${chosen===a.id?'selected':''}>${this.esc(bank(a)+' · '+label(a))}</option>`).join('')}</optgroup>`:'';}).join('');}
 async editPlan(id){try{this.editPosition=id;this.render();const editor=this.shadowRoot.getElementById('plan-position-editor');if(!editor)throw new Error('Editor für diese Planposition nicht erzeugt');editor.scrollIntoView({behavior:'smooth',block:'center'});}catch(e){this.editPosition=null;this.error='Bearbeitung konnte nicht geöffnet werden: '+(e.message||String(e));this.render();}}
 async savePlanPosition(event){
  event.preventDefault();
  const form=event.currentTarget instanceof HTMLFormElement?event.currentTarget:(event.target instanceof HTMLFormElement?event.target:null);
  if(!form){await window.FTDialog.alert('Finanzplanung','Planformular ist nicht verfügbar');return;}
  const amountField=form.elements.namedItem('amount_eur');
  const accountField=form.elements.namedItem('account_id');
  const toAccountField=form.elements.namedItem('to_account_id');
  const categoryField=form.elements.namedItem('category_id');
  const debitEnabled=!!form.elements.namedItem('debit_enabled')?.checked;
  const debitAutomatic=!!form.elements.namedItem('debit_automatic')?.checked;
  const debitDay=Number(form.elements.namedItem('debit_day')?.value||0);
  if(debitEnabled&&(!accountField?.value||debitDay<1||debitDay>31)){
   await window.FTDialog.alert('Lastschrift','Bitte Konto und gültigen Abbuchungstag angeben');return;
  }
  if(debitEnabled&&this.data?.rows?.find(r=>r.position_id===this.editPosition)?.kind==='saving_transfer'&&(!toAccountField?.value||toAccountField.value===accountField.value)){
   await window.FTDialog.alert('Lastschrift','Zwei unterschiedliche Konten erforderlich');return;
  }

  const id=this.editPosition;
  const raw=window.FTAmountText(amountField?.value||'');
  if(!/^-?\d+(\.\d{1,2})?$/.test(raw)){await window.FTDialog.alert('Finanzplanung','Ungültiger Eurobetrag');return;}
  if(this.accountMetaError){await window.FTDialog.alert('Kontenstammdaten', 'Kontenstammdaten konnten nicht geladen werden. Bitte Ansicht aktualisieren, bevor Kontozuordnungen geändert werden.');return;}
  const accountId=String(accountField?.value||'');
  const toAccountId=String(toAccountField?.value||'');
  const categoryId=String(categoryField?.value||'');
  const previousDebit=this.planInfo?.debit_positions?.[id]||this.planInfo?.debit_templates?.[id?.slice(4)]||{};
  const debitChanged=(Boolean(previousDebit.enabled)&&String(this.planInfo?.account_assignments?.[id]||'')!==accountId)||Boolean(previousDebit.enabled)!==debitEnabled||Boolean(previousDebit.automatic)!==debitAutomatic||Number(previousDebit.day||0)!==(debitEnabled?debitDay:0)||
    (Boolean(previousDebit.enabled)&&(String(previousDebit.account_id||this.planInfo?.account_assignments?.[id]||'')!==accountId||String(previousDebit.to_account_id||this.planInfo?.manual_transfer_targets?.[id]||'')!==toAccountId));

  if(debitEnabled&&debitAutomatic&&debitChanged){
   if(!await window.FTDialog.confirm('Lastschrift-Automatik','Nach Freigabe des Monatsplans können fällige Positionen automatisch verbucht werden. Bitte prüfe Konto, Abbuchungstag und bereits vorhandene Buchungen. Fortfahren?'))return;
  }
  try{
   await this._hass.callWS({type:'finance_tracker/plan_edit',op:'save',data:{month:this.month,position_id:id,amount_cents:(()=>{const kind=this.data?.rows?.find(r=>r.position_id===id)?.kind||this.planInfo?.positions?.find(r=>r.id===id)?.kind;const cents=Math.round(Math.abs(Number(raw))*100);return kind==='expense'?-cents:kind==='income'?cents:Math.round(Number(raw)*100);})(),account_id:accountId,to_account_id:toAccountId||undefined,category_id:categoryId||null,...(debitChanged?{debit_enabled:debitEnabled,debit_automatic:debitAutomatic,debit_day:debitDay}:{})}});
   this.editPosition=null;
   await this.refresh();
  }catch(e){await window.FTDialog.alert('Finanzplanung',e.message||String(e));}
 }


    monthPickerMarkup(){return `<div class="ft-month-picker"><button type="button" id="month-open" class="ft-month-trigger" aria-haspopup="dialog" aria-label="Monat auswählen">${this.esc(this.label(this.month))} <span aria-hidden="true">⌄</span></button></div><div id="ft-month-overlay" class="ft-month-overlay" hidden></div>`;}
   
 openMonthGrid(){
  const select=this.shadowRoot.getElementById('month');if(!select)return;
  let overlay=this.shadowRoot.getElementById('ft-month-overlay');
  if(!overlay){overlay=document.createElement('div');overlay.id='ft-month-overlay';overlay.className='ft-month-overlay';this.shadowRoot.append(overlay);}
  let year=Number((this.month||new Date().toISOString().slice(0,7)).slice(0,4));
  const draw=()=>{
   overlay.hidden=false;
   overlay.innerHTML=`<div class="ft-month-backdrop" data-ft-close></div><section class="ft-month-dialog" role="dialog" aria-modal="true" aria-label="Monat auswählen"><div class="ft-month-top"><strong>Monat auswählen</strong><button type="button" data-ft-close aria-label="Schließen">×</button></div><div class="ft-harmonized-actions" style="justify-content:space-between;margin:12px 0"><button type="button" data-ft-year="-1" >‹</button><strong>${year}</strong><button type="button" data-ft-year="1" >›</button></div><div class="month-grid-standard">${Array.from({length:12},(_,i)=>{const m=year+'-'+String(i+1).padStart(2,'0');const label=new Date(year,i,1).toLocaleDateString('de-DE',{month:'short'});return `<button type="button" data-ft-month="${m}" aria-selected="${m===this.month}" >${label}</button>`;}).join('')}</div><div class="ft-harmonized-actions" style="margin-top:14px"><button type="button" data-ft-close>Abbrechen</button></div></section>`;
   window.FTMonthDialog.open(overlay,this.shadowRoot.querySelector('#month-open,#month-grid-open'));
   overlay.querySelectorAll('[data-ft-year]').forEach(b=>b.addEventListener('click',()=>{year+=Number(b.dataset.ftYear);draw();}));
   overlay.querySelectorAll('[data-ft-month]').forEach(b=>b.addEventListener('click',()=>{const m=b.dataset.ftMonth;if(!select.querySelector('option[value=\"'+m+'\"]'))select.add(new Option(this.label(m),m));overlay.hidden=true;select.value=m;select.dispatchEvent(new Event('change',{bubbles:true}));}));
  };draw();
 }
 bookingAccount(t){
  const id=t.account_id,meta=this.accountMeta?.[id];
  const name=meta?.display_name||this.planInfo?.accounts?.find(a=>a.id===id)?.name||this.data?.account_trends?.accounts?.find(a=>a.id===id)?.name;
  return [name,meta?.owner,meta?.bank].filter(Boolean).join(' · ')||'Konto unbekannt';
 }
 matchForm(positionId='',transactionId=''){
  const rows=this.planActual?.positions||[],txs=this.planActual?.transactions||[];
  const selectedPos=rows.find(p=>p.position_id===positionId);
  const selectedTx=txs.find(t=>t.id===transactionId);
  const kind=selectedPos?.kind||(selectedTx?.kind==='transfer'?'saving_transfer':selectedTx?.kind);
  const availableTx=txs.filter(t=>t.unallocated_cents>0&&(!kind||(t.kind==='transfer'?'saving_transfer':t.kind)===kind));
  const availablePos=rows.filter(p=>!kind||p.kind===kind);
  const posOptions='<option value="">Position auswählen</option>'+availablePos.map(p=>`<option value="${this.esc(p.position_id)}" ${p.position_id===positionId?'selected':''}>${this.esc(p.name)} · Rest ${this.money(p.remaining_cents)}</option>`).join('');
  const txOptions='<option value="">Buchung auswählen</option>'+availableTx.map(t=>`<option value="${this.esc(t.id)}" ${t.id===transactionId?'selected':''}>${this.esc(window.FTDisplayDate(t.booked,true))} · ${this.esc(t.description)} · ${this.esc(this.bookingAccount(t))} · frei ${this.money(t.unallocated_cents)}</option>`).join('');
  const positionLabel=selectedPos?.name||'Position auswählen';
  const txLabel=selectedTx?`${window.FTDisplayDate(selectedTx.booked,true)} · ${selectedTx.description} · ${this.bookingAccount(selectedTx)}`:'Buchung auswählen';
  return `<form id="plan-actual-form" class="match-inline-form"><div class="match-title"><strong>Planposition und Buchung verknüpfen</strong><button type="button" id="cancel-actual" aria-label="Schließen">×</button></div><label>Planposition<div class="match-picker"><select class="match-native" name="position_id" id="match-position" required>${posOptions}</select><button type="button" class="match-trigger" data-match-open="match-position"><span id="match-position-label">${this.esc(positionLabel)}</span><span>⌄</span></button></div></label><label>Ist-Buchung<div class="match-picker"><select class="match-native" name="transaction_id" id="match-transaction" required>${txOptions}</select><button type="button" class="match-trigger" data-match-open="match-transaction"><span id="match-transaction-label">${this.esc(txLabel)}</span><span>⌄</span></button></div></label><label>Zuordnungsbetrag (€)<input name="amount_eur" inputmode="decimal" placeholder="z. B. 85,00" required value="${selectedTx&&selectedPos?(Math.min(Math.abs(selectedTx.unallocated_cents),Math.abs(selectedPos.remaining_cents))/100).toFixed(2).replace('.',','):''}"/></label><p class="note">Die Zuordnung verändert weder die Buchung noch den Planwert. Teilbeträge sind möglich.</p><div class="controls"><button type="submit" class="match-submit">Zuordnung speichern</button></div></form>`;
 }
 openMatchPicker(field){
  const select=this.shadowRoot.getElementById(field);if(!select)return;
  this.shadowRoot.querySelectorAll('.match-overlay').forEach(n=>n.remove());const modal=document.createElement('div');modal.className='match-overlay';this.shadowRoot.append(modal);
  const accountField=field.includes('account')||field==='manual-target'||field==='edit-plan-target';
  const categoryField=field.includes('category');
  const kindField=field==='manual-kind';
  const accountMeta=this.accountMeta||{};
  const accounts=this.planInfo?.accounts||[];
  const owner=a=>accountMeta[a.id]?.owner||'Nicht zugeordnet';
  const bank=a=>accountMeta[a.id]?.bank||'Ohne Bankangabe';
  const display=a=>accountMeta[a.id]?.display_name||a.name;
  const accountOrder=[...new Set([...(this.accountOwners||[]).map(o=>o.name),...accounts.map(owner)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de',{sensitivity:'base'}));
  const orderedAccounts=[...accounts].sort((a,b)=>{const ia=accountOrder.indexOf(owner(a)),ib=accountOrder.indexOf(owner(b));return (ia<0?99:ia)-(ib<0?99:ib)||bank(a).localeCompare(bank(b),'de')||display(a).localeCompare(display(b),'de');});
  const selectedOptions=[...select.options];
  const options=accountField?[...selectedOptions.filter(o=>!o.value).map(o=>({id:o.value,label:o.textContent})) ,...orderedAccounts.filter(a=>selectedOptions.some(o=>o.value===a.id)).map(a=>({id:a.id,label:owner(a)+' · '+bank(a)+' · '+display(a),group:owner(a)}))]:selectedOptions.map(o=>({id:o.value,label:o.textContent,group:categoryField?(o.textContent.includes(' · ')?o.textContent.split(' · ')[0]:'Ohne Oberkategorie'):''}));
  modal.innerHTML=`<div class="match-backdrop" data-match-close></div><section class="match-dialog" role="dialog" aria-modal="true" aria-label="${field==='match-position'?'Planposition':accountField?'Konto':categoryField?'Kategorie':kindField?'Art':'Buchung'} auswählen"><header><strong>${field==='match-position'?'Planposition':accountField?'Konto':categoryField?'Kategorie':kindField?'Art':'Buchung'} auswählen</strong><button type="button" data-match-close aria-label="Schließen">×</button></header><input type="search" placeholder="Suchen …" aria-label="Einträge suchen"><div class="match-options">${options.map((o,i)=>`${o.group&&o.group!==options[i-1]?.group?`<div class="match-group">${this.esc(o.group)}</div>`:''}<button type="button" class="match-option ${select.value===o.id?'selected':''}" data-match-value="${this.esc(o.id)}" data-search="${this.esc(o.label.toLocaleLowerCase('de'))}"><span>${this.esc(o.label)}</span><span>${select.value===o.id?'✓':''}</span></button>`).join('')}</div><div class="ft-harmonized-actions" style="padding:12px"><button type="button" data-match-close>Abbrechen</button></div></section>`;
  const close=()=>modal.remove();modal.querySelectorAll('[data-match-close]').forEach(b=>b.addEventListener('click',close));
  modal.querySelectorAll('[data-match-value]').forEach(b=>b.addEventListener('click',()=>{select.value=b.dataset.matchValue;const title=this.shadowRoot.getElementById(field+'-label');if(title)title.textContent=select.selectedOptions[0]?.textContent||'Bitte auswählen';select.dispatchEvent(new Event('change',{bubbles:true}));close();}));
  modal.querySelector('input').addEventListener('input',e=>{const q=e.target.value.toLocaleLowerCase('de');modal.querySelectorAll('[data-search]').forEach(b=>b.hidden=!b.dataset.search.includes(q));});if(window.matchMedia?.('(pointer:fine)').matches)modal.querySelector('input').focus({preventScroll:true});
 }

 actualGroups(){
  const categories=new Map((this.templateCategories||[]).map(c=>[c.id,c]));
  const definitions=[['expense','Ausgaben'],['income','Einnahmen'],['saving_transfer','Umbuchungen']];
  return definitions.map(([kind,label])=>{
   const items=(this.planActual?.positions||[]).filter(p=>p.kind===kind&&window.FTFilters?.matches(this,p)!==false).map(p=>({...p,_category:categories.get(p.category_id)})).sort((a,b)=>{
    const ac=a._category?.group||a._category?.name||'Ohne Kategorie',bc=b._category?.group||b._category?.name||'Ohne Kategorie';
    return ac.localeCompare(bc,'de')||a.name.localeCompare(b.name,'de');
   });
   return {kind,label,items,plan:items.reduce((sum,p)=>sum+Math.abs(Number(p.plan_cents)||0),0),actual:items.reduce((sum,p)=>sum+Math.abs(Number(p.actual_cents)||0),0)};
  });
 }
 renderUnassignedBookings(fmt){
  return this.planActual.transactions.filter(t=>t.unallocated_cents>0&&window.FTFilters?.matches(this,t)!==false).map(t=>`<div class="plan-actual-link ft-actual-unassigned"><div class="ft-unassigned-main"><strong>${this.esc(t.description||'Ohne Bezeichnung')}</strong><small>${this.esc(window.FTDisplayDate(t.booked,true))} · ${({income:'Einnahme',expense:'Ausgabe',transfer:'Umbuchung'})[t.kind]||'Buchung'}</small><small>${this.esc(this.bookingAccount(t))}</small></div><div class="ft-unassigned-side"><div class="ft-unassigned-amount"><small>Offen</small><strong>${fmt(t.unallocated_cents)}</strong></div><button type="button" data-match-transaction="${this.esc(t.id)}" aria-label="${this.esc(t.description||'Buchung')} zuordnen">Zuordnen</button></div></div>${this.matchTransaction===t.id?this.matchForm(this.matchPosition,t.id):''}`).join('')||`<p class="note">${this.planActual.transactions.length?'Alle Buchungen sind vollständig zugeordnet.':'Keine Buchungen in diesem Monat.'}</p>`;
 }
 categoryUnmappedMarkup(){
  const items=Array.isArray(this.categoryData?.unmapped)?this.categoryData.unmapped:[];
  if(!items.length)return '';
  const groups=[['expense','Ausgaben'],['income','Einnahmen']];
  if(items.some(x=>x.kind!=='expense'&&x.kind!=='income'))groups.push(['other','Weitere Positionen']);
  const rows=groups.map(([kind,label])=>{
   const entries=items.filter(x=>kind==='other'?x.kind!=='expense'&&x.kind!=='income':x.kind===kind).slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'de'));
   return entries.length?`<section class="plan-unmapped-section"><h4>${label}</h4><ul>${entries.map(x=>`<li>${x.position_id?`<button type="button" class="plan-unmapped-link" data-unmapped-position="${this.esc(x.position_id)}"><span>${this.esc(x.name||'Ohne Bezeichnung')}</span><span aria-hidden="true">›</span></button>`:this.esc(x.name||'Ohne Bezeichnung')}</li>`).join('')}</ul></section>`:'';
  }).join('');
  const open=!!this.unmappedOpen;
  return `<div class="plan-unmapped"><button type="button" class="ft-list-group-toggle" data-unmapped-toggle aria-expanded="${open}" aria-controls="plan-unmapped-content"><span>Nicht zugeordnet · ${items.length} ${items.length===1?'Position':'Positionen'}</span><span class="ft-list-group-symbol" aria-hidden="true">${open?'−':'+'}</span></button><p class="plan-unmapped-note">Für diese Positionen fehlt eine gültige Kategorie im Monatsplan. Tippe auf eine Position, um sie zu prüfen.</p><div id="plan-unmapped-content" ${open?'':'hidden'}>${rows}</div></div>`;
 }
 actualGroupsMarkup(fmt){
  return this.actualGroups().map(g=>{
   const rest=g.plan-g.actual,groupState=window.FTPlanActualState(g.kind,g.plan,g.actual);
   const items=g.items.map(p=>{const plan=Math.abs(Number(p.plan_cents)||0),actual=Math.abs(Number(p.actual_cents)||0),remaining=plan-actual,state=window.FTPlanActualState(p.kind,plan,actual);const category=p._category?.name||p._category?.group||'';return `<fieldset class="plan-actual-item"><legend class="plan-actual-title">${this.esc(p.name)}</legend><div class="plan-actual-content"><div class="plan-actual-head"><span>${category?`<small class="ft-actual-position-category">${this.esc(category)}</small>`:''}</span><span class="badge ft-plan-status" data-ft-plan-tone="${state.tone}">${state.label}</span></div><div class="plan-actual-numbers"><span>Plan <b>${fmt(plan)}</b></span><span>Ist <b>${fmt(actual)}</b></span><span>Rest <b>${fmt(remaining)}</b></span></div><div class="plan-actual-track" data-ft-plan-tone="${state.tone}" title="${state.label}"><div style="width:${state.width}%"></div></div>${(p.links||[]).map(l=>`<div class="plan-actual-link"><span>${this.esc(window.FTDisplayDate(l.booked,true))} · ${this.esc(l.description)} · ${fmt(l.amount_cents)}<br><small>${this.esc(this.bookingAccount(l))}</small></span><div class="ft-actual-booking-actions"><button type="button" class="ft-pencil" data-actual-edit="${this.esc(l.transaction_id)}" title="Buchung bearbeiten" aria-label="Buchung bearbeiten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-.8L19.2 8a2.1 2.1 0 0 0-3-3L5 16.2 4 20ZM14.5 6.7l2.8 2.8"/></svg></button><button class="ft-trash" type="button" data-actual-void="${this.esc(l.transaction_id)}" title="Buchung stornieren" aria-label="Buchung stornieren"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></svg></button><button type="button" data-remove-link="${this.esc(l.id)}" title="Nur Zuordnung entfernen" aria-label="Nur Zuordnung entfernen">✕</button></div></div>`).join('')}<button type="button" data-match-position="${this.esc(p.position_id)}">+ Buchung zuordnen</button>${this.matchPosition===p.position_id&&!this.matchTransaction?this.matchForm(p.position_id,''):''}</div></fieldset>`;}).join('')||'<p class="note">Keine Positionen vorhanden.</p>';
   return `<section class="panel ft-actual-kind-card"><div class="ft-actual-kind-head"><span><h3>${this.esc(g.label)}</h3><small>${g.items.length} ${g.items.length===1?'Position':'Positionen'}</small></span><div class="ft-actual-summary"><span>Plan <b>${fmt(g.plan)}</b></span><span>Ist <b>${fmt(g.actual)}</b></span><span class="ft-plan-status" data-ft-plan-tone="${groupState.tone}">${rest===0?groupState.label:rest<0?groupState.label:'Offen'} <b>${fmt(Math.abs(rest))}</b></span></div></div><div class="plan-actual-track ft-actual-group-track" data-ft-plan-tone="${groupState.tone}" role="progressbar" aria-label="Erfüllungsgrad ${this.esc(g.label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${groupState.width}" aria-valuetext="${groupState.label}"><div style="width:${groupState.width}%"></div></div><div class="ft-actual-kind-items">${items}</div></section>`;
  }).join('');
 }
 selectPositionTab(kind,focus=false){
  const tabs=[...this.shadowRoot.querySelectorAll('[data-position-tab]')];
  const target=tabs.find(b=>b.dataset.positionTab===kind);
  if(!target)return;
  this.positionTab=kind;
  for(const b of tabs){b.tabIndex=b===target?0:-1;b.setAttribute('aria-selected',String(b===target));}
  for(const pane of this.shadowRoot.querySelectorAll('[data-position-pane]'))pane.hidden=pane.dataset.positionPane!==kind;
  if(focus)target.focus({preventScroll:true});
 }
 render(){if(this.section==='development')window.FTFilters?.hydrate(this);const positionKinds=['expense','income','saving_transfer'];this.expandedPositionGroups??=new Set();const d=this.data,monthResult=this.resultRow(d?.balance_results?.find(r=>r.period===this.month)),t=d?.totals_cents||{},income=t.income||0,expense=t.expense||0,net=income+expense;const previousResult=this.resultRow(d?.balance_results?.find(r=>r.period===this.shiftMonth(this.month||new Date().toLocaleDateString('sv-SE').slice(0,7),-1)));const months=this.trend();const selected=months.find(x=>x.period===this.month);const idx=months.findIndex(x=>x.period===this.month);const prev=idx>0?months[idx-1]:null;const previousNet=d?.balance_revision===1?this.balanceNet(previousResult):prev?prev.income+prev.expense:null;const fmt=x=>this.money(x);const rowkind={income:'Einnahmen',expense:'Ausgaben',saving_transfer:'Umbuchungen',derived:'Berechnete Werte',household_aggregate:'Haushaltsbuch',clearing:'Verrechnung',status:'Status'};const categoryById=new Map((this.templateCategories||[]).map(c=>[c.id,c]));const catFor=r=>{const id=this.planInfo?.categories?.[r.position_id]??(r.position_id?.startsWith('tpl:')?this.planInfo?.template_items?.find(t=>'tpl:'+t.template_id===r.position_id)?.category_id:null)??this.planInfo?.mapped_categories?.[r.position_id];return categoryById.get(id);};const rows=(d?.rows||[]).filter(r=>['expense','income','saving_transfer'].includes(r.kind)).map(r=>({...r,_category:catFor(r)})).filter(r=>this.section!=='planning'||window.FTFilters?.matches(this,{...r,category_id:r._category?.id,account_id:this.planInfo?.account_assignments?.[r.position_id]??r.account_id,to_account_id:this.planInfo?.manual_transfer_targets?.[r.position_id]??this.planInfo?.template_transfer_targets?.[r.position_id?.slice(4)]})!==false).sort((a,b)=>{const order={expense:0,income:1,saving_transfer:2,household_aggregate:3,derived:4,clearing:5,balance:6,status:7};const av=order[a.kind]??9,bv=order[b.kind]??9;if(av!==bv)return av-bv;const an=a._category?.name||'￿',bn=b._category?.name||'￿';return an.localeCompare(bn,'de')||a.name.localeCompare(b.name,'de');});let previousGroup='';for(const r of rows){r._group=(rowkind[r.kind]||r.kind)+' / '+(r._category?.name?.split(' · ')[0]||'Ohne Kategorie');r._groupStart=r._group!==previousGroup;previousGroup=r._group;}const status=selected?.status||'';const hasPlan=['draft','released'].includes(this.planInfo?.status)&&this.planInfo?.month===this.month;
 const interest=this.section==='interest',interestOpen=interest?window.FTInterest.openKeys(this.shadowRoot):null;
 this.shadowRoot.innerHTML=`<style>
 ${window.FTInterest.styles}
.wrap .annual-row.annual-closing-row{grid-template-columns:30px minmax(0,1fr);gap:7px}.wrap .annual-row button.annual-closing-link{display:flex!important;align-items:center;justify-content:space-between;gap:7px;min-width:0;width:100%;min-height:42px;padding:8px 10px!important;border-radius:10px!important;text-align:left}.wrap .annual-row button.annual-closing-link.annual-pending{background:#d3dadd!important;color:#56626a!important}.wrap .annual-row button.annual-closing-link.annual-partial{background:#edbd48!important;color:#392a0b!important}.wrap .annual-row button.annual-closing-link.annual-done{background:#25834c!important;color:#fff!important}.annual-closing-link span{flex:1;min-width:0;white-space:normal;overflow-wrap:anywhere;font-size:12px}.annual-draft-close{float:right;margin:0 0 6px 6px}.annual-body{min-width:0}.annual-matrix-card{padding:10px!important}.annual-kpis{display:grid;gap:8px;margin-bottom:16px;min-width:0}.annual-kpis .panel{margin:0;min-width:0;padding:12px}.annual-kpis .cards{gap:7px}.annual-kpis .cards .panel>strong{text-align:right;font-size:clamp(15px,3.8vw,25px);overflow-wrap:anywhere}.annual-kpis .hero>strong{text-align:right}.annual-kpis .annual-actual{display:flex;align-items:baseline;justify-content:space-between;gap:4px;margin-top:8px}.annual-kpis .annual-actual span{font-size:11px}.annual-kpis .annual-actual strong{font-size:12px!important;margin:0!important;text-align:right;overflow-wrap:anywhere}.annual-kpis .hero .statusline{gap:4px;flex-wrap:wrap}
.annual-matrix{display:grid;gap:8px;min-width:0}.annual-year{display:grid;grid-template-columns:19px minmax(0,1fr);gap:4px;align-items:stretch}.annual-year-break{position:relative;border-top:1px dashed var(--divider-color,#8292a3);padding-top:12px;margin-top:5px}.annual-year-break::before,.annual-year-break::after{position:absolute;left:4px;font-size:11px;line-height:11px;color:var(--ft-card-text,var(--primary-text-color));pointer-events:none}.annual-year-break::before{content:'↑';top:-12px}.annual-year-break::after{content:'↓';top:1px}.annual-year-rail{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:2px;font-size:11px;opacity:.8}.annual-year-rail span{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap;font-variant-numeric:tabular-nums;font-weight:650}.annual-year-rows{display:grid;gap:5px;min-width:0}.annual-row{display:grid;grid-template-columns:30px minmax(0,1fr) minmax(94px,.44fr);gap:7px;align-items:center;min-width:0}.annual-row.annual-today{background:color-mix(in srgb,var(--ft-card-accent,var(--primary-color,#0c776c)) 17%,transparent);border-radius:10px;box-shadow:0 0 0 3px color-mix(in srgb,var(--ft-card-accent,var(--primary-color,#0c776c)) 17%,transparent)}.annual-today .annual-month{font-weight:800;color:var(--ft-card-text,var(--primary-text-color))}.annual-month{font-weight:650;font-size:12px;white-space:nowrap}.annual-progress{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;min-width:0;border-radius:10px;overflow:hidden;background:var(--ft-divider,var(--divider-color));border:1px solid var(--ft-divider,var(--divider-color));isolation:isolate}.wrap .annual-progress button.annual-stage{display:grid!important;place-items:center;min-width:0!important;width:100%!important;height:42px!important;min-height:42px!important;padding:0!important;margin:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;background-image:none!important;user-select:none;touch-action:pan-y}.annual-stage ha-icon{--mdc-icon-size:19px;color:inherit!important}.wrap .annual-progress button.annual-pending{background:#d3dadd!important;color:#56626a!important}.wrap .annual-progress button.annual-partial{background:#edbd48!important;color:#392a0b!important}.wrap .annual-progress button.annual-done{background:#25834c!important;color:#fff!important}.wrap .annual-progress button:focus-visible{outline:2px solid currentColor!important;outline-offset:-3px!important}.wrap .annual-row button.annual-current{min-width:0!important;min-height:42px!important;padding:2px 0!important;margin:0!important;background:transparent!important;background-image:none!important;border:0!important;box-shadow:none!important;color:var(--ft-card-text,var(--primary-text-color))!important;font-size:12px!important;font-weight:650!important;line-height:1.2!important;text-align:left!important;white-space:normal!important;overflow-wrap:normal!important;hyphens:auto}.annual-progress.annual-bulk{grid-template-columns:repeat(2,minmax(0,1fr));margin-top:16px}.wrap .annual-progress.annual-bulk button.annual-stage{height:auto!important;min-height:44px!important;display:flex!important;justify-content:center;align-items:center;gap:5px;padding:5px!important;font-size:12px!important;white-space:normal!important;text-align:center;line-height:1.2}.annual-bulk-action:disabled{opacity:.55!important;cursor:default!important}.annual-current:focus-visible{outline:2px solid var(--primary-color);outline-offset:1px}
@media(max-width:600px){.annual-row{grid-template-columns:28px minmax(0,1fr) 91px;gap:5px}.wrap .annual-row button.annual-current{font-size:11px!important}.annual-year-rail{font-size:10px}.annual-matrix-card{padding:7px!important}}
@media(max-width:360px){.annual-row{gap:4px;grid-template-columns:25px minmax(0,1fr) 82px}.wrap .annual-row button.annual-current{font-size:10px!important}.annual-stage ha-icon{--mdc-icon-size:16px}.annual-year{grid-template-columns:13px minmax(0,1fr);gap:2px}.annual-kpi-line{gap:3px;font-size:10px}}


.plan-unmapped{margin-top:16px;padding:10px;border:1px solid var(--divider-color,#344154);border-radius:12px;background:var(--ft-card2,var(--card-background-color));color:var(--ft-card2-text,var(--primary-text-color));--primary-text-color:var(--ft-card2-text);min-width:0}
.plan-unmapped .ft-list-group-toggle{min-height:36px;padding:6px 8px!important;border-radius:9px}
.plan-unmapped .ft-list-group-toggle>span:first-child{white-space:normal;overflow-wrap:anywhere}
.plan-unmapped-note{font-size:12px;line-height:1.4;margin:10px 2px;color:var(--primary-text-color)}
.plan-unmapped-section h4{margin:14px 2px 4px;font-size:12px;line-height:1.3;text-transform:uppercase;letter-spacing:.06em}
.plan-unmapped-section ul{list-style:none;padding:0;margin:0}.plan-unmapped-section li{font-size:13px;line-height:1.4;padding:9px 2px;border-top:1px solid var(--divider-color,#344154);overflow-wrap:anywhere}
.plan-unmapped-section li:has(.plan-unmapped-link){padding:0}.plan-unmapped-link{display:flex!important;align-items:center;justify-content:space-between;gap:10px;width:100%;min-width:0;min-height:42px;padding:9px 2px!important;border:0!important;border-radius:0!important;background:transparent!important;background-image:none!important;box-shadow:none!important;text-align:left;color:var(--ft-card2-text,var(--primary-text-color))!important}.plan-unmapped-link span:first-child{min-width:0;overflow-wrap:anywhere}.plan-unmapped-link span:last-child{font-size:20px;flex:none}.plan-unmapped-link:focus-visible{outline:2px solid var(--primary-color,#38a6d1);outline-offset:2px}
#plan-unmapped-content[hidden]{display:none!important}

 .ft-page-head>.controls[hidden]{display:none!important}
 :host{display:block;background:var(--primary-background-color,#101722);color:var(--primary-text-color,#edf3fa);min-height:100vh;font:inherit}*{box-sizing:border-box}.wrap{max-width:1180px;margin:auto;padding:20px 16px max(72px,calc(var(--ft-scroll-safe-bottom,0px) + 8px))}.finance-head{position:sticky;top:0px;z-index:8;background:var(--primary-background-color,#101722);padding:12px 4px;border-bottom:1px solid var(--divider-color,#344154);margin:-12px -4px 16px;box-shadow:0 6px 14px rgba(0,0,0,.16)}.muted{color:var(--secondary-text-color,#9baaba)}.top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:18px}.eyebrow{font-size:11px;letter-spacing:.11em;text-transform:uppercase;color:var(--secondary-text-color,#9baaba);font-weight:700}.title{font-size:25px;font-weight:760;letter-spacing:-.5px;margin:4px 0}.sub{font-size:13px;color:var(--secondary-text-color,#9baaba)}.controls{display:flex;gap:7px;align-items:center;flex-wrap:wrap}button,select{font:inherit;color:inherit;background:var(--card-background-color,#1c2838);border:1px solid var(--divider-color,#344154);border-radius:10px;padding:10px 12px;min-height:42px}button{cursor:pointer}button:disabled{opacity:.45;cursor:default}button:focus-visible,select:focus-visible{outline:2px solid var(--primary-color,#62aaff);outline-offset:2px}.panel{background:var(--card-background-color,#1c2838);border:1px solid var(--divider-color,#344154);border-radius:16px;padding:18px;margin-bottom:13px;min-width:0}.hero{padding:21px;background:linear-gradient(115deg,var(--card-background-color,#1c2838),var(--secondary-background-color,#233247));border:1px solid var(--divider-color,#344154)}.ft-hero-comparison{display:grid;justify-content:end;gap:7px;margin-top:10px;text-align:right}.ft-hero-comparison>div{display:flex;align-items:baseline;justify-content:flex-end;gap:14px;flex-wrap:wrap}.ft-hero-comparison span{font-size:12px;color:var(--secondary-text-color,#9baaba)}.ft-hero-comparison strong{font-size:15px!important;letter-spacing:0!important;margin:0!important;white-space:nowrap;font-variant-numeric:tabular-nums}.hero strong{display:block;font-size:clamp(27px,5vw,42px);letter-spacing:-1px;font-variant-numeric:tabular-nums;margin:9px 0}.good{color:#51d5a2}.bad{color:#ff9296}.accent{color:#82baff}.badge{display:inline-flex;align-items:center;gap:6px;font-size:11px;border:1px solid var(--divider-color,#344154);border-radius:999px;padding:5px 9px;color:var(--secondary-text-color,#9baaba)}.dot{height:6px;width:6px;border-radius:50%;background:#82baff}.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.cards .panel{margin:0}.cards strong{display:block;font-size:clamp(18px,2.7vw,26px);font-variant-numeric:tabular-nums;margin-top:8px;overflow-wrap:anywhere}.grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:13px;margin-top:13px}.grid>.panel{margin:0}.section-title{font-size:16px;font-weight:730;margin:0 0 5px}.section-sub{font-size:12px;color:var(--secondary-text-color,#9baaba);margin:0 0 16px}.tabs{display:flex;gap:7px;margin:15px 0;overflow-x:auto}.tabs button{white-space:nowrap}.tabs button.active{background:var(--primary-color,#4c9aff);color:white;border-color:transparent}.barrow{display:grid;grid-template-columns:64px 1fr 92px;gap:9px;align-items:center;padding:7px 0;font-size:12px}.bartrack{height:8px;border-radius:6px;background:var(--secondary-background-color,#283648);overflow:hidden}.barfill{height:100%;border-radius:6px;background:#7db7ff}.barfill.out{background:#ef9b9b}.barrow.current{font-weight:750}.kpi{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--divider-color,#344154)}.kpi:last-child{border-bottom:0}.kpi strong{font-variant-numeric:tabular-nums;text-align:right}.scroll{overflow-x:auto}.table{width:100%;border-collapse:collapse;font-size:13px}.table th{text-align:left;color:var(--secondary-text-color,#9baaba);font-weight:500}.table td,.table th{padding:11px 8px;border-bottom:1px solid var(--divider-color,#344154)}.table .num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.table tr:last-child td{border-bottom:0}.filters{display:flex;gap:7px;flex-wrap:wrap;margin:12px 0}.filters button{font-size:12px;padding:7px 10px;min-height:34px}.filters button.active{border-color:var(--primary-color,#62aaff);color:var(--primary-color,#82baff)}.empty{padding:16px;color:var(--secondary-text-color,#9baaba)}.statusline{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.note{font-size:12px;line-height:1.5;color:var(--secondary-text-color,#9baaba)}@media(max-width:760px){.grid{grid-template-columns:1fr}.wrap{padding:12px 10px max(56px,calc(var(--ft-scroll-safe-bottom,0px) + 8px))}.panel{padding:14px}.title{font-size:22px}.barrow{grid-template-columns:58px 1fr 85px}.controls{width:100%}.controls select{flex:1;min-width:0}.hero{padding:17px}}@media(max-width:370px){.cards{gap:8px}.cards .panel{padding:11px}.cards strong{font-size:17px}}
 .plan-position-group td{padding:10px 8px!important;background:rgba(45,212,191,.075);color:var(--ft-sem-accent);font-size:12px;font-weight:750;letter-spacing:.025em;border-top:1px solid var(--divider-color,#344154)}.inline-editor-cell{padding:8px!important}.inline-editor-cell .panel{margin:0} .position-table-wrap{width:100%;max-width:100%;min-width:0;overflow-x:hidden!important}.position-table{width:100%!important;max-width:100%;min-width:0;table-layout:fixed!important}.position-table td,.position-table th{min-width:0!important;overflow-wrap:anywhere;word-break:normal;white-space:normal;padding:9px 3px}.position-table td.num,.position-table th.num{white-space:normal;overflow-wrap:anywhere;text-align:right}.position-table td:last-child,.position-table th:last-child{padding:5px 0 5px 2px;text-align:right}.position-table [data-plan-edit]{min-width:0!important;width:100%;max-width:38px;min-height:34px;padding:3px!important;font-size:15px}.position-table .inline-editor-cell{padding:4px 0!important}.position-table .inline-editor-cell .panel{max-width:100%;min-width:0}.position-table .inline-editor-cell select,.position-table .inline-editor-cell input{min-width:0;max-width:100%}@media(max-width:420px){.position-table{font-size:11px}.position-table td,.position-table th{padding:8px 2px}.position-table [data-plan-edit]{font-size:14px;min-height:32px}}
.ft-month-picker{display:inline-flex;min-width:0}.ft-month-trigger{display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:145px;max-width:100%;border:1px solid var(--divider-color,#415266)!important;background:var(--card-background-color,#172536)!important;color:var(--primary-text-color,#edf3fa)!important;border-radius:11px!important;padding:9px 12px!important;font:inherit;cursor:pointer}.ft-month-trigger span{color:var(--primary-color,#38bdf8)}#month{display:none!important}.ft-month-overlay:not([hidden]){position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px}.ft-month-backdrop{position:absolute;inset:0;background:rgba(2,8,20,.72)}.ft-month-dialog{position:relative;display:flex;flex-direction:column;gap:12px;width:min(420px,100%);max-height:min(75vh,650px);padding:16px;background:var(--card-background-color,#192637);color:var(--primary-text-color,#edf3fa);border:1px solid var(--divider-color,#415266);border-radius:17px;box-shadow:0 20px 55px #0008}.ft-month-top{display:flex;align-items:center;justify-content:space-between}.ft-month-top button{border:0;background:transparent;color:inherit;font-size:19px;cursor:pointer}.ft-month-dialog input{width:100%;padding:11px 12px;border:1px solid var(--divider-color,#415266);border-radius:10px;background:var(--primary-background-color,#101722);color:inherit;font:inherit}.ft-month-list{overflow-y:auto;min-height:0;display:grid;gap:3px}.ft-month-option{display:flex;justify-content:space-between;align-items:center;width:100%;text-align:left;padding:11px 12px;border:0;border-radius:9px;background:transparent;color:inherit;font:inherit;cursor:pointer}.ft-month-option:hover,.ft-month-option.is-current{background:rgba(20,184,166,.16)}.ft-month-option.is-current{color:#4de0d1;font-weight:700}.ft-month-empty{padding:12px;color:var(--secondary-text-color,#9ca3af)}
.draft-overlay{position:fixed;inset:0;z-index:10001;display:flex;align-items:center;justify-content:center;padding:12px}.draft-backdrop{position:absolute;inset:0;background:rgba(1,8,18,.78)}.draft-dialog{position:relative;width:min(650px,100%);max-height:90dvh;overflow:auto;margin:0!important;box-shadow:0 20px 65px #0009}.draft-modes{display:grid;gap:8px;margin:12px 0}.draft-mode{display:flex;align-items:center;gap:12px;border:1px solid var(--divider-color,#415266);padding:12px;border-radius:12px;cursor:pointer}.draft-mode:has(input:checked){border-color:var(--ft-card-accent);background:var(--ft-card2);color:var(--ft-card2-text)}.draft-mode input{accent-color:var(--ft-sem-accent)}.draft-mode span{display:grid;gap:4px}.draft-mode small{font-size:12px;color:var(--secondary-text-color,#9baaba)}.draft-checklist{display:grid;gap:8px;max-height:43dvh;overflow:auto}.draft-checklist[hidden]{display:none}.draft-checktop{display:flex;align-items:center;flex-wrap:wrap;gap:7px}.draft-checktop button{min-height:30px;padding:4px 8px}.draft-item{display:flex;align-items:center;gap:9px;padding:7px;border-bottom:1px solid var(--divider-color,#344154)}.draft-item span{flex:1}.draft-item strong{white-space:nowrap;font-size:12px}.draft-item input{accent-color:var(--ft-sem-accent)}.position-table .actions-buttons{display:flex;justify-content:flex-end;gap:4px}.position-table .actions-buttons button{padding:5px;min-width:28px}.position-table .actions-buttons [data-plan-edit]{flex:0 0 32px!important;width:32px!important;height:32px!important;min-width:32px!important;max-width:32px!important;min-height:32px!important;aspect-ratio:1/1;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box}.position-table .actions-buttons [data-plan-exclude]{flex:0 0 32px;width:32px;height:32px;min-height:32px;min-width:32px;padding:3px!important;display:inline-flex;align-items:center;justify-content:center}@media(max-width:480px){.position-table .actions-buttons{gap:3px}.position-table .actions-buttons [data-plan-edit],.position-table .actions-buttons [data-plan-exclude]{flex-basis:30px!important;width:30px!important;height:30px!important;min-width:30px!important;max-width:30px!important;min-height:30px!important}}.plan-actual-list{display:grid;gap:10px;margin-top:14px}.plan-actual-item{min-width:0;border:1px solid var(--divider-color,#344154);border-radius:12px;padding:14px;display:grid;gap:11px}.plan-actual-head,.plan-actual-numbers,.plan-actual-link{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}.plan-actual-numbers{font-size:12px;color:var(--secondary-text-color,#aab9c8)}.plan-actual-numbers b{color:var(--primary-text-color,#edf3fa)}.plan-actual-track{height:7px;border-radius:99px;background:rgba(120,145,170,.2);overflow:hidden}.plan-actual-track div{height:100%;border-radius:99px;background:var(--ft-sem-accent)}.plan-actual-link{padding:7px 0;border-bottom:1px solid rgba(130,160,185,.15);font-size:12px}.plan-actual-link button,.plan-actual-item button{font-size:12px}.plan-actual-link span{min-width:0;overflow-wrap:anywhere}.ft-actual-booking-actions{display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end}.ft-actual-booking-actions button{min-height:32px;padding:5px 9px;border-radius:9px;white-space:nowrap}.ft-actual-booking-actions .ft-pencil{width:32px;min-width:32px;padding:4px;display:inline-flex;align-items:center;justify-content:center;font-size:18px}.ft-actual-booking-actions [data-remove-link]{min-width:32px}.plan-actual-link>span{flex:1 1 170px}@media(max-width:480px){.plan-actual-numbers{gap:9px}.plan-actual-item{padding:11px}}
#manual-target-row[hidden]{display:none!important}.match-inline-form{display:grid;gap:12px;background:var(--ft-card);border:1px solid var(--ft-divider);border-radius:var(--ft-inset-radius);padding:15px;margin-top:10px;min-width:0}.match-inline-form label{display:grid;gap:5px;font-size:12px;color:var(--secondary-text-color,#9baaba)}.match-inline-form input{width:100%;min-width:0}.match-title{display:flex;align-items:center;justify-content:space-between;gap:12px}.match-title strong{color:var(--primary-text-color,#edf3fa);font-size:14px}.match-title button{padding:5px 9px;min-height:32px}.match-picker{position:relative;min-width:0}.match-native{position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important}.match-trigger{width:100%;min-width:0;min-height:43px;display:flex;align-items:center;justify-content:space-between;gap:10px;text-align:left;background:var(--card-background-color,#162536);border:1px solid var(--divider-color,#415266);border-radius:10px;color:var(--primary-text-color,#edf3fa);padding:9px 12px}.match-trigger span:first-child{overflow-wrap:anywhere}.match-trigger span:last-child{color:var(--ft-button-accent)}.match-submit{background:var(--ft-card-accent)!important;border-color:transparent!important;color:var(--ft-card-on-accent)!important;font-weight:700}.match-overlay{position:fixed;inset:0;z-index:10030;display:grid;place-items:center;padding:12px}.match-backdrop{position:absolute;inset:0;background:#020812d9}.match-dialog{position:relative;width:min(540px,100%);max-height:min(85dvh,700px);display:flex;flex-direction:column;gap:10px;background:var(--card-background-color,#1b2838);border:1px solid var(--divider-color,#415266);border-radius:15px;padding:16px;box-shadow:0 18px 55px #0009}.match-dialog header{display:flex;align-items:center;justify-content:space-between;gap:10px}.match-dialog header button{padding:5px 9px;min-height:32px}.match-dialog input{width:100%}.match-options{overflow:auto;display:grid;gap:4px;min-height:0}.match-group{font-size:12px;font-weight:700;color:var(--secondary-text-color,#9baaba);padding:12px 10px 4px;border-bottom:1px solid var(--divider-color,#415266)}.match-option{width:100%;display:flex;justify-content:space-between;gap:10px;text-align:left;align-items:center;border-radius:9px;padding:10px 11px;min-height:39px}.match-option.selected{color:var(--ft-sem-accent);background:rgba(20,184,166,.1)}.match-option span:first-child{min-width:0;overflow-wrap:anywhere}.ha-sidebar-toggle{display:inline-grid;place-items:center;flex:0 0 36px;width:36px;height:36px;min-width:36px;padding:0!important;border-radius:9px;font-size:21px;line-height:1;cursor:pointer;align-self:center}
.finance-head,.head{top:var(--ft-sticky-top,0px)!important;transform:none!important}.ft-harmonized-actions{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}.ft-harmonized-actions button{width:auto;flex:0 0 auto;min-width:90px;max-width:100%}/* HA2.0 dialog/action standards */
 .panel .actions,.panel .controls,.draft-dialog .controls,.match-inline-form .controls,.form .controls{gap:9px;align-items:center;flex-wrap:wrap}
 .panel .actions>button,.panel .controls>button,.draft-dialog .controls>button,.match-inline-form .controls>button,.form .controls>button{width:auto;flex:0 0 auto;min-width:92px;max-width:100%;border-radius:9px}
 [role="dialog"] button{border-radius:9px}
 .month-grid-standard{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
 .month-grid-standard button{min-width:0;padding:10px 5px;text-align:center}
 .month-grid-standard button[aria-selected="true"]{background:rgba(20,184,166,.17);border-color:var(--ft-card-accent);color:var(--ft-card-accent);font-weight:700}
 @media(max-width:480px){.panel .controls,.panel .actions{gap:7px}.panel .controls>button,.panel .actions>button{min-width:0}.month-grid-standard{gap:5px}}
 
/* J.3: Einheitlicher HA2.0-Auswahldialog und Betragsfeld bei neuer Planposition */
#add-manual-plan-form>label{display:grid;gap:7px;min-width:0;font-weight:600;color:var(--primary-text-color,#edf3fa)}
#add-manual-plan-form>label>input,#add-manual-plan-form .ft-j3-amount-wrap{width:100%;min-width:0;min-height:46px;border:1px solid var(--divider-color,#415266);border-radius:11px;background:var(--card-background-color,#172536);color:var(--primary-text-color,#edf3fa)}
#add-manual-plan-form>label>input{padding:11px 13px;font:inherit}
#add-manual-plan-form .match-trigger{min-height:46px;border-radius:11px;font:inherit}
.ft-j3-amount-wrap{display:flex;align-items:center;overflow:hidden;transition:border-color .15s}
.ft-j3-amount-wrap:focus-within{border-color:var(--primary-color,#38bdf8)!important;box-shadow:0 0 0 2px rgba(56,189,248,.12)}
.ft-j3-amount-wrap input{flex:1;min-width:0;width:100%;height:44px;border:0!important;outline:0!important;box-shadow:none!important;background:transparent!important;padding:10px 13px!important;font:inherit;font-size:18px!important;font-weight:700!important;font-variant-numeric:tabular-nums}
.ft-j3-amount-wrap span{padding:0 14px;color:var(--secondary-text-color,#9baaba);font-weight:700}
.ft-j3-amount-label small{font-size:11px;font-weight:400;color:var(--secondary-text-color,#9baaba)}
/* Hotfix 14: Planposition-Editor gemäß HA2.0-Formularstandard. */
.ft-plan-edit-panel{max-width:100%;min-width:0;margin:10px 0;padding:clamp(12px,3vw,20px);border:1px solid var(--divider-color,#344154);border-radius:13px;background:var(--card-background-color,#1c2838)}
.ft-plan-edit-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:15px}
.ft-plan-edit-heading .section-title{margin:3px 0 6px}
.ft-plan-edit-close{flex:0 0 34px;min-width:34px!important;width:34px!important;height:34px;padding:0!important;display:grid;place-items:center}
.ft-plan-edit-form{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}
.ft-plan-edit-form>label{display:grid;gap:6px;min-width:0;font-weight:600}
.ft-plan-edit-form input[name="amount_eur"]{box-sizing:border-box;width:100%;min-width:0;min-height:43px;padding:10px 12px;border-radius:10px;background:var(--primary-background-color,#111827);color:var(--primary-text-color,#e8edf3);border:1px solid var(--divider-color,#344154);font:inherit}
.ft-plan-edit-form .match-picker{width:100%;min-width:0}
.ft-plan-edit-form .match-trigger{width:100%;min-width:0;max-width:100%;text-align:left;display:flex;justify-content:space-between;align-items:center;gap:10px;overflow:hidden}
.ft-plan-edit-form .match-trigger span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ft-plan-edit-form .ft-harmonized-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:3px}
.ft-plan-edit-form .ft-harmonized-actions button{width:100%;min-width:0;max-width:none}
.inline-editor-cell{max-width:0;overflow:visible}
@media(max-width:480px){.ft-plan-edit-panel{padding:12px}.ft-plan-edit-form .ft-harmonized-actions{grid-template-columns:repeat(2,minmax(0,1fr))}}
/* Hotfix 11: einheitliche, quadratische Symbolschaltflächen; unabhängig von Breakpoint und Aktionsleisten. */
.category-children .cat-row button.ft-pencil,button.ft-pencil,button.ft-trash{
 box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;
 flex:0 0 32px!important;width:32px!important;min-width:32px!important;max-width:32px!important;
 height:32px!important;min-height:32px!important;max-height:32px!important;
 padding:0!important;margin:0!important;line-height:1!important;font-size:17px!important;
 border-radius:8px!important;white-space:nowrap!important;aspect-ratio:1/1!important;
}
/* Der Abstand zum Hauptheader gleitet mit dessen Ein- und Ausblenden. */
.finance-head,.head,.sticky-subnav,.sticky-header-group{transition:top .28s cubic-bezier(.22,1,.36,1)}

/* Hotfix 12: Der Entwurfsaktionsbereich hat ein harmonisches Zweispaltenraster. */
.plan-status-actions{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;width:100%;margin-top:12px}
.plan-status-actions>button{box-sizing:border-box;min-width:0!important;width:100%!important;max-width:none!important;white-space:normal!important;overflow-wrap:break-word;line-height:1.25;min-height:43px;padding:9px 10px;justify-self:stretch}
@media(min-width:900px){.plan-status-actions{max-width:560px}}

/* Hotfix 14: einheitliche kompakte Gruppenüberschriften */
.position-table .plan-position-group>td{padding:6px 8px!important}
.ft-list-group-toggle{display:flex!important;align-items:center;justify-content:space-between;gap:8px;width:100%;min-width:0;min-height:30px;padding:2px 3px!important;background:transparent!important;border:0!important;color:var(--ft-sem-accent)!important;font-weight:750;text-align:left;cursor:pointer}
.ft-list-group-toggle>span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ft-list-group-symbol{flex:0 0 24px;display:grid;place-items:center;width:24px;height:24px;border:1px solid var(--divider-color,#344154);border-radius:7px;font-size:17px;line-height:1}
.proposal-register{min-width:0;margin-top:12px}.proposal-register-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;align-items:end;padding:0 6px}.wrap .proposal-register-tabs .proposal-kind-tab{position:relative;z-index:1;min-width:0;min-height:40px;padding:7px 3px!important;border:1px solid var(--ft-divider)!important;border-bottom:0!important;border-radius:10px 10px 0 0!important;background:var(--ft-card2)!important;color:var(--ft-card2-text)!important;background-image:none!important;box-shadow:none!important;font-size:12px;font-weight:600;line-height:1.2;white-space:normal;overflow-wrap:anywhere}.wrap .proposal-register-tabs .proposal-kind-tab[aria-selected="true"]{z-index:3;min-height:44px;background:var(--ft-card)!important;color:var(--ft-card-accent)!important;box-shadow:inset 0 3px 0 var(--ft-card-accent)!important;font-weight:700}.proposal-register-panel{position:relative;z-index:2;min-width:0;border:1px solid var(--ft-divider);border-radius:0 0 var(--ft-inset-radius) var(--ft-inset-radius);background:var(--ft-card);padding:10px;margin-top:-1px}
[data-position-pane][hidden]{display:none!important}
@media(max-width:420px){.wrap .proposal-register-tabs .proposal-kind-tab{font-size:clamp(10px,3vw,12px);padding-inline:1px!important}.proposal-register-tabs{padding:0;gap:2px}.proposal-register-panel{padding:5px}}
.ft-plan-group-item[hidden]{display:none!important}


/* J.9: zwei kompakte KPI-Spalten und festes Filterraster, ohne horizontales Scrollen */
.ft-actual-kpi-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0}
.ft-actual-kpi-card{padding:12px!important;margin:0!important;min-width:0}
.ft-actual-kpi-card>legend{font-size:13px}
fieldset.panel.ft-actual-open{margin:12px 0 0}
.ft-actual-kpi-line{display:flex;flex-direction:column;gap:3px;padding:8px 0;border-bottom:1px solid var(--divider-color,#344154);min-width:0}
.ft-actual-kpi-line:last-child{border:0}.ft-actual-kpi-line span{font-size:11px;color:var(--secondary-text-color,#9baaba)}
.ft-actual-kpi-line strong{font-size:clamp(14px,2.6vw,21px);font-variant-numeric:tabular-nums;text-align:right;overflow-wrap:anywhere;line-height:1.25}
.ft-actual-kpi-balance{padding-top:10px}.ft-actual-kpi-balance strong{font-weight:800}
.ft-actual-filter-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px!important;margin:14px 0!important}
@media(min-width:640px){.filters.ft-actual-filter-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
.ft-actual-filter-grid button{width:100%;min-width:0;min-height:38px;white-space:normal;overflow-wrap:anywhere;padding:7px 4px!important}
@media(max-width:410px){.ft-actual-kpi-grid{gap:7px}.ft-actual-kpi-card{padding:9px!important}.ft-actual-kpi-line strong{font-size:14px}.ft-actual-filter-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}

/* HA2.0-Listenstandard: gruppierter Plan-Ist-Abgleich, auch im geschlossenen Zustand mit Kennzahlen. */
.ft-actual-group{min-width:0;border:1px solid var(--divider-color,#344154);border-radius:12px;padding:9px 12px;display:grid;gap:7px;background:var(--card-background-color,#1c2838)}
.ft-actual-group-toggle{display:flex!important;align-items:center;justify-content:space-between;gap:9px;width:100%;min-width:0;min-height:30px;padding:2px 0!important;border:0!important;background:transparent!important;text-align:left;color:var(--ft-sem-accent)!important;cursor:pointer}
.ft-actual-heading{display:flex;align-items:baseline;gap:9px;min-width:0;flex-wrap:wrap}.ft-actual-heading strong{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}.ft-actual-count{font-size:11px;color:var(--secondary-text-color,#9daaba)}
.ft-actual-summary{display:flex;flex-wrap:wrap;gap:6px 17px;font-size:12px;color:var(--secondary-text-color,#aab9c8);font-variant-numeric:tabular-nums}.ft-actual-summary b{color:var(--primary-text-color,#edf3fa)}
.ft-actual-group-track{margin:0;height:7px}.ft-actual-group-content{display:grid;gap:8px;margin-top:3px;min-width:0}.ft-actual-group-content[hidden]{display:none!important}.ft-actual-group-content .plan-actual-item{background:rgba(80,105,130,.055);padding:10px 12px}
@media(max-width:480px){.ft-actual-group{padding:8px 9px}.ft-actual-heading{gap:3px 8px}.ft-actual-heading strong{font-size:12px}.ft-actual-summary{gap:4px 10px;font-size:11px}}
.plan-status-card.is-released{padding:13px 18px!important}.plan-status-card.is-released .statusline{justify-content:space-between}
.ft-actual-kind-list{display:grid;gap:12px}.ft-actual-kind-card{margin:0!important;padding:14px!important;display:grid;gap:10px}.ft-actual-kind-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}.ft-actual-kind-head h3{margin:0 0 3px;color:var(--ft-card-accent);font-size:15px}.ft-actual-kind-head small,.ft-actual-position-category,.ft-history-source{display:block;color:var(--secondary-text-color,#9baaba);font-size:11px;font-weight:500}.ft-actual-kind-head .ft-actual-summary{justify-content:flex-end}.ft-actual-kind-items{display:grid;gap:8px}.ft-actual-position-category{margin-top:3px}.ft-history-source{margin-top:2px}.ft-actual-kind-card .plan-actual-item{background:rgba(80,105,130,.055);padding:10px 12px}@media(max-width:480px){.ft-actual-kind-head .ft-actual-summary{width:100%;justify-content:flex-start}.plan-status-card.is-released{padding:11px 14px!important}}


/* HA2.0 global subheader specification — shared across the three views */
.ft-page-head{
  display:grid!important;grid-template-columns:36px minmax(0,1fr) auto;
  align-items:center!important;gap:10px 12px!important;
  width:100%!important;max-width:100%!important;min-height:94px;
  padding:12px 4px!important;margin:0 0 16px!important;
  border-bottom:1px solid var(--divider-color,#344154)!important;
  background:var(--primary-background-color,#101722)!important;
}
.sticky-header-group>.ft-page-head{margin:0!important}
.ft-page-head>:nth-child(2){min-width:0;align-self:center}
.ft-page-head .eyebrow{font-size:11px!important;line-height:1.25!important;letter-spacing:.1em!important;text-transform:uppercase;font-weight:700!important;margin:0 0 5px!important;color:var(--secondary-text-color,#9baaba)}
.ft-page-head .title{font-size:25px!important;font-weight:760!important;line-height:1.18!important;letter-spacing:-.5px!important;margin:0 0 4px!important;overflow-wrap:anywhere}
.ft-page-head .sub{font-size:12px!important;line-height:1.35!important;color:var(--secondary-text-color,#9baaba)!important;margin:0!important}
.ft-page-head>.controls,.ft-page-head>.month-controls{display:flex!important;gap:7px!important;align-items:center!important;justify-content:flex-end!important;flex-wrap:wrap!important;min-width:0}
.ft-page-head>.controls button,.ft-page-head>.month-controls button,.ft-page-head>.controls select,.ft-page-head>.month-controls select{min-height:40px!important;border-radius:10px!important;box-sizing:border-box}
.ft-page-head>.ha-sidebar-toggle{width:36px!important;height:36px!important;min-width:36px!important;min-height:36px!important;max-width:36px!important;max-height:36px!important;padding:0!important;place-items:center!important}
@media(max-width:720px){
 .ft-page-head{grid-template-columns:36px minmax(0,1fr);row-gap:10px!important;min-height:0;padding:12px 4px!important}
 .ft-page-head>.controls,.ft-page-head>.month-controls{grid-column:1/-1;justify-content:flex-end!important;width:100%!important}
 .ft-page-head .title{font-size:23px!important}
}
@media(max-width:380px){
 .ft-page-head>.controls,.ft-page-head>.month-controls{gap:5px!important}
 .ft-page-head>.controls button,.ft-page-head>.month-controls button{padding:7px!important}
}
/* Einheitlicher Abstand zwischen Monatsplanung-Kacheln, auch auf schmalen Displays. */
.wrap > .cards{margin:0 0 13px!important;}
.wrap > .panel{margin-bottom:13px;}
.sync-preview{scroll-margin-top:160px;min-width:0}.sync-preview .sync-row{display:grid;grid-template-columns:24px minmax(0,1fr);align-items:start;gap:8px;padding:10px 0;border-bottom:1px solid var(--ft-divider);cursor:pointer}
.sync-preview .sync-row input[type=checkbox]{width:19px;height:19px;min-height:0;margin:2px;accent-color:var(--ft-card-accent)}
.sync-row>span{display:grid;gap:4px;overflow-wrap:anywhere;font-size:13px}.sync-row small{font-size:12px;color:var(--secondary-text-color)}.sync-preview .ft-harmonized-actions{margin-top:12px;flex-wrap:wrap}
.ft-plan-actions-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%;margin-top:12px}.ft-plan-actions-grid button{width:100%;min-width:0;min-height:40px;white-space:normal}.ft-plan-actions-grid button:disabled{opacity:.38;cursor:default}
button.ft-pencil,button.ft-trash{box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 32px!important;width:32px!important;min-width:32px!important;max-width:32px!important;height:32px!important;min-height:32px!important;max-height:32px!important;padding:0!important;margin:0!important;font-size:17px!important;line-height:1!important;border-radius:8px!important}button.ft-trash{color:var(--ft-button-bad)!important;border:1px solid var(--ft-button-bad)!important}
.ft-month-selection{min-width:0;border:1px solid var(--divider-color,#344154);border-radius:12px;padding:12px;margin:0}.ft-month-selection legend{padding:0 5px;font-size:13px;font-weight:650}.ft-month-selection .months{display:grid!important;grid-template-columns:repeat(6,minmax(0,1fr))!important;gap:5px!important}.ft-month-selection .month-chip{display:block!important;position:relative;min-width:0;padding:0!important;border:0!important;background:transparent!important}.ft-month-selection .month-chip input{position:absolute!important;inset:0!important;opacity:0!important;width:100%!important;height:100%!important;margin:0!important;cursor:pointer;z-index:1}.ft-month-selection .month-chip span{display:block;text-align:center;border:1px solid rgba(130,145,160,.25);background:rgba(130,145,160,.075);color:#a0aab7;border-radius:6px;padding:7px 1px;font-size:11px}.ft-month-selection .month-chip input:checked+span{background:rgba(30,145,100,.23);color:#85e5b2;border-color:#29a873;font-weight:700}.ft-month-selection .month-chip input:focus-visible+span{outline:2px solid #5eead4;outline-offset:2px}
[data-dev-body][hidden]{display:none!important}
.ft-trend-heading{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:10px}.ft-trend-heading>span{font-size:11px;display:flex;align-items:baseline;gap:8px;text-align:right}.ft-trend-heading strong{font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}.ft-trend-heading h3{margin:0!important}
.ft-trend-chart{margin-top:16px;min-width:0}.ft-trend-chart h3{margin:0 0 10px;font-size:16px;font-weight:600;line-height:1.3}
.ft-trend-plot{background:var(--ft-plot-bg);color:var(--ft-plot-text);border:1px solid var(--divider-color,#607484);border-radius:10px;padding:10px 6px 6px;min-width:0}
.ft-trend-svg{display:block;width:100%;height:auto;overflow:visible}.ft-trend-svg text{fill:var(--ft-plot-text);font-size:10px;font-variant-numeric:tabular-nums}
.ft-trend-point{cursor:pointer;outline:none}.ft-trend-point:focus-visible .ft-trend-dot-mark{r:3;stroke:var(--ft-plot-text);stroke-width:1}.ft-trend-point:focus-visible .ft-trend-bar{stroke:var(--ft-plot-text);stroke-width:1;vector-effect:non-scaling-stroke}
.ft-trend-axis{position:relative;height:20px;margin-top:3px;min-width:0}.ft-trend-axis span{position:absolute;top:0;transform:translateX(-50%);font-size:10px;line-height:1.4;white-space:nowrap;color:var(--ft-plot-text)}
.ft-trend-detail{margin:5px 5px 0!important;min-height:28px;font-size:11px!important;line-height:1.35;color:var(--ft-plot-text)!important;overflow-wrap:anywhere}
.ft-trend-legend{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 8px;margin:9px 0 0}
.ft-trend-chart .ft-trend-legend button[data-trend-series]{display:grid;grid-template-columns:8px minmax(0,1fr) auto;align-items:center;gap:4px;min-width:0;min-height:36px;height:36px;padding:4px 8px!important;border-radius:8px;border:1px solid var(--divider-color)!important;background:transparent!important;background-image:none!important;box-shadow:none!important;color:var(--primary-text-color)!important;font-size:11px;line-height:13px;text-align:left;opacity:1!important;text-decoration:none!important}
.ft-trend-name{min-width:0;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;text-align:left}
.ft-trend-amount{font-size:10px;white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums}.ft-trend-dot{width:8px;height:3px;border-radius:2px;background:var(--series-color);justify-self:start}
.ft-trend-legend button[aria-pressed=false] .ft-trend-name,.ft-trend-legend button[aria-pressed=false] .ft-trend-amount{color:var(--ft-trend-inactive)!important}
.ft-trend-legend button[aria-pressed=false] .ft-trend-dot{height:5px;background:transparent;border:1px solid var(--ft-trend-inactive)}

.ft-balance-chart{margin-top:8px;display:grid;gap:10px}
.ft-balance-summary,.ft-balance-month{border:1px solid var(--divider-color,#607484);border-radius:10px;padding:10px;min-width:0}
.ft-balance-detail-head{display:flex;justify-content:space-between;align-items:baseline;gap:5px 10px;flex-wrap:wrap;font-size:13px}
.ft-balance-detail-head>span{font-size:11px;color:var(--secondary-text-color);text-align:right}
.ft-balance-chart .ft-balance-ledger{display:grid;grid-template-columns:1fr;gap:4px;margin:8px 0 0}
.ft-balance-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);align-items:center;gap:8px;min-width:0}
.ft-balance-chart .ft-balance-ledger button[data-trend-series]{display:flex;gap:7px;min-width:0;width:100%;height:auto;min-height:32px;font-size:12px;padding:5px 7px!important}
.ft-balance-row strong{font-variant-numeric:tabular-nums;font-size:15px;text-align:right;overflow-wrap:anywhere;line-height:1.25}
.ft-balance-result{border-top:1px solid var(--divider-color);padding-top:6px;margin-top:3px}
.ft-balance-result strong{font-size:17px;font-weight:750;border-bottom:3px double var(--divider-color);padding-bottom:3px}
.ft-balance-square{height:8px;width:8px}
.ft-balance-arrow-key{display:inline-grid;place-items:center;width:8px;font-size:15px;line-height:1;font-weight:750;color:var(--balance-net,var(--ft-card-text))}
.ft-balance-ledger button[aria-pressed=false] .ft-balance-arrow-key{color:var(--ft-trend-inactive)}
.ft-balance-chart .ft-balance-coverage,.ft-balance-chart .ft-balance-hint,.ft-balance-chart .ft-balance-difference{margin:7px 0 0;font-size:11px;line-height:1.4}
.ft-balance-plot{padding:9px 5px 7px;--primary-text-color:var(--ft-plot-text);--secondary-text-color:var(--ft-plot-muted)}
.ft-balance-svg{max-width:640px;margin:auto}
.ft-balance-svg text{font-size:12px}
.ft-balance-svg .ft-balance-secondary-axis text,.ft-balance-svg .ft-balance-axis-title{fill:var(--balance-plot-account)}
.ft-balance-chart .ft-balance-stock-row{border-top:1px solid var(--divider-color);padding-top:7px;margin-top:3px}
.ft-balance-chart .ft-balance-stock-note{margin:0;font-size:11px;line-height:1.4}
.ft-balance-account-detail{display:flex;justify-content:space-between;align-items:center;gap:8px;min-width:0;border-top:1px solid var(--divider-color);padding-top:8px;margin-top:8px;font-size:12px}
.ft-balance-account-detail span{min-width:0}.ft-balance-account-detail small{display:block;font-size:10px;color:var(--secondary-text-color);margin-top:3px}
.ft-balance-account-detail strong{font-variant-numeric:tabular-nums;text-align:right;overflow-wrap:anywhere;color:var(--balance-plot-account)}

.ft-balance-hit{cursor:pointer;outline:none}
.ft-balance-highlight{visibility:hidden}
.ft-balance-hit[aria-pressed=true] .ft-balance-highlight,.ft-balance-hit:focus-visible .ft-balance-highlight{visibility:visible}
.ft-balance-month{margin-top:8px;padding:8px}
.ft-balance-month-values{display:grid;grid-template-columns:1fr;gap:5px;margin-top:8px}
.ft-balance-month-values>div{display:flex;justify-content:space-between;align-items:baseline;gap:8px;min-width:0;font-size:12px}
.ft-balance-month-values strong{font-variant-numeric:tabular-nums;text-align:right;overflow-wrap:anywhere}
.ft-balance-month-values>div:last-child{border-top:1px solid var(--divider-color);padding-top:5px;font-weight:700}
@media(min-width:700px){.ft-balance-month-values{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.ft-balance-month-values>div{display:grid;gap:4px}.ft-balance-month-values>div:last-child{border-top:0;padding-top:0;border-left:1px solid var(--divider-color);padding-left:10px}}

.ft-trend-selection{margin-top:14px!important;padding:8px 10px!important}.ft-trend-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:4px 0 6px}
.ft-trend-actions button{min-width:0;min-height:30px;padding:4px 5px;font-size:11px;line-height:1.3;border-radius:8px}
.ft-trend-pages{min-width:0;touch-action:pan-y}.ft-trend-year-nav{display:grid;grid-template-columns:28px minmax(0,1fr) 28px;gap:6px;align-items:center;margin-bottom:5px;text-align:center}.ft-trend-year-nav button{width:28px;height:24px;min-height:24px;padding:0;font-size:17px;border-radius:6px}.ft-trend-year-nav strong{font-size:11px}
.ft-trend-selection .months{gap:4px!important}.ft-trend-selection .month-chip{height:28px;min-height:28px}.ft-trend-selection .month-chip span{display:flex;align-items:center;justify-content:center;height:28px;padding:0!important;font-size:11px;line-height:1}
.ft-trend-selection .month-chip span{color:var(--primary-text-color)!important;background:transparent;border-color:var(--divider-color)}
.ft-trend-selection .month-chip input:checked+span{color:var(--ft-card-good,#85e5b2)!important;background:color-mix(in srgb,var(--ft-card-good,#85e5b2) 12%,transparent);border-color:var(--ft-card-good,#85e5b2)}
.ft-trend-selection .month-chip input:disabled+span{opacity:.55}.ft-trend-selection [data-trend-note]{font-size:10px;line-height:1.35;margin:5px 0 0}
@media(min-width:700px){.ft-trend-legend{grid-template-columns:repeat(3,minmax(0,1fr))}}
${window.FTButtonStyles||''}
${window.FTHeaderStyles||''}
${window.FTCardTitleStyles||''}

/* Offene Zuordnungen: description/date left; amount and action right. */
.ft-unassigned-main small,.plan-actual-link>span{display:block;min-width:0;overflow-wrap:anywhere}
.plan-actual-link.ft-actual-unassigned{display:grid;grid-template-columns:minmax(0,1fr) max-content;align-items:center;column-gap:12px;min-height:72px;padding:10px 0;min-width:0}
.ft-interest-search{grid-column:1/-1;justify-self:end;box-sizing:border-box;display:grid;place-items:center;width:40px;height:40px;min-height:40px;padding:0;border-radius:10px}
.ft-unassigned-main{display:grid;gap:5px;min-width:0;align-content:center}
.ft-unassigned-main strong{font-size:14px;font-weight:600;line-height:1.35;overflow-wrap:anywhere}
.ft-unassigned-main small{font-size:12px;line-height:1.3;color:var(--primary-text-color);font-variant-numeric:tabular-nums}
.ft-unassigned-side{display:grid;justify-items:end;gap:7px;min-width:0}
.ft-unassigned-amount{display:flex;justify-content:flex-end;align-items:baseline;gap:5px;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.ft-unassigned-amount small{font-size:11px;color:var(--primary-text-color)}.ft-unassigned-amount strong{font-size:14px;line-height:1.25}
.ft-unassigned-side button{box-sizing:border-box;min-width:92px;min-height:36px;padding:7px 10px;border-radius:9px}
@media(max-width:360px){.plan-actual-link.ft-actual-unassigned{column-gap:8px}.ft-unassigned-side button{min-width:80px}.ft-unassigned-amount{gap:3px}.ft-unassigned-amount strong{font-size:13px}}

/* Plan-Ist position title interrupts its frame like the monthly overview. */
fieldset.plan-actual-item{display:block;box-sizing:border-box;min-inline-size:0;width:100%;margin:0;padding:6px 12px 12px}
.plan-actual-title{box-sizing:border-box;max-width:100%;padding:0 5px;margin-inline-start:3px;color:var(--ft-card-text,#fff);font-size:14px;font-weight:700;line-height:1.3;white-space:normal;overflow-wrap:anywhere}
.plan-actual-content{display:grid;gap:11px;min-width:0}
.plan-actual-head>span:first-child{min-width:0;overflow-wrap:anywhere}

.ft-plan-mobile-amount-label,.ft-plan-mobile-category-label{display:none}
@media(max-width:600px){
 /* Mobile: abandon the table formatting context before using grid on its rows.
    Otherwise the browser creates an anonymous cell only one column wide. */
 .position-table,.position-table>tbody{display:block;width:100%!important;max-width:100%;min-width:0}
 .position-table>colgroup,.position-table>thead{display:none}
 .position-table tr.plan-position-group:not([hidden]),.position-table tr.ft-plan-group-item:not([data-plan-position-id]):not([hidden]){display:block;width:100%;min-width:0}
 .position-table tr.plan-position-group>td,.position-table tr.ft-plan-group-item:not([data-plan-position-id])>td{display:block;box-sizing:border-box;width:100%;max-width:none;min-width:0}
 .position-table tr.ft-plan-group-item[data-plan-position-id]:not([hidden]){box-sizing:border-box;display:grid;width:100%;min-width:0;grid-template-columns:minmax(0,1fr) minmax(76px,auto);grid-template-rows:auto auto;gap:4px 10px;padding:10px 4px;border-bottom:1px solid var(--divider-color);align-items:start}
 .position-table tr.ft-plan-group-item[data-plan-position-id]>td{display:block;min-width:0;width:auto;max-width:none;padding:0!important;border:0!important;line-height:1.4;overflow-wrap:anywhere}
 .position-table tr.ft-plan-group-item[data-plan-position-id]>td:nth-child(1){grid-column:1;grid-row:1}
 .position-table tr.ft-plan-group-item[data-plan-position-id]>td:nth-child(2){grid-column:1;grid-row:2}
 .position-table tr.ft-plan-group-item[data-plan-position-id]>td:nth-child(3){grid-column:2;grid-row:1;text-align:right;font-variant-numeric:tabular-nums;white-space:normal}
 .position-table tr.ft-plan-group-item[data-plan-position-id]>td:nth-child(4){grid-column:2;grid-row:2;text-align:right}
 .ft-plan-mobile-amount-label,.ft-plan-mobile-category-label{display:block;font-size:11px;color:var(--secondary-text-color);line-height:1.3}
 .position-table tr.ft-plan-group-item[data-plan-position-id]>td .actions-buttons{justify-content:flex-end}
}

.ft-balance-toolbar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:10px 0;font-size:12px;line-height:1.35}
.ft-balance-toolbar>div{display:flex;gap:5px;flex-shrink:0}.ft-balance-toolbar button{width:32px;height:32px;min-height:32px;padding:0;font-size:18px;border-radius:8px}
.ft-balance-legend{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:11px;margin:8px 0;line-height:1.4}
.ft-balance-legend>span{display:inline-flex;align-items:center;gap:5px}.ft-balance-legend i{width:9px;height:9px;border-radius:3px;display:inline-block}
.ft-balance-chart{display:grid;min-width:0}
.ft-balance-chart .ft-balance-month{border:0;border-bottom:1px solid var(--divider-color);border-radius:0;margin:0;padding:0;min-width:0}
.ft-balance-chart .ft-balance-month>summary{display:grid;grid-template-columns:58px minmax(0,1fr) max-content;gap:10px;align-items:center;min-height:43px;padding:6px 0;list-style:none;cursor:pointer;line-height:1.3}
.ft-balance-chart .ft-balance-month>summary::after{display:none!important}.ft-balance-month>summary::-webkit-details-marker{display:none}
.ft-balance-month>summary:focus-visible{outline:2px solid var(--ft-card-accent,#5ccbc4);outline-offset:1px;border-radius:4px}
.ft-balance-period{display:grid;gap:1px;min-width:0}.ft-balance-period strong{font-size:13px}.ft-balance-period small{font-size:11px;color:inherit}
.ft-balance-bars{display:grid;align-content:center;gap:4px;min-width:0}.ft-balance-bars i{display:block;height:7px;min-width:0;border-radius:4px;max-width:100%}
.ft-balance-bars .income,.ft-balance-legend .income{background:var(--ft-card-accent,#7db5ff)}.ft-balance-bars .expense,.ft-balance-legend .expense{background:var(--ft-card-bad,#f0a0a9)}
.ft-balance-total{font-size:12px;font-weight:600;min-width:68px;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.ft-balance-detail{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:8px 10px 12px;background:color-mix(in srgb,currentColor 5%,transparent);border-radius:8px;margin-bottom:8px;font-size:12px}
.ft-balance-detail>div{display:grid;gap:4px;min-width:0}.ft-balance-detail span{font-size:11px;line-height:1.35}.ft-balance-detail strong{text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.ft-balance-detail p{grid-column:1/-1;margin:0;font-size:11px;line-height:1.45;color:inherit}
@media(max-width:360px){.ft-balance-chart .ft-balance-month>summary{grid-template-columns:52px minmax(0,1fr) max-content;gap:6px}.ft-balance-total{font-size:11px;min-width:62px}}

.owner-report{min-width:0;box-sizing:border-box;padding:12px}
.owner-report>h2{margin:0;font-size:15px;line-height:1.4;font-weight:650;color:inherit}
.owner-report .owner-chart{isolation:isolate}
.owner-report .owner-chart button:is(.owner-bar-button,.owner-name){box-shadow:none!important;background:transparent!important;border:0!important;transform:none!important;color:inherit!important}
.owner-report .owner-bars{border:0;border-radius:9px 9px 0 0;background:color-mix(in srgb,currentColor 4%,transparent)}
.owner-report .owner-chart button.owner-bar-button{border-radius:8px 8px 0 0!important;padding:0!important}
.owner-report .owner-chart button.owner-name{position:relative;z-index:4;background:var(--secondary-background-color)!important;border-top:1px solid var(--divider-color)!important;border-radius:0 0 9px 9px!important;padding:6px 2px!important;text-align:center;white-space:normal;line-height:1.35}
.owner-report .owner-flow-overlay{filter:none;z-index:3}
.owner-report .owner-options button.owner-option{max-width:100%;white-space:normal;overflow-wrap:anywhere;line-height:1.35;justify-content:center;gap:8px;min-height:40px}
.owner-report .owner-option span:last-child{min-width:0}
.owner-report .owner-status:empty{display:none}
.owner-caption{margin:4px 0 2px;font-size:12px;opacity:.75}.owner-chart{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:12px 0 0}.owner-group{min-width:0;text-align:center;border-radius:10px;padding:0 2px 3px;transition:background .15s,box-shadow .15s}.owner-group.owner-drop{background:color-mix(in srgb,var(--ft-card-good,#55c992) 18%,transparent);box-shadow:inset 0 0 0 2px var(--ft-card-good,#55c992)}.owner-bars{display:flex;justify-content:center;align-items:end;gap:3px;height:182px;border-bottom:1px solid color-mix(in srgb,currentColor 30%,transparent)}.owner-chart .owner-bar-button{all:unset;box-sizing:border-box;display:flex;flex-direction:column;justify-content:end;align-items:center;gap:4px;min-width:0;width:46%;height:100%;cursor:pointer;color:inherit}.owner-chart .owner-bar-button:focus-visible,.owner-name:focus-visible{outline:2px solid var(--ft-card-good,#55c992);outline-offset:2px}.owner-bar{display:block;width:min(28px,85%);border-radius:5px 5px 0 0}.owner-bar.income,.owner-legend .income{background:var(--ft-card-good,#55c992)}.owner-bar.expense,.owner-legend .expense{background:var(--ft-card-bad,#f0a0a9)}.owner-value{position:relative;z-index:2;background:var(--card-background-color,#172729);border-radius:4px;padding:1px 2px;color:var(--primary-text-color,#fff);font-size:clamp(8px,2.1vw,11px);font-variant-numeric:tabular-nums;white-space:nowrap;letter-spacing:-.03em}.owner-chart .owner-name{all:unset;box-sizing:border-box;display:block;width:100%;overflow-wrap:anywhere;padding:7px 2px 4px;font-size:12px;font-weight:600;cursor:pointer}.owner-legend{display:flex;justify-content:center;flex-wrap:wrap;gap:18px;font-size:12px;padding:7px 0}.owner-legend span{display:flex;align-items:center;gap:6px}.owner-legend i{width:10px;height:10px;border-radius:3px}.owner-remaining{margin-top:8px;padding-top:12px;border-top:1px solid color-mix(in srgb,currentColor 15%,transparent)}.owner-remaining>strong{font-size:13px}.owner-remaining p{font-size:11px;opacity:.7;margin:4px 0 9px}.owner-options{display:flex;flex-wrap:wrap;gap:7px}.owner-options .owner-option{display:flex;align-items:center;gap:6px;min-height:36px;padding:5px 10px;font-size:12px;touch-action:none;cursor:grab}.owner-options .owner-option[aria-pressed=true]{outline:2px solid var(--ft-card-good,#55c992)}.owner-options .owner-option.dragging{opacity:.55;cursor:grabbing}.owner-handle{flex:0 0 10px;height:15px;background:radial-gradient(circle,currentColor 1.1px,transparent 1.3px) 0 0/5px 5px;opacity:.72;pointer-events:none}.owner-status{font-size:11px;min-height:1em;margin-top:5px;color:var(--ft-card-good,#55c992)}
.owner-dialog{box-sizing:border-box;width:min(680px,calc(100vw - 24px));max-height:85dvh;border:1px solid var(--divider-color,#777);border-radius:16px;background:var(--card-background-color,#20242b);color:var(--primary-text-color,#fff);padding:0}.owner-dialog::backdrop{background:#0009}.owner-dialog header{display:flex;justify-content:space-between;align-items:start;padding:16px;border-bottom:1px solid var(--divider-color,#777)}.owner-dialog h2,.owner-dialog p{margin:0}.owner-dialog header p{margin-top:4px;font-size:12px}.owner-dialog-body{padding:16px;overflow:auto}.owner-dialog table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}.owner-dialog th,.owner-dialog td{padding:9px 3px;border-bottom:1px solid var(--divider-color,#777);overflow-wrap:anywhere}.owner-dialog th:first-child,.owner-dialog td:first-child{text-align:left;width:40%}.owner-dialog th:not(:first-child),.owner-dialog td:not(:first-child){text-align:right;font-variant-numeric:tabular-nums}.owner-dialog small{display:block;opacity:.7}.owner-dialog tfoot{font-weight:bold}


.ft-owner-filter-head{display:grid;grid-template-columns:minmax(0,1fr) 44px;gap:6px;align-items:stretch}
.wrap .ft-dev-account-groups .ft-owner-filter-head button{min-width:0;min-height:44px;margin:0;padding:6px!important}
.ft-owner-filter-head [data-owner-expand]{display:grid;place-items:center}
main.wrap .ft-owner-filter-head [data-owner-expand] .ft-list-group-symbol{background:none!important;border:0!important;box-shadow:none!important}
.ft-owner-filter-head .ft-dev-owner>span:nth-child(2){min-width:0;flex:1;overflow-wrap:anywhere;white-space:normal}
.ft-owner-filter-head .ft-dev-owner small{flex:none;font-size:12px;opacity:1}
.wrap .ft-owner-filter-head .ft-dev-owner[aria-pressed=mixed]{background:var(--ft-card)!important;color:var(--ft-card-text)!important;border:1px solid var(--ft-card-accent)!important}
.ft-owner-filter .ft-dev-account-grid:not([hidden]){margin:5px 0 6px;padding-left:9px;border-left:2px solid var(--ft-divider)}
.wrap .ft-dock-body .ft-owner-filter .ft-dev-account-grid{grid-template-columns:minmax(0,1fr)}
.ft-dev-filters{display:grid;gap:6px}.ft-dev-filter+ .ft-dev-filter{border-top:1px solid var(--ft-divider);padding-top:6px}.ft-dev-filter>[data-dev-filter]{min-height:44px;padding:5px 8px!important}.ft-dev-filter>[data-dev-filter]>span:first-child{display:flex;align-items:center;gap:7px}.ft-dev-filter ha-icon{--mdc-icon-size:18px}.ft-dev-filter [hidden]{display:none!important}.ft-dev-filter .ft-trend-selection{margin:4px 0 0;padding:5px 0 0;border:0!important;box-shadow:none!important}.ft-dev-filter .ft-trend-selection legend{display:none}.ft-dev-account-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:6px 0}.ft-dev-account-actions button{min-height:36px;padding:4px!important}.ft-dev-account-groups{display:grid;gap:6px}.ft-dev-account-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}.ft-dev-account-grid .ft-dev-account-chip,.ft-dev-account-groups .ft-dev-owner{display:flex!important;align-items:center;gap:5px;min-width:0;min-height:36px;height:auto;padding:5px 7px!important;text-align:left;box-shadow:none!important;border-radius:8px!important}.ft-dev-account-chip>span:nth-child(2){flex:1;min-width:0;overflow-wrap:anywhere;line-height:1.2;font-size:12px}.ft-dev-account-chip small{display:block;font-size:10px;opacity:.8}.ft-dev-account-chip ha-icon,.ft-dev-owner ha-icon{flex:0 0 15px;--mdc-icon-size:15px}.ft-dev-account-chip .ft-trend-dot{flex:0 0 7px;background:var(--series-color);width:7px;height:7px;border-radius:50%}.ft-dev-account-chip[aria-pressed=false],.ft-dev-owner[aria-pressed=false]{color:var(--secondary-text-color)!important;background:transparent!important;background-image:none!important}.ft-dev-account-chip[aria-pressed=false] .ft-trend-dot{background:transparent;border:1px solid var(--secondary-text-color)}.ft-dev-account-groups .ft-dev-owner{width:100%;justify-content:space-between;margin-bottom:3px;min-height:32px}.ft-dev-owner small{font-variant-numeric:tabular-nums}@media(min-width:700px){.ft-dev-account-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
.ft-account-plot{position:relative}.ft-account-plot .ft-trend-svg text{font-size:11px}.ft-account-plot .ft-trend-axis span{font-size:11px}.ft-account-plot .ft-trend-detail{font-size:12px;line-height:1.4;margin:8px 4px 3px}.ft-account-owner-list{display:grid;gap:7px;margin-top:12px}.ft-account-owner-list.change-workspace .change-type-group{margin:0!important}.ft-account-owner-list.change-workspace .change-type-toggle>span:first-child{display:flex;flex-wrap:wrap;gap:3px 8px;align-items:baseline}.ft-account-owner-list .ft-trend-legend{margin:0}.ft-account-popup{position:absolute;z-index:3;top:12px;right:10px;width:min(260px,calc(100% - 25px));max-height:70%;overflow:auto;box-sizing:border-box;padding:10px;background:var(--card-background-color,#172729);color:var(--primary-text-color,#fff);border:1px solid var(--divider-color,#607484);border-radius:10px;box-shadow:0 6px 18px #0005;font-size:12px}.ft-account-popup[hidden]{display:none!important}.ft-account-popup-head{display:flex;align-items:center;justify-content:space-between;gap:8px}.ft-account-popup-head button{min-width:30px;min-height:30px;padding:2px}.ft-account-popup-rows{display:grid;gap:5px;margin:8px 0}.ft-account-popup-rows>div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 8px}.ft-account-popup-rows span{overflow-wrap:anywhere}.ft-account-popup-rows strong,.ft-account-popup-total strong{text-align:right;font-variant-numeric:tabular-nums}.ft-account-popup-rows small{grid-column:1/-1;opacity:.7}.ft-account-popup-total{display:flex;justify-content:space-between;gap:8px;border-top:1px solid var(--divider-color,#607484);padding-top:7px}.ft-account-popup>small{display:block;opacity:.75;margin-top:5px}@media(max-width:380px){.ft-account-plot .ft-trend-axis span{font-size:9px}.ft-account-owner-list .ft-trend-legend{grid-template-columns:1fr}}
.ft-owner-controls{display:flex;align-items:stretch;gap:6px;min-width:0}.ft-owner-controls .change-type-toggle{flex:1 1 auto;width:auto!important}.ft-owner-controls .ft-owner-switch{flex:0 0 44px;width:44px;min-width:44px;padding:0;display:grid;place-items:center}.ft-owner-controls .ft-owner-switch[aria-pressed=false]{opacity:.6}.ft-owner-controls .ft-owner-switch ha-icon{--mdc-icon-size:20px}

.owner-chart{position:relative}.owner-flow-overlay{position:absolute;left:0;top:12px;width:100%;height:182px;overflow:visible;pointer-events:none;color:var(--ft-card-accent,#7db5ff);filter:drop-shadow(0 2px 2px rgba(0,0,0,.8))}.owner-flow line{stroke:currentColor;stroke-linecap:round}.owner-flow polygon{fill:currentColor}.owner-flow rect{fill:var(--card-background-color,#172729);fill-opacity:.92;stroke:var(--divider-color,#607484);stroke-width:.4}.owner-flow-hit{pointer-events:all;cursor:pointer}.owner-flow-hit:focus-visible{outline:none}.owner-flow-hit:focus-visible rect{stroke:var(--ft-card-good,#55c992);stroke-width:2}.owner-flow text{font-size:9px;font-weight:700;fill:var(--primary-text-color,#fff)}.owner-external-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding-top:3px}.owner-external-slot{display:flex;justify-content:center;align-items:flex-start;gap:3px;min-width:0}.owner-external-flow{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;justify-content:center;min-width:0;gap:1px;color:var(--ft-card-accent,#7db5ff);filter:drop-shadow(0 1px 2px rgba(0,0,0,.7))}.owner-external-flow svg{width:11px;height:24px;flex:none;overflow:visible}.owner-external-flow line{stroke:currentColor;stroke-linecap:round}.owner-external-flow polygon{fill:currentColor}.owner-external-flow span{font-size:clamp(7px,1.8vw,10px);white-space:nowrap;color:var(--primary-text-color,#fff);font-variant-numeric:tabular-nums}.owner-transfer-note{font-size:11px;opacity:.75;margin:8px 0 0;line-height:1.4}
.owner-transfer-total{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0 12px;border-bottom:1px solid var(--divider-color,#607484);font-variant-numeric:tabular-nums}.owner-transfer-cards{display:grid;gap:8px;margin-top:12px}.owner-transfer-card{padding:10px 12px;border:1px solid var(--divider-color,#607484);border-radius:10px;background:var(--secondary-background-color,transparent);font-size:12px}.owner-transfer-card>div{display:flex;justify-content:space-between;gap:8px}.owner-transfer-card>div strong:last-child{white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums}.owner-transfer-card small{display:block;opacity:.7;margin-top:4px}.owner-transfer-card p{margin:5px 0 0;overflow-wrap:anywhere}.owner-transfer-card p span{display:inline-block;width:38px;opacity:.7}.owner-external-flow:focus-visible{outline:2px solid var(--ft-card-good,#55c992);outline-offset:2px}

/* Umbuchungswerte: kompakte, zu den Diagrammwerten passende Schaltflächen. */
.owner-external-slot button.owner-external-flow{appearance:none;display:inline-flex!important;align-items:center;justify-content:center;gap:3px;box-sizing:border-box;min-width:0!important;min-height:28px!important;height:auto;width:auto!important;max-width:100%;margin:0;padding:2px 5px!important;border:1px solid var(--divider-color,#607484)!important;border-radius:7px!important;background:var(--card-background-color,#172729)!important;background-image:none!important;box-shadow:none!important;filter:none;color:var(--ft-card-accent,#7db5ff);line-height:1.15;vertical-align:middle;cursor:pointer}
.owner-external-slot button.owner-external-flow:active{box-shadow:inset 0 1px 3px #0005!important}
.owner-external-slot button.owner-external-flow svg{display:block;width:11px;height:20px;flex:0 0 11px}
.owner-external-slot button.owner-external-flow span{font-size:clamp(8px,2.1vw,11px);font-weight:600;white-space:nowrap;letter-spacing:-.02em;color:var(--primary-text-color,#fff);font-variant-numeric:tabular-nums}
.owner-external-slot{align-items:center;gap:3px}
@media(max-width:380px){.owner-external-slot button.owner-external-flow{padding:2px 3px!important;gap:1px}.owner-external-slot button.owner-external-flow svg{width:9px;flex-basis:9px}.owner-external-slot button.owner-external-flow span{font-size:8px;letter-spacing:-.04em}}

${window.FTDisclosureStyles||''}
${window.FTBackgroundStyles||''}
${window.FTSafeAreaStyles||''}</style><main class="wrap"><div class="top finance-head ft-page-head"><button type="button" class="ha-sidebar-toggle" data-ha-sidebar title="Home-Assistant-Seitenleiste öffnen" aria-label="Home-Assistant-Seitenleiste einblenden">☰</button><div><div class="title">${this.closingOnly&&this.section==='annual'?'Jahresplanung':this.section==='actual'?'Monat':['development','interest','owners'].includes(this.section)?'Entwicklung':'Planung'}</div><div class="sub">${({development:'Monatsentwicklung',actual:'Buchungszuordnungen',interest:'Zinsentwicklung',owners:'Bilanz nach Kontoinhaber',annual:this.closingOnly?'Monatsabschlüsse':'Jahresplanung'})[this.section]||'Monatsplanung'}</div></div><div class="controls"><button id="prev" title="Vorheriger Monat" aria-label="Vorheriger Monat" ${this.section!=='annual'&&idx<=0?'disabled':''}><svg data-ft-month-icon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg></button>${this.monthPickerMarkup()}<select id="month" aria-label="Monat auswählen">${this.eligiblePeriods().slice().sort((a,b)=>b.period.localeCompare(a.period)).map(p=>`<option value="${this.esc(p.period)}" ${p.period===this.month?'selected':''}>${this.esc(this.label(p.period))}</option>`).join('')}</select><button id="next" title="Nächster Monat" aria-label="Nächster Monat" ${this.section!=='annual'&&(idx<0||idx>=months.length-1)?'disabled':''}><svg data-ft-month-icon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.5 5 7 7-7 7"/></svg></button><button id="refresh" title="Ansicht aktualisieren" aria-label="Aktualisieren" ${this.busy?'disabled':''}><svg data-ft-month-icon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-3M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14.5 3M20 20v-5h-5"/></svg></button><button type="button" data-context-search title="Suche" aria-label="Suche"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg></button></div></div>

 ${this.addPlanOpen?`<div class="draft-overlay" id="add-position-overlay" role="dialog" aria-modal="true" aria-label="Position ergänzen"><div class="draft-backdrop" data-close-add-plan></div><section class="panel draft-dialog"><button type="button" class="annual-draft-close" data-close-add-plan aria-label="Schließen">×</button><h2>Planposition ergänzen</h2><p class="note">Nur der aktuelle, noch nicht freigegebene Monatsentwurf wird verändert.</p><div class="draft-modes"><label class="draft-mode"><input type="radio" name="add-plan-mode" value="manual" ${this.addPlanMode!=='template'?'checked':''}><span><strong>Manuell anlegen</strong><small>Neue individuelle Planposition für diesen Monat</small></span></label><label class="draft-mode"><input type="radio" name="add-plan-mode" value="template" ${this.addPlanMode==='template'?'checked':''}><span><strong>Aus Monatsvorlage</strong><small>Nur noch nicht vorhandene Positionen</small></span></label></div>${this.addPlanMode==='template'?`<form id="add-template-plan-form"><div class="draft-checklist">${this.templates.filter(t=>t.active&&t.months.includes(this.month.slice(5))&&!this.planInfo?.template_items?.some(i=>i.template_id===t.id)).map(t=>`<label class="draft-item"><input type="checkbox" name="template_id" value="${this.esc(t.id)}"><span>${this.esc(t.name)}</span><strong>${this.money(t.amount_cents)}</strong></label>`).join('')||'<p class="note">Keine weiteren Vorlagenpositionen für diesen Monat vorhanden.</p>'}</div><div class="ft-harmonized-actions"><button type="button" data-close-add-plan>Abbrechen</button><button type="submit" class="primary">Auswahl übernehmen</button></div></form>`:`<form id="add-manual-plan-form" style="display:grid;gap:12px"><label>Bezeichnung<input name="name" maxlength="240" required></label><label>Art<div class="match-picker"><select class="match-native" name="kind" id="manual-kind"><option value="expense">Ausgabe</option><option value="saving_transfer">Umbuchung</option><option value="income">Einnahme</option></select><button type="button" class="match-trigger" data-match-open="manual-kind"><span id="manual-kind-label">Ausgabe</span><span aria-hidden="true">⌄</span></button></div></label><label class="ft-j3-amount-label">Planbetrag (€)<div class="ft-j3-amount-wrap"><input name="amount_eur" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" required><span aria-hidden="true">€</span></div><small>Geplanter Betrag für diesen Monat</small></label>
<label><span id="manual-account-caption">Konto (optional)</span><div class="match-picker"><select name="account_id" id="manual-account" class="match-native"><option value="">Ohne Konto</option>${(this.planInfo?.accounts||[]).map(a=>`<option value="${this.esc(a.id)}">${this.esc(this.accountMeta?.[a.id]?.owner||'Nicht zugeordnet')} · ${this.esc(this.accountMeta?.[a.id]?.bank||'Ohne Bankangabe')} · ${this.esc(a.name)}</option>`).join('')}</select><button type="button" class="match-trigger" data-match-open="manual-account"><span id="manual-account-label">Ohne Konto</span><span>⌄</span></button></div></label>
<label id="manual-target-row" hidden>Zielkonto<div class="match-picker"><select name="to_account_id" id="manual-target" class="match-native"><option value="">Zielkonto auswählen</option>${(this.planInfo?.accounts||[]).map(a=>`<option value="${this.esc(a.id)}">${this.esc(this.accountMeta?.[a.id]?.owner||'Nicht zugeordnet')} · ${this.esc(this.accountMeta?.[a.id]?.bank||'Ohne Bankangabe')} · ${this.esc(a.name)}</option>`).join('')}</select><button type="button" class="match-trigger" data-match-open="manual-target"><span id="manual-target-label">Zielkonto auswählen</span><span>⌄</span></button></div></label>
<label>Kategorie (optional)<div class="match-picker"><select name="category_id" id="manual-category" class="match-native"><option value="">Ohne Kategorie</option>${(this.templateCategories||[]).filter(c=>c.kind==='expense'&&!c.archived).map(c=>`<option value="${this.esc(c.id)}">${this.esc(c.name)}</option>`).join('')}</select><button type="button" class="match-trigger" data-match-open="manual-category"><span id="manual-category-label">Ohne Kategorie</span><span>⌄</span></button></div></label><div class="ft-harmonized-actions"><button type="button" data-close-add-plan>Abbrechen</button><button class="primary" type="submit">Position anlegen</button></div></form>`}</section></div>`:''}
 ${this.showDraftPicker?`<div class="draft-overlay" id="draft-picker" role="dialog" aria-modal="true" aria-label="Planentwurf erstellen"><div class="draft-backdrop"></div><section class="panel draft-dialog"><button type="button" class="annual-draft-close" data-annual-draft-close aria-label="Schließen">×</button><h2>Planentwurf · ${this.esc(this.label(this.draftTarget||this.month))}</h2><p class="note">Wähle die Positionen aus der aktuellen Monatsvorlage. Individuelle Positionen kannst Du anschließend ergänzen.</p><form id="draft-selection-form" style="display:grid;gap:12px"><div class="draft-checklist"><div class="draft-checktop"><strong>Auswahl prüfen</strong><button type="button" id="draft-all">Alle auswählen</button><button type="button" id="draft-none">Alle abwählen</button><button type="button" id="draft-invert">Auswahl invertieren</button></div><strong>Monatsvorlage · ${this.esc(this.label(this.draftTarget||this.month))}</strong>${this.templates.filter(t=>t.active&&t.months.includes((this.draftTarget||this.month).slice(5))).map(t=>`<label class="draft-item"><input type="checkbox" data-include-template value="${this.esc(t.id)}" checked><span>${this.esc(t.name)}</span><strong>${this.money(t.amount_cents)}</strong></label>`).join('')||'<p class="note">Keine passenden Vorlagen</p>'}</div><div class="controls"><button type="submit">Planentwurf erstellen</button><button type="button" id="cancel-draft">Abbrechen</button></div></form></section></div>`:''}

 ${this.section==='planning'?`<section class="panel plan-status-card ${this.planInfo?.status==='released'?'is-released':''}"><div class="statusline"><strong>Monatsplanung</strong><span class="badge">${this.esc(this.planStatusLabel(this.planInfo?.status))}</span></div>${this.planInfo?.status==='released'?'':`<div class="controls plan-status-actions ft-plan-actions-grid">${this.planInfo?.status==='draft'?`<button type="button" id="template-compare" ${this.busy||this.editPosition||this.planInfo.month!==this.month?'disabled':''}>Aus Vorlage aktualisieren</button>`:`<button id="plan-create" ${!this.busy&&this.planInfo?.month===this.month&&!hasPlan?'':'disabled'}>Plan anlegen</button>`}<button type="button" id="add-plan-position" ${!this.busy&&this.planInfo?.month===this.month&&this.planInfo?.status==='draft'?'':'disabled'}>＋ Position</button><button id="plan-release" ${!this.busy&&this.planInfo?.month===this.month&&this.planInfo?.status==='draft'?'':'disabled'}>Plan freigeben</button><button aria-label="Löschen oder stornieren" id="plan-delete" class="ft-trash danger" ${!this.busy&&this.planInfo?.month===this.month&&this.planInfo?.status==='draft'?'':'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></svg></button></div>`}</section>`:''}
 ${interest?window.FTInterest.renderReport(this,interestOpen):''}
 ${this.section==='planning'?window.FTInterest.planSummary(d,this.month):''}
 ${this.error&&!interest?`<section class="panel" role="alert">${this.esc(this.error)}</section>`:''}
 ${this.section==='owners'?this.ownerChartMarkup():''}
 ${this.section==='annual'?`<div data-annual-summary>${this.annualBody('summary')}</div>${this.developmentFilters()}<div class="annual-body" data-annual-body>${this.annualBody('matrix')}</div>`:''}
 ${this.section==='planning'&&!hasPlan&&monthResult?.source==='closing'?`<section class="panel hero"><div class="eyebrow">Monatsergebnis aus Abschluss</div><strong class="${monthResult.net==null?'muted':monthResult.net>=0?'good':'bad'}">${this.money(monthResult.net)}</strong>${monthResult.net==null?'<p class="note">Bestätigter Referenzbestand fehlt.</p>':''}</section>`:''}
 ${interest||['owners','annual'].includes(this.section)?'':d&&(this.section==='development'||hasPlan)?`${this.section==='planning'?`<section class="panel hero"><div class="statusline"><span class="eyebrow">${monthResult?.source==='closing'?'Monatsergebnis aus Abschluss':'Erwartetes Monatsergebnis'}</span>${status===this.planInfo?.status?'':`<span class="badge"><span class="dot"></span>${this.esc(this.status(status))}</span>`}</div><strong class="${(monthResult?.source==='closing'?monthResult.net:net)>=0?'good':'bad'}">${monthResult?.source==='closing'?this.money(monthResult.net):fmt(net)}</strong>${monthResult?.source==='closing'?`<div class="ft-hero-comparison"><div><span>Plan</span><strong>${fmt(net)}</strong></div><div><span>Gebucht</span><strong>${this.money(monthResult.income+monthResult.expense)}</strong></div></div>${monthResult.net==null?'<p class="note">Bestätigter Referenzbestand fehlt.</p>':''}`:previousNet!=null?`<div class="ft-hero-comparison"><div><span>Vormonat</span><strong>${fmt(previousNet)}</strong></div><div><span>Veränderung</span><strong class="${net-previousNet>=0?'good':'bad'}">${fmt(net-previousNet)}</strong></div></div>`:''}</section>
 <div class="cards"><section class="panel"><div class="eyebrow">${monthResult?.source==='closing'?'Einnahmen · Plan':'Einnahmen'}</div><strong class="accent">${fmt(income)}</strong></section><section class="panel"><div class="eyebrow">${monthResult?.source==='closing'?'Ausgaben · Plan':'Ausgaben'}</div><strong>${fmt(Math.abs(expense))}</strong></section></div>`:''}
 ${this.section==='development'?this.developmentFilters()+this.devCard('categories','Kategorieentwicklung',this.categoryTrend())+this.devCard('monthly','Monatsbilanz',this.monthlyBalanceMarkup())+this.devCard('accounts','Kontoentwicklung',this.accountTrendMarkup()):''}
 ${this.section==='planning'?`<section class="panel"><h2 class="section-title">Monatspositionen</h2><p class="note">Filter gelten für die Liste. Summen und Freigabe betreffen den gesamten Monat.</p><div class="proposal-register"><div class="proposal-register-tabs" role="tablist" aria-label="Buchungstyp der Monatspositionen">${positionKinds.map(kind=>`<button type="button" class="proposal-kind-tab" role="tab" id="position-tab-${kind}" data-position-tab="${kind}" aria-controls="positions-${kind}" aria-selected="${kind===this.positionTab}" tabindex="${kind===this.positionTab?0:-1}">${rowkind[kind]}</button>`).join('')}</div>${positionKinds.map(kind=>`<div class="proposal-register-panel" data-position-pane="${kind}" id="positions-${kind}" role="tabpanel" aria-labelledby="position-tab-${kind}" ${kind===this.positionTab?'':'hidden'}><div class="scroll position-table-wrap"><table class="table position-table"><colgroup><col style="width:32%"><col style="width:21%"><col style="width:25%"><col style="width:22%"></colgroup><thead><tr><th>Position</th><th>Typ / Herkunft</th><th class="num">Betrag</th><th></th></tr></thead><tbody>${rows.filter(r=>r.kind===kind).map(r=>`${r._groupStart?`<tr class="plan-position-group"><td colspan="4"><button type="button" class="ft-list-group-toggle" data-plan-group="${this.esc(r._group)}" aria-expanded="${this.expandedPositionGroups?.has(r._group)||false}"><span>${this.esc(r._group.replace(/^[^/]+ \/ /,""))}</span><span class="ft-list-group-symbol" aria-hidden="true">${this.expandedPositionGroups?.has(r._group)?'−':'+'}</span></button></td></tr>`:''}<tr class="ft-plan-group-item" tabindex="-1" data-plan-position-id="${this.esc(r.position_id)}" data-group-position="${this.esc(r._group)}" ${this.expandedPositionGroups?.has(r._group)?'':'hidden'}><td>${this.esc(r.name)}${this.planActual?.positions?.find(p=>p.position_id===r.position_id)?`<div class="muted" style="font-size:11px">Ist: ${fmt(this.planActual.positions.find(p=>p.position_id===r.position_id).actual_cents)} · Rest: ${fmt(this.planActual.positions.find(p=>p.position_id===r.position_id).remaining_cents)}</div>`:''}${(this.planInfo?.debit_positions?.[r.position_id]||this.planInfo?.debit_templates?.[r.position_id.slice(4)]||{}).enabled?`<div class="muted" style="font-size:11px">Lastschrift · ${(this.planInfo?.debit_positions?.[r.position_id]||this.planInfo?.debit_templates?.[r.position_id.slice(4)]).day}. · ${(this.planInfo?.debit_positions?.[r.position_id]||this.planInfo?.debit_templates?.[r.position_id.slice(4)]).automatic?'Automatik vorgesehen':'manuell'}</div>`:''}${this.planInfo?.account_assignments?.[r.position_id]?`<div class="muted" style="font-size:11px">Konto: ${this.esc(this.planInfo.accounts?.find(a=>a.id===this.planInfo.account_assignments[r.position_id])?.name||'')}</div>`:''}</td><td><span class="ft-plan-mobile-category-label">${r._category?.name?'Kategorie':'Art'}</span><span class="muted">${this.esc(r._category?.name||rowkind[r.kind]||r.kind)}</span><div class="muted" style="font-size:11px">${this.esc(r.source_cell)}</div></td><td class="num"><span class="ft-plan-mobile-amount-label">Plan</span>${r.amount_cents==null?this.esc(r.text_value):fmt(r.amount_cents)}</td><td>${this.planInfo?.status==='draft'&&['income','expense','saving_transfer','household_aggregate'].includes(r.kind)?`<span class="actions-buttons"><button data-plan-edit="${this.esc(r.position_id)}" class="ft-pencil" aria-label="Planwert bearbeiten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-.8L19.2 8a2.1 2.1 0 0 0-3-3L5 16.2 4 20ZM14.5 6.7l2.8 2.8"/></svg></button><button data-plan-exclude="${this.esc(r.position_id)}" class="ft-trash ft-trash" title="Aus Entwurf entfernen" aria-label="${this.esc(r.name)} aus Planentwurf entfernen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></svg></button></span>`:''}</td></tr>${this.editPosition===r.position_id&&this.planInfo?.status==='draft'?`<tr class="ft-plan-group-item" data-group-position="${this.esc(r._group)}" ${this.expandedPositionGroups?.has(r._group)?'':'hidden'}><td colspan="4" class="inline-editor-cell"><section class="panel ft-plan-edit-panel" id="plan-position-editor" role="region" aria-label="Planposition bearbeiten"><div class="ft-plan-edit-heading"><div><div class="eyebrow">Monatsplanung · ${this.esc(this.label(this.month))}</div><h2 class="section-title">Planposition bearbeiten</h2><p class="note">${this.esc(r.name)}</p></div><button type="button" id="cancel-plan-position" class="ft-plan-edit-close" aria-label="Bearbeitung schließen">×</button></div><form id="plan-position-form" class="ft-plan-edit-form"><label>Betrag (€)<input name="amount_eur" inputmode="decimal" autocomplete="off" required value="${this.esc(String((r.amount_cents||0)/100).replace('.',','))}"/></label><label>Zugeordnetes Konto (bei Lastschrift erforderlich)<div class="match-picker"><select class="match-native" name="account_id" id="edit-plan-account"><option value="">Noch kein Konto zugeordnet</option>${this.planAccountChoices(this.planInfo?.account_assignments?.[r.position_id]||'')}</select><button type="button" class="match-trigger" data-match-open="edit-plan-account"><span id="edit-plan-account-label">${this.esc((()=>{const id=this.planInfo?.account_assignments?.[r.position_id];const a=(this.planInfo?.accounts||[]).find(x=>x.id===id);return a?(this.accountMeta?.[id]?.bank||'Ohne Bankangabe')+' · '+(this.accountMeta?.[id]?.display_name||a.name):'Noch kein Konto zugeordnet';})())}</span><span aria-hidden="true">⌄</span></button></div></label><fieldset class="ft-debit-group"><legend>Lastschrift &amp; Verbuchung</legend><label class="ft-debit-option"><input type="checkbox" name="debit_enabled" ${((this.planInfo?.debit_positions?.[r.position_id]||this.planInfo?.debit_templates?.[r.position_id.slice(4)]||{}).enabled)?'checked':''}><span>Lastschrift</span></label><label class="ft-debit-day">Erwarteter Buchungstag (1–31)<input type="number" name="debit_day" min="1" max="31" value="${this.esc((this.planInfo?.debit_positions?.[r.position_id]||this.planInfo?.debit_templates?.[r.position_id.slice(4)]||{}).day||'')}"></label><label class="ft-debit-option"><input type="checkbox" name="debit_automatic" ${((this.planInfo?.debit_positions?.[r.position_id]||this.planInfo?.debit_templates?.[r.position_id.slice(4)]||{}).automatic)?'checked':''}><span>Automatisch verbuchen</span></label><small class="ft-debit-hint">Automatik nur bei Kontofreigabe und gültiger Kontozuordnung. Bei Umbuchungen sind beide Konten erforderlich.</small></fieldset>${r.kind==='saving_transfer'?`<label>Zielkonto<div class="match-picker"><select class="match-native" name="to_account_id" id="edit-plan-target" required><option value="">Zielkonto auswählen</option>${this.planAccountChoices((this.planInfo?.manual_transfer_targets?.[r.position_id]||this.planInfo?.template_transfer_targets?.[r.position_id.slice(4)]||''))}</select><button type="button" class="match-trigger" data-match-open="edit-plan-target"><span id="edit-plan-target-label">${this.esc((this.planInfo?.accounts||[]).find(a=>a.id===(this.planInfo?.manual_transfer_targets?.[r.position_id]||this.planInfo?.template_transfer_targets?.[r.position_id.slice(4)]))?.name||'Zielkonto auswählen')}</span><span>⌄</span></button></div></label>`:''}<label>Kategorie<div class="match-picker"><select class="match-native" name="category_id" id="edit-plan-category"><option value="">Ohne Kategorie</option>${(this.templateCategories||[]).filter(c=>c.kind===r.kind&&(!c.archived||this.planInfo?.categories?.[r.position_id]===c.id)).map(c=>`<option value="${this.esc(c.id)}" ${this.planInfo?.categories?.[r.position_id]===c.id?'selected':''}>${this.esc(c.name)}</option>`).join('')}</select><button type="button" class="match-trigger" data-match-open="edit-plan-category"><span id="edit-plan-category-label">${this.esc((this.templateCategories||[]).find(c=>c.id===this.planInfo?.categories?.[r.position_id])?.name||'Ohne Kategorie')}</span><span aria-hidden="true">⌄</span></button></div></label><div class="ft-harmonized-actions"><button type="button" data-cancel-plan-position>Abbrechen</button><button type="submit" class="primary">Änderungen speichern</button></div></form></section></td></tr>`:''}`).join('')||'<tr><td colspan="4" class="empty">Keine Positionen</td></tr>'}</tbody></table></div></div>`).join('')}</div>${this.categoryUnmappedMarkup()}</section>`:''}

 ${this.section==='actual'?`<fieldset class="panel ft-card-frame"><legend>Plan und zugeordnete Buchungen</legend><p class="note ft-card-note">Zugeordnet enthält ausschließlich Plan-verknüpfte Beträge. Die gesamten gebuchten Einnahmen und Ausgaben stehen in Monat → Übersicht.</p>${this.planActual?`<div class="ft-actual-kpi-grid">${[['Plan','plan_cents'],['Zugeordnet','actual_cents']].map(([title,key])=>{const expenses=this.planActual.positions.filter(p=>window.FTFilters?.matches(this,p)!==false&&p.kind==='expense').reduce((a,p)=>a+Number(p[key]||0),0);const incomes=this.planActual.positions.filter(p=>window.FTFilters?.matches(this,p)!==false&&p.kind==='income').reduce((a,p)=>a+Number(p[key]||0),0);return `<fieldset class="panel ft-card-frame ft-actual-kpi-card"><legend>${title}</legend><div class="ft-actual-kpi-line"><span>Ausgaben</span><strong>${fmt(expenses)}</strong></div><div class="ft-actual-kpi-line"><span>Einnahmen</span><strong>${fmt(incomes)}</strong></div><div class="ft-actual-kpi-line ft-actual-kpi-balance"><span>Bilanz</span><strong>${fmt(incomes-expenses)}</strong></div></fieldset>`;}).join('')}</div><div class="plan-actual-list ft-actual-kind-list">${this.actualGroupsMarkup(fmt)}</div><fieldset class="panel ft-card-frame ft-actual-open"><legend>Nicht vollständig zugeordnete Buchungen</legend><div class="plan-actual-list">${this.renderUnassignedBookings(fmt)}</div></fieldset>`:'<p class="note">Plan-Ist-Daten konnten nicht geladen werden. Bitte aktualisieren. Bei wiederholtem Fehler das HA-Protokoll prüfen.</p>'}</fieldset>`:''}

 ${this.section==='planning'&&this.planInfo?.status==='released'?`<section class="panel" style="margin-top:40px"><h2 class="section-title">Planfreigabe zurücknehmen</h2><p class="note">Nur zur gezielten Korrektur. Buchungsvorschläge werden während der Überarbeitung gesperrt.</p><button id="plan-revise">Freigabe zurücknehmen und Entwurf bearbeiten</button></section>`:''}`:(this.section==='annual'?'':!this.busy&&!hasPlan&&this.section==='actual'?'<section class="panel" role="status"><strong>Kein Monatsplan für den Vergleich</strong><p class="note">Lege unter „Finanzplanung → Monatsplanung“ einen Plan für diesen Monat an.</p></section>':!this.busy&&!hasPlan?'<section class="panel" role="status"><strong>Noch kein Planentwurf vorhanden</strong><p class="note">Für diesen Monat wurde noch kein Entwurf angelegt. Mit „Plan anlegen“ kannst du die Monatsplanung beginnen.</p></section>':'<section class="panel">Finanzdaten werden geladen …</section>')}</main>`;
 this.bindOwnerChart();
 this.bindAnnualButtons();
 this.bindBalanceControls();
 this.bindAccountTrend();
 this.shadowRoot.querySelector('[data-context-search]')?.addEventListener('click',()=>this.dispatchEvent(new CustomEvent('ft-context-search',{bubbles:true,composed:true})));
 if(interest){window.FTInterest.bindReport(this);this.shadowRoot.querySelector('.controls').hidden=true;this.shadowRoot.querySelector('.controls').insertAdjacentElement('afterend',(()=>{const b=document.createElement('button');b.type='button';b.className='ft-interest-search';b.setAttribute('aria-label','Zinsentwicklung durchsuchen');b.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';b.addEventListener('click',()=>this.dispatchEvent(new CustomEvent('ft-context-search',{bubbles:true,composed:true})));return b;})());return;}
 this.shadowRoot.querySelectorAll('[data-match-position]').forEach(b=>b.addEventListener('click',()=>{this.matchPosition=b.dataset.matchPosition;this.matchTransaction='';this.render();this.shadowRoot.getElementById('plan-actual-form')?.scrollIntoView({behavior:'smooth',block:'nearest'});}));
 this.shadowRoot.querySelectorAll('[data-match-transaction]').forEach(b=>b.addEventListener('click',()=>{this.matchTransaction=b.dataset.matchTransaction;this.matchPosition=this.planActual?.transactions?.find(t=>t.id===this.matchTransaction)?.suggestions?.[0]?.position_id||'';this.render();this.shadowRoot.getElementById('plan-actual-form')?.scrollIntoView({behavior:'smooth',block:'nearest'});}));
 this.shadowRoot.getElementById('cancel-actual')?.addEventListener('click',()=>{this.matchPosition='';this.matchTransaction='';this.render();});this.shadowRoot.querySelectorAll('[data-match-open]').forEach(b=>b.addEventListener('click',()=>this.openMatchPicker(b.dataset.matchOpen)));
 this.shadowRoot.querySelectorAll('[data-actual-edit],[data-actual-void]').forEach(b=>b.addEventListener('click',()=>this.dispatchEvent(new CustomEvent('ft-open-actual-booking',{bubbles:true,composed:true,detail:{month:this.month,transaction_id:b.dataset.actualEdit||b.dataset.actualVoid,action:b.hasAttribute('data-actual-void')?'void':'edit'}}))));
 this.shadowRoot.querySelectorAll('[data-remove-link]').forEach(b=>b.addEventListener('click',async()=>{if(!await window.FTDialog.confirm('Plan-Ist-Abgleich','Diese Plan-Ist-Zuordnung entfernen? Die Buchung bleibt erhalten.'))return;try{await this._hass.callWS({type:'finance_tracker/plan_actual',op:'remove',data:{month:this.month,link_id:b.dataset.removeLink}});await this.refresh();}catch(e){await window.FTDialog.alert('Finanzplanung',e.message||String(e));}}));
 this.shadowRoot.getElementById('plan-actual-form')?.addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target);const amount=window.FTAmountText(f.get('amount_eur')||'');if(!/^\d+(\.\d{1,2})?$/.test(amount)){await window.FTDialog.alert('Plan-Ist-Abgleich','Bitte einen gültigen Eurobetrag eingeben');return;}try{await this._hass.callWS({type:'finance_tracker/plan_actual',op:'assign',data:{month:this.month,position_id:f.get('position_id'),transaction_id:f.get('transaction_id'),amount_cents:Math.round(Number(amount)*100)}});this.matchPosition='';this.matchTransaction='';await this.refresh();}catch(e){await window.FTDialog.alert('Finanzplanung',e.message||String(e));}});
 this.shadowRoot.getElementById('add-plan-position')?.addEventListener('click',()=>{this.addPlanOpen=true;this.addPlanMode='manual';this.editPosition=null;this.matchPosition='';this.showDraftPicker=false;this.render();});
 this.shadowRoot.querySelectorAll('[data-close-add-plan]').forEach(b=>b.addEventListener('click',()=>{this.addPlanOpen=false;this.render();}));
 this.shadowRoot.querySelectorAll('[name="add-plan-mode"]').forEach(b=>b.addEventListener('change',()=>{this.addPlanMode=b.value;this.render();}));
 this.shadowRoot.getElementById('add-template-plan-form')?.addEventListener('submit',async e=>{e.preventDefault();const ids=[...e.target.querySelectorAll('[name="template_id"]:checked')].map(x=>x.value);if(!ids.length)return;try{for(const id of ids)await this._hass.callWS({type:'finance_tracker/templates',op:'apply',data:{id,months:[this.month]}});this.addPlanOpen=false;await this.refresh();}catch(error){await window.FTDialog.alert('Finanzplanung',error.message||String(error));}});
 this.shadowRoot.getElementById('manual-target-row')?.toggleAttribute('hidden',this.shadowRoot.getElementById('manual-kind')?.value!=='saving_transfer');this.shadowRoot.getElementById('add-manual-plan-form')?.querySelector('[name=kind]')?.addEventListener('change',e=>{const transfer=e.target.value==='saving_transfer';const row=this.shadowRoot.getElementById('manual-target-row');if(row)row.hidden=!transfer;const target=this.shadowRoot.getElementById('manual-target');if(target)target.required=transfer;const source=this.shadowRoot.getElementById('manual-account');if(source)source.required=transfer;const caption=this.shadowRoot.getElementById('manual-account-caption');if(caption)caption.textContent=transfer?'Quellkonto':'Konto (optional)';const select=this.shadowRoot.getElementById('manual-category');if(!select)return;select.innerHTML='<option value="">Ohne Kategorie</option>'+ (this.templateCategories||[]).filter(c=>c.kind===e.target.value&&!c.archived).map(c=>`<option value="${this.esc(c.id)}">${this.esc(c.name)}</option>`).join('');this.shadowRoot.getElementById('manual-category-label').textContent='Ohne Kategorie';});
 this.shadowRoot.getElementById('add-manual-plan-form')?.addEventListener('submit',async e=>{e.preventDefault();const form=new FormData(e.target);const raw=window.FTAmountText(form.get('amount_eur')||'');if(!/^-?\d+(\.\d{1,2})?$/.test(raw)){await window.FTDialog.alert('Finanzplanung','Ungültiger Betrag');return;}try{await this._hass.callWS({type:'finance_tracker/plan_edit',op:'add_position',data:{month:this.month,name:form.get('name'),kind:form.get('kind'),amount_cents:Math.round(Math.abs(Number(raw))*100),account_id:form.get('account_id')||null,to_account_id:form.get('kind')==='saving_transfer'?(form.get('to_account_id')||null):null,category_id:form.get('category_id')||null}});this.addPlanOpen=false;await this.refresh();}catch(error){await window.FTDialog.alert('Finanzplanung',error.message||String(error));}});
 this.shadowRoot.querySelector('[data-ha-sidebar]')?.addEventListener('click',()=>this.dispatchEvent(new Event('hass-toggle-menu',{bubbles:true,composed:true})));
 this.shadowRoot.getElementById('month-open')?.addEventListener('click',()=>this.openMonthGrid());
 this.shadowRoot.getElementById('draft-selection-form')?.addEventListener('submit',e=>{e.preventDefault();this.createSelectedPlan(this.draftTarget);});
 for(const [id,checked] of [['draft-all',true],['draft-none',false]])this.shadowRoot.getElementById(id)?.addEventListener('click',()=>this.shadowRoot.querySelectorAll('[data-include-template]').forEach(x=>x.checked=checked));
 this.shadowRoot.getElementById('draft-invert')?.addEventListener('click',()=>this.shadowRoot.querySelectorAll('[data-include-template]').forEach(x=>x.checked=!x.checked));
 this.shadowRoot.querySelectorAll('#cancel-draft,[data-annual-draft-close]').forEach(b=>b.addEventListener('click',()=>{this.showDraftPicker=false;this.render();}));

 this.shadowRoot.getElementById('plan-position-form')?.addEventListener('submit',e=>this.savePlanPosition(e));this.shadowRoot.querySelectorAll('#cancel-plan-position,[data-cancel-plan-position]').forEach(b=>b.addEventListener('click',()=>{this.editPosition=null;this.render();}));
 this.shadowRoot.getElementById('plan-create')?.addEventListener('click',()=>(this.showDraftPicker=true,this.draftTarget=this.month,this.render()));
 
 this.shadowRoot.getElementById('template-compare')?.addEventListener('click',e=>this.compareTemplate(e.currentTarget));
 this.shadowRoot.getElementById('plan-release')?.addEventListener('click',()=>this.planAction('release'));
 this.shadowRoot.getElementById('plan-delete')?.addEventListener('click',async()=>{const month=this.month;if(!await window.FTDialog.confirm('Finanzplanung','Monatsentwurf '+this.label(month)+' wirklich löschen?\n\nAlle manuellen Planwerte und übernommenen Vorlagenpositionen dieses Entwurfs werden entfernt. Bereits vorhandene Monatsdaten bleiben erhalten.'))return;try{await this._hass.callWS({type:'finance_tracker/plan_edit',op:'delete',data:{month}});this.editPosition=null;this.showDraftPicker=false;this.month=this.previousMonth(month);await this.refresh();}catch(e){await window.FTDialog.alert('Finanzplanung',e.message||String(e));}});
 this.shadowRoot.getElementById('plan-revise')?.addEventListener('click',async()=>{{const hasLinks=(this.planActual?.links||[]).length>0;const text='Planfreigabe für '+this.label(this.month)+' zurücknehmen?\n\n'+(hasLinks?'Dieser Monatsplan enthält '+this.planActual.links.length+' bestehende Plan-Ist-Zuordnungen. ':'')+'Bereits bestätigte Ist-Buchungen und Kontostände bleiben unverändert. Planänderungen können die Plan-Ist-Abweichungen verändern; neue Buchungsvorschläge sind bis zur Freigabe gesperrt.';if(await window.FTDialog.confirm('Finanzplanung',text))this.planAction('revise');}});
 this.shadowRoot.querySelectorAll('[data-plan-exclude]').forEach(b=>b.addEventListener('click',async()=>{const pid=b.dataset.planExclude;const row=(this.data?.rows||[]).find(r=>r.position_id===pid);if(!await window.FTDialog.confirm('Finanzplanung','„'+(row?.name||'Position')+'“ aus dem Entwurf '+this.label(this.month)+' entfernen?\n\nDie Monatsvorlage und historische Daten bleiben erhalten.'))return;try{await this._hass.callWS({type:'finance_tracker/plan_edit',op:'exclude',data:{month:this.month,position_id:pid}});this.editPosition=null;await this.refresh();}catch(e){await window.FTDialog.alert('Finanzplanung',e.message||String(e));}}));
 this.shadowRoot.querySelectorAll('[data-plan-edit]').forEach(b=>b.addEventListener('click',()=>this.editPlan(b.dataset.planEdit)));
 if(this.section==='development'&&this._pendingDevelopmentMonth)this.markDevelopmentLoading(this._pendingDevelopmentMonth);
 this.shadowRoot.getElementById('refresh')?.addEventListener('click',()=>this.refresh());this.shadowRoot.getElementById('month')?.addEventListener('change',e=>{this.month=e.target.value;this.refresh();});this.shadowRoot.getElementById('prev')?.addEventListener('click',()=>this.changeHeaderMonth(-1));this.shadowRoot.getElementById('next')?.addEventListener('click',()=>this.changeHeaderMonth(1));this.shadowRoot.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{this.view=b.dataset.view;this.editPosition=null;this.matchPosition='';this.matchTransaction='';this.addPlanOpen=false;this.showDraftPicker=false;this.render();}));this.shadowRoot.querySelectorAll('[data-plan-group]').forEach(b=>b.addEventListener('click',()=>{const key=b.dataset.planGroup;const open=!this.expandedPositionGroups.has(key);if(open)this.expandedPositionGroups.add(key);else this.expandedPositionGroups.delete(key);b.setAttribute('aria-expanded',String(open));b.querySelector('.ft-list-group-symbol').textContent=open?'−':'+';this.shadowRoot.querySelectorAll('[data-group-position]').forEach(r=>{if(r.dataset.groupPosition===key)r.hidden=!open;});}));
 this.shadowRoot.querySelectorAll('[data-unmapped-position]').forEach(button=>button.addEventListener('click',async()=>{
  const id=button.dataset.unmappedPosition;
  if(!(this.data?.rows||[]).some(row=>row.position_id===id)){await window.FTDialog.alert('Planposition','Diese Position ist nicht mehr im aktuellen Monatsplan verfügbar. Bitte aktualisieren.');return;}
  this.selectPositionTab(this.data.rows.find(row=>row.position_id===id).kind);
  let target=[...this.shadowRoot.querySelectorAll('[data-plan-position-id]')].find(el=>el.dataset.planPositionId===id);
  if(!target){await window.FTDialog.alert('Planposition','Die Position konnte nicht angezeigt werden. Bitte aktualisieren.');return;}
  const group=target.dataset.groupPosition;const toggle=[...this.shadowRoot.querySelectorAll('[data-plan-group]')].find(el=>el.dataset.planGroup===group);
  if(toggle?.getAttribute('aria-expanded')==='false')toggle.click();
  if(this.planInfo?.status==='draft'){await this.editPlan(id);return;}
  await window.FTDialog.alert('Planposition','Der Monatsplan ist freigegeben. Die Position kann nach dem Zurücknehmen der Planfreigabe bearbeitet werden. Bereits erfasste Buchungen bleiben erhalten.');
  target=[...this.shadowRoot.querySelectorAll('[data-plan-position-id]')].find(el=>el.dataset.planPositionId===id);
  if(target){target.focus({preventScroll:true});target.scrollIntoView({behavior:'smooth',block:'center'});}
 }));
 this.shadowRoot.querySelector('[data-unmapped-toggle]')?.addEventListener('click',e=>{
  const button=e.currentTarget;this.unmappedOpen=!this.unmappedOpen;
  button.setAttribute('aria-expanded',String(this.unmappedOpen));button.querySelector('.ft-list-group-symbol').textContent=this.unmappedOpen?'−':'+';
  const content=this.shadowRoot.getElementById('plan-unmapped-content');if(content)content.hidden=!this.unmappedOpen;
 });
 this.shadowRoot.querySelectorAll('[data-dev-filter]').forEach(b=>b.addEventListener('click',()=>{const filters=this.section==='annual'?this.annualOpen:this.devOpen,id=b.dataset.devFilter,open=!filters.has(id);if(open)filters.add(id);else filters.delete(id);b.setAttribute('aria-expanded',String(open));b.querySelector('.ft-list-group-symbol').textContent=open?'−':'+';this.shadowRoot.querySelector(`[data-dev-filter-body="${id}"]`).hidden=!open;}));
 this.bindDevelopmentAccounts();
 this.bindCategoryTrend();
 const pages=this.shadowRoot.querySelector('.ft-trend-pages');
 const restorePage=()=>{const yearLabel=this.shadowRoot.querySelector('[data-trend-year-label]');if(yearLabel)yearLabel.textContent=String(this.trendYear-2+this.trendPage);this.shadowRoot.querySelectorAll('[data-trend-year-nav]').forEach(button=>button.disabled=this.trendPage+Number(button.dataset.trendYearNav)<this.trendPageLimits()[0]||this.trendPage+Number(button.dataset.trendYearNav)>this.trendPageLimits()[1]);};
 const updateTrendMonths=()=>{window.FTFilters?.saveMonths(this);if(this.section==='annual'){const summary=this.shadowRoot.querySelector('[data-dev-count="months"]');if(summary)summary.textContent=this.filterCount('months');for(const b of this.shadowRoot.querySelectorAll('[data-trend-month]')){b.checked=this.trendMonths.has(b.dataset.trendMonth);b.disabled=this.trendMonths.size>=12&&!b.checked;}const count=this.shadowRoot.querySelector('[data-trend-count]'),note=this.shadowRoot.querySelector('[data-trend-note]');if(count)count.textContent='Monatsauswahl · '+this.trendMonths.size+'/12';if(note)note.textContent=this.trendMonths.size===12?'Maximal 12 Monate · zum Wechseln erst abwählen.':'Jahr wechseln: Pfeile oder wischen';this.loadAnnualSelection();return;}for(const b of this.shadowRoot.querySelectorAll('[data-trend-month]')){b.checked=this.trendMonths.has(b.dataset.trendMonth);b.disabled=this.trendMonths.size>=12&&!b.checked;}for(const selector of ['[data-trend-count]','[data-trend-note]']){const node=this.shadowRoot.querySelector(selector),selection=document.createElement('template');selection.innerHTML=this.trendSelection();const next=selection.content.querySelector(selector);if(node&&next)node.textContent=next.textContent;}const count=this.shadowRoot.querySelector('[data-dev-count="months"]');if(count)count.textContent=this.filterCount('months');this.redrawDevelopmentCharts();};
 pages?.addEventListener('change',event=>{const b=event.target.closest?.('[data-trend-month]');if(!b)return;const m=b.dataset.trendMonth;if(b.checked){if(this.trendMonths.size<12)this.trendMonths.add(m);}else this.trendMonths.delete(m);updateTrendMonths();});
 const changeTrendYear=delta=>{const [min,max]=this.trendPageLimits();this.trendPage=Math.max(min,Math.min(max,this.trendPage+delta));const template=document.createElement('template');template.innerHTML=this.trendSelection();const next=template.content.querySelector('.ft-trend-pages');if(pages&&next)pages.replaceChildren(...next.childNodes);restorePage();};
 this.shadowRoot.querySelectorAll('[data-trend-year-nav]').forEach(button=>button.addEventListener('click',()=>changeTrendYear(Number(button.dataset.trendYearNav))));
 let trendTouch=null;pages?.addEventListener('pointerdown',event=>{trendTouch=event.pointerType==='touch'?{x:event.clientX,y:event.clientY}:null;});pages?.addEventListener('pointerup',event=>{if(!trendTouch)return;const dx=event.clientX-trendTouch.x,dy=event.clientY-trendTouch.y;trendTouch=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)changeTrendYear(dx<0?1:-1);});pages?.addEventListener('pointercancel',()=>trendTouch=null);
 this.shadowRoot.querySelectorAll('[data-trend-action]').forEach(b=>b.addEventListener('click',()=>{const action=b.dataset.trendAction,y=this.trendYear-2+this.trendPage,keys=Array.from({length:12},(_,i)=>`${y}-${String(i+1).padStart(2,'0')}`);if(action==='clear')this.trendMonths.clear();else{const next=new Set([...this.trendMonths].filter(m=>!m.startsWith(y+'-')));for(const m of keys)if(next.size<12&&(action==='all'||!this.trendMonths.has(m)))next.add(m);this.trendMonths=next;}updateTrendMonths();}));
 this.shadowRoot.querySelectorAll('[data-position-tab]').forEach(b=>{
  b.addEventListener('click',()=>this.selectPositionTab(b.dataset.positionTab));
  b.addEventListener('keydown',e=>{
   const i=positionKinds.indexOf(b.dataset.positionTab),n=positionKinds.length;
   const next={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[e.key];
   if(Number.isInteger(next)){e.preventDefault();this.selectPositionTab(positionKinds[next],true);}
  });
 });
 }
}
customElements.define(tag,Planning);
})();
