(()=>{'use strict';
const $=id=>document.getElementById(id),RAD=Math.PI/180,reduced=matchMedia('(prefers-reduced-motion: reduce)');
const lin=h=>[1,3,5].map(i=>Math.pow(parseInt(h.slice(i,i+2),16)/255,2.2));
const tone=(h,f)=>'#'+[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(h.slice(i,i+2),16)*f))).toString(16).padStart(2,'0')).join('');
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

/* ---------- Materialien und Licht aus vokabular/ (beim Bau erzeugt, nicht von Hand ändern) ---------- */
const MAT={"kreide":{"col":"#f3eee2","r":1,"g":0,"m":0,"d":0,"b":0.1,"pat":1,"sc":20,"k":0,"kw":0},
 "falt":{"col":"#efe9da","r":0.8,"g":0.15,"m":0,"d":0,"b":0.14,"pat":1,"sc":26,"k":0,"kw":0},
 "buetten":{"col":"#f0e8d4","r":0.95,"g":0,"m":0,"d":0,"b":0.3,"pat":2,"sc":9,"k":2,"kw":0},
 "kraft":{"col":"#b08a5c","r":0.9,"g":0.1,"m":0,"d":0,"b":0.22,"pat":3,"sc":16,"k":0,"kw":0},
 "pappe":{"col":"#8f8b80","r":0.95,"g":0,"m":0,"d":0,"b":0.2,"pat":7,"sc":30,"k":1,"kw":0.07,"kern":"#6e6a60"},
 "welle":{"col":"#b89468","r":0.85,"g":0,"m":0,"d":0,"b":0.7,"pat":4,"sc":38,"k":1,"kw":0.06,"kern":"#8a6c48"},
 "transparent":{"col":"#e9e6dc","r":0.35,"g":0.7,"m":0,"d":0.75,"b":0.04,"pat":0,"sc":10,"k":0,"kw":0},
 "seide":{"col":"#f2efe6","r":0.9,"g":0,"m":0,"d":0.9,"b":0.25,"pat":3,"sc":12,"k":0,"kw":0},
 "lack":{"col":"#2a2d30","r":0.1,"g":1.6,"m":0,"d":0,"b":0,"pat":0,"sc":10,"k":0,"kw":0},
 "messing":{"col":"#d2b872","r":0.32,"g":1,"m":1,"d":0,"b":0.35,"pat":6,"sc":60,"k":0,"kw":0},
 "graphit":{"col":"#4a4d50","r":0.5,"g":0.8,"m":0.55,"d":0,"b":0.3,"pat":8,"sc":50,"k":0,"kw":0},
 "leinen":{"col":"#c9c2b0","r":0.9,"g":0,"m":0,"d":0,"b":0.38,"pat":5,"sc":70,"k":0,"kw":0},
 "m-poliert":{"col":"#dcc27a","r":0.09,"g":1,"m":1,"d":0,"b":0,"pat":0,"sc":10,"k":0,"kw":0},
 "m-satiniert":{"col":"#d2b872","r":0.5,"g":1,"m":1,"d":0,"b":0.1,"pat":1,"sc":30,"k":0,"kw":0},
 "m-gehaemmert":{"col":"#d6bb70","r":0.22,"g":1,"m":1,"d":0,"b":0.3,"pat":9,"sc":85,"k":0,"kw":0},
 "m-bruniert":{"col":"#5a4630","r":0.5,"g":1,"m":0.85,"d":0,"b":0.1,"pat":1,"sc":22,"k":3,"kw":0,"kern":"#c9ad68"},
 "m-patina":{"col":"#9a7f4c","r":0.42,"g":1,"m":1,"d":0,"b":0.15,"pat":10,"sc":24,"k":0,"kw":0,"kern":"#7d9d8f"},
 "goldmessing":{"col":"#d9ad5c","r":0.3,"g":1,"m":1,"d":0,"b":0.35,"pat":6,"sc":60,"k":0,"kw":0},
 "tombak":{"col":"#d0975f","r":0.3,"g":1,"m":1,"d":0,"b":0.35,"pat":6,"sc":60,"k":0,"kw":0},
 "kupfer":{"col":"#cf8660","r":0.3,"g":1,"m":1,"d":0,"b":0.08,"pat":1,"sc":30,"k":0,"kw":0},
 "bronze":{"col":"#a67c4e","r":0.42,"g":1,"m":1,"d":0,"b":0.12,"pat":1,"sc":26,"k":0,"kw":0},
 "edelstahl":{"col":"#b9bbbd","r":0.3,"g":1,"m":1,"d":0,"b":0.35,"pat":6,"sc":60,"k":0,"kw":0},
 "schwarzstahl":{"col":"#2c3038","r":0.35,"g":1,"m":0.9,"d":0,"b":0,"pat":0,"sc":10,"k":0,"kw":0},
 "blattgold":{"col":"#e3bf5e","r":0.25,"g":1,"m":1,"d":0,"b":0.3,"pat":11,"sc":30,"k":0,"kw":0}};
const LICHT={"L":[-0.451129,0.55138,0.701757],"Lc":[1.25,1.2,1.12],"sky":[0.34,0.36,0.4],"gnd":[0.14,0.13,0.12],"size":0.3,"sh":0.5,"ao":0.22,"back":[0,0,0]};
/* ---------- Formen ---------- */
const rect=(w,h)=>[-w/2,-h/2,w/2,-h/2,w/2,h/2,-w/2,h/2];
const raute=r=>[r,0,0,r,-r,0,0,-r];
/* teil: Vieleck in Weltmaßen → Ecken um den eigenen Schwerpunkt, leicht eingerückt, damit Fugen bleiben */
function teil(raw,ins){const n=raw.length/2;let A=0,cx=0,cy=0;
  for(let i=0;i<n;i++){const x0=raw[i*2],y0=raw[i*2+1],x1=raw[(i*2+2)%raw.length],y1=raw[(i*2+3)%raw.length],c=x0*y1-x1*y0;A+=c;cx+=(x0+x1)*c;cy+=(y0+y1)*c}
  cx/=3*A;cy/=3*A;const v=[];for(let i=0;i<n;i++)v.push((raw[i*2]-cx)*ins,(raw[i*2+1]-cy)*ins);
  return{v,c:[cx,cy]}}
const versetzt=(raw,dx,dy,k)=>raw.map((q,i)=>(q+(i%2?dy:dx))*k);

/* ---------- Motive ----------
   Kachel: 12 × 8 Einheiten, Mitte ist der Ursprung, y nach oben.
   Kärtchen: n Name · v Ecken · a Lage am Anfang [x,y,Drehung] · b Lage am Ende · via Zwischenpunkt · L Ebene · bahn Wanderbahn
   m Material · ton Helligkeit · win Zeitfenster im Ablauf · sp Spielraum · arc Flughöhe · tr Trägheit · darf erlaubte Überlappung */
function tangram(){const k=1.05,R={
  G1:[0,0,4,0,2,2],G2:[0,0,2,2,0,4],Md:[4,4,2,4,4,2],S1:[2,2,3,3,1,3],Q:[2,2,3,1,4,2,3,3],S2:[4,0,4,2,3,1],P:[0,4,1,3,3,3,2,4]};
  const start={G2:[-4.45,0,0],G1:[4.45,0,90],Md:[-1.75,-2.9,45],S1:[-1.7,3.0,0],Q:[3.35,-2.8,45],S2:[1.2,-3.0,-90],P:[1.8,3.0,0]};
  const mat={G1:['kreide',1],G2:['graphit',1],Md:['messing',1],S1:['falt',.9],Q:['m-satiniert',1.04],S2:['graphit',1.18],P:['kreide',.95]};
  const namen={G1:'Großes Dreieck hell',G2:'Großes Dreieck dunkel',Md:'Mittleres Dreieck',S1:'Kleines Dreieck hell',Q:'Quadrat',S2:'Kleines Dreieck dunkel',P:'Parallelogramm'};
  return['G2','G1','Md','S1','Q','S2','P'].map((key,i)=>{const t=teil(versetzt(R[key],-2,-2,k),.93);
    return{n:namen[key],v:t.v,a:start[key],b:[t.c[0],t.c[1]-.05,0],L:1,bahn:i+1,m:mat[key][0],ton:mat[key][1],win:[i*.07,i*.07+.56],sp:.02,arc:.34,tr:.3+i*.08}})}
