const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");

test("Bookings verknüpft nur eindeutige Namen und behält manuelle Zuordnungen",()=>{
  const places=[{id:"1",name:"West"},{id:"2",name:"Zentrum"},{id:"3",name:"Nord"},{id:"4",name:"Teams",video:true}];
  const BANKEN=["Filiale West","West","Filiale Zentrum","Teams"].map((name,i)=>({name,id:"b"+i}));
  const list={addEventListener(){}};
  const scope={BANKEN,BMA:[],parent:{deskModule:{places:()=>places}},document:{getElementById:()=>list},esc:String,initialen:()=>"",sichern(){},melden(){}};
  scope.window=scope;
  vm.runInNewContext(fs.readFileSync("smartadm/office/vertrieb/banken.js","utf8"),scope);
  const api=scope.officeBanks;
  assert.equal(api.linked(BANKEN[0]),undefined);
  assert.equal(api.linked(BANKEN[2]),"2");
  assert.equal(api.linked(BANKEN[3]),undefined);
  api.connect("b0","1");
  api.connect("b1","1");
  assert.equal(api.linked(BANKEN[1]),undefined);
  places[0].name="Umbenannt";
  assert.equal(api.linked(BANKEN[0]),"1");
  api.connect("b2",null);
  assert.equal(api.linked(BANKEN[2]),null);
  api.connect("b2","3");
  assert.equal(api.linked(BANKEN[2]),"3");
});
