/* Finance Tracker · Hauptnavigation, Hilfe und Darstellung */
(() => {
  // Plot coordinates stay in SVG units. Only data moves, never the outer viewport.
  window.FTBindZoom = root => root?.querySelectorAll('svg[data-zoom]').forEach(svg => {
    const data=svg.querySelector('[data-series-layer]');
    if(!data || svg.dataset.zoomBound)return;
    const [l,r,t,b,lo,hi,secondLo,secondHi]=svg.dataset.zoom.split(',').map(Number);
    if(!(r>l && b>t && hi>lo))return;
    svg.dataset.zoomBound='1';
    svg.style.touchAction='pan-y';
    const months=svg.dataset.periods.split(','), width=r-l,height=b-t;
    const axis=svg.nextElementSibling?.matches('.ft-trend-axis')?svg.nextElementSibling:null;
    const originals=[...svg.children].filter(n=>!['defs','title'].includes(n.localName)&&n!==data&&!(svg.classList.contains('ft-balance-svg')&&n.matches('text[y="12"]')));
    const make=(parent,name,attrs)=>{
      const el=document.createElementNS(svg.namespaceURI,name);
      for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
      parent.append(el);return el;
    };
    const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
    let z=1,dx=0,dy=0,start,tap,last,frame,box,grid,detailTimer;
    const arrows=[...data.querySelectorAll('.ft-balance-net-arrow')].map(el=>[el,el.getAttribute('transform')]);
    const draw=()=>{
      frame=0;
      if(z===1&&!box)return;
      if(!box){
        box=make(svg,'svg',{x:l,y:t,width,height,overflow:'hidden'});
        box.style.overflow='hidden';
        data.before(box);box.append(data);
        grid=make(svg,'g',{'pointer-events':'none','aria-hidden':'true'});
      }
      grid.replaceChildren();
      for(const el of originals)el.style.display=z===1?'':'none';
      if(axis)axis.style.visibility=z===1?'':'hidden';
      if(z===1){
        for(const [el,at] of arrows)el.setAttribute("transform",at);
        box.before(data);box.remove();grid.remove();box=grid=null;
        data.removeAttribute('transform');
        for(const c of data.querySelectorAll('circle[data-radius]'))c.setAttribute('r',c.dataset.radius);
        return;
      }
      data.setAttribute('transform','translate('+(dx-l)+' '+(dy-t)+') scale('+z+')');
      for(const [el,at] of arrows)el.setAttribute('transform',at+' scale('+1/z+')');
      for(const c of data.querySelectorAll('circle')){
        c.dataset.radius??=c.getAttribute('r');c.setAttribute('r',c.dataset.radius/z);
      }
      const balance=svg.classList.contains('ft-balance-svg');
      const label=(x,y,anchor,value,max)=>{
        const el=make(grid,'text',{x,y,'text-anchor':anchor});
        el.textContent=value;
        if(el.getComputedTextLength()>max){el.setAttribute('textLength',max);el.setAttribute('lengthAdjust','spacingAndGlyphs');}
      };
      for(let i=0;i<=4;i++){
        const y=t+i*height/4;
        const tick=(a,h)=>{
          const unit=balance&&Math.max(Math.abs(a),Math.abs(h))>=100000?100000:100;
          const v=(h-((y-dy)/z-t)*(h-a)/height)/unit;
          return v.toLocaleString('de-DE',{maximumFractionDigits:unit===100?2:3})+(balance||svg.closest('.ftir-chart')?'':' €');
        };
        make(grid,'line',{x1:l,x2:r,y1:y,y2:y,stroke:'currentColor','stroke-opacity':.23,'stroke-dasharray':'3 4'});
        if(balance){
          if(svg.querySelector('.ft-balance-secondary-axis'))label(l-4,y+3,'end',tick(secondLo,secondHi),l-6);
          if(svg.querySelector('[data-balance-bar],.ft-balance-bar'))label(r+4,y+3,'start',tick(lo,hi),42);
        }else label(l-5,y+3,'end',tick(lo,hi),l-7);
      }
      const spans=axis?.querySelectorAll('span');
      months.forEach((m,i)=>{
        const base=spans?.[i]?parseFloat(spans[i].style.left)*3.6:l+width*(balance?(i+.5)/months.length:i/Math.max(1,months.length-1));
        const x=base*z+dx;
        if(x<l-.01||x>r+.01)return;
        const name=spans?.[i]?.textContent||svg.querySelectorAll('[data-balance-month-label]')[i]?.textContent||m.slice(5);
        const y=balance?Number(svg.querySelector('[data-balance-month-label]').getAttribute('y')):axis?svg.viewBox.baseVal.height+15:140;
        label(x,y,'middle',name,Math.min(23,2*(svg.viewBox.baseVal.width-x)-1));
        if(balance&&months[0].slice(0,4)!==months.at(-1).slice(0,4))label(x,y+13,'middle',m.slice(0,4),22);
      });
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(draw);};
    const pair=e=>{
      const [a,c]=e.touches;
      const p=new DOMPoint((a.clientX+c.clientX)/2,(a.clientY+c.clientY)/2).matrixTransform(svg.getScreenCTM().inverse());
      return {x:p.x,y:p.y,d:Math.max(1,Math.hypot(a.clientX-c.clientX,a.clientY-c.clientY))};
    };
    svg.addEventListener('touchstart',e=>{
      clearTimeout(detailTimer);start=tap=null;
      if(e.touches.length===1){const a=e.touches[0];tap={x:a.clientX,y:a.clientY,time:e.timeStamp};return;}
      last=null;
      if(e.touches.length!==2||!Array.from(e.touches).every(a=>svg.contains(a.target)))return;
      if(e.cancelable)e.preventDefault();
      start={...pair(e),dx,dy,z};
    },{passive:false});
    svg.addEventListener('touchmove',e=>{
      if(!start||e.touches.length!==2)return;
      if(e.cancelable)e.preventDefault();
      const p=pair(e);
      z=clamp(start.z*p.d/start.d,1,6);
      dx=clamp(p.x-(start.x-start.dx)*z/start.z,r*(1-z),l*(1-z));
      dy=clamp(p.y-(start.y-start.dy)*z/start.z,b*(1-z),t*(1-z));
      schedule();
    },{passive:false});
    svg.addEventListener('touchend',e=>{
      start=null;
      const a=e.changedTouches[0];
      if(tap&&!e.touches.length&&e.timeStamp-tap.time<300&&Math.hypot(a.clientX-tap.x,a.clientY-tap.y)<10){
        if(last&&e.timeStamp-last.time<350&&Math.hypot(last.x-tap.x,last.y-tap.y)<28&&z>1){
          if(e.cancelable)e.preventDefault();
          z=1;dx=dy=0;last=null;schedule();
        }else{
          last=tap;
          // A month popup would cover the second tap. Delay touch inspection only while zoomed.
          const month=e.target.closest?.('[data-account-month]');
          if(z>1&&month&&e.cancelable){
            e.preventDefault();
            detailTimer=setTimeout(()=>{if(month.isConnected)month.dispatchEvent(new MouseEvent('click',{bubbles:true}));},360);
          }
        }
      }
      tap=null;
    },{passive:false});
    svg.addEventListener('touchcancel',()=>{start=tap=last=null;});
  });

  // Normalize grouped German input only when the groups are unambiguous.
  // Formula tokens retain dot decimals, including intermediate precision.
  window.FTAmountText = (value, formula = false) => {
    let raw = String(value ?? '').trim().replace(/\s/g,'');
    if ((!formula || raw.includes(',')) && /^-?\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(raw)) {
      raw = raw.replace(/\./g,'');
    } else if (raw.includes('.') && raw.includes(',')) {
      return '';
    }
    return raw.replace(',','.');
  };
  // Display only; date inputs, sorting, IDs and API payloads retain ISO values.
  window.FTDisplayDate = (value, short = false) => {
    const raw = String(value ?? '');
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    return m ? `${m[3]}.${m[2]}.${short ? '' : m[1]}` : raw;
  };
  // The unscoped command remains available during a rolling frontend update.
  window.FTReadPlanning = async (hass, month, scope) => {
    const request = {type:'finance_tracker/planning_v3', month};
    try { return await hass.callWS({...request,scope}); }
    catch (error) {
      if (error?.code !== 'invalid_format') throw error;
      return hass.callWS(request);
    }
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
  const spacingLabels={heading:'Hauptüberschriften',subtitle:'Unterüberschriften',tile:'Kacheltitel',button:'Buttonbeschriftungen',body:'Allgemeine Texte',number:'Zahlen und Beträge'};
  const designDefaults={spacing:Object.fromEntries(Object.keys(spacingLabels).map(k=>[k,0])),card_title:'inside',profile:'elegant',font:'system',card_shadow:true,button_shadow:true,card_shadow_intensity:25,button_shadow_intensity:25,shadow_scale:2,custom:null};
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
      '--ft-background':glass?"linear-gradient(rgb(5 10 31 / 34%),rgb(5 10 31 / 34%)),url('/api/finance_tracker/ui/glass-background.webp?v=4_6_1') center top / cover fixed":studio?'radial-gradient(circle, rgb(160 185 255 / 15%) 1px, transparent 1.5px) 0 0 / 18px 18px, radial-gradient(ellipse at 85% 12%, rgb(76 65 168 / 50%), transparent 48%), radial-gradient(ellipse at 15% 90%, rgb(178 48 141 / 24%), transparent 45%), linear-gradient(150deg,var(--ft-start),var(--ft-end))':'linear-gradient(150deg,var(--ft-start),var(--ft-end))',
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
    // Opaque text backing keeps the contrast independent of glass and wallpaper.
    const framed=settings.card_title==='frame';
    Object.assign(vars,{
      '--ft-title-bg':d.card,
      '--ft-title-ink':vars[framed?'--ft-card-text':'--ft-card-muted'],
      '--ft-title-edge':framed?'1px solid '+ftReadable(d.line||'#83909d',d.card,3):'0',
      '--ft-title-pad':framed?'3px 9px':'0',
      '--ft-title-case':framed?'none':'uppercase',
      '--ft-title-spacing':framed?'normal':'.12em',
      '--ft-title-size':framed?'14px':'12px',
      '--ft-title-weight':framed?'600':'400',
      '--ft-title-float':framed?'none':'left',
      '--ft-title-gap':framed?'0px':'10px',
      '--ft-title-shift':framed?'-14px':'0px',
      '--ft-title-space':framed?'14px':'0px',
      '--ft-title-separation':framed?'26px':'0px',
      '--ft-title-frame-top':framed?'initial':'0px'
    });
    vars['--ft-text']=vars['--ft-card-text'];
    vars['--ft-secondary']=vars['--ft-card-muted'];
    for(const key of Object.keys(spacingLabels)){
      const value=settings.spacing?.[key]??0;
      vars['--ft-space-'+key]=value+'px';
    }
    const tile=settings.spacing?.tile??0;
    if(tile)vars['--ft-title-spacing']=framed?tile+'px':'calc(.12em + '+tile+'px)';
    for(const [key,value] of Object.entries(vars))element.style.setProperty(key,value);
    element.dataset.ftProfile=settings.profile;
    element.dataset.ftCardShadow=cardLevel===0?'off':'on';
    element.dataset.ftButtonShadow=buttonLevel===0?'off':'on';
  }
  window.FTDesign={spacingLabels,defaults:designDefaults,fonts:ftFonts,fontNames:ftFontNames,profiles,contrast,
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

  // HA2.0 safe-area contract. HA's resolved inset takes precedence over the
  // companion app's raw inset and the standard browser environment. In-flow
  // content uses only the uncovered part; viewport dialogs use the full inset.
  const safeEdges=['top','right','bottom','left'];
  const safeTokens=safeEdges.map(side=>`--ft-safe-${side}:max(0px,var(--safe-area-inset-${side},var(--app-safe-area-inset-${side},env(safe-area-inset-${side},0px))));`).join('');
  const safeBox=(gap)=>safeEdges.map(side=>`calc(var(--ft-safe-${side},0px) + ${gap})`).join(' ');
  const safeHeight=(gap)=>`max(0px,calc(100dvh - var(--ft-safe-top,0px) - var(--ft-safe-bottom,0px) - ${gap} - ${gap}))`;
  const safeWidth=(gap)=>`max(0px,calc(100vw - var(--ft-safe-left,0px) - var(--ft-safe-right,0px) - ${gap} - ${gap}))`;
  window.FTSafeAreaNativeStyles=`
    dialog.ftd-modal{${safeTokens}position:fixed!important;inset:${safeBox('8px')}!important;margin:auto!important;max-height:min(92dvh,${safeHeight('8px')})!important;max-width:${safeWidth('8px')}!important;box-sizing:border-box!important}
    dialog.ftd-modal .ftd{max-height:min(92dvh,${safeHeight('8px')})!important}
  `;
  window.FTSafeAreaStyles=`
    :host{${safeTokens}}
    :is(main.wrap,.ft-design-preview,.help-body,.ft-dock-body,.ftd-modal){letter-spacing:var(--ft-space-body,0px);overflow-wrap:anywhere}
    :is(button,.ft-space-button){letter-spacing:var(--ft-space-button,0px)!important}
    :is(input,textarea,select){letter-spacing:var(--ft-space-body,0px)}
    :is(.ft-page-head,.header,.head,.ft-design-preview) .title{letter-spacing:calc(-.5px + var(--ft-space-heading,0px))!important}
    :is(.ft-page-head,.header,.head,.ft-design-preview) .sub{letter-spacing:var(--ft-space-subtitle,0px)!important}
    :is(.ft-month-flow td,.ft-balance-total,.ft-balance-row>strong,.owner-value strong,.ft-balance-tail strong,.ft-balance-tail small,.ft-actual-kpi-grid strong,.ft-trend-heading strong,.ftir-kpi strong,.ft-spacing-row output,.ft-change-grid strong,.ft-month-assignment strong,.ft-sample-line strong,.ft-trend-amount,.ft-change-amount,.ft-compact-amount,.ft-unassigned-amount,.ft22-amount-line,.ft22-position-sums,.ftir-money,.ftir-sum,.owner-totals,.plan-actual-numbers,.proposal-amount,.compact-number,.ft-account-popup-total,.ft-actual-kpi-line strong,.ft-amount,.amount,.money,input[inputmode=decimal],input[type=number],.ft-spacing-value){letter-spacing:var(--ft-space-number,0px)!important;font-variant-numeric:tabular-nums}
    svg text,ha-icon,.ft-list-group-symbol,.ha-sidebar-toggle,.ft-header-actions button{letter-spacing:normal!important}
    .ft-month-flow td{white-space:normal!important;overflow-wrap:anywhere}
    .ft-design-preview .ft-space-tile{letter-spacing:var(--ft-title-spacing,normal)!important;text-transform:var(--ft-title-case,uppercase)}
    /* Backdrops retain full-viewport coverage; only the interactive surfaces
       are restricted. Each independent overlay applies the inset once. */
    :is(.help-overlay,#ft-context-search,#ft-booking-search,.account-modal,.proposal-afterwork-modal,.picker-overlay,.draft-overlay,.match-overlay,.ft-month-overlay,.month-overlay):not([hidden]){
      --ft-overlay-gap:12px;box-sizing:border-box!important;padding:${safeBox('var(--ft-overlay-gap)')}!important;
    }
    .help-overlay:not([hidden]){--ft-overlay-gap:clamp(4px,1vw,12px)}
    :is(.account-modal,.proposal-afterwork-modal,.picker-overlay):not([hidden]){--ft-overlay-gap:14px}
    :is(.ft-month-overlay,.month-overlay):not([hidden]){--ft-overlay-gap:10px}
    :is(.help-dialog,.ft-context-dialog,.ft-search-dialog,.account-dialog,.proposal-afterwork-dialog,.picker-dialog,.draft-dialog,.match-dialog,.ft-month-dialog,.month-dialog){
      box-sizing:border-box!important;min-height:0;min-width:0;max-width:100%;
      max-height:min(var(--ft-dialog-preferred-height,100dvh),${safeHeight('var(--ft-overlay-gap,12px)')})!important;
    }
    .ft-context-dialog,.ft-search-dialog{--ft-dialog-preferred-height:min(85dvh,780px)}
    .account-dialog{--ft-dialog-preferred-height:min(82dvh,720px)}
    .proposal-afterwork-dialog{--ft-dialog-preferred-height:min(88dvh,760px)}
    .picker-dialog{--ft-dialog-preferred-height:min(85dvh,720px)}
    .draft-dialog{--ft-dialog-preferred-height:90dvh}
    .match-dialog{--ft-dialog-preferred-height:min(85dvh,700px)}
    :is(.ft-month-dialog,.month-dialog){--ft-dialog-preferred-height:calc(100dvh - 24px)}
    /* Native top-layer dialogs use their own viewport rectangle, not the
       surrounding HA panel. Auto margins center them inside that rectangle. */
    dialog:is(.ft-interest,.owner-dialog,.sim-report){
      position:fixed!important;inset:${safeBox('8px')}!important;margin:auto!important;
      max-height:min(var(--ft-native-dialog-height,92dvh),${safeHeight('8px')})!important;
      max-width:${safeWidth('8px')}!important;box-sizing:border-box!important;
    }
    dialog.ft-interest{--ft-native-dialog-height:min(90dvh,760px)}
    dialog.owner-dialog{--ft-native-dialog-height:85dvh}
    dialog.sim-report{--ft-native-dialog-height:100dvh;height:${safeHeight('8px')}!important}
    /* A filtered ancestor establishes a containing block for fixed elements.
       Disable blur only while the quick booking is open, including its scrim. */
    .quick-panel:has(.ft22-quick-modal){backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
    .wrap .quick-panel .quick-create.ft22-quick-modal{
      --ft-quick-gap:max(8px,4dvh);--ft-quick-width:620px;
      inset:calc(var(--ft-safe-top,0px) + var(--ft-quick-gap)) max(calc(var(--ft-safe-right,0px) + 8px),calc((100vw - var(--ft-quick-width))/2)) calc(var(--ft-safe-bottom,0px) + var(--ft-quick-gap)) max(calc(var(--ft-safe-left,0px) + 8px),calc((100vw - var(--ft-quick-width))/2))!important;
      box-sizing:border-box!important;max-height:${safeHeight('var(--ft-quick-gap)')}!important;
    }
    @media(max-height:520px){.wrap .quick-panel .quick-create.ft22-quick-modal{--ft-quick-gap:6px;--ft-quick-width:680px}}
    /* The quick dialog has already accounted for the navigation bar. */
    .wrap .quick-panel .ft22-quick-modal .ft22-quick-footer{padding-bottom:2px!important}
    .help-head,.ft-search-head,.ft-context-head{min-width:0}
    .help-dialog .help-nav{max-height:min(42dvh,calc(${safeHeight('var(--ft-overlay-gap,12px)')} * .42))}
    @media(orientation:landscape) and (max-height:520px){.help-dialog .help-nav{max-height:100%}}
    .help-head>div,.ft-search-head>div,.ft-context-head>div{min-width:0;overflow-wrap:anywhere}
    @media(max-width:360px){.help-head{flex-wrap:wrap;gap:6px}.help-head>div{flex:1 1 100%}.help-head button[data-help-close]{margin-left:auto}}
  `;
  // Only the unified shell adjusts its normal-flow bounds. Child roots inherit
  // the measured residuals; they must never inset themselves a second time.
  window.FTSafeAreaShellStyles=`
    :host{box-sizing:border-box;padding-top:var(--ft-flow-top,0px);padding-right:var(--ft-flow-right,0px);padding-left:var(--ft-flow-left,0px)}
    .bar{top:var(--ft-scroll-safe-top,0px)!important}
    .ft-safe-probe{position:fixed;inset:0 auto auto 0;width:0;height:0;box-sizing:content-box!important;padding:${safeBox('0px')};visibility:hidden;pointer-events:none;overflow:hidden}
  `;
  const nonnegative=value=>Math.max(0,Number(value)||0);
  // Pure geometry helper, also used by the regression fixture. scrollTop is
  // included so a normal page scroll does not create/remove layout padding.
  window.FTSafeAreaGeometry=(insets,host,port,viewportWidth,scrollTop=0,viewportHeight=0)=>{
    const top=nonnegative(insets.top),left=nonnegative(insets.left),right=nonnegative(insets.right);
    return {
      flowTop:Math.max(0,top-Math.max(0,port.top,host.top+nonnegative(scrollTop))),
      flowLeft:Math.max(0,left-Math.max(0,host.left)),
      flowRight:Math.max(0,right-Math.max(0,viewportWidth-host.right)),
      stickyTop:Math.max(0,top-Math.max(0,port.top)),
      scrollBottom:Math.max(0,nonnegative(insets.bottom)-Math.max(0,viewportHeight-(port.bottom??viewportHeight)))
    };
  };
  // The title selector is shared by the shell, all four panels and the preview.
  // A form group, account row or chart inside a card has no separate card surface.
  const tileLegend='fieldset:is(.panel,.ft22-position,.plan-actual-item,.closing-variance-item)>legend';
  const tileTitle=`:is(.panel:not(.draft-dialog)>h2,.panel>h3,.plan-status-card>.statusline>strong:first-child,
    .ft-actual-kind-head>span>h3,.panel:is(.ft-interest,.proposal-item)>.ftir-line:first-child>span:first-child>strong:first-child,.panel>div:first-child>h2,
    .panel>.top>h2,.panel>.top>div>h2,.panel>.top>div>.eyebrow:only-child,
    .panel>.statusline>.eyebrow,.panel>.eyebrow:first-child:not(:has(+h2)),
    .ft-chronicle-heading h2,.ft-design-head>h2,.ft-sample-heading>span:first-child,
    .help-section>h3,
    .panel>.statusline>.section-title)`;
  // Keep the original controls, event bindings and filter state in their own shadow root.
  // Only exclusions are shared. Source objects and edit payloads stay complete.
  const sessions=new Map();
  function selection(p){
    const uid=p._hass?.user?.id||p.getRootNode?.().host?._hass?.user?.id;
    const fresh=()=>({accounts:new Set(),categories:new Set(),missing:false});
    if(!uid)return p._localFilters??=fresh();
    if(!sessions.has(uid))sessions.set(uid,fresh());
    return sessions.get(uid);
  }
  const kindOf=k=>k==='transfer'?'saving_transfer':k;
  function category(c){
    const name=c?.filter_group_name||(c?.name?.includes(' · ')?c.name.split(' · ')[0]:'Weitere Kategorien');
    return [String(c?.filter_group_id??('name:'+name)),name];
  }
  function matches(p,t,withCategory=true){
    const s=selection(p);
    const ids=[t.account_id,t.from_id,t.to_id,t.to_account_id,...(Array.isArray(t.account_ids)?t.account_ids:[])].filter(x=>x!=null&&x!=='');
    if(ids.length){
      if(!ids.some(id=>!s.accounts.has(String(id))))return false;
    }else if(withCategory&&s.missing)return false;
    if(!withCategory||!s.categories.size)return true;
    const c=(p.filterOverview?.categories||p.data?.categories||[]).find(x=>String(x.id)===String(t.category_id));
    return !s.categories.has(kindOf(t.kind)+':'+(c?category(c)[0]:'uncategorized'));
  }
  const loadedFilters=new WeakMap();
  function load(p){
    const hass=p._hass;
    if(!hass?.user?.id||p.className==='ft-cube-preview')return;
    const s=selection(p);
    if(!loadedFilters.has(s)){
      const request=Promise.resolve().then(()=>hass.callWS({type:'finance_tracker/design',op:'get_filters'})).then(data=>{
        if(!data)return;
        s.accounts=new Set(data.accounts||[]);s.categories=new Set(data.categories||[]);
        s.missing=!!data.missing;s.explicit=!!data.explicit;s.periods=data.periods;s.year=data.year;
      }).catch(error=>{loadedFilters.delete(s);console.warn('FT Filter konnten nicht geladen werden',error);});
      loadedFilters.set(s,request);
    }
    return loadedFilters.get(s);
  }
  window.FTFilters={selection,matches,load,
    saveMonths(p){
      selection(p).periods={months:[...p.trendMonths],anchor:p.month};
    },
    restoreMonths(p){
      const range=selection(p).periods;
      if(!range||!p.month)return;
      p.trendMonths=new Set(range.months);
      p.trendYear=Number(p.month.slice(0,4));p.trendPage=2;
      if(p.section==='annual')p._annualAnchor=range.anchor;
      else if(range.anchor!==p.month)p.shiftDevelopmentSelection(range.anchor,p.month);
    },
    hydrate(p){
      const s=selection(p);
      p.accountTrendHidden=new Set(s.accounts);p.trendHidden=new Set(s.categories);
      p.unassignedTrendHidden=s.missing;p.unassignedTrendExplicit=!!s.explicit;
    },
    saveAccounts(p){
      Object.assign(selection(p),{accounts:new Set(p.accountTrendHidden),missing:p.unassignedTrendHidden,explicit:p.unassignedTrendExplicit});
    }
  };
  function groupedFilters(p,key,body,st){
    const dev=key==='development',s=selection(p),root=p.shadowRoot;
    const data=key==='interest'?p.interestReport:p.filterOverview||p.data;
    const cats=!['balances','audit','interest'].includes(key);
    const plans=['development','actual','planning','proposals','overview','summary'].includes(key);
    const wrap=document.createElement('div');
    wrap.className='ft-shared';
    body.append(wrap);
    const css=document.createElement('style');
    css.textContent='.ft-shared button{width:100%;min-width:0;min-height:44px;height:auto!important;white-space:normal;overflow-wrap:anywhere;padding:8px!important;font-size:14px}.ft-shared .fg-row{display:flex;gap:6px;margin:6px 0}.ft-shared .fg-row button:first-child,.ft-shared .fg-item{display:flex;align-items:center;justify-content:space-between;text-align:left;gap:6px}.ft-shared .fg-row button+button{flex:0 0 46px}.ft-shared .fg-item{margin:5px 0 5px 10px;width:calc(100% - 10px)}.ft-shared button[aria-pressed=true]{background:var(--ft-accent,#345195)!important;color:var(--fg-on)!important}.ft-shared small{white-space:normal;overflow-wrap:anywhere;color:inherit}.ft-shared .fg-actions{display:flex;gap:5px;margin:6px 0}.ft-shared .fg-actions button{font-size:13px}.ft-shared .fg-title{text-align:left;margin:6px 0}.ft-shared [hidden]{display:none!important}';
    wrap.append(css);
    const theme=window.FTDesign.themeFor(p.getRootNode().host?._preferences||window.FTDesign.current);
    wrap.style.setProperty('--ft-accent',theme.accent||'#345195');wrap.style.setProperty('--fg-on',window.FTDesign.contrast(theme.accent||'#345195'));
    const expanded=st.groups??=new Set();
    function btn(parent,text,fn,cls=''){
      const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=text;b.onclick=fn;parent.append(b);return b;
    }
    function box(parent,cls){const el=document.createElement('div');el.className=cls;parent.append(el);return el;}
    function commit(){
      st.scroll=body.scrollTop;
      if(dev){window.FTFilters.hydrate(p);p.redrawDevelopmentCharts();}
      else p.render();
    }
    if(['changes','audit'].includes(key)&&(p.historyAccount||p.historyOwner)){
      btn(wrap,'Direktauswahl aufheben',()=>{p.historyAccount='';p.historyOwner='';commit();},'fg-title');
    }
    function heading(b,icon,label){
      b.classList.add('ft-list-group-toggle');
      b.dataset.devFilter='shared-'+icon;
      b.innerHTML='<span><ha-icon></ha-icon><span></span></span><span class="ft-list-group-symbol" aria-hidden="true"></span>';
      b.querySelector('ha-icon').setAttribute('icon','mdi:'+icon);
      b.querySelector('span span').textContent=label;
    }
    if(key==='interest'){
      const year=btn(wrap,'',null,'fg-title');
      const controls=body.querySelector('.ftir-controls');
      const redraw=()=>{
        controls.hidden=!expanded.has('year');
        controls.style.setProperty('display',controls.hidden?'none':'flex','important');
        year.setAttribute('aria-expanded',String(!controls.hidden));
        heading(year,'calendar-month-outline','Jahresauswahl · '+(p.interestYear||p.interestReport?.year));
      };
      year.onclick=()=>{if(expanded.has('year'))expanded.delete('year');else expanded.add('year');redraw();};
      year.after(controls);redraw();
    }
    if(!dev&&key!=='interest'){
      const month=btn(wrap,'',null,'fg-title');
      heading(month,'calendar-month-outline','Monatsauswahl · 1/1');
      month.disabled=true;month.title='Monat in der Kopfzeile wählen';
      month.setAttribute('aria-expanded','false');
    }
    function list(field,title,groups){
      const hidden=s[field],ids=[...groups.values()].flatMap(m=>[...m.keys()]);
      if(!ids.length){
        return;
      }
      const isAccount=field==='accounts';
      const count=arr=>arr.filter(id=>!hidden.has(id)).length;
      function change(arr,op){
        for(const id of arr)if(op==='clear'||(op==='invert'&&!hidden.has(id)))hidden.add(id);else hidden.delete(id);
        if(isAccount){
          if(key==='changes'||key==='audit'){p.historyOwner='';p.historyAccount='';}
          if(arr===ids){s.accounts=hidden;s.explicit=op==='invert';s.missing=op==='clear'||(op==='invert'&&!s.missing);}
          else if(!s.explicit)s.missing=count(ids)!==ids.length;
        }
        commit();
      }
      function expand(b,container,k,label){
        const update=()=>{container.hidden=!expanded.has(k);b.setAttribute('aria-expanded',String(!container.hidden));if(label)heading(b,isAccount?'wallet-outline':'shape-outline',label);else b.innerHTML='<span class="ft-list-group-symbol" aria-hidden="true"></span>';};
        b.onclick=()=>{if(expanded.has(k))expanded.delete(k);else expanded.add(k);update();};update();
      }
      const top=btn(wrap,'',null,'fg-title'),area=box(wrap,'');
      expand(top,area,field,title+' · '+count(ids)+'/'+ids.length);
      const actions=box(area,'fg-actions');
      for(const [op,label] of [['all','Alle'],['invert','Umkehren'],['clear','Leeren']])btn(actions,label,()=>{if(op==='all'&&!dev)hidden.clear();change(ids,op);});
      for(const [name,items] of groups){
        const row=box(area,'fg-row'),arr=[...items.keys()],n=count(arr),all=n===arr.length;
        const b=btn(row,(all?'✓ ':n?'− ':'')+name,()=>change(arr,all?'clear':'all'));
        b.setAttribute('aria-pressed',all?'true':n?'mixed':'false');
        const badge=document.createElement('small');badge.textContent=n+'/'+arr.length;b.append(badge);
        const arrow=btn(row,'',null),children=box(area,'');
        arrow.setAttribute('aria-label',name+' ein- oder ausklappen');expand(arrow,children,field+':'+name,'');
        for(const [id,item] of items){
          const sub=btn(children,(hidden.has(id)?'':'✓ ')+item.name,()=>change([id],'invert'),'fg-item');
          sub.setAttribute('aria-pressed',String(!hidden.has(id)));
          if(item.color){const dot=document.createElement('span');dot.style.cssText='flex:none;width:10px;height:10px;border-radius:50%;border:1px solid currentColor';dot.style.background=item.color;sub.prepend(dot);}
          if(item.info){const info=document.createElement('small');info.textContent=item.info;sub.append(info);}
        }
      }
      if(isAccount&&plans)btn(area,'Planpositionen ohne Konto',()=>{s.explicit=true;s.missing=!s.missing;commit();}).setAttribute('aria-pressed',String(!s.missing));
    }
    function add(groups,name,id,item){if(!groups.has(name))groups.set(name,new Map());groups.get(name).set(String(id),item);}
    if(!dev){
      const groups=new Map();
      for(const a of data?.accounts||[]){
        const id=a.account_id??a.id,m=p.accountMeta?.[id]||{};
        add(groups,m.owner||a.owner||'Nicht zugeordnet',id,{name:m.display_name||a.name,info:m.bank||a.bank});
      }
      list('accounts','Kontenauswahl',new Map([...groups].sort(([a],[b])=>a.localeCompare(b,'de'))));
    }
    if(cats){
      const groups=new Map(),types={expense:'Ausgaben',income:'Einnahmen',saving_transfer:'Umbuchungen'};
      if(dev){
        for(const b of root.querySelectorAll('[data-dev-body="categories"] [data-trend-series]')){
          const id=b.dataset.trendSeries,name=types[id.split(':')[0]];if(!name)continue;
          add(groups,name,id,{name:b.querySelector('.ft-trend-name')?.textContent,info:b.querySelector('.ft-trend-amount')?.textContent,color:b.style.getPropertyValue('--series-color')});
          b.closest('.ft-trend-legend')?.style.setProperty('display','none','important');
        }
      }else{
        for(const [kind,label] of Object.entries(types)){
          for(const c of data?.categories||[])if(kindOf(c.kind)===kind){const [id,name]=category(c);add(groups,label,kind+':'+id,{name});}
          add(groups,label,kind+':uncategorized',{name:'Ohne Kategorie'});
        }
      }
      list('categories','Kategorieauswahl',groups);
    }
    if(dev){
      const refresh=()=>{if(!wrap.isConnected)return;const y=body.scrollTop;wrap.remove();groupedFilters(p,key,body,st);body.scrollTop=y;};
      p._refreshGroups=refresh;
    }
  }
  function mountFilters(panel,main){
    if(!main.querySelector||main.querySelector('.ft-dock'))return;
    const history=main.querySelector('.history-filters');
    let filters=main.querySelector('.ft-dev-filters')||history?.closest('section.panel')||
      main.querySelector('[data-ftir-report] .ftir-controls');
    const key=panel.tab||panel.section;
    const shared=['summary','balances','changes','audit','overview','proposals','owners','actual','planning','interest','development'].includes(key);
    if(shared&&!filters&&(!panel.tab||panel.data)&&!['development','interest'].includes(key))filters=document.createElement('div');
    if(!filters){if(panel._filterDock?.key!==key)panel._filterDock=null;return;}
    const state=panel._filterDock?.key===key?panel._filterDock:{key,open:false,scroll:0};
    panel._filterDock=state;
    const dock=document.createElement('div');
    dock.className='ft-dock';
    dock.innerHTML=`<div class="ft-dock-shade" aria-hidden="true"></div>
      <div class="ft-dock-track">
        <button type="button" class="ft-dock-handle" aria-controls="ft-filter-sheet" aria-haspopup="dialog">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18l-7 8v5l-4 2v-7z"/></svg>
        </button>
        <section id="ft-filter-sheet" role="dialog" aria-modal="true" aria-label="Filter">
          <div class="ft-dock-head"><strong>Filter</strong>
            <button type="button" data-reset title="Filter zurücksetzen" aria-label="Filter zurücksetzen"><ha-icon icon="mdi:restore"></ha-icon></button>
            <button type="button" data-save title="Filter speichern" aria-label="Filter speichern"><ha-icon icon="mdi:content-save-outline"></ha-icon></button>
            <button type="button" aria-label="Filter schließen" data-filter-close>×</button></div>
          <div role="status" hidden></div><div class="ft-dock-body"></div>
        </section>
      </div>`;
    const sheet=dock.querySelector('[role=dialog]'),body=dock.querySelector('.ft-dock-body');
    const handle=dock.querySelector('.ft-dock-handle'),close=dock.querySelector('[data-filter-close]');
    if(filters.matches('.ftir-controls')){
      body.classList.add('ft-interest');
      filters.style.width='100%';
    }
    body.append(filters);main.append(dock);
    if(shared)groupedFilters(panel,key,body,state);
    if(panel.editPosition||panel.addPlanOpen||panel.quickModal||panel.editId||panel.proposalEdit||panel.planLinkId||main.querySelector('#plan-actual-form')){
      dock.hidden=true;dock.style.setProperty('display','none','important');state.open=false;
    }
    const active=()=>{
      let on=false;
      if(history)on=[...history.querySelectorAll('select')].some(s=>s.value);
      else if(key==='interest')on=!!panel.interestOwner||Number(panel.interestYear||new Date().getFullYear())!==new Date().getFullYear();
      else if(key==="annual"||key==="development"){
        const defaults=panel.defaultMonths(new Date().toLocaleDateString('sv-SE').slice(0,7));
        const months=panel.trendMonths;
        on=!!months&&(months.size!==defaults.size||[...months].some(m=>!defaults.has(m)))||
          (key==='development'&&!!panel.accountFilterActive());
      }
      const s=selection(panel);
      if(shared)on=on||!!(history&&(panel.historyAccount||panel.historyOwner))||!!s.accounts.size||(!['balances','audit','interest'].includes(key)&&!!s.categories.size)||(['development','actual','planning','proposals','overview','summary'].includes(key)&&s.missing);
      handle.toggleAttribute('data-active',on);
      const label=(state.open?'Filter schließen':'Filter öffnen')+(on?' · Auswahl geändert':'');
      handle.title=label;handle.setAttribute('aria-label',label);
    };
    const show=(open,focus=true)=>{
      state.open=open;dock.toggleAttribute('data-expanded',open);
      sheet.toggleAttribute('open',open);sheet.inert=!open;
      handle.setAttribute('aria-expanded',String(open));active();
      if(focus)(open?close:handle).focus({preventScroll:true});
    };
    const save=dock.querySelector('[data-save]'),reset=dock.querySelector('[data-reset]');
    const status=sheet.querySelector('[role=status]');
    function notice(msg){status.hidden=!msg;status.textContent=msg||'';}
    notice(state.notice);delete state.notice;
    body.addEventListener('click',()=>notice(''),true);
    async function persist(clear){
      const hass=panel._hass||panel.getRootNode().host?._hass;
      if(!hass?.user?.id){notice('Anmeldung erforderlich');return;}
      const s=selection(panel);
      save.disabled=reset.disabled=true;
      try{
        const data=clear?{}:{accounts:[...s.accounts],categories:[...s.categories],missing:!!s.missing,explicit:!!s.explicit};
        if(!clear){
          if(['development','annual'].includes(key)&&panel.trendMonths){
            data.periods={months:[...panel.trendMonths],anchor:panel.month};
          }else if(s.periods)data.periods=s.periods;
          const year=key==='interest'?Number(panel.interestYear):s.year;
          if(year)data.year=year;
        }
        await hass.callWS({type:'finance_tracker/design',op:'save_filters',data});
        if(hass.user.id!==panel._hass?.user?.id&&panel._hass)return;
        loadedFilters.set(s,Promise.resolve());
        if(!clear){s.year=data.year;s.periods=data.periods;notice('Filter gespeichert');return;}
        Object.assign(s,{accounts:new Set(),categories:new Set(),missing:false,explicit:false,periods:null,year:null});
        const host=panel.getRootNode().host;
        const planning=host?.shadowRoot?.querySelector('#planning > *')||panel;
        const ledger=host?.shadowRoot?.querySelector('#ledger > *')||panel;
        ledger.historyAccount=ledger.historyOwner='';
        planning._trendMonths=planning._annualMonths=null;
        planning._annualAnchor=null;planning.interestOwner='';planning.interestYear=new Date().getFullYear();
        state.notice='Filter zurückgesetzt';state.scroll=0;
        if(key==='annual'||key==='interest')await panel.refresh();else panel.render();
      }catch(error){notice(clear?'Zurücksetzen fehlgeschlagen':'Speichern fehlgeschlagen');}
      finally{save.disabled=reset.disabled=false;}
    }
    save.onclick=()=>persist(false);reset.onclick=()=>persist(true);
    show(state.open,false);
    if(state.open)close.focus({preventScroll:true});
    body.scrollTop=state.scroll;
    body.addEventListener('scroll',()=>{state.scroll=body.scrollTop;},{passive:true});
    handle.onclick=()=>show(!state.open);
    close.onclick=dock.querySelector('.ft-dock-shade').onclick=()=>show(false);
    for(const type of ['change','click'])body.addEventListener(type,()=>requestAnimationFrame(()=>{
      if(dock.isConnected)active();
    }),true);
    let start;
    dock.addEventListener('touchstart',e=>{
      start=e.touches.length===1&&state.open&&!e.target.closest('.ft-trend-pages,input,select,textarea')?e.touches[0]:null;
    },{passive:true});
    dock.addEventListener('touchcancel',()=>start=null);
    dock.addEventListener('touchend',e=>{
      const end=e.changedTouches[0],origin=start;start=null;
      if(!origin||!end||origin.identifier!==end.identifier)return;
      const dx=end.clientX-origin.clientX;
      if(dx>48&&dx>1.5*Math.abs(end.clientY-origin.clientY)){
        if(e.cancelable)e.preventDefault();
        show(false);
      }
    },{passive:false});
  }
  const tileStyles=`
    /* Reserve the tab seam for the selected tab, even for wrapped captions. */
    main.wrap .ft-interest .ftir-report-panes{
      padding-block-start:calc(10px + var(--ft-title-space,0px))!important
    }
    main.wrap .ftir-report-panes [data-ftir-pane]>section.panel+section.panel{
      margin-block-start:var(--ft-title-separation,14px)!important
    }
    /* The owner rows are laid directly over HA's wallpaper. */
    main.wrap section.owner:has(>button[data-balance-owner]){
      background:var(--ft-card)!important;color:var(--ft-card-text)!important;
      border-radius:var(--ft-inset-radius)!important;margin:6px 0!important;overflow:hidden
    }
    main.wrap section.owner>button.owner-toggle[data-balance-owner],
    main.wrap section.owner>button.owner-toggle[data-balance-owner]>span,
    main.wrap section.owner>button.owner-toggle[data-balance-owner] .owner-value strong{
      color:var(--ft-card-text)!important;opacity:1!important
    }
    main.wrap section.owner>button.owner-toggle[data-balance-owner] small{
      color:var(--ft-card-muted)!important;opacity:1!important
    }
    main.wrap section.owner:has(>[data-balance-owner]) .ft-inflow:is(.ft-inflow-warning,.ft-inflow-missed){
      background:var(--ft-card)!important;opacity:1!important;color:var(--ft-card-warn)!important
    }
    main.wrap section.owner:has(>[data-balance-owner]) .ft-inflow.ft-inflow-missed{color:var(--ft-card-bad)!important}
    .ft-dock{position:fixed;inset:0;pointer-events:none;z-index:1100;overflow:hidden}
    .ft-dock-shade{position:absolute;inset:0;background:#07101d66;opacity:0;transition:opacity .2s}
    .ft-dock[data-expanded] .ft-dock-shade{opacity:1;pointer-events:auto}
    .ft-dock-track{position:absolute;right:0;top:50%;width:min(410px,calc(100% - 50px - var(--ft-safe-left,0px)));
      transform:translate(100%,-50%);transition:transform .24s cubic-bezier(.2,.8,.2,1);touch-action:pan-y pinch-zoom}
    .ft-dock[data-expanded] .ft-dock-track{transform:translate(0,-50%)}
    main.wrap .ft-dock button.ft-dock-handle{
      position:absolute;top:50%;right:100%;margin-top:-26px!important;display:grid!important;place-items:center;
      min-width:0!important;width:32px!important;height:52px!important;padding:0!important;pointer-events:auto;
      background:var(--ft-card)!important;color:var(--ft-card-text)!important;border:1px solid var(--ft-divider)!important;
      border-radius:14px 0 0 14px!important;box-shadow:-2px 3px 10px #0002!important
    }
    .ft-dock-handle[data-active]::after{content:'';position:absolute;top:6px;right:5px;width:8px;height:8px;border-radius:50%;background:var(--ft-card-accent)}
    .ft-dock #ft-filter-sheet{display:flex;flex-direction:column;box-sizing:border-box;
      max-height:calc(100dvh - 24px - 2 * max(var(--ft-safe-top,0px),var(--ft-safe-bottom,0px)));
      color:var(--ft-card-text);background:var(--ft-card);padding-right:var(--ft-safe-right,0px);
      border:1px solid var(--ft-divider);border-radius:16px 0 0 16px;visibility:hidden;transition:visibility 0s .25s}
    .ft-dock #ft-filter-sheet[open]{visibility:inherit;pointer-events:auto;transition:none;box-shadow:-6px 8px 32px #0003}
    .ft-dock-head{display:flex;align-items:center;justify-content:space-between;padding:8px 10px 8px 16px;border-bottom:1px solid var(--ft-divider)}
    .ft-dock-head strong{font-size:17px;margin-right:auto}
    .ft-dock-head{gap:6px}
    main.wrap .ft-dock-head button{width:40px!important;height:40px!important;min-height:40px!important;padding:0!important;--mdc-icon-size:21px}
    #ft-filter-sheet>[role=status]:not([hidden]){padding:5px 16px;font-size:13px}
    main.wrap #ft-filter-sheet [data-dev-filter]{display:flex!important;align-items:center!important;justify-content:space-between!important;margin:0!important;padding:6px 8px!important;width:100%!important;min-height:44px!important;font:inherit!important;font-size:14px!important;background:transparent!important;color:var(--ft-card-text)!important;border:0!important;border-bottom:1px solid var(--ft-divider)!important;border-radius:0 0 10px 10px!important;box-shadow:none!important}
    #ft-filter-sheet [data-dev-filter]>span:first-child{display:flex;align-items:center;gap:7px;--mdc-icon-size:18px}
    #ft-filter-sheet [data-dev-filter]:disabled{opacity:.52!important;cursor:default}
    #ft-filter-sheet .ft-dev-filters,#ft-filter-sheet .ft-shared{display:grid;gap:0;min-width:0}
    #ft-filter-sheet .ft-dev-filter{border:0!important;padding:0!important}
    #ft-filter-sheet .fg-row button+button{display:grid;place-items:center}
    #ft-filter-sheet .history-filters:empty{display:none!important}
    main.wrap .ft-dock-head button[data-filter-close]{width:40px;height:40px;font-size:22px;padding:0!important}
    .ft-dock-body{min-height:0;overflow:auto;overscroll-behavior:contain;padding:12px}
    main.wrap .ft-dock-body>.panel{padding:0!important;margin:0!important;border:0!important;box-shadow:none!important;background:none!important}
    main.wrap .ft-dock-body .history-filters{grid-template-columns:minmax(0,1fr)!important}
    main.wrap .ft-dock-body .history-filters>label{grid-column:1!important}
    .ft-dock-body .ftir-controls{flex-direction:column;align-items:stretch}
    .ft-dock-body .ftir-controls .ftir-picker{flex:auto}
    .ft-dock-shade{touch-action:none}
    .ft-dock-handle{touch-action:manipulation}
    .ft-dock .ft-dev-account-actions button,.ft-dock .ft-dev-account-chip{min-height:40px!important}
    @media(max-width:420px){
      main.wrap .ft-dock-body .ft-dev-account-grid{grid-template-columns:minmax(0,1fr)}
      main.wrap .ft-dock-body .ft-trend-selection .month-chip{height:34px;min-height:34px}
    }
    @media(prefers-reduced-motion:reduce){.ft-dock *{transition:none!important}}

    :is(main.wrap,.ft-design-preview,.help-section,:host) :is(${tileTitle},${tileLegend}),
    .help-section>h3 {
      box-sizing:border-box!important;min-inline-size:0;max-inline-size:100%!important;
      font-family:var(--ft-font,inherit)!important;font-size:var(--ft-title-size,12px)!important;
      line-height:1.4!important;font-weight:var(--ft-title-weight,400)!important;
      letter-spacing:var(--ft-title-spacing,.12em)!important;text-transform:var(--ft-title-case,uppercase)!important;
      text-align:left!important;white-space:normal!important;overflow-wrap:anywhere!important;
      color:var(--ft-title-ink,inherit)!important;background:var(--ft-title-bg,transparent)!important;
      border:var(--ft-title-edge,0)!important;border-radius:9px!important;padding:var(--ft-title-pad,0)!important;
      text-shadow:none!important;opacity:1!important;box-shadow:none!important;
    }
    main.wrap ${tileLegend} {
      float:var(--ft-title-float,none);grid-column:1/-1;align-self:start;
      margin:0 0 var(--ft-title-gap,0px)!important;inline-size:fit-content!important;
    }
    main.wrap ${tileLegend}+*{clear:both}
    main.wrap fieldset:is(.panel,.ft22-position,.plan-actual-item)::before{
      top:var(--ft-title-frame-top,var(--ft-frame-top,-.65em))
    }
    main.wrap ${tileLegend} :is(strong,button.ft22-title-button){
      color:inherit!important;font:inherit!important;text-transform:inherit!important;letter-spacing:inherit!important;
      text-align:inherit!important;white-space:normal!important;overflow-wrap:anywhere!important
    }
    main.wrap section.panel:not(.draft-dialog,.ft-owner-group):has(>h2,>h3,>.eyebrow,>.statusline>strong:first-child,>.ft-actual-kind-head,>.ftir-line:first-child,>.top h2,>.top .eyebrow:only-child,>.statusline .eyebrow,>.ft-chronicle-heading,>.ft-design-head,>.ft-sample-heading,>div:first-child>h2),
    .help-section:has(>h3){
      padding-block-start:12px!important;overflow:visible!important;
      margin-block-start:var(--ft-title-space,0px);
    }
    main.wrap>.panel:not(fieldset,.draft-dialog):has(>h2,>.top h2,>.statusline,>.ft-chronicle-heading,>.ft-design-head,>.eyebrow,>.ftir-line:first-child){
      margin-block-start:var(--ft-title-separation)!important
    }
    main.wrap .panel :is(.ft-actual-kind-head,.ftir-line:first-child):has(>span>h3,>span>strong:first-child){
      align-items:flex-start
    }
    main.wrap ${tileTitle},.help-section>h3{
      display:block;position:relative;inline-size:fit-content;
      top:var(--ft-title-shift,0px);margin:var(--ft-title-shift,0px) 0 calc(10px + var(--ft-title-shift,0px))!important;
    }
    main.wrap .ft-design-preview .ft-sample-card{padding-top:0!important;overflow:visible!important;margin-top:var(--ft-title-space)}
    main.wrap .ft-design-preview .ft-sample-heading{
      display:flex;gap:8px;align-items:flex-start;padding:12px 12px 0;background:none!important;border:0
    }
    main.wrap .ft-design-preview .ft-sample-heading>span:first-child{min-width:0}
    main.wrap .ft-design-preview .ft-sample-heading>.ft-sample-icon{margin-inline-start:auto}
    main.wrap .panel :is(.top,.statusline,.ft-chronicle-heading,.ft-design-head):has(h2,h3,.eyebrow,.plan-status-card>.statusline>strong){
      align-items:flex-start;gap:8px;flex-wrap:wrap
    }
    main.wrap .panel :is(.top,.ft-chronicle-heading)>div:has(h2){min-width:0;flex:1 1 125px}
    main.wrap .ft-title-options button[aria-pressed=true]::before{content:'✓ ';font-weight:700}
  `;
  window.FTBackgroundStyles = `
    ${tileStyles}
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
    .wrap :is(.category-tree .category-owner,.tpl-categories>.tpl-group,.ft-interest .ftir-owner-list>.ftir-owner-group,.ftir-group,.finish-details,.sim-account,.ft-debit-finding,.change-type-group,.findings-owner,.owner:has(>.owner-toggle):where(:not(:has(>[data-balance-owner]))),.plan-unmapped,.ft-owner-group:has(.ft-owner-toggle)){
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

    :is(.ft-page-head,.header) .title{font-size:23px!important;font-weight:760!important;line-height:1.18!important;letter-spacing:calc(-.5px + var(--ft-space-heading,0px))!important;margin:0 0 4px!important;overflow-wrap:anywhere}
    :is(.ft-page-head,.header) .sub{font-size:12px!important;line-height:1.35!important;margin:0!important;color:var(--ft-subheader-text)!important}
    [data-ft-dashboard-header] .ft-header-actions>button{display:inline-grid!important;place-items:center!important;flex:0 0 32px!important;box-sizing:border-box!important;width:32px!important;min-width:32px!important;height:32px!important;min-height:32px!important;padding:0!important;border-radius:50%!important;align-self:center!important}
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
    const openDialog=({title='Finance Tracker',message='',kind='confirm',value='',confirmText, cancelText='Abbrechen', options=[], finding=null,inputMode=''})=>new Promise(resolve=>{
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
${window.FTSafeAreaNativeStyles}</style><section class="ftd"><header class="ftd-head"><div class="ftd-kicker">Finance Tracker</div><div class="ftd-title"></div><button type="button" class="ftd-close" aria-label="Schließen">×</button></header><div class="ftd-body"><div class="ftd-message"></div></div><div class="ftd-actions"></div></section>`;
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
      if(kind==='prompt'){input=document.createElement('input');input.className='ftd-input';input.value=value??'';input.autocomplete='off';if(inputMode)input.inputMode=inputMode;body.appendChild(input);}
      const stackChanged=()=>window.dispatchEvent(new Event('ft-dialog-stack-change'));
      const finish=result=>{if(dlg.open)dlg.close();dlg.remove();resolve(result);queueMicrotask(stackChanged);};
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
        document.body.appendChild(dlg);dlg.showModal();stackChanged();
        queueMicrotask(()=>(body.querySelector('input[type=search]')||list.querySelector('[aria-pressed=true]')||list.firstElementChild||cancel).focus());
        return;
      }
      if(kind!=='alert'){const cancel=document.createElement('button');cancel.type='button';cancel.textContent=cancelText;cancel.addEventListener('click',()=>finish(kind==='prompt'?null:false));actions.appendChild(cancel);}
      const ok=document.createElement('button');ok.type='button';ok.className='primary';ok.textContent=confirmText||(kind==='prompt'?'Übernehmen':kind==='alert'?'OK':'Bestätigen');ok.addEventListener('click',()=>finish(kind==='prompt'?input.value:true));actions.appendChild(ok);
      dlg.addEventListener('cancel',e=>{e.preventDefault();finish(kind==='prompt'?null:kind==='alert'?true:false);});
      document.body.appendChild(dlg);dlg.showModal();stackChanged();queueMicrotask(()=>{(input||ok).focus();});
    });
    window.FTDialog={
      choose:(title,options,value,opts={})=>openDialog({title,options,value,kind:'choose',...opts}),
      confirm:(title,message,opts={})=>openDialog({title,message,kind:'confirm',...opts}),
      prompt:(title,message,opts={})=>openDialog({title,message,kind:'prompt',value:opts.value??'',...opts}),
      alert:(title,message,opts={})=>openDialog({title,message,kind:'alert',...opts})
    };
  }
  // Use HA's authenticated admin WebSocket commands, never direct storage writes.
  const dashboardPath='dashboard-finanzen';
  const resourcePath='/api/finance_tracker/ui/main.js';
  const buildVersion='4.6.1';
  const servedVersion='__FT_MANIFEST_VERSION__';
  const assetVersion=buildVersion.replace(/[.-]/g,'_');
  const resourceUrl=resourcePath+'?v='+assetVersion;
  const initialDashboard={"title":"Finanzen","views":[{"title":"Monat","path":"monatsuebersicht","icon":"mdi:wallet","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"ledger","dashboard_path":"dashboard-finanzen"}]},{"title":"Buchungen","path":"buchungen","icon":"mdi:book-open-variant","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"bookings","dashboard_path":"dashboard-finanzen"}]},{"title":"Planung","path":"finanzplanung","icon":"mdi:chart-line","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"planning","dashboard_path":"dashboard-finanzen"}]},{"title":"Entwicklung","path":"auswertungen","icon":"mdi:chart-areaspline","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"analysis","dashboard_path":"dashboard-finanzen"}]},{"title":"Monatsabschluss","path":"abschluss","icon":"mdi:clipboard-check-outline","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"closing","dashboard_path":"dashboard-finanzen"}],"subview":true},{"title":"Einstellungen","path":"stammdaten","icon":"mdi:database","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"master","dashboard_path":"dashboard-finanzen"}],"subview":true},{"title":"Jahresplanung · Abschlüsse","path":"abschlussuebersicht","icon":"mdi:calendar-check","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"annual","dashboard_path":"dashboard-finanzen"}],"subview":true},{"title":"Design","path":"design","icon":"mdi:palette-outline","type":"panel","cards":[{"type":"custom:finance-tracker-card","view":"design","dashboard_path":"dashboard-finanzen"}],"subview":true}]};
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
      const expected=created=>created?initialDashboard.views:initialDashboard.views.filter(view=>['auswertungen','design','buchungen','abschlussuebersicht'].includes(view.path));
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
          
          const rootView=cardView=>current.views.find(view=>(view.cards||[]).some(card=>card.type==='custom:finance-tracker-card'&&card.view===cardView));
          const master=rootView('master'),ledger=rootView('ledger');
          // Existing user dashboards are never reconstructed if the Finance Tracker origin cannot be verified.
          if(!created&&(!master&&!ledger))throw Error('Das vorhandene Dashboard konnte nicht eindeutig dem Finance Tracker zugeordnet werden.');
          const additions=missing.map(template=>{
            const view=structuredClone(template);
            // Design is a personal preference for all users of the monthly overview, not an administrative setting.
            const source=['design','buchungen','abschlussuebersicht'].includes(template.path)?(ledger||master):template.path==='auswertungen'?(master||ledger):null;
            if(source&&Object.hasOwn(source,'visible'))view.visible=structuredClone(source.visible);
            return view;
          });
          // Only adapt canonical single-card FT views. Custom titles/layouts remain untouched.
          const legacy={ledger:'Monatsübersicht',planning:'Finanzplanung',analysis:'Auswertungen',master:'Stammdaten',closing:'Abschluss',design:'Design'};
          const adapted=current.views.map(view=>{
            const template=initialDashboard.views.find(t=>t.path===view.path);
            const c=view.cards?.[0],key=template?.cards[0].view;
            if(!template||view.type!=='panel'||view.cards?.length!==1||c?.type!=='custom:finance-tracker-card'||c.view!==key||c.dashboard_path!==dashboardPath)return view;
            if(view.title!==legacy[key]&&view.title!==template.title)return view;
            return {...view,title:template.title,...(template.subview?{subview:true}:{})};
          });
          const next=[...adapted,...additions];
          // Insert the new booking route directly after the monthly view, leaving custom views in order.
          const bookIndex=next.findIndex(v=>v.path==='buchungen'),monthIndex=next.findIndex(v=>v.path==='monatsuebersicht');
          if(bookIndex>=0&&monthIndex>=0&&bookIndex!==monthIndex+1&&additions.some(v=>v.path==='buchungen')){const [book]=next.splice(bookIndex,1);next.splice(next.findIndex(v=>v.path==='monatsuebersicht')+1,0,book);}
          if(JSON.stringify(next)===JSON.stringify(current.views))return;
          const latest=await readConfig();
          if(JSON.stringify(current)!==JSON.stringify(latest))continue;
          await saveConfig({...current,views:next});
          // HA may normalize or delay the stored config; only report success after reading it back.
          const verified=await readConfig();if(!missingViews(verified,wanted).length&&next.every(v=>verified.views.some(x=>x.path===v.path&&x.title===v.title&&Boolean(x.subview)===Boolean(v.subview))))return;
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
  const cubeMainViews=['ledger','bookings','planning','analysis'];
  const cubeTransform=(angle,width)=>`perspective(${Math.max(700,width*2.15)}px) translateZ(${-width/2}px) rotateY(${angle}deg) translateZ(${width/2}px)`;
  // Plots use taps. Only controls with a competing drag or horizontal scroll own the swipe.
  const cubeBlocked='.ft-dock,input,textarea,select,option,label,[contenteditable]:not([contenteditable=false]),[draggable=true],[role=slider],canvas,.ft-trend-pages,.owner-chart,.owner-flow-overlay,dialog,[role=dialog],form';
  const tag = 'finance-tracker-unified-panel-v452';
  if (customElements.get(tag)) return;
  class Unified extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({mode:'open'});
      this.active='ledger'; this.analysisSubview='development'; this.planningSubview='planning'; this.ledgerSubview='summary'; this.bookingSubview='changes'; this.masterSubview='accounts'; this.ready=false; this.started=false;
      this.error=''; this._hass=null;
      this._historyKey=Math.random().toString(36).slice(2);
      this._origins=new WeakMap();
      this._pop=e=>this._handlePop(e);
      this._dialogStackChanged=()=>this._syncOverlays();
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
      this._layers.observe(this.shadowRoot,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','open']});
      window.addEventListener('popstate',this._pop);
      window.addEventListener('ft-dialog-stack-change',this._dialogStackChanged);
      document.addEventListener('keydown',this._keys,true);
      this._installCubeGestures();
      this._headerCollapsed=false;
      this._scrollOrigin=null;
      this._scrollAnchor=0;
      this._lastDirection=0;
      this._headerTransitionUntil=0;
      this._scrollListener=e=>this._handleHeaderScroll(e);
      // One capture listener; window + document listeners caused duplicate/conflicting samples.
      document.addEventListener('scroll',this._scrollListener,{capture:true,passive:true});
      this._syncHeader();
      this._startSafeArea();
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
      this._nativeMenuStyle?.remove();this._nativeMenuStyle=null;
      this._cubeTouch=null;
      if(this._cubeRun&&!this._cubeRun.committed)this._cancelCube();
      document.removeEventListener('scroll',this._scrollListener,true);
      this._stopSafeArea();
      this._layers.disconnect();this._trigger=null;this._watcher?.destroy();this._watcher=null;this._overlay=null;
      window.removeEventListener('popstate',this._pop);
      window.removeEventListener('ft-dialog-stack-change',this._dialogStackChanged);
      this._backGuardPath=null;this._guardReleasing=false;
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
    _loadCubeRoutes(){
      if(!this.dashboardMode)return Promise.resolve(cubeMainViews);
      const key=this._hass?.user?.id+':'+(this._favoriteBase||dashboardPath);
      if(this._cubeRouteKey!==key){this._cubeRouteKey=key;this._cubeRoutes=null;this._cubeRouteRead=null;this._cubeRouteTime=0;}
      if(this._cubeRouteRead)return this._cubeRouteRead;
      if(Date.now()-this._cubeRouteTime<30000)return Promise.resolve(this._cubeRoutes);
      const read=this._visibleRoutes(true).then(visible=>{
        if(this._cubeRouteKey!==key)return null;
        const map={monatsuebersicht:'ledger',buchungen:'bookings',finanzplanung:'planning',auswertungen:'analysis'};
        this._cubeRoutes=visible?[...visible].map(p=>map[p]).filter(Boolean):null;
        this._cubeRouteTime=Date.now();return this._cubeRoutes;
      }).finally(()=>{if(this._cubeRouteRead===read)this._cubeRouteRead=null;});
      this._cubeRouteRead=read;return read;
    }
    _cubeTarget(direction,routes){
      const order=routes||(!this.dashboardMode?cubeMainViews:[]),index=order.indexOf(this.active);
      return index<0?null:order[index+direction]||null;
    }
    _cubeAvailable(){
      if(!this.ready||!this.isConnected||!cubeMainViews.includes(this.active)||this._topOverlay())return false;
      const panel=this.shadowRoot.querySelector('#content>section:not([hidden])>*');
      // View swipes must not discard an inline editor or a pending dialog.
      return !!panel&&!['editId','proposalEdit','proposalAfterwork','quickModal','quickExpanded','editPosition','addPlanOpen','showDraftPicker','showTemplateEditor','editor','pickerOpen','matchPosition'].some(k=>panel[k]);
    }
    _cubeSafePath(event,content){
      for(const node of event.composedPath()){
        if(node===content)break;
        if(node?.matches?.(cubeBlocked))return false;
        if(node?.clientWidth>0&&node.scrollWidth>node.clientWidth+3&&typeof getComputedStyle==='function'&&/^(auto|scroll|overlay)$/.test(getComputedStyle(node).overflowX))return false;
      }
      return true;
    }
    _syncCubeGestureMode(){
      const content=this.shadowRoot.getElementById?.('content');
      if(content)content.toggleAttribute?.('data-ft-cube-enabled',this.ready&&cubeMainViews.includes(this.active)&&!this._topOverlay());
    }
    _installCubeGestures(){
      const content=this.shadowRoot.getElementById?.('content');
      if(!content||content._ftCubeBound)return;
      content._ftCubeBound=true;
      const eligible=e=>!this._cubeRun&&this._cubeAvailable()&&this._cubeSafePath(e,content);
      // Android implicitly captures a touch pointer on the original child. Taking
      // that capture on #content emits lostpointercapture on the child, bubbling
      // here and falsely cancelling the swipe. Use the original touch stream
      // for fingers; it follows the initial target across the visual overlay.
      const opts={capture:true,passive:false};
      const begin=(e,t,id,kind)=>{
        if(this._cubeTouch||!eligible(e))return;
        const w=document.documentElement.clientWidth||window.innerWidth;
        if(t.clientX<22||t.clientX>w-22)return;
        const state=this._cubeTouch={id,kind,x:t.clientX,y:t.clientY,view:this.active,path:location.pathname,width:w,axis:null,dx:0};
        this._loadCubeRoutes().then(routes=>{
          if(this._cubeTouch===state&&state.axis==='x'&&!this._cubeRun&&this._cubeTarget(state.dx<0?1:-1,routes)){
            const run=this._startCube(state,routes||cubeMainViews);if(run)this._updateCubeDrag(run,state.dx);
          }
        }).catch(()=>{});
      };
      const move=(e,t,state)=>{
        const dx=t.clientX-state.x,dy=t.clientY-state.y;
        if(!state.axis&&Math.hypot(dx,dy)>7){
          if(Math.abs(dx)>Math.abs(dy)*1.15)state.axis='x';
          else if(Math.abs(dy)>Math.abs(dx)*1.15||Math.hypot(dx,dy)>16)state.axis='y';
        }
        if(state.axis!=='x')return;
        // A browser-owned scroll cannot safely become a horizontal swipe.
        if(!e.cancelable&&state.kind==='touch'){this._cubeTouch=null;this._cancelCube();return;}
        if(e.cancelable)e.preventDefault();
        if(state.kind==='pen'&&!state.captured){state.captured=true;try{content.setPointerCapture(state.id);}catch(_){}}
        state.dx=dx;
        const routes=this.dashboardMode?this._cubeRoutes:cubeMainViews;
        if(!this._cubeRun&&this._cubeTarget(dx<0?1:-1,routes))this._startCube(state,routes);
        if(this._cubeRun&&!this._cubeRun.settling)this._updateCubeDrag(this._cubeRun,dx);
      };
      const finish=(e,t,state,cancel=false)=>{
        this._cubeTouch=null;
        if(state.axis!=='x')return;
        if(e.cancelable)e.preventDefault();
        this._cubeClickUntil=Date.now()+350;
        if(state.captured)try{content.releasePointerCapture(state.id);}catch(_){}
        const dx=cancel?state.dx:t.clientX-state.x;
        const run=this._cubeRun;
        if(!run){if(!cancel&&Math.abs(dx)>=state.width*.30)this._swipeCube(dx<0?1:-1,state.view,state.path);return;}
        if(!cancel)this._updateCubeDrag(run,dx);
        this._settleCube(run,Boolean(!cancel&&run.target&&Math.abs(dx)>=state.width*.30));
      };
      content.addEventListener('touchstart',e=>{
        if(e.touches.length!==1){this._cubeTouch=null;this._cancelCube();return;}
        const t=e.touches[0];begin(e,t,t.identifier,'touch');
      },{capture:true,passive:true});
      content.addEventListener('touchmove',e=>{
        const state=this._cubeTouch;
        if(state?.kind!=='touch')return;
        if(e.touches.length!==1||e.touches[0].identifier!==state.id){this._cubeTouch=null;this._cancelCube();return;}
        move(e,e.touches[0],state);
      },opts);
      content.addEventListener('touchend',e=>{
        const state=this._cubeTouch;if(state?.kind!=='touch')return;
        const t=Array.from(e.changedTouches).find(t=>t.identifier===state.id);
        if(t)finish(e,t,state,e.touches.length!==0);
      },opts);
      content.addEventListener('touchcancel',e=>{
        const state=this._cubeTouch;if(state?.kind==='touch')finish(e,null,state,true);
      },opts);
      // Pen input is separate; touch-generated pointer events never compete.
      content.addEventListener('pointerdown',e=>{
        if(e.pointerType==='pen'&&e.isPrimary)begin(e,e,e.pointerId,'pen');
      },true);
      content.addEventListener('pointermove',e=>{
        const state=this._cubeTouch;if(state?.kind==='pen'&&state.id===e.pointerId)move(e,e,state);
      },opts);
      content.addEventListener('pointerup',e=>{
        const state=this._cubeTouch;if(state?.kind==='pen'&&state.id===e.pointerId)finish(e,e,state);
      },opts);
      content.addEventListener('pointercancel',e=>{
        const state=this._cubeTouch;if(state?.kind==='pen'&&state.id===e.pointerId)finish(e,null,state,true);
      },true);
      content.addEventListener('lostpointercapture',e=>{
        const state=this._cubeTouch;
        // A descendant losing its implicit capture is not loss of OUR capture.
        if(state?.kind==='pen'&&state.id===e.pointerId&&e.composedPath()[0]===content)finish(e,null,state,true);
      },true);
      // Trackpads retain a single completed gesture per horizontal scroll burst.
      content.addEventListener('wheel',e=>{
        if(e.ctrlKey||e.shiftKey||!this._cubeSafePath(e,content)||Math.abs(e.deltaX)<=Math.abs(e.deltaY)*1.5||!this._cubeAvailable()||!e.cancelable)return;
        const now=Date.now(),factor=e.deltaMode===1?16:e.deltaMode===2?content.clientWidth:1;
        const dx=e.deltaX*factor,dir=Math.sign(dx),w=document.documentElement.clientWidth||window.innerWidth;
        let state=this._cubeWheel;
        if(!state||now-state.last>230||state.dir!==dir||state.view!==this.active&&!state.fired)state={dir,sum:0,last:now,view:this.active,path:location.pathname,fired:false};
        state.last=now;this._cubeWheel=state;e.preventDefault();
        if(state.fired||this._cubeRun)return;
        state.sum+=Math.abs(dx);
        if(state.sum>=w*.30){state.fired=true;this._swipeCube(dir,state.view,state.path);}
      },{capture:true,passive:false});
      content.addEventListener('click',e=>{
        if((this._cubeRun||Date.now()<(this._cubeClickUntil||0))&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();}
      },true);
    }
    _cubeSame(run){
      return this._cubeRun===run&&!run.cancelled&&this.isConnected&&this.active===run.from&&location.pathname===run.path&&this._cubeAvailable();
    }
    _startCube(state,routes){
      if(this._cubeRun||!this._cubeAvailable())return null;
      const run={from:state.view,path:state.path,screenWidth:state.width,routes:[...routes],progress:0,direction:1,target:null,previews:new Map(),cancelled:false};
      this._cubeRun=run;
      // Direct manipulation remains visible even when the OS reduces autonomous animation.
      run.reduceSettle=Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
      try{
        const content=this.shadowRoot.getElementById('content'),panel=this.shadowRoot.querySelector('#content>section:not([hidden])>*');
        const rect=content.getBoundingClientRect(),panelRect=panel.getBoundingClientRect(),port=this._safePort?.getBoundingClientRect();
        // The fixed stage has its own viewport. Exclude the HA toolbar and safe area.
        const headerSelector='.sticky-header-group,.finance-head,.ft-page-head,.head';
        const live=panel.shadowRoot?.querySelector(headerSelector);
        const top=Math.max(0,rect.top,port?.top??0,live?.getBoundingClientRect().top??0),bottom=Math.min(window.innerHeight,rect.bottom,port?.bottom??window.innerHeight);
        const left=Math.max(0,rect.left),right=Math.min(document.documentElement.clientWidth||window.innerWidth,rect.right);
        run.width=right-left;run.height=bottom-top;
        if(run.width<30||run.height<30||!panel.shadowRoot)throw Error('Keine sichtbare Fläche');
        // A body-mounted, inert visual stage survives HA removing/reparenting its native card.
        const stage=document.createElement('div');run.stage=stage;
        stage.setAttribute('aria-hidden','true');stage.inert=true;
        const computed=getComputedStyle(this);
        for(let i=0;i<computed.length;i++){const name=computed[i];if(name.startsWith('--'))stage.style.setProperty(name,computed.getPropertyValue(name));}
        window.FTDesign.paint(stage,this._preferences||designDefaults);stage._preferences=this._preferences||designDefaults;
        Object.assign(stage.style,{position:'fixed',left:left+'px',top:top+'px',width:run.width+'px',height:run.height+'px',zIndex:'2147483000',overflow:'hidden',pointerEvents:'none',background:'var(--ft-background,var(--ft-card))',fontFamily:'var(--ft-font,system-ui,sans-serif)',color:'var(--ft-card-text)',userSelect:'none'});
        // The live sticky offset is already included in the stage position.
        stage.style.setProperty('--ft-sticky-top','0px','important');
        const shadow=stage.attachShadow({mode:'open'});
        const outgoing=document.createElement('div');run.outgoing=outgoing;
        const incoming=document.createElement('div');run.incoming=incoming;
        for(const face of [outgoing,incoming])Object.assign(face.style,{position:'absolute',inset:'0',width:'100%',height:'100%',overflow:'hidden',background:'var(--ft-background,var(--ft-card))',backfaceVisibility:'hidden',transformOrigin:'50% 0',willChange:'transform',pointerEvents:'none'});
        const copy=document.createElement('div');
        copy.dataset.ftCardShadow=panel.dataset.ftCardShadow||stage.dataset.ftCardShadow;
        copy.dataset.ftButtonShadow=panel.dataset.ftButtonShadow||stage.dataset.ftButtonShadow;
        const frozen=copy.attachShadow({mode:'open'});
        // Clone visual DOM only, never attach a second copy of the active FT logic.
        for(const node of panel.shadowRoot.childNodes)frozen.append(node.cloneNode(true));
        outgoing.append(copy);shadow.append(outgoing,incoming);
        document.body.append(stage);
        outgoing.scrollTop=Math.max(0,top-panelRect.top);
        // Keep the live sticky edge as the perspective origin, even after scrolling.
        const clone=frozen.querySelector(headerSelector);
        if(clone){
          clone.style.setProperty('transition','none','important');
          clone.style.setProperty('top','0px','important');
          // A row that already scrolled behind the header must not peek through.
          const edge=clone.getBoundingClientRect().bottom;
          for(const button of frozen.querySelectorAll('.ft-inline-subnav button')){
            if(button.getBoundingClientRect().top<edge-0.5)button.style.visibility='hidden';
          }
        }
        run.headerY=Math.max(0,(live?.getBoundingClientRect().top??top)-top);
        for(const face of [outgoing,incoming])face.style.transformOrigin='50% '+run.headerY+'px';
        if(live&&clone)copy.style.transform='translateY('+(live.getBoundingClientRect().top-clone.getBoundingClientRect().top)+'px)';
        this._paintCube(run,0);
        run.abortResize=()=>{if(Math.abs((document.documentElement.clientWidth||window.innerWidth)-run.screenWidth)>2)this._cancelCube();};
        window.addEventListener('resize',run.abortResize,{passive:true});
        run.visibility=()=>{if(document.hidden)this._cancelCube();};
        document.addEventListener('visibilitychange',run.visibility);
        run.routeListener=()=>{if(!run.committed&&location.pathname!==run.path)this._cancelCube();else if(run.committed&&this.dashboardMode&&location.pathname!=='/'+(this._favoriteBase||dashboardPath)+'/'+views[run.target])this._cancelCube();};
        window.addEventListener('location-changed',run.routeListener);
        return run;
      }catch(error){
        // Keep navigation usable if the visual stage cannot be built. No stale overlay.
        this._destroyCubeStage(run);const live=this.shadowRoot.getElementById?.('content');
        if(live?.style){run.fallback=live;run.width=live.clientWidth||state.width;run.oldTransform=live.style.transform;run.oldOrigin=live.style.transformOrigin;live.style.transformOrigin='50% 50%';return run;}
        run.reduced=true;return run;
      }
    }
    _cubePreview(run,target){
      if(run.previews.has(target))return run.previews.get(target);
      const shell=document.createElement('div');
      Object.assign(shell.style,{width:'100%',minHeight:'100%',background:'var(--ft-background,var(--ft-card))'});
      const title={ledger:'Monat',bookings:'Buchungen',planning:'Planung',analysis:'Entwicklung'}[target];
      const placeholder=document.createElement('div');placeholder.textContent=title+' · wird geladen …';Object.assign(placeholder.style,{padding:'20px',color:'var(--ft-card-text)',fontSize:'18px'});
      shell.append(placeholder);run.previews.set(target,shell);
      const planning=target==='planning'||target==='analysis';
      const templates=target==='planning'&&this.planningSubview==='templates';
      const tag=templates?'finance-tracker-templates-panel-v452':planning?'finance-tracker-planning-panel-v452':'finance-tracker-panel-v452';
      try{
        const child=document.createElement(tag);shell._preview=child;
        child.managedByTracker=true;child.inert=true;
        child.dataset.ftCardShadow=run.stage.dataset.ftCardShadow;child.dataset.ftButtonShadow=run.stage.dataset.ftButtonShadow;
        const source=this.shadowRoot.querySelector('#content>section:not([hidden])>*');
        child.month=source?.month||new Date().toLocaleDateString('sv-SE').slice(0,7);
        child.className='ft-cube-preview';
        if(planning&&!templates){child.section=target==='analysis'?this.analysisSubview:this.planningSubview;child.view=child.section==='development'?'history':child.section==='actual'?'actual':'overview';}
        if(!planning){child.context='ledger';child.workspace=target;child.tab=target==='ledger'?this.ledgerSubview:this.bookingSubview;}
        // Explicit read whitelist: even if preview code changes, it cannot create or modify bookings/plans.
        const hass=this._hass;
        const reads={v2:['overview','audit_log'],planning_v3:[undefined],category_summary:[undefined],liquidity:[undefined],annual_planning:[undefined],month_validation:[undefined],account_meta:['list'],plan_actual:['list'],proposals:['list'],plan_edit:['info'],templates:['list'],interest:['report']};
        child.hass={...hass,callWS:message=>{
          const kind=String(message.type||'').replace(/^finance_tracker\//,'');
          if(run.cancelled||!message.type?.startsWith('finance_tracker/')||!Object.hasOwn(reads,kind)||!reads[kind].includes(message.op))return Promise.reject(Error('Vorschau: nur lesender Zugriff'));
          return hass.callWS(message);
        }};
        shell.replaceChildren(child);
        Promise.resolve(child.refresh()).catch(()=>{}).finally(()=>{
          if(run.cancelled||!child.shadowRoot)return;
          // The preview uses the same content renderer. Add the familiar subnavigation as static visual context.
          const main=child.shadowRoot.querySelector('main.wrap');
          if(!main||main.querySelector('.ft-inline-subnav'))return;
          if(this.dashboardMode)this._dashboardHeader(main,child.shadowRoot);
          const sourceStyle=source?.shadowRoot?.getElementById('ft-inline-nav-style');
          if(sourceStyle)child.shadowRoot.append(sourceStyle.cloneNode(true));
          const nav=document.createElement('nav');nav.className='ft-inline-subnav';nav.style.display='grid';nav.style.gridTemplateColumns='repeat(2,minmax(0,1fr))';nav.style.gap='7px';nav.style.margin='12px 0 16px';
          const selected=templates?'templates':planning?child.section:child.tab;
          for(const [id,label] of this._choices.call({active:target,analysisSubview:child.section})){
            const button=document.createElement('button');button.textContent=label;button.classList.toggle('active',id===selected);nav.append(button);
          }
          const header=main.querySelector('.sticky-header-group,.finance-head,.ft-page-head,header,.head');if(header)header.insertAdjacentElement('afterend',nav);else main.prepend(nav);
          if(header&&shell.isConnected){
            header.style.setProperty('transition','none','important');
            header.style.setProperty('position','relative','important');
            header.style.setProperty('top','0px','important');
            child.style.display='block';
            // Measure layout without perspective, before the next paint.
            const transform=run.incoming.style.transform;
            run.incoming.style.transform='none';
            try{
              const offset=header.getBoundingClientRect().top-shell.getBoundingClientRect().top;
              child.style.transform='translateY('+(run.headerY-offset)+'px)';
            }finally{run.incoming.style.transform=transform;}
          }
        });
      }catch(_){/* A title-only face remains available; actual navigation still uses the normal live view. */}
      return shell;
    }
    _paintCube(run,progress){
      run.progress=Math.min(1,Math.max(0,progress));
      if(run.reduced)return;
      const angle=run.progress*90,dir=run.direction;
      if(run.fallback){run.fallback.style.transform=cubeTransform(-dir*Math.min(angle,65),run.width);return;}
      if(!run.stage)return;
      run.outgoing.style.transform=cubeTransform(-dir*angle,run.width);
      run.incoming.style.transform=cubeTransform(dir*(90-angle),run.width);
      run.outgoing.style.visibility=run.progress>=.999?'hidden':'visible';
      run.incoming.style.visibility=run.progress<=.001?'hidden':'visible';
    }
    _updateCubeDrag(run,dx){
      if(!this._cubeSame(run)||run.settling)return;
      const direction=dx<0?1:-1,target=this._cubeTarget(direction,run.routes);
      if(!target){run.target=null;this._paintCube(run,0);return;}
      if(run.target!==target){
        run.target=target;run.direction=direction;
        if(run.stage&&!run.reduced){run.incoming.replaceChildren(this._cubePreview(run,target));run.incoming.scrollTop=0;}
      }
      // Half a face at the 30% release threshold; fully rotated at 60%. No time/velocity dependency.
      this._paintCube(run,Math.abs(dx)/(run.screenWidth*.60));
    }
    _destroyCubeStage(run){
      if(run.frame!=null)cancelAnimationFrame(run.frame);
      if(run.timer!=null)clearTimeout(run.timer);
      if(run.abortResize)window.removeEventListener('resize',run.abortResize);
      if(run.visibility)document.removeEventListener('visibilitychange',run.visibility);
      if(run.routeListener)window.removeEventListener('location-changed',run.routeListener);
      for(const shell of run.previews.values()){try{shell._preview?.abortTransient?.(false);}catch(_){}}
      if(run.fallback){run.fallback.style.transform=run.oldTransform||'';run.fallback.style.transformOrigin=run.oldOrigin||'';run.fallback=null;}
      run.stage?.remove();run.stage=null;run.previews.clear();
    }
    _cancelCube(){
      const run=this._cubeRun;if(!run)return;
      run.cancelled=true;this._cubeTouch=null;this._destroyCubeStage(run);this._cubeRun=null;
    }
    _settleCube(run,commit){
      if(this._cubeRun!==run||run.settling)return;
      run.settling=true;
      const finish=()=>{
        if(this._cubeRun!==run||run.cancelled)return;
        if(!commit||!run.target||!this._cubeSame(run)){this._cancelCube();return;}
        run.committed=true;
        // Only now perform the normal HA route change. Keep the final face over the
        // live card until its refresh completes (bounded, even if HA is disconnected).
        const cleanup=()=>{if(this._cubeRun===run)this._cancelCube();};
        let loading;
        try{loading=this.selectTab(run.target,{cube:true});}
        catch(_){cleanup();return;}
        if(!run.stage){cleanup();return;}
        run.timer=setTimeout(cleanup,750);
        Promise.resolve(loading).catch(()=>{}).then(()=>requestAnimationFrame(()=>requestAnimationFrame(cleanup)));
      };
      if(run.reduced||(!run.stage&&!run.fallback)){finish();return;}
      if(run.reduceSettle){this._paintCube(run,commit?1:0);finish();return;}
      const start=run.progress,end=commit?1:0,duration=Math.max(90,Math.abs(end-start)*270);
      let begin=null;
      const step=now=>{
        if(this._cubeRun!==run||run.cancelled)return;
        if(begin==null)begin=now;
        const t=Math.min(1,(now-begin)/duration),ease=1-Math.pow(1-t,3);
        this._paintCube(run,start+(end-start)*ease);
        if(t<1)run.frame=requestAnimationFrame(step);
        else{run.frame=null;finish();}
      };
      run.frame=requestAnimationFrame(step);
    }
    async _swipeCube(direction,from,path){
      if(this._cubeRun||!this._cubeAvailable())return;
      const routes=await this._loadCubeRoutes();
      if(this.active!==from||location.pathname!==path||this._cubeRun||!this._cubeTarget(direction,routes))return;
      const width=document.documentElement.clientWidth||window.innerWidth;
      const run=this._startCube({view:from,path,width},routes||cubeMainViews);
      if(run){this._updateCubeDrag(run,-direction*width*.30);this._paintCube(run,0);this._settleCube(run,true);}
    }
    _section(view=this.active){
      return view==='closing'?this.shadowRoot.querySelector('#closing > *')?.view:this[view==='bookings'?'bookingSubview':view+'Subview'];
    }
    _remember(view,sub){
      if(this._restoring||!this.ready||!this.isConnected)return;
      const before=this._section();
      if(view===this.active&&sub===before)return;
      const owner=this._historyKey;
      const month=this.shadowRoot.querySelector('#content>section:not([hidden])>*')?.month;
      const state=(view,sub)=>({...history.state,ftNavigation:{owner,view,sub,month}});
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
      const root=this.shadowRoot,panel=this._visiblePanel();
      const last=(nodes)=>[...nodes].reverse().find(el=>!el.closest('[hidden]')&&el.getClientRects().length);
      // Native modal dialogs are in the browser top layer. They precede all HTML overlays.
      const native=typeof document!=='undefined'&&document.querySelectorAll?last(document.querySelectorAll('dialog.ftd-modal[open]')):null;
      if(native)return native;
      const childNative=panel&&last(panel.querySelectorAll('dialog[open]'));
      if(childNative)return childNative;
      const outer=root.querySelector('#ft-booking-search,#ft-context-search,#help-overlay:not([hidden]) .help-dialog');
      if(outer)return outer;
      if(!panel)return null;
      // DOM order alone is insufficient for nested pickers mounted above an editor.
      const candidates=[...panel.querySelectorAll('.account-dialog,.match-dialog,.picker-dialog,.ft-month-dialog,.month-dialog,.draft-dialog,.proposal-afterwork-dialog,.ft22-quick-modal')].filter(el=>!el.closest('[hidden]')&&el.getClientRects().length);
      const z=el=>{let n=el,max=0;while(n&&n!==panel){const value=typeof getComputedStyle==='function'?Number(getComputedStyle(n).zIndex):0;if(Number.isFinite(value))max=Math.max(max,value);n=n.parentElement;}return max;};
      return candidates.map((el,i)=>({el,i,z:z(el)})).sort((a,b)=>a.el.contains(b.el)?1:b.el.contains(a.el)?-1:b.z-a.z||b.i-a.i)[0]?.el||panel.querySelector('#ft-filter-sheet[open]');
    }
    _cancelOverlay(layer){
      if(layer?.matches?.('dialog[open]')){
        if(typeof layer.requestClose==='function')layer.requestClose();
        else if(layer.dispatchEvent(new Event('cancel',{cancelable:true})))layer.close();
        return true;
      }
      const cancel=layer?.querySelector('button:is([data-filter-close],[data-search-close],[data-close],[data-help-close],[data-simple-close],[data-account-close],[data-propagate-cancel],[data-tpl-close],#picker-close,[data-match-close],[data-ft-close],[data-month-close],[data-annual-draft-close],#cancel-draft,[data-close-add-plan],[data-close-booking-edit],[data-proposal-afterwork-close],.ft22-quick-close)');
      if(!cancel||cancel.disabled)return false;
      cancel.click();return true;
    }
    // One same-URL entry for the whole dialog stack, not one per picker. Android WebViews
    // may deliver Back as popstate instead of a CloseWatcher/cancel signal.
    _syncBackGuard(layer){
      if(!this.isConnected||typeof history==='undefined'||typeof location==='undefined'||this._guardReleasing)return;
      const tagged=history.state?.ftOverlay===this._historyKey;
      try{
        if(layer&&!tagged){
          const month=this.shadowRoot.querySelector('#content>section:not([hidden])>*')?.month;
          const state={...history.state,ftNavigation:{owner:this._historyKey,view:this.active,sub:this._section(),month}};
          history.replaceState(state,'');
          history.pushState({...state,ftOverlay:this._historyKey},'');
          this._backGuardPath=location.pathname+location.search+location.hash;
        }else if(layer&&tagged){this._backGuardPath=location.pathname+location.search+location.hash;
        }else if(!layer&&tagged){
          this._guardReleasing=true;history.back();
        }
      }catch(error){this._guardReleasing=false;console.warn('Finance Tracker: Dialogverlauf nicht verfügbar',error);}
    }
    _handlePop(event){
      this._cancelCube();
      if(this._guardReleasing){
        this._guardReleasing=false;this._backGuardPath=null;
        this._syncOverlays();return;
      }
      const path=typeof location!=='undefined'?location.pathname+location.search+location.hash:null;
      if(this._backGuardPath&&path===this._backGuardPath&&event.state?.ftOverlay!==this._historyKey){
        this._backGuardPath=null;
        const top=this._topOverlay();
        if(top&&this._cancelOverlay(top)){queueMicrotask(()=>this._syncOverlays());return;}
      }
      this._backGuardPath=null;
      // A stale forward entry has no dialog to restore.
      if(event.state?.ftOverlay===this._historyKey&&!this._topOverlay()){
        const state={...event.state};delete state.ftOverlay;history.replaceState(state,'');
      }
      this._restoreNavigation(event.state?.ftNavigation);
    }
    _syncOverlays(){
      const next=this._topOverlay();
      const dock=this._visiblePanel()?.querySelector?.('.ft-dock');
      if(dock)dock.style.visibility=next&&!dock.contains(next)?'hidden':'';
      this._syncCubeGestureMode();
      if(next&&this._cubeRun&&!this._cubeRun.committed)this._cancelCube();
      if(this._overlay===next){this._syncBackGuard(next);return;}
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
      this._syncBackGuard(next);
      if(!next)return;
      if(!this._origins.has(next)&&this._trigger&&!next.contains(this._trigger))this._origins.set(next,this._trigger);
      if(!next.matches?.('dialog[open]')&&typeof window.CloseWatcher==='function'){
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
      const active=['ledger','bookings'].includes(this.active) && !!(picker||booking||proposalAfterwork);
      if(active===this._dialogLayerActive)return;
      this._dialogLayerActive=active;
      const bar=this.shadowRoot.querySelector('.bar');
      if(bar){bar.style.visibility=active?'hidden':'';bar.style.pointerEvents=active?'none':'';}
      if(active){this._headerCollapsed=false;this._syncHeader();}
      else {this._scrollOrigin=null;this._scrollAnchor=0;this._lastDirection=0;this._syncHeader();}
    }

    _startSafeArea(){
      // No DOM in the VM tests, and no global changes outside this FT instance.
      if(!this.shadowRoot?.append||typeof document.createElement!=='function'||typeof getComputedStyle!=='function')return;
      this._stopSafeArea();
      const probe=document.createElement('span');probe.className='ft-safe-probe';probe.setAttribute('aria-hidden','true');this.shadowRoot.append(probe);
      this._safeProbe=probe;
      const update=()=>{
        if(this._safeFrame!=null)return;
        this._safeFrame=requestAnimationFrame(()=>{this._safeFrame=null;this._measureSafeArea();});
      };
      this._safeResize=update;
      window.addEventListener('resize',update,{passive:true});
      window.visualViewport?.addEventListener('resize',update,{passive:true});
      if(typeof ResizeObserver!=='undefined'){
        this._safeObserver=new ResizeObserver(update);
        this._safeObserver.observe(probe,{box:'border-box'});
        this._safeObserver.observe(this);
      }
      update();
    }
    _stopSafeArea(){
      if(this._safeResize){window.removeEventListener('resize',this._safeResize);window.visualViewport?.removeEventListener('resize',this._safeResize);}
      this._safeObserver?.disconnect();this._safeObserver=null;this._safePort=null;
      if(this._safeFrame!=null){cancelAnimationFrame(this._safeFrame);this._safeFrame=null;}
      this._safeProbe?.remove();this._safeProbe=null;this._safeResize=null;
    }
    _measureSafeArea(){
      if(!this._safeProbe?.isConnected||!this.isConnected)return;
      const style=getComputedStyle(this._safeProbe);
      const insets={top:parseFloat(style.paddingTop)||0,right:parseFloat(style.paddingRight)||0,bottom:parseFloat(style.paddingBottom)||0,left:parseFloat(style.paddingLeft)||0};
      const next=node=>node.assignedSlot||node.parentElement||node.getRootNode()?.host;
      let port=null;
      for(let node=next(this);node&&node!==document.body&&node!==document.documentElement;node=next(node)){
        if(/^(auto|scroll|overlay|hidden)$/.test(getComputedStyle(node).overflowY)){port=node;break;}
      }
      if(port!==this._safePort){if(this._safePort)this._safeObserver?.unobserve(this._safePort);if(port)this._safeObserver?.observe(port);this._safePort=port;}
      const root=document.documentElement;
      const viewportWidth=root.clientWidth||window.innerWidth;
      const viewportHeight=root.clientHeight||window.innerHeight;
      const bounds=port?.getBoundingClientRect()||{top:0,bottom:viewportHeight};
      const result=window.FTSafeAreaGeometry(insets,this.getBoundingClientRect(),bounds,viewportWidth,port?.scrollTop??window.scrollY??0,viewportHeight);
      for(const [name,value] of Object.entries({'--ft-flow-top':result.flowTop,'--ft-flow-left':result.flowLeft,'--ft-flow-right':result.flowRight,'--ft-scroll-safe-top':result.stickyTop,'--ft-scroll-safe-bottom':result.scrollBottom})){
        const px=`${Math.ceil(value)}px`;if(this.style.getPropertyValue(name)!==px)this.style.setProperty(name,px);
      }
    }
    _syncHeader(){
      const bar=this.shadowRoot.querySelector('.bar');if(!bar)return;
      if(this.dashboardMode){this.style.setProperty('--ft-sticky-top','var(--ft-scroll-safe-top,0px)');return;}
      // Transform only: NEVER change margin, height or layout flow during scrolling.
      const height=bar.offsetHeight||0;
      bar.style.transform=this._headerCollapsed?`translate3d(0,-${height}px,0)`:'translate3d(0,0,0)';
      // One-pixel opaque overlap prevents content shining through at fractional zoom/device pixel ratios.
      const top=this._headerCollapsed?'0px':`${Math.max(0,Math.ceil(height)-1)}px`;
      if(this._lastStickyTop!==top){this.style.setProperty('--ft-sticky-top',`calc(${top} + var(--ft-scroll-safe-top,0px))`);this._lastStickyTop=top;}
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
    async saveDesign({profile,font,spacing,card_title="inside",card_shadow_intensity,button_shadow_intensity}){
      if(this._savingDesign||this._designState!=='ready'||this._designUser!==this._hass?.user?.id)return;
      const revision=this._designRevision;
      const ledger=this.shadowRoot.querySelector('#ledger > *');
      this._savingDesign=true;
      ledger.updateDesign?.();
      try{
        const result=await this._hass.callWS({type:'finance_tracker/design',op:'save_profile',data:{profile,font,spacing,card_title,card_shadow:card_shadow_intensity>0,button_shadow:button_shadow_intensity>0,card_shadow_intensity,button_shadow_intensity,shadow_scale:2}});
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
      if(user&&this.dashboardMode&&this._cubeRouteKey!==user+':'+(this._favoriteBase||dashboardPath))this._loadCubeRoutes();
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
        .bar .inner>div:first-child{max-width:calc(100% - 72px);min-width:0;overflow-wrap:anywhere}
        .bar #settings-open{right:36px}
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
        #content[data-ft-cube-enabled]{touch-action:pan-y pinch-zoom}
        @media(max-width:540px){.bar{padding:10px}.inner{gap:8px;padding-right:0}.brand{font-size:16px}.nav{width:100%;margin-left:0}.nav button{padding:9px 5px;font-size:12px;min-width:0}.help-body{padding:12px}}
      button.ft-pencil,button.ft-trash{box-sizing:border-box!important;display:inline-grid!important;place-items:center!important;flex:0 0 32px!important;width:32px!important;min-width:32px!important;max-width:32px!important;height:32px!important;min-height:32px!important;max-height:32px!important;padding:0!important;margin:0!important;font-size:17px!important;line-height:1!important;border-radius:8px!important}button.ft-trash{color:var(--ft-button-bad)!important;border:1px solid var(--ft-button-bad)!important}
${window.FTButtonStyles}
${window.FTBackgroundStyles}
${window.FTSafeAreaStyles}
${window.FTSafeAreaShellStyles}
</style>
      <header class="bar"><div class="inner"><div><div class="brand">Finance Tracker <span class="tag">__FT_MANIFEST_VERSION__</span></div><div class="tag">Haushaltsfinanzen · HA2.0</div></div><button type="button" id="settings-open" class="help-button" aria-label="Einstellungen öffnen" title="Einstellungen"><ha-icon icon="mdi:cog-outline" style="--mdc-icon-size:18px" aria-hidden="true"></ha-icon></button><button type="button" id="help-open" class="help-button" aria-label="Hilfe öffnen" title="Hilfe">?</button>
      <nav class="nav" aria-label="Finance Tracker Bereiche">
      <button type="button" data-tab="ledger" aria-selected="true" aria-controls="ledger">Monat</button>
      <button type="button" data-tab="bookings" aria-selected="false" aria-controls="ledger">Buchungen</button>
      <button type="button" data-tab="planning" aria-selected="false" aria-controls="planning">Planung</button>
      <button type="button" data-tab="analysis" aria-selected="false" aria-controls="planning">Entwicklung</button>
      </nav></div></header>
      <div id="status" class="info" role="status">Oberfläche wird geladen …</div>
      <div id="content" hidden><section id="templates" aria-label="Monatsvorlage" hidden></section><section id="planning" aria-label="Finanzplanung" hidden></section><section id="ledger" aria-label="Monatsübersicht"></section><section id="closing" aria-label="Abschluss" hidden></section></div>
      <div id="help-overlay" class="help-overlay" hidden><div class="help-backdrop" data-help-close></div><section class="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title"><header class="help-head"><div><div class="tag">Finance Tracker __FT_MANIFEST_VERSION__</div><strong id="help-title">Anwenderhandbuch</strong></div><button type="button" data-help-close aria-label="Hilfe schließen">×</button></header><nav class="help-nav" role="tablist" aria-label="Hilfekapitel"><button type="button" role="tab" id="help-tab-0" data-help-tab="0" aria-controls="help-page-0" aria-selected="false" tabindex="-1"><span aria-hidden="true">◎</span> Erste Schritte</button><button type="button" role="tab" id="help-tab-1" data-help-tab="1" aria-controls="help-page-1" aria-selected="false" tabindex="-1"><span aria-hidden="true">▤</span> Einstellungen</button><button type="button" role="tab" id="help-tab-2" data-help-tab="2" aria-controls="help-page-2" aria-selected="false" tabindex="-1"><span aria-hidden="true">▥</span> Planung</button><button type="button" role="tab" id="help-tab-3" data-help-tab="3" aria-controls="help-page-3" aria-selected="false" tabindex="-1"><span aria-hidden="true">▣</span> Monat und Buchungen</button><button type="button" role="tab" id="help-tab-4" data-help-tab="4" aria-controls="help-page-4" aria-selected="false" tabindex="-1"><span aria-hidden="true">✓</span> Abschluss</button><button type="button" role="tab" id="help-tab-5" data-help-tab="5" aria-controls="help-page-5" aria-selected="false" tabindex="-1"><span aria-hidden="true">↗︎</span> Entwicklung</button><button type="button" role="tab" id="help-tab-6" data-help-tab="6" aria-controls="help-page-6" aria-selected="false" tabindex="-1"><span aria-hidden="true">◈</span> Design</button></nav><div class="help-body"><article class="help-page" id="help-page-0" role="tabpanel" aria-labelledby="help-tab-0" tabindex="0" hidden><div class="help-kicker">KAPITEL 00</div><h2>Erste Schritte</h2><p>Vom Startsaldo zum ersten abgeschlossenen Monat.</p>
        <section class="help-section"><h3>0.1 Orientierung und Einrichtung</h3><p>Monat: Überblick, Budgets, Vorschläge und Kontostände. Buchungen: erfassen, suchen und bearbeiten; Änderungen separat. Planung: Monats- und Jahresplanung sowie wiederkehrende Positionen. Entwicklung: Trends und Zinsen. Monatsabschluss: Unter Monat → Kontostände ein aktives, noch nicht bestätigtes Konto antippen und den Monatsendsaldo direkt erfassen. Der vollständige geführte Abschluss ist über die Jahresplanung der Abschlüsse oder das Schloss-Symbol in der Planung erreichbar. Einstellungen über das Zahnrad.</p><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Inhaber</strong><small>Personen anlegen</small></div><div role="listitem"><span class="help-step">02</span><strong>Konten</strong><small>Bank, Konto und Startsaldo</small></div><div role="listitem"><span class="help-step">03</span><strong>Kategorien</strong><small>Einnahmen und Ausgaben strukturieren</small></div><div role="listitem"><span class="help-step">04</span><strong>Planung</strong><small>Vorlage und Monatsplan</small></div><div role="listitem"><span class="help-step">05</span><strong>Buchen</strong><small>Geldbewegungen erfassen</small></div><div role="listitem"><span class="help-step">06</span><strong>Abschluss</strong><small>Salden abgleichen</small></div></div><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Startsaldo zum Eröffnungsdatum erfassen. Bereits darin enthaltene Umsätze nicht erneut buchen.</p></aside></section>
        <section class="help-section"><h3>0.2 Das Datenmodell</h3><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Ein Konto, zwei Buchungen</strong><dl class="help-rows"><div><dt>Startsaldo</dt><dd>1.000 €</dd></div><div><dt>Einnahme</dt><dd>+ 500 €</dd></div><div><dt>Ausgabe</dt><dd>− 200 €</dd></div><div><dt>Saldo</dt><dd>1.300 €</dd></div></dl></div><p>Konten zeigen, wo Geld liegt. Kategorien zeigen, wofür Geld verwendet wird. Planpositionen zeigen, was erwartet wird. Eine Umbuchung verändert die Verteilung zwischen Konten, nicht das Gesamtvermögen.</p></section>
        <section class="help-section"><h3>0.3 Symbole und Bedienung</h3><p>Horizontal in der Hauptansicht wischen: Der Würfel folgt direkt dem Finger, hält bei einer Pause an und dreht beim Zurückziehen zurück. Bei mindestens 30 % der Bildschirmbreite wird die benachbarte Ansicht beim Loslassen vollständig geöffnet; darunter dreht die bisherige Ansicht zurück. Seitwärts mit dem Trackpad scrollen wechselt ebenfalls die Hauptansicht. An den Enden erfolgt kein Umlauf. Diagramme, horizontale Listen, Formulare und Dialoge behalten ihre eigene Bedienung. Bei reduzierter Bewegung bleibt die fingergeführte Drehung sichtbar; das automatische Nachdrehen entfällt. Den Unteransicht-Button lange drücken (Tastatur: Umschalt+F10), um ihn als Startansicht zu setzen. Der Stern kennzeichnet die Auswahl; erneutes langes Drücken entfernt sie. Die Einstellung gilt für deinen HA-Benutzer in diesem Browser. Beim erneuten Öffnen des Dashboards wird sie geladen.</p><dl class="help-rows"><div><dt>✎</dt><dd>Bearbeiten</dd></div><div><dt>🗑</dt><dd>Löschen / Storno / Archivierung je Kontext</dd></div><div><dt>＋</dt><dd>Hinzufügen</dd></div><div><dt>⌕</dt><dd>Buchung suchen</dd></div><div><dt>↻</dt><dd>Aktualisieren</dd></div><div><dt>＋ / −</dt><dd>Gruppe öffnen / schließen</dd></div></dl></section>
        <section class="help-section"><h3>0.4 Zurück und Suchen</h3><p>Mit × oder Esc schließt du das oberste Fenster. Eine Auswahl kannst du so verlassen, ohne die darunterliegende Buchung zu schließen. Zurück am Smartphone: Zuerst wird das oberste Dialogfenster geschlossen, danach führt Zurück zu zuvor besuchten Ansichten. Nicht gespeicherte Eingaben werden verworfen. Die native HA-Navigation bestimmt die Hauptansichten; Geräte können das System-Zurück unterschiedlich behandeln. Speichere Änderungen vor einem Ansichtswechsel.</p><p>Die Lupe in Monat und Buchungen durchsucht Buchungen des gewählten Monats. Über Einstellungen sind Design und Verwaltung erreichbar. Die detaillierte Zuordnung ist aus Budgets erreichbar. In Planung, Entwicklung, Jahresübersicht und Abschluss bezieht sie sich auf die angezeigte Unteransicht. Ein Treffer führt zur passenden Stelle.</p></section></article>
<article class="help-page" id="help-page-1" role="tabpanel" aria-labelledby="help-tab-1" tabindex="0" hidden><div class="help-kicker">KAPITEL 01</div><h2>Einstellungen verwalten</h2><p>Stabile Grundlagen für Buchungen, Planung und historische Auswertungen.</p>
        <section class="help-section"><h3>1.1 Kontoinhaber und Konten</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Inhaber</strong><small>Person zuordnen</small></div><div role="listitem"><span class="help-step">02</span><strong>Bank</strong><small>Konten gruppieren</small></div><div role="listitem"><span class="help-step">03</span><strong>Konto</strong><small>Typ, Datum, Startbestand</small></div></div><p>Favoriten erleichtern die Auswahl. Kontospezifische Toleranz und Automatikfreigabe im Bearbeitungsdialog pflegen. Inhaber mit Konten können nicht gelöscht werden.</p></section>
        <section class="help-section"><h3>Sicher speichern</h3><p>Für 1.234,56 € den Betrag mit Komma eingeben. Im Rechenfeld ist ein einzelner Punkt ein Dezimalpunkt. Die Buchung und der gewählte Planbezug werden gemeinsam gespeichert. Bei einem Fehler den Plan neu laden und die Zuordnung prüfen. Ein zusätzlicher Vorlageneintrag wird getrennt gespeichert. Fehlt nur die Vorlage, unter Planung → Wiederkehrende Positionen ergänzen.</p><p>Bei einem Verbindungsabbruch zuerst im selben Tab erneut laden und die Buchungen des betreffenden Monats prüfen. Bei unklarem Status nicht erneut erfassen. Bei einer älteren Buchung ohne gewünschten Planbezug den Stift öffnen und nur die Zuordnung ergänzen.</p></section>
        <section class="help-section"><h3>1.2 Konten löschen oder archivieren</h3><p>Papierkorb für unreferenzierte Konten ohne Eröffnungsbestand. Bei historischen Buchungen Konto ausgleichen und im Bearbeitungsdialog archivieren; weitere Referenzen können dies sperren. Archivierte Konten lassen sich reaktivieren.</p><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Umbuchungen benötigen zwei unterschiedliche Konten; automatische Umbuchungen benötigen beide Freigaben.</p></aside></section>
        <section class="help-section"><h3>1.3 Kategorien und Hierarchie</h3><p>Unter Einstellungen → Kategorien den Reiter Ausgaben, Einnahmen oder Umbuchungen wählen. Tippe auf den Namen einer Oberkategorie, um die Unterkategorien und die zugehörigen Aktionen einzublenden.</p><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Ausgaben</strong><dl class="help-rows"><div><dt>Oberkategorie</dt><dd>Versicherungen</dd></div><div><dt>Unterkategorie</dt><dd>Kfz-Versicherung</dd></div><div><dt>Unterkategorie</dt><dd>Hausrat</dd></div></dl></div><p>Ober- und Unterkategorien nach Buchungsart pflegen. Stift bearbeitet, Plus ergänzt, Papierkorb prüft Referenzen.</p><div class="help-decision"><strong>Bestehende Referenzen?</strong><div><span>Nein → Löschen</span><span>Ja → Archivieren</span></div></div><p>Archivierte Kategorien bleiben historisch erhalten und stehen für neue Zuordnungen nicht zur Verfügung. Bei archivierter Oberkategorie zuerst diese reaktivieren.</p></section>
        <section class="help-section"><h3>1.4 Kontowarnungen und Lastschriften</h3><p>Unter Einstellungen → Konten im Stift-Dialog den Mindestgeldeingang aktivieren und das Monatsziel eingeben. Kontostände zeigt je Inhaber und Konto den Stand nach heutiger Einstellung. Ab sieben Kalendertagen vor Monatsende wird ein noch fehlender Mindestgeldeingang deutlich als Warnung markiert, auch in der geschlossenen Inhabergruppe. Es zählen positive Einnahmen und eingehende Umbuchungen bis heute im gewählten Kalendermonat. Stornos und Planungen zählen nicht. Bei Fehlbetrag erfolgt je eine Meldung ab dem Vorwarntag (0 schaltet ihn ab) und optional am letzten Tag ab 08:10 Uhr über die globalen Kontowarnungen.</p><p>Öffne in der Kontenverwaltung das Konto mit dem Stift. Aktiviere die Kontostandsüberwachung und trage die Warngrenze ein. Schalte unter „Benachrichtigungen“ auch die globale Freigabe ein. Den Versand und die Empfänger legst du in Home Assistant fest.</p><p>Die Vorschau berücksichtigt Buchungen und terminierte Planreste für die nächsten drei Tage. Fehlt ein Termin, bleibt der Betrag außerhalb der Vorschau. Die Freigabe für automatische Verbuchung ist davon unabhängig.</p></section>

        <section class="help-section"><h3>1.5 Verzinsung</h3><p>Im Konto unter „Verzinsung“ den Jahreszins, den Beginn der Kondition und den Gutschrifttermin eintragen. Prüfe bei einem Zinswechsel das Gültigkeitsdatum. Die Hochrechnung findest du unter „Entwicklung → Zinsen“, fällige Gutschriften unter „Monatsabschluss → Kontenabgleich“.</p></section></article>
<article class="help-page" id="help-page-2" role="tabpanel" aria-labelledby="help-tab-2" tabindex="0" hidden><div class="help-kicker">KAPITEL 02</div><h2>Finanzen vorausschauend planen</h2><p>Vorlagen, Monatsplan, tatsächliche Buchungen und Abweichungen im Zusammenhang.</p>
        <section class="help-section"><h3>2.1 Planungskreislauf</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Monatsvorlage</strong><small>Wiederkehrende Positionen</small></div><div role="listitem"><span class="help-step">02</span><strong>Monatsplanung</strong><small>Individueller Entwurf</small></div><div role="listitem"><span class="help-step">03</span><strong>Freigabe</strong><small>Vorschläge erzeugen</small></div><div role="listitem"><span class="help-step">04</span><strong>Buchungen</strong><small>Ist erfassen und zuordnen</small></div><div role="listitem"><span class="help-step">05</span><strong>Plan-Ist</strong><small>Abweichungen auswerten</small></div></div></section>
        <section class="help-section"><h3>2.2 Monatsvorlage und Monatsplanung</h3><p>Unter Planung → Wiederkehrende Positionen (Monatsvorlage) beim Speichern einer Vorlage „In angelegte Planungen übernehmen“ aktivieren. Anschließend die gewünschten Entwürfe markieren und bestätigen. Abbrechen lässt die gespeicherte Vorlage bestehen. Freigegebene und abgeschlossene Monate sind ausgeschlossen.</p><p>Im Monatsentwurf „Aus Vorlage aktualisieren“ wählen. Vorlagenwerte mit dem Entwurf vergleichen und gewünschte Zeilen markieren. Ergänzungen, Entfernungen, individuelle Anpassungen und Lastschriften sind nicht vorausgewählt. „Übernehmen“ aktualisiert nur diesen Monat. Verknüpfte Positionen bleiben geschützt.</p><p>Unter Monatspositionen zwischen Ausgaben, Einnahmen und Umbuchungen wechseln. Die Suche erfasst alle drei Reiter und öffnet die passende Gruppe.</p><p>In der Monatsvorlage zeigen die Reiter Ausgaben, Einnahmen und Umbuchungen getrennt. Bei Umbuchungen kannst du in der Vorlage und im Monatsentwurf eine Unterkategorie aus Stammdaten → Kategorien → Umbuchungen wählen. „Ohne Kategorie“ entfernt die Zuordnung. Der Betrag bleibt eine Umbuchung. Die Suche berücksichtigt alle Reiter im gewählten Filter. „Alles aufklappen“ gilt für den sichtbaren Reiter. Mit „Hinzufügen“ eine wiederkehrende Position anlegen. Alternativ bei einer neuen Buchung „Als Monatsvorlage speichern“ öffnen. Gültige Kalendermonate auswählen. Neuen Monatsplan aus aktuellen Vorlagen erstellen, Positionen prüfen und ergänzen.</p><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Quartalsweise Zahlung</strong><div class="help-months"><span class="on">Jan</span><span class="">Feb</span><span class="">Mär</span><span class="on">Apr</span><span class="">Mai</span><span class="">Jun</span><span class="on">Jul</span><span class="">Aug</span><span class="">Sep</span><span class="on">Okt</span><span class="">Nov</span><span class="">Dez</span></div></div><p>Die hervorgehobenen Monate sind ausgewählt. Bei Lastschrift Konto und Buchungstag, bei Umbuchung zusätzlich Zielkonto angeben. Automatik nur bei verlässlichen Beträgen und freigegebenen Konten verwenden.</p></section>
        <section class="help-section"><h3>2.3 Jahresplanung</h3><p>Beim Öffnen sind der Vormonat, der aktuelle Monat und die nächsten zehn Monate ausgewählt. Am rechten Rand auf das Filtersymbol tippen und die Monatsauswahl aufklappen, um bis zu zwölf Monate zu wählen. Die vier Segmente zeigen Planentwurf, Freigabe, Bearbeitung der Planpositionen und Abschluss. Grau = offen, Gelb = begonnen, Grün = erreicht. Bearbeitung ist erreicht, sobald jede relevante Planposition mindestens angebucht oder ausdrücklich entfallen ist. Lange auf Plan oder Freigabe drücken für Anlage, Freigabe oder Rücknahme. Ein kurzer Tipp auf ein Segment öffnet die zugehörige Ansicht im gewählten Monat. Das Schloss öffnet den geführten Monatsabschluss direkt im Kontenabgleich. Für Anwender ohne eingeblendete Planung gibt es unter Monat → Kontostände → Monatsabschluss eine gemeinsame Jahresübersicht nur der Abschlusszustände. Bei Abschluss sind alle Segmente grün.</p><p> Unter der Matrix lassen sich fehlende Pläne aus den gültigen Vorlagen anlegen und vorhandene Entwürfe gesammelt freigeben. Die Header-Monatsnavigation verschiebt den Monatsfilter. Das erwartete Ergebnis summiert bestätigte Bestandsänderungen abgeschlossener Monate und reine Planwerte der offenen Monate. Plan und bisherige Buchungen sind separat ausgewiesen. Fehlende bestätigte Referenzbestände werden nicht geschätzt. Interne Umbuchungen sind für die Gesamtauswahl neutral.</p><p>Abweichungen und Verläufe findest du unter „Auswertungen“. Mit der Lupe suchst du innerhalb der ausgewählten Monate nach Monat, Jahr oder Status.</p></section></article>
<article class="help-page" id="help-page-3" role="tabpanel" aria-labelledby="help-tab-3" tabindex="0" hidden><div class="help-kicker">KAPITEL 03</div><h2>Geldbewegungen erfassen</h2><p>Buchungen korrekt erfassen, zuordnen und nachvollziehen.</p>
        <section class="help-section"><h3>3.0 Monatsbilanz verstehen</h3><p>Die gewählten Konten bestimmen Kontostand, Warnungen und Abschlussanzahl. Kategorien grenzen die Monatsbilanz und Planzuordnung ein. Planpositionen ohne Konto lassen sich separat auswählen. Bereits zugeordnete Beträge bleiben auch bei ausgeblendeter Gegenbuchung angerechnet.</p><p>Unter Monat → Übersicht zeigt eine gemeinsame Tabelle Einnahmen, Ausgaben und Saldo. Monatsplan = freigegebener oder noch nicht freigegebener Plan; bisher gebucht = Buchungen bis heute (bei vergangenen Monaten alle Buchungen). Noch anstehend = bereits erfasste zukünftige Buchungen plus offene Beträge der einzelnen freigegebenen Planpositionen. Zugeordnete Buchungen einschließlich vordatierter Zahlungen mindern diesen Planrest; übererfüllte Positionen gleichen andere offene Positionen nicht aus. Entfallene Positionen werden nicht mehr erwartet. Monatsendprognose = bisher gebucht plus noch anstehend. Die letzte Zeile vergleicht die Prognose mit dem Monatsplan, bei abgeschlossenen Monaten das tatsächliche Ergebnis. Saldo = Einnahmen minus Ausgaben, ohne interne Umbuchungen; kein Kontostand. Fehlende Prognosen werden mit — dargestellt (kein freigegebener Plan, vergangener offener Monat oder fehlende Daten).</p><p>Beispiel: 450 € geplant, 500 € bisher gebucht, 420 € einer Planposition zugeordnet. Sind noch 30 € Planrest offen, ergibt sich eine Prognose von 530 € Ausgaben; die 80 € ohne Zuordnung sind bereits in den 500 € enthalten. Fehlende Zuordnungen können dazu führen, dass Zahlungen zusätzlich als Planrest erwartet werden. Bitte Zuordnungen prüfen. „Ohne Planzuordnung“ bedeutet nicht zwingend außerplanmäßig. Die Anzahl unvollständiger Zuordnungen beinhaltet auch Umbuchungen. Undatierte offene Planreste sind keine Fälligkeitstermine, die Prognose setzt ihre Realisierung im Monat voraus.</p></section><section class="help-section"><h3>3.1 Buchungen und Zuordnung</h3><p>Bei einer Umbuchung kannst du eine Umbuchungskategorie wählen, später ändern oder über „Ohne Kategorie“ entfernen. Sie gilt für beide Kontoseiten. Die Beträge bleiben in der Einnahmen- und Ausgabenbilanz unberücksichtigt.</p><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Art</strong><small>Einnahme, Ausgabe oder Umbuchung</small></div><div role="listitem"><span class="help-step">02</span><strong>Datum und Konto</strong><small>Buchungszeitpunkt und Geldquelle</small></div><div role="listitem"><span class="help-step">03</span><strong>Betrag und Text</strong><small>Positiver Betrag, Beschreibung</small></div><div role="listitem"><span class="help-step">04</span><strong>Kategorie / Plan</strong><small>Passende Zuordnung</small></div><div role="listitem"><span class="help-step">05</span><strong>Speichern</strong><small>Buchung kontrollieren</small></div></div><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Umbuchung 150 €</strong><div class="help-transfer"><span>Girokonto<br><b>−150 €</b></span><strong>→</strong><span>Sparkonto<br><b>+150 €</b></span></div><dl class="help-rows"><div><dt>Gesamtveränderung</dt><dd>0 €</dd></div></dl></div><aside class="help-note"><strong>ⓘ Vorschläge beim Erfassen</strong><p>Die Beschreibung wird zentral mit gespeicherten Buchungen aus bisherigen Monaten bis zum Buchungsdatum verglichen. Passende Stichwörter, Wortanfänge und kleinere Schreibabweichungen können Kategorie und passenden Planbezug vorausfüllen. ★ kennzeichnet Alternativen in den gewohnten Auswahldialogen. Bei mehreren passenden Treffern wird der bestbewertete vorausgewählt. Textähnlichkeit, bisherige Häufigkeit, Zahlungskonto und Aktualität bestimmen die Rangfolge; Alternativen bleiben auswählbar. Historische Zuordnungen oder eine erkannte Beschreibung mit passendem Kategorienbudget liefern den Planvorschlag im Buchungsmonat. Sammelbudgets ohne Kontobindung sind zulässig; auch bei ausgeschöpftem Budget bleiben weitere Istbuchungen zuordenbar. Ohne ein passendes Beschreibungsmuster wird eine Kategorie nicht blind einem Plan zugeordnet. Manuelle Entscheidungen bleiben erhalten, solange Buchungsart, Monat und Konto dazu passen. Vor dem Speichern prüfen.</p></aside><p>Wenn du eine Vorlage oder Planposition zusätzlich speicherst, beachte die Rückmeldung. Ist die Buchung schon gespeichert, korrigiere nur die fehlende Vorlage oder Zuordnung. Buche den Betrag kein zweites Mal.</p><p>Budgets oder Konto öffnen, Stift bearbeitet, Papierkorb startet Storno mit Bestätigung. Beide Seiten einer Umbuchung werden gemeinsam storniert.</p></section>
        <section class="help-section"><h3>3.2 Anstehende Buchungen</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Offen</strong><small>Freigegebene Planposition prüfen</small></div><div role="listitem"><span class="help-step">02</span><strong>Bestätigen</strong><small>Konto, Betrag und Kategorie prüfen</small></div><div role="listitem"><span class="help-step">03</span><strong>Gebucht / entfällt</strong><small>Status kontrollieren und bei Bedarf nacharbeiten</small></div></div><p>Die Register trennen Ausgaben, Einnahmen und Umbuchungen. Die Statusschalter „Offen“, „Gebucht“ und „Entfallen“ gelten für das jeweils gewählte Register.</p><p>Planpositionen werden mit ausdrücklich zugeordneten Ist-Buchungen abgeglichen. Bereits gebuchte Beträge werden angerechnet; nur der verbleibende Rest wird als offen angeboten.</p><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Automatische Verbuchung ist keine Bankbestätigung.</p></aside></section>
        <section class="help-section"><h3>3.3 Kontostände</h3><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Monatlicher Kontosaldo</strong><dl class="help-rows"><div><dt>Monatsbeginn</dt><dd>1.000 €</dd></div><div><dt>Zuflüsse</dt><dd>+ 500 €</dd></div><div><dt>Abflüsse</dt><dd>− 200 €</dd></div><div><dt>Stichtag</dt><dd>1.300 €</dd></div></dl></div><p>Kontoinhaber öffnen. Ein aktives, noch nicht bestätigtes Konto für den aktuellen oder einen vergangenen Monat antippen. „Ja“ öffnet die Eingabe des tatsächlichen Saldos zum angegebenen Monatsletzten; „Nein“ öffnet die gefilterten Buchungen. Speichern übernimmt den Saldo als Abgleichswert, noch nicht als bestätigten Monatsabschluss. Bereits erfasste und bestätigte Werte sind am Konto erkennbar. Für bereits bestätigte Konten den geführten Abschluss für Korrekturen verwenden; zukünftige Monate bieten keine Schnellerfassung.</p></section>
        <section class="help-section"><h3>3.4 Buchungen und Suche</h3><p>In der Buchungsliste über das Filtersymbol rechts nach Inhaber, Konto und Kategorie filtern. Inhaber und Konto wirken auch auf das separate Änderungsprotokoll. Kompakt ist die Voreinstellung; mit Kacheln oder Kompakt wechselst du die Darstellung der Chronik. In der kompakten Liste öffnet ein Tipp auf die Zeile alle Details sowie verfügbare Aktionen; die Auswahl gilt solange das Panel geöffnet bleibt. Umbuchungen erscheinen bei Quell- und Zielkonto. Die Filter bleiben beim Aktualisieren erhalten; zur Rücksetzung „Alle“ im jeweiligen Filter wählen.</p><dl class="help-rows"><div><dt>Chronik</dt><dd>Aktive Buchungen nach Datum, neueste zuerst; Ersteller soweit erfasst</dd></div><div><dt>Änderungen</dt><dd>Vorher/Nachher, Grund, Bearbeiter und Zeitpunkt; maximal 500 Ereignisse</dd></div><div><dt>Suche</dt><dd>Im gewählten oder über „Monat wechseln“ ausgewählten Monat nach Beschreibung, Konto oder Betrag suchen, zum Beispiel −1.250,00 €. Ein Treffer öffnet die Bearbeitung.</dd></div></dl><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Stornierte Buchungen sind nicht bearbeitbar. Storno entfernt aktive Saldenwirkung und löst Plan-Ist-Verknüpfungen.</p></aside></section></article>
<article class="help-page" id="help-page-4" role="tabpanel" aria-labelledby="help-tab-4" tabindex="0" hidden><div class="help-kicker">KAPITEL 04</div><h2>Monat prüfen und abschließen</h2><p>Vergleiche die berechneten Salden mit deinen Kontoauszügen.</p>
        <section class="help-section"><h3>4.1 Reihenfolge</h3><div class="help-flow" role="list"><div role="listitem"><span class="help-step">01</span><strong>Kontenabgleich</strong><small>Berechneten und tatsächlichen Saldo vergleichen</small></div><div role="listitem"><span class="help-step">02</span><strong>Prüfbefunde</strong><small>Abweichungen und Lastschriften prüfen</small></div><div role="listitem"><span class="help-step">03</span><strong>Monatsabschluss</strong><small>Ergebnis, Voraussetzungen und Bestätigung prüfen</small></div></div></section>
        <section class="help-section"><h3>4.2 Kontenabgleich</h3><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Differenz erkennen</strong><dl class="help-rows"><div><dt>Berechneter Saldo</dt><dd>1.300 €</dd></div><div><dt>Kontoauszug</dt><dd>1.280 €</dd></div><div><dt>Differenz</dt><dd>−20 €</dd></div></dl></div><p>Tatsächlichen Monatsendsaldo eingeben. Differenzen anhand des Kontoauszugs prüfen. Buchungen prüfen / korrigieren öffnet die passende Buchungen. Bestätigte Kontostände sind Referenzwerte; nachträgliche Änderungen werden über die vorgesehenen Abschluss- und Korrekturwege nachvollzogen.</p></section>
        <section class="help-section"><h3>4.3 Prüfbefunde</h3><p>Gruppen nach Inhaber öffnen. Detaildialog erklärt den Befund. Je nach Befund stehen Stift und Papierkorb zur Verfügung. Erwartete Lastschriften und tatsächliche Buchungen vergleichen; Plan-Ist-Zuordnungen kontrollieren. Aktualisieren lädt den Prüfstand neu.</p></section>
        <section class="help-section"><h3>4.4 Abschluss und Korrekturen</h3><p>Unter Monatsabschluss → 3 · Abschließen hebt „Abschluss aufheben“ die Bestätigung des gewählten Monats auf. Bereits erfasste Kontostände bleiben als bearbeitbare Abgleichswerte erhalten; eine erneute Eingabe ist nicht zwingend. Anschließend Buchungen korrigieren, Kontenabgleich und Prüfungen kontrollieren und den Monat normal erneut abschließen. Aufheben und erneuter Abschluss werden protokolliert. Während der offenen Korrektur können berechnete Folgesalden abweichen. Abschlussstatus, erfasste Konten und offene Fehler prüfen. Abschluss bestätigen ist nur bei erfüllten Voraussetzungen verfügbar. Abschlusskorrekturen zeigen protokollierte Änderungen und Differenzen vorher/nachher.</p><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Bestätigte Konten sind für Buchungen, Änderungen, Zuordnungen und Stornos gesperrt. Bei Umbuchungen müssen beide Konten offen sein. Vor einer Korrektur den Abschluss aufheben. Spätere bestätigte Iststände bleiben erhalten.</p></aside></section></article>
<article class="help-page" id="help-page-5" role="tabpanel" aria-labelledby="help-tab-5" tabindex="0" hidden><div class="help-kicker">KAPITEL 05</div><h2>Entwicklung</h2><p>Drei Unteransichten zeigen Monatsentwicklung, Zinsen sowie Einnahmen und Ausgaben nach Kontoinhaber. Die detaillierte Prüfung der Zuordnungen öffnest du über Monat → Budgets → Zuordnungen prüfen. Der Monat im Kopfbereich ist der Bezugsmonat. In der Zinsentwicklung wählst du stattdessen das Jahr direkt über der Auswertung.</p>
        <section class="help-section"><h3>5.1 Monatsentwicklung</h3><p>Monats- und Kontenauswahl gelten gemeinsam für Kategorieentwicklung, Monatsbilanz und Kontoentwicklung. Das Filtersymbol am rechten Bildschirmrand öffnet Monate, Konten und Kategorien. Tippe auf einen Inhabernamen, um alle zugehörigen Konten auszuwählen oder abzuwählen. Der Pfeil öffnet die einzelnen Konten. Bei einer Teilauswahl zeigt ein Minus zusammen mit der Anzahl den Stand. Ein Tipp auf den Namen wählt dann alle Konten dieser Gruppe aus. Ein Punkt zeigt eine geänderte Auswahl. Die Diskette speichert die Filter in deinem HA-Konto. Der Rücksetzpfeil stellt die Standardauswahl auch für die nächste Anmeldung wieder her. In Einzelmonatsansichten wählst du den Monat in der Kopfzeile. Schließe den Bereich über das Symbol, das Kreuz, durch Tippen daneben oder Wischen nach rechts. Die Auswahl bleibt dabei erhalten. Innerhalb des Monatsrasters wechselt eine Wischgeste das Jahr. Beim Einstieg sind Vormonat, laufender Monat und die nächsten zehn Monate ausgewählt. Bis zu zwölf Monate lassen sich auswählen. Konten einzeln oder nach Inhaber wählen; Planpositionen ohne Kontozuordnung lassen sich separat ein- oder ausblenden.</p><p><strong>Kategorieentwicklung:</strong> Einnahmen und Ausgaben sind getrennt dargestellt. Im Filter unter Kategorien öffnet der Pfeil neben dem Buchungstyp die einzelnen Oberkategorien mit Farbe und Betrag. Ein Tipp auf den Buchungstyp schaltet die ganze Gruppe. Die Auswahl gilt auch in passenden Listen. Monatsbilanz, Kontostände und Abschluss bleiben unabhängig von Kategorien. Bei ein oder zwei gewählten Monaten erscheinen Säulen, sonst Linien. Abgeschlossene Monate verwenden Istwerte, sonst Planwerte; Umbuchungen zählen nicht dazu.</p><p><strong>Monatsbilanz:</strong> Säulen zeigen Einnahmen und Ausgaben; die Bilanzpfeile verwenden bei abgeschlossenen Monaten die bestätigte Bestandsänderung, sonst ausschließlich die gespeicherten Planwerte. Bei Kontoauswahl erfolgt die gleiche Berechnung für die gewählten Konten. Bestandsabweichungen zu den Buchungsbeträgen werden separat erläutert, nicht nochmals addiert. Der zusätzliche Kontostandsforecast ist eine eigene Informationsreihe. Punkt antippen oder fokussieren zeigt Betrag und Datenbasis.</p><p><strong>Kontoentwicklung:</strong> Kontostände sind als gestapelte Flächen dargestellt; positive und negative Werte werden getrennt gestapelt. Abgeschlossene Monate nutzen bestätigte Kontostände, sonst berechnete Buchungsstände; im aktuellen Monat gilt der Stand heute. Fehlende Werte unterbrechen die Fläche. Einen Monat im Diagramm antippen oder fokussieren: Die Detailansicht zeigt die sichtbaren Konten mit Betrag, Datenbasis und Summe. Fehlende Kontostände werden kenntlich gemacht.</p><p>Im zentralen Kontenfilter oberhalb der Diagramme ein Konto antippen, um es in allen drei Auswertungen ein- oder auszublenden. Die Inhaberzeile schaltet alle zugehörigen Konten gemeinsam; bei teilweiser Auswahl werden alle eingeschaltet. Die Anzahl gewählter Konten steht beim Inhaber. Bei einer Teilwahl werden Planpositionen ohne Kontozuordnung standardmäßig ausgeblendet und können separat aktiviert werden. Positive Kontostände werden nach dem jüngsten gewählten Monat absteigend von der Nulllinie nach oben gestapelt; Konten ohne Wert in diesem Monat folgen zuletzt. Die Auswahl verändert keine Konten oder Buchungen.</p><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Die aktuelle Kategoriehierarchie und Kontoinhaberzuordnung bestimmen die Gruppierung. Fehlende Daten werden nicht ergänzt.</p></aside></section>
        <section class="help-section"><h3>5.2 Buchungszuordnungen / Plan-Ist-Vergleich</h3><p>Vergleiche freigegebene Planpositionen mit bestätigten Buchungszuordnungen. Nicht zugeordnete Buchungen stehen separat; Zuordnungen können bei Bedarf ergänzt oder korrigiert werden. Öffne eine Gruppe und wähle „Zuordnen“. Prüfe Datum, Beschreibung und Konto. Bei einer Teilzuordnung bleibt der freie Rest sichtbar. Die Zuordnung verändert den Istwert der Position, der Buchungsbetrag bleibt gleich.</p><div class="help-example"><div class="help-kicker">BEISPIEL · FIKTIVE DATEN</div><strong>Lebensmittel · Plan 400 € / Ist 320 €</strong><div class="help-meter"><span style="width:80%"></span></div><dl class="help-rows"><div><dt>Verbraucht</dt><dd>80 %</dd></div><div><dt>Rest zum Plan</dt><dd>80 €</dd></div></dl></div></section>
        <section class="help-section"><h3>5.3 Zinsentwicklung</h3><p>Jahr und Kontoinhaber wählst du über das Filtersymbol am rechten Rand. Die Reiter „Konten nach Inhaber“, „Freistellungsplanung“ und „Zinsverlauf“ ordnen die Details; Jahr und Inhaberfilter wirken auf alle drei. Die Auswertung zeigt gebuchte Zinsen, Prognosen auf Basis freigegebener Pläne und Hochrechnungen. Konditionen mit Gültigkeitsdatum werden in den Kontenstammdaten gepflegt; fehlende Angaben oder Abweichungen können Datenlücken verursachen. Planbezüge und Freistellungsaufträge lassen sich in der Zinsentwicklung verwalten.</p><p>Bei der Planprognose zählen offene Beträge freigegebener Pläne. Die unabhängige Hochrechnung kann stattdessen eine Sparrate einbeziehen. Prüfe deshalb zuerst die Berechnungsart. Zinsgutschriften im Kontenabgleich anhand des Kontoauszugs prüfen und bestätigen. Die Berechnung allein ersetzt keine Bankbestätigung.</p></section>
        <section class="help-section"><h3>5.4 Inhaberbilanz</h3><p>Das Säulendiagramm zeigt gebuchte Einnahmen und Ausgaben je Kontoinhaber für den Monat im Hauptheader. Umbuchungen erscheinen als gerichtete Pfeile im Diagramm; die Pfeilstärke wächst mit dem Betrag. Senkrechte Pfeile unter den Inhabern zeigen Zu- oder Abflüsse von beziehungsweise zu nicht dargestellten Inhabern; diese werden je Richtung zusammengefasst. Je Richtung werden Beträge zusammengefasst; ein Tipp auf den Umbuchungswert öffnet die zugehörigen Einzelbuchungen. Umbuchungen zwischen Konten desselben Inhabers werden nicht dargestellt. Eine Säule öffnet die Tabelle mit den zugehörigen Konten und Summen.</p><p>Bis zu drei Inhaber stehen im Diagramm. Weitere Inhaber darunter auf eine Gruppe ziehen oder zuerst den weiteren Inhaber und anschließend den Namen der zu ersetzenden Gruppe antippen. Die Auswahl wird für deinen HA-Benutzer im jeweiligen Browser gespeichert.</p><aside class="help-note"><strong>ⓘ Gut zu wissen</strong><p>Gemeinsame Konten erscheinen unter ihrem hinterlegten gemeinsamen Inhaber. Für die Zuordnung gilt der aktuell in den Stammdaten hinterlegte Inhaber.</p></aside></section></article>
<article class="help-page" id="help-page-6" role="tabpanel" aria-labelledby="help-tab-6" tabindex="0" hidden><div class="help-kicker">KAPITEL 06</div><h2>Design</h2>
        <section class="help-section"><h3>6.1 Profil, Kacheltitel, Schrift und Schatten</h3><p>Unter <strong>Design</strong> ein Profil wählen und bei Bedarf die Schriftart anpassen. Unter <strong>Zeichenabstand</strong> stellst du sechs Textgruppen getrennt ein. 0,0 px behält die ursprüngliche Darstellung bei. Die Pfeile setzen jeweils einen Regler zurück. „Standard“ setzt das gesamte Design zurück. Diagrammachsen behalten ihren Abstand. Unter <strong>Kacheltitel</strong> steht A für Großbuchstaben in der Kachel und B für einen abgesetzten Titel im oberen Rahmen. Die Live-Vorschau zeigt Beispieldaten. Erst <strong>Speichern</strong> übernimmt die Auswahl für alle Ansichten deines HA-Benutzers. Bereits geöffnete Geräte bei Bedarf neu laden.</p><p><strong>Verwerfen</strong> stellt deine letzte Auswahl wieder her. <strong>Standard</strong> zeigt Elegant mit Systemschrift und Titel A. Wenn du eigene Farben verwendet hast, findest du sie unter <strong>Mein bisheriges Design</strong>. Mit den Reglern <strong>Schatten Kacheln</strong> und <strong>Schatten Buttons</strong> stellst du die Stärke von 0 bis 200 Prozent unabhängig ein. Die Vorschau zeigt beide Einstellungen.</p></section>
        <section class="help-section"><h3>6.2 Was wird gespeichert?</h3><p>Glas und Studio enthalten ein festes Motiv. Mit „Standard“ testest du die Grundeinstellungen. Beim Verlassen der Ansicht geht eine ungespeicherte Vorschau verloren. Die Darstellung gilt pro HA-Benutzer. Die persönliche Startansicht gilt zusätzlich pro Browser.</p></section></article></div></section></div>`;
      if(typeof ResizeObserver!=='undefined'){this._headerObserver?.disconnect();this._headerObserver=new ResizeObserver(()=>this._syncHeader());this._headerObserver.observe(this.shadowRoot.querySelector('.bar'));}
      this.shadowRoot.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tab==='analysis'&&this.analysisSubview==='actual')this.analysisSubview='development';this.selectTab(b.dataset.tab);}));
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
      this.shadowRoot.getElementById('settings-open')?.addEventListener('click',()=>this._openSettings());
      this.shadowRoot.getElementById('help-open')?.addEventListener('click',()=>{this._headerCollapsed=false;this._syncHeader();help.hidden=false;setupButton.hidden=!this._hass?.user?.is_admin;this.shadowRoot.getElementById('content').inert=true;this.shadowRoot.querySelector('.bar').inert=true;const chapter=({master:1,planning:2,ledger:3,bookings:3,closing:4,annual:4,analysis:5,design:6})[this.active]??0;selectHelp(chapter);requestAnimationFrame(()=>{if(help.hidden)return;help.querySelector('button[data-help-close]')?.focus({preventScroll:true});});});
      helpTabs.forEach((tab,i)=>tab.addEventListener('click',()=>selectHelp(i,true)));
      help?.querySelectorAll('[data-help-close]').forEach(b=>b.addEventListener('click',closeHelp));
      help?.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeHelp();return;}const i=helpTabs.indexOf(e.target);if(i>=0&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();selectHelp(e.key==='Home'?0:e.key==='End'?helpTabs.length-1:(i+(['ArrowLeft','ArrowUp'].includes(e.key)?helpTabs.length-1:1))%helpTabs.length,true);}if(e.key==='Tab'){const items=[...help.querySelectorAll('button:not([tabindex="-1"]):not([hidden]):enabled,[role="tabpanel"]:not([hidden])')];const first=items[0],last=items[items.length-1];if(e.shiftKey&&e.target===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&e.target===last){e.preventDefault();first.focus();}}});
      this.shadowRoot.addEventListener('ft-ux-navigate',async e=>{
        const {view,sub}=e.detail||{};
        if(this.dashboardMode&&['planning','analysis','closing','annual'].includes(view)){const before=this.active;const visible=await this._visibleRoutes();if(this.active!==before)return;if(visible&&!visible.has(views[view])){await window.FTDialog.alert('Ansicht','Diese Ansicht ist für deinen HA-Benutzer nicht eingeblendet.');return;}if(!visible&&view==='planning'&&!this._hass?.user?.is_admin){await window.FTDialog.alert('Planung','Bitte öffne die Planung über die HA-Navigation, sofern sie für dich freigegeben ist.');return;}}
        if(view==='ledger'&&['summary','overview','proposals','balances'].includes(sub)){this.ledgerSubview=sub;this.selectTab('ledger');}
        else if(view==='bookings'){this.bookingSubview='changes';this.selectTab('bookings');}
        else if(view==='annual'||view==='closing'){this.selectTab('annual');}
        else if(view==='planning'){this.planningSubview='planning';this.selectTab('planning');}
        else if(view==='analysis'){this.analysisSubview='development';this.selectTab('analysis');}
      });
      this.shadowRoot.addEventListener('ft-open-plan-actual',e=>{
        const planning=this.shadowRoot.querySelector('#planning > *');
        if(!planning)return;
        const detail=e.detail||{};
        planning.month=detail.month||planning.month;
        planning.section='actual';planning.view='actual';this.analysisSubview='actual';
        planning.matchTransaction='';planning.matchPosition='';
        this.selectTab('analysis',{deferRefresh:true});
        planning.month=detail.month||planning.month;
        const refresh=planning.refresh(), seq=planning._refreshSequence;
        Promise.resolve(refresh).then(()=>{
          if(this.active!=='analysis'||planning.section!=='actual'||seq!==planning._refreshSequence)return;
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
        if(this.dashboardMode){const before=this.active;const visible=await this._visibleRoutes();if(this.active!==before)return;if(visible?!visible.has(views.planning):!this._hass?.user?.is_admin){await window.FTDialog.alert('Planung','Die Planungsansicht ist für deinen HA-Benutzer nicht eingeblendet.');return;}}
        this.planningSubview='planning';planning.section='planning';this.selectTab('planning',{deferRefresh:true});planning.month=month;
        try{
          const pending=planning.refresh(),seq=planning._refreshSequence;
          await pending;
          if(seq!==planning._refreshSequence||this.active!=='planning'||this.planningSubview!=='planning'||planning.month!==month)return;
          const selector=action==='void'?'data-plan-exclude':'data-plan-edit';const button=planning.shadowRoot.querySelector(`[${selector}="${CSS.escape(position_id)}"]`);if(!button||button.disabled)throw Error('Planposition ist nicht bearbeitbar. Gegebenenfalls zuerst Planfreigabe zurücknehmen.');button.click();}catch(error){await window.FTDialog.alert('Planposition',error.message||String(error));}
      });
      this.shadowRoot.addEventListener('ft-annual-navigate',e=>{
        const {month,stage}=e.detail||{},planning=this.shadowRoot.querySelector('#planning > *');
        if(!(this.active==='annual'||this.active==='planning'&&this.planningSubview==='annual')||e.target!==planning||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return;
        if(this.active==='annual'&&stage!=='closed')return;
        planning.month=month;
        if(stage==='closed'){this._closingOrigin=this.active;this.selectTab('closing',{deferRefresh:true});const closing=this.shadowRoot.querySelector('#closing > *');closing.month=month;closing.view='accounts';closing.edits={};closing.resetGroups();closing.refresh();return;}
        if(this.active==='annual')return;
        if(stage==='booked'){this.ledgerSubview='proposals';this.selectTab('ledger',{deferRefresh:true});const ledger=this.shadowRoot.querySelector('#ledger > *');ledger.month=month;ledger.refresh();return;}
        this._chooseSubnav('planning');
      });
      this.shadowRoot.addEventListener('ft-open-ledger',e=>{
        const ledger=this.shadowRoot.querySelector('#ledger > *');
        if(ledger){ledger.month=e.detail?.month||ledger.month;ledger.tab='changes';ledger.historyAccount=e.detail?.account_id||'';ledger.historyOwner='';this.bookingSubview='changes';ledger.message='Buchungen zur Kontokorrektur prüfen. Eine Korrektur erfolgt über eine nachvollziehbare Buchung. Bestätigte Kontostände bleiben Referenzwerte.';}
        this.selectTab('bookings',{deferRefresh:true});
        if(ledger){ledger.month=e.detail?.month||ledger.month;ledger.refresh();}
      });
      this.shadowRoot.addEventListener('ft-open-actual-booking',async e=>{
        const {month,transaction_id,action}=e.detail||{};
        const ledger=this.shadowRoot.querySelector('#ledger > *');
        if(!ledger||!transaction_id)return;
        ledger.month=month||ledger.month;
        ledger.tab='changes';ledger.historyOwner='';ledger.historyAccount='';
        this.bookingSubview='changes';
        this.selectTab('bookings',{deferRefresh:true});
        ledger.month=month||ledger.month;
        this.renderSubnav();
        try{
          const pending=ledger.refresh(),seq=ledger._ledgerRefreshSeq;
          await pending;
          if(seq!==ledger._ledgerRefreshSeq||this.active!=='bookings'||ledger.tab!=='changes'||(month&&ledger.month!==month))return;
          await ledger.openTransactionFromSearch(transaction_id,action==='void'?'void':'edit');
          this.bookingSubview='changes';this.renderSubnav();
        }catch(error){ledger.message='Buchung konnte nicht geöffnet werden: '+(error.message||String(error));ledger.render();}
      });
      this.shadowRoot.addEventListener('ft-ledger-subview',e=>{
        const ledger=this.shadowRoot.querySelector('#ledger > *');
        if(!['ledger','bookings'].includes(this.active)||e.target!==ledger||e.detail?.tab!=='changes')return;
        this.bookingSubview='changes';this.selectTab('bookings',{deferRefresh:true});
      });
      this.shadowRoot.addEventListener('ft-booking-search',()=>{if(['ledger','bookings'].includes(this.active))this._openBookingSearch();});
      this.shadowRoot.addEventListener('ft-context-search',e=>{if(e.target===this.shadowRoot.querySelector('#'+(['analysis','annual'].includes(this.active)?'planning':this.active)+' > *')||(this.active==='planning'&&this.planningSubview==='templates'&&e.target===this.shadowRoot.querySelector('#templates > *')))this._openContextSearch(e.target);});
      this.shadowRoot.addEventListener('ft-dialog-request',e=>{
        const owner=e.detail?.owner;
        for(const el of this.shadowRoot.querySelectorAll('#templates > *, #planning > *, #ledger > *, #closing > *')){
          if(el!==owner)el.abortTransient?.(false);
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
      // HA moves this same instance between native views. Only the visible
      // child loads data. Reconnecting its siblings must not rebuild them.
      for(const child of [templates,planning,ledger,closing])child.managedByTracker=true;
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
      this.passHass();
      this.selectTab(this.active,{native:true});
    }
    selectTab(tab,{deferRefresh=false,native=false,cube=false}={}) {
      if(!cube&&this._cubeRun&&tab!==this.active)this._cancelCube();
      if(!['templates','planning','analysis','annual','ledger','bookings','master','closing','design'].includes(tab)) return;
      const targetTab=['analysis','annual'].includes(tab)?'planning':['master','design','bookings'].includes(tab)?'ledger':tab;
      const old=this.active;
      const oldSub=this._section(old);
      const oldPanel=this.shadowRoot.querySelector('#content>section:not([hidden])>*');
      const targetPanel=this.shadowRoot.querySelector('#'+targetTab+' > *');
      if(!targetPanel){console.warn('Finance Tracker: Unteransicht noch nicht initialisiert:',tab);return;}
      if(old!==tab){
        if(old==='analysis'&&this.analysisSubview==='actual')this.analysisSubview='development';
        if(!native&&!this.dashboardMode)this._remember(tab,this._section(tab));
        // Close transient editors before a view switch; no pending form is saved.
        oldPanel?.abortTransient?.(false);
        if(['planning','analysis','annual','ledger','bookings','closing','master'].includes(old)&&['planning','analysis','annual','ledger','bookings','closing','master'].includes(tab)&&oldPanel?.month&&targetPanel?.month!==oldPanel.month){
          targetPanel.month=oldPanel.month;
        }
      }
      if(tab==='closing'&&old!=='closing'&&!['planning','annual'].includes(old))this._closingOrigin='annual';
      this.active=tab;
      if(this.dashboardMode&&!native&&old!==tab)this.dashboardNavigate?.(tab,{owner:this._historyKey,view:old,sub:oldSub,month:oldPanel?.month});
      this._syncDialogLayer();
      if(tab==='planning'){
        const tpl=this.shadowRoot.querySelector('#templates > *');
        if(tpl&&targetPanel.month)tpl.month=targetPanel.month;
      }
      for(const key of ['templates','planning','ledger','closing']) {
        const section=this.shadowRoot.getElementById(key);
        const button=this.shadowRoot.querySelector(`[data-tab="${key}"]`);
        if(section) section.hidden=(key!==targetTab);
        if(button) button.setAttribute('aria-selected',String(key===tab));
      }
      const masterButton=this.shadowRoot.querySelector('[data-tab="master"]');if(masterButton)masterButton.setAttribute('aria-selected',String(tab==='master'));
      const designButton=this.shadowRoot.querySelector('[data-tab="design"]');if(designButton)designButton.setAttribute('aria-selected',String(tab==='design'));
      if(tab==='master'||tab==='ledger'||tab==='bookings'||tab==='design'){
        targetPanel.context=tab==='ledger'||tab==='bookings'?'ledger':'master';targetPanel.workspace=tab;
        targetPanel.tab=tab==='design'?'design':tab==='master'?this.masterSubview:tab==='bookings'?this.bookingSubview:this.ledgerSubview;
        if(!targetPanel._hass)targetPanel.render?.();
      }
      if(tab==='analysis'&&native&&old!=='analysis'&&this.analysisSubview==='actual')this.analysisSubview='development';
      if(['planning','analysis','annual'].includes(tab)){const planning=this.shadowRoot.querySelector('#planning > *');if(planning){planning.closingOnly=tab==='annual';planning.section=tab==='annual'?'annual':tab==='analysis'?this.analysisSubview:this.planningSubview==='templates'?'planning':this.planningSubview;planning.view=planning.section==='actual'?'actual':planning.section==='development'?'history':'overview';}}
      this.shadowRoot.querySelectorAll('[data-tab]').forEach(button=>button.setAttribute('aria-selected',String(button.dataset.tab===tab)));
      const shown=tab==='planning'&&this.planningSubview==='templates'
        ?this.shadowRoot.querySelector('#templates > *'):targetPanel;
      // The jump handlers with deferRefresh resolve their own month before reading.
      const loading=!deferRefresh&&shown?._hass?shown.refresh():undefined;
      this.renderSubnav();
      this._syncCubeGestureMode();
      return loading;
    }
    _restoreNativeView(view,entry){
      if(!entry||entry.owner!==this._historyKey||entry.view!==view){this.selectTab(view,{native:true});return;}
      const prop={ledger:'ledgerSubview',bookings:'bookingSubview',planning:'planningSubview',analysis:'analysisSubview',master:'masterSubview'}[view];
      if(prop&&favoriteChoices[view]?.includes(entry.sub))this[prop]=entry.sub;
      this.selectTab(view,{native:true,deferRefresh:true});
      const panel=this.shadowRoot.querySelector('#content>section:not([hidden])>*');
      if(!panel)return;
      if(/^\d{4}-(0[1-9]|1[0-2])$/.test(entry.month||''))panel.month=entry.month;
      if(view==='closing'&&['accounts','checks','finish'].includes(entry.sub))panel.view=entry.sub;
      if(view==='analysis'&&entry.sub==='actual'){this.analysisSubview='actual';panel.section='actual';panel.view='actual';}
      if(panel._hass)panel.refresh?.();
      this.renderSubnav();
    }
    _favorite(){return this._hass?.user?.id?readFavorite(this._hass.user.id,this._favoriteBase||'panel'):null;}
    _setFavorite(sub){
      if(this.active==='analysis'&&sub==='actual')return;
      if(!this._hass?.user?.id||!this._choices().some(([id])=>id===sub))return;
      const current=this._favorite();
      try{const key=favoriteKey(this._hass.user.id,this._favoriteBase||'panel');
        if(current?.view===this.active&&current.sub===sub)localStorage.removeItem(key);
        else localStorage.setItem(key,JSON.stringify({view:this.active,sub}));
      }catch(_){window.FTDialog.alert('Startansicht','Die Einstellung konnte im Browser nicht gespeichert werden.');return;}
      this.renderSubnav();
    }
    _applyFavorite(f){if(!f)return;const prop={ledger:'ledgerSubview',bookings:'bookingSubview',planning:'planningSubview',analysis:'analysisSubview',master:'masterSubview'}[f.view];if(prop)this[prop]=f.sub;}
    _choices(){
      return this.active==='planning'?[['planning','Monatsplanung'],['templates','Wiederkehrende Positionen'],['annual','Jahresplanung']]:this.active==='analysis'?this.analysisSubview==='actual'?[['actual','Buchungszuordnungen']]:[['development','Monatsentwicklung'],['interest','Zinsen'],['owners','Nach Kontoinhaber']]:this.active==='ledger'?[['summary','Übersicht'],['overview','Budgets'],['proposals','Anstehende Buchungen'],['balances','Kontostände']]:this.active==='bookings'?[['changes','Buchungen'],['audit','Änderungen']]:this.active==='master'?[['accounts','Konten'],['owners','Inhaber'],['categories','Kategorien'],['notifications','Benachrichtigungen']]:[];
    }
    // Dashboard visibility is a navigation preference, not a backend authorization.
    async _visibleRoutes(mainOnly=false){
      if(!this.dashboardMode)return null;
      try{
        const config=await this._hass.callWS({type:'lovelace/config',url_path:this._favoriteBase||dashboardPath});
        const uid=this._hass?.user?.id;
        return new Set((config?.views||[]).filter(v=>(!mainOnly||!v.subview)&&v.visible!==false&&(!Array.isArray(v.visible)||v.visible.some(x=>x.user===uid))).map(v=>v.path));
      }catch(_){return null;}
    }
    async _openSettings(){
      const visible=await this._visibleRoutes();
      const choices=[];
      if(!this.dashboardMode||visible?.has('design')||!visible)choices.push({id:'design',name:'Design'});
      if(!this.dashboardMode||visible?.has('stammdaten')||(!visible&&this._hass?.user?.is_admin))choices.unshift({id:'master',name:'Konten, Inhaber, Kategorien und Benachrichtigungen'});
      choices.push({id:'help',name:'Hilfe'});
      const picked=await window.FTDialog.choose('Einstellungen',choices,'');
      if(picked==='help')this.shadowRoot.getElementById('help-open')?.click();else if(picked)this.selectTab(picked);
    }
    _placeUtility(main,key){
      let row=main.querySelector('.ft-ux-utility');
      const contextual=this.active==='annual'||this.active==='closing'||this.active==='master'||this.active==='design'||(this.active==='analysis'&&this.analysisSubview==='actual');
      if(!contextual){row?.remove();return;}
      if(!row){
        row=document.createElement('div');row.className='ft-ux-utility';row.style.cssText='display:flex;justify-content:flex-end;gap:6px;margin:6px 0';
        const header=main.querySelector('.sticky-header-group')||main.querySelector('header,.ft-page-head,.head');if(header)header.insertAdjacentElement('afterend',row);else main.prepend(row);
        const b=document.createElement('button');b.type='button';b.className='ft-ux-utility-button';b.style.cssText='min-height:36px;padding:5px 9px;display:inline-flex;align-items:center;gap:5px;font:inherit;font-size:12px';row.append(b);row._ftBackButton=b;
      }
      const b=row._ftBackButton;
      if(b){const closing=this.active==='closing';if(b.dataset.closing===String(closing))return;b.dataset.closing=String(closing);b.innerHTML='<ha-icon icon="mdi:arrow-left" style="--mdc-icon-size:16px"></ha-icon>'+(closing?'Zur Jahresplanung':'Zum Monat');
        b.onclick=()=>{if(closing){if(this._closingOrigin==='planning'){this.planningSubview='annual';this.selectTab('planning');}else this.selectTab('annual');return;}this.ledgerSubview=this.active==='analysis'?'overview':'summary';this.selectTab('ledger');};
      }
    }
    _installSubnavObservers(){
      this._subnavObservers??=new Map();
      for(const key of ['planning','templates','ledger','closing']){
        const child=this.shadowRoot.querySelector('#'+key+' > *');
        if(!child?.shadowRoot||this._subnavObservers.has(key))continue;
        this._layers.observe(child.shadowRoot,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','open']});
        const observer=new MutationObserver(()=>this._placeSubnav(key));
        observer.observe(child.shadowRoot,{childList:true,subtree:false});
        this._subnavObservers.set(key,observer);
        this._placeSubnav(key);
      }
    }
    _syncNativeMenu(main){
      // Only the enclosing Lovelace dashboard owns the toolbar. Never touch other menus.
      const button=main.querySelector('[data-ha-sidebar],[data-sidebar]');
      if(!button||!button.getClientRects().length||!this.isConnected){this._nativeMenuStyle?.remove();return;}
      let host=this;
      while(host&&host.localName!=='hui-root')host=host.getRootNode()?.host;
      const root=host?.shadowRoot;
      if(!root||this._nativeMenuStyle?.parentNode===root)return;
      const selector=':is(ha-top-app-bar-fixed,ha-top-app-bar,.toolbar,.header,header) ha-menu-button,ha-menu-button[slot="navigationIcon"]';
      if(root.querySelectorAll(selector).length!==1)return;
      this._nativeMenuStyle?.remove();
      const style=document.createElement('style');
      style.textContent=selector+'{display:none!important}';
      root.append(style);this._nativeMenuStyle=style;
    }
    _dashboardHeader(main,root){
        const header=main.querySelector('.ft-page-head,.header,.head');
        if(header){
          header.setAttribute('data-ft-dashboard-header','');
          if(!root.getElementById('ft-dashboard-header-layout')){
            const style=document.createElement('style');style.id='ft-dashboard-header-layout';
            style.textContent=`[data-ft-dashboard-header]{grid-template-columns:36px minmax(0,1fr) auto!important;min-height:0!important}
              [data-ft-dashboard-header]>:nth-child(2){grid-column:2!important;grid-row:1;min-width:0;padding-right:0}
              [data-ft-dashboard-header]>.ft-header-actions{grid-column:3!important;grid-row:1;justify-self:end;align-self:center;display:flex;gap:7px;align-items:center;z-index:2;flex:none}
              [data-ft-dashboard-header]>.controls,[data-ft-dashboard-header]>.month-controls,[data-ft-dashboard-header]>.closing-controls{grid-column:1/-1!important;grid-row:2;min-width:0}
              [data-ft-dashboard-header][data-ft-motif]::before{right:90px;opacity:var(--ft-motif-opacity)}
              @media(max-width:360px){[data-ft-dashboard-header][data-ft-motif]::before{display:none}}
              .wrap [data-ft-dashboard-header]>:is([data-ha-sidebar],[data-sidebar]){display:inline-grid!important;place-items:center;grid-column:1!important;grid-row:1!important;width:36px!important;min-width:36px!important;height:36px!important;padding:0!important;align-self:center}
              .wrap [data-ft-dashboard-header]{display:grid!important;column-gap:8px!important}
              .wrap [data-ft-dashboard-header]>:nth-child(2){overflow-wrap:anywhere}
              @media(max-width:380px){.wrap [data-ft-dashboard-header] .title{font-size:19px!important}}
              @media(min-width:760px){
                .wrap [data-ft-dashboard-header]:has(>.controls:not([hidden]),>.month-controls,>.closing-controls){
                  grid-template-columns:36px minmax(0,1fr) minmax(0,40vw) auto!important;align-items:center!important
                }
                .wrap [data-ft-dashboard-header]>:is(.controls,.month-controls,.closing-controls){grid-column:3!important;grid-row:1!important;align-self:center}
                .wrap [data-ft-dashboard-header]:has(>.controls:not([hidden]),>.month-controls,>.closing-controls)>.ft-header-actions{grid-column:4!important}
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
        if(header&&!header.querySelector('.ft-header-actions')){
          const actions=document.createElement('div');actions.className='ft-header-actions';
          const settings=document.createElement('button');settings.type='button';settings.dataset.ftDashboardSettings='';settings.title='Einstellungen';settings.setAttribute('aria-label','Einstellungen öffnen');
          settings.innerHTML='<ha-icon icon="mdi:cog-outline" style="--mdc-icon-size:19px" aria-hidden="true"></ha-icon>';
          settings.onclick=()=>this._openSettings();
          const help=document.createElement('button');help.type='button';help.dataset.ftDashboardHelp='';help.textContent='?';help.title='Finance Tracker – Hilfe';help.setAttribute('aria-label','Hilfe öffnen');
          help.style.fontWeight='800';
          help.onclick=()=>{this._helpOrigin=help;this.shadowRoot.getElementById('help-open').click();};
          actions.append(settings,help);header.append(actions);
        }
      }
    _placeSubnav(key){
      if(this.shadowRoot.getElementById(key)?.hidden)return;
      const child=this.shadowRoot.querySelector('#'+key+' > *');
      const root=child?.shadowRoot;
      const main=root?.querySelector('main.wrap');
      if(!main)return;
      if(key==='planning'||key==='ledger')mountFilters(child,main);
      const legends=[...root.querySelectorAll('fieldset:is(.panel,.ft22-position,.plan-actual-item)>legend')];
      this._legendObservers??=new Map();this._legendRoots??=new Map();
      if(typeof ResizeObserver==='undefined'&&!this._legendFallback){
        this._legendFallback=()=>{for(const group of this._legendRoots.values())for(const legend of group){if(legend.isConnected)legend.parentElement?.style.setProperty('--ft-frame-top',`${-legend.getBoundingClientRect().height/2}px`)}};
        window.addEventListener('resize',this._legendFallback,{passive:true});
      }
      const previous=this._legendRoots.get(key);
      if(!previous||previous.length!==legends.length||previous.some((node,index)=>node!==legends[index])){
        this._legendObservers.get(key)?.disconnect();
        // ResizeObserver supplies border heights after layout. Avoid forcing
        // a synchronous layout for each card when a new view is mounted.
        const apply=items=>{
          for(const [legend,height] of items){
            const frame=legend.parentElement,value=`${-height/2}px`;
            if(frame&&frame.style.getPropertyValue('--ft-frame-top')!==value)frame.style.setProperty('--ft-frame-top',value);
          }
        };
        const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(entries=>
          apply(entries.map(e=>[e.target,e.borderBoxSize?.[0]?.blockSize??e.target.getBoundingClientRect().height])));
        if(observer)legends.forEach(legend=>observer.observe(legend,{box:'border-box'}));
        else apply(legends.map(legend=>[legend,legend.getBoundingClientRect().height]));
        if(observer)this._legendObservers.set(key,observer);else this._legendObservers.delete(key);
        this._legendRoots.set(key,legends);
      }
      const motifHeader=main.querySelector('.ft-page-head,.header,.head');
      if(motifHeader){const motif=key==='ledger'?(this.active==='bookings'?'ledger':this.active):key==='templates'?'planning':key;motifHeader.dataset.ftMotif=motif;motifHeader.style.setProperty('--ft-header-motif',motifUrl(motif));}
      if(this.dashboardMode){
        this._dashboardHeader(main,root);
        if(!this.shadowRoot.getElementById(key)?.hidden)this._syncNativeMenu(main);
      }
      this._placeUtility(main,key);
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
      // The closing panel owns its three wizard steps; generic subnav must not hide them.
      if(key==='closing')return;
      let nav=main.querySelector('.ft-inline-subnav');
      if(!nav){
        nav=document.createElement('nav');nav.className='ft-inline-subnav';nav.setAttribute('aria-label','Unteransichten');
        const header=main.querySelector('.sticky-header-group')||main.querySelector('.ft-page-head')||main.querySelector('header');
        if(header)header.insertAdjacentElement('afterend',nav);else main.prepend(nav);
        let press=null, suppress=false;
        const cancel=()=>{if(press){clearTimeout(press.timer);press=null;}};
        nav.addEventListener('keydown',e=>{const b=e.target.closest('button[data-sub]');if(!b||!(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')))return;e.preventDefault();this._setFavorite(b.dataset.sub);});
        nav.addEventListener('pointerdown',e=>{const b=e.target.closest('button[data-sub]');if(!b||!e.isPrimary||e.button!==0)return;cancel();suppress=false;const x=e.clientX,y=e.clientY;press={x,y,timer:setTimeout(()=>{press=null;suppress=true;this._setFavorite(b.dataset.sub);},650)};});
        nav.addEventListener('pointermove',e=>{if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)cancel();});
        nav.addEventListener('pointerup',cancel);nav.addEventListener('pointercancel',cancel);nav.addEventListener('contextmenu',e=>{if(e.target.closest('button[data-sub]'))e.preventDefault();});
        nav.addEventListener('click',e=>{if(suppress){suppress=false;e.preventDefault();return;}const button=e.target.closest('button[data-sub]');if(button)this._chooseSubnav(button.dataset.sub);});
      }
      const belongs=(this.active==='analysis'&&key==='planning')||(this.active==='planning'&&(key==='planning'||key==='templates'))||
        ((this.active==='master'||this.active==='ledger'||this.active==='bookings')&&key==='ledger');
      nav.hidden=!belongs;
      if(!belongs)return;
      const selected=this.active==='analysis'?this.analysisSubview:this.active==='planning'?this.planningSubview:this.active==='master'?this.masterSubview:this.active==='bookings'?this.bookingSubview:this.ledgerSubview;
      const choices=this._choices();
      nav.classList.toggle('ft-nav-odd',choices.length%2===1);
      nav.style.setProperty('--ft-nav-count',String(choices.length));
      const favorite=this._favorite();
      const html=choices.map(([id,label])=>`<button type="button" data-sub="${id}" class="${selected===id?'active':''}" aria-current="${selected===id?'page':'false'}" title="Lange drücken: Startansicht wählen oder aufheben" aria-label="${label}${favorite?.view===this.active&&favorite.sub===id?' – Startansicht':''}">${label}${favorite?.view===this.active&&favorite.sub===id?'<span class="ft-favorite-star" aria-hidden="true">★</span>':''}</button>`).join('');
      if(nav.innerHTML!==html)nav.innerHTML=html;
    }
    _chooseSubnav(id){
      if(!this._choices().some(([key])=>key===id))return;
      const current=this.active==='analysis'?this.analysisSubview:this.active==='planning'?this.planningSubview:this.active==='master'?this.masterSubview:this.active==='bookings'?this.bookingSubview:this.ledgerSubview;
      if(current!==id){
        this._remember(this.active,id);
        // A sub-view change must dismiss all unsaved editors and temporary pickers.
        this.shadowRoot.querySelector('#content>section:not([hidden])>*')?.abortTransient?.(false);
      }
      if(this.active==='planning'||this.active==='analysis'){
        if(this.active==='analysis')this.analysisSubview=id;else this.planningSubview=id;
        for(const key of ['planning','templates'])this.shadowRoot.getElementById(key).hidden=(id==='templates'?key!=='templates':key!=='planning');
        const panel=this.shadowRoot.querySelector('#'+(id==='templates'?'templates':'planning')+' > *');
        if(id==='templates'&&current!==id){
          const month=this.shadowRoot.querySelector('#planning > *')?.month;
          if(month)panel.month=month;
        }
        if(id!=='templates'){panel.section=id;panel.view=id==='actual'?'actual':id==='development'?'history':'overview';}
        panel?.refresh?.();
      }else{
        const ledger=this.shadowRoot.querySelector('#ledger > *');
        if(this.active==='master')this.masterSubview=id;else if(this.active==='bookings')this.bookingSubview=id;else this.ledgerSubview=id;
        
        ledger.tab=id;ledger.context=this.active==='master'?'master':'ledger';
        // Re-entering a subview reloads data and closes all groups.
        if(ledger._hass)ledger.refresh?.(true);else ledger.render?.();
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

      let month=ledger?.month,searchData=ledger?.data,records=searchData?.transactions;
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
</style><div class="ft-search-dialog" role="dialog" aria-modal="true" aria-labelledby="ft-search-title"><div class="ft-search-head"><div><h2 id="ft-search-title">Buchungssuche</h2><small data-search-month>${ledger.label?.(month)||month} · Stichwort, ähnliche Begriffe und Betrag</small><button type="button" data-search-period>Monat wechseln</button></div><button type="button" data-search-close aria-label="Suche schließen">×</button></div><input class="ft-search-input" type="search" placeholder="Betrag, Beschreibung, Kategorie oder Konto suchen …" aria-label="Buchungen durchsuchen"/><div class="ft-search-results" role="list"></div></div>`;
      this.shadowRoot.append(overlay);
      const input=overlay.querySelector('input'),results=overlay.querySelector('.ft-search-results');
      const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      const close=()=>{overlay.remove();this._closeSearch=null;};this._closeSearch=close;

      overlay.addEventListener('click',e=>{if(e.target===overlay||e.target.closest('[data-search-close]'))close();});
      const render=()=>{
        const query=input.value.trim();
        if(!this._searchNormalize(query)){results.innerHTML='<p>Suchbegriff oder Betrag eingeben.</p>';return;}
        const source=/^[+−-]/.test(query.trim())?(searchData.account_transactions||records):records;
        const found=source.map(t=>({t,score:this._searchScore(t,query)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||String(b.t.booked).localeCompare(String(a.t.booked))).slice(0,100);
        results.innerHTML=found.length?found.map(({t})=>`<button type="button" class="ft-search-result" data-search-id="${escape(t.id)}"><span><b>${escape(t.description)}</b><small>${escape(window.FTDisplayDate(t.booked,true))} · ${escape(t.category_name||(t.kind==='transfer'?'Umbuchung':'Ohne Kategorie'))} · ${escape(t.kind==='transfer'&&t.from_id&&t.to_id?`${ledger.transactionAccountLabel(t.from_id,t.from_name)} → ${ledger.transactionAccountLabel(t.to_id,t.to_name)}`:ledger.transactionAccountLabel(t.account_id,t.account_name))}</small></span><strong>${escape(ledger.money?.(t.amount_cents)||'')}</strong></button>`).join(''):'<p>Keine passenden Buchungen im ausgewählten Monat.</p>';
      };
      input.addEventListener('input',render);
      let searchSeq=0;
      overlay.querySelector('[data-search-period]').onclick=async()=>{
        const selected=await window.FTDialog.choose('Suchmonat',ledger.monthChoices().slice().reverse().map(m=>({id:m,name:ledger.label(m)})),month);
        if(!selected||!overlay.isConnected||selected===month)return;
        const seq=++searchSeq;results.textContent='Buchungen werden geladen …';
        try{
          const data=await ledger.api('overview',{month:selected});
          if(!overlay.isConnected||seq!==searchSeq)return;
          if(data.month!==selected)throw Error('Abweichender Monat');
          month=selected;searchData=data;records=data.transactions||[];
          overlay.querySelector('[data-search-month]').textContent=ledger.label(month)+' · Stichwort, ähnliche Begriffe und Betrag';render();
        }catch(error){if(overlay.isConnected&&seq===searchSeq)results.textContent='Suchmonat nicht verfügbar: '+(error.message||String(error));}
      };
      results.addEventListener('click',e=>{
        const btn=e.target.closest('[data-search-id]');
        if(!btn)return;
        const tx=[...records,...(searchData.account_transactions||[])].find(t=>String(t.id)===btn.dataset.searchId);
        if(!tx)return;
        if(month!==ledger.month){close();ledger.dispatchEvent(new CustomEvent('ft-open-actual-booking',{bubbles:true,composed:true,detail:{month,transaction_id:tx.id}}));return;}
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
      for(const key of ['planning','templates','ledger','closing']){
        if(!this.shadowRoot.getElementById(key)?.hidden)this._placeSubnav(key);
      }
    }
    passHass() {
      if(!this.ready || !this._hass) return;
      for(const child of this.shadowRoot.querySelectorAll('#templates > *, #planning > *, #ledger > *, #closing > *')) child.hass=this._hass;
    }
  }
  customElements.define(tag,Unified);
  const cardTag='finance-tracker-card';
  const views={ledger:'monatsuebersicht',bookings:'buchungen',planning:'finanzplanung',analysis:'auswertungen',master:'stammdaten',closing:'abschluss',design:'design',annual:'abschlussuebersicht'};
  const favoriteChoices={planning:['planning','templates','annual'],analysis:['development','interest','owners'],ledger:['summary','overview','proposals','balances'],bookings:['changes','audit'],master:['accounts','owners','categories','notifications']};
  const favoriteKey=(user,base)=>'ft_start_view_v1:'+user+':'+base;
  function readFavorite(user,base){try{const f=JSON.parse(localStorage.getItem(favoriteKey(user,base))||'null');if(f?.view==='ledger'&&f.sub==='changes')return {view:'bookings',sub:'changes'};if(f?.view==='analysis'&&f.sub==='actual')return {view:'ledger',sub:'overview'};return f&&favoriteChoices[f.view]?.includes(f.sub)?f:null;}catch(_){return null;}}
  let session=null;
  window.addEventListener('location-changed',()=>{if(session&&session.root&&!location.pathname.startsWith(session.root+'/')&&location.pathname!==session.root){session.exited=true;session.core._nativeMenuStyle?.remove();}});
  class FinanceTrackerCard extends HTMLElement {
    setConfig(config){
      if(!Object.hasOwn(views,config.view))throw Error('Finance Tracker: view muss ledger, bookings, planning, analysis, master, closing, annual oder design sein.');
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
      core.dashboardNavigate=(tab,from)=>{
        const target=root+'/'+views[tab];
        if(location.pathname!==target){
          if(history.state?.ftOverlay===core._historyKey){
            // The dialog entry is expendable; the preceding route is already recorded.
            core._backGuardPath=null;core._guardReleasing=false;
            history.replaceState(null,'',target);window.dispatchEvent(new CustomEvent('location-changed',{detail:{replace:true}}));
          }else{
            if(from)history.replaceState({...history.state,ftNavigation:from},'');
            history.pushState(null,'',target);window.dispatchEvent(new CustomEvent('location-changed',{detail:{replace:false}}));
          }
        }
      };
      if(core.parentNode!==this){
        if(core.ready&&core.active!==view)core._restoreNativeView(view,history.state?.ftNavigation);
        else if(!core.ready)core.active=view;
        this.append(core);
      }else if(core.active!==view){
        // Internal jumps update the route before HA replaces the old card.
        if(core.ready)core._restoreNativeView(view,history.state?.ftNavigation);else core.active=view;
      }
      core.hass=this._hass;
    }
  }
  if(!customElements.get(cardTag))customElements.define(cardTag,FinanceTrackerCard);
})();
