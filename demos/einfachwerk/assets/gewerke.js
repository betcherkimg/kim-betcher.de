// Reine Vorschau. Die Beispieldaten gehören nur zu diesem Seitenaufruf.
const betriebe = {
  holzbau: {
    werte: [8, 126, 4, 'Holzbedarf', '18,4 m³'],
    termine: [
      ['07:00', 'Dachstuhl richten', 'Neubau am Mühlweg', 'Lena und Tom', 'Holzlieferung prüfen', 'Sparren montieren', 'Fotos ins Bautagebuch aufnehmen'],
      ['10:30', 'Carport aufmessen', 'Doppelhaus im Birkenring', 'Nils', 'Lageplan sichten', 'Pfostenabstände aufnehmen', 'Dachüberstand abstimmen'],
      ['14:00', 'Holzfassade abnehmen', 'Kita am Stadtpark', 'Lena', 'Pläne mitnehmen', 'Anschlüsse besichtigen', 'Übergabe protokollieren']
    ]
  },
  kaeltetechnik: {
    werte: [6, 94, 3, 'Geplante Innengeräte', '12'],
    termine: [
      ['07:30', 'Multisplit-Anlage planen', 'Praxis am Markt', 'Mia und Paul', 'Raummaße erfassen', 'Standorte der Innengeräte festlegen', 'Bestell-PDF zur Freigabe vorbereiten'],
      ['11:00', 'Kühlzelle warten', 'Bäckerei am Tor', 'Jonas', 'Anlagenakte durchsehen', 'Temperaturverlauf prüfen', 'Wartungsbericht ausfüllen'],
      ['15:00', 'Klimaanlage übergeben', 'Büro im Speicher', 'Mia', 'Gerätedaten erfassen', 'Bedienung erklären', 'Wartungstermin vereinbaren']
    ]
  },
  elektro: {
    werte: [11, 148, 5, 'Geplante Stromkreise', '36'],
    termine: [
      ['07:00', 'Wohnung modernisieren', 'Altbau am Kirchplatz', 'Ali und Emma', 'Installationsplan abgleichen', 'Steckdosen einmessen', 'Leitungswege fotografieren'],
      ['10:00', 'Wallbox besichtigen', 'Tiefgarage am Park', 'Theo', 'Stellplatz zuordnen', 'Kabelweg ausmessen', 'Angebot vorbereiten'],
      ['13:30', 'Beleuchtung abnehmen', 'Werkstatt im Westhof', 'Emma', 'Leuchtenliste prüfen', 'Lichtgruppen beschriften', 'Prüfprotokoll übergeben']
    ]
  },
  heizung: {
    werte: [9, 112, 6, 'Wartungen diese Woche', '14'],
    termine: [
      ['07:30', 'Wärmepumpe einbauen', 'Reihenhaus am Hang', 'Ben und Ida', 'Lieferung abgleichen', 'Speicher aufstellen', 'Seriennummern dokumentieren'],
      ['10:30', 'Heizkörper austauschen', 'Wohnung im Gartenhof', 'Sam', 'Maße kontrollieren', 'Heizkörper montieren', 'Materialverbrauch erfassen'],
      ['14:30', 'Heizung warten', 'Gemeindehaus am See', 'Ida', 'Letzten Bericht lesen', 'Messwerte festhalten', 'Wartungsnachweis übergeben']
    ]
  },
  fensterbau: {
    werte: [7, 103, 2, 'Fenster in Fertigung', '28'],
    termine: [
      ['07:00', 'Fenster aufmessen', 'Stadthaus am Kanal', 'Lea und Max', 'Öffnungen nummerieren', 'Breite und Höhe je Fenster erfassen', 'Öffnungsrichtung abstimmen'],
      ['10:30', 'Schiebetür einbauen', 'Terrasse am Rosenweg', 'Finn und Jule', 'Elemente prüfen', 'Rahmen ausrichten', 'Lauf der Tür prüfen'],
      ['14:00', 'Fensterflügel nachstellen', 'Schulhaus am Wald', 'Max', 'Raumliste abholen', 'Beschläge einstellen', 'Abnahme dokumentieren']
    ]
  }
};

const element = id => document.getElementById(id);
const auswahl = document.querySelectorAll('[data-gewerk]');
const datum = new Date();
document.querySelector('time').textContent = datum.toLocaleDateString('de-DE', {dateStyle: 'full'});
let gewerk;

function zeigeAuftrag(index) {
  const betrieb = betriebe[gewerk];
  betrieb.auswahl = index;
  const termin = betrieb.termine[index];
  const [zeit, titel, ort, team, ...aufgaben] = termin;
  const erledigt = termin.erledigt ??= new Set(index === 0 ? [0] : []);
  element('liste').querySelectorAll('button').forEach((button, i) => {
    button.setAttribute('aria-pressed', i === index);
  });
  element('nummer').textContent = 'Auftrag ' + (betrieb.werte[0] * 100 + 21 + index) + ' · ' + zeit + ' Uhr';
  element('projekt').textContent = titel;
  element('team').textContent = ort + ' · ' + team;
  element('skizze').setAttribute('href', 'assets/skizzen.svg#' + gewerk);
  const stand = () => element('stand').textContent = erledigt.size + ' von ' + aufgaben.length + ' erledigt';
  stand();
  element('aufgaben').replaceChildren(...aufgaben.map((aufgabe, i) => {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = erledigt.has(i);
    box.onchange = () => {
      if (box.checked) erledigt.add(i);
      else erledigt.delete(i);
      stand();
    };
    label.append(box, aufgabe);
    return label;
  }));
}

function wechseln(name) {
  gewerk = name;
  auswahl.forEach(button => button.setAttribute('aria-pressed', button.dataset.gewerk === name));
  const betrieb = betriebe[name];
  ['laufend', 'stunden', 'angebote', 'material', 'menge'].forEach((id, i) => {
    element(id).textContent = betrieb.werte[i];
  });
  element('anzahl').textContent = betrieb.termine.length + ' Termine';
  element('liste').replaceChildren(...betrieb.termine.map(([zeit, titel, ort], i) => {
    const button = document.createElement('button');
    button.setAttribute('aria-controls', 'auftrag');
    button.innerHTML = '<time></time><span><b></b><small></small></span><svg aria-hidden="true"><use href="#pfeil"/></svg>';
    button.querySelector('time').textContent = zeit;
    button.querySelector('b').textContent = titel;
    button.querySelector('small').textContent = ort;
    button.onclick = () => {
      zeigeAuftrag(i);
      if (matchMedia('(max-width: 760px)').matches) element('auftrag').scrollIntoView({block: 'nearest'});
    };
    return button;
  }));
  zeigeAuftrag(betrieb.auswahl ?? 0);
}

auswahl.forEach(button => {
  button.onclick = () => {
    wechseln(button.dataset.gewerk);
    const url = new URL(location.href);
    url.searchParams.set('gewerk', gewerk);
    history.replaceState(null, '', url);
  };
});
const start = new URLSearchParams(location.search).get('gewerk');
wechseln(Object.hasOwn(betriebe, start) ? start : 'holzbau');
