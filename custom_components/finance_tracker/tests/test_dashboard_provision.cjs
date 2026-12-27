const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(require('node:path').join(__dirname,'../panel/unified.js'),'utf8');
const start=src.indexOf("  const dashboardPath='dashboard-finanzen';"),end=src.indexOf('  const tag =',start);
assert(start>=0&&end>start);
const version=JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'../manifest.json'))).version;
const sandbox={window:{},navigator:{},structuredClone};
vm.createContext(sandbox);
vm.runInContext(src.slice(start,end).replace('__FT_MANIFEST_VERSION__',version)+'\nthis.provision=provisionDashboard;this.initial=initialDashboard;',sandbox);
const provision=sandbox.provision, initial=structuredClone(sandbox.initial);
const view=path=>structuredClone(initial.views.find(v=>v.path===path));
const base=()=>({title:'Mein Finanzen',custom_setting:{keep:true},views:[{...view('monatsuebersicht'),visible:[{user:'user-1'},{user:'user-2'}]},view('finanzplanung'),{...view('stammdaten'),visible:[{user:'user-1'}]},view('abschluss'),{...view('abschlussuebersicht'),visible:[{user:'user-1'},{user:'user-2'}]},{title:'Eigene Ansicht',path:'eigene',cards:[{type:'markdown',content:'bleibt'}]}]});
function make(config,{exists=true,admin=true,mutateReads=[],resourceUrl='/api/finance_tracker/ui/main.js?v=4_5_0',resources,omitDesignSaves=[],failSaves=[]}={}){
 let current=structuredClone(config),reads=0,saves=0,present=exists;const calls=[];
 const resource=resources??[{id:'resource',type:'module',url:resourceUrl}];
 const hass={user:{is_admin:admin},panels:{},async callWS(msg){
  calls.push(structuredClone(msg));
  switch(msg.type){
   case 'lovelace/dashboards/list':return present?[{url_path:'dashboard-finanzen'}]:[];
   case 'lovelace/resources':return structuredClone(resource);
   case 'lovelace/resources/update': case 'lovelace/resources/create':return {};
   case 'lovelace/dashboards/create':present=true;return {};
   case 'lovelace/config':reads++;if(mutateReads.includes(reads))current={...current,concurrent:reads};return structuredClone(current);
   case 'lovelace/config/save':saves++;if(failSaves.includes(saves))throw Error('save failed');current=structuredClone(msg.config);if(omitDesignSaves.includes(saves))current.views=current.views.filter(v=>v.path!=='design');return {};
   default:throw Error('Unexpected '+msg.type);
  }
 }};
 return {hass,calls,state:()=>current,saves:()=>calls.filter(c=>c.type==='lovelace/config/save')};
}
const withView=(config,path)=>({...config,views:[...config.views,view(path)]});
const withoutBooks=views=>views.filter(v=>v.path!=='buchungen');
const checkBooks=(m,visible=[{user:'user-1'},{user:'user-2'}])=>{assert.equal(m.state().views[1].path,'buchungen');assert.deepEqual(m.state().views[1],{...view('buchungen'),visible});};
(async()=>{
 let config=withView(base(),'auswertungen'),m=make(config);
 assert.equal(await provision(m.hass),'existing');assert.equal(m.saves().length,1);assert.deepEqual(withoutBooks(m.state().views).slice(0,-1),config.views);assert.deepEqual(m.state().views.at(-1),{...view('design'),visible:[{user:'user-1'},{user:'user-2'}]});assert.deepEqual(m.state().custom_setting,config.custom_setting);checkBooks(m);
 await provision(m.hass);assert.equal(m.saves().length,1,'idempotent');
 config=base();m=make(config);await provision(m.hass);assert.deepEqual(m.state().views.slice(-2).map(v=>v.path),['auswertungen','design']);assert.equal(m.saves().length,1);assert.deepEqual(withoutBooks(m.state().views).slice(0,-2),config.views);
 config=withView(base(),'design');m=make(config);await provision(m.hass);assert.deepEqual(withoutBooks(m.state().views).slice(0,-1),config.views);assert.equal(m.state().views.at(-1).path,'auswertungen');
 config=withView(withView(base(),'design'),'auswertungen');config.views.splice(1,0,{...view('buchungen'),visible:config.views[0].visible});m=make(config);await provision(m.hass);assert.equal(m.saves().length,0);assert.deepEqual(m.state(),config);
 for(const path of ['design','auswertungen','buchungen']){config={...base(),views:[...base().views,{path,title:'Andere Ansicht',cards:[]}]};m=make(config);await assert.rejects(provision(m.hass),/bereits verwendet/);assert.equal(m.saves().length,0);assert.deepEqual(m.state(),config)}
 config=withView(withView(base(),'design'),'design');m=make(config);await assert.rejects(provision(m.hass),/bereits verwendet/);assert.equal(m.saves().length,0);
 config={...base(),views:base().views.filter(v=>!['stammdaten','monatsuebersicht'].includes(v.path))};m=make(config);await assert.rejects(provision(m.hass),/nicht eindeutig/);assert.equal(m.saves().length,0);
 m=make(base(),{admin:false});await assert.rejects(provision(m.hass),/Administratorrechte/);assert.equal(m.calls.length,0);
 m=make(null,{exists:false,resources:[]});assert.equal(await provision(m.hass),'created');assert.deepEqual(m.state(),initial);assert.equal(m.state().views.length,8);assert.equal(m.saves().length,1);
 m=make(base(),{mutateReads:[2]});await provision(m.hass);assert.equal(m.state().concurrent,2);assert.equal(m.saves().length,1);assert.equal(m.state().views.at(-1).path,'design');
 m=make(base(),{mutateReads:[2,4,6]});await assert.rejects(provision(m.hass),/gleichzeitige Änderung/);assert.equal(m.saves().length,0);
 m=make(base(),{resources:[{id:'one',url:'/api/finance_tracker/ui/main.js'},{id:'two',url:'/api/finance_tracker/ui/main.js'}]});await assert.rejects(provision(m.hass),/Mehrere Finance-Tracker-Ressourcen/);assert.equal(m.saves().length,0);
 m=make(null,{exists:false,resources:[],omitDesignSaves:[1]});assert.equal(await provision(m.hass),'created');assert.deepEqual(m.state(),initial);assert.equal(m.saves().length,2,'partial fresh save repaired and verified');
 m=make(withView(base(),'auswertungen'),{omitDesignSaves:[1]});await provision(m.hass);assert.equal(m.saves().length,2,'partial update repaired and verified');assert.equal(m.state().views.at(-1).path,'design');
 m=make(withView(base(),'auswertungen'),{omitDesignSaves:[1,2,3]});await assert.rejects(provision(m.hass),/nicht vollständig bestätigt/);assert.equal(m.saves().length,3);
 config=withView(base(),'auswertungen');config.views.find(v=>v.path==='monatsuebersicht').visible=false;m=make(config);await provision(m.hass);assert.equal(m.state().views.at(-1).visible,false,'explicit visibility preserved from monthly overview');
 m=make(null,{exists:false,resources:[],failSaves:[1]});await assert.rejects(provision(m.hass),/save failed/);assert.equal(await provision(m.hass),'created');assert.deepEqual(m.state(),initial);assert.equal(m.calls.filter(c=>c.type==='lovelace/dashboards/create').length,1);
 m=make({views:[]});await assert.rejects(provision(m.hass),/nicht eindeutig/);assert.equal(m.saves().length,0,'never populate pre-existing empty dashboard');
 config=base();for(const v of config.views){const old={monatsuebersicht:'Monatsübersicht',finanzplanung:'Finanzplanung',stammdaten:'Stammdaten',abschluss:'Abschluss'}[v.path];if(old){v.title=old;delete v.subview;}}m=make(config);await provision(m.hass);checkBooks(m);assert.equal(m.state().views.find(v=>v.path==='monatsuebersicht').title,'Monat');assert.equal(m.state().views.find(v=>v.path==='stammdaten').subview,true);assert.deepEqual(m.state().views.find(v=>v.path==='eigene'),config.views.find(v=>v.path==='eigene'));
 // Existing household split: preserve planning visibility, add only a shared subview.
 config=withView(withView(base(),'design'),'auswertungen');
 config.views=config.views.filter(v=>v.path!=='abschlussuebersicht');
 config.views.find(v=>v.path==='finanzplanung').visible=[{user:'user-1'}];
 config.views.find(v=>v.path==='abschluss').visible=[{user:'user-1'},{user:'user-2'}];
 config.views.splice(1,0,{...view('buchungen'),visible:config.views[0].visible});
 m=make(config);await provision(m.hass);
 assert.deepEqual(m.state().views.slice(0,-1),config.views);
 assert.deepEqual(m.state().views.at(-1),{...view('abschlussuebersicht'),visible:[{user:'user-1'},{user:'user-2'}]});
 assert.equal(m.state().views.at(-1).subview,true);
 await provision(m.hass);assert.equal(m.saves().length,1);
 config={...config,views:[...config.views,{path:'abschlussuebersicht',title:'Eigene Ansicht',cards:[]}]};
 m=make(config);await assert.rejects(provision(m.hass),/bereits verwendet/);assert.equal(m.saves().length,0);
 console.log('PASS: update Design only, both, Auswertungen only, no-op/idempotency, conflicts/duplicates, missing master/admin, new install, concurrent modification retry/abort, duplicate resource, partial fresh/update save readback repair, persistent incomplete save, monthly-overview visibility, failed first save recovery, pre-existing empty dashboard preserved');
})().catch(err=>{console.error(err);process.exitCode=1});
