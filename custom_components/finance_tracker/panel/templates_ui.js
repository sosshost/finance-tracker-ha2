/* Finance Tracker · Monatsvorlage */
(()=>{
const tag='finance-tracker-templates-panel-v452';if(customElements.get(tag))return;
class Templates extends HTMLElement{
 constructor(){super();this.attachShadow({mode:'open'});this.shadowRoot.addEventListener('click',event=>{
  const button=event.composedPath().find(x=>x instanceof HTMLElement&&x.matches?.('button'));
  if(!button)return;
  if(button.matches('#new,[data-edit],#month-grid-open')){
    this.editor=false;this.editId=null;this.pickerOpen=false;
    this.shadowRoot.querySelectorAll('.picker-overlay,#editor').forEach(x=>x.hidden=true);
  }
  if(button.matches('[data-edit],[data-plan-edit],[data-edit-account],[data-proposal-edit],[data-match-position],[data-match-transaction],[data-planlink],[data-detail],#new,#add-plan-position,#plan-create,#month-open,#month-grid-open,[data-account-open],[data-plan-open],[data-tpl-account],#choose-category')){
   this.dispatchEvent(new CustomEvent('ft-dialog-request',{bubbles:true,composed:true,detail:{owner:this}}));
  }
 },true);this.month=new Date().toLocaleDateString('sv-SE').slice(0,7);this.templates=[];this.categories=[];this.accounts=[];this.accountMeta={};this.accountOwners=[];this.editId=null;this.editor=false;this.filter='all';this.templateTab='expense';this.busy=false;this.error='';this.pickerOpen=false;this.pickerSearch='';this.draftCategory='';this.draftKind='expense';this.expandedGroups=new Set();}

 abortTransient(redraw=true){
  this.editor=false;this.editId=null;this.pickerOpen=false;
  this.shadowRoot.querySelectorAll('.picker-overlay,.ft-month-overlay').forEach(x=>x.remove());
  if(!redraw)this._request=(this._request||0)+1;
  if(redraw&&this.templates)this.render();
 }
 set hass(h){this._hass=h;if(h&&!this.managedByTracker&&!this.started){this.started=true;this.refresh();}}
 connectedCallback(){if(!this.managedByTracker)this.render();}
 esc(x){return String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
 money(c){return (Number(c||0)/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});}
 label(m){const [y,n]=m.split('-');return new Date(+y,+n-1,1).toLocaleDateString('de-DE',{month:'long',year:'numeric'});}
 shift(m,n){const [y,k]=m.split('-').map(Number);const d=new Date(y,k-1+n,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');}
 async refresh(){
  if(!this._hass)return;
  const seq=this._request=(this._request||0)+1,month=this.month;
  const current=()=>seq===this._request&&month===this.month;
  this.expandedGroups.clear();this.busy=true;this.render();
  try{
   const [t,v,a,meta]=await Promise.all([
    this._hass.callWS({type:'finance_tracker/templates',op:'list',data:{}}),
    this._hass.callWS({type:'finance_tracker/v2',op:'overview',data:{month}}),
    this._hass.callWS({type:'finance_tracker/plan_edit',op:'info',data:{month}}),
    this._hass.callWS({type:'finance_tracker/account_meta',op:'list',data:{}})
   ]);
   if(!current())return;
   if(v.month!==month||a.month!==month)throw Error('Monatsdaten stimmen nicht mit der Auswahl überein');
   this.templates=t.templates||[];this.categories=v.categories||[];this.accounts=a.accounts||[];
   this.accountMeta=Object.fromEntries((meta.accounts||[]).map(x=>[x.account_id,x]));
   this.accountOwners=meta.owners||[];this.error='';
  }catch(e){if(current())this.error=e.message||String(e);}
  finally{if(current()){this.busy=false;this.render();}}
 }
 monthOptions(){const values=new Set([this.month]);for(let i=-12;i<=24;i++)values.add(this.shift(this.month,i));return [...values].sort((a,b)=>b.localeCompare(a)).map(m=>`<option value="${m}" ${m===this.month?'selected':''}>${this.esc(this.label(m))}</option>`).join('');}
 monthGrid(chosen=[]){return Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0')).map(m=>`<label class="month-chip"><input type="checkbox" name="months" value="${m}" ${chosen.includes(m)?'checked':''}><span>${this.esc(new Date(2024,Number(m)-1,1).toLocaleDateString('de-DE',{month:'short'}))}</span></label>`).join('');}
 accountChoices(chosen){const owner=a=>this.accountMeta[a.id]?.owner||'Nicht zugeordnet';const bank=a=>this.accountMeta[a.id]?.bank||'Ohne Bankangabe';const name=a=>this.accountMeta[a.id]?.display_name||a.name;const owners=[...new Set([...(this.accountOwners||[]).map(o=>o.name),...this.accounts.map(owner)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de',{sensitivity:'base'}));return owners.map(o=>{const arr=this.accounts.filter(a=>owner(a)===o).sort((a,b)=>bank(a).localeCompare(bank(b),'de')||name(a).localeCompare(name(b),'de'));return arr.length?`<optgroup label="${this.esc(o)}">${arr.map(a=>`<option value="${this.esc(a.id)}" ${a.id===chosen?'selected':''}>${this.esc(bank(a)+' · '+name(a))}</option>`).join('')}</optgroup>`:''}).join('');}
 accountPicker(field,chosen,optional=true){
  const account=this.accounts.find(a=>a.id===chosen);
  const label=account?(this.accountMeta[account.id]?.display_name||account.name):(optional?'Ohne Konto':'Konto auswählen');
  const sub=account?[this.accountMeta[account.id]?.owner||'Nicht zugeordnet',this.accountMeta[account.id]?.bank||'Ohne Bankangabe'].join(' · '):'Tippen zum Auswählen';
  return `<div class="account-picker"><select name="${field}" id="tpl-${field}" class="account-native" ${optional?'':'required'}><option value="">${optional?'Ohne Konto':'Konto auswählen'}</option>${this.accountChoices(chosen)}</select><button type="button" class="account-trigger" data-tpl-account="${field}" aria-haspopup="dialog"><span><strong id="tpl-${field}-title">${this.esc(label)}</strong><small id="tpl-${field}-subtitle">${this.esc(sub)}</small></span><span class="account-chevron">⌄</span></button></div>`;
 }
 openAccountPicker(field){
  const select=this.shadowRoot.getElementById('tpl-'+field);if(!select)return;
  this.shadowRoot.querySelectorAll('.picker-overlay').forEach(n=>n.remove());const root=document.createElement('div');root.className='picker-overlay';root.id='account-picker-modal';this.shadowRoot.append(root);
  const owners=[...new Set([...(this.accountOwners||[]).map(o=>o.name),...this.accounts.map(a=>this.accountMeta[a.id]?.owner||'Nicht zugeordnet')].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de',{sensitivity:'base'}));
  const meta=a=>this.accountMeta[a.id]||{};
  const order=arr=>[...arr].sort((a,b)=>(meta(a).bank||'').localeCompare(meta(b).bank||'','de')||(meta(a).display_name||a.name).localeCompare(meta(b).display_name||b.name,'de'));
  const groups=owners.map(owner=>{const list=order(this.accounts.filter(a=>(meta(a).owner||'Nicht zugeordnet')===owner));return list.length?`<div class="picker-group">${this.esc(owner)}</div>${list.map(a=>{const m=meta(a);const title=[owner,m.bank||'Ohne Bankangabe',m.display_name||a.name].join(' · ');const subtitle=m.account_type||'';return `<button type="button" class="picker-item account-choice ${select.value===a.id?'selected':''}" data-account-id="${this.esc(a.id)}" data-search="${this.esc((title+' '+subtitle+' '+owner).toLocaleLowerCase('de'))}"><span><strong>${m.favorite?'★ ':''}${this.esc(title)}</strong><small>${this.esc(subtitle)}</small></span><span>${select.value===a.id?'✓':''}</span></button>`;}).join('')}`:''}).join('');
  root.innerHTML=`<div class="picker-backdrop" data-tpl-close></div><section class="picker-dialog" role="dialog" aria-modal="true" aria-label="Konto auswählen"><header><strong>${field==='to_account_id'?'Zielkonto':'Konto'} auswählen</strong><button type="button" data-tpl-close aria-label="Schließen">×</button></header><div class="picker-search"><input type="search" placeholder="Konto, Inhaber oder Bank suchen …" aria-label="Konto suchen"></div><div class="picker-list"><button type="button" class="picker-item account-choice" data-account-id="" data-search="ohne konto">Ohne Konto</button>${groups}</div><div class="ft-harmonized-actions" style="padding:12px"><button type="button" data-tpl-close>Abbrechen</button></div></section>`;
  const close=()=>root.remove();root.querySelectorAll('[data-tpl-close]').forEach(b=>b.addEventListener('click',close));
  root.querySelectorAll('[data-account-id]').forEach(b=>b.addEventListener('click',()=>{select.value=b.dataset.accountId;select.dispatchEvent(new Event('change',{bubbles:true}));const account=this.accounts.find(a=>a.id===select.value);const m=account?meta(account):{};const label=this.shadowRoot.getElementById('tpl-'+field+'-title');const sub=this.shadowRoot.getElementById('tpl-'+field+'-subtitle');if(label)label.textContent=account?(m.display_name||account.name):'Ohne Konto';if(sub)sub.textContent=account?[m.owner||'Nicht zugeordnet',m.bank||'Ohne Bankangabe'].join(' · '):'Tippen zum Auswählen';close();}));
  root.querySelector('input[type=search]').addEventListener('input',e=>{const q=e.target.value.toLocaleLowerCase('de');root.querySelectorAll('[data-search]').forEach(b=>b.hidden=!b.dataset.search.includes(q));});if(window.matchMedia?.('(pointer:fine)').matches)root.querySelector('input[type=search]').focus({preventScroll:true});
 }
 draftRows(drafts){
  const describe=v=>[this.money(v.amount_cents),v.category||'Ohne Kategorie',v.account||'Ohne Konto',v.target?'→ '+v.target:'',v.debit_enabled?'Lastschrift am '+v.debit_day+'. · '+(v.debit_automatic?'automatisch':'manuell'):''].filter(Boolean).join(' · ');
  return drafts.map(({month,changes},i)=>{
   const c=changes[0],action=!c.old?'Ergänzen':!c.new?'Entfernen':'Aktualisieren';
   const suggested=c.old&&c.new&&!c.custom&&!c.blocked&&!c.old.debit_enabled&&!c.new.debit_enabled;
   return `<label class="tpl-sync-row"><input type="checkbox" value="${i}" ${c.blocked?'disabled':suggested?'checked':''}><span><strong>${this.esc(this.label(month))} · ${action}</strong>
    ${c.custom?'<small>Individuell angepasst</small>':''}
    ${c.old?`<span>Entwurf · ${this.esc(describe(c.old))}</span>`:''}
    ${c.new?`<span>Vorlage · ${this.esc(describe(c.new))}</span>`:'<small>In diesem Monat nicht mehr gültig</small>'}
    ${c.blocked?`<small>Geschützt · ${this.esc(c.blocked)}</small>`:''}</span></label>`;
  }).join('');
 }
 async offerDrafts(template_id){
  const call=(op,extra={})=>this._hass.callWS({type:'finance_tracker/plan_edit',op,data:{template_id,...extra}});
  const root=this.shadowRoot,anchor=root.getElementById('new');
  const title='Vorlage gespeichert';
  try{
   const {drafts}=await call('drafts_preview');
   if(!anchor?.isConnected)return;
   if(!drafts.length){await window.FTDialog.alert(title,'Keine abweichenden offenen Planentwürfe für diese Vorlage.');return;}
   const box=document.createElement('section');
   box.className='panel tpl-sync';box.tabIndex=-1;
   box.innerHTML=`<div class="top"><h2 class="section-title">In Planungen übernehmen</h2><button type="button" aria-label="Schließen" data-dismiss>×</button></div>
    <strong>${this.esc(drafts[0].changes[0].name)}</strong>
    <p class="muted">Die Vorlage ist gespeichert. Nur markierte Entwürfe werden geändert. Ergänzungen können früher abgewählte Positionen enthalten.</p>
    ${this.draftRows(drafts)}<div class="controls"><button type="button" data-dismiss>Abbrechen</button><button type="button" class="primary" data-apply>Übernehmen</button></div>`;
   anchor.closest('fieldset').after(box);
   const apply=box.querySelector('[data-apply]');
   const selected=()=>[...box.querySelectorAll('input:checked:not(:disabled)')].map(b=>drafts[Number(b.value)]);
   const update=()=>{const n=selected().length;apply.disabled=!n;apply.textContent='Übernehmen ('+n+')';};
   const close=()=>{box.remove();anchor.focus({preventScroll:true});};
   box.querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=close);
   box.onkeydown=e=>{if(e.key==='Escape'&&!box.inert)close();};
   box.onchange=update;update();
   apply.onclick=async()=>{
    const chosen=selected();if(!chosen.length||box.inert)return;
    box.inert=true;
    try{
     if(!await window.FTDialog.confirm('Entwürfe aktualisieren',drafts[0].changes[0].name+' für diese Monate übernehmen? '+chosen.map(d=>this.label(d.month)).join(', ')))return;
     if(!box.isConnected)return;
     const result=await call('drafts_apply',{drafts:chosen});
     close();
     await window.FTDialog.alert('Übernahme abgeschlossen','Aktualisierte Entwürfe: '+result.updated);
    }catch(err){await window.FTDialog.alert(title,'Übernahme nicht bestätigt. '+(err.message||String(err)));}
    finally{box.inert=false;}
   };
   box.focus({preventScroll:true});box.scrollIntoView({block:'start'});
  }catch(err){await window.FTDialog.alert(title,'Vorschau nicht verfügbar. '+(err.message||String(err)));}
 }
 closeEditor(){const top=window.scrollY;this.editor=false;this.editId=null;this.render();requestAnimationFrame(()=>window.scrollTo({top,behavior:'instant'}));}
 categoryDisplay(id){return this.categories.find(c=>c.id===id)?.name||'Ohne Kategorie';}
 categoryGroups(kind,search){
  const groups=new Map();
  for(const c of this.categories.filter(c=>c.kind===kind&&(!c.archived||c.id===this.draftCategory))){
   const parts=String(c.name||'').split(/\s*[·›]\s*/);
   const group=parts.length>1?parts[0].trim():'Weitere Kategorien';
   const sub=parts.length>1?parts.slice(1).join(' · ').trim():String(c.name||'');
   if(search&&!`${group} ${sub}`.toLocaleLowerCase('de').includes(search.toLocaleLowerCase('de')))continue;
   if(!groups.has(group))groups.set(group,[]);
   groups.get(group).push({...c,sub});
  }
  return [...groups.entries()].sort((a,b)=>a[0].localeCompare(b[0],'de')).map(([g,items])=>[g,items.sort((a,b)=>a.sub.localeCompare(b.sub,'de'))]);
 }
 renderPicker(){
  const root=this.shadowRoot.getElementById('category-picker');if(!root)return;
  const groups=this.categoryGroups(this.draftKind,this.pickerSearch);
  root.innerHTML=`<div class="picker-backdrop" id="picker-close-backdrop"></div><section class="picker-dialog" role="dialog" aria-modal="true" aria-label="Kategorie auswählen"><header><strong>Kategorie auswählen</strong><button type="button" id="picker-close" aria-label="Schließen">×</button></header><div class="picker-search"><input id="picker-query" placeholder="Ober- oder Unterkategorie suchen …" value="${this.esc(this.pickerSearch)}"></div><div class="picker-list"><button type="button" data-pick="" class="picker-item">Ohne Kategorie</button>${groups.map(([g,items])=>`<div class="picker-group">${this.esc(g)}</div>${items.map(c=>`<button type="button" class="picker-item ${this.draftCategory===c.id?'selected':''}" data-pick="${this.esc(c.id)}">${this.esc(c.sub)} ${this.draftCategory===c.id?'✓':''}</button>`).join('')}`).join('')||'<p class="muted">Keine passende Kategorie</p>'}</div></section>`;
  root.querySelector('#picker-close')?.addEventListener('click',()=>this.closePicker());
  root.querySelector('#picker-close-backdrop')?.addEventListener('click',()=>this.closePicker());
  root.querySelector('#picker-query')?.addEventListener('input',e=>{const pos=e.target.selectionStart;this.pickerSearch=e.target.value;this.renderPicker();const i=root.querySelector('#picker-query');i.focus();i.setSelectionRange(pos,pos);});
  root.querySelectorAll('[data-pick]').forEach(b=>b.addEventListener('click',()=>{this.draftCategory=b.dataset.pick;const hidden=this.shadowRoot.querySelector('#template-form [name="category_id"]');if(hidden)hidden.value=this.draftCategory;const label=this.shadowRoot.getElementById('picked-category-label');if(label)label.textContent=this.categoryDisplay(this.draftCategory);this.closePicker();}));
 }
 closePicker(){this.pickerOpen=false;this.shadowRoot.getElementById('category-picker')?.remove();}
 openPicker(){this.shadowRoot.querySelectorAll('.picker-overlay').forEach(n=>n.remove());this.pickerOpen=true;this.pickerSearch='';const root=document.createElement('div');root.id='category-picker';root.className='picker-overlay';this.shadowRoot.appendChild(root);this.renderPicker();if(window.matchMedia?.('(pointer:fine)').matches)root.querySelector('#picker-query')?.focus({preventScroll:true});}

 openMonthGrid(){
  const select=this.shadowRoot.getElementById('month');if(!select)return;
  let overlay=this.shadowRoot.getElementById('ft-month-overlay');
  if(!overlay){overlay=document.createElement('div');overlay.id='ft-month-overlay';overlay.className='ft-month-overlay';this.shadowRoot.append(overlay);}
  const allowed=new Map([...select.options].filter(o=>/^\d{4}-\d{2}$/.test(o.value)).map(o=>[o.value,o.textContent]));
  let year=Number((this.month||new Date().toISOString().slice(0,7)).slice(0,4));
  const allYears=[...new Set([...allowed.keys()].map(m=>Number(m.slice(0,4))))].sort();
  const draw=()=>{
   overlay.hidden=false;
   overlay.innerHTML=`<div class="ft-month-backdrop" data-ft-close></div><section class="ft-month-dialog" role="dialog" aria-modal="true" aria-label="Monat auswählen"><div class="ft-month-top"><strong>Monat auswählen</strong><button type="button" data-ft-close aria-label="Schließen">×</button></div><div class="ft-harmonized-actions" style="justify-content:space-between;margin:12px 0"><button type="button" data-ft-year="-1" aria-label="Vorheriges Jahr" ${allYears.length&&year<=allYears[0]?'disabled':''}>‹</button><strong>${year}</strong><button type="button" data-ft-year="1" aria-label="Nächstes Jahr" ${allYears.length&&year>=allYears[allYears.length-1]?'disabled':''}>›</button></div><div class="month-grid-standard">${Array.from({length:12},(_,i)=>{const m=year+'-'+String(i+1).padStart(2,'0');const label=new Date(year,i,1).toLocaleDateString('de-DE',{month:'short'});return `<button type="button" data-ft-month="${m}" aria-selected="${m===this.month}" ${allowed.has(m)?'':'disabled'}>${label}</button>`;}).join('')}</div><div class="ft-harmonized-actions" style="margin-top:14px"><button type="button" data-ft-close>Abbrechen</button></div></section>`;
   window.FTMonthDialog.open(overlay,this.shadowRoot.querySelector('#month-open,#month-grid-open'));
   overlay.querySelectorAll('[data-ft-year]').forEach(b=>b.addEventListener('click',()=>{year+=Number(b.dataset.ftYear);draw();}));
   overlay.querySelectorAll('[data-ft-month]').forEach(b=>b.addEventListener('click',()=>{const m=b.dataset.ftMonth;if(!allowed.has(m))return;overlay.hidden=true;select.value=m;select.dispatchEvent(new Event('change',{bubbles:true}));}));
  };draw();
 }
 render(){
 const kinds={expense:'Ausgaben',income:'Einnahmen',saving_transfer:'Umbuchungen'};
 const ids=Object.keys(kinds);
 const edit=this.templates.find(t=>t.id===this.editId);const visible=this.templates.filter(t=>(this.filter==='all'||(this.filter==='month'&&t.months.includes(this.month.slice(5)))||(this.filter==='active'&&t.active)) ).sort((a,b)=>{const priority={expense:0,saving_transfer:1,income:2};return (priority[a.kind]??9)-(priority[b.kind]??9)||a.name.localeCompare(b.name,'de');});const applicable=this.templates.filter(t=>t.active&&t.months.includes(this.month.slice(5)));const monthCount=this.templates.filter(t=>t.months.includes(this.month.slice(5))).length;const total=applicable.reduce((sum,t)=>sum+(t.kind==='saving_transfer'?0:t.kind==='expense'?-Math.abs(t.amount_cents):Math.abs(t.amount_cents)),0);
 this.shadowRoot.innerHTML=`<style>
.proposal-register{min-width:0;margin-top:12px}.proposal-register-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;align-items:end;padding:0 6px}.wrap .proposal-register-tabs .proposal-kind-tab{position:relative;z-index:1;min-width:0;min-height:40px;padding:7px 3px!important;border:1px solid var(--ft-divider)!important;border-bottom:0!important;border-radius:10px 10px 0 0!important;background:var(--ft-card2)!important;color:var(--ft-card2-text)!important;background-image:none!important;box-shadow:none!important;font-size:12px;font-weight:600;line-height:1.2;white-space:normal;overflow-wrap:anywhere}.wrap .proposal-register-tabs .proposal-kind-tab[aria-selected="true"]{z-index:3;min-height:44px;background:var(--ft-card)!important;color:var(--ft-card-accent)!important;box-shadow:inset 0 3px 0 var(--ft-card-accent)!important;font-weight:700}.proposal-register-panel{position:relative;z-index:2;min-width:0;border:1px solid var(--ft-divider);border-radius:0 0 var(--ft-inset-radius) var(--ft-inset-radius);background:var(--ft-card);padding:10px;margin-top:-1px}
@media(max-width:420px){.wrap .proposal-register-tabs .proposal-kind-tab{font-size:clamp(10px,3vw,12px);padding-inline:1px!important}.proposal-register-tabs{padding:0;gap:2px}.proposal-register-panel{padding:5px}}
 [hidden]{display:none!important}:host{display:block;min-height:100vh;background:var(--primary-background-color,#101722);color:var(--primary-text-color,#edf3fa);font:inherit}*{box-sizing:border-box}.wrap{max-width:1180px;margin:auto;padding:18px 14px max(72px,calc(var(--ft-scroll-safe-bottom,0px) + 8px))}.head{position:sticky;top:0;z-index:8;background:var(--primary-background-color,#101722);padding:12px 4px;border-bottom:1px solid var(--divider-color,#344154);display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}.eyebrow{font-size:11px;letter-spacing:.11em;text-transform:uppercase;color:var(--secondary-text-color,#9baaba);font-weight:700}.title{font-size:25px;font-weight:760;margin:4px 0}.sub,.muted{color:var(--secondary-text-color,#9baaba);font-size:12px}.controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}button,select,input{font:inherit;color:inherit;background:var(--card-background-color,#1c2838);border:1px solid var(--divider-color,#344154);border-radius:10px;padding:10px;min-height:40px}button{cursor:pointer}button.primary{background:#0e948b;border-color:#0e948b;color:#fff;font-weight:700}.panel{background:var(--card-background-color,#1c2838);border:1px solid var(--divider-color,#344154);border-radius:15px;padding:17px;margin:14px 0}.summary{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.summary strong{font-size:22px;font-variant-numeric:tabular-nums}.filters{display:flex;gap:7px;flex-wrap:wrap;margin:14px 0}.filters .selected{border-color:#2dd4bf;color:#2dd4bf}.scroll{overflow-x:auto}.table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}.table td,.table th{padding:12px 6px;border-bottom:1px solid var(--divider-color,#344154);overflow-wrap:anywhere}.table th{text-align:left;color:var(--secondary-text-color,#9baaba);font-weight:600}.table .num{text-align:right;font-variant-numeric:tabular-nums}.table .actions{text-align:right}.table button{min-height:32px;padding:6px 9px}.pill{display:inline-block;padding:3px 7px;border-radius:8px;background:rgba(45,212,191,.12);color:#2dd4bf;font-size:11px}.form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}.form label{display:grid;gap:5px;font-size:13px}.form input,.form select{width:100%;min-width:0}.full{grid-column:1/-1}.months{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.month-chip{display:flex!important;min-width:0;flex-direction:row!important;align-items:center;gap:6px;padding:6px 9px;border:1px solid var(--divider-color,#344154);border-radius:9px}.month-chip input{width:auto;min-height:0;accent-color:var(--ft-sem-accent)}
/* DEV5 HF2: kompakte HA2.0-Lastschriftoptionen; native Checkbox-Globalregeln übersteuern */
.ft-debit-group{border:1px solid var(--divider-color,#394657);border-radius:12px;padding:8px 12px 10px;display:grid;gap:9px;grid-column:1/-1;min-width:0;margin:0}
.ft-debit-group legend{padding:0 7px;font-weight:600;font-size:13px}
.ft-debit-group .ft-debit-option{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start;gap:9px!important;min-height:26px;cursor:pointer;font-size:13px}
.ft-debit-group .ft-debit-option input[type=checkbox]{appearance:auto!important;-webkit-appearance:checkbox!important;display:inline-block!important;flex:0 0 16px!important;width:16px!important;height:16px!important;min-height:0!important;min-width:0!important;margin:0!important;padding:0!important;border-radius:3px!important;accent-color:#0e948b;vertical-align:middle}
.ft-debit-group .ft-debit-day{display:grid!important;gap:5px!important;max-width:240px;font-size:12px}
.ft-debit-group .ft-debit-day input{width:100%;height:36px;min-height:36px;padding:6px 10px;font-size:13px}
.ft-debit-group .ft-debit-hint{display:block;font-size:11px;line-height:1.4;color:var(--secondary-text-color,#9baaba)}
.section-title{font-size:17px;font-weight:700;margin:0 0 7px}.empty{padding:24px;text-align:center;color:var(--secondary-text-color,#9baaba)}@media(max-width:600px){.wrap{padding:10px 9px max(55px,calc(var(--ft-scroll-safe-bottom,0px) + 8px))}.head{align-items:stretch}.title{font-size:22px}.controls{width:100%}.controls select{flex:1;min-width:0}.form{grid-template-columns:1fr}.table{font-size:12px}.table td,.table th{padding:9px 3px}.panel{padding:12px}}

.summary-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.category-trigger{display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left;background:var(--primary-background-color,#111827)}.picker-overlay{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:14px}.picker-backdrop{position:absolute;inset:0;background:rgba(0,0,0,.75)}.picker-dialog{position:relative;width:min(100%,480px);max-height:min(85dvh,720px);display:flex;flex-direction:column;background:var(--card-background-color,#1b2633);border:1px solid var(--divider-color,#3d4b59);border-radius:17px;overflow:hidden;box-shadow:0 18px 70px #0009}.picker-dialog header{display:flex;align-items:center;justify-content:space-between;padding:15px}.picker-dialog header button{min-height:32px;padding:4px 9px}.picker-search{padding:0 12px 12px}.picker-search input{width:100%}.picker-list{overflow-y:auto;padding:0 12px 15px;overscroll-behavior:contain}.picker-group{font-weight:750;color:var(--ft-sem-accent);font-size:12px;letter-spacing:.045em;text-transform:uppercase;margin:14px 7px 5px}.picker-item{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid var(--divider-color,#3d4b59);border-radius:0;padding:11px 9px;background:transparent}.picker-item.selected{background:rgba(20,184,166,.16);color:#63e6d8;border-radius:8px}.picker-item:hover{background:rgba(20,184,166,.09)}@media(max-width:600px){.summary-actions{width:100%}.summary-actions button{flex:1}}
 .account-picker{position:relative;min-width:0}.account-native{position:absolute!important;opacity:0!important;pointer-events:none!important;width:1px!important;height:1px!important;min-height:0!important;padding:0!important;overflow:hidden}.account-trigger{width:100%;display:flex;align-items:center;justify-content:space-between;text-align:left;gap:10px;min-height:51px;padding:9px 12px;background:var(--primary-background-color,#111b29);border:1px solid var(--divider-color,#344154)}.account-trigger span:first-child{display:grid;gap:3px;min-width:0}.account-trigger strong,.account-trigger small{overflow-wrap:anywhere}.account-trigger small,.picker-item small{display:block;font-size:11px;color:var(--secondary-text-color,#9baaba);font-weight:400}.account-chevron{color:var(--ft-sem-accent);font-size:19px}.picker-item.account-choice{display:flex;justify-content:space-between;gap:10px;width:100%;text-align:left;align-items:center}.picker-item.account-choice strong{display:block}.picker-item.account-choice.selected{color:var(--ft-sem-accent);background:rgba(20,184,166,.1)}.ha-sidebar-toggle{display:inline-grid;place-items:center;flex:0 0 36px;width:36px;height:36px;min-width:36px;padding:0!important;border-radius:9px;font-size:21px;line-height:1;cursor:pointer;align-self:center}
.finance-head,.head{top:var(--ft-sticky-top,0px)!important;transform:none!important}.ft-harmonized-actions{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}.ft-harmonized-actions button{width:auto;flex:0 0 auto;min-width:90px;max-width:100%}/* HA2.0 dialog/action standards */
 .panel .actions,.panel .controls,.draft-dialog .controls,.match-inline-form .controls,.form .controls{gap:9px;align-items:center;flex-wrap:wrap}
 .panel .actions>button,.panel .controls>button,.draft-dialog .controls>button,.match-inline-form .controls>button,.form .controls>button{width:auto;flex:0 0 auto;min-width:92px;max-width:100%;border-radius:9px}
 [role="dialog"] button{border-radius:9px}
 .month-grid-standard{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
 .month-grid-standard button{min-width:0;padding:10px 5px;text-align:center}
 .month-grid-standard button[aria-selected="true"]{background:rgba(20,184,166,.17);border-color:var(--ft-card-accent);color:var(--ft-card-accent);font-weight:700}
 @media(max-width:480px){.panel .controls,.panel .actions{gap:7px}.panel .controls>button,.panel .actions>button{min-width:0}.month-grid-standard{gap:5px}}
 .ft-month-overlay[hidden]{display:none!important}.ft-month-overlay{position:fixed;inset:0;z-index:9999}.ft-month-backdrop{position:absolute;inset:0;background:#000b}.ft-month-dialog{position:relative;margin:10vh auto 0;width:min(430px,calc(100vw - 20px));background:#18232e;border:1px solid #435566;border-radius:14px;padding:18px;max-height:78vh;overflow:auto;box-shadow:0 18px 55px #0009}.ft-month-top{display:flex;align-items:center;justify-content:space-between;gap:10px}.tpl-categories{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:14px;margin-top:15px}.tpl-group{border:1px solid var(--divider-color,#344154);border-radius:12px;padding:14px;min-width:0}.tpl-group h3{font-size:14px;color:var(--ft-card-accent);margin:0;line-height:1.4}.tpl-group-head{width:100%;min-width:0;padding:0;border:0;background:transparent;color:var(--ft-card-accent);display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;text-align:left;font-size:14px;font-weight:750}.tpl-group-head .tpl-group-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}.tpl-group-head .tpl-group-symbol{display:inline-grid;place-items:center;flex:0 0 26px;width:26px;height:26px;border:1px solid var(--divider-color,#344154);border-radius:7px;font-size:17px;line-height:1}.tpl-group-head:focus-visible{outline:2px solid #5eead4;outline-offset:3px}.tpl-group-content{margin-top:10px}.tpl-group-content[hidden]{display:none!important}.tpl-item{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:11px 0;border-top:1px solid var(--divider-color,#344154);min-width:0}.tpl-item-main{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}.tpl-item-main .muted{font-size:12px;line-height:1.5;margin-top:3px;white-space:normal;overflow-wrap:anywhere}.tpl-item-end{flex:0 0 auto;display:grid;justify-items:end;gap:9px}.tpl-item-end button{padding:5px 8px;min-width:32px;height:32px}@media(max-width:420px){.tpl-group{padding:11px}.tpl-item{gap:7px}.tpl-item-end{font-size:12px}}

/* Hotfix 14: gemeinsamer kompakter, einzeiliger Akkordeon-Kopf */
.tpl-categories{align-items:start}
.tpl-group{padding:8px 11px}
.tpl-group-head{min-height:32px!important;line-height:1.15!important;padding:0!important;margin:0!important;gap:8px}
.tpl-group-head .tpl-group-symbol{width:24px!important;height:24px!important;flex-basis:24px!important;font-size:17px}
.tpl-group-content{margin-top:8px}
.ft-month-selection{min-width:0;border:1px solid var(--divider-color,#344154);border-radius:12px;padding:12px;margin:0}.ft-month-selection legend{padding:0 5px;font-size:13px;font-weight:650}.ft-month-selection .months{display:grid!important;grid-template-columns:repeat(6,minmax(0,1fr))!important;gap:5px!important}.ft-month-selection .month-chip{display:block!important;position:relative;min-width:0;padding:0!important;border:0!important;background:transparent!important}.ft-month-selection .month-chip input{position:absolute!important;inset:0!important;opacity:0!important;width:100%!important;height:100%!important;margin:0!important;cursor:pointer;z-index:1}.ft-month-selection .month-chip span{display:block;text-align:center;border:1px solid rgba(130,145,160,.25);background:rgba(130,145,160,.075);color:#a0aab7;border-radius:6px;padding:7px 1px;font-size:11px}.ft-month-selection .month-chip input:checked+span{background:rgba(30,145,100,.23);color:#85e5b2;border-color:#29a873;font-weight:700}.ft-month-selection .month-chip input:focus-visible+span{outline:2px solid #5eead4;outline-offset:2px}
.tpl-month-status{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;width:100%;margin-top:9px;max-width:440px}
.tpl-month-status-chip{min-width:0;padding:4px 1px;text-align:center;border-radius:5px;border:1px solid transparent;font-size:10px;white-space:nowrap;font-variant-numeric:tabular-nums}
.tpl-month-status-chip.unassigned{color:#8b96a5;background:rgba(130,145,160,.075);border-color:rgba(130,145,160,.12)}
.tpl-month-status-chip.assigned{color:#85d8b0;background:rgba(30,145,100,.13);border-color:rgba(40,175,123,.28)}
@media(max-width:420px){.tpl-month-status{gap:3px}.tpl-month-status-chip{font-size:10px;padding:4px 0}}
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
.tpl-toggle-all:disabled{opacity:.5;cursor:default}
button.ft-pencil,button.ft-trash{box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 32px!important;width:32px!important;min-width:32px!important;max-width:32px!important;height:32px!important;min-height:32px!important;max-height:32px!important;padding:0!important;margin:0!important;font-size:17px!important;line-height:1!important;border-radius:8px!important}button.ft-trash{color:var(--ft-button-bad)!important;border:1px solid var(--ft-button-bad)!important}
${window.FTButtonStyles||''}
${window.FTHeaderStyles||''}
${window.FTCardTitleStyles||''}

/* dev.6: shared disclosure heads and compact template rows, preserving all controls. */
${window.FTDisclosureStyles||''}
main.wrap>.head.ft-page-head{border:1px solid var(--divider-color,#607484)!important;border-radius:14px!important;padding:12px!important;margin:0 0 14px!important}
.tpl-categories{grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:12px}
.tpl-categories .tpl-group{border:0;border-radius:0;padding:0;background:transparent!important;min-width:0;color:var(--ft-card-text,var(--primary-text-color))!important;--primary-text-color:var(--ft-card-text);--secondary-text-color:var(--ft-card-text)}
.tpl-group-content{margin:0;padding:0}
.tpl-group-head .tpl-group-name{white-space:normal;overflow-wrap:anywhere;line-height:1.35}
.tpl-group-head .tpl-group-symbol{width:26px!important;height:26px!important;flex-basis:26px!important}
.tpl-group-content .tpl-item{display:grid;grid-template-columns:minmax(0,1fr) minmax(78px,auto);align-items:start;gap:3px 12px;padding:12px;margin:8px 0 0;border:1px solid var(--divider-color,#607484);border-radius:10px}
.tpl-item .tpl-item-main{display:contents}
.tpl-item-main>strong{grid-column:1;grid-row:1;font-size:13px;font-weight:600;line-height:1.4;overflow-wrap:anywhere}
.tpl-item-main>.muted{grid-column:1;margin:0;font-size:11px;line-height:1.45;color:var(--primary-text-color);opacity:.85}
.tpl-item-main>.tpl-account-owner{font-size:10px}
.tpl-item>.tpl-item-end{grid-column:2;grid-row:1/5;display:grid;justify-items:end;align-content:start;gap:10px;min-width:0;max-width:100%}
.tpl-item-end>strong{font-size:13px;line-height:1.4;font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
.tpl-item-end .ft-harmonized-actions{display:grid;grid-template-columns:32px 32px;gap:8px;margin:0;padding:0}
.tpl-item-main>.tpl-month-status{grid-column:1/-1;width:100%;max-width:none;margin-top:8px;gap:5px}
.tpl-month-status-chip{padding:5px 1px;border-radius:6px;border:1px solid var(--divider-color,#607484);font-size:10px;line-height:1.25;color:var(--primary-text-color)!important;background:transparent}
.tpl-month-status-chip.unassigned{color:var(--ft-card-muted)!important;background:var(--ft-card);border-color:var(--divider-color,#607484)}
.tpl-month-status-chip.assigned{color:var(--ft-card-good,#85e5b2)!important;background:var(--ft-card);border-color:var(--ft-card-good);font-weight:700}
.tpl-item-main>.tpl-debit-status,.tpl-item-main>.tpl-inactive-status{grid-column:1/-1;margin-top:5px}
.tpl-filters{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}
.tpl-filters button{min-width:0;min-height:44px;padding:8px 6px;font-size:12px;line-height:1.35;white-space:normal;overflow-wrap:anywhere}
.tpl-filters .selected{border-color:var(--ft-card-accent,#5ccbc4);box-shadow:inset 0 0 0 1px var(--ft-card-accent,#5ccbc4)}

.tpl-summary-row,.tpl-list-tools{display:flex;align-items:center;justify-content:space-between;gap:6px 12px;flex-wrap:wrap;min-width:0}
.tpl-summary-row>div{min-width:0}
.tpl-summary-row strong{font-size:18px;font-variant-numeric:tabular-nums}
.tpl-summary-row .sub{line-height:1.45}
.tpl-summary-row>button,.tpl-list-tools>.tpl-toggle-all{min-width:0;min-height:44px;font-size:12px;line-height:1.35;padding:8px 10px}
.tpl-list-tools{margin:0 0 10px;justify-content:flex-end}
.tpl-list-tools>.tpl-filters{margin:0;flex:1 1 270px;min-width:0}
@media(max-width:500px){
  .tpl-list-tools .tpl-filters{display:contents}
  .tpl-list-tools{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
  .tpl-list-tools button{width:100%;margin:0!important}
  .tpl-summary-row>button{margin-inline-start:auto}
 }
.tpl-list-tools button:focus-visible{outline:2px solid var(--ft-button-text,#fff);outline-offset:2px}

@media(max-width:360px){.tpl-group-content .tpl-item{gap:3px 8px;padding:10px}.tpl-item-main>strong,.tpl-item-end>strong{font-size:12px}.tpl-filters{gap:5px}.tpl-filters button{font-size:11px}.tpl-month-status{gap:3px}}
${window.FTBackgroundStyles||''}
.tpl-sync{scroll-margin-top:160px;overflow-wrap:anywhere}
.tpl-sync .tpl-sync-row{display:grid;grid-template-columns:22px minmax(0,1fr);align-items:start;gap:8px;padding:10px 0;border-bottom:1px solid var(--ft-divider);cursor:pointer}
.tpl-sync-row>span{display:grid;gap:4px;font-size:13px}.tpl-sync-row small{color:var(--secondary-text-color);font-size:12px}
.tpl-sync .tpl-sync-row input[type=checkbox]{width:18px;height:18px;min-height:0;margin:2px;accent-color:var(--ft-card-accent)}
.tpl-sync .controls{margin-top:12px;flex-wrap:wrap}
${window.FTSafeAreaStyles||''}</style><main class="wrap"><header class="head ft-page-head"><button type="button" class="ha-sidebar-toggle" data-ha-sidebar title="Home-Assistant-Seitenleiste öffnen" aria-label="Home-Assistant-Seitenleiste einblenden">☰</button><div><div class="title">Planung</div><div class="sub">Wiederkehrende Positionen</div></div><div class="controls"><button id="prev" title="Vorheriger Monat" aria-label="Vorheriger Monat"><svg data-ft-month-icon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg></button><button type="button" id="month-grid-open" aria-haspopup="dialog">${this.esc(this.label(this.month))} ⌄</button><select id="month" aria-label="Vorlagenmonat" style="display:none">${this.monthOptions()}</select><div id="ft-month-overlay" class="ft-month-overlay" hidden></div><button id="next" title="Nächster Monat" aria-label="Nächster Monat"><svg data-ft-month-icon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.5 5 7 7-7 7"/></svg></button><button id="reload" title="Ansicht aktualisieren" aria-label="Aktualisieren"><svg data-ft-month-icon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-3M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14.5 3M20 20v-5h-5"/></svg></button><button type="button" data-context-search title="Suche" aria-label="Suche"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg></button></div></header>
 ${this.error?`<section class="panel" role="alert">${this.esc(this.error)}</section>`:''}
 <fieldset class="panel ft-card-frame"><legend>Gültig im gewählten Monat</legend><div class="tpl-summary-row"><div><strong>${applicable.length} Positionen</strong><div class="sub">Planungssaldo ${this.money(total)} · keine Ist-Buchungen</div></div><button type="button" class="primary" id="new">＋ Hinzufügen</button></div></fieldset>
 ${this.editor?`<section class="panel" id="editor"><h2 class="section-title">${edit?'Vorlagenposition bearbeiten':'Neue Vorlagenposition'}</h2><form id="template-form" class="form"><input type="hidden" name="id" value="${this.esc(edit?.id||'')}"><input type="hidden" name="position_id" value="${this.esc(edit?.position_id||'')}"><label>Bezeichnung<input name="name" required maxlength="240" value="${this.esc(edit?.name||'')}"></label><label>Art<select name="kind"><option value="expense" ${this.draftKind==='expense'?'selected':''}>Ausgabe</option><option value="income" ${this.draftKind==='income'?'selected':''}>Einnahme</option><option value="saving_transfer" ${this.draftKind==='saving_transfer'?'selected':''}>Umbuchung / Umlagerung</option></select></label><label>Planbetrag (€)<input name="amount_eur" required inputmode="decimal" value="${edit?this.esc(String(edit.amount_cents/100).replace('.',',')):''}"></label><label id="template-category-field">Kategorie<input type="hidden" name="category_id" value="${this.esc(edit?.category_id||this.draftCategory||'')}"><button type="button" class="category-trigger" id="choose-category"><span id="picked-category-label">${this.esc(this.categoryDisplay(edit?.category_id||this.draftCategory))}</span><span class="account-chevron" aria-hidden="true">⌄</span></button></label><label id="template-account-label">${this.draftKind==='saving_transfer'?'Ursprungskonto':'Konto'}${this.accountPicker('account_id',edit?.account_id||'')}</label><label id="template-target-label" ${this.draftKind==='saving_transfer'?'':'hidden'}>Zielkonto${this.accountPicker('to_account_id',edit?.to_account_id||'')}</label><fieldset class="full ft-debit-group"><legend>Lastschrift &amp; Verbuchung</legend><label class="ft-debit-option"><input type="checkbox" name="debit_enabled" ${edit?.enabled?'checked':''}><span>Lastschrift</span></label><label class="ft-debit-day">Erwarteter Buchungstag<input type="number" min="1" max="31" name="debit_day" value="${this.esc(edit?.day||'')}"></label><label class="ft-debit-option"><input type="checkbox" name="debit_automatic" ${edit?.automatic?'checked':''}><span>Automatisch verbuchen</span></label><small class="ft-debit-hint">Lastschrift benötigt ein Konto, Umbuchung zusätzlich ein abweichendes Zielkonto.</small></fieldset><label>Status<select name="active"><option value="true">Aktiv</option><option value="false" ${edit?.active===0?'selected':''}>Deaktiviert</option></select></label><fieldset class="full ft-month-selection"><legend>Kalendermonate (jedes Jahr)</legend><p class="muted">Gültigkeit unabhängig vom Jahr. Grün = ausgewählt.</p><div class="months">${this.monthGrid(edit?.months||[])}</div></fieldset><div class="full ft-debit-group"><label class="ft-debit-option"><input type="checkbox" name="offer_drafts"><span>In angelegte Planungen übernehmen</span></label><small>Nach dem Speichern die betroffenen Entwürfe auswählen.</small></div><div class="full controls"><button class="primary" type="submit">Vorlage speichern</button><button type="button" id="cancel">Abbrechen</button></div></form></section>`:''}
 <fieldset class="panel ft-card-frame"><legend>Wiederkehrende Positionen</legend><div class="tpl-list-tools"><div class="filters tpl-filters" role="group" aria-label="Vorlagenpositionen filtern"><button data-filter="all" aria-pressed="${this.filter==='all'}" class="${this.filter==='all'?'selected':''}">Alle (${this.templates.length})</button><button data-filter="month" aria-pressed="${this.filter==='month'}" class="${this.filter==='month'?'selected':''}">Im Monat (${monthCount})</button><button data-filter="active" aria-pressed="${this.filter==='active'}" class="${this.filter==='active'?'selected':''}">Aktive</button></div><button type="button" id="tpl-toggle-all" class="tpl-toggle-all" aria-label="Alle sichtbaren Gruppen aufklappen">Alles aufklappen</button></div><div class="proposal-register"><div class="proposal-register-tabs" role="tablist" aria-label="Buchungstyp der Monatsvorlage">${ids.map(id=>`<button type="button" class="proposal-kind-tab" role="tab" id="tpl-tab-${id}" data-tpl-tab="${id}" aria-controls="tpl-pane-${id}" aria-selected="${id===this.templateTab}" tabindex="${id===this.templateTab?0:-1}">${kinds[id]}</button>`).join('')}</div>${ids.map(id=>{const entries=visible.filter(t=>t.kind===id);return `<div class="proposal-register-panel" role="tabpanel" data-tpl-pane="${id}" id="tpl-pane-${id}" aria-labelledby="tpl-tab-${id}" ${id===this.templateTab?'':'hidden'}><div class="tpl-categories">${[...new Set(entries.map(t=>(t.kind==='saving_transfer'?'Umbuchungen':t.kind==='income'?'Einnahmen':'Ausgaben')+' / '+(this.categoryDisplay(t.category_id).split(' · ')[0])))].sort((a,b)=>a.localeCompare(b,'de')).map(group=>`<div class="tpl-group"><button type="button" class="tpl-group-head" data-tpl-group="${this.esc(group)}" aria-expanded="${this.expandedGroups.has(group)}" title="${this.esc(group)}"><span class="tpl-group-name">${this.esc(group.replace(/^[^/]+ \/ /,""))}</span><span class="tpl-group-symbol" aria-hidden="true">${this.expandedGroups.has(group)?'−':'+'}</span></button><div class="tpl-group-content" ${this.expandedGroups.has(group)?'':'hidden'}>${entries.filter(t=>((t.kind==='saving_transfer'?'Umbuchungen':t.kind==='income'?'Einnahmen':'Ausgaben')+' / '+(this.categoryDisplay(t.category_id).split(' · ')[0]))===group).map(t=>`<article class="tpl-item"><div class="tpl-item-main"><strong>${this.esc(t.name)}</strong><div class="muted">${this.esc(this.categoryDisplay(t.category_id))}</div><div class="muted">${this.esc((this.accountMeta[t.account_id]?.display_name||this.accounts.find(a=>a.id===t.account_id)?.name||'Ohne Konto')+(t.kind==='saving_transfer'?' → '+(this.accountMeta[t.to_account_id]?.display_name||this.accounts.find(a=>a.id===t.to_account_id)?.name||'Zielkonto fehlt'):''))}</div><div class="muted tpl-account-owner">${this.esc(t.kind==='saving_transfer'?'Kontoinhaber: '+(this.accountMeta[t.account_id]?.owner||'Nicht zugeordnet')+' → '+(this.accountMeta[t.to_account_id]?.owner||'Nicht zugeordnet'):'Kontoinhaber: '+(this.accountMeta[t.account_id]?.owner||'Nicht zugeordnet'))}</div><div class="tpl-month-status" aria-label="Gültige Kalendermonate">${Array.from({length:12},(_,i)=>{const mm=String(i+1).padStart(2,'0');const yes=(t.months||[]).includes(mm);return `<span class="tpl-month-status-chip ${yes?'assigned':'unassigned'}" title="${new Date(2024,i,1).toLocaleDateString('de-DE',{month:'long'})}: ${yes?'zugewiesen':'nicht zugewiesen'}">${new Date(2024,i,1).toLocaleDateString('de-DE',{month:'short'})}</span>`;}).join('')}</div>${t.enabled?`<div class="muted tpl-debit-status">Lastschrift · ${t.day}. · ${t.automatic?'Automatik':'manuell'}</div>`:''}${t.active?'':'<div class="muted tpl-inactive-status">Inaktiv</div>'}</div><div class="tpl-item-end"><strong>${this.money(t.amount_cents)}</strong><div class="ft-harmonized-actions"><button type="button" data-edit="${this.esc(t.id)}" class="ft-pencil" title="Bearbeiten" aria-label="${this.esc(t.name)} bearbeiten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-.8L19.2 8a2.1 2.1 0 0 0-3-3L5 16.2 4 20ZM14.5 6.7l2.8 2.8"/></svg></button><button type="button" data-delete="${this.esc(t.id)}" class="ft-trash ft-trash" title="Löschen" aria-label="${this.esc(t.name)} löschen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></svg></button></div></div></article>`).join('')}</div></div>`).join('')||'<p class="empty">Keine Vorlagenpositionen vorhanden</p>'}</div></div>`;}).join('')}</div></fieldset></main>`;
 this.shadowRoot.querySelector('[data-context-search]')?.addEventListener('click',()=>this.dispatchEvent(new CustomEvent('ft-context-search',{bubbles:true,composed:true})));
 this.shadowRoot.getElementById('month-grid-open')?.addEventListener('click',()=>this.openMonthGrid());this.shadowRoot.querySelector('[data-ha-sidebar]')?.addEventListener('click',()=>this.dispatchEvent(new Event('hass-toggle-menu',{bubbles:true,composed:true})));
 const groupButtons=()=>[...this.shadowRoot.querySelectorAll('[data-tpl-pane]:not([hidden]) [data-tpl-group]')];
 const updateToggleAll=()=>{const button=this.shadowRoot.getElementById('tpl-toggle-all');if(!button)return;const groups=groupButtons();const allOpen=groups.length>0&&groups.every(b=>this.expandedGroups.has(b.dataset.tplGroup));button.textContent=allOpen?'Alles zuklappen':'Alles aufklappen';button.setAttribute('aria-label',allOpen?'Alle sichtbaren Gruppen zuklappen':'Alle sichtbaren Gruppen aufklappen');button.disabled=!groups.length;};
 const tabs=[...this.shadowRoot.querySelectorAll('[data-tpl-tab]')];
 const selectTab=(id,focus=false)=>{
  this.templateTab=id;
  for(const tab of tabs){
   const active=tab.dataset.tplTab===id;
   tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
   if(active&&focus)tab.focus({preventScroll:true});
  }
  for(const pane of this.shadowRoot.querySelectorAll('[data-tpl-pane]'))pane.hidden=pane.dataset.tplPane!==id;
  updateToggleAll();
 };
 tabs.forEach(tab=>{
  tab.addEventListener('click',()=>selectTab(tab.dataset.tplTab));
  tab.addEventListener('keydown',e=>{
   const i=ids.indexOf(tab.dataset.tplTab),n=ids.length;
   const next={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[e.key];
   if(Number.isInteger(next)){e.preventDefault();selectTab(ids[next],true);}
  });
 });
 this.shadowRoot.getElementById('tpl-toggle-all')?.addEventListener('click',()=>{const groups=groupButtons();const allOpen=groups.length>0&&groups.every(b=>this.expandedGroups.has(b.dataset.tplGroup));for(const b of groups){const group=b.dataset.tplGroup;if(allOpen)this.expandedGroups.delete(group);else this.expandedGroups.add(group);b.setAttribute('aria-expanded',String(!allOpen));b.querySelector('.tpl-group-symbol').textContent=allOpen?'+':'−';const content=b.nextElementSibling;if(content)content.hidden=allOpen;}updateToggleAll();});
 this.shadowRoot.querySelectorAll('[data-tpl-group]').forEach(b=>b.addEventListener('click',()=>{
  const group=b.dataset.tplGroup;
  const opened=!this.expandedGroups.has(group);
  if(opened)this.expandedGroups.add(group);else this.expandedGroups.delete(group);
  b.setAttribute('aria-expanded',String(opened));
  b.querySelector('.tpl-group-symbol').textContent=opened?'−':'+';
  const content=b.nextElementSibling;if(content)content.hidden=!opened;
  updateToggleAll();
}));
 updateToggleAll();
 this.shadowRoot.querySelectorAll('[data-tpl-account]').forEach(b=>b.addEventListener('click',()=>this.openAccountPicker(b.dataset.tplAccount)));

 this.shadowRoot.querySelectorAll('#template-form select[name="kind"],#template-form select[name="active"]').forEach(select=>{
  const heading=select.name==='active'?'Status auswählen':select.name==='group_id'?'Oberkategorie auswählen':'Art auswählen';
  const trigger=document.createElement('button');trigger.type='button';trigger.className='category-trigger';trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-label',heading);
  const label=document.createElement('span');const chevron=document.createElement('span');chevron.textContent='⌄';chevron.className='account-chevron';trigger.append(label,chevron);
  const sync=()=>{label.textContent=select.selectedOptions[0]?.textContent||'Bitte auswählen';trigger.disabled=select.disabled;};
  select.hidden=true;select.style.setProperty('display','none','important');select.tabIndex=-1;select.after(trigger);sync();select.addEventListener('change',sync);
  trigger.addEventListener('click',()=>{
   const modal=document.createElement('div');modal.className='picker-overlay';this.shadowRoot.append(modal);
   const rows=Array.from(select.options).map((o,i)=>`<button type="button" class="picker-item ${o.selected?'selected':''}" data-simple-index="${i}" ${o.disabled?'disabled':''}><span>${this.esc(o.textContent)}</span><span>${o.selected?'✓':''}</span></button>`).join('');
   modal.innerHTML=`<div class="picker-backdrop" data-simple-close></div><section class="picker-dialog" role="dialog" aria-modal="true"><header><strong>${this.esc(heading)}</strong><button type="button" data-simple-close aria-label="Schließen">×</button></header><div class="picker-list">${rows}</div></section>`;const dialog=modal.querySelector('[role="dialog"]');dialog.setAttribute('aria-label',heading);
   const close=()=>{modal.remove();trigger.focus({preventScroll:true});};
   modal.querySelectorAll('[data-simple-close]').forEach(b=>b.addEventListener('click',close));
   modal.querySelectorAll('[data-simple-index]').forEach(b=>b.addEventListener('click',()=>{const i=Number(b.dataset.simpleIndex);if(select.options[i]?.disabled)return;if(select.selectedIndex!==i){select.selectedIndex=i;select.dispatchEvent(new Event('change',{bubbles:true}));}close();}));
   dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}});(dialog.querySelector('.selected')||dialog.querySelector('button'))?.focus({preventScroll:true});
  });
 });
 this.shadowRoot.getElementById('choose-category')?.addEventListener('click',()=>this.openPicker());
 this.shadowRoot.querySelector('#template-form [name="kind"]')?.addEventListener('change',e=>{this.draftKind=e.target.value;this.shadowRoot.getElementById('template-target-label').hidden=this.draftKind!=='saving_transfer';this.shadowRoot.getElementById('template-account-label').firstChild.textContent=this.draftKind==='saving_transfer'?'Ursprungskonto':'Konto';this.draftCategory='';const hidden=this.shadowRoot.querySelector('#template-form [name="category_id"]');if(hidden)hidden.value='';const label=this.shadowRoot.getElementById('picked-category-label');if(label)label.textContent='Ohne Kategorie';});
 this.shadowRoot.getElementById('month')?.addEventListener('change',e=>{this.month=e.target.value;this.refresh();});for(const [id,delta] of [['prev',-1],['next',1]])this.shadowRoot.getElementById(id)?.addEventListener('click',()=>{this.month=this.shift(this.month,delta);this.refresh();});this.shadowRoot.getElementById('reload')?.addEventListener('click',()=>this.refresh());this.shadowRoot.getElementById('new')?.addEventListener('click',()=>{this.editId=null;this.draftCategory='';this.draftKind=this.templateTab;this.editor=true;this.render();this.shadowRoot.getElementById('editor')?.scrollIntoView({block:'nearest'});});this.shadowRoot.getElementById('cancel')?.addEventListener('click',()=>this.closeEditor());this.shadowRoot.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{this.filter=b.dataset.filter;this.render();}));this.shadowRoot.querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>{this.editId=b.dataset.edit;const t=this.templates.find(x=>x.id===this.editId);this.draftCategory=t?.category_id||'';this.draftKind=t?.kind||'expense';this.editor=true;this.render();this.shadowRoot.getElementById('editor')?.scrollIntoView({block:'nearest'});}));this.shadowRoot.querySelectorAll('[data-delete]').forEach(b=>b.addEventListener('click',async()=>{const t=this.templates.find(x=>x.id===b.dataset.delete);if(!t||!await window.FTDialog.confirm('Monatsvorlage','Vorlagenposition „'+t.name+'“ wirklich löschen?\n\nSie wird aus der Monatsvorlage entfernt. Bereits übernommene Planpositionen bleiben erhalten.'))return;try{await this._hass.callWS({type:'finance_tracker/templates',op:'delete',data:{id:t.id}});if(this.editId===t.id){this.editor=false;this.editId=null;}await this.refresh();}catch(e){await window.FTDialog.alert('Monatsvorlage',e.message||String(e));}}));this.shadowRoot.getElementById('template-form')?.addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const n=window.FTAmountText(f.get('amount_eur'));if(!/^-?\d+(\.\d{1,2})?$/.test(n)){await window.FTDialog.alert('Monatsvorlage','Ungültiger Betrag');return;}const months=f.getAll('months');if(!months.length){await window.FTDialog.alert('Monatsvorlage','Bitte mindestens einen Zielmonat wählen');return;}const submit=e.currentTarget.querySelector('[type=submit]');if(submit.disabled)return;submit.disabled=true;try{const saved=await this._hass.callWS({type:'finance_tracker/templates',op:'save',data:{id:f.get('id')||undefined,position_id:f.get('position_id')||null,name:f.get('name'),kind:f.get('kind'),active:f.get('active')!=='false',amount_cents:(f.get('kind')==='income'?1:-1)*Math.round(Math.abs(Number(n))*100),category_id:f.get('category_id')||null,account_id:f.get('account_id')||null,to_account_id:f.get('kind')==='saving_transfer'?f.get('to_account_id')||null:null,debit_enabled:f.has('debit_enabled'),debit_day:Number(f.get('debit_day')||0),debit_automatic:f.has('debit_automatic'),months}});this.templateTab=f.get("kind");this.closeEditor();await this.refresh();if(f.has('offer_drafts'))await this.offerDrafts(saved.id);}catch(err){submit.disabled=false;await window.FTDialog.alert('Monatsvorlage',err.message||String(err));}});
 }
}
customElements.define(tag,Templates);
})();
