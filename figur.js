// kim-betcher.de: Kim als 3D-Spielfigur im Lab (Technik wie auf juschkinlabs.de).
// Das Lab ist ein gerendertes Bild; die Figur steht mit derselben Kamera wie im Blender-Projekt
// auf dem Podest. Darüber liegt die Vordergrundmaske der vorderen Torsäule.
// Nach „Fertig“ läuft die Figur durchs Tor hinaus und begleitet danach beim Scrollen.
// Alle Dateien liegen auf dem eigenen Server; es gibt keine Verbindung zu Dritten.
import * as THREE from "three";
import { GLTFLoader } from "./vendor/three/GLTFLoader.js";
import { MeshoptDecoder } from "./vendor/three/meshopt_decoder.module.js";
import { setupWut } from "wut";

const ROOT = new URL("./", import.meta.url).href;
const STORE_KEY = "kb-figur-v1";
const SOUND_KEY = "kb-ton";
// Nach neuen Aufnahmen hochzählen, damit Browser die alten nicht aus dem Zwischenspeicher nehmen
const VOICE_VERSION = "3";
const FIGURE_VERSION = "20261112-3";
const MOVES_VERSION = "2";
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const CHARACTERS = {
  kim: { name: "Kim", file: "kim.glb", moves: "kim-moves.glb", prefix: "Kim", hair: "#6C4B35", skin: "#FFB490", parts: { Oberteil: "#E0D5D3", Hose: "#262528", Schuhe: "#262526" } }
};
const HAIRSTYLES = [
  { name: "Original", key: "Original", locked: true },
  { name: "Kurz", key: "Kurz" }, { name: "Dutt", key: "Dutt" }, { name: "Irokese", key: "Irokese" },
  { name: "Kraus", key: "Kraus" }, { name: "Lang", key: "Lang" }, { name: "Lange Locken", key: "LangeLocken" },
  { name: "Locken", key: "Locken" }, { name: "Locs", key: "Locs" }, { name: "Zöpfe", key: "Zoepfe" },
  { name: "Zopf", key: "Zopf" }, { name: "Glatze", key: null }
];
const HAIR_COLORS = [
  ["Dunkelbraun", "#3B2A20"], ["Schwarz", "#1B1A1A"], ["Kastanie", "#7A3B22"], ["Rot", "#B4502C"],
  ["Blond", "#D9B56A"], ["Platin", "#E6DDCB"], ["Grau", "#9A9A9A"], ["Gold", "#D7C791"], ["Blau", "#8EBDFF"], ["Rosa", "#E79AB0"]
];
const SKIN_COLORS = [
  ["Sehr hell", "#FFD0B5"], ["Hell", "#F7B58F"], ["Mittel", "#D99A6C"], ["Hellbraun", "#B5754A"],
  ["Dunkelbraun", "#7A4A2E"], ["Sehr dunkel", "#47291C"], ["Blau", "#4F8FE6"]
];
const CLOTH_COLORS = [
  ["Weiß", "#F2F2F2"], ["Hellgrau", "#B8B8B8"], ["Schwarz", "#1E1E1E"], ["Rot", "#C0392B"], ["Blau", "#2F5FB3"],
  ["Jeansblau", "#4A6A8F"], ["Grün", "#3E8E4D"], ["Gold", "#D7C791"], ["Gelb", "#E3B93A"], ["Beige", "#CDB896"],
  ["Braun", "#6B4A32"], ["Rosa", "#E79AB0"], ["Lila", "#7A4FA3"]
];
const PARTS = ["Oberteil", "Hose", "Schuhe"];
// Skins: fertige Outfits (assets/figuren/kim-skins.glb, dieselben Knochen wie Kim). Mit Skin sind Oberteil, Hose und Schuhe
// festgelegt; anpassbar bleiben Hautfarbe, Haarfarbe und Frisur. Unter dem Hut der Kluft enden die Haare an der Krempe.
const SKINS = [
  { name: "Ohne", key: null },
  { name: "Zimmerer", key: "Zimmerer", colors: { Oberteil: "#F4F4F0", Hose: "#1C1C1D", Schuhe: "#161616" }, hat: true },
  { name: "Anzug", key: "Anzug", colors: { Oberteil: "#F4F4F0", Hose: "#1A1A1C", Schuhe: "#141414" } },
  { name: "Nerd", key: "Nerd", colors: { Oberteil: "#F4F4F0", Hose: "#1C1C1D", Schuhe: "#161616" } }
];
const SKIN_VERSION = "2";
// Krempen-Ebene des Huts in Kims Ruhepose (aus der Blender-Datei, umgerechnet auf Y nach oben)
const HAT_BRIM = { point: [0, 0.732, 0], normal: [0.0004, 1, -0.0366] };
const LOOK_DEFAULTS = { skin: "Ohne", frisur: "Original", haarfarbe: "Original", haut: "Original", Oberteil: "Original", Hose: "Original", Schuhe: "Original" };

// Lab: Kamera und Wege aus dem Blender-Projekt (umgerechnet auf Y nach oben)
const LAB = {
  width: 3840,
  height: 1600,
  aspect: 2.4,
  vfov: THREE.MathUtils.radToDeg(2 * Math.atan(18 / 29 / 2.4)),
  camera: [0.7, 7.4, 16.5],
  pitch: -(90 - 73.465),
  feet: [-2.05, 0.195, 0.48],
  // Vom Podest herunter, in die Gasse zwischen den Lichtleisten, mittig durchs Tor hinaus
  exit: [[-2.05, 0.195, 0.48], [-0.45, 0.195, 0.48], [0, 0.03, 0.48], [2.15, 0.03, 0.48], [5.2, 0.03, 0.48], [8.2, 0.03, -0.42], [11.8, 0.03, -0.42], [16, 0.03, -0.42]],
  // Vordergrundmaske (Torbogen und vordere Säule) als Ausschnitt des 3840er-Bilds
  front: [2915, 363, 3690, 1341],
  // Figuren sind im Lab größer als im Begleiter: rund 3,2 m, der goldene Rahmen im Tor liegt bei 4,0 bis 4,7 m
  scale: 1.75
};

// Stimmen: Dateinamen in assets/stimmen
// Zeilen je Abschnitt (Dateien assets/stimmen/kim_<zeile>.mp3). Fehlt eine Aufnahme noch, winkt die Figur.
const LINES = {
  kim: { "ueber-mich": "ueber_mich", weg: "weg", werte: "werte", kontakt: "kontakt", privat: "privat", einblicke: "einblicke", zuhause: "zuhause", ausgleich: "ausgleich", coding: "coding", ehrlich: "ehrlich" }
};

const hairColors = (id) => [["Original", CHARACTERS[id].hair], ...HAIR_COLORS];
const skinColors = (id) => [["Original", CHARACTERS[id].skin], ...SKIN_COLORS];
const clothColors = (id, part) => [["Original", CHARACTERS[id].parts[part]], ...CLOTH_COLORS];
const findColor = (list, name) => (list.find(([label]) => label === name) || list[0])[1];

function readState() {
  const base = { aktiv: "kim", fertig: false, begleiter: true, figuren: { kim: { ...LOOK_DEFAULTS } } };
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORE_KEY) || "{}");
    return { ...base, ...saved, aktiv: "kim", begleiter: true, figuren: { kim: { ...LOOK_DEFAULTS, ...saved.figuren?.kim } } };
  } catch {
    return base;
  }
}
function writeState() {
  try { window.localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* Speichern ist nur eine Bequemlichkeit. */ }
}
function webglAvailable() {
  try {
    const probe = document.createElement("canvas");
    return Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
  } catch {
    return false;
  }
}

const stage = document.querySelector("[data-model-slot]");
const heroSection = document.querySelector(".hero");
const lab = document.querySelector(".lab");
const labImage = lab?.querySelector(".lab-bg");
let state = readState();
if (!CHARACTERS[state.aktiv]) state.aktiv = "kim";

// Die Charakterleiste (portfolio.js) soll die zuletzt gewählte Figur zeigen, auch ohne WebGL.
document.dispatchEvent(new CustomEvent("figur:bereit", { detail: state.aktiv }));

if (webglAvailable()) {
  start().catch((error) => {
    console.warn("3D-Figur konnte nicht geladen werden:", error);
    stage?.classList.remove("is-loading", "is-loading-figure", "is-3d");
    lab?.classList.remove("is-live");
    // Ohne Figur zurück zum bildschirmfüllenden Werkstattbild
    if (labImage) { labImage.style.transform = ""; labImage.style.filter = ""; }
    const status = stage?.querySelector(".stage-status");
    if (status) status.textContent = "";
  });
}

