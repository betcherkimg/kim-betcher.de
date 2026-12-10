/* Zugang zu /demos: nur Kims Clerk-Konto. Geprüft wird beim Server (dieselbe Prüfung wie die Unterschriftslinks). */
(()=>{const API='https://takt30-api.betcherkimg.workers.dev',root=document.documentElement,box=document.getElementById('zugang');
const msg=t=>{box.querySelector('p').textContent=t},feld=()=>box.querySelector('.login');
async function istKim(){const t=await Clerk.session.getToken();const r=await fetch(API+'/admin/signatures',{headers:{Authorization:'Bearer '+t}});return r.ok}
async function update(){
  if(!Clerk.session){root.classList.add('gesperrt');msg('Bitte mit deinem Konto anmelden.');Clerk.mountSignIn(feld(),{routing:'hash',withSignUp:false,forceRedirectUrl:location.href.split('#')[0]});return}
  msg('Zugang wird geprüft …');let ok=false;try{ok=await istKim()}catch{}
  if(ok){feld().replaceChildren();root.classList.remove('gesperrt');return}
  root.classList.add('gesperrt');msg('Dieses Konto hat keinen Zugang.');Clerk.mountUserButton(feld())}
addEventListener('load',async()=>{try{await Clerk.load({ui:{ClerkUI:window.__internal_ClerkUICtor}})}catch{msg('Anmeldung konnte nicht geladen werden. Bitte die Seite neu laden.');return}
  let sid=Clerk.session?.id;Clerk.addListener(()=>{const n=Clerk.session?.id;if(n!==sid){sid=n;update()}});update()})})();
