const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '../smartadm/office/index.html'), 'utf8');
function section(from, to) {
  const start = html.indexOf(from), end = html.indexOf(to, start);
  assert.ok(start >= 0 && end > start, from);
  return html.slice(start, end);
}
const code = [
  section('  const normalizeName =', '  const ADMIN_SCOPES ='),
  section('  function phoneVorwahl(', '  // Eine Zelle kann mehrere Nummern'),
  section('  function cleanKind(', '  const kindNamen ='),
  html.match(/^  const API_TOPIC_KEYS =[^\n]+/m)[0],
  html.match(/^  const CALL_SCRIPT_PREFIX =[^\n]+/m)[0],
  html.match(/^  const digits =[^\n]+/m)[0],
  section('  function poolPhoneKeys(', '  function importStatus('),
  section('  const importPayload =', '  $("poolImportBtn")'),
  'globalThis.subject = { preparePoolImportRows, officeImportMatches, importPayload, poolContactKey, appointmentMatches, appointmentIndex, loadContactHistory };'
].join('\n');
function setup(api) {
  const state = { adminCalls: { open: [], returned: [], kk: [], archived: [] }, adminPool: [] };
  const context = vm.createContext({ state, api, deDate:x=>x, asArray: x => Array.isArray(x) ? x : [],
    ADMIN_SCOPES: [['open', 'In Bearbeitung'], ['returned', 'Rückläufer'], ['kk', 'Kein Kontakt'], ['archived', 'Abgeschlossen']] });
  vm.runInContext(code, context);
  return { state, ...context.subject };
}
function row(overrides = {}) {
  return { index: 0, name: 'Muster, Lena', salutation: 'Frau', vorname: 'Lena', nachname: 'Muster',
    phones: ['07361 123456'], topics: ['zuteilung'], place: 'bank-1', ort: 'Filiale A', bsnr: '',
    kind: null, skript: '', due: null, errors: [], notes: [], appointments: [], on: true, ...overrides };
}

test('family members sharing a number stay separate and keep all individual data', () => {
  const { preparePoolImportRows, importPayload } = setup();
  const rows = [row({ bsnr: '111', skript: 'Nur Lena' }), row({ index: 1, name: 'Muster, Tom', vorname: 'Tom',
    salutation: 'Herr', bsnr: '222', topics: ['foerderung'], skript: 'Nur Tom' })];
  const before = rows.map(r => JSON.stringify(importPayload(r)));
  const result = preparePoolImportRows(rows);
  assert.equal(result.length, 2);
  result.forEach((r, i) => { assert.equal(r.on, true); assert.equal(JSON.stringify(importPayload(r)), before[i]); });
  assert.match(result[1].notes[0][1], /bleibt eigener Kontakt/);
});

test('same names with different numbers or contracts remain separate', () => {
  const { preparePoolImportRows } = setup();
  const rows = [row({ bsnr: '111' }), row({ index: 1, bsnr: '222' }),
    row({ index: 2, bsnr: '111', phones: ['07361 654321'] })];
  assert.equal(preparePoolImportRows(rows).length, 3);
  assert.ok(rows.every(r => r.on && r.name === 'Muster, Lena' && r.vorname === 'Lena'));
});

test('only identical rows are deselected, remain visible and can be chosen explicitly', () => {
  const { preparePoolImportRows } = setup();
  const rows = [row(), row({ index: 1 }), row({ index: 2 })];
  preparePoolImportRows(rows);
  assert.deepEqual(rows.map(r => r.on), [true, false, false]);
  assert.ok(rows.every(r => r.name === 'Muster, Lena'));
  assert.match(rows[1].notes[0][1], /Identische Importzeile/);
  rows[1].on = true;
  assert.equal(rows.filter(r => r.on).length, 2);
});

test('different branches, subjects, scripts, follow-ups and child data are preserved', () => {
  const { preparePoolImportRows, importPayload } = setup();
  for (const changed of [{ place: 'bank-2' }, { topics: ['foerderung'] }, { skript: 'Eigenes Skript' },
    { due: '2026-12-01' }, { kind: { vorname: 'Lena', art: 'tochter', alter: 15 } },
    { topics: ['neuterminierung'], termArt: 'folge', termDatum: '2026-12-02' }]) {
    const rows = [row(), row({ index: 1, ...changed })], before = rows.map(r => JSON.stringify(importPayload(r)));
    preparePoolImportRows(rows);
    assert.ok(rows.every(r => r.on));
    assert.deepEqual(rows.map(r => JSON.stringify(importPayload(r))), before);
  }
});

test('existing contacts with the same name or number alone are warnings, not duplicates', () => {
  const { state, officeImportMatches, importPayload } = setup();
  state.adminPool = [{ ...importPayload(row()), customer_name: 'Muster, Tom', place: 'bank-1' }];
  assert.equal(officeImportMatches(row()).identical.length, 0);
  assert.ok(officeImportMatches(row()).possible.includes('Paket'));
  state.adminPool = [{ ...importPayload(row()), phones: ['07361 654321'], place: 'bank-1' }];
  assert.equal(officeImportMatches(row()).identical.length, 0);
  state.adminPool = [{ ...importPayload(row({ bsnr: '111' })), place: 'bank-1' }];
  assert.equal(officeImportMatches(row({ bsnr: '222' })).identical.length, 0);
});

