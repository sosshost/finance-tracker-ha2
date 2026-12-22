/* Finance Tracker · Hauptnavigation, Hilfe und Darstellung */
(() => {
  // Display only; date inputs, sorting, IDs and API payloads retain ISO values.
  window.FTDisplayDate = (value, short = false) => {
    const raw = String(value ?? '');
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    return m ? `${m[3]}.${m[2]}.${short ? '' : m[1]}` : raw;
  };
  // Shared display-only Plan-Ist state. Compare integer cents before rounding the bar width.
  window.FTPlanActualState = (kind, plan, actual) => {
    const width=plan>0?Math.min(100,Math.max(0,Math.round(actual*100/plan))):actual>0?100:0;
    if(kind==='income' && actual>plan)return {tone:'good',label:'Über Plan',width};
    if(plan===0 && actual>0)return {tone:'warn',label:'Ungeplant',width};
    if(actual>plan)return {tone:'bad',label:'Überzogen',width};
    return {tone:'accent',label:plan===0?'Kein Planwert':actual===plan?'Erfüllt':actual===0?'Offen':'Teilweise erfüllt',width};
  };
  const ftFonts={system:'system-ui, sans-serif',roboto:'Roboto, sans-serif',arial:'Arial, sans-serif',verdana:'Verdana, sans-serif',trebuchet:'Trebuchet MS, sans-serif',georgia:'Georgia, serif',open_sans:'Open Sans, sans-serif',lato:'Lato, sans-serif',montserrat:'Montserrat, sans-serif',inter:'Inter, sans-serif',nunito:'Nunito, sans-serif',tahoma:'Tahoma, sans-serif',calibri:'Calibri, sans-serif',segoe:'Segoe UI, sans-serif',ubuntu:'Ubuntu, sans-serif',times:'Times New Roman, serif',palatino:'Palatino, serif',courier:'Courier New, monospace',mono:'monospace',serif:'serif'};
  const ftFontNames={system:'Systemschrift',roboto:'Roboto',arial:'Arial',verdana:'Verdana',trebuchet:'Trebuchet MS',georgia:'Georgia',open_sans:'Open Sans',lato:'Lato',montserrat:'Montserrat',inter:'Inter',nunito:'Nunito',tahoma:'Tahoma',calibri:'Calibri',segoe:'Segoe UI',ubuntu:'Ubuntu',times:'Times New Roman',palatino:'Palatino',courier:'Courier New',mono:'Monospace',serif:'Serif'};
  // A preference is just a profile identifier and a font. The old palette is
  // kept separately by HA, and is only read to render the optional fifth style.
  const designDefaults={profile:'elegant',font:'system',card_shadow:true,button_shadow:true,card_shadow_intensity:25,button_shadow_intensity:25,shadow_scale:2,custom:null};
  const profiles={
    elegant:{name:'Elegant',hint:'Dunkel und ruhig',accent:'#8bceff',ink:'#f1f6fc',muted:'#b8cbdd',line:'#52697e',
      card:'#1d3043',card2:'#253c51',card3:'#30495e',button:'#354f67',subheader:'#192b3e',group:'#2a435a',start:'#0f1d2b',end:'#1a3043'},
    modern:{name:'Modern',hint:'Hell und lebendig',accent:'#006d65',ink:'#103637',muted:'#476463',line:'#a9c8c4',
      card:'#ffffff',card2:'#edf8f6',card3:'#e1f4ef',button:'#e0f2ef',subheader:'#f7fffd',group:'#d4efeb',start:'#deefed',end:'#eff6f8'},
    minimal:{name:'Minimalistisch',hint:'Hell und reduziert',accent:'#394e95',ink:'#202634',muted:'#535f72',line:'#c7ced9',
      card:'#ffffff',card2:'#f7f8fb',card3:'#eef0f6',button:'#f2f4f8',subheader:'#ffffff',group:'#eef1f7',start:'#f2f4f8',end:'#f2f4f8'},
    contrast:{name:'Kontrastreich',hint:'Klare Konturen',accent:'#ffe16a',ink:'#ffffff',muted:'#e8edf5',line:'#b9c9de',
      card:'#090d14',card2:'#101724',card3:'#1a2332',button:'#152132',subheader:'#05090f',group:'#182332',start:'#000000',end:'#000000'},
    modern_dark:{name:'Modern Dunkel',hint:'Anthrazit und Türkis',accent:'#55e1d0',ink:'#edf9f7',muted:'#b2c9c8',line:'#506967',
      card:'#1c2b2d',card2:'#26393a',card3:'#314749',button:'#35504f',subheader:'#162527',group:'#2b4142',start:'#0d191b',end:'#243a3b'},
    ocean:{name:'Ozean',hint:'Frisches Blau',accent:'#075b9c',ink:'#153348',muted:'#4a6577',line:'#a2c6d9',
      card:'#f9fdff',card2:'#e9f5fc',card3:'#dceef8',button:'#d8ebf7',subheader:'#edf8fe',group:'#d5ebf7',start:'#d1e8f5',end:'#edf7fb'},
    sunset:{name:'Sonnenuntergang',hint:'Warme Beerentöne',accent:'#923f5e',ink:'#412632',muted:'#705462',line:'#d7b5c3',
      card:'#fffaf9',card2:'#fbefef',card3:'#f5e4e6',button:'#f2dee3',subheader:'#fff5f4',group:'#f2dfe5',start:'#f4dfe3',end:'#fbefeb'},
    glass:{name:'Glas',hint:'Motiv und Glaseffekt',accent:'#b7d6ff',ink:'#f8f8ff',muted:'#d0d5ef',line:'#7280b0',
      card:'#151d42',card2:'#252e56',card3:'#343c66',button:'#323d6a',subheader:'#111838',group:'#283158',start:'#080e27',end:'#19184a'},
    studio:{name:'Studio',hint:'Farbverlauf und Punktraster',accent:'#b6c4ff',ink:'#f8f7ff',muted:'#c6c7e1',line:'#6473a4',
      card:'#111b3d',card2:'#1a2a50',card3:'#273861',button:'#30436f',subheader:'#0b1737',group:'#233660',start:'#080e29',end:'#21163f'},
    custom:{name:'Mein bisheriges Design',hint:'Aus der bisherigen Version',accent:'#399edd'}
  };
  const colorKeys=['card','card2','card3','button','subheader','group','start','end'];
  const ftLuminance=color=>{
    const [r,g,b]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*b;
  };
  const ftRatio=(a,b)=>{const x=ftLuminance(a),y=ftLuminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
  const contrast=bg=>ftLuminance(bg)>.179?'#000000':'#ffffff';
  const ftReadable=(color,bg,minimum=4.5)=>{
    if(ftRatio(color,bg)>=minimum)return color;
    const base=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
    const target=contrast(bg)==='#000000'?0:255;
    for(let n=1;n<=100;n++){
      const c='#'+base.map(v=>Math.round(v+(target-v)*n/100).toString(16).padStart(2,'0')).join('');
      if(ftRatio(c,bg)>=minimum)return c;
    }
    return contrast(bg);
  };
  function themeFor(settings){
    const id=settings.profile;
    if(!Object.hasOwn(profiles,id)||!Object.hasOwn(ftFonts,settings.font))throw Error('Unbekanntes Profil oder unbekannte Schriftart.');
    const theme={...profiles[id]};
    if(id==='custom'){
      for(const key of colorKeys){
        if(!/^#[0-9a-f]{6}$/i.test(settings.custom?.[key]))throw Error('Bisheriges Design nicht verfügbar.');
        theme[key]=settings.custom[key];
      }
    }
    return theme;
  }
  function paint(element,settings){
    const d=themeFor(settings);
    const high=settings.profile==='contrast',flat=settings.profile==='minimal',glass=settings.profile==='glass',studio=settings.profile==='studio';
    const cardLevel=Number.isFinite(settings.card_shadow_intensity)?settings.card_shadow_intensity:(settings.card_shadow===false?0:25);
    const buttonLevel=Number.isFinite(settings.button_shadow_intensity)?settings.button_shadow_intensity:(settings.button_shadow===false?0:25);
    const scale=value=>Math.round(value*1000)/1000;
    const alpha=value=>scale(Math.min(1,value));
    const cardAlpha=alpha((glass||studio ? .34 : .09)*cardLevel/25);
    const buttonAlpha=alpha(.14*buttonLevel/25);
    // Framed titles have a native border interruption at the legend. An
    // inset highlight on the full-width backing surface paints across it.
    // Keep only the outer depth shadow on that surface, including glass/studio.
    const frameShadow=cardLevel===0?'none':glass||studio?`0 ${scale(8*cardLevel/25)}px ${scale(24*cardLevel/25)}px rgb(3 5 24 / ${cardAlpha})`:`0 ${scale(2*cardLevel/25)}px ${scale(6*cardLevel/25)}px rgb(6 22 38 / ${cardAlpha})`;
    const cardShadow=cardLevel>0&&(glass||studio)?`inset 0 1px 0 rgb(255 255 255 / ${alpha(.18*cardLevel/25)}), ${frameShadow}`:frameShadow;
    const buttonShadow=buttonLevel===0?'none':flat||high?`inset 0 -1px 0 rgb(0 0 0 / ${alpha(.12*buttonLevel/25)})`:`inset 0 1px 0 rgb(255 255 255 / ${alpha(.20*buttonLevel/25)}), 0 ${scale(2*buttonLevel/25)}px ${scale(3*buttonLevel/25)}px rgb(0 0 0 / ${buttonAlpha})`;
    const vars={'--ft-disabled-opacity':high?'1':'.66','--ft-disabled-border':high?'dashed':'solid','--ft-focus-width':high?'3px':'2px',
      '--ft-font':ftFonts[settings.font],'--ft-divider':d.line||(contrast(d.card)==='#000000'?'#87929e':'#758ba1'),
      '--ft-motif-opacity':high?'.17':contrast(d.subheader)==='#000000'?'.10':'.13',
      '--ft-surface-blur':glass?'blur(10px)':'none',
      '--ft-background':glass?"linear-gradient(rgb(5 10 31 / 34%),rgb(5 10 31 / 34%)),url('/api/finance_tracker/ui/glass-background.webp?v=4_5_2') center top / cover fixed":studio?'radial-gradient(circle, rgb(160 185 255 / 15%) 1px, transparent 1.5px) 0 0 / 18px 18px, radial-gradient(ellipse at 85% 12%, rgb(76 65 168 / 50%), transparent 48%), radial-gradient(ellipse at 15% 90%, rgb(178 48 141 / 24%), transparent 45%), linear-gradient(150deg,var(--ft-start),var(--ft-end))':'linear-gradient(150deg,var(--ft-start),var(--ft-end))',
      '--ft-radius':flat?'10px':'14px','--ft-inset-radius':flat?'7px':'10px','--ft-weight':high?'700':'600',
      '--ft-elevation':cardShadow,'--ft-frame-shadow':frameShadow,
      '--ft-raised':buttonShadow,
      '--ft-gloss':flat||high?'none':'linear-gradient(to bottom,rgb(255 255 255 / 5%),transparent 44%,rgb(0 0 0 / 4%))'};
    for(const key of colorKeys){
      const bg=d[key],light=contrast(bg)==='#000000',minimum=high?7:4.5;
      const base='--ft-'+key;
      vars[base]=bg;
      vars[base+'-surface']=glass?bg+'db':studio?bg+'ef':bg;
      vars[base+'-scheme']=light?'light':'dark';
      const tones={text:d.ink||contrast(bg),muted:d.muted||(light?'#495965':'#b9ccdb'),accent:d.accent,
        good:light?'#087044':'#61e4a5',bad:light?'#b0293f':'#ff949a',
        warn:light?'#905400':'#ffd078',transfer:light?'#255ea8':'#7fdaff'};
      for(const [role,color] of Object.entries(tones))vars[base+'-'+role]=ftReadable(color,bg,minimum);
      vars[base+'-on-accent']=contrast(vars[base+'-accent']);
    }
    vars['--ft-text']=vars['--ft-card-text'];
    vars['--ft-secondary']=vars['--ft-card-muted'];
    for(const [key,value] of Object.entries(vars))element.style.setProperty(key,value);
    element.dataset.ftProfile=settings.profile;
    element.dataset.ftCardShadow=cardLevel===0?'off':'on';
    element.dataset.ftButtonShadow=buttonLevel===0?'off':'on';
  }
  window.FTDesign={defaults:designDefaults,fonts:ftFonts,fontNames:ftFontNames,profiles,contrast,
    readable:ftReadable,themeFor,paint,current:designDefaults,
    apply(host,settings){
      paint(host,settings);
      host.shadowRoot?.querySelectorAll('#templates > *, #planning > *, #ledger > *, #closing > *').forEach(child=>{
        child.dataset.ftCardShadow=(settings.card_shadow_intensity??(settings.card_shadow===false?0:50))===0?'off':'on';
        child.dataset.ftButtonShadow=(settings.button_shadow_intensity??(settings.button_shadow===false?0:50))===0?'off':'on';
      });
      host._preferences=settings;
      this.current=settings;
    }
  };
  // Keep the readable foreground paired with each surface, even for an old
  // palette combining dark headers, light cards and independently chosen buttons.
  const surface=key=>`
    --ft-surface:var(--ft-${key});--primary-text-color:var(--ft-${key}-text);
    --secondary-text-color:var(--ft-${key}-muted);--primary-color:var(--ft-${key}-accent);
    --ft-sem-accent:var(--ft-${key}-accent);--ft-sem-good:var(--ft-${key}-good);
    --ft-sem-bad:var(--ft-${key}-bad);--ft-sem-warn:var(--ft-${key}-warn);
    --ft-sem-transfer:var(--ft-${key}-transfer);--error-color:var(--ft-sem-bad);
    --success-color:var(--ft-sem-good);--warning-color:var(--ft-sem-warn);
    color-scheme:var(--ft-${key}-scheme);`;
  const layer=key=>`${surface(key)}background-color:var(--ft-${key}-surface)!important;color:var(--primary-text-color)!important;`;
  const groupButtons='.ft22-position-head,.ft-owner-toggle,.owner-toggle,.change-type-toggle,.proposal-status-toggle,.ft-list-group-toggle,.tpl-group-head,.ft-by-account-owner-toggle,.ft-by-account-bank-toggle,.ft-actual-group-toggle,[data-dev-filter]';
  const navigation='[data-tab],[data-sub],[data-view],[data-help-tab]';
  const dialogs='.draft-dialog,.account-dialog,.ft-month-dialog,.month-dialog,.picker-dialog,.match-dialog,.ft-search-dialog,.ft-context-dialog,.help-dialog,.proposal-afterwork-dialog,.propagation-dialog,.ft22-quick-modal,dialog.ft-interest,dialog.sim-report';
  const motifPaths={
    ledger:'<rect x="11" y="23" width="65" height="46" rx="8"/><path d="M11 33V24c0-6 4-10 10-10h43M54 43h25v18H54c-5 0-8-4-8-9s3-9 8-9Z"/><circle cx="59" cy="52" r="2"/>',
    planning:'<path d="M13 68h65M20 60V44h11v16M39 60V31h11v29M58 60V17h11v43M18 29l17-9 14 4 22-13"/><circle cx="71" cy="11" r="2"/>',
    master:'<rect x="16" y="15" width="60" height="57" rx="8"/><path d="M16 31h60M30 15v16M45 15v16M29 43h34M29 53h26M29 63h19"/>',
    closing:'<rect x="19" y="14" width="52" height="62" rx="8"/><path d="M33 14v-3h24v3M30 36l5 5 9-11M30 57l5 5 9-11M50 38h11M50 59h11"/>',
    design:'<path d="M44 12C24 12 12 25 12 43c0 18 14 32 32 32h5c5 0 8-3 8-7 0-3-2-5-2-8 0-3 3-5 6-5h7c8 0 12-6 12-14 0-17-16-29-36-29Z"/><circle cx="30" cy="33" r="3"/><circle cx="43" cy="25" r="3"/><circle cx="57" cy="29" r="3"/><circle cx="25" cy="47" r="3"/>'
  };
  const motifUrl=name=>`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 90" fill="none" stroke="white" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${motifPaths[name]||''}</svg>`)}")`;
  // Group disclosures only. Keep action buttons, ledger rows and editor fields independent.
  const curvedHeads='button:is('+groupButtons+'),details:is(.category-owner,.category-archive,.ftir-group,.ftir-day,.finish-details,.sim-account,.ft-debit-finding,.panel)>summary,summary.ft-debit-diagnostics-toggle';
  window.FTBackgroundStyles = `
    button[aria-label*="schließen" i]:not(.ft22-quick-backdrop):not(.ft-compact-row){box-sizing:border-box!important;flex:0 0 38px!important;width:38px!important;min-width:38px!important;max-width:38px!important;height:38px!important;min-height:38px!important;max-height:38px!important;padding:0!important;display:inline-grid!important;place-items:center!important;border-radius:10px!important;border:1px solid var(--ft-divider,var(--divider-color,#52697e))!important;background:var(--ft-gloss,none) var(--ft-button,var(--card-background-color,#354f67))!important;color:var(--ft-button-text,var(--primary-text-color,#fff))!important;font-size:21px!important;line-height:1!important;cursor:pointer}
    button[aria-label*="schließen" i]:not(.ft22-quick-backdrop):not(.ft-compact-row):focus-visible{outline:2px solid var(--primary-color,#4c9aff)!important;outline-offset:2px}

    :host{${surface('card')}--card-background-color:var(--ft-card);--primary-background-color:var(--ft-card);--secondary-background-color:var(--ft-card2);--divider-color:var(--ft-divider);background:var(--ft-background);font-family:var(--ft-font,system-ui,sans-serif);color:var(--ft-card-text);accent-color:var(--ft-card-accent)}
    :host *, :host button, :host input, :host select, :host textarea {font-family:var(--ft-font,system-ui,sans-serif)!important}
    :is(.ft-page-head,.header,.head)[data-ft-motif]{position:relative;isolation:isolate}
    :is(.ft-page-head,.header,.head)[data-ft-motif]::before{content:"";position:absolute;right:52px;top:3px;width:78px;height:78px;pointer-events:none;z-index:0;background:var(--ft-subheader-accent);opacity:var(--ft-motif-opacity);mask-image:var(--ft-header-motif);-webkit-mask-image:var(--ft-header-motif);mask-size:contain;-webkit-mask-size:contain;mask-repeat:no-repeat;-webkit-mask-repeat:no-repeat}
    :is(.ft-page-head,.header,.head)[data-ft-motif]>*{position:relative;z-index:1}
    @media(max-width:390px){:is(.ft-page-head,.header,.head)[data-ft-motif]::before{width:60px;height:60px;right:44px}}
    :is(.panel,.hero,.summary,.card,.metric,.owner-totals>div,.compare>.column,.notice,.match-inline-form,${dialogs}){${layer('card')}}
    :is(.panel,.hero,.summary,.card,.ft-page-head,.header,.bar,.ft-inline-subnav){-webkit-backdrop-filter:var(--ft-surface-blur);backdrop-filter:var(--ft-surface-blur)}
    :is(.tpl-group,.ft22-position,.category-owner,.owner,.ftir-group,.plan-position,.plan-unmapped,.account-booking-card,.ft-debit-finding,.help-section,.change-card,.plan-status-card){${layer('card2')}}
    :is(.plan-actual-item,.ftir-account,.help-example,.help-note){${layer('card3')}}
    /* A fieldset's native background protrudes around its legend. Keep the
       native border and paint the rounded surface behind the content. */
    fieldset:is(.panel,.ft22-position,.plan-actual-item):is(.panel,.ft22-position,.plan-actual-item){position:relative;isolation:isolate;background:transparent!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
    fieldset:is(.panel,.ft22-position,.plan-actual-item)::before{content:"";position:absolute;z-index:-1;inset:var(--ft-frame-top,-.65em) -1px -1px;border-radius:inherit;background:var(--ft-card-surface);pointer-events:none}
    fieldset.panel::before{box-shadow:var(--ft-frame-shadow,none);-webkit-backdrop-filter:var(--ft-surface-blur);backdrop-filter:var(--ft-surface-blur)}
    fieldset.ft22-position::before{background:var(--ft-card2-surface)}
    fieldset.plan-actual-item::before{background:var(--ft-card3-surface)}
    fieldset:is(.panel,.ft22-position,.plan-actual-item,.ft-month-selection)>legend{position:relative;z-index:1;text-shadow:none}
    fieldset.ft-month-selection{box-shadow:var(--ft-frame-shadow,none)!important}
    fieldset.plan-actual-item>legend{color:var(--ft-card-text)!important}
    :host([data-ft-card-shadow=off]) fieldset.panel::before{box-shadow:none}
    :is(.finance-head,.ft-page-head,.head,.header,.bar,.sticky-header-group,.ft-inline-subnav,.help-nav,.help-head,.ft-search-head,.ft-context-head,.account-dialog-head,.ftir-dialog-head){${layer('subheader')}background-image:none!important}
    :is(.ft-inline-subnav,.nav,.help-nav) button{${layer('subheader')}}
    button:not(:is(${groupButtons},${navigation},.ft22-title-button,[data-trend-series],[data-profile])){${layer('button')}}
    :is(${groupButtons},.ft-debit-finding>summary){${layer('group')}}
    .ft22-position .ft22-title-button{background:transparent!important;color:var(--ft-card-text)!important}
    .ft22-position .ft22-position-title{background:transparent;color:var(--ft-card-text)}
    :is(.muted,.note,.sub,.eyebrow,.ft-actual-count,.ft-actual-position-category,.ft-history-source,.section-sub,.finding-group-hint,.ft-debit-hint,.ft-debit-diagnostics-toggle small){color:var(--secondary-text-color)!important;opacity:1}
    :is(.ftir-planned,.help-kicker,.help-step,.picker-group,.ft-actual-kind-head h3,.category-group-title,.category-kind-title,.account-chevron,.account-picker-check,.account-more,.link,.accent,.change-day-title,.change-action,.change-type-symbol,.ft-by-account-owner-name,.ft-change-after span){color:var(--ft-sem-accent)!important}
    :is(.good,.positive,.ft22-income-positive,.positive-amount,.ft-by-account-total-income){color:var(--ft-sem-good)!important}
    :is(.bad,.negative,.ft22-over,.negative-amount,.ftir-dialog-error,.ft-by-account-total-expense,button.ft-trash,button.danger){color:var(--ft-sem-bad)!important}
    :is(.warn,.warning,.ftir-independent,.ftir-incomplete){color:var(--ft-sem-warn)!important}
    :is(.chronicle-transfer,.ft-transfer-in,.ft-by-account-total-transfer-in){color:var(--ft-sem-transfer)!important}
    :is(.ft-transfer-out,.ft-by-account-total-transfer-out){color:var(--ft-sem-accent)!important}
    .wrap .ft-change-tile .ft-change-amount.chronicle-transfer{color:var(--ft-sem-transfer)!important}
    .wrap .ft22-position-head .ft22-remaining.ft22-income-positive{color:var(--ft-group-good)!important}
    .wrap .ft22-position-head .ft22-remaining.ft22-over{color:var(--ft-group-bad)!important}
    :is(.ft22-track,.plan-actual-track,.ft-plan-status)[data-ft-plan-tone=accent]{--ft-plan-tone:var(--ft-sem-accent)}
    :is(.ft22-track,.plan-actual-track,.ft-plan-status)[data-ft-plan-tone=bad]{--ft-plan-tone:var(--ft-sem-bad)}
    :is(.ft22-track,.plan-actual-track,.ft-plan-status)[data-ft-plan-tone=warn]{--ft-plan-tone:var(--ft-sem-warn)}
    :is(.ft22-track,.plan-actual-track,.ft-plan-status)[data-ft-plan-tone=good]{--ft-plan-tone:var(--ft-sem-good)}
    .wrap :is(.ft22-track,.plan-actual-track)[data-ft-plan-tone]>*{background:var(--ft-plan-tone)!important}
    .wrap :is(.ft22-track,.plan-actual-track)[data-ft-plan-tone=good]{overflow:visible}
    .wrap :is(.ft22-track,.plan-actual-track)[data-ft-plan-tone=good]>*{box-shadow:0 0 7px var(--ft-plan-tone)!important}
    .wrap .ft-plan-status[data-ft-plan-tone]:not([data-ft-plan-tone=accent]),.wrap .ft-plan-status[data-ft-plan-tone]:not([data-ft-plan-tone=accent]) b{color:var(--ft-plan-tone)!important}
    .wrap .badge.ft-plan-status[data-ft-plan-tone]:not([data-ft-plan-tone=accent]){border-color:var(--ft-plan-tone)}
    button.ft-trash,button.change-pencil.ft-trash,button.danger{border-color:var(--ft-button-bad)!important}
    .wrap .ft-debit-finding{border-radius:var(--ft-inset-radius);overflow:hidden}
    .ft-debit-finding>summary{font-size:13px;font-weight:var(--ft-weight);line-height:1.4;padding:10px 12px;min-height:44px}
    .ft-debit-finding-body{line-height:1.5}
    .ft-debit-diagnostics-toggle small{font-weight:400}
    .ft-debit-diagnostics-content .ft-debit-compare>span{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
    .ft-debit-compare strong{text-align:right;overflow-wrap:anywhere}
    .ft-finding-workspace .finding-group-title{background:transparent!important;color:var(--primary-text-color)!important}
    .wrap .ft-finding-workspace .finding-toggle{display:grid!important;grid-template-columns:minmax(0,1fr) auto auto;gap:6px 12px!important}
    .wrap .ft-finding-workspace .finding-toggle .finding-counts{display:flex;gap:5px 12px;flex-wrap:wrap;justify-content:end}
    .wrap .ft-finding-workspace .finding-toggle .finding-counts span{font-variant-numeric:tabular-nums;white-space:nowrap;font-size:12px}
    .wrap .ft-finding-workspace button.ft-finding-status{padding:5px 9px;border-radius:8px;line-height:1.3}
    .wrap .ft-finding-workspace button.ft-finding-status.warn{color:var(--ft-button-warn)!important}
    .wrap .ft-finding-workspace button.ft-finding-status.bad{color:var(--ft-button-bad)!important}
    @media(max-width:670px){
      .wrap .ft-finding-workspace .finding-toggle{grid-template-columns:minmax(0,1fr) auto}.wrap .ft-finding-workspace .finding-toggle .finding-counts{grid-row:2;grid-column:1;justify-content:start;gap:4px 10px}
      .wrap .ft-finding-workspace .finding-toggle .change-type-symbol{grid-column:2;grid-row:1/3}
    }
    .ft-finding-workspace .finding-toggle>span{min-width:0;overflow-wrap:anywhere}
    .ft-finding-workspace .finding-group[data-severity]{padding-inline-start:10px;border-inline-start:3px solid var(--ft-sem-accent)}
    .ft-finding-workspace .finding-group[data-severity=error]{border-color:var(--ft-sem-bad)}
    .ft-finding-workspace .finding-group:is([data-severity=warning],[data-severity=not_checkable]){border-color:var(--ft-sem-warn)}
    .ft-debit-finding[data-conflict=true] summary{box-shadow:inset 4px 0 var(--ft-group-warn)}
    .wrap .error,:host>.error{background:var(--ft-card)!important;color:var(--ft-card-bad)!important;border:1px solid currentColor;border-radius:var(--ft-inset-radius);padding:10px 12px;overflow-wrap:anywhere}
    .wrap>.notice{border:1px solid var(--ft-divider);border-inline-start:3px solid var(--ft-card-accent);padding:10px 12px;border-radius:var(--ft-inset-radius);overflow-wrap:anywhere}
    :is(.panel,.summary,.card,.hero,.metric,.ft-card-frame,.ft-month-selection){border-color:var(--ft-divider)!important;border-radius:var(--ft-radius)!important;box-shadow:var(--ft-elevation)}
    :host([data-ft-card-shadow=off]) :is(.panel,.summary,.card,.hero,.metric,.ft-card-frame,.ft-month-selection,.tpl-group,.ft22-position,.category-owner,.owner,.ftir-group,.plan-position,.plan-actual-item,.ftir-account,.change-card,.help-section){box-shadow:none!important}
    :is(.tpl-group,.ft22-position,.category-owner,.owner,.ftir-group,.plan-position,.change-card,.plan-actual-item,.ftir-account,.help-section){border-radius:var(--ft-inset-radius)!important;border-color:var(--ft-divider)!important}
    main.wrap{box-sizing:border-box;min-width:0;width:100%;max-width:1180px!important;margin-inline:auto!important;padding-inline:clamp(8px,2.4vw,16px)!important;font-size:14px;line-height:1.4}
    main.wrap>.panel:not(.ft-design,.ft-card-frame){padding:12px;border-radius:var(--ft-radius);margin-block:0 14px}
    :is(.panel,.hero,.summary,.card,.ft-design,.help-section,${dialogs}) h2{line-height:1.25;font-size:17px;font-weight:700;overflow-wrap:anywhere}
    main.wrap :is(h3,.panel h3){line-height:1.3;font-size:15px;overflow-wrap:anywhere}
    main.wrap :is(.ft-card-frame>legend,.ft-debit-diagnostics-toggle strong,.panel .eyebrow){font-weight:var(--ft-weight);line-height:1.4;overflow-wrap:anywhere}
    :is(.ft-change-amount,.ft22-amount-line,.ft-owner-total,.owner-totals strong,.ftir-money,.amount,.num,.metric strong,.compare strong,.ft-trend-amount,.plan-actual-amount,.closing-summary-grid strong,.ft-by-account-total){font-variant-numeric:tabular-nums;text-align:right}
    :is(.metric,.closing-summary-grid>div,.ft-owner-total){min-width:0;overflow-wrap:anywhere}
    :is(.metric,.closing-summary-grid>div)>strong{display:block;text-align:right}
    :is(${dialogs}){box-sizing:border-box;border:1px solid var(--ft-divider)!important;border-radius:var(--ft-radius)!important;box-shadow:0 14px 48px rgb(3 12 23 / 32%);background-image:none!important}
    .help-head,.ft-search-head,.ft-context-head,.account-dialog-head,.ftir-dialog-head,.month-dialog-head{border-bottom:1px solid var(--ft-divider)}
    :is(.help-dialog,.ft-search-dialog,.ft-context-dialog,.account-dialog,.month-dialog,.draft-dialog) h2{font-size:17px;margin:0}
    :is(.help-meter span,.sim-track i.good,.barfill:not(.out)){background:var(--ft-sem-good)}
    :is(.help-meter.over span,.sim-track i.bad,.barfill.out){background:var(--ft-sem-bad)}
    .help-months .on{background:var(--ft-card3-accent);color:var(--ft-card3-on-accent)}
    :is(input:not([type=hidden],[type=checkbox],[type=radio],[type=range]),textarea,select){box-sizing:border-box;max-width:100%;min-width:0;border-color:var(--ft-divider)!important;background-color:var(--ft-card)!important;color:var(--ft-card-text)!important;caret-color:var(--ft-card-accent);color-scheme:var(--ft-card-scheme);border-radius:var(--ft-inset-radius)}
    :is(.match-inline-form,.draft-dialog,.proposal-afterwork-dialog,#template-form) input:not([type=checkbox],[type=radio],[type=hidden],[type=range]){
      width:100%;min-height:40px;padding:8px 10px;border:1px solid var(--ft-divider);font:inherit}
    :host input:is([type=radio],[type=checkbox]){accent-color:var(--ft-sem-accent)!important}
    .wrap .ft-trend-selection .month-chip input:focus-visible+span,.wrap .ft-month-selection input:focus-visible+span{outline:2px solid var(--ft-sem-accent);outline-offset:1px}
    .wrap .ft22-position .ft22-position-sums small:not(.ft22-over,.ft22-income-positive){color:var(--ft-group-muted)}
    .wrap :is(.match-inline-form,.draft-dialog,.account-dialog,.ft-interest) label{line-height:1.35}
    ::placeholder{color:var(--ft-card-muted);opacity:1}
    :is(button,input,textarea,select,summary,[tabindex]):focus-visible{outline:var(--ft-focus-width) solid var(--ft-sem-accent)!important;outline-offset:2px}
    :is(.ft-inline-subnav,.help-nav,.nav)>button.active,:is(.ft-inline-subnav,.help-nav,.nav)>button:is([aria-selected=true],[aria-current=page]),button[data-view].active,button[data-tab][aria-selected=true]{
      background:var(--ft-subheader-accent)!important;color:var(--ft-subheader-on-accent)!important;border-color:transparent!important;box-shadow:var(--ft-raised)!important;font-weight:700!important}
    :host button:is(.primary,.match-submit,.closing-confirm,#quick-save,#design-save):enabled,
    .wrap :is(.filters button.selected,.filters button.active,.quick-tabs button.active,.ft-month-option.is-current,.picker-item.selected,.match-option.selected,.account-picker-row.selected,.proposal-status-button.active,.month-grid-standard button[aria-selected=true],button[data-month-choice].selected,button[aria-pressed=true]:not([data-profile],[data-trend-series])),
    .wrap :is(.ft-month-selection,.quick-month-grid) :is(.month-chip,.quick-month-chip) input:checked+span{
      background:var(--ft-card-accent)!important;color:var(--ft-card-on-accent)!important;border-color:transparent!important;box-shadow:var(--ft-raised)!important;font-weight:700}
    .wrap :is(.ft-month-selection,.quick-month-grid) :is(.month-chip,.quick-month-chip) input:not(:checked)+span{background:var(--ft-button)!important;color:var(--ft-button-text)!important;border-color:var(--ft-divider)!important}
    .wrap :is(.picker-item.selected,.account-picker-row.selected,.match-option.selected) :is(span,small,strong){color:inherit!important}
    button:not(:disabled):not(:is(${groupButtons},${navigation},.ft22-title-button,[data-trend-series],[data-profile])){background-image:var(--ft-gloss);box-shadow:var(--ft-raised)}
    button:disabled{opacity:var(--ft-disabled-opacity);cursor:default;border-style:var(--ft-disabled-border)!important}
    .wrap .ft-change-tile .change-pencil.ft-trash{border-color:var(--ft-button-bad)!important}
    .wrap .ft-change-tile .ft-change-cell small{color:var(--secondary-text-color);opacity:1}
    .wrap .ft-debit-finding[open]>summary{color:var(--ft-group-accent)!important}
    .wrap .ft-debit-finding>summary::after,.wrap .ft-debit-diagnostics-toggle::after{margin-top:-3px}
    .wrap .ft-debit-finding>summary{gap:4px}
    :is(.ft-quick-advanced,.help-section)>summary{display:flex;align-items:center;justify-content:space-between;line-height:1.4;overflow-wrap:anywhere;gap:6px}
    .wrap .change-type-toggle strong{color:var(--ft-group-text)!important}
    .wrap .change-type-toggle small{color:var(--ft-group-muted)!important}
    .wrap .ft22-expand-indicator{color:var(--ft-group-text)}
    .wrap #header-booking-search.ft-header-search{border:1px solid var(--ft-divider)!important}
    .wrap .ft22-quick-modal>.top{margin:0 0 12px!important}
    .ft22-quick-modal #quick-book{scroll-padding-bottom:10px}
    .wrap .ft22-quick-modal .ft22-quick-footer{box-shadow:0 -4px 8px var(--ft-card)}
    .wrap .ft22-quick-modal .ft-quick-advanced summary::after{margin:0 4px 3px}
    .wrap .ft-trend-chart .ft-trend-legend button[data-trend-series][aria-pressed=false]{border-style:dashed!important}
    .wrap .ft-trend-chart .ft-trend-legend button[data-trend-series][aria-pressed=false] .ft-trend-dot{border-width:1.5px}
    .wrap .ft-trend-chart .ft-trend-legend button[data-trend-series]{color:var(--ft-card-text)!important;background-color:var(--ft-card)!important}
    .wrap .cards .panel>strong,.wrap .hero>strong{display:block;text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
    .wrap .ft-debit-diagnostics-content [role=alert],.wrap>.panel[role=alert]{color:var(--ft-card-bad)!important}
    :is(.help-dialog,.ft-context-dialog,.ft-search-dialog) :is(.help-head,.ft-context-head,.ft-search-head) small{color:var(--ft-subheader-muted);opacity:1}
    .wrap .ft22-quick-modal :is(.account-trigger,.quick-tabs button) small{color:var(--ft-button-muted)}
    @media(max-height:500px){
      .wrap .ft22-quick-modal .ft22-quick-footer{position:static;grid-template-columns:minmax(0,1fr);gap:7px}
      .wrap .ft22-quick-modal #quick-book{scroll-padding-bottom:10px}
      .wrap .ft22-quick-modal{inset-block:6px!important;padding-block:10px!important;max-height:calc(100dvh - 12px)!important}
    }
    :is(.controls,.actions,.ftir-actions,.ft-trend-actions)>button:not(.ft-pencil,.ft-trash){overflow-wrap:anywhere}
    :is(.actions,.ftir-actions,.form-actions,.ft-design-actions)>button:not(.ft-pencil,.ft-trash){min-height:40px;line-height:1.3;border-radius:var(--ft-inset-radius)}
    @media(prefers-reduced-motion:reduce){:host *, :host *::before,:host *::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}}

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
    /* The lower border follows the same inset radius as the template groups. */
    .wrap :is(.category-tree .category-owner,.tpl-categories>.tpl-group,.ft-interest .ftir-owner-list>.ftir-owner-group,.ftir-group,.finish-details,.sim-account,.ft-debit-finding,.change-type-group,.findings-owner,.owner:has(>.owner-toggle),.plan-unmapped,.ft-owner-group:has(.ft-owner-toggle)){
      border:0!important;box-shadow:none!important;background:transparent!important;color:inherit!important;
      margin-block:0!important;min-width:0;
    }
    .wrap .ft-debit-finding>.ft-debit-finding-body{border-top:0}
    .wrap .ft-dev-filters{gap:0}
    .wrap .ft-dev-filter+.ft-dev-filter{border-top:0;padding-top:0}
    .wrap .proposal-register-panel .position-table tr.plan-position-group>td{padding:0!important;border:0!important}
    .wrap .tpl-categories{row-gap:0!important}
    :host .wrap :is(${curvedHeads}):is(button[aria-expanded],button,summary){
      box-sizing:border-box!important;min-width:0;min-height:36px!important;height:auto!important;
      padding:5px 6px!important;margin:0!important;line-height:1.3!important;font-size:13px!important;
      border:0!important;border-bottom:1px solid var(--ft-divider,var(--divider-color,#607484))!important;
      border-radius:0 0 var(--ft-inset-radius,10px) var(--ft-inset-radius,10px)!important;
      background:transparent!important;color:inherit!important;box-shadow:none!important;overflow-wrap:anywhere;
    }
    :host .wrap :is(${curvedHeads}) :is(.ft-list-group-symbol,.tpl-group-symbol,.owner-symbol,.ft-owner-symbol,.change-type-symbol,.proposal-status-symbol){
      border:0!important;box-shadow:none!important;background:transparent!important;
      width:22px!important;height:22px!important;flex-basis:22px!important;
    }
    :host .wrap :is(${curvedHeads}):is(button[aria-expanded="true"],details[open]>summary){border-bottom:0!important}
    :host .wrap :is(${curvedHeads}):focus-visible{outline:2px solid currentColor!important;outline-offset:-2px}
    /* Rows do not represent separate card surfaces. */
    :is(.tpl-item,.ft22-line,.cat-row,.compact-account,.ftir-line,.plan-actual-link){background:transparent!important;color:inherit;}
    .position-table .plan-position-group>td{background:transparent!important;border-top:0!important;border-bottom:0!important;}
    .wrap > section.panel:has(> .owner){box-shadow:none}
    .wrap > section.panel:has(> .owner) > h2{background:var(--ft-card);color:var(--ft-card-text);padding:10px 12px;border-radius:10px;}

    /* Shared framed subheader. Navigation directly follows the header in three views. */
    .wrap > :is(.sticky-header-group,.finance-head,.head):has(+ .ft-inline-subnav:not([hidden])){border:1px solid var(--divider-color,#607484)!important;border-bottom:0!important;border-radius:14px 14px 0 0!important;margin:0!important;box-shadow:none!important;}
    .wrap > .sticky-header-group:has(+ .ft-inline-subnav:not([hidden])) > .ft-page-head{border:0!important;border-radius:13px 13px 0 0!important;margin:0!important;padding:12px!important;box-shadow:none!important;}
    .wrap > .sticky-header-group:has(> .ft-page-head[data-ft-motif=design]){border:1px solid var(--divider-color)!important;border-radius:var(--ft-radius)!important;margin:0 0 14px!important;overflow:hidden}
    .wrap > .sticky-header-group > .ft-page-head[data-ft-motif=design]{border:0!important;border-radius:inherit!important;margin:0!important;padding:12px!important}
    .wrap > :is(.finance-head,.head):has(+ .ft-inline-subnav:not([hidden])){padding:12px!important;}
    .wrap > :is(.sticky-header-group,.finance-head,.head) + .ft-inline-subnav:not([hidden]){box-sizing:border-box;background:var(--ft-subheader,#253747)!important;color:var(--ft-subheader-text,#fff);border:1px solid var(--divider-color,#607484)!important;border-top:0!important;border-radius:0 0 14px 14px!important;margin:0 0 14px!important;padding:0 12px 12px!important;}
    .wrap > .header:has(> .ft-inline-subnav){box-sizing:border-box;border:1px solid var(--divider-color,#607484)!important;border-radius:14px!important;padding:12px!important;margin:0 0 14px!important;box-shadow:none!important;}
    .wrap > .header > .ft-inline-subnav{margin:0!important;padding:8px 0 0!important;border-top:1px solid var(--divider-color,#607484)!important;border-bottom:0!important;}
    .wrap > .header > .ft-inline-subnav{background:transparent!important;background-image:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
    :host([data-ft-button-shadow=off]) :is(.wrap,.bar,.help-dialog,.ft-search-dialog,.ft-context-dialog) :is(button,#ft-shadow-priority),
    :host([data-ft-button-shadow=off]) .wrap .ft-design .ft-profile-grid button[data-profile]{box-shadow:none!important}
  `;
  // The month controls keep the panel's own selection and validation rules.
  window.FTMonthDialog={
    open(overlay,trigger){
      const items=()=>[...overlay.querySelectorAll('button:not(:disabled)')].filter(el=>el.offsetWidth);
      const close=()=>{overlay.hidden=true;trigger?.focus({preventScroll:true});};
      overlay.onkeydown=e=>{
        if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
        if(e.key!=='Tab')return;
        const buttons=items(),first=buttons[0],last=buttons.at(-1);
        if(first&&e.target===(e.shiftKey?first:last)){e.preventDefault();(e.shiftKey?last:first).focus();}
      };
      overlay.querySelectorAll('[data-ft-close],[data-month-close]').forEach(item=>item.onclick=close);
      const selected=overlay.querySelector('[aria-selected=true]:enabled,[data-month-choice].selected:enabled');
      (selected||items()[0])?.focus({preventScroll:true});
    }
  };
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
    .ft-inline-subnav:not([hidden]){grid-auto-rows:1fr}
    .ft-inline-subnav:not([hidden])>button{padding-inline:5px!important;font-weight:var(--ft-weight);hyphens:auto}
    .wrap .ft-page-head .controls,.wrap .ft-page-head .month-controls{margin-block:0!important}
    .wrap>:is(.ft-page-head,.head,.header,.sticky-header-group){border-start-start-radius:var(--ft-radius)!important;border-start-end-radius:var(--ft-radius)!important}
    .wrap>.ft-inline-subnav:not([hidden]){border-end-start-radius:var(--ft-radius)!important;border-end-end-radius:var(--ft-radius)!important}
    @media(min-width:760px){
      .wrap .ft-inline-subnav:not(.ft-nav-three,[hidden]){grid-template-columns:repeat(var(--ft-nav-count,4),minmax(0,1fr))!important}
      .wrap .ft-inline-subnav.ft-nav-odd:not([hidden]){grid-template-columns:repeat(var(--ft-nav-count,3),minmax(0,1fr))!important}
      .wrap .ft-inline-subnav.ft-nav-odd:not([hidden])>button:last-child{grid-column:auto}
    }
    @media(max-width:359px){
      .wrap .ft-page-head #month-open.ft-month-trigger{gap:2px!important;justify-content:center;line-height:1.2;white-space:normal!important}
      .wrap .ft-page-head #month-open.ft-month-trigger>span[aria-hidden]{display:none}
      .wrap :is(.header,.ft-page-head) :is(#month-grid-open,.month-trigger){line-height:1.2;white-space:normal!important}
    }
    @media(orientation:landscape) and (max-height:500px){
      .wrap .ft-inline-subnav:not([hidden])>button{min-height:36px!important;padding-block:5px!important}
      .wrap .ft-page-head .sub,.wrap .header .sub{display:none}
    }
    :is(.ft-month-overlay,.month-overlay):not([hidden]){position:fixed!important;inset:0;display:grid!important;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);place-items:center;z-index:99999!important;padding:10px!important}
    :is(.ft-month-dialog,.month-dialog){box-sizing:border-box!important;display:flex!important;flex-direction:column;justify-content:flex-start;gap:12px!important;margin:0!important;padding:14px!important;width:min(420px,100%)!important;max-height:calc(100dvh - 24px)!important;overflow:auto!important;overscroll-behavior:contain}
    :is(.ft-month-dialog,.month-dialog)>*{flex:none!important;margin:0!important}
    :is(.ft-month-overlay,.month-overlay):not([hidden]) :is(.ft-month-dialog,.month-dialog){max-width:100%;min-width:0}
    :is(.ft-month-dialog,.month-dialog) .ft-harmonized-actions:last-child>button{margin:0;min-height:40px;padding-block:6px}
    :is(.ft-month-dialog,.month-dialog) :is(.month-grid-standard,.month-grid){display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
    :is(.ft-month-dialog,.month-dialog) :is(.month-grid-standard,.month-grid) button{width:100%;min-width:0!important;min-height:40px!important;padding:6px 4px!important;line-height:1.2;font-size:13px;border-radius:var(--ft-inset-radius)}
    :is(.ft-month-dialog,.month-dialog) :is(.ft-month-top,.month-dialog-head){display:flex;align-items:center;justify-content:space-between;font-size:16px;background:var(--ft-card)!important;color:var(--ft-card-text)!important;border-bottom:1px solid var(--ft-divider);padding-bottom:8px}
    :is(.ft-month-top,.month-dialog-head)>button{min-width:38px!important;width:38px!important;padding:0!important;height:38px!important;min-height:38px!important}
    :is(.ft-month-dialog,.month-dialog) :is(.ft-harmonized-actions,.month-year-nav){display:flex;justify-content:space-between;align-items:center;gap:8px;min-width:0}
    :is(.ft-month-dialog,.month-dialog) .ft-harmonized-actions:last-child{justify-content:flex-end}
    :is(.ft-month-dialog,.month-dialog) :is([data-ft-year],[data-year-next],[data-year-prev]){width:70px!important;max-width:70px!important;min-width:58px!important;height:40px;font-size:20px;line-height:1;padding:4px!important}
    :is(.ft-month-dialog,.month-dialog) :is([data-ft-month],[data-month-choice]):disabled{opacity:.55}
    @media(min-width:520px) and (max-height:520px){
      :is(.ft-month-dialog,.month-dialog){width:min(540px,100%)!important;gap:8px!important;padding:10px 14px!important}
      :is(.ft-month-dialog,.month-dialog) :is(.month-grid-standard,.month-grid){grid-template-columns:repeat(6,minmax(0,1fr))!important}
      :is(.ft-month-dialog,.month-dialog) :is(.ft-month-top,.month-dialog-head){padding-bottom:5px}
    }
    /* One responsive five-control month bar across the main views. */
    :is(.ft-page-head,.header) :is(.controls,.month-controls,.months):not([hidden]):has([data-context-search],#header-booking-search){display:flex!important;flex-wrap:nowrap!important;width:100%!important;max-width:440px!important;margin-left:auto!important;gap:6px!important}
    :is(.ft-page-head,.header) :is([data-context-search],[data-month-prev],[data-month-next]){box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 40px!important;width:40px!important;min-width:40px!important;max-width:40px!important;height:40px!important;min-height:40px!important;max-height:40px!important;padding:0!important;border-radius:10px!important}
    :is(.ft-page-head,.header) :is(.controls,.month-controls,.months):has([data-context-search],#header-booking-search) :is(.ft-month-picker,#month-grid-open,.month-trigger){flex:1 1 0!important;min-width:0!important;max-width:none!important}
    :is(.ft-page-head,.header) .ft-month-picker .ft-month-trigger{width:100%!important;min-width:0!important;gap:4px}
    :is(.ft-page-head,.header) :is(.ft-month-trigger,#month-grid-open,.month-trigger){display:flex;align-items:center;justify-content:center;gap:6px;line-height:1.15;white-space:normal!important;overflow-wrap:anywhere}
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
    @media(max-width:455px){
      .ft-inline-subnav.ft-nav-three:not([hidden]){grid-template-columns:repeat(2,minmax(0,1fr))!important}
      .ft-inline-subnav.ft-nav-three:not([hidden])>button:last-child{grid-column:1/-1}
    }
  `;
  // Shared disclosure geometry; scoped to the existing Finance Tracker groups.
  window.FTDisclosureStyles = `
    :is(.change-workspace .change-type-toggle,.position-table .ft-list-group-toggle,.tpl-group-head,[data-dev-filter]){box-sizing:border-box!important;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;width:100%!important;max-width:100%!important;min-width:0!important;min-height:44px!important;margin:0!important;padding:10px 12px!important;border:1px solid var(--divider-color,#607484)!important;border-radius:10px!important;background:var(--ft-group,var(--secondary-background-color,#314858))!important;color:var(--ft-group-text,var(--primary-text-color,#fff))!important;text-align:left!important;line-height:1.35!important;font-size:13px!important;font-weight:600!important}
    :is(.change-workspace .change-type-toggle,.position-table .ft-list-group-toggle,.tpl-group-head,[data-dev-filter])>span:first-child{min-width:0;white-space:normal!important;overflow-wrap:anywhere;overflow:visible!important;text-overflow:clip!important}
    .change-workspace .change-type-toggle>span:first-child{display:flex;flex-wrap:wrap;gap:3px 8px;align-items:baseline}
    :is(.change-workspace .change-type-toggle,.position-table .ft-list-group-toggle,.tpl-group-head,[data-dev-filter]) :is(.change-type-symbol,.ft-list-group-symbol,.tpl-group-symbol){box-sizing:border-box;display:inline-grid!important;place-items:center!important;flex:0 0 26px!important;width:26px;height:26px;border:1px solid var(--divider-color,#607484);border-radius:7px;margin:0!important;color:inherit!important}
    .change-workspace .change-type-group{border:0!important;margin:12px 0 0!important;min-width:0}
    .change-workspace .change-type-list{box-sizing:border-box;width:100%;margin:0;padding:10px 0 0!important;gap:8px!important}
    .change-workspace .change-type-list[hidden]{display:none!important}
    .position-table-wrap,.position-table{width:100%;max-width:100%;min-width:0}
    .position-table tr.ft-plan-group-item[data-plan-position-id]>td:first-child{padding-left:12px}
    .position-table tr.ft-plan-group-item[data-plan-position-id]>td:last-child{padding-right:12px}
    @media(max-width:600px){.position-table tr.ft-plan-group-item[data-plan-position-id]:not([hidden]){padding:10px 12px!important}.position-table .ft-plan-group-item[data-plan-position-id]>td{padding:0!important}}
  `;
  window.FTButtonStyles = `
/* HA2.0: action controls are gently raised; navigation is flat. */
button:not(:disabled):not([aria-disabled="true"]):not(:is(.ft22-position-head,.ft-owner-toggle,.owner-toggle,.change-type-toggle,.proposal-status-toggle,.ft-list-group-toggle,.tpl-group-head,.ft-by-account-owner-toggle,.ft-by-account-bank-toggle)) {
  background-image:linear-gradient(to bottom,rgba(255,255,255,.075),transparent 48%,rgba(0,0,0,.055));
  box-shadow:var(--ft-raised);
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
  background-image:none!important;box-shadow:var(--ft-raised)!important;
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
.change-card.ft-change-tile .change-void{color:var(--ft-button-bad,#fca5a5)!important;border:1px solid var(--ft-button-bad)!important}
.chronicle-transfer{color:var(--ft-sem-transfer)}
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
  { // Shared dialog implementation for this frontend version.
    const openDialog=({title='Finance Tracker',message='',kind='confirm',value='',confirmText, cancelText='Abbrechen', options=[], finding=null})=>new Promise(resolve=>{
      const dlg=document.createElement('dialog');
      dlg.setAttribute('aria-label',title);
      dlg.className='ftd-modal';
      const root=document.activeElement;
      const owner=root?.matches?.('[data-ft-profile]')?root:root?.querySelector?.('[data-ft-profile]');
      window.FTDesign.paint(dlg,owner?._preferences||window.FTDesign.current);
      dlg.innerHTML=`<style>
        dialog.ftd-modal{box-sizing:border-box;border:0;padding:0;background:transparent;color:var(--ft-card-text);width:min(94vw,520px);max-width:94vw;max-height:92dvh;font:14px/1.45 var(--ft-font);color-scheme:var(--ft-card-scheme);border-radius:var(--ft-radius)}
        dialog.ftd-modal::backdrop{background:rgb(3 12 23 / 62%)}
        .ftd-modal *{box-sizing:border-box}
        .ftd-modal .ftd{display:flex;flex-direction:column;max-height:92dvh;background:var(--ft-card);border:1px solid var(--ft-divider);border-radius:var(--ft-radius);overflow:hidden}
        .ftd-modal .ftd-head{position:relative;padding-right:60px!important;min-height:58px;box-sizing:border-box;padding:12px 16px;border-bottom:1px solid var(--ft-divider);background:var(--ft-subheader);color:var(--ft-subheader-text);overflow-wrap:anywhere}
        .ftd-modal .ftd-close{position:absolute;right:12px;top:10px;width:38px;min-width:38px;height:38px;min-height:38px;padding:0;display:grid;place-items:center;font-size:21px;border-radius:10px}
        .ftd-modal .ftd-kicker{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--ft-subheader-accent);font-weight:700}
        .ftd-modal .ftd-title{margin-top:3px;font-size:17px;font-weight:700}
        .ftd-modal .ftd-body{min-height:0;overflow:auto;overscroll-behavior:contain;padding:14px 16px;white-space:pre-wrap;overflow-wrap:anywhere}
        .ftd-modal .ftd-facts{margin:0;display:grid;gap:0;line-height:1.4;font-size:13px}
        .ftd-modal .ftd-facts>div{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:10px;padding-block:7px;border-bottom:1px solid var(--ft-divider)}
        .ftd-modal .ftd-facts dt{color:var(--ft-card-muted)}
        .ftd-modal .ftd-facts dd{margin:0;text-align:right;font-weight:var(--ft-weight);font-variant-numeric:tabular-nums}
        .ftd-modal .ftd-facts .is-warning{color:var(--ft-card-warn)}
        .ftd-modal .ftd-facts .is-error{color:var(--ft-card-bad)}
        .ftd-modal .ftd-guidance{margin:12px 0 8px;padding:10px 12px;background:var(--ft-card2);color:var(--ft-card2-text);border-radius:var(--ft-inset-radius);font-size:13px}
        .ftd-modal .ftd-guidance strong{display:block;color:var(--ft-card2-accent);margin-bottom:4px}
        .ftd-modal details summary{cursor:pointer;padding:7px 0;color:var(--ft-card-accent);font-weight:var(--ft-weight);font-size:13px}
        .ftd-modal .ftd-choices{display:grid;gap:6px;max-height:min(50dvh,430px);overflow:auto;overscroll-behavior:contain;padding:3px}
        .ftd-modal .ftd-choices button{text-align:left;overflow-wrap:anywhere;white-space:normal}
        .ftd-modal .ftd-input{width:100%;margin-top:10px;padding:10px 12px;border-radius:var(--ft-inset-radius);border:1px solid var(--ft-divider);background:var(--ft-card2);color:var(--ft-card2-text);font:inherit}
        .ftd-modal input[type=search]{margin:0 0 8px;position:sticky;top:0;z-index:1}
        .ftd-modal input::placeholder{color:var(--ft-card2-muted);opacity:1}
        .ftd-modal .ftd-actions{display:flex;justify-content:flex-end;gap:8px;padding:0 16px 14px;flex-wrap:wrap}
        .ftd-modal button{font:inherit;min-height:40px;padding:8px 12px;border-radius:var(--ft-inset-radius);border:1px solid var(--ft-divider);background:var(--ft-gloss) var(--ft-button);box-shadow:var(--ft-raised);color:var(--ft-button-text);cursor:pointer}
        .ftd-modal[data-ft-button-shadow=off] button{box-shadow:none!important}
        .ftd-modal button:is(.primary,[aria-pressed=true]){background:var(--ft-card-accent);color:var(--ft-card-on-accent);font-weight:700;border-color:transparent}
        .ftd-modal :is(input,button):focus-visible{outline:2px solid var(--ft-card-accent);outline-offset:1px}
        @media(max-height:460px){.ftd-modal .ftd-head{position:relative;padding-right:60px!important;min-height:58px;box-sizing:border-box;padding:6px 12px}.ftd-modal .ftd-kicker{display:none}.ftd-modal .ftd-body{padding:8px 12px}.ftd-modal .ftd-actions{padding:0 12px 8px}.ftd-modal .ftd-choices{max-height:none;overflow:visible}}
</style><section class="ftd"><header class="ftd-head"><div class="ftd-kicker">Finance Tracker</div><div class="ftd-title"></div><button type="button" class="ftd-close" aria-label="Schließen">×</button></header><div class="ftd-body"><div class="ftd-message"></div></div><div class="ftd-actions"></div></section>`;
      dlg.querySelector('.ftd-title').textContent=title;
      dlg.querySelector('.ftd-message').textContent=message;
      const body=dlg.querySelector('.ftd-body'),actions=dlg.querySelector('.ftd-actions');
      if(finding){
        // All field values, including descriptions and foreign keys, remain plain text.
        const add=(parent,tag,text)=>{
          const node=document.createElement(tag);if(text!=null)node.textContent=String(text);parent.append(node);return node;
        };
        const facts=(parent,items)=>{
          const list=add(parent,'dl');list.className='ftd-facts';
          for(const [label,value,tone] of items){
            const row=add(list,'div');add(row,'dt',label);const field=add(row,'dd',value);
            if(tone)field.className=tone==='error'?'is-error':'is-warning';
          }
        };
        facts(body,finding.rows);
        const box=add(body,'div');box.className='ftd-guidance';add(box,'strong',finding.path);add(box,'span',finding.advice);
        const meta=add(body,'details');add(meta,'summary','Technische Details');facts(meta,finding.refs);
        meta.ontoggle=()=>{if(meta.open)meta.scrollIntoView({block:'nearest'});};
      }
      let input=null;
      if(kind==='prompt'){input=document.createElement('input');input.className='ftd-input';input.value=value??'';input.autocomplete='off';body.appendChild(input);}
      const finish=result=>{if(dlg.open)dlg.close();dlg.remove();resolve(result);};
      dlg.querySelector('.ftd-close').onclick=()=>finish(kind==='prompt'||kind==='choose'?null:kind==='alert'?true:false);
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
        queueMicrotask(()=>(body.querySelector('input[type=search]')||list.querySelector('[aria-pressed=true]')||list.firstElementChild||cancel).focus());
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
  const buildVersion='4.5.2';
  const servedVersion='__FT_MANIFEST_VERSION__';
  const assetVersion=buildVersion.replace(/[.-]/g,'_');
  const resourceUrl=resourcePath+'?v='+assetVersion;
  const initialDashboard={"title":"Finanzen","views":[{"title":"Monatsübersicht","path":"monatsuebersicht","icon":"mdi:wallet","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"ledger","dashboard_path":"dashboard-finanzen"}]},{"title":"Finanzplanung","path":"finanzplanung","icon":"mdi:chart-line","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"planning","dashboard_path":"dashboard-finanzen"}]},{"title":"Auswertungen","path":"auswertungen","icon":"mdi:chart-areaspline","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"analysis","dashboard_path":"dashboard-finanzen"}]},{"title":"Stammdaten","path":"stammdaten","icon":"mdi:database","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"master","dashboard_path":"dashboard-finanzen"}]},{"title":"Abschluss","path":"abschluss","icon":"mdi:clipboard-check-outline","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"closing","dashboard_path":"dashboard-finanzen"}]},{"title":"Design","path":"design","icon":"mdi:palette-outline","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"design","dashboard_path":"dashboard-finanzen"}]}]};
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
      const expected=created=>created?initialDashboard.views:initialDashboard.views.filter(view=>['auswertungen','design'].includes(view.path));
      const missingViews=(config,wanted)=>{
        if(!config||!Array.isArray(config.views))throw Error('Dashboard-Konfiguration nicht verfügbar.');
        const missing=[];
        for(const template of wanted){
          const found=config.views.filter(view=>view.path===template.path);
          const cardView=template.cards[0].view;
          if(found.length>1||(found.length===1&&!(found[0].cards||[]).some(card=>card.type==='custom:finance-tracker-card'&&card.view===cardView)))throw Error('Der Dashboard-Pfad „'+template.path+'“ wird bereits verwendet.');
          if(found.length===0)missing.push(template);
        }
        return missing;
      };
      const readConfig=()=>ws({type:'lovelace/config',url_path:dashboardPath});
      const saveConfig=config=>ws({type:'lovelace/config/save',url_path:dashboardPath,config});
      const reconcile=async(created)=>{
        const wanted=expected(created);
        for(let attempt=0;attempt<3;attempt++){
          const current=await readConfig();
          const missing=missingViews(current,wanted);
          if(!missing.length)return;
          const rootView=cardView=>current.views.find(view=>(view.cards||[]).some(card=>card.type==='custom:finance-tracker-card'&&card.view===cardView));
          const master=rootView('master'),ledger=rootView('ledger');
          // Existing user dashboards are never reconstructed if the Finance Tracker origin cannot be verified.
          if(!created&&(!master&&!ledger))throw Error('Das vorhandene Dashboard konnte nicht eindeutig dem Finance Tracker zugeordnet werden.');
          const additions=missing.map(template=>{
            const view=structuredClone(template);
            // Design is a personal preference for all users of the monthly overview, not an administrative setting.
            const source=template.path==='design'?(ledger||master):template.path==='auswertungen'?(master||ledger):null;
            if(source&&Object.hasOwn(source,'visible'))view.visible=structuredClone(source.visible);
            return view;
          });
          const latest=await readConfig();
          if(JSON.stringify(current)!==JSON.stringify(latest))continue;
          await saveConfig({...current,views:[...current.views,...additions]});
          // HA may normalize or delay the stored config; only report success after reading it back.
          if(!missingViews(await readConfig(),wanted).length)return;
        }
        throw Error('Die Dashboard-Ansichten konnten nicht vollständig bestätigt werden (gleichzeitige Änderung oder unvollständiges Speichern). Bitte Dashboard einrichten erneut ausführen.');
      };
      if(exists){
        if(setup.createdPending){
          // Recover a failed first save only for a dashboard created by this setup session.
          let config;
          try{config=await readConfig();}catch(error){if(error?.code!=='config_not_found')throw error;config=null;}
          if(config==null||(Array.isArray(config.views)&&config.views.length===0))await saveConfig(structuredClone(initialDashboard));
          else if(!Array.isArray(config.views)||!config.views.some(view=>(view.cards||[]).some(card=>card.type==='custom:finance-tracker-card')))throw Error('Das neu angelegte Dashboard wurde zwischenzeitlich anderweitig konfiguriert.');
          await reconcile(true);
          setup.createdPending=false;
          return 'created';
        }
        await reconcile(false);
        return 'existing';
      }
      await ws({type:'lovelace/dashboards/create',url_path:dashboardPath,title:'Finanzen',icon:'mdi:cash-multiple',show_in_sidebar:true,require_admin:true});
      setup.createdPending=true;
      // A newly created dashboard alone receives the complete initial configuration.
      await saveConfig(structuredClone(initialDashboard));
      // Verify all six views; safely repair a partial first save rather than accepting a missing Design tab.
      await reconcile(true);
      setup.createdPending=false;
      return 'created';
    };
    if(navigator.locks?.request)return navigator.locks.request('finance-tracker-dashboard-setup',run);
    return run();
  }
  const tag = 'finance-tracker-unified-panel-v452';
  if (customElements.get(tag)) return;
  class Unified extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({mode:'open'});
      this.active='ledger'; this.analysisSubview='development'; this.planningSubview='planning'; this.ledgerSubview='overview'; this.masterSubview='accounts'; this.ready=false; this.started=false;
      this.error=''; this._hass=null;
      this._historyKey=Math.random().toString(36).slice(2);
      this._origins=new WeakMap();
      this._pop=e=>this._restoreNavigation(e.state?.ftNavigation);
      this._keys=e=>this._overlayKeys(e);
      this._layers=new MutationObserver(()=>this._syncOverlays());
      this.shadowRoot.addEventListener('click',event=>{
        const trigger=event.composedPath().find(el=>el?.matches?.('button'));
        if(!trigger)return;
        if(!trigger.matches('#help-open')||!this.dashboardMode)this._trigger=trigger;
        if(this.active==='closing'&&trigger.dataset.view)this._remember('closing',trigger.dataset.view);
      },true);
      this._designInitialized=false;
    }
    connectedCallback() {
      if(!this._designInitialized){window.FTDesign.apply(this,designDefaults);this._designInitialized=true;}
      this.renderShell();
      this._layers.observe(this.shadowRoot,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
      window.addEventListener('popstate',this._pop);
      document.addEventListener('keydown',this._keys,true);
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
        // A reused sidebar instance needs the same favorite restoration as a fresh start.
        const favorite=!this.dashboardMode?this._favorite():null;
        if(favorite){this._applyFavorite(favorite);this.selectTab(favorite.view,{native:true});}
        else this.renderSubnav();
      }
      this._maybeProvisionDashboard();
      if(this._hass && !this.started)this.load();
    }
    disconnectedCallback(){
      document.removeEventListener('scroll',this._scrollListener,true);
      this._layers.disconnect();this._trigger=null;this._watcher?.destroy();this._watcher=null;this._overlay=null;
      window.removeEventListener('popstate',this._pop);
      document.removeEventListener('keydown',this._keys,true);
      this._dialogObserver?.disconnect();
      this._headerObserver?.disconnect();
      this._closeSearch?.();
      for(const observer of this._subnavObservers?.values()||[])observer.disconnect();
      this._subnavObservers?.clear();
      for(const observer of this._legendObservers?.values()||[])observer.disconnect();
      this._legendObservers?.clear();
      this._legendRoots?.clear();
      if(this._legendFallback){window.removeEventListener('resize',this._legendFallback);this._legendFallback=null;}
    }
    // Only track user navigation inside this instance. Never store account IDs,
    // draft contents or balances in the browser's session history.
    _section(view=this.active){
      return view==='closing'?this.shadowRoot.querySelector('#closing > *')?.view:this[view+'Subview'];
    }
    _remember(view,sub){
      if(this._restoring||!this.ready||!this.isConnected)return;
      const before=this._section();
      if(view===this.active&&sub===before)return;
      const owner=this._historyKey;
      const state=(view,sub)=>({...history.state,ftNavigation:{owner,view,sub}});
      try{
        history.replaceState(state(this.active,before),'');
        history.pushState(state(view,sub),'');
      }catch(error){console.warn('Finance Tracker: Verlauf nicht verfügbar',error);}
    }
    _restoreNavigation(entry){
      if(!entry||entry.owner!==this._historyKey||!this.ready||!this.isConnected)return;
      const {view,sub}=entry;
      if(this.dashboardMode&&view!==this.active)return; // HA owns native routes.
      this._restoring=true;
      try{
        this._closeSearch?.();
        this.shadowRoot.querySelector('#help-overlay:not([hidden]) button[data-help-close]')?.click();
        if(view!==this.active)this.selectTab(view,{native:true});
        if(sub&&sub!==this._section()){
          if(view==='closing'&&['accounts','checks','finish'].includes(sub)){
            this.shadowRoot.querySelector('#closing > *')?.shadowRoot.querySelector('[data-view="'+sub+'"]')?.click();
          }else this._chooseSubnav(sub);
        }
      }finally{this._restoring=false;}
    }
    _visiblePanel(){
      return this.shadowRoot.querySelector('#content>section:not([hidden])>*')?.shadowRoot;
    }
    // Use each existing cancel handler, including its rollback and picker cleanup.
    _topOverlay(){
      const root=this.shadowRoot;
      const top=root.querySelector('#ft-booking-search,#ft-context-search,#help-overlay:not([hidden]) .help-dialog');
      if(top)return top;
      const panel=this._visiblePanel();
      if(!panel)return null;
      for(const selector of ['.account-dialog','.match-dialog','.picker-dialog','.ft-month-dialog,.month-dialog','.draft-dialog,.proposal-afterwork-dialog,.ft22-quick-modal']){
        const node=[...panel.querySelectorAll(selector)].reverse().find(el=>!el.closest('[hidden]')&&el.getClientRects().length);
        if(node)return node;
      }
      return null;
    }
    _cancelOverlay(layer){
      const cancel=layer?.querySelector('button:is([data-search-close],[data-close],[data-help-close],[data-simple-close],[data-account-close],[data-propagate-cancel],[data-tpl-close],#picker-close,[data-match-close],[data-ft-close],[data-month-close],[data-annual-draft-close],#cancel-draft,[data-close-add-plan],[data-close-booking-edit],[data-proposal-afterwork-close],.ft22-quick-close)');
      if(!cancel||cancel.disabled)return false;
      cancel.click();
      return true;
    }
    _syncOverlays(){
      const next=this._topOverlay();
      if(this._overlay===next)return;
      this._watcher?.destroy();this._watcher=null;
      const previous=this._overlay;
      this._overlay=next;
      if(previous){
        const origin=this._origins.get(previous);
        if(!previous.isConnected||previous.closest('[hidden]')){
          if(origin?.isConnected&&(!next||next.contains(origin))){
            if(next||!this._visiblePanel()?.activeElement)origin.focus({preventScroll:true});
          }
          else if(!next&&origin?.id)this._visiblePanel()?.getElementById(origin.id)?.focus({preventScroll:true});
          this._origins.delete(previous);
        }
      }
      if(!next)return;
      if(!this._origins.has(next)&&this._trigger&&!next.contains(this._trigger))this._origins.set(next,this._trigger);
      if(typeof window.CloseWatcher==='function'){
        let watcher;
        try{watcher=new window.CloseWatcher();}catch{return;}
        this._watcher=watcher;
        watcher.onclose=()=>{if(next===this._topOverlay())this._cancelOverlay(next);};
      }
    }
    _overlayKeys(event){
      if(!['Escape','Tab'].includes(event.key)||event.defaultPrevented)return;
      if(document.querySelector('dialog[open]')||this._visiblePanel()?.querySelector('dialog[open]'))return;
      const layer=this._topOverlay();
      if(!layer)return;
      if(event.key==='Escape'){
        if(this._cancelOverlay(layer)){event.preventDefault();event.stopPropagation();}
        return;
      }
      const items=[...layer.querySelectorAll('button:enabled,input:enabled:not([type=hidden]),textarea:enabled,select:enabled,summary,[tabindex="0"]')]
        .filter(el=>el.tabIndex>=0&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
      const target=event.composedPath()[0];
      if(items.length&&(!layer.contains(target)||target===(event.shiftKey?items[0]:items.at(-1)))){
        event.preventDefault();event.stopPropagation();
        (event.shiftKey?items.at(-1):items[0]).focus();
      }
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
    _syncPreferences(){
      const ledger=this.shadowRoot?.querySelector('#ledger > *');
      if(!ledger)return;
      ledger._designDraft=null;
      ledger._designNote='';
      if(ledger.tab==='design')ledger.render();
    }
    async _readDesign(){
      const user=this._designUser;
      const revision=this._designRevision=(this._designRevision||0)+1;
      this._designState='loading';
      this._savingDesign=false;
      window.FTDesign.apply(this,designDefaults);
      this._designInitialized=true;
      this._syncPreferences();
      if(!user)return;
      try{
        const saved=await this._hass.callWS({type:'finance_tracker/design',op:'get_profile'});
        if(this._designUser!==user||revision!==this._designRevision)return;
        window.FTDesign.apply(this,saved);
        this._designState='ready';
      }catch(error){
        if(this._designUser!==user||revision!==this._designRevision)return;
        this._designState='error';
        console.warn('Finance Tracker: Design konnte nicht geladen werden',error);
      }
      this._syncPreferences();
      // The SVG series have computed strokes. Only repaint a visible trend chart.
      const planning=this.shadowRoot?.querySelector('#planning > *');
      if(this.active==='analysis'&&this.analysisSubview==='development')planning?.refreshTrendTheme?.();
    }
    async saveDesign({profile,font,card_shadow_intensity,button_shadow_intensity}){
      if(this._savingDesign||this._designState!=='ready'||this._designUser!==this._hass?.user?.id)return;
      const revision=this._designRevision;
      const ledger=this.shadowRoot.querySelector('#ledger > *');
      this._savingDesign=true;
      ledger.updateDesign?.();
      try{
        const result=await this._hass.callWS({type:'finance_tracker/design',op:'save_profile',data:{profile,font,card_shadow:card_shadow_intensity>0,button_shadow:button_shadow_intensity>0,card_shadow_intensity,button_shadow_intensity,shadow_scale:2}});
        if(this._designRevision!==revision)return;
        window.FTDesign.apply(this,result);
        ledger._designDraft=null;
        ledger._designNote='Design gespeichert.';
        this._syncHeader();
      }catch(error){
        if(this._designRevision!==revision)return;
        ledger._designNote='Speichern fehlgeschlagen. Bitte erneut versuchen.';
        console.warn('Finance Tracker: Design konnte nicht gespeichert werden',error);
      }finally{
        if(this._designRevision===revision){this._savingDesign=false;ledger.updateDesign?.();}
      }
    }
    set hass(h) {
      this._hass=h;
      const user=h?.user?.id;
      if(!this.dashboardMode&&user&&this._favoriteUser!==user){this._favoriteUser=user;const favorite=this._favorite();if(favorite){this._applyFavorite(favorite);this.active=favorite.view;}}
      if(this._designUser!==user){this._designUser=user;this._readDesign();}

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
        ['finance-tracker-panel-v452','/api/finance_tracker/ui/ledger.js?v='+assetVersion],
        ['finance-tracker-planning-panel-v452','/api/finance_tracker/ui/planning.js?v='+assetVersion],
        ['finance-tracker-templates-panel-v452','/api/finance_tracker/ui/templates.js?v='+assetVersion],
        ['finance-tracker-closing-panel-v452','/api/finance_tracker/ui/closing.js?v='+assetVersion]
      ];
      try {
        if(!window.FTInterest) await import('/api/finance_tracker/ui/interest.js?v='+assetVersion);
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
        :host([dashboard-mode]){min-height:calc(100dvh - var(--header-height,0px))}
        :host([dashboard-mode]) .bar{display:none!important}
        *{box-sizing:border-box}
        .bar{position:sticky;top:0;z-index:200000;transition:transform .42s cubic-bezier(.4,0,.2,1)!important;will-change:transform;backface-visibility:hidden;background:var(--card-background-color,#1e293b);border-bottom:1px solid var(--divider-color,#394657);padding:12px clamp(12px,3vw,26px)}
        @media (prefers-reduced-motion:reduce){.bar{transition:none!important}}
        .inner{max-width:1180px;margin:auto;display:flex;align-items:center;gap:14px;flex-wrap:wrap;position:relative;padding-right:0}
        .brand{font-size:18px;font-weight:750;letter-spacing:.1px}
        .tag{font-size:11px;color:var(--secondary-text-color,#98a4b7)}
        .nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-left:0;width:100%;min-width:0;flex:0 0 100%}
        .inner{container-type:inline-size}
        .nav button{min-width:0;padding-inline:5px;font-size:12px;overflow-wrap:anywhere}
        button{font:inherit;padding:9px 15px;border-radius:10px;border:1px solid var(--divider-color,#394657);background:transparent;color:inherit;cursor:pointer;min-height:40px}
        button[aria-selected="true"]{background:var(--primary-color,#4c9aff);color:#fff;border-color:transparent}
        button:focus-visible{outline:2px solid var(--primary-color,#4c9aff);outline-offset:2px}
        @container (min-width:420px){.nav{grid-template-columns:repeat(3,minmax(0,1fr))}}
        @container (min-width:660px){.nav{grid-template-columns:1fr 1.06fr 1.1fr 1.27fr .88fr .75fr}}
        @container (min-width:820px){.nav button{font-size:14px}}
        @container (min-width:940px){.nav{grid-template-columns:repeat(6,minmax(0,1fr))}}
        @media(orientation:landscape) and (max-height:520px){.bar{padding-block:6px!important}.inner{gap:7px}.brand{min-height:28px;display:flex;align-items:center;gap:8px}.tag{display:none}}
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
        .help-nav{min-height:0;max-height:42dvh;overflow-y:auto;overscroll-behavior:contain}
        .help-body,.help-page,.help-flow>div,.help-flow>div>*{min-width:0;overflow-wrap:anywhere}
        .help-flow>div{grid-template-columns:30px minmax(0,1fr)}
        .help-head{gap:8px}.help-head>div{min-width:0;overflow-wrap:anywhere}
        .help-head button[data-help-close]{flex:none}
        @media(min-width:870px) and (min-height:521px){.help-nav{grid-template-columns:repeat(7,minmax(0,1fr))}.help-nav button:first-child{grid-column:auto}}
        @media(orientation:landscape) and (max-height:520px){.help-nav{max-height:none}.help-nav button{padding:4px!important;min-height:32px!important}}
        .info{max-width:1180px;margin:20px auto;padding:15px;border:1px solid var(--divider-color,#394657);border-radius:12px}
        [hidden]{display:none!important}
        @media(max-width:540px){.bar{padding:10px}.inner{gap:8px;padding-right:0}.brand{font-size:16px}.nav{width:100%;margin-left:0}.nav button{padding:9px 5px;font-size:12px;min-width:0}.help-body{padding:12px}}
      button.ft-pencil,button.ft-trash{box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 32px!important;width:32px!important;min-width:32px!important;max-width:32px!important;height:32px!important;min-height:32px!important;max-height:32px!important;padding:0!important;margin:0!important;font-size:17px!important;line-height:1!important;border-radius:8px!important}button.ft-trash{color:var(--ft-button-bad)!important;border:1px solid var(--ft-button-bad)!important}
${window.FTButtonStyles}
${window.FTBackgroundStyles}
</style>
      <header class="bar"><div class="inner"><div><div class="brand">Finance Tracker <span class="tag">__FT_MANIFEST_VERSION__</span></div><div class="tag">Haushaltsfinanzen · HA2.0</div></div><button type="button" id="help-open" class="help-button" aria-label="Hilfe öffnen" title="Hilfe">?</button>
      <nav class="nav" aria-label="Finance Tracker Bereiche">
      <button type="button" data-tab="master" aria-selected="false" aria-controls="ledger">Stammdaten</button>
      <button type="button" data-tab="analysis" aria-selected="false" aria-controls="planning">Auswertungen</button>
      <button type="button" data-tab="planning" aria-selected="false" aria-controls="planning">Finanzplanung</button>
      <button type="button" data-tab="ledger" aria-selected="true" aria-controls="ledger">Monatsübersicht</button>
      <button type="button" data-tab="closing" aria-selected="false" aria-controls="closing">Abschluss</button>
      <button type="button" data-tab="design" aria-selected="false" aria-controls="ledger">Design</button>
      </nav></div></header>
      <div id="status" class="info" role="status">Oberfläche wird geladen …</div>
      <div id="content" hidden><section id="templates" aria-label="Monatsvorlage" hidden></section><section id="planning" aria-label="Finanzplanung" hidden></section><section id="ledger" aria-label="Monatsübersicht"></section><section id="closing" aria-label="Abschluss" hidden></section></div>
      <div id="help-overlay" class="help-overlay" hidden><div class="help-backdrop" data-help-close></div><section class="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title"><header class="help-head"><div><div class="tag">Finance Tracker __FT_MANIFEST_VERSION__</div><strong id="help-title">Anwenderhandbuch</strong></div><button type="button" data-help-close aria-label="Hilfe schließen">×</button></header><nav class="help-nav" role="tablist" aria-label="Hilfekapitel"><button type="button" role="tab" id="help-tab-0" data-help-tab="0" aria-controls="help-page-0" aria-selected="false" tabindex="-1"><span aria-hidden="true">◎</span> Erste Schritte</button><button type="button" role="tab" id="help-tab-1" data-help-tab="1" aria-controls="help-page-1" aria-selected="false" tabindex="-1"><span aria-hidden="true">▤</span> Stammdaten</button><button type="button" role="tab" id="help-tab-2" data-help-tab="2" aria-controls="help-page-2" aria-selected="false" tabindex="-1"><span aria-hidden="true">▥</span> Finanzplanung</button><button type="button" role="tab" id="help-tab-3" data-help-tab="3" aria-controls="help-page-3" aria-selected="false" tabindex="-1"><span aria-hidden="true">▣</span> Monatsübersicht</button><button type="button" role="tab" id="help-tab-4" data-help-tab="4" aria-controls="help-page-4" aria-selected="false" tabindex="-1"><span aria-hidden="true">✓</span> Abschluss</button><button type="button" role="tab" id="help-tab-5" data-help-tab="5" aria-controls="help-page-5" aria-selected="false" tabindex="-1"><span aria-hidden="true">↗︎</span> Auswertungen</button><button type="button" role="tab" id="help-tab-6" data-help-tab="6" aria-controls="help-page-6" aria-selected="false" tabindex="-1"><span aria-hidden="true">◈</span> Design</button></nav><div class="help-body"><article class="help-page" id="help-page-0" role="tabpanel" aria-labelledby="help-tab-0" tabindex="0" hidden><div class="help-kicker">KAPITEL 00</div><h2>Erste Schritte</h2><p>Vom Startsaldo zum ersten abgeschlossenen Monat.</p>
        <section class="help-section"><h3>0.1 Einrichtung</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Inhaber</strong><small>Personen anlegen</small></div><div role="listitem"><span class="help-step">02</span><strong>Konten</strong><small>Bank, Konto und Startsaldo</small></div><div role="listitem"><span class="help-step">03</span><strong>Kategorien</strong><small>Einnahmen und Ausgaben strukturieren</small></div><div role="listitem"><span class="help-step">04</span><strong>Planung</strong><small>Vorlage und Monatsplan</small></div><div role="listitem"><span class="help-step">05</span><strong>Buchen</strong><small>Geldbewegungen erfassen</small></div><div role="listitem"><span class="help-step">06</span><strong>Abschluss</strong><small>Salden abgleichen</small></div></div><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Startsaldo zum Eröffnungsdatum erfassen. Bereits darin enthaltene Umsätze nicht erneut buchen.</p></aside></section>
        <section class="help-section"><h3>0.2 Das Datenmodell</h3><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Ein Konto, zwei Buchungen</strong><dl class="help-rows"><div><dt>Startsaldo</dt><dd>1.000 €</dd></div><div><dt>Einnahme</dt><dd>+ 500 €</dd></div><div><dt>Ausgabe</dt><dd>− 200 €</dd></div><div><dt>Saldo</dt><dd>1.300 €</dd></div></dl></div><p>Konten zeigen, wo Geld liegt. Kategorien zeigen, wofür Geld verwendet wird. Planpositionen zeigen, was erwartet wird. Eine Umbuchung verändert die Verteilung zwischen Konten, nicht das Gesamtvermögen.</p></section>
        <section class="help-section"><h3>0.3 Symbole und Bedienung</h3><p>Eine Unteransicht durch langes Drücken ihres Buttons als Startansicht markieren. Der Stern kennzeichnet die Auswahl; erneutes langes Drücken entfernt sie. Die Einstellung gilt für deinen HA-Benutzer in diesem Browser. Beim erneuten Öffnen des Dashboards wird sie geladen.</p><dl class="help-rows"><div><dt>✎</dt><dd>Bearbeiten</dd></div><div><dt>🗑</dt><dd>Löschen / Storno / Archivierung je Kontext</dd></div><div><dt>＋</dt><dd>Hinzufügen</dd></div><div><dt>⌕</dt><dd>Buchung suchen</dd></div><div><dt>↻</dt><dd>Aktualisieren</dd></div><div><dt>＋ / −</dt><dd>Gruppe öffnen / schließen</dd></div></dl></section>
        <section class="help-section"><h3>0.4 Zurück und Suchen</h3><p>Mit × oder Esc schließt du das oberste Fenster. Eine Auswahl kannst du so verlassen, ohne die darunterliegende Buchung zu schließen. Unterstützt dein Gerät die Systemfunktion, schließt auch die Zurück-Geste das oberste Fenster. Speichere Änderungen vor einem Ansichtswechsel. Die Zurück-Taste des Browsers führt auch durch zuvor gewählte Unteransichten.</p><p>Die Lupe in der Monatsübersicht durchsucht die Buchungen des gewählten Monats. In Planung, Auswertungen und Abschluss bezieht sie sich auf die angezeigte Unteransicht. Ein Treffer führt zur passenden Stelle.</p></section></article>
<article class="help-page" id="help-page-1" role="tabpanel" aria-labelledby="help-tab-1" tabindex="0" hidden><div class="help-kicker">KAPITEL 01</div><h2>Stammdaten verwalten</h2><p>Stabile Grundlagen für Buchungen, Planung und historische Auswertungen.</p>
        <section class="help-section"><h3>1.1 Kontoinhaber und Konten</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Inhaber</strong><small>Person zuordnen</small></div><div role="listitem"><span class="help-step">02</span><strong>Bank</strong><small>Konten gruppieren</small></div><div role="listitem"><span class="help-step">03</span><strong>Konto</strong><small>Typ, Datum, Startbestand</small></div></div><p>Favoriten erleichtern die Auswahl. Kontospezifische Toleranz und Automatikfreigabe im Bearbeitungsdialog pflegen. Inhaber mit Konten können nicht gelöscht werden.</p></section>
        <section class="help-section"><h3>1.2 Konten löschen oder archivieren</h3><p>Papierkorb für unreferenzierte Konten ohne Eröffnungsbestand. Bei historischen Buchungen Konto ausgleichen und im Bearbeitungsdialog archivieren; weitere Referenzen können dies sperren. Archivierte Konten lassen sich reaktivieren.</p><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Umbuchungen benötigen zwei unterschiedliche Konten; automatische Umbuchungen benötigen beide Freigaben.</p></aside></section>
        <section class="help-section"><h3>1.3 Kategorien und Hierarchie</h3><p>Unter Stammdaten → Kategorien den Reiter Ausgaben, Einnahmen oder Umbuchungen wählen. Tippe auf den Namen einer Oberkategorie, um die Unterkategorien und die zugehörigen Aktionen einzublenden.</p><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Ausgaben</strong><dl class="help-rows"><div><dt>Oberkategorie</dt><dd>Versicherungen</dd></div><div><dt>Unterkategorie</dt><dd>Kfz-Versicherung</dd></div><div><dt>Unterkategorie</dt><dd>Hausrat</dd></div></dl></div><p>Ober- und Unterkategorien nach Buchungsart pflegen. Stift bearbeitet, Plus ergänzt, Papierkorb prüft Referenzen.</p><div class="help-decision"><strong>Bestehende Referenzen?</strong><div><span>Nein → Löschen</span><span>Ja → Archivieren</span></div></div><p>Archivierte Kategorien bleiben historisch erhalten und stehen für neue Zuordnungen nicht zur Verfügung. Bei archivierter Oberkategorie zuerst diese reaktivieren.</p></section>
        <section class="help-section"><h3>1.4 Kontowarnungen und Lastschriften</h3><p>Öffne in der Kontenverwaltung das Konto mit dem Stift. Aktiviere die Kontostandsüberwachung und trage die Warngrenze ein. Schalte unter „Benachrichtigungen“ auch die globale Freigabe ein. Den Versand und die Empfänger legst du in Home Assistant fest.</p><p>Die Vorschau berücksichtigt Buchungen und terminierte Planreste für die nächsten drei Tage. Fehlt ein Termin, bleibt der Betrag außerhalb der Vorschau. Die Freigabe für automatische Verbuchung ist davon unabhängig.</p></section>

        <section class="help-section"><h3>1.5 Verzinsung</h3><p>Im Konto unter „Verzinsung“ den Jahreszins, den Beginn der Kondition und den Gutschrifttermin eintragen. Prüfe bei einem Zinswechsel das Gültigkeitsdatum. Die Hochrechnung findest du unter „Auswertungen → Zinsentwicklung“, fällige Gutschriften unter „Abschluss → Kontenabgleich“.</p></section></article>
<article class="help-page" id="help-page-2" role="tabpanel" aria-labelledby="help-tab-2" tabindex="0" hidden><div class="help-kicker">KAPITEL 02</div><h2>Finanzen vorausschauend planen</h2><p>Vorlagen, Monatsplan, tatsächliche Buchungen und Abweichungen im Zusammenhang.</p>
        <section class="help-section"><h3>2.1 Planungskreislauf</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Monatsvorlage</strong><small>Wiederkehrende Positionen</small></div><div role="listitem"><span class="help-step">02</span><strong>Monatsplanung</strong><small>Individueller Entwurf</small></div><div role="listitem"><span class="help-step">03</span><strong>Freigabe</strong><small>Vorschläge erzeugen</small></div><div role="listitem"><span class="help-step">04</span><strong>Buchungen</strong><small>Ist erfassen und zuordnen</small></div><div role="listitem"><span class="help-step">05</span><strong>Plan-Ist</strong><small>Abweichungen auswerten</small></div></div></section>
        <section class="help-section"><h3>2.2 Monatsvorlage und Monatsplanung</h3><p>Beim Speichern einer Vorlage „In angelegte Planungen übernehmen“ aktivieren. Anschließend die gewünschten Entwürfe markieren und bestätigen. Abbrechen lässt die gespeicherte Vorlage bestehen. Freigegebene und abgeschlossene Monate sind ausgeschlossen.</p><p>Im Monatsentwurf „Aus Vorlage aktualisieren“ wählen. Vorlagenwerte mit dem Entwurf vergleichen und gewünschte Zeilen markieren. Ergänzungen, Entfernungen, individuelle Anpassungen und Lastschriften sind nicht vorausgewählt. „Übernehmen“ aktualisiert nur diesen Monat. Verknüpfte Positionen bleiben geschützt.</p><p>Unter Monatspositionen zwischen Ausgaben, Einnahmen und Umbuchungen wechseln. Die Suche erfasst alle drei Reiter und öffnet die passende Gruppe.</p><p>In der Monatsvorlage zeigen die Reiter Ausgaben, Einnahmen und Umbuchungen getrennt. Die Suche berücksichtigt alle Reiter im gewählten Filter. „Alles aufklappen“ gilt für den sichtbaren Reiter. Mit „Hinzufügen“ eine wiederkehrende Position anlegen. Alternativ bei einer neuen Buchung „Als Monatsvorlage speichern“ öffnen. Gültige Kalendermonate auswählen. Neuen Monatsplan aus aktuellen Vorlagen erstellen, Positionen prüfen und ergänzen.</p><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Quartalsweise Zahlung</strong><div class="help-months"><span class="on">Jan</span><span class="">Feb</span><span class="">Mär</span><span class="on">Apr</span><span class="">Mai</span><span class="">Jun</span><span class="on">Jul</span><span class="">Aug</span><span class="">Sep</span><span class="on">Okt</span><span class="">Nov</span><span class="">Dez</span></div></div><p>Die hervorgehobenen Monate sind ausgewählt. Bei Lastschrift Konto und Buchungstag, bei Umbuchung zusätzlich Zielkonto angeben. Automatik nur bei verlässlichen Beträgen und freigegebenen Konten verwenden.</p></section>
        <section class="help-section"><h3>2.3 Jahresplanung</h3><p>Beim Öffnen sind der Vormonat, der aktuelle Monat und die nächsten zehn Monate ausgewählt. Unter Einnahmen und Ausgaben die Monatsauswahl aufklappen, um bis zu zwölf Monate zu wählen. Die vier Segmente zeigen Planentwurf, Freigabe, Verbuchung und Abschluss. Grau = offen, Gelb = begonnen, Grün = erreicht. Verbuchung ist erreicht, sobald jede relevante Planposition mindestens angebucht oder ausdrücklich entfallen ist. Lange auf Plan oder Freigabe drücken für Anlage, Freigabe oder Rücknahme. Ein kurzer Tipp auf ein Segment öffnet die zugehörige Ansicht im gewählten Monat. Bei Abschluss sind alle Segmente grün.</p><p> Unter der Matrix lassen sich fehlende Pläne aus den gültigen Vorlagen anlegen und vorhandene Entwürfe gesammelt freigeben. Die Header-Monatsnavigation verschiebt den Monatsfilter. Das erwartete Ergebnis summiert bestätigte Bestandsänderungen abgeschlossener Monate und reine Planwerte der offenen Monate. Plan und bisherige Buchungen sind separat ausgewiesen. Fehlende bestätigte Referenzbestände werden nicht geschätzt. Interne Umbuchungen sind für die Gesamtauswahl neutral.</p><p>Abweichungen und Verläufe findest du unter „Auswertungen“. Mit der Lupe suchst du innerhalb der ausgewählten Monate nach Monat, Jahr oder Status.</p></section></article>
<article class="help-page" id="help-page-3" role="tabpanel" aria-labelledby="help-tab-3" tabindex="0" hidden><div class="help-kicker">KAPITEL 03</div><h2>Geldbewegungen erfassen</h2><p>Buchungen korrekt erfassen, zuordnen und nachvollziehen.</p>
        <section class="help-section"><h3>3.1 Buchungen und Zuordnung</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Art</strong><small>Einnahme, Ausgabe oder Umbuchung</small></div><div role="listitem"><span class="help-step">02</span><strong>Datum und Konto</strong><small>Buchungszeitpunkt und Geldquelle</small></div><div role="listitem"><span class="help-step">03</span><strong>Betrag und Text</strong><small>Positiver Betrag, Beschreibung</small></div><div role="listitem"><span class="help-step">04</span><strong>Kategorie / Plan</strong><small>Passende Zuordnung</small></div><div role="listitem"><span class="help-step">05</span><strong>Speichern</strong><small>Buchung kontrollieren</small></div></div><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Umbuchung 150 €</strong><div class="help-transfer"><span>Girokonto<br><b>−150 €</b></span><strong>→</strong><span>Sparkonto<br><b>+150 €</b></span></div><dl class="help-rows"><div><dt>Gesamtveränderung</dt><dd>0 €</dd></div></dl></div><aside class="help-note"><strong>ⓘ Vorschläge beim Erfassen</strong><p>Die Beschreibung wird zentral mit gespeicherten Buchungen aus bisherigen Monaten bis zum Buchungsdatum verglichen. Passende Stichwörter, Wortanfänge und kleinere Schreibabweichungen können Kategorie und passenden Planbezug vorausfüllen. ★ kennzeichnet Alternativen in den gewohnten Auswahldialogen. Bei mehreren passenden Treffern wird der bestbewertete vorausgewählt. Textähnlichkeit, bisherige Häufigkeit, Zahlungskonto und Aktualität bestimmen die Rangfolge; Alternativen bleiben auswählbar. Historische Zuordnungen oder eine erkannte Beschreibung mit passendem Kategorienbudget liefern den Planvorschlag im Buchungsmonat. Sammelbudgets ohne Kontobindung sind zulässig; auch bei ausgeschöpftem Budget bleiben weitere Istbuchungen zuordenbar. Ohne ein passendes Beschreibungsmuster wird eine Kategorie nicht blind einem Plan zugeordnet. Manuelle Entscheidungen bleiben erhalten, solange Buchungsart, Monat und Konto dazu passen. Vor dem Speichern prüfen.</p></aside><p>Wenn du eine Vorlage oder Planposition zusätzlich speicherst, beachte die Rückmeldung. Ist die Buchung schon gespeichert, korrigiere nur die fehlende Vorlage oder Zuordnung. Buche den Betrag kein zweites Mal.</p><p>Buchungen nach Kategorie oder Konto öffnen, Stift bearbeitet, Papierkorb startet Storno mit Bestätigung. Beide Seiten einer Umbuchung werden gemeinsam storniert.</p></section>
        <section class="help-section"><h3>3.2 Vorschläge aus Planung</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Offen</strong><small>Freigegebene Planposition prüfen</small></div><div role="listitem"><span class="help-step">02</span><strong>Bestätigen</strong><small>Konto, Betrag und Kategorie prüfen</small></div><div role="listitem"><span class="help-step">03</span><strong>Gebucht / entfällt</strong><small>Status kontrollieren und bei Bedarf nacharbeiten</small></div></div><p>Die Register trennen Ausgaben, Einnahmen und Umbuchungen. Die Statusschalter „Offen“, „Gebucht“ und „Entfallen“ gelten für das jeweils gewählte Register.</p><p>Planpositionen werden mit ausdrücklich zugeordneten Ist-Buchungen abgeglichen. Bereits gebuchte Beträge werden angerechnet; nur der verbleibende Rest wird als offen angeboten.</p><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Automatische Verbuchung ist keine Bankbestätigung.</p></aside></section>
        <section class="help-section"><h3>3.3 Kontostände</h3><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Monatlicher Kontosaldo</strong><dl class="help-rows"><div><dt>Monatsbeginn</dt><dd>1.000 €</dd></div><div><dt>Zuflüsse</dt><dd>+ 500 €</dd></div><div><dt>Abflüsse</dt><dd>− 200 €</dd></div><div><dt>Stichtag</dt><dd>1.300 €</dd></div></dl></div><p>Kontoinhaber und Bankgruppen öffnen. Konto antippen öffnet die gefilterte Buchungshistorie. Saldenbestätigung erfolgt im Abschluss.</p></section>
        <section class="help-section"><h3>3.4 Buchungshistorie und Suche</h3><p>Monat, Inhaber und Konto filtern. Beide Filter wirken auf Chronik und Änderungen. Kompakt ist die Voreinstellung; mit Kacheln oder Kompakt wechselst du die Darstellung der Chronik. In der kompakten Liste öffnet ein Tipp auf die Zeile alle Details sowie verfügbare Aktionen; die Auswahl gilt solange das Panel geöffnet bleibt. Umbuchungen erscheinen bei Quell- und Zielkonto. Aktualisieren setzt die Filter zurück.</p><dl class="help-rows"><div><dt>Chronik</dt><dd>Aktive Buchungen nach Datum, neueste zuerst; Ersteller soweit erfasst</dd></div><div><dt>Änderungen</dt><dd>Vorher/Nachher, Grund, Bearbeiter und Zeitpunkt; maximal 500 Ereignisse</dd></div><div><dt>Suche</dt><dd>Im gewählten Monat nach Beschreibung, Konto oder Betrag suchen, zum Beispiel −1.250,00 €. Ein Treffer öffnet die Bearbeitung.</dd></div></dl><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Gesperrte oder stornierte Buchungen sind nicht bearbeitbar. Storno entfernt aktive Saldenwirkung und löst Plan-Ist-Verknüpfungen.</p></aside></section></article>
<article class="help-page" id="help-page-4" role="tabpanel" aria-labelledby="help-tab-4" tabindex="0" hidden><div class="help-kicker">KAPITEL 04</div><h2>Monat prüfen und abschließen</h2><p>Vergleiche die berechneten Salden mit deinen Kontoauszügen.</p>
        <section class="help-section"><h3>4.1 Reihenfolge</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Kontenabgleich</strong><small>Berechneten und tatsächlichen Saldo vergleichen</small></div><div role="listitem"><span class="help-step">02</span><strong>Prüfbefunde</strong><small>Abweichungen und Lastschriften prüfen</small></div><div role="listitem"><span class="help-step">03</span><strong>Ergebnis</strong><small>Bilanz und Plan-Ist-Abweichung bewerten</small></div><div role="listitem"><span class="help-step">04</span><strong>Abschluss</strong><small>Voraussetzungen erfüllen und bestätigen</small></div></div></section>
        <section class="help-section"><h3>4.2 Kontenabgleich</h3><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Differenz erkennen</strong><dl class="help-rows"><div><dt>Berechneter Saldo</dt><dd>1.300 €</dd></div><div><dt>Kontoauszug</dt><dd>1.280 €</dd></div><div><dt>Differenz</dt><dd>−20 €</dd></div></dl></div><p>Tatsächlichen Monatsendsaldo eingeben. Differenzen anhand des Kontoauszugs prüfen. Buchungen prüfen / korrigieren öffnet die passende Buchungshistorie. Bestätigte Konten sind gesperrt.</p></section>
        <section class="help-section"><h3>4.3 Prüfbefunde</h3><p>Gruppen nach Inhaber öffnen. Detaildialog erklärt den Befund. Je nach Befund stehen Stift und Papierkorb zur Verfügung. Erwartete Lastschriften und tatsächliche Buchungen vergleichen; Plan-Ist-Zuordnungen kontrollieren. Aktualisieren lädt den Prüfstand neu.</p></section>
        <section class="help-section"><h3>4.4 Abschluss und Korrekturen</h3><p>Unter Abschluss → Monatsabschluss hebt „Abschluss aufheben“ die Bestätigung des gewählten Monats auf. Bereits erfasste Kontostände bleiben als bearbeitbare Abgleichswerte erhalten; eine erneute Eingabe ist nicht zwingend. Anschließend Buchungen korrigieren, Kontenabgleich und Prüfungen kontrollieren und den Monat normal erneut abschließen. Aufheben und erneuter Abschluss werden protokolliert. Während der offenen Korrektur können berechnete Folgesalden abweichen. Abschlussstatus, erfasste Konten und offene Fehler prüfen. Abschluss bestätigen ist nur bei erfüllten Voraussetzungen verfügbar. Abschlusskorrekturen zeigen protokollierte Änderungen und Differenzen vorher/nachher.</p><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Keine Bankbestätigung durch Automatik ersetzen. Bei gesperrten Buchungen die vorgesehenen Abschluss- und Korrekturwege verwenden.</p></aside></section></article>
<article class="help-page" id="help-page-5" role="tabpanel" aria-labelledby="help-tab-5" tabindex="0" hidden><div class="help-kicker">KAPITEL 05</div><h2>Auswertungen</h2><p>Vier Unteransichten zeigen Entwicklungen, Plan-Ist-Abweichungen, Zinsen sowie Einnahmen und Ausgaben nach Kontoinhaber. Der Monat im Kopfbereich ist der Bezugsmonat. In der Zinsentwicklung wählst du stattdessen das Jahr direkt über der Auswertung.</p>
        <section class="help-section"><h3>5.1 Monatsentwicklung</h3><p>Monats- und Kontenauswahl gelten gemeinsam für Kategorieentwicklung, Monatsbilanz und Kontoentwicklung. Beide Filter sind standardmäßig eingeklappt, alle drei Diagrammkacheln sofort sichtbar. Beim Einstieg sind Vormonat, laufender Monat und die nächsten zehn Monate ausgewählt. Bis zu zwölf Monate lassen sich auswählen. Konten einzeln oder nach Inhaber wählen; Planpositionen ohne Kontozuordnung lassen sich separat ein- oder ausblenden.</p><p><strong>Kategorieentwicklung:</strong> Einnahmen und Ausgaben sind getrennt dargestellt. Kategorie antippen blendet ihre Reihe ein oder aus. Bei ein oder zwei gewählten Monaten erscheinen Säulen, sonst Linien. Abgeschlossene Monate verwenden Istwerte, sonst Planwerte; Umbuchungen zählen nicht dazu.</p><p><strong>Monatsbilanz:</strong> Säulen zeigen Einnahmen und Ausgaben; die Bilanzpfeile verwenden bei abgeschlossenen Monaten die bestätigte Bestandsänderung, sonst ausschließlich die gespeicherten Planwerte. Bei Kontoauswahl erfolgt die gleiche Berechnung für die gewählten Konten. Bestandsabweichungen zu den Buchungsbeträgen werden separat erläutert, nicht nochmals addiert. Der zusätzliche Kontostandsforecast ist eine eigene Informationsreihe. Punkt antippen oder fokussieren zeigt Betrag und Datenbasis.</p><p><strong>Kontoentwicklung:</strong> Kontostände sind als gestapelte Flächen dargestellt; positive und negative Werte werden getrennt gestapelt. Abgeschlossene Monate nutzen bestätigte Kontostände, sonst berechnete Buchungsstände; im aktuellen Monat gilt der Stand heute. Fehlende Werte unterbrechen die Fläche. Einen Monat im Diagramm antippen oder fokussieren: Die Detailansicht zeigt die sichtbaren Konten mit Betrag, Datenbasis und Summe. Fehlende Kontostände werden kenntlich gemacht.</p><p>Im zentralen Kontenfilter oberhalb der Diagramme ein Konto antippen, um es in allen drei Auswertungen ein- oder auszublenden. Die Inhaberzeile schaltet alle zugehörigen Konten gemeinsam; bei teilweiser Auswahl werden alle eingeschaltet. Die Anzahl gewählter Konten steht beim Inhaber. Bei einer Teilwahl werden Planpositionen ohne Kontozuordnung standardmäßig ausgeblendet und können separat aktiviert werden. Positive Kontostände werden nach dem jüngsten gewählten Monat absteigend von der Nulllinie nach oben gestapelt; Konten ohne Wert in diesem Monat folgen zuletzt. Die Auswahl verändert keine Konten oder Buchungen.</p><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Die aktuelle Kategoriehierarchie und Kontoinhaberzuordnung bestimmen die Gruppierung. Fehlende Daten werden nicht ergänzt.</p></aside></section>
        <section class="help-section"><h3>5.2 Plan-Ist-Vergleich</h3><p>Vergleiche freigegebene Planpositionen mit bestätigten Buchungszuordnungen. Nicht zugeordnete Buchungen stehen separat; Zuordnungen können bei Bedarf ergänzt oder korrigiert werden. Öffne eine Gruppe und wähle „Zuordnen“. Prüfe Datum, Beschreibung und Konto. Bei einer Teilzuordnung bleibt der freie Rest sichtbar. Die Zuordnung verändert den Istwert der Position, der Buchungsbetrag bleibt gleich.</p><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Lebensmittel · Plan 400 € / Ist 320 €</strong><div class="help-meter"><span style="width:80%"></span></div><dl class="help-rows"><div><dt>Verbraucht</dt><dd>80 %</dd></div><div><dt>Verfügbar</dt><dd>80 €</dd></div></dl></div></section>
        <section class="help-section"><h3>5.3 Zinsentwicklung</h3><p>Die Reiter „Konten nach Inhaber“, „Freistellungsauftrag“ und „Kumulierte Zinsentwicklung“ ordnen die Details; Jahr und Inhaberfilter wirken auf alle drei. Die Auswertung zeigt gebuchte Zinsen, Prognosen auf Basis freigegebener Pläne und Hochrechnungen. Konditionen mit Gültigkeitsdatum werden in den Kontenstammdaten gepflegt; fehlende Angaben oder Abweichungen können Datenlücken verursachen. Planbezüge und Freistellungsaufträge lassen sich in der Zinsentwicklung verwalten.</p><p>Bei der Planprognose zählen offene Beträge freigegebener Pläne. Die unabhängige Hochrechnung kann stattdessen eine Sparrate einbeziehen. Prüfe deshalb zuerst die Berechnungsart. Zinsgutschriften im Kontenabgleich anhand des Kontoauszugs prüfen und bestätigen. Die Berechnung allein ersetzt keine Bankbestätigung.</p></section>
        <section class="help-section"><h3>5.4 Inhaberbilanz</h3><p>Das Säulendiagramm zeigt gebuchte Einnahmen und Ausgaben je Kontoinhaber für den Monat im Hauptheader. Umbuchungen erscheinen als gerichtete Pfeile im Diagramm; die Pfeilstärke wächst mit dem Betrag. Senkrechte Pfeile unter den Inhabern zeigen Zu- oder Abflüsse von beziehungsweise zu nicht dargestellten Inhabern; diese werden je Richtung zusammengefasst. Je Richtung werden Beträge zusammengefasst; ein Tipp auf den Umbuchungswert öffnet die zugehörigen Einzelbuchungen. Umbuchungen zwischen Konten desselben Inhabers werden nicht dargestellt. Eine Säule öffnet die Tabelle mit den zugehörigen Konten und Summen.</p><p>Bis zu drei Inhaber stehen im Diagramm. Weitere Inhaber darunter auf eine Gruppe ziehen oder zuerst den weiteren Inhaber und anschließend den Namen der zu ersetzenden Gruppe antippen. Die Auswahl wird für deinen HA-Benutzer im jeweiligen Browser gespeichert.</p><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Gemeinsame Konten erscheinen unter ihrem hinterlegten gemeinsamen Inhaber. Für die Zuordnung gilt der aktuell in den Stammdaten hinterlegte Inhaber.</p></aside></section></article>
<article class="help-page" id="help-page-6" role="tabpanel" aria-labelledby="help-tab-6" tabindex="0" hidden><div class="help-kicker">KAPITEL 06</div><h2>Design</h2>
        <section class="help-section"><h3>6.1 Profil, Schrift und Schatten</h3><p>Unter <strong>Design</strong> ein Profil wählen und bei Bedarf die Schriftart anpassen. Die Live-Vorschau zeigt Beispieldaten. Erst <strong>Speichern</strong> übernimmt die Auswahl für alle Ansichten deines HA-Benutzers. Bereits geöffnete Geräte bei Bedarf neu laden.</p><p><strong>Verwerfen</strong> stellt deine letzte Auswahl wieder her. <strong>Standard</strong> zeigt Elegant mit Systemschrift. Wenn du eigene Farben verwendet hast, findest du sie unter <strong>Mein bisheriges Design</strong>. Mit den Reglern <strong>Schatten Kacheln</strong> und <strong>Schatten Buttons</strong> stellst du die Stärke von 0 bis 200 Prozent unabhängig ein. Die Vorschau zeigt beide Einstellungen.</p></section>
        <section class="help-section"><h3>6.2 Was wird gespeichert?</h3><p>Glas und Studio enthalten ein festes Motiv. Mit „Standard“ testest du die Grundeinstellungen. Beim Verlassen der Ansicht geht eine ungespeicherte Vorschau verloren. Die Darstellung gilt pro HA-Benutzer. Die persönliche Startansicht gilt zusätzlich pro Browser.</p></section></article></div></section></div>`;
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
          await window.FTDialog.alert('Dashboard-Einrichtung',result==='created'?'Dashboard Finanzen wurde angelegt. Bitte App neu laden.':'Dashboard Finanzen wurde geprüft und fehlende Standardansichten ergänzt. Bitte App neu laden.');
        }catch(error){await window.FTDialog.alert('Dashboard-Einrichtung',error.message||String(error));}
        finally{setup.pending=null;setupButton.disabled=false;}
      });
      const helpTabs=[...help.querySelectorAll('[data-help-tab]')];
      const selectHelp=(index,focus=false)=>{helpTabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(i===index));tab.tabIndex=i===index?0:-1;help.querySelector('#help-page-'+i).hidden=i!==index;});help.querySelector('.help-body').scrollTop=0;if(focus)helpTabs[index].focus({preventScroll:true});helpTabs[index].scrollIntoView({block:"nearest"});};
      const closeHelp=()=>{help.hidden=true;this.shadowRoot.getElementById('content').inert=false;this.shadowRoot.querySelector('.bar').inert=false;(this._helpOrigin?.isConnected?this._helpOrigin:this.shadowRoot.getElementById('help-open'))?.focus({preventScroll:true});this._helpOrigin=null;};
      this.shadowRoot.getElementById('help-open')?.addEventListener('click',()=>{this._headerCollapsed=false;this._syncHeader();help.hidden=false;setupButton.hidden=!this._hass?.user?.is_admin;this.shadowRoot.getElementById('content').inert=true;this.shadowRoot.querySelector('.bar').inert=true;const chapter=({master:1,planning:2,ledger:3,closing:4,analysis:5,design:6})[this.active]??0;selectHelp(chapter);requestAnimationFrame(()=>{if(help.hidden)return;help.querySelector('button[data-help-close]')?.focus({preventScroll:true});});});
      helpTabs.forEach((tab,i)=>tab.addEventListener('click',()=>selectHelp(i,true)));
      help?.querySelectorAll('[data-help-close]').forEach(b=>b.addEventListener('click',closeHelp));
      help?.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeHelp();return;}const i=helpTabs.indexOf(e.target);if(i>=0&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();selectHelp(e.key==='Home'?0:e.key==='End'?helpTabs.length-1:(i+(['ArrowLeft','ArrowUp'].includes(e.key)?helpTabs.length-1:1))%helpTabs.length,true);}if(e.key==='Tab'){const items=[...help.querySelectorAll('button:not([tabindex="-1"]):not([hidden]):enabled,[role="tabpanel"]:not([hidden])')];const first=items[0],last=items[items.length-1];if(e.shiftKey&&e.target===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&e.target===last){e.preventDefault();first.focus();}}});
      this.shadowRoot.addEventListener('ft-open-plan-actual',e=>{
        const planning=this.shadowRoot.querySelector('#planning > *');
        if(!planning)return;
        const detail=e.detail||{};
        planning.month=detail.month||planning.month;
        planning.section='actual';planning.view='actual';this.analysisSubview='actual';
        planning.matchTransaction='';planning.matchPosition='';
        this.selectTab('analysis');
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
      this.shadowRoot.addEventListener('ft-annual-navigate',e=>{
        const {month,stage}=e.detail||{},planning=this.shadowRoot.querySelector('#planning > *');
        if(this.active!=='planning'||this.planningSubview!=='annual'||e.target!==planning||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return;
        planning.month=month;
        if(stage==='closed'){this.selectTab('closing');return;}
        if(stage==='booked'){this.ledgerSubview='proposals';this.selectTab('ledger');return;}
        this._chooseSubnav('planning');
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
        this._remember('ledger','changes');
        this.ledgerSubview='changes';this.renderSubnav();
      });
      this.shadowRoot.addEventListener('ft-booking-search',()=>{if(this.active==='ledger')this._openBookingSearch();});
      this.shadowRoot.addEventListener('ft-context-search',e=>{if(e.target===this.shadowRoot.querySelector('#'+(this.active==='analysis'?'planning':this.active)+' > *')||(this.active==='planning'&&this.planningSubview==='templates'&&e.target===this.shadowRoot.querySelector('#templates > *')))this._openContextSearch(e.target);});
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
      const templates=document.createElement('finance-tracker-templates-panel-v452');
      const planning=document.createElement('finance-tracker-planning-panel-v452');
      const ledger=document.createElement('finance-tracker-panel-v452');
      const closing=document.createElement('finance-tracker-closing-panel-v452');
      content.querySelector('#templates').appendChild(templates);
      content.querySelector('#planning').appendChild(planning);
      content.querySelector('#ledger').appendChild(ledger);
      content.querySelector('#closing').appendChild(closing);
      if(this._preferences)window.FTDesign.apply(this,this._preferences);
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
      if(!['templates','planning','analysis','ledger','master','closing','design'].includes(tab)) return;
      const targetTab=tab==='analysis'?'planning':['master','design'].includes(tab)?'ledger':tab;
      const old=this.active;
      const oldPanel=this.shadowRoot.querySelector('#'+(old==='analysis'?'planning':['master','design'].includes(old)?'ledger':old)+' > *');
      const targetPanel=this.shadowRoot.querySelector('#'+targetTab+' > *');
      if(!targetPanel){console.warn('Finance Tracker: Unteransicht noch nicht initialisiert:',tab);return;}
      if(old!==tab){
        if(!native&&!this.dashboardMode)this._remember(tab,this._section(tab));
        // Close transient editors before a view switch; no pending form is saved.
        oldPanel?.abortTransient?.();
        if(oldPanel===targetPanel)targetPanel?.abortTransient?.();
        if(['planning','analysis','ledger','closing','master'].includes(old)&&['planning','analysis','ledger','closing','master'].includes(tab)&&oldPanel?.month&&targetPanel?.month!==oldPanel.month){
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
      const designButton=this.shadowRoot.querySelector('[data-tab="design"]');if(designButton)designButton.setAttribute('aria-selected',String(tab==='design'));
      if(tab==='master'||tab==='ledger'||tab==='design'){
        targetPanel.context=tab==='ledger'?'ledger':'master';
        targetPanel.tab=tab==='design'?'design':tab==='master'?this.masterSubview:this.ledgerSubview;
        targetPanel.render?.();
      }
      if(tab==='planning'||tab==='analysis'){const planning=this.shadowRoot.querySelector('#planning > *');if(planning){planning.section=tab==='analysis'?this.analysisSubview:this.planningSubview==='templates'?'planning':this.planningSubview;if(old!==tab&&planning.section==='annual')planning.resetAnnualSelection?.();if(old!==tab&&tab==='analysis'&&this.analysisSubview==='development')planning.resetTrendMonths?.();planning.view=planning.section==='actual'?'actual':planning.section==='development'?'history':'overview';}}
      this.shadowRoot.querySelector('[data-tab=analysis]')?.setAttribute('aria-selected',String(tab==='analysis'));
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
      if(!deferRefresh&&token===this._switchToken&&panel?._hass&&panel.tab!=='design')await panel.refresh?.();
    }
    _nextMonth(m){const [y,n]=m.split('-').map(Number);return n===12?`${y+1}-01`:`${y}-${String(n+1).padStart(2,'0')}`;}
    _favorite(){return this._hass?.user?.id?readFavorite(this._hass.user.id,this._favoriteBase||'panel'):null;}
    _setFavorite(sub){
      if(!this._hass?.user?.id||!this._choices().some(([id])=>id===sub))return;
      const current=this._favorite();
      try{const key=favoriteKey(this._hass.user.id,this._favoriteBase||'panel');
        if(current?.view===this.active&&current.sub===sub)localStorage.removeItem(key);
        else localStorage.setItem(key,JSON.stringify({view:this.active,sub}));
      }catch(_){window.FTDialog.alert('Startansicht','Die Einstellung konnte im Browser nicht gespeichert werden.');return;}
      this.renderSubnav();
    }
    _applyFavorite(f){if(!f)return;const prop={ledger:'ledgerSubview',planning:'planningSubview',analysis:'analysisSubview',master:'masterSubview'}[f.view];if(prop)this[prop]=f.sub;}
    _choices(){
      return this.active==='planning'?[['planning','Monatsplanung'],['templates','Monatsvorlage'],['annual','Jahresplanung']]:this.active==='analysis'?[['development','Monatsentwicklung'],['actual','Plan-Ist-Vergleich'],['interest','Zinsentwicklung'],['owners','Inhaberbilanz']]:
        this.active==='ledger'?[['overview','Buchungen nach Kategorie'],['proposals','Vorschläge aus Planung'],['changes','Buchungshistorie'],['balances','Kontostände']]:
        this.active==='master'?[['accounts','Kontenverwaltung'],['owners','Kontoinhaber'],['categories','Kategorien'],['notifications','Benachrichtigungen']]:[];
    }
    _installSubnavObservers(){
      this._subnavObservers??=new Map();
      for(const key of ['planning','templates','ledger','closing']){
        const child=this.shadowRoot.querySelector('#'+key+' > *');
        if(!child?.shadowRoot||this._subnavObservers.has(key))continue;
        this._layers.observe(child.shadowRoot,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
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
      const legends=[...root.querySelectorAll('fieldset:is(.panel,.ft22-position,.plan-actual-item)>legend')];
      this._legendObservers??=new Map();this._legendRoots??=new Map();
      if(typeof ResizeObserver==='undefined'&&!this._legendFallback){
        this._legendFallback=()=>{for(const group of this._legendRoots.values())for(const legend of group){if(legend.isConnected)legend.parentElement?.style.setProperty('--ft-frame-top',`${-legend.getBoundingClientRect().height/2}px`)}};
        window.addEventListener('resize',this._legendFallback,{passive:true});
      }
      const previous=this._legendRoots.get(key);
      if(!previous||previous.length!==legends.length||previous.some((node,index)=>node!==legends[index])){
        this._legendObservers.get(key)?.disconnect();
        const align=legend=>{const frame=legend.parentElement;if(!frame)return;const value=`${-legend.getBoundingClientRect().height/2}px`;if(frame.style.getPropertyValue('--ft-frame-top')!==value)frame.style.setProperty('--ft-frame-top',value)};
        const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(entries=>entries.forEach(entry=>align(entry.target)));
        legends.forEach(legend=>{align(legend);observer?.observe(legend)});
        if(observer)this._legendObservers.set(key,observer);else this._legendObservers.delete(key);
        this._legendRoots.set(key,legends);
      }
      const motifHeader=main.querySelector('.ft-page-head,.header,.head');
      if(motifHeader){const motif=key==='ledger'?this.active:key==='templates'?'planning':key;motifHeader.dataset.ftMotif=motif;motifHeader.style.setProperty('--ft-header-motif',motifUrl(motif));}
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
              [data-ft-dashboard-header]>[data-ha-sidebar],[data-ft-dashboard-header]>[data-sidebar]{display:none!important}
              @media(min-width:760px){
                .wrap [data-ft-dashboard-header]:has(>.controls:not([hidden]),>.month-controls,>.closing-controls){
                  grid-template-columns:minmax(0,1fr) minmax(0,440px) 32px!important;align-items:center!important
                }
                .wrap [data-ft-dashboard-header]>:is(.controls,.month-controls,.closing-controls){grid-column:2!important;grid-row:1!important;align-self:center}
                .wrap [data-ft-dashboard-header]:has(>.controls:not([hidden]),>.month-controls,>.closing-controls)>[data-ft-dashboard-help]{grid-column:3!important}
                .wrap [data-ft-dashboard-header]>.closing-controls{display:flex!important;flex-direction:column;align-items:stretch!important}
                .wrap [data-ft-dashboard-header]>.closing-controls>.months{order:-1}
                .wrap [data-ft-dashboard-header]>.closing-controls>:is(.closing-status,.closing-confirm){align-self:flex-end}
                .wrap [data-ft-dashboard-header][data-ft-motif]::before{right:50%;top:0;width:58px;height:58px}
              }
              @media(min-width:760px) and (max-width:980px){
                .wrap [data-ft-dashboard-header][data-ft-motif]::before{display:none}
              }`;
            root.append(style);
          }
        }
        if(header&&!header.querySelector('[data-ft-dashboard-help]')){
          const help=document.createElement('button');help.type='button';help.dataset.ftDashboardHelp='';help.textContent='?';help.title='Finance Tracker – Hilfe';help.setAttribute('aria-label','Hilfe öffnen');
          help.style.cssText='flex:0 0 28px;width:28px;min-width:28px;height:28px;min-height:28px;padding:0;border-radius:50%;font-weight:800';
          help.onclick=()=>{this._helpOrigin=help;this.shadowRoot.getElementById('help-open').click();};header.append(help);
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
          
          .ft-inline-subnav button{position:relative;touch-action:pan-y}.ft-inline-subnav .ft-favorite-star{position:absolute;right:5px;top:2px;color:#f5ca62;font-size:12px;line-height:1;text-shadow:0 1px 3px #000;pointer-events:none}.ft-inline-subnav button:focus-visible{outline:2px solid var(--primary-color,#4c9aff);outline-offset:2px}${window.FTHeaderStyles}${window.FTCardTitleStyles}`;
        root.appendChild(style);
      }
      let nav=main.querySelector('.ft-inline-subnav');
      if(!nav){
        nav=document.createElement('nav');nav.className='ft-inline-subnav';nav.setAttribute('aria-label','Unteransichten');
        const header=main.querySelector('.sticky-header-group')||main.querySelector('.ft-page-head')||main.querySelector('header');
        if(header)header.insertAdjacentElement('afterend',nav);else main.prepend(nav);
        let press=null, suppress=false;
        const cancel=()=>{if(press){clearTimeout(press.timer);press=null;}};
        nav.addEventListener('pointerdown',e=>{const b=e.target.closest('button[data-sub]');if(!b||!e.isPrimary||e.button!==0)return;cancel();suppress=false;const x=e.clientX,y=e.clientY;press={x,y,timer:setTimeout(()=>{press=null;suppress=true;this._setFavorite(b.dataset.sub);},650)};});
        nav.addEventListener('pointermove',e=>{if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)cancel();});
        nav.addEventListener('pointerup',cancel);nav.addEventListener('pointercancel',cancel);nav.addEventListener('contextmenu',e=>{if(e.target.closest('button[data-sub]'))e.preventDefault();});
        nav.addEventListener('click',e=>{if(suppress){suppress=false;e.preventDefault();return;}const button=e.target.closest('button[data-sub]');if(button)this._chooseSubnav(button.dataset.sub);});
      }
      const belongs=(this.active==='analysis'&&key==='planning')||(this.active==='planning'&&(key==='planning'||key==='templates'))||
        ((this.active==='master'||this.active==='ledger')&&key==='ledger');
      nav.hidden=!belongs;
      if(!belongs)return;
      const selected=this.active==='analysis'?this.analysisSubview:this.active==='planning'?this.planningSubview:this.active==='master'?this.masterSubview:this.ledgerSubview;
      const choices=this._choices();
      nav.classList.toggle('ft-nav-odd',choices.length%2===1);
      nav.style.setProperty('--ft-nav-count',String(choices.length));
      const favorite=this._favorite();
      const html=choices.map(([id,label])=>`<button type="button" data-sub="${id}" class="${selected===id?'active':''}" aria-current="${selected===id?'page':'false'}" title="Lange drücken: Startansicht wählen oder aufheben" aria-label="${label}${favorite?.view===this.active&&favorite.sub===id?' – Startansicht':''}">${label}${favorite?.view===this.active&&favorite.sub===id?'<span class="ft-favorite-star" aria-hidden="true">★</span>':''}</button>`).join('');
      if(nav.innerHTML!==html)nav.innerHTML=html;
    }
    _chooseSubnav(id){
      if(!this._choices().some(([key])=>key===id))return;
      const current=this.active==='analysis'?this.analysisSubview:this.active==='planning'?this.planningSubview:this.active==='master'?this.masterSubview:this.ledgerSubview;
      if(current!==id){
        this._remember(this.active,id);
        // A sub-view change must dismiss all unsaved editors and temporary pickers.
        for(const panel of this.shadowRoot.querySelectorAll('#templates > *, #planning > *, #ledger > *, #closing > *'))panel.abortTransient?.();
      }
      if(this.active==='planning'||this.active==='analysis'){
        if(this.active==='analysis')this.analysisSubview=id;else this.planningSubview=id;
        for(const key of ['planning','templates'])this.shadowRoot.getElementById(key).hidden=(id==='templates'?key!=='templates':key!=='planning');
        const panel=this.shadowRoot.querySelector('#'+(id==='templates'?'templates':'planning')+' > *');
        if(id!=='templates'){panel.section=id;if(id==='annual'&&current!==id)panel.resetAnnualSelection?.();if(id==='development'&&current!==id)panel.resetTrendMonths?.();panel.view=id==='actual'?'actual':id==='development'?'history':'overview';}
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
      const raw=String(query??'').trim().replace(/\s*€\s*$/,'').trim()
        .replace(/^−/,'-').replace(/^(\+|-)?(\d{1,3}(?:[.\s]\d{3})+)(,\d{1,2})?$/,(_,sign,digits,cents)=>(sign||'')+digits.replace(/[.\s]/g,'')+(cents||''));
      const numeric=/^([+-]?)(\d+)(?:[,.](\d{1,2}))?$/.exec(raw);
      if(numeric){const cents=Number(numeric[2])*100+Number((numeric[3]||'').padEnd(2,'0'));const amount=Number(transaction.amount_cents);if(Number.isSafeInteger(cents)&&Math.abs(amount)===cents&&(!numeric[1]||(numeric[1]==='-'?amount<0:amount>0)))return 100;if(numeric[1]||numeric[3]||raw!==String(query).trim())return 0;}
      const ledger=this.shadowRoot.querySelector('#ledger > *');
      const fields=[transaction.description,ledger?.accountMeta?.[transaction.account_id]?.owner,ledger?.accountMeta?.[transaction.account_id]?.bank,transaction.category_name,transaction.account_name,transaction.from_name,transaction.to_name,ledger?.transactionAccountLabel?.(transaction.account_id,transaction.account_name),ledger?.transactionAccountLabel?.(transaction.from_id,transaction.from_name),ledger?.transactionAccountLabel?.(transaction.to_id,transaction.to_name)];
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
        annual:['Jahresplanung · Monatsstatus','.annual-row[data-annual-period]'],
        owners:['Inhaberbilanz','.owner-group,.owner-option'],
        templates:['Vorlagenpositionen','.tpl-item'],
        planning:['Monatspositionen','.ft-plan-group-item:not(:has(.inline-editor-cell))'],
        actual:['Plan-Ist-Positionen und offene Buchungen','.plan-actual-item,.ft-actual-unassigned'],
        development:['Monatsentwicklung','fieldset.ft-development-card'],
        interest:['Zinsentwicklung','.ftir-account,.ftir-group:not(:has(.ftir-account))'],
        closing:panel.view==='accounts'?['Kontenabgleich','.compact-account']:panel.view==='checks'?['Prüfbefunde und Planabweichungen','.ft-finding-card,.ft-debit-finding,.closing-variance-item']:['Abschlussstatus und Korrekturen','.finish-frame,.finish-frame .owner,.finish-details:has(>.finish-inner)']
      };
      const [title,selector]=choices[scope]||['Aktuelle Ansicht','section.panel'];
      const searchText=element=>{
        const copy=element.cloneNode(true);
        copy.querySelectorAll('svg,ha-icon,input,select,textarea,.tpl-month-status,details').forEach(n=>n.remove());
        copy.querySelectorAll('button').forEach(n=>{if(n.matches('[data-finding-owner-target],[data-dev-filter]'))n.replaceWith(document.createTextNode(n.textContent));else n.remove();});
        // Text from adjacent elements needs boundaries, including table cells.
        copy.querySelectorAll('span,strong,small,p,td,th,li,dt,dd,summary,div,section,legend,br').forEach(n=>{n.before(document.createTextNode(' '));n.after(document.createTextNode(' '));});
        return copy.textContent.replace(/\s+/g,' ').trim();
      };
      const items=[...root.querySelectorAll(selector)].map((node,index)=>{
        const groupButton=node.closest('.tpl-group,.owner,.findings-owner')?.querySelector('[data-tpl-group],[data-owner],[data-finding-owner]');
        const group=groupButton?.dataset.tplGroup||groupButton?.dataset.owner||groupButton?.dataset.findingOwner||node.dataset.groupPosition||node.closest('.finish-details')?.parentElement?.closest('.finish-details')?.querySelector('summary')?.textContent||'';
        const description=scope==='annual'?[panel.label(node.dataset.annualPeriod),node.querySelector('.annual-current')?.textContent].join(' · ')
          :scope==='owners'?([...node.querySelectorAll('.owner-bar-button')].map(b=>b.getAttribute('aria-label')).join(' · ')||node.dataset.ownerSource)
          :searchText(node);
        const text=(group+' '+description).replace(/\s+/g,' ').trim();
        const summary=node.tagName==='DETAILS'?node.querySelector(':scope > summary'):null;
        const display=summary?[group,searchText(summary),node.querySelector('.finish-inner small')?.textContent].filter(Boolean).join(' · '):text;
        return {node,index,text,display};
      }).filter(x=>x.text);
      const overlay=document.createElement('div');overlay.id='ft-context-search';
      overlay.innerHTML=`<style>
      #ft-context-search{position:fixed;inset:0;z-index:300000;display:grid;place-items:center;padding:12px;background:#0009}
      .ft-context-dialog{box-sizing:border-box;width:min(620px,100%);max-height:min(85dvh,780px);display:flex;flex-direction:column;overflow:hidden;border:1px solid var(--divider-color,#394657);border-radius:14px;background:var(--card-background-color,#1e293b);color:var(--primary-text-color,#e8edf3);box-shadow:0 18px 50px #0006}
      .ft-context-head{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:16px;border-bottom:1px solid var(--divider-color,#394657)}.ft-context-head h2{font-size:18px;margin:0}.ft-context-head small{display:block;margin-top:4px;line-height:1.35}
      .ft-context-input{margin:14px 16px;padding:12px;border:1px solid var(--divider-color,#394657);border-radius:10px;background:var(--primary-background-color,#111827);color:inherit;font:inherit;min-width:0}
      .ft-context-results{padding:0 16px 16px;overflow:auto;overscroll-behavior:contain}.ft-context-result{width:100%;display:block;text-align:left;margin:6px 0;padding:11px;border:1px solid var(--divider-color,#394657);border-radius:10px;background:transparent;color:inherit;font:inherit;overflow-wrap:anywhere;cursor:pointer}.ft-context-result:focus-visible{outline:2px solid var(--primary-color,#4c9aff)}
      ${window.FTButtonStyles}</style><section class="ft-context-dialog" role="dialog" aria-modal="true" aria-labelledby="ft-context-title"><header class="ft-context-head"><div><h2 id="ft-context-title"></h2><small>Aktuelle Unteransicht · ausgewählte Filter · geladene Daten</small></div><button type="button" data-close aria-label="Suche schließen">×</button></header><input class="ft-context-input" type="search" aria-label="Suchbegriff" placeholder="Bezeichnung, Konto oder Betrag suchen …"><div class="ft-context-results" role="list" aria-live="polite"></div></section>`;
      overlay.querySelector('h2').textContent='Suche · '+title;
      this.shadowRoot.append(overlay);
      const input=overlay.querySelector('input'),results=overlay.querySelector('.ft-context-results');
      const close=()=>{overlay.remove();if(this._closeSearch===close)this._closeSearch=null;};this._closeSearch=close;

      overlay.addEventListener('click',e=>{if(e.target===overlay||e.target.closest('[data-close]'))close();});
      const normalize=v=>this._searchNormalize(String(v).replace(/(?<=\d)[.,\s](?=\d)/g,''));
      const render=()=>{
        const terms=normalize(input.value).split(' ').filter(Boolean);
        results.replaceChildren();
        if(!terms.length){const p=document.createElement('p');p.textContent=items.length?(scope==='annual'?'Monat, Jahr oder Status eingeben.':'Suchbegriff oder Betrag eingeben.'):'Keine durchsuchbaren Einträge in der aktuellen Auswahl.';results.append(p);return;}
        const found=items.filter(x=>terms.every(t=>normalize(x.text).includes(t))).slice(0,100);
        if(!found.length){const p=document.createElement('p');p.textContent='Keine passenden Einträge in dieser Unteransicht.';results.append(p);return;}
        for(const item of found){const b=document.createElement('button');b.type='button';b.className='ft-context-result';b.textContent=item.display.length>220?item.display.slice(0,217)+'…':item.display;
          b.addEventListener('click',()=>{
            close();let node=item.node;
            const templatePane=node.closest('[data-tpl-pane]');
            if(templatePane?.hidden)root.getElementById('tpl-tab-'+templatePane.dataset.tplPane)?.click();
            const positionPane=node.closest('[data-position-pane]');
            if(positionPane)panel.selectPositionTab(positionPane.dataset.positionPane);
            const planGroup=node.dataset.groupPosition;if(planGroup){const toggle=[...root.querySelectorAll('[data-plan-group]')].find(x=>x.dataset.planGroup===planGroup);if(toggle?.getAttribute('aria-expanded')==='false')toggle.click();}
            const group=node.closest('.tpl-group,.owner,.findings-owner');const toggle=group?.querySelector('[data-tpl-group],[data-owner],[data-finding-owner]');
            if(toggle?.getAttribute('aria-expanded')==='false'){toggle.click();if(!node.isConnected)node=[...root.querySelectorAll(selector)][item.index]||null;}
            if(!node)return;
            // Search spans every interest section, including currently hidden tabs.
            const interestPane=scope==='interest'?node.closest('[data-ftir-pane]'):null;
            if(interestPane)window.FTInterest?.selectReportTab?.(panel,interestPane.dataset.ftirPane);
            let parent=node.parentElement;while(parent){if(parent.tagName==='DETAILS')parent.open=true;parent=parent.parentElement;}
            if(node.tagName==='DETAILS')node.open=true;
            node.scrollIntoView({behavior:'smooth',block:'center'});
            if(!node.hasAttribute('tabindex'))node.tabIndex=-1;
            node.focus({preventScroll:true});
          });results.append(b);}
      };
      input.addEventListener('input',render);render();requestAnimationFrame(()=>input.focus());
    }
    _openBookingSearch(){
      const ledger=this.shadowRoot.querySelector('#ledger > *');

      const month=ledger?.month;
      const records=ledger?.data?.transactions;
      if(!month||!Array.isArray(records)){return;}
      this._closeSearch?.();
      const overlay=document.createElement('div');overlay.id='ft-booking-search';
      overlay.innerHTML=`<style>
        #ft-booking-search{position:fixed;inset:0;z-index:300000;display:grid;place-items:center;padding:12px;background:#0009}
        .ft-search-dialog{background:var(--card-background-color,#1e293b);color:var(--primary-text-color,#e8edf3);border:1px solid var(--divider-color,#394657);border-radius:14px;width:min(620px,100%);max-height:min(85dvh,780px);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 18px 50px #0006}
        .ft-search-head{padding:16px;display:flex;justify-content:space-between;align-items:center;gap:10px;border-bottom:1px solid var(--divider-color,#394657)}
        .ft-search-head h2{font-size:18px;margin:0}.ft-search-head small{display:block;font-size:12px;opacity:1;margin-top:4px}
        .ft-search-input{margin:14px 16px;padding:12px;border:1px solid var(--divider-color,#394657);border-radius:10px;background:var(--primary-background-color,#111827);color:inherit;font:inherit;min-width:0}
        .ft-search-results{padding:0 16px 16px;overflow:auto;overscroll-behavior:contain}
        .ft-search-result{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;text-align:left;margin:6px 0;padding:11px;border-radius:10px;border:1px solid var(--divider-color,#394657);background:transparent;color:inherit;cursor:pointer}
        .ft-search-result span{min-width:0;overflow-wrap:anywhere}.ft-search-result small{display:block;opacity:1;margin-top:4px;font-size:12px}.ft-search-result strong{white-space:nowrap;text-align:right}
        .ft-search-result:focus-visible{outline:2px solid var(--primary-color,#4c9aff)}
      button.ft-pencil,button.ft-trash{box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 32px!important;width:32px!important;min-width:32px!important;max-width:32px!important;height:32px!important;min-height:32px!important;max-height:32px!important;padding:0!important;margin:0!important;font-size:17px!important;line-height:1!important;border-radius:8px!important}button.ft-trash{color:var(--ft-button-bad)!important;border:1px solid var(--ft-button-bad)!important}
${window.FTButtonStyles}
</style><div class="ft-search-dialog" role="dialog" aria-modal="true" aria-labelledby="ft-search-title"><div class="ft-search-head"><div><h2 id="ft-search-title">Buchungssuche</h2><small>${ledger.label?.(month)||month} · Stichwort, ähnliche Begriffe und Betrag</small></div><button type="button" data-search-close aria-label="Suche schließen">×</button></div><input class="ft-search-input" type="search" placeholder="Betrag, Beschreibung, Kategorie oder Konto suchen …" aria-label="Buchungen durchsuchen"/><div class="ft-search-results" role="list"></div></div>`;
      this.shadowRoot.append(overlay);
      const input=overlay.querySelector('input'),results=overlay.querySelector('.ft-search-results');
      const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      const close=()=>{overlay.remove();this._closeSearch=null;};this._closeSearch=close;

      overlay.addEventListener('click',e=>{if(e.target===overlay||e.target.closest('[data-search-close]'))close();});
      const render=()=>{
        const query=input.value.trim();
        if(!this._searchNormalize(query)){results.innerHTML='<p>Suchbegriff oder Betrag eingeben.</p>';return;}
        const source=/^[+−-]/.test(query.trim())?(ledger.data.account_transactions||records):records;
        const found=source.map(t=>({t,score:this._searchScore(t,query)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||String(b.t.booked).localeCompare(String(a.t.booked))).slice(0,100);
        results.innerHTML=found.length?found.map(({t})=>`<button type="button" class="ft-search-result" data-search-id="${escape(t.id)}"><span><b>${escape(t.description)}</b><small>${escape(window.FTDisplayDate(t.booked,true))} · ${escape(t.category_name||(t.kind==='transfer'?'Umbuchung':'Ohne Kategorie'))} · ${escape(t.kind==='transfer'&&t.from_id&&t.to_id?`${ledger.transactionAccountLabel(t.from_id,t.from_name)} → ${ledger.transactionAccountLabel(t.to_id,t.to_name)}`:ledger.transactionAccountLabel(t.account_id,t.account_name))}</small></span><strong>${escape(ledger.money?.(t.amount_cents)||'')}</strong></button>`).join(''):'<p>Keine passenden Buchungen im ausgewählten Monat.</p>';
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
  const views={ledger:'monatsuebersicht',planning:'finanzplanung',analysis:'auswertungen',master:'stammdaten',closing:'abschluss',design:'design'};
  const favoriteChoices={planning:['planning','templates','annual'],analysis:['development','actual','interest','owners'],ledger:['overview','proposals','changes','balances'],master:['accounts','owners','categories','notifications']};
  const favoriteKey=(user,base)=>'ft_start_view_v1:'+user+':'+base;
  function readFavorite(user,base){try{const f=JSON.parse(localStorage.getItem(favoriteKey(user,base))||'null');return f&&favoriteChoices[f.view]?.includes(f.sub)?f:null;}catch(_){return null;}}
  let session=null;
  window.addEventListener('location-changed',()=>{if(session&&session.root&&!location.pathname.startsWith(session.root+'/')&&location.pathname!==session.root)session.exited=true;});
  class FinanceTrackerCard extends HTMLElement {
    setConfig(config){
      if(!Object.hasOwn(views,config.view))throw Error('Finance Tracker: view muss ledger, planning, analysis, master, closing oder design sein.');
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
      // A stale card from another native view must not create or consume the session.
      const path=location.pathname.replace(/\/$/,'');
      const root='/'+base;
      if(path!==root+'/'+views[view]&&!(view==='ledger'&&path===root))return;
      const newSession=!session||session.key!==key;
      if(newSession){
        session?.core.remove();
        const core=document.createElement(tag);core.dashboardMode=true;core.setAttribute('dashboard-mode','');session={key,core,root:'/'+base,exited:false};
      }
      const core=session.core;core._favoriteBase=base;
      const entering=newSession||session.exited;session.exited=false;
      if(entering){
        const favorite=readFavorite(this._hass.user.id,base);
        if(favorite){core._applyFavorite(favorite);if(core.ready)core.selectTab(favorite.view,{native:true});if(favorite.view!==view){history.replaceState(null,'',root+'/'+views[favorite.view]);window.dispatchEvent(new CustomEvent('location-changed',{detail:{replace:true}}));return;}}
      }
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
