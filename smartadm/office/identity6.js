(()=>{
"use strict";
const api="https://smartadm-office-api.betcherkimg.workers.dev/so6/",base="/smartadm/office/",sales=base+"vertrieb/",signin=base+"login/";
if(location.pathname.startsWith(sales)&&parent!==window&&parent.deskModule&&parent.OfficeIdentity?.user){
 const session=parent.OfficeIdentity;
 window.OfficeIdentity={load:async()=>{},get session(){return session.session},get user(){return session.user},loaded:true,
  mountUserButton(el,opts){
   const menu=document.createElement("details");menu.className="soAccount";menu.innerHTML="<summary>Vertriebsoptionen</summary><div></div>";
   for(const item of opts.customMenuItems.filter(item=>item.onClick)){
    const b=document.createElement("button");b.type="button";b.textContent=item.label;
    b.onclick=()=>{menu.open=false;item.onClick()};menu.lastChild.append(b)
   }
   el.replaceChildren(menu)
  },signOut:()=>session.signOut()};
 return;
}
const keyName="smartoffice6.device",enc=new TextEncoder(),hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,"0")).join("");
// Die Arbeit mit dem bisherigen Arbeitgeber endet nach der Serverzeit.
let soTimer,soPending,soWasOpen=false;
async function soCheck(){
 if(soPending)return soPending;
 soPending=(async()=>{
   clearTimeout(soTimer);
   const res=await fetch(api+"stand",{cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(10000)});
   if(!res.ok)throw Error();
   const status=await res.json();
   if(!status.closed){
     soWasOpen=true;
     soTimer=setTimeout(soCheck,Math.min(86400000,Math.max(150,status.cut-status.now)));
     return;
   }
   document.documentElement.dataset.retired="true";
   const digest=async id=>hex(await crypto.subtle.digest("SHA-256",enc.encode(id)));
   const old=["smartadm.v1","smartadm.synergie","smartadm.widgets","smartadm.tarifwidget","smartadm.band","smartadm.prov-verborgen","smartadm.office.callView.v1","smartadm.office.callView.v2","kompass.tab"];
   for(const storage of [localStorage,sessionStorage]){
     for(const key of Object.keys(storage)){
       const call="smartadm.office.calls.v1:",salesKey="smartadm.cloud.v1.";
       if(old.includes(key) ||
         (key.startsWith(salesKey)&&status.sales===await digest(key.slice(salesKey.length))) ||
         (key.startsWith(call)&&status.calls.includes(await digest(key.slice(call.length))))){
         storage.removeItem(key);
       }
     }
   }
   if(navigator.serviceWorker){
     const registration=await navigator.serviceWorker.getRegistration(base).catch(()=>null);
     if(registration?.getNotifications)for(const note of await registration.getNotifications().catch(()=>[])){
       if(/call|contact|task|pool|sales/i.test(note.tag))note.close();
     }
   }
   if(soWasOpen||document.querySelector("#salesModule")||new URLSearchParams(location.search).has("modul")){
     if(!location.pathname.startsWith(signin))location.replace(base);
   }
 })().catch(()=>{soTimer=setTimeout(soCheck,60000)}).finally(()=>{soPending=null});
 return soPending;
}
soCheck();
addEventListener("online",soCheck);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)soCheck()});

