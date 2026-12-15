const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {DatabaseSync} = require('node:sqlite');

test('Berlin cutoff, rollback and isolation of the retired Office archive',async()=>{
  const worker=fs.readFileSync('cloudflare/smartadm-office-api/worker.js','utf8');
  const scope=vm.createContext({TextEncoder,TextDecoder,URL,Intl,crypto:require("node:crypto").webcrypto});
  vm.runInContext(worker.replace("export default {","globalThis.worker = {")+
    ';globalThis.retire=so6Retire;globalThis.owner=S5_USER_ID;',scope);
  const db=new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE office_members(clerk_user_id);
    CREATE TABLE office_tasks(id INTEGER PRIMARY KEY,created_by,title);
    CREATE TABLE office_calls(created_by,branch_id,fk_task_id);
    CREATE TABLE office_call_pool(created_by,branch_id);
    CREATE TABLE office_branches(id);
    CREATE TABLE office_contact_history(snapshot);
    CREATE TABLE s5_items(user_id);
    CREATE TABLE so6_advice(owner,profile);
    CREATE TABLE s5_meta(user_id);
    CREATE TABLE kompass_state(clerk_user_id);
    CREATE TABLE work_entries(minutes,appointments);
    INSERT INTO work_entries VALUES (60,1);
    INSERT INTO office_branches VALUES(1),(2);
    INSERT INTO office_tasks VALUES(200,'system','Sicherheitsmeldung'),(201,'other','Interner Auftrag');
    CREATE TRIGGER office_calls_preserve BEFORE DELETE ON office_calls BEGIN SELECT RAISE(ABORT,'gesperrt'); END;
    CREATE TRIGGER simulate_error BEFORE DELETE ON s5_meta BEGIN SELECT RAISE(ABORT,'Testfehler'); END;`);
  for(const user of [scope.owner,'other']){
    db.prepare("INSERT INTO so6_advice VALUES(?, '{}')").run(user);
    for(const table of ['office_members','s5_meta','s5_items','kompass_state'])db.prepare('INSERT INTO '+table+' VALUES(?)').run(user);
    for(const table of ['office_calls','office_call_pool'])db.prepare('INSERT INTO '+table+'(created_by,branch_id) VALUES(?,?)').run(user,user==='other'?2:1);
    db.prepare('INSERT INTO office_contact_history VALUES(?)').run(JSON.stringify({created_by:user}));
  }
  const env={BOSS_USER_ID:scope.owner,DB:{
    prepare(sql){return {sql,args:[],bind(...args){this.args=args;return this},first(){return db.prepare(sql).get(...this.args)},run(){return db.prepare(sql).run(...this.args)}}},
    async batch(statements){db.exec('BEGIN');try{for(const s of statements)s.run();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}
  }};
  const count=t=>db.prepare('SELECT count(*) n FROM '+t).get().n;
  try {
    vm.runInContext('Date.now=()=>1803855599999',scope);
    await scope.retire(env);
    assert.equal(count('s5_meta'),2);
    vm.runInContext('Date.now=()=>1803855600000',scope);
    await assert.rejects(scope.retire(env),/Testfehler/);
    assert.equal(count('office_calls'),2);
    assert.equal(count('so6_advice'),2);
    assert.equal(count('so6_retirement'),0);
    db.exec('DROP TRIGGER simulate_error');
    await scope.retire(env);
    await scope.retire(env);
    for(const table of ['s5_meta','s5_items','office_calls','office_call_pool','office_branches','office_contact_history','kompass_state','so6_retirement'])assert.equal(count(table),1,table);
    assert.deepEqual(db.prepare('SELECT owner FROM so6_advice').all().map(row=>row.owner),['other']);
    assert.equal(db.prepare('SELECT user_id FROM s5_items').get().user_id,'other');
    assert.equal(db.prepare('SELECT appointments FROM work_entries').get().appointments,1);
    assert.equal(count('office_tasks'),2);
    assert.throws(()=>db.exec('DELETE FROM office_calls'),/Kontakte bleiben/);
  }finally{db.close()}
});
