// Run with Node.js. Uses the shipped UI classes and never contacts Home Assistant.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const classes = new Map(), writes = [];
const history = {
  state: {ha: 'route'},
  replaceState(state) {this.state = state; writes.push('replace');},
  pushState(state) {this.state = state; writes.push('push');}
};
const window = {addEventListener() {}};
const context = vm.createContext({
  window, history, HTMLElement: class {}, console,
  customElements: { get: key => classes.get(key), define: (k,v) => classes.set(k,v) }
});
function load(file) {
  const script = fs.readFileSync(path.join(__dirname, '../panel', file+'.js'), 'utf8');
  vm.runInContext(script, context, {filename: file});
  const tag = script.match(/const tag\s*=\s*'([^']+)'/)[1];
  return Object.create(classes.get(tag).prototype);
}

const app = load('unified'), ledger = load('entrypoint'), closing = load('closing_ui');
let section = 'overview';
Object.assign(app, {
  ready:true, isConnected:true, active:'ledger', _historyKey:'a', dashboardMode:true,
  shadowRoot:{querySelector:selector => selector==='#ledger > *' ? ledger : null},
  _section:() => section, _closeSearch() {},
  _chooseSubnav(s) {this._remember('ledger',s);section=s;}
});
app._chooseSubnav('overview');
assert.equal(writes.length,0);
app._chooseSubnav('changes');
assert.equal(history.state.ha,'route');
assert.equal(history.state.ftNavigation.sub,'changes');
app._restoreNavigation({owner:'b',view:'ledger',sub:'overview'});
app._restoreNavigation({owner:'a',view:'closing',sub:'checks'});
assert.equal(section,'changes');
app._restoreNavigation({owner:'a',view:'ledger',sub:'overview'});
assert.equal(section,'overview');
assert.deepEqual(writes,['replace','push']);

ledger.data = {accounts:[{id:'a',name:'Konto A'},{id:'b',name:'Konto B'}]};
ledger.accountMeta = {
  a:{owner:'Nord',bank:'Testbank',display_name:'Giro'},
  b:{owner:'Süd',bank:'Testbank',display_name:'Giro'}
};
assert.equal(ledger.transactionAccountLabel('a'),'Giro · Nord · Testbank');
const tx = {account_id:'a', amount_cents:-125000};
assert(app._searchScore(tx,'Nord')>0);
assert.equal(app._searchScore(tx,'−1.250,00 €'),100);
assert.equal(app._searchScore(tx,'+1250'),0);
assert.equal(app._searchScore(tx,'1250,01'),0);
ledger.accountMeta.b.owner='Nord';
assert.match(ledger.transactionAccountLabel('b'),/Konto B$/);

(async()=>{
  let resolve, scope, title;
  const calls=[];
  window.FTDialog={confirm:(t,s)=>{title=t;scope=s;return new Promise(done=>{resolve=done;});}};
  Object.assign(closing,{month:'2026-03',_hass:{callWS:async req=>calls.push(req)},refresh:async()=>{}});
  const first=closing.finish('Nord');
  assert.match(scope,/Nord/);
  assert.match(title,/März 2026/);
  await closing.finish('Nord');
  resolve(true);
  await first;
  assert.equal(calls.length,1);
  assert.equal(calls[0].op,'confirm_closing');
  assert.equal(calls[0].data.owner,'Nord');
  const stale=closing.finish();
  assert.match(scope,/Alle Kontoinhaber/);
  closing.month='2026-04';
  resolve(true);
  await stale;
  assert.equal(calls.length,1);
  assert.equal(closing._finishing,false);
  console.log('Navigation, Suche, Kontonamen und Abschluss OK');
})().catch(err=>{console.error(err);process.exitCode=1;});
