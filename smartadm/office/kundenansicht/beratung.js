"use strict";
(() => {
  const q = s => document.querySelector(s);
  const dialog = q("dialog");
  const embedded = window.parent !== window;
  if(new URLSearchParams(location.search).get("design")==="dunkel") document.documentElement.dataset.theme="dark";
  addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
  function viewTheme(){
    const label=document.documentElement.dataset.theme==="dark"?"Hellmodus":"Dunkelmodus";
    q("#viewTheme").setAttribute("aria-label",label);q("#viewTheme").title=label;
  }
  viewTheme();
  q("#viewTheme").onclick=()=>{
    document.documentElement.dataset.theme=document.documentElement.dataset.theme==="dark"?"light":"dark";
    viewTheme();
  };
  function exit(){
    if (embedded) parent.postMessage("smartoffice:beratung-ende","*");
    else location.replace("../");
  }
  q("#ende").onclick=exit;
  addEventListener("keydown",event=>{
    if(event.key==="Escape" && !dialog.open){event.preventDefault();exit()}
  });
  const title=q("h1").textContent, subtitle=q(".intro p").textContent;
  function showIntro(info){
    const button=document.createElement("button");
    button.dataset.view="beratung";
    button.innerHTML='<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/></svg>Beratung';
    q("nav").prepend(button);
    const main=document.createElement("main");
    main.className="wrap";
    main.id="personal";
    main.innerHTML=`
      <section class="advisor">
        <div class="welcome">
          <div class="advisorName"></div>
          <h1></h1>
          <p class="claim"></p>
          <button type="button" class="talk">Ihr Vorhaben <span aria-hidden="true">→</span></button>
        </div>
        <div class="portrait"><img alt=""><div><strong></strong><p></p></div></div>
      </section>
      <section class="profile card">
        <div class="sections">
          <button type="button" data-section="value">Mein Mehrwert</button>
          <button type="button" data-section="story">Mein Weg</button>
          <button type="button" data-section="values">Meine Werte</button>
          <button type="button" data-section="contact">Kontakt</button>
        </div>
        <div class="profileInfo"></div>
      </section>
      <footer class="advisorFoot"></footer>`;
    q(".intro").before(main);
    q(".advisorName").textContent=info.name;
    q(".advisor h1").textContent=info.title;
    q(".claim").textContent=info.claim;
    q(".portrait img").alt=info.name;
    q(".portrait img").src=info.photo;
    q(".portrait strong").textContent=info.role;
    q(".portrait p").textContent=info.region;
    q(".advisorFoot").textContent=info.name+" · "+info.legal;
    const detail=q(".profileInfo");
    function section(key){
      for(const b of main.querySelectorAll("[data-section]"))b.setAttribute("aria-pressed",String(b.dataset.section===key));
      detail.replaceChildren();
      if(key==="contact"){
        detail.innerHTML=`<div class="contact"><div><h2></h2><p></p><p></p><p></p></div>
          <figure><img alt="QR-Code zur digitalen Visitenkarte"><figcaption>Digitale Visitenkarte</figcaption></figure></div>`;
        q(".contact h2").textContent=info.name;
        q(".contact img").src=info.qr;
        const lines=detail.querySelectorAll("p");
        lines[0].textContent=info.phone;
        lines[1].textContent=info.email;
        lines[2].textContent="Terminvereinbarung · "+info.office;
      }else{
        for(const [label,copy] of info[key]){
          const item=document.createElement("article");
          const heading=document.createElement("h2"),text=document.createElement("p");
          heading.textContent=label;text.textContent=copy;
          item.append(heading,text);
          detail.append(item);
        }
      }
    }
    for(const b of main.querySelectorAll("[data-section]")) b.onclick=()=>section(b.dataset.section);
    section("value");

    // Gesprächsleitfaden für die persönliche Beratung. Antworten bleiben im Dialog.
    const talk=document.createElement("dialog");
    talk.id="talk";
    main.append(talk);
    talk.addEventListener("close",()=>talk.replaceChildren());
    function guide(topic,answers=[]){
      const list=info.topics[topic]?.questions;
      const question=list?.[answers.length];
      talk.innerHTML=`<div class="block-head"><strong></strong><button class="link">Schließen</button></div><h2></h2><div class="choices"></div>`;
      talk.querySelector("strong").textContent=topic?topic+" · "+(question?(answers.length+1)+" von "+list.length:"Übersicht"):"Ihr Vorhaben";
      talk.querySelector(".link").onclick=()=>talk.close();
      talk.querySelector("h2").textContent=topic?(question?.q||"Ihre Angaben"):"Worum geht es heute?";
      function option(label,action){
        const b=document.createElement("button");
        b.type="button";b.className="btn btn-quiet";b.textContent=label;b.onclick=action;
        talk.querySelector(".choices").append(b);
      }
      if(!topic){
        for(const name of Object.keys(info.topics))option(name,()=>guide(name));
      }else if(question){
        for(const value of question.options)option(value,()=>guide(topic,[...answers,value]));
      }else{
        answers.forEach((value,i)=>{
          const line=document.createElement("p"),strong=document.createElement("strong");
          strong.textContent=value;line.append(list[i].q,strong);talk.querySelector(".choices").append(line);
        });
        for(const view of ["synergie","tarif"])option(q('[data-view="'+view+'"]').textContent,()=>{talk.close();selectTool(view)});
      }
      if(topic)option("Zurück",()=>guide(answers.length?topic:null,answers.slice(0,-1)));
      if(talk.open)talk.querySelector(".choices button")?.focus({preventScroll:true});
    }
    q(".talk").onclick=()=>{guide();talk.showModal()};
  }
  function selectTool(view){
    q("#seite-tarif").hidden=view!=="tarif";
    q("#seite-synergie").hidden=view!=="synergie";
    if(q("#personal")) q("#personal").hidden=view!=="beratung";
    q(".intro").hidden=view==="beratung";
    for(const b of document.querySelectorAll("nav button")) b.setAttribute("aria-pressed",String(b.dataset.view===view));
    q(".intro h1").textContent=view==="tarif"?"Bauspartarife vergleichen":title;
    q(".intro p").textContent=view==="tarif"?"Zwei Tarife auswählen und Unterschiede direkt gegenüberstellen.":subtitle;
    window.scrollTo(0,0);
  }
  q("nav").onclick=event=>{
    const button=event.target.closest("[data-view]");
    if(button)selectTool(button.dataset.view);
  };
  if(embedded && new URLSearchParams(location.search).get("start")==="beratung"){
    q("#seite-synergie").hidden=q(".intro").hidden=true;
    const init=event=>{
      if(event.source!==parent||event.data?.type!=="smartoffice:profil")return;
      window.removeEventListener("message",init);
      const info=event.data.profile;
      if(info)showIntro(info);
      selectTool(info?"beratung":"synergie");
      parent.postMessage("smartoffice:profil-bereit","*");
    };
    window.addEventListener("message",init);
  }
  q("#cancel").onclick=()=>dialog.close();
  q("#clear").onclick=()=>{
    q("dialog h2").textContent="Neue Beratung beginnen?";
    q("dialog p").textContent="Alle Eingaben werden verworfen. Die nächste Beratung beginnt mit den Beispielwerten.";
    q("#ok").textContent="Neu beginnen";
    q("#ok").onclick=()=>{
      const next=new URL(location.href);
      next.searchParams.set("design",document.documentElement.dataset.theme==="dark"?"dunkel":"hell");
      location.replace(next.href);
    };
    dialog.showModal();
  };
  const money = new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR",maximumFractionDigits:0});
  const rate = new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR"});
  const slider=q("#mix");
  function split(value,total){
    slider.value=value;
    slider.style.setProperty("--split",value+"%");
    q("#etf").textContent="ETF · "+rate.format(value*total/100);
    q("#bsv").textContent="Bausparen · "+rate.format(total-value*total/100);
  }
  let total=0;
  slider.oninput=()=>{
    const field=q("#syn-anteil");
    field.value=slider.value;
    split(+slider.value,total);
    field.dispatchEvent(new Event("input",{bubbles:true}));
  };
  for (const b of document.querySelectorAll("[data-period]")){
    b.onclick=()=>q('[data-sicht="'+b.dataset.period+'"]')?.click();
  }
  let ready=false;
  q("#seite-synergie").addEventListener("synergie:result",({detail:{result:r,period}})=>{
    if(!ready && embedded){
      ready=true;
      parent.postMessage("smartoffice:beratung-bereit","*");
    }
    const e=r.eingabe;
    if(e){total=e.sparrate;split(e.etfAnteil,total)}
    q("#warning").hidden=!r.warnungen?.length;
    q("#warning").textContent=(r.warnungen||[]).join(" ");
    q("#result").hidden=q(".breakdown").hidden=q("#syn-pdf").disabled=!!r.fehler;
    if(r.fehler)return;
    const binding=period==="bindung",difference=binding?r.vorteilBindung:r.vorteil;
    for(const b of document.querySelectorAll("[data-period]"))b.setAttribute("aria-pressed",String(b.dataset.period===period));
    q("#delta").textContent=(difference>=0.5?"+":"")+money.format(Math.abs(difference)<0.5?0:difference);
    q("#duration").textContent="gegenüber nur ETF · "+(binding?e.bindung+" Jahre Zinsbindung":"gesamte Laufzeit");
    const scale=Math.max(r.v1.rateMonat,r.v2.rateMonat,1);
    [r.v1,r.v2].forEach((v,i)=>{
      q("#rate"+(i+1)).textContent=rate.format(v.rateMonat);
      document.querySelectorAll(".bar i")[i].style.width=100*v.rateMonat/scale+"%";
      [v.ek,v.darlehen,binding?v.saldoBindung:v.saldo].forEach((value,row)=>{
        document.querySelectorAll("tbody td")[2*row+i].textContent=money.format(value);
      });
    });
  });
  for (const code of ["XX06","XS06","XE06"]){
    const i=TARIFE.findIndex(t=>t[1]===code);
    if(i===-1)continue;
    const button=document.createElement("button");
    button.textContent=TARIFE[i][0]+" · "+code;
    button.onclick=()=>{
      const select=q("#t1").value===""?q("#t1"):q("#t2");
      select.value=String(i);
      select.dispatchEvent(new Event("change"));
    };
    q("#quick").append(button);
  }
  window.printConsultation=html=>{
    const pdf=new DOMParser().parseFromString(html,"text/html");
    const paper=document.importNode(pdf.querySelector("main"),true);
    paper.id="paper";
    const style=document.createElement("style");
    style.media="print";
    style.textContent=pdf.querySelector("style").textContent+"body>:not(#paper){display:none!important} #paper{display:block!important}";
    document.head.append(style);
    document.body.append(paper);
    try{window.print()}finally{paper.remove();style.remove()}
  };
})();