test('identical saved contacts are detected across phone formatting and all Office lists', () => {
  const { state, officeImportMatches, importPayload } = setup();
  const contact = { ...importPayload(row()), phones: ['+49 7361 123456'], branch_id: 'bank-1' };
  for (const scope of Object.keys(state.adminCalls)) {
    state.adminCalls[scope] = [contact];
    assert.ok(officeImportMatches(row()).identical.length > 0);
    state.adminCalls[scope] = [];
  }
  state.adminPool = [{ ...contact, place: 'bank-1' }];
  assert.ok(officeImportMatches(row()).identical.includes('Paket'));
});

test('invalid and marketing-blocked rows are never combined with a valid contact', () => {
  const { preparePoolImportRows } = setup();
  const rows = [row({ errors: ['Telefonmarketing abgelehnt'], on: false }), row({ index: 1 })];
  preparePoolImportRows(rows);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].on, false);
  assert.equal(rows[1].on, true);
});

test('earlier Office records remain recognizable after changes and the whole record history is returned', () => {
  const { state, officeImportMatches, importPayload } = setup();
  const contact = { ...importPayload(row()), phones: ['07361 123456'], branch_id: 'bank-1' };
  state.contactHistory = [{source:'call', source_id:42, contact:{...contact, archived_at:'2026-10-24'}},
    {source:'call',source_id:42,contact:{...contact,customer_name:'Neu, Lena',phones:['0176 654321']}}];
  const match=officeImportMatches(row());
  assert.ok(match.identical.includes('Archiv'));assert.equal(match.history.length,2);
  assert.equal(match.history[1].contact.customer_name,'Neu, Lena');
  state.contactHistory=[{source:'call',source_id:43,contact:{...contact,customer_name:'Muster, Tom'}}];
  assert.equal(officeImportMatches(row()).identical.length,0);
  assert.equal(officeImportMatches(row()).history.length,1);
});

test('Ältere und laufende Terminprotokolle bleiben vollständig, dieselbe ID nur einmal', async () => {
  const { appointmentMatches, appointmentIndex }=setup(async path=>{
    assert.equal(path,'/s5/pull?since=0&scope=appointments');
    const t={kunde:'Lena Muster',datum:'2026-10-24',status:'erledigt'};
    return {items:[
      {s:'auswertung',d:{...t,id:'a',protokoll:'Alt'}},
      {s:'termine',d:{...t,id:'a',protokoll:'Erstes Gespräch\nFörderung erklärt.'}},
      {s:'auswertung',d:{...t,id:'b',protokoll:'Weiteres Gespräch: Rückruf gewünscht.'}},
      {s:'termine',d:{...t,id:'c',kunde:'Tom Muster',protokoll:'Anderer Kunde'}}
    ]};
  });
  const result=appointmentMatches(row(),await appointmentIndex());
  assert.equal(result.length,2);
  assert.match(result[0].protokoll,/\nFörderung erklärt/);assert.match(result[1].protokoll,/Rückruf/);
  assert.match(result[1].text,/Archiv/);
});

test('Keine Suche in Adressabstimmung, Provisionen oder anderen Quellen selbst bei identischen Angaben',async()=>{
  const {appointmentIndex,appointmentMatches}=setup(async()=>({items:['abstimmung','provisionen','provArchiv','banken','bma','profil'].map(s=>({
    s,get d(){throw Error('Fremdbereich gelesen: '+s)}
  }))}));
  assert.equal(appointmentMatches(row({bsnr:'123456789'}),await appointmentIndex()).length,0);
});

test('Terminkontakt über Telefon im Protokoll, zweite Nummer oder Gesprächspartner erkennbar',async()=>{
  const {appointmentIndex,appointmentMatches}=setup(async()=>({items:[
    {s:'termine',d:{kunde:'Tom Anders',protokoll:'Bitte +49 (0)7361 / 12 34 56 anrufen.'}},
    {s:'auswertung',d:{kunde:'Tom Anders',personen:[{phones:['0160 7777777','0049 7361-123456']}]}},
    {s:'auswertung',d:{kunde:'Tom Anders',gespraechPersonen:[{name:'Lena Muster'}]}},
    {s:'termine',d:{kunde:'Tom Anders',protokoll:'07361 1234567 ist eine andere Rufnummer'}},
    {s:'termine',d:{kunde:'Tom Anders',personen:[{name:'Lena Blau'},{name:'Leo Muster'}]}}
  ]}));
  const hits=appointmentMatches(row(),await appointmentIndex());
  assert.equal(hits.length,3);assert.equal(hits.map(t=>t.reasons).join(','),'Telefon,Telefon,Name');
});

