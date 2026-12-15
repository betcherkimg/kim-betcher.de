const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const {DatabaseSync} = require("node:sqlite");
test("Testprofil sieht nur eigene Pakete und kann keine Teamkontakte nehmen",async()=>{
 const code=fs.readFileSync("cloudflare/smartadm-office-api/worker.js","utf8");
 const scope=vm.createContext({Response,Request,TextEncoder,TextDecoder,URL,Intl,crypto:require("node:crypto").webcrypto});
 vm.runInContext(code.replace("export default {","globalThis.worker = {")+
   ';poolReady=true;globalThis.demo=TEST_LEAVE_USER_ID;',scope);
 const db=new DatabaseSync(":memory:");
 const env={BOSS_USER_ID:"boss",DB:{prepare(sql){
  return {args:[],bind(...args){this.args=args;return this},first(){return db.prepare(sql).get(...this.args)},
    all(){return {results:db.prepare(sql).all(...this.args)}}};
 }}};
 try{
  db.exec(`CREATE TABLE office_members(clerk_user_id,display_name);
    CREATE TABLE office_branches(id,name);
    CREATE TABLE office_call_pool(branch_id, teams, assigned_to, due_date, archived_at);
    CREATE TABLE office_calls(assigned_to,status,attempts);
    INSERT INTO office_call_pool(branch_id,teams,assigned_to) VALUES (1,0,NULL),(2,0,'employee');`);
  db.prepare('INSERT INTO office_members VALUES(?,?)').run(scope.demo,'Test');
  db.prepare('INSERT INTO office_call_pool(branch_id,teams,assigned_to) VALUES(3,0,?)').run(scope.demo);
  for(const [userId,places] of [[scope.demo,['3']],['employee',['1','2']],['boss',['1','2','3']]]){
    const res=await scope.listPool({env,userId});
    assert.deepEqual((await res.json()).map(p=>p.place).sort(),places);
  }
  const request=new Request("https://office.invalid/pool/take",{method:"POST",body:JSON.stringify({place:'1',mine:false})});
  assert.equal((await scope.takeFromPool({request,env,userId:scope.demo})).status,403);
  assert.equal(db.prepare("SELECT count(*) n FROM office_calls").get().n,0);
 }finally{db.close()}
});
test("Persönliche Beratung ist auf den ursprünglichen Inhaber und den Übergangszeitraum begrenzt",async()=>{
 const code=fs.readFileSync("cloudflare/smartadm-office-api/worker.js","utf8");
 const scope=vm.createContext({Response,Request,TextEncoder,TextDecoder,URL,Intl,crypto:require("node:crypto").webcrypto});
 vm.runInContext(code.replace("export default {","globalThis.worker = {")+
   ';globalThis.owner=S5_USER_ID;Date.now=()=>1803855599999;',scope);
 let queries=0;
 const env={BOSS_USER_ID:scope.owner,DB:{prepare(){return {bind(id){
    queries++;assert.equal(id,scope.owner);return {first(){return {profile:'{"name":"Demo"}'}}};
 }}}}};
 for(const userId of ["employee","partner","admin"]){
   assert.equal((await scope.advisorIntro({env:{...env,BOSS_USER_ID:userId},userId})).status,403);
 }
 const result=await scope.advisorIntro({env,userId:scope.owner});
 assert.match(result.headers.get("Cache-Control"),/no-store/);
 assert.deepEqual(await result.json(),{name:"Demo"});
 vm.runInContext("Date.now=()=>1803855600000",scope);
 assert.equal((await scope.advisorIntro({env,userId:scope.owner})).status,410);
 assert.equal(queries,1);
});
