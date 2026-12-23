const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

function tariffTable(file) {
  const src = fs.readFileSync(path.join(__dirname, "../smartadm/office", file), "utf8");
  const fields = {t1: {value:""}, t2: {value:""}, "tarif-blatt":{}, "tarif-anzahl":{}};
  const ctx = vm.createContext({document: {getElementById: id => fields[id]}, esc: String});
  const start = src.indexOf("var TARIFE =");
  const end = src.indexOf('document.getElementById("t1").addEventListener', start);
  assert.ok(start >= 0 && end > start);
  vm.runInContext(src.slice(start, end), ctx);
  function rows(a, b, differences = false) {
    for (const [field,code] of [[fields.t1,a],[fields.t2,b]]) {
      field.value = code ? String(ctx.TARIFE.findIndex(t => t[1] === code)) : "";
      assert.notEqual(field.value,"-1");
    }
    ctx.tarifNurUnterschiede = differences;
    ctx.tarifZeichnen();
    return fields["tarif-blatt"].innerHTML;
  }
  return {data:ctx.TARIFE, rows};
}

const business = tariffTable("vertrieb/index.html");
const customer = tariffTable("kundenansicht/vergleich.js");

test("Für alle Tarife stimmt die Treueprämie überein, interne Felder bleiben privat", () => {
  assert.equal(customer.data.length, business.data.length);
  business.data.forEach((tariff, i) => {
    const row = customer.data[i];
    assert.equal(row[1],tariff[1]);
    assert.ok(tariff[23]);
    assert.equal(row[23],tariff[23],tariff[1]);
    for (const k of [19,20,21,24,29]) assert.equal(row[k],"");
  });
});

for (const [mode, table] of [["Geschäft",business],["Beratung",customer]]) {
  test(mode + " zeigt die Treueprämie einmal im Überblick und filtert gleiche Werte", () => {
    const html = table.rows("XX02","XS06");
    assert.equal(html.match(/>Treueprämie</g)?.length,1);
    assert.ok(html.indexOf("Treueprämie") < html.indexOf("Abschlussgebühr"));
    assert.match(html,/Treueprämie<.*?XX02<\/b>ca\. 0,75 %.*?XS06<\/b>keine/);
    assert.match(table.rows("AR01"),/Treueprämie<.*?ca\. 1,5 %/);
    assert.match(table.rows("", "XS06"),/Treueprämie<.*?XS06<\/b>keine/);
    assert.match(table.rows("XX02","XR02",true),/>Treueprämie</);
    assert.doesNotMatch(table.rows("XX01","XR02",true),/>Treueprämie</);
  });
}
