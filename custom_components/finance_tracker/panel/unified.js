/* Finance Tracker 3.0 — stable unified navigation, no child remount on tab switch. */
(() => {
  // Display only; date inputs, sorting, IDs and API payloads retain ISO values.
  window.FTDisplayDate = (value, short = false) => {
    const raw = String(value ?? '');
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    return m ? `${m[3]}.${m[2]}.${short ? '' : m[1]}` : raw;
  };
  const ftFonts={system:'system-ui, sans-serif',roboto:'Roboto, sans-serif',arial:'Arial, sans-serif',verdana:'Verdana, sans-serif',trebuchet:'Trebuchet MS, sans-serif',georgia:'Georgia, serif',open_sans:'Open Sans, sans-serif',lato:'Lato, sans-serif',montserrat:'Montserrat, sans-serif',inter:'Inter, sans-serif',nunito:'Nunito, sans-serif',tahoma:'Tahoma, sans-serif',calibri:'Calibri, sans-serif',segoe:'Segoe UI, sans-serif',ubuntu:'Ubuntu, sans-serif',times:'Times New Roman, serif',palatino:'Palatino, serif',courier:'Courier New, monospace',mono:'monospace',serif:'serif'};
  const ftFontNames={system:'Systemschrift',roboto:'Roboto',arial:'Arial',verdana:'Verdana',trebuchet:'Trebuchet MS',georgia:'Georgia',open_sans:'Open Sans',lato:'Lato',montserrat:'Montserrat',inter:'Inter',nunito:'Nunito',tahoma:'Tahoma',calibri:'Calibri',segoe:'Segoe UI',ubuntu:'Ubuntu',times:'Times New Roman',palatino:'Palatino',courier:'Courier New',mono:'Monospace',serif:'Serif'};
  const ftDefaults={font:'system',card:'#253747',card2:'#314858',card3:'#3b5566',button:'#3e596c',subheader:'#253747',group:'#314858',start:'#172432',end:'#415b70'};
  const colorKeys=['card','card2','card3','button','subheader','group','start','end'];
  const withPalette=base=>{const palette=[],assignments={};for(const k of colorKeys){const value=base[k].toLowerCase();if(!palette.includes(value)&&palette.length<6)palette.push(value);assignments[k]=palette.includes(value)?palette.indexOf(value):null;}while(palette.length<6)palette.push(base.card);return {...base,palette,assignments};};
  const designDefaults=withPalette(ftDefaults);

  const contrast=color=>{const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#000000':'#ffffff';};
  // Choose a legible shade of the semantic color against each configured surface.
  const ftLuminance=color=>{const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];};
  const ftRatio=(a,b)=>{const x=ftLuminance(a),y=ftLuminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
  const ftReadable=(color,bg)=>{const base=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));const target=contrast(bg)==='#000000'?0:255;for(let n=0;n<=100;n++){const c='#'+base.map(v=>Math.round(v+(target-v)*n/100).toString(16).padStart(2,'0')).join('');if(ftRatio(c,bg)>=4.5)return c;}return contrast(bg);};

  window.FTDesign = {
    defaults:designDefaults, fonts:ftFonts, fontNames:ftFontNames, contrast, readable:ftReadable, clone:d=>JSON.parse(JSON.stringify(d)), current:JSON.parse(JSON.stringify(designDefaults)),
    apply(element, settings){
      const d={...designDefaults,...settings};
      if(!ftFonts[d.font]||!colorKeys.every(k=>/^#[0-9a-f]{6}$/i.test(d[k])))return;
      const light=contrast(d.card)==='#000000';
      const vars={'--ft-font':ftFonts[d.font],'--ft-text':contrast(d.card),'--ft-secondary':contrast(d.card),'--ft-divider':light?'#81909b':'#607484'};
      for(const k of colorKeys){vars['--ft-'+k]=d[k];vars['--ft-'+k+'-text']=contrast(d[k]);for(const [role,color] of Object.entries({accent:'#288ad1',good:'#168950',bad:'#d04646',warn:'#bb7900'}))vars['--ft-'+k+'-'+role]=ftReadable(color,d[k]);}
      for(const [key,value] of Object.entries(vars))element.style.setProperty(key,value);
      window.FTDesign.current=d;
    }
  };
  window.FTBackgroundStyles = `
    :host {--card-background-color:var(--ft-card,#253747);--primary-background-color:var(--ft-card,#253747);--secondary-background-color:var(--ft-card,#253747);--primary-text-color:var(--ft-text,#edf3fa);--secondary-text-color:var(--ft-secondary,#b7c7d3);--divider-color:var(--ft-divider,#607484);background:linear-gradient(150deg,var(--ft-start,#172432),var(--ft-end,#415b70));font-family:var(--ft-font,system-ui,sans-serif);}
    :host *, :host button, :host input, :host select, :host textarea {font-family:var(--ft-font,system-ui,sans-serif)!important;}
    :is(.panel,.hero,.summary,.card,.draft-dialog,.account-dialog,.ft-month-dialog,.ft-search-dialog,.help-dialog){background-color:var(--ft-card)!important;color:var(--ft-card-text)!important;--primary-text-color:var(--ft-card-text);--secondary-text-color:var(--ft-card-text);--ft-sem-accent:var(--ft-card-accent);--ft-sem-good:var(--ft-card-good);--ft-sem-bad:var(--ft-card-bad);--ft-sem-warn:var(--ft-card-warn);}
    :is(.tpl-group,.ft22-position,.category-owner,.owner,.ftir-group,.plan-position,.account-booking-card){background-color:var(--ft-card2)!important;color:var(--ft-card2-text)!important;--primary-text-color:var(--ft-card2-text);--secondary-text-color:var(--ft-card2-text);--ft-sem-accent:var(--ft-card2-accent);--ft-sem-good:var(--ft-card2-good);--ft-sem-bad:var(--ft-card2-bad);--ft-sem-warn:var(--ft-card2-warn);}
    :is(.plan-actual-item,.ftir-account){background-color:var(--ft-card3)!important;color:var(--ft-card3-text)!important;--primary-text-color:var(--ft-card3-text);--secondary-text-color:var(--ft-card3-text);--ft-sem-accent:var(--ft-card3-accent);--ft-sem-good:var(--ft-card3-good);--ft-sem-bad:var(--ft-card3-bad);--ft-sem-warn:var(--ft-card3-warn);}
    /* Consistent up/down indicators for disclosure controls, driven by their real state. */
    button[aria-expanded] :is(.ft-list-group-symbol,.tpl-group-symbol,.owner-symbol,.ft-owner-symbol,.change-type-symbol,.proposal-status-symbol){font-size:0!important;display:inline-grid!important;place-items:center!important}
    button[aria-expanded] :is(.ft-list-group-symbol,.tpl-group-symbol,.owner-symbol,.ft-owner-symbol,.change-type-symbol,.proposal-status-symbol)::before,
    button[data-detail][aria-expanded]::before{content:"";display:block;box-sizing:border-box;width:9px;height:9px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:translateY(-2px) rotate(45deg)}
    button[aria-expanded="true"] :is(.ft-list-group-symbol,.tpl-group-symbol,.owner-symbol,.ft-owner-symbol,.change-type-symbol,.proposal-status-symbol)::before,
    button[data-detail][aria-expanded="true"]::before{transform:translateY(2px) rotate(225deg)}
    button[data-detail][aria-expanded]{font-size:0!important;display:inline-grid!important;place-items:center!important}
    details>summary{list-style:none;cursor:pointer}details>summary::-webkit-details-marker{display:none}details>summary::marker{content:""}
    details>summary::after{content:""!important;color:inherit!important;display:block;float:right;flex:none;width:9px;height:9px;box-sizing:border-box;margin:4px 4px 0 10px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:translateY(-2px) rotate(45deg)}
    details[open]>summary::after{transform:translateY(2px) rotate(225deg)}
    .ft-debit-finding>summary>span[aria-hidden="true"],.ft-debit-diagnostics-toggle>.ft-debit-diagnostics-symbol{display:none!important}
    /* Rows do not represent separate card surfaces. */
    :is(.tpl-item,.ft22-line,.cat-row,.compact-account,.ftir-line,.plan-actual-link){background:transparent!important;color:inherit;}
    .position-table .plan-position-group>td{background:transparent!important;border-top:0!important;border-bottom:0!important;}
    :is(.finance-head,.ft-page-head,.head,.header,.bar,.sticky-header-group){background:var(--ft-subheader)!important;color:var(--ft-subheader-text)!important;--primary-text-color:var(--ft-subheader-text);--secondary-text-color:var(--ft-subheader-text);--ft-sem-accent:var(--ft-subheader-accent);--ft-sem-good:var(--ft-subheader-good);--ft-sem-bad:var(--ft-subheader-bad);--ft-sem-warn:var(--ft-subheader-warn);}
    :is(.ft-inline-subnav,.nav,.help-nav) button{background-color:var(--ft-subheader)!important;color:var(--ft-subheader-text)!important;}
    button:not(:is(.ft22-position-head,.ft-owner-toggle,.owner-toggle,.change-type-toggle,.proposal-status-toggle,.ft-list-group-toggle,.tpl-group-head,.ft-by-account-owner-toggle,.ft-by-account-bank-toggle,[data-tab],[data-sub],[data-view],[data-help-tab])){background-color:var(--ft-button)!important;color:var(--ft-button-text)!important;}
    :is(.ft22-position-head,.ft-owner-toggle,.owner-toggle,.change-type-toggle,.proposal-status-toggle,.ft-list-group-toggle,.tpl-group-head,.ft-by-account-owner-toggle,.ft-by-account-bank-toggle,.finding-group-title){background-color:var(--ft-group)!important;color:var(--ft-group-text)!important;--primary-text-color:var(--ft-group-text);--secondary-text-color:var(--ft-group-text);--ft-sem-accent:var(--ft-group-accent);--ft-sem-good:var(--ft-group-good);--ft-sem-bad:var(--ft-group-bad);--ft-sem-warn:var(--ft-group-warn);}
    :is(.tpl-group-head,.ft22-position-head,.ft-owner-toggle,.owner-toggle,.change-type-toggle,.proposal-status-toggle,.ft-list-group-toggle) :is(.tpl-group-name,strong,small){color:var(--ft-group-text)!important;}
    :is(.ftir-planned,.help-kicker,.help-step,.picker-group,.plan-category-title,.ft-actual-kind-head h3,.category-group-title){color:var(--ft-sem-accent,var(--ft-card-accent))!important;}
    :is(.good,.positive,.ft22-income-positive,.positive-amount){color:var(--ft-sem-good,var(--ft-card-good))!important;}
    :is(.bad,.negative,.ft22-over,.negative-amount,.ftir-dialog-error){color:var(--ft-sem-bad,var(--ft-card-bad))!important;}
    :is(.warn,.warning,.ftir-independent,.ftir-incomplete){color:var(--ft-sem-warn,var(--ft-card-warn))!important;}
    :is(.muted,.note,.sub,.eyebrow,.ft-actual-count,.ft-actual-position-category,.ft-history-source){color:var(--primary-text-color)!important;}
    button.ft-trash{color:var(--ft-button-bad)!important;}
    .wrap > section.panel:has(> .owner){background:transparent!important;color:var(--ft-card-text)!important;}
    .wrap > section.panel:has(> .owner) > h2{background:var(--ft-card);color:var(--ft-card-text);padding:10px 12px;border-radius:10px;}
    .wrap > .error{color:#5c1820;background:#f9d8d8;}
    /* Shared framed subheader. Navigation directly follows the header in three views. */
    .wrap > :is(.sticky-header-group,.finance-head,.head):has(+ .ft-inline-subnav:not([hidden])){border:1px solid var(--divider-color,#607484)!important;border-bottom:0!important;border-radius:14px 14px 0 0!important;margin:0!important;box-shadow:none!important;}
    .wrap > .sticky-header-group:has(+ .ft-inline-subnav:not([hidden])) > .ft-page-head{border:0!important;border-radius:13px 13px 0 0!important;margin:0!important;padding:12px!important;box-shadow:none!important;}
    .wrap > :is(.finance-head,.head):has(+ .ft-inline-subnav:not([hidden])){padding:12px!important;}
    .wrap > :is(.sticky-header-group,.finance-head,.head) + .ft-inline-subnav:not([hidden]){box-sizing:border-box;background:var(--ft-subheader,#253747)!important;color:var(--ft-subheader-text,#fff);border:1px solid var(--divider-color,#607484)!important;border-top:0!important;border-radius:0 0 14px 14px!important;margin:0 0 14px!important;padding:0 12px 12px!important;}
    .wrap > .header:has(> .ft-inline-subnav){box-sizing:border-box;border:1px solid var(--divider-color,#607484)!important;border-radius:14px!important;padding:12px!important;margin:0 0 14px!important;box-shadow:none!important;}
    .wrap > .header > .ft-inline-subnav{margin:0!important;padding:8px 0 0!important;border-top:1px solid var(--divider-color,#607484)!important;border-bottom:0!important;}
    /* The active navigation choice has a raised surface, not an underline. */
    :is(.nav,.help-nav,.ft-inline-subnav)>button:is(.active,[aria-selected="true"],[aria-current="page"]){
      background-color:var(--ft-button,#3e596c)!important;
      background-image:linear-gradient(180deg,rgba(255,255,255,.20) 0%,rgba(255,255,255,.07) 46%,rgba(0,0,0,.14) 100%)!important;
      color:var(--ft-button-text,#fff)!important;
      border-color:var(--divider-color,#607484)!important;
      box-shadow:inset 0 1px 0 rgba(255,255,255,.34),inset 0 -1px 0 rgba(0,0,0,.25),0 3px 5px rgba(0,0,0,.36)!important;
      font-weight:700;
    }
    :is(.nav,.help-nav,.ft-inline-subnav)>button:is(.active,[aria-selected="true"],[aria-current="page"]):active{box-shadow:inset 0 2px 4px rgba(0,0,0,.30),0 1px 2px rgba(0,0,0,.18)!important;}
  `;
  // Shared geometry for the four subheaders and the monthly template view.
  window.FTHeaderStyles = `
    main.wrap{padding-top:12px!important}
    main.wrap>:is(.sticky-header-group,.finance-head,.ft-page-head,.head,.header){margin-top:0!important}
    .sticky-header-group>:is(.finance-head,.ft-page-head){margin-top:0!important}

    :is(.ft-page-head,.header) .title{font-size:23px!important;font-weight:760!important;line-height:1.18!important;letter-spacing:-.5px!important;margin:0 0 4px!important;overflow-wrap:anywhere}
    :is(.ft-page-head,.header) .sub{font-size:12px!important;line-height:1.35!important;margin:0!important;color:var(--ft-subheader-text)!important}
    [data-ft-dashboard-header]>[data-ft-dashboard-help]{box-sizing:border-box!important;width:32px!important;min-width:32px!important;height:32px!important;min-height:32px!important;padding:0!important;border-radius:50%!important;align-self:center!important}
    :is(.ft-page-head,.header) :is(.controls,.month-controls,.months){gap:6px!important;align-items:center!important;justify-content:flex-end!important;min-width:0}
    :is(.ft-page-head,.header) :is(#prev,#next,#refresh,#reload,#prev-month,#next-month,#refresh-month,#header-booking-search,[data-refresh]){box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 40px!important;width:40px!important;min-width:40px!important;max-width:40px!important;height:40px!important;min-height:40px!important;max-height:40px!important;padding:0!important;border-radius:10px!important}
    :is(.ft-page-head,.header) :is(.ft-month-trigger,#month-grid-open,.month-trigger){box-sizing:border-box!important;min-width:160px!important;min-height:40px!important;height:40px!important;padding:7px 10px!important;border-radius:10px!important;white-space:nowrap;font-size:14px!important}
    .ft-inline-subnav:not([hidden]){display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:7px!important}
    .ft-inline-subnav:not([hidden]) > button{box-sizing:border-box!important;width:100%;min-width:0;min-height:40px!important;padding:8px 7px!important;border-radius:10px!important;font-size:12px!important;line-height:1.3!important;text-align:center;overflow-wrap:anywhere}
    .wrap > .header > .ft-inline-subnav{padding-top:0!important;border-top:0!important}
    .closing-metrics>div{min-width:0}.closing-metrics strong{font-variant-numeric:tabular-nums}
    @media(max-width:390px){:is(.ft-page-head,.header) :is(.controls,.month-controls,.months){gap:5px!important}:is(.ft-page-head,.header) :is(#prev,#next,#refresh,#reload,#prev-month,#next-month,#refresh-month,#header-booking-search,[data-refresh]){flex-basis:36px!important;width:36px!important;min-width:36px!important;max-width:36px!important;height:36px!important;min-height:36px!important;max-height:36px!important}:is(.ft-page-head,.header) :is(.ft-month-trigger,#month-grid-open,.month-trigger){min-width:140px!important;height:36px!important;min-height:36px!important;font-size:12px!important}}
    @media(max-width:330px){:is(.ft-page-head,.header) :is(.ft-month-trigger,#month-grid-open,.month-trigger){min-width:125px!important}}
    /* One responsive five-control month bar across the main views. */
    :is(.ft-page-head,.header) :is(.controls,.month-controls,.months):not([hidden]):has([data-context-search],#header-booking-search){display:flex!important;flex-wrap:nowrap!important;width:100%!important;max-width:440px!important;margin-left:auto!important;gap:6px!important}
    :is(.ft-page-head,.header) :is([data-context-search],[data-month-prev],[data-month-next]){box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 40px!important;width:40px!important;min-width:40px!important;max-width:40px!important;height:40px!important;min-height:40px!important;max-height:40px!important;padding:0!important;border-radius:10px!important}
    :is(.ft-page-head,.header) :is(.controls,.month-controls,.months):has([data-context-search],#header-booking-search) :is(.ft-month-picker,#month-grid-open,.month-trigger){flex:1 1 0!important;min-width:0!important;max-width:none!important}
    :is(.ft-page-head,.header) .ft-month-picker .ft-month-trigger{width:100%!important;min-width:0!important}
    .closing-controls .months:has([data-context-search]){grid-column:1/-1!important;grid-row:1!important}
    @media(max-width:390px){:is(.ft-page-head,.header) :is(.controls,.month-controls,.months):has([data-context-search],#header-booking-search){gap:5px!important}:is(.ft-page-head,.header) :is([data-context-search],[data-month-prev],[data-month-next]){flex-basis:36px!important;width:36px!important;min-width:36px!important;max-width:36px!important;height:36px!important;min-height:36px!important;max-height:36px!important}:is(.ft-page-head,.header) :is(.controls,.month-controls,.months):has([data-context-search],#header-booking-search) :is(#month-grid-open,.month-trigger,.ft-month-trigger){min-width:0!important;padding:4px 6px!important;font-size:12px!important}}
    :is(.ft-page-head,.header) .controls[hidden]{display:none!important}
    :is(.ft-page-head,.header) svg[data-ft-month-icon]{display:block;width:24px;height:24px;flex:none;stroke:currentColor}

  `;

  // Framed titles use native legends, matching the existing Abschluss frame.
  window.FTCardTitleStyles = `
    fieldset.panel.ft-card-frame{display:block;box-sizing:border-box;min-inline-size:0;max-inline-size:100%;padding:8px 12px 12px;margin:0 0 14px;border:1px solid var(--divider-color,#607484);border-radius:14px;overflow:visible}
    .ft-card-frame>legend{box-sizing:border-box;max-inline-size:100%;padding:0 6px;margin-inline-start:3px;color:inherit;font-size:14px;font-weight:650;line-height:1.35;white-space:normal;overflow-wrap:anywhere}
    .ft-card-frame>.ft-card-note{margin:0 0 10px;font-size:12px;line-height:1.4}
    .ft-inline-subnav.ft-nav-odd:not([hidden])>button:last-child{grid-column:1/-1}
    .ft-inline-subnav.ft-nav-three:not([hidden]){grid-template-columns:repeat(3,minmax(0,1fr))!important}
    @media(max-width:375px){
      .ft-inline-subnav.ft-nav-three:not([hidden]){grid-template-columns:repeat(2,minmax(0,1fr))!important}
      .ft-inline-subnav.ft-nav-three:not([hidden])>button:last-child{grid-column:1/-1}
    }
  `;
  // Shared disclosure geometry; scoped to the existing Finance Tracker groups.
  window.FTDisclosureStyles = `
    :is(.change-workspace .change-type-toggle,.position-table .ft-list-group-toggle,.tpl-group-head,[data-dev-card]){box-sizing:border-box!important;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;width:100%!important;max-width:100%!important;min-width:0!important;min-height:44px!important;margin:0!important;padding:10px 12px!important;border:1px solid var(--divider-color,#607484)!important;border-radius:10px!important;background:var(--ft-group,var(--secondary-background-color,#314858))!important;color:var(--ft-group-text,var(--primary-text-color,#fff))!important;text-align:left!important;line-height:1.35!important;font-size:13px!important;font-weight:600!important}
    :is(.change-workspace .change-type-toggle,.position-table .ft-list-group-toggle,.tpl-group-head,[data-dev-card])>span:first-child{min-width:0;white-space:normal!important;overflow-wrap:anywhere;overflow:visible!important;text-overflow:clip!important}
    .change-workspace .change-type-toggle>span:first-child{display:flex;flex-wrap:wrap;gap:3px 8px;align-items:baseline}
    :is(.change-workspace .change-type-toggle,.position-table .ft-list-group-toggle,.tpl-group-head,[data-dev-card]) :is(.change-type-symbol,.ft-list-group-symbol,.tpl-group-symbol){box-sizing:border-box;display:inline-grid!important;place-items:center!important;flex:0 0 26px!important;width:26px;height:26px;border:1px solid var(--divider-color,#607484);border-radius:7px;margin:0!important;color:inherit!important}
    .change-workspace .change-type-group{border:0!important;margin:12px 0 0!important;min-width:0}
    .change-workspace .change-type-list{box-sizing:border-box;width:100%;margin:0;padding:10px 0 0!important;gap:8px!important}
    .change-workspace .change-type-list[hidden]{display:none!important}
    .position-table-wrap,.position-table{width:100%;max-width:100%;min-width:0}
    .position-table .plan-position-group>td{padding:10px 0 0!important;border:0!important}
    .position-table tr.ft-plan-group-item[data-plan-position-id]>td:first-child{padding-left:12px}
    .position-table tr.ft-plan-group-item[data-plan-position-id]>td:last-child{padding-right:12px}
    @media(max-width:600px){.position-table tr.ft-plan-group-item[data-plan-position-id]:not([hidden]){padding:10px 12px!important}.position-table .ft-plan-group-item[data-plan-position-id]>td{padding:0!important}}
  `;
  window.FTButtonStyles = `
/* HA2.0: action controls are gently raised; navigation is flat. */
button:not(:disabled):not([aria-disabled="true"]):not(:is(.ft22-position-head,.ft-owner-toggle,.owner-toggle,.change-type-toggle,.proposal-status-toggle,.ft-list-group-toggle,.tpl-group-head,.ft-by-account-owner-toggle,.ft-by-account-bank-toggle)) {
  background-image:linear-gradient(to bottom,rgba(255,255,255,.075),transparent 48%,rgba(0,0,0,.055));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.15),0 1px 3px rgba(0,0,0,.20);
}
button:not(:disabled):not([aria-disabled="true"]):active {box-shadow:inset 0 2px 3px rgba(0,0,0,.20);}
button:disabled,button[aria-disabled="true"] {box-shadow:none;background-image:none;}
button:is(.ft22-position-head,.ft-owner-toggle,.owner-toggle,.change-type-toggle,.proposal-status-toggle,.ft-list-group-toggle,.tpl-group-head,.ft-by-account-owner-toggle,.ft-by-account-bank-toggle) {background-image:none!important;box-shadow:none!important;}
:is(.nav,.help-nav,.ft-inline-subnav) button,button[data-tab],button[data-sub],button[data-view] {
  background-image:none!important;box-shadow:none!important;
  border-color:var(--divider-color,#394657);background-color:var(--secondary-background-color,#243142);
  color:var(--primary-text-color,#e8edf3);
}
:is(.nav,.help-nav,.ft-inline-subnav) button:is(.active,[aria-selected="true"],[aria-current="page"]),button[data-view].active,button[data-tab][aria-selected="true"] {
  background-image:none!important;box-shadow:inset 0 -2px 0 var(--primary-color,#4c9aff)!important;
  background-color:var(--card-background-color,#1e293b);color:var(--primary-text-color,#edf3fa);
  border-color:var(--primary-color,#4c9aff);font-weight:700;
}
button:focus-visible {outline:2px solid var(--primary-color,#4c9aff);outline-offset:2px;}
button.ft-pencil svg,button.ft-trash svg {width:17px;height:17px;display:block;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
`;

  // The chronicle is the source of truth for booking card layout and actions.
  window.FTChronicleStyles = `
.change-workspace .change-type-list{gap:6px}
.change-card.ft-change-tile{border:1px solid var(--divider-color,#394657);border-radius:12px;background:color-mix(in srgb,var(--card-background-color,#1e293b) 76%,transparent);display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:8px!important;padding:12px!important;min-width:0;max-width:100%}
.ft-change-tile .change-head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;padding-bottom:8px;border-bottom:1px solid var(--divider-color,#394657)}
.ft-change-tile .change-subject{flex:1;min-width:0;font-size:14px;font-weight:700;line-height:1.35;overflow-wrap:anywhere}
.ft-change-tile .change-actions{display:flex;gap:6px;flex-shrink:0}.ft-change-tile .change-void{color:var(--error-color,#ef5350);border:1px solid var(--error-color,#ef5350)}
.ft-change-tile .change-pencil{flex:0 0 32px;width:32px;min-width:32px;height:32px;min-height:32px;padding:0!important;margin:0!important;display:grid;place-items:center}
.ft-change-tile .ft-change-grid,.ft-change-tile .ft-change-footer{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;min-width:0;align-items:start}
.ft-change-tile .ft-change-cell{display:grid;gap:3px;min-width:0;font-size:13px;line-height:1.35;overflow-wrap:anywhere;white-space:normal}
.ft-change-tile .ft-change-cell small{display:block;font-size:11px;line-height:1.3;font-weight:400;color:var(--secondary-text-color,#a0aec0)}
.ft-change-right{text-align:right;align-items:flex-end}.ft-change-right strong{display:block;width:100%;text-align:right;font-variant-numeric:tabular-nums}
.ft-change-tile .ft-change-amount{font-size:15px;font-weight:700;font-variant-numeric:tabular-nums}
.ft-change-tile .ft-change-footer{border-top:1px solid var(--divider-color,#394657);padding-top:8px}
.ft-change-tile .ft-change-footer .ft-change-cell{font-size:11px;font-variant-numeric:tabular-nums}
.change-card.ft-change-tile .change-pencil{box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;max-width:32px!important;max-height:32px!important;border-radius:8px!important;line-height:1!important}
.change-card.ft-change-tile .change-void{color:var(--ft-button-bad,#fca5a5)!important;border:1px solid #b45353!important}
.chronicle-transfer{color:#14B8A6}
  `;
  const chronicleIcons={edit:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-.8L19.2 8a2.1 2.1 0 0 0-3-3L5 16.2 4 20ZM14.5 6.7l2.8 2.8"/></svg>',void:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></svg>'};
  window.FTChronicle={
    actions(controls){
      return controls.length?`<span class="change-actions">${controls.map(({kind,attrs,label})=>`<button type="button" class="booking-pencil change-pencil ${kind==='edit'?'ft-pencil':'ft-trash change-void'}" ${attrs} title="${label}" aria-label="${label}">${chronicleIcons[kind]}</button>`).join('')}</span>`:'';
    },
    amountClass(kind,cents){return kind==='transfer'?'chronicle-transfer':Number(cents)<0?'negative':'positive';},
    card({title,actions='',cells,footer='',extra=''}) {
      return `<article class="change-card chronicle-card ft-change-tile${extra?' '+extra:''}"><div class="change-head"><div class="change-subject">${title}</div>${actions}</div><div class="ft-change-grid">${cells.map(({label,value,right=false,amountClass})=>`<div class="ft-change-cell${right?' ft-change-right':''}"><small>${label}</small>${amountClass===undefined?`<span>${value}</span>`:`<strong class="ft-change-amount ${amountClass}">${value}</strong>`}</div>`).join('')}</div>${footer}</article>`;
    }
  };
  if(!window.FTDialog?.choose){
    const openDialog=({title='Finance Tracker',message='',kind='confirm',value='',confirmText, cancelText='Abbrechen', options=[]})=>new Promise(resolve=>{
      const dlg=document.createElement('dialog');
      dlg.setAttribute('aria-label',title);
      window.FTDesign.apply(dlg,window.FTDesign.current);
      dlg.style.cssText += ';font-family:var(--ft-font);--card-background-color:var(--ft-card);--primary-background-color:var(--ft-card);--secondary-background-color:var(--ft-card);--primary-text-color:var(--ft-text);--secondary-text-color:var(--ft-secondary);--divider-color:var(--ft-divider)';
      dlg.innerHTML=`<style>
        dialog{border:0;padding:0;background:transparent;color:var(--primary-text-color,#e8edf3);max-width:min(92vw,520px);width:100%}
        dialog::backdrop{background:rgba(0,0,0,.58);backdrop-filter:blur(1.5px)}
        .ftd{background:var(--card-background-color,#1e1e1e);border:1px solid var(--divider-color,#3a3a3a);border-radius:15px;box-shadow:0 18px 55px rgba(0,0,0,.45);overflow:hidden}
        .ftd-head{padding:14px 18px 10px;border-bottom:1px solid var(--divider-color,#343434)}
        .ftd-kicker{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--primary-color,#38a6d1);font-weight:800}
        .ftd-title{margin-top:3px;font-size:16px;font-weight:750}
        .ftd-body{padding:18px;white-space:pre-wrap;line-height:1.45;color:var(--primary-text-color,#e8edf3)}
        .ftd-choices{display:grid;gap:6px;max-height:min(55dvh,430px);overflow:auto;overscroll-behavior:contain}.ftd-choices button{text-align:left;overflow-wrap:anywhere;white-space:normal}.ftd-choices button[aria-pressed=true]{border-color:var(--primary-color,#38a6d1)}
        .ftd-input{width:100%;margin-top:14px;padding:11px 12px;border-radius:10px;border:1px solid var(--divider-color,#4a4a4a);background:var(--secondary-background-color,#151515);color:inherit;font:inherit}
        .ftd-actions{display:flex;justify-content:flex-end;gap:9px;padding:0 18px 18px}
        button{font:inherit;min-height:40px;padding:9px 16px;border-radius:10px;border:1px solid var(--divider-color,#454545);background:transparent;color:inherit;cursor:pointer}
        button.primary{background:var(--primary-color,#38a6d1);color:#fff;border-color:transparent;font-weight:700}
        button:focus-visible,.ftd-input:focus-visible{outline:2px solid var(--primary-color,#38a6d1);outline-offset:2px}
      button.ft-pencil,button.ft-trash{box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 32px!important;width:32px!important;min-width:32px!important;max-width:32px!important;height:32px!important;min-height:32px!important;max-height:32px!important;padding:0!important;margin:0!important;font-size:17px!important;line-height:1!important;border-radius:8px!important}button.ft-trash{color:#fca5a5!important;border:1px solid #b45353!important}

.ftd button:not(:disabled){background-color:var(--ft-button)!important;color:var(--ft-button-text)!important;background-image:linear-gradient(to bottom,rgba(255,255,255,.075),transparent 48%,rgba(0,0,0,.055));box-shadow:inset 0 1px 0 rgba(255,255,255,.15),0 1px 3px rgba(0,0,0,.20)}
.ftd button:not(:disabled):active{box-shadow:inset 0 2px 4px rgba(0,0,0,.27)}
</style><section class="ftd"><header class="ftd-head"><div class="ftd-kicker">Finance Tracker</div><div class="ftd-title"></div></header><div class="ftd-body"><div class="ftd-message"></div></div><div class="ftd-actions"></div></section>`;
      dlg.querySelector('.ftd-title').textContent=title;
      dlg.querySelector('.ftd-message').textContent=message;
      const body=dlg.querySelector('.ftd-body'),actions=dlg.querySelector('.ftd-actions');
      let input=null;
      if(kind==='prompt'){input=document.createElement('input');input.className='ftd-input';input.value=value??'';input.autocomplete='off';body.appendChild(input);}
      const finish=result=>{if(dlg.open)dlg.close();dlg.remove();resolve(result);};
      if(kind==='choose'){
        const list=document.createElement('div');
        list.className='ftd-choices';
        for(const option of options){
          const item=document.createElement('button');item.type='button';
          const selected=String(option.id)===String(value);
          item.textContent=option.name+(selected?' ✓':'');
          item.setAttribute('aria-pressed',String(selected));item.addEventListener('click',()=>finish(option.id));
          list.append(item);
        }
        body.append(list);
        if(options.length>18){
          const search=document.createElement('input');search.className='ftd-input';search.type='search';
          search.placeholder='Auswahl suchen';search.setAttribute('aria-label','Auswahl suchen');
          search.addEventListener('input',()=>{const query=search.value.trim().toLocaleLowerCase('de-DE');[...list.children].forEach(item=>item.hidden=!item.textContent.toLocaleLowerCase('de-DE').includes(query));});
          body.insertBefore(search,list);
        }
        const cancel=document.createElement('button');cancel.type='button';cancel.textContent=cancelText;
        cancel.onclick=()=>finish(null);actions.append(cancel);
        dlg.addEventListener('cancel',e=>{e.preventDefault();finish(null);});
        document.body.appendChild(dlg);dlg.showModal();
        queueMicrotask(()=>(list.querySelector('[aria-pressed=true]')||list.firstElementChild||cancel).focus());
        return;
      }
      if(kind!=='alert'){const cancel=document.createElement('button');cancel.type='button';cancel.textContent=cancelText;cancel.addEventListener('click',()=>finish(kind==='prompt'?null:false));actions.appendChild(cancel);}
      const ok=document.createElement('button');ok.type='button';ok.className='primary';ok.textContent=confirmText||(kind==='prompt'?'Übernehmen':kind==='alert'?'OK':'Bestätigen');ok.addEventListener('click',()=>finish(kind==='prompt'?input.value:true));actions.appendChild(ok);
      dlg.addEventListener('cancel',e=>{e.preventDefault();finish(kind==='prompt'?null:kind==='alert'?true:false);});
      document.body.appendChild(dlg);dlg.showModal();queueMicrotask(()=>{(input||ok).focus();});
    });
    window.FTDialog={
      choose:(title,options,value)=>openDialog({title,options,value,kind:'choose'}),
      confirm:(title,message,opts={})=>openDialog({title,message,kind:'confirm',...opts}),
      prompt:(title,message,opts={})=>openDialog({title,message,kind:'prompt',value:opts.value??'',...opts}),
      alert:(title,message,opts={})=>openDialog({title,message,kind:'alert',...opts})
    };
  }
  // Use HA's authenticated admin WebSocket commands, never direct storage writes.
  const dashboardPath='dashboard-finanzen';
  const resourcePath='/api/finance_tracker/ui/main.js';
  const buildVersion='4.4.1';
  const servedVersion='__FT_MANIFEST_VERSION__';
  const resourceUrl=resourcePath+'?v='+buildVersion.replace(/[.-]/g,'_');
  const initialDashboard={"title":"Finanzen","views":[{"title":"Monatsübersicht","path":"monatsuebersicht","icon":"mdi:wallet","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"ledger","dashboard_path":"dashboard-finanzen"}]},{"title":"Finanzplanung","path":"finanzplanung","icon":"mdi:chart-line","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"planning","dashboard_path":"dashboard-finanzen"}]},{"title":"Stammdaten","path":"stammdaten","icon":"mdi:database","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"master","dashboard_path":"dashboard-finanzen"}]},{"title":"Abschluss","path":"abschluss","icon":"mdi:clipboard-check-outline","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"closing","dashboard_path":"dashboard-finanzen"}]}]};
  const setupKey=Symbol.for('finance-tracker.dashboard-setup.'+buildVersion);
  const setup=window[setupKey]||(window[setupKey]={pending:null,done:false,attempts:0,retryAt:0});
  async function provisionDashboard(hass){
    if(!hass?.user?.is_admin || typeof hass.callWS!=='function')throw Error('Administratorrechte erforderlich.');
    if(servedVersion!==buildVersion)throw Error('Frontend-Version stimmt nicht mit der installierten Version überein. Bitte App neu laden.');
    const ws=msg=>hass.callWS(msg);
    const run=async()=>{
      const dashboards=await ws({type:'lovelace/dashboards/list'});
      if(!Array.isArray(dashboards))throw Error('Dashboard-Liste nicht verfügbar');
      const exists=dashboards.some(d=>d.url_path===dashboardPath)||Object.hasOwn(hass.panels||{},dashboardPath);
      const resources=await ws({type:'lovelace/resources'});
      if(!Array.isArray(resources))throw Error('Ressourcen-Liste nicht verfügbar');
      const matches=resources.filter(r=>typeof r.url==='string'&&r.url.split(/[?#]/)[0]===resourcePath);
      if(matches.length>1)throw Error('Mehrere Finance-Tracker-Ressourcen vorhanden; bitte manuell bereinigen.');
      if(matches.length===1){
        const r=matches[0];
        if(r.url!==resourceUrl||r.type!=='module')await ws({type:'lovelace/resources/update',resource_id:r.id,url:resourceUrl,res_type:'module'});
      }else await ws({type:'lovelace/resources/create',url:resourceUrl,res_type:'module'});
      if(exists)return 'existing';
      await ws({type:'lovelace/dashboards/create',url_path:dashboardPath,title:'Finanzen',icon:'mdi:cash-multiple',show_in_sidebar:true,require_admin:true});
      // Do not overwrite any existing dashboard, including an empty user-created one.
      await ws({type:'lovelace/config/save',url_path:dashboardPath,config:initialDashboard});
      return 'created';
    };
    if(navigator.locks?.request)return navigator.locks.request('finance-tracker-dashboard-setup',run);
    return run();
  }
  const tag = 'finance-tracker-unified-panel-v441';
  if (customElements.get(tag)) return;
  class Unified extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({mode:'open'});
      this.active='ledger'; this.planningSubview='planning'; this.ledgerSubview='overview'; this.masterSubview='accounts'; this.ready=false; this.started=false;
      this.error=''; this._hass=null;
      this._designInitialized=false;
      this.addEventListener('ft-design-change',e=>{this._designRevision=(this._designRevision||0)+1;window.FTDesign.apply(this,e.detail);});
    }
    connectedCallback() {
      if(!this._designInitialized){window.FTDesign.apply(this,designDefaults);this._designInitialized=true;}
      this.renderShell();
      this._headerCollapsed=false;
      this._scrollOrigin=null;
      this._scrollAnchor=0;
      this._lastDirection=0;
      this._headerTransitionUntil=0;
      this._scrollListener=e=>this._handleHeaderScroll(e);
      // One capture listener; window + document listeners caused duplicate/conflicting samples.
      document.addEventListener('scroll',this._scrollListener,{capture:true,passive:true});
      this._syncHeader();
      if(this.ready){
        this._installSubnavObservers();
        const ledger=this.shadowRoot.querySelector('#ledger > *');
        if(ledger?.shadowRoot){this._dialogObserver=new MutationObserver(()=>this._syncDialogLayer());this._dialogObserver.observe(ledger.shadowRoot,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class']});}
        this.renderSubnav();
      }
      this._maybeProvisionDashboard();
      if(this._hass && !this.started)this.load();
    }
    disconnectedCallback(){
      document.removeEventListener('scroll',this._scrollListener,true);
      this._dialogObserver?.disconnect();
      this._headerObserver?.disconnect();
      this._closeSearch?.();
      for(const observer of this._subnavObservers?.values()||[])observer.disconnect();
      this._subnavObservers?.clear();
    }
    _syncDialogLayer(){
      const ledger=this.shadowRoot.querySelector('#ledger > *');
      const root=ledger?.shadowRoot;
      const picker=root?.querySelector('#account-modal:not([hidden])');
      const booking=root?.querySelector('.ft22-quick-modal');
      const proposalAfterwork=root?.querySelector('.proposal-afterwork-modal');
      const active=this.active==='ledger' && !!(picker||booking||proposalAfterwork);
      if(active===this._dialogLayerActive)return;
      this._dialogLayerActive=active;
      const bar=this.shadowRoot.querySelector('.bar');
      if(bar){bar.style.visibility=active?'hidden':'';bar.style.pointerEvents=active?'none':'';}
      if(active){this._headerCollapsed=false;this._syncHeader();}
      else {this._scrollOrigin=null;this._scrollAnchor=0;this._lastDirection=0;this._syncHeader();}
    }
    _syncHeader(){
      const bar=this.shadowRoot.querySelector('.bar');if(!bar)return;
      if(this.dashboardMode){this.style.setProperty('--ft-sticky-top','0px');return;}
      // Transform only: NEVER change margin, height or layout flow during scrolling.
      const height=bar.offsetHeight||0;
      bar.style.transform=this._headerCollapsed?`translate3d(0,-${height}px,0)`:'translate3d(0,0,0)';
      // One-pixel opaque overlap prevents content shining through at fractional zoom/device pixel ratios.
      const top=this._headerCollapsed?'0px':`${Math.max(0,Math.ceil(height)-1)}px`;
      if(this._lastStickyTop!==top){this.style.setProperty('--ft-sticky-top',top);this._lastStickyTop=top;}
    }
    _handleHeaderScroll(e){
      if(this.dashboardMode||this._dialogLayerActive)return;
      const target=e.target;
      if(target!==document&&target!==document.scrollingElement&&target!==document.documentElement&&target!==document.body){
        // Only scroll events originating from the primary page scroll container.
        const node=target;
        if(!(node instanceof HTMLElement)||node.scrollHeight<=node.clientHeight+2)return;
        const panel=this.shadowRoot.querySelector('#content');
        if(!panel?.contains(node)&&!node.contains(this))return;
      }
      const y=Math.max(0,Number(target?.scrollTop??document.scrollingElement?.scrollTop??window.scrollY)||0);
      if(this._scrollOrigin!==target){this._scrollOrigin=target;this._scrollAnchor=y;this._lastDirection=0;return;}
      if(y<32){if(this._headerCollapsed){this._headerCollapsed=false;this._syncHeader();}this._scrollAnchor=y;return;}
      const delta=y-this._scrollAnchor;
      const direction=Math.sign(delta);
      if(!direction)return;
      if(direction!==this._lastDirection){this._lastDirection=direction;this._scrollAnchor=y;return;}
      // A single 55px movement in the same direction is required; no pixel-level oscillation.
      if(Math.abs(delta)<55||performance.now()<this._headerTransitionUntil)return;
      const collapsed=direction>0&&y>130;
      if(collapsed!==this._headerCollapsed){
        this._headerCollapsed=collapsed;
        this._headerTransitionUntil=performance.now()+460;
        this._syncHeader();
      }
      this._scrollAnchor=y;
    }
    set hass(h) {
      this._hass=h;
      const userId=h?.user?.id;
      if(userId && this._designUser!==userId){
        this._designUser=userId;
        window.FTDesign.apply(this,designDefaults);this._designInitialized=true;
        const revision=this._designRevision||0;
        h.callWS({type:'finance_tracker/design',op:'get'}).then(settings=>{
          if(this._designUser===userId && (this._designRevision||0)===revision){window.FTDesign.apply(this,settings);const ledger=this.shadowRoot?.querySelector('#ledger > *');if(ledger?.tab==='design'&&!ledger._designDirty){ledger._designDraft=window.FTDesign.clone(settings);ledger.render?.();}}
        }).catch(error=>console.warn('Finance Tracker: Design konnte nicht geladen werden',error));
      }
      this._maybeProvisionDashboard();
      if (h && this.isConnected && !this.started) this.load();
      else this.passHass();
    }
    _maybeProvisionDashboard(){
      if(!this.isConnected||!this._hass?.user?.is_admin||typeof this._hass.callWS!=='function'||setup.done||setup.pending||setup.attempts>=3||Date.now()<setup.retryAt)return;
      setup.attempts++;
      setup.pending=provisionDashboard(this._hass).then(result=>{
        setup.done=true;
        console.info('Finance Tracker: Dashboard-Einrichtung abgeschlossen',result,resourceUrl);
      }).catch(error=>{
        setup.retryAt=Date.now()+2000;
        console.warn('Finance Tracker: Dashboard-Einrichtung fehlgeschlagen (Versuch '+setup.attempts+'/3)',error);
        if(setup.attempts<3){
          setTimeout(()=>this._maybeProvisionDashboard(),2100);
        }else if(this.isConnected){
          window.FTDialog.alert('Dashboard-Einrichtung','Die automatische Einrichtung konnte nicht abgeschlossen werden. Bitte prüfe DASHBOARD_SETUP.md.\n\n'+(error.message||String(error)));
        }
      }).finally(()=>{setup.pending=null;});
    }
    async load() {
      if(this.started) return;
      this.started=true;
      this.error='';
      const modules=[
        ['finance-tracker-panel-v441','/api/finance_tracker/ui/ledger.js?v=4_4_1'],
        ['finance-tracker-planning-panel-v441','/api/finance_tracker/ui/planning.js?v=4_4_1'],
        ['finance-tracker-templates-panel-v441','/api/finance_tracker/ui/templates.js?v=4_4_1'],
        ['finance-tracker-closing-panel-v441','/api/finance_tracker/ui/closing.js?v=4_4_1']
      ];
      try {
        if(!window.FTInterest) await import('/api/finance_tracker/ui/interest.js?v='+buildVersion.replace(/[.-]/g,'_'));
        for(const [name,url] of modules) {
          if(customElements.get(name))continue;
          let lastError=null;
          // A loaded script is not necessarily an executed/registered component.
          // Reload with a unique URL when a stale intermediary cache returns old JS.
          for(let attempt=0;attempt<2&&!customElements.get(name);attempt++){
            const requestUrl=url+'&ft_retry='+Date.now()+'_'+attempt;
            let runtimeError=null;
            const capture=e=>{if(!runtimeError)runtimeError=e.message||String(e.error||e);};
            window.addEventListener('error',capture);
            try{
              await new Promise((resolve,reject)=>{
                const script=document.createElement('script');
                const timer=setTimeout(()=>{script.remove();reject(new Error('Zeitüberschreitung beim Laden: '+requestUrl));},12000);
                script.src=requestUrl;
                script.onload=()=>{clearTimeout(timer);resolve();};
                script.onerror=()=>{clearTimeout(timer);reject(new Error('Frontend-Modul nicht ladbar: '+requestUrl));};
                document.head.appendChild(script);
              });
              // customElements.define() runs synchronously for these classic scripts.
              if(!customElements.get(name))lastError=new Error('Modul nicht registriert: '+name+(runtimeError?' ('+runtimeError+')':''));
            }catch(e){lastError=e;}
            finally{window.removeEventListener('error',capture);}
          }
          if(!customElements.get(name))throw lastError||new Error('Modul nicht registriert: '+name);
        }
        this.ready=true;
        this.mountOnce();
      } catch(e) {
        this.error=e.message||String(e);
        this.started=false;
        const status=this.shadowRoot.getElementById('status');
        if(status) {status.replaceChildren(document.createTextNode('Finance Tracker konnte nicht geladen werden: '+this.error+' '));const retry=document.createElement('button');retry.textContent='Erneut versuchen';retry.type='button';retry.addEventListener('click',()=>this.load());status.appendChild(retry);status.setAttribute('role','alert');}
      }
    }
    renderShell() {
      // Only rebuild on initial connection; never rebuild on a tab change.
      if(this.shadowRoot.getElementById('content')) return;
      this.shadowRoot.innerHTML=`<style>
        :host{display:block;min-height:100vh;background:var(--primary-background-color,#111827);color:var(--primary-text-color,#e8edf3);font:inherit}
        :host([dashboard-mode]){min-height:0}
        :host([dashboard-mode]) .bar{display:none!important}
        *{box-sizing:border-box}
        .bar{position:sticky;top:0;z-index:200000;transition:transform .42s cubic-bezier(.4,0,.2,1)!important;will-change:transform;backface-visibility:hidden;background:var(--card-background-color,#1e293b);border-bottom:1px solid var(--divider-color,#394657);padding:12px clamp(12px,3vw,26px)}
        @media (prefers-reduced-motion:reduce){.bar{transition:none!important}}
        .inner{max-width:1180px;margin:auto;display:flex;align-items:center;gap:14px;flex-wrap:wrap;position:relative;padding-right:0}
        .brand{font-size:18px;font-weight:750;letter-spacing:.1px}
        .tag{font-size:11px;color:var(--secondary-text-color,#98a4b7)}
        .nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-left:0;width:100%;min-width:0;flex:0 0 100%}
        button{font:inherit;padding:9px 15px;border-radius:10px;border:1px solid var(--divider-color,#394657);background:transparent;color:inherit;cursor:pointer;min-height:40px}
        button[aria-selected="true"]{background:var(--primary-color,#4c9aff);color:#fff;border-color:transparent}
        button:focus-visible{outline:2px solid var(--primary-color,#4c9aff);outline-offset:2px}
        .subnav{display:none!important}
        .help-button{position:absolute;right:0;top:0;width:28px;min-width:28px;height:28px;min-height:28px;padding:0;border-radius:50%;display:grid;place-items:center;font-size:15px;font-weight:800;background:var(--secondary-background-color,#29364a)}
        .help-overlay{position:fixed;inset:0;z-index:300000;display:flex;align-items:center;justify-content:center;padding:clamp(4px,1vw,12px)}
        .help-backdrop{position:absolute;inset:0;background:#000b}
        .help-dialog{position:relative;width:min(100%,1200px);height:100%;min-height:0;display:flex;flex-direction:column;background:var(--card-background-color,#1b2633);border:1px solid var(--divider-color,#394657);border-radius:14px;overflow:hidden;box-shadow:0 18px 70px #0009}
        .help-head{display:flex;justify-content:space-between;align-items:center;padding:8px 14px;border-bottom:1px solid var(--divider-color,#394657);flex:none}.help-head button[hidden]{display:none!important}.help-head strong{font-size:18px}.help-head button{width:40px;padding:0}
        .help-nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:8px 12px;border-bottom:1px solid var(--divider-color,#394657);flex:none}.help-nav button{min-width:0;padding:6px;font-size:13px;overflow-wrap:anywhere}.help-nav button:first-child{grid-column:1/-1}
        .help-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:clamp(12px,3vw,28px);line-height:1.55;touch-action:pan-y}.help-page{max-width:920px;margin:auto;outline:none}.help-page h2{font-size:clamp(21px,4vw,30px);line-height:1.2;margin:5px 0 10px}.help-page p{margin:8px 0;color:var(--secondary-text-color,#a8b2c1)}.help-kicker{font-size:11px;letter-spacing:1.2px;font-weight:700;color:var(--primary-color,#4c9aff)}
        .help-section{margin:18px 0;padding:14px;border:1px solid var(--divider-color,#394657);border-radius:12px;min-width:0}.help-section h3{margin:0 0 12px;font-size:17px}.help-flow{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:8px}.help-flow>div{display:grid;grid-template-columns:30px 1fr;gap:3px 8px;align-items:center;padding:10px;border:1px solid var(--divider-color,#394657);border-radius:10px;background:var(--secondary-background-color,#29364a)}.help-step{grid-row:span 2;color:var(--primary-color,#4c9aff);font-weight:800;font-size:19px}.help-flow small{grid-column:2;color:var(--secondary-text-color,#a8b2c1)}
        .help-example,.help-note{margin:12px 0;padding:12px;border:1px solid var(--divider-color,#394657);border-radius:10px;background:var(--secondary-background-color,#29364a)}.help-example>strong{display:block;margin:6px 0}.help-note{border-left:3px solid var(--primary-color,#4c9aff)}.help-note p{margin-bottom:0}.help-rows{margin:8px 0 0}.help-rows>div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:10px;padding:8px 0;border-bottom:1px solid var(--divider-color,#394657)}.help-rows dd{margin:0;text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.help-rows dt{overflow-wrap:anywhere}.help-meter{height:10px;border-radius:8px;background:var(--divider-color,#394657);overflow:hidden}.help-meter span{display:block;height:100%;background:#299b78}.help-meter.over span{background:#d85a4e}.help-months{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px}.help-months span{text-align:center;border:1px solid var(--divider-color,#394657);border-radius:7px;padding:5px 0;font-size:11px}.help-months .on{background:#166e61;color:white}.help-chart{display:block;width:100%;max-width:600px;margin:auto}.help-legend{display:flex;gap:14px;flex-wrap:wrap;font-size:12px}.help-transfer,.help-decision>div{display:flex;align-items:center;justify-content:space-around;gap:8px;flex-wrap:wrap;text-align:center}.help-transfer span,.help-decision span{padding:10px;border:1px solid var(--divider-color,#394657);border-radius:8px}.help-decision{text-align:center;padding:10px}.help-decision>div{margin-top:10px}
        @media (orientation:landscape) and (max-height:520px){.help-dialog{display:grid;grid-template-columns:minmax(150px,25%) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}.help-head{grid-column:1/-1}.help-nav{grid-template-columns:1fr;align-content:start;border-bottom:0;border-right:1px solid var(--divider-color,#394657);padding:5px;gap:4px}.help-nav button{min-height:32px;font-size:12px}.help-body{padding:12px}}
        .info{max-width:1180px;margin:20px auto;padding:15px;border:1px solid var(--divider-color,#394657);border-radius:12px}
        [hidden]{display:none!important}
        @media(max-width:540px){.bar{padding:10px}.inner{gap:8px;padding-right:0}.brand{font-size:16px}.nav{width:100%;margin-left:0}.nav button{padding:9px 5px;font-size:12px;min-width:0}.help-body{padding:12px}}
      button.ft-pencil,button.ft-trash{box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 32px!important;width:32px!important;min-width:32px!important;max-width:32px!important;height:32px!important;min-height:32px!important;max-height:32px!important;padding:0!important;margin:0!important;font-size:17px!important;line-height:1!important;border-radius:8px!important}button.ft-trash{color:#fca5a5!important;border:1px solid #b45353!important}
${window.FTButtonStyles}
${window.FTBackgroundStyles}
</style>
      <header class="bar"><div class="inner"><div><div class="brand">Finance Tracker <span class="tag">__FT_MANIFEST_VERSION__</span></div><div class="tag">Haushaltsfinanzen · HA2.0</div></div><button type="button" id="help-open" class="help-button" aria-label="Hilfe öffnen" title="Hilfe">?</button>
      <nav class="nav" aria-label="Finance Tracker Bereiche">
      <button type="button" data-tab="master" aria-selected="false" aria-controls="ledger">Stammdaten</button>
      <button type="button" data-tab="planning" aria-selected="false" aria-controls="planning">Finanzplanung</button>
      <button type="button" data-tab="ledger" aria-selected="true" aria-controls="ledger">Monatsübersicht</button>
      <button type="button" data-tab="closing" aria-selected="false" aria-controls="closing">Abschluss</button>
      </nav></div></header>
      <div id="status" class="info" role="status">Oberfläche wird geladen …</div>
      <div id="content" hidden><section id="templates" aria-label="Monatsvorlage" hidden></section><section id="planning" aria-label="Finanzplanung" hidden></section><section id="ledger" aria-label="Monatsübersicht"></section><section id="closing" aria-label="Abschluss" hidden></section></div>
      <div id="help-overlay" class="help-overlay" hidden><div class="help-backdrop" data-help-close></div><section class="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title"><header class="help-head"><div><div class="tag">Finance Tracker __FT_MANIFEST_VERSION__</div><strong id="help-title">Anwenderhandbuch</strong></div><button type="button" data-help-close aria-label="Hilfe schließen">✕</button></header><nav class="help-nav" role="tablist" aria-label="Hilfekapitel"><button type="button" role="tab" id="help-tab-0" data-help-tab="0" aria-controls="help-page-0" aria-selected="false" tabindex="-1"><span aria-hidden="true">◎</span> Ersteinrichtung & Grundlagen</button><button type="button" role="tab" id="help-tab-1" data-help-tab="1" aria-controls="help-page-1" aria-selected="false" tabindex="-1"><span aria-hidden="true">▤</span> Stammdaten</button><button type="button" role="tab" id="help-tab-2" data-help-tab="2" aria-controls="help-page-2" aria-selected="false" tabindex="-1"><span aria-hidden="true">▥</span> Finanzplanung</button><button type="button" role="tab" id="help-tab-3" data-help-tab="3" aria-controls="help-page-3" aria-selected="false" tabindex="-1"><span aria-hidden="true">▣</span> Monatsübersicht</button><button type="button" role="tab" id="help-tab-4" data-help-tab="4" aria-controls="help-page-4" aria-selected="false" tabindex="-1"><span aria-hidden="true">✓</span> Abschluss</button></nav><div class="help-body"><article class="help-page" id="help-page-0" role="tabpanel" aria-labelledby="help-tab-0" tabindex="0" hidden><div class="help-kicker">KAPITEL 00</div><h2>Erste Schritte</h2><p>Vom Startsaldo zum ersten abgeschlossenen Monat.</p><section class="help-section"><h3>0.1 Einrichtung</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Inhaber</strong><small>Personen anlegen</small></div><div role="listitem"><span class="help-step">02</span><strong>Konten</strong><small>Bank, Konto und Startsaldo</small></div><div role="listitem"><span class="help-step">03</span><strong>Kategorien</strong><small>Einnahmen und Ausgaben strukturieren</small></div><div role="listitem"><span class="help-step">04</span><strong>Planung</strong><small>Vorlage und Monatsplan</small></div><div role="listitem"><span class="help-step">05</span><strong>Buchen</strong><small>Geldbewegungen erfassen</small></div><div role="listitem"><span class="help-step">06</span><strong>Abschluss</strong><small>Salden abgleichen</small></div></div><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Startsaldo zum Eröffnungsdatum erfassen. Bereits darin enthaltene Umsätze nicht erneut buchen.</p></aside></section><section class="help-section"><h3>0.2 Das Datenmodell</h3><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Ein Konto, zwei Buchungen</strong><dl class="help-rows"><div><dt>Startsaldo</dt><dd>1.000 €</dd></div><div><dt>Einnahme</dt><dd>+ 500 €</dd></div><div><dt>Ausgabe</dt><dd>− 200 €</dd></div><div><dt>Saldo</dt><dd>1.300 €</dd></div></dl></div><p>Konten zeigen, wo Geld liegt. Kategorien zeigen, wofür Geld verwendet wird. Planpositionen zeigen, was erwartet wird. Eine Umbuchung verändert die Verteilung zwischen Konten, nicht das Gesamtvermögen.</p></section><section class="help-section"><h3>0.3 Symbole und Bedienung</h3><dl class="help-rows"><div><dt>✎</dt><dd>Bearbeiten</dd></div><div><dt>🗑</dt><dd>Löschen / Storno / Archivierung je Kontext</dd></div><div><dt>＋</dt><dd>Hinzufügen</dd></div><div><dt>⌕</dt><dd>Buchung suchen</dd></div><div><dt>↻</dt><dd>Aktualisieren</dd></div><div><dt>＋ / −</dt><dd>Gruppe öffnen / schließen</dd></div></dl></section></article><article class="help-page" id="help-page-1" role="tabpanel" aria-labelledby="help-tab-1" tabindex="0" hidden><div class="help-kicker">KAPITEL 01</div><h2>Stammdaten verwalten</h2><p>Stabile Grundlagen für Buchungen, Planung und historische Auswertungen.</p><section class="help-section"><h3>1.1 Kontoinhaber und Konten</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Inhaber</strong><small>Person zuordnen</small></div><div role="listitem"><span class="help-step">02</span><strong>Bank</strong><small>Konten gruppieren</small></div><div role="listitem"><span class="help-step">03</span><strong>Konto</strong><small>Typ, Datum, Startbestand</small></div></div><p>Favoriten erleichtern die Auswahl. Kontospezifische Toleranz und Automatikfreigabe im Bearbeitungsdialog pflegen. Inhaber mit Konten können nicht gelöscht werden.</p></section><section class="help-section"><h3>1.2 Konten löschen oder archivieren</h3><p>Papierkorb für unreferenzierte Konten ohne Eröffnungsbestand. Bei historischen Buchungen Konto ausgleichen und im Bearbeitungsdialog archivieren; weitere Referenzen können dies sperren. Archivierte Konten lassen sich reaktivieren.</p><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Umbuchungen benötigen zwei unterschiedliche Konten; automatische Umbuchungen benötigen beide Freigaben.</p></aside></section><section class="help-section"><h3>1.3 Kategorien und Hierarchie</h3><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Ausgaben</strong><dl class="help-rows"><div><dt>Oberkategorie</dt><dd>Versicherungen</dd></div><div><dt>Unterkategorie</dt><dd>Kfz-Versicherung</dd></div><div><dt>Unterkategorie</dt><dd>Hausrat</dd></div></dl></div><p>Ober- und Unterkategorien nach Buchungsart pflegen. Stift bearbeitet, Plus ergänzt, Papierkorb prüft Referenzen.</p><div class="help-decision"><strong>Bestehende Referenzen?</strong><div><span>Nein → Löschen</span><span>Ja → Archivieren</span></div></div><p>Archivierte Kategorien bleiben historisch erhalten und stehen für neue Zuordnungen nicht zur Verfügung. Bei archivierter Oberkategorie zuerst diese reaktivieren.</p></section></article><article class="help-page" id="help-page-2" role="tabpanel" aria-labelledby="help-tab-2" tabindex="0" hidden><div class="help-kicker">KAPITEL 02</div><h2>Finanzen vorausschauend planen</h2><p>Vorlagen, Monatsplan, tatsächliche Buchungen und Abweichungen im Zusammenhang.</p><section class="help-section"><h3>2.1 Planungskreislauf</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Monatsvorlage</strong><small>Wiederkehrende Positionen</small></div><div role="listitem"><span class="help-step">02</span><strong>Monatsplanung</strong><small>Individueller Entwurf</small></div><div role="listitem"><span class="help-step">03</span><strong>Freigabe</strong><small>Vorschläge erzeugen</small></div><div role="listitem"><span class="help-step">04</span><strong>Buchungen</strong><small>Ist erfassen und zuordnen</small></div><div role="listitem"><span class="help-step">05</span><strong>Plan-Ist</strong><small>Abweichungen auswerten</small></div></div></section><section class="help-section"><h3>2.2 Monatsvorlage und Monatsplanung</h3><p>Vorlage individuell oder aus Planentwurf erstellen. Gültige Kalendermonate auswählen. Neuen Monatsplan aus aktuellen Vorlagen erstellen, Positionen prüfen und ergänzen.</p><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Quartalsweise Zahlung</strong><div class="help-months"><span class="on">Jan</span><span class="">Feb</span><span class="">Mär</span><span class="on">Apr</span><span class="">Mai</span><span class="">Jun</span><span class="on">Jul</span><span class="">Aug</span><span class="">Sep</span><span class="on">Okt</span><span class="">Nov</span><span class="">Dez</span></div></div><p>Grün markiert die gewählten Monate. Bei Lastschrift Konto und Buchungstag, bei Umbuchung zusätzlich Zielkonto angeben. Automatik nur bei verlässlichen Beträgen und freigegebenen Konten verwenden.</p></section><section class="help-section"><h3>2.3 Plan-Ist-Vergleich</h3><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Lebensmittel · Plan 400 € / Ist 320 €</strong><div class="help-meter"><span style="width:80%"></span></div><dl class="help-rows"><div><dt>Verbraucht</dt><dd>80 %</dd></div><div><dt>Verfügbar</dt><dd>80 €</dd></div></dl></div><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Mobilität · Plan 200 € / Ist 240 €</strong><div class="help-meter over"><span style="width:100%"></span></div><dl class="help-rows"><div><dt>Überschreitung</dt><dd>40 €</dd></div></dl></div><p>Planpositionen und Ist-Buchungen vergleichen; fehlende Zuordnungen im Buchungsdialog ergänzen. Einnahmen und Ausgaben getrennt bewerten.</p></section><section class="help-section"><h3>2.4 Monatsentwicklung</h3><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Kategorieentwicklung</strong><svg class="help-chart" viewBox="0 0 320 150" role="img" aria-label="Beispiel: Ausgaben Wohnen konstant, Mobilität schwankend; April Plan"><g stroke="#71ba8a" opacity=".14" stroke-dasharray="3 4"><path d="M38 20H306M38 55H306M38 90H306M38 125H306"/></g><g fill="currentColor" font-size="10"><text x="3" y="23">600 €</text><text x="3" y="93">200 €</text><text x="20" y="128">0</text><text x="45" y="144">Jan</text><text x="125" y="144">Feb</text><text x="205" y="144">Mär</text><text x="285" y="144">Apr</text></g><path d="M55 38L135 38L215 38" stroke="#38a6d1" stroke-width="1.1" fill="none"/><path d="M215 38L295 38" stroke="#38a6d1" stroke-width="1.1"/><path d="M55 90L135 73L215 99" stroke="#e5a34b" stroke-width="1.1" fill="none"/><path d="M215 99L295 82" stroke="#e5a34b" stroke-width="1.1"/></svg><div class="help-legend"><span style="color:#38a6d1">● Wohnen</span><span style="color:#e5a34b">● Mobilität</span></div></div><p>Separate Diagramme für Einnahmen und Ausgaben. Links ausgerichtete Kategorie-Schaltflächen filtern die Darstellung; abgewählte Kategorien sind grau. Bei ein oder zwei gewählten Monaten erscheinen farbige Säulen, ab drei Monaten Linien. Säule oder Punkt antippen oder per Tastatur fokussieren: Betrag und Datenbasis (Ist oder Plan). Die Achse zeigt dreistellige Monatsnamen; das Jahr steht am Diagramm. Die kompakte 6×2-Monatsauswahl bietet drei Kalenderjahre über Jahrespfeile oder Wischen; maximal zwölf Monate sind gleichzeitig auswählbar. Fehlende Monate bleiben Lücken. Umbuchungen sind ausgeschlossen.</p><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Die aktuelle Kategoriehierarchie bestimmt die historische Gruppierung. Die Monatsbilanz zeigt jeweils zwölf Monate: Ist aus vollständig bestätigten Abschlüssen, sonst Planwerte. Monat antippen für exakte Beträge und separat ausgewiesene Kontendifferenzen; die Pfeile wechseln den Jahresblock. Kategorieentwicklung und Monatsbilanz sind beim Aufruf und Aktualisieren geschlossen.</p></aside><article class="help-section"><h3>Verzinsung und Freistellungsplanung</h3><p>Öffne in den Kontenstammdaten die Verzinsung und erfasse Konditionen mit Gültigkeitsdatum. Änderungen wirken bei der Neuberechnung ab dem gewählten Datum. Abweichungen beim Kontenabgleich oder fehlende Konditionen werden als Datenlücken ausgewiesen.</p><p>Finanzplanung → Zinsentwicklung zeigt gebuchte Bruttoerträge, die Prognose mit freigegebenen Plänen und eine Hochrechnung mit optionaler Sparrate. Unter Planbezug verwalten kannst du eine schon geplante Zinseinnahme zuordnen. Freistellungsaufträge werden je Jahr, steuerlicher Zuordnung und Bank erfasst.</p><p>Abschluss → Kontenabgleich zeigt Zinsgutschriften frühestens am Monatsletzten zur Prüfung und Bestätigung. Tägliche Gutschriften sind je Konto und Monat gebündelt; ihre Wertstellungsdaten bleiben erhalten. Die Berechnung berücksichtigt offene Gutschriften unabhängig von der Bestätigung. Prüfe Betrag, Datum und optionale Steuerabzüge anhand des Kontoauszugs. Zinswerte stehen zusätzlich in den Kontodetails.</p></article></section></article><article class="help-page" id="help-page-3" role="tabpanel" aria-labelledby="help-tab-3" tabindex="0" hidden><div class="help-kicker">KAPITEL 03</div><h2>Geldbewegungen erfassen</h2><p>Buchungen korrekt erfassen, zuordnen und nachvollziehen.</p><section class="help-section"><h3>3.1 Buchungen und Zuordnung</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Art</strong><small>Einnahme, Ausgabe oder Umbuchung</small></div><div role="listitem"><span class="help-step">02</span><strong>Datum und Konto</strong><small>Buchungszeitpunkt und Geldquelle</small></div><div role="listitem"><span class="help-step">03</span><strong>Betrag und Text</strong><small>Positiver Betrag, Beschreibung</small></div><div role="listitem"><span class="help-step">04</span><strong>Kategorie / Plan</strong><small>Passende Zuordnung</small></div><div role="listitem"><span class="help-step">05</span><strong>Speichern</strong><small>Buchung kontrollieren</small></div></div><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Umbuchung 150 €</strong><div class="help-transfer"><span>Girokonto<br><b>−150 €</b></span><strong>→</strong><span>Sparkonto<br><b>+150 €</b></span></div><dl class="help-rows"><div><dt>Gesamtveränderung</dt><dd>0 €</dd></div></dl></div><aside class="help-note"><strong>ⓘ Vorschläge beim Erfassen</strong><p>Die Beschreibung wird zentral mit gespeicherten Buchungen aus bisherigen Monaten bis zum Buchungsdatum verglichen. Passende Stichwörter, Wortanfänge und kleinere Schreibabweichungen können Kategorie und passenden Planbezug vorausfüllen. ★ kennzeichnet Alternativen in den gewohnten Auswahldialogen. Bei mehreren passenden Treffern wird der bestbewertete vorausgewählt. Textähnlichkeit, bisherige Häufigkeit, Zahlungskonto und Aktualität bestimmen die Rangfolge; Alternativen bleiben auswählbar. Historische Zuordnungen oder eine erkannte Beschreibung mit passendem Kategorienbudget liefern den Planvorschlag im Buchungsmonat. Sammelbudgets ohne Kontobindung sind zulässig; auch bei ausgeschöpftem Budget bleiben weitere Istbuchungen zuordenbar. Ohne ein passendes Beschreibungsmuster wird eine Kategorie nicht blind einem Plan zugeordnet. Manuelle Entscheidungen bleiben erhalten, solange Buchungsart, Monat und Konto dazu passen. Vor dem Speichern prüfen.</p></aside><p>Buchungen nach Kategorie oder Konto öffnen; Stift bearbeitet, Papierkorb startet Storno mit Bestätigung. Beide Seiten einer Umbuchung werden gemeinsam storniert.</p></section><section class="help-section"><h3>3.2 Vorschläge aus Planung</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Offen</strong><small>Freigegebene Planposition prüfen</small></div><div role="listitem"><span class="help-step">02</span><strong>Bestätigen</strong><small>Konto, Betrag und Kategorie prüfen</small></div><div role="listitem"><span class="help-step">03</span><strong>Gebucht / entfällt</strong><small>Status kontrollieren und bei Bedarf nacharbeiten</small></div></div><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Automatische Verbuchung ist keine Bankbestätigung.</p></aside></section><section class="help-section"><h3>3.3 Kontostände</h3><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Monatlicher Kontosaldo</strong><dl class="help-rows"><div><dt>Monatsbeginn</dt><dd>1.000 €</dd></div><div><dt>Zuflüsse</dt><dd>+ 500 €</dd></div><div><dt>Abflüsse</dt><dd>− 200 €</dd></div><div><dt>Stichtag</dt><dd>1.300 €</dd></div></dl></div><p>Kontoinhaber und Bankgruppen öffnen. Konto antippen öffnet die gefilterte Buchungshistorie. Saldenbestätigung erfolgt im Abschluss.</p></section><section class="help-section"><h3>3.4 Buchungshistorie und Suche</h3><p>Monat, Inhaber und Konto filtern. Beide Filter wirken auf Chronik und Änderungen. Umbuchungen erscheinen bei Quell- und Zielkonto. Aktualisieren setzt die Filter zurück.</p><dl class="help-rows"><div><dt>Chronik</dt><dd>Aktive Buchungen nach Datum, neueste zuerst; Ersteller soweit erfasst</dd></div><div><dt>Änderungen</dt><dd>Vorher/Nachher, Grund, Bearbeiter und Zeitpunkt; maximal 500 Ereignisse</dd></div><div><dt>Suche</dt><dd>Bezeichnung oder Betrag suchen; Treffer zur Bearbeitung öffnen</dd></div></dl><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Gesperrte oder stornierte Buchungen sind nicht bearbeitbar. Storno entfernt aktive Saldenwirkung und löst Plan-Ist-Verknüpfungen.</p></aside></section></article><article class="help-page" id="help-page-4" role="tabpanel" aria-labelledby="help-tab-4" tabindex="0" hidden><div class="help-kicker">KAPITEL 04</div><h2>Monat prüfen und abschließen</h2><p>Ein geführter Abgleich zwischen Finanztracker und tatsächlichen Kontoständen.</p><section class="help-section"><h3>4.1 Abschlussworkflow</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Kontenabgleich</strong><small>Berechneten und tatsächlichen Saldo vergleichen</small></div><div role="listitem"><span class="help-step">02</span><strong>Prüfbefunde</strong><small>Abweichungen und Lastschriften prüfen</small></div><div role="listitem"><span class="help-step">03</span><strong>Ergebnis</strong><small>Bilanz und Plan-Ist-Abweichung bewerten</small></div><div role="listitem"><span class="help-step">04</span><strong>Abschluss</strong><small>Voraussetzungen erfüllen und bestätigen</small></div></div></section><section class="help-section"><h3>4.2 Kontenabgleich</h3><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Differenz erkennen</strong><dl class="help-rows"><div><dt>Berechneter Saldo</dt><dd>1.300 €</dd></div><div><dt>Kontoauszug</dt><dd>1.280 €</dd></div><div><dt>Differenz</dt><dd>−20 €</dd></div></dl></div><p>Tatsächlichen Monatsendsaldo eingeben. Differenzen anhand des Kontoauszugs prüfen. Buchungen prüfen / korrigieren öffnet die passende Buchungshistorie. Bestätigte Konten sind gesperrt.</p></section><section class="help-section"><h3>4.3 Prüfbefunde</h3><p>Gruppen nach Inhaber öffnen. Detaildialog erklärt den Befund. Je nach Befund stehen Stift und Papierkorb zur Verfügung. Erwartete Lastschriften und tatsächliche Buchungen vergleichen; Plan-Ist-Zuordnungen kontrollieren. Aktualisieren lädt den Prüfstand neu.</p></section><section class="help-section"><h3>4.4 Abschluss und Korrekturen</h3><p>Abschlussstatus, erfasste Konten und offene Fehler prüfen. Abschluss bestätigen ist nur bei erfüllten Voraussetzungen verfügbar. Abschlusskorrekturen zeigen protokollierte Änderungen und Differenzen vorher/nachher.</p><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Keine Bankbestätigung durch Automatik ersetzen. Bei gesperrten Buchungen die vorgesehenen Abschluss- und Korrekturwege verwenden.</p></aside></section></article></div></section></div>`;
      if(typeof ResizeObserver!=='undefined'){this._headerObserver?.disconnect();this._headerObserver=new ResizeObserver(()=>this._syncHeader());this._headerObserver.observe(this.shadowRoot.querySelector('.bar'));}
      this.shadowRoot.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>this.selectTab(b.dataset.tab)));
      const help=this.shadowRoot.getElementById('help-overlay');
      const setupButton=document.createElement('button');
      setupButton.type='button';setupButton.textContent='Dashboard einrichten';
      setupButton.style.cssText='width:auto;min-height:36px;padding:0 10px;white-space:normal';
      setupButton.hidden=true;
      help.querySelector('.help-head').insertBefore(setupButton,help.querySelector('.help-head button'));
      setupButton.addEventListener('click',async()=>{
        if(!this._hass?.user?.is_admin)return;
        setupButton.disabled=true;
        try{
          if(setup.pending)await setup.pending;
          setup.pending=provisionDashboard(this._hass);
          const result=await setup.pending;
          setup.done=true;setup.attempts=0;
          await window.FTDialog.alert('Dashboard-Einrichtung',result==='created'?'Dashboard Finanzen wurde angelegt. Bitte App neu laden.':'Dashboard bereits vorhanden. Ressource geprüft; bestehende Ansichten bleiben unverändert.');
        }catch(error){await window.FTDialog.alert('Dashboard-Einrichtung',error.message||String(error));}
        finally{setup.pending=null;setupButton.disabled=false;}
      });
      const helpTabs=[...help.querySelectorAll('[data-help-tab]')];
      const selectHelp=(index,focus=false)=>{helpTabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(i===index));tab.tabIndex=i===index?0:-1;help.querySelector('#help-page-'+i).hidden=i!==index;});help.querySelector('.help-body').scrollTop=0;if(focus)helpTabs[index].focus();};
      const closeHelp=()=>{help.hidden=true;this.shadowRoot.getElementById('content').inert=false;this.shadowRoot.querySelector('.bar').inert=false;this.shadowRoot.getElementById('help-open')?.focus();};
      this.shadowRoot.getElementById('help-open')?.addEventListener('click',()=>{this._headerCollapsed=false;this._syncHeader();help.hidden=false;setupButton.hidden=!this._hass?.user?.is_admin;this.shadowRoot.getElementById('content').inert=true;this.shadowRoot.querySelector('.bar').inert=true;selectHelp(({master:1,planning:2,ledger:3,closing:4})[this.active]??0);requestAnimationFrame(()=>help.querySelector('button[data-help-close]')?.focus());});
      helpTabs.forEach((tab,i)=>tab.addEventListener('click',()=>selectHelp(i,true)));
      help?.querySelectorAll('[data-help-close]').forEach(b=>b.addEventListener('click',closeHelp));
      help?.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeHelp();return;}const i=helpTabs.indexOf(e.target);if(i>=0&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();selectHelp(e.key==='Home'?0:e.key==='End'?4:(i+(['ArrowLeft','ArrowUp'].includes(e.key)?4:1))%5,true);}if(e.key==='Tab'){const items=[...help.querySelectorAll('button:not([tabindex="-1"]),[role="tabpanel"]:not([hidden])')];const first=items[0],last=items[items.length-1];if(e.shiftKey&&e.target===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&e.target===last){e.preventDefault();first.focus();}}});
      this.shadowRoot.addEventListener('ft-open-plan-actual',e=>{
        const planning=this.shadowRoot.querySelector('#planning > *');
        if(!planning)return;
        const detail=e.detail||{};
        planning.month=detail.month||planning.month;
        planning.section='actual';planning.view='actual';this.planningSubview='actual';
        planning.matchTransaction='';planning.matchPosition='';
        this.selectTab('planning');
        Promise.resolve(planning.refresh?.()).then(()=>{
          const position=detail.position_id;
          const transaction=detail.transaction_id;
          if(transaction){
            const tx=planning.planActual?.transactions?.find(t=>t.id===transaction);
            if(tx&&Number(tx.unallocated_cents)>0){planning.matchTransaction=transaction;planning.matchPosition=position||'';}
          }
          planning.render?.();
          const root=planning.shadowRoot;
          const target=position?[...root?.querySelectorAll('.plan-actual-item')||[]].find(el=>el.querySelector(`[data-match-position="${CSS.escape(position)}"]`)):null;
          (target||root?.getElementById('plan-actual-form')||root?.querySelector('.plan-actual-list'))?.scrollIntoView({behavior:'smooth',block:'center'});
        }).catch(e=>console.warn('Plan-Ist-Absprung fehlgeschlagen',e));
      });
      this.shadowRoot.addEventListener('ft-finding-plan',async e=>{
        const {month,position_id,action}=e.detail||{};const planning=this.shadowRoot.querySelector('#planning > *');if(!planning)return;
        this.planningSubview='planning';planning.section='planning';this.selectTab('planning',{deferRefresh:true});planning.month=month;
        try{await planning.refresh();const selector=action==='void'?'data-plan-exclude':'data-plan-edit';const button=planning.shadowRoot.querySelector(`[${selector}="${CSS.escape(position_id)}"]`);if(!button||button.disabled)throw Error('Planposition ist nicht bearbeitbar. Gegebenenfalls zuerst Planfreigabe zurücknehmen.');button.click();}catch(error){await window.FTDialog.alert('Planposition',error.message||String(error));}
      });
      this.shadowRoot.addEventListener('ft-open-ledger',e=>{
        const ledger=this.shadowRoot.querySelector('#ledger > *');
        if(ledger){ledger.month=e.detail?.month||ledger.month;ledger.tab='changes';ledger.historyAccount=e.detail?.account_id||'';ledger.historyOwner='';this.ledgerSubview='changes';ledger.message='Buchungen zur Kontokorrektur prüfen. Eine Korrektur erfolgt ausschließlich über eine nachvollziehbare Buchung; bestätigte Konten sind gesperrt.';}
        this.selectTab('ledger');
      });
      this.shadowRoot.addEventListener('ft-open-actual-booking',async e=>{
        const {month,transaction_id,action}=e.detail||{};
        const ledger=this.shadowRoot.querySelector('#ledger > *');
        if(!ledger||!transaction_id)return;
        ledger.month=month||ledger.month;
        ledger.tab='changes';ledger.historyOwner='';ledger.historyAccount='';
        this.ledgerSubview='changes';
        this.selectTab('ledger',{deferRefresh:true});
        this.renderSubnav();
        try{
          await ledger.refresh();
          await ledger.openTransactionFromSearch(transaction_id,action==='void'?'void':'edit');
          this.ledgerSubview='changes';this.renderSubnav();
        }catch(error){ledger.message='Buchung konnte nicht geöffnet werden: '+(error.message||String(error));ledger.render();}
      });
      this.shadowRoot.addEventListener('ft-ledger-subview',e=>{
        const ledger=this.shadowRoot.querySelector('#ledger > *');
        if(this.active!=='ledger'||e.target!==ledger||e.detail?.tab!=='changes')return;
        this.ledgerSubview='changes';this.renderSubnav();
      });
      this.shadowRoot.addEventListener('ft-booking-search',()=>{if(this.active==='ledger')this._openBookingSearch();});
      this.shadowRoot.addEventListener('ft-context-search',e=>{if(e.target===this.shadowRoot.querySelector('#'+this.active+' > *')||(this.active==='planning'&&this.planningSubview==='templates'&&e.target===this.shadowRoot.querySelector('#templates > *')))this._openContextSearch(e.target);});
      this.shadowRoot.addEventListener('ft-dialog-request',e=>{
        const owner=e.detail?.owner;
        for(const el of this.shadowRoot.querySelectorAll('#templates > *, #planning > *, #ledger > *, #closing > *')){
          if(el!==owner)el.abortTransient?.();
        }
      });

    }
    mountOnce() {
      const content=this.shadowRoot.getElementById('content');
      if(!content || content.dataset.mounted==='yes') return;
      content.dataset.mounted='yes';
      const templates=document.createElement('finance-tracker-templates-panel-v441');
      const planning=document.createElement('finance-tracker-planning-panel-v441');
      const ledger=document.createElement('finance-tracker-panel-v441');
      const closing=document.createElement('finance-tracker-closing-panel-v441');
      content.querySelector('#templates').appendChild(templates);
      content.querySelector('#planning').appendChild(planning);
      content.querySelector('#ledger').appendChild(ledger);
      content.querySelector('#closing').appendChild(closing);
      content.hidden=false;
      this.shadowRoot.getElementById('status').hidden=true;
      // Observe the ledger's own shadow tree: CSS z-index cannot outrank
      // the unified header across the separate shadow-root stacking contexts.
      this._dialogObserver?.disconnect();
      this._dialogObserver=new MutationObserver(()=>this._syncDialogLayer());
      this._dialogObserver.observe(ledger.shadowRoot,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class']});
      this._syncDialogLayer();
      this._installSubnavObservers();
      this.selectTab(this.active,{native:true});
      this.passHass();
    }
    selectTab(tab,{deferRefresh=false,native=false}={}) {
      if(!['templates','planning','ledger','master','closing'].includes(tab)) return;
      const targetTab=tab==='master'?'ledger':tab;
      const old=this.active;
      const oldPanel=this.shadowRoot.querySelector('#'+(old==='master'?'ledger':old)+' > *');
      const targetPanel=this.shadowRoot.querySelector('#'+targetTab+' > *');
      if(!targetPanel){console.warn('Finance Tracker: Unteransicht noch nicht initialisiert:',tab);return;}
      if(old!==tab){
        // Close transient editors before a view switch; no pending form is saved.
        oldPanel?.abortTransient?.();
        if(oldPanel===targetPanel)targetPanel?.abortTransient?.();
        if(['planning','ledger','closing','master'].includes(old)&&['planning','ledger','closing','master'].includes(tab)&&oldPanel?.month&&targetPanel?.month!==oldPanel.month){
          targetPanel.month=oldPanel.month;
        }
      }
      this.active=tab;
      if(this.dashboardMode&&!native&&old!==tab)this.dashboardNavigate?.(tab);
      this._syncDialogLayer();
      const switchToken=this._switchToken=(this._switchToken||0)+1;
      this._reconcileMonth(tab,targetPanel,switchToken,deferRefresh);
      for(const key of ['templates','planning','ledger','closing']) {
        const section=this.shadowRoot.getElementById(key);
        const button=this.shadowRoot.querySelector(`[data-tab="${key}"]`);
        if(section) section.hidden=(key!==targetTab);
        if(button) button.setAttribute('aria-selected',String(key===tab));
      }
      const masterButton=this.shadowRoot.querySelector('[data-tab="master"]');if(masterButton)masterButton.setAttribute('aria-selected',String(tab==='master'));
      if(tab==='master'||tab==='ledger'){
        targetPanel.context=tab==='master'?'master':'ledger';
        targetPanel.tab=tab==='master'?this.masterSubview:this.ledgerSubview;
        targetPanel.render?.();
      }
      if(tab==='planning'){const planning=this.shadowRoot.querySelector('#planning > *');if(planning)planning.section=this.planningSubview==='templates'?'planning':this.planningSubview;}
      this.renderSubnav();
      // Refresh the newly visible area on every main-view switch, even when
      // its month was already selected. Preserve the shared month and avoid
      // remounting the child element (which would reset the user's navigation).
      // Refresh is performed by _reconcileMonth after allowed periods are resolved.
      if(!deferRefresh&&old===tab&&this.ready&&targetPanel?._hass){
        if(tab==='ledger')targetPanel.collapseLedgerGroups?.(false);
        targetPanel.refresh?.();
      }
    }
    async _reconcileMonth(tab,panel,token,deferRefresh=false){
      if(!this._hass||!panel)return;
      try{
        const data=await this._hass.callWS({type:'finance_tracker/planning_v3'});
        if(token!==this._switchToken)return;
        const periods=(data.periods||[]).filter(p=>/^\d{4}-(0[1-9]|1[0-2])$/.test(p.period));
        const released=(data.released_plan_months||[]).slice().sort();
        const planned=periods.filter(p=>['draft','released'].includes(p.status)).map(p=>p.period).sort();
        const following=planned.length?this._nextMonth(planned[planned.length-1]):null;
        this._allowedMonths={released,planning:[...new Set([...planned,...(following?[following]:[])])].sort()};
        // No forced month switch. The visible month must always equal the loaded data month.
        panel.allowedMonths=null;
        panel.releasedPlanMonths=released;
        if(tab==='planning'){
          const tpl=this.shadowRoot.querySelector('#templates > *');
          if(tpl&&tpl.month!==panel.month)tpl.month=panel.month;
        }
      }catch(e){console.warn('Finance Tracker: Planstatus nicht verfügbar',e);}
      if(!deferRefresh&&token===this._switchToken&&panel?._hass)await panel.refresh?.();
    }
    _nextMonth(m){const [y,n]=m.split('-').map(Number);return n===12?`${y+1}-01`:`${y}-${String(n+1).padStart(2,'0')}`;}
    _choices(){
      return this.active==='planning'?[['planning','Monatsplanung'],['templates','Monatsvorlage'],['development','Monatsentwicklung'],['actual','Plan-Ist-Vergleich'],['interest','Zinsentwicklung']]:
        this.active==='ledger'?[['overview','Buchungen nach Kategorie'],['proposals','Vorschläge aus Planung'],['changes','Buchungshistorie'],['balances','Kontostände']]:
        this.active==='master'?[['accounts','Kontenverwaltung'],['owners','Kontoinhaber'],['categories','Kategorien'],['notifications','Benachrichtigungen'],['design','Design']]:[];
    }
    _installSubnavObservers(){
      this._subnavObservers??=new Map();
      for(const key of ['planning','templates','ledger','closing']){
        const child=this.shadowRoot.querySelector('#'+key+' > *');
        if(!child?.shadowRoot||this._subnavObservers.has(key))continue;
        const observer=new MutationObserver(()=>this._placeSubnav(key));
        observer.observe(child.shadowRoot,{childList:true,subtree:false});
        this._subnavObservers.set(key,observer);
        this._placeSubnav(key);
      }
    }
    _placeSubnav(key){
      const child=this.shadowRoot.querySelector('#'+key+' > *');
      const root=child?.shadowRoot;
      const main=root?.querySelector('main.wrap');
      if(!main)return;
      if(this.dashboardMode){
        const sidebar=main.querySelector('[data-ha-sidebar],[data-sidebar]');
        if(sidebar&&!sidebar.hidden){sidebar.hidden=true;sidebar.style.display='none';}
        const header=main.querySelector('.ft-page-head,.header,.head');
        if(header){
          header.setAttribute('data-ft-dashboard-header','');
          if(!root.getElementById('ft-dashboard-header-layout')){
            const style=document.createElement('style');style.id='ft-dashboard-header-layout';
            style.textContent=`[data-ft-dashboard-header]{grid-template-columns:minmax(0,1fr) auto!important;min-height:0!important}
              [data-ft-dashboard-header]>:nth-child(2){grid-column:1;grid-row:1;min-width:0;padding-right:0}
              [data-ft-dashboard-header]>[data-ft-dashboard-help]{grid-column:2;grid-row:1;justify-self:end;align-self:center}
              [data-ft-dashboard-header]>.controls,[data-ft-dashboard-header]>.month-controls,[data-ft-dashboard-header]>.closing-controls{grid-column:1/-1!important;grid-row:2;min-width:0}
              [data-ft-dashboard-header]>[data-ha-sidebar],[data-ft-dashboard-header]>[data-sidebar]{display:none!important}`;
            root.append(style);
          }
        }
        if(header&&!header.querySelector('[data-ft-dashboard-help]')){
          const help=document.createElement('button');help.type='button';help.dataset.ftDashboardHelp='';help.textContent='?';help.title='Finance Tracker – Hilfe';help.setAttribute('aria-label','Hilfe öffnen');
          help.style.cssText='flex:0 0 28px;width:28px;min-width:28px;height:28px;min-height:28px;padding:0;border-radius:50%;font-weight:800';
          help.onclick=()=>this.shadowRoot.getElementById('help-open').click();header.append(help);
        }
      }
      if(key==='closing'){if(!root.getElementById('ft-closing-sticky')){const style=document.createElement('style');style.id='ft-closing-sticky';style.textContent='.header{position:sticky!important;top:var(--ft-sticky-top,0px)!important;transition:top .42s cubic-bezier(.4,0,.2,1)!important;z-index:1000!important;background:var(--ft-subheader,#253747)}'+window.FTHeaderStyles;root.append(style);}return;}
      // The child's render() replaces its shadow DOM. Restore the navigation
      // immediately after the month/header row without modifying child logic.
      if(!root.getElementById('ft-inline-nav-style')){
        const style=document.createElement('style');style.id='ft-inline-nav-style';
        style.textContent=`.sticky-header-group,.finance-head,.ft-page-head,.head{position:sticky!important;top:var(--ft-sticky-top,0px)!important;transition:top .42s cubic-bezier(.4,0,.2,1)!important;z-index:1000!important;transform:none!important;background:var(--ft-subheader,#253747)!important}
          .ft-inline-subnav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:12px 0 16px;width:100%;min-width:0}
          .ft-inline-subnav button{min-width:0;min-height:39px;padding:8px 7px;border-radius:10px;border:1px solid var(--divider-color,#394657);background:var(--card-background-color,#1e293b);color:var(--primary-text-color,#e8edf3);font:inherit;font-size:12px;line-height:1.3;overflow-wrap:anywhere;cursor:pointer}
          .ft-inline-subnav button.active{background:var(--primary-color,#4c9aff);color:white;border-color:transparent}
          .ft-inline-subnav button:focus-visible{outline:2px solid var(--primary-color,#4c9aff);outline-offset:2px}${window.FTButtonStyles}${window.FTBackgroundStyles}${window.FTHeaderStyles}${window.FTCardTitleStyles}`;
        root.appendChild(style);
      }
      let nav=main.querySelector('.ft-inline-subnav');
      if(!nav){
        nav=document.createElement('nav');nav.className='ft-inline-subnav';nav.setAttribute('aria-label','Unteransichten');
        const header=main.querySelector('.sticky-header-group')||main.querySelector('.ft-page-head')||main.querySelector('header');
        if(header)header.insertAdjacentElement('afterend',nav);else main.prepend(nav);
        nav.addEventListener('click',e=>{
          const button=e.target.closest('button[data-sub]');if(button)this._chooseSubnav(button.dataset.sub);
        });
      }
      const belongs=(this.active==='planning'&&(key==='planning'||key==='templates'))||
        ((this.active==='master'||this.active==='ledger')&&key==='ledger');
      nav.hidden=!belongs;
      if(!belongs)return;
      const selected=this.active==='planning'?this.planningSubview:this.active==='master'?this.masterSubview:this.ledgerSubview;
      const choices=this._choices();
      nav.classList.toggle('ft-nav-odd',this.active==='planning' && choices.length%2===1);
      const html=choices.map(([id,label])=>`<button type="button" data-sub="${id}" class="${selected===id?'active':''}" aria-current="${selected===id?'page':'false'}">${label}</button>`).join('');
      if(nav.innerHTML!==html)nav.innerHTML=html;
    }
    _chooseSubnav(id){
      if(!this._choices().some(([key])=>key===id))return;
      const current=this.active==='planning'?this.planningSubview:this.active==='master'?this.masterSubview:this.ledgerSubview;
      if(current!==id){
        // A sub-view change must dismiss all unsaved editors and temporary pickers.
        for(const panel of this.shadowRoot.querySelectorAll('#templates > *, #planning > *, #ledger > *, #closing > *'))panel.abortTransient?.();
      }
      if(this.active==='planning'){
        this.planningSubview=id;
        for(const key of ['planning','templates'])this.shadowRoot.getElementById(key).hidden=(id==='templates'?key!=='templates':key!=='planning');
        const panel=this.shadowRoot.querySelector('#'+(id==='templates'?'templates':'planning')+' > *');
        if(id!=='templates'){panel.section=id;panel.view=id==='actual'?'actual':id==='development'?'history':'overview';}
        panel?.refresh?.();
      }else{
        const ledger=this.shadowRoot.querySelector('#ledger > *');
        if(this.active==='master')this.masterSubview=id;else this.ledgerSubview=id;
        if(id==='changes'&&current!==id){ledger.historyOwner='';ledger.historyAccount='';}
        ledger.tab=id;ledger.context=this.active==='master'?'master':'ledger';
        // Re-entering a subview reloads data and closes all groups.
        if(ledger._hass)ledger.refresh?.();else ledger.render?.();
      }
      this.renderSubnav();
    }
    _searchNormalize(value){return String(value??'').toLocaleLowerCase('de-DE').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();}
    _searchDistance(a,b){
      if(Math.abs(a.length-b.length)>3)return 4;
      let prev=Array.from({length:b.length+1},(_,i)=>i);
      for(let i=1;i<=a.length;i++){
        const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=next;
      }return prev[b.length];
    }
    _searchScore(transaction,query){
      const raw=String(query??'').trim().replace(/\s*€\s*$/,'').trim();
      const numeric=/^([+-]?)(\d+)(?:[,.](\d{1,2}))?$/.exec(raw);
      if(numeric){const cents=Number(numeric[2])*100+Number((numeric[3]||'').padEnd(2,'0'));const amount=Number(transaction.amount_cents);if(Number.isSafeInteger(cents)&&Math.abs(amount)===cents&&(!numeric[1]||(numeric[1]==='-'?amount<0:amount>0)))return 100;if(numeric[1]||numeric[3]||raw!==String(query).trim())return 0;}
      const fields=[transaction.description,transaction.category_name,transaction.account_name,transaction.from_name,transaction.to_name];
      const normalized=this._searchNormalize(fields.filter(Boolean).join(' '));
      const terms=this._searchNormalize(query).split(' ').filter(Boolean);
      if(!terms.length)return 1;
      const words=normalized.split(' ');
      let score=0;
      for(const term of terms){
        if(normalized.includes(term)){score+=term.length>=3?12:6;continue;}
        if(term.length<3)return 0;
        const best=Math.min(4,...words.map(w=>this._searchDistance(term,w)));
        if(best<=Math.min(2,Math.floor(term.length/4)))score+=5-best;
        else return 0;
      }
      return score;
    }
    _openContextSearch(panel){
      const root=panel?.shadowRoot;if(!root)return;
      this._closeSearch?.();
      const scope=panel===this.shadowRoot.querySelector('#templates > *')?'templates':panel===this.shadowRoot.querySelector('#closing > *')?'closing':panel.section;
      const choices={
        templates:['Vorlagenpositionen','.tpl-item'],
        planning:['Monatspositionen','.ft-plan-group-item:not(:has(.inline-editor-cell))'],
        actual:['Plan-Ist-Positionen und offene Buchungen','.plan-actual-item,.ft-actual-unassigned'],
        development:['Monatsentwicklung','section.panel:has([data-dev-card])'],
        interest:['Zinsentwicklung','.ftir-account,.ftir-group:not(:has(.ftir-account))'],
        closing:panel.view==='accounts'?['Kontenabgleich','.compact-account']:panel.view==='checks'?['Prüfbefunde und Planabweichungen','.ft-finding-card,.ft-debit-finding,section.panel .account:has([data-position])']:['Abschlussstatus und Korrekturen','section.panel .owner,section.panel .account']
      };
      const [title,selector]=choices[scope]||['Aktuelle Ansicht','section.panel'];
      const searchText=element=>{
        const copy=element.cloneNode(true);
        copy.querySelectorAll('svg,ha-icon,input,select,textarea,.tpl-month-status,details').forEach(n=>n.remove());
        copy.querySelectorAll('button').forEach(n=>{if(n.matches('[data-finding-owner-target],[data-dev-card]'))n.replaceWith(document.createTextNode(n.textContent));else n.remove();});
        // Text from adjacent elements needs boundaries, including table cells.
        copy.querySelectorAll('span,strong,small,p,td,th,li,dt,dd,summary,div,section,legend,br').forEach(n=>{n.before(document.createTextNode(' '));n.after(document.createTextNode(' '));});
        return copy.textContent.replace(/\s+/g,' ').trim();
      };
      const items=[...root.querySelectorAll(selector)].map((node,index)=>{
        const group=node.closest('.tpl-group,.owner,.findings-owner')?.querySelector('[data-tpl-group],[data-owner],[data-finding-owner]')?.textContent||node.dataset.groupPosition||'';
        const text=(group+' '+searchText(node)).replace(/\s+/g,' ').trim();
        const summary=node.tagName==='DETAILS'?node.querySelector(':scope > summary'):null;
        const display=summary?searchText(summary):text;
        return {node,index,text,display};
      }).filter(x=>x.text);
      const overlay=document.createElement('div');overlay.id='ft-context-search';
      overlay.innerHTML=`<style>
      #ft-context-search{position:fixed;inset:0;z-index:300000;display:grid;place-items:center;padding:12px;background:#0009}
      .ft-context-dialog{box-sizing:border-box;width:min(620px,100%);max-height:min(85dvh,780px);display:flex;flex-direction:column;overflow:hidden;border:1px solid var(--divider-color,#394657);border-radius:14px;background:var(--card-background-color,#1e293b);color:var(--primary-text-color,#e8edf3);box-shadow:0 18px 50px #0006}
      .ft-context-head{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:16px;border-bottom:1px solid var(--divider-color,#394657)}.ft-context-head h2{font-size:18px;margin:0}.ft-context-head small{display:block;margin-top:4px;line-height:1.35}
      .ft-context-input{margin:14px 16px;padding:12px;border:1px solid var(--divider-color,#394657);border-radius:10px;background:var(--primary-background-color,#111827);color:inherit;font:inherit;min-width:0}
      .ft-context-results{padding:0 16px 16px;overflow:auto;overscroll-behavior:contain}.ft-context-result{width:100%;display:block;text-align:left;margin:6px 0;padding:11px;border:1px solid var(--divider-color,#394657);border-radius:10px;background:transparent;color:inherit;font:inherit;overflow-wrap:anywhere;cursor:pointer}.ft-context-result:focus-visible{outline:2px solid var(--primary-color,#4c9aff)}
      ${window.FTButtonStyles}</style><section class="ft-context-dialog" role="dialog" aria-modal="true" aria-labelledby="ft-context-title"><header class="ft-context-head"><div><h2 id="ft-context-title"></h2><small>Aktuelle Unteransicht · ausgewählte Filter · geladene Daten</small></div><button type="button" data-close aria-label="Suche schließen">✕</button></header><input class="ft-context-input" type="search" aria-label="Suchbegriff" placeholder="Bezeichnung, Konto oder Betrag suchen …"><div class="ft-context-results" role="list" aria-live="polite"></div></section>`;
      overlay.querySelector('h2').textContent='Suche · '+title;
      this.shadowRoot.append(overlay);
      const input=overlay.querySelector('input'),results=overlay.querySelector('.ft-context-results');
      const close=()=>{overlay.remove();document.removeEventListener('keydown',onKey,true);if(this._closeSearch===close)this._closeSearch=null;};this._closeSearch=close;
      const onKey=e=>{if(e.key==='Escape'){e.preventDefault();close();}};document.addEventListener('keydown',onKey,true);
      overlay.addEventListener('click',e=>{if(e.target===overlay||e.target.closest('[data-close]'))close();});
      const normalize=v=>this._searchNormalize(String(v).replace(/(?<=\d)[.,\s](?=\d)/g,''));
      const render=()=>{
        const terms=normalize(input.value).split(' ').filter(Boolean);
        results.replaceChildren();
        if(!terms.length){const p=document.createElement('p');p.textContent='Suchbegriff oder Betrag eingeben.';results.append(p);return;}
        const found=items.filter(x=>terms.every(t=>normalize(x.text).includes(t))).slice(0,100);
        if(!found.length){const p=document.createElement('p');p.textContent='Keine passenden Einträge in dieser Unteransicht.';results.append(p);return;}
        for(const item of found){const b=document.createElement('button');b.type='button';b.className='ft-context-result';b.textContent=item.display.length>220?item.display.slice(0,217)+'…':item.display;
          b.addEventListener('click',()=>{
            close();let node=item.node;
            const planGroup=node.dataset.groupPosition;if(planGroup){const toggle=[...root.querySelectorAll('[data-plan-group]')].find(x=>x.dataset.planGroup===planGroup);if(toggle?.getAttribute('aria-expanded')==='false')toggle.click();}
            const group=node.closest('.tpl-group,.owner,.findings-owner');const toggle=group?.querySelector('[data-tpl-group],[data-owner],[data-finding-owner]');
            if(toggle?.getAttribute('aria-expanded')==='false'){toggle.click();if(!node.isConnected)node=[...root.querySelectorAll(selector)][item.index]||null;}
            if(!node)return;
            let parent=node.parentElement;while(parent){if(parent.tagName==='DETAILS')parent.open=true;parent=parent.parentElement;}
            if(node.tagName==='DETAILS')node.open=true;
            node.scrollIntoView({behavior:'smooth',block:'center'});
          });results.append(b);}
      };
      input.addEventListener('input',render);render();requestAnimationFrame(()=>input.focus());
    }
    _openBookingSearch(){
      const ledger=this.shadowRoot.querySelector('#ledger > *');

      const month=ledger?.month;
      const records=ledger?.data?.transactions;
      if(!month||!Array.isArray(records)){return;}
      this.shadowRoot.getElementById('ft-booking-search')?.remove();
      const overlay=document.createElement('div');overlay.id='ft-booking-search';
      overlay.innerHTML=`<style>
        #ft-booking-search{position:fixed;inset:0;z-index:300000;display:grid;place-items:center;padding:12px;background:#0009}
        .ft-search-dialog{background:var(--card-background-color,#1e293b);color:var(--primary-text-color,#e8edf3);border:1px solid var(--divider-color,#394657);border-radius:14px;width:min(620px,100%);max-height:min(85dvh,780px);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 18px 50px #0006}
        .ft-search-head{padding:16px;display:flex;justify-content:space-between;align-items:center;gap:10px;border-bottom:1px solid var(--divider-color,#394657)}
        .ft-search-head h2{font-size:18px;margin:0}.ft-search-head small{display:block;font-size:12px;opacity:.75;margin-top:4px}
        .ft-search-input{margin:14px 16px;padding:12px;border:1px solid var(--divider-color,#394657);border-radius:10px;background:var(--primary-background-color,#111827);color:inherit;font:inherit;min-width:0}
        .ft-search-results{padding:0 16px 16px;overflow:auto;overscroll-behavior:contain}
        .ft-search-result{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;text-align:left;margin:6px 0;padding:11px;border-radius:10px;border:1px solid var(--divider-color,#394657);background:transparent;color:inherit;cursor:pointer}
        .ft-search-result span{min-width:0;overflow-wrap:anywhere}.ft-search-result small{display:block;opacity:.75;margin-top:4px;font-size:12px}.ft-search-result strong{white-space:nowrap;text-align:right}
        .ft-search-result:focus-visible{outline:2px solid var(--primary-color,#4c9aff)}
      button.ft-pencil,button.ft-trash{box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 32px!important;width:32px!important;min-width:32px!important;max-width:32px!important;height:32px!important;min-height:32px!important;max-height:32px!important;padding:0!important;margin:0!important;font-size:17px!important;line-height:1!important;border-radius:8px!important}button.ft-trash{color:#fca5a5!important;border:1px solid #b45353!important}
${window.FTButtonStyles}
</style><div class="ft-search-dialog" role="dialog" aria-modal="true" aria-labelledby="ft-search-title"><div class="ft-search-head"><div><h2 id="ft-search-title">Buchungssuche</h2><small>${ledger.label?.(month)||month} · Stichwort, ähnliche Begriffe und Betrag</small></div><button type="button" data-search-close aria-label="Suche schließen">✕</button></div><input class="ft-search-input" type="search" placeholder="Betrag, Beschreibung, Kategorie oder Konto suchen …" aria-label="Buchungen durchsuchen"/><div class="ft-search-results" role="list"></div></div>`;
      this.shadowRoot.append(overlay);
      const input=overlay.querySelector('input'),results=overlay.querySelector('.ft-search-results');
      const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      const close=()=>{overlay.remove();document.removeEventListener('keydown',onKey,true);this._closeSearch=null;};this._closeSearch=close;
      const onKey=e=>{if(e.key==='Escape'){e.preventDefault();close();}};
      document.addEventListener('keydown',onKey,true);
      overlay.addEventListener('click',e=>{if(e.target===overlay||e.target.closest('[data-search-close]'))close();});
      const render=()=>{
        const query=input.value.trim();
        if(!this._searchNormalize(query)){results.innerHTML='<p>Suchbegriff oder Betrag eingeben.</p>';return;}
        const source=/^[+-]/.test(query.trim())?(ledger.data.account_transactions||records):records;
        const found=source.map(t=>({t,score:this._searchScore(t,query)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||String(b.t.booked).localeCompare(String(a.t.booked))).slice(0,100);
        results.innerHTML=found.length?found.map(({t})=>`<button type="button" class="ft-search-result" data-search-id="${escape(t.id)}"><span><b>${escape(t.description)}</b><small>${escape(window.FTDisplayDate(t.booked,true))} · ${escape(t.category_name||'Umbuchung')} · ${escape(t.account_name||t.from_name||'')}</small></span><strong>${escape(ledger.money?.(t.amount_cents)||'')}</strong></button>`).join(''):'<p>Keine passenden Buchungen im ausgewählten Monat.</p>';
      };
      input.addEventListener('input',render);
      results.addEventListener('click',e=>{
        const btn=e.target.closest('[data-search-id]');
        if(!btn)return;
        const tx=[...records,...(ledger.data.account_transactions||[])].find(t=>String(t.id)===btn.dataset.searchId);
        if(!tx)return;
        // Open the existing booking editor without changing the current view.
        // The child ledger then opens the selected transaction directly by ID; no DOM-button lookup.
        close();
        // The loaded month is already available; do not start a competing refresh.
        if(typeof ledger.openTransactionFromSearch!=='function'){
          ledger.message='Buchung konnte nicht geöffnet werden: Frontend-Modul nicht auf dem erwarteten Versionsstand.';
          ledger.render();
          this.renderSubnav();
          return;
        }
        Promise.resolve(ledger.openTransactionFromSearch(tx.id)).then(()=>{
          this.renderSubnav();
        }).catch(error=>{
          ledger.message='Buchung konnte nicht geöffnet werden: '+(error.message||String(error));
          ledger.render();
          this.renderSubnav();
        });
      });
      render();input.focus();
    }
    renderSubnav(){
      if(this.active==='planning')for(const key of ['planning','templates'])this.shadowRoot.getElementById(key).hidden=(this.planningSubview==='templates'?key!=='templates':key!=='planning');
      for(const key of ['planning','templates','ledger','closing'])this._placeSubnav(key);
    }
    passHass() {
      if(!this.ready || !this._hass) return;
      for(const child of this.shadowRoot.querySelectorAll('#templates > *, #planning > *, #ledger > *, #closing > *')) child.hass=this._hass;
    }
  }
  customElements.define(tag,Unified);
  const cardTag='finance-tracker-card';
  const views={ledger:'monatsuebersicht',planning:'finanzplanung',master:'stammdaten',closing:'abschluss'};
  let session=null;
  class FinanceTrackerCard extends HTMLElement {
    setConfig(config){
      if(!Object.hasOwn(views,config.view))throw Error('Finance Tracker: view muss ledger, planning, master oder closing sein.');
      const base=config.dashboard_path||'dashboard-finanzen';
      if(!/^[a-z0-9][a-z0-9_-]*$/.test(base))throw Error('Finance Tracker: ungültiger Dashboard-Pfad.');
      this.config={view:config.view,base};this._attach();
    }
    set hass(h){this._hass=h;this._attach();}
    connectedCallback(){this.style.display='block';this._attach();}
    getCardSize(){return 10;}
    _attach(){
      if(!this.isConnected||!this.config||!this._hass?.user?.id)return;
      const {view,base}=this.config;
      const key=this._hass.user.id+':'+base;
      if(!session||session.key!==key){
        session?.core.remove();
        const core=document.createElement(tag);core.dashboardMode=true;core.setAttribute('dashboard-mode','');session={key,core};
      }
      const core=session.core;
      // Ignore late hass updates from a card being removed during a native route change.
      const path=location.pathname.replace(/\/$/,'');
      const root='/'+base;
      if(path!==root+'/'+views[view]&&!(view==='ledger'&&path===root))return;
      core.dashboardNavigate=tab=>{
        const target=root+'/'+views[tab];
        if(location.pathname!==target){history.pushState(null,'',target);window.dispatchEvent(new CustomEvent('location-changed',{detail:{replace:false}}));}
      };
      if(core.parentNode!==this){
        if(core.ready&&core.active!==view)core.selectTab(view,{native:true});
        else if(!core.ready)core.active=view;
        this.append(core);
      }else if(core.active!==view){
        // Internal jumps update the route before HA replaces the old card.
        if(core.ready)core.selectTab(view,{native:true});else core.active=view;
      }
      core.hass=this._hass;
    }
  }
  if(!customElements.get(cardTag))customElements.define(cardTag,FinanceTrackerCard);
})();
