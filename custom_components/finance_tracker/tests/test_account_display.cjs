const fs=require('fs'),assert=require('assert'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../panel/entrypoint.js'),'utf8');
const a=src.indexOf('    transactionAccountLabel('),b=src.indexOf('    bank(a)',a);
const methods=new Function('return ({'+src.slice(a,b).replaceAll('\n    }\n','\n    },\n').replace(';}\n    accountLabel',';},\n    accountLabel')+'})')();
const host={...methods,accountMeta:{a:{display_name:'Mein Giro'},b:{display_name:'Sparkonto'}},data:{accounts:[{id:'a',name:'Technisch A'},{id:'b',name:'Technisch B'},{id:'c',name:'Kontostand Privat'}]}};
assert.equal(host.transactionAccountLabel('a','Alt'),'Mein Giro');assert.equal(host.transactionAccountLabel('b','Alt'),'Sparkonto');assert.equal(host.transactionAccountLabel('c','Alt'),'Privat');assert.equal(host.transactionAccountLabel('missing','Fallback'),'Fallback');assert.equal(host.transactionAccountLabel(null,null),'Ohne Konto');
host.data.accounts=[];assert.equal(host.transactionAccountLabel('a','Alt'),'Mein Giro');
const u=fs.readFileSync(path.join(__dirname,'../panel/unified.js'),'utf8');assert(u.includes("const ledger=this.shadowRoot.querySelector('#ledger > *');\n      const fields="));
console.log('PASS: display names, both transfer accounts, missing metadata/accounts and search reference');
