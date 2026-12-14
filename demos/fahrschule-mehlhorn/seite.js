const one = selector => document.querySelector(selector);
const menu = one('.menu');
const nav = one('#nav');
function showMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
}
menu.addEventListener('click', () => showMenu(!nav.classList.contains('open')));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) showMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    showMenu(false);
    menu.focus();
  }
});
const hero = one('.hero');
function switchCar() {
  const auto = hero.classList.toggle('auto');
  one('#red').setAttribute('aria-hidden', String(auto));
  one('#green').setAttribute('aria-hidden', String(!auto));
  one('#model').innerHTML = auto ? 'Audi A3 Hybrid <span>/</span> Automatik' : 'Audi Q2 <span>/</span> Schaltung';
}
hero.querySelectorAll('button').forEach(button => button.addEventListener('click', switchCar));
let origin;
hero.addEventListener('touchstart', event => { origin = event.touches[0]; }, {passive:true});
hero.addEventListener('touchend', event => {
  if (!origin) return;
  const end = event.changedTouches[0];
  const distance = Math.abs(end.clientX - origin.clientX);
  if (distance > 55 && distance > Math.abs(end.clientY - origin.clientY) * 1.6) switchCar();
  origin = null;
}, {passive:true});

const viewer = one('#viewer');
document.querySelectorAll('[data-photo]').forEach(button => {
  button.addEventListener('click', () => {
    one('#phototitle').textContent = button.closest('article').querySelector('h3').textContent + ' · Originalfoto';
    viewer.querySelector('img').src = button.dataset.photo;
    viewer.querySelector('img').alt = button.querySelector('img').alt;
    viewer.showModal();
  });
});
viewer.querySelector('button').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close();
});
const choices = one('#options').querySelectorAll('button');
choices.forEach((choice, index) => {
  choice.setAttribute('aria-pressed','false');
  choice.addEventListener('click', () => {
    choices.forEach(button => button.setAttribute('aria-pressed', String(button === choice)));
    choice.classList.toggle('correct', index === 1);
    one('#answer').textContent = index === 1
      ? 'Richtig! Im Automatikauto brauchst du nur das Gas- und das Bremspedal.'
      : 'Das Pedal gibt es auch im Automatikauto. Versuch es noch einmal.';
  });
});