/* trio: drei Teile, aus denen auf der dritten Platte ein Quadrat wird. Was ein Schritt beiträgt, bleibt auf seiner
   Platte liegen („bleibt“); ein Abbild davon wandert in die Lösung. So ist am Ende keine Platte leer. */
function trio(cx,cy){const s=1.9,R=[[0,0,s,0,0,s],[s,0,s,s,s/2,s/2],[s,s,0,s,s/2,s/2]],mat=['graphit','messing','leinen'],
  start=[[-3.85,cy,-22.5],[0,cy,22.5],null],win=[[0,.6],[.25,.8],[.62,1]],arc=[.42,.36,.14],namen=['Teil aus Schritt 1','Teil aus Schritt 2','Teil aus Schritt 3'],aus=[];
  R.forEach((raw,i)=>{const t=teil(versetzt(raw,-s/2,-s/2,1),.91),b=[cx+t.c[0],cy+t.c[1],0];
    if(start[i])aus.push({n:namen[i]+' bleibt',v:t.v,a:start[i],L:1,m:mat[i],ton:.86,sp:.02});
    aus.push({n:namen[i],v:t.v,a:start[i]||[b[0]-.05,b[1]+.05,45],b,L:2,bahn:i+1,m:mat[i],win:win[i],sp:.02,arc:arc[i],tr:.5,darf:start[i]?[namen[i]+' bleibt']:[]})});
  return aus}
function umschlag(ex,ey){const h=1.65,T=(raw,n,m,L,o)=>{const t=teil(raw,.95);return Object.assign({n,v:t.v,a:[ex+t.c[0],ey+t.c[1],0],L,m,sp:.02},o)};
  return[
   {n:'Rücken',v:rect(3.55,3.55),a:[ex,ey,0],L:0,m:'graphit',sp:.02},
   {n:'Blatt',v:rect(2.5,1.7),a:[ex,ey+.15,0],b:[ex,ey+1.0,0],L:1,m:'kreide',win:[.2,1],sp:.02,arc:0,darf:['Rücken']},
   T([-h,-h,h,-h,0,0],'Tasche unten','falt',2,{darf:['Blatt']}),
   T([-h,h,-h,-h,0,0],'Tasche links','falt',2,{ton:.95,darf:['Blatt']}),
   T([h,-h,h,h,0,0],'Tasche rechts','falt',2,{ton:.95,darf:['Blatt']}),
   (()=>{const t=teil([h,h,-h,h,0,0],.95);return{n:'Klappe',v:t.v,a:[ex+t.c[0],ey+t.c[1],0],b:[ex+t.c[0],ey+t.c[1]+.78,0],L:3,m:'messing',win:[0,.7],sp:.02,arc:.12,darf:['Blatt','Rücken']}})()
  ]}
function pfeil(tx,ty){const t=teil([tx,ty,tx-1.3,ty,tx,ty-1.3],1),mx=tx-.65-.057,my=ty-.65-.057,sx=mx-.778,sy=my-.778;
  return[{n:'Pfeilspitze',v:t.v,a:[t.c[0],t.c[1],0],b:[t.c[0]+.3,t.c[1]+.3,0],L:0,m:'messing',win:[.2,1],sp:.03,arc:.1},
         {n:'Pfeilschaft',v:rect(2.2,.42),a:[sx,sy,45],b:[sx+.3,sy+.3,45],L:0,m:'messing',ton:.93,win:[.2,1],sp:.03,arc:.1}]}
const zeile=(n,a,b,m,i,o)=>Object.assign({n,v:rect(2.2,.42),a,b,L:1,bahn:i+1,m,sp:.04,arc:.3,tr:.7},o);
/* ueber: Zwischenpunkt, mit dem die Bahn von a nach b genau über m läuft (in der Mitte des Wegs) */
const ueber=(a,b,m)=>[2*m[0]-(a[0]+b[0])/2,2*m[1]-(a[1]+b[1])/2];
/* durch: eine Zeile, die von ihrer Quelle über den Prüfstein an ihren Platz wandert */
const durch=(n,a,b,stein,i,win,o)=>zeile(n,a,b,'graphit',i,Object.assign({via:ueber(a,b,stein),win},o));
/* haken: das Messingzeichen „geprüft“. Es liegt auf dem Prüfstein und geht mit seiner Zeile mit, sobald sie ihn passiert hat. */
const haken=(n,a,b,i,win)=>({n,v:raute(.15),a:[a[0],a[1],0],b:[b[0],b[1],0],L:2,bahn:20+i,m:'messing',ton:1.08,win:[(win[0]+win[1])/2,win[1]],sp:.02,arc:.16,tr:.6,darf:['Prüfstein']});
/* Bildsprache aller Szenen: Kreide und Papier sind die Arbeit, Graphit ist, was schon da ist, Messing ist, was dazukommt.
   Links liegt, wie es heute ist. Rechts steht, wie es danach ist. Dazwischen liegt der Eingriff. */
