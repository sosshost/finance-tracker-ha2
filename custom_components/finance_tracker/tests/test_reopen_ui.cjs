const fs=require('fs'),assert=require('assert');
const source=fs.readFileSync(require('path').join(__dirname,'../panel/closing_ui.js'),'utf8');
const start=source.indexOf('    async reopen()'),end=source.indexOf('    async saveOwner(',start);
const reopen=new Function('return ({'+source.slice(start,end)+'})')().reopen;
(async()=>{
 let calls=[];global.window={FTDialog:{confirm:async()=>true}};
 const host=()=>({busy:false,month:'2026-11',edits:{a:'10'},view:'finish',render(){},resetGroups(){},async refresh(){this.busy=false;},_hass:{async callWS(x){calls.push(x)}}});
 let h=host();await reopen.call(h);assert.equal(calls.length,1);assert.equal(calls[0].op,'reopen_closing');assert.deepEqual(calls[0].data,{month:'2026-11'});assert.equal(h.view,'accounts');assert.deepEqual(h.edits,{});
 calls=[];window.FTDialog.confirm=async()=>false;await reopen.call(host());assert.equal(calls.length,0);
 h=host();window.FTDialog.confirm=async()=>{h.month='2026-12';return true};await reopen.call(h);assert.equal(calls.length,0);
 h=host();h.busy=true;await reopen.call(h);assert.equal(calls.length,0);
 h=host();window.FTDialog.confirm=async()=>true;h._hass.callWS=async()=>{throw Error('denied')};await reopen.call(h);assert.equal(h.error,'denied');assert.equal(h.busy,false);assert.equal(h.view,'finish');
 console.log('PASS: UI success, cancellation, month-switch race, busy guard, backend error');
})().catch(e=>{console.error(e);process.exit(1)});
