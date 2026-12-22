const assert=require('node:assert/strict');
const src=require('fs').readFileSync(__dirname+'/../panel/planning_ui.js','utf8');
const method=src.split(' ownerChartMarkup(){')[1].split('\n }')[0];
const render=new Function(method);
for (const n of [0,1,3,5]){
 const groups=Array.from({length:n},(_,i)=>({owner:'Kontoinhaber mit langem Namen '+i,income:i,expense:0}));
 const html=render.call({ownerOverview:{},ownerGroups:()=>groups,ownerSelection:a=>a.slice(0,3).map(g=>g.owner),ownerTransferVisual:()=>({svg:'',outside:'',note:''}),esc:String,money:String});
 assert.match(html,/<h2>Bilanz nach Kontoinhaber<\/h2>/);
 assert.equal((html.match(/data-owner-index=/g)||[]).length,2*Math.min(n,3));
 assert.equal((html.match(/data-owner-target=/g)||[]).length,Math.min(n,3));
 assert.equal((html.match(/data-owner-source=/g)||[]).length,Math.max(0,n-3));
 assert(!html.includes('⋮'));
}