const MOTIVE=[
 {id:'gefuege',name:'Gefüge',ort:'Hero',tat:'Lose Teile finden zusammen. Sieben Formen, drei Stoffe, ein Quadrat.',modus:'wisch',ruhe:1,
  teile:tangram(),schilder:[]},
 (()=>{const S=[-1.15,0],Q=[[-4.1,2.35,4],[-4.2,1.7,-3],[-4.2,.1,-4],[-4.1,-.55,3],[-4.15,-2.2,-4]],W=[[0,.36],[.14,.5],[.28,.64],[.42,.78],[.56,.92]],
    Y=[1.4,.75,null,.1,-.55],H=[[-1.39,0],[-.91,0],null,[-1.15,.24],[-1.15,-.24]],zeilen=[],zeichen=[];
  Q.forEach((a,i)=>{const b=Y[i]==null?[3.2,-3.0,2]:[2.55,Y[i],0];
    zeilen.push(durch('Zeile '+(i+1),a,b,S,i,W[i]));if(H[i])zeichen.push(haken('Zeichen '+(i+1),[H[i][0],H[i][1]],[4.6,Y[i]],i,W[i]))});
  return{id:'zusammenfluss',name:'Zusammenfluss',ort:'Daten & Schnittstellen',tat:'Zeilen liegen schief in drei Quellen. Sie laufen durch die Prüfung und stehen danach geordnet in einem Bestand. Eine geht zur Klärung.',modus:'wisch',ruhe:1,
  teile:[
   {n:'Quelle Excel',v:rect(2.9,2.0),a:[-4.15,2.3,0],L:0,m:'falt',sp:.03},
   {n:'Quelle Webshop',v:rect(2.9,2.0),a:[-4.15,.05,0],L:0,m:'falt',sp:.03},
   {n:'Quelle ERP',v:rect(2.9,2.0),a:[-4.15,-2.2,0],L:0,m:'falt',sp:.03},
   {n:'Prüfstein',v:raute(.78),a:[S[0],S[1],0],L:0,m:'m-satiniert',sp:.05},
   {n:'Bestand',v:rect(4.7,4.5),a:[3.2,.6,0],L:0,m:'kreide',sp:.02},
   {n:'Klärung',v:rect(4.7,1.5),a:[3.2,-2.75,0],L:0,m:'m-satiniert',sp:.03},
   ...zeilen,...zeichen],
  schilder:[['Excel',-5.4,2.98,'tinte klein l'],['Webshop',-5.4,.73,'tinte klein l'],['ERP',-5.4,-1.52,'tinte klein l'],['Prüfung',S[0],-1.25,'hell klein'],
   ['Ein Bestand',1.15,2.3,'tinte l','Bestand'],['geprüft',4.5,2.3,'tinte klein matt'],['Zur Klärung',1.15,-2.38,'tinte klein l']]}})(),
 (()=>{const blatt=(n,a,b,m,i,win,via,ton)=>({n,v:rect(2.9,1.05),a,b,L:1,bahn:i+1,m,ton,win,via,sp:.03,arc:.34,tr:.6});
  return{id:'vorgang',name:'Vorgang',ort:'Anwendungen',tat:'Vier Blätter eines Vorgangs liegen verstreut. Sie rücken in eine Anwendung, und eine Marke zeigt, wo der Vorgang steht.',modus:'wisch',ruhe:1,
  teile:[
   {n:'Tafel',v:rect(6.5,6.6),a:[2.3,-.2,0],L:0,m:'kreide',sp:.02},
   {n:'Kopfleiste',v:rect(6.0,.76),a:[2.3,2.6,0],L:1,m:'graphit',sp:.02},
   blatt('Blatt Kalkulation',[-3.0,.95,5],[3.8,1.2,0],'buetten',0,[0,.34]),
   blatt('Blatt Termin',[-3.0,-2.6,-5],[3.8,-.05,0],'falt',1,[.12,.46],[-.5,-.05]),
   blatt('Blatt Anfrage',[-4.1,2.7,-6],[.8,1.2,0],'m-satiniert',2,[.26,.6],[-2.2,.9]),
   blatt('Blatt Notizen',[-4.15,-.8,7],[.8,-.05,0],'kraft',3,[.38,.72],undefined,1.16),
   {n:'Schiene links',v:rect(1.1,.1),a:[1.3,-1.7,0],L:1,m:'pappe',sp:.02},
   {n:'Schiene rechts',v:rect(1.1,.1),a:[3.3,-1.7,0],L:1,m:'pappe',sp:.02},
   {n:'Knoten Anfrage',v:raute(.36),a:[.3,-1.7,0],L:1,m:'falt',ton:.9,sp:.03},
   {n:'Knoten Angebot',v:raute(.36),a:[2.3,-1.7,0],L:1,m:'falt',ton:.9,sp:.03},
   {n:'Knoten Auftrag',v:raute(.36),a:[4.3,-1.7,0],L:1,m:'falt',ton:.9,sp:.03},
   {n:'Marke',v:raute(.22),a:[.3,-1.7,0],b:[4.3,-1.7,0],L:2,m:'messing',win:[.72,1],sp:.02,arc:0,tr:.2}],
  schilder:[['Ihre Anwendung',-.45,2.6,'hell l'],['Anfrage',.8,1.2,'tinte eng'],['Kalkulation',3.8,1.2,'tinte eng'],['Notizen',.8,-.05,'tinte eng'],['Termin',3.8,-.05,'tinte eng'],
   ['Anfrage',.3,-2.55,'tinte klein'],['Angebot',2.3,-2.55,'tinte klein'],['Auftrag',4.3,-2.55,'tinte klein']]}})(),
 (()=>{const S=[-.5,-.6],A=[[-3.85,.3,0],[-3.85,-.4,0],[-3.85,-1.1,0],[-3.85,-1.8,0]],W=[[0,.4],[.18,.58],[.36,.76],[.54,.94]],
    Y=[1.75,1.1,null,.45],H=[[-.74,-.6],[-.26,-.6],null,[-.5,-.36]],zeilen=[],zeichen=[];
  A.forEach((a,i)=>{const b=Y[i]==null?[2.75,-2.55,2]:[2.75,Y[i],0];
    zeilen.push(Object.assign(durch('Aussage '+(i+1),a,b,S,i,W[i]),{v:rect(2.4,.4)}));if(H[i])zeichen.push(haken('Zeichen '+(i+1),H[i],[4.75,Y[i]],i,W[i]))});
  return{id:'pruefung',name:'Prüfung',ort:'KI-Workshops',tat:'Der Entwurf der KI ist durchscheinend, weil er vorläufig ist. Das Team prüft seine Aussagen: Drei sind verwendbar, eine nicht.',modus:'wisch',ruhe:1,
  teile:[
   {n:'Aufgabe',v:rect(3.4,1.25),a:[-3.85,2.9,0],L:0,m:'kreide',sp:.03},
   {n:'Entwurf',v:rect(3.4,4.9),a:[-3.85,-.9,0],L:0,m:'transparent',sp:.03},
   {n:'Prüfstein',v:raute(.78),a:[S[0],S[1],0],L:0,m:'m-satiniert',sp:.05},
   {n:'Schale verwendbar',v:rect(4.3,3.6),a:[3.35,1.45,0],L:0,m:'kreide',sp:.03},
   {n:'Schale offen',v:rect(4.3,1.6),a:[3.35,-2.2,0],L:0,m:'m-satiniert',sp:.03},
   ...zeilen,...zeichen],
  schilder:[['Ihre Aufgabe',-3.85,2.9,'tinte klein'],['KI-Entwurf',-3.85,1.05,'tinte'],['Ihr Team prüft',S[0],-1.8,'hell klein','Team prüft'],
   ['Verwendbar',1.5,2.7,'tinte l'],['Noch prüfen',1.5,-1.78,'tinte klein l']]}})(),
 {id:'ablauf',name:'Ablauf',ort:'Zusammenarbeit',tat:'Aus jedem Schritt kommt ein Teil dazu. Am Ende liegt das Ganze auf der dritten Platte.',modus:'wisch',ruhe:1,
  teile:[
   {n:'Platte 1',v:rect(3.3,5.4),a:[-3.85,-.1,0],L:0,m:'kreide',sp:.02},
   {n:'Platte 2',v:rect(3.3,5.4),a:[0,-.1,0],L:0,m:'kreide',sp:.02},
   {n:'Platte 3',v:rect(3.3,5.4),a:[3.85,-.1,0],L:0,m:'kreide',sp:.02},
   {n:'Marke 1–2',v:raute(.13),a:[-1.925,-.1,0],L:0,m:'messing',sp:.02},
   {n:'Marke 2–3',v:raute(.13),a:[1.925,-.1,0],L:0,m:'messing',sp:.02},
   ...trio(3.85,.1)],
  schilder:[['01 Klären',-3.85,2.05,'tinte','Klären'],['02 Entwickeln',0,2.05,'tinte','Entwickeln'],['03 Übergeben',3.85,2.05,'tinte','Übergeben'],
   ['Ihre Aufgabe',-3.85,-2.3,'tinte klein matt','Aufgabe'],['Zwischenstände',0,-2.3,'tinte klein matt','Zwischenstand'],['Ihre Lösung',3.85,-2.3,'tinte klein matt','Lösung']]},
 {id:'zeichen',name:'Zeichen',ort:'Kontakt',tat:'Nähert sich der Zeiger, öffnet sich die Klappe, das Blatt schiebt sich heraus und der Pfeil rückt vor.',modus:'naehe',ruhe:0,
  teile:[...umschlag(-2.2,-.05),...pfeil(4.3,1.5)],
  /* Ohne Aufdruck: Eine Mailadresse gehört als echter Link neben die Figur. Im Bild wäre sie bei 340 px Breite
     9 px groß und nicht anklickbar (Maks, 15.11.2026). */
  schilder:[]}
];
/* Vorgaben auffüllen und nach Ebene ordnen */
for(const mo of MOTIVE){mo.teile.forEach((p,i)=>{p.i=i;if(!p.b)p.b=p.a;if(!p.win)p.win=[0,1];if(p.sp==null)p.sp=.05;if(p.arc==null)p.arc=0;if(p.tr==null)p.tr=.4;if(!p.darf)p.darf=[];
    p.wandert=p.b!==p.a;p.z=.05+.11*p.L;if(!MAT[p.m])throw new Error('Material nicht im Vokabular: '+p.m)});
  mo.teile.sort((p,q)=>p.L-q.L||p.i-q.i);
  mo.sch=mo.schilder.map(([text,x,y,kl,kurz])=>({text,voll:text,kurz,x,y,hell:/hell/.test(kl),klein:/klein/.test(kl),eng:/eng/.test(kl),matt:/matt/.test(kl),links:/(^| )l( |$)/.test(kl)}))}

/* ---------- Lage eines Kärtchens im Ablauf (dieselbe Rechnung wie auf der Grafikkarte) ---------- */
function lage(p,u){const t=clamp((u-p.win[0])/(p.win[1]-p.win[0]),0,1),s=t*t*(3-2*t),q=1-s;
  const x=p.via?q*q*p.a[0]+2*s*q*p.via[0]+s*s*p.b[0]:p.a[0]+(p.b[0]-p.a[0])*s,y=p.via?q*q*p.a[1]+2*s*q*p.via[1]+s*s*p.b[1]:p.a[1]+(p.b[1]-p.a[1])*s;
  return{x,y,yaw:(p.a[2]+(p.b[2]-p.a[2])*s)*RAD,s}}
function ecken(p,g){const c=Math.cos(g.yaw),s=Math.sin(g.yaw),o=[];
  for(let i=0;i<p.v.length;i+=2){const x=g.x+p.v[i]*c-p.v[i+1]*s,y=g.y+p.v[i]*s+p.v[i+1]*c;if(!o.length||Math.hypot(x-o[o.length-1][0],y-o[o.length-1][1])>1e-6)o.push([x,y])}
  if(o.length>1&&Math.hypot(o[0][0]-o[o.length-1][0],o[0][1]-o[o.length-1][1])<1e-6)o.pop();return o}
