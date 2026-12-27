const assert=require('node:assert/strict'),fs=require('fs');
const src=fs.readFileSync(__dirname+'/../panel/entrypoint.js','utf8');
global.window={FTDisplayDate:String};
const host=new Function('return ({'+src.slice(src.indexOf('    renderBalances('),src.indexOf('    renderBookingChronicle('))+'})')();
const month=new Date().toLocaleDateString('sv-SE').slice(0,7);
Object.assign(host,{month,accountMeta:{a:{inflow_enabled:true,inflow_goal:100000}},balanceGroupsOpen:{Familie:true},rankAccounts:x=>x,ownerNames:()=>['Familie'],owner:()=>'Familie',money:x=>(x/100).toFixed(2)+' €',esc:String,bank:()=>'Bank',accountLabel:()=>'Girokonto',isFavorite:()=>false});
const data={accounts:[{id:'a',active:1,opening_date:'2000-01-01',month_start_cents:0,month_end_cents:123456}],account_transactions:[['income',50000],['transfer',20000],['transfer',-5000],['income',20000,1]].map(([kind,amount_cents,voided])=>({kind,amount_cents,voided,booked:month+'-01',account_id:'a'}))};
assert.match(host.renderBalances(data),/300.00 € fehlen/);
host.accountMeta.a.inflow_goal=70000;
assert.match(host.renderBalances(data),/1\/1 erreicht/);
host.accountMeta.a.inflow_enabled=false;
assert.doesNotMatch(host.renderBalances(data),/Mindestgeldeingang/);
const renderSource=src.slice(src.indexOf('    renderBalances('),src.indexOf('    renderBookingChronicle('));
function fixture(today,selected=today.slice(0,7),goal=100000,active=true,expanded=true){
  class FixedDate extends Date {constructor(...args){super(...(args.length?args:[today+'T12:00:00']));}}
  const instance=new Function('Date','return ({'+renderSource+'})')(FixedDate);
  Object.assign(instance,{...host,renderBalances:instance.renderBalances},{month:selected,accountMeta:{a:{inflow_enabled:true,inflow_goal:goal}},balanceGroupsOpen:{Familie:expanded},liquidityReport:{as_of:today,accounts:[]}});
  const fixture={accounts:[{...data.accounts[0],active}],account_transactions:[
    ['income',50000,0,1],['transfer',20000,0,2],['transfer',-5000,0,3],['income',20000,1,4],['income',30000,0,31]
  ].map(([kind,amount_cents,voided,day])=>({kind,amount_cents,voided,booked:selected+'-'+String(day).padStart(2,'0'),account_id:'a'}))};
  return instance.renderBalances(fixture);
}
assert.doesNotMatch(fixture('2026-12-23'),/ft-inflow-warning/);
assert.match(fixture('2026-12-24'),/! Achtung · Noch 7 Tage/);
assert.match(fixture('2026-12-25'),/! 1 Konto offen · Noch 6 Tage/);
assert.match(fixture('2026-12-30'),/Noch 1 Tag/);
assert.match(fixture('2026-12-31', '2026-12', 110000),/Heute Monatsende/);
assert.doesNotMatch(fixture('2026-12-31'),/ft-inflow-warning/);
assert.doesNotMatch(fixture('2026-12-25','2026-12',70000),/ft-inflow-warning/);
assert.doesNotMatch(fixture('2026-12-25','2026-12',100000,false),/Mindestgeldeingang/);
assert.match(fixture('2026-12-25','2026-12',100000,true,false),/! 1 Konto offen/);
assert.match(fixture('2027-01-01','2026-12',110000),/ft-inflow-missed/);
assert.doesNotMatch(fixture('2026-12-25','2027-01'),/ft-inflow-warning|ft-inflow-missed/);
assert.match(fixture('2027-02-21'),/Noch 7 Tage/);
assert.doesNotMatch(fixture('2028-02-21'),/ft-inflow-warning/);
assert.match(fixture('2028-02-22'),/Noch 7 Tage/);
console.log('PASS inflow threshold, credited transfers, exclusion, month boundaries, leap year and collapsed group');
