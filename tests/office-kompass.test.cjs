// Kompass-Speicher: Versionen schützen vor Überschreiben zwischen Geräten. Testdaten sind frei erfunden.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {spawnSync}=require('node:child_process');
const os=require('node:os');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../cloudflare/smartadm-office-api/worker.js'),'utf8');

function fixture(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'office-kompass-test-')),dbfile=path.join(dir,'db.sqlite');
 function query(sql,args=[]){
  const py=`import sqlite3,json,sys\nr=json.load(sys.stdin)\nc=sqlite3.connect(sys.argv[1]);c.row_factory=sqlite3.Row\ncur=c.execute(r['sql'],r['args']);rows=[dict(x) for x in cur.fetchall()] if cur.description else []\nn=c.execute('SELECT changes()').fetchone()[0];last=cur.lastrowid;c.commit()\nprint(json.dumps({'results':rows,'meta':{'changes':n,'last_row_id':last}}))`;
  const result=spawnSync('python3',['-c',py,dbfile],{input:JSON.stringify({sql,args}),encoding:'utf8'});
  if(result.status!==0)throw Error(result.stderr+'\n'+sql);
  return JSON.parse(result.stdout);
 }
 const db={prepare(sql){let args=[];return {bind(...a){args=a;return this},async all(){return query(sql,args)},async first(){return query(sql,args).results[0]||null},async run(){return query(sql,args)}}},async batch(items){const results=[];for(const item of items)results.push(await item.run());return results}};
 const context=vm.createContext({console,Request,Response,Headers,URL,TextEncoder,TextDecoder,Date,Intl,crypto:globalThis.crypto,atob,btoa});
 vm.runInContext(source.replace('export default {','const worker = {')+`;globalThis.t={getKompass,saveKompass};`,context);
 return {t:context.t,env:{DB:db},query,close(){fs.rmSync(dir,{recursive:true,force:true})}};
}
const put=(value,headers={})=>new Request('https://test.invalid/admin/kompass',{method:'PUT',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(value)});

test('Kompass: erster Stand, Folgestand und Konflikt mit veralteter Version',async()=>{
 const f=fixture();try{
  const ctx={env:f.env,userId:'boss-user'};
  const empty=await (await f.t.getKompass(ctx)).json();assert.equal(empty.data,null);assert.equal(empty.version,0);
  const first=await f.t.saveKompass({...ctx,request:put({data:{tasks:[{id:'a',title:'Eins'}]},version:0})});
  assert.equal(first.status,200);assert.equal((await first.json()).version,1);
  const second=await f.t.saveKompass({...ctx,request:put({data:{tasks:[{id:'a',title:'Zwei'}]},version:1})});
  assert.equal((await second.json()).version,2);
  const stale=await f.t.saveKompass({...ctx,request:put({data:{tasks:[]},version:1})});
  assert.equal(stale.status,409);const body=await stale.json();
  assert.equal(body.version,2);assert.equal(body.data.tasks[0].title,'Zwei');
  const again=await (await f.t.getKompass(ctx)).json();assert.equal(again.data.tasks[0].title,'Zwei');
 }finally{f.close()}
});

test('Kompass: zwei Geräte legen gleichzeitig den ersten Stand an – das zweite bekommt 409 statt 500',async()=>{
 const f=fixture();try{
  const ctx={env:f.env,userId:'boss-user'};
  assert.equal((await f.t.saveKompass({...ctx,request:put({data:{notes:'A'},version:0})})).status,200);
  const res=await f.t.saveKompass({...ctx,request:put({data:{notes:'B'},version:0})});
  assert.equal(res.status,409);assert.equal((await res.json()).data.notes,'A');
 }finally{f.close()}
});

test('Kompass: Größe wird in Bytes gezählt, ungültige Daten werden abgelehnt',async()=>{
 const f=fixture();try{
  const ctx={env:f.env,userId:'boss-user'};
  const big='ü'.repeat(210000); // 210.000 Zeichen, aber 420.000 Bytes
  assert.equal((await f.t.saveKompass({...ctx,request:put({data:{notes:big},version:0})})).status,413);
  assert.equal((await f.t.saveKompass({...ctx,request:put({data:[],version:0})})).status,400);
  assert.equal((await f.t.saveKompass({...ctx,request:put({data:{},version:-1})})).status,400);
 }finally{f.close()}
});