/* größter trennender Abstand zweier gewölbter Vielecke; negativ heißt Überlappung */
function abstand(A,B){let best=-1e9;for(const[P,Q]of[[A,B],[B,A]])for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];let nx=b[1]-a[1],ny=a[0]-b[0];const l=Math.hypot(nx,ny);nx/=l;ny/=l;
    let m=1e9;for(const q of Q)m=Math.min(m,(q[0]-a[0])*nx+(q[1]-a[1])*ny);if(m>best)best=m}return best}
/* liegt B mit Rand ganz in A? */
function liegtIn(A,B,rand){for(const q of B)for(let i=0;i<A.length;i++){const a=A[i],b=A[(i+1)%A.length];let nx=b[1]-a[1],ny=a[0]-b[0];const l=Math.hypot(nx,ny);if(((q[0]-a[0])*nx+(q[1]-a[1])*ny)/l>-rand)return false}return true}

const mctx=document.createElement('canvas').getContext('2d');
/* Die Schrift ist veränderlich, weil eine Seite ihre eigene Schriftfamilie nennt (siehe einbau/einbau.js). */
let SCHRIFT='"JL Grotesk","Helvetica Neue",Arial,sans-serif';
/* Schrift vermessen und ihrem Träger zuordnen: dem obersten Kärtchen, auf dem ihr Mittelpunkt in Ruhe liegt */
function schilderMessen(sc,d){for(const mo of MOTIVE)schildMessen(mo,sc,d)}
/* Schrift wird nie kleiner als 11,5 px (klein) und 12,5 px: Auf dem Handy waren 9 und 10 px neben 17 px Fließtext zu klein
   (Maks, 15.11.2026). Unter 400 px Breite („schmal“) gilt deshalb der Kurztext eines Aufdrucks, und „eng“ markierte
   Aufdrucke nehmen dort die kleinere Größe, damit sie auf ihrem Träger bleiben. Die Grenze ist dieselbe wie beim Standbild „klein“. */
const SCHMAL=400/12;
function schildMessen(mo,sc,d){const schmal=sc<SCHMAL-.01;for(const s of mo.sch){
    s.text=schmal&&s.kurz?s.kurz:s.voll;const kl=s.klein||(schmal&&s.eng);
    s.px=Math.max(kl?11.5:12.5,(kl?.27:.33)*sc)*d;s.font=(s.klein?500:600)+' '+s.px.toFixed(2)+'px '+SCHRIFT;mctx.font=s.font;
    s.pw=Math.ceil(mctx.measureText(s.text).width)+4;s.ph=Math.ceil(s.px*1.34);s.w=s.pw/(sc*d);s.h=s.ph/(sc*d);
    const cx=s.links?s.x+s.w/2:s.x;let tr=-1,g=null;
    mo.teile.forEach((p,i)=>{const gi=lage(p,mo.ruhe);if(abstand(ecken(p,gi),[[cx,s.y],[cx+.001,s.y],[cx,s.y+.001]])<0){tr=i;g=gi}});
    s.tr=tr;let lx=cx,ly=s.y;if(g){const c=Math.cos(g.yaw),sn=Math.sin(g.yaw),dx=cx-g.x,dy=s.y-g.y;lx=dx*c+dy*sn;ly=-dx*sn+dy*c}
    s.lok=[lx-s.w/2,ly-s.h/2,lx+s.w/2,ly+s.h/2]}}
function schildBox(s,G){const q=s.lok,g=s.tr<0?{x:0,y:0,yaw:0}:G[s.tr],c=Math.cos(g.yaw),sn=Math.sin(g.yaw);
  return[[q[0],q[1]],[q[2],q[1]],[q[2],q[3]],[q[0],q[3]]].map(([x,y])=>[g.x+x*c-y*sn,g.y+x*sn+y*c])}
/* ---------- Einbau in eine Seite ----------
   Ein Zeichner für die ganze Seite. Jede Figur hat ihre eigene kleine Fläche, in die ihr Bild kopiert wird.
   Bis eine Figur zum ersten Mal lebt, zeigt die Seite ihr Standbild aus demselben Zeichner.

   Die Seite liefert je Figur:  <figure class="figur" data-figur="ablauf"><img …Standbild…></figure>
   Die Figur braucht eine feste Form (3:2), position:relative und mindestens 320 px Breite. Lebt sie, trägt sie die Klasse „lebt“.
   Das Standbild „klein“ gehört zu Figuren unter 400 px Breite, „gross“ zu allen breiteren: Darunter hat die Schrift eine Mindestgröße.
   Ohne WebGL 2, bei zu langsamer Grafik, nach Verlust der Grafikkarte und bei „weniger Bewegung“
   bleibt es beim Standbild. Der Grund steht dann in <html data-kaertchen="standbild:…">.

   Mit data-ablauf="rollen" erzählt eine Figur ihren Ablauf, während sie durchs Bild wandert (siehe unten).
   Die nächste Umgebung mit data-szene trägt dann in data-takt, in welchem Drittel der Ablauf steht. */
/* Unter dieser Breite passt die Schrift nicht mehr sicher auf ihre Kärtchen: Die Figur bleibt dann ein Standbild. */
const MINDESTBREITE=320,FL=44,figuren=[],prog6=new Float32Array(6),acv=document.createElement('canvas'),actx=acv.getContext('2d'),abstaende=[];
let gl=null,glcv=null,U=null,quad=null,maxRB=4096,raf=0,last=0,first=true,aus=false,glDa=false,gewacht=false;
function cd(S,i,target,om,dt){const d=S[i]-target,e=Math.exp(-om*dt),t=(S[i+1]+om*d)*dt;S[i]=target+(d+t)*e;S[i+1]=(S[i+1]-om*t)*e;return Math.abs(d)+Math.abs(S[i+1])*.1}
function abschalten(grund){if(aus)return;aus=true;if(raf)cancelAnimationFrame(raf);raf=0;
  for(const F of figuren){if(F.cv)F.cv.remove();F.cv=null;F.da=F.lebt=F.wach=false;F.el.classList.remove('lebt');
    if(F.rollen){delete F.szene.dataset.takt;F.takt=-1}}
  document.documentElement.dataset.kaertchen='standbild:'+grund}
