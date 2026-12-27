const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(require('node:path').join(__dirname,'../panel/unified.js'),'utf8'),window={};
vm.runInNewContext(src.slice(src.indexOf('  const sessions=new Map();'),src.indexOf('  function groupedFilters')),{window});
const {selection,matches,hydrate,saveAccounts,restoreMonths,saveMonths}=window.FTFilters;
const panel=id=>({_hass:{user:{id}},month:'2026-12',data:{categories:[
 {id:'c',filter_group_id:'home'},{id:'d',filter_group_id:'home'},{id:'e',name:'Auto · Kraftstoff'}
]}});
const p=panel('one'),q=panel('one'),r=panel('two');
p.accountTrendHidden=new Set(['a']);p.unassignedTrendHidden=true;saveAccounts(p);
hydrate(q);assert(q.accountTrendHidden.has('a'));assert(!selection(r).accounts.size);
assert(!matches(q,{account_id:'a'}));assert(!matches(q,{}));assert(matches(q,{account_ids:['a','b']},false));
for(const key of ['to_id','to_account_id'])assert(matches(q,{kind:'transfer',account_id:'a',[key]:'b'}));
selection(q).categories.add('expense:home');
for(const id of ['c','d']){
 assert(!matches(p,{kind:'expense',account_id:'b',category_id:id}));
 assert(matches(p,{kind:'income',account_id:'b',category_id:id}));
}
selection(q).categories.add('expense:name:Auto');
assert(!matches(p,{kind:'expense',account_id:'b',category_id:'e'}));
selection(q).categories.add('saving_transfer:uncategorized');
assert(!matches(p,{kind:'transfer',from_id:'a',to_id:'b'}));
assert(matches(p,{kind:'transfer',from_id:'a',to_id:'b'},false));
p.trendMonths=new Set(['2026-11','2027-01']);saveMonths(p);q.section='annual';restoreMonths(q);
assert.equal([...q.trendMonths].join(','),'2026-11,2027-01');
p.trendMonths.clear();saveMonths(p);restoreMonths(q);assert.equal(q.trendMonths.size,0);
console.log('Shared filters OK');