const target=()=>location.pathname.includes("/vertrieb/")?sales:base;
const deviceId=()=>sessionStorage.getItem(keyName)||localStorage.getItem(keyName);
const goLogin=()=>{sessionStorage.setItem("so6.dest",location.pathname+location.search);location.replace(signin)};
const channel=typeof BroadcastChannel==="function"?new BroadcastChannel("so6.login"):null;
if(channel)channel.onmessage=()=>{sessionStorage.removeItem(keyName);location.reload()};
async function storage(method,id,value){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open("so6.identity",1);
  req.onupgradeneeded=()=>req.result.createObjectStore("keys");
  req.onerror=()=>reject(Error("Bitte erlaube die Speicherung auf diesem Gerät."));
  req.onsuccess=()=>{
    const db=req.result, tx=db.transaction("keys",method==="get"?"readonly":"readwrite"),store=tx.objectStore("keys");
    const q=method==="put"?store.put(value,id):store[method](id);
    tx.oncomplete=()=>{db.close();resolve(q.result)};
    tx.onabort=()=>{db.close();reject(Error("Geräteschlüssel konnte nicht gespeichert werden."))};
  }
 });
}
async function post(path,data,token){
 const response=await fetch(api+path,{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},referrerPolicy:"no-referrer",cache:"no-store",body:JSON.stringify(data)});
 const r=await response.json();
 if(!response.ok)throw Object.assign(Error(r.error||"Bitte erneut versuchen."),{status:response.status});
 return r;
}
let live,refresh,leaving=false;
async function restore(){
 const id=deviceId();
 if(!id)return null;
 const priv=await storage("get",id);
 if(!priv)return null;
 try{
  const {nonce}=await post("challenge",{id});
  const signature=hex(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},priv,enc.encode("SmartOffice 6:"+nonce)));
  const next=await post("resume",{id,nonce,signature});
  if(live&&live.user.id!==next.user.id){location.reload();throw Error("Konto gewechselt.")}
  return live=next;
 }catch(e){if(e.status===401)return null;throw e}
}
async function signOut(options={}){
 leaving=true;
 try{
 const id=deviceId();
 if(id){
  if(!live||live.expires<=Date.now())await restore();
  if(live)await post("logout",{},live.token);
  await storage("delete",id);
 }
 localStorage.removeItem(keyName);sessionStorage.removeItem(keyName);live=null;
 sessionStorage.removeItem("so6.dest");
 channel?.postMessage("exit");
 location.replace(options.customer===true?base+"kundenansicht/"+(document.documentElement.dataset.theme==="dark"?"?design=dunkel":""):signin);
 }catch(error){leaving=false;throw error}
}
async function enter(email,password,secret,stay){
 sessionStorage.removeItem("so6.legacy");
 const id=hex(crypto.getRandomValues(new Uint8Array(32)));
 const pair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},false,["sign","verify"]);
 const pub=hex(await crypto.subtle.exportKey("raw",pair.publicKey));
 const source=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);
 const key=hex(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",iterations:600000,salt:enc.encode("SmartOffice6/v1/"+email)},source,256));
 await storage("put",id,pair.privateKey);
 try{live=await post(secret?"activate":"login",{id,email,secret,key,pub,stay})}
 catch(e){await storage("delete",id);throw e}
 const prev=deviceId();
 if(prev&&prev!==id)await storage("delete",prev);
 localStorage.removeItem(keyName);sessionStorage.removeItem(keyName);
 (stay?localStorage:sessionStorage).setItem(keyName,id);
 channel?.postMessage("change");
 const dest=sessionStorage.getItem("so6.dest")||"";
 sessionStorage.removeItem("so6.dest");
 const valid=/^\/smartadm\/office\/(?:vertrieb\/)?(?:\?[^#\\]*)?$/.test(dest);
 location.replace(!secret&&valid&&(!dest.startsWith(sales)||live.user.sales)?dest:base);
}
async function loginView(){
 const host=document.getElementById("content"),secret=new URLSearchParams(location.hash.slice(1)).get("einladung");
 history.replaceState(null,"",signin);
 function error(e){
  const msg=host.querySelector("[role=alert]")||host;
  msg.textContent=e.status?e.message:"Anmeldung nicht erreichbar. Bitte prüfe deine Verbindung und versuche es erneut.";
 }
 try{
  const info=secret?await post("invite",{secret}):null;
  host.innerHTML=`<div class="caption">J&amp;B Labs · SmartOffice 6</div>
  <h1>${secret?"Passwort festlegen":"Willkommen zurück"}</h1>
  <p>${secret?"Mit deinem Passwort bestätigst du deine E-Mail-Adresse. Deine bisherigen Daten und Einstellungen bleiben erhalten.":"Melde dich mit deiner E-Mail-Adresse und deinem SmartOffice-Passwort an."}</p>
  <form><label>E-Mail-Adresse<input type="email" name="email" autocomplete="username" required ${secret?"readonly":""}></label>
  <label>${secret?"Neues Passwort":"Passwort"}<span class="secret"><input type="password" minlength="15" maxlength="256" required name="password" autocomplete="${secret?"new-password":"current-password"}"><button type="button" id="show">Anzeigen</button></span></label>
  ${secret?'<small>Mindestens 15 Zeichen. Verwende ein eigenes Passwort.</small><label>Passwort wiederholen<input type="password" minlength="15" maxlength="256" required name="repeat" autocomplete="new-password"></label>':""}
  <label class="check"><input type="checkbox" name="stay" ${secret?"checked":""}><span>Angemeldet bleiben<br><small>30 Tage · Nur auf deinem eigenen Gerät</small></span></label>
  <button type="submit" class="primary">${secret?"Passwort speichern und starten":"Anmelden"} →</button></form>
  <div role="alert" style="color:#a63a2b;margin-top:12px"></div>
  ${secret?"":'<details><summary>Noch keinen Zugang eingerichtet?</summary><p>Öffne den persönlichen Link aus deiner Einladung. Bis zur Aktivierung steht dir der bisherige Zugang zur Verfügung.</p><a class="secondary" href="/smartadm/office/?bisher=1">Bisherige Anmeldung</a></details><small class="foot">Passwort vergessen? Bitte wende dich an J&amp;B Labs.</small>'}`;
  const form=host.querySelector("form"),f=form.elements;
  if(info)f.email.value=info.email;
  host.querySelector("#show").onclick=e=>{const show=f.password.type==="password";f.password.type=show?"text":"password";e.target.textContent=show?"Verbergen":"Anzeigen"};
  form.onsubmit=async e=>{
   e.preventDefault();
   const button=form.querySelector("[type=submit]");
   if(button.disabled)return;
   if(f.password.value.trim().length<15||secret&&f.repeat.value!==f.password.value){host.querySelector("[role=alert]").textContent="Prüfe Länge und Schreibweise deines Passworts.";return}
   button.disabled=true;
   try{await enter(f.email.value.trim().toLowerCase(),f.password.value,secret,f.stay.checked)}
   catch(e){error(e);button.disabled=false}
  };
 }catch(e){
  host.innerHTML='<h1>Einladung prüfen</h1><p role="alert"></p><a class="primary" href="/smartadm/office/">Zur Anmeldung</a>';
  error(e);
 }
}
if(location.pathname.startsWith(signin)){loginView();return}
async function legacy(){
 for(const [src,key] of [["@clerk/ui@1/dist/ui.browser.js"],["@clerk/clerk-js@6/dist/clerk.browser.js","pk_live_Y2xlcmsua2ltLWJldGNoZXIuZGUk"]]){
  await new Promise((resolve,reject)=>{const s=document.createElement("script");s.crossOrigin="anonymous";s.src="https://clerk.kim-betcher.de/npm/"+src;if(key)s.dataset.clerkPublishableKey=key;s.onload=resolve;s.onerror=reject;document.head.append(s)});
 }
 const c=window.Clerk;
 await c.load({ui:window.__internal_ClerkUICtor,afterSignOutUrl:signin});
 window.OfficeIdentity=c;
}
if(new URLSearchParams(location.search).get("bisher")==="1")sessionStorage.setItem("so6.legacy","1");
const old=!deviceId()&&sessionStorage.getItem("so6.legacy")==="1";
window.OfficeIdentity={
 async load(){
   if(old)return legacy();
   if(!await restore()){goLogin();return new Promise(()=>{})}
   if(target()===sales&&!live.user.sales){location.replace(base);return new Promise(()=>{})}
   const {id,email,name}=live.user;
   this.user={id,firstName:name.split(" ")[0],lastName:name.split(" ").slice(1).join(" "),fullName:name,primaryEmailAddress:{emailAddress:email}};
   this.session={getToken:async()=>{
     if(leaving)return null;
     if(live&&live.expires>Date.now()+60000)return live.token;
     refresh??=restore().finally(()=>refresh=null);
     const result=await refresh;
     if(!result){if(!leaving)goLogin();return null}
     return result.token;
   }};
   this.loaded=true;
 },
 signOut,
 mountUserButton(el,opts){
  const menu=document.createElement("details"),summary=document.createElement("summary");
  menu.className="soAccount";summary.textContent="Konto";menu.append(summary);
  const items=document.createElement("div");menu.append(items);
  for(const entry of [...(opts?.customMenuItems||[]),{label:"Abmelden",onClick:()=>signOut().catch(()=>alert("Abmeldung fehlgeschlagen. Bitte Verbindung prüfen."))}]){
   if(!entry.onClick)continue;
   const b=document.createElement("button");b.type="button";b.textContent=entry.label;b.onclick=()=>{menu.open=false;entry.onClick()};items.append(b);
  }
  el.replaceChildren(menu);
 }
};
window.addEventListener("pageshow",e=>{if(e.persisted&&!old)location.reload()});
})();