/* Der Zeichner entsteht einmal, im Leerlauf, nie während des Rollens. */
function zeichner(){if(glDa)return true;if(aus)return false;
  glcv=document.createElement('canvas');glcv.width=glcv.height=2;gl=glcv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:'low-power'});
  if(!gl){abschalten('kein-webgl');return false}
  const VS=`#version 300 es
precision highp float;
layout(location=0) in vec2 a_uv;
layout(location=1) in vec4 a_v01;
layout(location=2) in vec4 a_v23;
layout(location=3) in vec4 a_A;
layout(location=4) in vec4 a_tilt;
layout(location=5) in vec4 a_col;
layout(location=6) in vec4 a_mat;
layout(location=7) in vec4 a_pat;
layout(location=8) in vec4 a_col2;
layout(location=9) in vec4 a_B;
layout(location=10) in vec4 a_win;
layout(location=11) in vec4 a_via;
uniform vec3 u_v;
uniform vec2 u_p0,u_p1,u_p2;
uniform float u_pres,u_size;
uniform vec3 u_L;
uniform float u_prog[6];
uniform float u_dec;
out vec4 v_lu;
#define v_l v_lu.xy
#define v_uv v_lu.zw
flat out vec3 v_e0,v_e1,v_e2,v_e3,v_N,v_X;
flat out vec4 v_col,v_mat,v_pat,v_col2,v_sh,v_q01,v_q23;
const float SIG=1.6,KT=.2,KS=.25,LIFT=.05;
vec3 edge(vec2 a,vec2 b){vec2 d=b-a;float l=length(d);if(l<1e-5)return vec3(0.,0.,-1e3);vec2 n=vec2(d.y,-d.x)/l;return vec3(n,-dot(n,a));}
void main(){
  vec2 p0=a_v01.xy,p1=a_v01.zw,p2=a_v23.xy,p3=a_v23.zw;
  v_e0=edge(p0,p1);v_e1=edge(p1,p2);v_e2=edge(p2,p3);v_e3=edge(p3,p0);v_q01=a_v01;v_q23=a_v23;
  /* Ablauf: ein Wert je Motiv bestimmt die Lage auf der Bahn */
  float u=u_prog[int(a_via.z+.5)];
  float s=smoothstep(a_win.x,a_win.y,u),q=1.-s;
  vec2 pos=a_via.w>.5?q*q*a_A.xy+2.*s*q*a_via.xy+s*s*a_B.xy:mix(a_A.xy,a_B.xy,s);
  float yaw=mix(a_A.w,a_B.w,s),z0=mix(a_A.z,a_B.z,s)+a_win.w*sin(3.14159*s);
  float c=cos(yaw),sn=sin(yaw);vec2 X=vec2(c,sn),Y=vec2(-sn,c);
  float iw=a_tilt.z;
  vec2 P=mix(mix(u_p0,u_p1,clamp(iw*2.,0.,1.)),u_p2,clamp(iw*2.-1.,0.,1.));
  vec2 d=P-pos;float w=exp(-dot(d,d)/(2.*SIG*SIG))*u_pres*(1.-step(2.5,a_tilt.w));
  /* Ausweichen, weich begrenzt auf den Spielraum: der Betrag bleibt immer darunter */
  vec2 sh=-d*(w*KS);float ls=a_win.z;sh*=ls/(ls+length(sh)+1e-5);
  pos+=sh;
  vec2 tl=a_tilt.xy+d*(w*KT);
  float z=z0+w*LIFT;
  vec3 N=normalize(vec3(tl,1.));
  vec2 mn=min(min(p0,p1),min(p2,p3)),mx=max(max(p0,p1),max(p2,p3));
  v_col=a_col;v_mat=a_mat;v_pat=a_pat;v_col2=a_col2;v_N=N;
  vec2 wp;v_uv=vec2(0.);
  if(a_tilt.w>1.5){
    /* Aufdruck: liegt auf seinem Träger und macht jede seiner Bewegungen mit */
    if(u_dec<.5){v_l=vec2(0.);v_sh=vec4(2.);v_X=vec3(0.);gl_Position=vec4(2.,2.,2.,1.);return;}
    vec2 l=mix(mn,mx,a_uv);v_l=l;v_sh=vec4(2.,z,0.,0.);v_uv=vec2(mix(a_col2.x,a_col2.z,a_uv.x),mix(a_col2.w,a_col2.y,a_uv.y));
    vec3 X3=normalize(vec3(X,0.)-N*dot(vec3(X,0.),N));vec3 Y3=cross(N,X3);v_X=X3;
    vec3 r=vec3(pos,z)+X3*l.x+Y3*l.y;wp=r.xy;
  }else if(a_tilt.w>.5){
    vec2 off=-u_L.xy/max(u_L.z,.3)*z;vec2 oL=vec2(dot(off,X),dot(off,Y));
    float pad=max(.02,z*u_size)*1.5+z*2.2+.06;
    vec2 lo=min(mn,mn+oL)-pad,hi=max(mx,mx+oL)+pad;
    vec2 l=mix(lo,hi,a_uv);v_l=l;v_sh=vec4(1.,z,oL);v_X=vec3(X,0.);
    wp=pos+X*l.x+Y*l.y;
  }else{
    float m=3./u_v.z+.06;vec2 l=mix(mn-m,mx+m,a_uv);v_l=l;v_sh=vec4(0.,z,0.,0.);
    vec3 X3=normalize(vec3(X,0.)-N*dot(vec3(X,0.),N));vec3 Y3=cross(N,X3);v_X=X3;
    vec3 r=vec3(pos,z)+X3*l.x+Y3*l.y;wp=r.xy;
  }
  gl_Position=vec4(wp.x*u_v.x-1.,wp.y*u_v.y+1.,0.,1.);
}`;
  const FS=`#version 300 es
precision highp float;
in vec4 v_lu;
#define v_l v_lu.xy
#define v_uv v_lu.zw
flat in vec3 v_e0,v_e1,v_e2,v_e3,v_N,v_X;
#define v_Y cross(v_N,v_X)
flat in vec4 v_col,v_mat,v_pat,v_col2,v_sh;
uniform sampler2D u_n;
uniform sampler2D u_t;
uniform vec3 u_L,u_Lc,u_sky,u_gnd,u_back,u_v;
uniform float u_size,u_shadow,u_ao;
out vec4 o;
flat in vec4 v_q01,v_q23;
float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-9),0.,1.);vec2 d=pa-ba*h;return dot(d,d);}
float sd(vec2 q,out vec2 g){
  float a=dot(v_e0.xy,q)+v_e0.z;g=v_e0.xy;
  float b=dot(v_e1.xy,q)+v_e1.z;if(b>a){a=b;g=v_e1.xy;}
  b=dot(v_e2.xy,q)+v_e2.z;if(b>a){a=b;g=v_e2.xy;}
  b=dot(v_e3.xy,q)+v_e3.z;if(b>a){a=b;g=v_e3.xy;}
  if(a<=0.)return a;
  /* außen der echte Abstand zur nächsten Kante, damit Schatten an spitzen Ecken nicht ausfransen */
  float m=min(min(seg(q,v_q01.xy,v_q01.zw),seg(q,v_q01.zw,v_q23.xy)),min(seg(q,v_q23.xy,v_q23.zw),seg(q,v_q23.zw,v_q01.xy)));
  return sqrt(m);
}
float mulde(vec2 q,float sc){return smoothstep(.28,.72,texture(u_n,q*sc*.01).a);}
void main(){
  vec2 g;vec2 l=v_l;
  if(v_sh.x>1.5){
    /* Aufdruck: Farbe liegt auf dem Kärtchen und nimmt dessen Licht an */
    float da=textureLod(u_t,v_uv,0.).a*v_mat.x;if(da<.004)discard;
    vec3 dc=v_col.rgb*(mix(u_gnd,u_sky,v_N.z*.5+.5)+u_Lc*max(dot(v_N,u_L),0.)*.62);
    dc=pow(clamp(dc,0.,1.),vec3(.4545));o=vec4(dc*da,da);return;
  }
  if(v_sh.x>.5){
    /* Schatten: Halbschatten wächst mit der Höhe und der Größe der Lichtquelle */
    float h=v_sh.y,pen=max(.02,h*u_size);
    float k=smoothstep(pen,-pen,sd(l-v_sh.zw,g))*u_shadow;
    float a0=smoothstep(h*1.5+.04,-.03,sd(l,g))*u_ao;
    o=vec4(0.,0.,0.,(1.-(1.-k)*(1.-a0))*(1.-v_mat.z*.7));return;
  }
  float pat=v_pat.x,sc=v_pat.y,em=v_pat.z,ew=v_pat.w,b=v_mat.w;
  float d=sd(l,g);
  vec4 nz=texture(u_n,l*sc*.1);
  if(em>1.5&&em<2.5)d+=(texture(u_n,l*.9).a-.5)*.09+(nz.r-.5)*.025;
  float aa=1.2/u_v.z,cov=smoothstep(aa,-aa,d);
  if(cov<.003)discard;
  vec2 bn=vec2(0.);float am=1.;
  float r=v_col.a,metal=v_mat.y,gloss=v_mat.x;vec3 base=v_col.rgb;
  if(pat<.5){am+=(nz.a-.5)*.04;}
  else if(pat<1.5){bn=(nz.rg-.5)*b;am+=(nz.a-.5)*.07;}
  else if(pat<2.5){bn=(nz.rg-.5)*b*.6;bn.y+=cos(l.y*sc*6.)*b*.5;am+=(nz.a-.5)*.08-.05*smoothstep(.96,1.,cos(l.x*9.));}
  else if(pat<3.5){bn=(nz.rg-.5)*b;am+=(nz.b-.3)*.24+(nz.a-.5)*.1;}
  else if(pat<4.5){float ph=l.x*sc;bn.x=cos(ph)*b;am+=sin(ph)*.05+(nz.b-.3)*.1;}
  else if(pat<5.5){float u=l.x*sc,v=l.y*sc;bn=vec2(cos(u)*abs(sin(v)),cos(v)*abs(sin(u)))*b;am+=sin(u)*sin(v)*.06;}
  else if(pat<6.5){float st=texture(u_n,vec2(l.x*.35,l.y*sc*.4)).r;bn.y=(st-.5)*b;am+=(st-.5)*.07;}
  else if(pat<7.5){float sp=texture(u_n,l*sc*.05).r;am+=-.22*step(.8,sp)+.12*step(.86,nz.g)+(nz.a-.5)*.12;bn=(nz.rg-.5)*b;}
  else if(pat<8.5){float st=texture(u_n,vec2((l.x+l.y)*.5,(l.x-l.y)*sc*.25)).g;bn=vec2(.7,-.7)*(st-.5)*b;am+=(st-.5)*.12;}
  else if(pat<9.5){float h0=mulde(l,sc);bn=vec2(h0-mulde(l+vec2(.03,0.),sc),h0-mulde(l+vec2(0.,.03),sc))*b*3.;am+=(h0-.5)*.07;}
  else if(pat<10.5){float pt=smoothstep(.54,.68,texture(u_n,l*.8).a+(nz.r-.5)*.18)*.85;base=mix(base,v_col2.rgb,pt);metal*=1.-pt;r=mix(r,.95,pt);bn=(nz.rg-.5)*b;am+=(nz.a-.5)*.14;}
  else{vec2 q=fract(l*1.7+.13)-.5;float seam=smoothstep(.46,.5,max(abs(q.x),abs(q.y)));float h0=texture(u_n,l*.9).a;bn=vec2(h0-texture(u_n,l*.9+vec2(.027,0.)).a,h0-texture(u_n,l*.9+vec2(0.,.027)).a)*b*5.+(nz.rg-.5)*b*.06;am+=-.12*seam+(nz.a-.5)*.1;}
  vec3 N=normalize(v_N+v_X*bn.x+v_Y*bn.y);
  /* Der Blick wandert leicht über das Kärtchen, damit Spiegelungen als weiches Band laufen */
  vec3 L=u_L;vec3 V=normalize(vec3(-(v_X.xy*l.x+v_Y.xy*l.y)*.16,1.));
  float NL=dot(N,L),NV=max(dot(N,V),.001);
  /* raues Streulicht nach Oren und Nayar, Kurzform */
  float sg=r*r,A=1.-.5*sg/(sg+.33),B=.45*sg/(sg+.09);
  float s=dot(L,V)-NL*NV,t=s>0.?max(NL,NV):1.;
  float dif=max(NL,0.)*(A+B*s/t);
  vec3 alb=base*am;
  vec3 amb=mix(u_gnd,u_sky,N.z*.5+.5);
  vec3 col=alb*(1.-metal)*(amb+u_Lc*dif);
  /* Glanzlicht der Lichtquelle */
  vec3 H=normalize(L+V);float NH=max(dot(N,H),0.),LH=max(dot(L,H),0.);
  float al=clamp(r*r+u_size*.3,.05,1.),a2=al*al,dd=NH*NH*(a2-1.)+1.;
  vec3 F0=mix(vec3(.04*gloss),alb,metal);
  vec3 F=F0+(1.-F0)*pow(1.-LH,5.);
  col+=u_Lc*F*min(2.2,a2/(3.14159*dd*dd)*.25/max(.1,LH*LH))*max(NL,0.);
  /* gespiegelte Umgebung: Himmel, Boden und die Lichtquelle als große weiche Fläche */
  vec3 R=reflect(-V,N);float rl=dot(R,L),box=smoothstep(.6,.98,rl),boxG=smoothstep(.84,.985,rl);
  col+=alb*metal*(amb+u_Lc*(.25+box*.6*(1.-r*.6)));
  col+=(u_Lc*boxG*.4+amb*.05)*gloss*(1.-r)*(1.-metal);
  /* blankes Metall zeigt zusätzlich helle und dunkle Streifen des Raums */
  float pol=metal*clamp(1.-r/.22,0.,1.);
  col+=alb*pol*(sin(dot(R.xy,vec2(9.,5.))+1.)*.5+.05)*.5*(amb+u_Lc*.4);
  /* Kanten */
  float inside=-d;
  vec2 Ll=vec2(dot(u_L.xy,v_X.xy),dot(u_L.xy,v_Y.xy));
  if(em>.5&&em<1.5){float rim=smoothstep(ew,ew*.35,inside),f=dot(g,normalize(Ll+vec2(1e-4)));col=mix(col,v_col2.rgb*(amb+u_Lc*(.42+.5*f)),rim*.9);}
  else if(em>1.5&&em<2.5){col=mix(col,col*1.1+.02,smoothstep(.07,0.,inside));}
  else if(em>2.5){col=mix(col,v_col2.rgb*(amb+u_Lc*(.3+box*.5)),smoothstep(.05,0.,inside+(nz.a-.5)*.03)*.8);}
  else{col*=1.+.09*smoothstep(2.5*aa,0.,inside);}
  /* Durchlicht */
  float tr=v_mat.z,alpha=1.-tr*.6;
  col+=alb*tr*u_back*1.2;
  col=pow(clamp(col,0.,1.),vec3(.4545));
  o=vec4(col*alpha*cov,alpha*cov);
}`;
  let prog;
  try{const sh=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s};
    prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog))}
  catch(e){abschalten('shader');return false}
  gl.useProgram(prog);
  U={};for(const n of['u_v','u_p0','u_p1','u_p2','u_pres','u_size','u_L','u_Lc','u_sky','u_gnd','u_back','u_shadow','u_ao','u_n','u_prog','u_t','u_dec'])U[n]=gl.getUniformLocation(prog,n);
  gl.uniform3fv(U.u_L,LICHT.L);gl.uniform3fv(U.u_Lc,LICHT.Lc);gl.uniform3fv(U.u_sky,LICHT.sky);gl.uniform3fv(U.u_gnd,LICHT.gnd);gl.uniform3fv(U.u_back,LICHT.back);
  gl.uniform1f(U.u_size,LICHT.size);gl.uniform1f(U.u_shadow,LICHT.sh);gl.uniform1f(U.u_ao,LICHT.ao);
  {const N=128,px=new Uint8Array(N*N*4);let sd=987654321;
   const rnd=()=>{sd=sd+0x6D2B79F5|0;let t=Math.imul(sd^sd>>>15,1|sd);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
   const lat=n=>{const a=new Float32Array(n*n);for(let i=0;i<a.length;i++)a[i]=rnd();return a},l8=lat(8),l16=lat(16),fib=new Float32Array(N*N);
   const val=(a,n,x,y)=>{const fx=x*n/N,fy=y*n/N,x0=Math.floor(fx),y0=Math.floor(fy);let tx=fx-x0,ty=fy-y0;tx=tx*tx*(3-2*tx);ty=ty*ty*(3-2*ty);
     const q=(i,j)=>a[((j%n+n)%n)*n+((i%n+n)%n)];return(q(x0,y0)*(1-tx)+q(x0+1,y0)*tx)*(1-ty)+(q(x0,y0+1)*(1-tx)+q(x0+1,y0+1)*tx)*ty};
   for(let k=0;k<300;k++){let x=rnd()*N,y=rnd()*N;const a=rnd()*6.283,len=6+rnd()*22,w=.25+rnd()*.5;for(let q=0;q<len*2;q++){const i=((Math.floor(y)%N+N)%N)*N+((Math.floor(x)%N+N)%N);fib[i]=Math.min(1,fib[i]+w);x+=Math.cos(a)*.5;y+=Math.sin(a)*.5}}
   for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=(y*N+x)*4;let f=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)f+=fib[((y+dy+N)%N)*N+((x+dx+N)%N)]*(dx||dy?.09:.28);
     px[i]=rnd()*255;px[i+1]=rnd()*255;px[i+2]=Math.min(255,f*255);px[i+3]=(val(l8,8,x,y)*.65+val(l16,16,x,y)*.35)*255}
   const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.generateMipmap(gl.TEXTURE_2D);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.uniform1i(U.u_n,0)}
  gl.uniform1i(U.u_t,1);gl.uniform1f(U.u_dec,1);
  quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);gl.enable(gl.SCISSOR_TEST);
  maxRB=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)||4096;
  glcv.addEventListener('webglcontextlost',e=>{e.preventDefault();abschalten('grafik-verloren')});
  glDa=true;return true}
