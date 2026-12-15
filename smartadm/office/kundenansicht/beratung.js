"use strict";
if(new URLSearchParams(location.search).get("design")==="dunkel")document.documentElement.dataset.theme="dark";
addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
addEventListener("DOMContentLoaded",()=>{
 const q=s=>document.querySelector(s), dialog=q("dialog");
 const panels=["synergie","tarif"];
 for(const b of document.querySelectorAll("nav button")){
   b.onclick=()=>{
    for(const k of panels){
     const active=b.dataset.view===k;
     q("#seite-"+k).hidden=!active;
     q('[data-view="'+k+'"]').setAttribute("aria-pressed",String(active));
    }
    q("h1").textContent=b.textContent;
    q(".intro p").textContent=b.dataset.view==="tarif"?"Zwei Bauspartarife im Vergleich":"Beispielrechnung mit frei wählbaren Annahmen. Die tatsächliche Entwicklung kann abweichen.";
   };
 }
 function confirmView(end){
   q("dialog h2").textContent=end?"Kundenansicht beenden?":"Neue Beratung beginnen?";
   q("dialog p").textContent=end?"Die Eingaben werden verworfen. Zurück zu Office geht es mit deiner Anmeldung.":"Alle Eingaben werden gelöscht. Die nächste Beratung beginnt mit den Beispielwerten.";
   q("#ok").textContent=end?"Beenden":"Neu beginnen";
   q("#ok").onclick=()=>end?location.replace("../login/"):location.reload();
   dialog.showModal();
 }
 q("#cancel").onclick=()=>dialog.close();
 q("#ende").onclick=()=>confirmView(true);
 q("#clear").onclick=()=>confirmView(false);
});
