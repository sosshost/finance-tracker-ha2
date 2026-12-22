const assert=require('node:assert/strict'),fs=require('fs');
const src=fs.readFileSync(__dirname+'/../panel/planning_ui.js','utf8');
const positionKinds=['expense','income','saving_transfer'],rowkind={expense:'Ausgaben',income:'Einnahmen',saving_transfer:'Umbuchungen'};
const rows=positionKinds.map((kind,i)=>({kind,name:'Test'+i,position_id:'id'+i,_groupStart:true,_group:rowkind[kind]+' / Bank / Inland',amount_cents:100}));
const tabs=positionKinds.map(positionTab=>({dataset:{positionTab},setAttribute(k,v){this[k]=v},focus(){this.focused=true},addEventListener(k,f){this[k]=f}}));
const panes=positionKinds.map(positionPane=>({dataset:{positionPane}}));
const panel={categoryUnmappedMarkup:()=>'<div>Zuordnung prüfen</div>',positionTab:'expense',esc:String,shadowRoot:{querySelectorAll:s=>s==='[data-position-tab]'?tabs:panes},selectPositionTab:new Function('kind','focus',src.split(' selectPositionTab(kind,focus=false){')[1].split('\n }')[0])};
const markup=src.split('Monatspositionen</h2>')[1].split('</section>`:\'\'}\n')[0];
const render=new Function('positionKinds','rows','rowkind','fmt','return `'+markup+'`');
const html=render.call(panel,positionKinds,rows,rowkind,String);
assert.equal((html.match(/role="tab"/g)||[]).length,3);
assert.equal((html.match(/aria-selected="true"/g)||[]).length,1);
for(const [i,kind] of positionKinds.entries()){
 const content=html.split('id="positions-'+kind+'"')[1].split('</table>')[0];
 assert(content.includes('Test'+i));assert.equal(content.match(/data-plan-position-id=/g).length,1);
}
assert.equal(render.call(panel,positionKinds,[],rowkind,String).match(/Keine Positionen/g).length,3);
new Function('positionKinds',src.slice(src.indexOf(" this.shadowRoot.querySelectorAll('[data-position-tab]').forEach"),src.indexOf('\n }\n}',src.indexOf(" this.shadowRoot.querySelectorAll('[data-position-tab]').forEach")))).call(panel,positionKinds);
tabs[1].click();assert.equal(panel.positionTab,'income');
tabs[1].keydown({key:'End',preventDefault(){}});assert(tabs[2].focused);
assert.deepEqual(panes.map(p=>p.hidden),[true,true,false]);
tabs[2].keydown({key:'ArrowRight',preventDefault(){}});assert.equal(panel.positionTab,'expense');
assert(fs.readFileSync(__dirname+'/../panel/unified.js','utf8').includes('panel.selectPositionTab(positionPane.dataset.positionPane)'));

assert(!src.includes('Kategorien · '));
assert.equal(html.match(/Zuordnung prüfen/g).length,1);
assert.equal(html.split('<span>Bank / Inland</span>').length-1,3);
for(const label of Object.values(rowkind))assert(html.includes('data-plan-group="'+label+' / Bank / Inland"'));