/* Schrift der Figur auf ihren eigenen kleinen Bogen */
function bogen(F){const AW=1024;let x=1,y=1,rh=0;
  for(const s of F.mo.sch){if(x+s.pw+1>AW){x=1;y+=rh+1;rh=0}s.ax=x;s.ay=y;x+=s.pw+1;rh=Math.max(rh,s.ph)}
  const AH=Math.max(64,Math.pow(2,Math.ceil(Math.log2(y+rh+1))));acv.width=AW;acv.height=AH;actx.clearRect(0,0,AW,AH);actx.fillStyle='#fff';actx.textBaseline='alphabetic';
  for(const s of F.mo.sch){actx.font=s.font;actx.fillText(s.text,s.ax+2,s.ay+s.px);s.uv=[s.ax/AW,s.ay/AH,(s.ax+s.pw)/AW,(s.ay+s.ph)/AH]}
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,F.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,acv)}
/* Reihenfolge: Aufdrucke auf dem Tisch, dann je Ebene erst alle Schatten, dann jedes Kärtchen mit seinen Aufdrucken */
function ordnen(mo){const R=[];for(const s of mo.sch)if(s.tr<0)R.push([null,3,s]);
  let i=0;while(i<mo.teile.length){let j=i;while(j<mo.teile.length&&mo.teile[j].L===mo.teile[i].L)j++;
    for(let k=i;k<j;k++)R.push([mo.teile[k],1,null]);
    for(let k=i;k<j;k++){R.push([mo.teile[k],0,null]);for(const s of mo.sch)if(s.tr===k)R.push([mo.teile[k],2,s])}i=j}return R}
