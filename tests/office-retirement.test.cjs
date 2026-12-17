const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('Kein Löschlauf, keine Sperre und keine Browserbereinigung im März 2027',async()=>{
  const worker=fs.readFileSync('cloudflare/smartadm-office-api/worker.js','utf8');
  assert.doesNotMatch(worker,/so6Retire|so6_retirement|so6Closed|SO6_END/);
  const scope=vm.createContext({Response,Request,TextEncoder,TextDecoder,URL,Intl,crypto:require("node:crypto").webcrypto});
  vm.runInContext(worker.replace("export default {","globalThis.worker = {"),scope);
  for(const now of [1803855599999,1803855600000,Date.parse("2028-01-01")]){
    vm.runInContext('Date.now=()=>'+now,scope);
    const res=await scope.worker.fetch(new Request('https://office.invalid/so6/stand'),{},{});
    const status=await res.json();
    assert.equal(status.closed,false);
    assert.equal(status.cut-status.now,86400000);
    assert.equal(status.calls,undefined);
    assert.equal(status.sales,undefined);
  }
  for(const file of ['identity6.js','index.html','presentation.js']){
    assert.doesNotMatch(fs.readFileSync('smartadm/office/'+file,'utf8'),/status\.closed|dataset\.retired|data-retired|01\.03\.2027/);
  }
});
