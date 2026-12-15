// Always ask on a fresh start. No mode or consultation input is stored.
(() => {
  const scriptURL = document.currentScript.src;
  const retired=()=>document.documentElement.hasAttribute("data-retired");
  let active,enabled=false,loadIntro;
  function choose(trigger=null,loader) {
    if(loader)loadIntro=loader;
    if(retired())return Promise.resolve();
    enabled=true;
    if(active)return active;
    let resume;
    active=new Promise(resolve=>{resume=resolve});
    const dialog=document.createElement("dialog");
    dialog.id="officePresentation";
    dialog.setAttribute("aria-label","SmartOffice 6 – Modus wählen");
    dialog.setAttribute("closedby","none");
    const start=document.createElement("section");
    start.className="modeChoice";
    start.innerHTML=`<div class="modePanel">
      <div class="modeBrand"><img src="${new URL("login/icon-192.png",scriptURL)}" alt="" width="68" height="68">SmartOffice 6</div>
      <h1>Wie möchtest du starten?</h1>
      <div class="modeOptions">
        <button id="modeCustomer" type="button" autofocus>
          <svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4M6 12l4-4 3 3 4-4"/></svg>
          <strong>${loadIntro?"Beratung starten":"Kundenmodus starten"}</strong><small>${loadIntro?"Vorstellung, Synergie-Rechner und SH-Tariftool":"Synergie-Rechner und SH-Tariftool"}</small>
        </button>
        <button id="modeBusiness" type="button">
          <svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V5q0-2 2-2h4q2 0 2 2v2M2 12q10 5 20 0m-10 1v2"/></svg>
          <strong>Geschäftlichen Modus starten</strong><small>Dein persönlicher Arbeitsbereich</small>
        </button>
      </div>
    </div>`;
    const customer=start.querySelector("#modeCustomer");
    const business=start.querySelector("#modeBusiness");
    let frame,loading,timeout;
    // Let Chrome finish dispatching the key or pointer event in the sandbox
    // before tearing down its document. Keep the opaque dialog mounted.
    function requestReset(){
      const previous=frame;
      if(!previous)return;
      customer.disabled=true;
      previous.style.pointerEvents="none";
      setTimeout(()=>{if(previous===frame)reset()},80);
    }
    function reset(){
      customer.disabled=false;
      clearTimeout(timeout);
      frame?.remove();frame=null;
      loading?.remove();loading=null;
      start.hidden=false;
      customer.focus({preventScroll:true});
    }
    function present(){
      if(frame || retired())return;
      start.hidden=true;
      frame=document.createElement("iframe");
      frame.setAttribute("sandbox","allow-scripts allow-modals");
      frame.referrerPolicy="no-referrer";
      frame.title="Kundenansicht mit Synergie-Rechner und SH-Tariftool";
      const url=new URL("kundenansicht/index.html?v=74",scriptURL);
      if(loadIntro)url.searchParams.set("start","beratung");
      url.searchParams.set("design",document.documentElement.dataset.theme==="dark"?"dunkel":"hell");
      loading=document.createElement("div");
      loading.innerHTML='<strong role="status">Kundenansicht wird geladen …</strong><button type="button">Zur Moduswahl</button>';
      loading.querySelector("button").onclick=reset;
      timeout=setTimeout(()=>{
        loading.querySelector("strong").textContent="Kundenansicht konnte nicht geladen werden. Prüfe bitte die Verbindung.";
      },12000);
      frame.src=url.href;
      dialog.append(loading,frame);
    }
    async function receive(event){
      if(!frame||event.source!==frame.contentWindow||event.origin!=="null")return;
      if(event.data==="smartoffice:beratung-bereit" && loadIntro){
        const target=frame;
        try{
          const profile=await loadIntro();
          if(target===frame)target.contentWindow.postMessage({type:"smartoffice:profil",profile},"*");
        }catch{
          if(target!==frame)return;
          clearTimeout(timeout);
          if(!loading){reset();return;}
          loading.querySelector("strong").textContent="Die Vorstellung konnte nicht geladen werden.";
          const tools=document.createElement("button");
          tools.type="button";tools.textContent="Direkt zu den Rechnern";
          tools.onclick=()=>frame.contentWindow.postMessage({type:"smartoffice:profil",profile:null},"*");
          loading.append(tools);
        }
        return;
      }
      if(event.data==="smartoffice:profil-bereit"||event.data==="smartoffice:beratung-bereit"){
        clearTimeout(timeout);
        loading?.remove();loading=null;
        frame.focus({preventScroll:true});
      }else if(event.data==="smartoffice:beratung-ende")requestReset();
    }
    function isolate(e){
      e.stopImmediatePropagation();
      if(e.key==="Escape"){e.preventDefault();if(frame)requestReset()}
    }
    customer.onclick=present;
    business.onclick=()=>{
      if(frame||start.hidden)return;
      window.removeEventListener("message",receive);
      window.removeEventListener("keydown",isolate,true);
      window.removeEventListener("pagehide",reset);
      dialog.close();dialog.remove();active=null;
      if(trigger?.isConnected)trigger.focus({preventScroll:true});
      resume();
    };
    dialog.addEventListener("cancel",e=>{e.preventDefault();if(frame)requestReset()});
    window.addEventListener("message",receive);
    window.addEventListener("keydown",isolate,true);
    window.addEventListener("pagehide",reset);
    dialog.append(start);
    document.body.append(dialog);
    dialog.showModal();
    if(trigger)present();
    return active;
  }
  window.OfficeModes={choose};
  document.addEventListener("click",event=>{
    const trigger=event.target.closest("#clientMode");
    if(trigger&&!trigger.disabled){event.preventDefault();choose(trigger)}
  });
  // Returning from the back/forward cache must not restore a projected workspace.
  window.addEventListener("pagehide",e=>{
    if(e.persisted && enabled)document.documentElement.classList.add("modePending");
  });
  window.addEventListener("pageshow",e=>{
    if(e.persisted && enabled && !active && !retired())choose();
    document.documentElement.classList.remove("modePending");
  });
})();
