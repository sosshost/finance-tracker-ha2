/* Finance Tracker · Monatsabschluss */
(() => {
  const tag='finance-tracker-closing-panel-v452';
  if(customElements.get(tag))return;
  // Presentation only: one rule code can describe several distinct findings.
  const severityRank={error:0,not_checkable:1,warning:2};
  function findingPresentation(f){
    const generic=(title,rank=20,hint='')=>({key:[f.code,f.severity,title],title,rank,hint});
    if(f.code==='UB-01'&&f.transaction_id&&!f.transfer_id)return generic('Umbuchung ohne Verknüpfung');
    if(f.code==='LS-01')return generic('Lastschrift überfällig');
    if(f.code==='LS-02')return generic('Automatische Lastschrift nicht verbucht');
    if(f.code!=='PI-01')return generic(f.message||'Prüfbefund');
    if(!f.transaction_id)return generic(f.message||'Plan-Ist-Zuordnung prüfen',10);
    const tx=f.transaction_detail;
    const total=Number.isFinite(tx?.amount_cents)?Math.abs(tx.amount_cents):null;
    const remainder=Number.isFinite(f.amount_cents)?f.amount_cents:null;
    const state=total!=null&&remainder>0&&remainder<=total
      ?(remainder===total?'none':'partial'):'unknown';
    // Interest is explicitly identified by the existing validator; never infer it from the booking label.
    const interest=f.message==='Zinsgutschrift ohne vollständige Planzuordnung – bei Bedarf zuordnen';
    const label=interest?'Zinsgutschriften':({expense:'Ausgaben',income:'Einnahmen',transfer:'Umbuchungen'})[tx?.kind]||'Buchungen';
    const title=state==='none'?`${label} ohne Planzuordnung`:state==='partial'
      ?`${label} mit teilweiser Planzuordnung`:`${label} mit offener Planzuordnung`;
    const rank=label==='Ausgaben'?10:label==='Einnahmen'?11:interest?12:label==='Umbuchungen'?18:15;
    const hint=tx?.kind==='transfer'&&state==='none'
      ?'Bei einer beabsichtigten Umbuchung ist keine Planzuordnung nötig.'
      :'Nur zuordnen, wenn es eine passende Planposition gibt.';
    return {...generic(title,rank,hint),state,total,remainder};
  }
  class ClosingPanel extends HTMLElement {
    constructor(){super();this.attachShadow({mode:'open'});this.month=new Date().toLocaleDateString('sv-SE').slice(0,7);this._hass=null;this.report=null;this.error='';this.busy=false;this.groupOpen={};this.findingGroupOpen={};this.edits={};this.request=0;this.view='accounts';this.debitDiagnosticsRequest=0;this.debitDiagnostics=null;this.debitDiagnosticsLoading=false;this.debitDiagnosticsError='';}
    set hass(h){this._hass=h;if(h&&!this.managedByTracker&&!this.loaded){this.loaded=true;this.refresh();}}
    abortTransient(redraw=true){
      this.shadowRoot.querySelector('dialog.ft-interest[open]')?.close();
      this.edits={};
      if(redraw)this.render();
      else{++this.request;++this.debitDiagnosticsRequest;this.busy=false;}
    }
    money(v){return v==null?'—':(Number(v)/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});}
    esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
    cents(v){const raw=window.FTAmountText(v);if(!/^-?\d+(\.\d{1,2})?$/.test(raw))throw Error('Bitte einen gültigen Eurobetrag mit maximal zwei Nachkommastellen eingeben.');return Math.round(Number(raw)*100);}
    async refresh(){
      if(!this._hass)return;
      this.debitDiagnostics=null;this.debitDiagnosticsError='';this.debitDiagnosticsLoading=false;++this.debitDiagnosticsRequest;
      const seq=++this.request,month=this.month;this.busy=true;this.error='';this.proposals=null;this.interest={};this.render();
      try{
        const optional=async task=>{try{return await task();}catch(error){console.warn('Finance Tracker: Zinsdaten im Abschluss nicht verfügbar',error);return null;}};
        const [report,plan,history,interest,review,overview]=await Promise.all([
          this._hass.callWS({type:'finance_tracker/month_validation',month}),
          this._hass.callWS({type:'finance_tracker/plan_actual',op:'list',data:{month}}),
          this._hass.callWS({type:'finance_tracker/v2',op:'closing_history',data:{month}}),
          optional(()=>window.FTInterest.api(this,'closing',{month})),
          optional(()=>window.FTInterest.api(this,'closing_review',{month})),
          optional(()=>this._hass.callWS({type:'finance_tracker/v2',op:'overview',data:{month}}))
        ]);
        if(seq!==this.request||month!==this.month)return;
        this.report=report;this.plan=plan;this.history=history;this.interestMonth=month;this.interest=interest||{};
        this.data=overview;this.proposals={month,interest:review&&overview?review:{open:[],confirmed:[],error:true}};
      }catch(e){if(seq!==this.request)return;this.error=e.message||String(e);this.report=null;}
      finally{if(seq===this.request){this.busy=false;this.render();if(this.view==='checks'&&this.report)this.loadDebitDiagnostics();}}
    }
    async loadDebitDiagnostics(){
      if(!this._hass)return;
      const month=this.month, request=++this.debitDiagnosticsRequest;
      this.debitDiagnostics=null;this.debitDiagnosticsError='';this.debitDiagnosticsLoading=true;this.render();
      try{
        const [info,plan,planning]=await Promise.all([
          this._hass.callWS({type:'finance_tracker/direct_debit',op:'info',data:{month}}),
          this._hass.callWS({type:'finance_tracker/plan_edit',op:'info',data:{month}}),
          window.FTReadPlanning?.(this._hass,month,'rows')??this._hass.callWS({type:'finance_tracker/planning_v3',month})
        ]);
        if(request!==this.debitDiagnosticsRequest||month!==this.month)return;
        this.debitDiagnostics={info,plan,planning};
      }catch(error){
        if(request!==this.debitDiagnosticsRequest||month!==this.month)return;
        this.debitDiagnosticsError=error?.message||String(error);
      }finally{
        if(request===this.debitDiagnosticsRequest&&month===this.month){this.debitDiagnosticsLoading=false;this.render();}
      }
    }
    renderDebitDiagnostics(){
      const data=this.debitDiagnostics;
      const historical=data?.info?.failures||[];
      const failures=[...historical];
      for(const r of data?.planning?.rows||[]){
        if(!['income','expense','saving_transfer'].includes(r.kind))continue;
        const id=String(r.position_id||'');
        const cfg=data.info.positions?.[id]||(id.startsWith('tpl:')?data.plan.debit_templates?.[id.slice(4)]:null)||{};
        const aid=data.plan.account_assignments?.[id];
        const target=id.startsWith('tpl:')?data.plan.template_transfer_targets?.[id.slice(4)]:data.plan.manual_transfer_targets?.[id];
        if(cfg.enabled&&(!aid||aid!==cfg.account_id||(r.kind==='saving_transfer'&&(!target||target!==cfg.to_account_id)))&&!failures.some(f=>f.position_id===id&&String(f.reason).includes('Kontozuordnung der Planposition stimmt nicht')))failures.push({position_id:id,reason:'Kontozuordnung der Planposition stimmt nicht mit Lastschriftmerkmal überein',current:true});
      }
      const rows=data?.planning?.rows||[];
      const positions=data?.plan?.positions||[];
      const accountNames=new Map((data?.plan?.accounts||[]).map(a=>[String(a.id),a.name]));
      const accountLabel=id=>id?this.esc(accountNames.get(String(id))||'Konto nicht mehr vorhanden'):'Nicht zugeordnet';
      const missingAccounts=rows.filter(r=>['income','expense','saving_transfer'].includes(r.kind)&&!data.plan.account_assignments?.[r.position_id]);
      const missingCategories=rows.filter(r=>['income','expense'].includes(r.kind)&&!(data.plan.categories?.[r.position_id]||data.plan.mapped_categories?.[r.position_id]));
      const missingList=(title,list)=>`<details class="ft-debit-finding"><summary><span>${title} · ${list.length}</span><span aria-hidden="true">⌄</span></summary><div class="ft-debit-finding-body"><p class="muted">Bitte prüfe, ob die Zuordnung für diese Positionen erforderlich ist.</p>${list.map(r=>`<p>${this.esc(r.name)}</p>`).join('')||'<p>Keine offenen Zuordnungen.</p>'}</div></details>`;
      const items=failures.map(f=>{
        const id=String(f.position_id||'');
        const pos=rows.find(r=>String(r.position_id)===id)||positions.find(r=>String(r.id)===id)||{};
        const title=pos.name||'Planposition nicht mehr vorhanden';
        const config=data.info.positions?.[id]||(id.startsWith('tpl:')?data.plan.debit_templates?.[id.slice(4)]:null)||data.plan.debit_positions?.[id]||{};
        const planned=id.startsWith('tpl:')?data.plan.template_items?.find(x=>String(x.template_id)===id.slice(4))?.account_id:data.plan.account_assignments?.[id];
        const debitAccount=config.account_id;
        const mismatch=String(f.reason||'').includes('Kontozuordnung der Planposition stimmt nicht');
        const target=id.startsWith('tpl:')?data.plan.template_transfer_targets?.[id.slice(4)]:data.plan.manual_transfer_targets?.[id];
        const currentMismatch=Boolean(config.enabled&&(!planned||planned!==debitAccount||(pos.kind==='saving_transfer'&&(!target||target!==config.to_account_id))));
        const status=mismatch?(currentMismatch?'Aktueller Zuordnungskonflikt':'Historischer Befund – Kontokonflikt derzeit nicht nachweisbar'):'Gespeicherter Prüfbefund';
        const explanation=mismatch?`<div class="ft-debit-compare"><span>Plan-Konto: <strong>${accountLabel(planned)}</strong></span><span>Lastschriftkonto: <strong>${accountLabel(debitAccount)}</strong></span></div><p class="muted">Prüfen unter Finanzplanung → Monatspositionen → Planposition bearbeiten: zugeordnetes Konto und Lastschrift-Einstellungen müssen übereinstimmen. Keine automatische Änderung.</p>`:`<p class="muted">Die Planposition und ihre Lastschrift-Freigabe prüfen; bei einer Kontofreigabe unter Kontenverwaltung → Kontostammdaten nachsehen.</p>`;
        return `<details class="ft-debit-finding" data-conflict="${currentMismatch}"><summary><span>${this.esc(title)}</span><span aria-hidden="true">⌄</span></summary><div class="ft-debit-finding-body"><p><strong>${this.esc(status)}</strong></p><p>${this.esc(f.reason||'Unbekannter Prüfbefund')}</p>${explanation}</div></details>`;
      }).join('');
      return `<section class="panel ft-debit-diagnostics"><details><summary class="ft-debit-diagnostics-toggle"><span><strong>Lastschriftstatus · Prüfbefunde</strong><small>${this.debitDiagnosticsLoading?'Wird geladen …':this.debitDiagnosticsError?'Diagnose nicht verfügbar':`${failures.length} Prüfbefunde · ${Object.keys(data?.info?.runs||{}).length} automatisch verbucht`}</small></span><span class="ft-debit-diagnostics-symbol" aria-hidden="true">⌄</span></summary><div class="ft-debit-diagnostics-content">${this.debitDiagnosticsLoading?'<p class="muted">Diagnose wird geladen …</p>':this.debitDiagnosticsError?`<p role="alert">${this.esc(this.debitDiagnosticsError)}</p><button type="button" data-debit-diagnostics-retry>Erneut prüfen</button>`:!data?'<p class="muted">Noch keine Diagnosedaten geladen.</p>':`<p class="muted">Das Protokoll trennt aktuelle Kontokonflikte von früheren Lastschriftmeldungen. Ohne Lastschrift kann eine Position auch ohne Konto gültig sein. Die Prüfung verändert keine Daten.</p>${items||'<p class="muted">Keine Prüfbefunde.</p>'}${missingList('Planpositionen ohne Konto',missingAccounts)}${missingList('Einnahmen/Ausgaben ohne Kategorie',missingCategories)}<button type="button" data-debit-diagnostics-retry>Erneut prüfen</button>`}</div></details></section>`;
    }
    resetGroups(){this.groupOpen={};this.findingGroupOpen={};this.detailOpen={};}
    async confirmAccount(id){const account=(this.report?.accounts||[]).find(a=>a.account_id===id);if(!account)return;try{const cents=this.cents(this.edits[id]??(account.confirmed_cents!=null?(account.confirmed_cents/100).toFixed(2).replace('.',','):''));await this._hass.callWS({type:'finance_tracker/v2',op:account.closed_at?'close_month':'save_closing_draft',data:{month:this.month,account_id:id,actual_cents:cents,expected_actual_cents:account.confirmed_cents}});delete this.edits[id];await this.refresh();}catch(e){this.error=e.message;this.render();}}
    closingSnapshot(){return Object.fromEntries((this.report?.accounts||[]).map(a=>[a.account_id,[a.confirmed_cents,a.calculated_cents,a.closed_at,a.owner]]));}
    async finish(owner){
      if(this.busy||this._finishing)return;
      const month=this.month,scope=owner===undefined?'Alle Kontoinhaber':'Kontoinhaber '+owner;
      const label=new Date(month+'-01T12:00:00').toLocaleDateString('de-DE',{month:'long',year:'numeric'});
      const expected_accounts=this.closingSnapshot();
      this._finishing=true;
      try{
        const ok=await window.FTDialog.confirm('Monatsabschluss · '+label,scope+'\nMit den ausgewiesenen Differenzen abschließen? Danach sind Buchungen für bestätigte Konten gesperrt. Für Korrekturen zuerst den Abschluss aufheben.',{confirmText:'Abschließen'});
        if(!ok||this.month!==month||this.busy)return;
        await this._hass.callWS({type:'finance_tracker/v2',op:'confirm_closing',data:{month,expected_accounts,...(owner===undefined?{}:{owner})}});
        await this.refresh();
      }catch(e){this.error=e.message;this.render();}
      finally{this._finishing=false;}
    }
    async reopen(){
      if(this.busy)return;
      const month=this.month;
      const data=this.report?{month,expected_accounts:this.closingSnapshot()}:{month};
      const confirmed=await window.FTDialog.confirm('Monatsabschluss aufheben','Den Abschluss für '+month+' aufheben? Die erfassten Kontostände bleiben als bearbeitbare Abgleichswerte erhalten. Buchungen können anschließend korrigiert und der Monat nach der üblichen Prüfung erneut abgeschlossen werden. Während der offenen Korrektur können berechnete Folgesalden abweichen.');
      if(!confirmed||this.busy||month!==this.month)return;
      this.busy=true;this.error='';this.render();
      try{
        await this._hass.callWS({type:'finance_tracker/v2',op:'reopen_closing',data});
        if(month===this.month){this.edits={};this.view='accounts';this.resetGroups();}
        await this.refresh();
      }catch(e){this.busy=false;this.error=e.message||String(e);this.render();}
    }
    async saveOwner(owner){
      if(this.busy)return;
      const month=this.month;
      const edited=(this.report?.accounts||[]).filter(a=>a.owner===owner&&Object.hasOwn(this.edits,a.account_id));
      if(!edited.length)return;
      let rows;
      try{
        rows=edited.map(a=>({account_id:a.account_id,closed_at:a.closed_at,actual_cents:this.cents(this.edits[a.account_id]),expected_actual_cents:a.confirmed_cents}));
      }catch(e){this.error=e.message;this.render();return;}
      this.busy=true;this.render();
      let error='';
      try{
        await this._hass.callWS({type:'finance_tracker/v2',op:'save_closing_group',data:{month,owner,rows}});
      }catch(e){
        error=(e.message||'Keine Bestätigung erhalten.')+' Bitte alle neu geladenen Kontostände der Gruppe prüfen.';
      }
      if(this.month!==month)return;
      for(const row of rows)delete this.edits[row.account_id];
      await this.refresh();
      if(error&&this.month===month){this.error=[error,this.error].filter(Boolean).join(' ');this.render();}
    }
    async simulate(owner){const month=this.month;try{const r=await this._hass.callWS({type:'finance_tracker/month_validation',month});const plan=await this._hass.callWS({type:'finance_tracker/plan_actual',op:'list',data:{month}});if(month!==this.month)return;const g=r.owners.find(x=>x.owner===owner);if(!g?.complete)throw Error('Kontenabgleich nicht vollständig');const m=x=>this.money(x),e=x=>this.esc(x),ids=new Set(g.account_ids);const accounts=r.accounts.filter(a=>ids.has(a.account_id));const positions=plan.positions||[];const planned=plan.plan_status==='none'?null:positions.reduce((n,p)=>n+(p.kind==='income'&&ids.has(p.account_id)?p.plan_cents:p.kind==='expense'&&ids.has(p.account_id)?-p.plan_cents:p.kind==='saving_transfer'?p.plan_cents*(Number(ids.has(p.to_account_id))-Number(ids.has(p.account_id))):0),0);const unassigned=positions.filter(p=>!p.account_id||(p.kind==='saving_transfer'&&!p.to_account_id)).length;const movement=g.income_cents+g.expense_cents+g.transfer_cents,actual=movement+g.difference_cents;const metric=(label,v)=>`<div class="sim-metric"><span>${label}</span><strong class="${v==null?'muted':label==='Kontendifferenz'?(g.outside_tolerance?'bad':v?'warn':'good'):label==='Veränderung'||label==='Abweichung (vorläufig)'?(v<0?'bad':'good'):''}">${v>0&&['Veränderung','Kontendifferenz','Buchungsbilanz','Abweichung (vorläufig)','Einnahmen','Umbuchungen netto'].includes(label)?'+':''}${m(v)}</strong></div>`;const grouped=new Map();for(const f of g.findings){if(!grouped.has(f.code))grouped.set(f.code,[]);grouped.get(f.code).push(f);}const dialog=document.createElement('dialog');dialog.className='sim-report';dialog.innerHTML=`<header><div><small>FINANCE TRACKER · SIMULATION</small><h2>${e(owner)} · ${e(new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric'}).format(new Date(Number(month.slice(0,4)),Number(month.slice(5))-1,1)))}</h2></div><button data-dismiss aria-label="Schließen">×</button></header><div class="sim-body"><section class="panel sim-status"><strong class="${g.ready?'good':'warn'}">${g.ready?'Abschlussbereit':'Nicht abschlussbereit'}</strong><p>${accounts.length} Konten erfasst · ${g.outside_tolerance} außerhalb Toleranz</p></section><fieldset class="panel sim-framed"><legend>Vermögensentwicklung</legend><div class="sim-grid">${metric('Anfangsbestand',g.calculated_cents-movement)}${metric('Endbestand',g.confirmed_cents)}${metric('Veränderung',actual)}${metric('Kontendifferenz',g.difference_cents)}</div></fieldset><fieldset class="panel sim-framed"><legend>Ergebnis aus Kontoständen</legend>${[['Einnahmen',g.income_cents,'good'],['Ausgaben',g.expense_cents,'bad'],['Umbuchungen netto',g.transfer_cents,'']].map(([l,v,c])=>`${metric(l,v)}<div class="sim-track"><i class="${c}" style="width:${Math.abs(v)/Math.max(1,Math.abs(g.income_cents),Math.abs(g.expense_cents),Math.abs(g.transfer_cents))*100}%"></i></div>`).join('')}${metric('Buchungsbilanz',movement)}</fieldset><fieldset class="panel sim-framed"><legend>Plan-Ist-Vergleich</legend>${metric('Planbilanz inkl. zugeordneter Umbuchungen',planned)}${metric('Ist inkl. Kontendifferenz',actual)}${metric('Abweichung (vorläufig)',planned==null?null:actual-planned)}<p class="note">${planned==null?'Kein Monatsplan vorhanden.':unassigned+' Planpositionen ohne vollständige Kontozuordnung im Gesamtmonat. Der Vergleich berücksichtigt nur bekannte Kontoseiten.'}</p></fieldset><details class="panel"><summary>Kontenabgleich · ${accounts.length} Konten</summary>${accounts.map(a=>`<div class="sim-account"><strong>${e(a.bank)} · ${e(a.name)}</strong>${metric('Berechnet',a.calculated_cents)}${metric('Ist',a.confirmed_cents)}${metric('Differenz',a.difference_cents)}${metric('Toleranz',a.tolerance_cents)}</div>`).join('')}</details><details class="panel"><summary>Prüfbefunde · ${g.findings.length}</summary>${[...grouped].map(([code,fs])=>`<details class="sim-account"><summary>${e(code)} · ${fs.length}</summary>${fs.map(f=>`<p>${e(f.message)}${f.transaction_detail?` · ${e(f.transaction_detail.description)} · ${m(f.transaction_detail.amount_cents)}`:''}</p>`).join('')}</details>`).join('')}</details><section class="panel">${metric('Anfangsbestand Folgemonat',g.confirmed_cents)}<p class="note">Simulation – keine Daten geändert.</p></section></div>`;this.shadowRoot.append(dialog);dialog.querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=()=>dialog.close());dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();}catch(e){this.error=e.message;this.render();}}
    finishReport(r,rows,ownerMarkup){
      const e=x=>this.esc(x),m=x=>x==null?'—':this.money(x),parse=x=>{try{return typeof x==='string'?JSON.parse(x):x||{};}catch{return {};}};
      const date=x=>{const d=new Date(x);return Number.isNaN(d.getTime())?'Datum nicht verfügbar':d.toLocaleString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});};
      const metric=(l,v)=>`<div class="metric"><span>${e(l)}</span><strong>${e(v)}</strong></div>`;
      const frame=(l,v)=>`<fieldset class="panel finish-frame"><legend>${e(l)}</legend>${v}</fieldset>`;
      const details=(l,v)=>`<details class="finish-details"><summary>${l}</summary>${v}</details>`;
      const history=(this.history||[]).map(h=>({...h,p:parse(h.payload)}));
      const actor=h=>{const events=Array.isArray(h.p.events)?h.p.events:[];const a=events.map(x=>parse(x.payload).actor).find(x=>x?.id===h.actor&&x.name);return a?.name||(h.p.actor?.id===h.actor?h.p.actor.name:null)||h.actor_name||'Benutzer nicht verfügbar';};
      const diff=x=>x?.actual==null||x?.calculated==null?null:x.actual-x.calculated;
      const initial=history.filter(h=>h.action==='initial_close');
      const corrections=history.filter(h=>h.action!=='initial_close');
      const account=h=>rows.find(a=>a.account_id===h.p.account_id);
      const labels={closing_reference_changed:'Bezugsstand durch Aufheben eines früheren Abschlusses neu berechnet',reopen_closing:'Abschluss aufgehoben – Kontostände übernommen',add_transaction:'Buchung erfasst',transfer:'Umbuchung erfasst',edit_transaction:'Buchung geändert',edit_transfer:'Umbuchung geändert',void_transaction:'Buchung storniert',post_recurring:'Wiederkehrende Buchung',close_month:'Abschluss geändert',confirm_closing:'Abschluss bestätigt',interest_confirm:'Zinsgutschrift bestätigt'};
      const entry=(h,first)=>{const a=account(h),p=h.p;return details(`<span>${e(a?.name||'Historisches Konto')}</span><strong>${e(m(diff(p.after)))}</strong>`, `<div class="finish-inner"><small>${e(a?.bank||'')} · ${e(date(h.created))} · ${e(actor(h))}</small>${first?'':metric('Vorgang',labels[h.action]||'Abschlussänderung')}${first?'':metric('Berechnet vorher',m(p.before?.calculated))}${first?'':metric('Bestätigt vorher',m(p.before?.actual))}${metric('Berechneter Saldo',m(p.after?.calculated))}${metric('Bestätigter Saldo',m(p.after?.actual))}${metric(first?'Differenz':'Differenz vorher / nachher',first?m(diff(p.after)):m(diff(p.before))+' → '+m(diff(p.after)))}</div>`);};
      const grouped=items=>{const groups=new Map();for(const h of items){const a=account(h),owner=a?.owner||'Historische Konten',bank=a?.bank||'Ohne Bank';if(!groups.has(owner))groups.set(owner,new Map());const banks=groups.get(owner);if(!banks.has(bank))banks.set(bank,[]);banks.get(bank).push(h);}return [...groups].map(([owner,banks])=>details(e(owner),[...banks].map(([bank,items])=>`<div class="finish-bank">${e(bank)}</div>${items.map(h=>entry(h,h.action==='initial_close')).join('')}`).join(''))).join('');};
      const known=rows.filter(a=>a.confirmed_cents!=null),delta=known.reduce((n,a)=>n+(a.difference_cents||0),0),depot=known.filter(a=>a.account_type==='Depot').reduce((n,a)=>n+(a.difference_cents||0),0);
      return frame('Abschlussergebnis',`<div class="closing-summary-grid">${metric(r.closed?'Konten bestätigt':'Kontostände erfasst',known.length+' / '+rows.length)}${metric('Inhaber abgeschlossen',(r.owners||[]).filter(g=>g.closed).length+' / '+(r.owners||[]).length)}${metric('Fehler',r.counts?.error||0)}${metric('Nicht prüfbar (blockiert)',r.counts?.not_checkable||0)}${metric('Hinweise (nicht blockierend)',r.counts?.warning||0)}${metric('Ohne Differenz',known.filter(a=>!a.difference_cents).length)}${metric('Mit Differenz',known.filter(a=>a.difference_cents).length)}</div><div class="finish-differences">${metric('Gesamtdifferenz',m(delta))}${metric('Davon Depotwertabweichungen (ungeklärt)',m(depot))}${metric('Übrige Kontendifferenzen',m(delta-depot))}</div>${r.closed?'':ownerMarkup}${rows.some(a=>a.closed_at)?`<div class="ft-harmonized-actions"><button type="button" data-reopen-closing ${this.busy?'disabled':''}>Abschluss aufheben</button></div><p class="note">Die erfassten Kontostände bleiben erhalten und können anschließend angepasst werden.</p>`:''}`)+frame('Abschlussprotokoll',grouped(initial)||'Noch kein Erstabschluss protokolliert')+frame('Abschlusskorrekturen',corrections.length?details(`${corrections.length} nachträgliche Änderungen`,grouped(corrections)):'Keine nachträglichen Änderungen');
    }
    render(){const r=this.report?.month===this.month?this.report:null,esc=x=>this.esc(x),m=x=>this.money(x);const dateLabel=month=>{const [y,mm]=month.split('-').map(Number);return new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric'}).format(new Date(y,mm-1,1));};
      const hasReleasedPlan=r?.month===this.month;const rows=hasReleasedPlan?(r?.accounts||[]):[];const groups=new Map();for(const a of rows){const owner=a.owner||'Nicht zugeordnet';if(!groups.has(owner))groups.set(owner,[]);groups.get(owner).push(a);}
      const confirmedResult=r?.closed&&r.balance_result?.source==='closing'?r.balance_result.parts:null;
      const real=confirmedResult?(confirmedResult.every(p=>p.net!=null)?confirmedResult.reduce((n,p)=>n+Number(p.net),0):null):r?Number(r.booked_cents)+rows.reduce((v,a)=>v+(a.confirmed_cents!=null?Number(a.difference_cents||0):0),0):null;
      const missingPlan=this.plan?.month===this.month&&this.plan.plan_status==='none';
      const planned=this.plan?.month===this.month&&!missingPlan?(this.plan.positions||[]).reduce((v,p)=>v+(p.kind==='income'?Number(p.plan_cents):p.kind==='expense'?-Number(p.plan_cents):0),0):null;
      const variance=real==null||planned==null?null:real-planned;
      const metric=(label,value)=>`<div><span>${label}</span><strong class="${value==null?'muted':value<0?'bad':value>0?'good':''}">${m(value)}</strong></div>`;
      const totals=arr=>arr.reduce((s,a)=>s+Number(a.calculated_cents||0),0);
      const ownerMarkup=(r?.owners||[]).map(g=>`<section class="owner"><div class="owner-content"><div class="account-head"><strong>${esc(g.owner)}</strong><span class="state ${g.closed?'good':g.ready?'good':'warn'}">${g.closed?'Abgeschlossen':g.ready?'Abschlussbereit':'Offen'}</span></div><div class="owner-totals">${metric('Rechnerischer Bestand',g.calculated_cents)}${metric('Erfasster Bestand',g.confirmed_cents)}</div><p class="note">${g.counts.error} Fehler · ${g.counts.warning} Hinweise · ${g.outside_tolerance} außerhalb Toleranz</p><div class="owner-totals"><button data-sim-owner="${esc(g.owner)}" ${!g.complete||this.busy?'disabled':''}>Simulation</button><button data-close-owner="${esc(g.owner)}" ${!g.ready||g.closed||this.busy?'disabled':''}>Für Inhaber abschließen</button></div></div></section>`).join('');
      const accountsMarkup=[...groups].sort((a,b)=>a[0].localeCompare(b[0],'de')).map(([owner,accounts])=>{
        const opened=this.groupOpen[owner]===true;
        const head=`<button type="button" class="owner-toggle" data-owner="${esc(owner)}" aria-expanded="${opened}"><span>${esc(owner)} <small>(${accounts.filter(a=>a.confirmed_cents!=null).length}/${accounts.length} Kontostände erfasst)</small></span><span class="owner-value"><strong>${m(totals(accounts))}</strong><span class="owner-symbol" aria-hidden="true">${opened?'−':'+'}</span></span></button>`;
        const items=accounts.sort((a,b)=>a.bank.localeCompare(b.bank)||a.name.localeCompare(b.name)).map(a=>{const done=a.confirmed_cents!=null;const diff=a.difference_cents;
          const tone=a.status==='error'?'bad':a.status==='warning'?'warn':done?'good':'muted';
          return `<article class="account compact-account"><div class="compact-row"><div class="account-identity" title="${esc(a.name)} · ${esc(a.bank)}"><strong>${esc(a.name)}</strong><small>${esc(a.bank)}</small></div><span class="balance-label">Berechnet (€)</span><span class="balance-label">Ist-Saldo (€)</span><span class="balance-label">Differenz (€)</span><span class="compact-number">${m(a.calculated_cents).replace(/\s*€$/,'')}</span><input inputmode="decimal" data-actual="${esc(a.account_id)}" data-calculated="${a.calculated_cents}" data-tolerance="${a.tolerance_cents}" value="${esc(this.edits[a.account_id]??(done?(a.confirmed_cents/100).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}):''))}" placeholder="Ist" aria-label="Istsaldo ${esc(a.name)}" ${this.busy?'disabled':''}/><span class="compact-number ${tone}" data-diff="${esc(a.account_id)}">${m(diff).replace(/\s*€$/,'')}</span><button type="button" data-detail="${esc(a.account_id)}" aria-label="Kontodetails für ${esc(a.name)}" aria-expanded="${!!this.detailOpen?.[a.account_id]}">${this.detailOpen?.[a.account_id]?'−':'+'}</button></div><div class="account-expanded" ${this.detailOpen?.[a.account_id]?'':'hidden'}>
            <div class="compare"><div class="column"><div class="col-title">${a.previous_month?esc(dateLabel(a.previous_month)):'Vormonat'}</div><div class="metric"><span>Bestätigt</span><strong>${m(a.previous_confirmed_cents)}</strong></div><div class="metric"><span>Berechnet</span><span>${m(a.previous_calculated_cents)}</span></div></div>
            <div class="column"><div class="col-title">${esc(dateLabel(r.month))}</div><div class="metric"><span>Berechnet</span><strong>${m(a.calculated_cents)}</strong></div><div class="metric"><span>Ist / bestätigt</span><span>${m(a.confirmed_cents)}</span></div></div></div>
            <div class="detail"><div class="metric"><span>Monatsbewegung</span><strong>${m(a.movement_cents)}</strong></div><div class="metric"><span>Kontodifferenz</span><strong class="${tone}">${m(diff)}</strong></div><div class="metric"><span>Zulässige Toleranz</span><strong>${m(a.tolerance_cents)}</strong></div></div>
            <div data-ftir-closing="${esc(a.account_id)}">${window.FTInterest.closingDetails(this.interestMonth===this.month?this.interest?.[a.account_id]:null)}</div>
            <button type="button" class="link" data-correct="${esc(a.account_id)}">${done?'Buchungen korrigieren':'Buchungen prüfen / korrigieren'}</button></div></article>`;
        }).join('');
        return `<section class="owner">${head}<div ${opened?'':'hidden'} class="owner-content"><div class="owner-totals"><div><small>Anfangsbestand</small><strong>${m(accounts.reduce((v,a)=>v+a.calculated_cents-a.movement_cents,0))}</strong></div><div><small>Berechneter Saldo</small><strong>${m(totals(accounts))}</strong></div><div><small>Erfasster Saldo</small><strong>${accounts.every(a=>a.confirmed_cents!=null)?m(accounts.reduce((v,a)=>v+a.confirmed_cents,0)):'Noch offen'}</strong></div><div><small>Kontendifferenz</small><strong>${accounts.every(a=>a.confirmed_cents!=null)?m(accounts.reduce((v,a)=>v+a.difference_cents,0)):'Noch offen'}</strong></div></div><div class="reconcile-progress"><span>Kontostände erfasst</span><strong>${accounts.filter(a=>a.confirmed_cents!=null).length} / ${accounts.length}</strong><progress max="${accounts.length}" value="${accounts.filter(a=>a.confirmed_cents!=null).length}"></progress></div><div class="compact-row compact-label"><span>Konto (€)</span><span>Berechnet</span><span>Ist-Saldo</span><span>Differenz</span><span></span></div>${items}<button class="save-owner" data-save-owner="${esc(owner)}" ${this.busy?'disabled':''}>Kontostände speichern</button></div></section>`;
      }).join('');
      const accountMap=new Map(rows.map(a=>[a.account_id,a]));
      const txAccounts=r?.transaction_accounts||{};
      const findingsByOwner=new Map();
      for(const f of r?.findings||[]){
        const accountId=f.account_id||txAccounts[f.transaction_id];
        const owner=accountMap.get(accountId)?.owner||'Allgemein';
        if(!findingsByOwner.has(owner))findingsByOwner.set(owner,[]);
        findingsByOwner.get(owner).push(f);
      }
      const overviewTransactions=new Map((Array.isArray(this.data?.transactions)?this.data.transactions:[]).map(t=>[t.id,t]));
      const findingGroups=[...new Set([...groups.keys(),...findingsByOwner.keys()])].sort((a,b)=>a.localeCompare(b,'de')).map(owner=>{
        const entries=findingsByOwner.get(owner)||[];
        const confirmed=(groups.get(owner)||[]).filter(a=>a.confirmed_cents!=null).length;
        const errors=entries.filter(f=>f.severity==='error').length;
        const warnings=entries.filter(f=>f.severity==='warning').length;const unchecked=entries.filter(f=>f.severity==='not_checkable').length;
        const opened=this.findingGroupOpen[owner]===true;
        const head=`<button type="button" class="owner-toggle finding-toggle change-type-toggle" data-finding-owner="${esc(owner)}" aria-expanded="${opened}"><span><strong>${esc(owner)}</strong><small>${entries.length} ${entries.length===1?'Befund':'Befunde'}</small></span><span class="finding-counts"><span class="bad">${errors} Fehler</span><span class="warn" title="Nicht blockierende Hinweise">${warnings} ${warnings===1?'Hinweis':'Hinweise'}</span><span class="bad">${unchecked} nicht prüfbar</span><span class="good" title="Bestätigte Konten">${confirmed} bestätigt</span></span><span class="change-type-symbol" aria-hidden="true">${opened?'−':'+'}</span></button>`;
        const groupedEntries=new Map();
        entries.forEach((f,i)=>{
          const presentation=findingPresentation(f);
          const key=JSON.stringify(presentation.key);
          if(!groupedEntries.has(key))groupedEntries.set(key,{...presentation,severity:f.severity,entries:[]});
          groupedEntries.get(key).entries.push([f,i]);
        });
        const items=[...groupedEntries.values()]
          .sort((a,b)=>(severityRank[a.severity]??3)-(severityRank[b.severity]??3)||a.rank-b.rank||a.title.localeCompare(b.title,'de'))
          .map(({title,hint,entries:group,severity})=>`<div class="finding-group" data-severity="${esc(severity)}"><div class="finding-group-title">${esc(title)} <small>(${group.length})</small></div>${hint?`<p class="finding-group-hint">${esc(hint)}</p>`:''}${group.slice().sort(([a],[b])=>String(b.transaction_detail?.booked||'').localeCompare(String(a.transaction_detail?.booked||''))).map(([f,i])=>{
          const tx=f.transaction_detail;const account=accountMap.get(f.account_id||txAccounts[f.transaction_id]);
          const booking=Boolean(f.transaction_id&&tx&&!tx.voided&&!account?.closed_at);
          const plan=Boolean(!f.transaction_id&&f.position_id&&(this.plan?.positions||[]).some(p=>p.position_id===f.position_id));
          const balance=Boolean(!f.transaction_id&&!f.position_id&&f.account_id&&account);
          const edit=!r.closed&&(booking||plan||balance),del=!r.closed&&(booking||plan);
          const title=tx?.description||f.position_name||account?.name||f.message;
          const booked=String(tx?.booked||'').replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3.$2.$1');
          const overview=overviewTransactions.get(f.transaction_id);
          const amount=tx?.amount_cents??f.amount_cents;
          const cells=[];
          const accountLabel=overview?.kind==='transfer'&&overview.from_id&&overview.to_id&&overview.from_name&&overview.to_name
            ?`${overview.from_name} → ${overview.to_name}`:tx?.account?.name||account?.name||f.account_detail?.name;
          if(accountLabel||tx)cells.push({label:'Konto',value:esc(accountLabel||'Ohne Konto')});
          if(amount!=null)cells.push({label:'Betrag',value:m(amount),right:true,amountClass:window.FTChronicle.amountClass(tx?.kind,amount)});
          else if(tx)cells.push({label:'Betrag',value:'—',right:true,amountClass:''});
          if(tx){
            cells.push({label:'Kategorie',value:esc(tx.kind==='transfer'?(overview?.from_id&&overview?.to_id?'Umbuchung':'Umbuchung · Einzelbuchung'):tx.category||(tx.category_unknown?'Ungültige Kategorie':'Ohne Kategorie'))});
            if(overview?.creator_name)cells.push({label:'Erfasst von',value:esc(overview.creator_name),right:true});
          }
          if(!cells.length)cells.push({label:'Prüfung',value:esc(findingPresentation(f).title)});
          const action=kind=>`data-finding-action="${kind}" data-owner-key="${esc(owner)}" data-index="${i}" ${(kind==='edit'?edit:del)?'':'disabled'}`;
          const severity=f.severity==='error'?'Fehler':f.severity==='not_checkable'?'Nicht prüfbar':'Hinweis';
          const footer=`<div class="ft-change-footer"><div class="ft-change-cell"><button type="button" class="ft-finding-status ${f.severity==='error'?'bad':'warn'}" data-finding-owner-target="${esc(owner)}" data-finding-index="${i}" aria-haspopup="dialog" aria-label="Prüfbefund öffnen: ${severity}">${severity} <ha-icon icon="mdi:information-outline" aria-hidden="true"></ha-icon></button></div>${booked?`<div class="ft-change-cell ft-change-right"><small>Buchungsdatum</small><span>${esc(booked)}</span></div>`:''}</div>`;
          return window.FTChronicle.card({title:esc(title),extra:'ft-finding-card',cells,footer,actions:window.FTChronicle.actions([
            {kind:'edit',attrs:action('edit'),label:'Ursache bearbeiten'},
            {kind:'void',attrs:action('void'),label:'Ursache löschen oder stornieren'}
          ])});
        }).join('')}</div>`).join('');
        return `<section class="change-type-group findings-owner">${head}<div class="change-type-list" ${opened?'':'hidden'}>${items||'<p class="note">Keine Auffälligkeiten.</p>'}</div></section>`;
      }).join('');
      this.shadowRoot.innerHTML=`<style>${window.FTInterest.styles}
button.ft-pencil,button.ft-trash{box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;width:32px!important;min-width:32px!important;height:32px!important;min-height:32px!important;padding:0!important;margin:0!important;font-size:17px!important;line-height:1!important;border-radius:8px!important}button.ft-trash{color:var(--ft-button-bad)!important;border:1px solid var(--ft-button-bad)!important}button:disabled{opacity:.4;cursor:not-allowed}
      :host{display:block;color:var(--primary-text-color,#e5edf6);background:var(--primary-background-color,#111827);font:inherit;min-width:0;max-width:100%;overflow-x:clip}*{box-sizing:border-box}[hidden]{display:none!important}
      .wrap{width:min(1180px,100%);margin:auto;padding:14px clamp(10px,2.6vw,25px) max(14px,calc(var(--ft-scroll-safe-bottom,0px) + 8px));min-width:0;overflow-wrap:anywhere}
      .header{display:grid;grid-template-columns:36px minmax(0,1fr) auto;gap:14px;align-items:center;min-height:94px;padding:12px 4px;margin-bottom:16px}.eyebrow{font-size:11px;letter-spacing:.1em;text-transform:uppercase;font-weight:700;color:var(--secondary-text-color,#9baaba)}.title{font-family:inherit;font-size:25px;font-weight:760;line-height:1.18;letter-spacing:-.5px;margin:0 0 4px}.sub{font-size:12px;color:var(--secondary-text-color,#9baaba)}
      button,input{font:inherit;color:inherit;min-width:0}button{cursor:pointer;min-height:40px;border:1px solid var(--divider-color,#394657);background:var(--card-background-color,#1c2838);border-radius:10px;padding:8px 12px}button:disabled{opacity:.5;cursor:not-allowed}input{width:100%;padding:10px;border:1px solid var(--divider-color,#394657);background:var(--primary-background-color,#111827);border-radius:9px;min-height:42px}.months{display:flex;gap:6px;align-items:center}.months input{width:110px}.sidebar{width:36px;height:36px;padding:0}.panel{border:1px solid var(--divider-color,#394657);background:var(--card-background-color,#1c2838);border-radius:14px;padding:14px;margin:0 0 14px;min-width:0;overflow:hidden}.panel h2{font-size:17px;margin:0 0 13px}.summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.summary>div{padding:12px;background:var(--primary-background-color,#111827);border-radius:10px;min-width:0}.summary strong,.summary small{display:block}.summary strong{font-size:21px;font-variant-numeric:tabular-nums}.summary small{font-size:11px;color:var(--secondary-text-color,#9baaba)}
      .owner{border:1px solid var(--divider-color,#394657);border-radius:12px;margin:12px 0;overflow:hidden;min-width:0}.owner-toggle{width:100%;display:flex;align-items:center;justify-content:space-between;text-align:left;border:0;border-radius:0;gap:8px;padding:13px;background:var(--primary-background-color,#111827)}.owner-toggle strong{font-variant-numeric:tabular-nums}.owner-value,.finding-counts{display:flex;align-items:center;gap:12px;flex-shrink:0}.owner-symbol{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:1px solid var(--divider-color,#394657);border-radius:7px;font-size:18px;font-weight:700}.finding-counts{gap:14px;font-size:14px;font-weight:800;font-variant-numeric:tabular-nums}.owner-content{padding:10px;min-width:0}.owner-totals,.compare{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.owner-totals>div,.column{padding:10px;background:var(--primary-background-color,#111827);border-radius:9px;min-width:0}.owner-totals small,.owner-totals strong{display:block}.owner-totals small,.col-title{font-size:11px;color:var(--secondary-text-color,#9baaba)}.owner-totals strong{font-size:14px;margin-top:5px;overflow-wrap:anywhere}.account{padding:14px 0;border-bottom:1px solid var(--divider-color,#394657);min-width:0}.account:last-child{border-bottom:0}.account-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}.account-head strong{overflow-wrap:anywhere}.account-identity{display:flex;flex-direction:column;gap:4px;min-width:0}.account-identity small{color:var(--secondary-text-color,#9baaba);font-size:11px;overflow-wrap:anywhere}.state{font-size:11px;font-weight:700;white-space:nowrap}.good{color:#86efac}.warn{color:#facc15}.bad{color:#fca5a5}.muted{color:var(--secondary-text-color,#9baaba)}.metric{display:flex;flex-direction:column;gap:4px;padding:7px 0;font-size:12px;min-width:0}.metric strong,.metric span{overflow-wrap:anywhere;font-variant-numeric:tabular-nums}.detail{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:8px 0}.detail .metric{padding:9px;background:var(--primary-background-color,#111827);border-radius:8px}.confirm{margin-top:12px;padding:12px;border:1px solid var(--divider-color,#394657);border-radius:9px}.confirm label{font-size:12px;display:block;margin-bottom:8px}.actions{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}.actions button{white-space:normal}.confirm small,.footnote{display:block;margin-top:8px;color:var(--secondary-text-color,#9baaba);font-size:11px}.link{margin-top:8px;border:0;background:none;padding:5px 0;color:#77c7e7;min-height:32px;text-align:left}.finding{padding:10px 0;border-bottom:1px solid var(--divider-color,#394657);display:flex;justify-content:space-between;gap:10px;font-size:12px}.finding strong{min-width:0;overflow-wrap:anywhere}.finding-link{width:100%;border:0;border-radius:0;background:none;text-align:left;min-height:0}.finding-link:hover{background:rgba(125,180,220,.08)}.finding-text{display:grid;gap:4px;min-width:0}.finding-text small{color:var(--secondary-text-color,#9baaba)}.finding-right{display:flex;align-items:center;gap:9px;flex-shrink:0}.error{padding:12px;border-left:3px solid #fca5a5;background:#7f1d1d33;margin-bottom:12px;overflow-wrap:anywhere}.note{font-size:12px;color:var(--secondary-text-color,#9baaba)}
      @media(max-width:720px){.header{grid-template-columns:36px minmax(0,1fr);min-height:0}.months{grid-column:1/-1;justify-content:flex-end}.title{font-size:23px}.summary strong{font-size:18px}.owner-content{padding:8px}.detail{grid-template-columns:1fr}.detail .metric{flex-direction:row;justify-content:space-between;gap:8px}.actions{grid-template-columns:1fr}.finding{flex-wrap:wrap}.owner-totals strong{font-size:12px}}@media(max-width:360px){.summary{grid-template-columns:1fr 1fr}.owner-totals,.compare{gap:5px}.column{padding:7px}}
      .month-trigger{display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:145px;background:var(--card-background-color,#172536);border-radius:11px;padding:9px 12px}.month-trigger span{color:var(--primary-color,#38bdf8)}.month-overlay:not([hidden]){position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px}.month-backdrop{position:absolute;inset:0;background:rgba(2,8,20,.72)}.month-dialog{position:relative;display:grid;gap:12px;width:min(420px,100%);padding:16px;background:var(--card-background-color,#192637);border:1px solid var(--divider-color,#415266);border-radius:17px;box-shadow:0 20px 55px #0008}.month-dialog-head{display:flex;justify-content:space-between;align-items:center}.month-year-nav{display:flex;justify-content:space-between;align-items:center;gap:12px}.month-year-nav button{min-width:44px}.month-dialog label{display:grid;gap:6px}.month-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.month-grid button.selected{background:var(--primary-color,#4c9aff);color:white}.months{min-width:0;flex-wrap:wrap;justify-content:flex-end}

      .header{grid-template-columns:36px minmax(0,1fr) auto;gap:10px 14px;min-height:94px;padding:12px 0;margin:0;border-bottom:0;background:var(--primary-background-color,#111827)}
      .closing-controls{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px 12px;align-items:center;min-width:0}
      .closing-confirm{grid-column:2;justify-self:end;background:var(--primary-color,#4c9aff);color:white;border-color:transparent;font-size:12px;min-height:39px}
      .closing-confirm:disabled{opacity:.5}.closing-status{grid-column:2;justify-self:end;font-size:12px;color:var(--secondary-text-color)}
      .closing-metrics{grid-column:1;grid-row:1/3;display:grid;gap:4px;align-self:end;min-width:0;font-size:12px}.closing-metrics>div{display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap}.closing-metrics span{color:var(--secondary-text-color,#9baaba)}.closing-metrics strong{font-variant-numeric:tabular-nums;white-space:nowrap;font-weight:650}
      .closing-controls .months{grid-column:2;grid-row:2;gap:7px;flex-wrap:nowrap;min-width:0}.closing-controls .months>button{min-height:40px;border-radius:10px}.closing-controls .month-trigger{min-width:0;white-space:nowrap}
      .ft-inline-subnav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:12px 0 16px;width:100%;min-width:0}.ft-inline-subnav button{min-width:0;min-height:39px;padding:8px 7px;border-radius:10px;border:1px solid var(--divider-color,#394657);background:var(--card-background-color,#1e293b);color:var(--primary-text-color,#e8edf3);font:inherit;font-size:12px;line-height:1.3;overflow-wrap:anywhere;cursor:pointer}.ft-inline-subnav button.active{background:var(--primary-color,#4c9aff);color:white;border-color:transparent}.ft-inline-subnav button:focus-visible{outline:2px solid var(--primary-color,#4c9aff);outline-offset:2px}
      @media(max-width:720px){.header{grid-template-columns:36px minmax(0,1fr)}.closing-controls{gap:7px}.closing-metrics>div{display:grid;gap:1px}.closing-controls .months{gap:5px}.closing-controls .months>button{padding:7px}.closing-controls .month-trigger{gap:4px;font-size:12px}.closing-metrics{font-size:11px}}
      @media(max-width:380px){.closing-controls{grid-template-columns:minmax(0,1fr) auto;gap:5px}.closing-controls .months>button{padding:5px;min-height:36px}.closing-controls .month-trigger{font-size:11px}.closing-metrics{font-size:10px}.closing-confirm{padding:6px;font-size:11px}}
      .closing-controls .months>[data-refresh]{box-sizing:border-box;width:40px;height:40px;min-width:40px;min-height:40px;flex:0 0 40px;padding:0;display:grid;place-items:center}
.ft-debit-diagnostics{margin:0 0 13px!important;min-width:0}
.ft-debit-diagnostics details>summary{cursor:pointer;list-style:none}
.ft-debit-diagnostics details>summary::-webkit-details-marker{display:none}
.ft-debit-diagnostics-toggle{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:42px}
.ft-debit-diagnostics-toggle>span:first-child{display:grid;gap:4px;min-width:0}
.ft-debit-diagnostics-toggle strong{font-size:15px}
.ft-debit-diagnostics-toggle small{font-size:12px;color:var(--secondary-text-color,#98a4b7)}
.ft-debit-diagnostics-symbol{font-size:20px;color:var(--ft-sem-accent)}
.ft-debit-diagnostics details[open]>.ft-debit-diagnostics-toggle .ft-debit-diagnostics-symbol{transform:rotate(180deg)}
.ft-debit-diagnostics-content{border-top:1px solid var(--divider-color,#394657);margin-top:10px;padding-top:12px;display:grid;gap:9px}
.ft-debit-finding{border:1px solid var(--divider-color,#394657);border-radius:11px;min-width:0}
.ft-debit-finding>summary{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:11px 12px;min-height:42px;overflow-wrap:anywhere}
.ft-debit-finding>summary span:first-child{min-width:0;font-weight:600}
.ft-debit-finding-body{border-top:1px solid var(--divider-color,#394657);padding:11px 12px;font-size:13px;overflow-wrap:anywhere}
.ft-debit-finding-body p{margin:0 0 8px}
.ft-debit-compare{display:grid;gap:5px;margin:8px 0}
@media(max-width:420px){.ft-debit-diagnostics-toggle strong{font-size:14px}.ft-debit-finding>summary{padding:9px 10px}}
.ft-inline-subnav{grid-template-columns:repeat(3,minmax(0,1fr));margin:0 0 16px;padding:12px 0 0;border-top:1px solid var(--divider-color,#394657);border-bottom:0}
      button.ft-pencil,button.ft-trash{box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 32px!important;width:32px!important;min-width:32px!important;max-width:32px!important;height:32px!important;min-height:32px!important;max-height:32px!important;padding:0!important;margin:0!important;font-size:17px!important;line-height:1!important;border-radius:8px!important}button.ft-trash{color:var(--ft-button-bad)!important;border:1px solid var(--ft-button-bad)!important}
.compact-row{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr) minmax(0,.85fr) 28px;gap:4px;align-items:center;font-size:12px}.compact-row input{width:100%;min-width:0;box-sizing:border-box;text-align:right;padding:7px 3px;font-size:inherit}.compact-row button{min-width:0;padding:4px}.compact-number{text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.compact-row .account-identity{min-width:0;overflow-wrap:anywhere}.compact-label{color:var(--secondary-text-color);font-size:10px;text-align:right}.compact-label span:first-child{text-align:left}.compact-account{padding:8px 0!important}.save-owner{width:100%;margin-top:12px;background:var(--primary-color);color:var(--text-primary-color,#fff)}.sim-report{box-sizing:border-box;width:min(100%,720px);max-width:100%;height:100%;max-height:100%;margin:auto;padding:0;border:1px solid var(--divider-color);border-radius:12px;background:var(--primary-background-color);color:var(--primary-text-color);overflow:hidden}.sim-report[open]{display:flex;flex-direction:column}.sim-report::backdrop{background:#0009}.sim-report header,.sim-report footer{display:flex;justify-content:space-between;align-items:center;padding:14px;gap:10px;border-bottom:1px solid var(--divider-color)}.sim-report footer{border-top:1px solid var(--divider-color);border-bottom:0}.sim-report footer button{width:100%}.sim-body{overflow:auto;min-height:0;padding:12px;flex:1}.sim-body .panel{margin:0 0 12px}.sim-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.sim-metric{display:flex;justify-content:space-between;gap:8px;margin:8px 0;font-variant-numeric:tabular-nums}.sim-grid .sim-metric{display:grid}.sim-metric strong{text-align:right}.sim-track{height:8px;background:var(--divider-color);border-radius:4px;overflow:hidden}.sim-track i{display:block;height:100%;background:var(--primary-color)}.sim-track i.good{background:#35a66b}.sim-track i.bad{background:#d95c5c}.sim-account{border-top:1px solid var(--divider-color);padding:10px 0}.sim-report summary{cursor:pointer;font-weight:600}.sim-report h2{margin:0 0 8px}

.owner-totals{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.owner-totals strong{text-align:right;display:block;font-variant-numeric:tabular-nums}.owner-content{padding:10px}.wrap>section.panel:has(> .owner){padding:0;border:0;background:transparent}.compact-row{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr) minmax(0,1fr) minmax(0,.8fr) 30px;gap:5px}.compact-row input{min-height:34px;height:34px;padding:4px;text-align:right;font-variant-numeric:tabular-nums}.compact-row button{width:30px;height:30px;min-height:30px;padding:0}.compact-number{overflow-wrap:normal;white-space:nowrap;font-size:clamp(10px,2.9vw,13px)}.account-identity small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.account-identity strong{overflow-wrap:normal;word-break:normal}.compact-label span{white-space:nowrap;font-size:10px}.finding-group-title{font-weight:600;font-size:13px;padding:10px 0;color:var(--secondary-text-color)}.finding-amount{text-align:right;font-variant-numeric:tabular-nums}.sim-report header button{width:36px;height:36px;min-height:36px;padding:0}.sim-report header h2{margin:4px 0 0}.sim-report header small{color:var(--primary-color)}.sim-body .panel{padding:12px}.sim-status{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.sim-status p{margin:0;font-size:12px}.sim-grid .sim-metric{display:flex;flex-direction:column;align-items:stretch;margin:0;gap:5px}.sim-grid .sim-metric strong{align-self:stretch;text-align:right}.sim-metric strong{flex-shrink:0}.sim-body h2{font-size:16px}.sim-track{margin-bottom:8px}.sim-report{max-height:100dvh}.sim-body{overscroll-behavior:contain}

/* dev.11: shared closing rhythm; details never influence the base row. */
:host{--closing-gap:8px;--closing-control:32px;--closing-row:54px}
.owner-content{padding:10px}.owner-toggle{min-height:52px;padding:10px 12px}.owner-symbol{box-sizing:border-box;width:var(--closing-control);height:var(--closing-control);flex:none}
.owner-totals,.sim-grid{gap:var(--closing-gap);margin-bottom:12px}.owner-totals>div,.sim-grid>.sim-metric{display:grid;grid-template-rows:auto auto;align-content:center;gap:4px;min-height:60px;padding:8px;background:var(--card-background-color,#202020);border-radius:9px}.owner-totals strong{margin:0;line-height:1.3;overflow-wrap:normal}.owner-totals small,.sim-grid .sim-metric span{line-height:1.25;font-size:11px}.sim-grid .sim-metric strong{line-height:1.3;font-size:14px}
.compact-row{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr) minmax(0,1fr) minmax(0,.8fr) var(--closing-control);gap:4px;align-items:center}.compact-account{padding:0!important}.compact-account>.compact-row{height:var(--closing-row);min-height:var(--closing-row);max-height:var(--closing-row)}.compact-row .account-identity{display:grid;gap:3px;line-height:1.25;min-width:0;overflow:hidden}.compact-row .account-identity strong,.compact-row .account-identity small{display:block;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25}.compact-row input{height:var(--closing-control);min-height:var(--closing-control);padding:3px;font-size:clamp(10px,2.9vw,13px);line-height:1.2}.compact-row button{box-sizing:border-box;width:var(--closing-control);height:var(--closing-control);min-height:var(--closing-control);display:grid;place-items:center;line-height:1}.compact-label{height:26px;align-items:center}.compact-label span{font-size:clamp(9px,2.5vw,11px)}.account-expanded{padding:8px 0 12px}.full-account-name{font-size:12px;font-weight:600;overflow-wrap:anywhere;margin-bottom:8px}.reconcile-progress{display:grid;grid-template-columns:1fr auto;gap:4px;font-size:11px;color:var(--secondary-text-color);margin:0 0 8px}.reconcile-progress progress{grid-column:1/-1;width:100%;height:5px;accent-color:var(--primary-color)}
.finding-text{gap:3px}.finding-group-title{padding:8px 0}.sim-body .panel{padding:12px;margin-bottom:var(--closing-gap)}.sim-grid{margin-bottom:0}.sim-report header button{width:var(--closing-control);height:var(--closing-control);min-height:var(--closing-control)}.sim-metric{align-items:center;line-height:1.35}.sim-grid .sim-metric{align-items:stretch}.sim-status{min-height:48px}
@media(max-width:360px){:host{--closing-control:28px}.owner-content{padding:7px}.compact-row{gap:3px}.compact-label span{font-size:9px}.compact-row .account-identity strong{font-size:11px}}











${window.FTButtonStyles||''}

/* Compact closing controls: two metrics above the month controls. */
.wrap > .header{gap:8px 12px!important;min-height:0!important}
.closing-controls{grid-template-columns:minmax(0,1fr) auto!important;grid-template-rows:auto auto!important;gap:8px!important;align-items:center!important}
.closing-metrics{grid-column:1/-1!important;grid-row:1!important;display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px!important;align-self:auto!important}
.closing-metrics>div{display:grid!important;gap:2px!important;min-width:0;align-content:start}
.closing-metrics span{line-height:1.25;overflow-wrap:anywhere}.closing-metrics strong{font-size:13px;line-height:1.25}
.closing-controls .months{grid-column:2!important;grid-row:2!important;justify-content:flex-end!important;align-items:center!important}
.closing-confirm,.closing-status{grid-column:1!important;grid-row:2!important;justify-self:start!important;min-width:0}
@media(max-width:360px){.closing-controls{grid-template-columns:1fr!important}.closing-controls .months{grid-column:1!important;grid-row:3!important}.closing-confirm,.closing-status{grid-column:1!important;grid-row:2!important}.closing-metrics{grid-column:1!important}}
${window.FTHeaderStyles||''}
${window.FTCardTitleStyles||''}
.sim-body fieldset.sim-framed{display:block;box-sizing:border-box;min-inline-size:0;width:100%;margin:0 0 var(--closing-gap,12px);padding:6px 12px 12px;overflow:visible}.sim-framed legend{box-sizing:border-box;max-width:100%;padding:0 5px;margin-inline-start:3px;color:var(--ft-card-text,var(--primary-text-color));font-size:16px;font-weight:600;line-height:1.3;white-space:normal;overflow-wrap:anywhere}
.closing-summary-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}.closing-summary-grid>div{display:grid;gap:5px;min-width:0}.closing-summary-grid span{font-size:12px;line-height:1.3;overflow-wrap:anywhere}.closing-summary-grid strong{font-size:16px;line-height:1.25;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.closing-controls .closing-confirm,.closing-controls .closing-status{grid-row:1!important;grid-column:1/-1!important}.closing-controls:has(.closing-confirm,.closing-status) .months:has([data-context-search]){grid-row:2!important}
/* dev.4: framed reports size to content; summary values never stretch apart. */
fieldset.finish-frame{display:block;min-inline-size:0;width:100%;height:auto;max-height:none;box-sizing:border-box;margin:0 0 14px;padding:6px 12px 12px;overflow:visible}
.finish-frame legend{max-width:100%;padding:0 6px;margin-inline-start:3px;font-size:14px;font-weight:600;line-height:1.35;white-space:normal;overflow-wrap:anywhere}
.finish-frame .closing-summary-grid{gap:8px;align-items:stretch}
.finish-frame .closing-summary-grid .metric{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto;align-content:start;gap:4px;margin:0;padding:8px;min-height:58px;border-radius:8px;background:var(--ft-card2,var(--card-background-color))}
.finish-frame .closing-summary-grid .metric span{font-size:11px;line-height:1.3}
.finish-frame .closing-summary-grid .metric strong{font-size:15px;line-height:1.3;text-align:right}
.finish-differences{margin-top:12px;padding-top:6px;border-top:1px solid var(--divider-color)}
.finish-frame .metric{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto);align-items:baseline;gap:6px 12px;margin:0;padding:7px 0;font-size:12px;line-height:1.4}
.finish-frame .metric strong{text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.finish-details{border:1px solid var(--divider-color);border-radius:10px;margin:8px 0 0;padding:0;min-width:0}
.finish-details>summary{display:flex;align-items:center;gap:10px;min-height:40px;padding:9px 10px;cursor:pointer;list-style:none;font-size:12px;line-height:1.35;overflow-wrap:anywhere}
.finish-details>summary::-webkit-details-marker{display:none}
.finish-details>summary>span{flex:1;min-width:0}
.finish-details>summary strong{flex:0 0 auto;margin-left:auto;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.finish-details>summary:after{content:'';width:9px;height:9px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:translateY(-2px) rotate(45deg);margin:0 3px 0 2px;flex-shrink:0}
.finish-frame .finish-details>summary:after{margin:0 3px 0 auto!important}
.finish-frame .finish-details>summary:has(>strong):after{margin-left:2px!important}
.finish-details[open]>summary:after{transform:translateY(2px) rotate(225deg)}
.finish-details[open]{padding-bottom:10px}
.finish-details>.finish-details,.finish-details>.finish-bank{margin-left:10px;margin-right:10px}
.finish-inner{padding:8px 10px 0;border-top:1px solid var(--divider-color)}
.finish-bank{font-size:11px;line-height:1.35;margin-top:12px;color:var(--secondary-text-color)}
.finish-frame small{overflow-wrap:anywhere;line-height:1.4}
.closing-summary-card strong{text-align:right}
@media(min-width:720px){.finish-frame .closing-summary-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}

.closing-variance-item{display:block;min-inline-size:0;width:100%;margin:12px 0 0;padding:6px 12px 12px;border:1px solid var(--divider-color);border-radius:10px}
.closing-variance-item legend{max-width:100%;padding:0 5px;font-size:13px;font-weight:600;line-height:1.4;overflow-wrap:anywhere}
.closing-variance-values{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.closing-variance-values>div{display:grid;gap:4px;min-width:0;padding:6px 0;font-size:12px}
.closing-variance-values span{font-size:11px;color:var(--secondary-text-color);line-height:1.35}
.closing-variance-values strong{text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
@media(max-width:360px){.closing-variance-values{grid-template-columns:repeat(2,minmax(0,1fr))}.closing-variance-values>div:last-child{grid-column:1/-1;grid-template-columns:minmax(0,1fr) max-content;align-items:baseline}}
.closing-variance-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:8px;margin-top:8px}
.closing-variance-actions small{flex:1 1 150px;font-size:10px;line-height:1.4;color:var(--secondary-text-color)}
.closing-variance-actions button{min-height:36px;font-size:12px;padding:7px 10px}
${window.FTDisclosureStyles||''}
${window.FTChronicleStyles||''}
.ft-finding-workspace .change-type-list,.ft-finding-workspace .finding-group{display:grid;min-width:0;gap:8px}
.ft-finding-workspace .findings-owner:first-child{margin-top:0!important}
.ft-finding-workspace .finding-group-title{margin:0;border:0;border-radius:0;padding:2px 0;background:transparent!important;color:inherit!important;font-size:12px;font-weight:600;line-height:1.4;overflow-wrap:anywhere}
.ft-finding-workspace .finding-group-hint{margin:0 0 2px;font-size:12px;line-height:1.4}
.ft-finding-workspace .finding-counts{gap:10px;font-size:12px;margin:0}
.ft-finding-workspace .finding-toggle{flex-wrap:nowrap}
.ft-finding-status{justify-self:start;display:inline-flex;align-items:center;gap:5px;border:0;border-radius:6px;min-height:32px;padding:2px 4px;background:transparent!important;box-shadow:none!important;font:inherit;line-height:1.35;text-align:left}
.ft-finding-status ha-icon{--mdc-icon-size:15px;width:15px;height:15px;flex:none}

.ft-closing-groups:not(:has(>.owner)){padding:10px 12px}.ft-closing-groups>.note{margin:0}.ft-closing-groups>.owner:first-child{margin-top:0}.ft-closing-groups>.owner:last-child{margin-bottom:0}

${window.FTBackgroundStyles||''}

/* One surface per section. Nested values use the same dividers as interest rows. */
.closing-layout .owner-content .owner-totals>div,
.closing-layout .account-expanded :is(.metric,.column),
.closing-layout .finish-frame .metric,
.closing-layout .ft-finding-workspace .metric{
  background:transparent!important;box-shadow:none!important;border-radius:0!important;
  backdrop-filter:none!important;min-width:0;overflow-wrap:anywhere
}
.closing-layout .owner-totals>div{align-content:space-between;padding:8px 4px;border-bottom:1px solid var(--ft-divider)}
.closing-layout .owner-totals>div strong{overflow-wrap:anywhere}
.closing-layout .compact-account>.compact-row{height:auto;max-height:none;padding-block:6px}
.closing-layout .compact-row .account-identity :is(strong,small){
  white-space:normal;overflow-wrap:anywhere;overflow:visible;text-overflow:clip;line-height:1.35
}
.closing-layout .account-expanded{min-width:0;overflow-wrap:anywhere}
.closing-layout .account-expanded .compare{gap:0;margin-block:10px}
.closing-layout .compare>.column{padding:8px 10px}
.closing-layout .compare>.column+.column{border-inline-start:1px solid var(--ft-divider)}
.closing-layout .account-expanded .col-title{font-size:12px;font-weight:600;line-height:1.4;margin:0 0 6px}
.closing-layout .compare .metric{padding:6px 0;gap:3px}
.closing-layout .compare .metric+.metric{border-top:1px solid var(--ft-divider)}
.closing-layout .account-expanded .metric>:last-child,
.closing-layout .account-expanded .ftir-metrics dd{
  text-align:right;min-width:0;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;margin:0
}
.closing-layout .account-expanded .detail{display:block;margin:10px 0}
.closing-layout .account-expanded .detail>.metric,
.closing-layout .account-expanded .ftir-metrics>div{
  display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto);align-items:center;
  gap:8px;padding:7px 4px;min-height:36px;font-size:12px;line-height:1.4;
  border-bottom:1px solid var(--ft-divider)
}
.closing-layout .account-expanded .detail>.metric>span{color:var(--secondary-text-color)}
.closing-layout .account-expanded .ft-interest{margin-top:16px}
.closing-layout .finish-frame .closing-summary-grid .metric{border-bottom:1px solid var(--ft-divider)}
@media(max-width:520px){
  .closing-layout .compact-row{grid-template-columns:repeat(3,minmax(0,1fr)) var(--closing-control);gap:6px}
  .closing-layout .compact-row .account-identity{grid-column:1/4;grid-row:1}
  .closing-layout .compact-row button[data-detail]{grid-column:4;grid-row:1}
  .closing-layout .compact-label{display:none}
  .closing-layout .compact-account>.compact-row{grid-template-rows:auto auto auto}
  .closing-layout .compact-row :is(.compact-number,input){grid-row:3}
  .closing-layout .compact-row .balance-label{grid-row:2;font-size:11px;text-align:right;overflow-wrap:anywhere}
  .closing-layout .compact-row .account-identity small{display:block}
}
@media(min-width:521px){.closing-layout .balance-label{display:none}}
@media(max-width:360px){.closing-layout .account-expanded .compare{grid-template-columns:1fr}
.closing-layout .compare>.column+.column{border-inline-start:none;border-top:1px solid var(--ft-divider)}}
${window.FTSafeAreaStyles||''}</style><main class="wrap closing-layout"><header class="header"><button type="button" class="sidebar" data-sidebar aria-label="Home Assistant Seitenleiste">☰</button><div><div class="title">Monatsabschluss</div><div class="sub">${({accounts:'1 · Konten abgleichen',checks:'2 · Prüfen',finish:'3 · Abschließen'})[this.view]}</div></div><div class="closing-controls">${this.view!=='finish'?'':r?.closed?'<span class="closing-status">Abgeschlossen</span>':`<button type="button" class="closing-confirm" data-finish ${!r?.ready||!rows.length||this.busy?'disabled':''}>Abschluss bestätigen</button>`}<div class="months"><button type="button" data-month-prev aria-label="Vorheriger Monat" title="Vorheriger Monat" ${this.busy||this.month<='2000-01'?'disabled':''}><svg data-ft-month-icon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg></button><button type="button" class="month-trigger" data-month-open aria-haspopup="dialog" aria-label="Monat auswählen">${esc(dateLabel(this.month))} <span aria-hidden="true">⌄</span></button><div class="month-overlay" data-month-overlay hidden><div class="month-backdrop" data-month-close></div><div class="month-dialog" role="dialog" aria-modal="true" aria-label="Monat auswählen"><div class="month-dialog-head"><strong>Monat auswählen</strong><button type="button" data-month-close aria-label="Schließen">×</button></div><div class="month-year-nav"><button type="button" data-year-prev title="Vorheriges Jahr" aria-label="Vorheriges Jahr">‹</button><strong data-year-label>${esc(this.month.slice(0,4))}</strong><button type="button" data-year-next title="Nächstes Jahr" aria-label="Nächstes Jahr">›</button></div><div class="month-grid">${Array.from({length:12},(_,i)=>`<button type="button" data-month-choice="${String(i+1).padStart(2,'0')}" aria-selected="${Number(this.month.slice(5))===i+1}" class="${Number(this.month.slice(5))===i+1?'selected':''}" >${esc(new Intl.DateTimeFormat('de-DE',{month:'short'}).format(new Date(2026,i,1)))}</button>`).join('')}</div><div class="ft-harmonized-actions"><button type="button" data-month-close>Abbrechen</button></div></div></div><button type="button" data-month-next aria-label="Nächster Monat" title="Nächster Monat" ${this.busy||this.month>='2100-12'?'disabled':''}><svg data-ft-month-icon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.5 5 7 7-7 7"/></svg></button><button type="button" data-refresh title="Ansicht aktualisieren" aria-label="Aktualisieren"><svg data-ft-month-icon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-3M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14.5 3M20 20v-5h-5"/></svg></button><button type="button" data-context-search title="Suche" aria-label="Suche"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg></button></div></div><nav class="ft-inline-subnav ft-nav-three" style="grid-column:1/-1" aria-label="Unteransichten">${[['accounts','Kontenabgleich'],['checks','Prüfungen'],['finish','Monatsabschluss']].map(([id,label])=>`<button type="button" data-view="${id}" class="${this.view===id?'active':''}" aria-current="${this.view===id?'page':'false'}">${label}</button>`).join('')}</nav></header>
      <fieldset class="panel ft-card-frame closing-summary-card"><legend>Ergebnis aus Kontoständen</legend><div class="closing-summary-grid">${metric(r?.closed?'Bilanz aus Kontoständen':'Bilanz vorläufig',real)}${metric(r?.closed?'Abweichung zum Plan':'Planabweichung vorläufig',variance)}</div>${missingPlan?'<p class="note">Kein Monatsplan vorhanden. Ein Planvergleich ist nicht möglich.</p>':''}${r?.closed&&real==null?'<p class="note">Bestätigter Referenzbestand fehlt.</p>':''}</fieldset>
      ${this.error?`<div class="error" role="alert">${esc(this.error)}</div>`:''}
      ${this.busy&&!r?'<section class="panel">Monatsprüfung läuft …</section>':''}
      ${r&&this.view==='accounts'?`<section class="panel"><div class="top"><strong>${rows.filter(a=>a.confirmed_cents!=null).length} / ${rows.length} Kontostände erfasst</strong></div><p class="note">Öffne deinen Kontoinhaber, erfasse die tatsächlichen Salden zum Monatsende und speichere sie. Die anderen Kontoinhaber können ihre Salden unabhängig davon erfassen.</p></section>`:''}
      ${this.view==='accounts'?window.FTInterest.proposalMarkup(this):''}
      ${r?this.view==='accounts'?`<section class="panel ft-closing-groups" aria-label="Kontenabgleich">${accountsMarkup||'<p class="note">Keine Konten zum Abgleichen vorhanden.</p>'}</section>`:this.view==='checks'?`<section class="panel change-workspace ft-finding-workspace" aria-label="Prüfbefunde">${findingGroups||'<p class="note">Keine Prüfbefunde vorhanden.</p>'}</section>${this.renderDebitDiagnostics()}${rows.every(a=>a.confirmed_cents!=null)?`<fieldset class="panel ft-card-frame"><legend>Plan-Ist-Abweichungen</legend>${(this.plan?.positions||[]).filter(p=>p.remaining_cents).sort((a,b)=>Math.abs(b.remaining_cents)-Math.abs(a.remaining_cents)).map(p=>`<fieldset class="closing-variance-item"><legend>${esc(p.name)}</legend><div class="closing-variance-values"><div><span>Plan</span><strong>${m(p.plan_cents)}</strong></div><div><span>Ist</span><strong>${m(p.actual_cents)}</strong></div><div><span>Rest zum Plan</span><strong>${m(p.remaining_cents)}</strong></div></div><div class="closing-variance-actions"><small>Rest = Plan − Ist · negativ: Ist liegt über Plan</small><button type="button" data-position="${esc(p.position_id)}">Prüfen / zuordnen</button></div></fieldset>`).join('')||(missingPlan?'<p class="note">Kein Monatsplan vorhanden.</p>':'<p class="note">Keine Plan-Ist-Abweichungen vorhanden.</p>')}</fieldset>`:''}`:this.finishReport(r,rows,ownerMarkup):''}
      ${r&&this.view!=='finish'?`<section class="panel"><div class="ft-harmonized-actions">${this.view==='checks'?'<button type="button" data-view="accounts">Zurück zum Kontenabgleich</button>':''}<button type="button" data-view="${this.view==='accounts'?'checks':'finish'}" ${this.busy?'disabled':''}>${this.view==='accounts'?'Weiter: Prüfungen':'Weiter: Abschluss'}</button></div></section>`:''}</main>`;
      const root=this.shadowRoot;
      root.querySelectorAll('[data-ftir-review]').forEach(b=>b.onclick=()=>{
        const proposal=this.proposals?.interest?.open.find(p=>p.key===b.dataset.ftirReview);
        if(proposal)window.FTInterest.review(this,proposal,this.data?.categories||[]);
      });
      for(const [selector,action,key] of [['[data-ftir-booked]','edit','ftirBooked'],['[data-ftir-void]','void','ftirVoid']]){
        root.querySelectorAll(selector).forEach(b=>b.onclick=()=>this.dispatchEvent(new CustomEvent('ft-open-actual-booking',{bubbles:true,composed:true,detail:{month:this.month,transaction_id:b.dataset[key],action}})));
      }
      root.querySelectorAll('[data-debit-diagnostics-retry]').forEach(b=>b.addEventListener('click',()=>this.loadDebitDiagnostics()));
      root.querySelector('[data-reopen-closing]')?.addEventListener('click',()=>this.reopen());
      root.querySelector('[data-finish]')?.addEventListener('click',()=>this.finish());
      root.querySelectorAll('[data-close-owner]').forEach(b=>b.onclick=()=>this.finish(b.dataset.closeOwner));
      root.querySelectorAll('[data-sim-owner]').forEach(b=>b.onclick=()=>this.simulate(b.dataset.simOwner));
      root.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{this.view=b.dataset.view;this.render();if(this.view==='checks'&&!this.busy)this.loadDebitDiagnostics();}));
      root.querySelectorAll('[data-position]').forEach(b=>b.addEventListener('click',()=>this.dispatchEvent(new CustomEvent('ft-open-plan-actual',{bubbles:true,composed:true,detail:{month:this.month,position_id:b.dataset.position}}))));
      root.querySelector('[data-sidebar]')?.addEventListener('click',()=>{const ev=new Event('hass-toggle-menu',{bubbles:true,composed:true});this.dispatchEvent(ev);});
      root.querySelector('[data-context-search]')?.addEventListener('click',()=>this.dispatchEvent(new CustomEvent('ft-context-search',{bubbles:true,composed:true})));
      for(const [selector,delta] of [['[data-month-prev]',-1],['[data-month-next]',1]])root.querySelector(selector)?.addEventListener('click',async()=>{
        if(this.busy)return;
        if(Object.keys(this.edits).length&&!await window.FTDialog.confirm('Monat wechseln','Nicht gespeicherte Kontostände gehen beim Monatswechsel verloren. Trotzdem wechseln?'))return;
        const [year,month]=this.month.split('-').map(Number);const n=year*12+month-1+delta;
        const nextYear=Math.floor(n/12),nextMonth=n%12+1;if(nextYear<2000||nextYear>2100)return;
        this.month=String(nextYear)+'-'+String(nextMonth).padStart(2,'0');this.edits={};this.resetGroups();this.refresh();
      });
      root.querySelector('[data-refresh]')?.addEventListener('click',()=>{this.resetGroups();this.refresh();});
      root.querySelector('[data-month-open]')?.addEventListener('click',e=>{
        const overlay=root.querySelector('[data-month-overlay]');overlay.hidden=false;
        window.FTMonthDialog.open(overlay,e.currentTarget);
      });
      for(const [selector,delta] of [['[data-year-prev]',-1],['[data-year-next]',1]])root.querySelector(selector)?.addEventListener('click',()=>{
        const label=root.querySelector('[data-year-label]');const next=Number(label.textContent)+delta;
        if(next<2000||next>2100)return;label.textContent=String(next);
        root.querySelectorAll('[data-month-choice]').forEach(b=>{b.classList.toggle('selected',next===Number(this.month.slice(0,4))&&Number(b.dataset.monthChoice)===Number(this.month.slice(5)));b.setAttribute('aria-selected',String(b.classList.contains('selected')));b.disabled=false;});
      });
      root.querySelectorAll('[data-month-choice]').forEach(b=>b.addEventListener('click',()=>{const year=Number(root.querySelector('[data-year-label]').textContent);if(!Number.isInteger(year)||year<2000||year>2100)return;const target=String(year)+'-'+b.dataset.monthChoice;this.month=target;this.edits={};this.resetGroups();this.refresh();}));
      root.querySelectorAll('[data-owner]').forEach(b=>b.addEventListener('click',()=>{const o=b.dataset.owner;this.groupOpen[o]=!this.groupOpen[o];this.render();}));
      root.querySelectorAll('[data-finding-owner]').forEach(b=>b.addEventListener('click',()=>{const o=b.dataset.findingOwner;this.findingGroupOpen[o]=!this.findingGroupOpen[o];this.render();}));
      root.querySelectorAll('[data-finding-action]').forEach(b=>b.addEventListener('click',()=>{
        const f=findingsByOwner.get(b.dataset.ownerKey)?.[Number(b.dataset.index)];if(!f||b.disabled)return;
        const action=b.dataset.findingAction;
        if(f.transaction_id)this.dispatchEvent(new CustomEvent('ft-open-actual-booking',{bubbles:true,composed:true,detail:{month:this.month,transaction_id:f.transaction_id,action}}));
        else if(f.position_id)this.dispatchEvent(new CustomEvent('ft-finding-plan',{bubbles:true,composed:true,detail:{month:this.month,position_id:f.position_id,action}}));
        else if(f.account_id){this.view='accounts';const a=accountMap.get(f.account_id);this.groupOpen[a?.owner||'Allgemein']=true;this.render();this.shadowRoot.querySelector(`[data-actual="${CSS.escape(f.account_id)}"]`)?.focus();}
      }));
      root.querySelectorAll('[data-finding-owner-target]').forEach(b=>b.addEventListener('click',()=>{
        const f=findingsByOwner.get(b.dataset.findingOwnerTarget)?.[Number(b.dataset.findingIndex)];if(!f)return;
        const account=accountMap.get(f.account_id||txAccounts[f.transaction_id]);
        const position=(this.plan?.positions||[]).find(p=>p.position_id===f.position_id);
        const presentation=findingPresentation(f);
        const isPlan=String(f.code||'').startsWith('PI-')||Boolean(f.position_id||f.link_id);
        let path, advice;
        if(f.code==='KO-02'){path='Abschluss → Kontenabgleich';advice='Den tatsächlichen Kontostand zum Monatsende erfassen und speichern.';}
        else if(isPlan){path='Auswertungen → Plan-Ist-Vergleich';advice=f.code==='PI-01'?(presentation.hint||'Prüfen, ob die Plan-Ist-Zuordnung eingerichtet ist.'):'Die betroffene Zuordnung, den Buchungsmonat und den Zuordnungsbetrag prüfen. Fehlerhafte Zuordnungen korrigieren.';}
        else if(f.transfer_id||String(f.code||'').startsWith('UB-')){path='Monatsübersicht → Buchungshistorie';advice='Quell- und Zielbuchung der Umbuchung prüfen: Konten, Datum, Beträge und Vollständigkeit beider Seiten. Falls nicht über die Oberfläche korrigierbar, technische Prüfung veranlassen.';}
        else {path='Monatsübersicht → Buchungshistorie';advice=f.code==='BK-03'?'Die Buchung bearbeiten und eine passende Kategorie auswählen.':'Konto, Kategorie, Buchungstyp und Betrag der betroffenen Buchung prüfen; falls nicht bearbeitbar, technische Prüfung veranlassen.';}
        const accountLabel=a=>a?[a.name,a.owner,a.bank].filter(Boolean).join(' · '):'Konto nicht verfügbar';
        const rows=[['Monat',dateLabel(this.month)],['Status',f.severity==='error'?'Fehler':f.severity==='not_checkable'?'Nicht prüfbar':'Hinweis',f.severity]];
        const addTransaction=(t,label)=>{
          if(!t){rows.push([label,'Nicht verfügbar (fehlend oder nicht abrufbar)']);return;}
          rows.push([label,t.description||'Ohne Bezeichnung'],['Datum',window.FTDisplayDate(t.booked)||'Nicht verfügbar'],
            ['Buchungsart',({income:'Einnahme',expense:'Ausgabe',transfer:'Umbuchung'})[t.kind]||'Ungültiger Buchungstyp'],
            ['Buchungsbetrag',m(t.amount_cents)],['Konto',accountLabel(t.account)],
            ['Kategorie',t.category||(t.category_unknown?'Ungültige Kategorie':t.kind==='transfer'?'Nicht erforderlich':'Nicht zugeordnet')]);
          if(t.voided)rows.push(['Buchungsstatus','Storniert']);
        };
        if(f.transaction_id)addTransaction(f.transaction_detail,'Buchung');
        else if(f.account_id)rows.push(['Konto',accountLabel(f.account_detail||account)]);
        if(f.transfer_id){
          const legs=f.transfer_details||[];
          if(!legs.length)rows.push(['Umbuchungsseiten','Nicht verfügbar']);
          for(const leg of legs)addTransaction(leg,leg?.amount_cents<0?'Ausgangsseite':leg?.amount_cents>0?'Eingangsseite':'Umbuchungsseite');
        }
        if(f.position_id)rows.push(['Planposition',position?.name||'Nicht verfügbar oder anderer Planmonat']);
        if(f.allocation_detail)rows.push(['Zuordnungsmonat',dateLabel(f.allocation_detail.month)],['Zuordnungsbetrag',m(f.allocation_detail.amount_cents)]);
        if(f.amount_cents!=null)rows.push([f.code==='PI-01'?'Noch nicht zugeordneter Betrag':'Befundbetrag',m(f.amount_cents)]);
        if(presentation.state==='partial')rows.push(['Bereits zugeordnet',m(presentation.total-presentation.remainder)]);
        if(f.allocated_cents!=null)rows.push(['Zugeordneter Gesamtbetrag',m(f.allocated_cents)]);
        const refs=[['Prüfcode',f.code||'Nicht verfügbar'],['Buchungs-ID',f.transaction_id],['Konto-ID',f.account_id],['Umbuchungs-ID',f.transfer_id],['Planpositions-ID',f.position_id],['Zuordnungs-ID',f.link_id]].filter(([,id])=>id);
        const message=f.message===presentation.title?'':f.message||'';
        window.FTDialog.alert(presentation.title,message,{confirmText:'Schließen',finding:{rows,path,advice,refs}}).then(()=>{if(b.isConnected)b.focus();});
      }));
      root.querySelectorAll('[data-save-owner]').forEach(b=>b.onclick=()=>this.saveOwner(b.dataset.saveOwner));
      root.querySelectorAll('[data-detail]').forEach(b=>b.onclick=()=>{this.detailOpen??={};this.detailOpen[b.dataset.detail]=!this.detailOpen[b.dataset.detail];this.render();});
      root.querySelectorAll('[data-actual]').forEach(el=>{const update=()=>{const out=root.querySelector(`[data-diff="${CSS.escape(el.dataset.actual)}"]`);try{const diff=this.cents(el.value)-Number(el.dataset.calculated);out.textContent=m(diff).replace(/\s*€$/,'');out.className='compact-number '+(diff===0?'good':Math.abs(diff)<=Number(el.dataset.tolerance)?'warn':'bad');}catch{out.textContent='—';out.className='compact-number muted';}};if(Object.hasOwn(this.edits,el.dataset.actual))update();el.addEventListener('input',()=>{this.edits[el.dataset.actual]=el.value;update();});});
      root.querySelectorAll('[data-confirm]').forEach(b=>b.addEventListener('click',()=>this.confirmAccount(b.dataset.confirm)));
      root.querySelectorAll('[data-correct]').forEach(b=>b.addEventListener('click',()=>this.dispatchEvent(new CustomEvent('ft-open-ledger',{bubbles:true,composed:true,detail:{account_id:b.dataset.correct,month:this.month}}))));
    }
  }
  customElements.define(tag,ClosingPanel);
})();
