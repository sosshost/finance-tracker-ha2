const assert=require('node:assert/strict');
const src=require('fs').readFileSync(__dirname+'/../panel/templates_ui.js','utf8');
const ids=['expense','income','saving_transfer'];
const templates=ids.map((kind,i)=>({kind,name:'Test'+i,id:String(i),months:i?['12']:['01'],active:i!==1,amount_cents:100}));
const panel={templates,templateTab:'expense',expandedGroups:new Set(),categoryDisplay:()=> 'Bank',esc:String,money:String,month:'2026-12',accountMeta:{},accounts:[]};
const render=new Function(src.slice(src.indexOf('const kinds='),src.indexOf('this.shadowRoot.innerHTML=`<style>',src.indexOf('const kinds=')))+'return `'+src.split('<legend>Vorlagenpositionen</legend>')[1].split('</fieldset></main>')[0]+'`;');
for(const [filter,want] of [['all',3],['month',2],['active',2]]){
 panel.filter=filter;
 const html=render.call(panel);
 assert.equal(html.match(/role="tab"/g).length,3);
 assert.equal(html.match(/aria-selected="true"/g).length,1);
 assert.equal(html.match(/data-edit=/g).length,want);
 for(const [i,id] of ids.entries()){
 const pane=html.split('data-tpl-pane="'+id+'"')[1].split('role="tabpanel"')[0];
 assert.equal(pane.includes('Test'+i),filter==='all'||(filter==='month'?i!==0:i!==1));
 }
}
const tabs=ids.map(tplTab=>({dataset:{tplTab},setAttribute(){},addEventListener(k,f){this[k]=f},focus(){this.focused=true}}));
const panes=ids.map(tplPane=>({dataset:{tplPane}}));
const groups=ids.map(tplGroup=>({dataset:{tplGroup},querySelector:()=>({}),setAttribute(){}}));
const button={setAttribute(){},addEventListener(k,f){this[k]=f}};
panel.shadowRoot={getElementById:()=>button,querySelectorAll:s=>s==='[data-tpl-tab]'?tabs:s==='[data-tpl-pane]'?panes:groups.filter((_,i)=>!panes[i].hidden)};
new Function('ids',src.slice(src.indexOf('const groupButtons='),src.indexOf(" this.shadowRoot.querySelectorAll('[data-tpl-group]').forEach"))).call(panel,ids);
tabs[1].click();button.click();assert.deepEqual([...panel.expandedGroups],['income']);
tabs[1].keydown({key:'End',preventDefault(){}});assert(tabs[2].focused);
assert.deepEqual(panes.map(p=>p.hidden),[true,true,false]);
assert.equal(button.textContent,'Alles aufklappen');
tabs[1].click();assert.equal(button.textContent,'Alles zuklappen');
panel.filter='all';
const all=render.call(panel);
assert.equal(all.split('class="tpl-group-name">Bank</span>').length-1,2);
assert(all.includes('class="tpl-group-name">Konten</span>'));
for(const label of ['Einnahmen','Ausgaben'])assert(all.includes('data-tpl-group="'+label+' / Bank"'));
