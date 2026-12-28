const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const crypto=require("node:crypto");
const {DatabaseSync}=require("node:sqlite");

test("Zwei Zusatztermine in Hüttlingen am 07.01.2027, Filialbindung, Doppelvergabe, Einladung und Ablauf",async()=>{
  const base="cloudflare/smartadm-office-api/";
  const ctx=vm.createContext({crypto:crypto.webcrypto,console,URL,Request,Response,TextEncoder,TextDecoder,Intl});
  vm.runInContext(fs.readFileSync(base+"worker.js","utf8").replace("export default {","globalThis.worker = {")+
    ";globalThis.boss=S5_USER_ID;notifyUser=async()=>[];Date.now=()=>now",ctx);
  ctx.now=Date.parse("2026-12-28T10:00:00Z");
  const db=new DatabaseSync(":memory:");
  try{
    db.function("unixepoch",()=>Math.floor(ctx.now/1000));
    db.exec(fs.readFileSync(base+"extra-december.sql","utf8"));
    db.exec(fs.readFileSync(base+"extra-slots.sql","utf8"));
    db.exec(`CREATE TABLE office_calls(id INTEGER PRIMARY KEY,customer_name,created_by,assigned_to,branch_id,briefing,
      status DEFAULT 'open',hold_note,archived_at,teams DEFAULT 0,protocol,updated_at,closed_at,phones);
      CREATE TABLE office_branches(id INTEGER PRIMARY KEY,name);
      INSERT INTO office_branches VALUES(1,'Ebnat'),(2,'Hüttlingen'),(3,'Oberkochen');`);
    const token="b".repeat(64);
    db.prepare("INSERT INTO so6_dec26_access VALUES(1,?,?,?)").run(ctx.boss,"s",crypto.createHash('sha256').update(token).digest('hex'));
    for(let i=1;i<=9;i++)db.prepare("INSERT INTO office_calls(id,customer_name,created_by,assigned_to,branch_id) VALUES(?,?,?,?,?)")
      .run(i,"Muster, Maria",i===9?"other":ctx.boss,i===8?"other":"s",i<4?2:i===7?3:i<7?1:2);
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
    const slots=async(userId="s")=>(await ctx.listExtraSlots({env,userId})).json();
    const book=(id,slot,userId="s",confirmationEmail="lea@example.org")=>ctx.bookExtraSlot({env,userId,id,request:{json:async()=>({slot,confirmationEmail,name:"Muster, Maria",note:"intern",invitation:"Unterlagen mitbringen"})}});
    const relay=(data,t=token)=>ctx.worker.fetch(new Request("https://office.invalid/extra-slots/relay",{
      method:"POST",headers:{authorization:"Bearer "+t},body:JSON.stringify(data)}),env,{});
    const early=202701071730,late=202701071900;
    db.exec("INSERT INTO so6_dec26_invites(slot,call_id,booked_by,booked_at,reservation,sent_at) VALUES(3,5,'s',1,'old',2)");
    assert.deepEqual((await slots()).slots.map(r=>[r.id,r.branch,r.date,r.start,r.end]),[
      [early,"Hüttlingen","2027-01-07","17:30","19:00"],[late,"Hüttlingen","2027-01-07","19:00","20:30"]]);
    assert.deepEqual((await slots()).calls,[1,2,3]);
    assert.deepEqual((await slots(ctx.boss)).bookings,[]);
    for (let old=1;old<=5;old++)assert.equal((await book(3,old)).status,409);
    assert.equal(db.prepare("SELECT status FROM office_calls WHERE id=3").get().status,"open");
    ctx.now=Date.parse("2027-01-07T16:30:00Z");
    assert.equal((await book(3,early)).status,409);
    assert.deepEqual((await slots()).slots.map(r=>r.id),[late]);
    ctx.now=Date.parse("2027-01-07T18:00:00Z");
    assert.equal((await book(3,late)).status,409);
    assert.deepEqual((await slots()).slots,[]);
    ctx.now=Date.parse("2026-12-28T10:00:00Z");
    assert.equal(db.prepare("SELECT count(*) n FROM so6_extra_invites").get().n,0);
    assert.deepEqual((await slots("other")).slots,[]);
    for(const args of [[4,early],[7,late],[8,early],[9,early],[2,early,"other"],[1,6]])assert.ok((await book(...args)).status>=400);
    for(const bad of ["","ohne-at","foo@bar","a@b.de\nCc: c@b.de"])assert.equal((await book(1,early,"s",bad)).status,400);
    db.exec("CREATE TRIGGER stop BEFORE UPDATE ON office_calls BEGIN SELECT RAISE(ABORT,'rollback'); END");
    await assert.rejects(book(1,early),/rollback/);
    db.exec("DROP TRIGGER stop");
    assert.equal((await slots()).slots.length,2);
    const race=await Promise.all([book(1,early),book(2,early)]);
    assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
    const id=race[0].ok?1:2;
    assert.equal((await book(id,early)).status,200);
    assert.equal((await book(id,late)).status,409);
    assert.equal(db.prepare("SELECT count(*) n FROM office_calls WHERE status='R_TA_mT'").get().n,1);
    assert.deepEqual((await slots()).slots.map(r=>r.id),[late]);
    assert.equal((await slots(ctx.boss)).bookings[0].customer_name,"Muster, Maria");
    assert.equal((await relay({claim:true},"a".repeat(64))).status,403);
    const job=(await (await relay({claim:true})).json()).job;
    assert.equal(job.name,"Muster, Maria");
    assert.equal(job.invitation,"Bitte Termin per E-Mail bestätigen: lea@example.org\n\nUnterlagen mitbringen");
    assert.ok(!JSON.stringify(job).includes("intern"));
    assert.equal((await (await relay({claim:true})).json()).job,null);
    ctx.now+=181000;
    const retry=(await (await relay({claim:true})).json()).job;
    assert.equal(retry.slot,early);
    assert.equal((await relay({ack:job.lease})).status,404);
    assert.ok((await relay({ack:retry.lease})).ok);
    assert.equal((await (await relay({claim:true})).json()).job,null);
    assert.equal(db.prepare("SELECT invite_name FROM so6_extra_invites").get().invite_name,null);
    assert.equal((await slots(ctx.boss)).bookings[0].label,"Hüttlingen · 07.01.2027 · 17:30–19:00 Uhr");
    assert.equal((await book(3,late,"s",null)).status,200);
    assert.deepEqual((await slots()).slots,[]);
    const second=(await (await relay({claim:true})).json()).job;
    assert.equal(second.invitation,"Unterlagen mitbringen");
    assert.equal(second.slot,late);
    assert.equal(db.prepare("SELECT sent_at FROM so6_dec26_invites WHERE slot=3").get().sent_at,2);
    ctx.now=Date.parse("2027-01-07T19:30:00Z");
    assert.deepEqual((await slots()).slots,[]);
    assert.equal((await relay({claim:true})).status,403);
  }finally{db.close()}
});