async function start() {
  const status = stage?.querySelector(".stage-status");
  stage?.classList.add("is-loading");

  // Zeichenfläche und Licht
  const canvas = document.createElement("canvas");
  canvas.className = "figure-layer";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.localClippingEnabled = true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 1, 0.05, 60);
  scene.add(new THREE.HemisphereLight(0xe8eef5, 0x1c1f24, 1.45));
  const keyLight = new THREE.DirectionalLight(0xffe7cc, 2.2);
  keyLight.position.set(-1.8, 3.2, 3.4);
  const fillLight = new THREE.DirectionalLight(0xbfd6ff, 0.85);
  fillLight.position.set(2.6, 1.6, 2.4);
  const rimGold = new THREE.DirectionalLight(0xe6d39a, 2.2);
  rimGold.position.set(-2.6, 1.8, -2.2);
  const rimBlue = new THREE.DirectionalLight(0x8ebdff, 1.9);
  rimBlue.position.set(2.6, 2, -2.2);
  scene.add(keyLight, fillLight, rimGold, rimBlue);

  const pivot = new THREE.Group();
  scene.add(pivot);

  // Weicher Schatten unter den Füßen (nur im Lab)
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  const shadowContext = shadowCanvas.getContext("2d");
  const gradient = shadowContext.createRadialGradient(64, 64, 4, 64, 64, 62);
  gradient.addColorStop(0, "rgba(0,0,0,0.55)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  shadowContext.fillStyle = gradient;
  shadowContext.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false, toneMapped: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.006;
  shadow.renderOrder = -1;
  pivot.add(shadow);

  // Lab-Kamera wie in Blender, und eine Referenzkamera für Bildkoordinaten
  const labCamera = new THREE.PerspectiveCamera(LAB.vfov, LAB.aspect, 0.1, 200);
  labCamera.position.fromArray(LAB.camera);
  labCamera.rotation.set(THREE.MathUtils.degToRad(LAB.pitch), 0, 0);
  const labReference = labCamera.clone();
  labReference.updateMatrixWorld(true);
  labReference.updateProjectionMatrix();
  const feetHome = new THREE.Vector3().fromArray(LAB.feet);
  const faceCamera = Math.atan2(LAB.camera[0] - LAB.feet[0], LAB.camera[2] - LAB.feet[2]);
  const exitCurve = new THREE.CatmullRomCurve3(LAB.exit.map((point) => new THREE.Vector3().fromArray(point)), false, "centripetal");
  const exitLength = exitCurve.getLength();
  const labPos = feetHome.clone();
  let labYaw = faceCamera;
  const projected = new THREE.Vector3();
  const toImage = (point) => {
    projected.copy(point).project(labReference);
    return { x: (projected.x + 1) / 2, y: (1 - projected.y) / 2 };
  };

  // Vordergrund: vordere Torsäule, deckungsgleich mit dem Lab-Bild
  const frontScene = new THREE.Scene();
  const frontCamera = new THREE.OrthographicCamera(0, 1, 0, -1, -1, 1);
  const frontTexture = new THREE.TextureLoader().load(`${ROOT}assets/lab/werkstatt-vorne.webp?v=1`);
  frontTexture.colorSpace = THREE.SRGBColorSpace;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: frontTexture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  frontScene.add(front);

  // Figuren werden erst geladen, wenn sie gebraucht werden
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const loading = {};
  let active = null;
  let wanted = state.aktiv;
  let gesture = null;

  function loadFigure(id) {
    if (loading[id]) return loading[id];
    loading[id] = loader.loadAsync(`${ROOT}assets/figuren/${CHARACTERS[id].file}?v=${FIGURE_VERSION}`, (event) => {
      // Der Server liefert die Datei gepackt aus; „total“ ist dann die gepackte Größe und kleiner als das Geladene
      if (status && event.total && id === wanted) status.textContent = `${CHARACTERS[id].name} wird geladen: ${Math.min(99, Math.round((event.loaded / event.total) * 100))} %`;
    }).then((gltf) => {
      const model = gltf.scene;
      const materials = {};
      const hairMeshes = {};
      model.traverse((object) => {
        if (!object.isMesh) return;
        object.frustumCulled = false;
        materials[object.material.name] = object.material;
        if (object.name.startsWith("Frisur_")) hairMeshes[object.name] = object;
      });
      for (const name of ["Haut", ...PARTS]) makeTintable(materials[name]);
      if (materials.Haar) materials.Haar.vertexColors = true;
      model.updateMatrixWorld(true);
      // Krempen-Ebene im Raum des Kopfknochens merken, solange die Figur in der Ruhepose am Ursprung steht
      const headBone = model.getObjectByName("Head");
      const hat = headBone ? (() => {
        const inverse = headBone.matrixWorld.clone().invert();
        return { bone: headBone, point: new THREE.Vector3().fromArray(HAT_BRIM.point).applyMatrix4(inverse), normal: new THREE.Vector3().fromArray(HAT_BRIM.normal).normalize().transformDirection(inverse) };
      })() : null;
      const box = new THREE.Box3().setFromObject(model);
      model.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
      const mixer = new THREE.AnimationMixer(model);
      const actions = {};
      for (const clip of gltf.animations) actions[clip.name.replace(/^[A-Za-z]+_/, "")] = mixer.clipAction(clip);
      const figure = { id, model, materials, hairMeshes, mixer, actions, height: box.max.y - box.min.y, current: null, currentName: "", hat, hatOn: false, skinParts: {}, skinsLoading: null };
      mixer.addEventListener("finished", (event) => {
        if (figure !== active || event.action !== figure.current) return;
        if (stunt?.finished) { stunt.finished(); return; }
        if (gesture) {
          gesture = null;
          play("Idle", { fade: 0.4 });
        }
      });
      applyLook(figure);
      // Weitere Bewegungen (Tanz, Schreck, Umfallen, Baumeln) kommen nach, die Figur wartet nicht darauf
      if (CHARACTERS[id].moves) {
        loader.loadAsync(`${ROOT}assets/figuren/${CHARACTERS[id].moves}?v=${MOVES_VERSION}`).then((extra) => {
          for (const clip of extra.animations) actions[clip.name.replace(/^[A-Za-z]+_/, "")] = mixer.clipAction(clip);
        }).catch(() => { /* ohne Zusatzbewegungen bleibt es bei Winken und Hüpfen */ });
      }
      return figure;
    });
    loading[id].catch(() => { delete loading[id]; });
    return loading[id];
  }

  // once: einmal abspielen und stehen bleiben; loops: so oft wiederholen; timeScale < 0: rückwärts
  function play(name, { once = false, loops = 1, fade = 0.35, timeScale = 1 } = {}) {
    const figure = active;
    const next = figure?.actions[name];
    if (!next) return;
    if (next === figure.current && !once) { next.timeScale = timeScale; return; }
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.timeScale = timeScale;
    next.setLoop(once && loops <= 1 ? THREE.LoopOnce : THREE.LoopRepeat, once ? loops : Infinity);
    next.clampWhenFinished = once;
    if (timeScale < 0) next.time = next.getClip().duration;
    if (figure.current === next) { /* dieselbe Bewegung noch einmal: nichts zu überblenden */ }
    else if (figure.current && fade > 0) next.crossFadeFrom(figure.current, fade, false);
    else if (figure.current) figure.current.stop();
    next.play();
    figure.current = next;
    figure.currentName = name;
  }
  function doGesture(name) {
    if (!active?.actions[name] || leave || flee) return;
    stunt = null;
    spin = 0;
    gesture = name;
    play(name, { once: true, fade: 0.25 });
    wake();
  }

  // Kunststücke: beim Antippen der Reihe nach, als Begleiter ab und zu auch von selbst
  const MOVES = ["Wave", "Dance", "Jump", "Spin", "Flinch", "Sprint", "Fall"];
  const ANTICS = ["Dance", "Wave", "Spin", "Jump", "Sprint"];
  let stunt = null;
  let spin = 0;
  let moveIndex = 0;
  let lastAntic = "";
  function canMove(name) {
    const has = (clip) => Boolean(active?.actions[clip]);
    if (reduceMotion) return (name === "Wave" || name === "Jump") && has(name);
    if (name === "Dance") return has("Dance");
    if (name === "Spin") return has("Jump");
    if (name === "Flinch") return has("HitReaction");
    if (name === "Sprint") return has("Run");
    if (name === "Fall") return mode === "companion" && has("FallBackward");
    return has(name);
  }
  function doMove(name) {
    if (!canMove(name) || leave) return false;
    if (name === "Wave" || name === "Jump") { doGesture(name); return true; }
    spin = 0;
    if (name === "Dance") {
      stunt = null;
      gesture = name;
      play("Dance", { once: true, loops: 2, fade: 0.3 });
    } else if (name === "Spin") {
      // Sprung mit ganzer Drehung, solange die Figur in der Luft ist
      doGesture("Jump");
      stunt = { name, t: 0 };
    } else if (name === "Flinch") {
      stunt = null;
      gesture = name;
      play("HitReaction", { once: true, fade: 0.12 });
    } else if (name === "Sprint") {
      gesture = name;
      play("Run", { fade: 0.2, timeScale: 1.25 });
      stunt = { name, t: 0, yaw: 1.15 };
    } else if (name === "Fall") {
      fallOver();
    }
    wake();
    return true;
  }
  // Umfallen, kurz liegen bleiben, dann dieselbe Bewegung rückwärts: aufstehen.
  // from: mitten in der Bewegung einsteigen (nach einem Sturz landet die Figur schon in der Hocke).
  function fallOver({ from = 0, landed = null } = {}) {
    const box = rectOf(companion);
    const side = box.left + box.width / 2 < window.innerWidth / 2 ? -1 : 1;
    spin = 0;
    gesture = "Fall";
    play("FallBackward", { once: true, fade: 0.15, timeScale: 1.5 });
    if (from) active.actions.FallBackward.time = from;
    stunt = { name: "Fall", t: 0, yaw: side * 1.25, hold: -1, landed };
    stunt.finished = () => {
      // Erst liegen bleiben, dann aufstehen (runStunt), danach wieder Ruhe
      if (stunt.hold < 0) { stunt.hold = 0.35; return; }
      stunt = null;
      gesture = null;
      play("Idle", { fade: 0.35 });
    };
    wake();
  }
  function nextMove() {
    for (let tries = 0; tries < MOVES.length; tries += 1) {
      const name = MOVES[moveIndex % MOVES.length];
      moveIndex += 1;
      if (doMove(name)) return true;
    }
    return false;
  }
  function antic() {
    const pool = ANTICS.filter((name) => name !== lastAntic && canMove(name));
    if (!pool.length) return;
    lastAntic = pool[Math.floor(Math.random() * pool.length)];
    doMove(lastAntic);
  }
  // Läuft jedes Bild: Drehung im Sprung, Sprint auf der Stelle, Liegen und Aufstehen
  function runStunt(dt) {
    if (!stunt) { spin = 0; return; }
    stunt.t += dt;
    if (stunt.name === "Spin") {
      const k = THREE.MathUtils.smootherstep(stunt.t, 0.8, 1.7);
      spin = k * Math.PI * 2;
      if (stunt.t > 1.9) { stunt = null; spin = 0; }
    } else if (stunt.name === "Sprint" && stunt.t > 1.7) {
      stunt = null;
      gesture = null;
      play("Idle", { fade: 0.35 });
    } else if (stunt.name === "Fall") {
      // Sobald die Figur liegt (ab etwa 3,3 s der Bewegung), darf sie sich beschweren
      if (stunt.landed && stunt.hold < 0 && active?.actions.FallBackward.time > 3.3) { stunt.landed(); stunt.landed = null; }
      if (stunt.hold > 0) {
        stunt.hold -= dt;
        if (stunt.hold <= 0) {
          stunt.hold = 0;
          // Aufstehen: Er wälzt sich vom Rücken auf den Bauch (Überblendung) und stemmt sich hoch.
          // Fehlt die Bewegung, läuft wie früher der Sturz rückwärts.
          if (active?.actions.GetUp) play("GetUp", { once: true, fade: 0.45 });
          else play("FallBackward", { once: true, fade: 0, timeScale: -1.9 });
        }
      }
    }
  }

  // Skin-Teile nachladen und an Kims Knochen hängen (gleiche Knochennamen, eigene Bindematrizen)
  function loadSkins(figure) {
    if (figure.skinsLoading) return figure.skinsLoading;
    figure.skinsLoading = loader.loadAsync(`${ROOT}assets/figuren/kim-skins.glb?v=${SKIN_VERSION}`).then((gltf) => {
      const bones = {};
      figure.model.traverse((object) => { if (object.isBone) bones[object.name] = object; });
      let host = figure.model;
      figure.model.traverse((object) => { if (object.isSkinnedMesh && host === figure.model) host = object.parent; });
      const meshes = [];
      gltf.scene.traverse((object) => { if (object.isSkinnedMesh) meshes.push(object); });
      for (const mesh of meshes) {
        // Name des Teils: "Zimmerer_Hut" oder bei mehreren Materialien die Gruppe darüber
        const label = /^(Zimmerer|Anzug|Nerd)_/.test(mesh.name) ? mesh.name : mesh.parent?.name || "";
        const key = label.split("_")[0];
        const joined = mesh.skeleton.bones.map((bone) => bones[bone.name]);
        if (!SKINS.some((skin) => skin.key === key) || joined.some((bone) => !bone)) continue;
        host.add(mesh);
        mesh.bind(new THREE.Skeleton(joined, mesh.skeleton.boneInverses), mesh.bindMatrix);
        mesh.frustumCulled = false;
        mesh.visible = false;
        (figure.skinParts[key] ||= []).push(mesh);
      }
      applyLook(figure);
      wake();
    }).catch(() => { figure.skinsLoading = null; });
    return figure.skinsLoading;
  }
  const skinOf = (look) => SKINS.find((item) => item.name === look.skin) || SKINS[0];
  const HAT_CLIP = [new THREE.Plane()];
  const hatPoint = new THREE.Vector3();
  const hatNormal = new THREE.Vector3();
  // Vor jedem Bild: die Krempen-Ebene folgt dem Kopf; was von den Haaren darüber liegt, wird nicht gezeichnet
  scene.onBeforeRender = () => {
    const hat = active?.hatOn ? active.hat : null;
    if (!hat) return;
    hatPoint.copy(hat.point).applyMatrix4(hat.bone.matrixWorld);
    hatNormal.copy(hat.normal).transformDirection(hat.bone.matrixWorld).negate();
    HAT_CLIP[0].setFromNormalAndCoplanarPoint(hatNormal, hatPoint);
  };

  function applyLook(figure) {
    const id = figure.id;
    const look = state.figuren[id];
    const skin = skinOf(look);
    if (skin.key && !figure.skinsLoading) loadSkins(figure);
    for (const [key, meshes] of Object.entries(figure.skinParts)) for (const mesh of meshes) mesh.visible = key === skin.key;
    figure.hatOn = Boolean(skin.hat && figure.hat && figure.skinParts[skin.key]);
    for (const name of ["Haar", "Original"]) {
      const material = figure.materials[name];
      if (!material || Boolean(material.clippingPlanes?.length) === figure.hatOn) continue;
      material.clippingPlanes = figure.hatOn ? HAT_CLIP : null;
      material.needsUpdate = true;
    }
    const style = HAIRSTYLES.find((item) => item.name === look.frisur) || HAIRSTYLES[0];
    const meshName = style.key ? `Frisur_${CHARACTERS[id].prefix}_${style.key}` : null;
    for (const [name, mesh] of Object.entries(figure.hairMeshes)) mesh.visible = name === meshName;
    figure.materials.Haar?.color.set(style.locked ? CHARACTERS[id].hair : findColor(hairColors(id), look.haarfarbe));
    figure.materials.Haut?.userData.tint.set(findColor(skinColors(id), look.haut));
    for (const part of PARTS) figure.materials[part]?.userData.tint.set(skin.key ? skin.colors[part] : findColor(clothColors(id, part), look[part]));
  }

  async function show(id, { greet = false } = {}) {
    wanted = id;
    if (active?.id !== id) {
      pivot.visible = false;
      stage?.classList.add("is-loading-figure");
    }
    editor?.rebuild();
    const figure = await loadFigure(id);
    if (wanted !== id) return;
    if (active !== figure) {
      if (active) {
        active.mixer.stopAllAction();
        active.current = null;
        pivot.remove(active.model);
      }
      active = figure;
      pivot.add(figure.model);
      gesture = null;
      play("Idle", { fade: 0 });
    }
    pivot.visible = !leaveHidden;
    stage?.classList.remove("is-loading", "is-loading-figure");
    if (lab && !lab.classList.contains("is-live")) {
      initView(lab.getBoundingClientRect());
      lab.classList.add("is-live");
    }
    if (active === figure) editor?.rebuild();
    stage?.classList.add("is-3d");
    if (status) status.textContent = "";
    if (greet) {
      if (sound.on) sound.say("hallo", { force: true });
      else if (!reduceMotion) doGesture("Wave");
    }
    wake();
  }

  // Stimmen: standardmäßig an, Schalter in der Kopfzeile. Browser spielen Ton erst nach der
  // ersten Berührung oder Taste; bis dahin wartet die Zeile und kommt dann sofort.
  const sound = (() => {
    const toggle = document.querySelector(".sound-toggle");
    let on = true;
    try { on = window.localStorage.getItem(SOUND_KEY) !== "aus"; } catch { /* Standard: an */ }
    const audio = new Audio();
    audio.preload = "auto";
    let speaking = false;
    let pending = null;
    let unlocked = false;
    let playToken = 0;
    const said = new Set();
    const label = () => {
      if (!toggle) return;
      toggle.setAttribute("aria-pressed", String(on));
      toggle.setAttribute("aria-label", "Stimmen der Figuren");
      toggle.querySelector("span").textContent = on ? "Ton aus" : "Ton an";
      toggle.classList.toggle("is-on", on);
    };
    const fileFor = (line) => line.startsWith("kim_") ? line : `${active?.id || state.aktiv}_${line}`;
    const start = (file) => {
      const token = ++playToken;
      audio.pause();
      audio.muted = false;
      audio.src = `${ROOT}assets/stimmen/${file}.mp3?v=${VOICE_VERSION}`;
      speaking = true;
      said.add(file);
      audio.play().then(() => {
        unlocked = true;
        if (token !== playToken) return;
        pending = null;
        if (!gesture && active?.actions.Talk && !leave && !flee && !rage) doGesture("Talk");
      }).catch((error) => {
        if (token !== playToken) return;
        speaking = false;
        // Noch keine Berührung: Zeile merken und beim ersten Klick abspielen
        if (error?.name === "NotAllowedError") { pending = file; said.delete(file); }
        // Aufnahme fehlt (noch): stattdessen winken
        else if (error?.name === "NotSupportedError" && !gesture && !reduceMotion && !leave) doGesture("Wave");
      });
    };
    audio.addEventListener("ended", () => { speaking = false; });
    audio.addEventListener("error", () => { speaking = false; });
    const api = {
      get on() { return on; },
      get busy() { return speaking; },
      say(line, { force = false, once = false } = {}) {
        if (!on || !line || window.kbMusicPlaying) return false;
        const file = fileFor(line);
        if (once && said.has(file)) return false;
        if (speaking && !force) return false;
        start(file);
        return true;
      },
      // Noch nicht gehörte Begrüßung nachholen
      flush() {
        if (!on || !pending) return false;
        start(pending);
        return true;
      },
      stop() { audio.pause(); speaking = false; pending = null; }
    };
    // Erste Berührung oder Taste: wartende Zeile abspielen. Startet der Klick selbst eine Zeile
    // (Figurenwahl, Ton-Schalter, Editor bei Kim), wird nur das Abspielen freigeschaltet.
    const unlock = (event) => {
      if (unlocked || speaking) return;
      const target = event.target instanceof Element ? event.target : null;
      const speaksItself = target?.closest(".roster button, .sound-toggle, .stage, .companion, [data-create]");
      if (on && pending && !speaksItself) { start(pending); return; }
      // Nur freischalten (stumm anspielen), damit die Zeile des Klicks gleich danach klappt
      const token = ++playToken;
      audio.muted = true;
      audio.src = `${ROOT}assets/stimmen/${fileFor("hallo")}.mp3?v=${VOICE_VERSION}`;
      audio.play().then(() => {
        unlocked = true;
        if (token === playToken) { audio.pause(); audio.muted = false; }
      }).catch(() => { if (token === playToken) audio.muted = false; });
    };
    for (const type of ["pointerdown", "pointerup", "keydown", "touchend"]) window.addEventListener(type, unlock, { capture: true, passive: true });
    document.addEventListener("musik:an", () => api.stop());
    if (toggle) {
      toggle.hidden = false;
      label();
      toggle.addEventListener("click", () => {
        on = !on;
        try { window.localStorage.setItem(SOUND_KEY, on ? "an" : "aus"); } catch { /* nur Bequemlichkeit */ }
        label();
        if (on) api.say("hallo", { force: true });
        else api.stop();
      });
    }
    return api;
  })();

  // Antippen der Figur: sie spricht eine ihrer Zeilen oder macht eine Geste
  // Ton an: abwechselnd eine Zeile und ein Kunststück (eine laufende Zeile wird nicht abgeschnitten).
  // Ton aus: jedes Mal ein Kunststück.
  let gestureIndex = 0;
  let spokeLast = false;
  function poke() {
    // Jedes Antippen ärgert ihn, auch wenn es ihn nur zum Schweigen bringt
    annoy(9);
    if (sound.flush()) return;
    idleFor = 0;
    anticIn = Math.max(anticIn, 10);
    if (sound.on && !sound.busy && !spokeLast && sound.say(`klick_${(gestureIndex % 3) + 1}`, { force: true })) {
      gestureIndex += 1;
      spokeLast = true;
      return;
    }
    spokeLast = false;
    if (!nextMove()) doGesture("Wave");
  }

  // Begleiter-Rahmen unten links
  const companion = document.createElement("div");
  companion.className = "companion";
  companion.hidden = true;
  companion.innerHTML = '<button class="companion-figure" type="button" aria-label="Figur antippen oder mit der Maus an einen anderen Platz ziehen"></button>';
  document.body.append(companion);
  const figureButton = companion.querySelector(".companion-figure");
  let press = null;
  let carry = null;
  let skipClick = false;
  let drop = null;
  let dropLine = 0;
  let downClass = "";
  // Zeilen beim Packen, Hängen und nach einem Sturz. Wer ihn dreimal hintereinander packt, macht ihn richtig sauer;
  // wer ihn im Liegen packt, bekommt die ungläubigen Zeilen.
  const GRAB_LINES = ["kim_packen_1", "kim_packen_2", "kim_packen_3", "kim_packen_4"];
  // Hängen: erst die Höhenangst (haengen_1), ein paar Sekunden später haengen_2, dann reißt er sich los (loesen_1)
  const HANG_LINES = ["kim_haengen_1", "kim_haengen_2"];
  const FREE_LINE = "kim_loesen_1";
  const DROP_LINES = ["kim_sturz_1", "kim_sturz_2", "kim_sturz_3", "kim_sturz_4"];
  const AGAIN_LINES = ["kim_nochmal_1", "kim_nochmal_2"];
  const MAD_LINES = ["kim_sauer_1", "kim_sauer_2"];
  const turns = { grab: 0, again: 0, mad: 0 };
  const tease = { count: 0, last: 0 };
  let reactUntil = 0;
  // Eine Reaktion unterbricht alles andere, aber nicht die vorige Reaktion
  function react(lines, turn) {
    const now = performance.now();
    if (sound.busy && now < reactUntil) return false;
    if (!sound.say(lines[turns[turn] % lines.length], { force: true })) return false;
    turns[turn] += 1;
    reactUntil = now + 2600;
    return true;
  }
  const hang = { angle: 0, omega: 0, lift: 0 };
  // Platz des Begleiters: Anteile der freien Fläche, damit er nach dem Drehen oder Verkleinern sichtbar bleibt
  function placeCompanion(left, top, save = false) {
    const width = companion.offsetWidth;
    const height = companion.offsetHeight;
    if (!width || !height) return;
    const maxLeft = Math.max(0, window.innerWidth - width);
    const maxTop = Math.max(0, window.innerHeight - height);
    const x = Math.min(maxLeft, Math.max(0, left));
    const y = Math.min(maxTop, Math.max(0, top));
    companion.style.left = `${x}px`;
    companion.style.top = `${y}px`;
    companion.style.bottom = "auto";
    if (save) {
      state.platz = { x: maxLeft ? x / maxLeft : 0, y: maxTop ? y / maxTop : 1 };
      writeState();
    }
  }
  function restoreCompanion() {
    const spot = state.platz;
    if (!spot || typeof spot.x !== "number" || typeof spot.y !== "number") return;
    placeCompanion(spot.x * (window.innerWidth - companion.offsetWidth), spot.y * (window.innerHeight - companion.offsetHeight));
  }
  figureButton.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    const rect = companion.getBoundingClientRect();
    drop = null;
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, lastX: event.clientX, lastT: performance.now() };
    figureButton.setPointerCapture(event.pointerId);
  });
  figureButton.addEventListener("pointermove", (event) => {
    if (!press || event.pointerId !== press.id) return;
    const dx = event.clientX - press.x;
    const dy = event.clientY - press.y;
    if (!carry && Math.hypot(dx, dy) > 8) {
      // Gepackt: die Figur baumelt am Griff. Lag sie gerade, hängt sie jetzt unter dem Zeiger.
      if (stunt?.name === "Fall") {
        press.left = event.clientX - dx - companion.offsetWidth / 2;
        press.top = event.clientY - dy - companion.offsetHeight * 0.3;
      }
      const lying = stunt?.name === "Fall";
      // Mitten im Wutanfall gepackt: Was er trägt, fällt zu Boden
      if (rage) { if (rage.loot) wut.dropLoot(rage.loot, event.clientX); rage.loot = null; endRage(); }
      annoy(16);
      // u, v: wo der Zeiger im Rahmen der Figur sitzt (bleibt beim Tragen gleich)
      carry = { vx: 0, since: performance.now(), step: 0, mark: 0, freeAt: 0, u: (press.x - press.left) / Math.max(1, companion.offsetWidth), v: (press.y - press.top) / Math.max(1, companion.offsetHeight) };
      stunt = null;
      spin = 0;
      walkIn = null;
      pivot.position.set(0, 0, 0);
      gesture = "Hang";
      play(active?.actions.Hang ? "Hang" : "Idle", { fade: 0.15 });
      companion.classList.add("is-carried");
      // Gezählt wird, wie oft hintereinander (innerhalb von 25 Sekunden) er gepackt wird
      const now = performance.now();
      tease.count = now - tease.last < 25000 ? tease.count + 1 : 1;
      tease.last = now;
      if (tease.count >= 3 && tease.count % 3 === 0) react(MAD_LINES, "mad");
      else if (lying) react(AGAIN_LINES, "again");
      else react(GRAB_LINES, "grab");
    }
    if (!carry) return;
    const now = performance.now();
    const speed = (event.clientX - press.lastX) / Math.max(1, now - press.lastT) * 1000;
    carry.vx = THREE.MathUtils.lerp(carry.vx, speed, 0.5);
    press.lastX = event.clientX;
    press.lastT = now;
    placeCompanion(press.left + dx, press.top + dy);
    wake();
  });
  const release = (event) => {
    if (!press || event.pointerId !== press.id) return;
    press = null;
    if (!carry) return;
    endTug();
    carry = null;
    skipClick = true;
    setTimeout(() => { skipClick = false; }, 300);
    companion.classList.remove("is-carried");
    const rect = companion.getBoundingClientRect();
    placeCompanion(rect.left, rect.top, true);
    gesture = null;
    idleFor = 0;
    anticIn = Math.max(anticIn, 8);
    play("Idle", { fade: 0.3 });
    // Losgelassen fällt die Figur sofort an den unteren Rand: Dort gehört sie hin
    const floor = Math.max(0, window.innerHeight - rect.height);
    if (floor - rect.top > 4) {
      if (reduceMotion) placeCompanion(rect.left, floor, true);
      else {
        drop = { left: rect.left, top: rect.top, speed: 0, crash: floor - rect.top > 60 && Boolean(active?.actions.FallBackward) };
        if (floor - rect.top > 60) annoy(14);
        gesture = "Hang";
        play(active?.actions.Hang ? "Hang" : "Idle", { fade: 0.1, timeScale: 1.5 });
      }
    }
    wake();
  };
  // Am Griff: Nach knapp vier Sekunden meldet er seine Höhenangst, sechs Sekunden später noch einmal,
  // und wenn das nichts hilft, reißt er sich los. Ohne Ton läuft dieselbe Folge stumm ab.
  function runHang() {
    const now = performance.now();
    // In voller Wut lässt er sich nicht halten: Er reißt sich sofort wieder los
    if (mood.furious && carry.step < 3 && now - carry.since > 700) {
      sound.say(FREE_LINE, { force: true });
      carry.step = 3;
      carry.mark = now;
      carry.freeAt = now + TUG_TIME;
      return;
    }
    if (carry.step === 0) {
      if (now - carry.since > 3800 && !sound.busy) { sound.say(HANG_LINES[0], { force: true }); carry.step = 1; carry.mark = now; }
    } else if (carry.step === 1) {
      if (now - carry.mark > 6000 && !sound.busy) { sound.say(HANG_LINES[1], { force: true }); carry.step = 2; carry.mark = now; }
    } else if (carry.step === 2) {
      if (now - carry.mark > 1600 && !sound.busy) {
        // Er greift mit beiden Händen nach dem Zeiger und reißt sich los (applyTug)
        sound.say(FREE_LINE, { force: true });
        carry.step = 3;
        carry.mark = now;
        carry.freeAt = now + TUG_TIME;
      }
    } else if (now >= carry.freeAt) breakFree();
  }
  // Losreißen: Die Hände gehen an den Zeiger, der Körper zerrt zweimal nach unten, das Oberteil spannt sich dabei
  // ein Stück zum Zeiger hin. Am Ende des zweiten Rucks ist er frei.
  const TUG_TIME = 900;
  const TUG_DROP = 0.085;
  const tug = { pull: 0, tip: new THREE.Vector3(), cloth: null, on: false };
  const tugMemo = new Map();
  const tugA = new THREE.Vector3();
  const tugB = new THREE.Vector3();
  const tugC = new THREE.Vector3();
  const tugD = new THREE.Vector3();
  const tugE = new THREE.Vector3();
  const tugT = new THREE.Vector3();
  const tugQ = new THREE.Quaternion();
  const tugW = new THREE.Quaternion();
  const tugP = new THREE.Quaternion();
  const tugNone = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  // Knochen kurz überschreiben: Die Bewegung schreibt nur geänderte Werte neu, deshalb erst ihren Wert zurückholen
  function tugBase(bone) {
    let memo = tugMemo.get(bone);
    if (!memo) { memo = { base: new THREE.Quaternion(), applied: new THREE.Quaternion(2, 2, 2, 2) }; tugMemo.set(bone, memo); }
    if (bone.quaternion.equals(memo.applied)) bone.quaternion.copy(memo.base);
    else memo.base.copy(bone.quaternion);
    return memo;
  }
  function endTug() {
    for (const [bone, memo] of tugMemo) if (bone.quaternion.equals(memo.applied)) bone.quaternion.copy(memo.base);
    tugMemo.clear();
    tug.on = false;
    tug.pull = 0;
    if (tug.cloth) tug.cloth.visible = false;
    if (pen3d) pen3d.visible = false;
  }
  function clothColor() {
    const look = state.figuren[active.id] || {};
    const skin = skinOf(look);
    if (skin.key === "Zimmerer" || skin.key === "Anzug") return "#1b1b1d";
    if (skin.colors) return skin.colors.Oberteil;
    return findColor(clothColors(active.id, "Oberteil"), look.Oberteil);
  }
  // Arm an einen Punkt führen (tugT, Weltkoordinaten): Ellbogen beugen, Oberarm ausrichten, Ellbogen nach unten schwenken.
  // reach 0..1 blendet von der laufenden Bewegung zur Zielhaltung.
  function reachArm(figure, side, reach) {
    const arm = figure.model.getObjectByName(`${side}Arm`);
    const fore = figure.model.getObjectByName(`${side}ForeArm`);
    const hand = figure.model.getObjectByName(`${side}Hand`);
    if (!arm || !fore || !hand) return;
    const armMemo = tugBase(arm);
    const foreMemo = tugBase(fore);
    // 1. Ellbogen so weit beugen, dass die Hand genau bis zum Ziel reicht
    arm.updateWorldMatrix(true, true);
    arm.getWorldPosition(tugA);
    fore.getWorldPosition(tugB);
    hand.getWorldPosition(tugC);
    const upper = tugA.distanceTo(tugB);
    const lower = tugB.distanceTo(tugC);
    const span = THREE.MathUtils.clamp(tugA.distanceTo(tugT), Math.abs(upper - lower) + 0.01, upper + lower - 0.005);
    tugD.copy(tugA).sub(tugB).normalize();
    tugE.copy(tugC).sub(tugB).normalize();
    const bendNow = Math.acos(THREE.MathUtils.clamp(tugD.dot(tugE), -1, 1));
    const bendWant = Math.acos(THREE.MathUtils.clamp((upper * upper + lower * lower - span * span) / (2 * upper * lower), -1, 1));
    tugD.cross(tugE);
    if (tugD.lengthSq() < 1e-6) tugD.set(side === "Left" ? 0.3 : -0.3, -1, 0);
    tugD.normalize();
    tugQ.setFromAxisAngle(tugD, bendWant - bendNow);
    fore.getWorldQuaternion(tugW);
    fore.parent.getWorldQuaternion(tugP);
    tugNone.copy(tugP).invert().multiply(tugQ.multiply(tugW));
    fore.quaternion.copy(foreMemo.base).slerp(tugNone, reach);
    foreMemo.applied.copy(fore.quaternion);
    // 2. Oberarm so drehen, dass die Hand auf das Ziel zeigt
    arm.updateWorldMatrix(true, true);
    hand.getWorldPosition(tugC);
    tugD.copy(tugC).sub(tugA).normalize();
    tugE.copy(tugT).sub(tugA).normalize();
    tugQ.setFromUnitVectors(tugD, tugE);
    arm.getWorldQuaternion(tugW);
    arm.parent.getWorldQuaternion(tugP);
    tugW.premultiply(tugQ);
    // 3. Um die Linie Schulter–Ziel schwenken, bis der Ellbogen nach unten und etwas nach außen zeigt:
    //    So kommen die Unterarme von unten an den Zeiger und verdecken die Stofffalte nicht
    tugD.copy(tugB).sub(tugA).applyQuaternion(tugQ);
    tugD.addScaledVector(tugE, -tugD.dot(tugE));
    tugC.set(side === "Left" ? 0.45 : -0.45, -1, 0.1);
    tugC.addScaledVector(tugE, -tugC.dot(tugE));
    if (tugD.lengthSq() > 1e-6 && tugC.lengthSq() > 1e-6) {
      tugQ.setFromUnitVectors(tugD.normalize(), tugC.normalize());
      tugW.premultiply(tugQ);
    }
    tugNone.copy(tugP).invert().multiply(tugW);
    arm.quaternion.copy(armMemo.base).slerp(tugNone, reach);
    armMemo.applied.copy(arm.quaternion);
  }
  function applyTug() {
    const figure = active;
    const height = figure.height;
    const t = THREE.MathUtils.clamp((performance.now() - carry.mark) / TUG_TIME, 0, 1);
    const reach = THREE.MathUtils.smoothstep(t, 0, 0.3);
    tug.pull = t < 0.3 ? 0 : Math.sin(((t - 0.3) / 0.7) * Math.PI * 1.5) ** 2;
    tug.on = true;
    // Zeiger im Raum: Der Rahmen des Begleiters zeigt genau die Höhe von den Füßen bis über den Kopf
    const size = height / (companionFrame.head - companionFrame.feet);
    const box = companion.getBoundingClientRect();
    pivot.updateMatrixWorld(true);
    tug.tip.set(size * (2 * carry.u - 1) * box.width / Math.max(1, box.height), -companionFrame.feet * size + size * (1 - 2 * carry.v) + tug.pull * TUG_DROP * height, 0.15 * height);
    for (const side of ["Left", "Right"]) {
      // Ziel fürs Handgelenk: knapp neben und unter dem Zeiger, damit die Finger ihn umschließen
      tugT.copy(tug.tip);
      tugT.x += (side === "Left" ? 1 : -1) * 0.045 * height;
      tugT.y -= 0.03 * height;
      reachArm(figure, side, reach);
    }
    // Stofffalte: ein spitzer Kegel von der Brust zum Zeiger, in der Farbe des Oberteils
    if (!tug.cloth) {
      tug.cloth = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 14, 1, true), new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, side: THREE.DoubleSide }));
      tug.cloth.frustumCulled = false;
      pivot.add(tug.cloth);
    }
    // Die Falte hängt an der Figur und läuft auf ihrer Brust nach oben zum Zeiger: Der Körper ist nach unten gezerrt,
    // der Stoff bleibt am Zeiger hängen. Nur wenn der Zeiger auf dem Oberteil sitzt.
    pivot.worldToLocal(tugC.copy(tug.tip));
    const onShirt = Math.abs(tugC.x) < 0.13 * height && tugC.y > 0.47 * height && tugC.y < 0.76 * height;
    const length = tug.pull * (TUG_DROP + 0.03) * height;
    tug.cloth.visible = onShirt && length > 0.012 * height;
    if (tug.cloth.visible) {
      tugB.set(0, 1, 0.22).normalize();
      tug.cloth.material.color.set(clothColor()).multiplyScalar(0.6);
      tug.cloth.scale.set(0.07 * height, length, 0.045 * height);
      tug.cloth.quaternion.setFromUnitVectors(UP, tugB);
      tug.cloth.position.set(tugC.x, tugC.y - length / 2, 0.055 * height);
    }
  }
  // Losgerissen: Er springt in einem Bogen dorthin, wo mehr Platz ist, und bleibt am unteren Rand stehen
  function breakFree() {
    const rect = companion.getBoundingClientRect();
    if (press) { try { figureButton.releasePointerCapture(press.id); } catch { /* schon frei */ } }
    endTug();
    press = null;
    carry = null;
    skipClick = true;
    setTimeout(() => { skipClick = false; }, 2200);
    companion.classList.remove("is-carried");
    idleFor = 0;
    anticIn = Math.max(anticIn, 10);
    tease.count = 0;
    const floor = Math.max(0, window.innerHeight - rect.height);
    const maxLeft = Math.max(0, window.innerWidth - rect.width);
    const side = rect.left > maxLeft / 2 ? -1 : 1;
    const reach = Math.min(maxLeft * 0.42, 200 + Math.random() * 180);
    const target = THREE.MathUtils.clamp(rect.left + side * reach, 0, maxLeft);
    if (reduceMotion) { gesture = null; placeCompanion(target, floor, true); play("Idle", { fade: 0.3 }); wake(); return; }
    // Absprung nach oben, dann freier Fall: Flugzeit aus Höhe und Schwerkraft
    const up = -760;
    const fall = Math.max(0, floor - rect.top);
    const time = (-up + Math.sqrt(up * up + 2 * 3200 * fall)) / 3200;
    drop = { left: rect.left, top: rect.top, speed: up, vx: (target - rect.left) / Math.max(0.2, time), crash: false, side };
    gesture = "Jump";
    play(active?.actions.Jump ? "Jump" : "Idle", { once: true, fade: 0.12, timeScale: 1.3 });
    wake();
  }
  // Sturz: freier Fall; aus der Höhe landet die Figur in der Hocke und kippt um
  function runDrop(dt) {
    const floor = Math.max(0, window.innerHeight - companion.offsetHeight);
    drop.speed += 3200 * dt;
    drop.top += drop.speed * dt;
    if (drop.vx) {
      drop.left = THREE.MathUtils.clamp(drop.left + drop.vx * dt, 0, Math.max(0, window.innerWidth - companion.offsetWidth));
      // Mit festem Landeplatz: dort anhalten
      if (drop.goal !== undefined && (drop.vx > 0 ? drop.left >= drop.goal : drop.left <= drop.goal)) { drop.left = drop.goal; drop.vx = 0; }
    }
    if (drop.top < floor) { placeCompanion(drop.left, drop.top); return; }
    placeCompanion(drop.left, floor, true);
    const crash = drop.crash;
    drop = null;
    if (!crash) { gesture = null; play("Idle", { fade: 0.25 }); return; }
    // Der Spruch kommt genau im Moment des Aufpralls, nicht erst im Liegen
    if (DROP_LINES.length) { sound.say(DROP_LINES[dropLine % DROP_LINES.length], { force: true }); dropLine += 1; }
    fallOver({ from: 1.45 });
  }
  figureButton.addEventListener("pointerup", release);
  figureButton.addEventListener("pointercancel", release);
  figureButton.addEventListener("click", () => {
    if (skipClick) { skipClick = false; return; }
    poke();
  });

  // Wut: Kim ist ruhig, solange man ihn in Ruhe lässt. Antippen, Hochheben, Fallenlassen und schnelles Drehen machen ihn
  // wütender. Ist die Anzeige voll, muss er als Begleiter etwas kaputt machen (wut.js): Text zerschlagen, Buchstaben
  // verschieben, Bilder bemalen oder etwas klauen und damit wegrennen. Das leert die Anzeige zum Teil.
  const wut = setupWut();
  const WUT_LINES = ["kim_wut_1", "kim_wut_2", "kim_wut_3"];
  // furious: Die Anzeige war voll. Bis er etwas kaputt gemacht hat, klingt nichts ab.
  const mood = { anger: 0, calm: 0, line: 0, furious: false };
  let rage = null;
  function annoy(amount) {
    if (!wut.enabled) return;
    mood.anger = Math.min(100, mood.anger + amount);
    if (mood.anger >= 100) mood.furious = true;
    mood.calm = 0;
    wake();
  }
  // Die Anzeige sitzt fest unten rechts
  function showMood() { wut.meter(mood.furious ? 100 : mood.anger); }
  // Rahmen frei setzen, auch über den Bildrand hinaus
  function moveCompanion(left, top) {
    companion.style.left = `${left}px`;
    companion.style.top = `${top}px`;
    companion.style.bottom = "auto";
  }
  function startRage() {
    gesture = null;
    stunt = null;
    spin = 0;
    rage = { phase: "suchen", t: 0, target: null, loot: null, draw: null, tip: null, pos: null, side: 1, done: false, rise: 0, home: companion.getBoundingClientRect().left };
    if (reduceMotion) {
      // Ohne Bewegung: Der Schaden passiert an Ort und Stelle, die Beute ist sofort weg
      rage.target = wut.pick();
      if (rage.target) {
        rage.done = true;
        if (rage.target.pen) { const draw = wut.sketch(rage.target); draw?.set(1); draw?.done(); }
        vent();
        if (rage.loot) wut.loseLoot(rage.loot);
      } else { mood.furious = false; mood.anger = Math.max(0, mood.anger - 30); }
      rage = null;
    }
    wake();
  }
  function endRage() {
    if (!rage) return;
    if (rage.loot) wut.loseLoot(rage.loot);
    if (rage.draw) { rage.draw.set(1); rage.draw.done(); }
    else if (rage.target && !rage.done) wut.cancel(rage.target);
    wut.pen();
    rage = null;
    gesture = null;
  }
  // Der Moment, in dem etwas kaputtgeht (mit dem Stift: in dem er ansetzt)
  function vent() {
    sound.say(WUT_LINES[mood.line % WUT_LINES.length], { force: true });
    mood.line += 1;
    if (rage.target.kind === "klauen") rage.loot = wut.steal(rage.target);
    else if (!rage.target.pen) wut.wreck(rage.target);
    mood.furious = false;
    mood.anger = Math.max(0, mood.anger - 45);
    mood.calm = 0;
  }
  // Stift: Kims rechte Hand hält ihn ein Stück über der Spitze; der Rahmen folgt der Spitze, damit er mitkritzelt
  const PEN_GRIP = { x: 15, y: -27 };
  const PEN_HAND = { u: 0.33, v: 0.42 };
  function penBox(tip, width, height, floor) {
    return { left: tip.x + PEN_GRIP.x - PEN_HAND.u * width, top: Math.min(floor, tip.y + PEN_GRIP.y - PEN_HAND.v * height) };
  }
  // Der Stift ist ein kleines 3D-Modell (tools/figuren/stift.py): Spitze im Ursprung, Länge 1 entlang +Y.
  // Solange es nicht geladen ist, zeigt wut.js ersatzweise einen gezeichneten Stift.
  let pen3d = null;
  let penInk = null;
  const penTip = new THREE.Vector3();
  const penTurn = new THREE.Quaternion();
  if (wut.enabled) {
    loader.loadAsync(`${ROOT}assets/figuren/stift.glb?v=1`).then((gltf) => {
      pen3d = gltf.scene;
      pen3d.traverse((node) => { if (node.isMesh && node.material.name === "Farbe") penInk = node.material; if (node.isMesh) node.frustumCulled = false; });
      pen3d.visible = false;
      pivot.add(pen3d);
    }).catch(() => { /* dann bleibt es beim gezeichneten Stift */ });
  }
  // Bildschirmpunkt -> Punkt im Raum der Begleiter-Ansicht, depth vor der Figur (mit Perspektive)
  function companionPoint(x, y, depth, out) {
    const size = active.height / (companionFrame.head - companionFrame.feet);
    const middle = -companionFrame.feet * size;
    const distance = size / Math.tan(THREE.MathUtils.degToRad(COMPANION_FOV / 2));
    const box = companion.getBoundingClientRect();
    const near = (distance - depth) / distance;
    return out.set(
      size * (2 * ((x - box.left) / box.width) - 1) * (box.width / Math.max(1, box.height)) * near,
      middle + size * (1 - 2 * ((y - box.top) / Math.max(1, box.height))) * near,
      depth
    );
  }
  function applyPenArm() {
    if (!rage?.tip || !active) return;
    const height = active.height;
    tug.on = true;
    pivot.updateMatrixWorld(true);
    // Das Handgelenk sitzt ein Stück über der Spitze, die Spitze selbst genau auf dem Strich
    companionPoint(rage.tip.x + PEN_GRIP.x, rage.tip.y + PEN_GRIP.y, 0.2 * height, tugT);
    reachArm(active, "Right", rage.phase === "hoch" ? THREE.MathUtils.smoothstep(rage.t, 0, 0.3) : 1);
    if (!pen3d) return;
    const hand = active.model.getObjectByName("RightHand");
    const fore = active.model.getObjectByName("RightForeArm");
    if (!hand || !fore) return;
    // Der Stift läuft von der Spitze durch die Faust (ein Stück hinter dem Handgelenk in Armrichtung)
    hand.updateWorldMatrix(true, false);
    hand.getWorldPosition(tugA);
    fore.getWorldPosition(tugB);
    tugA.addScaledVector(tugC.copy(tugA).sub(tugB).normalize(), 0.055 * height);
    companionPoint(rage.tip.x, rage.tip.y, 0.13 * height, penTip);
    tugC.copy(tugA).sub(penTip).normalize();
    pivot.getWorldQuaternion(tugP);
    pen3d.quaternion.copy(tugP.invert()).multiply(penTurn.setFromUnitVectors(UP, tugC));
    pivot.worldToLocal(pen3d.position.copy(penTip));
    pen3d.scale.setScalar(0.26 * height);
    if (penInk && rage.tip.color) penInk.color.set(rage.tip.color);
    pen3d.visible = true;
  }
  function runRage(dt) {
    calmFor = 0;
    idleFor = 0;
    rage.t += dt;
    const width = companion.offsetWidth;
    const height = companion.offsetHeight;
    const floor = Math.max(0, window.innerHeight - height);
    const maxLeft = Math.max(0, window.innerWidth - width);
    const box = companion.getBoundingClientRect();
    // Die Ecke unten rechts gehört Anzeige und Knöpfen: Dort bleibt er nicht stehen
    const clearOfCorner = (left) => Math.min(left, Math.max(0, window.innerWidth - (window.innerWidth <= 760 ? 200 : 290) - width * 0.8));
    const calmDown = () => {
      rage = null;
      gesture = null;
      play("Idle", { fade: 0.3 });
      placeCompanion(clearOfCorner(companion.getBoundingClientRect().left), floor, true);
    };
    if (rage.phase === "suchen") {
      const target = wut.pick();
      if (!target) {
        // Nichts Greifbares im Bild: Er stampft auf der Stelle und beruhigt sich ein Stück
        if (rage.t > 1.2) { mood.furious = false; mood.anger = Math.max(0, mood.anger - 30); calmDown(); doGesture("Jump"); }
        return;
      }
      rage.target = target;
      rage.phase = "hin";
      rage.t = 0;
      play("Run", { fade: 0.2, timeScale: 1.25 });
    }
    if (rage.phase === "hin") {
      if (!wut.visible(rage.target)) { wut.cancel(rage.target); rage.target = null; rage.phase = "suchen"; rage.t = 0; return; }
      const goal = wut.rect(rage.target);
      const goalLeft = THREE.MathUtils.clamp(goal.left + goal.width / 2 - width / 2, 0, maxLeft);
      const gap = goalLeft - box.left;
      const step = 560 * dt;
      if (Math.abs(gap) > 2) rage.side = Math.sign(gap);
      pivot.rotation.y = damp(pivot.rotation.y, rage.side * 1.15, 10, dt);
      if (Math.abs(gap) <= step + 2 && rage.target.pen) {
        // Mit dem Stift: hochspringen, ansetzen und wild drauflos kritzeln
        moveCompanion(goalLeft, floor);
        rage.draw = wut.sketch(rage.target);
        if (!rage.draw) { calmDown(); return; }
        rage.draw.set(0);
        rage.done = true;
        rage.start = rage.draw.at(0);
        rage.tip = { x: goalLeft + PEN_HAND.u * width - PEN_GRIP.x, y: floor + PEN_HAND.v * height - PEN_GRIP.y, color: rage.start.color };
        rage.pos = { left: goalLeft, top: floor };
        rage.from = { left: goalLeft, top: floor };
        rage.phase = "hoch";
        rage.t = 0;
        gesture = "Hang";
        play(active?.actions.Hang ? "Hang" : "Idle", { fade: 0.15 });
        vent();
      } else if (Math.abs(gap) <= step + 2) {
        moveCompanion(goalLeft, floor);
        // Sprunghöhe: so hoch, dass sein Oberkörper die Stelle erreicht
        rage.rise = THREE.MathUtils.clamp(floor + height * 0.4 - (goal.top + goal.height / 2), 30, Math.max(30, floor - 70));
        rage.phase = "sprung";
        rage.t = 0;
        rage.done = false;
        gesture = "Jump";
        play(active?.actions.Jump ? "Jump" : "Idle", { once: true, fade: 0.12, timeScale: 1.5 });
      } else moveCompanion(box.left + Math.sign(gap) * step, floor);
    } else if (rage.phase === "hoch") {
      const k = Math.min(1, rage.t / 0.32);
      const eased = 1 - (1 - k) * (1 - k);
      const goal = penBox(rage.start, width, height, floor);
      rage.pos.left = rage.from.left + (goal.left - rage.from.left) * eased;
      rage.pos.top = rage.from.top + (goal.top - rage.from.top) * eased;
      moveCompanion(rage.pos.left, rage.pos.top);
      pivot.rotation.y = damp(pivot.rotation.y, 0.2, 8, dt);
      // Der Stift ist schon in der Hand: Seine Spitze wandert mit ihm nach oben
      rage.tip = { x: rage.pos.left + PEN_HAND.u * width - PEN_GRIP.x, y: rage.pos.top + PEN_HAND.v * height - PEN_GRIP.y, color: rage.tip.color };
      if (!pen3d) wut.pen(rage.tip.x, rage.tip.y, rage.tip.color);
      if (k >= 1) { rage.phase = "kritzeln"; rage.t = 0; }
    } else if (rage.phase === "kritzeln") {
      const length = rage.target.kind === "streichen" ? 0.9 : rage.target.kind === "malen" ? 1.7 : 1.4;
      const progress = Math.min(1, rage.t / length);
      rage.draw.set(progress);
      rage.tip = rage.draw.at(progress);
      const goal = penBox(rage.tip, width, height, floor);
      rage.pos.left = damp(rage.pos.left, goal.left, 18, dt);
      rage.pos.top = damp(rage.pos.top, goal.top, 18, dt);
      moveCompanion(rage.pos.left, rage.pos.top);
      pivot.rotation.y = damp(pivot.rotation.y, 0.2, 8, dt);
      if (!pen3d) wut.pen(rage.tip.x, rage.tip.y, rage.tip.color);
      if (progress >= 1) {
        // Fertig: Stift weg, er fällt zurück auf den Boden
        rage.draw.done();
        wut.pen();
        const from = companion.getBoundingClientRect();
        rage = null;
        const land = clearOfCorner(THREE.MathUtils.clamp(from.left, 0, maxLeft));
        drop = { left: from.left, top: from.top, speed: -180, vx: (land - from.left) / 0.45, goal: land, crash: false, side: Math.sign(land - from.left) || 0 };
      }
    } else if (rage.phase === "sprung") {
      const k = Math.min(1, rage.t / 0.85);
      moveCompanion(box.left, floor - rage.rise * 4 * k * (1 - k));
      pivot.rotation.y = damp(pivot.rotation.y, 0.2, 8, dt);
      if (!rage.done && k >= 0.5) { rage.done = true; vent(); }
      if (rage.loot) wut.moveLoot(rage.loot, box.left + width / 2, box.top + height * 0.14);
      if (k >= 1) {
        if (rage.loot) {
          // Mit der Beute zur näheren Seite hinaus
          rage.phase = "flucht";
          rage.t = 0;
          rage.side = box.left + width / 2 < window.innerWidth / 2 ? -1 : 1;
          gesture = null;
          play("Run", { fade: 0.15, timeScale: 1.3 });
        } else calmDown();
      }
    } else if (rage.phase === "flucht") {
      const left = box.left + rage.side * 640 * dt;
      moveCompanion(left, floor);
      pivot.rotation.y = damp(pivot.rotation.y, rage.side * 1.15, 10, dt);
      wut.moveLoot(rage.loot, left + width / 2, floor + height * 0.14);
      if (left < -width - 40 || left > window.innerWidth + 40) {
        wut.loseLoot(rage.loot);
        rage.loot = null;
        rage.phase = "weg";
        rage.t = 0;
      }
    } else if (rage.phase === "weg") {
      if (rage.t > 2.2) { rage.phase = "zurueck"; rage.t = 0; play("Walk", { fade: 0.1 }); }
    } else {
      // Ohne Beute schlendert er wieder herein, zurück an seinen Platz
      const goalLeft = clearOfCorner(THREE.MathUtils.clamp(rage.home, 0, maxLeft));
      const left = box.left - rage.side * 230 * dt;
      pivot.rotation.y = damp(pivot.rotation.y, -rage.side * 1.15, 10, dt);
      if ((rage.side < 0 && left >= goalLeft) || (rage.side > 0 && left <= goalLeft)) { moveCompanion(goalLeft, floor); calmDown(); }
      else moveCompanion(left, floor);
    }
  }

  // Ansichten: Lab (Startseite) oder Begleiter
  let heroVisible = false;
  let mode = null;
  let editing = false;
  let heroYaw = 0;
  let walkIn = null;
  let leave = null;
  let leaveHidden = false;
  // Schwindel: Wer die Figur auf der Bühne schnell dreht, hört beim ersten und zweiten Mal einen Spruch. Beim dritten Mal
  // haut sie ab: rechts aus dem Bild, eine Sekunde weg, lugt um die Ecke und rennt zurück aufs Podest.
  const dizzy = { energy: 0, last: 0, count: 0, quietUntil: 0 };
  let flee = null;
  const LEAN_AXIS = new THREE.Vector3(0, 0, 1);
  const clock = new THREE.Clock();
  let frameRequest = 0;
  const companionFrame = { feet: -0.9, head: 0.84 };

  // Ausschnitte im Lab: k = Figurhöhe im Verhältnis zur Bühnenhöhe, a = Ankerpunkt an der Figur (0 Füße, 1 Kopf), ay = Höhe des Ankers auf der Bühne
  const FOCUS_WIDE = {
    ganz: { k: 0.44, a: 0, ay: 0.76 },
    kopf: { k: 1.2, a: 0.86, ay: 0.44 },
    oberkoerper: { k: 0.72, a: 0.6, ay: 0.48 },
    beine: { k: 0.64, a: 0.26, ay: 0.56 },
    schuhe: { k: 0.98, a: 0.03, ay: 0.66 },
    raus: { k: 0.36, a: 0, ay: 0.78 }
  };
  const FOCUS_NARROW = {
    ganz: { k: 0.46, a: 0, ay: 0.9 },
    kopf: { k: 1.3, a: 0.86, ay: 0.5 },
    oberkoerper: { k: 0.85, a: 0.6, ay: 0.52 },
    beine: { k: 0.75, a: 0.26, ay: 0.6 },
    schuhe: { k: 1.1, a: 0.03, ay: 0.7 },
    raus: { k: 0.34, a: 0, ay: 0.88 }
  };
  let focusName = "ganz";
  const view = { k: FOCUS_WIDE.ganz.k, a: 0, ay: FOCUS_WIDE.ganz.ay, x: null };
  const focusTable = (rect) => rect.width / rect.height < 1.1 ? FOCUS_NARROW : FOCUS_WIDE;
  function setFocus(name) {
    focusName = FOCUS_WIDE[name] ? name : "ganz";
    stage?.classList.toggle("is-zoomed", focusName !== "ganz");
    if (reduceMotion && lab) Object.assign(view, focusTable(lab.getBoundingClientRect())[focusName]);
    wake();
  }
  const thumbCamera = new THREE.PerspectiveCamera(22, 1, 0.01, 50);

  const rectOf = (element) => {
    const rect = element.getBoundingClientRect();
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height, bottom: rect.bottom, right: rect.right };
  };
  const visibleRect = (rect) => !(rect.bottom < 0 || rect.top > window.innerHeight || rect.right < 0 || rect.left > window.innerWidth || rect.width < 2 || rect.height < 2);
  function setViewport(rect) {
    const y = window.innerHeight - rect.bottom;
    renderer.setViewport(rect.left, y, rect.width, rect.height);
    renderer.setScissor(rect.left, y, rect.width, rect.height);
    renderer.setScissorTest(true);
  }

  // Begleiter: Kamera auf die Figur gerichtet
  const COMPANION_FOV = camera.fov;
  function drawCompanion(rect) {
    if (!active || !pivot.visible || !visibleRect(rect)) return;
    const scale = active.height / (companionFrame.head - companionFrame.feet);
    const target = -companionFrame.feet * scale;
    const half = Math.tan(THREE.MathUtils.degToRad(COMPANION_FOV / 2));
    const distance = scale / half;
    // Gedachter großer Ausschnitt um den Rahmen; gezeichnet wird, was davon im Fenster liegt
    const padX = rect.height * 1.25;
    const padY = rect.height * 0.3;
    const fullW = rect.width + 2 * padX;
    const fullH = rect.height + 2 * padY;
    const left = Math.max(0, rect.left - padX);
    const top = Math.max(0, rect.top - padY);
    const right = Math.min(window.innerWidth, rect.right + padX);
    const bottom = Math.min(window.innerHeight, rect.bottom + padY);
    if (right - left < 2 || bottom - top < 2) return;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half * fullH / rect.height));
    camera.aspect = fullW / fullH;
    camera.position.set(0, target, distance);
    camera.lookAt(0, target, 0);
    camera.setViewOffset(fullW, fullH, left - (rect.left - padX), top - (rect.top - padY), right - left, bottom - top);
    camera.updateProjectionMatrix();
    setViewport({ left, bottom, width: right - left, height: bottom - top });
    // Kunststücke und Tragen wirken nur auf das Bild, nicht auf den Stand der Figur
    const lean = hang.angle;
    const grip = active.height * 0.93;
    pivot.rotation.y += spin;
    pivot.rotation.z = lean;
    pivot.position.x += Math.sin(lean) * grip;
    const tugDown = tug.on ? tug.pull * TUG_DROP * active.height : 0;
    pivot.position.y += hang.lift + grip - Math.cos(lean) * grip - tugDown;
    renderer.render(scene, camera);
    pivot.position.x -= Math.sin(lean) * grip;
    pivot.position.y -= hang.lift + grip - Math.cos(lean) * grip - tugDown;
    pivot.rotation.z = 0;
    pivot.rotation.y -= spin;
    camera.clearViewOffset();
    camera.fov = COMPANION_FOV;
  }

  // Lab: Bildausschnitt berechnen, Hintergrund verschieben, Figur und Torsäule zeichnen
  let lastTransform = "";
  let lastBlur = -1;
  function labLayout(rect) {
    // Rennt die Figur weg, bleibt der Ausschnitt dort stehen, wo sie losgelaufen ist
    const at = flee ? flee.anchor : labPos;
    const feet = toImage(at);
    const head = toImage(projected.set(at.x, at.y + (active?.height || 1.8) * LAB.scale, at.z));
    const charHeight = Math.max(0.02, feet.y - head.y);
    // Nie kleiner als bildschirmfüllend, damit auch sehr breite Fenster keinen Rand zeigen
    const dispH = Math.max((view.k * rect.height) / charHeight, rect.height, rect.width / LAB.aspect);
    const dispW = dispH * LAB.aspect;
    const anchorX = view.x ?? feet.x;
    const anchorY = feet.y - view.a * charHeight;
    let left = rect.width / 2 - anchorX * dispW;
    let top = view.ay * rect.height - anchorY * dispH;
    left = Math.min(0, Math.max(rect.width - dispW, left));
    top = Math.min(0, Math.max(rect.height - dispH, top));
    return { left, top, dispW, dispH, feet, charHeight };
  }
  // Start genau dort, wo das Bild ohne 3D steht (object-fit: cover, 37 % 76 %), dann sanft heranfahren
  function initView(rect) {
    const feet = toImage(feetHome);
    const head = toImage(projected.set(feetHome.x, feetHome.y + (active?.height || 1.8) * LAB.scale, feetHome.z));
    const charHeight = feet.y - head.y;
    const scale = Math.max(rect.width / LAB.width, rect.height / LAB.height);
    const dispW = LAB.width * scale;
    const dispH = LAB.height * scale;
    const left = (rect.width - dispW) * 0.37;
    const top = (rect.height - dispH) * 0.76;
    view.k = (charHeight * dispH) / rect.height;
    view.a = 0;
    view.ay = (top + feet.y * dispH) / rect.height;
    view.x = reduceMotion ? null : (rect.width / 2 - left) / dispW;
    if (reduceMotion) Object.assign(view, focusTable(rect).ganz, { x: null });
  }
  function drawLab(rect) {
    const layout = labLayout(rect);
    if (labImage) {
      const transform = `translate3d(${layout.left.toFixed(1)}px, ${layout.top.toFixed(1)}px, 0) scale(${(layout.dispW / LAB.width).toFixed(5)})`;
      if (transform !== lastTransform) { labImage.style.transform = transform; lastTransform = transform; }
      const base = focusTable(rect).ganz.k;
      const blur = Math.round(Math.max(0, Math.min(3, (view.k / base - 1.8) * 1.6)) * 4) / 4;
      if (blur !== lastBlur) { labImage.style.filter = blur ? `blur(${blur}px)` : ""; lastBlur = blur; }
    }
    if (!visibleRect(rect)) return;
    setViewport(rect);
    if (active && pivot.visible) {
      labCamera.aspect = LAB.aspect;
      labCamera.setViewOffset(layout.dispW, layout.dispH, -layout.left, -layout.top, rect.width, rect.height);
      labCamera.updateProjectionMatrix();
      renderer.render(scene, labCamera);
    }
    const s = layout.dispW / LAB.width;
    const [x0, y0, x1, y1] = LAB.front;
    front.scale.set((x1 - x0) * s, (y1 - y0) * s, 1);
    front.position.set(layout.left + ((x0 + x1) / 2) * s, -(layout.top + ((y0 + y1) / 2) * s), 0);
    frontCamera.left = 0;
    frontCamera.right = rect.width;
    frontCamera.top = 0;
    frontCamera.bottom = -rect.height;
    frontCamera.updateProjectionMatrix();
    renderer.render(frontScene, frontCamera);
  }

  let lastScroll = window.scrollY;
  let scrollSpeed = 0;
  let scrollDir = 1;
  let calmFor = 0;
  let idleFor = 0;
  let anticIn = 9;
  const greetSeen = new Set();
  const inView = new Set();
  // Der innerste Abschnitt in der Bildschirmmitte, der bei diesem Besuch noch nicht dran war.
  // Verlässt ein Abschnitt die Mitte, ist er beim nächsten Mal wieder dran, auch beim Hochscrollen.
  const nextSection = () => {
    let pick = null;
    for (const section of inView) if (!greetSeen.has(section) && (!pick || pick.contains(section))) pick = section;
    return pick;
  };
  const damp = (value, targetValue, lambda, dt) => THREE.MathUtils.lerp(value, targetValue, 1 - Math.exp(-lambda * dt));
  const tangent = new THREE.Vector3();

  function tick() {
    frameRequest = 0;
    const dt = Math.min(clock.getDelta(), 0.05);
    const dy = window.scrollY - lastScroll;
    lastScroll = window.scrollY;
    scrollSpeed = damp(scrollSpeed, dt > 0 ? Math.abs(dy) / dt : 0, 10, dt);
    if (dy !== 0) scrollDir = Math.sign(dy);

    if (mode === "hero") {
      const rect = lab ? lab.getBoundingClientRect() : null;
      const table = rect ? focusTable(rect) : FOCUS_WIDE;
      if (leave) {
        // Abgang: vom Podest, durch die Gasse, mittig durchs Tor
        // Tempo mit der Figurgröße skaliert, damit die Schritte nicht rutschen
        const walking = leave.s < 2.2 * LAB.scale;
        const target = (walking ? 1.4 : 4.2) * LAB.scale;
        leave.speed = damp(leave.speed, target, 2.6, dt);
        leave.s += leave.speed * dt;
        if (!walking && active?.currentName !== "Run") play("Run", { fade: 0.35, timeScale: 1.05 });
        const u = Math.min(1, leave.s / exitLength);
        labPos.copy(exitCurve.getPointAt(u));
        exitCurve.getTangentAt(u, tangent);
        labYaw = damp(labYaw, Math.atan2(tangent.x, tangent.z), 8, dt);
        const focus = table.raus;
        view.k = damp(view.k, focus.k, 1.6, dt);
        view.a = damp(view.a, focus.a, 1.6, dt);
        view.ay = damp(view.ay, focus.ay, 1.6, dt);
        const feetX = toImage(labPos).x;
        view.x = damp(view.x ?? feetX, feetX, 3.4, dt);
        if (u >= 1) finishLeave();
      } else if (flee) {
        runFlee(dt, rect, table);
      } else {
        const focus = table[editing ? focusName : "ganz"];
        view.k = damp(view.k, focus.k, 5, dt);
        view.a = damp(view.a, focus.a, 5, dt);
        view.ay = damp(view.ay, focus.ay, 5, dt);
        if (view.x !== null) { view.x = damp(view.x, toImage(labPos).x, 4, dt); if (Math.abs(view.x - toImage(labPos).x) < 0.0005) view.x = null; }
        labYaw = damp(labYaw, faceCamera + heroYaw, 9, dt);
        idleFor += dt;
        if (idleFor > 30 && !editing) { idleFor = -1e9; sound.say("warten", { once: true }); }
        runStunt(dt);
      }
      pivot.position.copy(labPos);
      pivot.rotation.set(0, labYaw + (leave || flee ? 0 : spin), 0);
      if (flee?.lean) pivot.rotateOnWorldAxis(LEAN_AXIS, flee.lean);
    } else if (walkIn) {
      walkIn.elapsed += dt;
      const progress = Math.min(1, walkIn.elapsed / walkIn.duration);
      pivot.position.set(THREE.MathUtils.lerp(walkIn.from, walkIn.to, progress), 0, 0);
      pivot.rotation.y = damp(pivot.rotation.y, walkIn.yaw, 10, dt);
      if (progress >= 1) {
        const done = walkIn.done;
        walkIn = null;
        done?.();
      }
    } else if (mode === "companion") {
      // Liegt die Figur, reicht ihre Greiffläche bis dorthin, wo sie liegt
      const down = stunt?.name === "Fall" && !carry ? (stunt.yaw < 0 ? "is-down-right" : "is-down-left") : "";
      if (down !== downClass) {
        if (downClass) companion.classList.remove(downClass);
        if (down) companion.classList.add(down);
        downClass = down;
      }
      // Am Griff: die Figur pendelt der Bewegung nach; losgelassen schwingt sie aus und setzt auf
      const leanTo = carry && carry.step < 3 ? THREE.MathUtils.clamp(-carry.vx * 0.0011, -0.75, 0.75) : 0;
      hang.omega += ((leanTo - hang.angle) * (carry ? 55 : 120) - hang.omega * (carry ? 6 : 14)) * dt;
      hang.angle += hang.omega * dt;
      hang.lift = damp(hang.lift, carry ? active?.height * 0.07 || 0 : 0, carry ? 12 : 9, dt);
      if (carry) {
        runHang();
        if (carry) carry.vx = damp(carry.vx, 0, 6, dt);
        calmFor = 0;
        idleFor = 0;
        pivot.rotation.y = damp(pivot.rotation.y, 0.2, 8, dt);
      } else if (drop) {
        calmFor = 0;
        idleFor = 0;
        if (drop.side) pivot.rotation.y = damp(pivot.rotation.y, drop.side * 0.9, 10, dt);
        runDrop(dt);
      } else if (rage) {
        runRage(dt);
      } else if (mood.furious && wut.enabled && !stunt && active) {
        startRage();
      } else if (scrollSpeed > 60 && !reduceMotion) {
        calmFor = 0;
        idleFor = 0;
        anticIn = Math.max(anticIn, 5);
        stunt = null;
        spin = 0;
        if (gesture) gesture = null;
        play(scrollSpeed > 1900 ? "Run" : "Walk", { timeScale: THREE.MathUtils.clamp(scrollSpeed / 750, 0.75, 1.5), fade: 0.25 });
        pivot.rotation.y = damp(pivot.rotation.y, scrollDir > 0 ? 1.15 : -1.15, 8, dt);
      } else {
        calmFor += dt;
        idleFor += dt;
        runStunt(dt);
        if (!gesture && active?.currentName !== "Idle") play("Idle", { fade: 0.45 });
        pivot.rotation.y = damp(pivot.rotation.y, stunt?.yaw ?? 0.38, stunt?.yaw ? 7 : 5, dt);
        if (calmFor > 0.45 && !gesture && !sound.busy) {
          const section = nextSection();
          if (section) {
            greetSeen.add(section);
            const line = LINES[active?.id]?.[section.id];
            if (!(line && sound.say(line))) doGesture("Wave");
          }
        }
        if (idleFor > 40) { idleFor = -1e9; sound.say("warten", { once: true }); }
        // Ab und zu ein Kunststück von selbst, ohne Ton häufiger
        if (!gesture && !stunt && !sound.busy && !reduceMotion && calmFor > 2) {
          anticIn -= dt;
          if (anticIn <= 0) {
            anticIn = (sound.on ? 26 : 12) + Math.random() * (sound.on ? 14 : 9);
            antic();
          }
        }
      }
    }

    shadow.visible = mode === "hero" && !(flee?.lean > 0.02);
    if (wut.enabled) {
      // Fünf Sekunden Ruhe, dann klingt die Wut langsam ab
      mood.calm += dt;
      if (!rage && !carry && !mood.furious && mood.calm > 5) mood.anger = Math.max(0, mood.anger - 3.5 * dt);
      showMood();
    }
    active?.mixer.update(dt);
    if (mode === "companion" && carry?.step === 3 && active && !reduceMotion) applyTug();
    else if (mode === "companion" && (rage?.phase === "hoch" || rage?.phase === "kritzeln")) applyPenArm();
    else if (tug.on) endTug();
    renderView();
    if (mode) frameRequest = requestAnimationFrame(tick);
  }
  function renderView() {
    pivot.scale.setScalar(mode === "hero" ? LAB.scale : 1);
    renderer.setScissorTest(false);
    renderer.clear();
    // Erst wenn die Figur steht, übernimmt das Skript das Werkstattbild. Vorher füllt es per CSS den Bildschirm.
    if (mode === "hero" && lab) { if (lab.classList.contains("is-live")) drawLab(rectOf(lab)); }
    else if (mode === "companion") drawCompanion(rectOf(companion));
  }
  function wake() {
    if (!frameRequest && mode && !document.hidden) {
      clock.getDelta();
      frameRequest = requestAnimationFrame(tick);
    }
  }

  function updateMode() {
    // Der Begleiter kommt bei allen mit, auch ohne Charakter-Editor
    const wantCompanion = !editing && !leave && !flee && !heroVisible;
    const next = lab && (heroVisible || editing || leave || flee) ? "hero" : wantCompanion ? "companion" : null;
    if (next === mode) { wake(); return; }
    const previous = mode;
    mode = next;
    companion.hidden = mode !== "companion";
    if (mode !== "companion") endRage();
    if (mode === "companion") restoreCompanion();
    else if (carry || drop) { carry = null; press = null; drop = null; companion.classList.remove("is-carried"); }
    // Im Lab liegt die Figur unter Text und Knöpfen, als Begleiter darüber
    canvas.dataset.layer = mode === "hero" ? "lab" : "";
    if (mode === "companion") {
      if (active?.id !== state.aktiv) show(state.aktiv);
      gesture = null;
      pivot.visible = true;
      idleFor = 0;
      if (!reduceMotion && previous !== "companion") {
        pivot.position.set(-1.4, 0, 0);
        pivot.rotation.y = 1.3;
        play("Walk", { fade: 0.2 });
        walkIn = { from: -1.4, to: 0, elapsed: 0, duration: 1.5, yaw: 1.3, done: () => play("Idle", { fade: 0.5 }) };
      } else {
        pivot.position.set(0, 0, 0);
        pivot.rotation.y = 0.38;
        play("Idle", { fade: 0.2 });
      }
    } else if (mode === "hero" && !leave && !flee) {
      walkIn = null;
      labPos.copy(feetHome);
      pivot.position.copy(labPos);
      pivot.visible = !leaveHidden && Boolean(active);
      play("Idle", { fade: 0.2 });
    }
    if (!mode) {
      renderer.setScissorTest(false);
      renderer.clear();
    }
    wake();
  }

  // Schwindel: Drehtempo spüren. Die Wucht klingt in einer halben Sekunde ab; gemächliches Drehen löst nichts aus.
  function feelSpin(amount) {
    const now = performance.now();
    dizzy.energy = dizzy.energy * Math.exp(-(now - dizzy.last) / 500) + amount;
    dizzy.last = now;
    if (dizzy.energy < 3 || now < dizzy.quietUntil || flee || leave || mode !== "hero" || !active) return;
    dizzy.energy = 0;
    dizzy.quietUntil = now + 4200;
    dizzy.count += 1;
    annoy(24);
    idleFor = 0;
    if (dizzy.count < 3) { sound.say(`drehen_${dizzy.count}`, { force: true }); return; }
    dizzy.count = 0;
    if (reduceMotion || !lab) { sound.say("drehen_3", { force: true }); return; }
    startFlee();
  }
  function startFlee() {
    gesture = null;
    stunt = null;
    spin = 0;
    heroYaw = 0;
    flee = { phase: "ruck", s: 0, speed: 1.6 * LAB.scale, t: 0, lean: 0, anchor: labPos.clone(), hidden: false };
    view.x = toImage(labPos).x;
    sound.say("drehen_3", { force: true });
    // Erst ein Ruck, dann stürmt sie wütend los
    if (active?.actions.HitReaction) play("HitReaction", { once: true, fade: 0.1 });
    heroSection?.classList.add("is-fleeing");
    updateMode();
  }
  function endFlee(greet = true) {
    flee = null;
    labPos.copy(feetHome);
    pivot.visible = !leaveHidden && Boolean(active);
    heroSection?.classList.remove("is-fleeing");
    play("Idle", { fade: 0.3 });
    if (greet) sound.say("zurueck_1", { force: true });
    updateMode();
  }
  function runFlee(dt, rect, table) {
    const focus = table.ganz;
    view.k = damp(view.k, focus.k, 5, dt);
    view.a = damp(view.a, focus.a, 5, dt);
    view.ay = damp(view.ay, focus.ay, 5, dt);
    // Rechter Bildrand und Körperhöhe in Bildanteilen (Breite)
    const layout = labLayout(rect);
    const edge = (rect.width - layout.left) / layout.dispW;
    const tall = layout.charHeight / LAB.aspect;
    const place = (s) => {
      const u = THREE.MathUtils.clamp(s / exitLength, 0, 1);
      labPos.copy(exitCurve.getPointAt(u));
      exitCurve.getTangentAt(u, tangent);
    };
    flee.t += dt;
    if (flee.phase === "ruck") {
      labYaw = damp(labYaw, faceCamera, 12, dt);
      if (flee.t > 0.34) { flee.phase = "raus"; flee.t = 0; play("Run", { fade: 0.15, timeScale: 1.35 }); }
    } else if (flee.phase === "raus") {
      flee.speed = damp(flee.speed, 5.6 * LAB.scale, 4, dt);
      flee.s += flee.speed * dt;
      place(flee.s);
      labYaw = damp(labYaw, Math.atan2(tangent.x, tangent.z), 10, dt);
      if (toImage(labPos).x > edge + 0.45 * tall || flee.s >= exitLength) {
        flee.phase = "weg";
        flee.t = 0;
        flee.hidden = true;
        pivot.visible = false;
      }
    } else if (flee.phase === "weg") {
      // Eine Sekunde weg, der Spruch darf ausreden
      if (flee.t >= 1 && (!sound.busy || flee.t > 3)) {
        // Füße knapp außerhalb des Bildrands, der Oberkörper neigt sich ins Bild
        let s = Math.min(flee.s, exitLength);
        for (; s > 0; s -= 0.04) { place(s); if (toImage(labPos).x <= edge + 0.2 * tall) break; }
        flee.s = Math.max(0, s);
        flee.phase = "spickeln";
        flee.t = 0;
        flee.hidden = false;
        pivot.visible = true;
        labYaw = faceCamera - 0.35;
        play("Idle", { fade: 0 });
      }
    } else if (flee.phase === "spickeln") {
      flee.lean = damp(flee.lean, 0.5, 9, dt);
      labYaw = damp(labYaw, faceCamera - 0.35, 8, dt);
      if (flee.t > 1.35) { flee.phase = "zurueck"; flee.t = 0; flee.speed = 1.2 * LAB.scale; play("Run", { fade: 0.2, timeScale: 1.05 }); }
    } else {
      flee.lean = damp(flee.lean, 0, 12, dt);
      if (flee.lean < 0.01) flee.lean = 0;
      // Die letzten Schritte aufs Podest im Gehen
      const walking = flee.s < 1.6 * LAB.scale;
      flee.speed = damp(flee.speed, (walking ? 1.5 : 4.6) * LAB.scale, walking ? 5 : 3.2, dt);
      if (walking && active?.currentName !== "Walk") play("Walk", { fade: 0.3, timeScale: 1.1 });
      flee.s -= flee.speed * dt;
      place(Math.max(0, flee.s));
      labYaw = damp(labYaw, Math.atan2(-tangent.x, -tangent.z), 10, dt);
      if (flee.s <= 0) endFlee();
    }
  }

  // Abgang nach „Fertig“
  // goto: Adresse, die nach dem Lauf durchs Tor geöffnet wird (Spielwiese); ohne goto geht es zum ersten Abschnitt
  let leaveGoto = "";
  function startLeave(goto = "") {
    if (flee) endFlee(false);
    leaveGoto = goto;
    const target = document.querySelector("main > section[id]");
    const goOn = () => { if (goto) window.location.href = goto; else target?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" }); };
    if (reduceMotion || !lab) { goOn(); return; }
    heroSection?.classList.add("is-leaving");
    gesture = null;
    heroYaw = 0;
    play("Walk", { fade: 0.3 });
    leave = { s: 0, speed: 0.6 };
    view.x = toImage(labPos).x;
    updateMode();
  }
  function finishLeave() {
    leave = null;
    leaveHidden = true;
    pivot.visible = false;
    if (leaveGoto) { window.location.href = leaveGoto; return; }
    const target = document.querySelector("main > section[id]");
    target?.scrollIntoView({ behavior: "smooth" });
    setTimeout(() => {
      // Zurück auf das Podest, für den Fall, dass man wieder nach oben scrollt
      leaveHidden = false;
      labPos.copy(feetHome);
      labYaw = faceCamera;
      view.x = null;
      heroSection?.classList.remove("is-leaving");
      if (mode === "hero") { pivot.visible = true; play("Idle", { fade: 0 }); }
      updateMode();
    }, 1400);
    updateMode();
  }

  window.addEventListener("resize", () => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (mode === "companion") restoreCompanion();
    wake();
  });
  window.addEventListener("scroll", wake, { passive: true });
  for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, () => { idleFor = 0; }, { passive: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });

  const watch = lab || stage;
  if (watch) {
    new IntersectionObserver(([entry]) => {
      heroVisible = entry.isIntersecting;
      updateMode();
    }, { threshold: 0.12 }).observe(watch);
  }
  // Abschnitte: Was gerade in der Bildschirmmitte liegt, bekommt seine Zeile, bei jedem Ankommen neu
  // (die vier Stationen von „Mein Weg" liegen eine Ebene tiefer in .story)
  const sections = document.querySelectorAll("main section[id]");
  if (sections.length) {
    const greeter = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) inView.add(entry.target);
        else { inView.delete(entry.target); greetSeen.delete(entry.target); }
      }
      wake();
    }, { rootMargin: "-42% 0px -42% 0px", threshold: 0 });
    sections.forEach((section) => greeter.observe(section));
  }
  // Bühne: drehen mit Ziehen oder Pfeiltasten
  let editor = null;
  if (stage) {
    stage.tabIndex = 0;
    stage.setAttribute("role", "img");
    stage.setAttribute("aria-label", "3D-Spielfigur. Antippen zum Sprechen, ziehen oder Pfeiltasten zum Drehen.");
    let dragX = null;
    let dragged = 0;
    let pressedAt = 0;
    stage.addEventListener("dragstart", (event) => event.preventDefault());
    stage.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      dragX = event.clientX;
      dragged = 0;
      pressedAt = performance.now();
      stage.setPointerCapture(event.pointerId);
      stage.classList.add("is-dragging");
    });
    stage.addEventListener("pointermove", (event) => {
      if (dragX === null) return;
      const turn = (event.clientX - dragX) * 0.012;
      // Auf der Flucht lässt sie sich nicht aufhalten
      if (!flee) heroYaw += turn;
      feelSpin(Math.abs(turn));
      dragged += Math.abs(event.clientX - dragX);
      dragX = event.clientX;
      wake();
    });
    const stopDrag = () => { dragX = null; stage.classList.remove("is-dragging"); };
    stage.addEventListener("pointerup", () => {
      // Kurz angetippt statt gedreht: die Figur antwortet
      if (dragX !== null && dragged < 6 && performance.now() - pressedAt < 450 && active && !leave && !flee) poke();
      stopDrag();
    });
    stage.addEventListener("pointercancel", stopDrag);
    stage.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        if (!flee) heroYaw += event.key === "ArrowRight" ? 0.35 : -0.35;
        feelSpin(0.35);
        wake();
      }
    });
    editor = setupEditor();
    // Auswahl in der Charakterleiste (gesteuert von portfolio.js)
    document.addEventListener("figur:wahl", (event) => {
      const id = event.detail;
      if (!CHARACTERS[id] || (id === state.aktiv && active?.id === id)) return;
      state.aktiv = id;
      writeState();
      heroYaw = 0;
      show(id, { greet: true });
    });
  }
  await show(state.aktiv);
  updateMode();
  // Erster Eindruck: die Figur im Lab begrüßt dich (spätestens mit deiner ersten Berührung)
  if (stage && mode === "hero") sound.say("hallo", { force: true });
  // Charakter-Editor: Reiter links, Auswahl rechts, Kamera zoomt auf den passenden Körperteil
  function setupEditor() {
    const createButton = document.querySelector("[data-create]");
    const worldsButton = document.querySelector("[data-worlds]");
    const editorActions = document.querySelector(".editor-actions");
    const tabsPanel = document.querySelector('[data-editor="tabs"]');
    const optionsPanel = document.querySelector('[data-editor="options"]');
    const modeLabel = document.querySelector("[data-mode-label]");
    if (!createButton || !tabsPanel || !optionsPanel || !editorActions) return null;
    const tabList = tabsPanel.querySelector(".ed-tabs");
    const optionsBox = optionsPanel.querySelector(".ed-options");
    const optionsTitle = optionsPanel.querySelector("#options-title");
    const optionsValue = optionsPanel.querySelector(".ed-options-value");
    const defaultLabel = modeLabel?.textContent || "";
    createButton.hidden = false;
    if (state.fertig) createButton.textContent = "Charakter anpassen";
    worldsButton?.classList.remove("btn-primary");
    // „Leistungen ansehen“: die Figur geht durchs Tor voraus
    worldsButton?.addEventListener("click", (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || leave) return;
      event.preventDefault();
      startLeave(worldsButton.dataset.goto !== undefined ? worldsButton.href : "");
    });
    // Zurück von der Spielwiese (Verlauf): Figur steht wieder auf dem Podest
    window.addEventListener("pageshow", (event) => { if (event.persisted) window.location.reload(); });

    // Icons aus der Asset-Lieferung (32 × 32, currentColor)
    const ICONS = {
      skin: '<path d="M16 10.5a3 3 0 1 1 3-3M16 10.5V14L4.6 22.4A1.7 1.7 0 0 0 5.6 25.5h20.8a1.7 1.7 0 0 0 1-3.1L16 14"/>',
      frisur: '<path d="M7 28v-7a9.5 9.5 0 0 1-3-7c0-5.5 4.7-9 9.5-9 2.2 0 4.8-.8 6.5-2 .7 4.6-.8 7.8-3.7 9.7l2.2 4.3-3 1v4.5H12V28"/><path d="M4.5 12c3.8 1.2 7.2-.6 9.1-3.6"/><rect x="24" y="16" width="4" height="13" rx="1.4"/><path d="M21 18h3m-3 3h3m-3 3h3m-3 3h3"/>',
      haarfarbe: '<path d="M11 4C4 10 4 13.5 9 18c3.8 3.5 3.5 6.7-.5 10M17 4c-5.3 5.3-5.4 8.1-2.5 11.5"/><path d="M23 13c-1.8 3.2-5.5 6.6-5.5 10a5.5 5.5 0 0 0 11 0c0-3.4-3.7-6.8-5.5-10Z"/><path d="M21 22c-.7 1.5-.2 2.4.8 2.8"/>',
      haut: '<path d="M9 19V10a2 2 0 0 1 4 0V6a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v3a2 2 0 0 1 4 0v10a7 7 0 0 1-7 7h-3.3a7 7 0 0 1-5.5-2.7l-5-6.4a2.1 2.1 0 0 1 3.1-2.8Z"/><path d="M13 11v5m4-7v7m4-4v5"/><circle cx="27" cy="5" r="1.5"/>',
      Oberteil: '<path d="m12 5-5 3-4 10 5 2 2-5v13h12V15l2 5 5-2-4-10-5-3"/><path d="M12 5a4 4 0 0 0 8 0M10 24.5h12M4 15.5l5 2m14 0 5-2"/>',
      Hose: '<path d="M9 4h14l1.5 24h-7L16 14l-1.5 14h-7Z"/><path d="M9 8h14M16 8v6m-4-5-1.5 5m9-5 1 5M8 24h6.5m3 0H24"/>',
      Schuhe: '<path d="M5 12c2 2 3.5 3 7 3l4-5 5 7 5.6 2.8A4.3 4.3 0 0 1 29 24v2H4v-8.6c0-2.5.2-3.9 1-5.4Z"/><path d="M4 23h25M4 18h4l2 3m4-6 3 1m-.5-2.5 3 1M23 19l-1 3"/>'
    };
    const CATEGORIES = [
      { key: "skin", label: "Skin", focus: "oberkoerper" },
      { key: "frisur", label: "Frisur", focus: "kopf" },
      { key: "haarfarbe", label: "Haare", title: "Haarfarbe", focus: "kopf", texture: "haar" },
      { key: "haut", label: "Haut", title: "Hautfarbe", focus: "oberkoerper" },
      { key: "Oberteil", label: "Oberteil", focus: "oberkoerper", texture: "strick" },
      { key: "Hose", label: "Hose", focus: "beine", texture: "jeans" },
      { key: "Schuhe", label: "Schuhe", focus: "schuhe", texture: "leder" }
    ];
    let current = "frisur";
    const look = () => state.figuren[state.aktiv];
    const styleOf = () => HAIRSTYLES.find((item) => item.name === look().frisur) || HAIRSTYLES[0];
    const hairLocked = () => { const style = styleOf(); return Boolean(style.locked || !style.key); };
    const listFor = (key) => key === "haarfarbe" ? hairColors(state.aktiv) : key === "haut" ? skinColors(state.aktiv) : clothColors(state.aktiv, key);
    const skinOn = () => Boolean(skinOf(look()).key);
    // Mit Skin sind Oberteil, Hose und Schuhe festgelegt: ihre Reiter verschwinden
    const shown = (key) => !(skinOn() && PARTS.includes(key));
    const valueOf = (key) => key === "skin" ? look().skin : key === "frisur" ? look().frisur : key === "haarfarbe" && hairLocked() ? (styleOf().locked ? "Original" : "–") : look()[key];

    // Reiter
    const tabButtons = {};
    for (const category of CATEGORIES) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "ed-tab";
      button.setAttribute("role", "tab");
      button.dataset.tab = category.key;
      button.innerHTML = `<span class="ed-tab-icon" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[category.key]}</svg></span><span class="ed-tab-text"><strong>${category.label}</strong><span class="ed-tab-value"></span></span><span class="ed-tab-dot" aria-hidden="true"></span>`;
      button.addEventListener("click", () => select(category.key));
      tabList.append(button);
      tabButtons[category.key] = button;
    }
    tabList.addEventListener("keydown", (event) => {
      if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const open = CATEGORIES.filter((category) => shown(category.key));
      const index = open.findIndex((category) => category.key === current);
      const step = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1;
      const next = open[(index + step + open.length) % open.length].key;
      select(next);
      tabButtons[next].focus();
    });

    function select(key) {
      current = key;
      setFocus(CATEGORIES.find((category) => category.key === key).focus);
      renderOptions();
      refreshTabs();
      if (key === "haarfarbe" && hairLocked()) sound.say(styleOf().locked ? "gesperrt" : "glatze_gesperrt", { force: true });
    }

    function refreshTabs() {
      for (const category of CATEGORIES) {
        const button = tabButtons[category.key];
        button.hidden = !shown(category.key);
        const on = category.key === current;
        button.setAttribute("aria-selected", String(on));
        button.tabIndex = on ? 0 : -1;
        button.classList.toggle("is-active", on);
        button.querySelector(".ed-tab-value").textContent = valueOf(category.key);
        const dot = button.querySelector(".ed-tab-dot");
        if (category.key === "frisur" || category.key === "skin") dot.style.removeProperty("--swatch");
        else dot.style.setProperty("--swatch", category.key === "haarfarbe" && hairLocked() ? CHARACTERS[state.aktiv].hair : findColor(listFor(category.key), look()[category.key]));
        button.classList.toggle("is-locked", category.key === "haarfarbe" && hairLocked());
      }
    }

    function renderOptions() {
      const category = CATEGORIES.find((item) => item.key === current);
      optionsTitle.textContent = category.title || category.label;
      optionsValue.textContent = valueOf(current);
      optionsBox.replaceChildren();
      optionsBox.dataset.kind = current === "frisur" || current === "skin" ? "frisur" : "farbe";
      if (current === "skin") {
        const grid = document.createElement("div");
        grid.className = "hair-grid skin-grid";
        for (const skin of SKINS) {
          const card = document.createElement("button");
          card.type = "button";
          card.className = "hair-card skin-card";
          card.dataset.value = skin.name;
          card.setAttribute("aria-pressed", String(skin.name === look().skin));
          card.setAttribute("aria-label", `Skin: ${skin.name}`);
          card.innerHTML = `<span class="hair-thumb"><img src="${ROOT}assets/figuren/skins/${skin.key ? skin.key.toLowerCase() : "ohne"}.webp?v=${SKIN_VERSION}" alt="" width="240" height="320" loading="lazy"></span><span class="hair-name">${skin.name}</span>`;
          card.addEventListener("click", () => { look().skin = skin.name; changed(); });
          grid.append(card);
        }
        optionsBox.append(grid);
        return;
      }
      if (current === "frisur") {
        const grid = document.createElement("div");
        grid.className = "hair-grid";
        HAIRSTYLES.forEach((style, index) => {
          const card = document.createElement("button");
          card.type = "button";
          card.className = "hair-card";
          card.dataset.value = style.name;
          card.setAttribute("aria-pressed", String(style.name === look().frisur));
          card.setAttribute("aria-label", `Frisur: ${style.name}`);
          const thumb = thumbs[`${state.aktiv}:${index}`];
          card.innerHTML = `<span class="hair-thumb">${thumb ? `<img src="${thumb}" alt="" width="160" height="160">` : ""}</span><span class="hair-name">${style.name}</span>`;
          card.addEventListener("click", () => { look().frisur = style.name; changed(); });
          grid.append(card);
        });
        optionsBox.append(grid);
        return;
      }
      const grid = document.createElement("div");
      grid.className = "orb-grid";
      grid.setAttribute("role", "group");
      grid.setAttribute("aria-label", category.title || category.label);
      const locked = current === "haarfarbe" && hairLocked();
      for (const [name, hex] of listFor(current)) {
        const orb = document.createElement("button");
        orb.type = "button";
        orb.className = "orb";
        orb.dataset.value = name;
        if (category.texture) orb.dataset.texture = category.texture;
        orb.style.setProperty("--swatch", hex);
        orb.title = name;
        orb.setAttribute("aria-label", `${category.title || category.label}: ${name}`);
        orb.setAttribute("aria-pressed", String(!locked && name === look()[current]));
        orb.disabled = locked;
        orb.innerHTML = `<span class="orb-name">${name}</span>`;
        orb.addEventListener("click", () => { look()[current] = name; changed(); });
        grid.append(orb);
      }
      optionsBox.append(grid);
      if (locked) {
        const note = document.createElement("div");
        note.className = "ed-lock";
        note.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span>${styleOf().locked ? "Bei der Originalfrisur ist die Haarfarbe gesperrt." : "Ohne Haare gibt es keine Haarfarbe."}</span>`;
        const pick = document.createElement("button");
        pick.type = "button";
        pick.className = "btn btn-small";
        pick.textContent = "Andere Frisur wählen";
        pick.addEventListener("click", () => select("frisur"));
        note.append(pick);
        optionsBox.append(note);
      }
    }

    function refresh() {
      optionsValue.textContent = valueOf(current);
      optionsBox.querySelectorAll(".hair-card").forEach((card) => card.setAttribute("aria-pressed", String(card.dataset.value === (current === "skin" ? look().skin : look().frisur))));
      const locked = current === "haarfarbe" && hairLocked();
      optionsBox.querySelectorAll(".orb").forEach((orb) => orb.setAttribute("aria-pressed", String(!locked && orb.dataset.value === look()[current])));
      refreshTabs();
    }

    // Frisur-Vorschauen werden live aus der Figur gerendert, mit Haar- und Hautfarbe
    const thumbs = {};
    let thumbTimer = 0;
    function scheduleThumbs(delay = 120) {
      clearTimeout(thumbTimer);
      thumbTimer = setTimeout(() => {
        if (!editing || !active || active.id !== state.aktiv) return;
        const urls = renderHairThumbs(active);
        urls.forEach((url, index) => { thumbs[`${active.id}:${index}`] = url; });
        if (current === "frisur") {
          optionsBox.querySelectorAll(".hair-card").forEach((card, index) => {
            const box = card.querySelector(".hair-thumb");
            let img = box.querySelector("img");
            if (!img) { img = document.createElement("img"); img.alt = ""; img.width = 160; img.height = 160; box.append(img); }
            img.src = urls[index];
          });
        }
      }, delay);
    }

    const changed = () => {
      if (active?.id === state.aktiv) applyLook(active);
      if (!shown(current)) { select("skin"); wake(); return; }
      refresh();
      if (current !== "frisur") scheduleThumbs(400);
      wake();
    };

    function rebuild() {
      for (const key of Object.keys(thumbs)) if (!key.startsWith(`${state.aktiv}:`)) delete thumbs[key];
      if (modeLabel && editing) modeLabel.textContent = `${CHARACTERS[state.aktiv].name} gestalten`;
      renderOptions();
      refreshTabs();
      if (editing) scheduleThumbs(200);
    }

    const setEditing = (on) => {
      editing = on;
      heroSection?.classList.toggle("is-editing", on);
      tabsPanel.hidden = !on;
      optionsPanel.hidden = !on;
      editorActions.hidden = !on;
      createButton.closest(".hero-actions").hidden = on;
      document.querySelector(".roster")?.toggleAttribute("inert", on);
      if (modeLabel) modeLabel.textContent = on ? `${CHARACTERS[state.aktiv].name} gestalten` : defaultLabel;
      if (on) {
        heroYaw = 0;
        state.begleiter = true;
        select("frisur");
        scheduleThumbs(250);
        sound.say("editor", { force: true });
      } else setFocus("ganz");
      updateMode();
    };
    createButton.addEventListener("click", () => {
      setEditing(true);
      heroSection?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    });
    editorActions.querySelector("[data-random]")?.addEventListener("click", () => {
      const pick = (list) => list[Math.floor(Math.random() * list.length)];
      const target = look();
      target.frisur = pick(HAIRSTYLES.slice(1)).name;
      target.haarfarbe = pick(HAIR_COLORS)[0];
      target.haut = Math.random() < 0.85 ? pick(SKIN_COLORS.filter(([name]) => name !== "Blau"))[0] : "Blau";
      for (const part of PARTS) target[part] = pick(CLOTH_COLORS)[0];
      if (!reduceMotion) heroYaw += Math.PI * 2;
      changed();
      scheduleThumbs(300);
    });
    editorActions.querySelector("[data-reset]").addEventListener("click", () => {
      state.figuren[state.aktiv] = { ...LOOK_DEFAULTS };
      changed();
      scheduleThumbs(300);
    });
    editorActions.querySelector("[data-done]").addEventListener("click", () => {
      state.fertig = true;
      state.begleiter = true;
      writeState();
      createButton.textContent = "Charakter anpassen";
      setEditing(false);
      startLeave();
    });
    renderOptions();
    refreshTabs();
    return { rebuild };
  }

  function renderHairThumbs(figure) {
    const size = 160;
    const ratio = renderer.getPixelRatio();
    const px = Math.round(size * ratio);
    const out = document.createElement("canvas");
    out.width = px;
    out.height = px;
    const context = out.getContext("2d");
    const saved = { yaw: pivot.rotation.y, visible: pivot.visible, shadow: shadow.visible };
    pivot.rotation.y = 0.5;
    pivot.visible = true;
    shadow.visible = false;
    scene.updateMatrixWorld(true);
    const head = figure.model.getObjectByName("Head");
    const top = figure.model.getObjectByName("head_end");
    const a = head.getWorldPosition(new THREE.Vector3());
    const b = top ? top.getWorldPosition(new THREE.Vector3()) : a.clone().add(new THREE.Vector3(0, figure.height * 0.2, 0));
    const center = a.clone().lerp(b, 0.42);
    const radius = a.distanceTo(b) * 0.98;
    thumbCamera.position.set(center.x, center.y + radius * 0.12, center.z + radius / Math.tan(THREE.MathUtils.degToRad(thumbCamera.fov / 2)));
    thumbCamera.lookAt(center);
    thumbCamera.updateProjectionMatrix();
    const id = figure.id;
    const chosen = state.figuren[id].haarfarbe;
    const urls = [];
    renderer.setScissorTest(true);
    HAIRSTYLES.forEach((style) => {
      const meshName = style.key ? `Frisur_${CHARACTERS[id].prefix}_${style.key}` : null;
      for (const [name, mesh] of Object.entries(figure.hairMeshes)) mesh.visible = name === meshName;
      figure.materials.Haar?.color.set(style.locked ? CHARACTERS[id].hair : findColor(hairColors(id), chosen));
      renderer.setViewport(0, 0, size, size);
      renderer.setScissor(0, 0, size, size);
      renderer.clear();
      renderer.render(scene, thumbCamera);
      context.clearRect(0, 0, px, px);
      context.drawImage(renderer.domElement, 0, renderer.domElement.height - px, px, px, 0, 0, px, px);
      urls.push(out.toDataURL("image/png"));
    });
    renderer.setScissorTest(false);
    renderer.clear();
    pivot.rotation.y = saved.yaw;
    pivot.visible = saved.visible;
    shadow.visible = saved.shadow;
    applyLook(figure);
    renderView();
    return urls;
  }

  function makeTintable(material) {
    if (!material) return;
    const tint = new THREE.Color(1, 1, 1);
    material.userData.tint = tint;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTint = { value: tint };
      shader.fragmentShader = `uniform vec3 uTint;\n${shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          diffuseColor.rgb *= sampledDiffuseColor.rgb * mix( vec3( 1.0 ), uTint, sampledDiffuseColor.a );
        #endif`
      )}`;
    };
    material.customProgramCacheKey = () => "jl-tint-3";
    material.needsUpdate = true;
  }
}
