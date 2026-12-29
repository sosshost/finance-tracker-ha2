/* Finance Tracker · Zinsentwicklung, Verzinsung und Freistellungsplanung. */
(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => (
    {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]
  ));
  const money = value => value == null ? '—' : (value / 100).toLocaleString('de-DE', {
    style: 'currency', currency: 'EUR',
  });
  const dateLabel = value => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ? value.split('-').reverse().join('.') : '—';
  const inputAmount = value => value == null ? '' : (value / 100).toFixed(2).replace('.', ',');
  const cents = (value, optional = false) => {
    let text = String(value ?? '').trim().replace(/\s/g, '');
    if (!text && optional) return null;
    if (!text) return 0;
    text = window.FTAmountText(text);
    if (!/^\d+(\.\d{1,2})?$/.test(text)) throw Error('Bitte einen gültigen Eurobetrag eingeben.');
    const result = Math.round(Number(text) * 100);
    if (!Number.isSafeInteger(result) || result > 100_000_000_000) throw Error('Betrag außerhalb des zulässigen Bereichs.');
    return result;
  };
  const value = (form, name) => form.elements.namedItem(name)?.value ?? '';
  const checked = (form, name) => Boolean(form.elements.namedItem(name)?.checked);
  const api = (panel, op, data) => panel._hass.callWS({type:'finance_tracker/interest', op, data});
  const today = () => new Date().toLocaleDateString('sv-SE');
  const intervals = {daily:'Täglich', monthly:'Monatlich', quarterly:'Quartalsweise', yearly:'Jährlich'};
  const taxes = [
    ['capital_tax_cents','Kapitalertragsteuer'], ['solidarity_cents','Solidaritätszuschlag'], ['church_cents','Kirchensteuer'],
  ];
  const styles = `
    .ft-interest [hidden],dialog.ft-interest [hidden]{display:none!important}
    .ft-interest :is(button,input){font:inherit}
    .ft-interest button{white-space:normal;min-width:0}
    .ft-interest :is(p,dd){overflow-wrap:anywhere}
    .ftir-controls,.ftir-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .ftir-controls .ftir-picker{flex:1 1 150px}
    .ftir-actions{justify-content:flex-end}
    .ftir-grid{display:grid;gap:8px;grid-template-columns:repeat(2,minmax(0,1fr));min-width:0}
    .ftir-grid>*{min-width:0}
    .ftir-kpi{margin:0!important;min-height:74px;display:grid;align-content:center;gap:4px}
    .ftir-kpi small{min-height:2.4em;line-height:1.2}
    .ftir-kpi strong,.ftir-money{min-width:0;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
    .ftir-kpi strong{font-size:clamp(13px,2.5vw,20px);white-space:normal;overflow-wrap:anywhere}
    .ft-interest .panel{margin-bottom:12px}
    .ftir-group{border:1px solid var(--divider-color,#394657);border-radius:12px;margin:8px 0;min-width:0}
    .ftir-group>summary{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:52px;padding:8px 12px;cursor:pointer;overflow-wrap:anywhere;font-weight:650}
    .ftir-tax-group>summary{display:grid;grid-template-columns:minmax(0,1fr) max-content 18px;gap:8px}.ftir-tax-group>summary>span{min-width:0}.ftir-tax-group>summary>.ftir-money{text-align:right}.ftir-group>summary::marker,.ftir-group>summary::-webkit-details-marker{display:none}
    .ftir-group>summary::after{content:'+';color:var(--primary-color,#4c9aff)}
    .ftir-group[open]>summary::after{content:'−'}
    .ftir-group>div{padding:0 10px 9px;min-width:0}
    /* Keep owner disclosures together without changing their nested accounts. */
    .ft-interest .ftir-owner-list{padding:8px 10px!important}
    .ftir-owner-list>h2{font-size:15px;line-height:1.3;margin:0 0 4px}
    .ft-interest .ftir-owner-list>.ftir-owner-group{margin:0;min-width:0;border:0!important;border-bottom:1px solid var(--ft-divider,var(--divider-color))!important;border-radius:0!important;background:transparent!important;box-shadow:none!important}
    .ftir-owner-list>.ftir-owner-group:last-child{border-bottom:0!important}
    .ftir-owner-list>.ftir-owner-group>summary{min-height:36px;padding:5px 6px;line-height:1.3;font-size:13px}
    .ftir-owner-list>.ftir-owner-group>div{padding:0 6px 6px}
    .ftir-report-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;align-items:end;padding:0 6px;margin:12px 0 0}
    .wrap .ft-interest .ftir-report-tab{position:relative;z-index:1;min-width:0;min-height:40px;padding:6px 3px!important;border:1px solid var(--ft-divider)!important;border-bottom:0!important;border-radius:10px 10px 0 0!important;background:var(--ft-card2)!important;color:var(--ft-card2-text)!important;background-image:none!important;box-shadow:none!important;font-size:12px;font-weight:600;line-height:1.2;white-space:normal;overflow-wrap:anywhere}
    .wrap .ft-interest .ftir-report-tab[aria-selected="true"]{z-index:3;min-height:44px;background:var(--ft-card)!important;color:var(--ft-card-accent)!important;box-shadow:inset 0 3px 0 var(--ft-card-accent)!important;font-weight:700}
    .ftir-report-panes{position:relative;z-index:2;min-width:0;border:1px solid var(--ft-divider);border-radius:0 0 var(--ft-inset-radius) var(--ft-inset-radius);background:var(--ft-card);padding:8px;margin-top:-1px}
    .ftir-report-panes [data-ftir-pane]>section.panel{margin:0!important}
    .ftir-report-panes [data-ftir-pane]>section.panel:only-child{box-shadow:none!important}
    .ftir-chart-months>summary{min-height:40px;padding:6px 10px}
    .ftir-bank{margin:12px 2px 5px;color:var(--secondary-text-color,#9baaba);font-size:12px;overflow-wrap:anywhere}
    .ftir-account>summary{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto) 16px;min-height:54px}
    .ftir-account>summary span:first-child{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .ftir-account>summary small{display:block;font-weight:400;color:var(--secondary-text-color,#9baaba)}
    .ftir-metrics{display:grid;gap:0;margin:6px 0;min-width:0}
    .ftir-metrics>div,.ftir-line{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto);gap:6px;align-items:center;min-height:35px;border-bottom:1px solid var(--divider-color,#394657);padding:5px 2px}
    .ftir-metrics dt{color:var(--secondary-text-color,#9baaba);overflow-wrap:anywhere}
    .ftir-metrics dd{margin:0;text-align:right;font-variant-numeric:tabular-nums}
    .ftir-line strong,.ftir-line small{display:block;overflow-wrap:anywhere}
    .ftir-planned{color:var(--primary-color,#62aaff)}
    .ftir-independent{color:var(--ft-sem-warn)}
    .ftir-chart{max-width:760px;margin:8px auto}
    .ftir-chart svg{display:block;width:100%;height:auto;overflow:visible}
    .ftir-chart text{fill:var(--secondary-text-color,#9baaba);font-size:11px}
    .ftir-chart line{stroke:var(--ft-card-good);stroke-dasharray:3 4;stroke-opacity:.22;vector-effect:non-scaling-stroke}
    .ftir-chart path{fill:none;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}
    .ftir-legend{display:flex;gap:7px 16px;flex-wrap:wrap;font-size:12px;margin:6px 0 12px}
    .ftir-legend>span{display:flex;align-items:center;gap:6px}
    .ftir-legend>span::before{content:"";width:20px;flex:none;border-top:2px solid currentColor}
    .ftir-legend>span:nth-child(2)::before{border-top-style:dashed}
    .ftir-legend>span:nth-child(3)::before{border-top-style:dotted}
    .ftir-table{width:100%;table-layout:fixed;border-collapse:collapse;font-variant-numeric:tabular-nums}
    .ftir-table :is(td,th){padding:6px 3px;border-bottom:1px solid var(--divider-color,#394657);text-align:right;overflow-wrap:anywhere}
    .ftir-table :is(td,th):first-child{text-align:left}
    .ftir-picker{display:grid;gap:4px;min-width:0}
    .ftir-picker button{display:flex;justify-content:space-between;align-items:center;gap:6px;width:100%;min-height:40px;text-align:left}
    .ftir-picker button span:first-child{min-width:0;overflow-wrap:anywhere}
    .ftir-fields{display:grid;gap:10px;min-width:0}
    .ftir-fields label{display:grid;gap:4px;min-width:0;font-size:13px}
    .ftir-fields input:not([type=checkbox]):not([type=hidden]){box-sizing:border-box;min-width:0;width:100%;min-height:40px;padding:7px 9px;border:1px solid var(--divider-color,#415266);border-radius:10px;background:var(--secondary-background-color,#1a2532);color:inherit}
    .ftir-fields input[type=checkbox]{appearance:auto!important;width:16px!important;height:16px!important;min-width:16px!important;min-height:16px!important;margin:0!important;accent-color:var(--primary-color,#38a6d1)}
    .ftir-fields .ftir-check{display:flex;align-items:center;gap:8px;min-height:32px}
    .ftir-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr)) auto;gap:6px 8px;align-items:end;border-bottom:1px solid var(--divider-color,#394657);padding-bottom:9px;margin-bottom:9px}
    .ftir-row>.ftir-trash{grid-column:3;justify-self:end}
    .ftir-taxes{grid-column:1/-1}
    dialog.ft-interest{box-sizing:border-box;width:min(calc(100vw - 28px),560px);max-width:100%;max-height:min(90dvh,760px);padding:0;overflow:auto;border-radius:16px;background:var(--card-background-color,#192637);color:var(--primary-text-color,#edf3fa);border:1px solid var(--divider-color,#415266);box-shadow:0 16px 70px #000b;overscroll-behavior:contain}
    dialog.ft-interest::backdrop{background:rgb(3 12 23 / 62%)}
    .ftir-dialog-head{display:flex;align-items:center;justify-content:space-between;gap:9px;position:sticky;top:0;padding:10px 14px;background:var(--card-background-color,#192637);border-bottom:1px solid var(--divider-color,#415266);z-index:2}
    .ftir-dialog-head h2{font-size:17px;line-height:1.3;margin:0;overflow-wrap:anywhere}
    .ftir-dialog-body{padding:13px 14px}
    .ftir-dialog-error{color:var(--error-color,#ff8c8c);margin:4px 0}
    .ftir-incomplete{color:var(--warning-color,#d39749);font-size:12px}
    .ftir-review details{border:1px solid var(--divider-color,#394657);border-radius:10px;padding:8px}
    .ftir-review details>summary{cursor:pointer;min-height:30px}
    .ftir-day{padding:9px 0;border-top:1px solid var(--divider-color,#394657)}
    .ftir-day input[inputmode=decimal]{text-align:right}
    .ftir-day .ftir-grid label:first-child{white-space:normal}
    .ft-interest .ftir-sum{margin:8px 0;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
    .ftir-tax-form{margin:12px 0}
    .ftir-placeholder{min-height:44px;margin:10px 0}
    @media(max-width:390px){.ftir-group>summary{padding:8px}.ftir-group>div{padding-inline:6px}.ftir-kpi{padding:8px!important}.ftir-table{font-size:11px}}
  `;
  const plainButton = (text, attr, extra = '') => `<button type="button" ${attr} ${extra}>${text}</button>`;
  const trash = attr => plainButton('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></svg>', attr, 'class="ft-trash ftir-trash" title="Entfernen" aria-label="Entfernen"');
  const pencil = attr => plainButton('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-.8L19.2 8a2.1 2.1 0 0 0-3-3L5 16.2 4 20ZM14.5 6.7l2.8 2.8"/></svg>', attr, 'class="ft-pencil" title="Bearbeiten" aria-label="Bearbeiten"');
  const dateInput = (name, v, attrs = '') => `<input type="date" lang="de-DE" name="${name}" value="${esc(v)}" required ${attrs}>`;
  const euroInput = (name, v, attrs = '') => `<input type="text" inputmode="decimal" name="${name}" value="${esc(inputAmount(v))}" ${attrs}>`;
  const info = rows => `<dl class="ftir-metrics">${rows.map(([label, formatted]) => (
    `<div><dt>${esc(label)}</dt><dd>${esc(formatted)}</dd></div>`
  )).join('')}</dl>`;
  const notice = text => `<p class="ftir-incomplete">${esc(text)}</p>`;
  const dateRange = (a, b) => a === b ? dateLabel(a) : `${dateLabel(a)} – ${dateLabel(b)}`;
  const choices = entries => Object.entries(entries).map(([id, name]) => ({id, name}));
  const picker = (name, label, options, selected = '') => `<div class="ftir-picker"><input type="hidden" name="${esc(name)}" value="${esc(selected)}"><button type="button" data-ftir-pick="${esc(name)}" aria-haspopup="dialog" aria-label="${esc(label)}"><span>${esc(options.find(o => String(o.id) === String(selected))?.name || label)}</span><span aria-hidden="true">⌄</span></button></div>`;

  function dialog(panel, title, body) {
    if (panel.shadowRoot.querySelector('dialog.ft-interest[data-ftir-main]')) return null;
    panel.dispatchEvent(new CustomEvent('ft-dialog-request',{bubbles:true,composed:true,detail:{owner:panel}}));
    const node = document.createElement('dialog');
    node.className = 'ft-interest';
    node.dataset.ftirMain = '';
    node.setAttribute('aria-label', title);
    node.innerHTML = `<header class="ftir-dialog-head"><h2>${esc(title)}</h2>${plainButton('×','data-ftir-close','aria-label="Schließen"')}</header><div class="ftir-dialog-body"><div class="ftir-dialog-error" role="alert"></div>${body}</div>`;
    panel.shadowRoot.append(node);
    node.querySelector('[data-ftir-close]').onclick = () => node.close();
    node.addEventListener('close', () => node.remove(), {once:true});
    node.showModal();
    return node;
  }

  function bindPicker(root, name, label, options, onChange) {
    const button = root.querySelector(`[data-ftir-pick="${name}"]`);
    if (!button) return;
    const hidden = root.querySelector(`input[name="${name}"]`);
    button.onclick = async () => {
      const chosen = await window.FTDialog.choose(label, options, hidden.value);
      if (chosen === null || !hidden.isConnected) return;
      const option = options.find(o => String(o.id) === String(chosen));
      hidden.value = option.id;
      button.firstElementChild.textContent = option.name;
      button.focus({preventScroll:true});
      onChange?.(hidden.value);
    };
  }

  async function submit(node, button, task) {
    button.disabled = true;
    const error = node.querySelector('.ftir-dialog-error');
    error.textContent = '';
    try { await task(); }
    catch (err) { error.textContent = err?.message || String(err);error.scrollIntoView({block:'nearest'}); }
    finally { button.disabled = false; }
  }

  const actions = save => `<div class="ftir-actions"><button type="button" data-ftir-cancel>Abbrechen</button><button type="submit" class="primary">${esc(save)}</button></div>`;
  const bindCancel = node => node.querySelector('[data-ftir-cancel]').onclick = () => node.close();

  async function settings(panel, account, accounts, categories) {
    const node = dialog(panel, 'Verzinsung · ' + panel.accountLabel(account), '<p class="ftir-placeholder">Konditionen werden geladen …</p>');
    if (!node) return;
    try {
      const s = await api(panel, 'settings', {account_id: account.id});
      if (!node.open) return;
      const targetOptions = [{id:'',name:'Verzinstes Konto'}, ...accounts.filter(a => a.active && a.id !== account.id).map(a => ({id:a.id,name:[panel.owner(a),panel.bank(a),panel.accountLabel(a)].join(' · ')}))];
      if (s.target_account_id && !targetOptions.some(o => o.id === s.target_account_id)) {
        targetOptions.push({id:s.target_account_id,name:'Archiviertes Zielkonto'});
      }
      const categoryOptions = [{id:'',name:'Ohne Kategorie'}, ...categories.filter(c => c.kind === 'income' && !c.archived).map(c => ({id:c.id,name:c.name}))];
      const accrualOptions = choices({daily:'Täglich',monthly:'Monatlich'});
      const creditOptions = choices(intervals);
      const methodOptions = ['ACT/ACT','ACT/365','ACT/360','30/360'].map(id => ({id,name:id === '30/360' ? '30/360 (30E/360)' : id}));
      const selectors = [
        ['accrual','Berechnungsintervall',accrualOptions,s.accrual], ['credit','Gutschriftintervall',creditOptions,s.credit],
        ['method','Zinsmethode',methodOptions,s.method], ['target','Gutschriftkonto',targetOptions,s.target_account_id || ''],
        ['category','Einnahmenkategorie',categoryOptions,s.category_id || ''],
      ];
      node.querySelector('.ftir-placeholder').outerHTML = `<form class="ftir-fields">
        <label class="ftir-check"><input type="checkbox" name="enabled" ${s.enabled?'checked':''}> Verzinsung aktiv</label>
        <div class="ftir-grid">${selectors.map(([name,label,options,chosen]) => `<div><small>${label}</small>${picker(name,label,options,chosen)}</div>`).join('')}
        <label>Monatliche Sparrate (optional)${euroInput('saving',s.saving_cents)}<small>Für die unabhängige Hochrechnung</small></label></div>
        <section><h3>Zinskonditionen</h3><div data-ftir-rates></div>${plainButton('+ Kondition','data-ftir-add-rate')}</section>
        ${actions('Verzinsung speichern')}</form>`;
      const form = node.querySelector('form');
      selectors.forEach(([name,label,options]) => bindPicker(form,name,label,options));
      const container = form.querySelector('[data-ftir-rates]');
      const appendRate = (r = {}) => {
        const row = document.createElement('div');
        row.className = 'ftir-row';
        row.innerHTML = `<label>Gültig ab${dateInput('effective',r.effective || today(),`min="${esc(account.opening_date)}"`)}</label><label>Zinssatz in % p. a.<input name="yearly_rate" inputmode="decimal" required value="${esc(String(r.yearly_rate ?? '').replace('.',','))}"></label>${trash('data-ftir-delete-rate')}`;
        container.append(row);
        row.querySelector('button').onclick = () => row.remove();
      };
      s.rates.forEach(appendRate);
      form.querySelector('[data-ftir-add-rate]').onclick = () => appendRate();
      bindCancel(node);
      form.onsubmit = e => {
        e.preventDefault();
        submit(node, e.submitter, async () => {
          await api(panel, 'save_settings', {
            account_id:account.id, revision:s.revision, enabled:checked(form,'enabled'), accrual:value(form,'accrual'),
            credit:value(form,'credit'), method:value(form,'method'), target_account_id:value(form,'target') || null,
            category_id:value(form,'category') || null, saving_cents:cents(value(form,'saving'),true),
            rates:[...container.children].map(row => ({
              effective:row.querySelector('[name=effective]').value, yearly_rate:row.querySelector('[name=yearly_rate]').value,
            })),
          });
          node.close();
        });
      };
    } catch (err) {
      if (node.open) node.querySelector('.ftir-placeholder').textContent = err?.message || String(err);
    }
  }

  const lineTaxFields = i => `<details class="ftir-taxes"><summary>Steuerabzüge</summary><div class="ftir-fields">${taxes.map(([key,label]) => `<label>${label}${euroInput(key+'-'+i,null)}</label>`).join('')}</div></details>`;
  const existingTxOptions = (panel, proposal) => [
    {id:'',name:'Neue Gutschrift erstellen'},
    ...(panel.data?.transactions || []).filter(t => t.kind === 'income' && t.account_id === proposal.target_account_id && !t.interest).map(t => ({
      id:t.id, name:`${dateLabel(t.booked)} · ${t.description} · ${money(t.amount_cents)}`, tx:t,
    })),
  ];

  function review(panel, proposal, categories) {
    const categoryOptions = [{id:'',name:'Ohne Kategorie'}, ...categories.filter(c => c.kind === 'income' && !c.archived).map(c => ({id:c.id,name:c.name}))];
    const reviewMonth = panel.month;
    const existing = existingTxOptions(panel, proposal);
    const rows = proposal.items.map((r,i) => {
      const fields = `
        ${r.incomplete ? notice('Berechnung mit Datenlücke. Betrag mit dem Kontoauszug abgleichen.') : ''}
        <div class="ftir-grid"><label>Wertstellungsdatum${dateInput('booked-'+i,r.due,`max="${today()}"`)}</label><label>Bruttoertrag${euroInput('gross-'+i,r.gross_cents)}</label></div>
        ${existing.length > 1 ? picker('tx-'+i,'Vorhandene Buchung zuordnen',existing) : ''}
        ${lineTaxFields(i)}`;
      if (!proposal.daily) return `<section class="ftir-day ftir-fields"><strong>${dateRange(r.start,r.end)}</strong>${fields}</section>`;
      return `<details class="ftir-day"><summary>${dateLabel(r.due)} · <strong>${money(r.gross_cents)}</strong>${r.incomplete?' · Datenlücke':''}</summary>
        <div class="ftir-fields"><label class="ftir-check"><input type="checkbox" name="use-${i}" ${r.gross_cents>0?'checked':''}> Gutschrift bestätigen</label>${fields}</div></details>`;
    }).join('');
    const node = dialog(panel, proposal.daily ? 'Monatszinsen bestätigen' : 'Zinsgutschrift bestätigen', `<form class="ftir-fields ftir-review">
      <label>Buchungstitel<input name="title" required maxlength="240" value="${esc(proposal.title)}"></label>
      <div class="ftir-grid"><div><small>Zielkonto</small><div>${esc(proposal.target_name)}</div></div><div><small>Einnahmenkategorie</small>${picker('category','Einnahmenkategorie',categoryOptions,proposal.category_id||'')}</div></div>
      ${proposal.plan_position_id ? '<label class="ftir-check"><input type="checkbox" name="link_plan" checked> Mit freigegebener Einnahmenposition verknüpfen</label>' : ''}
      ${proposal.daily ? `<p class="muted">Jede ausgewählte Gutschrift behält ihr eigenes Wertstellungsdatum. Zeitraum ${dateRange(proposal.items[0].start,proposal.items.at(-1).end)}.</p>` : ''}
      ${proposal.daily?`<details><summary>${proposal.items.length} Einzelgutschriften prüfen</summary>${rows}</details>`:rows}
      <div class="ftir-sum"><span>Netto aufs Zielkonto</span><strong data-ftir-net>—</strong></div>
      ${actions('Zinsgutschrift bestätigen')}</form>`);
    if (!node) return;
    const form = node.querySelector('form');
    const selected = i => !proposal.daily || checked(form,'use-'+i);
    const payload = () => proposal.items.flatMap((_, index) => {
      if (!selected(index)) return [];
      const gross_cents = cents(value(form,'gross-'+index));
      const tax = Object.fromEntries(taxes.map(([key]) => [key,cents(value(form,key+'-'+index))]));
      return [{index, gross_cents, booked:value(form,'booked-'+index), transaction_id:value(form,'tx-'+index) || null,...tax}];
    });
    const net = () => {
      try {
        const rows = payload();
        const total = rows.reduce((sum,r) => sum+r.gross_cents-taxes.reduce((n,[key]) => n+r[key],0),0);
        form.querySelector('[data-ftir-net]').textContent = rows.length ? money(total) : '—';
      } catch {form.querySelector('[data-ftir-net]').textContent = '—';}
    };
    bindPicker(form,'category','Einnahmenkategorie',categoryOptions);
    proposal.items.forEach((_,i) => bindPicker(form,'tx-'+i,'Vorhandene Buchung zuordnen',existing,id => {
      const tx = existing.find(o => o.id === id)?.tx;
      if (!tx) return;
      form.elements.namedItem('booked-'+i).value = tx.booked;
      let deducted = 0;
      try {deducted = taxes.reduce((sum,[key]) => sum + cents(value(form,key+'-'+i)),0);} catch {}
      form.elements.namedItem('gross-'+i).value = inputAmount(tx.amount_cents + deducted);
      net();
    }));
    bindCancel(node);
    form.oninput = net;
    net();
    form.onsubmit = e => {
      e.preventDefault();
      submit(node,e.submitter,async () => {
        await api(panel,'confirm',{
          month:reviewMonth, account_id:proposal.account_id, key:proposal.key, title:value(form,'title'),
          category_id:value(form,'category') || null,
          link_plan:!proposal.plan_position_id || checked(form,'link_plan'), items:payload(),
        });
        node.close();
        await panel.refresh(true);
        panel.message = 'Zinsgutschrift bestätigt';
        panel.render();
      });
    };
  }

  function proposalMarkup(panel) {
    const interest = panel.proposals?.month === panel.month ? panel.proposals.interest : null;
    if (!interest?.open?.length && !interest?.confirmed?.length) return interest?.error ? '<section class="panel" role="status">Zinsvorschläge konnten nicht geladen werden.</section>' : '';
    const open = interest.open.map(p => `<div class="panel proposal-item"><div class="ftir-line"><span><strong>${esc(p.title)}</strong><small>${esc(p.target_name)} · ${dateRange(p.items[0].due,p.items.at(-1).due)}${p.daily?` · ${p.items.length} Gutschriften`:''}</small></span><strong class="ftir-money">${money(p.gross_cents)}</strong></div>${p.items.some(i => i.incomplete)?notice('Teilbetrag aus verfügbaren Zinsdaten.'):''}<div class="actions">${plainButton('✓ Prüfen &amp; bestätigen',`data-ftir-review="${esc(p.key)}"`,'class="primary"')}</div></div>`).join('');
    const batches = new Map();
    for (const credit of interest.confirmed) {
      if (!batches.has(credit.batch_id)) batches.set(credit.batch_id,[]);
      batches.get(credit.batch_id).push(credit);
    }
    const posted = [...batches.values()].map(rows => `<details class="ftir-group"><summary><span>${esc(rows[0].description)} <small>· ${rows.length} ${rows.length===1?'Buchung':'Buchungen'}</small></span><strong class="ftir-money">${money(rows.reduce((n,r)=>n+r.net_cents,0))}</strong></summary><div>${rows.map(r => `<div class="ftir-line"><span><strong>${dateLabel(r.booked)}</strong><small>Brutto ${money(r.gross_cents)} · Netto ${money(r.net_cents)}</small></span><span class="ftir-actions">${pencil(`data-ftir-booked="${esc(r.transaction_id)}"`)}${plainButton('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></svg>',`data-ftir-void="${esc(r.transaction_id)}"`,'class="ft-trash" aria-label="Zinsbuchung stornieren" title="Zinsbuchung stornieren"')}</span></div>`).join('')}</div></details>`).join('');
    return `<section class="panel ft-interest"><h2>Zinsgutschriften</h2><p class="muted">Bestätigung ab Monatsende. Offene Gutschriften werden unabhängig davon rechnerisch fortgeschrieben; tatsächliche Beträge und Steuerabzüge bitte mit dem Kontoauszug abgleichen.</p>${open}${posted}</section>`;
  }

  const closingDetails = a => !a ? '' : `<div class="detail ft-interest"><div class="col-title">Verzinsung · Bruttobeträge</div>${info([
    ['Aufgelaufen (Monatsstand)',money(a.accrued_cents)],['Fällig und offen',money(a.due_cents)],['Voraussichtliche Gutschriften',money(a.planned_credit_cents)],
    ['Gebucht',money(a.booked_cents)],['Berechnet − gebucht',money(a.difference_cents)],
  ])}${a.historical_gap?notice('Historische Datenlücke: Teilbeträge können fehlen.'):''}</div>`;

  function editTaxFields(tx) {
    if (!tx?.interest) return '';
    return `<details class="ft-interest ftir-fields"><summary>Steuerabzüge der Zinsgutschrift</summary><div class="ftir-fields">${taxes.map(([key,label]) => `<label>${label}${euroInput(key,tx.interest[key])}</label>`).join('')}</div></details>`;
  }

  function openKeys(root) {
    return new Set([...root.querySelectorAll('details[data-ftir-group][open]')].map(n => n.dataset.ftirGroup));
  }
  const detailsTag = (prefix,key,open) => `data-ftir-group="${esc(prefix+key)}" ${open.has(prefix+key)?'open':''}`;
  const rollup = (accounts, key) => accounts.reduce((n,a) => n+(a[key]||0),0);

  function cumulative(accounts, year) {
    const out = [];
    let actual = 0, planned = 0, independent = 0;
    for (let i=1;i<=12;i++) {
      const month = year+'-'+String(i).padStart(2,'0');
      const rows = accounts.map(a => a.months[month]).filter(Boolean);
      const booked = rollup(rows,'booked_cents');
      actual += booked;
      planned += booked + rollup(rows,'due_cents') + rollup(rows,'planned_credit_cents');
      independent += booked + rollup(rows,'due_cents') + rollup(rows,'independent_credit_cents');
      out.push({month,actual,planned,independent});
    }
    return out;
  }

  function chart(rows, asOf, open) {
    const series = [
      {key:'actual',name:'Gebucht',color:'var(--success-color,#56bc9a)', points:rows.filter(r=>r.month<=asOf.slice(0,7))},
      {key:'planned',name:'Mit freigegebener Planung',color:'var(--primary-color,#62aaff)',dash:'7 5',points:rows},
      {key:'independent',name:'Unabhängige Hochrechnung',color:'var(--ft-sem-warn)',dash:'2 4',points:rows},
    ];
    const max = Math.max(100,...rows.flatMap(p=>[p.actual,p.planned,p.independent]));
    const x = i => 45+i*27;
    const y = amount => 122-103*amount/max;
    const axis = [1,.5,0].map(v => `<line x1="45" y1="${y(max*v)}" x2="342" y2="${y(max*v)}"/><text x="40" y="${y(max*v)+3}" text-anchor="end">${esc((max*v/100).toLocaleString('de-DE',{notation:'compact',maximumFractionDigits:1}))}</text>`).join('');
    const shapes = series.map(s => {
      const coordinates = s.points.map((p,i)=>`${x(i)} ${y(p[s.key])}`);
      if (coordinates.length === 1) return `<circle cx="${x(0)}" cy="${y(s.points[0][s.key])}" r="3" fill="${s.color}"/>`;
      return coordinates.length ? `<path stroke="${s.color}" stroke-dasharray="${s.dash||''}" d="M ${coordinates.join(' L ')}"/>` : '';
    }).join('');
    const labels = rows.map((p,i) => i % 2 === 0 || i === 11 ? `<text x="${x(i)}" y="140" text-anchor="middle">${p.month.slice(5)}</text>` : '').join('');
    return `<section class="panel"><h2 class="section-title">Kumulierte Zinsgutschriften</h2><div class="ftir-chart"><svg data-zoom="45,342,19,122,0,${max}" data-periods="${rows.map(r=>r.month).join(',')}" role="img" aria-label="Kumulierte Bruttoerträge im Jahresverlauf, in Euro" viewBox="0 0 350 148">${axis}<g data-series-layer="">${shapes}</g>${labels}</svg></div><div class="ftir-legend">${series.map(s=>`<span style="color:${s.color}">${s.name}</span>`).join('')}</div>
      <details class="ftir-group ftir-chart-months" ${detailsTag('table:','chart',open)}><summary>Monatswerte</summary><div><table class="ftir-table"><thead><tr><th>Monat</th><th>Gebucht</th><th>Planung</th><th>Unabhängig</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r.month.slice(5)}</td><td>${r.month<=asOf.slice(0,7)?money(r.actual):'—'}</td><td>${money(r.planned)}</td><td>${money(r.independent)}</td></tr>`).join('')}</tbody></table></div></details></section>`;
  }

  function accountDetails(a, open) {
    const model = a.setting;
    const next = entry => entry ? `${dateLabel(entry[0])} · ${money(entry[1])}` : '—';
    return `<details class="ftir-group ftir-account" ${detailsTag('account:',a.account_id,open)}><summary><span title="${esc(a.name)}">${esc(a.name)}<small>${a.rate == null ? 'Zinssatz offen' : Number(a.rate).toLocaleString('de-DE',{maximumFractionDigits:8})+' % p. a.'}</small></span><strong class="ftir-money ftir-independent">${money(a.independent_cents)}</strong></summary><div>
      ${info([
        ['Kontostand zum '+dateLabel(a.balance_date),money(a.balance_cents)],
        ['Zinsberechnung',model.enabled ? `${intervals[model.accrual]} · ${model.method}` : 'Deaktiviert'],
        ['Gutschrift',`${intervals[model.credit]} · ${a.target_name}`],
        ['Aufgelaufen',money(a.accrued_cents)],['Fällig und offen im Jahr',money(a.due_cents)],
        ['Gebucht (brutto)',money(a.booked_cents)],['Gebucht (netto)',money(a.booked_net_cents)],
        ['Steuerabzüge',money(a.withheld_cents)],['Berechnet − gebucht',money(a.difference_cents)],
        ['Nächste erwartete Gutschrift (Planung)',next(a.next)],['Nächste Gutschrift (unabhängig)',next(a.next_independent)],
        ['Jahresprognose aus Planung',money(a.planned_cents)],['Unabhängige Jahreshochrechnung',money(a.independent_cents)],
      ])}
      ${a.historical_gap?notice('Zinsdaten vor Eröffnung, bei fehlender Kondition oder bei ungeklärter Kontodifferenz können lückenhaft sein.'):''}
      ${!a.target_active?notice('Gutschriftkonto archiviert. Bitte ein aktives Zielkonto wählen.'):a.target_opening>a.balance_date?notice('Gutschriftkonto verfügbar ab '+dateLabel(a.target_opening)+'.'):''}
      <details class="ftir-group" ${detailsTag('rates:',a.account_id,open)}><summary>Konditionshistorie</summary><div>${info((model.rates||[]).map(r=>[dateLabel(r.effective),Number(r.yearly_rate).toLocaleString('de-DE',{maximumFractionDigits:8})+' % p. a.']))}</div></details>
      ${a.active ? plainButton('Planbezug verwalten',`data-ftir-mapping="${esc(a.account_id)}"`) : ''}</div></details>`;
  }

  function taxMarkup(groups, open) {
    return `<section class="panel"><div class="top"><h2 class="section-title">Freistellungsplanung</h2>${plainButton('+ Zuordnung','data-ftir-new-tax')}</div><p class="muted">Planungshilfe auf Basis der unabhängigen Hochrechnung und erfasster weiterer Kapitalerträge. Steuerliche Zuordnungen gelten für das gewählte Jahr.</p>
      ${groups.map(g => `<details class="ftir-group ftir-tax-group" ${detailsTag('tax:',g.id||g.label,open)}><summary><span>${esc(g.label)}</span><strong class="ftir-money">${money(g.assigned_cents)}</strong></summary><div>
        <div class="ftir-line"><span><strong>${esc(g.owners.join(', '))}</strong></span>${pencil(g.id?`data-ftir-tax="${esc(g.id)}"`:`data-ftir-tax-owner="${esc(g.owners[0])}"`)}</div>
        ${info([['Sparer-Pauschbetrag',money(g.allowance_cents)],['Erwartete Kapitalerträge',money(g.projected_cents)],['Freistellungsaufträge gesamt',money(g.assigned_cents)],['Noch verteilbarer Betrag',money(g.unallocated_cents)],['Voraussichtlich verbleibender Freibetrag',money(g.remaining_cents)],['Voraussichtliche Überschreitung',money(g.excess_cents)]])}
        ${g.unallocated_cents<0 ? notice('Die erfassten Freistellungsaufträge liegen über dem hinterlegten Pauschbetrag.') : ''}
        ${g.redistribution_cents>0 ? notice(`Zwischen den Banken sind bis zu ${money(g.redistribution_cents)} umverteilbar.`) : ''}
        ${g.banks.map(b=>`<div class="ftir-bank"><strong>${esc(b.bank)}</strong>${info([['Freistellungsauftrag',money(b.allocated_cents)],['Erwartete Kapitalerträge',money(b.projected_cents)],['Voraussichtlich frei',money(b.remaining_cents)],['Voraussichtlich ungedeckt',money(b.excess_cents)]])}</div>`).join('')}</div></details>`).join('')}</section>`;
  }

  function editTax(panel, report, entry, initialOwner) {
    const group = entry || {label:initialOwner||'',owners:initialOwner?[initialOwner]:[],orders:[]};
    const taken = new Set(report.tax_groups.filter(g => g.id && g.id !== entry?.id).flatMap(g => g.owners));
    const available = report.owners.filter(o => !taken.has(o));
    const node = dialog(panel,'Freistellungsplanung · '+report.year,`<form class="ftir-fields ftir-tax-form">
      <label>Steuerliche Zuordnung<input name="label" maxlength="100" required value="${esc(group.label)}"></label>
      <fieldset class="ft-debit-group"><legend>Kontoinhaber</legend>${available.map(o=>`<label class="ftir-check"><input type="checkbox" name="owners" value="${esc(o)}" ${group.owners.includes(o)?'checked':''}> ${esc(o)}</label>`).join('')||'<p>Alle Inhaber sind bereits zugeordnet.</p>'}</fieldset>
      <div class="ftir-grid"><label>Sparer-Pauschbetrag${euroInput('allowance',group.allowance_cents,'required')}</label><label>Weitere Kapitalerträge ohne Bankzuordnung${euroInput('external',group.external_cents)}</label></div>
      <section><h3>Freistellungsaufträge je Bank</h3><div data-ftir-order-list></div>${plainButton('+ Bank','data-ftir-add-bank')}</section>
      ${group.id?plainButton('Zuordnung löschen','data-ftir-delete-tax','class="danger"'):''}
      ${actions('Freistellungsplanung speichern')}</form>`);
    if (!node) return;
    const form = node.querySelector('form');
    const banks = form.querySelector('[data-ftir-order-list]');
    let nextId = 0;
    const append = (order = {}) => {
      const unique = 'bank-choice-'+nextId++;
      const bankOptions = [{id:'',name:'Bank aus Kontenstammdaten wählen'}, ...report.banks.map(name=>({id:name,name}))];
      const row = document.createElement('div');
      row.className = 'ftir-row';
      row.innerHTML = `<div style="grid-column:1/3">${picker(unique,'Bank auswählen',bankOptions,bankOptions.some(b=>b.id===order.bank)?order.bank:'')}</div>
        ${trash('data-ftir-remove-bank')}<label style="grid-column:1/-1">Bankname<input name="bank" maxlength="100" required value="${esc(order.bank||'')}"></label>
        <label>Freistellungsauftrag${euroInput('order',order.amount_cents)}</label><label>Weitere Kapitalerträge bei der Bank${euroInput('outside',order.external_cents)}</label>`;
      banks.append(row);
      bindPicker(row,unique,'Bank auswählen',bankOptions,b => {if (b) row.querySelector('[name=bank]').value=b;});
      row.querySelector('[data-ftir-remove-bank]').onclick = () => row.remove();
    };
    group.orders.forEach(append);
    form.querySelector('[data-ftir-add-bank]').onclick = () => append();
    bindCancel(node);
    const remove = form.querySelector('[data-ftir-delete-tax]');
    if (remove) remove.onclick = async () => {
      if (!await window.FTDialog.confirm('Freistellungsplanung','Diese Zuordnung mit allen zugehörigen Aufträgen für '+report.year+' löschen?')) return;
      submit(node,remove,async () => {
        await api(panel,'delete_tax',{year:report.year,id:group.id,revision:group.revision});
        node.close();await loadReport(panel);
      });
    };
    form.onsubmit = e => {
      e.preventDefault();
      submit(node,e.submitter,async () => {
        await api(panel,'save_tax',{
          year:report.year, id:group.id, revision:group.revision, label:value(form,'label'),
          owners:new FormData(form).getAll('owners'), allowance_cents:cents(value(form,'allowance')),
          external_cents:cents(value(form,'external')),
          orders:[...banks.children].map(row => ({
            bank:row.querySelector('[name=bank]').value, amount_cents:cents(row.querySelector('[name=order]').value),
            external_cents:cents(row.querySelector('[name=outside]').value),
          })),
        });
        node.close();await loadReport(panel);
      });
    };
  }

  function planMapping(panel, account, report) {
    const months = Array.from({length:12},(_,i) => ({
      id:report.year+'-'+String(i+1).padStart(2,'0'),
      name:new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric'}).format(new Date(report.year,i,1)),
    }));
    const current = months.find(o=>o.id===panel.month)?.id || months[0].id;
    const node = dialog(panel,'Planbezug · '+account.name,`<form class="ftir-fields">
      <p class="muted">Eine bereits geplante Zinseinnahme kann mit diesem Konto verknüpft werden. So zählt der prognostizierte Zinsertrag nur einmal.</p>
      <div><small>Monat</small>${picker('month','Monat auswählen',months,current)}</div>
      <div data-ftir-mapping-choices></div>${actions('Planbezug speichern')}</form>`);
    if (!node) return;
    const form = node.querySelector('form');
    const region = form.querySelector('[data-ftir-mapping-choices]');
    const save = form.querySelector('[type=submit]');
    let state = null, request = 0;
    const update = async month => {
      const seq = ++request;
      save.disabled = true;state = null;region.textContent = 'Planpositionen werden geladen …';
      try {
        const result = await api(panel,'mapping',{month,account_id:account.account_id});
        if (seq !== request || !node.open) return;
        state = result;
        const options = [{id:'',name:'Ohne Planbezug'},...result.options.map(o=>({id:o.id,name:o.name+' · '+money(o.amount_cents)}))];
        if (result.position_id && !options.some(o=>o.id===result.position_id)) options.push({id:result.position_id,name:'Gespeicherter Planbezug'});
        region.innerHTML = result.released || result.position_id ? picker('position','Einnahmenposition wählen',options,result.position_id||'') : '<p class="muted">Für diesen Monat liegt kein freigegebener Plan vor.</p>';
        bindPicker(region,'position','Einnahmenposition wählen',options,() => save.disabled = (!result.released || !account.setting.enabled) && value(form,'position') !== '');
        save.disabled = (!result.released || !account.setting.enabled) && (Boolean(result.position_id) || !result.released);
      } catch (error) {
        if (seq === request) region.textContent = error?.message || String(error);
      }
    };
    bindPicker(form,'month','Monat auswählen',months,update);
    bindCancel(node);
    update(current);
    form.onsubmit = e => {
      e.preventDefault();
      if (!state) return;
      submit(node,e.submitter,async () => {
        await api(panel,'save_mapping',{
          account_id:account.account_id, month:value(form,'month'), position_id:value(form,'position')||null,
          previous_position_id:state.position_id,
        });
        node.close();await loadReport(panel);
      });
    };
  }

  function renderReport(panel, open) {
    const report = panel.interestReport;
    const year = panel.interestYear ?? Number((panel.month || today()).slice(0,4));
    if (!report || report.year !== year) return `<section class="panel ft-interest" aria-live="polite">${esc(panel.interestError || 'Zinsentwicklung wird geladen …')}</section>`;
    const owner = panel.interestOwner || '';
    const accounts = report.accounts.filter(a=>(!owner||a.owner===owner)&&window.FTFilters?.matches(panel,a,false)!==false);
    const taxGroups = report.tax_groups.filter(g=>!owner||g.owners.includes(owner));
    const ownerList = [...new Set([...report.owners,...report.accounts.map(a=>a.owner)])].sort((a,b)=>a.localeCompare(b,'de'));
    const byOwner = new Map();
    for (const a of accounts) {
      if (!byOwner.has(a.owner)) byOwner.set(a.owner,new Map());
      const banks = byOwner.get(a.owner);
      if (!banks.has(a.bank)) banks.set(a.bank,[]);
      banks.get(a.bank).push(a);
    }
    const summary = [
      ['Tatsächlich gebuchte Zinsen',rollup(accounts,'booked_cents'),''],
      ['Jahresprognose aus freigegebener Planung',rollup(accounts,'planned_cents'),'ftir-planned'],
      ['Unabhängige Jahreshochrechnung',rollup(accounts,'independent_cents'),'ftir-independent'],
      ['Hinterlegte Freistellungsaufträge',rollup(taxGroups,'assigned_cents'),''],
    ];
    const omitted = Object.values(report.unassigned).reduce((n,v)=>n+v,0);
    return `<div class="ft-interest" data-ftir-report><section class="panel"><div class="ftir-controls">
      ${picker('year','Jahr auswählen',yearOptions(report),year)}
      ${window.FTFilters&&!owner?'':picker('owner','Kontoinhaber filtern',ownerOptions(ownerList),owner)}
    </div><p class="muted">Freistellungsaufträge gelten je vollständiger Steuergruppe. Bruttoerträge · Berechnungsstand ${dateLabel(report.as_of)}${owner && taxGroups.some(g=>g.owners.length>1)?' · Gemeinsame Freistellungsaufträge werden vollständig gezeigt.':''}</p>
    <div class="ftir-grid">${summary.map(([label,total,tone])=>`<div class="panel ftir-kpi"><small>${label}</small><strong class="${tone}">${money(total)}</strong></div>`).join('')}</div>
    ${panel.interestError?notice(panel.interestError):''}
    ${!report.released_months.length && Number(report.as_of.slice(0,4)) <= year?'<p class="muted">Keine freigegebenen Monatsplanungen im Prognosezeitraum dieses Jahres. Die Prognose verwendet verfügbare Kontobewegungen und bekannte Zinskonditionen.</p>':''}
    ${omitted?notice(`${omitted} freigegebene Planpositionen haben fehlende oder ungeeignete Kontozuordnungen. Nur zuordenbare Kontobewegungen fließen ein.`):''}
    </section>${(()=>{const tabs=[['owners','Konten nach Inhaber'],['tax','Freistellungsplanung'],['chart','Zinsverlauf']];const active=tabs.some(([id])=>id===panel.interestDetailTab)?panel.interestDetailTab:'owners';
      const owners=byOwner.size?`<section class="panel ftir-owner-list"><h2 class="section-title">Konten nach Inhaber</h2>${[...byOwner].map(([name,banks])=>`<details class="ftir-group ftir-owner-group" ${detailsTag('owner:',name,open)}><summary>${esc(name)}</summary><div>${[...banks].map(([bank,rows])=>`<h3 class="ftir-bank">${esc(bank||'Ohne Bankangabe')}</h3>${rows.map(a=>accountDetails(a,open)).join('')}`).join('')}</div></details>`).join('')}</section>`:'<section class="panel">Keine verzinsten Konten oder erfassten Zinsgutschriften in dieser Auswahl.</section>';
      const chartPanel=accounts.length?chart(cumulative(accounts,year),report.as_of,open):'<section class="panel">Keine verzinsten Konten oder erfassten Zinsgutschriften in dieser Auswahl.</section>';
      const contents={owners,tax:taxMarkup(taxGroups,open),chart:chartPanel};
      return `<div class="ftir-report-tabs" role="tablist" aria-label="Bereiche der Zinsentwicklung">${tabs.map(([id,label])=>`<button type="button" class="ftir-report-tab" role="tab" id="ftir-tab-${id}" data-ftir-tab="${id}" aria-selected="${id===active}" aria-controls="ftir-pane-${id}" tabindex="${id===active?'0':'-1'}">${label}</button>`).join('')}</div><div class="ftir-report-panes">${tabs.map(([id])=>`<div id="ftir-pane-${id}" data-ftir-pane="${id}" role="tabpanel" aria-labelledby="ftir-tab-${id}" ${id===active?'':'hidden'}>${contents[id]}</div>`).join('')}</div>`;
    })()}</div>`;
  }

  const ownerOptions = list => [{id:'',name:'Alle Kontoinhaber'},...list.map(o=>({id:o,name:o}))];
  const yearOptions = report => {
    const yearNow = Number(report.as_of.slice(0,4));
    return Array.from({length:Math.min(2200,yearNow+10)-1899},(_,i)=>({
      id:Math.min(2200,yearNow+10)-i,name:String(Math.min(2200,yearNow+10)-i),
    }));
  };

  async function loadReport(panel) {
    if (!panel._hass) return;
    const seq = panel.interestRequest = (panel.interestRequest || 0)+1;
    panel.interestYear ??= Number((panel.month || today()).slice(0,4));
    panel.interestError = '';
    panel.render();
    try {
      const data = await api(panel,'report',{year:panel.interestYear});
      if (seq !== panel.interestRequest) return;
      panel.interestReport = data;
    } catch (error) {
      if (seq === panel.interestRequest) panel.interestError = error?.message || String(error);
    }
    if (seq === panel.interestRequest && panel.section === 'interest') panel.render();
  }

  function selectReportTab(panel, id, focus=false) {
    const root=panel.shadowRoot?.querySelector('[data-ftir-report]');
    if(!root||!['owners','tax','chart'].includes(id))return;
    panel.interestDetailTab=id;
    root.querySelectorAll('[data-ftir-tab]').forEach(button=>{const selected=button.dataset.ftirTab===id;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;if(selected&&focus)button.focus({preventScroll:true});});
    root.querySelectorAll('[data-ftir-pane]').forEach(pane=>{pane.hidden=pane.dataset.ftirPane!==id;});
  }

  function bindReport(panel) {
    window.FTBindZoom?.(panel.shadowRoot);
    const root = panel.shadowRoot.querySelector('[data-ftir-report]');
    const report = panel.interestReport;
    if (!root || !report) return;
    root.querySelectorAll('[data-ftir-tab]').forEach(button=>{
      button.addEventListener('click',()=>selectReportTab(panel,button.dataset.ftirTab,true));
      button.addEventListener('keydown',e=>{const ids=['owners','tax','chart'],i=ids.indexOf(button.dataset.ftirTab);let n;if(e.key==='ArrowRight')n=(i+1)%ids.length;else if(e.key==='ArrowLeft')n=(i+ids.length-1)%ids.length;else if(e.key==='Home')n=0;else if(e.key==='End')n=ids.length-1;else return;e.preventDefault();selectReportTab(panel,ids[n],true);});
    });
    bindPicker(root,'year','Jahr auswählen',yearOptions(report),id => {
      panel.interestYear = Number(id);loadReport(panel);
    });
    bindPicker(root,'owner','Kontoinhaber filtern',ownerOptions([...new Set([...report.owners,...report.accounts.map(a=>a.owner)])].sort((a,b)=>a.localeCompare(b,'de'))),id => {
      panel.interestOwner = id;panel.render();
    });
    root.querySelector('[data-ftir-new-tax]').onclick = () => editTax(panel,report);
    root.querySelectorAll('[data-ftir-tax]').forEach(b=>b.onclick=() => editTax(panel,report,report.tax_groups.find(g=>g.id===b.dataset.ftirTax)));
    root.querySelectorAll('[data-ftir-tax-owner]').forEach(b=>b.onclick=() => editTax(panel,report,null,b.dataset.ftirTaxOwner));
    root.querySelectorAll('[data-ftir-mapping]').forEach(b=>b.onclick=() => planMapping(panel,report.accounts.find(a=>a.account_id===b.dataset.ftirMapping),report));
  }

  function planSummary(data, month) {
    const p = data?.interest_income?.[month];
    if (!p) return data?.interest_income_error ? '<section class="panel" role="status">Zinsprognose derzeit nicht verfügbar.</section>' : '';
    return `<section class="panel ft-interest"><div class="ftir-line"><span><strong>Prognostizierte Zinseinnahmen</strong><small>Brutto · aus dem Zinsmodell</small></span><strong class="ftir-money ftir-planned">${money(p.expected_cents)}</strong></div>
      <div class="ftir-line"><span>Einnahmen inkl. Zinsprognose</span><strong class="ftir-money">${money((data.totals_cents?.income||0)+p.adjustment_cents)}</strong></div></section>`;
  }

  window.FTInterest = {api,bindReport,cents,closingDetails,editTaxFields,loadReport,openKeys,planSummary,proposalMarkup,
    renderReport,review,selectReportTab,settings,styles,taxes};
})();
