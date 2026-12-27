const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const classes={},window={addEventListener(){},removeEventListener(){}},ctx=vm.createContext({window,console,HTMLElement:class{},customElements:{get:k=>classes[k],define:(k,v)=>classes[k]=v}});
for (const name of ['unified','entrypoint','closing_ui','interest_ui'])vm.runInContext(fs.readFileSync(path.join(process.env.FT_SOURCE||path.join(__dirname,'..'),'panel',name+'.js'),'utf8'),ctx);
const ledger=Object.create(classes['finance-tracker-panel-v452'].prototype);
const closing=Object.create(classes['finance-tracker-closing-panel-v452'].prototype);
assert.equal(closing.cents('12.34'),1234);
for(const [v,c] of [['1.234,56',123456],['1234.56',123456],['12,34',1234],['12.34',1234],['0',0]]){
 for(const f of [v=>closing.cents(v),v=>ledger.cents(v),v=>ledger.closingInputCents(v),v=>ledger.expressionCents(v),v=>window.FTInterest.cents(v)])assert.equal(f(v),c);
}
for(const v of ['12.34,56','1.2.3','1,,2','a','Infinity'])for(const f of [v=>closing.cents(v),v=>ledger.cents(v),v=>ledger.expressionCents(v),v=>window.FTInterest.cents(v)])assert.throws(()=>f(v));
assert.equal(ledger.expressionCents('1.234,56 + 0,44'),123500);
assert.equal(ledger.expressionCents('120/3+5'),4500);
assert.equal(ledger.expressionCents('1,005'),101);
assert.equal(ledger.expressionCents('-1,005'),-101);
assert.throws(()=>ledger.expressionCents('4/0'));
console.log('PASS amounts');
