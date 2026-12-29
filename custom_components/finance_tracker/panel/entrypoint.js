/* Finance Tracker - self-contained Home Assistant panel */
(() => {
  const tag = 'finance-tracker-panel-v452';
  if (customElements.get(tag)) return;
  class FinancePanel extends HTMLElement {
    constructor() { super(); this.attachShadow({mode:'open'});this.shadowRoot.addEventListener('click',event=>{
  const button=event.composedPath().find(x=>x instanceof HTMLElement&&x.matches?.('button'));
  if(!button)return;
  if(button.matches('[data-edit],[data-proposal-edit],[data-proposal-afterwork],[data-edit-account]')){
    this.editId=null;this.proposalEdit=null;this.planLinkId=null;this.detail=null;this.editAccountId=null;this.quickExpanded=false;this.quickModal=false;
  }
  if(button.matches('#month-open')){
    this.editId=null;this.proposalEdit=null;this.planLinkId=null;this.detail=null;
    this.shadowRoot.querySelectorAll('.booking-editor-row,#proposal-form').forEach(x=>x.hidden=true);
  }
  if(button.matches('[data-edit],[data-plan-edit],[data-edit-account],[data-proposal-edit],[data-proposal-afterwork],[data-match-position],[data-match-transaction],#new,#add-plan-position,#plan-create,#month-open,#month-grid-open,[data-account-open],[data-plan-open],[data-tpl-account],#choose-category')){
   this.dispatchEvent(new CustomEvent('ft-dialog-request',{bubbles:true,composed:true,detail:{owner:this}}));
  }
 },true); this.month = new Date().toLocaleDateString('sv-SE').slice(0,7); this.tab='overview'; this.context='ledger'; this.focusAccountId='';this.historyOwner='';this.historyAccount=''; this.data=null; this.editId=null; this.detail=null; this.audit=null; this.proposals=null; this.accountMeta={}; this.accountOwners=[]; this.editAccountId=null; this.editOwnerName=null; this.newOwnerExpanded=false; this.accountEditMode=false; this.accountGroupEditing={}; this.accountGroupOpen={}; this.expandedBookingGroups=new Set(); this.proposalStatusOpen=new Set(['open']); this.changeGroupsOpen=new Set(); this.newSubGroupId=null; this.quickExpanded=false; this.quickModal=false; this.newGroupExpanded=false; this.newSubExpanded=false; this.newAccountExpanded=false; this.availablePlanMonths=[]; this.monthListReady=false;  }

    collapseLedgerGroups(render=false){
      this.expandedBookingGroups?.clear();
      this.planWorkspaceOpen?.clear();
      this.proposalStatusOpen=new Set(['open']);
      this.changeGroupsOpen?.clear();
      if(render&&this.data)this.render();
    }
   
    abortTransient(redraw=true){
      this._designDraft=null;this._designNote='';
      this.shadowRoot.querySelector('dialog.ft-interest[open]')?.close();
      this.editId=null;this.detail=null;this.proposalEdit=null;this.proposalAfterwork=null;this.planLinkId=null;this.editAccountId=null;this.editOwnerName=null;
      this.quickExpanded=false;this.quickModal=false;this.newAccountExpanded=false;this.newOwnerExpanded=false;this.newGroupExpanded=false;this.newSubExpanded=false;
      this.shadowRoot.querySelectorAll('.account-modal,.ft-month-overlay,.account-picker-modal').forEach(x=>{x.hidden=true;});
      if(!redraw){
        this._ledgerRefreshSeq=(this._ledgerRefreshSeq||0)+1;
        this._notificationSeq=(this._notificationSeq||0)+1;
        this._bookingSuggestionCleanup?.();
      }
      if(redraw&&this.data)this.render();
    }
    allocationEditor(t){
      const links=t.allocations||[];
      const kind=t.kind==='transfer'?'saving_transfer':t.kind;
      const choices=(this.planActual?.positions||[]).filter(p=>p.kind===kind&&!links.some(l=>l.position_id===p.position_id));
      const extra=`<label>${links.length?'Weitere Planposition':'Planposition'}<select id="edit-plan-position" name="new_plan_position"><option value="">Keine zusätzliche Zuordnung</option>${choices.map(p=>`<option value="${this.esc(p.position_id)}">${this.esc(p.name)}</option>`).join('')}</select></label><label>Zuordnungsbetrag (€)<input name="new_plan_amount" inputmode="decimal" placeholder="Freier Restbetrag"/></label>`;
      return `<section class="panel" data-allocation-editor><h3>Plan-Ist-Zuordnung</h3>${links.map(l=>{const name=(this.planActual?.positions||[]).find(p=>p.position_id===l.position_id)?.name||'Planposition '+l.position_id;return `<label>${this.esc(name)} · bisher ${this.money(l.amount_cents)}<input data-allocation-id="${this.esc(l.id)}" data-previous="${l.amount_cents}" value="${(l.amount_cents/100).toFixed(2).replace('.',',')}" inputmode="decimal" required/></label>`;}).join('')}${extra}<small>ⓘ 0,00 € entfernt die Zuordnung. Planbeträge bleiben unverändert.</small><div data-allocation-status aria-live="polite"></div></section>`;
    }
    bookingSnapshot(t){
      const base={booked:t.booked,kind:t.kind,amount_cents:Math.abs(t.amount_cents),description:t.description,category_id:t.category_id||null};
      return t.kind==='transfer'?{...base,from_id:t.from_id,to_id:t.to_id}:{...base,account_id:t.account_id};
    }
    bookingEditorMarkup(t,accounts,categories){
      const transfer=t.kind==='transfer';
      return transfer?`<h2>Umbuchung bearbeiten</h2><p>Ursprungs- und Zielkonto werden gemeinsam geändert. Beide Kontobewegungen bleiben erhalten.</p><form data-op="edit_transfer" data-expected="${this.esc(JSON.stringify(this.bookingSnapshot(t)))}"><input type="hidden" name="id" value="${this.esc(t.id)}"/><label>Datum<input name="booked" type="date" value="${this.esc(t.booked)}" required/></label><label>Ursprungskonto${this.accountPicker('transfer-edit-from',accounts,t.from_id||t.account_id)}</label><label>Zielkonto${this.accountPicker('transfer-edit-to',accounts,t.to_id||'')}</label><label>Betrag (€)<input name="amount_eur" value="${(Math.abs(t.amount_cents)/100).toFixed(2).replace('.',',')}" inputmode="decimal" required/></label><label>Beschreibung<input name="description" value="${this.esc(t.description)}" maxlength="240" required/></label><label>Kategorie${this.categoryPicker(categories.filter(c=>c.kind==='saving_transfer'&&(!c.archived||c.id===t.category_id)),t.category_id||'','edit-category','saving_transfer')}</label>${this.allocationEditor(t)}<label>Änderungsgrund<input name="reason" required maxlength="240" placeholder="Warum wird die Umbuchung korrigiert?"/></label><div class="actions"><button type="submit" class="primary">Änderung speichern</button><button type="button" id="cancel-edit">Abbrechen</button></div></form>`:
            `<h2>Buchung korrigieren</h2><p>Änderungen werden mit Begründung im Prüfprotokoll gespeichert.</p><form data-op="edit_transaction" data-expected="${this.esc(JSON.stringify(this.bookingSnapshot(t)))}"><input type="hidden" name="id" value="${this.esc(t.id)}"/><label>Art<select id="edit-kind" name="kind"><option value="expense" ${t.interest?'disabled':t.kind==='expense'?'selected':''}>Ausgabe</option><option value="income" ${t.kind==='income'?'selected':''}>Einnahme</option></select></label><label>Datum<input name="booked" type="date" value="${this.esc(t.booked)}" required/></label><label>Konto${this.accountPicker('edit-account',accounts,t.account_id)}</label><label>${t.interest?'Nettogutschrift (€)':'Betrag (€)'}<input name="amount_eur" value="${this.esc(t.amount_expression||(Math.abs(t.amount_cents)/100).toFixed(2).replace('.',','))}" required type="text" inputmode="text" autocomplete="off"/></label><label>Beschreibung<input name="description" value="${this.esc(t.description)}" maxlength="240" required/></label><label>Kategorie${this.categoryPicker(categories.filter(c=>c.kind===t.kind),t.category_id,'edit-category')}</label>${window.FTInterest.editTaxFields(t)}${this.allocationEditor(t)}<label>Änderungsgrund<input name="reason" required maxlength="240" placeholder="Warum wird die Buchung korrigiert?"/></label><div class="actions"><button type="submit" class="primary">Änderung speichern</button><button type="button" id="cancel-edit">Abbrechen</button></div></form>`;
    }
    openBookingEditor(id){
      const tx=this.changeEditableTransaction(id);
      if(!tx)throw Error('Buchung nicht gefunden oder gesperrt');
      const locked=new Set(this.data?.locked_accounts||[]);
      if(locked.has(tx.account_id)||(tx.kind==='transfer'&&(locked.has(tx.from_id)||locked.has(tx.to_id))))throw Error('Buchung ist gesperrt');
      this.quickExpanded=false;this.quickModal=false;this.proposalAfterwork=null;this.proposalEdit=null;this.editId=tx.id;this.render();
      this.shadowRoot.querySelector('#booking-edit-dialog button')?.focus({preventScroll:true});
      return {mode:'edit',transaction_id:tx.id,tab:this.tab};
    }
    async openTransactionFromSearch(transactionId,action='edit'){
      const tx=this.changeEditableTransaction(transactionId);
      if(!tx)throw Error('Buchung nicht verfügbar oder gesperrt.');
      this.dispatchEvent(new CustomEvent('ft-dialog-request',{bubbles:true,composed:true,detail:{owner:this}}));
      if(action==='void')return this.voidBooking(tx.id);
      return this.openBookingEditor(tx.id);
    }
    async voidBooking(id){
      if(this._voidBusy)return;
      const tx=this.changeEditableTransaction(id);
      if(!tx)throw Error('Buchung nicht verfügbar oder gesperrt.');
      this._voidBusy=true;
      try{
        const reason=await window.FTDialog.prompt('Buchung stornieren',`Stornogrund für ${tx.kind==='transfer'?'die gesamte Umbuchung':'diese Buchung'} eingeben:`);
        if(!reason?.trim())return;
        if(reason.trim().length>240)throw Error('Stornogrund: maximal 240 Zeichen.');
        if(!await window.FTDialog.confirm('Buchung stornieren','Buchung wirklich stornieren? Dieser Vorgang wird protokolliert.'))return;
        await this.api('void_transaction',{id:tx.id,reason:reason.trim(),expected:this.bookingSnapshot(tx)});
        this.editId=null;await this.refresh(true);this.message='Buchung storniert';this.render();
      }finally{this._voidBusy=false;}
    }
 set hass(value) { this._hass=value; if(value && !this.managedByTracker && !this.loaded){this.loaded=true;this.refresh();} }
    async api(op,data={}) { return this._hass.callWS({type:'finance_tracker/v2',op,data}); }
    pendingBooking(value){
      // A receipt ID only. No account data, amount or description in session storage.
      const key='ft_pending_booking:'+this._hass.user?.id;
      try{
        if(value===undefined)return sessionStorage.getItem(key)||this._pendingId||'';
        if(value)sessionStorage.setItem(key,value);else sessionStorage.removeItem(key);
      }catch(_){/* In-memory fallback for restricted browsers. */}
      if(value===undefined)return this._pendingId||'';
      this._pendingId=value;
    }
    async persistBooking(payload,send){
      const request_id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
      this.pendingBooking(request_id);
      try{
        const result=await send({...payload,request_id});
        this.pendingBooking('');
        return result;
      }catch(error){
        if(['validation_error','unauthorized','database_busy','not_loaded','invalid_format'].includes(error?.code)){
          this.pendingBooking('');
          throw Error('Nichts gespeichert. '+(error.message||'Angaben prüfen.'));
        }
        throw Object.assign(Error('Bitte nicht erneut buchen. Verbindung prüfen und im selben Tab neu laden. Der FT prüft die Bestätigung. Anschließend die Buchungsliste und ggf. die Vorlage prüfen.'),{unknownBooking:true});
      }
    }
    async checkBookingReceipt(){
      const id=this.pendingBooking();
      if(!id||this._bookingBusy||this._receiptBusy)return;
      this._receiptBusy=true;
      try{
        const result=await this.api('booking_receipt',{request_id:id});
        if(this.pendingBooking()!==id)return;
        if(result?.receipt){
          this.pendingBooking('');
          await window.FTDialog.alert('Buchung gespeichert','Die letzte Buchung wurde gespeichert. Bitte nicht erneut erfassen. Falls eine Vorlage gewünscht war, diese separat prüfen.');
        }else{
          const checked=await window.FTDialog.confirm('Speicherstatus prüfen','Noch keine Bestätigung gefunden. Erst die Buchungsliste des betroffenen Monats prüfen. Hast du geprüft, dass die Buchung fehlt?',{confirmText:'Geprüft, Buchung fehlt'});
          if(checked&&this.pendingBooking()===id)this.pendingBooking('');
        }
      }catch(_){
        await window.FTDialog.alert('Speicherstatus unklar','Verbindung prüfen und neu laden. Bitte nicht erneut buchen.');
      }finally{this._receiptBusy=false;}
    }
    async refresh(preserveGroups=false) {
      if(!this._hass)return;
      const seq=this._ledgerRefreshSeq=(this._ledgerRefreshSeq||0)+1,month=this.month,tab=this.tab;
      if(tab==='notifications'){await this.loadNotifications();return;}
      if(tab==='design'){this._designDraft=null;this._designNote='';this.render();return;}
      const current=()=>seq===this._ledgerRefreshSeq&&month===this.month&&tab===this.tab;
      const ledger=this.context!=='master';
      this.liquidityReport=null;this.liquidityError='';
      if(!preserveGroups||this.data?.month!==month){
        this.expandedBookingGroups=new Set();this.planWorkspaceOpen=new Set();this.proposalStatusOpen=new Set(['open']);
        this.changeGroupsOpen=new Set();this.balanceGroupsOpen={};
        this.data=null;this.planActual=null;this.planActualError=null;this.audit=null;this.proposals=null;
        this.categoryAdmin=null;this.message='';this.render();
      }
      // A search can open the booking editor from any ledger tab. Keep the
      // allocation data there, but request the audit and proposals only on demand.
      const reads={overview:this.api('overview',{month})};
      const list=key=>this._hass.callWS({type:'finance_tracker/'+key,op:'list',data:{month}});
      if(ledger){
        reads.periods=(window.FTReadPlanning?.(this._hass,month,'periods')??this._hass.callWS({type:'finance_tracker/planning_v3',month}));
        reads.planActual=tab==='summary'?this._hass.callWS({type:'finance_tracker/plan_actual',op:'list',data:{month,include_summary:true}}):list('plan_actual');
      }
      reads.accountMeta=this._hass.callWS({type:'finance_tracker/account_meta',op:'list',data:{}});
      if(tab==='categories')reads.categoryAdmin=this._hass.callWS({type:'finance_tracker/category_admin',op:'list',data:{}});
      if(['proposals','summary'].includes(tab))reads.proposals=list('proposals');
      if(tab==='audit')reads.audit=this.api('audit_log',{month,limit:500,scope:'booking_changes'});
      if(['balances','summary'].includes(tab)&&month===new Date().toLocaleDateString('sv-SE').slice(0,7))
        reads.liquidityReport=this._hass.callWS({type:'finance_tracker/liquidity'});
      if(ledger&&window.FTFilters?.load)reads.filters=window.FTFilters.load(this);
      const keys=Object.keys(reads);
      const results=await Promise.allSettled(Object.values(reads));
      if(!current())return;
      const response=Object.fromEntries(keys.map((key,i)=>[key,results[i]]));
      const overview=response.overview;
      if(overview.status==='rejected'||overview.value?.month!==month){
        this.message='Kontenübersicht konnte nicht geladen werden: '+(overview.reason?.message||String(overview.reason||'Abweichender Monat'));
        this.render();return;
      }
      this.data=overview.value;
      this.message='';
      const warnings=[],labels={periods:'Planfreigabe',accountMeta:'Kontodaten',categoryAdmin:'Kategorien',proposals:'Planungsvorschläge',audit:'Buchungsänderungen'};
      for(const key of keys){
        if(key==='overview')continue;
        const {status,value,reason}=response[key];
        const failed=status==='rejected'||(value?.month&&value.month!==month);
        const error=failed?(reason?.message||String(reason||'Abweichender Monat')):'';
        if(key==='periods'){
          this.monthListReady=!failed&&Array.isArray(value?.released_plan_months);
          this.availablePlanMonths=this.monthListReady?value.released_plan_months.filter(m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m)).sort().reverse():[];
        }else if(key==='accountMeta'){
          this.accountMeta=Object.fromEntries((failed?[]:value?.accounts||[]).map(a=>[a.account_id,a]));
          this.accountOwners=failed?[]:value?.owners||[];
        }else{
          this[key]=failed?null:value;
          if(key==='planActual'){this.planActualError=error;continue;}
          if(key==='liquidityReport'){if(failed)this.liquidityError='Kontovorschau momentan nicht verfügbar.';continue;}
        }
        if(failed)warnings.push(labels[key]+': '+error);
      }
      if(warnings.length)this.message='Einige Zusatzdaten sind nicht verfügbar: '+warnings.join('; ');
      this.render();
      if(ledger&&this.data?.booking_revision===2)await this.checkBookingReceipt();
    }
    async loadNotifications(){
      const seq=this._notificationSeq=(this._notificationSeq||0)+1;
      this.notificationSettings=null;this.notificationError='';this.render();
      try{const result=await this._hass.callWS({type:'finance_tracker/notifications',op:'info'});if(seq===this._notificationSeq)this.notificationSettings=result;}
      catch(e){if(seq===this._notificationSeq)this.notificationError=e.message||String(e);}
      if(seq===this._notificationSeq&&this.tab==='notifications')this.render();
    }
    designMarkup(){
      const host=this.getRootNode().host;
      const {profiles}=window.FTDesign;
      if(host?._designState==='error')return `<section class="panel ft-design" role="alert">
        <h2>Design</h2><p>Deine Einstellungen konnten nicht geladen werden.</p>
        <button type="button" id="design-retry">Erneut laden</button></section>`;
      if(host?._designState!=='ready')return '<section class="panel ft-design" role="status">Design wird geladen …</section>';
      const options=Object.entries(profiles).filter(([id])=>id!=='custom'||host._preferences.custom);
      return `<section class="panel ft-design" aria-labelledby="design-title">
        <div class="ft-design-head"><h2 id="design-title">Designprofil</h2><span>Persönliche Einstellungen</span></div>
        <div class="ft-design-layout"><div class="ft-design-options">
          <div class="ft-profile-grid" role="group" aria-label="Designprofil">
          ${options.map(([id,item])=>`<button type="button" data-profile="${id}" aria-pressed="false">
            <span class="ft-swatch" aria-hidden="true"><span><i></i><i></i><i></i><i></i><i></i></span></span>
            <span class="ft-profile-label"><strong>${item.name}</strong><small>${item.hint}</small></span>
            <span class="ft-profile-check" aria-hidden="true">✓</span></button>`).join('')}
          </div>
          <button type="button" id="design-font" aria-haspopup="dialog"><span>Schriftart</span><strong></strong><span aria-hidden="true">⌄</span></button>
          <details class="ft-spacing">
            <summary>Zeichenabstand</summary>
            <p class="muted">0,0 px entspricht dem bisherigen Abstand. Mit ↺ setzt du eine Zeile zurück.</p>
            <div class="ft-shadow-options">${Object.entries(window.FTDesign.spacingLabels).map(([key,label])=>`
              <div class="ft-shadow-control ft-spacing-row">
                <label for="space-${key}">${label}</label>
                <output class="ft-spacing-value" for="space-${key}"></output>
                <button type="button" data-space-reset="${key}" aria-label="${label} zurücksetzen">↺</button>
                <input type="range" id="space-${key}" data-space="${key}" min="-0.5" max="2" step="0.1" value="0">
                <span class="ft-space-example" data-example="${key}">${({heading:'Monat',subtitle:'Kontostände',tile:'Einnahmen',button:'Neue Buchung',body:'Aktuelle Buchungen',number:'1.234,56 €'})[key]}</span>
              </div>`).join('')}</div>
          </details>
          <div class="ft-title-options" role="group" aria-label="Kacheltitel">
            <strong>Kacheltitel</strong>
            <button type="button" data-card-title="inside" aria-pressed="false">A · Innen</button>
            <button type="button" data-card-title="frame" aria-pressed="false">B · Im Rahmen</button>
          </div>
          <div class="ft-shadow-options" role="group" aria-label="Schatten">
            <label class="ft-shadow-control" for="design-card-shadow"><span>Schatten Kacheln</span><output id="design-card-value" for="design-card-shadow">25 %</output><input type="range" id="design-card-shadow" min="0" max="200" step="0.5" value="25" aria-label="Schatten Kacheln" aria-valuetext="25 Prozent"></label>
            <label class="ft-shadow-control" for="design-button-shadow"><span>Schatten Buttons</span><output id="design-button-value" for="design-button-shadow">25 %</output><input type="range" id="design-button-shadow" min="0" max="200" step="0.5" value="25" aria-label="Schatten Buttons" aria-valuetext="25 Prozent"></label>
          </div>
        </div>
        <div class="ft-preview-wrap"><div class="ft-preview-heading"><span>Live-Vorschau</span><small>Beispieldaten</small></div>
          <div class="ft-design-preview"><div class="ft-sample-card">
            <div class="ft-sample-heading"><span><span class="title">Monat</span><span class="sub">Kontostände</span></span><span class="ft-sample-icon" aria-hidden="true">+</span></div>
            <div class="ft-sample-content">
              <strong class="ft-space-tile">Haushaltsbudget</strong><span class="ft-space-button">Neue Buchung</span>
              <div class="ft-sample-meter" aria-hidden="true"><span></span></div>
              <div class="ft-sample-line"><span>Geplant</span><strong>500,00 €</strong></div>
              <div class="ft-sample-line"><span>Ausgaben</span><strong class="ft-sample-out">−320,00 €</strong></div>
              <div class="ft-sample-line ft-sample-sum"><span>Verfügbar</span><strong>180,00 €</strong></div>
            </div>
          </div></div>
        </div></div>
        <div class="ft-design-result" role="status" aria-live="polite"></div>
        <div class="ft-design-actions">
          <button type="button" id="design-reset">Standard</button>
          <button type="button" id="design-cancel">Verwerfen</button>
          <button type="button" class="primary" id="design-save">Speichern</button>
        </div>
      </section>`;
    }
    updateDesign(){
      const host=this.getRootNode().host,root=this.shadowRoot.querySelector('.ft-design');
      if(!root?.querySelector('#design-save')||host?._designState!=='ready')return;
      const api=window.FTDesign,saved=host._preferences,draft=this._designDraft||saved;
      const spacingChanged=other=>Object.keys(api.spacingLabels).some(k=>(draft.spacing?.[k]??0)!==(other.spacing?.[k]??0));
      const dirty=spacingChanged(saved)||['profile','font','card_title','card_shadow_intensity','button_shadow_intensity'].some(key=>draft[key]!==saved[key]);
      const busy=host._savingDesign;
      root.querySelectorAll('button').forEach(button=>button.disabled=busy);
      root.querySelectorAll('[data-profile]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.profile===draft.profile)));
      root.querySelectorAll('[data-card-title]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cardTitle===(draft.card_title||'inside'))));
      root.querySelector('#design-font strong').textContent=api.fontNames[draft.font];
      for(const [name,key] of [['card','card_shadow_intensity'],['button','button_shadow_intensity']]){
        const slider=root.querySelector('#design-'+name+'-shadow'),value=draft[key];
        const label=value.toLocaleString('de-DE',{maximumFractionDigits:1});
        slider.disabled=busy;slider.value=String(value);slider.style.setProperty('--ft-shadow-progress',(value/2)+'%');
        slider.setAttribute('aria-valuetext',value===0?'Aus':label+' Prozent');
        root.querySelector('#design-'+name+'-value').textContent=value===0?'Aus':label+' %';
      }
      root.querySelector('#design-save').disabled=busy||!dirty;
      root.querySelector('#design-cancel').disabled=busy||!dirty;
      root.querySelector('#design-reset').disabled=busy||!spacingChanged(api.defaults)&&['profile','font','card_title','card_shadow_intensity','button_shadow_intensity'].every(key=>draft[key]===api.defaults[key]);
      api.paint(root.querySelector('.ft-design-preview'),draft);
      api.paint(root.querySelector('.ft-spacing'),draft);
      for(const slider of root.querySelectorAll('[data-space]')){
        const key=slider.dataset.space,value=draft.spacing?.[key]??0;
        const label=value.toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1})+' px';
        slider.disabled=busy;slider.value=String(value);slider.setAttribute('aria-valuetext',label);
        slider.style.setProperty('--ft-shadow-progress',((value+.5)*40)+'%');
        const row=slider.closest('.ft-spacing-row');
        row.querySelector('output').textContent=label;
        row.querySelector('button').disabled=busy||value===0;
      }
      const note=root.querySelector('.ft-design-result');
      note.classList.toggle('bad',!!this._designNote&&dirty&&!busy);
      note.textContent=busy?'Wird gespeichert …':this._designNote||(dirty
        ?'Speichern übernimmt die Auswahl für alle Ansichten.'
        :'Aktiv für dich · '+api.profiles[saved.profile].name);
    }
    bindDesign(){
      const host=this.getRootNode().host,root=this.shadowRoot.querySelector('.ft-design'),api=window.FTDesign;
      if(!root||!host)return;
      root.querySelector('#design-retry')?.addEventListener('click',()=>host._readDesign());
      if(host._designState!=='ready')return;
      const change=patch=>{
        if(host._savingDesign||!root.isConnected)return;
        this._designDraft={...(this._designDraft||host._preferences),...patch};
        this._designNote='';
        this.updateDesign();
      };
      for(const button of root.querySelectorAll('[data-profile]')){
        const profile=button.dataset.profile;
        api.paint(button.querySelector('.ft-swatch'),{...host._preferences,profile});
        button.addEventListener('click',()=>change({profile}));
      }
      root.querySelectorAll('[data-card-title]').forEach(b=>b.addEventListener('click',()=>change({card_title:b.dataset.cardTitle})));
      root.querySelector('#design-font').addEventListener('click',async()=>{
        const names=api.fontNames;
        const id=await window.FTDialog.choose('Schriftart auswählen',Object.entries(names).map(([id,name])=>({id,name})),(this._designDraft||host._preferences).font);
        if(id&&Object.hasOwn(names,id))change({font:id});
      });
      const setSpace=(key,value)=>change({spacing:{...api.defaults.spacing,...(this._designDraft||host._preferences).spacing,[key]:value}});
      for(const input of root.querySelectorAll('[data-space]'))input.addEventListener('input',()=>setSpace(input.dataset.space,Number(input.value)));
      for(const button of root.querySelectorAll('[data-space-reset]'))button.addEventListener('click',()=>setSpace(button.dataset.spaceReset,0));
      root.querySelector('#design-card-shadow').addEventListener('input',e=>change({card_shadow_intensity:Number(e.currentTarget.value)}));
      root.querySelector('#design-button-shadow').addEventListener('input',e=>change({button_shadow_intensity:Number(e.currentTarget.value)}));
      root.querySelector('#design-reset').addEventListener('click',()=>change({spacing:api.defaults.spacing,card_title:api.defaults.card_title,profile:api.defaults.profile,font:api.defaults.font,card_shadow_intensity:api.defaults.card_shadow_intensity,button_shadow_intensity:api.defaults.button_shadow_intensity}));
      root.querySelector('#design-cancel').addEventListener('click',()=>change({spacing:api.defaults.spacing,...host._preferences}));
      root.querySelector('#design-save').addEventListener('click',()=>{if(this._designDraft)host.saveDesign(this._designDraft);});
      this.updateDesign();
    }

    notificationMarkup(){
      const settings=this.notificationSettings;
      const admin=this._hass?.user?.is_admin===true;
      const rows=[['posted','Automatische Verbuchungen','Erfolgreich gespeicherte automatische Lastschriften'],['blocked','Verbuchungsfehler','Neue oder geänderte Fehler bei automatischen Lastschriften'],['liquidity','Kontowarnungen','Mindestgeldeingang nach Kontoeinstellung sowie Warnung bei erwartetem Unterschreiten des je Konto festgelegten Grenzwerts bis in drei Tagen. Prüfung stündlich 08:10–20:10 Uhr und beim HA-Start in diesem Zeitraum; höchstens einmal täglich je Konto, zusätzlich bei erwartetem Minusstand.']];
      return `<section class="panel"><h2>Benachrichtigungen</h2><p class="muted">Globale Ereignisfreigabe. Empfänger und Push-Zustellung werden außerhalb des Finance Trackers verwaltet.</p>${this.notificationError?`<p role="alert">${this.esc(this.notificationError)}</p><button id="notification-retry">Erneut laden</button>`:!settings?'Daten werden geladen …':rows.map(([key,title,desc])=>`<label class="check-label" style="display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--divider-color)"><span style="flex:1;min-width:0"><strong>${title}</strong><br><small class="muted">${desc}</small></span><input type="checkbox" data-notification-event="${key}" aria-label="${title}" style="width:16px;height:16px;min-height:16px;flex:0 0 16px" ${settings[key]?'checked':''} ${!admin||this._notificationBusy?'disabled':''}/></label>`).join('')}${!admin?'<p class="muted">Änderungen sind Administratoren vorbehalten.</p>':''}</section><section class="panel"><h2>Weitere Ereignisse</h2><p class="muted">Budget, offene Planbuchungen, Monatsabschluss, Finanzstatus und manuelle Buchungen folgen in späteren Entwicklungsstufen. Die Kontostandsüberwachung nutzt den im Finance Tracker erfassten Stand, freigegebene Planreste mit Termin sowie bereits erfasste zukünftige Buchungen. Undatierte Planreste werden als Einschränkung ausgewiesen. Persönliche und gemeinsame Konten werden über den eingerichteten Push-Adapter gezielt zugeordnet.</p></section>`;
    }
    changeEditableTransaction(id){
      if(!id)return null;
      const rows=this.data?.transactions||[], legs=this.data?.account_transactions||[];
      const tx=rows.find(t=>String(t.id)===String(id))||rows.find(t=>t.transfer_id&&String(t.transfer_id)===String(id))||legs.find(t=>String(t.id)===String(id));
      if(!tx||tx.voided)return null;
      const canonical=tx.kind==='transfer'?rows.find(t=>t.transfer_id===tx.transfer_id&&t.from_id&&t.to_id):tx;
      if(!canonical)return null;
      const closingAccounts=(this.data?.closings||[]).map(c=>c.account_id);
      const locked=new Set([...(this.data?.locked_accounts||[]),...closingAccounts]);
      if([canonical.account_id,canonical.from_id,canonical.to_id].some(a=>a&&locked.has(a)))return null;
      return canonical;
    }
    changeEditButton(id){
      const tx=this.changeEditableTransaction(id);
      if(!tx)return '';
      const key=this.esc(tx.id);
      return window.FTChronicle.actions([
        {kind:'edit',attrs:`data-change-edit="${key}"`,label:'Buchung bearbeiten'},
        {kind:'void',attrs:`data-change-void="${key}"`,label:'Buchung stornieren'}
      ]);
    }
    historyMatches(ids){
      const account=String(this.historyAccount||''),owner=this.historyOwner||'';
      if(!account&&!owner)return true;
      return ids.filter(Boolean).some(id=>{id=String(id);return (!account||id===account)&&(!owner||this.owner({id})===owner);});
    }
    historyFilters(){
      return '<section class="panel"><div class="history-filters"></div></section>';
    }
    renderMonthSummary(data){
      const state=window.FTFilters?.selection(this);
      const filtered=!!(state?.accounts.size||state?.categories.size||state?.missing);
      const selected=row=>!filtered||window.FTFilters.matches(this,row);
      const included=id=>!state?.accounts.has(String(id));
      const accounts=(data.accounts||[]).filter(a=>included(a.id)&&(!a.opening_date||a.opening_date<=(data.balance_cutoff||this.month+'-31')));
      const sum=accounts.reduce((v,a)=>v+Number(a.month_end_cents||0),0);
      const booked={income:0,expense:0};
      if(filtered){
        for(const t of data.transactions||[]){
          if(!['income','expense'].includes(t.kind)||t.voided||!String(t.booked).startsWith(this.month+'-')||!selected(t))continue;
          booked[t.kind]+=Math.abs(Number(t.amount_cents));
        }
      }
      const income=filtered?booked.income:Number(data.income_cents||0);
      const expense=filtered?booked.expense:Math.abs(Number(data.expense_cents||0));
      const released=this.monthListReady&&(this.availablePlanMonths||[]).includes(this.month);
      const proposals=this.proposals?.proposals||this.proposals?.items;
      const open=Array.isArray(proposals)?proposals.filter(p=>p.status==='open'&&selected(p)).length:null;
      const unassigned=this.planActual?.transactions?.filter(t=>t.unallocated_cents>0&&selected(t)).length;
      const positions=(this.planActual?.positions||[]).filter(selected);
      const planRead=!!this.planActual&&(!this.planActual.month||this.planActual.month===this.month)&&Array.isArray(this.planActual.positions);
      const model=this.planActual?.monthly_summary;
      const fields=['plan','booked','scheduled','remaining','skipped','unassigned'];
      const validBucket=b=>b&&fields.every(k=>Number.isSafeInteger(b[k])&&b[k]>=0);
      let valid=planRead&&model?.revision===1&&model.month===this.month&&validBucket(model.totals?.income)&&validBucket(model.totals?.expense)
        &&model.totals.income.booked+model.totals.income.scheduled===Number(data.income_cents||0)
        &&model.totals.expense.booked+model.totals.expense.scheduled===Math.abs(Number(data.expense_cents||0));
      let totals=model?.totals;
      if(valid&&filtered){
        const empty=()=>({income:{},expense:{}});
        const full=empty();totals=empty();
        valid=Array.isArray(model.parts);
        for(const part of valid?model.parts:[]){
          if(!['income','expense'].includes(part?.kind)||!validBucket(part.values)){valid=false;break;}
          const keep=selected(part);
          for(const k of fields){
            const all=full[part.kind],shown=totals[part.kind];
            all[k]=(all[k]||0)+part.values[k];
            if(keep)shown[k]=(shown[k]||0)+part.values[k];
          }
        }
        for(const kind of ['income','expense']){
          for(const k of fields){
            totals[kind][k]??=0;
            if((full[kind][k]??0)!==model.totals[kind][k])valid=false;
          }
          if(totals[kind].booked+totals[kind].scheduled!==booked[kind])valid=false;
        }
      }
      const i=valid?totals.income:null,e=valid?totals.expense:null;
      const planKnown=valid?['released','draft','imported'].includes(model.plan_status):planRead&&(released||positions.length>0);
      const byKind=(kind,key)=>positions.filter(p=>p.kind===kind).reduce((n,p)=>n+Math.abs(Number(p[key]||0)),0);
      const incPlan=planKnown?(i?.plan??byKind('income','plan_cents')):null,expPlan=planKnown?(e?.plan??byKind('expense','plan_cents')):null;
      const closed=valid&&model.closed;
      const forecast=valid&&model.can_forecast&&released&&!closed;
      const bookedI=i?.booked??income,bookedE=e?.booked??expense;
      const pendingI=forecast?i.scheduled+i.remaining:null,pendingE=forecast?e.scheduled+e.remaining:null;
      const resultI=closed?bookedI:forecast?bookedI+pendingI:null,resultE=closed?bookedE:forecast?bookedE+pendingE:null;
      const risks=(this.liquidityReport?.accounts||[]).filter(a=>a.risk&&included(a.account_id??a.id)).length;
      const amount=(n,signed=false)=>n==null?'—':(signed&&n>0?'+':'')+this.money(n);
      const tone=(n,reverse=false)=>n==null||n===0?'':(reverse?n<0:n>0)?'positive':'negative';
      const go=(id,label)=>`<button type="button" data-ux-nav="${id}">${label} ›</button>`;
      const row=(label,a,b,style='',delta=false)=>{
        const net=a==null||b==null?null:a-b;
        return `<tr class="${style}"><th scope="row">${label}</th><td class="${delta?tone(a):''}">${amount(a,delta)}</td><td class="${delta?tone(b,true):''}">${amount(b,delta)}</td><td class="${style==='ft-month-result'||delta||style==='ft-month-booked'?tone(net):''}">${amount(net,true)}</td></tr>`;
      };
      const comparable=resultI!=null&&incPlan!=null&&expPlan!=null;
      const status=closed?'Monat abgeschlossen':valid?model.plan_status==='released'?'Plan freigegeben':planKnown?'Plan nicht freigegeben':'Kein Monatsplan':!this.monthListReady?'Planstatus nicht verfügbar':released?'Plan freigegeben':planKnown?'Plan nicht freigegeben':'Kein Monatsplan';
      const futureRecorded=valid&&(i.scheduled>0||e.scheduled>0);
      const skipped=valid&&(i.skipped>0||e.skipped>0);
      const missing=valid?(i.unassigned>0||e.unassigned>0):false;
      const pastOpen=valid&&!closed&&this.month<model.as_of.slice(0,7);
      const pendingNote=forecast?'Noch anstehend = vordatierte Buchungen + ungedeckte Planreste. Entfallene Positionen werden nicht erwartet.':closed?'Abgeschlossen: Die Bilanz zeigt die erfassten Geldbewegungen, nicht die Kontostandsänderung.':pastOpen?'Vergangener, nicht abgeschlossener Monat: keine Monatsendprognose.':valid&&model.plan_status!=='released'?'Prognose erst nach Planfreigabe.':'Prognosedaten nicht verfügbar oder abweichender Datenstand – bitte aktualisieren.';
      return `<section class="panel"><div class="top"><h2>Kontostand${state?.accounts.size?' · Auswahl':''}</h2>${go('balances','Konten')}</div><div class="ft-balance-total">${this.money(sum)}</div><p class="muted">${data.balance_future?'Berechnet aus vorhandenen Buchungen, kein Plan-Forecast':'Kontostand aus Buchungen und bestätigten Abschlussbeständen'} · ${this.esc(window.FTDisplayDate(data.balance_cutoff_label||this.month))}${state?.categories.size?' · Kontostände berücksichtigen alle Kategorien.':''}</p></section>
      <section class="panel ft-month-overview"><div class="top"><h2>Monatsbilanz${filtered?' · Auswahl':''}</h2><span class="ft-month-plan-status">${status}</span></div>
        <table class="ft-month-flow" lang="de" aria-label="Monatsbilanz Einnahmen, Ausgaben und Saldo"><thead><tr><th scope="col"></th><th scope="col">Einnahmen</th><th scope="col">Ausgaben</th><th scope="col">Saldo</th></tr></thead><tbody>
        ${row('Monatsplan',incPlan,expPlan)}
        ${row(closed?'Monatsergebnis':valid?'Bisher gebucht':'Erfasst im Monat',bookedI,bookedE,closed?'ft-month-result':'ft-month-booked')}
        ${!closed&&!pastOpen?row('Noch anstehend',pendingI,pendingE):''}
        ${!closed&&futureRecorded?row(forecast?'Davon vordatiert':'Bereits vordatiert',i.scheduled,e.scheduled,'ft-month-detail'):''}
        ${forecast&&futureRecorded?row('Davon Planreste',i.remaining,e.remaining,'ft-month-detail'):''}
        ${pastOpen&&model.plan_status==='released'?row('Offene Planreste',i.remaining,e.remaining,'ft-month-detail'):''}
        ${!closed?row('Monatsendprognose',resultI,resultE,'ft-month-result'):''}
        ${row('Abweichung zum Plan',comparable?resultI-incPlan:null,comparable?resultE-expPlan:null,'ft-month-delta',true)}
        </tbody></table>
        <p class="muted">${pendingNote} Saldo = Einnahmen − Ausgaben, ohne interne Umbuchungen.</p>
        ${skipped&&model.plan_status==='released'? `<p class="muted">Entfallener Plan: Einnahmen ${this.money(i.skipped)} · Ausgaben ${this.money(e.skipped)}.</p>`:''}
        <div class="ft-month-work"><h3>Planzuordnung${filtered?' · Auswahl':''}</h3>${valid?`<div class="ft-month-assignment"><span>Ohne Planzuordnung</span><span>Einnahmen <strong>${this.money(i.unassigned)}</strong></span><span>Ausgaben <strong>${this.money(e.unassigned)}</strong></span></div>`:''}<span>${missing&&forecast?'Ohne Zuordnung heißt nicht außerplanmäßig: bereits erfasste Zahlungen können noch als Planrest erscheinen. Bitte Zuordnungen prüfen.':'Ohne Zuordnung heißt nicht automatisch außerplanmäßig.'}</span><span>${unassigned==null?'Zuordnungen nicht verfügbar':unassigned+' Buchungen nicht vollständig zugeordnet (inkl. Umbuchungen)'}</span><span>${released?(open==null?'Vorschläge nicht verfügbar':open+' Planvorschläge offen'):'Vorschläge erst nach Planfreigabe'}</span></div>
        <div class="ft-month-actions">${go('bookings','Buchungen')}${go('overview','Budgets')}${go('proposals','Vorschläge')}${go('planning','Planung')}</div></section>
      <section class="panel"><h2>Ausblick und Abschluss</h2>${risks?`<p class="ft-liquidity-warning">${risks} Konten mit erwarteter Unterdeckung · ${go('balances','Konten prüfen')}</p>`:''}<p class="muted">${(data.closings||[]).filter(a=>included(a.account_id)).length} Konten mit erfasstem Abschlussbestand</p><div class="top">${go('analysis','Entwicklung und Prognose')}${go('closing','Jahresplanung / Monatsabschluss')}</div></section>`;
    }
    openBalanceBookings(a){
      this.historyAccount=a.id;this.historyOwner=this.owner(a);this.tab='changes';
      this.dispatchEvent(new CustomEvent('ft-ledger-subview',{bubbles:true,composed:true,detail:{tab:'changes'}}));this.refresh();
    }
    closingInputCents(value){
      let raw=String(value).trim().replace(/\s/g,'');
      if(/^-?\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(raw))raw=raw.replace(/\./g,'');
      return this.cents(raw);
    }
    async openBalanceAction(a){
      if(this._balanceActionBusy||!a)return;
      const month=this.month, snapshot=this.data, seq=this._ledgerRefreshSeq;
      const current=()=>this.month===month&&this.tab==='balances'&&seq===this._ledgerRefreshSeq;
      const confirmed=(snapshot?.closings||[]).some(r=>String(r.account_id)===String(a.id));
      if(!a.active||confirmed||month>new Date().toLocaleDateString('sv-SE').slice(0,7)){this.openBalanceBookings(a);return;}
      this._balanceActionBusy=true;
      try{
        const [year,num]=month.split('-').map(Number);
        const dateLabel=new Date(year,num,0,12).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'});
        const label=[this.owner(a),this.bank(a),this.accountLabel(a)].filter(Boolean).join(' · ');
        const choice=await window.FTDialog.choose('Möchtest du den Kontostand zum Monatsende erfassen?',[{id:'yes',name:'Ja – Kontostand erfassen'},{id:'no',name:'Nein – Buchungen anzeigen'}],null,{message:label+'\nStichtag: '+dateLabel});
        if(!current()||choice==null)return;
        if(choice==='no'){this.openBalanceBookings(a);return;}
        if(choice!=='yes')return;
        // The overview carries a lightweight draft snapshot. Check against it atomically at save.
        if(!Array.isArray(snapshot?.closing_drafts))throw Error('Abgleichsdaten fehlen. Bitte HA neu starten und Ansicht neu laden.');
        const old=snapshot.closing_drafts.find(r=>String(r.account_id)===String(a.id))?.actual_cents??null;
        let input=old==null?'':(old/100).toFixed(2).replace('.',',');
        while(current()){
          const entered=await window.FTDialog.prompt('Kontostand zum '+dateLabel,label+'\nTatsächlicher Saldo laut Kontoauszug in Euro. Der Wert wird für den Kontenabgleich gespeichert; kein automatischer Monatsabschluss.',{value:input,inputMode:'decimal',confirmText:'Speichern'});
          if(entered==null||!current())return;
          input=entered;
          let cents;
          try{cents=this.closingInputCents(entered);if(!Number.isSafeInteger(cents))throw Error('Betrag liegt außerhalb des gültigen Bereichs');}
          catch(error){await window.FTDialog.alert('Ungültiger Kontostand',error.message||String(error));continue;}
          await this.api('save_closing_draft',{month,account_id:a.id,actual_cents:cents,expected_actual_cents:old});
          if(current()){
            await this.refresh(true);
            if(this.month===month&&this.tab==='balances'&&!(this.data?.closing_drafts||[]).some(r=>String(r.account_id)===String(a.id)&&r.actual_cents===cents)){
              this.message='Kontostand gespeichert. Bitte Ansicht aktualisieren, um den gespeicherten Wert zu sehen.';this.render();
            }
          }
          return;
        }
      }catch(error){if(current())await window.FTDialog.alert('Kontostand nicht gespeichert',error.message||String(error));}
      finally{this._balanceActionBusy=false;}
    }
    renderBalances(data){
      const accounts=this.rankAccounts((data.accounts||[]).filter(a=>window.FTFilters?.matches(this,{account_id:a.id},false)!==false&&a.opening_date<=(data.balance_cutoff||this.month+'-31')));
      const sum=(list,key)=>list.reduce((n,a)=>n+Number(a[key]||0),0);
      const end='month_end_cents',start='month_start_cents';
      const delta=list=>sum(list,end)-sum(list,start);
      const change=n=>`<span class="${n<0?'negative':n>0?'positive':''}">${n>0?'+':''}${this.money(n)}</span>`;
      this.balanceGroupsOpen ||= {};
      const currentMonth=new Date().toLocaleDateString('sv-SE').slice(0,7);
      const report=this.month===currentMonth?this.liquidityReport:null;
      const risks=new Map((report?.accounts||[]).filter(r=>r.risk).map(r=>[String(r.account_id),{...r.first_breach,threshold_cents:r.threshold_cents}]).filter(([,day])=>day));
      const icon='<span class="ft-liquidity-icon" aria-label="Voraussichtliche Kontowarnung" title="Voraussichtliche Kontowarnung">!</span>';
      const totals=new Map();
      const today=report?.as_of||new Date().toLocaleDateString('sv-SE');
      for(const t of data.account_transactions||[]){
        if(!t.voided&&t.booked?.slice(0,7)===this.month&&t.booked<=today&&t.amount_cents>0&&['income','transfer'].includes(t.kind))
          totals.set(t.account_id,(totals.get(t.account_id)||0)+Number(t.amount_cents));
      }
      const monitored=a=>a.active&&this.accountMeta?.[a.id]?.inflow_enabled;
      const reached=a=>(totals.get(a.id)||0)>=this.accountMeta[a.id].inflow_goal;
      const past=this.month<today.slice(0,7),future=this.month>today.slice(0,7);
      // Calendar arithmetic in UTC avoids DST and locale-offset rounding. The
      // warning starts exactly seven calendar days before the last day.
      const [year,number,day]=today.split('-').map(Number);
      const daysRemaining=new Date(Date.UTC(year,number,0)).getUTCDate()-day;
      const due=!past&&!future&&daysRemaining>=0&&daysRemaining<=7;
      const needsWarning=a=>monitored(a)&&!reached(a)&&due;
      const missed=a=>monitored(a)&&!reached(a)&&past;
      const dayLabel=daysRemaining===0?'Heute Monatsende':daysRemaining===1?'Noch 1 Tag':'Noch '+daysRemaining+' Tage';
      const status=a=>{
        if(!monitored(a))return '';
        const goal=this.accountMeta[a.id].inflow_goal,got=totals.get(a.id)||0;
        const warning=needsWarning(a),failed=missed(a);
        const label=future?'Ausstehend':reached(a)?'✓ Erreicht':failed?'Verfehlt':warning?'! Achtung · '+dayLabel:'Offen';
        const tone=future?'':reached(a)?'positive':failed?'negative ft-inflow-missed':warning?'ft-inflow-warning':'';
        return `<small class="ft-inflow ${tone}">Mindestgeldeingang · ${label}<br>${future?'Ziel':this.money(got)+' von'} ${this.money(goal)}${!future&&!reached(a)?' · '+this.money(goal-got)+' fehlen':''}</small>`;
      };
      const confirmed=new Map((data.closings||[]).map(r=>[String(r.account_id),r.actual_cents]));
      const drafts=new Map((data.closing_drafts||[]).map(r=>[String(r.account_id),r.actual_cents]));
      const closingStatus=a=>confirmed.has(String(a.id))?`<small class="ft-closing-entry positive">Monatsende bestätigt · ${this.money(confirmed.get(String(a.id)))}</small>`:drafts.has(String(a.id))?`<small class="ft-closing-entry">Monatsende erfasst · ${this.money(drafts.get(String(a.id)))}</small>`:a.active&&!future?'<small class="ft-closing-entry">Monatsende: offen</small>':'';
      const groups=this.ownerNames(accounts).map(owner=>{


        const list=accounts.filter(a=>this.owner(a)===owner);if(!list.length)return '';
        const watched=list.filter(monitored);
        const open=!!this.balanceGroupsOpen[owner], ownerRisk=list.some(a=>risks.has(String(a.id)));
        const warningCount=watched.filter(needsWarning).length, missedCount=watched.filter(missed).length;
        return `<section class="owner"><button class="owner-toggle" type="button" data-balance-owner="${this.esc(owner)}" aria-expanded="${open}"><span>${this.esc(owner)} <small>(${list.length} Konten)</small> ${ownerRisk?icon:''}${watched.length?`<small class="ft-inflow ${warningCount?'ft-inflow-warning':missedCount?'ft-inflow-missed':''}">Mindestgeldeingang · ${watched.filter(reached).length}/${watched.length} erreicht${warningCount?`<br>! ${warningCount} ${warningCount===1?'Konto':'Konten'} offen · ${dayLabel}`:missedCount?`<br>! ${missedCount} ${missedCount===1?'Konto':'Konten'} verfehlt`:''}</small>`:''}</span><span class="owner-value"><strong>${this.money(sum(list,end))}</strong><span class="owner-symbol" aria-hidden="true">${open?'−':'+'}</span></span></button><div class="owner-content" ${open?'':'hidden'}>${list.map(a=>{
          const warning=risks.get(String(a.id));
          return `<button type="button" class="ft-balance-row" data-balance-account="${this.esc(a.id)}"><span><small>${this.esc(this.bank(a))}</small><strong>${this.isFavorite(a)?'★ ':''}${this.esc(this.accountLabel(a))} ${warning?icon:''}</strong>${status(a)}${closingStatus(a)}${warning?`<span class="ft-liquidity-warning">Am ${this.esc(window.FTDisplayDate(warning.date))} ${Number(warning.balance_cents)<0?'voraussichtlicher Minusstand':'voraussichtlich unter '+this.money(warning.threshold_cents)}: ${this.money(warning.balance_cents)}</span>`:''}</span><span class="ft-balance-tail"><span><strong>${this.money(a[end])}</strong><small>${change(Number(a[end])-Number(a[start]))}</small></span><span>›</span></span></button>`;
        }).join('')}</div></section>`;
      }).join('');
      return `<section class="panel"><div class="top"><h2>${window.FTFilters?.selection(this).accounts.size?'Kontostand · Auswahl':'Gesamtkontostand'}</h2><button type="button" data-ux-nav="annual">Monatsabschluss ›</button></div><div class="ft-balance-total">${this.money(sum(accounts,end))}</div><div class="ft-change-grid"><div><small>Monatsbeginn</small><strong>${this.money(sum(accounts,start))}</strong></div><div><small>Monatsveränderung</small><strong>${change(delta(accounts))}</strong></div></div><small class="muted">ⓘ ${data.balance_future?'Vorausblick · ':'Saldo · Stand '}${this.esc(window.FTDisplayDate(data.balance_cutoff_label||this.month))}. Einschließlich bestätigter Abschlussbestände.</small>${this.month===currentMonth&&this.liquidityError?`<p class="ft-liquidity-warning">${this.esc(this.liquidityError)}</p>`:''}${report&&(report.missing_plan_months?.length||report.unresolved?.length||report.accounts?.some(a=>a.undated?.length))?'<p class="ft-liquidity-warning">Kontovorschau möglicherweise unvollständig: offene Positionen oder Planungen sind nicht vollständig berücksichtigt.</p>':''}</section>${groups}`;
    }
    renderBookingChronicle(data){
      const groups=new Map();
      const rows=(data.transactions||[]).filter(t=>String(t.booked||'').startsWith(this.month+'-')&&(this.historyAccount||this.historyOwner||window.FTFilters?.matches(this,t)!==false)&&this.historyMatches([t.account_id,t.from_id,t.to_id])).slice().sort((a,b)=>String(b.booked).localeCompare(String(a.booked))||String(b.created||'').localeCompare(String(a.created||'')));
      for(const t of rows){if(!groups.has(t.booked))groups.set(t.booked,[]);groups.get(t.booked).push(t);}
      const card=t=>{
        const transfer=t.kind==='transfer', paired=transfer&&t.from_id&&t.to_id;
        const account=paired?`${this.transactionAccountLabel(t.from_id,t.from_name)} → ${this.transactionAccountLabel(t.to_id,t.to_name)}`:this.transactionAccountLabel(t.account_id,t.account_name);
        const category=t.category_name||(transfer?(paired?'Umbuchung':'Umbuchung · Einzelbuchung'):'Ohne Kategorie');
        return window.FTChronicle.card({title:this.esc(t.description||'Buchung'),actions:this.changeEditButton(t.id),cells:[
          {label:'Konto',value:this.esc(account)},
          {label:'Betrag',value:this.money(t.amount_cents),right:true,amountClass:window.FTChronicle.amountClass(t.kind,t.amount_cents)},
          {label:'Kategorie',value:this.esc(category)},
          {label:'Erfasst von',value:this.esc(t.creator_name||'Nicht erfasst'),right:true}
        ]});
      };
      const feed=[...groups].map(([day,items])=>{
        const key='chronicle:'+day,open=this.changeGroupsOpen.has(key);
        const label=new Date(day+'T00:00:00').toLocaleDateString('de-DE',{weekday:'long',day:'2-digit',month:'2-digit'});
        const cards=open?items.map(card).join(''):'';
        return `<section class="change-type-group"><button type="button" class="change-type-toggle" data-change-group="${this.esc(key)}" aria-expanded="${open}"><span><strong>${this.esc(label)}</strong><small>${items.length} ${items.length===1?'Buchung':'Buchungen'}</small></span><span class="change-type-symbol" aria-hidden="true">${open?'−':'+'}</span></button><div class="change-type-list" ${open?'':'hidden'}>${cards}</div></section>`;
      }).join('');
      const compact=this.chronicleView!=='cards';
      const list=rows.map(t=>{
        const expanded=String(this.chronicleDetail||'')===String(t.id);
        const transfer=t.kind==='transfer', paired=transfer&&t.from_id&&t.to_id;
        const account=paired?`${this.transactionAccountLabel(t.from_id,t.from_name)} → ${this.transactionAccountLabel(t.to_id,t.to_name)}`:this.transactionAccountLabel(t.account_id,t.account_name);
        const category=t.category_name||(transfer?'Umbuchung':'Ohne Kategorie');
        const label=t.description||'Buchung';
        return `<div class="ft-compact-item"><button type="button" class="ft-compact-row" data-chronicle-detail="${this.esc(t.id)}" aria-expanded="${expanded}" aria-label="${this.esc(label)} · ${this.esc(account)} · ${this.esc(category)} · ${this.esc(this.money(t.amount_cents))}: Details ${expanded?'einklappen':'aufklappen'}"><span class="ft-compact-date">${this.esc(window.FTDisplayDate(t.booked,true))}</span><span class="ft-compact-description" title="${this.esc(label)}">${this.esc(label)}</span><span class="ft-compact-account" title="${this.esc(account)}">${this.esc(account)}</span><span class="ft-compact-category" title="${this.esc(category)}">${this.esc(category)}</span><strong class="ft-compact-amount ${window.FTChronicle.amountClass(t.kind,t.amount_cents)}">${this.money(t.amount_cents)}</strong><span aria-hidden="true">${expanded?'−':'+'}</span></button>${expanded?`<div class="ft-compact-detail">${card(t)}</div>`:''}</div>`;
      }).join('');
      const picker=`<div class="ft-chronicle-switch" role="group" aria-label="Darstellung der Buchungschronik"><button type="button" data-chronicle-view="cards" aria-pressed="${!compact}">Kacheln</button><button type="button" data-chronicle-view="compact" aria-pressed="${compact}">Kompakt</button></div>`;
      return `<section class="panel change-workspace"><div class="ft-chronicle-heading"><div><h2>Buchungschronik</h2><p class="change-intro">Alle aktiven Buchungen nach Buchungsdatum, neueste zuerst.</p></div>${picker}</div>${(compact?list:feed)||'<div class="change-empty">Keine Buchungen für die aktuelle Auswahl.</div>'}</section>`;
    }
    money(cents){return (this._euros??=new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'})).format(Number(cents)/100);}
    expressionCents(value){
      const source=String(value??'').trim().replace(/\s/g,'').replace(/[0-9.,]+/g,token=>window.FTAmountText(token,true)||'!').replace(/:/g,'/');
      if(!source||source.length>160||!/^[0-9.+\-*/()]+$/.test(source))throw Error('Ungültige Berechnung');
      const tokens=source.match(/(?:\d+(?:\.\d*)?|\.\d+)|[()+\-*/]/g)||[];
      if(tokens.join('')!==source)throw Error('Ungültige Berechnung');
      let index=0;
      const primary=()=>{const t=tokens[index++];if(t==='+'||t==='-'){const v=primary();return t==='-'?-v:v;}if(t==='('){const v=add();if(tokens[index++]!==')')throw Error('Klammer fehlt');return v;}if(t&&/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(t))return Number(t);throw Error('Ungültige Berechnung');};
      const mul=()=>{let v=primary();while(tokens[index]==='*'||tokens[index]==='/'){const op=tokens[index++],b=primary();if(op==='/'&&b===0)throw Error('Division durch null');v=op==='*'?v*b:v/b;}return v;};
      const add=()=>{let v=mul();while(tokens[index]==='+'||tokens[index]==='-'){const op=tokens[index++],b=mul();v=op==='+'?v+b:v-b;}return v;};
      const result=add();if(index!==tokens.length||!Number.isFinite(result)||Math.abs(result)>1e9)throw Error('Ungültiges Ergebnis');const magnitude=Math.abs(result)*100;return Math.sign(result)*Math.round(magnitude+Number.EPSILON*magnitude);
    }
    cents(value){const s=window.FTAmountText(value);if(!/^-?\d+(\.\d{1,2})?$/.test(s))throw Error('Bitte einen gültigen Euro-Betrag eingeben');return Math.round(Number(s)*100);}
    esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
    options(items,selected){return items.filter(x=>!x.archived||x.id===selected).map(x=>`<option value="${this.esc(x.id)}" ${selected===x.id?'selected':''}>${this.esc(x.name)}</option>`).join('');}
    preference(key,value){try{if(value===undefined)return localStorage.getItem('ft14_'+key)||'';localStorage.setItem('ft14_'+key,String(value));}catch(e){return '';}}
    owner(a){return this.accountMeta[a.id]?.owner||'Nicht zugeordnet';}
    ownerNames(accounts=[]){const stored=(this.accountOwners||[]).map(o=>o.name).filter(Boolean),used=(accounts||[]).map(a=>this.owner(a)).filter(Boolean);return [...new Set([...stored,...used])].sort((a,b)=>a.localeCompare(b,'de',{sensitivity:'base'}));}
    accountTypes(){return ['Girokonto','Kreditkarte','PayPal','Guthabenkarte','Bargeld','Tagesgeld','Spardose','Depot-Verrechnung','Depot','Bausparen','Sonstiges'];}
    ledgerKind(type){if(type==='Bargeld')return 'cash';if(['Tagesgeld','Spardose','Depot-Verrechnung','Depot','Bausparen'].includes(type))return 'savings';return 'checking';}
    accountType(a){const custom=this.accountMeta[a.id]?.account_type;if(custom)return custom;const n=a.name;if(/depot(?!konto)|privatdepot/i.test(n))return 'Depot';if(/bausparkasse/i.test(n))return 'Bausparen';if(/tagesgeld/i.test(n))return 'Tagesgeld';if(/spardose/i.test(n))return 'Spardose';if(/barvermögen/i.test(n))return 'Bargeld';if(/visa/i.test(n))return 'Kreditkarte';if(/paypal/i.test(n))return 'PayPal';if(/guthabenkarte/i.test(n))return 'Guthabenkarte';if(/depotkonto/i.test(n))return 'Depot-Verrechnung';return 'Girokonto';}
    transactionAccountLabel(id,fallback){const account=(this.data?.accounts||[]).find(a=>String(a.id)===String(id));if(account){
        const label=this.accountLabel(account);
        const matches=this.data.accounts.filter(a=>this.accountLabel(a)===label);
        if(matches.length<2)return label;
        const context=a=>[this.accountMeta?.[a.id]?.owner,this.accountMeta?.[a.id]?.bank].filter(Boolean).join(' · ');
        const detail=context(account),same=matches.filter(a=>context(a)===detail);
        return [label,detail,same.length>1?account.name:''].filter(Boolean).join(' · ');
      }const custom=this.accountMeta?.[id]?.display_name;if(custom)return custom;return fallback||'Ohne Konto';}
    accountLabel(a){const custom=this.accountMeta[a.id]?.display_name;if(custom)return custom;let n=a.name.replace(/^Kontostand\s+/i,'').replace(/^Girokonto\s+/i,'').replace(/^Giro\s+/i,'').trim();n=n.replace(/^Barvermögen/i,'Bargeld').replace(/\s+Girokonto$/i,' Giro').replace(/\s+Tagesgeld$/i,' Tagesgeld');if(!n)return a.name;return n;}
    bank(a){return this.accountMeta[a.id]?.bank||"Ohne Bankangabe";}
    isFavorite(a){return this.accountMeta[a.id]?.favorite===1 || (this.accountMeta[a.id]?.favorite==null && this.preference('fav_'+a.id)==='1');}
    paymentAccount(a){return !['Depot','Bausparen','Depot-Verrechnung'].includes(this.accountType(a));}
    rankAccounts(accounts){const owners=this.ownerNames(accounts);const ix=a=>{const i=owners.indexOf(this.owner(a));return i<0?owners.length:i;};return [...accounts].sort((a,b)=>ix(a)-ix(b)||this.bank(a).localeCompare(this.bank(b),'de',{sensitivity:'base'})||this.accountLabel(a).localeCompare(this.accountLabel(b),'de',{sensitivity:'base'}));}
    accountOption(a,selected){return `<option value="${this.esc(a.id)}" ${selected===a.id?'selected':''}>${this.isFavorite(a)?'★ ':''}${this.esc(this.bank(a))} · ${this.esc(this.accountLabel(a))}</option>`;}
    accountChoices(accounts,selected){const sorted=this.rankAccounts(accounts);const owners=this.ownerNames(accounts);let html='<option value="">Konto auswählen</option>';for(const owner of owners){const arr=sorted.filter(a=>this.owner(a)===owner);if(arr.length)html+=`<optgroup label="${this.esc(owner)}">${arr.map(a=>this.accountOption(a,selected)).join('')}</optgroup>`;}return html;}
    accountPicker(field,accounts,selected){
      const a=accounts.find(x=>x.id===selected);
      return `<div class="account-picker"><select class="account-native" id="${field}" name="${field==='quick-target'||field==='transfer-edit-to'||field==='proposal-target'?'to_id':field==='transfer-edit-from'?'from_id':'account_id'}" ${field==='quick-target'?'disabled':'required'}>${this.accountChoices(accounts,selected)}</select><button type="button" class="account-trigger" data-account-open="${field}" aria-haspopup="dialog"><span><strong data-account-title="${field}">${a?this.esc(this.accountLabel(a)):'Konto auswählen'}</strong><small data-account-subtitle="${field}">${a?this.esc(this.owner(a)+' · '+this.bank(a)):'Tippen zum Auswählen'}</small></span><span class="account-chevron">⌄</span></button></div>`;
    }
    masterPicker(field,name,choices,selected,label){
      const values=(choices||[]).filter(Boolean),current=values.includes(selected)?selected:(values[0]||'');
      return `<div class="account-picker"><select class="account-native" id="${this.esc(field)}" name="${this.esc(name)}" required>${values.length?values.map(v=>`<option value="${this.esc(v)}" ${v===current?'selected':''}>${this.esc(v)}</option>`).join(''):'<option value="">Keine Auswahl vorhanden</option>'}</select><button type="button" class="account-trigger" data-master-picker="${this.esc(field)}" data-master-picker-label="${this.esc(label)}" aria-haspopup="dialog" ${values.length?'':'disabled'}><span><strong id="${this.esc(field)}-title">${this.esc(current||'Nicht verfügbar')}</strong><small>${this.esc(label)} auswählen</small></span><span class="account-chevron">⌄</span></button></div>`;
    }
    openMasterPicker(field,label){
      const select=this.shadowRoot.getElementById(field),modal=this.shadowRoot.getElementById('account-modal');if(!select||!modal||select.disabled)return;
      const choices=[...select.options].map(o=>({value:o.value,label:o.textContent})).filter(x=>x.value);
      modal.innerHTML=`<div class="account-modal-backdrop" data-account-close></div><div class="account-dialog" role="dialog" aria-modal="true" aria-label="${this.esc(label)} auswählen"><div class="account-dialog-head"><strong>${this.esc(label)} auswählen</strong><button type="button" data-account-close aria-label="Schließen">×</button></div><div class="account-dialog-list">${choices.map(c=>`<button type="button" class="account-picker-row ${select.value===c.value?'selected':''}" data-master-value="${this.esc(c.value)}"><span class="account-picker-info"><strong>${this.esc(c.label)}</strong></span><span class="account-picker-check">${select.value===c.value?'✓':''}</span></button>`).join('')}</div><div class="ft-harmonized-actions" style="padding:12px"><button type="button" data-account-close>Abbrechen</button></div></div>`;
      modal.hidden=false;const close=()=>{modal.hidden=true;modal.innerHTML='';};
      modal.querySelectorAll('[data-account-close]').forEach(b=>b.addEventListener('click',close));
      modal.querySelectorAll('[data-master-value]').forEach(b=>b.addEventListener('click',()=>{select.value=b.dataset.masterValue;select.dispatchEvent(new Event('change',{bubbles:true}));const title=this.shadowRoot.getElementById(field+'-title');if(title)title.textContent=select.selectedOptions[0]?.textContent||b.dataset.masterValue;close();}));
    }
    openAccountPicker(field,accounts){
      const select=this.shadowRoot.getElementById(field);if(!select)return;
      const modal=this.shadowRoot.getElementById('account-modal');if(!modal)return;
      const sorted=this.rankAccounts(accounts), fav=[];
      const owners=this.ownerNames(accounts);
      const groups=owners.map(name=>({name,items:sorted.filter(a=>this.owner(a)===name)})).filter(g=>g.items.length);
      const rows=groups.map(g=>`<section class="account-picker-group" ><h3>${this.esc(g.name)}</h3>${g.items.map(a=>`<button type="button" class="account-picker-row ${select.value===a.id?'selected':''}" data-account-id="${this.esc(a.id)}" ${fav.length&&!this.isFavorite(a)?'data-other-row hidden':''} data-search="${this.esc((g.name+' '+this.owner(a)+' '+this.accountLabel(a)+' '+this.accountType(a)+' '+this.bank(a)+' '+a.name).toLocaleLowerCase('de'))}"><span class="account-picker-info"><strong>${this.esc(this.owner(a)+' · '+this.bank(a)+' · '+this.accountLabel(a))}</strong><small>${this.esc(this.accountType(a))}${this.isFavorite(a)?' · ★ Favorit':''}</small></span><span class="account-picker-check">${select.value===a.id?'✓':' '}</span></button>`).join('')}</section>`).join('');
      modal.innerHTML=`<div class="account-modal-backdrop" data-account-close></div><div class="account-dialog" role="dialog" aria-modal="true" aria-label="Konto auswählen"><div class="account-dialog-head"><strong>Konto auswählen</strong><button type="button" data-account-close aria-label="Schließen">×</button></div><div class="account-dialog-search"><input type="search" placeholder="Konto oder Inhaber suchen …" aria-label="Konten durchsuchen"/></div><div class="account-dialog-list">${rows}${fav.length?`<button type="button" class="account-more" data-show-other>Weitere Konten anzeigen ▾</button>`:""}</div><div class="ft-harmonized-actions" style="padding:12px"><button type="button" data-account-close>Abbrechen</button></div></div>`;
      modal.hidden=false;modal.querySelectorAll('.account-picker-group').forEach(g=>g.hidden=![...g.querySelectorAll('.account-picker-row')].some(r=>!r.hidden));const search=modal.querySelector('input[type=search]');
      const close=()=>{modal.hidden=true;modal.innerHTML='';};
      modal.querySelector('[data-show-other]')?.addEventListener('click',e=>{const expanded=e.currentTarget.dataset.expanded==='1';e.currentTarget.dataset.expanded=expanded?'0':'1';e.currentTarget.textContent=expanded?'Weitere Konten anzeigen ▾':'Weitere Konten ausblenden ▴';modal.querySelectorAll('[data-other-row]').forEach(r=>r.hidden=expanded);modal.querySelectorAll('.account-picker-group').forEach(g=>g.hidden=![...g.querySelectorAll('.account-picker-row')].some(r=>!r.hidden));});
      modal.querySelectorAll('[data-account-close]').forEach(b=>b.addEventListener('click',close));
      modal.querySelectorAll('[data-account-id]').forEach(b=>b.addEventListener('click',()=>{select.value=b.dataset.accountId;select.dispatchEvent(new Event('change',{bubbles:true}));const a=accounts.find(x=>x.id===select.value);this.shadowRoot.querySelector(`[data-account-title="${field}"]`).textContent=this.accountLabel(a);this.shadowRoot.querySelector(`[data-account-subtitle="${field}"]`).textContent=this.owner(a)+' · '+this.bank(a);close();}));
      search.addEventListener('input',()=>{const q=search.value.trim().toLocaleLowerCase('de');modal.querySelectorAll('.account-picker-group').forEach(g=>{let count=0;g.querySelectorAll('.account-picker-row').forEach(r=>{const match=r.dataset.search.includes(q);r.hidden=!match||(!q&&r.hasAttribute('data-other-row')&&modal.querySelector('[data-show-other]')?.dataset.expanded!=='1');if(!r.hidden)count++;});g.hidden=!count;});});
      if(window.matchMedia?.('(pointer:fine)').matches)search.focus({preventScroll:true});
    }
    categoryPicker(categories,selected='',field='quick-category',kind=null){
      const c=categories.find(x=>x.id===selected);
      return `<div class="account-picker"><select class="account-native" id="${field}" data-category-kind="${kind||''}" name="category_id"><option value="">Kategorie wählen</option>${this.options(categories,selected)}</select><button type="button" class="account-trigger" id="${field}-trigger" data-category-open="${field}"><span><strong id="${field}-title">${c?this.esc(c.name):'Kategorie wählen'}</strong><small>${kind==='saving_transfer'?'Umbuchungskategorie':'Ausgabenkategorie oder Einnahmekategorie'}</small></span><span class="account-chevron">⌄</span></button></div>`;
    }
    openCategoryPicker(field='quick-category'){
      const select=this.shadowRoot.getElementById(field),modal=this.shadowRoot.getElementById('account-modal');
      if(!select||select.disabled||!modal)return;
      const rawKind=field==='proposal-category'?this.shadowRoot.getElementById('proposal-kind')?.value:field==='proposal-afterwork-category'?this.shadowRoot.getElementById('proposal-afterwork-kind')?.value:field==='edit-category'?this.shadowRoot.getElementById('edit-kind')?.value:this.shadowRoot.getElementById('quick-kind')?.value;const pickerKind=select.dataset.categoryKind||(rawKind==='transfer'?'saving_transfer':rawKind);const cats=(this.data?.categories||[]).filter(c=>c.kind===pickerKind&&(!c.archived||c.id===select.value)).sort((a,b)=>{const ranked=field==='quick-category'?(this._quickSuggestionData?.category_candidates||[]):[];const priority=id=>{const i=ranked.findIndex(r=>r.id===id);return i<0?999:i;};return priority(a.id)-priority(b.id)||a.name.localeCompare(b.name,'de');});
      const groups=new Map();for(const c of cats){const group=c.name.includes(' · ')?c.name.split(' · ')[0]:'Weitere Kategorien';if(!groups.has(group))groups.set(group,[]);groups.get(group).push(c);}
      const rows=[...groups].map(([group,items])=>`<section class="account-picker-group"><h3 class="category-group-title">${this.esc(group)}</h3>${items.map(c=>`<button type="button" class="account-picker-row ${select.value===c.id?'selected':''}" data-category-id="${this.esc(c.id)}" data-search="${this.esc(c.name.toLocaleLowerCase('de'))}"><span class="account-picker-info"><strong>${field==='quick-category'&&this._quickSuggestionData?.category_candidates?.some(r=>r.id===c.id)?'★ ':''}${this.esc(c.name.split(' · ').pop())}</strong></span><span class="account-picker-check">${select.value===c.id?'✓':''}</span></button>`).join('')}</section>`).join('');
      modal.innerHTML=`<div class="account-modal-backdrop" data-account-close></div><div class="account-dialog" role="dialog" aria-modal="true" aria-label="Kategorie auswählen"><div class="account-dialog-head"><strong>Kategorie auswählen</strong><button type="button" data-account-close aria-label="Schließen">×</button></div><div class="account-dialog-search"><input type="search" placeholder="Kategorie suchen …" aria-label="Kategorien durchsuchen"/></div><div class="account-dialog-list"><button type="button" class="account-picker-row" data-category-id=""><strong>Ohne Kategorie</strong></button>${rows}</div></div>`;
      modal.hidden=false;const close=()=>{modal.hidden=true;modal.innerHTML='';};
      modal.querySelectorAll('[data-account-close]').forEach(b=>b.addEventListener('click',close));
      modal.querySelectorAll('[data-category-id]').forEach(b=>b.addEventListener('click',()=>{select.value=b.dataset.categoryId;select.dataset.userChosen='1';select.dispatchEvent(new Event('change',{bubbles:true}));close();}));
      const search=modal.querySelector('input[type=search]');search.addEventListener('input',()=>{const q=search.value.toLocaleLowerCase('de').trim();modal.querySelectorAll('.account-picker-group').forEach(g=>{let count=0;g.querySelectorAll('[data-search]').forEach(r=>{r.hidden=!r.dataset.search.includes(q);if(!r.hidden)count++;});g.hidden=!count;});});if(window.matchMedia?.('(pointer:fine)').matches)search.focus({preventScroll:true});
    }
    bindQuickSuggestions(quick,categories,categorySelect){
      this._bookingSuggestionCleanup?.();
      const root=this.shadowRoot,k=quick.querySelector('#quick-kind'),desc=quick.querySelector('#quick-description'),cat=quick.querySelector('#quick-category'),acct=quick.querySelector('#quick-account'),target=quick.querySelector('#quick-target'),date=quick.querySelector('#quick-date');
      const planSelect=quick.querySelector('#quick-plan-position'),planHint=quick.querySelector('#quick-plan-hint'),categoryHint=quick.querySelector('#quick-category-hint');
      let positions=[],positionsMonth=null,planGeneration=0,sequence=0,timer=null,dead=false,applying=false,categoryManual=false,planManual=false,result=null;
      const context=()=>({description:desc.value.trim(),kind:k.value,booked:date.value,account_id:acct.value,to_account_id:k.value==='transfer'?target.value:'',category_id:categoryManual?cat.value:''});
      const categoryValue=id=>{
        if(categoryManual)return;
        applying=true;
        cat.value=[...cat.options].some(o=>o.value===id)?id:'';
        cat.dispatchEvent(new Event('change',{bubbles:true}));
        applying=false;
      };
      const renderChoices=()=>{
        const selected=planSelect.value,kind=k.value==='transfer'?'saving_transfer':k.value;
        const ranks=new Map((result?.plan_candidates||[]).map((p,i)=>[p.position_id,i]));
        const candidates=positions.filter(p=>p.kind===kind).slice().sort((a,b)=>(ranks.get(a.position_id)??999)-(ranks.get(b.position_id)??999)||a.name.localeCompare(b.name,'de'));
        planSelect.innerHTML='<option value="">Ohne Planbezug buchen</option>'+candidates.map(p=>`<option value="${this.esc(p.position_id)}">${ranks.has(p.position_id)?'★ ':''}${this.esc(p.name)} · offen ${this.money(p.remaining_cents)}</option>`).join('');
        planSelect.value=planManual&&candidates.some(p=>p.position_id===selected)?selected:!planManual&&result?.plan_position_id&&candidates.some(p=>p.position_id===result.plan_position_id)?result.plan_position_id:'';
        const chosen=candidates.find(p=>p.position_id===planSelect.value);
        root.querySelector('#quick-plan-title').textContent=chosen?chosen.name:'Ohne Planbezug buchen';
        root.querySelector('#quick-plan-subtitle').textContent=chosen?'Rest zum Plan: '+this.money(chosen.remaining_cents):'Planposition auswählen';
        if(planManual)planHint.textContent='Manuell gewählter Planbezug – die Auswahl bleibt erhalten.';
        else if(chosen)planHint.textContent=result?.plan_ambiguous?'Wahrscheinlichster Planbezug vorausgewählt. Weitere passende Möglichkeiten stehen in der Auswahl (★). Bitte prüfen.':result?.plan_source==='category_pattern'?'Vorschlag: Beschreibung → Kategorie → passendes Sammelbudget im Buchungsmonat. Bitte prüfen.':'Passender Planbezug im Buchungsmonat aus Beschreibung und bisherigen Zuordnungen. Bitte prüfen.';
        else if(result?.plan_candidates?.length)planHint.textContent=result.plan_released?'Mehrere oder nicht ausreichend eindeutige Treffer – Planposition auswählen (★).':'Planpositionen gefunden; automatische Vorauswahl erst im freigegebenen Monatsplan.';
        else planHint.textContent='Planbezug wird anhand der Beschreibung und monatsübergreifender Zuordnungen gesucht. Erkannte Kategorien werden passenden Sammelbudgets zugeordnet.';
      };
      const invalidate=()=>{
        result=null;this._quickSuggestionData=null;
        categoryValue('');renderChoices();
      };
      const schedule=()=>{
        const request=++sequence;clearTimeout(timer);invalidate();
        if(categoryHint)categoryHint.textContent=categoryManual?'Kategorie manuell gewählt – bleibt erhalten.':desc.value.trim()?'Monatsübergreifende Vorschläge werden geprüft …':'Beschreibung eingeben – Kategorie und Planbezug werden vorgeschlagen.';
        if(!desc.value.trim())return;
        const snapshot=context(),key=JSON.stringify(snapshot);
        timer=setTimeout(async()=>{
          try{
            const response=await this._hass.callWS({type:'finance_tracker/booking_suggestions',data:snapshot});
            if(dead||request!==sequence||!quick.isConnected||key!==JSON.stringify(context()))return;
            result=response;this._quickSuggestionData=response;
            categoryValue(response.category_id||'');renderChoices();
            if(categoryHint)categoryHint.textContent=categoryManual?'Kategorie manuell gewählt – bleibt erhalten.':response.category_id&&response.category_ambiguous?'Wahrscheinlichste Kategorie vorausgewählt. Alternativen stehen in der Auswahl (★). Bitte prüfen.':response.category_id?'Kategorie vorgeschlagen aus '+(response.category_candidates?.[0]?.source==='current_plan'?'passender Planposition.':'bisherigen Buchungen, einschließlich früherer Monate.'):(response.category_candidates?.length?'Mehrere oder nicht ausreichend eindeutige Kategorien – bitte auswählen (★).':'Keine ausreichend passende Kategorie gefunden.');
          }catch(error){
            if(dead||request!==sequence||!quick.isConnected||key!==JSON.stringify(context()))return;
            result=null;this._quickSuggestionData=null;categoryValue('');renderChoices();
            const detail=String(error.message||error);const restart=/unknown.command|unbekannter.*befehl|not.found/i.test(detail);
            const unavailable='Vorschläge derzeit nicht verfügbar. '+(restart?'Nach dem Update Home Assistant vollständig neu starten. ':detail+' · ')+'Manuelle Auswahl bleibt möglich.';
            if(categoryHint)categoryHint.textContent=unavailable;
            if(!planManual)planHint.textContent=unavailable;
            console.warn('Finance Tracker: Buchungsvorschläge nicht verfügbar',error);
          }
        },300);
      };
      const compatibleManual=()=>{
        const p=positions.find(p=>p.position_id===planSelect.value);
        if(p&&((p.account_id&&p.account_id!==acct.value)||(k.value==='transfer'&&p.to_account_id&&p.to_account_id!==target.value))){planManual=false;planSelect.value='';}
      };
      const loadQuickPlan=async()=>{
        const month=date.value.slice(0,7);
        if(month===positionsMonth){schedule();return;}
        const generation=++planGeneration;positionsMonth=month;positions=[];planManual=false;planSelect.value='';
        ++sequence;clearTimeout(timer);invalidate();planHint.textContent='Planpositionen werden geladen …';
        try{
          const periods=month===this.month?{released_plan_months:this.monthListReady?this.availablePlanMonths:[]}:await window.FTReadPlanning(this._hass,month,'periods');
          if(dead||generation!==planGeneration||!quick.isConnected)return;
          if(!periods?.released_plan_months?.includes(month)){schedule();planHint.textContent='Kein freigegebener Plan; Buchung ohne Planbezug möglich.';return;}
          const data=month===this.month&&this.planActual?this.planActual:await this._hass.callWS({type:'finance_tracker/plan_actual',op:'list',data:{month}});
          if(dead||generation!==planGeneration||!quick.isConnected)return;
          positions=data?.positions||[];schedule();
        }catch(error){
          if(dead||generation!==planGeneration||!quick.isConnected)return;
          schedule();planHint.textContent='Planpositionen nicht verfügbar: '+(error.message||String(error));
        }
      };
      planSelect.addEventListener('change',()=>{planManual=true;renderChoices();});
      cat.addEventListener('change',e=>{
        if(applying)return;
        if(e.isTrusted||cat.dataset.userChosen==='1')categoryManual=true;
        schedule();
      });
      desc.addEventListener('input',schedule);
      for(const field of [acct,target])field.addEventListener('change',()=>{compatibleManual();schedule();});
      date.addEventListener('change',loadQuickPlan);
      const sync=()=>{
        categoryManual=false;delete cat.dataset.userChosen;planManual=false;planSelect.value='';
        const transfer=k.value==='transfer';cat.disabled=false;target.disabled=!transfer;
        root.querySelector('#quick-category-trigger small').textContent=transfer?'Umbuchungskategorie':'Ausgabenkategorie oder Einnahmekategorie';root.querySelector('#quick-to-label').hidden=!transfer;
        root.querySelector('#quick-from-label .account-field-label').textContent=transfer?'Von Konto':'Zahlungskonto';
        root.querySelector('#quick-save').textContent=transfer?'⇄ Umbuchung buchen':k.value==='income'?'+ Einnahme buchen':'✓ Ausgabe buchen';
        cat.innerHTML='<option value="">Kategorie wählen</option>'+categorySelect(transfer?'saving_transfer':k.value);
        schedule();
      };
      root.querySelectorAll('[data-quick-kind]').forEach(b=>b.addEventListener('click',()=>{
        if(k.value===b.dataset.quickKind)return;
        k.value=b.dataset.quickKind;root.querySelectorAll('[data-quick-kind]').forEach(x=>x.classList.toggle('active',x===b));sync();loadQuickPlan();
      }));
      this._bookingSuggestionCleanup=()=>{dead=true;++sequence;++planGeneration;clearTimeout(timer);this._quickSuggestionData=null;};
      loadQuickPlan();
      return {loadQuickPlan,reset(){categoryManual=false;delete cat.dataset.userChosen;planManual=false;},
        choosePlan:id=>{planSelect.value=id;planManual=true;categoryManual=Boolean(cat.value);++sequence;clearTimeout(timer);renderChoices();}};
    }

    async saveAccountMeta(a,changes){
      const prev=this.accountMeta[a.id]||{};
      const data={account_id:a.id,display_name:changes.display_name??prev.display_name??'',owner:changes.owner??prev.owner??this.owner(a),account_type:changes.account_type??prev.account_type??this.accountType(a),bank:changes.bank??prev.bank??'',favorite:changes.favorite??this.isFavorite(a),tolerance_cents:changes.tolerance_cents??prev.tolerance_cents??0,automatic_debit:changes.automatic_debit??Boolean(prev.automatic_debit)};
      if('inflow_enabled' in changes){
        for(const k of ['inflow_enabled','inflow_goal','inflow_days','inflow_final'])data[k]=changes[k];
      }
      if('monitor_enabled' in changes){data.monitor_enabled=changes.monitor_enabled;data.monitor_threshold_cents=changes.monitor_threshold_cents;}
      await this._hass.callWS({type:'finance_tracker/account_meta',op:'save',data});
      this.accountMeta[a.id]={...prev,...data,favorite:data.favorite?1:0};this.render();
    }
    async submit(event,op,convert){event.preventDefault();const btn=event.target.querySelector('button[type=submit]');if(btn.disabled)return;btn.disabled=true;try{const data=Object.fromEntries(new FormData(event.target));if(event.target.dataset.expected)data.expected=JSON.parse(event.target.dataset.expected);if(convert)convert(data);if((op==='edit_transaction'||op==='edit_transfer')&&event.target.querySelector('[data-allocation-editor]')){data.allocations=[...event.target.querySelectorAll('[data-allocation-id]')].map(i=>({id:i.dataset.allocationId,previous_cents:Number(i.dataset.previous),amount_cents:this.expressionCents(i.value)}));if(data.allocations.some(x=>x.amount_cents<0)||data.allocations.reduce((n,x)=>n+x.amount_cents,0)>data.amount_cents)throw Error('Zuordnungssumme darf den Buchungsbetrag nicht überschreiten.');if(data.new_plan_position){const rest=data.amount_cents-data.allocations.reduce((n,x)=>n+x.amount_cents,0);data.new_plan_amount_cents=data.new_plan_amount?.trim()?this.expressionCents(data.new_plan_amount):rest;if(data.new_plan_amount_cents<=0||data.new_plan_amount_cents>rest)throw Error('Zuordnungsbetrag muss positiv sein und darf den freien Restbetrag nicht überschreiten.');}delete data.new_plan_amount;}await this.api(op,data);this.message='Gespeichert';this.editId=null;this.proposalAfterwork=null;await this.refresh(op==='edit_transaction'||op==='edit_transfer');}catch(e){this.message=e.message||String(e);if(op==='edit_transaction'||op==='edit_transfer')await window.FTDialog.alert('Buchung',this.message);else this.render();}finally{btn.disabled=false;}}

    monthChoices(){const current=this.month||new Date().toLocaleDateString('sv-SE').slice(0,7);const years=[Number(current.slice(0,4))-1,Number(current.slice(0,4)),Number(current.slice(0,4))+1];return [...new Set([...years.flatMap(y=>Array.from({length:12},(_,i)=>`${y}-${String(i+1).padStart(2,'0')}`)),...(this.availablePlanMonths||[])])].sort();}
    label(m){const [y,n]=String(m).split('-');return (this._monthLabel??=new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric'})).format(new Date(+y,+n-1,1));}
    monthPickerMarkup(){return `<div class="ft-month-picker"><button type="button" id="month-open" class="ft-month-trigger" aria-haspopup="dialog" aria-label="Monat auswählen">${this.esc(this.label(this.month))} <span aria-hidden="true">⌄</span></button></div><div id="ft-month-overlay" class="ft-month-overlay" hidden></div>`;}
   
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
    planBookingActions(id,description){
      const tx=this.changeEditableTransaction(id),esc=x=>this.esc(x);
      return !tx?'<small class="ft22-line-locked">Gesperrt</small>':`<span class="ft22-line-actions"><button type="button" class="booking-pencil ft-pencil" data-ft22-edit-booking="${esc(tx.id)}" title="Buchung bearbeiten" aria-label="${esc(description)} bearbeiten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-.8L19.2 8a2.1 2.1 0 0 0-3-3L5 16.2 4 20ZM14.5 6.7l2.8 2.8"/></svg></button><button type="button" class="ft-trash" data-ft22-void-booking="${esc(tx.id)}" title="Buchung stornieren" aria-label="${esc(description)} stornieren"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></svg></button></span>`;
    }
    renderPlanWorkspace(){
      const model=this.planActual;
      if(!model)return `<section class="panel" role="alert"><strong>Plan-Ist-Daten konnten nicht geladen werden.</strong><p>${this.esc(this.planActualError||'Die Anfrage wurde noch nicht erfolgreich abgeschlossen.')}</p><p>Die vorhandenen Buchungen bleiben unverändert.</p></section>`;
      const esc=x=>this.esc(x),money=x=>this.money(x);
      this.planWorkspaceOpen??=new Set();
      const selected=x=>window.FTFilters?.matches(this,x)!==false;
      const positions=(model.positions||[]).filter(selected),transactions=(model.transactions||[]).filter(selected);
      const released=this.monthListReady&&(this.availablePlanMonths||[]).includes(this.month);
      const labels=[['expense','Ausgaben'],['saving_transfer','Umbuchungen / Sparen'],['income','Einnahmen']];
      const card=p=>{
        const opened=this.planWorkspaceOpen.has(p.position_id);
        const planned=Math.abs(Number(p.plan_cents)||0),realized=Math.abs(Number(p.actual_cents)||0);
        const state=window.FTPlanActualState(p.kind,planned,realized);
        const pct=planned>0?Math.round(realized/planned*100):0;
        const barClass=state.tone==='good'?'ft22-track-income-over':'';
        const links=p.links||[];
        const linked=links.map(l=>{
          const actions=this.planBookingActions(l.transaction_id,l.description);
          return `<div class="ft22-line"><span class="ft22-line-info"><strong>${esc(l.description)}</strong><small>${esc(window.FTDisplayDate(l.booked,true))} · ${esc(this.transactionAccountLabel(l.account_id))}</small></span><span class="ft22-line-right"><strong>${money(l.amount_cents)}</strong>${actions}</span></div>`;
        }).join('');
        return `<fieldset class="ft22-position"><legend class="ft22-position-title"><button type="button" class="ft22-title-button" data-ft22-toggle="${esc(p.position_id)}" aria-expanded="${opened}" aria-label="${esc(p.name)} ${opened?'einklappen':'aufklappen'}">${esc(p.name)}</button></legend><button type="button" class="ft22-position-head" data-ft22-toggle="${esc(p.position_id)}" aria-expanded="${opened}" aria-label="${esc(p.name)} ${opened?'einklappen':'aufklappen'}"><span class="ft22-position-status"><small>${links.length} ${links.length===1?'Zuordnung':'Zuordnungen'}</small><small>${planned>0?pct+' % des Plans':'Kein Planwert'}</small></span><span class="ft22-position-sums"><span class="ft22-amount-line"><small>Zugeordnet</small><strong>${money(p.actual_cents)}</strong></span><span class="ft22-amount-line"><small>Plan</small><strong>${money(p.plan_cents)}</strong></span><small class="ft22-remaining ft-plan-status" data-ft-plan-tone="${state.tone}">${planned===0&&realized===0?'—':state.tone==='warn'?money(realized)+' ungeplant':p.remaining_cents===0&&planned>0?'Plan erfüllt':p.remaining_cents>=0?money(p.remaining_cents)+' Rest zum Plan':money(-p.remaining_cents)+' über Plan'}</small></span><span class="ft22-expand-indicator" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(${opened?0:180}deg)"><path d="m5 14.5 7-7 7 7"/></svg></span></button><div class="ft22-track ${barClass}" data-ft-plan-tone="${state.tone}" title="${state.label}"><span style="width:${state.width}%"></span></div>${opened?`<div class="ft22-details">${linked||'<p class="muted">Noch keine Buchung zugeordnet.</p>'}<div class="ft22-detail-actions" ${released?'':'hidden'}><button type="button" class="primary" data-ft22-book-plan="${esc(p.position_id)}">⇢ Aus Plan buchen</button><button type="button" data-ft22-create="${esc(p.position_id)}">＋ Buchung hinzufügen</button></div></div>`:''}</fieldset>`;
      };
      const sections=labels.map(([kind,label])=>{const items=positions.filter(p=>p.kind===kind),plan=items.reduce((a,p)=>a+p.plan_cents,0),actual=items.reduce((a,p)=>a+p.actual_cents,0);return `<section class="ft22-section"><h3>${label} <small>${money(actual)} / ${money(plan)}</small></h3>${items.map(card).join('')||'<p class="muted">Keine Planpositionen vorhanden.</p>'}</section>`;}).join('');
      const unassigned=transactions.filter(t=>t.unallocated_cents>0);
      const unassignedKind=t=>t.kind==='transfer'?'Umbuchung':t.kind==='income'?'Einnahme':'Ausgabe';
      const unassignedCategory=t=>t.category_name||(t.kind==='transfer'?'Kontenbewegung':'Ohne Kategorie');
      const orphan=unassigned.map(t=>`<div class="ft22-line"><span class="ft22-line-info"><strong>${esc(t.description)}</strong><small>${esc(unassignedKind(t))} · ${esc(unassignedCategory(t))}</small><small>${esc(window.FTDisplayDate(t.booked,true))} · ${esc(this.transactionAccountLabel(t.account_id))}</small></span><span class="ft22-line-right"><strong>${money(t.unallocated_cents)}</strong>${this.planBookingActions(t.id,t.description)}</span></div>`).join('');
      return `<div class="ft22-workspace"><div class="ft22-workspace-title"><strong>Budgets und Zuordnungen</strong><button type="button" data-ux-nav="actual">Zuordnungen prüfen</button></div><p class="muted">Zugeordnet sind nur Buchungsbeträge mit Planbezug. Der Rest zum Plan ist keine fällige Zahlung. ${released?'':'Kein freigegebener Plan – Planbuchungen sind nicht verfügbar.'}</p>${sections}<section class="ft22-section"><h3>Ohne oder mit teilweiser Zuordnung <small>${unassigned.length} ${unassigned.length===1?'Buchung':'Buchungen'}</small></h3>${orphan||'<p class="muted">Alle Buchungen sind vollständig zugeordnet.</p>'}</section></div>`;
    }
    render(){this._bookingSuggestionCleanup?.();
      const d=this.data;const accounts=d?.accounts.filter(x=>x.active)??[];const categories=d?.categories??[];
      const today=new Date().toLocaleDateString('sv-SE');
      // Stufe 2.2: Buchungsmonat ist maßgeblich; Datum bleibt optional korrigierbar.
      const defaultBookingDate=(month)=>{const current=today.slice(0,7);if(month===current)return today;if(month<current){const [year,mon]=month.split('-').map(Number);return new Date(Date.UTC(year,mon,0)).toISOString().slice(0,10);}return month+'-01';};
      const categorySelect=(kind)=>this.options(categories.filter(x=>x.kind===kind));
      const locked = new Set(d?.locked_accounts??[]);
      const editable = t => !locked.has(t.account_id) && (t.kind!=='transfer'||(!locked.has(t.from_id)&&!locked.has(t.to_id)));
      const editTx=this.changeEditableTransaction(this.editId);
      const bookingModal=editTx&&editable(editTx)?`<div class="proposal-afterwork-modal booking-edit-modal"><div class="proposal-afterwork-backdrop" data-close-booking-edit></div><section id="booking-edit-dialog" class="proposal-afterwork-dialog" role="dialog" aria-modal="true" aria-label="Buchung bearbeiten"><button type="button" data-close-booking-edit aria-label="Schließen">×</button>${this.bookingEditorMarkup(editTx,accounts,categories)}</section></div>`:'';
      const stage22Style=`<style>
.ft22-main-create{min-height:44px!important;padding:10px 16px!important;font-weight:700!important;border-radius:11px!important;white-space:nowrap}
@media(max-width:480px){.ft22-main-create{min-height:46px!important;padding:10px 12px!important}}

/* Phase F: Buchungsdialog bleibt im Sichtbereich; kein Scrollsprung zur Schnellbuchung. */
.quick-create.ft22-quick-modal{position:fixed!important;inset:4dvh max(8px,calc((100vw - 620px)/2))!important;z-index:99980!important;display:flex!important;flex-direction:column!important;overflow:hidden!important;max-height:92dvh!important;margin:0!important;padding:16px!important;border-radius:16px!important;background:var(--card-background-color,#192637)!important;border:1px solid var(--divider-color,#415266)!important;box-shadow:0 16px 70px #000b!important}
.quick-panel:has(.ft22-quick-modal)::before{content:"";position:fixed;inset:0;z-index:99970;background:rgba(2,8,20,.72)}
.ft22-quick-modal .ft22-quick-backdrop{display:none}
.ft22-quick-modal #quick-book{overflow-y:auto!important;overscroll-behavior:contain;min-height:0;padding:2px 3px 8px;display:block}
.ft22-quick-modal .ft22-quick-footer{flex:none;position:static!important;margin-top:0!important}
@media (orientation:landscape) and (max-height:520px){
 .quick-panel .quick-create.ft22-quick-modal{inset:5px max(8px,calc((100vw - 680px)/2))!important;padding:9px 14px!important;gap:4px!important}
 .ft22-quick-modal .top,.ft22-quick-modal h2,.ft22-quick-modal .quick-tabs{margin:0!important}
 .ft22-quick-modal .ft22-quick-footer{padding-block:3px!important}
 .quick-panel .ft22-quick-footer #quick-save{min-height:38px!important}
}
.ft22-quick-modal .top{flex-shrink:0}
#booking-edit-dialog>[data-close-booking-edit]{float:right;margin:0 0 10px 12px;padding:0;width:40px;height:40px}
#booking-edit-dialog>h2{display:flex;align-items:center;min-height:40px;margin:0}
#booking-edit-dialog>p{margin:8px 0 14px;clear:both;color:var(--ft-card-muted)}
#booking-edit-dialog>form{clear:both}
/* Auswahl-Dialog erhält während der Auswahl den Vordergrund. */
/* I.2: the full-screen booking scrim must never intercept picker interactions. */
.wrap:has(#account-modal:not([hidden])) .quick-panel:has(.ft22-quick-modal)::before{display:none!important;pointer-events:none!important}
#account-modal:not([hidden]){z-index:100100!important;pointer-events:auto!important;visibility:visible!important}
#account-modal[hidden]{display:none!important}
.wrap:has(#account-modal:not([hidden])) .ft22-quick-modal{visibility:hidden!important}
.wrap:has(#account-modal:not([hidden])) .ft22-quick-modal .ft22-quick-backdrop{visibility:hidden!important}

      .ft22-workspace{display:grid;gap:12px;margin-top:12px}.ft22-workspace-title{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.ft22-section{display:grid;gap:8px}.ft22-section h3{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:16px;margin:10px 0 2px}.ft22-section h3 small{font-size:12px;color:var(--secondary-text-color,#aab3c2)}.ft22-position{border:1px solid var(--divider-color,#394657);border-radius:12px;padding:10px;min-width:0}.ft22-position-head{display:grid;grid-template-columns:minmax(0,1fr) auto 34px;align-items:center;gap:8px;width:100%;border:0;background:transparent;color:inherit;text-align:left;padding:0;min-height:43px}.ft22-expand-indicator{display:grid;place-items:center;width:34px;height:34px;border-radius:9px;background:var(--secondary-background-color,rgba(130,150,170,.16));font-size:22px;font-weight:600;line-height:1}.ft22-details>[data-ft22-create],.ft22-details>[data-ft22-book-plan]{min-height:44px;padding:10px 14px;border-radius:9px;font-weight:600}.ft22-position-head span:first-child,.ft22-position-sums{display:grid;gap:4px;min-width:0}.ft22-position-head small,.ft22-unassigned small{font-size:11px;color:var(--secondary-text-color,#9daab9)}.ft22-position-sums{text-align:right;white-space:nowrap}.ft22-over{color:var(--ft-sem-bad)!important}.ft22-income-positive{color:var(--ft-sem-good)!important}.ft22-track{height:5px;background:var(--divider-color,#394657);border-radius:6px;overflow:hidden;margin-top:8px}.ft22-track span{display:block;height:100%;border-radius:6px}.ft22-track-income-over{overflow:visible;isolation:isolate}.ft22-track-income-over span{box-shadow:0 0 0 1px rgba(98,255,170,.6),0 0 7px 2px rgba(58,234,143,.52),0 0 14px 3px rgba(58,234,143,.22);animation:ft22-income-glimmer 3.6s ease-in-out infinite}.ft22-track-zero span{background:#f59e0b!important}@keyframes ft22-income-glimmer{0%,100%{filter:brightness(1);box-shadow:0 0 0 1px rgba(98,255,170,.45),0 0 6px 1px rgba(58,234,143,.35)}50%{filter:brightness(1.16);box-shadow:0 0 0 1px rgba(145,255,194,.8),0 0 9px 3px rgba(58,234,143,.65),0 0 15px 4px rgba(58,234,143,.3)}}@media(prefers-reduced-motion:reduce){.ft22-track-income-over span{animation:none}}.ft22-details{display:grid;gap:10px;padding-top:12px}.ft22-line{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--divider-color,#394657);padding:6px 0;font-size:13px}.ft22-line span:first-child{display:grid;gap:2px}.ft22-line small{font-size:11px;color:var(--secondary-text-color,#9daab9)}.ft22-line-info{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}.ft22-line-right{display:flex!important;flex-direction:column;align-items:flex-end;gap:5px;flex:0 0 auto;min-width:0}.ft22-line-right>strong{font-size:13px;font-weight:500;white-space:nowrap}.ft22-line-actions{display:flex!important;flex-direction:row;align-items:center;justify-content:flex-end;gap:6px}.ft22-line-actions button{min-height:32px;padding:5px 9px;border-radius:9px;white-space:nowrap;font-size:12px}.ft22-line-actions .ft-pencil{width:32px;min-width:32px;padding:4px;display:inline-flex;align-items:center;justify-content:center;font-size:18px}.ft22-line-locked{color:var(--secondary-text-color,#9daab9)}@media(max-width:390px){.ft22-line{gap:6px}.ft22-line-actions{gap:4px}.ft22-line-actions button{padding:5px 7px}}.ft22-assign,.ft22-unassigned{display:flex;align-items:end;gap:8px;flex-wrap:wrap}.ft22-assign label{flex:1 1 180px}.ft22-assign select,.ft22-unassigned select{min-width:0;max-width:100%;width:100%;min-height:40px}.ft22-unassigned{border:1px solid var(--divider-color,#394657);border-radius:10px;padding:10px}.ft22-unassigned div{display:grid;gap:3px;flex:1 1 100%}.ft22-unassigned select{flex:1 1 170px;width:auto}.ft22-unassigned button{min-height:40px}@media(max-width:480px){.ft22-position-head{grid-template-columns:minmax(0,1fr) auto 34px}.ft22-position-head strong{font-size:13px}.ft22-position-sums strong{font-size:12px}.ft22-unassigned select{flex:1 1 100%}}
      .quick-panel .ft-quick-advanced{border:1px solid var(--divider-color,#394657);border-radius:10px;padding:9px 11px;margin:5px 0}.ft-quick-advanced summary{cursor:pointer;color:var(--secondary-text-color,#98a4b7);font-size:13px;font-weight:600}.ft-quick-advanced[open]{display:grid;gap:10px}.ft-quick-advanced[open] summary{margin-bottom:10px}.quick-create .account-note{display:none}.quick-panel .top{margin-bottom:9px}.quick-panel .quick-tabs{margin:8px 0}.quick-panel #quick-save{position:sticky;bottom:calc(env(safe-area-inset-bottom,0px) + 6px);z-index:6;box-shadow:0 0 0 7px var(--card-background-color,#1e293b)}
      .quick-panel .ft22-quick-footer{position:sticky;bottom:0;z-index:7;display:grid;gap:8px;margin-top:12px;padding:8px 0 calc(env(safe-area-inset-bottom,0px) + 2px);background:var(--card-background-color,#1e293b);box-shadow:0 -8px 18px var(--card-background-color,#1e293b)}
      .quick-panel .ft22-quick-footer #quick-save{position:static!important;bottom:auto!important;margin:0!important;box-shadow:none!important;width:100%;min-height:46px}
      .quick-panel .ft22-quick-close{width:100%;min-height:42px;margin:0;font-weight:600}
      @media(max-width:520px){.quick-panel{padding:12px}.quick-panel .quick-create{gap:8px}}
      
/* DEV8: compact, opt-in diagnostics within Buchungsänderungen. */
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
button.ft-pencil,button.ft-trash{box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 32px!important;width:32px!important;min-width:32px!important;max-width:32px!important;height:32px!important;min-height:32px!important;max-height:32px!important;padding:0!important;margin:0!important;font-size:17px!important;line-height:1!important;border-radius:8px!important}button.ft-trash{color:var(--ft-button-bad)!important;border:1px solid var(--ft-button-bad)!important}
/* Compact, aligned booking rows, including long names. */
.ft22-line{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:center;min-height:64px;padding:8px 0}
.ft22-line-info,.ft22-line-right{display:contents!important}
.ft22-line-info>strong{grid-column:1;grid-row:1;min-width:0;overflow-wrap:anywhere;font-weight:500}
.ft22-line-info>small{grid-column:1;color:var(--secondary-text-color,#9daab9);overflow-wrap:anywhere}
.ft22-line-right>strong{grid-column:2;grid-row:1;text-align:right;white-space:nowrap}
.ft22-line-actions,.ft22-line-locked{grid-column:2;grid-row:2;justify-self:end}
.ft22-detail-actions[hidden]{display:none!important}.ft22-detail-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.ft22-detail-actions button{min-width:0;min-height:44px;padding:8px;white-space:normal;line-height:1.25}
@media(max-width:360px){.ft22-detail-actions{grid-template-columns:1fr}}
${window.FTButtonStyles||''}

${window.FTHeaderStyles||''}

/* Equal-sized account edit actions; keep account actions separate from form submission. */
.ft-account-edit-actions{display:grid;gap:8px;margin-top:14px;min-width:0}
.ft-account-action-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;min-width:0}
.ft-account-action-row button{box-sizing:border-box;width:100%;min-width:0;min-height:44px;padding:8px 10px;border-radius:10px;line-height:1.25;white-space:normal;overflow-wrap:anywhere}
.ft-account-action-archive{border-color:#b45353!important}
@media(max-width:300px){.ft-account-action-row{grid-template-columns:1fr}}
/* Kontenverwaltung: one framed card with a full-width group header. */
.ft-owner-group{padding:0!important;min-width:0;overflow:visible}
.ft-owner-group .ft-owner-head{display:flex!important;margin:0!important;padding:0!important;width:100%;min-width:0}
.ft-owner-group .ft-owner-toggle{box-sizing:border-box;width:100%;min-width:0;min-height:60px!important;flex:1 1 auto!important;padding:10px 14px!important;border-radius:13px!important;gap:12px!important}
.ft-owner-group .ft-owner-toggle[aria-expanded="true"]{border-radius:13px 13px 0 0!important}
.ft-owner-group .ft-owner-toggle:focus-visible{outline-offset:-3px}
.ft-owner-group .ft-owner-toggle>span:first-child{min-width:0;overflow-wrap:anywhere}
.ft-owner-group .ft-owner-symbol{box-sizing:border-box;display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;border:1px solid var(--divider-color,#607484);border-radius:8px;color:var(--ft-group-text,#fff);line-height:1}
.ft-owner-group .ft-owner-list{margin:0!important;padding:12px 14px 14px;min-width:0}
.ft-owner-group .ft-owner-list[hidden]{display:none!important}

/* Position title interrupts the outer border; both title and header toggle the same group. */
fieldset.ft22-position{box-sizing:border-box;min-inline-size:0;width:100%;margin:0;padding:6px 10px 10px}
.ft22-position-title{box-sizing:border-box;max-width:100%;padding:0 5px;margin-inline-start:3px;color:var(--ft-card-text);white-space:normal;overflow-wrap:anywhere}
.ft22-position .ft22-title-button{display:block!important;box-sizing:border-box;min-height:0!important;max-width:100%;padding:0!important;margin:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;color:var(--ft-card-text)!important;font-weight:700;font-size:14px;line-height:1.3;text-align:left;white-space:normal;overflow-wrap:anywhere}
.ft22-position .ft22-title-button:focus-visible{outline:2px solid var(--primary-color,#4c9aff);outline-offset:2px}
.ft22-position-head{grid-template-columns:minmax(0,1fr) auto 34px!important;gap:8px;min-width:0}

/* Clear plan/actual labels and aligned, comfortably inset position controls. */
.ft22-position-head{grid-template-columns:minmax(0,1fr) minmax(0,1.2fr) 34px!important;gap:8px!important;align-items:center!important;padding:10px!important;min-height:72px!important;border-radius:10px!important}
.ft22-position-status{display:grid;gap:4px;min-width:0;align-content:center}
.ft22-position-status small{line-height:1.3;white-space:normal;overflow-wrap:anywhere}
.ft22-position-sums{display:grid;gap:3px;min-width:0;text-align:right;white-space:normal}
.ft22-amount-line{display:flex!important;align-items:baseline;justify-content:flex-end;gap:5px;min-width:0;flex-wrap:wrap;line-height:1.25}
.ft22-amount-line small{font-size:11px}.ft22-amount-line strong{font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.ft22-remaining{line-height:1.3;overflow-wrap:anywhere}
.ft22-expand-indicator{align-self:center;justify-self:end}
.ft22-position>.ft22-track{margin:6px 0 0}
.ft22-details .ft22-line{grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto minmax(32px,auto);gap:4px 10px;align-items:center;min-height:64px;padding:8px 0}
.ft22-details .ft22-line-info>strong{grid-column:1;grid-row:1;line-height:1.35;overflow-wrap:anywhere}
.ft22-details .ft22-line-info>small{grid-column:1;grid-row:2;align-self:center;line-height:1.3}
.ft22-details .ft22-line-right>strong{grid-column:2;grid-row:1;align-self:start;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.ft22-details .ft22-line-actions,.ft22-details .ft22-line-locked{grid-column:2;grid-row:2;justify-self:end;align-self:center}
@media(max-width:340px){.ft22-position-head{grid-template-columns:minmax(0,1fr) 34px!important;gap:5px 8px!important}.ft22-position-status{grid-column:1;grid-row:2}.ft22-position-sums{grid-column:1;grid-row:1}.ft22-expand-indicator{grid-column:2;grid-row:1/3}.ft22-details .ft22-line{gap:4px 6px}.ft22-details .ft22-line-right>strong{white-space:normal;overflow-wrap:anywhere}}
${window.FTBackgroundStyles||''}
/* Personal style selection. The draft's variables stay inside the sample. */
.wrap .panel.ft-design{padding:clamp(12px,2.1vw,22px)!important;container-type:inline-size}
.ft-design :is(.ft-design-head,.ft-preview-heading,.ft-sample-line,.ft-sample-heading){display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
.ft-design-head{margin:0 0 14px;flex-wrap:wrap}
.ft-design .ft-design-head h2{margin:0;font-size:18px;line-height:1.25}
.ft-design-head>span,.ft-preview-heading small,.ft-design-result,.ft-profile-label small{font-size:12px;color:var(--ft-card-muted);font-weight:400}
.ft-design-layout,.ft-design-options,.ft-profile-grid,.ft-design-actions,.ft-preview-wrap{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0}
.ft-design-layout{gap:16px}
.ft-profile-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.ft-design .ft-profile-grid button[data-profile]{position:relative;display:grid;justify-items:start;gap:7px;min-width:0;min-height:0;padding:9px!important;border-radius:var(--ft-inset-radius)!important;border:1px solid var(--ft-divider)!important;text-align:left;white-space:normal;line-height:1.3;background:var(--ft-card)!important;color:var(--ft-card-text)!important;box-shadow:var(--ft-elevation)!important}
.ft-design .ft-profile-grid button[data-profile][aria-pressed=true]{border-color:var(--ft-card-accent)!important;box-shadow:inset 0 0 0 1px var(--ft-card-accent)!important}
.ft-profile-label{display:grid;gap:1px;min-width:0;overflow-wrap:anywhere}
.ft-profile-label strong{font-size:13px;font-weight:650}
.ft-profile-label small{font-size:11px}
.ft-profile-check{position:absolute;top:8px;right:9px;display:grid;place-items:center;border:1px solid var(--ft-divider);border-radius:50%;width:18px;height:18px;font-size:12px;font-weight:800;color:transparent}
[aria-pressed=true] .ft-profile-check{background:var(--ft-card-accent);color:var(--ft-card-on-accent);border-color:transparent}
.ft-profile-grid button[data-profile]:last-child:nth-child(odd){grid-column:1/-1;grid-template-columns:62px minmax(0,1fr);align-items:center;padding-right:34px!important}
.ft-swatch{display:grid;background:var(--ft-start);padding:4px;width:62px;height:38px;border:1px solid var(--ft-divider);border-radius:7px}
.ft-swatch>span{display:flex;align-items:end;justify-content:space-evenly;background:var(--ft-card);padding:4px;border-radius:4px}
.ft-swatch i{width:5px;height:40%;border-radius:1.5px 1.5px 0 0;background:var(--ft-card-accent)}
.ft-swatch i:nth-child(2){height:75%}.ft-swatch i:nth-child(3){height:55%}.ft-swatch i:nth-child(4){height:95%}.ft-swatch i:last-child{height:68%}
.ft-design #design-font{display:grid;grid-template-columns:1fr auto auto;gap:8px;align-items:center;text-align:left;font-size:13px;padding:8px 12px;min-height:42px}
.ft-design #design-font strong{font-size:13px;text-align:right;overflow-wrap:anywhere}
.ft-design #design-font span:last-child{font-size:17px}
.ft-spacing summary{min-height:44px;line-height:44px;cursor:pointer}
.ft-spacing .ft-spacing-row{grid-template-columns:minmax(0,1fr) auto 40px;gap:4px 6px}
.ft-spacing-row button{min-width:40px;min-height:40px;padding:0!important;font-size:19px}
.ft-spacing-row label{overflow-wrap:anywhere}
.ft-spacing-row .ft-space-example{grid-column:1/-1;font:14px var(--ft-font,system-ui);overflow-wrap:anywhere;color:var(--ft-card2-text)}
.ft-space-example[data-example=heading],.ft-design-preview .title{display:block;font-size:23px;font-weight:760;letter-spacing:calc(-.5px + var(--ft-space-heading))}
.ft-space-example[data-example=subtitle],.ft-design-preview .sub{display:block;font-size:12px;letter-spacing:var(--ft-space-subtitle)}
.ft-space-example[data-example=tile]{letter-spacing:var(--ft-title-spacing);text-transform:var(--ft-title-case)}
.ft-space-example[data-example=button]{letter-spacing:var(--ft-space-button)}
.ft-space-example[data-example=body]{letter-spacing:var(--ft-space-body)}
.ft-space-example[data-example=number]{letter-spacing:var(--ft-space-number)}
.ft-space-button{display:block;padding:7px;border-radius:8px;background:var(--ft-button);color:var(--ft-button-text);text-align:center}
.ft-shadow-options{display:grid;gap:8px;min-width:0}
.ft-shadow-control{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:5px 10px;min-width:0;padding:9px 11px;border:1px solid var(--ft-divider);border-radius:var(--ft-inset-radius);background:var(--ft-card2);color:var(--ft-card2-text);font-size:13px;font-weight:600;line-height:1.3}
.ft-shadow-control output{text-align:right;font-variant-numeric:tabular-nums;color:var(--ft-card2-text);min-width:3.5em}
.ft-shadow-control input[type=range]{grid-column:1/-1;width:100%;height:28px;min-width:0;margin:0;padding:0;cursor:pointer;accent-color:var(--ft-card2-accent)}
.ft-shadow-control input[type=range]:disabled{opacity:.55;cursor:default}
.ft-shadow-control input[type=range]:focus-visible{outline:2px solid var(--ft-card2-accent);outline-offset:2px}
.ft-design-preview .ft-sample-icon{box-shadow:var(--ft-raised)}
.ft-design-preview[data-ft-button-shadow=off] .ft-sample-icon{box-shadow:none}
.ft-preview-wrap{grid-template-rows:auto 1fr;gap:8px}
.ft-preview-heading{font-size:13px;font-weight:650}
.ft-title-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;min-width:0}
.ft-title-options strong{grid-column:1/-1}
.ft-title-options button{min-width:0;white-space:normal;overflow-wrap:anywhere;min-height:44px}
.ft-design .ft-title-options button[aria-pressed=true]{background:var(--ft-card-accent)!important;color:var(--ft-card-on-accent)!important}
.ft-design-preview{display:grid;align-items:center;min-width:0;min-height:100%;border-radius:var(--ft-radius);padding:14px;background:linear-gradient(150deg,var(--ft-start),var(--ft-end));border:1px solid var(--ft-divider);font-family:var(--ft-font)!important;font-size:13px;line-height:1.3}
.ft-design-preview[data-ft-profile=glass]{background:var(--ft-background);background-attachment:scroll;background-size:cover}
.ft-design-preview[data-ft-profile=studio]{background:var(--ft-background)}
.ft-design-preview[data-ft-profile=studio] .ft-sample-card{background:var(--ft-card-surface)}
.ft-design-preview[data-ft-profile=studio] .ft-sample-heading{background:var(--ft-subheader-surface)}
.ft-design-preview[data-ft-profile=glass] .ft-sample-card{background:var(--ft-card-surface);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.ft-design-preview[data-ft-profile=glass] .ft-sample-heading{background:var(--ft-subheader-surface)}
.ft-swatch[data-ft-profile=glass]{background:var(--ft-background);background-size:cover;background-attachment:scroll}
.ft-swatch[data-ft-profile=studio]{background:var(--ft-background)}
.ft-sample-card{border:1px solid var(--ft-divider);border-radius:var(--ft-radius);background:var(--ft-card);color:var(--ft-card-text);overflow:hidden;box-shadow:var(--ft-elevation)}
.ft-sample-heading{background:var(--ft-subheader);color:var(--ft-subheader-text);padding:9px 12px;font-weight:700;font-size:15px;overflow-wrap:anywhere;border-bottom:1px solid var(--ft-divider)}
.ft-sample-icon{color:var(--ft-subheader-on-accent);background:var(--ft-subheader-accent);font-size:20px;line-height:24px;min-width:24px;text-align:center;border-radius:7px}
.ft-sample-content{padding:11px 12px;display:grid;gap:6px;overflow-wrap:anywhere}
.ft-sample-meter{height:7px;border-radius:6px;margin:2px 0 4px;background:var(--ft-card3);overflow:hidden}
.ft-sample-meter span{display:block;width:64%;height:100%;background:var(--ft-card-accent);border-radius:inherit}
.ft-sample-line{font-variant-numeric:tabular-nums;flex-wrap:wrap}
.ft-sample-line strong{margin-inline-start:auto;text-align:right}
.ft-sample-out{color:var(--ft-card-bad)}
.ft-sample-sum{border-top:1px solid var(--ft-divider);padding-top:7px;margin-top:1px}
.ft-sample-sum strong{color:var(--ft-card-good);font-size:15px}
.ft-design-result{margin:10px 0 8px;min-height:1.4em;line-height:1.4;overflow-wrap:anywhere}
.ft-design-actions{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.ft-design-actions button{min-width:0;min-height:42px;padding:7px 3px!important;font-size:13px;overflow-wrap:anywhere}
@container(max-width:305px){
 .ft-profile-label strong,.ft-design-actions button{font-size:12px}
 .ft-design .ft-profile-grid button[data-profile]{padding:7px!important}
 .ft-design-preview{padding:8px}
}
@container(min-width:650px){
 .ft-design-layout{grid-template-columns:1fr 1fr;gap:22px}
 .ft-design-options{align-content:start}
 .ft-design-actions{margin-left:auto;width:min(460px,100%)}
 .ft-design .ft-profile-grid button[data-profile]{padding:12px!important}
 .ft-design .ft-profile-grid button[data-profile=custom]{padding-right:34px!important}
 .ft-profile-label strong{font-size:14px}
 .ft-sample-card{width:100%;max-width:400px;margin:auto}
 .ft-design-result{text-align:right}
}
</style>`;
      const style=`<style>${window.FTInterest.styles}.change-actor{font-size:11px;color:var(--secondary-text-color,#a0aec0);overflow-wrap:anywhere;margin-top:3px;}.category-group-title{color:var(--ft-sem-accent)!important;font-weight:750!important;letter-spacing:.045em}.category-inline{margin:8px 0 16px;padding:12px;border:1px solid var(--divider-color,#394657);border-radius:12px}:host{display:block;color:var(--primary-text-color,#e8edf3);background:var(--primary-background-color,#111827);min-height:100vh;font:inherit}*{box-sizing:border-box}.wrap{width:100%;max-width:1180px;margin:auto;padding:20px 16px max(70px,calc(var(--ft-scroll-safe-bottom,0px) + 8px));min-width:0}.wrap>*,.booking-list,.account-groups,.category-tree{width:100%;max-width:100%;min-width:0}.booking-list{margin-top:14px}.account-groups{display:grid!important;gap:14px;margin-top:14px}.account-groups>.panel{margin:0}.owner-group-total{text-align:right;font-weight:750;font-size:20px;font-variant-numeric:tabular-nums;padding:0 0 10px;border-bottom:1px solid var(--divider-color,#394657);margin-bottom:7px}.owner-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.category-tree-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,285px),1fr));gap:12px;margin-top:12px;align-items:start}.category-kind-block{margin-top:16px}.category-kind-title{margin:0 0 10px;font-size:12px;letter-spacing:.09em;text-transform:uppercase;color:var(--ft-sem-accent)}.category-owner{height:100%}.category-owner{border:1px solid var(--divider-color,#394657);border-radius:12px;padding:14px;min-width:0}.category-owner h3{margin:4px 0}.category-children{padding-left:14px;margin-top:9px;border-left:2px solid var(--ft-divider)}.category-children .cat-row{min-width:0}.finance-head{position:sticky;top:0px;z-index:8;background:var(--primary-background-color,#111827);padding:12px 4px;border-bottom:1px solid var(--divider-color,#394657);margin:-12px -4px 16px;box-shadow:0 6px 14px rgba(0,0,0,.16)}.finance-head h1{font-size:25px;font-weight:760;letter-spacing:-.5px;margin:4px 0}.finance-head .month-controls{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.finance-head .month-controls button,.finance-head .month-controls select{min-height:42px;padding:10px 12px;border-radius:10px}.ft-header-search{position:relative;right:auto;top:auto;flex:0 0 38px;width:38px;min-width:38px;height:38px;padding:0!important;border-color:transparent!important;background:transparent!important;display:grid;place-items:center;z-index:2}.ft-header-search:hover{background:color-mix(in srgb,var(--primary-text-color,#e8edf3) 8%,transparent)!important}.ft-header-search svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.ft-page-head>.month-controls{padding-top:0;flex:1 1 auto;min-width:0}.ft22-header-identity{min-width:0}.change-workspace{display:grid;gap:0}.change-workspace>div:first-child{margin-bottom:10px}.change-workspace .change-type-toggle{padding:8px 4px;min-height:38px}.change-workspace .change-type-toggle span:first-child{flex-wrap:wrap}.change-workspace .chronicle-card{grid-template-columns:minmax(0,1fr) max-content}.change-workspace .chronicle-card .change-meta{align-items:flex-end;justify-content:flex-end;text-align:right}.chronicle-card .change-meta strong{font-size:14px}.chronicle-transfer{color:var(--ft-sem-transfer)}.change-intro{margin:0}.change-day{display:grid;gap:9px}.change-day-title{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--ft-sem-accent);margin:8px 2px 0}.change-card{display:grid;grid-template-columns:minmax(0,1fr) max-content;gap:8px 14px;padding:14px 15px;border:1px solid var(--divider-color,#394657);border-radius:13px;background:var(--card-background-color,#1e293b)}.change-main{min-width:0}.change-action{font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--ft-sem-accent)}.change-subject{font-size:15px;font-weight:750;margin-top:3px;overflow-wrap:anywhere}.change-detail{font-size:12px;color:var(--secondary-text-color,#98a4b7);margin-top:4px;line-height:1.45}.change-meta{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.change-meta strong,.change-meta small{display:block}.change-meta small{margin-top:4px}.change-empty{padding:18px;border:1px dashed var(--divider-color,#394657);border-radius:12px;color:var(--secondary-text-color,#98a4b7)}.balance-row{display:grid;grid-template-columns:minmax(0,1fr) max-content;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--divider-color,#394657)}.balance-row .balance-name{min-width:0;overflow-wrap:anywhere}.balance-row .balance-value{white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums}.account-line .balance-value{flex:0 0 auto;white-space:nowrap;text-align:right;margin-left:auto;font-variant-numeric:tabular-nums}.account-line .account-name{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}h1{font-size:26px;margin:0 0 4px}h2{font-size:19px;margin:0 0 15px}p,small,.muted{color:var(--secondary-text-color,#98a4b7)}.top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:18px}.tabs{display:flex;gap:7px;overflow-x:auto;margin:18px 0}.tabs button{white-space:nowrap}.tabs button.active{background:var(--primary-color,#4c9aff);color:white;border-color:transparent}button,input,select{font:inherit}button{background:var(--card-background-color,#1e293b);color:inherit;border:1px solid var(--divider-color,#394657);border-radius:10px;padding:10px 13px;cursor:pointer}button.primary{background:var(--primary-color,#4c9aff);color:white;border:0}button.danger{border-color:#c65f5f;color:#ffb4b4;background:transparent}button:disabled{opacity:.55}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.metric,.panel{background:var(--card-background-color,#1e293b);border:1px solid var(--divider-color,#394657);border-radius:15px;padding:18px}.metric strong{display:block;font-size:25px;margin-top:8px;font-variant-numeric:tabular-nums}.panel{margin:14px 0}.forms{display:grid;grid-template-columns:repeat(auto-fit,minmax(275px,1fr));gap:14px}.forms .panel{margin:0}form{display:grid;gap:10px}label{display:grid;gap:5px;font-size:13px;color:var(--secondary-text-color,#98a4b7)}input,select{width:100%;min-width:0;background:var(--primary-background-color,#111827);color:var(--primary-text-color,#fff);border:1px solid var(--divider-color,#45536a);border-radius:9px;padding:10px}table{width:100%;border-collapse:collapse;font-size:14px}th{text-align:left;color:var(--secondary-text-color,#98a4b7);font-weight:500}td,th{padding:11px 8px;border-bottom:1px solid var(--divider-color,#394657)}.num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.scroll{overflow-x:auto}.notice{padding:12px;border-radius:10px;background:var(--secondary-background-color,#29364a);margin:12px 0}.actions{display:flex;gap:5px;justify-content:flex-end;flex-wrap:wrap}.actions button{padding:6px 8px;font-size:12px}.positive{color:#43c48a}.negative{color:#fa8d8d}.account-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.account-groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:12px}.account-line{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--divider-color,#394657)}.account-line:last-child{border:0}.account-line span{min-width:0;overflow-wrap:anywhere}.account-line strong{white-space:nowrap;font-variant-numeric:tabular-nums}.eyebrow{font-size:11px;text-transform:uppercase;letter-spacing:.09em;color:var(--secondary-text-color,#98a4b7)}.account-total{font-size:25px;font-weight:750;letter-spacing:-.03em;font-variant-numeric:tabular-nums}.account-note{font-size:12px;line-height:1.5}.account-groups .panel{margin:0}.cat-row{display:flex;justify-content:space-between;gap:10px;padding:11px 0;border-bottom:1px solid var(--divider-color,#394657)}@media(min-width:780px){.grid{grid-template-columns:repeat(4,minmax(0,1fr))}}@media(max-width:520px){.wrap{padding:15px 10px max(55px,calc(var(--ft-scroll-safe-bottom,0px) + 8px))}.metric{padding:12px}.metric strong{font-size:19px}td,th{padding:9px 5px;font-size:12px}}.quick-panel{max-width:760px;margin:0 auto 18px}.quick-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:14px 0}.quick-tabs button{padding:12px 5px;font-size:13px}.quick-tabs button.active{background:var(--primary-color,#4c9aff);border-color:transparent;color:#fff}.quick-amount{font-size:27px;font-weight:700;padding:13px 14px;font-variant-numeric:tabular-nums}.quick-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}.quick-grid label{min-width:0}.quick-panel #quick-save{min-height:48px;font-weight:700}@media(max-width:520px){.quick-grid{grid-template-columns:1fr}.quick-tabs button{font-size:12px}}[hidden]{display:none!important}.account-field{display:grid;gap:5px;min-width:0}.account-field-label{font-size:13px;color:var(--secondary-text-color,#98a4b7)}.account-native{position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important}.account-trigger{width:100%;display:flex;align-items:center;justify-content:space-between;text-align:left;padding:10px 13px;min-height:55px;background:var(--primary-background-color,#111827);border:1px solid var(--divider-color,#45536a)}.account-trigger strong,.account-trigger small{display:block;line-height:1.35}.account-trigger strong{font-size:14px;font-weight:600}.account-trigger small{font-size:11px;margin-top:3px}.account-chevron{font-size:23px;color:#75c7c4}.account-modal{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:14px}.account-modal-backdrop{position:absolute;inset:0;background:rgba(0,0,0,.75)}.account-dialog{position:relative;width:min(100%,480px);max-height:min(82dvh,720px);display:flex;flex-direction:column;background:var(--card-background-color,#1b2633);border:1px solid var(--divider-color,#3d4b59);border-radius:17px;overflow:hidden;box-shadow:0 18px 70px #0009}.account-dialog-head{padding:13px 15px;display:flex;justify-content:space-between;align-items:center}.account-dialog-head strong{font-size:16px}.account-dialog-head button{border:0;padding:5px 9px;background:transparent}.account-dialog-search{padding:0 13px 10px}.account-dialog-search input{font-size:14px;padding:10px 12px}.account-dialog-list{overflow-y:auto;overscroll-behavior:contain;padding:0 9px 12px}.account-picker-group h3{font-size:11px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:var(--secondary-text-color,#9aa8b6);margin:14px 7px 4px}.account-picker-row{width:100%;border:0;border-bottom:1px solid var(--divider-color,#344353);border-radius:0;display:flex;align-items:center;justify-content:space-between;text-align:left;gap:8px;padding:10px 9px;min-height:52px;background:transparent}.account-picker-row.selected{background:rgba(78,191,187,.12);border-radius:8px}.account-picker-info{min-width:0}.account-picker-info strong,.account-picker-info small{display:block;overflow-wrap:anywhere}.account-picker-info strong{font-size:14px;font-weight:600;line-height:1.3}.account-picker-info small{font-size:11px;margin-top:3px}.account-picker-check{color:#72c9c5;font-size:18px}.account-modal [hidden]{display:none!important}@media(max-width:520px){.account-modal{padding:9px}.account-dialog{max-height:85dvh}}.finance-head{margin-bottom:19px}.finance-head h1{font-size:25px;letter-spacing:-.035em;margin:4px 0}.month-controls{display:flex;gap:6px;align-items:center}.month-controls select{width:auto;min-width:155px;max-width:210px}.month-controls button{min-width:36px;padding:9px 8px}.account-more{width:100%;text-align:left;font-size:13px;color:#78c8c6;border:1px solid var(--divider-color,#394657);margin:8px 0}.check-label{display:flex;flex-direction:row;align-items:center}.check-label input{width:auto}@media(max-width:520px){.finance-head{align-items:flex-start}.month-controls{width:100%}.month-controls select{flex:1;min-width:0}.change-card{grid-template-columns:minmax(0,1fr) max-content;gap:7px 10px;padding:12px}.change-subject{font-size:14px}}.change-type-group{border-top:1px solid var(--divider-color,#394657)}.change-type-group:last-child{border-bottom:1px solid var(--divider-color,#394657)}.change-type-toggle{width:100%;border:0;border-radius:0;background:transparent;padding:14px 4px;display:flex;align-items:center;justify-content:space-between;text-align:left}.change-type-toggle span:first-child{display:flex;align-items:baseline;gap:10px;min-width:0}.change-type-toggle strong{font-size:14px;color:var(--ft-group-text)}.change-type-toggle small{font-size:12px;color:var(--secondary-text-color,#98a4b7)}.change-type-symbol{font-size:22px;color:var(--ft-sem-accent)}.change-type-list{display:grid;gap:10px;padding:0 0 14px}.change-card{display:grid;grid-template-columns:minmax(0,1fr) max-content;gap:8px 14px;border:1px solid var(--divider-color,#394657);border-radius:12px;padding:13px;background:color-mix(in srgb,var(--card-background-color,#1e293b) 76%,transparent)}.change-subject{font-weight:700;font-size:15px}.change-diff{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:7px;align-items:center;margin-top:7px;color:var(--secondary-text-color,#98a4b7);font-size:13px}.change-diff span:last-child{color:var(--primary-text-color,#e8edf3)}.change-diff strong{color:var(--ft-sem-accent)}.change-reason{margin-top:7px;font-size:12px;color:var(--secondary-text-color,#98a4b7)}.change-meta{display:flex;flex-direction:column;align-items:flex-end;gap:5px;white-space:nowrap;font-size:11px;color:var(--secondary-text-color,#98a4b7)}@media(max-width:520px){.change-card{grid-template-columns:1fr}.change-meta{align-items:flex-start;flex-direction:row;flex-wrap:wrap}.change-diff{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)}.change-type-toggle span:first-child{gap:7px}} .sticky-subnav{position:sticky;top:var(--ft-subnav-top,180px);z-index:9;background:var(--primary-background-color,#111827);padding:8px 0;margin:0 0 16px;border-bottom:1px solid var(--divider-color,#394657)}.proposal-line{display:grid;grid-template-columns:minmax(0,1fr) max-content;gap:12px;align-items:start}.proposal-name{min-width:0;overflow-wrap:anywhere}.proposal-amount{white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums}.inline-editor-cell{padding:8px!important}.inline-editor-cell .panel{margin:0}.account-line+.panel{margin:8px 0 16px}.account-picker-row{width:100%} .sticky-header-group{position:sticky;top:0px;z-index:30;background:var(--primary-background-color,#111827);isolation:isolate}.sticky-header-group .finance-head,.sticky-header-group .sticky-subnav{position:static;top:auto;margin-bottom:0}.sticky-header-group .tabs{scrollbar-width:none;overscroll-behavior-x:contain}.sticky-header-group .tabs::-webkit-scrollbar{display:none}
.ft-month-picker{display:inline-flex;min-width:0}.ft-month-trigger{display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:145px;max-width:100%;border:1px solid var(--divider-color,#415266)!important;background:var(--card-background-color,#172536)!important;color:var(--primary-text-color,#edf3fa)!important;border-radius:11px!important;padding:9px 12px!important;font:inherit;cursor:pointer}.ft-month-trigger span{color:var(--primary-color,#38bdf8)}#month{display:none!important}.ft-month-overlay:not([hidden]){position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px}.ft-month-backdrop{position:absolute;inset:0;background:rgba(2,8,20,.72)}.ft-month-dialog{position:relative;display:flex;flex-direction:column;gap:12px;width:min(420px,100%);max-height:min(75vh,650px);padding:16px;background:var(--card-background-color,#192637);color:var(--primary-text-color,#edf3fa);border:1px solid var(--divider-color,#415266);border-radius:17px;box-shadow:0 20px 55px #0008}.ft-month-top{display:flex;align-items:center;justify-content:space-between}.ft-month-top button{border:0;background:transparent;color:inherit;font-size:19px;cursor:pointer}.ft-month-dialog input{width:100%;padding:11px 12px;border:1px solid var(--divider-color,#415266);border-radius:10px;background:var(--primary-background-color,#101722);color:inherit;font:inherit}.ft-month-list{overflow-y:auto;min-height:0;display:grid;gap:3px}.ft-month-option{display:flex;justify-content:space-between;align-items:center;width:100%;text-align:left;padding:11px 12px;border:0;border-radius:9px;background:transparent;color:inherit;font:inherit;cursor:pointer}.ft-month-option:hover,.ft-month-option.is-current{background:rgba(20,184,166,.16)}.ft-month-option.is-current{color:#4de0d1;font-weight:700}.ft-month-empty{padding:12px;color:var(--secondary-text-color,#9ca3af)}

/* Stufe 30: consistent content widths and compact category editing */
.quick-panel{max-width:100%!important;width:100%!important;margin:16px 0 18px!important;box-sizing:border-box}
.wrap{width:100%;max-width:1180px;min-width:0;margin:0 auto;box-sizing:border-box}
.wrap>.tabs,.wrap>.booking-list,.wrap>.panel,.wrap>.grid{max-width:100%;min-width:0}
.booking-list{width:100%;max-width:100%;min-width:0;margin:16px 0 0!important;box-sizing:border-box}
.booking-list>.scroll{width:100%;max-width:100%;overflow-x:auto}
.tabs{margin-bottom:16px!important}
.category-children .cat-row{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:29px;padding:3px 0;line-height:1.3}
.category-children .cat-row .cat-edit-mini{font-size:13px!important;line-height:1!important;padding:4px 7px!important;min-height:24px!important;min-width:26px!important;border-radius:6px!important;flex:0 0 auto}

/* HF7: Buchungen hochkant ohne horizontales Scrollen */
.booking-list,.booking-list .scroll,.booking-list table{max-width:100%;min-width:0}
.booking-list .scroll{overflow-x:auto}
.booking-list td,.booking-list th{overflow-wrap:anywhere}
.booking-list .actions{min-width:0}
.booking-list .inline-editor-cell{white-space:normal}
.booking-list .inline-editor-cell .panel{max-width:100%;min-width:0}
@media(max-width:600px){
 .booking-list .scroll{overflow-x:hidden}
 .booking-list table,.booking-list tbody{display:block;width:100%;min-width:0}
 .booking-list thead{display:none}
 .booking-list tbody>tr:not(.booking-editor-row){display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 9px;margin:0 0 11px;padding:12px;border:1px solid var(--divider-color,#394657);border-radius:12px;min-width:0;max-width:100%;}
 .booking-list tbody>tr:not(.booking-editor-row)>td{border:0;padding:0;min-width:0;white-space:normal;}
 .booking-list tbody>tr:not(.booking-editor-row)>td:nth-child(1){grid-column:1;grid-row:1;color:var(--secondary-text-color,#98a4b7);font-size:12px;}
 .booking-list tbody>tr:not(.booking-editor-row)>td:nth-child(2){grid-column:1/-1;grid-row:2;overflow-wrap:anywhere;}
 .booking-list tbody>tr:not(.booking-editor-row)>td:nth-child(3){grid-column:1/-1;grid-row:3;color:var(--secondary-text-color,#98a4b7);font-size:12px;overflow-wrap:anywhere;}
 .booking-list tbody>tr:not(.booking-editor-row)>td:nth-child(4){grid-column:2;grid-row:1;text-align:right;font-weight:700;white-space:nowrap;}
 .booking-list tbody>tr:not(.booking-editor-row)>td:nth-child(5){grid-column:1/-1;grid-row:4;text-align:left;margin-top:7px;border-top:1px solid var(--divider-color,#394657);padding-top:9px;}
 .booking-list .actions{justify-content:flex-start;gap:7px;flex-wrap:wrap}
 .booking-list .actions button{min-height:34px;padding:7px 9px}
 .booking-list tbody>tr.booking-editor-row{display:block;max-width:100%;width:100%;margin:0 0 13px;}
 .booking-list tbody>tr.booking-editor-row>td{display:block;width:100%;max-width:100%;padding:0;border:0;}
 .booking-list .inline-editor-cell>.panel{margin:0;padding:13px}
}
/* HF7: einziger Fortschreibungsdialog */
.propagation-options{display:grid;gap:11px;padding:14px;border:1px solid var(--divider-color,#394657);border-radius:12px}
.propagation-options label{display:flex;align-items:center;gap:10px;font-size:14px;line-height:1.4;cursor:pointer}
.propagation-options input[type=checkbox]{width:18px;height:18px;flex:0 0 18px;margin:0;accent-color:var(--ft-sem-accent)}
.propagation-months{display:grid;grid-template-columns:repeat(auto-fill,minmax(125px,1fr));gap:7px;max-height:175px;overflow-y:auto}
.propagation-months label{padding:8px;border:1px solid var(--divider-color,#394657);border-radius:9px;font-size:12px}
.propagation-dialog .account-dialog{width:min(100%,510px)}
.propagation-body{padding:4px 16px 16px;overflow-y:auto}
.propagation-actions{display:flex;gap:9px;justify-content:flex-end;flex-wrap:wrap;margin-top:15px}

/* HF8: unified transaction cards, right-aligned dates beneath amounts */
.booking-list .booking-amount{min-width:105px;text-align:right;white-space:nowrap}
.booking-date{display:block;color:var(--secondary-text-color,#98a4b7);font-size:11px;font-weight:400;margin-top:4px;letter-spacing:.02em}
.booking-pencil{display:inline-grid;place-items:center;width:35px;min-width:35px;height:35px;padding:0!important;font-size:18px;line-height:1}
.proposal-line{display:grid;grid-template-columns:minmax(0,1fr);gap:7px;align-items:center;margin:2px 0 12px}
.proposal-name{grid-column:1/-1;min-width:0;overflow-wrap:anywhere}
.proposal-name strong{display:block;font-size:15px;line-height:1.3}
.proposal-tail{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;min-width:0}
.proposal-line + .actions{margin-top:12px;gap:10px;flex-wrap:wrap}
.proposal-register{min-width:0;margin-top:12px}.proposal-register-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;align-items:end;padding:0 6px}.wrap .proposal-register-tabs .proposal-kind-tab{position:relative;z-index:1;min-width:0;min-height:40px;padding:7px 3px!important;border:1px solid var(--ft-divider)!important;border-bottom:0!important;border-radius:10px 10px 0 0!important;background:var(--ft-card2)!important;color:var(--ft-card2-text)!important;background-image:none!important;box-shadow:none!important;font-size:12px;font-weight:600;line-height:1.2;white-space:normal;overflow-wrap:anywhere}.wrap .proposal-register-tabs .proposal-kind-tab[aria-selected="true"]{z-index:3;min-height:44px;background:var(--ft-card)!important;color:var(--ft-card-accent)!important;box-shadow:inset 0 3px 0 var(--ft-card-accent)!important;font-weight:700}.proposal-register-panel{position:relative;z-index:2;min-width:0;border:1px solid var(--ft-divider);border-radius:0 0 var(--ft-inset-radius) var(--ft-inset-radius);background:var(--ft-card);padding:10px;margin-top:-1px}.proposal-status-buttons{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 0 10px}
.proposal-status-button{min-width:0;min-height:44px;padding:8px 4px!important;border-radius:10px!important;font-size:13px;white-space:normal}
.proposal-status-button[aria-pressed="true"]{border-color:var(--primary-color,#4c9aff);background-color:var(--primary-color,#4c9aff);color:var(--text-primary-color,#fff);font-weight:700}
.proposal-status-list{padding:0 0 8px;min-width:0}.proposal-status-list[hidden]{display:none!important}
.proposal-kind-group{margin:12px 0;min-width:0}.proposal-kind-head{box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px;padding:10px 12px;border:1px solid var(--divider-color,#607484);border-radius:10px;background:var(--ft-group,var(--secondary-background-color,#314858));color:var(--ft-group-text,var(--primary-text-color,#fff));font-size:13px;font-weight:600}.proposal-kind-head small{font-weight:400;white-space:nowrap}
.proposal-item{padding:12px!important;margin:12px 0 8px!important;min-width:0}.proposal-item legend{max-width:calc(100% - 20px);padding:0 6px;overflow-wrap:anywhere}
.proposal-values{display:flex;flex-direction:column;align-items:flex-end;gap:2px;min-width:0}.proposal-values small{text-align:right;line-height:1.25}
.proposal-item>.proposal-name{background:var(--ft-card,var(--card-background-color,#1e293b));color:var(--ft-card-text,var(--primary-text-color,#fff));border-radius:4px}
.proposal-summary{min-width:0}.proposal-summary-open{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:8px;align-items:center}.proposal-summary .proposal-line{min-width:0;margin:0}.proposal-open-actions{min-width:0;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;justify-content:start;gap:6px}.proposal-open-actions button{min-width:0;max-width:100%;padding:7px 8px;line-height:1.2;white-space:normal;overflow-wrap:anywhere}.proposal-open-actions button:only-child{justify-self:start}.proposal-values strong,.proposal-values small{max-width:100%;overflow-wrap:anywhere;white-space:normal;text-align:right}.proposal-item #proposal-form{margin-top:12px}
.proposal-linked-list{display:grid;gap:8px;margin:12px 0}.proposal-linked-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 11px;border:1px solid var(--divider-color,#415266);border-radius:10px}.proposal-linked-row span{display:flex;flex-direction:column;min-width:0}.proposal-linked-row small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.proposal-pencil{align-self:center}
.proposal-afterwork-modal{position:fixed;inset:0;z-index:99985;display:flex;align-items:center;justify-content:center;padding:14px}
.proposal-afterwork-backdrop{position:absolute;inset:0;background:rgba(2,8,20,.72)}
.proposal-afterwork-dialog{position:relative;width:min(100%,560px);max-height:min(88dvh,760px);overflow-y:auto;overscroll-behavior:contain;background:var(--card-background-color,#192637);border:1px solid var(--divider-color,#415266);border-radius:16px;padding:17px;box-shadow:0 16px 70px #000b}
.proposal-afterwork-dialog .top{margin-bottom:13px}
.proposal-afterwork-dialog form{display:grid;gap:10px}
.proposal-afterwork-dialog .afterwork-note{padding:11px 12px;border-radius:10px;background:var(--secondary-background-color,#223044);line-height:1.45}
.wrap:has(#account-modal:not([hidden])) .proposal-afterwork-modal{visibility:hidden!important}
.proposal-empty{padding:8px 4px 12px;margin:0}
@media(max-width:520px){.proposal-item{padding:11px!important}.proposal-line{gap:6px}.proposal-name strong{font-size:14px}.proposal-amount{white-space:normal}.proposal-pencil{align-self:center}}
.booking-list .booking-data-row{vertical-align:top}
@media(max-width:600px){
 .booking-list tbody>tr.booking-data-row{grid-template-columns:minmax(0,1fr) auto!important;gap:8px 12px!important;}
 .booking-list tbody>tr.booking-data-row>td:nth-child(1){grid-column:1;grid-row:1;min-width:0;font-size:14px;color:inherit}
 .booking-list tbody>tr.booking-data-row>td:nth-child(2){grid-column:1/-1;grid-row:2;color:var(--secondary-text-color,#98a4b7);font-size:12px}
 .booking-list tbody>tr.booking-data-row>td:nth-child(3){grid-column:2;grid-row:1;text-align:right;min-width:0}
 .booking-list tbody>tr.booking-data-row>td:nth-child(4){grid-column:1/-1;grid-row:3;border-top:1px solid var(--divider-color,#394657);padding-top:9px}
 .booking-list tbody>tr.booking-editor-row{width:100%}
}

.ha-sidebar-toggle{display:inline-grid;place-items:center;flex:0 0 36px;width:36px;height:36px;min-width:36px;padding:0!important;border-radius:9px;font-size:21px;line-height:1;cursor:pointer;align-self:center}
.sticky-header-group,.finance-head,.head{transform:none!important;top:var(--ft-sticky-top,0px)!important}.sticky-header-group{position:sticky;top:var(--ft-sticky-top,0px)!important}.finance-head{position:sticky;top:var(--ft-sticky-top,0px)!important;z-index:30}.ft-harmonized-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}.ft-harmonized-actions button{width:auto;flex:0 0 auto;min-width:90px;max-width:100%}.panel h2{line-height:1.3}.panel .top{margin-bottom:14px}/* HA2.0 dialog/action standards */
 .panel .actions,.panel .controls,.draft-dialog .controls,.match-inline-form .controls,.form .controls{gap:9px;align-items:center;flex-wrap:wrap}
 .panel .actions>button,.panel .controls>button,.draft-dialog .controls>button,.match-inline-form .controls>button,.form .controls>button{width:auto;flex:0 0 auto;min-width:92px;max-width:100%;border-radius:9px}
 [role="dialog"] button{border-radius:9px}
 .month-grid-standard{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
 .month-grid-standard button{min-width:0;padding:10px 5px;text-align:center}
 .month-grid-standard button[aria-selected="true"]{background:rgba(20,184,166,.17);border-color:var(--ft-card-accent);color:var(--ft-card-accent);font-weight:700}
 @media(max-width:480px){.panel .controls,.panel .actions{gap:7px}.panel .controls>button,.panel .actions>button{min-width:0}.month-grid-standard{gap:5px}}
 
/* Hotfix 11: einheitliche, quadratische Symbolschaltflächen; unabhängig von Breakpoint und Aktionsleisten. */
.category-children .cat-row button.ft-pencil,button.ft-pencil{
 box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;
 flex:0 0 32px!important;width:32px!important;min-width:32px!important;max-width:32px!important;
 height:32px!important;min-height:32px!important;max-height:32px!important;
 padding:0!important;margin:0!important;line-height:1!important;font-size:17px!important;
 border-radius:8px!important;white-space:nowrap!important;aspect-ratio:1/1!important;
}
/* Der Abstand zum Hauptheader gleitet mit dessen Ein- und Ausblenden. */
.finance-head,.head,.sticky-subnav,.sticky-header-group{transition:top .28s cubic-bezier(.22,1,.36,1)}

/* Hotfix 14: kompakter Kategorie-Akkordeon-Standard für Buchungslisten */
.booking-list .booking-category-header>td{padding:6px 9px!important;border:0!important;width:100%}
.booking-list .booking-category-header{background:var(--card-background-color,#1d2734)}
.booking-list .ft-list-group-toggle{display:flex!important;justify-content:space-between;align-items:center;width:100%;min-height:30px;gap:8px;text-align:left;border:0!important;background:transparent!important;color:var(--ft-sem-accent)!important;font-weight:750;padding:2px 3px!important}
.booking-list .ft-list-group-toggle>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.booking-list .ft-list-group-symbol{width:24px;height:24px;flex:0 0 24px;display:grid;place-items:center;border:1px solid var(--divider-color,#344154);border-radius:7px;font-size:17px}
.booking-list .ft-booking-group-item[hidden]{display:none!important}
@media(max-width:600px){
 .booking-list tbody>tr.booking-category-header{display:block!important;padding:5px 9px!important;margin:0 0 8px!important}
 .booking-list tbody>tr.booking-category-header>td{display:block!important;width:100%!important;padding:0!important}
 .booking-list tbody>tr.ft-booking-group-item[hidden]{display:none!important}
}

/* Hotfix 17: Buchungen nach Konto – zweizeilige 70/30-Karten ohne redundante Konto-/Planbezug-Zeile. */
.account-booking-list .scroll{overflow-x:hidden!important}
.account-booking-list table,.account-booking-list tbody{display:block!important;width:100%!important;max-width:100%!important;min-width:0!important}
.account-booking-list .booking-category-header{display:block!important;width:100%!important}
.account-booking-list .booking-category-header>td{display:block!important;width:100%!important}
.account-booking-list tbody>tr.account-booking-row{display:block!important;width:100%!important;max-width:100%!important;margin:0 0 11px!important;padding:0!important;border:1px solid var(--divider-color,#394657)!important;border-radius:12px!important;background:var(--card-background-color,#1d2734)!important;overflow:hidden!important}
.account-booking-list tbody>tr.account-booking-row>td.account-booking-card-cell{display:block!important;width:100%!important;max-width:100%!important;padding:0!important;border:0!important;white-space:normal!important}
.account-booking-card{padding:13px 14px 11px;min-width:0}
.account-booking-main{display:grid;grid-template-columns:minmax(0,7fr) minmax(92px,3fr);grid-template-areas:"title value" "category date";column-gap:12px;row-gap:5px;align-items:start;min-width:0}
.account-booking-title{grid-area:title;display:block!important;min-width:0!important;width:100%!important;max-width:100%!important;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;color:var(--primary-text-color,#e8edf3)!important;text-align:left!important;text-decoration:none!important;font-weight:650!important;line-height:1.35!important;overflow-wrap:anywhere!important}
.account-booking-value{grid-area:value;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;line-height:1.35}
.account-booking-category{grid-area:category;min-width:0;color:var(--secondary-text-color,#98a4b7);line-height:1.35;overflow-wrap:anywhere}
/* DEV2: transfers are neutral account movements, not income/expense. */
.account-booking-value.ft-transfer-in,.account-booking-category.ft-transfer-in{color:var(--ft-sem-transfer)!important}
.account-booking-value.ft-transfer-out,.account-booking-category.ft-transfer-out{color:var(--ft-sem-accent)!important}
.account-booking-date{grid-area:date;text-align:right;white-space:nowrap;color:var(--secondary-text-color,#98a4b7);font-variant-numeric:tabular-nums;line-height:1.35}
.account-booking-actions{margin-top:11px;padding-top:10px;border-top:1px solid var(--divider-color,#394657)}
.account-booking-actions .actions{justify-content:flex-start!important;gap:9px!important;flex-wrap:wrap!important}
.account-booking-actions .actions button{min-height:34px;padding:7px 10px}
.account-booking-list tbody>tr.booking-editor-row{display:block!important;width:100%!important;max-width:100%!important;margin:0 0 13px!important}
.account-booking-list tbody>tr.booking-editor-row>td{display:block!important;width:100%!important;max-width:100%!important;padding:0!important;border:0!important}
@media(max-width:520px){.account-booking-card{padding:12px}.account-booking-main{grid-template-columns:minmax(0,7fr) minmax(82px,3fr);column-gap:9px}.account-booking-title{font-size:14px!important}.account-booking-value,.account-booking-category,.account-booking-date{font-size:12px}}


/* DEV3: Buchungen nach Konto – Inhaber > Bank > Kontoname. */
.ft-by-account-owner{min-width:0;margin:0 0 14px;padding:10px 12px;border:1px solid var(--divider-color,#394657);border-radius:14px;background:var(--card-background-color,#1d2734)}
.ft-by-account-owner-toggle{width:100%;min-height:42px;padding:5px 2px!important;color:var(--primary-text-color,#e8edf3)!important;font-size:16px!important}
.ft-by-account-owner-content[hidden]{display:none!important}
.ft-by-account-owner-content{padding-top:10px;min-width:0}
.ft-by-account-bank{min-width:0;max-width:100%;margin:0 0 13px;padding:10px 12px 4px;border:1px solid var(--divider-color,#394657);border-radius:12px;box-sizing:border-box}
.ft-by-account-bank legend{padding:0 8px;color:var(--primary-text-color,#e8edf3);font-weight:750;font-size:14px;max-width:90%;overflow-wrap:anywhere}
.ft-by-account-account{min-width:0;margin:0 0 15px}
.ft-by-account-account+.ft-by-account-account{padding-top:13px;border-top:1px solid var(--divider-color,#394657)}
.ft-by-account-account-title{font-size:13px;font-weight:700;color:var(--secondary-text-color,#98a4b7);margin:0 0 10px;overflow-wrap:anywhere}
.ft-by-account-table{width:100%;min-width:0;max-width:100%;border-collapse:collapse}
@media(max-width:520px){.ft-by-account-owner{padding:8px}.ft-by-account-bank{padding:9px 8px 2px}.ft-by-account-owner-toggle{font-size:15px!important}}


/* DEV7: override the legacy .booking-list .ft-list-group-toggle flex rule.
   Both levels use the same right-anchored columns, independent of label length. */
.booking-list .ft-by-account-owner-toggle,.booking-list .ft-by-account-bank-toggle{
  display:grid!important;grid-template-columns:minmax(0,1fr) 184px 34px!important;
  column-gap:4px!important;align-items:center!important;justify-content:stretch!important;
  width:100%!important;min-width:0!important;box-sizing:border-box!important;
  min-height:44px!important;padding:3px 2px!important;gap:4px!important;text-align:left!important;
}
.ft-by-account-owner-name{min-width:0;overflow-wrap:anywhere;font-weight:750;color:var(--ft-sem-accent)}
.booking-list .ft-by-account-bank-toggle{min-height:44px!important}
.ft-by-account-bank-label{min-width:0}
.booking-list .ft-by-account-totals{
  display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;
  grid-template-rows:repeat(2,21px)!important;column-gap:5px!important;row-gap:1px!important;
  width:184px!important;min-width:0!important;justify-self:end!important;
  font-variant-numeric:tabular-nums;font-feature-settings:"tnum";
}
.booking-list .ft-by-account-totals>span{
  display:flex!important;align-items:center!important;justify-content:flex-end!important;
  width:100%;min-width:0;padding:0 1px!important;border:0!important;border-radius:0!important;
  background:transparent!important;white-space:nowrap;text-align:right!important;
  font-size:12px;line-height:1.05!important;font-weight:400!important;
}
.booking-list .ft-by-account-owner-toggle .ft-by-account-totals>span{font-weight:700!important}
.ft-by-account-total-income{color:#43c48a}
.ft-by-account-total-expense{color:#fa8d8d}
.ft-by-account-total-transfer-in{color:#14b8a6}
.ft-by-account-total-transfer-out{color:#a78bfa}
.ft-by-account-bank-content[hidden],.ft-by-account-owner-content[hidden]{display:none!important}
.ft-by-account-bank-content{padding-top:7px;min-width:0}
.booking-list .ft-by-account-owner-toggle .ft-list-group-symbol,
.booking-list .ft-by-account-bank-toggle .ft-list-group-symbol{justify-self:end!important;margin:0!important}
.ft-by-account-account .ft-by-account-table{table-layout:fixed}
.ft-by-account-account .account-booking-card-cell{width:100%;max-width:100%}
@media(max-width:520px){
 .booking-list .ft-by-account-owner-toggle,.booking-list .ft-by-account-bank-toggle{
   grid-template-columns:minmax(0,1fr) 166px 30px!important;column-gap:3px!important;gap:3px!important}
 .booking-list .ft-by-account-totals{width:166px!important}
 .booking-list .ft-by-account-totals>span{font-size:11px}
}
@media(max-width:360px){
 .ft-by-account-owner,.ft-by-account-bank{padding-left:6px!important;padding-right:6px!important}
 .booking-list .ft-by-account-owner-toggle,.booking-list .ft-by-account-bank-toggle{
   grid-template-columns:minmax(0,1fr) 148px 28px!important;column-gap:2px!important;gap:2px!important}
 .booking-list .ft-by-account-totals{width:148px!important}
 .booking-list .ft-by-account-totals>span{font-size:10px}
}

/* Ein einziges Auswahlkonzept: native Selects bleiben nur als Formularwert erhalten. */
.account-picker>.account-native,.account-picker>select.account-native{position:absolute!important;width:1px!important;height:1px!important;min-width:0!important;min-height:0!important;max-width:1px!important;padding:0!important;margin:0!important;opacity:0!important;pointer-events:none!important;overflow:hidden!important;clip-path:inset(50%)!important;border:0!important}
.account-picker{position:relative!important}
.history-filters{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,5fr);gap:8px;align-items:stretch}.history-filters label{min-width:0;grid-template-rows:auto 1fr}.history-filters .account-trigger{box-sizing:border-box;width:100%;height:40px;min-height:40px;max-height:40px;min-width:0;padding:3px 8px;gap:6px;font-size:12px}.history-filters .account-trigger span:first-child{flex:1 1 auto;min-width:0;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere;line-height:1.25;max-height:2.5em}.history-filters .account-trigger .account-chevron{flex:0 0 auto}@media(orientation:landscape) and (max-height:500px){.history-filters .account-trigger{height:36px;min-height:36px;max-height:36px;padding-block:2px}}.account-picker>.account-trigger{display:flex!important;width:100%!important;min-height:44px!important;align-items:center!important;justify-content:space-between!important;box-sizing:border-box!important}
.account-dialog-list .account-picker-row{min-height:44px!important}

/* Phase E.1: Zuordnungsfelder verwenden denselben Dialog wie Konto/Kategorie. */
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
 .ft-page-head>.controls,.ft-page-head>.month-controls{grid-column:1/-1;justify-content:flex-end!important;width:100%!important;padding-top:0!important}
 .ft-page-head .title{font-size:23px!important}
 .ft22-header-identity{padding-right:46px}
 .ft-header-search{right:auto;top:auto}
}
@media(max-width:380px){
 .ft-page-head>.controls,.ft-page-head>.month-controls{gap:5px!important}
 .ft-page-head>.controls button,.ft-page-head>.month-controls button{padding:7px!important}
}

/* compact, initially collapsed account-owner groups */
.ft-chronicle-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px}.ft-chronicle-heading h2{margin-bottom:5px}.ft-chronicle-heading .change-intro{margin:0}.ft-chronicle-switch{display:flex;gap:5px}.ft-chronicle-switch button{min-height:34px;padding:5px 10px}.ft-chronicle-switch button[aria-pressed="true"]{background:var(--primary-color,#4c9aff);color:var(--text-primary-color,#fff);border-color:transparent}.ft-compact-item{min-width:0;border-bottom:1px solid var(--divider-color,#394657)}.ft-compact-row{width:100%;min-width:0;display:grid;grid-template-columns:6.2em minmax(0,2fr) minmax(0,1.3fr) minmax(0,1fr) max-content 1em;align-items:center;gap:9px;text-align:left;border:0;border-radius:0;background:transparent;padding:5px 4px;min-height:36px;font-size:13px}.ft-compact-row span{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ft-compact-date{font-variant-numeric:tabular-nums;color:var(--secondary-text-color,#98a4b7)}.ft-compact-amount{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.ft-compact-detail{padding:4px 0 10px}.ft-compact-row:focus-visible,.ft-chronicle-switch button:focus-visible{outline:2px solid var(--primary-color,#4c9aff);outline-offset:2px}@media(max-width:700px){.ft-compact-row{grid-template-columns:5.8em minmax(0,1fr) max-content 1em;gap:5px}.ft-compact-account,.ft-compact-category{display:none}}@media(max-width:360px){.ft-compact-row{font-size:12px;grid-template-columns:5.5em minmax(0,1fr) max-content 1em}}
.ft-owner-group{min-width:0!important}
.ft-owner-group .ft-owner-head{display:flex!important;justify-content:space-between!important;align-items:center!important;gap:10px!important;margin:0!important}
.ft-owner-toggle{border:0!important;background:transparent!important;text-align:left!important;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:14px!important;padding:3px 0!important;min-width:0!important;flex:1 1 auto!important;min-height:38px!important;color:inherit!important}
.ft-owner-toggle>span:first-child{display:flex;flex-direction:column;gap:2px;min-width:0}
.ft-owner-toggle .eyebrow{font-size:10px;line-height:1.2;letter-spacing:.07em}
.ft-owner-title{font-size:17px;line-height:1.3;font-weight:700;overflow-wrap:anywhere}
.ft-owner-symbol{font-size:21px;font-weight:600;color:var(--secondary-text-color,#9baaba);min-width:23px;text-align:center}
.ft-owner-group>.owner-group-total{margin:2px 0 0!important;text-align:right!important;line-height:1.35!important}
.ft-owner-list[hidden]{display:none!important}
.ft-owner-list{margin-top:12px;min-width:0}
.ft-owner-group .owner-actions{flex:0 0 auto}
@media(max-width:440px){.ft-owner-group .owner-actions button{font-size:12px;padding:7px 9px;min-width:0}.ft-owner-title{font-size:16px}}

#edit-account-form .ft-debit-account-group{min-width:0;box-sizing:border-box;max-width:100%}.owner-toggle>span:first-child{min-width:0;overflow-wrap:anywhere}.ft-inflow{display:block;white-space:normal;overflow-wrap:anywhere;line-height:1.4;margin-top:4px;font-variant-numeric:tabular-nums}.wrap .ft-inflow.ft-inflow-warning,.wrap .ft-inflow.ft-inflow-missed{font-weight:750!important;border-inline-start:3px solid currentColor;padding:5px 7px;border-radius:5px;text-align:left}.wrap .ft-inflow.ft-inflow-warning{color:var(--ft-button-warn,var(--warning-color,#a35e00))!important;background:color-mix(in srgb,var(--ft-button-warn,var(--warning-color,#a35e00)) 12%,transparent)}.wrap .ft-inflow.ft-inflow-missed{color:var(--ft-button-bad,var(--error-color,#b00020))!important;background:color-mix(in srgb,var(--ft-button-bad,var(--error-color,#b00020)) 10%,transparent)}.ft-liquidity-icon{display:inline-grid;place-items:center;width:17px;height:17px;border-radius:50%;background:#c62828;color:#fff;font-size:12px;font-weight:800;line-height:1;vertical-align:middle}.ft-liquidity-warning{display:block;color:var(--error-color,#c62828);font-size:12px;line-height:1.35;margin-top:5px;overflow-wrap:anywhere}.ft-balance-total{text-align:right;font-size:26px;font-weight:700;margin:10px 0;font-variant-numeric:tabular-nums}.ft-balance-tail{display:flex;align-items:center;gap:10px;text-align:right;flex-shrink:0}.ft-balance-row{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;text-align:left;margin-top:8px}.ft-balance-row small,.ft-balance-row strong,.ft-change-grid>div>small,.ft-change-grid>div>strong{display:block}.ft-balance-row>span:first-child{min-width:0;overflow-wrap:anywhere}.ft-balance-tail strong{font-variant-numeric:tabular-nums}.ft-owner-head .ft-owner-toggle{width:100%}.ft-owner-list .account-name{flex:1;min-width:0}.ft-owner-list .account-line .ft-pencil{order:3;margin-left:auto}.ft-balance-total+.ft-change-grid>div{text-align:right}
.ft-month-overview .top{flex-wrap:wrap;align-items:center;gap:6px}.ft-month-plan-status{font-size:12px;color:var(--ft-card-muted,var(--secondary-text-color));text-align:right}.ft-month-flow{table-layout:fixed;width:100%;border-collapse:separate;border-spacing:0;font-size:clamp(11px,3vw,14px);line-height:1.35;margin:8px 0;min-width:0}.ft-month-flow th,.ft-month-flow td{padding:9px 3px!important;white-space:normal!important;overflow-wrap:anywhere;vertical-align:middle;border-bottom:1px solid var(--ft-divider,var(--divider-color));text-align:right;font-variant-numeric:tabular-nums}.ft-month-flow th:first-child{width:29%;text-align:left;font-weight:500;hyphens:auto;text-wrap:balance}.ft-month-flow thead th{font-weight:600;color:var(--ft-card-muted,var(--secondary-text-color));font-size:clamp(10px,2.7vw,13px)}.ft-month-flow .ft-month-result>*{background:color-mix(in srgb,var(--ft-card-accent,var(--primary-color)) 8%,transparent);font-weight:750}.ft-month-flow .ft-month-result>th{border-radius:8px 0 0 8px}.ft-month-flow .ft-month-result>td:last-child{border-radius:0 8px 8px 0}.ft-month-flow .ft-month-detail>*{font-size:.92em;color:var(--ft-card-muted,var(--secondary-text-color));padding-top:5px!important;padding-bottom:5px!important}.ft-month-flow .ft-month-delta>*{border-bottom:0}.ft-month-work{display:grid;gap:5px;font-size:12px;margin:12px 0;padding-top:10px;border-top:1px solid var(--ft-divider,var(--divider-color))}.ft-month-work h3{margin:0;font-size:14px}.ft-month-assignment{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 8px}.ft-month-assignment>span:first-child{grid-column:1/-1}.ft-month-assignment>span:not(:first-child){display:flex;justify-content:space-between;gap:4px;flex-wrap:wrap}.ft-month-assignment strong{font-variant-numeric:tabular-nums}.ft-month-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.ft-month-actions button{width:100%;min-width:0;white-space:normal;overflow-wrap:anywhere}.ft-closing-entry{display:block;white-space:normal;line-height:1.35;margin-top:4px}
.ft-change-tile .ft-change-before span{color:var(--secondary-text-color,#a0aec0)}
.ft-change-tile .ft-change-after span{color:var(--ft-sem-accent)}
${window.FTChronicleStyles||''}
.owner{border:1px solid var(--divider-color,#394657);border-radius:12px;margin:12px 0;overflow:hidden;min-width:0}.owner-toggle{width:100%;display:flex;align-items:center;justify-content:space-between;text-align:left;border:0;border-radius:0;gap:8px;padding:13px;background:var(--primary-background-color,#111827)}.owner-toggle strong{font-variant-numeric:tabular-nums}.owner-value,.finding-counts{display:flex;align-items:center;gap:12px;flex-shrink:0}.owner-symbol{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:1px solid var(--divider-color,#394657);border-radius:7px;font-size:18px;font-weight:700}.finding-counts{gap:14px;font-size:14px;font-weight:800;font-variant-numeric:tabular-nums}.owner-content{padding:10px;min-width:0}
button.ft-pencil,button.ft-trash{box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 32px!important;width:32px!important;min-width:32px!important;max-width:32px!important;height:32px!important;min-height:32px!important;max-height:32px!important;padding:0!important;margin:0!important;font-size:17px!important;line-height:1!important;border-radius:8px!important}button.ft-trash{color:var(--ft-button-bad)!important;border:1px solid var(--ft-button-bad)!important}

/* Category actions: fixed columns, wrapping labels only. */
.category-tree .category-tree-list{grid-template-columns:minmax(0,1fr);gap:0;margin:0}
.category-tree .category-owner{padding:0;height:auto}
.category-tree .category-owner>summary,.category-tree .category-archive>summary{display:flex;align-items:center;justify-content:space-between;overflow-wrap:anywhere;cursor:pointer}
.category-tree .category-owner[open]>summary{font-weight:650}
.category-tree .category-owner .owner-actions{display:grid;grid-template-columns:minmax(0,1fr) 32px 32px;gap:6px;align-items:center;margin:2px 0 6px}
.category-tree .category-owner .owner-actions [data-new-sub-group]{grid-column:1;grid-row:1}
.category-tree .category-children{padding:0 0 0 10px;margin:0 0 8px;min-width:0}
.category-tree .category-children .cat-row>span{min-width:0;overflow-wrap:anywhere;white-space:normal}
.category-tree .category-archive{margin-top:10px}
.category-tree [data-category-pane][hidden]{display:none!important}
.category-tree .proposal-register-panel{padding:6px 8px}
@media(max-width:420px){.category-tree .proposal-register-tabs{padding:0;gap:2px}.wrap .category-tree .proposal-kind-tab{font-size:clamp(10px,3vw,12px);padding-inline:1px!important}}
.category-tree .category-children .cat-row{display:grid;grid-template-columns:minmax(0,1fr) 32px 32px;gap:6px;align-items:center}
.category-tree .category-owner button[data-new-sub-group]{justify-self:start;max-width:100%;min-width:0;min-height:32px!important;padding:4px 8px!important;font-size:12px;line-height:1.25;white-space:normal;overflow-wrap:anywhere}
.category-tree .category-owner :is(.ft-pencil,.ft-trash){width:32px!important;height:32px!important;min-height:32px!important;margin:0!important;padding:5px!important}

${window.FTButtonStyles||''}
${window.FTDisclosureStyles||''}
/* Chronicle rows are flat list entries, not raised action buttons. */
.wrap .change-workspace button.ft-compact-row{box-sizing:border-box!important;width:100%!important;max-width:100%!important;min-width:0!important;height:auto!important;max-height:none!important;display:grid!important;place-items:initial!important;line-height:1.3!important;font-size:13px!important;border:0!important;border-radius:0!important;background:transparent!important;background-image:none!important;box-shadow:none!important;padding:5px 4px!important;min-height:36px!important;text-align:left!important}
.wrap .change-workspace button.ft-compact-row:active{box-shadow:none!important;background:color-mix(in srgb,var(--ft-card-accent) 9%,transparent)!important}
.wrap .change-workspace .ft-chronicle-switch button{box-shadow:none!important;background-image:none!important}
.wrap .change-workspace .ft-chronicle-switch button[aria-pressed=true]{box-shadow:none!important}
@media(max-width:360px){.wrap .change-workspace button.ft-compact-row{font-size:12px!important}}
</style>`;
      let body='';
      if(d){
        if(this.tab==='owners'){
          const owners=(this.accountOwners||[]).slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),'de',{sensitivity:'base'}));
          const ownerRows=owners.map(o=>{
            const editing=this.editOwnerName===o.name;
            return `<section class="panel"><div class="top"><div><div class="eyebrow">Kontoinhaber</div><h3 style="margin:4px 0 0">${this.esc(o.name)}</h3><small>${Number(o.account_count||0)} Konto/Konten zugeordnet</small></div><div class="owner-actions"><button type="button" data-edit-owner="${this.esc(o.name)}" class="ft-pencil" aria-label="${this.esc(o.name)} bearbeiten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-.8L19.2 8a2.1 2.1 0 0 0-3-3L5 16.2 4 20ZM14.5 6.7l2.8 2.8"/></svg></button><button type="button" data-delete-owner="${this.esc(o.name)}" class="ft-trash ft-trash" aria-label="${this.esc(o.name)} löschen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></svg></button></div></div>${editing?`<form id="edit-owner-form" class="category-inline"><input type="hidden" name="old_name" value="${this.esc(o.name)}"/><label>Name des Kontoinhabers<input name="name" maxlength="80" required value="${this.esc(o.name)}" autofocus/></label><div class="ft-harmonized-actions"><button type="submit" class="primary">Änderung speichern</button><button type="button" id="cancel-owner-edit">Abbrechen</button></div></form>`:''}</section>`;
          }).join('');
          body=`<section class="panel"><div class="top"><div><h2 style="margin:4px 0 0">Kontoinhaber</h2></div><button type="button" id="toggle-new-owner" aria-expanded="${this.newOwnerExpanded}">${this.newOwnerExpanded?'✕ Schließen':'＋ Kontoinhaber anlegen'}</button></div><p class="muted">Kontoinhaber strukturieren die Konten und alle Kontoauswahlen. Ein Inhaber kann erst gelöscht werden, wenn ihm kein Konto mehr zugeordnet ist.</p>${this.newOwnerExpanded?`<form id="new-owner-form" class="category-inline"><label>Name des Kontoinhabers<input name="name" maxlength="80" required autofocus placeholder="z. B. Haushalt"/></label><div class="ft-harmonized-actions"><button type="submit" class="primary">Kontoinhaber anlegen</button><button type="button" id="cancel-new-owner">Abbrechen</button></div></form>`:''}</section>${ownerRows||'<section class="panel"><p class="muted">Noch keine Kontoinhaber vorhanden. Für die Ersteinrichtung zuerst einen Kontoinhaber anlegen.</p></section>'}`;
        }
        if(this.tab==='accounts'){
          const sorted=this.rankAccounts(accounts),owners=this.ownerNames(accounts),storedOwners=(this.accountOwners||[]).map(o=>o.name).filter(Boolean),types=this.accountTypes();
          const groups=owners.map(owner=>{const list=sorted.filter(a=>this.owner(a)===owner);if(!list.length)return '';let previous='';return `<section class="panel ft-owner-group"><div class="top ft-owner-head"><button type="button" class="ft-owner-toggle" data-account-collapse="${this.esc(owner)}" aria-expanded="${!!this.accountGroupOpen[owner]}" aria-label="${this.esc(owner)} Konten ${this.accountGroupOpen[owner]?'einklappen':'aufklappen'}"><span><strong class="ft-owner-title">${this.esc(owner)}</strong></span><span class="ft-owner-symbol" aria-hidden="true">${this.accountGroupOpen[owner]?'−':'+'}</span></button></div><div class="ft-owner-list" ${this.accountGroupOpen[owner]?'':'hidden'}>${list.map(a=>{const bank=this.bank(a),heading=bank!==previous?`<div class="eyebrow" style="margin-top:9px;padding-bottom:3px">${this.esc(bank)}</div>`:'';previous=bank;const editing=this.editAccountId===a.id;return `${heading}<div class="account-line"><button type="button" data-favorite="${this.esc(a.id)}"  aria-label="Favorit ändern" title="Als Favorit markieren" style="padding:3px;border:0;background:transparent;color:${this.isFavorite(a)?'var(--ft-button-warn)':'var(--secondary-text-color,#98a4b7)'};font-size:21px">${this.isFavorite(a)?'★':'☆'}</button><button type="button" data-edit-account="${this.esc(a.id)}" class="ft-pencil" title="Kontodaten bearbeiten" aria-label="Kontodaten bearbeiten" style="padding:3px 7px"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-.8L19.2 8a2.1 2.1 0 0 0-3-3L5 16.2 4 20ZM14.5 6.7l2.8 2.8"/></svg></button><button type="button" data-delete-account="${this.esc(a.id)}" class="ft-trash ft-trash" title="Konto entfernen" aria-label="Konto entfernen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></svg></button><span class="account-name"><strong style="white-space:normal">${this.esc(this.accountLabel(a))}</strong><br><small>${this.esc(a.name)}</small></span></div>${editing?`<section class="panel" id="account-edit"><h2>Kontostammdaten bearbeiten</h2><p class="muted">Konto-ID bleibt unverändert. Änderungen an Eröffnungsdaten werden technisch auf bestehende Buchungen und Monatsabschlüsse geprüft.</p><form id="edit-account-form"><label>Kontoname<input name="name" maxlength="100" value="${this.esc(a.name)}" required/></label><label>Anzeigename (optional)<input name="display_name" maxlength="80" value="${this.esc(this.accountMeta[a.id]?.display_name||'')}" placeholder="Leer = Kontoname verwenden"/></label><label>Inhaber${this.masterPicker('edit-account-owner','owner',storedOwners,this.owner(a),'Kontoinhaber')}</label><label>Kontotyp${this.masterPicker('edit-account-type','account_type',types,this.accountType(a),'Kontotyp')}</label><label>Bank / Institut<input name="bank" maxlength="100" value="${this.esc(this.accountMeta[a.id]?.bank||'')}" placeholder="z. B. Sparkasse"/></label><label>Eröffnungsdatum<input name="opening_date" type="date" required value="${this.esc(a.opening_date)}"/></label><label>Eröffnungsbestand (€)<input name="opening_eur" inputmode="decimal" required value="${(Number(a.opening_cents||0)/100).toFixed(2)}"/></label><label>Maximal zulässige Kontodifferenz (€)<input name="tolerance_eur" type="number" min="0" max="1000000" step="0.01" required value="${((this.accountMeta[a.id]?.tolerance_cents||0)/100).toFixed(2)}"/><small class="muted">0,00 € = centgenauer Abgleich. Tolerierte Differenzen bleiben sichtbar.</small></label><fieldset class="ft-debit-account-group" style="border:1px solid var(--divider-color,#394657);border-radius:12px;padding:10px 12px"><legend style="padding:0 5px">Automatische Verbuchung</legend><label class="check-label" style="gap:8px"><input type="checkbox" name="automatic_debit" style="width:16px;height:16px;min-height:16px;flex:0 0 16px" ${this.accountMeta[a.id]?.automatic_debit?'checked':''}/> Für dieses Konto freigeben</label><small class="muted">Zusätzlich muss die einzelne Planposition freigegeben sein. Es erfolgt keine Bankabfrage.</small></fieldset><fieldset class="ft-debit-account-group" style="border:1px solid var(--divider-color,#394657);border-radius:12px;padding:10px 12px"><legend style="padding:0 5px">Kontostandsüberwachung</legend><label class="check-label" style="gap:8px"><input type="checkbox" name="monitor_enabled" style="width:16px;height:16px;min-height:16px;flex:0 0 16px" ${this.accountMeta[a.id]?.monitor_enabled?'checked':''}/> Überwachung und Push aktivieren</label><label>Warngrenze (€)<input name="monitor_threshold_eur" type="number" min="-1000000" max="1000000" step="0.01" required value="${(Number(this.accountMeta[a.id]?.monitor_threshold_cents??10000)/100).toFixed(2)}"/></label><small class="muted">Vorschau bis in drei Tage; Push benötigt die globale Freigabe und die Mitteilungszentrale.</small></fieldset><fieldset class="ft-debit-account-group" style="border:1px solid var(--divider-color,#394657);border-radius:12px;padding:10px 12px"><legend style="padding:0 5px">Mindestgeldeingang</legend><label class="check-label"><input type="checkbox" name="inflow_enabled" style="width:16px;height:16px;min-height:16px;flex:none" ${this.accountMeta[a.id]?.inflow_enabled?'checked':''}/> Monatlich überwachen</label><label>Monatsziel (€)<input type="number" name="inflow_goal" min="0" max="1000000" step="0.01" value="${((this.accountMeta[a.id]?.inflow_goal||0)/100).toFixed(2)}"/></label><label>Tage vor Monatsende (0 = aus)<input type="number" min="0" max="27" step="1" required name="inflow_days" value="${this.accountMeta[a.id]?.inflow_days??3}"/></label><label class="check-label"><input type="checkbox" name="inflow_final" style="width:16px;height:16px;min-height:16px;flex:none" ${(this.accountMeta[a.id]?.inflow_final??1)?'checked':''}/> Am Monatsende warnen</label><small class="muted">Gebuchte Einnahmen und eingehende Umbuchungen zählen. Versand über die globale Freigabe für Kontowarnungen.</small></fieldset><div class="ft-account-edit-actions"><div class="ft-account-action-row"><button type="button" data-ftir-settings="${this.esc(a.id)}">Verzinsung</button><button type="button" data-archive-account="${this.esc(a.id)}" class="ft-account-action-archive" title="Konto archivieren">Archivieren</button></div><div class="ft-account-action-row"><button type="button" id="cancel-account-edit">Abbrechen</button><button class="primary" type="submit">Kontodaten speichern</button></div></div></form></section>`:''}`;}).join('')}</div></section>`;}).join('');
          const newForm=this.newAccountExpanded?`<form id="new-account-form" class="category-inline"><label>Kontoname<input name="name" maxlength="100" required autofocus placeholder="z. B. Girokonto"/></label><label>Anzeigename (optional)<input name="display_name" maxlength="80" placeholder="Leer = Kontoname verwenden"/></label><label>Inhaber${this.masterPicker('new-account-owner','owner',storedOwners,storedOwners[0]||'','Kontoinhaber')}</label><label>Kontotyp${this.masterPicker('new-account-type','account_type',types,'Girokonto','Kontotyp')}</label><label>Bank / Institut<input name="bank" maxlength="100" placeholder="z. B. Sparkasse"/></label><label>Eröffnungsdatum<input name="opening_date" type="date" required value="${today}"/></label><label>Eröffnungsbestand (€)<input name="opening_eur" inputmode="decimal" required value="0.00"/></label><label>Maximal zulässige Kontodifferenz (€)<input name="tolerance_eur" type="number" min="0" max="1000000" step="0.01" required value="0.00"/></label><div class="ft-harmonized-actions"><button type="submit" class="primary" ${storedOwners.length?'':'disabled'}>Konto anlegen</button><button type="button" id="cancel-new-account">Abbrechen</button></div>${storedOwners.length?'':'<small class="muted">Vor dem ersten Konto muss unter „Kontoinhaber“ mindestens ein Inhaber angelegt werden.</small>'}</form>`:'';
          body=`<section class="panel"><div class="top"><div><div class="eyebrow">Kontenverwaltung</div></div><button type="button" id="toggle-new-account" aria-expanded="${this.newAccountExpanded}" ${storedOwners.length?'':'title="Zuerst Kontoinhaber anlegen"'}>${this.newAccountExpanded?'✕ Schließen':'＋ Konto anlegen'}</button></div><p class="muted account-note">Nach Inhaber, Bank und Kontoname sortiert. Konten können angelegt, bearbeitet und – solange keine Finanzdaten darauf verweisen – gelöscht werden.</p><div class="account-summary"><div><small>Konten</small><strong style="display:block;font-size:20px">${accounts.length}</strong></div><div><small>Kontoinhaber</small><strong style="display:block;font-size:20px">${storedOwners.length}</strong></div></div>${newForm}</section><div class="account-groups" style="display:block">${groups||'<section class="panel"><p class="muted">Noch keine Konten vorhanden.</p></section>'}</div>`;
        }
        if(this.tab==='accounts')body+=`<details class="panel"><summary>Archivierte Konten</summary>${(d.accounts||[]).filter(a=>!a.active).map(a=>`<div class="account-line"><span>${this.esc(this.accountLabel(a))}</span><button type="button" data-reactivate-account="${this.esc(a.id)}">Reaktivieren</button></div>`).join('')||'Keine archivierten Konten'}</details>`;
        if(this.tab==='categories'){
          const model=this.categoryAdmin||{groups:[],categories:[]};
          const groupOptions=(kind,chosen='')=>model.groups.filter(g=>g.kind===kind&&!g.archived).map(g=>`<option value="${this.esc(g.id)}" ${g.id===chosen?'selected':''}>${this.esc(g.name)}</option>`).join('');
          const kinds=[['expense','Ausgaben','Ausgabe'],['income','Einnahmen','Einnahme'],['saving_transfer','Umbuchungen','Umbuchung']];
          this.categoryTab??='expense';
          this.categoryOpen??=new Set();
          const makeGroup=g=>{
            const children=model.categories.filter(c=>c.group_id===g.id&&!c.archived).sort((a,b)=>a.sub_name.localeCompare(b.sub_name,'de'));
            const rows=children.map(c=>{
              const editor=this.editSubId===c.category_id?`<form class="category-inline" data-category-op="save_sub"><input type="hidden" name="category_id" value="${this.esc(c.category_id)}"/><label>Unterkategorie<input name="name" value="${this.esc(c.sub_name)}" required maxlength="100"/></label><label>Oberkategorie<select name="group_id" required>${groupOptions(c.kind,c.group_id)}</select></label><button class="primary">Speichern</button><button type="button" data-cancel-category>Abbrechen</button></form>`:'';
              return `<div class="cat-row"><span>${this.esc(c.sub_name)}</span><button type="button" data-edit-sub="${this.esc(c.category_id)}" class="cat-edit-mini ft-pencil" title="Unterkategorie bearbeiten" aria-label="${this.esc(c.sub_name)} bearbeiten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-.8L19.2 8a2.1 2.1 0 0 0-3-3L5 16.2 4 20ZM14.5 6.7l2.8 2.8"/></svg></button><button type="button" class="ft-trash" data-remove-category="${this.esc(c.category_id)}" aria-label="Unterkategorie löschen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></svg></button></div>${editor}`;
            }).join('')||'<p class="muted">Noch keine Unterkategorien</p>';
            const groupEditor=this.editGroupId===g.id?`<form class="category-inline" data-category-op="rename_group"><input type="hidden" name="group_id" value="${this.esc(g.id)}"/><label>Oberkategorie<input name="name" value="${this.esc(g.name)}" required maxlength="100"/></label><label>Typ<div class="account-picker"><select class="account-native" name="kind" id="category-edit-kind-${this.esc(g.id)}"><option value="expense" ${g.kind==='expense'?'selected':''}>Ausgabe</option><option value="saving_transfer" ${g.kind==='saving_transfer'?'selected':''}>Umbuchung</option><option value="income" ${g.kind==='income'?'selected':''}>Einnahme</option></select><button type="button" class="account-trigger" data-category-kind-picker="category-edit-kind-${this.esc(g.id)}" aria-haspopup="dialog"><span><strong id="category-edit-kind-${this.esc(g.id)}-title">${g.kind==='income'?'Einnahme':g.kind==='saving_transfer'?'Umbuchung':'Ausgabe'}</strong><small>Kategorietyp auswählen</small></span><span class="account-chevron">⌄</span></button></div></label><button class="primary">Speichern</button><button type="button" data-cancel-category>Abbrechen</button></form>`:'';
            const subEditor=this.newSubGroupId===g.id?`<form class="category-inline" data-category-op="add_sub"><input type="hidden" name="group_id" value="${this.esc(g.id)}"/><label>Neue Unterkategorie für ${this.esc(g.name)}<input name="name" maxlength="100" required autofocus/></label><div class="actions"><button class="primary">Unterkategorie anlegen</button><button type="button" data-cancel-new-sub>Abbrechen</button></div></form>`:'';
            return `<details class="category-owner" data-category-group="${this.esc(g.id)}" ${this.categoryOpen.has(g.id)?'open':''}><summary><span>${this.esc(g.name)}</span></summary><div class="owner-actions"><button type="button" data-new-sub-group="${this.esc(g.id)}" aria-label="Unterkategorie zu ${this.esc(g.name)} anlegen">＋ Unterkategorie</button><button type="button" data-edit-group="${this.esc(g.id)}" class="ft-pencil" aria-label="Oberkategorie bearbeiten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-.8L19.2 8a2.1 2.1 0 0 0-3-3L5 16.2 4 20ZM14.5 6.7l2.8 2.8"/></svg></button><button type="button" class="ft-trash" data-remove-group="${this.esc(g.id)}" aria-label="Oberkategorie löschen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></svg></button></div>${groupEditor}${subEditor}<div class="category-children">${rows}</div></details>`;
          };
          const groupRows=`<div class="proposal-register"><div class="proposal-register-tabs" role="tablist" aria-label="Kategorietyp">${kinds.map(([kind,label])=>`<button type="button" class="proposal-kind-tab" id="cat-tab-${kind}" data-category-tab="${kind}" role="tab" aria-selected="${kind===this.categoryTab}" tabindex="${kind===this.categoryTab?0:-1}" aria-controls="cat-pane-${kind}">${label}</button>`).join('')}</div>${kinds.map(([kind])=>{
            const groups=model.groups.filter(g=>g.kind===kind&&!g.archived).sort((a,b)=>a.name.localeCompare(b.name,'de'));
            return `<div class="proposal-register-panel" data-category-pane="${kind}" id="cat-pane-${kind}" role="tabpanel" aria-labelledby="cat-tab-${kind}" ${kind===this.categoryTab?'':'hidden'}><div class="category-tree-list">${groups.map(makeGroup).join('')||'<p class="muted">Keine Oberkategorien</p>'}</div></div>`;
          }).join('')}</div>`;
          body=`<section class="panel category-tree"><div class="top"><h2>Kategorien</h2><button type="button" id="toggle-new-group" aria-expanded="${this.newGroupExpanded}">${this.newGroupExpanded?'✕ Schließen':'＋ Oberkategorie anlegen'}</button></div>${this.newGroupExpanded?`<form class="category-inline" data-category-op="add_group"><label>Name<input name="name" maxlength="100" required/></label><label>Typ<div class="account-picker"><select class="account-native" name="kind" id="category-new-kind">${kinds.map(([kind,,label])=>`<option value="${kind}" ${kind===this.categoryTab?'selected':''}>${label}</option>`).join('')}</select><button type="button" class="account-trigger" data-category-kind-picker="category-new-kind" aria-haspopup="dialog"><span><strong id="category-new-kind-title">${kinds.find(([kind])=>kind===this.categoryTab)[2]}</strong><small>Kategorietyp auswählen</small></span><span class="account-chevron">⌄</span></button></div></label><button class="primary">Oberkategorie anlegen</button></form>`:''}${groupRows}<details class="category-archive"><summary>Archivierte Kategorien</summary>${model.groups.filter(g=>g.archived).map(g=>`<div class="cat-row"><span>${this.esc(g.name)}</span><button data-restore-group="${this.esc(g.id)}">Reaktivieren</button></div>`).join('')}${model.categories.filter(c=>c.archived&&!model.groups.find(g=>g.id===c.group_id)?.archived).map(c=>`<div class="cat-row"><span>${this.esc(c.group_name+' · '+c.sub_name)}</span><button data-restore-category="${this.esc(c.category_id)}">Reaktivieren</button></div>`).join('')}</details></section>`;
        }
        if(this.tab==='proposals'){
          const proposals=this.proposals?.released?this.proposals.proposals.filter(p=>window.FTFilters?.matches(this,p)!==false):[];
          const selected=proposals.find(x=>x.source_name===this.proposalEdit?.name&&x.kind===this.proposalEdit?.kind);
          this.proposalStatusOpen??=new Set(['open']);
          const proposalMarkup=x=>{
            const plan=Math.abs(Number(x.planned_cents||0)),actual=Math.max(0,Number(x.actual_cents||0)),remaining=Math.max(0,Number(x.remaining_cents??(plan-actual)));
            const signed=value=>(x.kind==='expense'?-1:1)*Math.abs(Number(value||0));
            const pencil=x.status==='confirmed'||x.status==='skipped'?`<button type="button" data-proposal-afterwork="${this.esc(x.source_name)}" data-proposal-kind="${x.kind}" class="booking-pencil ft-pencil proposal-pencil" title="${x.status==='confirmed'?'Gebuchte Position nacharbeiten':'Entfallene Position nacharbeiten'}" aria-label="${x.status==='confirmed'?'Gebuchte Position nacharbeiten':'Entfallene Position nacharbeiten'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-.8L19.2 8a2.1 2.1 0 0 0-3-3L5 16.2 4 20ZM14.5 6.7l2.8 2.8"/></svg></button>`:'';
            const primaryAmount=x.status==='open'?remaining:x.status==='confirmed'?actual:plan;
            const primaryLabel=x.status==='open'?'Offen':x.status==='confirmed'?'Gebucht':'Plan';
            const secondary=x.status==='open'?(actual>0?`Plan ${this.money(signed(plan))} · bereits gebucht ${this.money(signed(actual))}`:`Planbetrag ${this.money(signed(plan))}`):x.status==='confirmed'?`Plan ${this.money(signed(plan))}${actual>plan?' · '+this.money(signed(actual-plan))+' über Plan':' · vollständig zugeordnet'}`:`Planbetrag ${this.money(signed(plan))}`;
            const proposalForm=this.proposalEdit?.name===x.source_name&&this.proposalEdit?.kind===x.kind&&x.status==='open'?`<section class="panel" id="proposal-form"><h2>Zahlung bestätigen</h2><p>${this.esc(selected.source_name)} · Plan: ${this.money(selected.planned_cents)} · bereits gebucht: ${this.money((selected.kind==='expense'?-1:1)*Math.abs(Number(selected.actual_cents||0)))} · offen: ${this.money((selected.kind==='expense'?-1:1)*Math.abs(Number(selected.remaining_cents??Math.abs(selected.planned_cents||0))))}</p><form id="confirm-proposal"><label>Tatsächliches Buchungsdatum<input type="date" name="booked" value="${this.esc(today.startsWith(d.month)?today:d.month+'-01')}" min="${this.esc(d.month)}-01" max="${this.esc(d.month)}-31" required/></label><label>${selected.kind==='saving_transfer'?'Ursprungskonto':'Abbuchungs- / Eingangskonto'}${this.accountPicker("proposal-account",accounts,selected.account_id||"")}</label>${selected.kind==='saving_transfer'?`<label>Zielkonto${this.accountPicker("proposal-target",accounts,selected.to_account_id||"")}</label><input type="hidden" name="booking_kind" value="saving_transfer">`:``}<label>Tatsächlicher Betrag (€)<input name="amount_eur" value="${(Math.abs(Number(selected.remaining_cents??selected.planned_cents??0))/100).toFixed(2).replace('.',',')}" inputmode="decimal" required/></label><label>Beschreibung<input name="description" maxlength="240" value="${this.esc(selected.source_name)}" required/></label>${selected.kind!=='saving_transfer'?`<label>Buchungsart<select name="booking_kind" id="proposal-kind"><option value="expense" ${selected.kind==='expense'?'selected':''}>Ausgabe</option><option value="income" ${selected.kind==='income'?'selected':''}>Einnahme</option></select></label><label>Kategorie${this.categoryPicker(categories.filter(c=>c.kind===selected.kind),selected.category_id||'','proposal-category')}</label>`:`<label>Kategorie${this.categoryPicker(categories.filter(c=>c.kind==='saving_transfer'&&!c.archived),selected.category_id||'','proposal-category','saving_transfer')}</label>`}<button type="submit" class="primary">✓ Als Ist-Buchung übernehmen</button><button type="button" id="cancel-proposal">Abbrechen</button></form></section>`:'';
            const openActions=x.status==='open'?`<div class="actions proposal-open-actions"><button data-proposal-edit="${this.esc(x.source_name)}" data-proposal-kind="${x.kind}" class="primary">✓ Prüfen & bestätigen</button>${actual===0?`<button data-proposal-skip="${this.esc(x.source_name)}" data-proposal-kind="${x.kind}">Entfällt</button>`:''}</div>`:'';
            return `<fieldset class="panel proposal-item"><legend class="proposal-name"><strong>${this.esc(x.source_name)}</strong></legend><div class="proposal-summary ${x.status==='open'?'proposal-summary-open':''}">${openActions}<div class="proposal-line"><div class="proposal-tail"><span class="proposal-values"><strong class="proposal-amount ${x.kind==='income'?'positive':'negative'}">${primaryLabel}: ${this.money(signed(primaryAmount))}</strong><small class="muted">${secondary}</small></span>${pencil}</div></div></div>${proposalForm}</fieldset>`;
          };
          const statusGroups=[['open','Zu prüfen'],['confirmed','Zuordnung erfasst'],['skipped','Entfallen']];
          const kindTabs=[['expense','Ausgaben'],['income','Einnahmen'],['transfer','Umbuchungen']];
          const kindOf=x=>x.kind==='expense'?'expense':x.kind==='income'?'income':['saving_transfer','transfer'].includes(x.kind)?'transfer':null;
          const activeKind=kindTabs.some(([id])=>id===this.proposalKindTab)?this.proposalKindTab:'expense';
          const displayed=proposals.filter(x=>kindOf(x)===activeKind||(activeKind==='expense'&&!kindOf(x)));
          const tabs=kindTabs.map(([id,label])=>`<button type="button" role="tab" id="proposal-tab-${id}" class="proposal-kind-tab" data-proposal-tab="${id}" aria-selected="${id===activeKind}" aria-controls="proposal-tab-panel" tabindex="${id===activeKind?'0':'-1'}">${label}</button>`).join('');
          const statusButtons=statusGroups.map(([status,label])=>{const count=displayed.filter(x=>x.status===status).length;return `<button type="button" class="proposal-status-button" data-proposal-status="${status}" aria-pressed="${this.proposalStatusOpen.has(status)}">${label} (${count})</button>`;}).join('');
          const grouped=`<div class="proposal-register"><div class="proposal-register-tabs" role="tablist" aria-label="Buchungsart">${tabs}</div><section id="proposal-tab-panel" class="proposal-register-panel" role="tabpanel" aria-labelledby="proposal-tab-${activeKind}"><div class="proposal-status-buttons" role="group" aria-label="Status der Buchungsvorschläge">${statusButtons}</div>`+statusGroups.map(([status,label])=>{
            const items=displayed.filter(x=>x.status===status).sort((a,b)=>String(a.source_name||'').localeCompare(String(b.source_name||''),'de',{sensitivity:'base'}));
            const known=items.filter(x=>kindOf(x));const other=items.filter(x=>!kindOf(x));
            const fallback=other.length?`<section class="proposal-kind-group"><div class="proposal-kind-head"><span>Weitere Positionen · Art nicht zugeordnet</span><small>${other.length} ${other.length===1?'Position':'Positionen'}</small></div>${other.map(proposalMarkup).join('')}</section>`:'';
            return `<div class="proposal-status-list" aria-label="${label}" ${this.proposalStatusOpen.has(status)?'':'hidden'}>${known.map(proposalMarkup).join('')}${fallback}${items.length?'':'<p class="muted proposal-empty">Keine Positionen in diesem Status.</p>'}</div>`;
          }).join('')+`</section></div>`;
          const afterworkProposal=this.proposalAfterwork?proposals.find(x=>x.source_name===this.proposalAfterwork.name&&x.kind===this.proposalAfterwork.kind):null;
          const afterworkLinks=afterworkProposal?.linked_transactions||[];
          const afterworkTx=afterworkProposal?.status==='confirmed'?(this.proposalAfterwork?.transaction||null):null;
          const afterworkEditable=afterworkTx?editable(afterworkTx):false;
          const linkedChoiceMarkup=afterworkLinks.length?`<div class="proposal-linked-list">${afterworkLinks.map(link=>`<div class="proposal-linked-row"><span><strong>${this.esc(link.description||'Buchung')}</strong><small>${this.esc(window.FTDisplayDate(link.booked,true))} · dieser Planposition zugeordnet ${this.money((afterworkProposal.kind==='expense'?-1:1)*Math.abs(Number(link.linked_cents||0)))}</small></span><button type="button" class="ft-pencil" data-proposal-afterwork-transaction="${this.esc(link.transaction_id)}" title="Buchung bearbeiten" aria-label="Buchung bearbeiten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-.8L19.2 8a2.1 2.1 0 0 0-3-3L5 16.2 4 20ZM14.5 6.7l2.8 2.8"/></svg></button></div>`).join('')}</div>`:'';
          const afterworkModal=afterworkProposal?`<div class="proposal-afterwork-modal" role="dialog" aria-modal="true" aria-label="${afterworkProposal.status==='confirmed'?'Gebuchte Position nacharbeiten':'Entfallene Position nacharbeiten'}"><div class="proposal-afterwork-backdrop" data-proposal-afterwork-close></div><section class="proposal-afterwork-dialog"><div class="top"><div><div class="eyebrow">Vorschläge aus Planung</div><h2>${afterworkProposal.status==='confirmed'?'Gebuchte Position nacharbeiten':'Entfallene Position nacharbeiten'}</h2></div><button type="button" data-proposal-afterwork-close aria-label="Schließen">×</button></div><div class="afterwork-note"><strong>${this.esc(afterworkProposal.source_name)}</strong><br><small>Plan ${this.money(afterworkProposal.planned_cents)} · zugeordnet ${this.money((afterworkProposal.kind==='expense'?-1:1)*Math.abs(Number(afterworkProposal.actual_cents||0)))}</small></div>${afterworkProposal.status==='confirmed'?(afterworkTx?(afterworkEditable?` ${this.bookingEditorMarkup(afterworkTx,accounts,categories)}${afterworkLinks.length>1?'<button type="button" data-proposal-afterwork-back>Andere Buchung wählen</button>':''}`:`<p class="muted">Die ausgewählte Ist-Buchung ist durch einen Monatsabschluss gesperrt und kann hier nicht verändert werden.</p><div class="actions">${afterworkLinks.length>1?'<button type="button" data-proposal-afterwork-back>Andere Buchung wählen</button>':''}<button type="button" data-proposal-afterwork-close>Schließen</button></div>`):`${afterworkLinks.length>1?'<p>Mehrere Ist-Buchungen sind mit dieser Planposition verknüpft. Bitte die zu bearbeitende Buchung auswählen.</p>':afterworkLinks.length===1?'<p>Die zugeordnete Ist-Buchung auswählen und nacharbeiten.</p>':'<p class="muted">Keine aktive Ist-Buchung konnte zu dieser Planposition aufgelöst werden.</p>'}${linkedChoiceMarkup}<div class="actions"><button type="button" data-proposal-afterwork-close>Schließen</button></div>`):`<p>Für eine entfallene Position existiert keine Ist-Buchung. Die Nacharbeit setzt ausschließlich die Entscheidung zurück; anschließend kann die Position erneut geprüft und gebucht werden.</p><div class="actions"><button type="button" class="primary" data-proposal-reopen>Zurück auf offen</button><button type="button" data-proposal-afterwork-close>Schließen</button></div>`}</section></div>`:'';
          body=`<section class="panel proposal-workspace"><h2>Anstehende Buchungen</h2><p class="muted">Vorschläge aus dem freigegebenen Plan. Ein Restbetrag allein bedeutet noch keine fällige Zahlung.</p>${this.proposals?.released?grouped:'<p class="muted">Für diesen Monat ist kein freigegebener Plan vorhanden. Erst nach Freigabe erscheinen Buchungsvorschläge.</p>'}</section>${afterworkModal}`;

        }
        if(this.tab==='audit'){
          const filters=this.historyFilters();
          const events=(this.audit?.events||[]).filter(event=>this.historyMatches(event.account_ids||[])&&(this.historyAccount||this.historyOwner||window.FTFilters?.matches(this,event,false)!==false)).slice().sort((a,b)=>String(b.at||'').localeCompare(String(a.at||'')));
          this.changeGroupsOpen??=new Set();
          const groupOrder=['account','amount','category','plan_position','date','description','kind','void'];
          const groupLabels={account:'Konto',amount:'Wert',category:'Kategorie',plan_position:'Planposition',date:'Datum',description:'Beschreibung',kind:'Buchungsart',void:'Storno'};
          const dateTimeLabel=value=>{const d=new Date(value);return Number.isNaN(d.getTime())?'':d.toLocaleString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});};
          const valueText=(event,value)=>{if(value===null||value===undefined||value==='')return '—';if(event.change_type==='amount'){const cents=Number(value);return Number.isFinite(cents)?this.money(cents):String(value);}if(event.change_type==='date'){const d=new Date(String(value)+'T00:00:00');return Number.isNaN(d.getTime())?String(value):d.toLocaleDateString('de-DE');}return String(value);};
          const eventMarkup=event=>{const before=valueText(event,event.before_text),after=valueText(event,event.after_text);const bookingDate=event.booked?window.FTDisplayDate(event.booked,true):'—';return `<article class="change-card change-audit-card ft-change-tile"><div class="change-head"><div class="change-subject">${this.esc(event.subject||'Buchung')}</div>${event.change_type==='void'?'':this.changeEditButton(event.transaction_id)}</div><div class="ft-change-grid"><div class="ft-change-cell ft-change-before"><small>Vorher</small><span>${this.esc(before)}</span></div><div class="ft-change-cell ft-change-after"><small>Nachher</small><span>${this.esc(after)}</span></div><div class="ft-change-cell"><small>Änderungsgrund</small><span>${this.esc(event.reason||'—')}</span></div><div class="ft-change-cell ft-change-right"><small>Geändert von</small><span>${this.esc(event.actor_name||'Nicht erfasst')}</span></div></div><div class="ft-change-footer"><div class="ft-change-cell"><small>Geändert am</small><span>${this.esc(dateTimeLabel(event.at))}</span></div><div class="ft-change-cell ft-change-right"><small>Buchungsdatum</small><span>${this.esc(bookingDate)}</span></div></div></article>`;};
          const grouped=groupOrder.map(type=>({type,label:groupLabels[type],events:events.filter(e=>e.change_type===type)})).filter(g=>g.events.length);
          const other=events.filter(e=>!groupOrder.includes(e.change_type));if(other.length)grouped.push({type:'other',label:'Weitere Änderungen',events:other});
          const feed=grouped.map(group=>{const open=this.changeGroupsOpen.has(group.type);return `<section class="change-type-group"><button type="button" class="change-type-toggle" data-change-group="${this.esc(group.type)}" aria-expanded="${open}"><span><strong>${this.esc(group.label)}</strong><small>${group.events.length} ${group.events.length===1?'Änderung':'Änderungen'}</small></span><span class="change-type-symbol" aria-hidden="true">${open?'−':'+'}</span></button><div class="change-type-list" ${open?'':'hidden'}>${group.events.map(eventMarkup).join('')}</div></section>`;}).join('');
          body=filters+`<section class="panel change-workspace"><div><h2>Buchungsänderungen</h2><p class="change-intro">Nur nachträgliche Änderungen an bestehenden Buchungen. Neuanlagen werden nicht aufgeführt. Die Gruppen sind nach Änderungsinhalt gegliedert und innerhalb jeder Gruppe nach Änderungszeitpunkt sortiert.</p></div>${events.length?feed:'<div class="change-empty">Keine nachträglichen Buchungsänderungen für die aktuelle Auswahl.</div>'}${this.audit?.truncated?'<p class="muted">Es werden maximal 500 Änderungen angezeigt.</p>':''}</section>`;
        }
        if(this.tab==='balances')body=this.renderBalances(d);
        if(this.tab==='summary')body=this.renderMonthSummary(d);
        if(this.tab==='changes')body=this.historyFilters()+this.renderBookingChronicle(d);
        if(['overview','summary','changes'].includes(this.tab)){
          const previousBody=body;
          const ordered=this.rankAccounts(accounts), preferred=ordered.find(a=>a.id===this.preference('account')&&this.paymentAccount(a))||ordered.find(a=>this.isFavorite(a)&&this.paymentAccount(a))||ordered.find(a=>this.paymentAccount(a));
          const source=preferred?.id||'';
          body=`<section class="panel quick-panel"><div class="top"><div><h2 style="margin:3px 0">Buchungen</h2></div><button type="button" class="primary ft22-main-create" id="toggle-quick" aria-haspopup="dialog" aria-expanded="${this.quickExpanded}">＋ Neue Buchung</button></div>${this.quickExpanded?`<div class="quick-create ${this.quickModal?'ft22-quick-modal':''}" ${this.quickModal?'role="dialog" aria-modal="true" aria-label="Neue Buchung"':''}>${this.quickModal?'<button type="button" class="ft22-quick-backdrop" data-ft22-close-quick aria-label="Buchungserfassung schließen"></button>':''}<div class="top"><h2>Neue Buchung</h2><button type="button" class="ft22-quick-close" data-ft22-close-quick aria-label="Buchungserfassung schließen">×</button></div>
          <div class="quick-tabs"><button type="button" data-quick-kind="expense" class="active">− Ausgabe</button><button type="button" data-quick-kind="income">+ Einnahme</button><button type="button" data-quick-kind="transfer">⇄ Umbuchung</button></div>
          <form id="quick-book" autocomplete="off"><input type="hidden" name="kind" id="quick-kind" value="expense"/>
          <label>Betrag (€)<input name="amount_eur" id="quick-amount" class="quick-amount" type="text" inputmode="text" autocomplete="off" placeholder="z. B. 120/3+5" required/><small id="quick-amount-result" aria-live="polite">Rechnung eingeben – Ergebnis wird als Betrag gebucht</small></label>
          <label>Beschreibung<input name="description" id="quick-description" maxlength="240" placeholder="z. B. REWE, Drogerie, Tankstelle" required/><small id="quick-category-hint" aria-live="polite">Beschreibung eingeben – Vorschläge aus bisherigen Buchungen.</small></label>
          <div class="quick-grid"><div class="account-field" id="quick-from-label"><span class="account-field-label">Zahlungskonto</span>${this.accountPicker("quick-account",accounts,source)}</div>
          <div class="account-field" id="quick-category-label"><span class="account-field-label">Kategorie</span>${this.categoryPicker(categories.filter(c=>c.kind==='expense'))}</div>
          <div class="account-field" id="quick-to-label" hidden><span class="account-field-label">Zielkonto</span>${this.accountPicker("quick-target",accounts,ordered.find(a=>a.id!==source&&this.paymentAccount(a))?.id||"")}</div>
          </div><label>Buchungsdatum<input name="booked" id="quick-date" type="date" value="${defaultBookingDate(this.month)}" required/></label>
          <div id="quick-plan-box" class="quick-plan-box"><label>Planposition (optional)<div class="account-picker"><select class="account-native" id="quick-plan-position" name="plan_position_id"><option value="">Ohne Planbezug buchen</option></select><button type="button" class="account-trigger" data-plan-open="quick-plan-position" aria-haspopup="dialog"><span><strong id="quick-plan-title">Ohne Planbezug buchen</strong><small id="quick-plan-subtitle">Planposition auswählen</small></span><span class="account-chevron">⌄</span></button></div></label><small id="quick-plan-hint">Passende Positionen des Buchungsmonats werden vorgeschlagen. Die Zuordnung erfolgt beim Speichern.</small></div>
          <p class="muted account-note">Letztes Zahlungskonto, danach Favorit, wird vorausgewählt. Beschreibungen schlagen Kategorie und Planbezug anhand bisheriger Monate vor. Manuelle Auswahlen bleiben erhalten. Konten sind nach Inhaber und Typ sortiert; Favoriten stehen oben.</p>
          <details class="ft-quick-advanced"><summary>Als Monatsvorlage speichern (optional)</summary><label style="display:flex;align-items:center;gap:9px"><input type="checkbox" id="quick-as-template" style="width:auto">Als Planungsvorlage für ausgewählte Monate speichern</label><div id="quick-template-months" hidden><p class="muted">Jährlich wiederkehrende Kalendermonate (Januar–Dezember). Keine automatische Ist-Buchung.</p><style>.quick-month-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.quick-month-chip{display:flex;align-items:center;gap:7px;min-width:0;padding:9px 8px;border:1px solid var(--ft-divider);border-radius:9px;cursor:pointer}.quick-month-chip input{width:16px;height:16px;flex-shrink:0;margin:0}.quick-month-chip span{font-size:12px;white-space:normal}@media(max-width:420px){.quick-month-grid{gap:5px}.quick-month-chip{padding:7px 4px;gap:4px}}
button.ft-pencil,button.ft-trash{box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 32px!important;width:32px!important;min-width:32px!important;max-width:32px!important;height:32px!important;min-height:32px!important;max-height:32px!important;padding:0!important;margin:0!important;font-size:17px!important;line-height:1!important;border-radius:8px!important}button.ft-trash{color:var(--ft-button-bad)!important;border:1px solid var(--ft-button-bad)!important}
</style><div class="quick-month-grid">${Array.from({length:12},(_,i)=>{const m=String(i+1).padStart(2,'0');return `<label class="quick-month-chip"><input type="checkbox" name="template_month" value="${m}"><span>${new Date(2024,i,1).toLocaleDateString('de-DE',{month:'short'})}</span></label>`;}).join('')}</div></div></details></form><div class="ft22-quick-footer"><button type="submit" form="quick-book" class="primary" id="quick-save" ${accounts.length?'':'disabled'}>✓ Ausgabe buchen</button></div></div>`:''}`;
          body+=previousBody;
        }
        if(this.tab==='overview')body+=this.renderPlanWorkspace();
      }
      const previousTabScroll=this._tabScrollLeft??this.shadowRoot.querySelector('.tabs')?.scrollLeft??0;

      this.shadowRoot.innerHTML=style+stage22Style+`<style>${window.FTSafeAreaStyles||''}</style>`+`<main class="wrap"><div class="sticky-header-group"><header class="top finance-head ft-page-head"><button type="button" class="ha-sidebar-toggle" data-ha-sidebar title="Home-Assistant-Seitenleiste öffnen" aria-label="Home-Assistant-Seitenleiste einblenden">☰</button><div class="ft22-header-identity">${this.tab==='design'?`<div class="title">Design</div><div class="sub">Farben, Schrift und Schatten</div>`:this.context==='master'?`<div class="title">Einstellungen</div><div class="sub">${({accounts:'Kontenverwaltung',owners:'Kontoinhaber verwalten',categories:'Kategorien',notifications:'Benachrichtigungen'})[this.tab]||'Konten und Kategorien'}</div>`:`<div class="title">${this.workspace==='bookings'?'Buchungen':'Monat'}</div><div class="sub">${({summary:'Übersicht',overview:'Budgets',proposals:'Anstehende Buchungen',changes:'Buchungsliste',audit:'Änderungsprotokoll',balances:'Kontostände'})[this.tab]||'Buchungen'}</div>`}</div>${this.context==='master'?'':`<div class="month-controls"><button type="button" id="prev-month" title="Vorheriger Monat" aria-label="Vorheriger Monat"><svg data-ft-month-icon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg></button>${this.monthPickerMarkup()}<select id="month" aria-label="Monat auswählen">${this.monthChoices().slice().sort((a,b)=>b.localeCompare(a)).map(m=>`<option value="${this.esc(m)}" ${m===this.month?'selected':''}>${this.esc(this.label(m))}</option>`).join('')}</select><button type="button" id="next-month" title="Nächster Monat" aria-label="Nächster Monat"><svg data-ft-month-icon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.5 5 7 7-7 7"/></svg></button><button type="button" id="refresh-month" title="Ansicht aktualisieren" aria-label="Ansicht aktualisieren"><svg data-ft-month-icon viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-3M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14.5 3M20 20v-5h-5"/></svg></button><button type="button" id="header-booking-search" class="ft-header-search" aria-label="Buchungssuche" title="Buchungssuche"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path></svg></button></div>`}</header></div>${this.message?`<div class="notice">${this.esc(this.message)}</div>`:''}${this.tab==='notifications'?this.notificationMarkup():this.tab==='design'?this.designMarkup():d?body:'<section class="panel">Daten werden geladen …</section>'}${bookingModal}<div id="account-modal" class="account-modal" hidden></div></main>`;
      this.shadowRoot.querySelectorAll('[data-ux-nav]').forEach(b=>b.onclick=()=>{const id=b.dataset.uxNav;if(id==='actual'){this.dispatchEvent(new CustomEvent('ft-open-plan-actual',{bubbles:true,composed:true,detail:{month:this.month}}));return;}const target={summary:['ledger','summary'],overview:['ledger','overview'],proposals:['ledger','proposals'],balances:['ledger','balances'],bookings:['bookings','changes'],closing:['annual',''],annual:['annual',''],planning:['planning','planning'],analysis:['analysis','development']}[id];if(target)this.dispatchEvent(new CustomEvent('ft-ux-navigate',{bubbles:true,composed:true,detail:{view:target[0],sub:target[1]}}));});
      if(this.tab==='design')this.bindDesign();
      this.shadowRoot.getElementById('notification-retry')?.addEventListener('click',()=>this.loadNotifications());
      this.shadowRoot.querySelectorAll('[data-notification-event]').forEach(input=>input.addEventListener('change',async()=>{
        if(this._notificationBusy)return;
        this._notificationBusy=true;const key=input.dataset.notificationEvent,value=input.checked;this.render();
        try{this.notificationSettings=await this._hass.callWS({type:'finance_tracker/notifications',op:'save',data:{event:key,enabled:value}});this.message='Benachrichtigungseinstellung gespeichert';}
        catch(e){this.message=e.message||String(e);}
        finally{this._notificationBusy=false;if(this.tab==='notifications')this.render();}
      }));
      if(this.shadowRoot.querySelector('.tabs')){const nav=this.shadowRoot.querySelector('.tabs');nav.scrollLeft=previousTabScroll;nav.addEventListener('scroll',()=>{this._tabScrollLeft=nav.scrollLeft;},{passive:true});}
      this.shadowRoot.querySelectorAll('[data-ftir-settings]').forEach(b=>b.onclick=()=>{
        const account=accounts.find(a=>a.id===b.dataset.ftirSettings);
        if(account)window.FTInterest.settings(this,account,accounts,categories);
      });
      this.shadowRoot.querySelectorAll('[data-proposal-edit]').forEach(b=>b.addEventListener('click',()=>{this.proposalEdit={name:b.dataset.proposalEdit,kind:b.dataset.proposalKind};this.render();const form=this.shadowRoot.getElementById('proposal-form');if(!form){this.message='Bestätigungsformular konnte nicht geöffnet werden';this.render();return;}form.scrollIntoView({behavior:'smooth',block:'center'});}));
      this.shadowRoot.getElementById('edit-kind')?.addEventListener('change',e=>{const select=this.shadowRoot.getElementById('edit-category');if(!select)return;const eligible=categories.filter(c=>c.kind===e.target.value).sort((a,b)=>a.name.localeCompare(b.name,'de'));select.innerHTML='<option value="">Ohne Kategorie</option>'+this.options(eligible);const title=this.shadowRoot.getElementById('edit-category-title');if(title)title.textContent='Kategorie wählen';});
      this.shadowRoot.getElementById('proposal-afterwork-kind')?.addEventListener('change',e=>{const select=this.shadowRoot.getElementById('proposal-afterwork-category');if(!select)return;const eligible=categories.filter(c=>c.kind===e.target.value).sort((a,b)=>a.name.localeCompare(b.name,'de'));select.innerHTML='<option value="">Ohne Kategorie</option>'+this.options(eligible);const title=this.shadowRoot.getElementById('proposal-afterwork-category-title');if(title)title.textContent='Kategorie wählen';});
      this.shadowRoot.getElementById('proposal-kind')?.addEventListener('change',e=>{const select=this.shadowRoot.getElementById('proposal-category');if(!select)return;const eligible=categories.filter(c=>c.kind===e.target.value).sort((a,b)=>a.name.localeCompare(b.name,'de'));select.innerHTML='<option value="">Ohne Kategorie</option>'+this.options(eligible);const label=this.shadowRoot.getElementById('proposal-category-title');if(label)label.textContent='Kategorie wählen';});
      this.shadowRoot.getElementById('cancel-proposal')?.addEventListener('click',()=>{this.proposalEdit=null;this.render();});
      this.shadowRoot.querySelectorAll('[data-proposal-afterwork]').forEach(b=>b.addEventListener('click',async()=>{
        const proposal=this.proposals?.proposals?.find(x=>x.source_name===b.dataset.proposalAfterwork&&x.kind===b.dataset.proposalKind);if(!proposal)return;
        let transaction=null;
        const links=proposal.linked_transactions||[];
        const singleId=links.length===1?links[0].transaction_id:(links.length===0?proposal.transaction_id:null);
        if(proposal.status==='confirmed'&&singleId){
          transaction=(d.transactions||[]).find(t=>String(t.id)===String(singleId))||null;
          if(!transaction){try{transaction=(await this.api('transaction_detail',{id:singleId}))?.transaction||null;}catch(error){console.warn('Finance Tracker: gebuchte Vorschlagsposition nicht mehr auflösbar',error);}}
        }
        this.proposalAfterwork={name:proposal.source_name,kind:proposal.kind,transaction};this.render();
        requestAnimationFrame(()=>this.shadowRoot.querySelector('.proposal-afterwork-dialog input:not([type=hidden]),.proposal-afterwork-dialog button')?.focus({preventScroll:true}));
      }));
      this.shadowRoot.querySelectorAll('[data-proposal-afterwork-transaction]').forEach(b=>b.addEventListener('click',async()=>{
        try{const transaction=(await this.api('transaction_detail',{id:b.dataset.proposalAfterworkTransaction}))?.transaction||null;if(!transaction)throw Error('Buchung nicht gefunden');this.proposalAfterwork={...this.proposalAfterwork,transaction};this.render();requestAnimationFrame(()=>this.shadowRoot.querySelector('.proposal-afterwork-dialog input:not([type=hidden])')?.focus({preventScroll:true}));}
        catch(error){this.message='Buchung konnte nicht zur Nacharbeit geöffnet werden: '+(error.message||String(error));this.render();}
      }));
      this.shadowRoot.querySelectorAll('[data-proposal-afterwork-back]').forEach(b=>b.addEventListener('click',()=>{if(this.proposalAfterwork){this.proposalAfterwork={...this.proposalAfterwork,transaction:null};this.render();}}));
      this.shadowRoot.querySelectorAll('[data-proposal-afterwork-close]').forEach(b=>b.addEventListener('click',()=>{this.proposalAfterwork=null;this.render();}));
      this.shadowRoot.querySelector('[data-proposal-reopen]')?.addEventListener('click',async e=>{
        const proposal=this.proposals?.proposals?.find(x=>x.source_name===this.proposalAfterwork?.name&&x.kind===this.proposalAfterwork?.kind);if(!proposal)return;
        e.currentTarget.disabled=true;
        try{await this._hass.callWS({type:'finance_tracker/proposals',op:'decide',data:{action:'reopen',month:this.month,source_name:proposal.source_name,kind:proposal.kind}});this.proposalAfterwork=null;await this.refresh();this.proposalStatusOpen.add('open');this.proposalEdit={name:proposal.source_name,kind:proposal.kind};this.message='Entfallene Position wieder geöffnet';this.render();}
        catch(error){this.message=error.message||String(error);this.render();}
      });
      this.shadowRoot.querySelectorAll('[data-proposal-skip]').forEach(b=>b.addEventListener('click',async()=>{if(!await window.FTDialog.confirm('Vorschläge aus Planung','Diesen Zahlungsvorschlag als entfallen markieren?',{confirmText:'Entfällt'}))return;try{await this._hass.callWS({type:'finance_tracker/proposals',op:'decide',data:{action:'skip',month:this.month,source_name:b.dataset.proposalSkip,kind:b.dataset.proposalKind}});this.message='Vorschlag als entfallen markiert';this.proposalEdit=null;await this.refresh();}catch(e){this.message=e.message||String(e);this.render();}}));
      this.shadowRoot.getElementById('confirm-proposal')?.addEventListener('submit',async e=>{
        e.preventDefault();
        const form=e.currentTarget;
        const f=Object.fromEntries(new FormData(form));
        let amount;
        try{amount=Math.abs(this.cents(f.amount_eur));if(amount<=0)throw Error('Betrag muss größer als null sein');if(!f.account_id)throw Error('Bitte ein Konto wählen');if(f.booking_kind==='saving_transfer'&&(!f.to_id||f.to_id===f.account_id))throw Error('Bitte ein abweichendes Zielkonto wählen');if(!f.description?.trim())throw Error('Beschreibung fehlt');}
        catch(err){this.message=err.message||String(err);this.render();return;}
        const contextMonth=this.month;
        const source=this.proposals?.proposals?.find(x=>x.source_name===this.proposalEdit?.name&&x.kind===this.proposalEdit?.kind);
        const sourcePosition=source?.position_id||null;
        const canPropagate=Boolean(sourcePosition&&f.booking_kind===this.proposalEdit.kind&&f.booking_kind!=='saving_transfer');
        const proposal=this.proposalEdit;
        const modal=this.shadowRoot.getElementById('account-modal');
        if(!modal)return;
        let future=[];if(canPropagate){try{const planning=await (window.FTReadPlanning?.(this._hass,this.month,'periods')??this._hass.callWS({type:'finance_tracker/planning_v3',month:this.month}));future=(planning.periods||[]).filter(p=>p.status==='draft'&&p.period>this.month).map(p=>p.period).sort((a,b)=>a.localeCompare(b));}catch(_){future=[];}}
        let hasTemplate=false;
        if(canPropagate){try{const data=await this._hass.callWS({type:'finance_tracker/templates',op:'list',data:{}});const templates=data.templates||[];hasTemplate=templates.some(t=>t.position_id===sourcePosition||('tpl:'+t.id)===sourcePosition||t.id===sourcePosition);}catch(_){hasTemplate=false;}}
        if(!form.isConnected||this.month!==contextMonth||this.proposalEdit!==proposal)return;
        modal.classList.add('propagation-dialog');
        modal.innerHTML=`<div class="account-modal-backdrop" data-propagate-cancel></div><div class="account-dialog" role="dialog" aria-modal="true" aria-label="Buchung bestätigen und fortschreiben"><div class="account-dialog-head"><strong>Buchung bestätigen</strong><button type="button" data-propagate-cancel aria-label="Schließen">×</button></div><div class="propagation-body"><p>Diese Ist-Buchung jetzt speichern?</p><section class="propagation-options"><strong>${this.esc(f.description)} · ${this.money((f.booking_kind==='expense'?-1:1)*amount)}</strong><small>Die Buchung wird unabhängig von der Fortschreibung gespeichert.</small>${canPropagate?`<label><input type="checkbox" id="propagate-future" ${future.length?'':'disabled'}> Auch in zukünftige Planentwürfe übernehmen</label><div id="propagate-month-box" hidden><div class="propagation-months">${future.map(m=>`<label><input type="checkbox" name="propagate_month" value="${this.esc(m)}">${this.esc(this.label(m))}</label>`).join('')}</div><small>Nur nicht freigegebene Entwürfe werden geändert.</small></div><label><input type="checkbox" id="propagate-template" ${hasTemplate?'':'disabled'}> Zugehörige Monatsvorlage aktualisieren</label>${!hasTemplate?'<small>Keine zugehörige Vorlage vorhanden; eine Änderung ist hier nicht möglich.</small>':''}`:'<small>Bei abweichender Buchungsart ist keine automatische Fortschreibung möglich.</small>'}</section><div class="propagation-actions"><button type="button" data-propagate-cancel>Abbrechen</button><button type="button" class="primary" id="propagate-confirm">✓ Buchung speichern</button></div></div></div>`;
        modal.hidden=false;
        const dismiss=()=>{modal.hidden=true;modal.innerHTML='';modal.classList.remove('propagation-dialog');};
        modal.querySelectorAll('[data-propagate-cancel]').forEach(b=>b.addEventListener('click',dismiss));
        const futureCheckbox=modal.querySelector('#propagate-future');
        futureCheckbox?.addEventListener('change',()=>{modal.querySelector('#propagate-month-box').hidden=!futureCheckbox.checked;});
        modal.querySelector('#propagate-confirm').addEventListener('click',async ev=>{
          const button=ev.currentTarget;
          if(button.disabled||this._bookingBusy||this.month!==contextMonth)return;
          if(this.pendingBooking()){dismiss();await this.checkBookingReceipt();return;}
          if(!source||this.data?.booking_revision!==2){dismiss();await window.FTDialog.alert('Vorschlag prüfen','Bitte neu laden und den Vorschlag erneut prüfen.');return;}
          const chosen=futureCheckbox?.checked?[...modal.querySelectorAll('input[name="propagate_month"]:checked')].map(c=>c.value):[];
          if(futureCheckbox?.checked&&!chosen.length){this.message='Bitte Zielmonate wählen oder die Fortschreibung deaktivieren';dismiss();this.render();return;}
          button.disabled=true;this._bookingBusy=true;let committed=false;
          const updateTemplate=Boolean(modal.querySelector('#propagate-template')?.checked);
          try{
            const payload={action:'confirm',month:contextMonth,source_name:proposal.name,kind:proposal.kind,position_id:sourcePosition,expected_actual_cents:source?.actual_cents,expected_plan_cents:Math.abs(source?.planned_cents),booked:f.booked,account_id:f.account_id,to_account_id:f.to_id||null,amount_cents:amount,description:f.description,category_id:f.category_id||null,booking_kind:f.booking_kind};
            await this.persistBooking(payload,data=>this._hass.callWS({type:'finance_tracker/proposals',op:'decide',data}));
            committed=true;
            let message='Ist-Buchung erfolgreich übernommen';
            if(canPropagate&&(chosen.length||updateTemplate)){
              try{const result=await this._hass.callWS({type:'finance_tracker/templates',op:'propagate',data:{from_month:contextMonth,position_id:sourcePosition,months:chosen,template:updateTemplate,amount_cents:proposal.kind==='expense'?-amount:amount,category_id:f.category_id||null,account_id:f.account_id}});if(result.updated?.length)message+=' · Entwürfe aktualisiert: '+result.updated.join(', ');
                if(result.skipped?.length)message+=' · Übersprungen: '+result.skipped.join(', ');
                if(result.template_updated)message+=' · Monatsvorlage aktualisiert';}
              catch(err){message+=' · Achtung: Fortschreibung fehlgeschlagen: '+(err.message||String(err));}
            }
            if(this.month!==contextMonth||!modal.isConnected){await window.FTDialog.alert('Buchung gespeichert',message);return;}
            dismiss();this.proposalEdit=null;await this.refresh();
            if(this.month===contextMonth){this.message=[message,this.message].filter(Boolean).join(' · ');this.render();}
          }catch(err){
            dismiss();
            if(err.unknownBooking||committed){
              this.proposalEdit=null;
              await window.FTDialog.alert(committed?'Buchung gespeichert':'Speicherstatus unklar',committed?'Bitte neu laden und Fortschreibung prüfen. Nicht erneut buchen.':err.message);
            }else{this.message=err.message||String(err);this.render();}
          }finally{this._bookingBusy=false;}
        });
      });
      this.shadowRoot.querySelectorAll('[data-remove-category],[data-remove-group],[data-restore-category],[data-restore-group]').forEach(b=>b.addEventListener('click',async()=>{b.disabled=true;try{const gid=b.dataset.removeGroup||b.dataset.restoreGroup;const cid=b.dataset.removeCategory||b.dataset.restoreCategory;const data=gid?{group_id:gid}:{category_id:cid};const call=(op,data)=>this._hass.callWS({type:'finance_tracker/category_admin',op,data});const restore=!!(b.dataset.restoreGroup||b.dataset.restoreCategory);if(restore){if(!await window.FTDialog.confirm('Kategorie reaktivieren','Kategorie bzw. gesamte Gruppe reaktivieren?'))return;await call('restore',data);}else{const info=await call('inspect_remove',data);const archive=info.mode==='archive';const count=Object.values(info.references).reduce((a,b)=>a+b,0);if(!await window.FTDialog.confirm(archive?'Kategorie archivieren':'Kategorie löschen',`${archive?'Bestehende Referenzen bleiben erhalten ('+count+').':'Keine Verwendung gefunden. Endgültig löschen?'}${gid?' Betroffene Unterkategorien: '+info.children+'.':''}`))return;await call('remove',{...data,mode:info.mode});}await this.refresh();}catch(err){this.message=err.message||String(err);this.render();}finally{b.disabled=false;}}));
      const categoryTabs=[...this.shadowRoot.querySelectorAll('[data-category-tab]')];
      const chooseCategory=tab=>{
        this.categoryTab=tab.dataset.categoryTab;
        for(const t of categoryTabs){t.tabIndex=t===tab?0:-1;t.setAttribute('aria-selected',String(t===tab));}
        for(const pane of this.shadowRoot.querySelectorAll('[data-category-pane]'))pane.hidden=pane.dataset.categoryPane!==this.categoryTab;
        tab.focus({preventScroll:true});
      };
      categoryTabs.forEach((tab,i)=>{
        tab.addEventListener('click',()=>chooseCategory(tab));
        tab.addEventListener('keydown',e=>{
          const n=categoryTabs.length,next={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[e.key];
          if(Number.isInteger(next)){e.preventDefault();chooseCategory(categoryTabs[next]);}
        });
      });
      this.shadowRoot.querySelectorAll('[data-category-group]').forEach(group=>group.addEventListener('toggle',()=>{
        if(!group.isConnected)return;
        if(group.open)this.categoryOpen.add(group.dataset.categoryGroup);else this.categoryOpen.delete(group.dataset.categoryGroup);
      }));
      this.shadowRoot.querySelectorAll('[data-edit-group]').forEach(b=>b.addEventListener('click',()=>{this.editGroupId=b.dataset.editGroup;this.editSubId=null;this.render();}));
      this.shadowRoot.querySelectorAll('[data-edit-sub]').forEach(b=>b.addEventListener('click',()=>{this.editSubId=b.dataset.editSub;this.editGroupId=null;this.render();}));
      this.shadowRoot.querySelectorAll('[data-cancel-category]').forEach(b=>b.addEventListener('click',()=>{this.editSubId=null;this.editGroupId=null;this.render();}));
      this.shadowRoot.querySelectorAll('[data-category-op]').forEach(form=>form.addEventListener('submit',async ev=>{ev.preventDefault();const button=form.querySelector('button[type=submit],button.primary');if(button)button.disabled=true;try{const data=Object.fromEntries(new FormData(form));const result=await this._hass.callWS({type:'finance_tracker/category_admin',op:form.dataset.categoryOp,data});this.categoryAdmin=result;if(data.kind)this.categoryTab=data.kind;if(data.group_id)this.categoryOpen.add(data.group_id);this.editSubId=null;this.editGroupId=null;this.newSubGroupId=null;this.newGroupExpanded=false;await this.refresh();}catch(err){this.message=err.message||String(err);this.render();}}));
      this.shadowRoot.getElementById('toggle-quick')?.addEventListener('click',()=>{const open=!(this.quickExpanded&&this.quickModal);this.quickExpanded=open;this.quickModal=open;this.render();if(open)this.shadowRoot.getElementById('quick-amount')?.focus({preventScroll:true});});
      this.shadowRoot.querySelectorAll('[data-ft22-close-quick]').forEach(b=>b.addEventListener('click',()=>{this.quickExpanded=false;this.quickModal=false;this.render();}));
      this.shadowRoot.querySelectorAll('[data-balance-owner]').forEach(b=>b.addEventListener('click',()=>{const o=b.dataset.balanceOwner;this.balanceGroupsOpen[o]=!this.balanceGroupsOpen[o];this.render();}));
      this.shadowRoot.querySelectorAll('[data-balance-account]').forEach(b=>b.addEventListener('click',()=>this.openBalanceAction(accounts.find(a=>String(a.id)===b.dataset.balanceAccount))));
      this.shadowRoot.querySelectorAll('[data-account-collapse]').forEach(b=>b.addEventListener('click',()=>{const owner=b.dataset.accountCollapse;this.accountGroupOpen[owner]=!this.accountGroupOpen[owner];if(!this.accountGroupOpen[owner]){this.accountGroupEditing[owner]=false;this.editAccountId=null;}this.render();}));
      this.shadowRoot.querySelectorAll('[data-account-group]').forEach(b=>b.addEventListener('click',()=>{const owner=b.dataset.accountGroup;this.accountGroupOpen[owner]=true;this.accountGroupEditing[owner]=!this.accountGroupEditing[owner];this.editAccountId=null;this.render();}));
      this.shadowRoot.getElementById('toggle-new-account')?.addEventListener('click',()=>{this.newAccountExpanded=!this.newAccountExpanded;this.editAccountId=null;this.render();});
      this.shadowRoot.getElementById('cancel-new-account')?.addEventListener('click',()=>{this.newAccountExpanded=false;this.render();});
      this.shadowRoot.getElementById('toggle-new-owner')?.addEventListener('click',()=>{this.newOwnerExpanded=!this.newOwnerExpanded;this.editOwnerName=null;this.render();});
      this.shadowRoot.getElementById('cancel-new-owner')?.addEventListener('click',()=>{this.newOwnerExpanded=false;this.render();});
      this.shadowRoot.getElementById('cancel-owner-edit')?.addEventListener('click',()=>{this.editOwnerName=null;this.render();});
      this.shadowRoot.querySelectorAll('[data-edit-owner]').forEach(b=>b.addEventListener('click',()=>{this.editOwnerName=b.dataset.editOwner;this.newOwnerExpanded=false;this.render();}));
      this.shadowRoot.getElementById('new-owner-form')?.addEventListener('submit',async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));try{await this._hass.callWS({type:'finance_tracker/account_meta',op:'owner_add',data:{name:f.name}});this.newOwnerExpanded=false;this.message='Kontoinhaber angelegt';await this.refresh();}catch(err){this.message=err.message||String(err);this.render();}});
      this.shadowRoot.getElementById('edit-owner-form')?.addEventListener('submit',async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));try{await this._hass.callWS({type:'finance_tracker/account_meta',op:'owner_save',data:{old_name:f.old_name,name:f.name}});this.editOwnerName=null;this.message='Kontoinhaber gespeichert';await this.refresh();}catch(err){this.message=err.message||String(err);this.render();}});
      this.shadowRoot.querySelectorAll('[data-delete-owner]').forEach(b=>b.addEventListener('click',async()=>{const name=b.dataset.deleteOwner;if(!await window.FTDialog.confirm('Kontoinhaber löschen',`Kontoinhaber „${name}“ wirklich löschen? Dies ist nur möglich, wenn kein Konto mehr zugeordnet ist.`))return;try{await this._hass.callWS({type:'finance_tracker/account_meta',op:'owner_delete',data:{name}});this.editOwnerName=null;this.message='Kontoinhaber gelöscht';await this.refresh();}catch(err){this.message=err.message||String(err);this.render();}}));
      this.shadowRoot.getElementById('new-account-form')?.addEventListener('submit',async e=>{
        e.preventDefault();
        const form=e.currentTarget instanceof HTMLFormElement?e.currentTarget:null;
        if(!form){this.message='Kontoformular ist nicht verfügbar';this.render();return;}
        const f=Object.fromEntries(new FormData(form));

        let created=null;
        try{
          const opening=this.cents(f.opening_eur);
          const tolerance=Math.round(Number(f.tolerance_eur)*100);
          if(!Number.isFinite(tolerance)||tolerance<0)throw new Error('Ungültige Kontotoleranz');
          created=await this.api('add_account',{name:f.name,kind:this.ledgerKind(f.account_type),opening_cents:opening,opening_date:f.opening_date});
          const account={id:created.id,name:f.name};
          try{
            await this.saveAccountMeta(account,{display_name:f.display_name,owner:f.owner,account_type:f.account_type,bank:f.bank,tolerance_cents:tolerance,favorite:false});
          }catch(metaError){
            try{await this.api('delete_account',{id:created.id});}catch(rollbackError){console.error('Finance Tracker: Konto-Rollback fehlgeschlagen',rollbackError);}
            throw metaError;
          }
          this.newAccountExpanded=false;
          this.message='Konto angelegt';
          await this.refresh();
        }catch(err){this.message=err.message||String(err);this.render();}
      });
      this.shadowRoot.querySelectorAll('[data-master-picker]').forEach(b=>b.addEventListener('click',()=>this.openMasterPicker(b.dataset.masterPicker,b.dataset.masterPickerLabel||'Auswahl')));
      this.shadowRoot.getElementById('toggle-new-group')?.addEventListener('click',()=>{this.newGroupExpanded=!this.newGroupExpanded;this.render();});
      this.shadowRoot.querySelectorAll('[data-new-sub-group]').forEach(b=>b.addEventListener('click',()=>{this.newSubGroupId=this.newSubGroupId===b.dataset.newSubGroup?null:b.dataset.newSubGroup;this.render();}));this.shadowRoot.querySelectorAll('[data-cancel-new-sub]').forEach(b=>b.addEventListener('click',()=>{this.newSubGroupId=null;this.render();}));
      this.shadowRoot.querySelectorAll('[data-booking-group]').forEach(b=>b.addEventListener('click',()=>{const key=b.dataset.bookingGroup;const open=!this.expandedBookingGroups.has(key);if(open)this.expandedBookingGroups.add(key);else this.expandedBookingGroups.delete(key);b.setAttribute('aria-expanded',String(open));b.querySelector('.ft-list-group-symbol').textContent=open?'−':'+';const content=b.classList.contains('ft-by-account-bank-toggle')?b.parentElement?.querySelector('.ft-by-account-bank-content'):b.closest('.ft-by-account-owner')?.querySelector('.ft-by-account-owner-content');if(content)content.hidden=!open;this.shadowRoot.querySelectorAll('[data-booking-group-item]').forEach(r=>{if(r.dataset.bookingGroupItem===key)r.hidden=!open;});}));
      const chooseProposalTab=async id=>{
        if(!['expense','income','transfer'].includes(id)||id===(this.proposalKindTab||'expense')||this._proposalTabBusy)return;
        if(this.proposalEdit){const edit=this.proposalEdit;this._proposalTabBusy=true;let confirmed=false;try{confirmed=await window.FTDialog.confirm('Register wechseln','Ungespeicherte Eingaben für diesen Buchungsvorschlag verwerfen?');}finally{this._proposalTabBusy=false;}if(!confirmed||this.proposalEdit!==edit)return;this.proposalEdit=null;}
        this.proposalKindTab=id;this.render();[...this.shadowRoot.querySelectorAll('[data-proposal-tab]')].find(x=>x.dataset.proposalTab===id)?.focus({preventScroll:true});
      };
      this.shadowRoot.querySelectorAll('[data-proposal-tab]').forEach(b=>{
        b.addEventListener('click',()=>chooseProposalTab(b.dataset.proposalTab));
        b.addEventListener('keydown',e=>{const ids=['expense','income','transfer'],i=ids.indexOf(b.dataset.proposalTab);let n;if(e.key==='ArrowRight')n=(i+1)%ids.length;else if(e.key==='ArrowLeft')n=(i+ids.length-1)%ids.length;else if(e.key==='Home')n=0;else if(e.key==='End')n=ids.length-1;else return;e.preventDefault();chooseProposalTab(ids[n]);});
      });
      this.shadowRoot.querySelectorAll('[data-proposal-status]').forEach(b=>b.addEventListener('click',()=>{const status=b.dataset.proposalStatus;const open=!this.proposalStatusOpen.has(status);if(open)this.proposalStatusOpen.add(status);else this.proposalStatusOpen.delete(status);this.render();}));
      this.shadowRoot.querySelectorAll('[data-change-void]').forEach(b=>b.addEventListener('click',async()=>{
        try{await this.voidBooking(b.dataset.changeVoid);}catch(err){await window.FTDialog.alert('Buchung stornieren',err.message||String(err));}
      }));
      this.shadowRoot.querySelectorAll('[data-change-edit]').forEach(b=>b.addEventListener('click',async()=>{
        const tx=this.changeEditableTransaction(b.dataset.changeEdit);if(!tx)return;
        try{await this.openTransactionFromSearch(tx.id,'edit');}catch(err){await window.FTDialog.alert('Buchung',err.message||String(err));}
      }));
      this.shadowRoot.querySelectorAll('[data-change-group]').forEach(b=>b.addEventListener('click',()=>{const key=b.dataset.changeGroup;const open=!this.changeGroupsOpen.has(key);if(open)this.changeGroupsOpen.add(key);else this.changeGroupsOpen.delete(key);this.render();}));
      this.shadowRoot.querySelectorAll('[data-chronicle-view]').forEach(b=>b.addEventListener('click',()=>{this.chronicleView=b.dataset.chronicleView;this.chronicleDetail=null;this.render();[...this.shadowRoot.querySelectorAll('[data-chronicle-view]')].find(x=>x.dataset.chronicleView===this.chronicleView)?.focus({preventScroll:true});}));
      this.shadowRoot.querySelectorAll('[data-chronicle-detail]').forEach(b=>b.addEventListener('click',()=>{const id=b.dataset.chronicleDetail;this.chronicleDetail=String(this.chronicleDetail||'')===id?null:id;this.render();[...this.shadowRoot.querySelectorAll('[data-chronicle-detail]')].find(x=>x.dataset.chronicleDetail===id)?.focus({preventScroll:true});}));
      this.shadowRoot.querySelectorAll('[data-ft22-toggle]').forEach(b=>b.addEventListener('click',()=>{const id=b.dataset.ft22Toggle;this.planWorkspaceOpen??=new Set();const anchor=b.getBoundingClientRect().top;
        const scrollers=[];let node=this;
        while(node){if(node.scrollTop!==undefined&&node.scrollHeight>node.clientHeight+1)scrollers.push([node,node.scrollTop]);node=node.parentNode||node.getRootNode?.()?.host;}
        const pageY=window.scrollY;
        this.planWorkspaceOpen.has(id)?this.planWorkspaceOpen.delete(id):this.planWorkspaceOpen.add(id);
        this.render();
        for(const [el,top] of scrollers)el.scrollTop=top;
        window.scrollTo({top:pageY,behavior:'instant'});
        const current=Array.from(this.shadowRoot.querySelectorAll('[data-ft22-toggle]')).find(x=>x.dataset.ft22Toggle===id);
        if(current){const delta=current.getBoundingClientRect().top-anchor;
          const scrolling=scrollers.find(([el])=>el.scrollHeight>el.clientHeight+1);
          if(scrolling)scrolling[0].scrollTop+=delta;
          else if(Math.abs(delta)>1)window.scrollBy({top:delta,behavior:'instant'});
        }}));
      // HF10: Aktionsbuttons an den Ist-Zeilen der Kategorieansicht verwenden den bestehenden Buchungseditor und Stornoablauf.
      this.shadowRoot.querySelectorAll('[data-ft22-edit-booking],[data-ft22-void-booking]').forEach(b=>b.addEventListener('click',async()=>{
        const transactionId=b.dataset.ft22EditBooking||b.dataset.ft22VoidBooking;
        const action=b.hasAttribute('data-ft22-void-booking')?'void':'edit';
        try{await this.openTransactionFromSearch(transactionId,action);}
        catch(err){this.message='Buchungsaktion fehlgeschlagen: '+(err.message||String(err));await window.FTDialog.alert('Buchung',this.message);}
      }));
      this.shadowRoot.querySelectorAll('[data-ft22-book-plan]').forEach(b=>b.addEventListener('click',()=>{
        const position=(this.planActual?.positions||[]).find(p=>p.position_id===b.dataset.ft22BookPlan);
        if(!position||!this.monthListReady||!this.availablePlanMonths?.includes(this.month))return;
        this.quickExpanded=true;this.quickModal=true;this.render();
        const form=this.shadowRoot.getElementById('quick-book');
        form?.dispatchEvent(new CustomEvent('ft22-prefill-plan',{detail:{position_id:position.position_id}}));
        form?.querySelector('#quick-amount')?.focus({preventScroll:true});
      }));
      this.shadowRoot.querySelectorAll('[data-ft22-create]').forEach(b=>b.addEventListener('click',()=>{if(!this.monthListReady||!this.availablePlanMonths?.includes(this.month))return;this.quickExpanded=true;this.quickModal=true;this.render();const form=this.shadowRoot.getElementById('quick-book');const pos=form?.querySelector('#quick-plan-position');if(pos){pos.value=b.dataset.ft22Create;pos.dispatchEvent(new Event('change',{bubbles:true}));}form?.querySelector('#quick-amount')?.focus({preventScroll:true});}));

      this.shadowRoot.querySelector('[data-ha-sidebar]')?.addEventListener('click',()=>this.dispatchEvent(new Event('hass-toggle-menu',{bubbles:true,composed:true})));
 this.shadowRoot.getElementById('month-open')?.addEventListener('click',()=>this.openMonthGrid());
      this.shadowRoot.getElementById('month')?.addEventListener('change',e=>{this.month=e.target.value;this.message='';this.refresh();});for(const [id,step] of [['prev-month',-1],['next-month',1]])this.shadowRoot.getElementById(id)?.addEventListener('click',()=>{const d=new Date(Number(this.month.slice(0,4)),Number(this.month.slice(5))-1+step,1);this.month=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');this.refresh();});this.shadowRoot.getElementById('refresh-month')?.addEventListener('click',()=>{this.refresh();});
      this.shadowRoot.getElementById('header-booking-search')?.addEventListener('click',()=>{this.dispatchEvent(new CustomEvent('ft-booking-search',{bubbles:true,composed:true}));});
      this.shadowRoot.querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>{try{this.openBookingEditor(b.dataset.edit);}catch(e){window.FTDialog.alert('Buchung',e.message);}}));
      this.shadowRoot.querySelectorAll('[data-close-booking-edit]').forEach(b=>b.addEventListener('click',()=>{this.editId=null;this.render();}));
      this.shadowRoot.getElementById('cancel-edit')?.addEventListener('click',()=>{this.editId=null;this.proposalAfterwork=null;this.render();});
      this.shadowRoot.querySelectorAll('[data-void]').forEach(b=>b.addEventListener('click',async()=>{
        try{await this.voidBooking(b.dataset.void);}catch(err){await window.FTDialog.alert('Buchung stornieren',err.message||String(err));}
      }));
      this.shadowRoot.querySelectorAll('[data-edit-account]').forEach(b=>b.addEventListener('click',()=>{const a=accounts.find(x=>x.id===b.dataset.editAccount);if(!a)return;this.editAccountId=b.dataset.editAccount;this.render();const editor=this.shadowRoot.getElementById('account-edit');const row=editor?.previousElementSibling;if(row){row.style.scrollMarginTop='145px';row.scrollIntoView({behavior:'smooth',block:'start'});}else{editor?.scrollIntoView({behavior:'smooth',block:'nearest'});}}));
      this.shadowRoot.getElementById('cancel-account-edit')?.addEventListener('click',()=>{this.editAccountId=null;this.render();});
      this.shadowRoot.getElementById('edit-account-form')?.addEventListener('submit',async e=>{
        e.preventDefault();
        const form=e.currentTarget instanceof HTMLFormElement?e.currentTarget:null;
        if(!form){this.message='Kontenformular ist nicht verfügbar';this.render();return;}
        const a=accounts.find(x=>x.id===this.editAccountId);if(!a)return;
        const f=Object.fromEntries(new FormData(form));

        const automatic_debit=Boolean(form.elements.namedItem('automatic_debit')?.checked);
        try{
          const opening=this.cents(f.opening_eur);
          const tolerance=Math.round(Number(f.tolerance_eur)*100);
          if(!Number.isFinite(tolerance)||tolerance<0)throw new Error('Ungültige Kontotoleranz');
          const inflow_enabled=form.elements.namedItem('inflow_enabled').checked;
          const inflow_final=form.elements.namedItem('inflow_final').checked;
          const inflow_goal=this.cents(f.inflow_goal||'0'),inflow_days=Number(f.inflow_days);
          if(inflow_enabled&&!(inflow_goal>0))throw Error('Bitte ein positives Monatsziel eingeben');
          const monitor_enabled=Boolean(form.elements.namedItem('monitor_enabled')?.checked);
          const monitor_threshold_cents=this.cents(f.monitor_threshold_eur);
          if(Math.abs(monitor_threshold_cents)>100000000)throw Error('Warngrenze außerhalb des zulässigen Bereichs');
          await this.api('update_account',{id:a.id,name:f.name,kind:this.ledgerKind(f.account_type),opening_cents:opening,opening_date:f.opening_date});
          await this.saveAccountMeta(a,{display_name:f.display_name,owner:f.owner,account_type:f.account_type,bank:f.bank,tolerance_cents:tolerance,automatic_debit,monitor_enabled,monitor_threshold_cents,inflow_enabled,inflow_goal,inflow_days,inflow_final});
          this.editAccountId=null;
          this.message='Kontostammdaten gespeichert';
          await this.refresh();
        }catch(err){this.message=err.message||String(err);this.render();}
      });
      this.shadowRoot.querySelectorAll('[data-archive-account],[data-reactivate-account]').forEach(b=>b.addEventListener('click',async()=>{const archive=b.hasAttribute('data-archive-account');const id=b.dataset.archiveAccount||b.dataset.reactivateAccount;if(!await window.FTDialog.confirm(archive?'Konto archivieren':'Konto reaktivieren',archive?'Historische Daten bleiben erhalten. Konto muss ausgeglichen und frei von weiteren Referenzen sein.':'Konto wieder für neue Buchungen freigeben?'))return;try{await this.api(archive?'archive_account':'reactivate_account',{id});this.editAccountId=null;await this.refresh();}catch(e){this.message=e.message||String(e);this.render();}}));
      this.shadowRoot.querySelectorAll('[data-delete-account]').forEach(b=>b.addEventListener('click',async()=>{const a=accounts.find(x=>x.id===b.dataset.deleteAccount);if(!a)return;if(!await window.FTDialog.confirm('Konto löschen',`Konto „${this.accountLabel(a)}“ wirklich löschen? Das Konto kann nur gelöscht werden, wenn keine Buchungen, Planungen, Vorlagen oder Abschlüsse darauf verweisen.`))return;try{await this.api('delete_account',{id:a.id});this.editAccountId=null;this.message='Konto gelöscht';await this.refresh();}catch(err){this.message=err.message||String(err);this.editAccountId=a.id;this.render();}}));
      this.shadowRoot.querySelectorAll('[data-favorite]').forEach(b=>b.addEventListener('click',async()=>{const id=b.dataset.favorite;const a=accounts.find(x=>x.id===id);if(!a)return;try{await this.saveAccountMeta(a,{favorite:!this.isFavorite(a)});}catch(e){this.message=e.message||String(e);this.render();}}));

 this.shadowRoot.querySelectorAll('select[name="group_id"],#proposal-kind,#proposal-afterwork-kind,#edit-kind,#edit-plan-position').forEach(select=>{
  const heading=select.id==='edit-plan-position'?'Planposition auswählen':select.name==='active'?'Status auswählen':select.name==='group_id'?'Oberkategorie auswählen':'Art auswählen';
  const trigger=document.createElement('button');trigger.type='button';trigger.className='account-trigger';trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-label',heading);
  const label=document.createElement('span');const chevron=document.createElement('span');chevron.textContent='⌄';chevron.className='account-chevron';trigger.append(label,chevron);
  const sync=()=>{label.textContent=select.selectedOptions[0]?.textContent||'Bitte auswählen';trigger.disabled=select.disabled;if(select.id==='history-owner'||select.id==='history-account'){trigger.title=label.textContent;trigger.setAttribute('aria-description',label.textContent);}};
  if(select.id==='edit-plan-position'){const wrapper=document.createElement('div');wrapper.className='account-picker';select.before(wrapper);wrapper.append(select);new MutationObserver(sync).observe(select,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']});}select.hidden=true;select.style.setProperty('display','none','important');select.tabIndex=-1;select.after(trigger);sync();select.addEventListener('change',sync);
  trigger.addEventListener('click',()=>{
   const modal=this.shadowRoot.getElementById('account-modal');if(!modal)return;modal.hidden=false;
   const rows=Array.from(select.options).map((o,i)=>`<button type="button" class="account-picker-row ${o.selected?'selected':''}" data-simple-index="${i}" ${o.disabled?'disabled':''}><span>${this.esc(o.textContent)}</span><span>${o.selected?'✓':''}</span></button>`).join('');
   modal.innerHTML=`<div class="account-modal-backdrop" data-simple-close></div><section class="account-dialog" role="dialog" aria-modal="true"><div class="account-dialog-head"><strong>${this.esc(heading)}</strong><button type="button" data-simple-close aria-label="Schließen">×</button></div><div class="account-dialog-list">${rows}</div></section>`;const dialog=modal.querySelector('[role="dialog"]');dialog.setAttribute('aria-label',heading);
   const close=()=>{modal.hidden=true;modal.innerHTML='';trigger.focus({preventScroll:true});};
   modal.querySelectorAll('[data-simple-close]').forEach(b=>b.addEventListener('click',close));
   modal.querySelectorAll('[data-simple-index]').forEach(b=>b.addEventListener('click',()=>{const i=Number(b.dataset.simpleIndex);if(select.options[i]?.disabled)return;if(select.selectedIndex!==i){select.selectedIndex=i;select.dispatchEvent(new Event('change',{bubbles:true}));}close();}));
   dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}});(dialog.querySelector('.selected')||dialog.querySelector('button'))?.focus({preventScroll:true});
  });
 });
      this.shadowRoot.querySelectorAll('[data-category-kind-picker]').forEach(b=>b.addEventListener('click',()=>{
        const select=this.shadowRoot.getElementById(b.dataset.categoryKindPicker),modal=this.shadowRoot.getElementById('account-modal');if(!select||!modal)return;
        const options=[['expense','Ausgabe'],['saving_transfer','Umbuchung'],['income','Einnahme']];
        modal.innerHTML=`<div class="account-modal-backdrop" data-account-close></div><div class="account-dialog" role="dialog" aria-modal="true" aria-label="Kategorietyp auswählen"><div class="account-dialog-head"><strong>Kategorietyp auswählen</strong><button type="button" data-account-close aria-label="Schließen">×</button></div><div class="account-dialog-list">${options.map(([v,t])=>`<button type="button" class="account-picker-row ${select.value===v?'selected':''}" data-kind-value="${v}"><strong>${t}</strong><span>${select.value===v?'✓':''}</span></button>`).join('')}</div></div>`;
        modal.hidden=false;const close=()=>{modal.hidden=true;modal.innerHTML='';};modal.querySelectorAll('[data-account-close]').forEach(x=>x.addEventListener('click',close));
        modal.querySelectorAll('[data-kind-value]').forEach(x=>x.addEventListener('click',()=>{select.value=x.dataset.kindValue;this.shadowRoot.getElementById(select.id+'-title').textContent=options.find(([v])=>v===select.value)[1];select.dispatchEvent(new Event('change',{bubbles:true}));close();}));
      }));
      this.shadowRoot.querySelectorAll('[data-category-open]').forEach(b=>b.addEventListener('click',()=>this.openCategoryPicker(b.dataset.categoryOpen)));
      this.shadowRoot.querySelectorAll('#quick-category,#proposal-category,#edit-category,#proposal-afterwork-category').forEach(sel=>sel.addEventListener('change',e=>{const c=categories.find(x=>x.id===e.target.value);const title=this.shadowRoot.getElementById(e.target.id+'-title');if(title)title.textContent=c?.name||'Kategorie wählen';}));
      this.shadowRoot.querySelectorAll('[data-plan-open]').forEach(b=>b.addEventListener('click',()=>{
        const select=this.shadowRoot.getElementById(b.dataset.planOpen);
        const modal=this.shadowRoot.getElementById('account-modal');if(!select||!modal)return;
        const choices=[...select.options].map(o=>({id:o.value,label:o.textContent}));const currentTitle=this.shadowRoot.getElementById(select.id==='booking-plan-position'?'booking-plan-position-title':'quick-plan-title');if(currentTitle&&select.value)currentTitle.textContent=select.selectedOptions[0]?.textContent||'Position auswählen';
        modal.innerHTML=`<div class="account-modal-backdrop" data-account-close></div><div class="account-dialog" role="dialog" aria-modal="true" aria-label="Planposition auswählen"><div class="account-dialog-head"><strong>Planposition auswählen</strong><button type="button" data-account-close aria-label="Schließen">×</button></div><div class="account-dialog-search"><input type="search" aria-label="Planposition suchen" placeholder="Planposition suchen …"/></div><div class="account-dialog-list">${choices.map(c=>`<button type="button" class="account-picker-row ${select.dataset.confirmed==='yes'&&select.value===c.id?'selected':''}" data-plan-id="${this.esc(c.id)}" data-search="${this.esc(c.label.toLocaleLowerCase('de'))}"><span class="account-picker-info"><strong>${this.esc(c.label)}</strong></span><span class="account-picker-check">${select.dataset.confirmed==='yes'&&select.value===c.id?'✓':''}</span></button>`).join('')}</div></div>`;
        modal.hidden=false;const close=()=>{modal.hidden=true;modal.innerHTML='';};
        modal.querySelectorAll('[data-account-close]').forEach(x=>x.addEventListener('click',close));
        modal.querySelectorAll('[data-plan-id]').forEach(x=>x.addEventListener('click',()=>{select.value=x.dataset.planId;select.dataset.confirmed='yes';select.dispatchEvent(new Event('change',{bubbles:true}));const title=this.shadowRoot.getElementById(select.id==='booking-plan-position'?'booking-plan-position-title':'quick-plan-title');if(title)title.textContent=select.selectedOptions[0]?.textContent||'Position auswählen';close();}));
        modal.querySelector('input[type=search]').addEventListener('input',e=>{const q=e.target.value.toLocaleLowerCase('de');modal.querySelectorAll('[data-search]').forEach(row=>row.hidden=!row.dataset.search.includes(q));});
        if(window.matchMedia?.('(pointer:fine)').matches)modal.querySelector('input[type=search]').focus({preventScroll:true});
      }));
      this.shadowRoot.querySelectorAll('[data-account-open]').forEach(b=>b.addEventListener('click',()=>this.openAccountPicker(b.dataset.accountOpen,accounts)));
      this.shadowRoot.getElementById('quick-as-template')?.addEventListener('change',e=>{this.shadowRoot.getElementById('quick-template-months').hidden=!e.target.checked;});
      const quick=this.shadowRoot.getElementById('quick-book');
      if(quick){
        const k=this.shadowRoot.getElementById('quick-kind'),desc=this.shadowRoot.getElementById('quick-description'),cat=this.shadowRoot.getElementById('quick-category'),acct=this.shadowRoot.getElementById('quick-account');
        const planSelect=this.shadowRoot.getElementById('quick-plan-position');
        const planBox=this.shadowRoot.getElementById('quick-plan-box');
        const suggestions=this.bindQuickSuggestions(quick,categories,categorySelect);
        const loadQuickPlan=suggestions.loadQuickPlan;
        quick.addEventListener('ft22-prefill-plan',async event=>{
          const p=(this.planActual?.positions||[]).find(x=>x.position_id===event.detail.position_id);
          if(!p)return;
          suggestions.reset();
          const kind=p.kind==='saving_transfer'?'transfer':p.kind;
          const kindButton=this.shadowRoot.querySelector(`[data-quick-kind="${kind}"]`);
          kindButton?.click();
          desc.value=p.name;
          const value=p.remaining_cents>0?p.remaining_cents:p.plan_cents;
          this.shadowRoot.getElementById('quick-amount').value=(value/100).toFixed(2).replace('.',',');
          if(p.account_id&&[...acct.options].some(x=>x.value===p.account_id)){
            acct.value=p.account_id;
            acct.dispatchEvent(new Event('change',{bubbles:true}));
            const account=accounts.find(x=>x.id===p.account_id);
            const title=this.shadowRoot.querySelector('[data-account-title="quick-account"]');
            const subtitle=this.shadowRoot.querySelector('[data-account-subtitle="quick-account"]');
            if(title)title.textContent=account?this.accountLabel(account):'Konto auswählen';
            if(subtitle&&account)subtitle.textContent=this.owner(account)+' · '+this.bank(account);
          }
          if(kind==='transfer'&&p.to_account_id){const dest=this.shadowRoot.getElementById('quick-target');if(dest&&[...dest.options].some(x=>x.value===p.to_account_id)){dest.value=p.to_account_id;dest.dispatchEvent(new Event('change',{bubbles:true}));const account=accounts.find(x=>x.id===p.to_account_id);const title=this.shadowRoot.querySelector('[data-account-title="quick-target"]');const subtitle=this.shadowRoot.querySelector('[data-account-subtitle="quick-target"]');if(title)title.textContent=account?this.accountLabel(account):'Zielkonto auswählen';if(subtitle&&account)subtitle.textContent=this.owner(account)+' · '+this.bank(account);}}
          if(p.category_id&&[...cat.options].some(x=>x.value===p.category_id)){
            cat.value=p.category_id;cat.dataset.userChosen='1';cat.dispatchEvent(new Event('change',{bubbles:true}));
          }
          await loadQuickPlan();
          if([...planSelect.options].some(x=>x.value===p.position_id)){
            suggestions.choosePlan(p.position_id);
            const title=this.shadowRoot.getElementById('quick-plan-title');
            const subtitle=this.shadowRoot.getElementById('quick-plan-subtitle');
            if(title)title.textContent=p.name;
            if(subtitle)subtitle.textContent='Aus Plan übernommen · vor Speichern prüfen';
          }
          const existing=quick.querySelector('#ft22-prefill-note');if(existing)existing.remove();
          const note=document.createElement('p');note.id='ft22-prefill-note';note.className='notice';
          note.textContent=p.remaining_cents>0
            ?`Aus Plan „${p.name}“: ${this.money(value)} vorgeschlagen. Planbetrag ${this.money(p.plan_cents)}, bereits zugeordnet ${this.money(p.actual_cents)}. Alle Angaben prüfen und anschließend speichern.`
            :`Achtung: „${p.name}“ ist bereits vollständig gebucht oder überschritten. Erneute Buchung über ${this.money(value)} nur nach Prüfung bestätigen.`;
          planBox.after(note);
          if(kind==='transfer'&&!p.account_id)note.textContent+=' Quell- und Zielkonto bitte auswählen.';
          if(kind==='transfer')note.textContent+=' Zielkonto bitte ausdrücklich prüfen.';
        });
        const amountInput=quick.querySelector('#quick-amount'),amountResult=quick.querySelector('#quick-amount-result');
        amountInput?.addEventListener('input',()=>{if(!amountResult)return;try{amountResult.textContent='Ergebnis: '+this.money(Math.abs(this.expressionCents(amountInput.value)));}catch(err){amountResult.textContent=amountInput.value?'Berechnung prüfen: '+err.message:'Rechnung eingeben – Ergebnis wird als Betrag gebucht';}});
        quick.addEventListener('submit',async e=>{e.preventDefault();const btn=this.shadowRoot.getElementById('quick-save');if(!btn||btn.disabled||this._bookingBusy)return;
          if(this.pendingBooking()){await this.checkBookingReceipt();return;}
          if(this.data?.booking_revision!==2){await window.FTDialog.alert('Version prüfen','Finance Tracker neu laden und die installierte Version prüfen.');return;}
          const contextMonth=this.month,contextTab=this.tab;btn.disabled=true;this._bookingBusy=true;let committed=false;
          try{const f=Object.fromEntries(new FormData(quick));const cents=Math.abs(this.expressionCents(f.amount_eur));if(cents<=0)throw Error('Betrag muss größer als null sein');if(!f.account_id)throw Error('Zahlungskonto fehlt');const transfer=k.value==='transfer';if(transfer&&(!f.to_id||f.to_id===f.account_id))throw Error('Bitte ein anderes Zielkonto wählen');const payload={booked:f.booked,description:f.description.trim(),amount_cents:cents,amount_expression:f.amount_eur.trim()};if(!payload.description)throw Error('Beschreibung fehlt');if(payload.booked.slice(0,7)!==this.month&&!await window.FTDialog.confirm('Neue Buchung','Das Buchungsdatum liegt außerhalb des ausgewählten Monats. Trotzdem in '+payload.booked.slice(0,7)+' buchen?'))return;if(transfer){payload.from_id=f.account_id;payload.to_id=f.to_id;payload.category_id=f.category_id||null;}else{payload.account_id=f.account_id;payload.kind=k.value;payload.category_id=f.category_id||null;}
          const asTemplate=this.shadowRoot.getElementById('quick-as-template')?.checked;
          const months=asTemplate?[...quick.querySelectorAll('[name="template_month"]:checked')].map(x=>x.value):[];
          if(asTemplate&&!months.length)throw Error('Bitte mindestens einen Kalendermonat auswählen');
          const problems=[];
          if(f.plan_position_id){
            payload.new_plan_position=f.plan_position_id;
            payload.new_plan_amount_cents=cents;
          }
          try{
            await this.persistBooking(payload,data=>this.api(transfer?'transfer':'add_transaction',data));
            committed=true;
          }catch(error){
            if(!error.unknownBooking)throw error;
            if(this.month===contextMonth&&this.tab===contextTab){this.quickExpanded=false;this.quickModal=false;await this.refresh();}
            await window.FTDialog.alert('Speicherstatus unklar',error.message);
            return;
          }
          if(asTemplate){
            try{await this._hass.callWS({type:'finance_tracker/templates',op:'save',data:{name:payload.description,kind:transfer?'saving_transfer':payload.kind,amount_cents:payload.kind==='income'?cents:-cents,category_id:payload.category_id,account_id:transfer?payload.from_id:payload.account_id,to_account_id:transfer?payload.to_id:null,months}});}
            catch(error){problems.push('Vorlage nicht bestätigt. Unter Planung → Wiederkehrende Positionen prüfen und bei Bedarf separat ergänzen. '+(error.message||String(error)));}
          }
          this.preference('account',f.account_id);if(transfer)this.preference('transfer_target',f.to_id);
          const savedMessage=['Buchung gespeichert',payload.description,this.money(cents)].join(' · ');
          if(this.month!==contextMonth||this.tab!==contextTab){
            await window.FTDialog.alert('Buchung gespeichert',[savedMessage,payload.booked,...problems].join('\n'));
            return;
          }
          if(problems.length){this.quickExpanded=false;this.quickModal=false;}
          this.month=payload.booked.slice(0,7);
          await this.refresh();
          this.message=[savedMessage,this.message,...problems].filter(Boolean).join(' · ');
          this.render();
          if(problems.length)await window.FTDialog.alert('Buchung gespeichert',[savedMessage,...problems,'Bitte nur die fehlenden Angaben prüfen und den Betrag nicht nochmals buchen.'].join('\n'));
          else{
            const form=this.shadowRoot.getElementById('quick-book');
            if(form){
              const notice=document.createElement('p');notice.className='notice';notice.setAttribute('role','status');
              notice.textContent=savedMessage;form.prepend(notice);
              form.addEventListener('input',()=>notice.remove(),{once:true});
            }
          }
        }catch(error){await window.FTDialog.alert(committed?'Buchung gespeichert':'Neue Buchung',committed?'Ansicht neu laden. Bitte nicht erneut buchen.':error.message||String(error));}finally{this._bookingBusy=false;btn.disabled=false;}});
      }
      this.shadowRoot.querySelectorAll('form[data-op="edit_transaction"],form[data-op="edit_transfer"]').forEach(f=>{const inputs=[...f.querySelectorAll('[data-allocation-id]')],status=f.querySelector('[data-allocation-status]'),amount=f.querySelector('[name=amount_eur]');if(!status)return;const update=()=>{try{const max=Math.abs(this.expressionCents(amount.value)),total=inputs.reduce((n,i)=>n+this.expressionCents(i.value),0);status.textContent='Zugeordnet: '+this.money(total)+' / '+this.money(max)+(total>max?' · Zuordnung reduzieren':'');}catch(e){status.textContent='Bitte gültige Beträge eingeben.';}};amount.addEventListener('input',()=>{try{if(inputs.length===1&&Number(inputs[0].dataset.previous)>Math.abs(this.expressionCents(amount.value)))inputs[0].value=(Math.abs(this.expressionCents(amount.value))/100).toFixed(2).replace('.',',');}catch(e){}update();});inputs.forEach(i=>i.addEventListener('input',update));update();});
      this.shadowRoot.querySelectorAll('form[data-op="edit_transaction"],form[data-op="edit_transfer"]').forEach(f=>{
        const select=f.querySelector('[name=new_plan_position]'),date=f.querySelector('[name=booked]'),kind=f.querySelector('[name=kind]');if(!select||!date)return;
        let generation=0;const update=async()=>{const seq=++generation;select.disabled=true;select.value='';try{const month=date.value.slice(0,7);if(!/^\d{4}-\d{2}$/.test(month))return;const model=month===this.month&&this.planActual?this.planActual:await this._hass.callWS({type:'finance_tracker/plan_actual',op:'list',data:{month}});if(seq!==generation)return;const type=kind?.value||'saving_transfer';const tx=this.changeEditableTransaction(f.querySelector('[name=id]').value);const linked=new Set((tx?.allocations||[]).filter(l=>l.month===month).map(l=>l.position_id));select.innerHTML='<option value="">Keine zusätzliche Zuordnung</option>'+ (model.positions||[]).filter(p=>p.kind===type&&!linked.has(p.position_id)).map(p=>`<option value="${this.esc(p.position_id)}">${this.esc(p.name)}</option>`).join('');}catch(e){if(seq===generation)select.innerHTML='<option value="">Planpositionen nicht verfügbar</option>';}finally{if(seq===generation)select.disabled=false;}};date.addEventListener('change',update);kind?.addEventListener('change',update);
      });
      this.shadowRoot.querySelectorAll('form[data-op]').forEach(f=>f.addEventListener('submit',e=>this.submit(e,f.dataset.op,data=>{window.FTInterest.taxes.forEach(([key])=>{if(key in data)data[key]=window.FTInterest.cents(data[key]);});if('opening_eur'in data){data.opening_cents=this.cents(data.opening_eur);delete data.opening_eur;}if('amount_eur'in data){data.amount_expression=String(data.amount_eur).trim();data.amount_cents=Math.abs(this.expressionCents(data.amount_eur));delete data.amount_eur;}if('actual_eur'in data){data.actual_cents=this.cents(data.actual_eur);delete data.actual_eur;}})));
    }
    connectedCallback(){if(!this.managedByTracker)this.render();}
  }
  customElements.define(tag,FinancePanel);
})();