function anlegen(F){if(F.el.getBoundingClientRect().width<MINDESTBREITE)return false;
  F.vao=gl.createVertexArray();gl.bindVertexArray(F.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  F.inst=new Float32Array((F.mo.teile.length*2+F.mo.sch.length)*FL);
  F.ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,F.ib);gl.bufferData(gl.ARRAY_BUFFER,F.inst.byteLength,gl.DYNAMIC_DRAW);
  for(let a=1;a<=11;a++){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,FL*4,(a-1)*16);gl.vertexAttribDivisor(a,1)}
  F.tex=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,F.tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  F.cv=document.createElement('canvas');F.cv.className='kaertchen-flaeche';F.cv.setAttribute('aria-hidden','true');F.cx=F.cv.getContext('2d');
  F.el.appendChild(F.cv);F.da=true;return layout(F)}
function layout(F){const r=F.el.getBoundingClientRect();if(r.width<MINDESTBREITE||r.height<2)return false;
  const W=r.width,H=r.height,dpr=Math.min(2,window.devicePixelRatio||1,maxRB/W,maxRB/H),w=Math.round(W*dpr),h=Math.round(H*dpr),scale=W/12,mo=F.mo;
  F.W=W;F.H=H;F.dpr=dpr;F.w=w;F.h=h;F.scale=scale;
  if(F.cv.width!==w||F.cv.height!==h){F.cv.width=w;F.cv.height=h}
  if(glcv.width<w||glcv.height<h){glcv.width=Math.max(glcv.width,w);glcv.height=Math.max(glcv.height,h)}
  schildMessen(mo,scale,dpr);bogen(F);
  const reihe=ordnen(mo),ox=6,oy=-H/2/scale,a=F.inst,kx=p=>((p.i*37)%7-3)*.008,ky=p=>((p.i*53)%7-3)*.008;let o=0;F.COUNT=reihe.length;
  for(const[p,art,s]of reihe){
    if(p){a[o+8]=ox+p.a[0];a[o+9]=oy+p.a[1];a[o+10]=p.z;a[o+11]=p.a[2]*RAD;a[o+12]=kx(p);a[o+13]=ky(p);a[o+14]=p.tr;
      a[o+32]=ox+p.b[0];a[o+33]=oy+p.b[1];a[o+34]=p.z;a[o+35]=p.b[2]*RAD;a[o+36]=p.win[0];a[o+37]=p.win[1];a[o+38]=p.sp;a[o+39]=p.arc;
      a[o+40]=p.via?ox+p.via[0]:0;a[o+41]=p.via?oy+p.via[1]:0;a[o+42]=0;a[o+43]=p.via?1:0}
    else{a[o+8]=ox;a[o+9]=oy;a[o+10]=0;a[o+11]=0;a[o+12]=0;a[o+13]=0;a[o+14]=0;a[o+32]=ox;a[o+33]=oy;a[o+34]=0;a[o+35]=0;a[o+36]=0;a[o+37]=1;a[o+38]=0;a[o+39]=0;a[o+40]=0;a[o+41]=0;a[o+42]=0;a[o+43]=0}
    a[o+15]=art;
    if(art>=2){const ink=lin(s.hell?'#f1eee6':'#25282a'),L=s.lok.slice(),pxu=scale*dpr,g=p?lage(p,mo.ruhe):{x:0,y:0,yaw:0};
      /* in Ruhe auf ganze Bildpunkte legen, damit die Schrift scharf steht */
      if(Math.abs(g.yaw)<1e-6){const fx=(ox+g.x+L[0])*pxu,fy=(oy+g.y+L[1])*pxu,dx=(Math.round(fx)-fx)/pxu,dy=(Math.round(fy)-fy)/pxu;L[0]+=dx;L[2]+=dx;L[1]+=dy;L[3]+=dy}
      a.set([L[0],L[1],L[2],L[1],L[2],L[3],L[0],L[3]],o);
      a[o+16]=ink[0];a[o+17]=ink[1];a[o+18]=ink[2];a[o+19]=1;a[o+20]=s.matt?.84:.96;a[o+21]=0;a[o+22]=0;a[o+23]=0;a[o+24]=0;a[o+25]=0;a[o+26]=0;a[o+27]=0;
      a[o+28]=s.uv[0];a[o+29]=s.uv[1];a[o+30]=s.uv[2];a[o+31]=s.uv[3];o+=FL;continue}
    const m=MAT[p.m],c=lin(p.ton?tone(m.col,p.ton):m.col),k=m.kern?lin(m.kern):[0,0,0];
    const v=p.v.length===6?[...p.v,p.v[4],p.v[5]]:p.v;a.set(v,o);
    a[o+16]=c[0];a[o+17]=c[1];a[o+18]=c[2];a[o+19]=m.r;
    a[o+20]=m.g;a[o+21]=m.m;a[o+22]=m.d;a[o+23]=m.b;
    a[o+24]=m.pat;a[o+25]=m.sc;a[o+26]=m.k;a[o+27]=m.kw;
    a[o+28]=k[0];a[o+29]=k[1];a[o+30]=k[2];a[o+31]=0;o+=FL}
  gl.bindBuffer(gl.ARRAY_BUFFER,F.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,a);return true}
/* Ein Bild der Figur: malen, dann in ihre eigene Fläche kopieren. Das Standbild weicht im selben Augenblick. */
function malen(F){const P=F.P;gl.bindVertexArray(F.vao);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,F.tex);
  prog6[0]=F.PG[0];gl.uniform1fv(U.u_prog,prog6);
  gl.uniform2f(U.u_p0,P[0],P[2]);gl.uniform2f(U.u_p1,P[4],P[6]);gl.uniform2f(U.u_p2,P[8],P[10]);gl.uniform1f(U.u_pres,F.PR[0]);
  gl.uniform3f(U.u_v,2*F.scale/F.W,2*F.scale/F.H,F.scale*F.dpr);
  gl.viewport(0,0,F.w,F.h);gl.scissor(0,0,F.w,F.h);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,F.COUNT)}
function zeichne(F){malen(F);F.cx.globalCompositeOperation='copy';F.cx.drawImage(glcv,0,glcv.height-F.h,F.w,F.h,0,0,F.w,F.h);
  if(!F.lebt){F.lebt=true;F.el.classList.add('lebt')}}
function advance(F,dt){const P=F.P;
  return cd(P,0,F.rawX,18,dt)+cd(P,2,F.rawY,18,dt)+cd(P,4,P[0],10,dt)+cd(P,6,P[2],10,dt)+cd(P,8,P[4],6,dt)+cd(P,10,P[6],6,dt)
    +cd(F.PR,0,F.inside?1:0,7,dt)+cd(F.PG,0,F.ziel,F.rollen?5:3.4,dt)}
/* Takt: läuft nur, solange irgendeine Figur noch nicht angekommen ist.
   Er beobachtet dabei den Abstand zwischen zwei Bildern. Der Wächter unten misst nur das Zeichnen; was die Kopie in
   die Fläche und der Rest der Seite kosten, zeigt erst dieser Abstand. Liegt er dauerhaft über 40 ms, bleibt es beim Standbild. */
function tick(now){raf=0;if(aus)return;let dt=first?1/60:(now-last)/1000;
  if(!first){abstaende.push(dt);if(abstaende.length>24)abstaende.shift();
    if(abstaende.length===24&&[...abstaende].sort((a,b)=>a-b)[12]>.04){abschalten('ruckelt');return}}
  first=false;last=now;if(!(dt>0))dt=1/60;if(dt>.1)dt=.1;let wach=false;
  for(const F of figuren){if(!F.wach)continue;if(F.neu){F.neu=false;if(!layout(F)){F.wach=false;continue}}
    const m=advance(F,dt);zeichne(F);if(F.rollen)takt(F);if(m>4e-4)wach=true;else F.wach=false}
  if(wach)raf=requestAnimationFrame(tick)}
