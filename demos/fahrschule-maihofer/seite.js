const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const icon=(id,cls='')=>'<svg aria-hidden="true" class="'+cls+'"><use href="#'+id+'"/></svg>';
const menu=open=>{
  $('#toggle').setAttribute('aria-expanded',open);
  $('#toggle').setAttribute('aria-label',open?'Menü schließen':'Menü öffnen');
  $('#toggle').innerHTML=icon(open?'plus':'bars',open?'x':'');
  $('#menu').classList.toggle('open',open);
};
$('#toggle').onclick=()=>menu(!$('#menu').classList.contains('open'));
document.addEventListener('click',e=>{if(!e.composedPath().includes($('#toggle'))&&$('#menu').classList.contains('open'))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#menu').classList.contains('open')){menu(false);$('#toggle').focus()}});
const slides=$$('.land img');
let current=0,touch;
function change(delta){
  current=(current+delta+slides.length)%slides.length;
  slides.forEach((s,i)=>s.setAttribute('aria-hidden',i!==current));
  $('#count').textContent='0'+(current+1);
  $('.progress').style.setProperty('--pos',(100*current)+'%');
  $('#model span').textContent=slides[current].dataset.name;
}
$('.next').onclick=()=>change(1);
$('.prev').onclick=()=>change(-1);
$('.hero').addEventListener('keydown',e=>{if(['ArrowRight','ArrowLeft'].includes(e.key))change(e.key==='ArrowRight'?1:-1)});
$('.hero').addEventListener('touchstart',e=>touch=e.touches[0],{passive:true});
$('.hero').addEventListener('touchend',e=>{
  if(!touch)return;
  const dx=touch.clientX-e.changedTouches[0].clientX;
  if(Math.abs(dx)>Math.max(45,Math.abs(touch.clientY-e.changedTouches[0].clientY)*1.5))change(dx>0?1:-1);
  touch=null;
},{passive:true});
const dialog=$('dialog');
function show(title,html){
  $('#modalTitle').textContent=title;
  $('#detail').innerHTML=html;
  dialog.showModal();
}
$('.close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
const team=[
  ['Adrian','adrian_portrait.jpg',15,'Adrian spielt in seiner Freizeit Volleyball und fährt Motorrad.'],
  ['Oliver','oli_portrait_3133.jpg',35,'Oliver ist Fan des VfB Stuttgart. Außerdem segelt er und fährt Motorrad.'],
  ['Gülnur','guelnur_portrait3133.jpg',25,'Gülnur liest und kocht gerne.'],
  ['Jürgen','juergen_portrait3133.jpg',45,'Jürgen ist auch in seiner Freizeit gern unterwegs, auf dem Motorrad oder beim Segeln.']
];
team.forEach(([name,src,years,about],i)=>{
  const button=document.createElement('button');
  const role=i===2?'Fahrlehrerin':'Fahrlehrer';
  const picture='<img class="sharp" src="img/'+src+'" alt="'+name+'">';
  button.className='person';
  button.innerHTML='<span class="portrait">'+picture+'</span><span class="caption"><b>'+name+'</b><small>'+role+'</small><span class="round">'+icon('plus')+'</span></span>';
  button.setAttribute('aria-label','Über '+name);
  button.onclick=()=>show(name,'<div class="profile">'+picture+'<div><b>Seit über '+years+' Jahren '+role+'</b><p>'+about+'</p></div></div>');
  $('.people').append(button);
});
$('#all').onclick=()=>show('Das Maihofer-Team','<img class="sharp group" src="img/maihofer_lehrerteamNeu.jpg" alt="Jürgen, Gülnur, Oliver und Adrian">');
const cars=[
  ['Audi Q2','Audi_Q2.jpg','S line quattro · S tronic','150 PS'],
  ['Audi A3 Sportback','Audi_A33.jpg','Schaltung oder Automatik','150 PS']
],bikes=[
  ['KTM 790 Duke','ktm790.png','Motorrad','A'],
  ['KTM 390 Duke','ktm390d.jpg','Motorrad','A2'],
  ['Honda Rebel 500','hondarebel111.jpg','Motorrad','A2'],
  ['KTM 125 Duke','ktm-125-duke-orange-42.gif','Leichtkraftrad','A1'],
  ['Peugeot Speedfight 2 RCup','peugeot125500586493055c.jpg','Roller','AM']
];
function garage(two){
  $$('.switch button').forEach((b,i)=>b.setAttribute('aria-pressed',Boolean(i)===two));
  $('.garage').classList.toggle('bikes',two);
  $('.garage').replaceChildren();
  (two?bikes:cars).forEach(([name,src,type,tag])=>{
    const button=document.createElement('button');
    const pic='<img class="sharp" src="img/'+src+'" alt="'+name+'">';
    button.innerHTML='<span class="vehicle">'+pic+'<span class="round">'+icon('plus')+'</span></span><b>'+name+'</b><small>'+type+' · '+tag+'</small>';
    button.setAttribute('aria-label',name+' vergrößern');
    button.onclick=()=>show(name,pic+'<p>'+type+' · '+tag+'</p>');
    $('.garage').append(button);
  });
  $('#extra').textContent=two?'Für A1 und B196 gibt es außerdem den Peugeot Belville 125.':'Für B, B96, B197 und BE lernst du im Audi.';
}
garage(false);
$$('.switch button').forEach((btn,i)=>btn.onclick=()=>garage(Boolean(i)));
$('#model').onclick=()=>garage(current===2);
const locations=[
  ['Oststadt','Seestraße 10','89522 Heidenheim','Mo 18:30 Uhr'],
  ['Mittelrain','Grünewaldplatz 20','89520 Heidenheim','Di 19:00 Uhr','Motorrad ab 18:00 Uhr'],
  ['Mergelstetten','Schmittenplatz 1 A','89522 Heidenheim','Mi 19:00 Uhr'],
  ['Steinheim','Gartenstraße 10','89555 Steinheim am Albuch','Mo 19:00 Uhr']
];
locations.forEach(([name,street,city,day,special])=>{
  const a=document.createElement('a');
  a.href='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(street+', '+city);
  a.target='_blank';a.rel='noopener';
  a.innerHTML=icon('pin')+'<span><b>'+name+'</b><small>'+street+'</small></span><span>'+day+(special?'<small>'+special+'</small>':'')+'</span>'+icon('arrow','diagonal');
  a.title='Route nach '+name+' öffnen';
  $('.branches').append(a);
});
const choices=$$('#choices button');
choices.forEach((b,i)=>{
  b.setAttribute('aria-pressed','false');
  b.onclick=()=>{
    choices.forEach(c=>c.setAttribute('aria-pressed',c===b));
    $('#answer').textContent=i===1?'Richtig! Beim Automatikauto entfällt das Kuppeln.':'Das Pedal gibt es auch im Automatikauto. Versuch es noch einmal.';
  };
});
