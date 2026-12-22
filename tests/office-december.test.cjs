const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const crypto=require("node:crypto");
const {DatabaseSync}=require("node:sqlite");

test("Drei buchbare Zusatztermine, Filialbindung, Doppelvergabe, Einladung und Ablauf",async()=>{
  const base="cloudflare/smartadm-office-api/";
  const ctx=vm.createContext({crypto:crypto.webcrypto,console,URL,Request,Response,TextEncoder,TextDecoder,Intl});
  vm.runInContext(fs.readFileSync(base+"worker.js","utf8").replace("export default {","globalThis.worker = {")+
    ";globalThis.boss=S5_USER_ID;notifyUser=async()=>[];Date.now=()=>now",ctx);
  ctx.now=Date.parse("2026-12-17T10:00:00Z");
  const db=new DatabaseSync(":memory:");
  try{
    db.function("unixepoch",()=>Math.floor(ctx.now/1000));
    db.exec(fs.readFileSync(base+"extra-december.sql","utf8"));
    db.exec(`CREATE TABLE office_calls(id INTEGER PRIMARY KEY,customer_name,created_by,assigned_to,branch_id,briefing,
      status DEFAULT 'open',hold_note,archived_at,teams DEFAULT 0,protocol,updated_at,closed_at,phones);
      CREATE TABLE office_branches(id INTEGER PRIMARY KEY,name);
      INSERT INTO office_branches VALUES(1,'Ebnat'),(2,'Hüttlingen'),(3,'Oberkochen');`);
    const token="b".repeat(64);
    db.prepare("INSERT INTO so6_dec26_access VALUES(1,?,?,?)").run(ctx.boss,"s",crypto.createHash('sha256').update(token).digest('hex'));
    for(let i=1;i<=9;i++)db.prepare("INSERT INTO office_calls(id,customer_name,created_by,assigned_to,branch_id) VALUES(?,?,?,?,?)")
      .run(i,"Muster, Maria",i===9?"other":ctx.boss,i===8?"other":"s",i<4?1:i<7?2:i===7?3:1);
    const DB={
      prepare(sql){
        const q=db.prepare(sql);
        return {args:[],bind(...args){this.args=args;return this},
          first(){return q.get(...this.args)},all(){return {results:q.all(...this.args)}},run(){return {meta:q.run(...this.args)}}};
      },
      async batch(list){
        db.exec("BEGIN");try{const results=list.map(q=>q.run());db.exec("COMMIT");return results}
        catch(e){db.exec("ROLLBACK");throw e}
      }
    };
    const env={DB,BOSS_USER_ID:ctx.boss};
    const slots=async(userId="s")=>(await ctx.decemberSlots({env,userId})).json();
    const book=(id,slot,userId="s",confirmationEmail="lea@example.org")=>ctx.decemberBook({env,userId,id,request:{json:async()=>({slot,confirmationEmail,name:"Muster, Maria",note:"intern",invitation:"Unterlagen mitbringen"})}});
    const relay=(data,t=token)=>ctx.worker.fetch(new Request("https://office.invalid/dec26/relay",{
      method:"POST",headers:{authorization:"Bearer "+t},body:JSON.stringify(data)}),env,{});
    assert.deepEqual((await slots()).slots.map(r=>[r.branch,r.date,r.start,r.end]),[
      ["Ebnat","2026-12-22","17:00","18:30"],
      ["Hüttlingen","2026-12-23","15:00","16:30"],["Hüttlingen","2026-12-23","16:30","18:00"]]);
    // Alte Kundenkarten dürfen gesperrte Termine weder buchen noch den Kontakt abschließen.
    assert.equal((await book(3,2)).status,409);
    assert.equal(db.prepare("SELECT status FROM office_calls WHERE id=3").get().status,"open");
    assert.equal((await book(6,5)).status,409);
    assert.equal(db.prepare("SELECT status FROM office_calls WHERE id=6").get().status,"open");
    assert.equal(db.prepare("SELECT count(*) n FROM so6_dec26_invites").get().n,0);
    assert.deepEqual((await slots("other")).slots,[]);
    for(const args of [[1,3],[4,1],[7,1],[8,1],[9,1],[2,1,"other"],[1,6]])assert.ok((await book(...args)).status>=400);
    for(const bad of ["","ohne-at","foo@bar","a@b.de\nCc: c@b.de"])assert.equal((await book(1,1,"s",bad)).status,400);
    db.exec("CREATE TRIGGER stop BEFORE UPDATE ON office_calls BEGIN SELECT RAISE(ABORT,'rollback'); END");
    await assert.rejects(book(1,1),/rollback/);
    db.exec("DROP TRIGGER stop");
    assert.equal((await slots()).slots.length,3);
    const race=await Promise.all([book(1,1),book(2,1)]);
    assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
    const id=race[0].ok?1:2;
    assert.equal((await book(id,1)).status,200);
    assert.equal((await book(id,2)).status,409);
    assert.equal(db.prepare("SELECT count(*) n FROM office_calls WHERE status='R_TA_mT'").get().n,1);
    assert.deepEqual((await slots()).slots.map(r=>r.id),[3,4]);
    assert.equal((await slots(ctx.boss)).bookings[0].customer_name,"Muster, Maria");
    assert.equal((await relay({claim:true},"a".repeat(64))).status,403);
    const job=(await (await relay({claim:true})).json()).job;
    assert.equal(job.name,"Muster, Maria");
    assert.equal(job.invitation,"Bitte Termin per E-Mail bestätigen: lea@example.org\n\nUnterlagen mitbringen");
    assert.ok(!JSON.stringify(job).includes("intern"));
    assert.equal((await (await relay({claim:true})).json()).job,null);
    ctx.now+=181000;
    const retry=(await (await relay({claim:true})).json()).job;
    assert.equal(retry.slot,1);
    assert.equal((await relay({ack:job.lease})).status,404);
    assert.ok((await relay({ack:retry.lease})).ok);
    assert.equal((await (await relay({claim:true})).json()).job,null);
    assert.equal(db.prepare("SELECT invite_name FROM so6_dec26_invites").get().invite_name,null);
    ctx.now=Date.parse("2026-12-22T17:30:00Z");
    assert.equal((await book(3,2)).status,409);
    assert.deepEqual((await slots()).slots.map(r=>r.id),[3,4]);
    assert.equal((await book(5,4,"s",null)).status,200);
    assert.equal((await (await relay({claim:true})).json()).job.invitation,"Unterlagen mitbringen");
    ctx.now=Date.parse("2026-12-23T14:00:00Z");
    assert.equal((await book(6,3)).status,409);
    assert.deepEqual((await slots()).slots,[]);
    ctx.now=Date.parse("2026-12-23T18:30:00Z");
    assert.deepEqual((await slots()).slots,[]);
    assert.equal((await book(6,5)).status,409);
  }finally{db.close()}
});
