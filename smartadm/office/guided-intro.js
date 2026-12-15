/* Geführte Einführung „Was ist neu?“ – fürs Handy gebaut.
   Unten eine feste Karte (Bottom Sheet), oben wird das echte Bedienelement hervorgehoben.
   Die Beispiele lösen nichts aus: keine Buchungen, keine Unterschriften. */
(function(root){'use strict';
function create(b){
 const {$,esc}=b,dialog=$('whatsNew'),body=dialog.querySelector('.whats-new-body');
 let index=0,required=false,busy=false,rendering=false,returnPage='dashboard',raf=0;

 const steps=[
 {page:"dashboard",target:".so6Title",title:"Was ist neu?",text:"Dein Auftrag „Kundenakquise für Kim“ steht ganz oben. Deine Pakete, Kunden und Buchungslinks sind weiterhin da.",example:"Tippe auf die markierten Bereiche zum Üben. Dabei wird nichts gebucht oder verschoben."},
 {page:"dashboard",target:"#soPack",title:"Kontakte aus einem Paket holen",text:"Wähle die Filiale und tippe auf „ziehen“. Du bekommst bis zu zehn Kontakte. Ist der Knopf grau, rufe zuerst einige deiner offenen Kunden an.",example:"Tippe zum Üben auf „Pakete“."},
 {page:"dashboard",target:"#soCalls",title:"Beim Kunden weitermachen",text:"Hier öffnest du deine bisherige Telefonliste. Deine Kontakte, Anrufversuche und Notizen bleiben erhalten.",example:"Tippe auf „Kunden“. Ich zeige dir, wo du beim nächsten Gespräch weitermachst."},
 {page:"telefon",target:"#callList",title:"Deine Telefonliste",text:"Öffne den Kunden, prüfe die Notizen und tippe für den Anruf auf die Nummer. Halte anschließend das Ergebnis wie gewohnt fest.",example:"Mit „An Kim“ kannst du mir einen Hinweis oder korrigierte Kontaktdaten schicken."},
 {page:"dashboard",target:"#soBookings",title:"Eine Filiale auswählen",text:"Unter „Bookings“ findest du die hinterlegten Links für die Filialen und den Videocall. Die Auswahl gibt es auch in der Telefonliste unter „Termin buchen“.",example:"Tippe zum Üben auf „Bookings“. Die Links werden erst nach dem Rundgang geöffnet."},
 {page:"telefon",target:"#bookingPickerBtn",title:"Einen Termin buchen",text:"Wähle hier den passenden Buchungsort. Nach der Buchung wechselst du zurück zum Kunden und trägst den Termin ein.",example:"Dein aktuelles Paket bleibt in der Telefonliste."},
 {page:"zeiten",target:"#regularWeekCard",title:"Deine Arbeitszeit",text:"Erfasse hier wie bisher Beginn, Ende und Termine. Bereits erfasste Stunden musst du nicht erneut eintragen."},
 {page:"dashboard",target:"#myEditBtn",title:"Dein persönliches Dashboard",text:"Über „Anpassen“ wählst du Karten, Reihenfolge und Farben. Mond und Sonne oben wechseln zwischen Hell und Dunkel. Mit „Was ist neu?“ startest du den Rundgang erneut."}
 ];
 // Gerüst einmalig aufbauen: Spotlight, Fortschritt, Zurück-Knopf.
 const spot=document.createElement('button');spot.type='button';spot.className='gi-spot';spot.setAttribute('aria-label','Markierten Bereich ausprobieren');dialog.prepend(spot);
 const head=document.createElement('div');head.className='gi-head';
 head.innerHTML='<div class="gi-dots" aria-hidden="true"></div><small id="introProgress"></small>';body.prepend(head);
 const hero=document.createElement("div");hero.className="gi-hero";hero.innerHTML='<img src="login/icon-128.png" width="36" height="36" alt="">Neu – SmartOffice 6';head.after(hero);
 const nav=document.createElement('div');nav.className='gi-nav';
 const back=document.createElement('button');back.type='button';back.id='introBack';back.className='btn ghost';back.textContent='Zurück';
 $('whatsNewOk').before(nav);nav.append(back,$('whatsNewOk'));

 const target=step=>step.target?document.querySelector(step.target):null;
 const visible=el=>{if(!el)return false;const r=el.getBoundingClientRect();return r.width>0&&r.height>0;};

 function place(){
  cancelAnimationFrame(raf);
  raf=requestAnimationFrame(()=>{
   if(!dialog.open)return;
   const el=target(steps[index]),sheet=body.getBoundingClientRect();
   const topbar=document.querySelector('.topbar')?.getBoundingClientRect().bottom||0;
   if(!visible(el)){spot.classList.add('is-off');return;}
   const r=el.getBoundingClientRect(),pad=8,minTop=Math.max(8,topbar+6),maxBottom=sheet.top-12;
   const top=Math.max(minTop,r.top-pad),bottom=Math.min(maxBottom,r.bottom+pad);
   if(bottom-top<24){spot.classList.add('is-off');return;}
   spot.classList.remove('is-off');
   Object.assign(spot.style,{top:top+'px',left:Math.max(6,r.left-pad)+'px',width:Math.min(innerWidth-12,r.width+pad*2)+'px',height:(bottom-top)+'px'});
  });
 }

 // Ziel so scrollen, dass es oberhalb der Karte steht.
 function bringIntoView(el){
  if(!visible(el))return;
  const topbar=document.querySelector('.topbar')?.getBoundingClientRect().bottom||0;
  const free=body.getBoundingClientRect().top-topbar-24,r=el.getBoundingClientRect();
  const offset=r.height<free?(free-r.height)/2:0;
  window.scrollTo({top:Math.max(0,scrollY+r.top-topbar-12-offset),behavior:'instant'});
 }

 async function render(){
  const step=steps[index],last=index===steps.length-1;
  rendering=true;hero.hidden=index!==0;body.scrollTop=0;b.showPage(step.page);
  head.querySelector('.gi-dots').innerHTML=steps.map((_,i)=>`<span class="${i===index?'on':i<index?'done':''}"></span>`).join('');
  $('introProgress').textContent=`${index+1} von ${steps.length}`;
  $('whatsNewTitle').textContent=step.title;
  $('whatsNewIntro').textContent=step.text;
  $('whatsNewList').innerHTML=step.example?`<p class="gi-example">${esc(step.example)}</p>`:'';
  $('whatsNewConfirmWrap').hidden=!last||!required;
  $('whatsNewCheckText').textContent='Ich habe die Änderungen verstanden.';
  $('whatsNewCheck').checked=false;
  $('whatsNewOk').textContent=last?(required?'Loslegen':'Schließen'):index===0?'Rundgang starten':'Weiter';
  $('whatsNewOk').disabled=last&&required;
  back.hidden=index===0;back.disabled=busy;$('whatsNewStatus').textContent='';
  await new Promise(r=>setTimeout(r,40)); // Seite kurz zeichnen lassen
  bringIntoView(target(step));place();rendering=false;
 }

 async function open(mustConfirm){
  required=Boolean(mustConfirm);index=0;returnPage=document.querySelector('.page.active')?.id||'dashboard';
  dialog.classList.add('guided-intro');dialog.setAttribute('aria-label','Was ist neu in SmartOffice 6');
  if(!dialog.open)b.openDialog(dialog);
  await render();
 }

 async function next(){
  if(busy||rendering)return;
  if(index<steps.length-1){index++;await render();return;}
  if(required&&!$('whatsNewCheck').checked)return;
  busy=true;$('whatsNewOk').disabled=true;back.disabled=true;
  try{
   if(required)await b.acknowledge();
   b.closeDialog(dialog);b.showPage(returnPage);window.scrollTo({top:0,behavior:'instant'});
   await b.finished(required);
  }catch(error){$('whatsNewStatus').textContent='Konnte nicht gespeichert werden: '+error.message;$('whatsNewOk').disabled=required&&!$('whatsNewCheck').checked;}
  finally{busy=false;back.disabled=false;}
 }

 spot.addEventListener('click',()=>{if(index<steps.length-1)next()});
 $('whatsNewOk').addEventListener('click',next);
 back.addEventListener('click',async()=>{if(!busy&&!rendering&&index>0){index--;await render();}});
 $('whatsNewCheck').addEventListener('change',()=>{if(index===steps.length-1)$('whatsNewOk').disabled=busy||(required&&!$('whatsNewCheck').checked);});
 dialog.addEventListener('cancel',e=>e.preventDefault());
 const layoutObserver=new ResizeObserver(()=>{if(dialog.open)place()});
 layoutObserver.observe(body);
 layoutObserver.observe(document.querySelector("#officeApp .content"));
 window.addEventListener('resize',place);window.addEventListener('scroll',place,true);
 return {open,position:place,get step(){return index},count:steps.length};
}
root.OfficeIntro={create};
})(typeof window!=='undefined'?window:globalThis);