test('Bausparnummer, Rufnummer im Gesprächsverlauf und Name in umgekehrter Reihenfolge',()=>{
  const {state,officeImportMatches,importPayload}=setup();
  state.adminPool=[{...importPayload(row({bsnr:'123456789',name:'Anders, Tom',phones:['0176 1111111']})),id:1}];
  state.adminCalls.open=[{id:2,customer_name:'Lena Muster',phones:['01761112222']}];
  state.contactHistory=[{source:'call',source_id:3,contact:{customer_name:'Tom Alt',protocol:'Telefon 07361-12 34 56'}}];
  const m=officeImportMatches(row({bsnr:'123 456 789'}));
  assert.equal(m.ids.length,3);assert.equal(m.reasons.join(','),'Name,Telefon,Bausparnummer');
});

test('Import prüft eigene Termine und Abschlüsse ohne Finanzwerte, normaler Sync bleibt vollständig', async () => {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`CREATE TABLE s5_meta(user_id,rev);
      INSERT INTO s5_meta VALUES('kim',15);
      CREATE TABLE s5_items(user_id,section,item_key,data,ord,version,deleted,rev,updated_at);`);
    let i = 0;
    const insert = db.prepare("INSERT INTO s5_items VALUES(?,?,?,'{}',0,1,?,?,NULL)");
    for (const section of ['termine','auswertung','abstimmung','provisionen','provArchiv','banken','bma']) {
      insert.run('kim',section,'x',0,++i);
    }
    insert.run('andere','termine','fremd',0,8);
    insert.run('kim','termine','geloescht',1,9);
    const worker=fs.readFileSync(require('node:path').join(__dirname,'../cloudflare/smartadm-office-api/worker.js'),'utf8');
    const ctx = vm.createContext({Response,berlinToday:()=>"2026-12-15",corsHeaders:{},nonNegInt:n=>Number(n),stmt:(_,q,a)=>()=>({results:db.prepare(q).all(...a)})});
    vm.runInContext(worker.slice(worker.indexOf('const s5ItemJson ='),worker.indexOf('function s5ParseOp(')),ctx);
    async function read(query) {
      const res = await ctx.s5Pull({env:{DB:{batch:stmts=>stmts.map(s=>s())}},userId:'kim',url:new URL('https://office.invalid/s5/pull?since=0'+query)});
      return res.json();
    }
    assert.deepEqual((await read('&scope=appointments')).items.map(i=>[i.s,i.k]),[['termine','x'],['auswertung','x']]);
    assert.equal((await read('')).items.length,7);
    function save(user,section,id,d,deleted=0) {
      db.prepare('INSERT INTO s5_items VALUES(?,?,?,?,0,1,?,?,NULL)').run(user,section,id,JSON.stringify(d),deleted,++i);
    }
    const a = {art:'abschluss',abschlussDatum:'2026-12-09',kunde:'West, Lina',betrag:98765,bssNeu:123456};
    const month = {monat:'2026-10',netto:45678,eintraege:[
      {...a,kunde:'Ost, Max',abschlussDatum:null}, {...a,art:'ausgabe'}, {...a,art:'einnahme'}
    ],festeAusgaben:[a]};
    save('kim','provisionen','p1',a);
    save('kim','provisionen','p2',{...a,art:'ausgabe'});
    save('kim','provisionen','p3',{...a,art:'einnahme'});
    save('kim','provArchiv','archive',month);
    save('kim','abstimmung','b',month);
    for(const [section,data] of [['provisionen',a],['provArchiv',month]]) {
      save('andere',section,'fremd',data);
      save('kim',section,'geloescht',data,1);
    }
    const snapshot=await read('&scope=acquisition');
    assert.deepEqual(snapshot.items.map(i=>i.s),['termine','auswertung']);
    assert.equal(snapshot.today,'2026-12-15');
    assert.deepEqual(snapshot.commissions,[{kunde:'West, Lina',monat:null,datum:'2026-12-09'},{kunde:'Ost, Max',monat:'2026-10',datum:null}]);
    const oldTime='2025-12-14T23:15:00.000Z';
    const oldKey='p-'+Date.parse(oldTime).toString(36);
    assert.equal(ctx.commissionForImport({entryId:oldKey+'ab'}).datum,oldTime);
    assert.equal(ctx.commissionForImport({entryId:oldKey+'-2',monat:'2025-10'}).datum,null);
    assert.equal(ctx.commissionForImport({entryId:oldKey+'ab',monat:'2025-10'}).datum,null);
    assert.equal(ctx.commissionForImport({savedAt:'2026-11-01'}).datum,'2026-11-01');
    assert.doesNotMatch(JSON.stringify(snapshot),/98765|123456|45678/);
    const normal=await read('');
    assert.equal(normal.commissions,undefined);
    assert.deepEqual(normal.items.find(i=>i.s==='provArchiv' && i.k==='archive').d,month);
  } finally {db.close()}
});