function wecken(F){if(aus||!glDa)return;if(!F.da&&!anlegen(F))return;
  if(!gewacht){gewacht=true;setTimeout(()=>waechter(F),700)}
  F.wach=true;if(!raf){first=true;raf=requestAnimationFrame(tick)}}
function zeiger(F,e){if(aus||!glDa||reduced.matches)return;const r=F.el.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top,sc=r.width/12;
  F.rawX=px/sc;F.rawY=-py/sc;
  if(!F.inside&&F.PR[0]<.02){const P=F.P;for(const i of[0,4,8]){P[i]=F.rawX;P[i+1]=0;P[i+2]=F.rawY;P[i+3]=0}}
  F.inside=true;F.auftakt=2;
  /* Rollt die Seite den Ablauf, lässt der Zeiger nur das Papier reagieren. Den Ablauf verstellt er nicht. */
  if(!F.rollen)F.ziel=F.mo.modus==='naehe'?1:clamp((px/r.width-.14)/.72,0,1);else if(F.mo.modus==='naehe')F.ziel=1;
  wecken(F)}
function fort(F){if(!F.inside)return;F.inside=false;F.ziel=F.rollen?fortschritt(F):F.mo.ruhe;wecken(F)}
/* ---------- Ablauf beim Rollen ----------
   Der Ablauf beginnt, sobald die Figur ganz zu sehen ist: Wer nur ihren oberen Rand sieht, soll den Anfang nicht
   verpassen. Danach braucht er gut ein Drittel der Bildhöhe. Wer rollt, bestimmt das Tempo. Steht die Seite,
   steht die Figur, und es wird nichts gerechnet. */
const TAKTE=[.3,.68];
function strecke(F){const r=F.el.getBoundingClientRect(),vh=innerHeight,c=r.top+r.height/2,
    start=clamp(vh-r.height/2-24,vh*.58,vh*.86),weg=clamp(vh*.38,280,460),
    /* Am Seitenende kommt eine Figur vielleicht nicht so weit nach oben. Dann endet ihr Ablauf dort, wo sie ankommt. */
    unten=c+scrollY-Math.max(0,document.documentElement.scrollHeight-vh),ende=Math.max(start-weg,Math.min(unten+vh*.03,start-140));
  return{c,start,ende}}
function fortschritt(F){const s=strecke(F);return clamp((s.start-s.c)/(s.start-s.ende),0,1)}
function takt(F){const k=F.PG[0]<TAKTE[0]?0:F.PG[0]<TAKTE[1]?1:2;if(k!==F.takt){F.takt=k;F.szene.dataset.takt=k}}
let rollBild=0;
function rollen(){rollBild=0;if(aus||!glDa)return;
  for(const F of figuren){if(!F.rollen||!F.nah)continue;if(!F.da&&!anlegen(F))continue;
    if(!F.inside||F.mo.modus!=='naehe')F.ziel=fortschritt(F);
    if(F.lebt){if(Math.abs(F.ziel-F.PG[0])>1e-3)wecken(F);continue}
    /* Zum ersten Mal lebendig: Ist die Figur schon zu sehen, läuft sie ruhig vom Standbild zu ihrem Stand.
       Ist sie noch nicht zu sehen, steht sie gleich richtig. So springt nichts. */
    const r=F.el.getBoundingClientRect();
    if(r.top<innerHeight&&r.bottom>0){takt(F);wecken(F)}else{F.PG[0]=F.ziel;F.PG[1]=0;takt(F);zeichne(F)}}}
const rollenBald=()=>{if(!rollBild)rollBild=requestAnimationFrame(rollen)};
const sicht=new IntersectionObserver(es=>{for(const e of es)e.target.__kaertchen.nah=e.isIntersecting;rollenBald()},{rootMargin:'320px 0px 320px 0px'});
/* Wächter: rechnet das Gerät die Grafik zu langsam (meist ohne Grafikkarte), bleibt die ganze Seite beim Standbild */
function waechter(F){if(aus||!F.da)return;const px=new Uint8Array(4),sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);malen(F);sync();
  /* Gemessen wird nur das Malen. Zusammen mit der Kopie erzwingt das Auslesen einen Umweg, den es im Betrieb nicht gibt
     (gemessen: 10 ms statt 0,1 ms). Was die Kopie kostet, zeigt der Bildabstand im Takt. */
  /* Eine ruhende Grafikkarte ist beim ersten Bild langsam (gemessen 3,7 ms, eingeschwungen 0,4 ms). Deshalb zählt
     der beste von bis zu vier Durchgängen. Ohne Grafikkarte dauert schon der erste über 150 ms, dann ist Schluss. */
  let ms=1e9;const anfang=performance.now();
  for(let r=0;r<4&&ms>12&&performance.now()-anfang<150;r++){const t0=performance.now();malen(F);malen(F);sync();ms=Math.min(ms,(performance.now()-t0)/2)}
  
  if(ms>12)abschalten('zu-langsam');else zeichne(F)}
/* Auftakt: Eine Figur, die von unten ins Bild kommt, setzt sich einmal zusammen.
   Vorbereitet wird sie, solange sie noch nicht zu sehen ist. So springt nichts. */
const nah=new IntersectionObserver(es=>{for(const e of es){const F=e.target.__kaertchen;
    if(!e.isIntersecting||F.auftakt||!glDa||aus||reduced.matches||F.mo.ruhe<=0)continue;
    const r=e.boundingClientRect;if(r.top<innerHeight&&r.bottom>0){F.auftakt=2;continue}
    if(!F.da&&!anlegen(F))continue;F.auftakt=1;F.PG[0]=0;F.PG[1]=0;zeichne(F)}},{rootMargin:'320px 0px 320px 0px'});
const drin=new IntersectionObserver(es=>{for(const e of es){const F=e.target.__kaertchen;
    if(e.isIntersecting&&F.auftakt===1){F.auftakt=2;if(!F.inside)F.ziel=F.mo.ruhe;wecken(F)}}},{threshold:.4});
function einsetzen(el){if(el.__kaertchen)return el.__kaertchen;const mo=MOTIVE.find(m=>m.id===el.dataset.figur);if(!mo)return null;
  const F={el,mo,P:new Float64Array(12),PR:new Float64Array(2),PG:new Float64Array([mo.ruhe,0]),ziel:mo.ruhe,rawX:0,rawY:0,
    inside:false,wach:false,da:false,lebt:false,neu:false,auftakt:0,COUNT:0,cv:null,
    rollen:el.dataset.ablauf==='rollen',nah:false,takt:-1,szene:el.closest('[data-szene]')||el};
  el.__kaertchen=F;figuren.push(F);
  el.addEventListener('pointermove',e=>zeiger(F,e),{passive:true});el.addEventListener('pointerdown',e=>zeiger(F,e),{passive:true});
  el.addEventListener('pointerleave',()=>fort(F),{passive:true});el.addEventListener('pointercancel',()=>fort(F),{passive:true});
  new ResizeObserver(()=>{if(F.da&&!aus){F.neu=true;wecken(F)}}).observe(el);
  if(F.rollen)sicht.observe(el);else{nah.observe(el);drin.observe(el)}return F}
/* Start: erst die Schrift der Seite, dann im Leerlauf den Zeichner. Bis dahin stehen die Standbilder. */
function los(){const els=[...document.querySelectorAll('[data-figur]')];if(!els.length)return;
  SCHRIFT=getComputedStyle(els[0]).fontFamily||SCHRIFT;
  const weiter=()=>{els.forEach(einsetzen);if(reduced.matches){document.documentElement.dataset.kaertchen='standbild:weniger-bewegung';return}
    if(figuren.some(F=>F.rollen)){addEventListener('scroll',rollenBald,{passive:true});addEventListener('resize',rollenBald,{passive:true})}
    (window.requestIdleCallback||(f=>setTimeout(f,120)))(()=>{if(zeichner()){document.documentElement.dataset.kaertchen='lebt';rollenBald()}},{timeout:2500})};
  if(document.fonts&&document.fonts.load)document.fonts.load('600 16px '+SCHRIFT).then(()=>document.fonts.load('500 16px '+SCHRIFT)).then(weiter,weiter);else weiter()}
window.Kaertchen={einsetzen,stand:()=>({aus,figuren:figuren.length,lebend:figuren.filter(F=>F.lebt).length})};
los();

})();
