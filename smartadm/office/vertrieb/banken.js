// Join Office places and Sales banks for display, keeping both original IDs intact.
// Until a user saves a link, only unambiguous exact names qualify.
(() => {
  if (parent===window || !parent.deskModule) return;
  const host=parent.deskModule;
  const list=document.getElementById("banken");
  const normalize=name=>String(name).normalize("NFC").toLocaleLowerCase("de-DE")
    .trim().replace(/^filiale\s+/,"").replace(/\s+/g," ");
  function join(places){
    const matches=new Map(),claimed=new Set();
    if(!places)return matches;
    const available=places.filter(p=>!p.video);
    for(const bank of BANKEN){
      const p=available.find(p=>p.id===bank.officeBranchId);
      if(p&&!claimed.has(p.id)){matches.set(bank,p);claimed.add(p.id)}
    }
    for(const bank of BANKEN){
      if(bank.officeBranchId!==undefined)continue;
      const name=normalize(bank.name);
      const candidates=available.filter(p=>normalize(p.name)===name);
      if(!name||candidates.length!==1||claimed.has(candidates[0].id))continue;
      if(BANKEN.filter(b=>normalize(b.name)===name).length!==1)continue;
      matches.set(bank,candidates[0]);claimed.add(candidates[0].id);
    }
    return matches;
  }
  function linked(bank){
    return join(host.places(window)).get(bank)?.id ?? bank.officeBranchId;
  }
  function connect(bankId,id){
    const bank=BANKEN.find(b=>b.id===bankId);
    if(!bank||bank.officeBranchId===id)return;
    const places=host.places(window);
    if(!places)return;
    if(id&&[...join(places)].some(([other,p])=>other!==bank&&p.id===id)){
      melden("Dieser Buchungsort ist bereits zugeordnet.");draw();return;
    }
    bank.officeBranchId=id;
    sichern();
    draw();
  }
  function action(kind,label){
    return `<button type="button" class="btn btn-quiet" data-place-action="${kind}">${label}</button>`;
  }
  function booking(p){
    return `<div class="place">
      <div><strong>${esc(p.name)}</strong><small>${esc(p.schedule || (p.video?"Videocall":"Keine Anwesenheitstage hinterlegt"))}</small></div>
      <div class="bankActions">
        <a class="btn btn-quiet" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Bookings öffnen</a>
        ${action("edit","Bearbeiten")}
      </div>
    </div>`;
  }
  function draw(){
    const places=host.places(window);
    const matches=join(places);
    const remaining=places?.filter(p=>![...matches.values()].includes(p))||[];
    const videos=places?.filter(p=>p.video).length;
    const bankCount=BANKEN.length===1?"1 Bank":BANKEN.length+" Banken";
    const videoCount=videos===1?"1 Videocall":videos+" Videocalls";
    document.getElementById("anzahl-bank").textContent=bankCount+" · "+
      (places?matches.size+" verknüpft · "+videoCount:"Bookings derzeit nicht verfügbar");
    const rows=BANKEN.map((bank,index)=>{
      const p=matches.get(bank);
      const options=[p,...remaining].filter(b=>b&&!b.video);
      const staff=BMA.map((member,i)=>({member,i})).filter(({member})=>member.bank===bank.id);
      return `<article class="officeBank" data-sales-index="${index}" data-place="${p?.id||""}">
        <button type="button" class="bankMain" data-typ="bank" data-index="${index}">
          <span class="bankMark">${esc(initialen(bank.name))}</span>
          <span><strong>${esc(bank.name)}</strong><small>${esc(bank.adresse||"")} · BLZ ${esc(bank.blz||"–")} · ${bank.betreuung==="komm"?"Kommissarisch":"Vollbetreuung"}</small></span>
          <span aria-hidden="true">›</span>
        </button>
        ${p?booking(p):places?'<div class="place"><span>Kein Buchungslink</span>'+action("add","Bookings hinzufügen")+'</div>':""}
        <div class="bankExtra">
          <details><summary>Bankmitarbeiter (${staff.length})</summary>
          ${staff.map(({member,i})=>`<button class="btn btn-quiet" type="button" data-typ="bma" data-index="${i}">${esc(member.name||[member.vorname,member.nachname].filter(Boolean).join(" ")||"Mitarbeiter")}</button>`).join("")||"Noch niemand zugeordnet."}</details>
          ${places&&options.length?`<details><summary>Zuordnung</summary>
            <label>Buchungsort<select aria-label="Buchungsort für ${esc(bank.name)}">
            <option value="">Keine Verknüpfung</option>${options.map(o=>`<option value="${o.id}" ${o===p?"selected":""}>${esc(o.name)}</option>`).join("")}</select></label>
            ${action("link","Zuordnung speichern")}
            ${p?action("delete","Buchungsort löschen"):""}
          </details>`:""}
        </div></article>`;
    });
    for(const video of [false,true]){
      const others=remaining.filter(p=>p.video===video);
      if(others.length)rows.push(`<h2>${video?"Videocalls":"Weitere Buchungsorte"}</h2>`);
      for(const p of others)rows.push(`<article class="officeBank separate" data-place="${p.id}">${booking(p)}<details><summary>Weitere Optionen</summary>${action("delete","Buchungsort löschen")}</details></article>`);
    }
    list.innerHTML=rows.join("");
  }
  document.getElementById("seite-banken").addEventListener("click",event=>{
    const add=event.target.closest("[data-new-place]");
    if(add){host.changePlace(window,add.dataset.newPlace);return}
    const button=event.target.closest("[data-place-action]");
    if(!button)return;
    const row=button.closest("article"),bank=BANKEN[row.dataset.salesIndex];
    const action=button.dataset.placeAction;
    if(action==="link"){
      connect(bank.id,row.querySelector("select").value||null);
      return;
    }
    host.changePlace(window,action,row.dataset.place,bank?.id,bank?.name.replace(/^Filiale\s+/i,""));
  });
  window.officeBanks={draw,connect,linked};
})();
