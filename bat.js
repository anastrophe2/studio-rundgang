// Studio Rundgang – Baseballkeule (Easteregg, 28.11.2026)
// Eigenes Modul (KV app:rundgang:bat). Braucht window.RG aus der Seite und RG.cars (Auto-Meshes, einzeln geladen).
// Keule liegt in der ungenutzten OG-Fläche (über das Easteregg erreichbar). Einsammeln = hingehen.
// Schlagen: Klick / F, Touch-Knopf „Schlagen“, Controller B oder RT. Autos und Kühlschrank bekommen Dellen, Scheiben splittern,
// Klos und Waschbecken zerspringen nach 3 Schlägen, Gebäudefenster lassen sich einschlagen (danach durchklettern).
// Gitarre in Aufnahme 1: Knopf „Aufheben“ (E/G, Controller X), werfen wie schlagen; Aufprall wirkt wie die Keule.

const BAT = { x: -7.5, y: 0.5, z: 4.1 };      // Blender-Koordinaten: Mitte der ungenutzten OG-Fläche
const REACH = 1.9;                            // Reichweite ab Auge (m)

const GRAV = 9.8;
const massOf = n => /Bus/.test(n) ? 1.2 : 1;            // VW-Bus 20 % schwerer als der X1
const carGrav = n => 9.8 * 1.6 * massOf(n);              // Autos im Sprung schwerer (01.12.: 1,6 statt 1,2), VW nochmal +20 %
function armorOf(n) { return /Bus/.test(n) ? 1.2 : 1; }   // VW-Bus hält 20 % mehr aus
export function init(RG) {
  const T = RG.THREE, cam = RG.camera, scene = RG.scene;
  if (!cam.parent) scene.add(cam);
  // Aktionsknöpfe nur, wenn das Fadenkreuz (Bildmitte) auf dem Objekt liegt – und man im jeweiligen Radius steht
  const _ao = new T.Vector3(), _ad = new T.Vector3(), _av = new T.Vector3(), _ar = new T.Raycaster(), _aRay = new T.Ray();
  const AIM_A = 0.07, AIM_MIN = 0.10;   // 18.12.: Fadenkreuz-Toleranz – Objekt zählt als anvisiert, wenn es bis ca. 4° (mind. 10 cm) neben der Bildmitte liegt
  const aimPad = t => AIM_MIN + Math.max(0, t) * AIM_A;
  const aimRay = () => { cam.getWorldPosition(_ao); cam.getWorldDirection(_ad); };
  const _aUp = new T.Vector3(), _aRt = new T.Vector3(), _aD2 = new T.Vector3();
  const aimBlockedD = (d, t) => { _aRay.origin.copy(_ao); _aRay.direction.copy(d); const r = (RG.octW || RG.octree).rayIntersect(_aRay); return !!(r && r.distance < t - 0.05); };
  const aimBlocked = t => aimBlockedD(_ad, t);
  const aimSphere = (x, y, z, r) => { aimRay(); _av.set(x - _ao.x, y - _ao.y, z - _ao.z); const t = _av.dot(_ad), R = r + aimPad(t); if (t < 0 || _av.lengthSq() - t * t > R * R) return false; _av.normalize(); return !aimBlockedD(_av, t - r); };   // Sichtprüfung Richtung Objektmitte
  const aimCyl = (x, z, y0, y1, r) => { aimRay(); const h2 = _ad.x * _ad.x + _ad.z * _ad.z; let t = h2 < 1e-6 ? 0 : ((x - _ao.x) * _ad.x + (z - _ao.z) * _ad.z) / h2; if (t < 0) return false;
    const pd = aimPad(t), R = r + pd, px = _ao.x + _ad.x * t - x, pz = _ao.z + _ad.z * t - z; if (px * px + pz * pz > R * R) return false; const y = _ao.y + _ad.y * t; if (y < y0 - pd || y > y1 + pd) return false;
    _av.set(x - _ao.x, Math.min(y1, Math.max(y0, y)) - _ao.y, z - _ao.z); const L = _av.length(); _av.normalize(); return !aimBlockedD(_av, L - r); };
  const AIM_OFF = [[0, 0]].concat([0, 1, 2, 3, 4, 5, 6, 7].map(i => [Math.cos(i * Math.PI / 4) * AIM_A * 0.5, Math.sin(i * Math.PI / 4) * AIM_A * 0.5]), [0, 1, 2, 3, 4, 5, 6, 7].map(i => [Math.cos((i + 0.5) * Math.PI / 4) * AIM_A, Math.sin((i + 0.5) * Math.PI / 4) * AIM_A]));   // Mitte + 2 Ringe
  const aimHit = objs => { aimRay(); _aUp.set(0, 1, 0).applyQuaternion(cam.quaternion); _aRt.set(1, 0, 0).applyQuaternion(cam.quaternion);
    for (const [a, b] of AIM_OFF) { _aD2.copy(_ad).addScaledVector(_aRt, a).addScaledVector(_aUp, b).normalize(); _ar.set(_ao, _aD2); _ar.far = 8; const h = _ar.intersectObjects(objs, true)[0]; if (h && !aimBlockedD(_aD2, h.distance)) return h.distance; }
    return 0; };
  const facing = (x, y, z) => aimCyl(x, z, y - 0.9, y + 0.6, 0.45);   // für Personen (Coin-Modul: Alex, y = Brusthöhe)
  RG.facing = facing; RG.aim = { sphere: aimSphere, cyl: aimCyl, hit: aimHit };
  // HD-Grafik (Pause-Menü): am Rechner standardmäßig an, am Handy seit 23.12. aus. Einmalig alte Handy-Wahl zurücksetzen (rg_hdv 3), danach gilt die eigene Einstellung.
  let HD = (() => { try { if (localStorage.getItem('rg_hdv') !== '3') { localStorage.setItem('rg_hdv', '3'); if (RG.touch) localStorage.removeItem('rg_hd'); } const v = localStorage.getItem('rg_hd'); if (v !== null) return v === '1'; } catch (e) {} return !RG.touch; })();   /* 23.12.: HD am Handy standardmäßig aus, am Rechner an */            // damit die Keule in der Hand mitgerendert wird
  const cars = (RG.cars || []).filter(o => o.isMesh);
  const wins = (RG.windows || []).filter(o => o.isMesh);       // Gebäudefenster (einzeln geladen, eigene Kollision RG.winOct)
  const props = (RG.props || []).filter(o => o.isMesh);       // Kühlschrank, Klos, Waschbecken (einzeln, Kollision in RG.winOct)
  const things = cars.concat(props);
  const broken = [], statics = [], hitExtra = [];   // hitExtra: zusätzliche Trefferziele (Dosen)   // statics: zusätzliche feste Objekte mit Kollision (Rampe)                                           // zerschlagene Fenster: Box3 (Welt) zum Durchklettern

  /* ---------- Keule bauen ---------- */
  const wood = new T.MeshStandardMaterial({ color: 0xc8955a, roughness: 0.45 });
  const tape = new T.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
  const pts = [[0, 0], [0.026, 0], [0.026, 0.012], [0.014, 0.02], [0.012, 0.06], [0.013, 0.22], [0.02, 0.38], [0.031, 0.56], [0.034, 0.74], [0.031, 0.82], [0.018, 0.84], [0, 0.845]]
    .map(([r, y]) => new T.Vector2(r, y));
  const makeBat = () => {
    const g = new T.Group();
    g.add(new T.Mesh(new T.LatheGeometry(pts, 20), wood));
    const grip = new T.Mesh(new T.CylinderGeometry(0.0145, 0.0135, 0.2, 14), tape); grip.position.y = 0.12; g.add(grip);
    return g;
  };
  // am Boden: schwebt und dreht sich, mit Licht, damit man sie im dunklen Raum findet
  const floorBat = makeBat(); floorBat.rotation.z = 0.5;
  const pick = new T.Group(); pick.add(floorBat); pick.position.copy(RG.b2t(BAT.x, BAT.y, BAT.z + 0.75)); scene.add(pick);
  const lamp = new T.PointLight(0xffd9a0, 9, 7, 2); lamp.position.copy(RG.b2t(BAT.x, BAT.y, BAT.z + 2.4)); scene.add(lamp);
  const ring = new T.Mesh(new T.RingGeometry(0.45, 0.55, 40), new T.MeshBasicMaterial({ color: 0xffc42e, transparent: true, opacity: 0.55, side: T.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.copy(RG.b2t(BAT.x, BAT.y, BAT.z + 0.01)); scene.add(ring);
  scene.remove(pick); scene.remove(lamp); scene.remove(ring);   // seit 29.11.: Keule liegt einfach am Boden (Gegenstand „keule“)
  // in der Hand (Ego-Perspektive)
  const hand = new T.Group(); hand.position.set(0.30, -0.36, -0.52); cam.add(hand);
  const held = makeBat(); hand.add(held); hand.visible = false;
  const REST = { x: -0.30, y: 0.0, z: -0.35 },   /* 01.12.: nach vorn geneigt, Spitze im Bild */ UP = { x: 0.75, y: 0.2, z: -0.6 }, HIT = { x: -1.25, y: -0.45, z: 1.1 };
  let hand2 = null;
  const setPose = (a, b, k) => { hand.rotation.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k); if (hand2 && gThrowT < 0) hand2.rotation.copy(hand.rotation); };
  setPose(REST, REST, 0);
  // Schwung-Posen (Position + Drehung der Hand relativ zur Kamera)
  const SP = { rest: { p: [0.30, -0.36, -0.52], r: [-0.30, 0, -0.35] }, wind: { p: [0.44, -0.06, -0.30], r: [0.95, 0.55, -0.85] },
    hit: { p: [-0.02, -0.30, -0.62], r: [-1.15, 0.35, 1.05] }, follow: { p: [-0.38, -0.48, -0.42], r: [-1.55, 0.65, 1.55] } };
  const SPL = { wind: { p: [-0.40, -0.06, -0.30], r: [0.95, -0.55, 0.85] }, hit: { p: [0.06, -0.30, -0.62], r: [-1.15, -0.35, -1.05] }, follow: { p: [0.42, -0.48, -0.42], r: [-1.55, -0.65, -1.55] } };   // links -> rechts
  const SPO = { wind: { p: [0.12, 0.12, -0.22], r: [1.35, 0, -0.08] }, hit: { p: [0.06, -0.24, -0.66], r: [-1.2, 0, -0.05] }, follow: { p: [0.06, -0.55, -0.46], r: [-1.75, 0, -0.05] } };   // oben -> unten
  const swingPose = (a, b, k) => { const L = (i, A, B) => A[i] + (B[i] - A[i]) * k;
    for (const g of [hand, hand2]) { if (!g || (g === hand2 && gThrowT >= 0)) continue; g.position.set(L(0, a.p, b.p), L(1, a.p, b.p), L(2, a.p, b.p)); g.rotation.set(L(0, a.r, b.r), L(1, a.r, b.r), L(2, a.r, b.r)); } };

  /* ---------- Oberfläche ---------- */
  const st = document.createElement('style');
  st.textContent = '#bHit{right:calc(28px + env(safe-area-inset-right));bottom:calc(122px + env(safe-area-inset-bottom));background:rgba(200,55,30,.45);border-color:#c8371e}' +
    '#rgBatToast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:18;padding:9px 15px;border-radius:10px;background:rgba(20,19,18,.86);font:600 14px system-ui;color:#ece8e2;pointer-events:none;text-align:center}';
  document.head.appendChild(st);
  const bHit = document.createElement('div'); bHit.className = 'tbtn'; bHit.id = 'bHit'; bHit.textContent = 'Schlagen'; bHit.hidden = true;
  (document.getElementById('touch') || document.body).appendChild(bHit);
  const RG_INFO_OFF = true;   // 12.12.: alle Info-Einblendungen aus (Tricknamen, Hinweise, Tastenbelegung) – auf Alex' Wunsch
  let keyHintT; const keyHint = (title, rows, ms = 5500) => { if (RG_INFO_OFF) return;   // 04.12.: Desktop – Tastenbelegung kurz einblenden, sobald sich etwas ändert (Gegenstand, Fahrzeug)
    if (RG.touch) return; let k = document.getElementById('rgKeys');
    if (!k) { k = document.createElement('div'); k.id = 'rgKeys'; document.body.appendChild(k); const st = document.createElement('style');
      st.textContent = '#rgKeys{position:fixed;left:16px;bottom:16px;z-index:16;background:rgba(18,17,16,.8);color:#ece8e2;border:1px solid rgba(255,255,255,.14);border-radius:12px;padding:10px 14px;font:500 13px/1.55 system-ui,sans-serif;pointer-events:none;transition:opacity .5s;max-width:360px;opacity:0}#rgKeys b.t{display:block;font-weight:700;margin-bottom:5px;font-size:14px}#rgKeys div{display:flex;gap:10px;align-items:baseline}#rgKeys div span:first-child{flex:0 0 auto;min-width:96px}#rgKeys kbd{display:inline-block;font:700 11.5px system-ui;min-width:16px;text-align:center;padding:1px 6px;margin-right:3px;border-radius:5px;background:#ece8e2;color:#1a1918;white-space:nowrap}';
      document.head.appendChild(st); }
    k.innerHTML = '<b class="t">' + title + '</b>' + rows.map(([key, txt]) => '<div><span>' + key.split(' / ').map(x => '<kbd>' + x + '</kbd>').join('') + '</span><span>' + txt + '</span></div>').join('');
    k.style.opacity = '1'; clearTimeout(keyHintT); keyHintT = setTimeout(() => { k.style.opacity = '0'; }, ms); };
  RG.keyHint = keyHint;
  const WALK_KEYS = [['W / A / S / D', 'Gehen'], ['Shift', 'Rennen'], ['Leertaste', 'Springen'], ['E', 'Aufheben / Benutzen / Einsteigen'], ['Esc', 'Pause']];
  let toastT; const toast = (msg, ms = 3500) => { if (RG_INFO_OFF) return; let t = document.getElementById('rgBatToast'); if (!t) { t = document.createElement('div'); t.id = 'rgBatToast'; document.body.appendChild(t); } t.innerHTML = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, ms); };

  /* ---------- Sound ---------- */
  let ac = null;
  const sndOn = () => { try { return localStorage.getItem('rg_snd') !== '0'; } catch (e) { return true; } };
  const unlock = () => { try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); decodeAll(); } catch (e) {} };
  ['pointerdown', 'keydown', 'touchend'].forEach(ev => addEventListener(ev, unlock, { capture: true, passive: true }));
  const ok = () => sndOn() && ac && ac.state === 'running';
  const bus = {}; const OUTB = () => { if (!bus.in) { bus.in = ac.createGain(); bus.in.connect(ac.destination); bus.conv = ac.createConvolver(); bus.wet = ac.createGain(); bus.wet.gain.value = 0; bus.in.connect(bus.conv).connect(bus.wet).connect(ac.destination); } return bus.in; };   // alle Sounds -> trocken + Raumhall
  let nb = null; const noise = () => { if (nb) return nb; const n = ac.sampleRate; nb = ac.createBuffer(1, n, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return nb; };
  const burst = (dur, vol, type, f, q = 1, t0 = 0) => { const t = ac.currentTime + t0, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(OUTB()); s.start(t, Math.random() * 0.5, dur + 0.05); return fl; };
  const tone = (f, dur, vol, type = 'triangle', t0 = 0) => { const t = ac.currentTime + t0, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(OUTB()); o.start(t); o.stop(t + dur + 0.05); };
  const sWhoosh = () => { if (!ok()) return; const f = burst(0.22, 0.12, 'bandpass', 500, 0.8); f.frequency.exponentialRampToValueAtTime(2200, ac.currentTime + 0.2); };
  const sClang = () => { if (!ok()) return; burst(0.12, 0.35, 'bandpass', 900, 0.7); [317, 523, 781, 1140].forEach((f, i) => tone(f * (0.95 + Math.random() * 0.1), 0.35 + i * 0.1, 0.06, 'triangle')); burst(0.25, 0.15, 'lowpass', 300, 1); };
  const sGlass = () => { if (!ok()) return; burst(0.7, 0.3, 'highpass', 3500, 0.7); for (let i = 0; i < 9; i++) tone(2500 + Math.random() * 4000, 0.12 + Math.random() * 0.2, 0.025, 'sine', Math.random() * 0.45); };
  const sThud = () => { if (!ok()) return; burst(0.16, 0.3, 'lowpass', 220, 1); };
  /* eigene Sounds von Alex (MP3 im Repo, über jsDelivr) */
  const VOICE_OFF = true;   // Alex' Stimm-Sounds (Attack, Power Attack, Jump, Power Up, Oh Yeah, Game Over) aus – auf false setzen, um sie wieder einzuschalten
  const isVoice = n => /^(attack\d|powerattack|jump|powerup|ohyeah|gameover)$/.test(n);
  const SND_BASE = 'https://cdn.jsdelivr.net/gh/anastrophe2/studio-rundgang@5cadb9ecc805064b21ce273b269e4e39c2a135dc/sounds/';
  const SFX = {}, sRaw = {}, ATK = ['attack1', 'attack2', 'attack3', 'powerattack'], YEAH = ['powerup', 'ohyeah'];
  function decode(n) { if (!ac || !sRaw[n] || SFX[n]) return; const b = sRaw[n]; delete sRaw[n]; SFX[n] = 'pending'; ac.decodeAudioData(b).then(x => { SFX[n] = x; }, () => { delete SFX[n]; }); }
  function decodeAll() { for (const n in sRaw) decode(n); }
  ['menu', 'jump', 'explosion', 'gameover', 'proq', ...ATK, ...YEAH].filter(n => !(VOICE_OFF && isVoice(n))).forEach(n => fetch(SND_BASE + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).then(b => { if (b) { sRaw[n] = b; decode(n); } }).catch(() => {}));
  const play = (names, vol = 0.85) => {
    if (!sndOn() || !ac) return false;
    if (VOICE_OFF && (Array.isArray(names) ? names.every(isVoice) : isVoice(names))) return false;
    const n = Array.isArray(names) ? names[Math.random() * names.length | 0] : names, b = SFX[n];
    if (!b || b === 'pending') return false;
    const src = ac.createBufferSource(), g = ac.createGain(); g.gain.value = vol; src.buffer = b; src.connect(g).connect(OUTB()); src.start(); return true;
  };
  // Menü-Sound: Ansprechen, OK/Start im Coin-Spiel, Knöpfe im Startmenü
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#rgTalk, #rgCard button, #start button, #go')) play('menu'); }, true);
  addEventListener('keydown', e => {
    if (e.code === 'KeyE' && !e.repeat) { const t = document.getElementById('rgTalk'); if (t && !t.hidden) play('menu'); }
    if (e.key === 'Enter' && e.target.closest && e.target.closest('#rgCard')) play('menu');
  }, true);
  let alarmUntil = 0;
  const sAlarm = () => { if (!ok() || performance.now() < alarmUntil) return; alarmUntil = performance.now() + 5000; for (let i = 0; i < 18; i++) tone(i % 2 ? 690 : 920, 0.26, 0.035, 'square', i * 0.27); };

  /* ---------- Autos vorbereiten (fein unterteilen, damit Dellen sichtbar werden) ---------- */
  const carOf = o => o.name.replace(/_\d+$/, '');                // Gruppe = Objekt (alle Material-Teile)
  const label = g => /SUV/.test(g) ? 'Mini-SUV' : /Bus/.test(g) ? 'VW-Bus' : /hlschrank/.test(g) ? 'Kühlschrank' : /WC/.test(g) ? 'Klo' : /aschbecken/.test(g) ? 'Waschbecken' : /Spint/.test(g) ? 'Spint' : g;
  const fragile = g => /WC|aschbecken/.test(g);                  // 1. Schlag beschädigt, 2. Schlag zerspringt
  const kind = o => { const n = (o.material && o.material.name) || ''; return /glas|spiegel/i.test(n) ? 'glass' : /reifen|chrom/i.test(n) ? 'wheel' : /scheinwerfer|rücklicht|rcklicht/i.test(n) ? 'light' : /sanit/i.test(n) ? 'porcelain' : 'body'; };
  const tess = (geom, L) => {
    const g = geom.index ? geom.toNonIndexed() : geom.clone(), p = g.attributes.position.array, L2 = L * L, out = [], stack = [];
    for (let i = 0; i < p.length; i += 9) stack.push(Array.prototype.slice.call(p, i, i + 9));
    let guard = 0;
    while (stack.length && guard++ < 400000) {
      const t = stack.pop(), d = (a, b) => (t[a] - t[b]) ** 2 + (t[a + 1] - t[b + 1]) ** 2 + (t[a + 2] - t[b + 2]) ** 2;
      const e = [d(0, 3), d(3, 6), d(6, 0)], m = e.indexOf(Math.max(...e));
      if (e[m] <= L2) { out.push(...t); continue; }
      const i0 = [0, 3, 6][m], i1 = [3, 6, 0][m], i2 = [6, 0, 3][m];
      const M = [(t[i0] + t[i1]) / 2, (t[i0 + 1] + t[i1 + 1]) / 2, (t[i0 + 2] + t[i1 + 2]) / 2];
      const A = t.slice(i0, i0 + 3), B = t.slice(i1, i1 + 3), C = t.slice(i2, i2 + 3);
      stack.push([...A, ...M, ...C], [...M, ...B, ...C]);
    }
    const ng = new T.BufferGeometry(); ng.setAttribute('position', new T.Float32BufferAttribute(out, 3)); ng.computeVertexNormals(); return ng;
  };
  const prep = o => {
    if (o.userData.rgPrep) return; o.userData.rgPrep = true;
    { const m0 = o.material; o.material = m0.clone(); o.material.side = T.DoubleSide; if (m0.onBeforeCompile) { o.material.onBeforeCompile = m0.onBeforeCompile; o.material.customProgramCacheKey = m0.customProgramCacheKey; } }
    const k = kind(o);
    if (k === 'body' || k === 'light') {
      const plastic = /kunststoff/i.test(o.material.name);
      if (!o.userData.colGeo) o.userData.colGeo = o.geometry;   // grobe Original-Form für die Kollision (Neuaufbau RG.winOct bleibt schnell)
      if (!o.userData.hdPart) o.geometry = tess(o.geometry, k === 'light' ? 0.1 : plastic ? 0.2 : 0.14); else o.geometry = o.geometry.clone(); o.userData.orig = o.geometry.attributes.position.array.slice();
      // Lackfarbe als Vertex-Farbe, damit Kratzer/Dellen auch auf Schwarz sichtbar werden
      const c = o.material.color.clone(), n = o.geometry.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
      o.geometry.setAttribute('color', new T.BufferAttribute(col, 3)); o.material.color.set(0xffffff); o.material.vertexColors = true; o.material.needsUpdate = true;
    }
  };
  const state = {}; const st8 = g => state[g] || (state[g] = { hits: 0, glass: 0, gone: false });

  /* ---------- Splitter / Funken ---------- */
  const parts = [];
  const spray = (pt, color, n, spd, size) => {
    const pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { pos.set([pt.x, pt.y, pt.z], i * 3); vel.push(new T.Vector3((Math.random() - 0.5) * spd, Math.random() * spd * 0.9, (Math.random() - 0.5) * spd)); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
    const p = new T.Points(g, new T.PointsMaterial({ color, size, transparent: true, opacity: 1 })); scene.add(p); parts.push({ p, vel, life: 1.3 });
  };
  const shakes = [];

  /* ---------- Treffer ---------- */
  const dent = (car, ptW, dirW, r, depth) => {
    for (const o of things) {
      if (carOf(o) !== car) continue; const k = kind(o); if (k === 'glass' || k === 'wheel' || k === 'porcelain') continue;
      prep(o); const inv = o.matrix.clone().invert(), pl = ptW.clone().applyMatrix4(inv), dl = dirW.clone().transformDirection(inv);
      const pa = o.geometry.attributes.position, a = pa.array, org = o.userData.orig; let moved = false;
      for (let i = 0; i < a.length; i += 3) {
        const dx = a[i] - pl.x, dy = a[i + 1] - pl.y, dz = a[i + 2] - pl.z, dd = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dd >= r) continue; const f = (1 - dd / r) ** 2 * depth;
        let nx = a[i] + dl.x * f, ny = a[i + 1] + dl.y * f, nz = a[i + 2] + dl.z * f;
        const ox = nx - org[i], oy = ny - org[i + 1], oz = nz - org[i + 2], ol = Math.sqrt(ox * ox + oy * oy + oz * oz);
        if (ol > 0.28) { const s = 0.28 / ol; nx = org[i] + ox * s; ny = org[i + 1] + oy * s; nz = org[i + 2] + oz * s; }
        a[i] = nx; a[i + 1] = ny; a[i + 2] = nz; moved = true;
        const ca = o.geometry.attributes.color; if (ca) { const w = Math.min(1, f / depth * 1.4), sc = 0.42 + Math.random() * 0.12; for (let q = 0; q < 3; q++) ca.array[i + q] = ca.array[i + q] * (1 - w) + sc * w; }
      }
      if (moved) { pa.needsUpdate = true; if (o.geometry.attributes.color) o.geometry.attributes.color.needsUpdate = true; o.geometry.computeVertexNormals(); o.geometry.computeBoundingSphere(); }
      if (k === 'light' && ptW.distanceTo(new T.Vector3().setFromMatrixPosition(o.matrix)) < 9) { /* Licht kaputt: dunkler */ }
    }
  };
  const ray = new T.Raycaster();
  function strike(pw = 1, reach = REACH, snd = null) {
    if (pw <= 0) { if (snd) snd(0.4); return; }   // 03.12.: Klobürste u. ä. – macht keinen Schaden
    const o = cam.getWorldPosition(new T.Vector3()), d0 = cam.getWorldDirection(new T.Vector3()), objs = things.concat(wins, hitExtra).filter(c => c.visible && c.layers.mask !== 2);
    const up = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), rt = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const dirs = [d0]; if (reach > 2.2) for (const [a, b] of [[0.13, 0], [-0.13, 0], [0, 0.1], [0, -0.1]]) dirs.push(d0.clone().addScaledVector(rt, a).addScaledVector(up, b).normalize());   // große Waffen: breiter Treffbereich
    let best = null, bd = null, wallNear = false;
    for (const d of dirs) { ray.set(o, d); ray.far = reach; const h = ray.intersectObjects(objs, false)[0]; const wall = (RG.octW || RG.octree).rayIntersect(new T.Ray(o, d));
      if (!h) { if (wall && wall.distance < reach) wallNear = true; continue; }
      if (wall && wall.distance < h.distance - (cars.includes(h.object) || h.object.userData.hdPart || /^Briefkasten/.test(h.object.name) ? 0.4 : 0.08)) { wallNear = true; continue; }   // Auto: Kollision bleibt an der ursprünglichen Form
      if (!best || h.distance < best.distance) { best = h; bd = d; } }
    if (!best) { if (wallNear) sThud(); return; }
    impact(best, bd, pw); if (snd && !best.object.userData.flesh) snd(1);   // Goblin: kein Metall-Klong
  }
  function impact(h, d, pw) {          // Treffer an Auto/Einrichtung/Fenster (Keule: pw 1, geworfene Gitarre: je nach Tempo)
    if (h.object.userData.onHit) { h.object.userData.onHit(h, d, pw); return; }   // Dosen u. ä.
    if (wins.includes(h.object)) { hitWindow(h, pw); return; }
    const m = h.object, car = carOf(m), k = kind(m), s = st8(car); RG.bat.last = m.name + '|' + k + '|' + h.distance.toFixed(2);
    if (fragile(car) && k !== 'glass') { hitFragile(car, h, d); return; }
    prep(m); s.hits += 1 / armorOf(car);
    shakes.push({ car, t: 0.35 });
    if (k === 'glass') {
      s.glass++;
      if (!m.userData.cracked) { m.userData.cracked = true; m.material.color.set(0xcfdbe3); m.material.transparent = true; m.material.opacity = 0.62; m.material.roughness = 0.95; spray(h.point, 0xd8f0ff, 40, 3.2, 0.035); sGlass(); }
      else { m.visible = false; spray(h.point, 0xd8f0ff, 90, 4, 0.03); sGlass(); }
    } else {
      if (k === 'light') { m.userData.broken = true; m.material.color.set(0x3a3a3a); m.material.emissive && m.material.emissive.set(0x000000); spray(h.point, 0xffffff, 25, 2.5, 0.03); sGlass(); }
      dent(car, h.point, d, 0.38 * Math.min(1.3, 0.75 + pw * 0.25), 0.11 * pw);
      spray(h.point, /Bus/.test(car) ? 0xb4b8bd : 0x2a2b2e, 18, 2.2, 0.03); spray(h.point, 0xffd36b, 12, 3, 0.025);
      sClang();
    }
    const pct = Math.min(100, Math.round(s.hits * 6 + s.glass * 4));
    if (pct >= 100 && !s.boom && /^Parkplatz/.test(car)) { s.boom = true; explode(car, d); }
    
  }

  /* ---------- Klos + Waschbecken: 1. Schlag Schaden (dunkler, Splitter fallen ab), 2. Schlag zerspringen ---------- */
  const chunks = [], chunkMat = new T.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.25 }), chunkGeo = new T.TetrahedronGeometry(0.05);
  const sPorc = big => { if (!ok()) return; burst(big ? 0.6 : 0.18, big ? 0.32 : 0.2, 'highpass', 2200, 0.8); [1760, 2350, 3120].forEach((f, i) => tone(f * (0.96 + Math.random() * 0.08), big ? 0.35 : 0.18, 0.04, 'sine', i * 0.03)); if (big) burst(0.3, 0.2, 'lowpass', 400, 1, 0.05); };
  function hitFragile(g, h, d) {
    const s = st8(g); if (s.gone) return; s.hits++;
    const parts_ = things.filter(o => carOf(o) === g && kind(o) !== 'glass');
    if (s.hits < 2) {
      for (const o of parts_) { if (!o.userData.rgPrep) { o.userData.rgPrep = true; o.material = o.material.clone(); } if (kind(o) === 'porcelain') { o.material.color.multiplyScalar(0.78); o.material.roughness = Math.min(1, (o.material.roughness || 0.3) + 0.35); } }
      for (let i = 0; i < 8; i++) { const m = new T.Mesh(chunkGeo, chunkMat); m.scale.setScalar(0.3 + Math.random() * 0.7); m.position.copy(h.point); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); scene.add(m);   // abgeplatzte Stücke
        chunks.push({ m, v: new T.Vector3((Math.random() - 0.5) * 2 - d.x * 0.8, Math.random() * 1.5, (Math.random() - 0.5) * 2 - d.z * 0.8), w: new T.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8), floor: new T.Box3().setFromObject(parts_[0]).min.y + 0.02, life: 6 }); }
      spray(h.point, 0xffffff, 50, 2.8, 0.03); sPorc(false); shakes.push({ car: g, t: 0.3 });
      
    } else {
      s.gone = true; let floorY = Infinity; const box = new T.Box3();
      for (const o of parts_) { box.expandByObject(o); o.visible = false; }
      floorY = box.min.y; const c = box.getCenter(new T.Vector3()), sz = box.getSize(new T.Vector3());
      for (let i = 0; i < 34; i++) {
        const m = new T.Mesh(chunkGeo, chunkMat); m.scale.setScalar(0.4 + Math.random() * 1.4);
        m.position.set(c.x + (Math.random() - 0.5) * sz.x, c.y + (Math.random() - 0.3) * sz.y * 0.6, c.z + (Math.random() - 0.5) * sz.z);
        m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); scene.add(m);
        chunks.push({ m, v: new T.Vector3((Math.random() - 0.5) * 3 + d.x * 1.5, Math.random() * 2.5, (Math.random() - 0.5) * 3 + d.z * 1.5), w: new T.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8), floor: floorY + 0.02, life: 6 });
      }
      spray(h.point, 0xffffff, 120, 4, 0.03); sPorc(true); rebuildWinOct();
      
    }
  }

  /* ---------- Gebäudefenster ---------- */
  let winOctHold = false, winOctWant = false;
  function rebuildWinOct() {
    if (winOctHold) { winOctWant = true; return; }
    const g = new T.Group(); let n = 0;
    for (const w of wins.concat(props, RG.octW ? cars : [], statics)) if (w.visible) { const geo = (w.userData.colGeo || w.geometry).clone(); geo.applyMatrix4(w.matrixWorld); g.add(new T.Mesh(geo)); n++; }
    if (!n || !RG.Octree) { RG.winOct = null; return; }
    g.updateMatrixWorld(true); const o = new RG.Octree(); o.fromGraphNode(g); RG.winOct = o;
  }
  function hitWindow(h, pw = 1) {
    const w = h.object; if (pw >= 2) w.userData.cracked = true; RG.bat.last = w.name + '|fenster|' + h.distance.toFixed(2);   // Schwerter (pw 2): ein Hieb reicht
    if (!w.userData.rgPrep) { w.userData.rgPrep = true; w.material = w.material.clone(); }
    if (!w.userData.cracked) {
      w.userData.cracked = true; w.material.color.set(0xe3ecf2); w.material.transparent = true; w.material.opacity = 0.75; w.material.roughness = 1;
      spray(h.point, 0xd8f0ff, 45, 3, 0.035); sGlass();
    } else {
      w.visible = false; if (w.userData.bars) for (const b of w.userData.bars) b.visible = false; spray(h.point, 0xd8f0ff, 140, 4.5, 0.03); sGlass();
      broken.push(new T.Box3().setFromObject(w)); rebuildWinOct();

    }
  }
  let lastBoost = 0;
  function climbBoost(now) {   // hohe Brüstung: beim Springen an einem kaputten Fenster kräftiger hochdrücken
    if (!broken.length || now - lastBoost < 600 || !RG.active || RG.vel.y < 2) return;
    const p = RG.player.start, feet = p.y - RG.R;
    for (const b of broken) {
      const sill = b.min.y, need = sill - feet; if (need < 0.5 || need > 1.8) continue;
      const thinX = (b.max.x - b.min.x) < (b.max.z - b.min.z), m = 0.75;
      const inside = thinX ? (p.z > b.min.z && p.z < b.max.z && Math.abs(p.x - (b.min.x + b.max.x) / 2) < m)
                           : (p.x > b.min.x && p.x < b.max.x && Math.abs(p.z - (b.min.z + b.max.z) / 2) < m);
      if (inside) { RG.vel.y = Math.max(RG.vel.y, Math.sqrt(2 * 20 * (need + 0.45))); lastBoost = now; return; }
    }
  }

  /* ---------- Schlagen ---------- */
  let has = false, swing = -1, hitDone = false;
  const SW = 0.56;   // Ausholen 0,2 s, Hieb 0,1 s, Durchschwung, zurück
  function doSwing() { if (RG.drive) return; const HG = heldG(); if (HG && HG === XBOW) { shoot(); return; } if (HG && HG.cfg.gun) { if (RG.active && !RG.frozen) RG.gunDown(HG); return; } if (HG && !HG.cfg.swing) { doThrow(); return; } if (swing >= 0 && RG.RG_MAP) { if (swing > 0.2) swQ = true; return; } if ((!has && !HG) || !RG.active || RG.frozen || swing >= 0 || gThrowT >= 0) return; swing = 0; hitDone = false; sWhoosh(); play(ATK);
    const nw = performance.now(); if (nw - comboEnd < 1000 && comboStep < 2 && !((RG.lastHurt || 0) > comboEnd - 600)) comboStep++; else comboStep = 0; if (!RG.RG_MAP) comboStep = 0; RG.comboStep = comboStep; RG.cdbg = [Math.round(nw - comboEnd), RG.lastHurt ? Math.round(nw - RG.lastHurt) : -1]; }
  let comboStep = 0, comboEnd = 0, swQ = false; RG.swingNow = () => swing;   // 3er-Kombo (Schlüssel-Schwert): rechts->links, links->rechts, oben->unten (= Schaden der ersten beiden zusammen)
  addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat) doSwing(); });
  addEventListener('mousedown', e => { if (e.button === 0 && RG.locked) doSwing(); });
  bHit.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); doSwing(); }, { passive: false });
  let padPrev = false;
  const padHit = () => { const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean); if (!gp) return false; const b = i => !!gp.buttons[i] && gp.buttons[i].pressed; return b(0) || b(7); };   // 11.12.: Angreifen auf ✕ (Springen zu Fuß auf ○)


  /* ---------- Totalschaden: Explosion + Feuer ---------- */
  let wasFloor = true;
  const fires = [];
  // feste Licht-Reserve (Lichtanzahl ändert sich nie -> keine Shader-Neuübersetzung beim Explodieren)
  const lightPool = [0, 1, 2, 3, 4, 5].map(() => { const L = new T.PointLight(0xffa040, 0, 30, 2); L.position.set(0, -60, 0); scene.add(L); return L; });
  const takeLight = (col, dist) => { const L = lightPool.find(l => !l.userData.used) || lightPool[0]; L.userData.used = true; L.color.set(col); L.distance = dist; return L; };
  const freeLight = L => { if (!L) return; L.intensity = 0; L.position.set(0, -60, 0); L.userData.used = false; };
  const fireTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.65)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const flameMat = new T.PointsMaterial({ size: 0.75, map: fireTex, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const smokeMat = new T.PointsMaterial({ size: 1.7, map: fireTex, color: 0x2b2826, transparent: true, opacity: 0.32, depthWrite: false });
  { // Vorab-Objekte unter dem Boden, damit die Shader schon beim Laden übersetzt werden
    const g1 = new T.BufferGeometry(); g1.setAttribute('position', new T.BufferAttribute(new Float32Array([0, -80, 0]), 3)); g1.setAttribute('color', new T.BufferAttribute(new Float32Array([0, 0, 0]), 3));
    for (const m of [flameMat, smokeMat, new T.PointsMaterial({ color: 0xffffff, size: 0.03, transparent: true, opacity: 1 })]) { const p = new T.Points(g1, m); p.frustumCulled = false; scene.add(p); } }
  function prepCarsIdle() { const list = things.filter(o => cars.includes(o) && (kind(o) === 'body' || kind(o) === 'light') && !o.userData.rgPrep); let i = 0; (function step() { if (i < list.length) { prep(list[i++]); setTimeout(step, 80); } })(); }
  function explode(car, d) {
    const box = new T.Box3(), mine = things.filter(o => carOf(o) === car);
    for (const o of mine) box.expandByObject(o);
    const c = box.getCenter(new T.Vector3()), sz = box.getSize(new T.Vector3());
    play('explosion', 1); sClang(); if (RG.shake) { const cp = RG.player.start; const dd = cp.distanceTo(c); RG.shake(Math.max(0.2, 1 - dd / 25)); }
    for (const o of mine) {                                     // ausgebrannt: Scheiben weg, Lack verkohlt
      const k = kind(o);
      if (k === 'glass') { o.visible = false; continue; }
      if (k === 'light') { o.userData.broken = true; if (o.material.emissive) o.material.emissive.set(0); }
      if (k === 'body' || k === 'light') { prep(o); const ca = o.geometry.attributes.color; if (ca) { for (let i = 0; i < ca.array.length; i++) ca.array[i] = ca.array[i] * 0.22 + 0.03; ca.needsUpdate = true; } }
      else { if (!o.userData.rgPrep) { o.userData.rgPrep = true; o.material = o.material.clone(); } o.material.color.multiplyScalar(0.35); }
    }
    dent(car, new T.Vector3(c.x, box.max.y, c.z), new T.Vector3(0, -1, 0), 0.9, 0.12);
    spray(c, 0xffb347, 160, 9, 0.06); spray(c, 0xff5a1f, 120, 7, 0.08); spray(c, 0x333333, 80, 5, 0.07);
    shakes.push({ car, t: 1.1 });
    const flash = takeLight(0xffa040, 30); flash.intensity = 80; flash.position.copy(c).y += 1;
    const N = 110, M = 46, fp = new Float32Array(N * 3), fc = new Float32Array(N * 3), sp = new Float32Array(M * 3);
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(fp, 3)); fg.setAttribute('color', new T.BufferAttribute(fc, 3));
    const flames = new T.Points(fg, flameMat);
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
    const smoke = new T.Points(sg, smokeMat);
    flames.frustumCulled = smoke.frustumCulled = false; scene.add(flames, smoke);
    const light = takeLight(0xff7a2a, 12); light.intensity = 10; light.position.set(c.x, box.max.y + 0.6, c.z);
    const f = { box, c, sz, flames, smoke, light, flash, fl: [], sm: [], t: 0, car, ref: null };   // ref: letzte Autoposition – Feuer wandert mit (04.12.)
    const spawnF = p => { p.x = box.min.x + 0.25 + Math.random() * (sz.x - 0.5); p.z = box.min.z + 0.25 + Math.random() * (sz.z - 0.5); p.y = box.min.y + 0.35 + Math.random() * sz.y * 0.7;
      p.vx = (Math.random() - 0.5) * 0.4; p.vy = 0.9 + Math.random() * 1.6; p.vz = (Math.random() - 0.5) * 0.4; p.max = p.life = 0.5 + Math.random() * 0.9; };
    const spawnS = p => { p.x = c.x + (Math.random() - 0.5) * sz.x * 0.6; p.z = c.z + (Math.random() - 0.5) * sz.z * 0.6; p.y = box.max.y + Math.random() * 0.4;
      p.vx = (Math.random() - 0.5) * 0.3 + 0.15; p.vy = 0.8 + Math.random() * 0.8; p.vz = (Math.random() - 0.5) * 0.3; p.max = p.life = 2.5 + Math.random() * 2.5; };
    for (let i = 0; i < N; i++) { const p = {}; spawnF(p); p.life *= Math.random(); f.fl.push(p); }
    for (let i = 0; i < M; i++) { const p = {}; spawnS(p); p.life *= Math.random(); f.sm.push(p); }
    f.spawnF = spawnF; f.spawnS = spawnS; fires.push(f);
    
  }
  function fireTick(dt, now) {
    for (const f of fires) {
      f.t += dt;
      { const co = ((RG.car && RG.car.list) || []).find(o => o.name === f.car);   // 04.12.: gerammtes/verschobenes Auto – Feuer, Rauch und Licht mitnehmen
        if (co) { if (!f.ref) f.ref = { x: co.x, y: co.y, z: co.z, th: co.th || 0 };
          const dx = co.x - f.ref.x, dy = co.y - f.ref.y, dz = co.z - f.ref.z, dth = (co.th || 0) - f.ref.th;
          if (dx || dy || dz || dth) { const cs = Math.cos(-dth), sn = Math.sin(-dth), ox = f.ref.x, oz = f.ref.z;
            const mv = p => { const rx = p.x - ox, rz = p.z - oz; p.x = ox + rx * cs - rz * sn + dx; p.z = oz + rx * sn + rz * cs + dz; p.y += dy; };
            for (const p of f.fl) mv(p); for (const p of f.sm) mv(p); mv(f.c); f.box.translate(new T.Vector3(dx, dy, dz));
            f.light.position.x += dx; f.light.position.y += dy; f.light.position.z += dz; if (f.flash) { f.flash.position.x += dx; f.flash.position.y += dy; f.flash.position.z += dz; }
            f.ref.x = co.x; f.ref.y = co.y; f.ref.z = co.z; f.ref.th = co.th || 0; } } }
      if (f.flash) { f.flash.intensity *= Math.exp(-5 * dt); if (f.flash.intensity < 0.5) { freeLight(f.flash); f.flash = null; } }
      f.light.intensity = 8 + Math.sin(now / 70) * 2 + Math.random() * 3;
      const fp = f.flames.geometry.attributes.position.array, fc = f.flames.geometry.attributes.color.array;
      f.fl.forEach((p, i) => {
        p.life -= dt; if (p.life <= 0) f.spawnF(p);
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 0.98; p.vz *= 0.98;
        const k = 1 - p.life / p.max, a = Math.sin(Math.PI * Math.min(1, k * 1.15));
        fp[i * 3] = p.x; fp[i * 3 + 1] = p.y; fp[i * 3 + 2] = p.z;
        fc[i * 3] = a; fc[i * 3 + 1] = a * (0.75 - 0.55 * k); fc[i * 3 + 2] = a * (0.25 - 0.22 * k);
      });
      f.flames.geometry.attributes.position.needsUpdate = true; f.flames.geometry.attributes.color.needsUpdate = true;
      const sp = f.smoke.geometry.attributes.position.array;
      f.sm.forEach((p, i) => { p.life -= dt; if (p.life <= 0) f.spawnS(p); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; sp[i * 3] = p.x; sp[i * 3 + 1] = p.y; sp[i * 3 + 2] = p.z; });
      f.smoke.geometry.attributes.position.needsUpdate = true;
    }
  }
  /* ---------- Gitarren: Akustik (Aufnahme 1) + schwarze E-Gitarre (Julian): „Aufheben“, werfen, Physik; Aufprall wirkt wie die Keule ---------- */
  const GR = 0.17;                               // Kollisionsradius
  const mat = (c, r = 0.45, m = 0) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const gm = { top: mat(0xd9a35c, 0.4), side: mat(0x6e3f1c), neck: mat(0x5a3a1e, 0.5), board: mat(0x24170e, 0.6), dark: mat(0x0c0a08, 0.9), metal: mat(0xd8d8d8, 0.25, 0.8),
    black: mat(0x0b0b0d, 0.14, 0.15), pu: mat(0x1c1c1e, 0.5), inlay: mat(0xe8e8e8, 0.4) };
  const makeAcoustic = () => {          // Ursprung = Mitte unterer Korpus, Hals Richtung +Y, Decke Richtung +Z
    const GT = 0.05, g = new T.Group(), add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    for (const [r, y] of [[0.19, 0], [0.145, 0.215]]) add(new T.CylinderGeometry(r, r, 2 * GT, 36), [gm.side, gm.top, gm.side], 0, y, 0).rotation.x = Math.PI / 2;
    add(new T.BoxGeometry(0.2, 0.12, 2 * GT), [gm.side, gm.side, gm.side, gm.side, gm.top, gm.side], 0, 0.11, 0);       // Taille
    add(new T.CircleGeometry(0.046, 28), gm.dark, 0, 0.14, GT + 0.001);                                                     // Schallloch
    add(new T.BoxGeometry(0.15, 0.028, 0.012), gm.board, 0, -0.08, GT + 0.006);                                              // Steg
    add(new T.BoxGeometry(0.048, 0.5, 0.022), gm.neck, 0, 0.53, GT - 0.008);                                                 // Hals
    add(new T.BoxGeometry(0.05, 0.47, 0.006), gm.board, 0, 0.5, GT + 0.006);                                                 // Griffbrett
    add(new T.BoxGeometry(0.075, 0.17, 0.018), gm.board, 0, 0.86, GT - 0.012);                                               // Kopf
    for (let i = 0; i < 6; i++) add(new T.CylinderGeometry(0.006, 0.006, 0.03, 8), gm.metal, i < 3 ? -0.05 : 0.05, 0.81 + (i % 3) * 0.035, GT - 0.012).rotation.z = Math.PI / 2;
    for (let i = 0; i < 6; i++) add(new T.BoxGeometry(0.0016, 0.86, 0.0016), gm.metal, -0.02 + i * 0.008, 0.36, GT + 0.012);  // Saiten
    return g;
  };
  const makeElectric = () => {          // schwarze Metal-Gitarre (Superstrat mit spitzen Hörnern), gleiche Achsen
    const GT = 0.023, g = new T.Group(), add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    const P = [[0, -0.24], [0.11, -0.225], [0.165, -0.15], [0.16, -0.05], [0.125, 0.03], [0.14, 0.11], [0.17, 0.26], [0.12, 0.2], [0.06, 0.14], [0.03, 0.15], [-0.03, 0.15],
      [-0.06, 0.125], [-0.1, 0.17], [-0.135, 0.21], [-0.14, 0.11], [-0.12, 0.03], [-0.155, -0.05], [-0.16, -0.15], [-0.11, -0.225]];
    const sh = new T.Shape(); P.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); sh.closePath();
    const bodyGeo = new T.ExtrudeGeometry(sh, { depth: 2 * GT, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }); bodyGeo.translate(0, 0, -GT);
    add(bodyGeo, gm.black, 0, 0, 0);
    add(new T.BoxGeometry(0.045, 0.48, 0.02), gm.black, 0, 0.38, GT - 0.004);                                                // Hals
    add(new T.BoxGeometry(0.047, 0.46, 0.006), gm.dark, 0, 0.38, GT + 0.009);                                                // Griffbrett
    for (const y of [0.2, 0.27, 0.33, 0.38, 0.43, 0.5, 0.56]) add(new T.CylinderGeometry(0.004, 0.004, 0.002, 10), gm.inlay, 0, y, GT + 0.0125).rotation.x = Math.PI / 2;
    const hs = new T.Shape(); [[-0.025, 0], [0.025, 0], [0.05, 0.12], [0.02, 0.21], [-0.01, 0.2], [-0.03, 0.06]].forEach(([x, y], i) => i ? hs.lineTo(x, y) : hs.moveTo(x, y)); hs.closePath();
    const hg_ = new T.ExtrudeGeometry(hs, { depth: 0.016, bevelEnabled: false }); add(hg_, gm.black, 0, 0.61, GT - 0.02);    // spitzer Kopf
    for (let i = 0; i < 6; i++) add(new T.CylinderGeometry(0.005, 0.005, 0.025, 8), gm.metal, 0.045 - i * 0.004, 0.64 + i * 0.026, GT - 0.004).rotation.z = Math.PI / 2;
    for (const y of [-0.03, 0.08]) { add(new T.BoxGeometry(0.075, 0.04, 0.012), gm.pu, 0, y, GT + 0.006); add(new T.BoxGeometry(0.079, 0.044, 0.008), gm.metal, 0, y, GT + 0.002); }   // Humbucker
    add(new T.BoxGeometry(0.08, 0.035, 0.01), gm.metal, 0, -0.12, GT + 0.005);                                                // Brücke
    for (const [x, y] of [[0.09, -0.13], [0.11, -0.08]]) add(new T.CylinderGeometry(0.011, 0.012, 0.014, 16), gm.metal, x, y, GT + 0.007).rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) add(new T.BoxGeometry(0.0014, 0.75, 0.0014), gm.metal, -0.018 + i * 0.0072, 0.25, GT + 0.015);  // Saiten
    return g;
  };
  hand2 = new T.Group(); hand2.position.set(0.30, -0.36, -0.52); hand2.rotation.set(REST.x, REST.y, REST.z); cam.add(hand2); hand2.visible = false;
  const bPick = document.createElement('button'); bPick.id = 'rgPick'; bPick.hidden = true; document.body.appendChild(bPick);
  const st2 = document.createElement('style');
  st2.textContent = '#rgPick{position:fixed;left:50%;bottom:calc(30px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:16;min-height:52px;padding:0 22px;border-radius:26px;background:#c8371e;border:0;color:#fff;font:700 15px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35);pointer-events:auto;touch-action:manipulation;cursor:pointer}' +
    '#rgPick.up{bottom:calc(92px + env(safe-area-inset-bottom))}#rgPick kbd{background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);border-radius:5px;padding:1px 6px;color:#fff;margin-left:8px;font:600 12px system-ui}';
  document.head.appendChild(st2);
  const sTwang = v => { if (!ok()) return; [82.4, 110, 146.8, 196, 246.9, 329.6].forEach((f, i) => tone(f * (0.97 + Math.random() * 0.06), 1.1 + Math.random() * 0.5, 0.028 * v, 'sawtooth', i * 0.01)); burst(0.18, 0.28 * v, 'lowpass', 240, 1); };
  let distCurve = null;
  const sMetal = v => {             // verzerrter Powerchord (E5), bei harten Treffern mit Whammy-Dive
    if (!ok()) return; const t = ac.currentTime;
    if (!distCurve) { distCurve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; distCurve[i] = Math.tanh(x * 28); } }
    const pre = ac.createGain(), ws = ac.createWaveShaper(), hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), g = ac.createGain();
    pre.gain.value = 0.6; ws.curve = distCurve; ws.oversample = '2x'; hp.type = 'highpass'; hp.frequency.value = 70; lp.type = 'lowpass'; lp.frequency.value = 3400; lp.Q.value = 0.9;
    const dur = 1.2 + v * 0.8; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16 * Math.max(0.4, v), t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    pre.connect(ws).connect(hp).connect(lp).connect(g).connect(OUTB());
    for (const f of [82.4, 123.5, 164.8]) for (const dt_ of [-4, 4]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.detune.value = dt_;
      if (v > 0.6) o.frequency.exponentialRampToValueAtTime(f * 0.45, t + dur);
      o.connect(pre); o.start(t); o.stop(t + dur + 0.05);
    }
    burst(0.15, 0.3 * v, 'lowpass', 200, 1);
  };
  const GUITARS = [];
  const floorAt = (x, y, z) => { const r = (RG.octW || RG.octree).rayIntersect(new T.Ray(new T.Vector3(x, y, z), new T.Vector3(0, -1, 0))); return r ? y - r.distance : 0; };
  const restAt = (g, p, yaw) => { g.state = 'rest'; g.yaw = yaw; g.pos.copy(p); g.w.position.copy(p); g.w.rotation.set(-Math.PI / 2, 0, yaw); g.w.visible = true; };
  const home = g => { if ((g.cfg.isBat && has) || g.cfg.startOff) { g.state = 'off'; g.w.visible = false; return; } const c = g.cfg, p = (c.nw && RG.b2tN ? RG.b2tN : RG.b2t)(c.x, c.y, c.z); p.y = floorAt(p.x, p.y + 1.5, p.z) + c.gt; restAt(g, p, c.yaw); if (c.stand) { g.w.rotation.set(0, c.yaw, 0); g.w.position.y = p.y - c.gt + (c.standY || 0); } };   // 03.12.: nw = neue Koordinaten, stand = aufrecht (Klobürste im Halter)
  function addGuitar(cfg) {
    const w = cfg.make(); scene.add(w);
    let h; if (cfg.isBat) h = held; else { h = cfg.make(); if (cfg.hold) cfg.hold(h); else { h.scale.setScalar(0.8); h.rotation.set(0, 0, Math.PI); h.position.set(0, 0.86 * 0.8, 0); } h.visible = false; hand2.add(h); }   // Gitarren: am Kopf gehalten, Korpus oben
    const g = { cfg, w, h, state: 'rest', pos: new T.Vector3(), vel: new T.Vector3(), axis: new T.Vector3(1, 0, 0), spin: 0, fly: 0, yaw: 0, near: false, first: true, lastImp: 0 };
    GUITARS.push(g); home(g); return g;
  }
  addGuitar({ id: 'akustik', name: 'Gitarre', make: makeAcoustic, gt: 0.05, x: -11.3, y: 1.6, z: 0, yaw: 0.7, snd: v => sTwang(v) });
  const sClack = v => { if (!ok()) return; tone(720 + Math.random() * 120, 0.08, 0.06 * v, 'triangle'); tone(1180, 0.05, 0.03 * v, 'square'); burst(0.12, 0.25 * v, 'lowpass', 300, 1); };
  addGuitar({ id: 'egitarre', name: 'E-Gitarre', make: makeElectric, gt: 0.027, x: 11.4, y: 1.5, z: 4.1, yaw: -0.5, snd: v => sMetal(v) });   // Julian (OG-R2), vor der Tür-Seite
  for (const g of GUITARS) g.cfg.swing = { pw: 1.2, reach: 2.1 };   // Gitarren: schlagen mit dem Korpus
  // Breitschwert (eigenes Design): bekommt man von Alex
  const makeSword = () => {   // großes Breitschwert: Klinge 35 cm breit, 1,7 m lang, Spitze an der Kante; Griff 0,5 m
    const GL = 0.5, BL = 1.7, BW = 0.35, hw = BW / 2;
    const g = new T.Group(), steel = mat(0xd6dade, 0.25, 0.35), dk = mat(0x3a3d42, 0.4, 0.5), gold = mat(0xc9a03a, 0.3, 0.6), leather = mat(0x4a2e1c, 0.75), add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    add(new T.SphereGeometry(0.045, 14, 10), dk, 0, 0.03, 0);                                  // Knauf
    add(new T.CylinderGeometry(0.026, 0.028, GL, 12), leather, 0, 0.05 + GL / 2, 0);            // Griff
    const yG = 0.05 + GL;
    add(new T.BoxGeometry(0.40, 0.05, 0.07), gold, 0, yG + 0.02, 0);   // gerade, kurze Parierstange
    add(new T.BoxGeometry(0.12, 0.08, 0.07), gold, 0, yG + 0.03, 0);
    const sh = new T.Shape(); sh.moveTo(-hw, 0); sh.lineTo(hw, 0); sh.lineTo(hw, BL - 0.20); sh.lineTo(-hw, BL); sh.closePath();   // Schneide gerade, 20 cm vor der Spitze eine gerade Schräge zur Spitze am Rücken
    const bg = new T.ExtrudeGeometry(sh, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.012, bevelSegments: 1 }); bg.translate(0, 0, -0.013);
    add(bg, steel, 0, yG + 0.06, 0);
    for (const z of [-0.0215, 0.0215]) add(new T.BoxGeometry(0.035, BL - 0.45, 0.004), dk, -hw + 0.05, yG + 0.06 + (BL - 0.45) / 2 + 0.03, z);   // Hohlkehle am Rücken
    return g;
  };
  const swordWorld = () => { const g = new T.Group(), b = makeSword(); b.position.y = -1.15; g.add(b); return g; };
  // Breitschwert liegt in der geheimen OG-Fläche neben der Keule; doppelte Schlagkraft der Keule
  addGuitar({ id: 'schwert', name: 'Breitschwert', make: swordWorld, gt: 0.04, drop: 0.26, x: -6.5, y: 1.4, z: 4.1, yaw: 0.4, swing: { pw: 2, reach: 3.0 },
    hold: h => { h.scale.setScalar(0.7); const a = RG.RG_MAP ? -0.35 : 0, L = 1.15 * 0.7; h.rotation.x = a; h.position.set(0, L * Math.cos(a), L * Math.sin(a)); }, snd: v => sClang() });
  // Langschwert (eigenes Design: schlanke lange Klinge, goldenes Stichblatt, dunkelroter Griff) – bekommt man von Alex; doppelte Schlagkraft der Keule
  const makeLong = () => {   // Griff 0,5 m, Klinge 3,8 m, Spitze an der Rückenseite
    const GL = 0.5, BL = 3.8, BW = 0.038;
    const g = new T.Group(), steel = mat(0xdfe4ea, 0.2, 0.9), spine = mat(0x8c939b, 0.35, 0.8), gold = mat(0xc9a03a, 0.3, 0.9), wrap = mat(0x5a1414, 0.7), add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    add(new T.CylinderGeometry(0.024, 0.024, 0.035, 12), gold, 0, 0.0175, 0);                      // Endkappe
    add(new T.CylinderGeometry(0.019, 0.021, GL, 10), wrap, 0, 0.035 + GL / 2, 0);                  // Griff
    for (let i = 0; i < 9; i++) add(new T.TorusGeometry(0.021, 0.003, 6, 12), gold, 0, 0.08 + i * (GL - 0.07) / 8, 0).rotation.x = Math.PI / 2;
    const yG = 0.035 + GL; add(new T.CylinderGeometry(0.085, 0.085, 0.016, 8), gold, 0, yG + 0.008, 0);   // Stichblatt
    const hw = BW / 2, bend = y => y < BL / 2 ? 0 : -0.20 * ((y - BL / 2) / (BL / 2)) ** 2;   // leichte Krümmung ab der Hälfte, Spitze ca. 20 cm zum Rücken versetzt
    const pts = [], N = 40;
    for (let i = 0; i <= N; i++) { const y = (BL - 0.42) * i / N; pts.push([hw + (hw * 0.8 - hw) * i / N, y]); }   // Schneide rechts
    for (let i = 1; i <= 12; i++) { const t = i / 12, a0 = [hw * 0.8, BL - 0.42], c = [hw * 0.5, BL - 0.1], b = [-hw, BL]; pts.push([(1 - t) ** 2 * a0[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a0[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]]); }
    for (let i = 1; i < N; i++) pts.push([-hw, BL * (1 - i / N)]);   // Rücken links
    const sh = new T.Shape(); pts.forEach(([x, y], i) => { const X = x + bend(y); i ? sh.lineTo(X, y) : sh.moveTo(X, y); }); sh.closePath();
    const bg = new T.ExtrudeGeometry(sh, { depth: 0.009, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 10 }); bg.translate(0, 0, -0.0045);
    add(bg, steel, 0, yG + 0.016, 0);
    const sg = new T.BoxGeometry(0.007, BL - 0.1, 0.014, 1, 40, 1), sp_ = sg.attributes.position;
    for (let i = 0; i < sp_.count; i++) { const y = sp_.getY(i) + (BL - 0.1) / 2; sp_.setX(i, sp_.getX(i) + bend(y)); } sg.computeVertexNormals();
    add(sg, spine, -hw + 0.0035, yG + 0.016 + (BL - 0.1) / 2, 0);   // Rücken (mitgekrümmt)
    return g;
  };
  const longWorld = () => { const g = new T.Group(), b = makeLong(); b.position.y = -2.2; g.add(b); return g; };
  const SWORD = addGuitar({ id: 'langschwert', name: 'Langschwert', make: longWorld, gt: 0.03, drop: 0.2, x: -7.0, y: -3.3, z: 4.1, yaw: Math.PI / 2, swing: { pw: 2, reach: 4.5 },
    hold: h => { h.scale.setScalar(0.6); const a = RG.RG_MAP ? -0.75 : 0, L = 2.2 * 0.6; h.rotation.x = a; h.position.set(0, L * Math.cos(a), L * Math.sin(a)); }, snd: v => sClang() });   // Vorschau: um den Griff nach vorn geneigt (Spitze im Bild)
  // Mikrofon auf Alex' Schreibtisch (klassisches dynamisches Mikro, ohne Marke) – nur werfen
  const makeMic = () => {
    const g = new T.Group(), body = mat(0x2b2e32, 0.45, 0.5), metal = mat(0xc4c8cc, 0.3, 0.85), meshM = mat(0x8e9398, 0.5, 0.7), add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    add(new T.CylinderGeometry(0.0145, 0.0145, 0.012, 16), metal, 0, -0.083, 0);                 // Stecker-Ende
    add(new T.CylinderGeometry(0.016, 0.0145, 0.1, 18), body, 0, -0.027, 0);                    // Schaft
    add(new T.CylinderGeometry(0.02, 0.016, 0.022, 18), body, 0, 0.034, 0);                      // Übergang
    add(new T.CylinderGeometry(0.0205, 0.0205, 0.042, 20), meshM, 0, 0.066, 0);                  // Korb
    for (const y of [0.048, 0.066, 0.084]) add(new T.CylinderGeometry(0.0212, 0.0212, 0.003, 20), metal, 0, y, 0);   // Ringe
    add(new T.CylinderGeometry(0.019, 0.0205, 0.004, 20), metal, 0, 0.089, 0);                   // Deckel
    return g;
  };
  addGuitar({ id: 'mikro', name: 'Mikrofon', make: makeMic, gt: 0.021, x: 11.35, y: 2.35, z: 0.81, yaw: 1.1, hold: h => { h.scale.setScalar(1.6); h.rotation.set(-0.5, 0, 0.15); h.position.set(0, 0.05, 0); },
    snd: v => { if (!ok()) return; burst(0.1, 0.3 * v, 'lowpass', 500, 1); tone(240, 0.12, 0.05 * v, 'triangle'); } });
  // 03.12.: Klobürsten (EG- und OG-Bad, im Halter) – nehmen, werfen, schlagen, aber ohne jeden Schaden
  const makeBrush = () => { const g = new T.Group(), w = mat(0xf0f0f0, 0.35, 0), dk = mat(0x3a3d40, 0.9, 0);
    const head = new T.Mesh(new T.SphereGeometry(0.042, 14, 10), dk); head.scale.set(1, 1.15, 1); head.position.y = 0.048; g.add(head);
    const st = new T.Mesh(new T.CylinderGeometry(0.009, 0.009, 0.34, 10), w); st.position.y = 0.25; g.add(st);
    const cap = new T.Mesh(new T.SphereGeometry(0.014, 10, 8), w); cap.position.y = 0.42; g.add(cap); return g; };
  const sBrush = v => { if (!ok()) return; burst(0.08, 0.18 * v, 'bandpass', 1800, 1.5); tone(300, 0.05, 0.015 * v, 'triangle'); };
  for (const [id, z] of [['klobuerste_eg', 0.0], ['klobuerste_og', 4.08]])
    addGuitar({ id, name: 'Klobürste', make: makeBrush, gt: 0.012, blob: [0.14, 0.14], nw: true, stand: true, standY: -0.10, x: 3.75, y: 5.55, z, yaw: 0, noDmg: true, swing: { pw: 0, reach: 1.6 }, snd: sBrush,
      hold: h => { h.rotation.set(0, 0, Math.PI); h.position.set(0, 0.40, 0); } });
  // 03.12.: Fernbedienung auf dem Couchtisch (Lounge) – nehmen, nur locker ablegen (kein Schlagen), damit den Fernseher schalten
  const makeRemote = () => { const g = new T.Group(), b = mat(0x161618, 0.5, 0.1), k = mat(0x55585c, 0.6, 0), r = mat(0xb3261e, 0.5, 0);
    const body = new T.Mesh(new T.BoxGeometry(0.045, 0.17, 0.018), b); g.add(body);
    const pw = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 0.004, 10), r); pw.rotation.x = Math.PI / 2; pw.position.set(0, 0.07, 0.010); g.add(pw);
    for (let i = 0; i < 9; i++) { const q = new T.Mesh(new T.BoxGeometry(0.009, 0.007, 0.003), k); q.position.set(((i % 3) - 1) * 0.013, 0.035 - Math.floor(i / 3) * 0.014, 0.010); g.add(q); }
    return g; };
  addGuitar({ id: 'fernbedienung', name: 'Fernbedienung', make: makeRemote, gt: 0.009, nw: true, x: 6.30, y: 4.02, z: 4.54, yaw: 0.4, noDmg: true, toss: true, drop: -0.19, blob: [0.09, 0.22],
    hold: h => { h.rotation.set(-1.1, 0, 0); h.position.set(0, 0.06, 0); }, snd: v => { if (!ok()) return; tone(900, 0.03, 0.02 * v, 'square'); burst(0.05, 0.12 * v, 'lowpass', 600, 1); } });
  function giveSword() {
    const H = heldG(); if (H === SWORD) return;
    if (H) { const p = RG.player.start.clone(); p.y = floorAt(p.x, p.y + 0.5, p.z) + H.cfg.gt; restAt(H, p, cam.rotation.y); }
    SWORD.state = 'held'; SWORD.w.visible = false; if (swing >= 0) { swing = -1; setPose(REST, REST, 0); }
    if (ok()) [523, 784, 1047].forEach((f, i) => tone(f, 0.2, 0.05, 'triangle', i * 0.07));
  }
  // seit 29.11.: Langschwert liegt in der OG-Leerfläche, Alex vergibt keins mehr (RG.giveSword nicht gesetzt -> Option im Dialog entfällt)
  const batWorld = () => { const g = new T.Group(), b = makeBat(); b.position.y = -0.42; g.add(b); return g; };   // Mitte der Keule = Ursprung
  const BATG = addGuitar({ id: 'keule', name: 'Baseballkeule', make: batWorld, gt: 0.034, isBat: true, x: BAT.x, y: BAT.y, z: BAT.z, yaw: 0.9, snd: v => sClack(v) });
  function throwBat() {
    if (!has || RG.drive || !RG.active || RG.frozen || swing >= 0 || gHeld()) return;
    has = false; hand.visible = false; play(ATK);
    const o = cam.getWorldPosition(new T.Vector3()), d = cam.getWorldDirection(new T.Vector3());
    BATG.pos.copy(o).addScaledVector(d, 0.3); BATG.pos.y -= 0.1;
    BATG.vel.copy(d).multiplyScalar(15); BATG.vel.y += 2.2; if (RG.vel) BATG.vel.addScaledVector(RG.vel, 0.5);
    BATG.axis.set(1, 0, 0).applyQuaternion(cam.getWorldQuaternion(new T.Quaternion())).normalize(); BATG.spin = -14 - Math.random() * 5;
    held.getWorldQuaternion(BATG.w.quaternion); BATG.w.position.copy(BATG.pos); BATG.w.visible = true; BATG.state = 'fly'; BATG.fly = 0; sWhoosh();
  }
  const bThrow = document.createElement('div'); bThrow.className = 'tbtn'; bThrow.id = 'bThrow'; bThrow.textContent = 'Werfen'; bThrow.hidden = true;
  (document.getElementById('touch') || document.body).appendChild(bThrow);
  { const s2 = document.createElement('style'); s2.textContent = '#bThrow{right:calc(28px + env(safe-area-inset-right));bottom:calc(204px + env(safe-area-inset-bottom));background:rgba(255,196,46,.35);border-color:#ffc42e}'; document.head.appendChild(s2); }
  let padY3 = false; const ACT_IDS = ['rgTalk', 'rgPick', 'rgCar', 'rgGob', 'rgSk', 'rgBk', 'rgDoor', 'rgTv', 'rgPq', 'rgIce', 'rgMailOpen', 'rgMail'], actVis = () => ACT_IDS.some(id => { const e = document.getElementById(id); return e && !e.hidden; });
  bThrow.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); throwItem(); }, { passive: false });
  const throwItem = () => { if (heldG()) doThrow(); else throwBat(); };
  addEventListener('keydown', e => { if (e.code === 'KeyR' && !e.repeat) throwItem(); });
  let padY = false;
  let gThrowT = -1;
  const heldG = () => GUITARS.find(g => g.state === 'held');
  function gHeld() { return !!heldG(); }
  // 02.12.: Schlagwaffen in Ruhe tiefer -> Griff etwa zur Hälfte unter dem Bildrand (die Hand wäre außerhalb). cfg.drop je Waffe, Keule 0,12
  function restY() { const H = heldG(); return -0.36 - (H ? (H.cfg.drop || 0) : has ? 0.12 : 0); }
  function dropToss(g) { release(g); g.vel.multiplyScalar(0.3); g.vel.y = Math.max(g.vel.y, 1.6); g.spin *= 0.4; }   // 02.12.: beim Tauschen bisherigen Gegenstand locker wegwerfen
  function pickUp() {
    const g = GUITARS.find(g => g.state === 'rest' && g.near); if (!g) return;
    if (RG.drive || !RG.active || RG.frozen || swing >= 0 || gThrowT >= 0) return;
    const H = heldG(); if (H) dropToss(H);   // Waffe tauschen: in der Hand gehaltenes wegwerfen, neues nehmen
    if (has && !g.cfg.isBat) { has = false; hand.visible = false; const o = cam.getWorldPosition(new T.Vector3()), d = cam.getWorldDirection(new T.Vector3());
      BATG.pos.copy(o).addScaledVector(d, 0.3); BATG.pos.y -= 0.15; BATG.vel.copy(d).multiplyScalar(4); BATG.vel.y += 1.6; BATG.axis.set(1, 0, 0).applyQuaternion(cam.getWorldQuaternion(new T.Quaternion())).normalize(); BATG.spin = -5;
      held.getWorldQuaternion(BATG.w.quaternion); BATG.w.position.copy(BATG.pos); BATG.w.visible = true; BATG.state = 'fly'; BATG.fly = 0; sWhoosh(); }
    if (g.cfg.isBat) { if (has) return; g.state = 'off'; g.w.visible = false; bPick.hidden = true; has = true; if (!play(YEAH) && ok()) tone(660, 0.12, 0.05, 'triangle');
      if (g.first) { g.first = false; toast('Baseballkeule! Schlagen: ' + (RG.touch ? 'Knopf <b>Schlagen</b>' : 'Klick oder <b>F</b>') + ', werfen: ' + (RG.touch ? 'Knopf <b>Werfen</b>' : '<b>R</b>') + (RG.pad ? ' · Controller <b>B</b>/<b>RT</b> schlagen, <b>Y</b> werfen' : ''), 5000); } return; }
    g.state = 'held'; g.w.visible = false; bPick.hidden = true; if (swing >= 0) { swing = -1; setPose(REST, REST, 0); }
    if (!play(YEAH) && ok()) [392, 494, 587].forEach((f, i) => tone(f, 0.16, 0.05, 'triangle', i * 0.06));
  }
  let hintKey = '', hintVeh = '';
  function itemHint(g) {   // 04.12.: Tasten für den gerade gehaltenen Gegenstand
    const c = g.cfg, R = [];
    if (g === XBOW || c.gun) R.push(['Klick / F', c.id === 'portalgun' ? 'Portal setzen (abwechselnd)' : 'Schießen' + (c.auto ? ' (gedrückt halten)' : '')], ['R', 'Wegwerfen']);
    else if (c.isBat || c.swing) R.push(['Klick / F', c.id === 'schluesselschwert' ? 'Schlagen (3× schnell = Kombo)' : 'Schlagen'], ['R', 'Werfen']);
    else if (c.toss) R.push(['Klick / F / R', 'Weglegen']);
    else R.push(['Klick / F / R', 'Werfen']);
    if (c.id === 'fernbedienung') R.push(['E', 'Fernseher an/aus (auf den TV zielen)']);
    R.push(['E / G', 'Anderes aufheben (tauscht)']);
    keyHint(c.name || 'Gegenstand', R);
  }
  function doThrow() { if (RG.drive || !RG.active || RG.frozen || gThrowT >= 0 || swing >= 0 || !heldG()) return; gThrowT = 0; play(ATK); }
  function release(g) {
    const o = cam.getWorldPosition(new T.Vector3()), d = cam.getWorldDirection(new T.Vector3());
    g.pos.copy(o).addScaledVector(d, 0.25); g.pos.y -= 0.12;
    g.vel.copy(d).multiplyScalar(g.cfg.toss ? 1.3 : 12.5); g.vel.y += g.cfg.toss ? 1.0 : 2.4; if (RG.vel) g.vel.addScaledVector(RG.vel, 0.5);   // toss: nur locker vor sich ablegen (ca. 0,8 m)
    g.axis.set(1, 0, 0).applyQuaternion(cam.getWorldQuaternion(new T.Quaternion())).normalize(); g.spin = g.cfg.toss ? -2 : -9 - Math.random() * 4;
    g.h.getWorldQuaternion(g.w.quaternion); g.w.position.copy(g.pos); g.w.visible = true;
    g.state = 'fly'; g.fly = 0; sWhoosh();
  }
  const gRay = new T.Raycaster();
  function cast(o, d, far) {
    let best = null;
    gRay.set(o, d); gRay.far = far;
    const mh = gRay.intersectObjects(things.concat(wins, hitExtra).filter(c => c.visible && c.layers.mask !== 2), false)[0];
    if (mh) best = { dist: mh.distance, n: mh.face ? mh.face.normal.clone().transformDirection(mh.object.matrixWorld) : d.clone().negate(), mesh: mh };
    for (const oc of [RG.octW || RG.octree, RG.winOct]) {
      if (!oc) continue; const r = oc.rayIntersect(new T.Ray(o, d));
      if (r && r.distance < far && (!best || r.distance < best.dist - 0.01))
        best = { dist: r.distance, n: r.triangle.getNormal(new T.Vector3()), mesh: best && best.mesh && best.mesh.distance - r.distance < 0.4 ? best.mesh : null };
    }
    if (best && best.n.dot(d) > 0) best.n.negate();
    return best;
  }
  const vN = new T.Vector3(), vT = new T.Vector3(), mv = new T.Vector3(), dv = new T.Vector3();
  function step(g, dt) {
    g.fly += dt;
    const SUB = 5, h = dt / SUB;
    for (let i = 0; i < SUB && g.state === 'fly'; i++) {
      g.vel.y -= GRAV * h; g.vel.multiplyScalar(1 - 0.02 * h);
      mv.copy(g.vel).multiplyScalar(h); const len = mv.length(); if (len < 1e-7) continue;
      dv.copy(mv).divideScalar(len);
      const hit = cast(g.pos, dv, len + GR);
      if (!hit) { g.pos.add(mv); continue; }
      const hp = g.pos.clone().addScaledVector(dv, hit.dist);
      g.pos.addScaledVector(dv, Math.max(0, hit.dist - GR));
      const sp = g.vel.length(), vn = g.vel.dot(hit.n), now = performance.now();
      if (vn < 0) {
        if (hit.mesh && sp > 3 && now - g.lastImp > 180) { g.lastImp = now; if (!g.cfg.noDmg) impact(hit.mesh, g.vel.clone().normalize(), Math.min(1.5, sp / 9)); g.cfg.snd(Math.min(1, sp / 10));
          if (wins.includes(hit.mesh.object) && !hit.mesh.object.visible) { g.vel.multiplyScalar(0.85); continue; } }   // Scheibe beim Durchfliegen zersprungen: weiterfliegen
        else if (-vn > 2.2 && now - g.lastImp > 120) { g.lastImp = now; g.cfg.snd(Math.min(1, -vn / 9)); }
        vN.copy(hit.n).multiplyScalar(vn); vT.copy(g.vel).sub(vN);
        g.vel.copy(vT.multiplyScalar(0.72)).addScaledVector(vN, -0.32); g.spin *= 0.55;
      }
      if (hit.n.y > 0.6 && Math.abs(g.vel.y) < 1.1 && Math.hypot(g.vel.x, g.vel.z) < 0.7) {
        const e = new T.Euler().setFromQuaternion(g.w.quaternion, 'YXZ');
        restAt(g, new T.Vector3(g.pos.x, hp.y + g.cfg.gt + 0.003, g.pos.z), e.y); return;
      }
    }
    if (g.state !== 'fly') return;
    if (g.pos.y < -4) { home(g); return; }
    if (g.fly > 9) { const p = g.pos.clone(); p.y = floorAt(p.x, p.y + 0.3, p.z) + g.cfg.gt; restAt(g, p, g.yaw); return; }
    g.w.position.copy(g.pos);
    g.w.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(g.axis, g.spin * dt));
  }
  let gChk = 0, padPick = false;
  addEventListener('keydown', e => {
    if (e.code === 'KeyE' && !e.repeat) { const t = document.getElementById('rgTalk'); if (!t || t.hidden) pickUp(); }
    if (e.code === 'KeyG' && !e.repeat) pickUp();
  });
  bPick.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); pickUp(); });
  bPick.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); pickUp(); }, { passive: false });
  bPick.addEventListener('mousedown', e => e.stopPropagation());
  let fltT = 0;
  const gTick = dt => {
    for (const g of GUITARS) if (g.state === 'fly') step(g, dt);
    fltT += dt;
    for (const g of GUITARS) if (g.cfg.float) {   // schwebt und dreht sich, Ring am Boden; durchlaufen = einsammeln
      const on = g.state === 'rest'; if (g.ring) g.ring.visible = on;
      if (on) { g.w.position.set(g.pos.x, g.pos.y + 0.75 + Math.sin(fltT * 2) * 0.08, g.pos.z); g.w.rotation.set(0.5, fltT * 1.5, 0);
        const p = RG.player.start, dy = g.pos.y - (p.y - RG.R);
        if (!heldG() && !RG.drive && RG.active && !RG.frozen && Math.hypot(p.x - g.pos.x, p.z - g.pos.z) < 0.8 && dy > -0.8 && dy < 1.5) { g.near = true; pickUp(); } }
    }
    const H = heldG();
    bThrow.hidden = !((has || H) && RG.active && RG.touch && !RG.drive); { const t = H && H.cfg.toss ? 'Weglegen' : 'Werfen'; if (bThrow.textContent !== t) bThrow.textContent = t; }
    { const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean), y = !!(gp && gp.buttons[5] && gp.buttons[5].pressed); if (y && !padY && !tvNear) throwItem(); padY = y;
      const y3 = !!(gp && gp.buttons[3] && gp.buttons[3].pressed); if (y3 && !padY3 && (has || H) && RG.active && !RG.drive && !actVis()) throwItem(); padY3 = y3; }   // 23.12.: △ = werfen, wenn gerade nichts anderes auf △ liegt
    if ((gChk += dt) > 0.12) {
      gChk = 0; const p = RG.player.start, feet = p.y - RG.R; let near = null;
      for (const g of GUITARS) {
        const dy = g.pos.y - feet;
        g.near = !RG.drive && g.state === 'rest' && !(g.cfg.isBat && has) && RG.active && !RG.frozen && Math.hypot(p.x - g.pos.x, p.z - g.pos.z) < 1.6 && dy > -0.8 && dy < 2.0 && (() => { const bb = new T.Box3().setFromObject(g.w), c = bb.getCenter(new T.Vector3()); return aimSphere(c.x, c.y, c.z, Math.max(0.2, bb.getSize(new T.Vector3()).length() * 0.4)); })();
        if (g.near) {   // nicht durch Wände hindurch aufheben
          const eye = RG.player.end, d = g.pos.clone().sub(eye), L = d.length(), r = RG.octree.rayIntersect(new T.Ray(eye.clone(), d.normalize()));
          if (r && r.distance < L - 0.25) g.near = false;
        }
        if (g.near && !near) near = g;
      }
      const talk = document.getElementById('rgTalk'), talkOn = talk && !talk.hidden;
      bPick.hidden = !near; bPick.classList.toggle('up', !!talkOn);
      if (near) bPick.innerHTML = (near.cfg.noDmg ? near.cfg.name + ' aufheben' : 'Waffe aufnehmen') + (RG.touch ? '' : '<kbd>' + (talkOn ? 'G' : 'E') + '</kbd>');
    }
    const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean);
    if (gp) { const b = !!(gp.buttons[3] && gp.buttons[3].pressed), t = document.getElementById('rgTalk'); if (b && !padPick) { if (!t || t.hidden) pickUp(); else play('menu'); } padPick = b; }
    for (const g of GUITARS) if (!g.cfg.isBat) g.h.visible = g.state === 'held';
    hand2.visible = !!H && RG.active && !RG.drive;
    if (gThrowT >= 0) {
      gThrowT += dt; const k = gThrowT;
      if (k < 0.16) { const a = k / 0.16; hand2.position.set(0.30 + 0.04 * a, restY() + 0.2 * a, -0.52 + 0.24 * a); hand2.rotation.set(REST.x - 0.9 * a, REST.y, REST.z + 0.2 * a); }
      else if (H) { release(H); hand2.position.set(0.30, restY(), -0.52); hand2.rotation.set(REST.x, REST.y, REST.z); }
      if (k > 0.4) gThrowT = -1;
    } else if (H && swing < 0) hand2.position.y = restY();   // kein Wippen (lange Schwerter zitterten)
  };
  RG.guitar = { list: GUITARS, get state() { return GUITARS.map(g => g.cfg.id + ':' + g.state).join(' '); }, pickUp(id) { const g = GUITARS.find(g => g.cfg.id === (id || 'akustik')); if (g && g.state === 'rest') { g.near = true; pickUp(); } }, throwNow: doThrow, home: () => GUITARS.forEach(home) };

  /* ---------- Autofahren: „Einsteigen“ an der Fahrertür (links), Gas/Lenken, Handbremse zum Driften, Crash-Schaden, Game over ---------- */
  // Braucht in der Seite: RG.drive-Hook in update()/controls(), RG.keys/inp/padIn, collide() mit RG.octW (Welt ohne Autos).
  const V3 = T.Vector3;
  const CARS = [];
  {
    const groups = {};
    for (const o of cars) (groups[carOf(o)] = groups[carOf(o)] || []).push(o);
    for (const name in groups) {
      const ms = groups[name], box = new T.Box3(); for (const o of ms) box.expandByObject(o);
      const c = box.getCenter(new V3()), sz = box.getSize(new V3());
      const P0 = new T.Matrix4().makeTranslation(c.x, 0, c.z), inv = P0.clone().invert();
      CARS.push({ name, ms, box0: box.clone(), x0: c.x, z0: c.z, x: c.x, z: c.z, th: 0, vel: new V3(), w: 0, steer: 0, y: 0, vy: 0, air: false, apex: 0, pitch: 0, brake: false,
        hx: Math.min(0.93, sz.x / 2), hz: sz.z / 2, h: sz.y, rel: ms.map(o => inv.clone().multiply(o.matrix)), lastCrash: 0 });
    }
  }
  const fwdOf = c => new V3(-Math.sin(c.th), 0, -Math.cos(c.th)), rightOf = c => new V3(Math.cos(c.th), 0, -Math.sin(c.th));
  // 03.12.: Räder drehen sich – Reifen (+ Felgen/Radkappen aus Chrom in Radnähe) je Auto in 4 Räder zerlegen, Drehpunkt = Radmitte
  function wheelSplit(c) {
    const isT = o => /reifen/i.test((o.material && o.material.name) || ''), isC = o => /reifen|chrom/i.test((o.material && o.material.name) || '');
    const V = new V3(), hubs = {};
    for (const o of c.ms) { if (!isT(o)) continue; const M = c.rel[c.ms.indexOf(o)], p = o.geometry.attributes.position;
      for (let k = 0; k < p.count; k++) { V.fromBufferAttribute(p, k).applyMatrix4(M); if (V.y > 1.2) continue; const key = (V.x > 0 ? 'r' : 'l') + (V.z > 0 ? 'b' : 'f'); (hubs[key] = hubs[key] || new T.Box3()).expandByPoint(V); } }
    const H = Object.keys(hubs).map(k => { const b = hubs[k]; return { c: b.getCenter(new V3()), r: (b.max.y - b.min.y) / 2, hx: (b.max.x - b.min.x) / 2, front: k[1] === 'f' }; });
    if (H.length !== 4 || H.some(h => h.r < 0.15)) return;
    c.wheels = H;
    for (const o of [...c.ms]) { if (!isC(o)) continue; const i0 = c.ms.indexOf(o), M = c.rel[i0], g0 = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g0.attributes.position, n = g0.attributes.normal;
      const nm = new T.Matrix3().getNormalMatrix(M), G = H.map(() => ({ p: [], n: [] })), rest = { p: [], n: [] }, a = new V3(), b = new V3(), d = new V3(), nv = new V3();
      for (let t = 0; t + 2 < p.count; t += 3) { a.fromBufferAttribute(p, t).applyMatrix4(M); b.fromBufferAttribute(p, t + 1).applyMatrix4(M); d.fromBufferAttribute(p, t + 2).applyMatrix4(M);
        const cx = (a.x + b.x + d.x) / 3, cy = (a.y + b.y + d.y) / 3, cz = (a.z + b.z + d.z) / 3; let gi = -1;
        H.forEach((h, i) => { if (Math.hypot(cy - h.c.y, cz - h.c.z) < h.r * 1.02 && Math.abs(cx - h.c.x) < h.hx + 0.05) gi = i; });
        const dst = gi < 0 ? rest : G[gi], off = gi < 0 ? null : H[gi].c;
        for (const v of [a, b, d]) dst.p.push(off ? v.x - off.x : v.x, off ? v.y - off.y : v.y, off ? v.z - off.z : v.z);
        for (let q = 0; q < 3; q++) { if (n) nv.fromBufferAttribute(n, t + q).applyMatrix3(nm).normalize(); else nv.set(0, 1, 0); dst.n.push(nv.x, nv.y, nv.z); } }
      if (G.every(g => !g.p.length)) continue;
      const mk = dd => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(dd.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(dd.n, 3)); g.computeBoundingSphere(); return g; };
      o.geometry = mk(rest); c.rel[i0] = new T.Matrix4();
      G.forEach((dd, gi) => { if (!dd.p.length) return; const w = new T.Mesh(mk(dd), o.material); w.name = carOf(o) + '_' + (80 + gi * 4 + (isT(o) ? 0 : 1)); w.castShadow = o.castShadow; w.receiveShadow = o.receiveShadow; w.matrixAutoUpdate = false;
        w.userData.wh = H[gi]; (o.parent || scene).add(w); c.ms.push(w); c.rel.push(new T.Matrix4().makeTranslation(H[gi].c.x, H[gi].c.y, H[gi].c.z)); things.push(w); }); }
  }
  for (const c of CARS) { try { wheelSplit(c); } catch (e) { console.warn('Räder', e); } }
  const _wm = new T.Matrix4(), _wr = new T.Matrix4();
  // Licht: Scheinwerfer + Rücklichter leuchten immer, Bremslicht heller; je Auto ein Scheinwerfer-Kegel
  for (const c of CARS) {
    for (const o of c.ms) { const n = (o.material && o.material.name) || '';
      if (/scheinwerfer/i.test(n)) { o.material = o.material.clone(); o.material.emissive = new T.Color(0xfff2d0); o.material.emissiveIntensity = 1.6; c.head = o; }
      else if (/r(ü|u|\u00fc)?cklicht|rcklicht/i.test(n)) { o.material = o.material.clone(); o.material.emissive = new T.Color(0xff1a0a); o.material.emissiveIntensity = 0.7; (c.tails = c.tails || []).push(o); } }
    c.tailL = new T.PointLight(0xff2010, 0.6, 4, 2); scene.add(c.tailL); c.tailL2 = new T.PointLight(0xff2010, 0.6, 3, 2); scene.add(c.tailL2);   // 03.12. 22:25: je Seite ein Licht an der echten Leuchte
  }
  // 02.12. 23:27: zwei Scheinwerfer-Kegel (links/rechts) statt einem; nur das gefahrene Auto leuchtet, daher ein gemeinsames Paar für alle Autos (gleiche Lichterzahl wie vorher)
  const HL = [0, 1].map(() => { const sp = new T.SpotLight(0xfff0d0, 0, 28, 0.42, 0.55, 1.4); sp.target = new T.Object3D(); scene.add(sp, sp.target); return sp; }); let hlOwner = null;
  const _tb = new T.Box3(), _tc = new V3();
  const carLights = c => {
    const f = fwdOf(c), r = rightOf(c), lift = Math.sin(c.pitch);
    const lit = c === drv;   // Licht nur, solange jemand im Auto sitzt
    const headOk = lit && c.head && !c.head.userData.broken && !st8(c.name).boom;
    if (headOk) { hlOwner = c; HL.forEach((sp, i) => { const sd = (i ? 1 : -1) * 0.62; sp.position.set(c.x + f.x * (c.hz - 0.1) + r.x * sd, c.y + 0.75 + lift * c.hz, c.z + f.z * (c.hz - 0.1) + r.z * sd);
      sp.target.position.set(c.x + f.x * 14 + r.x * sd * 1.6, c.y - 0.6 + lift * 14, c.z + f.z * 14 + r.z * sd * 1.6); sp.target.updateMatrixWorld(); sp.intensity = 18; }); }
    else if (hlOwner === c) { HL.forEach(sp => { sp.intensity = 0; }); hlOwner = null; }
    if (c.head && !c.head.userData.broken && c.head.material.emissive) { c.head.material.emissive.set(headOk ? 0xfff2d0 : 0); c.head.material.emissiveIntensity = headOk ? 1.6 : 0; }
    let tailOk = false;
    for (const o of c.tails || []) { if (o.userData.broken || st8(c.name).boom) continue; if (!lit) { if (o.material.emissive) o.material.emissiveIntensity = 0; continue; } tailOk = true; if (o.material.emissive) { o.material.emissive.set(0xff1a0a); o.material.emissiveIntensity = c.brake ? 3.2 : 0.7; } }
    { const tb = _tb.makeEmpty(); for (const o of c.tails || []) if (o.visible !== false && o.layers.mask & 1) tb.expandByObject(o);   // Leuchten-Box (Welt)
      const it = tailOk ? (c.brake ? 1.3 : 0.3) : 0;
      if (!tb.isEmpty()) { const m = tb.getCenter(_tc), hw = Math.max(0.15, Math.abs((tb.max.x - tb.min.x) * r.x) / 2 + Math.abs((tb.max.z - tb.min.z) * r.z) / 2 - 0.12), y = m.y;
        c.tailL.position.set(m.x + r.x * hw - f.x * 0.12, y, m.z + r.z * hw - f.z * 0.12); c.tailL2.position.set(m.x - r.x * hw - f.x * 0.12, y, m.z - r.z * hw - f.z * 0.12); }
      else { c.tailL.position.set(c.x - f.x * (c.hz + 0.1) + r.x * 0.6, c.y + 0.8, c.z - f.z * (c.hz + 0.1) + r.z * 0.6); c.tailL2.position.set(c.x - f.x * (c.hz + 0.1) - r.x * 0.6, c.y + 0.8, c.z - f.z * (c.hz + 0.1) - r.z * 0.6); }
      c.tailL.intensity = c.tailL2.intensity = it; }
  };
  const placeCar = c => {
    const P = new T.Matrix4().makeRotationY(c.th).multiply(new T.Matrix4().makeRotationX(c.pitch));
    if (c.roll) { const e = -Math.sign(c.roll) * 0.8; P.multiply(new T.Matrix4().makeTranslation(e, 0, 0)).multiply(new T.Matrix4().makeRotationZ(c.roll)).multiply(new T.Matrix4().makeTranslation(-e, 0, 0)); }   // Kippen um die Radkante
    P.setPosition(new V3().setFromMatrixPosition(P).add(new V3(c.x, c.y, c.z)));
    if (c.px === undefined) { c.px = c.x; c.pz = c.z; c.dist = 0; }
    { const f = fwdOf(c), dd = (c.x - c.px) * f.x + (c.z - c.pz) * f.z; if (Math.abs(dd) < 2) c.dist += dd; c.px = c.x; c.pz = c.z; }
    c.ms.forEach((o, i) => { o.matrixAutoUpdate = false; const wh = o.userData.wh;
      if (wh) { _wm.multiplyMatrices(P, c.rel[i]); if (wh.front) _wm.multiply(_wr.makeRotationY(-Math.max(-0.6, Math.min(0.6, (c.steer || 0) * 0.55)))); o.matrix.multiplyMatrices(_wm, _wr.makeRotationX(-c.dist / wh.r)); }   // Rad: lenken (vorn) + drehen (Strecke / Radius)
      else o.matrix.multiplyMatrices(P, c.rel[i]);
      o.userData.base = o.matrix.clone(); o.matrixWorldNeedsUpdate = true; o.updateMatrixWorld(true); });
    carLights(c);
  };
  /* ---------- Vor dem Eingang: 2 silberne Briefkästen (links vor dem festen Glasteil) + große Steine zwischen den Parkplätzen ---------- */
  const WEXTRA = [];   // Meshes, die in die Welt-Kollision (RG.octW) kommen -> Spieler, Autos und Goblin stoßen dagegen
  { const silver = mat(0xc4c9ce, 0.3, 0.85), dark = mat(0x1d1f22, 0.6, 0.3), post = mat(0x55595e, 0.5, 0.6);
    const add = (geo, m, x, y, z, ry = 0) => { const o = new T.Mesh(geo, m); o.position.copy(RG.b2t(x, y, z)); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; scene.add(o); o.updateMatrixWorld(true); return o; };
    const PY = -5.30;   // 34 cm vor der Fassade
    const postG = mat(0x1f3a2b, 0.5, 0.3); for (const bx of [0.66, 1.18]) WEXTRA.push(add(new T.BoxGeometry(0.05, 0.7, 0.05), postG, bx, PY + 0.08, 0.35));   // 13.12.: 30 cm tiefer   // je Briefkasten ein Standbein, dunkelgrün
    [0.66, 1.18].forEach((bx, bi) => {   // zerbeulbar wie Kühlschrank/Autos: Teile heißen „Briefkasten_N_k“ -> eine Gruppe
      const nm = 'Briefkasten_' + (bi + 1) + '_', parts_ = [add(new T.BoxGeometry(0.42, 0.44, 0.30), silver.clone(), bx, PY, 0.7 + 0.22),
        add(new T.BoxGeometry(0.44, 0.03, 0.33), silver.clone(), bx, PY - 0.01, 1.155),          // Dach-Kante
        add(new T.BoxGeometry(0.28, 0.025, 0.01), dark.clone(), bx, PY - 0.153, 1.03),           // Einwurfschlitz
        add(new T.BoxGeometry(0.06, 0.03, 0.01), dark.clone(), bx + 0.12, PY - 0.153, 0.80)];    // Schloss
      WEXTRA.push(parts_[0]);
      parts_.forEach((o, k) => { o.name = nm + (k + 1); o.updateMatrix(); o.matrixAutoUpdate = false; o.updateMatrixWorld(true); things.push(o); props.push(o); });
    });
    // Steine (Ø ca. 70 cm) zwischen den Parkplätzen, ca. 6 m vor der Fassade
    const stoneM = new T.MeshStandardMaterial({ color: 0x8b8781, roughness: 0.92 });
    const stoneV = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.0 });
    const hsh = (a, b, c) => { const t = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return t - Math.floor(t); };
    (RG.RG_MAP ? [[-0.05, -10.95, 0.9], [1.55, -11.05, 1.7], [3.15, -10.9, 2.4]] : [[0.25, -10.95, 0.9], [1.55, -11.05, 1.7], [2.85, -10.9, 2.4]]).forEach(([x, y, seed], i) => {
      if (RG.RG_MAP) {   // 02.12.: kantiger Findling mit hellen/dunklen Stellen (Vertexfarben), facettiert
        let g = new T.IcosahedronGeometry(0.36 * 1.44, 2); const p = g.attributes.position, v = new T.Vector3();   // 02.12.: 23:18 +20 %, 23:27 nochmal +50 % -> 1,8 ×
        const cuts = []; for (let c = 0; c < 7; c++) { const d = new T.Vector3(hsh(seed, c, 1) - 0.5, (hsh(seed, c, 2) - 0.35) * 0.8, hsh(seed, c, 3) - 0.5).normalize(); cuts.push([d, (0.24 + 0.08 * hsh(seed, c, 4)) * 1.44]); }
        for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); v.multiplyScalar(1 + 0.12 * Math.sin(v.x * 11 + seed) * Math.cos(v.z * 9 + seed * 2) + 0.06 * Math.sin(v.y * 17 + seed * 3));
          for (const [d, o] of cuts) { const t = v.dot(d); if (t > o) v.addScaledVector(d, o - t); }   // abgeschlagene Flächen -> Kanten
          v.y *= 0.8; p.setXYZ(k, v.x, v.y, v.z); }
        g = g.toNonIndexed(); g.computeVertexNormals();
        const q = g.attributes.position, col = new Float32Array(q.count * 3), base = new T.Color().setHSL(0.08 + 0.03 * hsh(seed, 9, 9), 0.07 + 0.05 * hsh(seed, 8, 8), 0.36), c = new T.Color();
        for (let k = 0; k < q.count; k++) { v.fromBufferAttribute(q, k); const n1 = 0.5 + 0.5 * Math.sin(v.x * 6.1 + seed * 3) * Math.sin(v.y * 7.3 + seed) * Math.sin(v.z * 5.7 + seed * 2);
          const n2 = hsh(Math.floor(v.x * 22), Math.floor(v.y * 22), Math.floor(v.z * 22) + seed), dark = v.y < -0.17 ? 0.75 : 1;
          c.copy(base).offsetHSL(0, 0, (n1 - 0.5) * 0.22 + (n2 - 0.5) * 0.1); c.multiplyScalar(dark * (0.85 + 0.3 * n1)); c.convertSRGBToLinear(); col.set([c.r, c.g, c.b], k * 3); }
        g.setAttribute('color', new T.BufferAttribute(col, 3));
        const o = add(g, stoneV, x, y, 0.259, seed); WEXTRA.push(o); return; }
      const g = new T.IcosahedronGeometry(0.36, 3), p = g.attributes.position, v = new T.Vector3(), nr = new Float32Array(p.count * 3);
      for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); const n = 1 + 0.13 * Math.sin(v.x * 9 + seed) * Math.cos(v.y * 7 + seed * 2) + 0.07 * Math.sin(v.z * 13 + seed * 3); v.multiplyScalar(n); v.y *= 0.78; p.setXYZ(k, v.x, v.y, v.z); const q = new T.Vector3(v.x, v.y / 0.6, v.z).normalize(); nr.set([q.x, q.y, q.z], k * 3); }
      g.setAttribute('normal', new T.BufferAttribute(nr, 3));   // weiche Normalen (rund statt facettiert)
      const o = add(g, stoneM, x, y, 0.18, seed); WEXTRA.push(o); });
  }
  // Kollisions-Octree der Welt ohne Autos (einmalig beim ersten Einsteigen); Autos kommen in RG.winOct
  function buildWorldOct() {
    if (RG.octW) return;
    const set = new Set(), boxes = CARS.map(c => c.box0.clone().expandByScalar(0.08));
    (function walk(n) { for (const t of n.triangles) set.add(t); for (const s of n.subTrees) walk(s); })(RG.octree);
    const o = new RG.Octree();
    for (const t of set) if (!boxes.some(b => b.containsPoint(t.a) && b.containsPoint(t.b) && b.containsPoint(t.c))) o.addTriangle(t);
    for (const m of WEXTRA) { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = g.attributes.position;   // Briefkästen + Steine
      for (let k = 0; k < p.count; k += 3) o.addTriangle(new T.Triangle(new T.Vector3().fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld), new T.Vector3().fromBufferAttribute(p, k + 1).applyMatrix4(m.matrixWorld), new T.Vector3().fromBufferAttribute(p, k + 2).applyMatrix4(m.matrixWorld))); }
    o.build(); RG.octW = o; rebuildWinOct();
  }
  const capC = RG.player.clone();
  const carCap = (c, yc = c.y + 0.95) => { const f = fwdOf(c), r = c.hx * 0.95, L = Math.max(0.05, c.hz - r);
    capC.radius = r; capC.start.set(c.x - f.x * L, yc, c.z - f.z * L); capC.end.set(c.x + f.x * L, yc, c.z + f.z * L); return capC; };
  const ext = (c, n) => c.hx * Math.abs(n.dot(rightOf(c))) + c.hz * Math.abs(n.dot(fwdOf(c)));

  // Rampe hinter dem Gebäude (Nordseite, Ostteil): 2 m hoch, 40°, schräg Richtung Westsüdwest über das lange Dach -> mit ca. 72–80 km/h landet man oben
  const RAMP = { xT: 11.0, yT: 19.4, h: 3.5, w: 4.2, th: 2.356 }; RAMP.L = RAMP.h / Math.tan(40 * Math.PI / 180);   // 29.11. abends: hinter dem Gebäude (von vorn verdeckt), Fahrtrichtung Südwest (45°) übers Dach
  RAMP.dx = -Math.sin(RAMP.th); RAMP.dy = Math.cos(RAMP.th);   // Fahrtrichtung in Blender-Koordinaten
  const ramp = (() => {
    const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(RAMP.L, 0); sh.lineTo(RAMP.L, RAMP.h); sh.closePath();
    const geo = new T.ExtrudeGeometry(sh, { depth: RAMP.w, bevelEnabled: false }); geo.translate(0, 0, -RAMP.w / 2);
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0x8a8580, roughness: 0.85 }));
    m.rotation.y = RAMP.th - 1.5 * Math.PI; m.position.copy(RG.b2t(RAMP.xT - RAMP.dx * RAMP.L, RAMP.yT - RAMP.dy * RAMP.L, -0.01)); scene.add(m); m.updateMatrixWorld(true);
    const stripe = new T.Mesh(new T.BoxGeometry(RAMP.w, 0.03, 0.25), new T.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.6 }));
    stripe.position.copy(RG.b2t(RAMP.xT - RAMP.dx * 0.12, RAMP.yT - RAMP.dy * 0.12, RAMP.h - 0.08)); stripe.rotation.order = 'YXZ'; stripe.rotation.set(-40 * Math.PI / 180, RAMP.th, 0); scene.add(stripe);
    return m;
  })();
  statics.push(ramp); rebuildWinOct();
  const gRay2 = new T.Raycaster(), DOWN = new V3(0, -1, 0);
  function groundAt(x, z, yRef, up = 2.6) {      // höchster Boden unterhalb yRef + up (Welt ohne Autos + Rampe); 12.12.: up einstellbar (Skateboard 0,6 – Decken von unten tragen nicht)
    const o = new V3(x, yRef + up, z); let best = -1;
    const r = (RG.octW || RG.octree).rayIntersect(new T.Ray(o, DOWN)); if (r && r.distance < 60) best = o.y - r.distance;
    gRay2.set(o, DOWN); gRay2.far = 60; const h = gRay2.intersectObject(ramp, false)[0]; if (h && h.point.y > best) best = h.point.y;
    return best < -0.5 ? 0 : best;
  }
  function verticalStep(c, dt, live) {
    const f = fwdOf(c), d = c.hz - 0.45;
    const gF = groundAt(c.x + f.x * d, c.z + f.z * d, c.y), gR = groundAt(c.x - f.x * d, c.z - f.z * d, c.y), gC = groundAt(c.x, c.z, c.y), gM = Math.max(gC, (gF + gR) / 2);
    if (!c.air) {
      const ny = Math.max(gC, (gF + gR) / 2);
      if (ny < c.y - 0.3) {                                   // Kante / Rampenende: abheben, Tempo entlang der Rampe aufteilen
        c.air = true; c.apex = c.y;
        if (RG.car && RG.car.dbg) RG.car.dbg.push([c.y.toFixed(2), gC.toFixed(2), gF.toFixed(2), gR.toFixed(2), c.vy.toFixed(2)]);
        if (c.vy > 0.5) { const hv = Math.hypot(c.vel.x, c.vel.z), a = Math.atan2(c.vy, hv); c.vy = hv * Math.sin(a); c.vel.multiplyScalar(Math.cos(a)); }
      }
      else { c.vy = c.vy * 0.25 + 0.75 * (ny - c.y) / dt; c.y = ny; c.pitch += (Math.atan2(gF - gR, 2 * d) - c.pitch) * Math.min(1, dt * 18); return; }
    }
    c.vy -= carGrav(c.name) * dt; c.y += c.vy * dt; c.apex = Math.max(c.apex, c.y);
    const hv = Math.hypot(c.vel.x, c.vel.z); c.pitch += (Math.max(-0.7, Math.min(0.7, Math.atan2(c.vy, Math.max(4, hv)) * 0.8)) - c.pitch) * Math.min(1, dt * 2.5);
    if (c.y <= gM) {
      const drop = c.apex - gM, imp = -c.vy; c.y = gM; c.air = false; c.vy = 0;
      if (drop > 5) fallDamage(c, drop); else if (imp > 7) { sThud(); crash(c, imp * 0.6, new V3(0, 1, 0), 1); } else if (imp > 3) sThud();
    }
  }
  function rollStep(c, dt, aLat) {      // Umkippen: Fliehkraft gegen Schwerkraft um die äußere Radkante (01.12.)
    c.roll = c.roll || 0; c.rollV = c.rollV || 0;
    if (c.flipT > 0) { c.flipT -= dt; c.vel.multiplyScalar(Math.exp(-4 * dt)); c.w *= Math.exp(-6 * dt); if (c.flipT <= 0) c.unflip = true; return; }
    if (c.unflip) { const r = Math.max(0, Math.abs(c.roll) - 1.3 * dt); c.roll = Math.sign(c.roll) * r; c.rollV = 0; if (r === 0) c.unflip = false; return; }
    if (c.air) { c.roll += c.rollV * dt; c.rollV *= Math.exp(-0.5 * dt); return; }
    const h = /Bus/.test(c.name) ? 0.95 : 0.62, w = 0.8, I = (h * h + w * w) * 1.4, lim = 0.7 * GRAV * w / h;
    aLat = Math.max(-lim, Math.min(lim, aLat));   // 02.12.: Kurven allein kippen kein Auto mehr (nur noch z. B. schief gelandet)
    const sg = c.roll !== 0 ? Math.sign(c.roll) : Math.sign(aLat) || 1, ph = Math.abs(c.roll), a = aLat * sg;
    const M = a * (h * Math.cos(ph) + w * Math.sin(ph)) - GRAV * (w * Math.cos(ph) - h * Math.sin(ph));
    if (ph < 1e-4 && M <= 0) { c.roll = 0; c.rollV = 0; return; }
    let pv = c.rollV * sg + M / I * dt; pv *= Math.exp(-1.2 * dt); let np = ph + pv * dt;
    if (np <= 0) { if (pv < -1.5) sThud(); np = 0; pv = 0; }
    if (np >= Math.PI / 2) { np = Math.PI / 2; pv = 0; c.flipT = 6; sThud(); sClang(); crash(c, 6, new V3(0, 1, 0), 1); if (c === drv) toast('Umgekippt! Das Auto stellt sich gleich wieder auf.', 3000); }
    c.roll = np * sg; c.rollV = pv * sg;
  }
  function fallDamage(c, drop) {         // Absturz aus großer Höhe (z. B. vom Dach): 50 % Schaden
    const s = st8(c.name); if (s.boom) return;
    s.hits += 50 / 6 / armorOf(c.name); sThud(); sClang();
    dent(c.name, new V3(c.x, c.y + 0.1, c.z), new V3(0, 1, 0), 1.1, 0.14);
    spray(new V3(c.x, c.y + 0.3, c.z), 0xffd36b, 40, 4, 0.04);
    const pct = Math.min(100, Math.round(s.hits * 6 + s.glass * 4));
    
    if (pct >= 100) { s.boom = true; explode(c.name, new V3(0, 1, 0)); if (c === drv) gameOver(); }
  }

  /* Oberfläche */
  const st3 = document.createElement('style');
  st3.textContent = '#rgCar{position:fixed;left:50%;bottom:calc(30px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:16;min-height:52px;padding:0 22px;border-radius:26px;background:#c8371e;border:0;color:#fff;font:700 15px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35);pointer-events:auto;touch-action:manipulation;cursor:pointer}' +
    '#rgCar.up{bottom:calc(92px + env(safe-area-inset-bottom))}#rgCar.drv{bottom:auto;top:calc(72px + env(safe-area-inset-top));min-height:40px;background:rgba(20,19,18,.75)}' +
    '#bGas{right:calc(24px + env(safe-area-inset-right));bottom:calc(28px + env(safe-area-inset-bottom));width:88px;height:88px;background:rgba(40,170,80,.45);border-color:#3fbf68;font-size:15px}' +
    '#bBrk{right:calc(126px + env(safe-area-inset-right));bottom:calc(28px + env(safe-area-inset-bottom));background:rgba(200,55,30,.4);border-color:#c8371e}' +
    '#bGas.on,#bBrk.on{filter:brightness(1.6)}html.rgDrv #bRun{display:none}html.rgDrv #bJump{right:calc(36px + env(safe-area-inset-right));bottom:calc(132px + env(safe-area-inset-bottom))}' +
    '#rgCar kbd{background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);border-radius:5px;padding:1px 6px;color:#fff;margin-left:8px;font:600 12px system-ui}' +
    '#rgDash{position:fixed;top:calc(14px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:16;padding:8px 16px;border-radius:12px;background:rgba(20,19,18,.8);color:#ece8e2;font:700 16px system-ui;font-variant-numeric:tabular-nums;pointer-events:none;text-align:center}' +
    '#rgDash small{display:block;font:500 11px system-ui;color:#b3aca2;margin-top:2px}#rgDash .hb{color:#ffc42e}' +
    '#rgOver{position:fixed;inset:0;z-index:30;display:grid;place-items:center;background:rgba(10,0,0,.45);pointer-events:none}' +
    '#rgOver div{font:900 min(16vw,120px)/1 system-ui;color:#ff3b1f;text-shadow:0 6px 40px rgba(0,0,0,.7);letter-spacing:.04em;text-align:center}#rgOver small{display:block;font:600 16px system-ui;color:#fff;letter-spacing:0;margin-top:14px}';
  document.head.appendChild(st3);
  const bCar = document.createElement('button'); bCar.id = 'rgCar'; bCar.hidden = true; document.body.appendChild(bCar);
  const dash = document.createElement('div'); dash.id = 'rgDash'; dash.hidden = true; document.body.appendChild(dash);
  const tc = document.getElementById('touch') || document.body, touchBtn = (id, txt) => { const b = document.createElement('div'); b.className = 'tbtn'; b.id = id; b.textContent = txt; b.hidden = true; tc.appendChild(b); return b; };
  const bGas = touchBtn('bGas', 'Gas'), bBrk = touchBtn('bBrk', 'Bremse');
  let gasDown = false, brkDown = false;
  for (const [b, set] of [[bGas, v => gasDown = v], [bBrk, v => brkDown = v]]) {
    b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); set(true); b.classList.add('on'); }, { passive: false });
    for (const ev of ['touchend', 'touchcancel']) b.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); set(false); b.classList.remove('on'); }, { passive: false });
  }
  const over = document.createElement('div'); over.id = 'rgOver'; over.hidden = true; over.innerHTML = '<div>GAME OVER<small>Neustart in 3 Sekunden …</small></div>'; document.body.appendChild(over);

  /* Motor + Reifen */
  let eng = null;
  const engStart = () => { if (!ac || !sndOn() || eng) return; const o1 = ac.createOscillator(), o2 = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lp.frequency.value = 420; g.gain.value = 0.0001; o1.connect(lp); o2.connect(lp); lp.connect(g).connect(OUTB()); o1.start(); o2.start();
    const ns = ac.createBufferSource(); ns.buffer = noise(); ns.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2300; bp.Q.value = 3; const sg = ac.createGain(); sg.gain.value = 0; ns.connect(bp).connect(sg).connect(OUTB()); ns.start();
    eng = { o1, o2, lp, g, ns, sg }; };
  // 04.12.: Handbremse/Rutschen – Reifenquietschen + schwarze Reifenspuren
  let sq = null;
  function squeal(v) {
    if (!sq) { if (!ok() || v < 0.05) return; const len = ac.sampleRate, b = ac.createBuffer(1, len, len), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const n = ac.createBufferSource(); n.buffer = b; n.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 7;
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 1100; const og = ac.createGain(); og.gain.value = 0.35; const bp2 = ac.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 2200; bp2.Q.value = 3;
      const lfo = ac.createOscillator(); lfo.frequency.value = 9; const lg = ac.createGain(); lg.gain.value = 70; lfo.connect(lg).connect(o.frequency);
      const g = ac.createGain(); g.gain.value = 0; n.connect(bp).connect(g); o.connect(og).connect(bp2).connect(g); g.connect(OUTB()); n.start(); o.start(); lfo.start(); sq = { g, o }; }
    const t = ac.currentTime; sq.g.gain.setTargetAtTime(ok() ? Math.min(1, v) * 0.16 : 0, t, v > 0.05 ? 0.04 : 0.12); sq.o.frequency.setTargetAtTime(950 + 450 * Math.min(1, v), t, 0.1);
  }
  const SKN = 1600, skP = new Float32Array(SKN * 12), skG = new T.BufferGeometry(); skG.setAttribute('position', new T.BufferAttribute(skP, 3));
  { const idx = new Uint32Array(SKN * 6); for (let i = 0; i < SKN; i++) { const b = i * 4; idx.set([b, b + 1, b + 2, b, b + 2, b + 3], i * 6); } skG.setIndex(new T.BufferAttribute(idx, 1)); }
  const skM = new T.Mesh(skG, new T.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: 0.62, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  skM.frustumCulled = false; skM.renderOrder = 1; skM.userData.noAO = true; scene.add(skM);
  let skI = 0; const skLast = [null, null];
  function skidTick(c, slip) {
    squeal(slip);
    if (slip < 0.15) { skLast[0] = skLast[1] = null; return; }
    const f = fwdOf(c), r = rightOf(c); let ch = false;
    for (let s = 0; s < 2; s++) { const p = new V3(c.x, 0, c.z).addScaledVector(f, -c.hz * 0.62).addScaledVector(r, (s ? 1 : -1) * (c.hx - 0.2)); p.y = c.y + 0.02;
      const L = skLast[s]; if (!L || L.distanceTo(p) > 2) { skLast[s] = p; continue; } if (L.distanceTo(p) < 0.18) continue;
      const dir = p.clone().sub(L).normalize(), sd = new V3(-dir.z, 0, dir.x).multiplyScalar(0.11), b = skI * 12;
      [L.clone().add(sd), L.clone().sub(sd), p.clone().sub(sd), p.clone().add(sd)].forEach((v, j) => { skP[b + j * 3] = v.x; skP[b + j * 3 + 1] = v.y; skP[b + j * 3 + 2] = v.z; });
      skI = (skI + 1) % SKN; skLast[s] = p; ch = true; }
    if (ch) skG.attributes.position.needsUpdate = true;
  }
  const engStop = () => { if (!eng) return; try { eng.o1.stop(); eng.o2.stop(); eng.ns.stop(); } catch (e) {} eng = null; };

  let drv = null, near = null, overT = 0, offYaw = 0, offPitch = 0, lastYaw = 0, lastPitch = 0;
  CARS.forEach(carLights);   // Startzustand: Licht aus
  const camS = new V3();
  function enter(c) {
    if (drv || !RG.active) return;
    buildWorldOct();
    drv = c; c.vel.set(0, 0, 0); c.w = 0; offYaw = 0; offPitch = 0;
    camS.copy(new V3(c.x, 0, c.z)).addScaledVector(fwdOf(c), -6).setY(2.6);
    bCar.hidden = true; bPick.hidden = true; hand.visible = false; hand2.visible = false;
    if (RG.onTp && !RG.onTp.__car) { const prev = RG.onTp; RG.onTp = Object.assign(v => { if (drv) leave(true); prev(v); }, { __car: true }); }
    else if (!RG.onTp) RG.onTp = Object.assign(() => { if (drv) leave(true); }, { __car: true });
    RG.drive = driveStep; engStart(); play('menu'); carLights(c);
    const bj = document.getElementById('bJump'); if (bj) bj.textContent = 'Handbremse';
    if (!RG.touch) keyHint('Auto', [['W / S', 'Gas / Bremse'], ['A / D', 'Lenken'], ['Leertaste', 'Handbremse (driften)'], ['Maus', 'Umschauen'], ['E', 'Aussteigen']], 7000); else toast('Fahren: ' + (RG.touch ? 'Stick = lenken, <b>Gas</b> / <b>Bremse</b> rechts, <b>Handbremse</b> zum Driften' : '<b>W/S</b> Gas/Bremse, <b>A/D</b> lenken, <b>Leertaste</b> Handbremse, <b>E</b> aussteigen') + (RG.pad ? ' · Controller: RT/LT, Stick, A = Handbremse' : ''), 6000);
  }
  function leave(force) {
    const c = drv; if (!c) return;
    if (!force && Math.hypot(c.vel.x, c.vel.z) > 2.5) { toast('Erst langsamer werden …', 1200); return; }
    drv = null; RG.drive = null; engStop(); skidTick(c, 0); dash.hidden = true; c.brake = false; carLights(c);
    const bj = document.getElementById('bJump'); if (bj) bj.textContent = 'Springen';
    rebuildWinOct();
    if (force) return;
    const f = fwdOf(c), r = rightOf(c), test = RG.player.clone();
    const cands = [r.clone().multiplyScalar(-(c.hx + 0.6)), r.clone().multiplyScalar(c.hx + 0.6), f.clone().multiplyScalar(-(c.hz + 0.6)), f.clone().multiplyScalar(c.hz + 0.6)];
    let spot = null;
    for (const d of cands) {
      const p = new V3(c.x + d.x, 0, c.z + d.z); p.y = floorAt(p.x, c.y + 1.2, p.z);
      test.start.set(p.x, p.y + RG.R + 0.06, p.z); test.end.set(p.x, p.y + RG.H - RG.R + 0.06, p.z);
      if (!(RG.octW.capsuleIntersect(test)) && !(RG.winOct && RG.winOct.capsuleIntersect(test))) { spot = p; break; }
    }
    if (!spot) spot = new V3(c.x, c.y + c.h + 0.2, c.z);
    RG.player.start.set(spot.x, spot.y + RG.R + 0.05, spot.z); RG.player.end.set(spot.x, spot.y + RG.H - RG.R + 0.05, spot.z);
    RG.vel.set(0, 0, 0); cam.rotation.set(0, c.th, 0);
  }
  function crash(c, sp, n, mult) {      // n zeigt in das Auto hinein; 1 Keulenschlag = 1 Treffer
    const now = performance.now(); if (now - c.lastCrash < 260) return; c.lastCrash = now;
    const s = st8(c.name); if (s.boom) return;
    s.hits += 3 * Math.min(2, Math.max(0.5, sp / 7)) * mult / armorOf(c.name);
    const ctr = new V3(c.x, c.y + 0.75, c.z), pt = ctr.clone().addScaledVector(n, -ext(c, n));
    dent(c.name, pt, n, 0.5, 0.1 * Math.min(1.6, sp / 7) * mult);
    spray(pt, 0xffd36b, 22, 3.5, 0.03); spray(pt, /Bus/.test(c.name) ? 0xb4b8bd : 0x2a2b2e, 20, 2.5, 0.03); sClang(); sThud();
    if (sp > 9) for (const o of c.ms) if (kind(o) === 'glass' && Math.random() < 0.35) { prep(o); if (!o.userData.cracked) { o.userData.cracked = true; o.material.color.set(0xcfdbe3); o.material.transparent = true; o.material.opacity = 0.62; } }
    const pct = Math.min(100, Math.round(s.hits * 6 + s.glass * 4));
    
    if (c === drv && RG.shake) RG.shake(Math.min(0.8, sp / 18));
    if (pct >= 100 && !s.boom) { s.boom = true; explode(c.name, n); if (c === drv) gameOver(); }
  }
  function gameOver() { if (overT) return; overT = performance.now(); over.hidden = false; engStop(); setTimeout(() => play('gameover', 1), 650); setTimeout(() => softReset(), 3000); }

  const nW = new V3();
  function worldCollide(c, damage) {
    for (let k = 0; k < 3; k++) {
      const r = RG.octW.capsuleIntersect(carCap(c)); if (!r) return;
      if (Math.abs(r.normal.y) > 0.6) { if (r.normal.y > 0 && c.air && c.vy < 0) { c.y += r.depth; } else if (r.normal.y < 0 && c.vy > 0) c.vy = 0; continue; }   // Boden/Decke: nicht seitlich schieben
      nW.set(r.normal.x, 0, r.normal.z); if (nW.lengthSq() < 1e-6) return; nW.normalize();
      c.x += nW.x * r.depth; c.z += nW.z * r.depth;
      const vn = c.vel.dot(nW);
      if (vn < 0) { const vt = c.vel.clone().addScaledVector(nW, -vn); c.vel.copy(vt.multiplyScalar(0.85)).addScaledVector(nW, -0.3 * vn); c.w *= 0.5;
        if (damage && -vn > 2.5) crash(c, -vn, nW, 1); }
    }
  }
  function carCar(a, b) {               // OBB gegen OBB (2D, Trennachsen)
    if (Math.abs(a.y - b.y) > 1.4) return;
    const axes = [fwdOf(a), rightOf(a), fwdOf(b), rightOf(b)], d = new V3(a.x - b.x, 0, a.z - b.z);
    let best = Infinity, bn = null;
    for (const ax of axes) { const ov = ext(a, ax) + ext(b, ax) - Math.abs(d.dot(ax)); if (ov <= 0) return; if (ov < best) { best = ov; bn = ax.clone().multiplyScalar(d.dot(ax) >= 0 ? 1 : -1); } }
    a.x += bn.x * best * 0.55; a.z += bn.z * best * 0.55; b.x -= bn.x * best * 0.45; b.z -= bn.z * best * 0.45;
    const vr = a.vel.clone().sub(b.vel).dot(bn);
    if (vr < 0) { const ma = massOf(a.name), mb = massOf(b.name), j = -1.3 * vr / (1 / ma + 1 / mb); a.vel.addScaledVector(bn, j / ma); b.vel.addScaledVector(bn, -j / mb); b.w += (Math.random() - 0.5) * -vr * 0.3;
      if (-vr > 2.5) { crash(a, -vr, bn, 1); crash(b, -vr, bn.clone().negate(), 1.3); } }
    placeCar(b);
  }
  function driveStep(dt) {
    const c = drv; if (!c) return;
    const k = RG.keys || {}, ip = RG.inp || {}, pi = RG.padIn, live = RG.active && !RG.frozen && !overT;
    const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean), bv = i => gp && gp.buttons[i] ? gp.buttons[i].value : 0;
    let thr = 0, str = 0, hb = false;
    if (live) {
      thr = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + (RG.touch ? (gasDown ? 1 : 0) - (brkDown ? 1 : 0) : (ip.y || 0)) + (pi ? pi.y : 0) + bv(7) - bv(6) + bv(0) - bv(2);   // 11.12.: Controller ✕ = Gas, □ = Bremse, ○ = Handbremse; Handy: Stick nur lenken, Gas/Bremse eigene Knöpfe
      str = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + (ip.x || 0) + (pi ? pi.x : 0);
      hb = !!(k.Space || ip.jump || bv(1) > 0.5);
      thr = Math.max(-1, Math.min(1, thr)); str = Math.max(-1, Math.min(1, str));
    }
    if (c.flipT > 0 || c.unflip) { thr = 0; str = 0; hb = false; }   // umgekippt: kein Fahren
    c.steer += (str - c.steer) * (1 - Math.exp(-7 * dt));
    let f = fwdOf(c), r = rightOf(c), vF = c.vel.dot(f), vR = c.vel.dot(r);
    const fast = /SUV/.test(c.name) ? 1.2 : 1, VMAX = /SUV/.test(c.name) ? 240 / 3.6 : 180 / 3.6, ACC = /SUV/.test(c.name) ? 6.5 : 4.2;   // realistisch: X1 0–100 in ca. 7,5 s, VW-Bus ca. 19 s; nimmt mit dem Tempo ab   // Höchsttempo: X1 240 km/h, VW 180 km/h; X1 beschleunigt 20 % stärker
    c.brake = live && (hb || (thr < 0 && vF > 0.3));
    if (!c.air) {
      if (thr > 0) vF += thr * (vF < 0 ? 14 : ACC * Math.max(0.3, 1 - (vF / VMAX) ** 4)) * dt;
      else if (thr < 0) vF += thr * (vF > 0.3 ? 14 : ACC * 0.6 * Math.max(0.3, 1 - (-vF / VMAX) ** 4)) * dt;   // rückwärts: gleiches Höchsttempo, 40 % schwächere Beschleunigung (30.11.)
      vF = Math.max(-VMAX, Math.min(VMAX, vF));
      vF *= Math.exp(-(thr === 0 ? 0.25 : 0.1) * dt) ; if (thr === 0 && Math.abs(vF) < 0.15) vF = 0;
      if (hb) vF *= Math.exp(-0.9 * dt);
      const grip = hb ? 0.9 : Math.abs(vR) > 3 ? 3.5 : 10;
      vR *= Math.exp(-grip * dt);
    }
    const delta = c.steer * 0.62 * (1 - Math.min(0.55, Math.abs(vF) / 36));
    let yaw = c.air ? 0 : vF / 2.7 * Math.tan(delta) * (hb ? 1.7 : 1);
    c.w += (yaw - c.w) * (1 - Math.exp(-(c.air ? 10 : hb ? 4 : 12) * dt));   // in der Luft: Drehung läuft aus, kein Weiterlenken
    c.th -= c.w * dt;
    f = fwdOf(c); r = rightOf(c);
    c.vel.copy(f).multiplyScalar(vF).addScaledVector(r, vR);
    c.x += c.vel.x * dt; c.z += c.vel.z * dt;
    skidTick(c, !c.air && live ? Math.max(hb && Math.abs(vF) > 2 ? Math.min(1, Math.abs(vF) / 10) : 0, Math.min(1, Math.max(0, Math.abs(vR) - 1.5) / 4)) : 0);   // 04.12.
    verticalStep(c, dt, live); rollStep(c, dt, c.air ? 0 : vF * c.w * 0.35);
    worldCollide(c, true);
    for (const o of CARS) if (o !== c) carCar(c, o);
    placeCar(c);
    // Spieler-Kapsel fährt mit (Coins einsammeln geht weiter)
    RG.player.start.set(c.x, c.y + RG.R + 0.05, c.z); RG.player.end.set(c.x, c.y + RG.H - RG.R + 0.05, c.z); RG.vel.set(0, 0, 0);
    // Verfolgerkamera (Umschauen mit Maus/Stick bleibt möglich, schwenkt zurück)
    const dY = Math.atan2(Math.sin(cam.rotation.y - lastYaw), Math.cos(cam.rotation.y - lastYaw)), dP = cam.rotation.x - lastPitch;
    offYaw = Math.max(-Math.PI, Math.min(Math.PI, offYaw + dY)); offPitch = Math.max(-0.35, Math.min(0.5, offPitch + dP));
    if (Math.abs(vF) > 2) offYaw *= Math.exp(-1.2 * dt);
    const yw = c.th + offYaw, back = new V3(Math.sin(yw), 0, Math.cos(yw));
    const tgt = new V3(c.x, c.y + 1.3, c.z).addScaledVector(f, 1.2);
    const want = new V3(c.x, c.y + 2.6 - offPitch * 3, c.z).addScaledVector(back, 6.2);
    camS.lerp(want, 1 - Math.exp(-9 * dt));
    const dir = camS.clone().sub(tgt), L = dir.length(); dir.normalize();
    const hit = RG.octW.rayIntersect(new T.Ray(tgt.clone(), dir));
    cam.position.copy(hit && hit.distance < L ? tgt.clone().addScaledVector(dir, Math.max(0.5, hit.distance - 0.3)) : camS);
    cam.lookAt(tgt); lastYaw = cam.rotation.y; lastPitch = cam.rotation.x;
    if (eng) { const sp = Math.abs(vF), g = sp % 6.5; eng.o1.frequency.value = 34 + g * 9 + sp * 1.5 + Math.max(0, thr) * 8; eng.o2.frequency.value = eng.o1.frequency.value * 0.5;
      eng.g.gain.value = overT ? 0.0001 : 0.035 + Math.max(0, thr) * 0.025; eng.lp.frequency.value = 300 + sp * 25 + Math.max(0, thr) * 300;
      eng.sg.gain.value = Math.min(0.12, Math.max(0, (Math.abs(vR) - 2.2) / 40 + (hb && Math.abs(vF) > 4 ? 0.05 : 0))); }
    dashT += dt;
    if (dashT > 0.1) { dashT = 0; const s = st8(c.name), pct = Math.min(100, Math.round(s.hits * 6 + s.glass * 4));
      dash.hidden = true; if (0) dash.innerHTML = Math.round(Math.abs(vF) * 3.6) + ' km/h' + (hb ? ' <span class="hb">· Handbremse</span>' : '') + '<small>' + label(c.name) + ' · Schaden ' + pct + ' %</small>'; }
  }
  let dashT = 0;
  // geschobenes Gegner-Auto rollt aus
  function idleCars(dt) {
    for (const c of CARS) {
      if (c === drv || (c.vel.lengthSq() < 1e-4 && !c.flipT && !c.unflip && !c.roll)) { if (c !== drv) c.vel.set(0, 0, 0); continue; }
      c.vel.multiplyScalar(Math.exp(-2.8 * dt)); c.w *= Math.exp(-3 * dt); c.th -= c.w * dt;
      c.x += c.vel.x * dt; c.z += c.vel.z * dt; verticalStep(c, dt, false); rollStep(c, dt, 0); if (RG.octW) worldCollide(c, false); placeCar(c);
      if (c.vel.lengthSq() < 1e-3 && !drv) { c.vel.set(0, 0, 0); rebuildWinOct(); }
    }
  }
  function enterKey() { if (drv) { leave(false); return true; } if (near) { enter(near); return true; } return false; }
  addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat) { const t = document.getElementById('rgTalk'); if ((!t || t.hidden) && bPick.hidden) enterKey(); } }, true);
  bCar.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); enterKey(); });
  bCar.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); enterKey(); }, { passive: false });
  bCar.addEventListener('mousedown', e => e.stopPropagation());
  let carChk = 0, padCar = false;
  function carTick(dt) {
    idleCars(dt);
    if ((carChk += dt) > 0.12) {
      carChk = 0; near = null;
      if (!drv && RG.active && !RG.frozen && !overT) {
        const p = RG.player.start, feet = p.y - RG.R;
        for (const c of CARS) {
          if (st8(c.name).boom) continue;
          const door = new V3(c.x, 0, c.z).addScaledVector(rightOf(c), -(c.hx + 0.25)).addScaledVector(fwdOf(c), 0.25);
          if (Math.hypot(p.x - door.x, p.z - door.z) < 1.25 && feet - c.y < 0.8 && feet - c.y > -0.5 && aimHit(c.ms)) { near = c; break; }
        }
      }
      const talk = document.getElementById('rgTalk'), up = (talk && !talk.hidden) || !bPick.hidden;
      bCar.hidden = !(near || (drv && !overT)); bCar.classList.toggle('up', !!up && !drv); bCar.classList.toggle('drv', !!drv);
      bCar.innerHTML = (drv ? 'Aussteigen' : 'Einsteigen') + (RG.touch ? '' : '<kbd>E</kbd>');
      const tOn = !!(drv && RG.touch && !overT); bGas.hidden = bBrk.hidden = !tOn; document.documentElement.classList.toggle('rgDrv', !!drv);
      if (!tOn) { gasDown = brkDown = false; bGas.classList.remove('on'); bBrk.classList.remove('on'); }
    }
    if (gp_()) { const b = gp_().buttons[3] && gp_().buttons[3].pressed; if (b && !padCar && (drv || (near && bPick.hidden))) enterKey(); padCar = !!b; }
  }
  const gp_ = () => [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean);

  /* ---------- Neustart nach Game over: alles auf Anfang ---------- */
  const snap = things.concat(wins).map(o => ({ o, g: o.geometry, m: o.material, mx: o.matrix.clone(), v: o.visible, au: o.matrixAutoUpdate }));
  function softReset() {
    if (drv) { drv = null; RG.drive = null; } engStop(); dash.hidden = true;
    const bj = document.getElementById('bJump'); if (bj) bj.textContent = 'Springen';
    for (const s of snap) { const o = s.o; o.geometry = s.g; o.material = s.m; o.visible = s.v; o.matrix.copy(s.mx); o.matrixAutoUpdate = s.au; o.matrixWorldNeedsUpdate = true;
      delete o.userData.rgPrep; delete o.userData.orig; delete o.userData.base; delete o.userData.cracked; o.updateMatrixWorld(true); }
    for (const c of CARS) { c.x = c.x0; c.z = c.z0; c.th = 0; c.vel.set(0, 0, 0); c.w = 0; c.steer = 0; c.y = 0; c.vy = 0; c.air = false; c.pitch = 0; c.brake = false; c.roll = 0; c.rollV = 0; c.flipT = 0; c.unflip = false; }
    setTimeout(() => CARS.forEach(carLights), 50);
    for (const k in state) delete state[k];
    broken.length = 0; shakes.length = 0; for (const w of wins) if (w.userData.bars) for (const b of w.userData.bars) b.visible = true;
    for (const q of parts) scene.remove(q.p); parts.length = 0;
    for (const q of chunks) scene.remove(q.m); chunks.length = 0;
    for (const f of fires) { scene.remove(f.flames, f.smoke); freeLight(f.light); if (f.flash) freeLight(f.flash); } fires.length = 0;
    has = false; swing = -1; setPose(REST, REST, 0);
    for (const g of GUITARS) home(g); gThrowT = -1;
    if (RG.extraReset) RG.extraReset();
    if (typeof hdCars !== 'undefined') setTimeout(() => hdCarShow(true), 0);
    rebuildWinOct();
    for (const sn of snap) if (sn.pg) { const o = sn.o; o.geometry = sn.pg.clone(); o.material = sn.pm.clone(); o.userData.rgPrep = true; o.userData.orig = o.geometry.attributes.position.array.slice(); }   // vorbereitete Autoteile direkt wiederherstellen (kein erneutes Unterteilen)
    CARS.forEach(placeCar);   // alle Autoteile (auch HD) wieder an ihre Stelle – sonst landet das HD-Auto im Ursprung (Treppenhaus)
    over.hidden = true; overT = 0;
    RG.teleport('start'); RG.vel.set(0, 0, 0);
    toast('Neue Runde – alles wieder heil', 2200);
  }
  RG.car = { list: CARS, groundAt, RAMP, enter: i => enter(CARS[i || 0]), leave: () => leave(true), get driving() { return drv && drv.name; }, reset: softReset, crash };
  /* ---------- Live-Daten aus dem Hub: Alex am Schreibtisch, Bildschirm, Highscore-Fernseher, echte Uhrzeit + Wetter ---------- */
  const BASE = location.pathname.startsWith('/rundgang/s/') ? location.pathname.replace(/\/+$/, '') : '/rundgang';
  const LIVE = { working: false, screen: null, ok: false };
  // Alex (3D-Scan): Timer läuft -> steht vor seinem Schreibtisch und schaut drauf
  let alexObj = null; scene.traverse(o => { if (!alexObj && /^Alex/.test(o.name) && /Scan/i.test(o.name)) alexObj = o; });
  const alexM0 = alexObj ? alexObj.matrix.clone() : null;   // Seite: matrixAutoUpdate aus, Matrix = Weltmatrix
  const ALEX_DESK = { x: 10.6, y: 3.24, yaw: 2.57 };   // vor dem Schreibtisch (Rückkante x 11,85), Blick nach Osten
  RG.alexPos = { x: 10.63, y: 4.5 };
  // 23.12.: einfache Kollision für die Figur (Zylinder statt 34.000 Dreiecke im Welt-Octree -> Ruckler in ihrer Nähe)
  const alexCol = new T.Mesh(new T.CylinderGeometry(0.27, 0.27, 1.8, 10)), alexBox = new T.Box3(); alexCol.name = 'Alex Kollision'; if (alexObj) statics.push(alexCol); RG.alexBox = alexBox;
  function setAlex(work) {
    RG.alexPos = work ? { x: ALEX_DESK.x, y: ALEX_DESK.y } : { x: 10.63, y: 4.5 };
    if (!alexObj) return;
    alexCol.position.copy(work ? RG.b2t(RG.alexPos.x, RG.alexPos.y, 1.035) : RG.b2tN(10.61, 4.40, 1.035)); alexCol.updateMatrixWorld(true); alexBox.setFromObject(alexCol); rebuildWinOct();
    alexObj.matrixAutoUpdate = false;
    if (work) { const p0 = new V3().setFromMatrixPosition(alexM0), p = RG.b2t(ALEX_DESK.x, ALEX_DESK.y, 0);
      alexObj.matrix.copy(new T.Matrix4().makeTranslation(p.x, p0.y, p.z).multiply(new T.Matrix4().makeRotationY(ALEX_DESK.yaw)).multiply(new T.Matrix4().makeTranslation(-p0.x, -p0.y, -p0.z)).multiply(alexM0)); }
    else alexObj.matrix.copy(alexM0);
    alexObj.matrixWorldNeedsUpdate = true; alexObj.updateMatrixWorld(true);
    // 03.12. 22:25: Füße stehen im Modell (v10u) auf dem Regie-Boden – kein Nachkorrigieren per Strahl mehr
  }
  setAlex(false);
  // Bildschirm auf Alex' Schreibtisch
  let monScr = null;
  const mon = new T.Group(), monCv = document.createElement('canvas'); monCv.width = 640; monCv.height = 360;
  const monTex = new T.CanvasTexture(monCv); monTex.colorSpace = T.SRGBColorSpace;
  { const dark = mat(0x111214, 0.4, 0.3);
    const scr = new T.Mesh(new T.PlaneGeometry(0.66, 0.37), new T.MeshBasicMaterial({ map: monTex, toneMapped: false })); scr.position.set(0, 0.33, 0); scr.rotation.y = -Math.PI / 2; mon.add(scr); monScr = scr;
    const bez = new T.Mesh(new T.BoxGeometry(0.03, 0.4, 0.69), dark); bez.position.set(0.017, 0.33, 0); mon.add(bez);
    const neck = new T.Mesh(new T.BoxGeometry(0.03, 0.2, 0.05), dark); neck.position.set(0.06, 0.1, 0); mon.add(neck);
    const foot = new T.Mesh(new T.BoxGeometry(0.2, 0.012, 0.26), dark); foot.position.set(0.06, 0.006, 0); mon.add(foot);
    mon.position.copy(RG.b2t(11.55, 3.24, 0.875)); if (RG.RG_MAP) mon.position.x += 0.12; scene.add(mon);   // 03.12.: 12 cm weiter nach hinten (Osten)
    if (RG.RG_MAP) { const kb = new T.Mesh(new T.BoxGeometry(0.12, 0.012, 0.42), mat(0xdcdddf, 0.45, 0.2)); kb.position.set(mon.position.x - 0.36, mon.position.y + 0.006, mon.position.z); kb.castShadow = true; scene.add(kb);   // Tastatur + weiße Maus davor
      const ms = new T.Mesh(new T.SphereGeometry(0.03, 20, 12), mat(0xf4f4f4, 0.25, 0)); ms.scale.set(1.9, 0.36, 1.0); ms.position.set(mon.position.x - 0.36, mon.position.y + 0.008, mon.position.z + 0.33); ms.castShadow = true; scene.add(ms); } }   // Schreibtisch steht auf 13,5 cm Studioboden
  const esc = s => String(s == null ? '' : s);
  // Pro-Q-Gesicht (aus der Anwendung „Ich Bin Pro Q“): Ruhe-Gesicht mit Blinzeln und Blickwechseln
  const PQ = (() => {
    const EYE_G = 9.9, EYE_DR = -19.9, LIP_G = 2.95, JAW_G = -18.4, LIP_DR_C = -10.55, JAW_DR_C = 10.0, EYE_R_CC = 82, EYE_L_CC = 40, MOUTH_CC = 62, EYE_Q = 2.5;
    const dB2cc = d => Math.max(0, Math.min(127, Math.round((d + 30) / 60 * 127))), cc2dB = c => c / 127 * 60 - 30;
    const q2cc = q => Math.max(0, Math.min(127, Math.round(127 * Math.log(q / 0.025) / Math.log(1600)))), cc2q = c => 0.025 * Math.pow(1600, c / 127);
    const DB_TOP = 13, DB_BOT = -23, X0 = 125.6 / 1745, XS = 11.86 / 1745, OCT = Math.log2(3000) / 127, N = 200;
    const COL = { eyeR: [116, 186, 74], eyeL: [86, 132, 214], pup: [150, 110, 230], lip: [214, 120, 150], jaw: [196, 72, 86], tot: [233, 210, 110] };
    const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
    let talkEnv = null, talkT0 = 0, talkM = 0;
    let G = null, blinkQ = [], nextBlink = 0, gazeFrom = [0, 0], gazeTo = [0, 0], gazeT0 = 0, nextGaze = 0, mouth = 0, mouthT = 0;
    const xOfCC = c => G.xo + (X0 + XS * c) * G.xk, ccOfX = x => ((x - G.xo) / G.xk - X0) / XS, yOf = d => G.yo + (DB_TOP - d * (G.k == null ? 1 : G.k)) / (DB_TOP - DB_BOT) * G.PH;
    const bell = (cx, c0, g, q) => { if (Math.abs(g) < 1e-3) return 0; const A = Math.pow(10, g / 40), w = Math.pow(2, (cx - c0) * OCT), re = 1 - w * w; return 10 * Math.log10((re * re + Math.pow(w * A / q, 2)) / (re * re + Math.pow(w / (A * q), 2))); };
    const curve = fn => { const a = new Float32Array(N + 1); for (let i = 0; i <= N; i++) a[i] = fn(ccOfX(i / N * G.W)); return a; };
    const path = (a, back) => { const X = G.ctx; if (!back) { X.moveTo(0, yOf(a[0])); for (let i = 1; i <= N; i++) X.lineTo(i / N * G.W, yOf(a[i])); } else for (let i = N; i >= 0; i--) X.lineTo(i / N * G.W, yOf(a[i])); };
    const Z = new Float32Array(N + 1);
    const fillB = (a, b, col) => { const X = G.ctx; X.beginPath(); path(a); path(b, true); X.closePath(); X.fillStyle = col; X.fill(); };
    const line = (a, col, w = 1.3) => { const X = G.ctx; X.beginPath(); path(a); X.strokeStyle = col; X.lineWidth = w * G.s; X.stroke(); };
    const dot = (c, d, col, r = 5) => { const X = G.ctx; X.beginPath(); X.arc(xOfCC(c), yOf(d), r * G.s, 0, 7); X.fillStyle = rgba(col, 1); X.fill(); X.strokeStyle = '#fff6'; X.lineWidth = G.s; X.stroke(); };
    function blinkVal(now) { let e = 1; blinkQ = blinkQ.filter(b => now - b.t < 230); for (const b of blinkQ) { const t = now - b.t; let v = 1; if (t < 0) continue; if (t < 50) v = 1 - b.depth * Math.pow(t / 50, 2); else if (t < 80) v = 1 - b.depth; else if (t < 210) { const u = (t - 80) / 130; v = 1 - b.depth * Math.pow(1 - u, 2); } e = Math.min(e, v); } return e; }
    const sm = (now, i) => { const u = Math.max(0, Math.min(1, (now - gazeT0) / 140)), q = u * u * (3 - 2 * u); return gazeFrom[i] + (gazeTo[i] - gazeFrom[i]) * q; };
    function ccs(now) {
      if (now > nextBlink) { blinkQ.push({ t: now, depth: Math.random() < 0.12 ? 0.5 : 1 }); if (Math.random() < 0.3) blinkQ.push({ t: now + 240, depth: 1 }); nextBlink = now + 900 + Math.random() * 2600; }
      if (now > nextGaze) { gazeFrom = [sm(now, 0), sm(now, 1)]; gazeTo = Math.random() < 0.35 ? [0, 0] : [(Math.random() * 2 - 1) * 6, (Math.random() * 2 - 1) * 1.2]; gazeT0 = now; nextGaze = now + 600 + Math.random() * 1800; }
      if (now > mouthT) { mouthT = now + 2500 + Math.random() * 5000; }
      let m = Math.max(0, Math.sin(Math.min(1, (now - (mouthT - 2500)) / 600) * Math.PI)) * 0.25;   // ab und zu ein kleines Lächeln/Öffnen
      let talking = false;
      if (talkEnv) { const i = Math.floor((now - talkT0) / 12); if (i >= 0 && i < talkEnv.length) { m = talkEnv[i]; talking = true; } else if (i >= talkEnv.length) talkEnv = null; }
      mouth += (m - mouth) * (talking ? 0.55 : 0.1); talkM += ((talking ? Math.min(1, mouth * 1.6) : 0) - talkM) * 0.08;
      const open = 1.3 * talkM;
      const eye = blinkVal(now), gx = talking ? 0 : sm(now, 0), gy = talking ? 0 : sm(now, 1), eg = Math.min(EYE_G + open, 11.8) * eye, edr = (EYE_DR - open) * eye, v = {};
      v[20] = dB2cc(eg); v[22] = dB2cc(eg); v[21] = dB2cc(edr); v[23] = dB2cc(edr);
      v[24] = Math.round(EYE_R_CC + gx); v[26] = Math.round(EYE_L_CC + gx); v[35] = Math.round(EYE_R_CC + gx * 0.25); v[36] = Math.round(EYE_L_CC + gx * 0.25);
      v[25] = dB2cc(gy); v[27] = dB2cc(gy);
      v[29] = dB2cc(LIP_DR_C + (-5.0 - LIP_DR_C) * mouth); v[28] = dB2cc(JAW_DR_C + (3.5 - JAW_DR_C) * mouth); v[33] = dB2cc(JAW_G - 3 * mouth); v[34] = dB2cc(LIP_G);
      v[30] = q2cc(1); v[31] = q2cc(1); v[37] = q2cc(EYE_Q); v[38] = q2cc(EYE_Q);
      return v;
    }
    function render(ctx, W, H, now) {
      const PH = H - 22; G = { ctx, W, H, PH, s: 1, xo: 0, xk: W, yo: 0, k: 1 };
      const X = ctx, v = ccs(now); X.fillStyle = '#17181d'; X.fillRect(0, 0, W, H); X.lineWidth = 1;
      for (let d = 48; d >= -60; d -= 6) { const y = yOf(d); if (y < -1 || y > H + 1) continue; X.strokeStyle = d === 0 ? '#3a3c47' : '#222329'; X.beginPath(); X.moveTo(0, y); X.lineTo(W, y); X.stroke(); }
      for (let k = -44; k <= 176; k += 11) { const x = xOfCC(k); if (x < -1 || x > W + 1) continue; X.strokeStyle = '#202127'; X.beginPath(); X.moveTo(x, 0); X.lineTo(x, PH); X.stroke(); }
      X.fillStyle = '#c9cbd2'; X.fillRect(0, PH, W, 22);
      { const u = Math.max(0, Math.min(1, (now - bootT0) / 1400)); G.k = 1 - Math.pow(1 - u, 3); if (u < 1) X.globalAlpha = 0.35 + 0.65 * u; }   // Startanimation: aus 0 dB hochfahren
      const eRg = cc2dB(v[20]), eRd = cc2dB(v[21]), eLg = cc2dB(v[22]), eLd = cc2dB(v[23]), pRg = cc2dB(v[25]), pLg = cc2dB(v[27]), lipG = cc2dB(v[34]), jawG = cc2dB(v[33]);
      const lipEnd = lipG + cc2dB(v[29]), jawEnd = jawG + cc2dB(v[28]), qL = cc2q(v[31]), qJ = cc2q(v[30]), EQR = cc2q(v[37]) * 0.76, EQL = cc2q(v[38]) * 0.76;
      const eR = curve(c => bell(c, v[35], eRg, EQR)), eRe = curve(c => bell(c, v[35], eRg + eRd, EQR)), eL = curve(c => bell(c, v[36], eLg, EQL)), eLe = curve(c => bell(c, v[36], eLg + eLd, EQL));
      const pR = curve(c => bell(c, v[24], pRg, 2.5)), pL = curve(c => bell(c, v[26], pLg, 2.5));
      const b24 = (c, c0, g, q) => { const bw = 1.39 / q, d = Math.abs((c - c0) * OCT) / (bw * 0.75); return g / (1 + Math.pow(d, 4)); };
      const lip = curve(c => b24(c, MOUTH_CC, lipG, qL)), lipE = curve(c => b24(c, MOUTH_CC, lipEnd, qL)), jaw = curve(c => b24(c, MOUTH_CC, jawG, qJ)), jawE = curve(c => b24(c, MOUTH_CC, jawEnd, qJ));
      const tot = new Float32Array(N + 1); for (let i = 0; i <= N; i++) tot[i] = eR[i] + eL[i] + pR[i] + pL[i] + lip[i] + jaw[i];
      fillB(jaw, Z, rgba(COL.jaw, .28)); fillB(lip, Z, rgba(COL.lip, .18));
      const lo = new Float32Array(N + 1); for (let i = 0; i <= N; i++) lo[i] = Math.min(lipE[i], jawE[i]);
      fillB(lipE, lo, 'rgba(10,7,10,.85)'); line(lipE, rgba(COL.lip, .8)); line(jawE, rgba(COL.jaw, .8));
      fillB(eR, eRe, rgba(COL.eyeR, .38)); fillB(eL, eLe, rgba(COL.eyeL, .38)); line(eRe, rgba(COL.eyeR, .7)); line(eLe, rgba(COL.eyeL, .7));
      fillB(pR, Z, rgba(COL.pup, .15)); fillB(pL, Z, rgba(COL.pup, .15));
      X.save(); X.shadowColor = rgba(COL.tot, .6); X.shadowBlur = 6; line(tot, rgba(COL.tot, 1), 2.3); X.restore();
      X.globalAlpha = 1;
      dot(v[35], eRg, COL.eyeR); dot(v[36], eLg, COL.eyeL); dot(v[24], pRg, COL.pup); dot(v[26], pLg, COL.pup); dot(MOUTH_CC, lipG, COL.lip); dot(MOUTH_CC, jawG, COL.jaw);
    }
    function say(buf) {      // Lautstärke-Hüllkurve (12 ms) der Aufnahme -> Mundöffnung 0..1
      const d = buf.getChannelData(0), win = Math.round(buf.sampleRate * 0.012), env = [];
      let mx = 1e-4; for (let i = 0; i < d.length; i += win) { let s = 0; for (let j = i; j < Math.min(d.length, i + win); j++) s += d[j] * d[j]; const r = Math.sqrt(s / win); env.push(r); mx = Math.max(mx, r); }
      talkEnv = env.map(r => { const x = r / mx; return x < 0.12 ? 0 : Math.min(1, Math.pow((x - 0.12) / 0.88, 0.8) * 1.15); }); talkT0 = performance.now(); nextBlink = performance.now() + 1500;
    }
    let bootT0 = -1e9;
    return { render, say, boot() { bootT0 = performance.now(); talkEnv = null; }, get talking() { return !!talkEnv; } };
  })();
  // Projektseite (nur für eingeloggte Artists mit laufendem Projekt)
  const STEPS = ['Vorbereitung', 'Produktion', 'Mix', 'Feedback', 'Freigabe', 'Release'], PH2 = { prep: 0, production: 1, edit: 1, mix: 2, feedback: 3, revision: 3, approved: 4, distributor: 5, released: 5 };
  let artImg = null, artSrc = '';
  function drawProject(c, W, H, sc) {
    const p = sc.project; c.fillStyle = '#121318'; c.fillRect(0, 0, W, H);
    const fit = (t, w) => { t = esc(t); while (c.measureText(t).width > w && t.length > 3) t = t.slice(0, -2) + '…'; return t; };
    c.textBaseline = 'top'; c.textAlign = 'left';
    if (p.img && p.img !== artSrc) { artSrc = p.img; const im = new Image(); im.onload = () => { artImg = im; drawMonitor(); }; im.src = p.img; }
    // Kopf wie auf der Projektseite
    c.fillStyle = '#1b1c22'; c.fillRect(0, 0, W, 78); c.fillStyle = '#c8371e'; c.fillRect(0, 76, W, 2);
    if (artImg) { c.save(); c.beginPath(); c.arc(46, 39, 28, 0, 7); c.clip(); const s0 = Math.min(artImg.width, artImg.height); c.drawImage(artImg, (artImg.width - s0) / 2, (artImg.height - s0) / 2, s0, s0, 18, 11, 56, 56); c.restore(); }
    else { c.fillStyle = '#2b2d36'; c.beginPath(); c.arc(46, 39, 28, 0, 7); c.fill(); c.fillStyle = '#e6e7ea'; c.font = '700 24px system-ui'; c.textAlign = 'center'; c.fillText(esc(sc.artist).slice(0, 1).toUpperCase(), 46, 26); c.textAlign = 'left'; }
    c.fillStyle = '#8d909a'; c.font = '600 13px system-ui'; c.fillText(fit(sc.artist + (p.type ? ' · ' + p.type : ''), 520), 88, 16);
    c.fillStyle = '#e6e7ea'; c.font = '700 22px system-ui'; c.fillText(fit(p.name, 530), 88, 36);
    let y = 90;
    if (p.next) { c.fillStyle = '#e9c46a'; c.font = '600 13px system-ui'; c.fillText(fit('Nächster Schritt' + (p.nextWho ? ' (' + p.nextWho + ')' : '') + ': ' + p.next, 600), 20, y); y += 22; }
    if (p.date) { c.fillStyle = '#7fd3a0'; c.font = '600 13px system-ui'; c.fillText(fit('Termin: ' + p.date.date.replace('T', ' ') + ' – ' + p.date.title, 600), 20, y); y += 22; }
    y += 4;
    for (const s2 of p.songs) {
      if (y > H - 44) break;
      c.fillStyle = '#1b1c22'; c.fillRect(14, y, W - 28, 36);
      c.fillStyle = '#e6e7ea'; c.font = '600 14px system-ui'; c.fillText(fit(s2.t, 190), 24, y + 5);
      c.fillStyle = '#8d909a'; c.font = '500 11px system-ui'; c.fillText(fit((s2.v ? 'V' + s2.v + ' · ' : '') + s2.ph + (s2.todo ? ' · ' + s2.todo + ' To-do' + (s2.todo > 1 ? 's' : '') : '') + (s2.dl ? ' · bis ' + s2.dl.split('-').reverse().join('.') : ''), 190), 24, y + 22);
      const cur = PH2[s2.phase] != null ? PH2[s2.phase] : 0, x0 = 236, sw = (W - 28 - x0 + 14) / STEPS.length;
      STEPS.forEach((st, i) => { c.fillStyle = i < cur ? '#c8371e' : i === cur ? (s2.phase === 'feedback' ? '#ff8a5c' : '#e9c46a') : '#2b2d36'; c.fillRect(x0 + i * sw, y + 8, sw - 4, 8);
        c.fillStyle = i === cur ? '#e6e7ea' : '#6d7079'; c.font = (i === cur ? '700' : '500') + ' 9px system-ui'; c.fillText(fit(st, sw - 4), x0 + i * sw, y + 21); });
      y += 42;
    }
  }
  let monOn = false, pqNext = 0;
  function drawMonitor(now = performance.now()) {
    const c = monCv.getContext('2d'), W = 640, H = 360, sc = LIVE.screen;
    if (!monOn) { c.fillStyle = '#060607'; c.fillRect(0, 0, W, H); const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(255,255,255,0.05)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); monTex.needsUpdate = true; return; }   // aus
    if (sc && sc.kind === 'artist' && sc.project) drawProject(c, W, H, sc);
    else PQ.render(c, W, H, now);
    monTex.needsUpdate = true;
  }
  drawMonitor();
  const bPq = document.createElement('button'); bPq.id = 'rgPq'; bPq.hidden = true; document.body.appendChild(bPq);
  { const s4 = document.createElement('style'); s4.textContent = '#rgPq{position:fixed;left:50%;bottom:calc(30px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:16;min-height:52px;padding:0 22px;border-radius:26px;background:#c99a2e;border:0;color:#1b1407;font:800 15px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35);pointer-events:auto;touch-action:manipulation;cursor:pointer}#rgPq kbd{background:rgba(0,0,0,.12);border:1px solid rgba(0,0,0,.25);border-radius:5px;padding:1px 6px;margin-left:8px;font:600 12px system-ui}'; document.head.appendChild(s4); }
  const pqShown = () => !(LIVE.screen && LIVE.screen.kind === 'artist' && LIVE.screen.project);
  function pqTalk() {
    if (!pqShown() || PQ.talking) return;
    const b = SFX.proq; if (!b || b === 'pending' || !ac) return;
    if (sndOn()) { const src = ac.createBufferSource(), g = ac.createGain(); g.gain.value = 1; src.buffer = b; src.connect(g).connect(OUTB()); src.start(); }
    PQ.say(b);
  }
  let monLastT = 0;
  function monToggle(on = !monOn) {
    const nw = performance.now(); if (nw - monLastT < 450) return; monLastT = nw;
    monOn = on; if (on) { if (pqShown()) { PQ.boot(); pqNext = nw + 1600; } if (ok()) { tone(660, 0.05, 0.03, 'sine'); tone(990, 0.07, 0.03, 'sine', 0.06); } } else if (ok()) tone(330, 0.08, 0.03, 'sine');
    drawMonitor(); }
  bPq.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); monToggle(); });
  bPq.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); monToggle(); }, { passive: false });
  bPq.addEventListener('mousedown', e => e.stopPropagation());
  addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat && RG.proqAim && !bPq.hidden) monToggle(); }, true);
  const pqRay = new T.Raycaster(); let pqChk = 0, padPq = false;
  function pqTick(dt) {
    if ((pqChk += dt) > 0.12) {
      pqChk = 0; let aim = false;
      if (monScr && RG.active && !RG.drive) { const o = cam.getWorldPosition(new V3()), d = cam.getWorldDirection(new V3()); const h = aimHit([monScr]); aim = h > 0 && h < 3.2; }   // 18.12.: mit Fadenkreuz-Toleranz
      RG.proqAim = aim; bPq.hidden = !aim; bPq.innerHTML = (monOn ? 'Bildschirm ausschalten' : 'Bildschirm einschalten') + (RG.touch ? '' : '<kbd>E</kbd>');
      if (monOn) { const p = RG.player.start, x = p.x, y = -p.z, r = (RG.DATA.rooms || []).find(r => r.id === 'EG-R1'); if (!r || p.y > 3 || x < r.x0 - 0.3 || x > r.x1 + 0.3 || y < r.y0 - 0.3 || y > r.y1 + 0.3) monToggle(false); }   // Regie verlassen -> aus
    }
    const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean), x = !!(gp && gp.buttons[3] && gp.buttons[3].pressed); if (x && !padPq && RG.proqAim) monToggle(); padPq = x;
    if (monOn && pqShown() && performance.now() > pqNext && !PQ.talking) { pqTalk(); pqNext = performance.now() + 15000; }   // spricht beim Einschalten und dann alle 15 s
  }

  // Highscore-Fernseher in der Lounge (Retro-Look), „Einschalten“ davor
  const tvObj = true, TVB = RG.RG_MAP ? { min: new V3(4.643, 5.03, -0.796), max: new V3(6.523, 6.11, -0.751) } : { min: new V3(4.627, 5.05, -0.421), max: new V3(6.507, 6.13, -0.376) };   // 02.12.: Vorschau-Modell v10 – TV steht 0,375 m weiter nördlich (vorher Bild hinter der Wand -> nicht einschaltbar)   // Fernseher Lounge (Blender-Maße, in three: z = −y), Bild nach Norden
  const tvCv = document.createElement('canvas'); tvCv.width = 320; tvCv.height = 180;
  const tvTex = new T.CanvasTexture(tvCv); tvTex.magFilter = T.NearestFilter; tvTex.minFilter = T.NearestFilter; tvTex.generateMipmaps = false; tvTex.colorSpace = T.SRGBColorSpace;
  const tvObjMesh = () => tvAim; let tvAim = null; let tvScr = null, tvOn = false, tvScores = null, tvLight = null, tvPos = null;
  if (tvObj) {
    const bb = TVB, sz = new V3().subVectors(bb.max, bb.min), w = sz.x - 0.05, scrH = sz.y, cy = (bb.min.y + bb.max.y) / 2;
    tvScr = new T.Mesh(new T.PlaneGeometry(w, scrH - 0.04), new T.MeshBasicMaterial({ map: tvTex, toneMapped: false }));
    tvScr.position.set((bb.min.x + bb.max.x) / 2, cy, bb.min.z - 0.004); tvScr.rotation.y = Math.PI; tvScr.visible = false; scene.add(tvScr);
    tvAim = new T.Mesh(new T.PlaneGeometry(w + 0.5, scrH + 0.4), new T.MeshBasicMaterial({ visible: false, side: T.DoubleSide })); tvAim.position.copy(tvScr.position); tvAim.rotation.y = Math.PI; scene.add(tvAim);   // Ziel fürs Fadenkreuz (auch wenn aus)
    tvLight = new T.PointLight(0x6aa8ff, 0, 5, 2); tvLight.position.set(tvScr.position.x, cy, bb.min.z - 0.6); scene.add(tvLight);
    tvPos = tvScr.position.clone();
  }
  const fmtMs = ms => { const s = ms / 1000, m = Math.floor(s / 60); return (m ? m + ':' + String(Math.floor(s % 60)).padStart(2, '0') : Math.floor(s)) + '.' + String(Math.floor(ms % 1000 / 10)).padStart(2, '0'); };
  function drawTV(now) {
    const c = tvCv.getContext('2d'), W = 320, H = 180;
    c.fillStyle = '#05030c'; c.fillRect(0, 0, W, H);
    c.imageSmoothingEnabled = false; c.textBaseline = 'top'; c.textAlign = 'center';
    const hue = (now / 20) % 360; c.font = 'bold 16px monospace'; c.fillStyle = `hsl(${hue},100%,60%)`; c.fillText('HIGH SCORES', W / 2, 8);
    c.fillStyle = '#ffc42e'; c.font = 'bold 8px monospace'; c.fillText('VINYL GAME · TOP 10', W / 2, 27);
    c.font = 'bold 10px monospace'; c.textAlign = 'left';
    const cols = ['#ffd700', '#e0e0e0', '#cd7f32'];
    if (!tvScores) { c.fillStyle = '#8f8'; c.fillText('LADE ...', 130, 80); }
    else if (!tvScores.length) { c.fillStyle = '#8f8'; c.fillText('NOCH KEINE EINTRÄGE', 100, 80); }
    else tvScores.slice(0, 10).forEach((r, i) => {
      const y = 42 + i * 12; c.fillStyle = cols[i] || '#7cf7ff';
      c.fillText(String(i + 1).padStart(2, ' ') + '.', 40, y); c.fillText(String(r.name).toUpperCase().slice(0, 18), 66, y);
      c.textAlign = 'right'; c.fillText(fmtMs(r.ms), 282, y); c.textAlign = 'left';
    });
    if (Math.floor(now / 600) % 2) { c.textAlign = 'center'; c.fillStyle = '#ff3b6b'; c.font = 'bold 8px monospace'; c.fillText(RG.coinStart ? 'PRESS START' : 'INSERT VINYL', W / 2, 168); }
    c.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 0; y < H; y += 2) c.fillRect(0, y, W, 1);   // Scanlines
    tvTex.needsUpdate = true;
  }
  const loadScores = () => fetch(BASE + '/scores', { credentials: 'same-origin', cache: 'no-store' }).then(r => r.json()).then(j => { tvScores = j.top || []; }).catch(() => { tvScores = tvScores || []; });
  let tvLastT = 0;
  function tvToggle() {
    if (!tvScr) return; const nw = performance.now(); if (nw - tvLastT < 450) return; tvLastT = nw;   // Tippen löst sonst evtl. doppelt aus (an + gleich wieder aus)
    tvOn = !tvOn; tvScr.visible = tvOn; tvLight.intensity = tvOn ? 3 : 0;
    if (tvOn) { tvScores = null; loadScores(); play('menu'); if (ok()) { tone(880, 0.06, 0.04, 'square'); tone(1320, 0.08, 0.04, 'square', 0.07); } }
    else if (ok()) tone(220, 0.12, 0.04, 'square');
  }
  const bTv = document.createElement('button'); bTv.id = 'rgTv'; bTv.hidden = true; document.body.appendChild(bTv);
  const bTvGo = document.createElement('button'); bTvGo.id = 'rgTvGo'; bTvGo.hidden = true; document.body.appendChild(bTvGo);
  const tvGo = () => { if (!tvOn || !RG.coinStart) return; play('menu'); if (RG.coinStart()) { tvToggle(); } };
  for (const ev of ['click']) bTvGo.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); tvGo(); });
  bTvGo.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); tvGo(); }, { passive: false });
  bTvGo.addEventListener('mousedown', e => e.stopPropagation());
  addEventListener('keydown', e => { if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat && tvNear && tvOn && !(e.target && e.target.closest && e.target.closest('input,textarea'))) tvGo(); });
  let padTvY = false;
  { const s = document.createElement('style'); s.textContent = '#rgTv{position:fixed;left:50%;bottom:calc(30px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:16;min-height:52px;padding:0 22px;border-radius:26px;background:#c8371e;border:0;color:#fff;font:700 15px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35);pointer-events:auto;touch-action:manipulation;cursor:pointer}#rgTvGo{position:fixed;left:50%;bottom:calc(92px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:16;min-height:48px;padding:0 20px;border-radius:24px;background:#ffc42e;border:0;color:#1b1407;font:800 15px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35);pointer-events:auto;touch-action:manipulation;cursor:pointer}#rgTvGo kbd{background:rgba(0,0,0,.12);border:1px solid rgba(0,0,0,.25);border-radius:5px;padding:1px 6px;margin-left:8px;font:600 12px system-ui}#rgTv kbd{background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);border-radius:5px;padding:1px 6px;color:#fff;margin-left:8px;font:600 12px system-ui}' +
    '#rgWx{position:fixed;left:calc(14px + env(safe-area-inset-left));top:calc(64px + env(safe-area-inset-top));z-index:15;padding:5px 10px;border-radius:9px;background:rgba(20,19,18,.6);color:#ece8e2;font:600 12px system-ui;pointer-events:none}'; document.head.appendChild(s); }
  bTv.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); tvToggle(); });
  bTv.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); tvToggle(); }, { passive: false });
  bTv.addEventListener('mousedown', e => e.stopPropagation());
  let tvNear = false;
  addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat && tvNear && !bTv.hidden) { const t = document.getElementById('rgTalk'); if ((!t || t.hidden) && bPick.hidden && bCar.hidden) tvToggle(); } });

  // Echte Uhrzeit + Wetter in Hamburg (Open-Meteo, ohne Schlüssel)
  let hemi = null, amb = null, sunL = null; const roomLights = [];
  scene.traverse(o => { if (o.isHemisphereLight && !hemi) hemi = o; else if (o.isAmbientLight && !amb) amb = o; else if (o.isDirectionalLight && !sunL) sunL = o;
    else if (o.isPointLight && Math.abs(o.intensity - 14) < 0.01) roomLights.push({ L: o, room: null, panel: null }); });
  const rooms = (RG.DATA && RG.DATA.rooms) || [];
  for (const rl of roomLights) { const x = rl.L.position.x, y = -rl.L.position.z, fl = rl.L.position.y > 4 ? 'OG' : 'EG'; const r = rooms.find(r => r.fl === fl && x >= r.x0 - 0.01 && x <= r.x1 + 0.01 && y >= r.y0 - 0.01 && y <= r.y1 + 0.01); rl.room = r ? r.id : ''; }
  scene.traverse(o => { if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' && o.geometry.parameters && o.geometry.parameters.width === 0.6 && o.geometry.parameters.height === 0.02) {
    const rl = roomLights.find(r => Math.abs(r.L.position.x - o.position.x) < 0.01 && Math.abs(r.L.position.z - o.position.z) < 0.01); if (rl) { rl.panel = o; o.material = o.material.clone(); rl.pm0 = o.material.color.clone(); rl.pe0 = o.material.emissive ? o.material.emissive.clone() : null; } } });
  if (RG.RG_MAP) for (const rl of roomLights) { const zc = rl.room === 'OG-R3' ? (by => 6.52 + (by + 4.004) * 0.59 / 4.351) : rl.room === 'OG-R4' ? (by => 6.52 + (by + 4.004) * 0.59 / 4.281) : null; if (!zc) continue; const top = zc(-rl.L.position.z) - 0.005, p = rl.panel, dz = p ? top - 0.01 - p.position.y : top - 0.3 - rl.L.position.y; if (p && dz < 0) { p.position.y += dz; p.updateMatrix(); p.updateMatrixWorld(true); } if (dz < 0) rl.L.position.y += dz; }   // 03.12.: Regie 2 / Aufnahme 2 schräge Decke -> Paneele und Licht unter die Decke
  if (RG.RG_MAP) scene.traverse(o => { if (!(o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' && o.geometry.parameters && o.geometry.parameters.width === 0.6 && o.geometry.parameters.height === 0.02)) return;
    if (o.position.x < -1.13 && o.position.x > -14.0 && o.position.y < 3.9 && o.position.y > 3.14) { o.position.y = 3.51; o.updateMatrix(); o.updateMatrixWorld(true); } });   // 23.12.: Decke Elevate West jetzt Unterkante 3,525 (Träger umkoffert) -> Deckenleuchten darunter
  if (RG.RG_MAP) { const r = rooms.find(r => r.id === 'EG-R1'); if (r) r.y1 = Math.max(r.y1, 5.349); }   // 23.12.: Nordwand Regie Alex 15 cm nach Norden -> Raumlicht reicht bis zur neuen Wand
  const base0 = { bg: scene.background ? scene.background.clone() : new T.Color(0xbfc9d1), hemi: hemi ? hemi.intensity : 0.8, amb: amb ? amb.intensity : 0.18, sun: sunL ? sunL.intensity : 0.35 };
  const WX = { code: 0, cloud: 0, temp: null, isDay: 1, ok: false, override: null };
  const wxDesc = c => c === 0 ? 'klar' : c <= 2 ? 'leicht bewölkt' : c === 3 ? 'bewölkt' : c <= 48 ? 'Nebel' : c <= 57 ? 'Nieselregen' : c <= 67 ? 'Regen' : c <= 77 ? 'Schnee' : c <= 82 ? 'Regenschauer' : c <= 86 ? 'Schneeschauer' : 'Gewitter';
  const loadWx = () => fetch('https://api.open-meteo.com/v1/forecast?latitude=53.56&longitude=9.91&current=temperature_2m,weather_code,cloud_cover,is_day&timezone=Europe%2FBerlin', { cache: 'no-store' })
    .then(r => r.json()).then(j => { const c = j.current || {}; WX.code = +c.weather_code || 0; WX.cloud = (+c.cloud_cover || 0) / 100; WX.temp = c.temperature_2m; WX.ok = true; }).catch(() => {});
  loadWx(); setInterval(loadWx, 10 * 60e3);
  function sunPos(date) {   // Sonnenhöhe/-azimut für Hamburg (vereinfachte NOAA-Formel)
    const lat = 53.56 * Math.PI / 180, lon = 9.91, d = date.getTime() / 864e5 + 2440587.5 - 2451545;
    const g = (357.529 + 0.98560028 * d) * Math.PI / 180, q = 280.459 + 0.98564736 * d, L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * Math.PI / 180;
    const e = (23.439 - 0.00000036 * d) * Math.PI / 180, ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
    const gmst = (18.697374558 + 24.06570982441908 * d) % 24, ha = ((gmst * 15 + lon) * Math.PI / 180) - ra;
    const el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha));
    const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(ha));   // von Norden, im Uhrzeigersinn
    return { el: el * 180 / Math.PI, az };
  }

  // Wandlaternen links und rechts vom Haupteingang (Fassade Süd); leuchten in Dämmerung und Nacht
  const lanterns = [];
  { const blk = mat(0x161616, 0.45, 0.5), glassOff = new T.MeshStandardMaterial({ color: 0x3a3630, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.7 });
    const glassOn = new T.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffb45a, emissiveIntensity: 2.2, roughness: 0.3 });
    for (const bx of [-0.35, 3.43]) {          // Eingang (Rundbogen) x 0,22–2,86, Fassade y −4,96
      const g = new T.Group(), add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
      if (RG.RG_MAP) {   // 02.12. wie auf dem Foto: Wandscheibe, Schwanenhals-Arm, runder flacher Schirm (grau), Birne darunter
        const gm = mat(0x4a4f55, 0.45, 0.6);
        add(new T.CylinderGeometry(0.075, 0.075, 0.03, 24), gm, 0, 0, 0.015).rotation.x = Math.PI / 2;
        const curve = new T.CubicBezierCurve3(new T.Vector3(0, 0, 0.02), new T.Vector3(0, 0.42, 0.02), new T.Vector3(0, 0.46, 0.42), new T.Vector3(0, 0.2, 0.42));
        g.add(new T.Mesh(new T.TubeGeometry(curve, 24, 0.016, 10, false), gm));
        const prof = [new T.Vector2(0.035, 0.2), new T.Vector2(0.05, 0.17), new T.Vector2(0.09, 0.12), new T.Vector2(0.17, 0.07), new T.Vector2(0.215, 0.035), new T.Vector2(0.225, 0.02)];
        const sh = add(new T.LatheGeometry(prof, 32), new T.MeshStandardMaterial({ color: 0x4a4f55, roughness: 0.4, metalness: 0.6, side: T.DoubleSide }), 0, 0, 0.42);
        const glass = add(new T.SphereGeometry(0.05, 16, 12), glassOff, 0, 0.06, 0.42);
        g.position.copy(RG.b2t(bx, -4.96, 3.45)); scene.add(g);
        const Lp = new T.PointLight(0xffc887, 0, 11, 2); Lp.position.copy(RG.b2t(bx, -4.96 - 0.42, 3.4)); scene.add(Lp);
        lanterns.push({ glass, L: Lp, on: null }); continue;
      }
      add(new T.BoxGeometry(0.14, 0.22, 0.03), blk, 0, 0.05, 0.015);                    // Wandplatte
      add(new T.BoxGeometry(0.03, 0.03, 0.26), blk, 0, 0.1, 0.13);                      // Arm
      add(new T.BoxGeometry(0.2, 0.025, 0.2), blk, 0, -0.2, 0.33);                      // Boden
      const glass = add(new T.BoxGeometry(0.17, 0.3, 0.17), glassOff, 0, -0.035, 0.33); // Glaskörper
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(new T.BoxGeometry(0.018, 0.33, 0.018), blk, dx * 0.093, -0.035, 0.33 + dz * 0.093);   // Kanten
      const cap = add(new T.ConeGeometry(0.17, 0.14, 4), blk, 0, 0.19, 0.33); cap.rotation.y = Math.PI / 4;  // Dach
      add(new T.CylinderGeometry(0.012, 0.012, 0.06, 8), blk, 0, 0.29, 0.33);            // Knauf
      g.position.copy(RG.b2t(bx, -4.96, 2.55)); scene.add(g);
      const Lp = new T.PointLight(0xffc887, 0, 11, 2); Lp.position.copy(RG.b2t(bx, -4.96 - 0.33, 2.5)); scene.add(Lp);
      lanterns.push({ glass, L: Lp, on: null });
    }
    lanterns.set = on => { for (const l of lanterns) { if (l.on === on) continue; l.on = on; l.glass.material = on ? glassOn : glassOff; l.L.intensity = on ? 7 : 0; } };
  }
  const wxChip = document.createElement('div'); wxChip.id = 'rgWx'; wxChip.hidden = true; document.body.appendChild(wxChip);
  // Niederschlag (nur außerhalb des Gebäudes sichtbar)
  const BLD = { x0: -14.17, x1: 13.31, z0: RG.RG_MAP ? -6.16 : -5.94, z1: 4.97 }, NR = 1400;
  const rp = new Float32Array(NR * 6), rainGeo = new T.BufferGeometry(); rainGeo.setAttribute('position', new T.BufferAttribute(rp, 3));
  const rain = new T.LineSegments(rainGeo, new T.LineBasicMaterial({ color: 0xaab6c4, transparent: true, opacity: 0.55 })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const sp = new Float32Array(NR * 3), snowGeo = new T.BufferGeometry(); snowGeo.setAttribute('position', new T.BufferAttribute(sp, 3));
  const snow = new T.Points(snowGeo, new T.PointsMaterial({ color: 0xffffff, size: 0.07, transparent: true, opacity: 0.9 })); snow.frustumCulled = false; snow.visible = false; scene.add(snow);
  const drops = Array.from({ length: NR }, () => ({ x: (Math.random() - 0.5) * 60, y: Math.random() * 25, z: (Math.random() - 0.5) * 60, v: 9 + Math.random() * 4 }));
  let rainNode = null, flashT = 0, nextFlash = 0;
  const skyNight = new T.Color(0x0b1124), skyDusk = new T.Color(0x6b5a78), skyCloud = new T.Color(0x8d949b), tmpC = new T.Color();
  function worldTick(dt, now) {
    const date = WX.override && WX.override.date ? WX.override.date : new Date(), code = WX.override && WX.override.code != null ? WX.override.code : WX.code;
    const cloud = WX.override && WX.override.cloud != null ? WX.override.cloud : (code >= 3 && code !== 0 ? Math.max(WX.cloud, 0.7) : WX.cloud);
    const s = sunPos(date), day = Math.min(1, Math.max(0, (s.el + 6) / 14)); RG.wxNow = { cloud, day: Math.min(1, Math.max(0, (s.el + 6) / 14)) }; const _d = 0, dusk = Math.max(0, 1 - Math.abs(s.el - 1) / 7) * (1 - cloud * 0.7);
    const wet = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95, snowy = (code >= 71 && code <= 77) || code === 85 || code === 86, storm = code >= 95; RG.wxNow.wet = wet;
    // Himmel
    tmpC.copy(base0.bg).lerp(skyCloud, Math.min(1, cloud * 0.8 + (wet ? 0.3 : 0))); tmpC.lerp(skyNight, 1 - day); tmpC.lerp(skyDusk, dusk * 0.45);
    if (flashT > 0) { flashT -= dt; tmpC.lerp(new T.Color(0xffffff), Math.max(0, flashT) * 3); }
    RG.wxNow.flash = Math.max(0, flashT); RG.wxNow.dusk = dusk; RG.wxNow.sky = (RG.wxNow.sky || new T.Color()).copy(tmpC);   // 03.12.: für das Tageslicht durch die Fenster
    if (scene.background && scene.background.isColor) scene.background.copy(tmpC);
    if (!scene.fog) scene.fog = new T.Fog(tmpC.getHex(), 40, 160);
    scene.fog.color.copy(tmpC); scene.fog.near = wet || code === 45 || code === 48 ? 15 : 40; scene.fog.far = code === 45 || code === 48 ? 60 : wet ? 110 : 220;
    const fl = flashT > 0 ? Math.max(0, flashT) * 6 : 0;
    const cpo = cam.position, inB = cpo.x > BLD.x0 && cpo.x < BLD.x1 && cpo.z > BLD.z0 && cpo.z < BLD.z1;
    insideK += ((inB ? 1 : 0) - insideK) * Math.min(1, dt * 3);
    const nIn = (1 - day) * insideK;   // nachts drinnen: Restlicht (Straßenlaternen, Flurlicht, Geräte-LEDs) – man erkennt alles
    const sunShare = (s.el > 0 ? Math.min(1, s.el / 20) : 0) * (1 - cloud) * (1 - insideK);   // draußen bei Sonne: weniger Himmelslicht -> deutliche Schatten
    if (hemi) hemi.intensity = base0.hemi * (0.15 + 0.85 * day) * (1 - 0.3 * cloud) * (1 - 0.5 * sunShare) + fl + nIn * 0.38;
    if (amb) amb.intensity = (base0.amb * (0.45 + 0.55 * day) + 0.03) * (1 - 0.6 * sunShare) + nIn * 0.2;
    scene.environmentIntensity = (0.1 + 0.3 * day) * (1 - 0.3 * cloud) * (1 - 0.35 * sunShare);
    if (hemi && scene.environment) hemi.intensity *= 0.8;   // Umgebungslicht hellt mit auf
    if (sunL) { const c = Math.cos(s.el * Math.PI / 180), pc = RG.player.start; sunL.target.position.set(pc.x, 0, pc.z); sunL.position.set(pc.x + Math.sin(s.az) * c * 60, Math.max(3, Math.sin(Math.max(s.el, 8) * Math.PI / 180) * 60), pc.z - Math.cos(s.az) * c * 60);
      sunL.intensity = s.el > 0 ? (0.6 + 1.8 * Math.min(1, s.el / 25)) * (1 - 0.75 * cloud) : 0.06; sunL.color.set(s.el > 0 ? (s.el < 8 ? 0xffc28a : 0xfff2e0) : 0x9fb3ff); }
    lanterns.set(day < 0.6 || code === 45 || code === 48);
    // Räume: tagsüber alle Lampen an, abends nur belegte (Alex' Timer läuft -> Regie Alex)
    const nightRooms = day < 0.5;
    for (const rl of roomLights) { const on = !nightRooms || (LIVE.working && rl.room === 'EG-R1');
      rl.L.intensity = on ? 14 : 2.2;   // aus = gedimmtes Restlicht im Raum
      if (rl.panel) { rl.panel.material.color.copy(rl.pm0).multiplyScalar(on ? 1 : 0.3); if (rl.pe0) rl.panel.material.emissive.copy(rl.pe0).multiplyScalar(on ? 1 : 0); } }
    // Gewitter
    if (storm && now > nextFlash) { flashT = 0.35; nextFlash = now + 6000 + Math.random() * 14000; setTimeout(() => { if (ok()) burst(2.2, 0.35, 'lowpass', 120, 0.8); }, 600 + Math.random() * 1500); }
    // Regen / Schnee rund um die Kamera
    rain.visible = wet; snow.visible = snowy && !wet;
    if (wet || snowy) {
      const cp = cam.getWorldPosition(new V3()), arr = wet ? rp : sp, len = wet ? 0.35 : 0;
      for (let i = 0; i < NR; i++) {
        const d = drops[i]; d.y -= (wet ? d.v : 1.2) * dt; if (snowy && !wet) d.x += Math.sin(now / 900 + i) * 0.3 * dt;
        if (d.y < -0.5) { d.y = 20 + Math.random() * 5; d.x = (Math.random() - 0.5) * 60; d.z = (Math.random() - 0.5) * 60; }
        let x = cp.x + d.x, z = cp.z + d.z, y = d.y;
        if (x > BLD.x0 && x < BLD.x1 && z > BLD.z0 && z < BLD.z1 && y < 9.5) y = -50;   // im Gebäude kein Regen
        if (wet) { arr.set([x, y, z, x, y + len, z], i * 6); } else arr.set([x, y, z], i * 3);
      }
      (wet ? rainGeo : snowGeo).attributes.position.needsUpdate = true;
    }
    // Regengeräusch (drinnen leiser)
    if (wet && ac && sndOn() && ac.state === 'running') {
      if (!rainNode) { const n = ac.createBufferSource(); n.buffer = noise(); n.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800; const g = ac.createGain(); g.gain.value = 0; n.connect(f).connect(g).connect(OUTB()); n.start(); rainNode = { n, g, f }; }
      const cp = cam.position, inside = cp.x > BLD.x0 && cp.x < BLD.x1 && cp.z > BLD.z0 && cp.z < BLD.z1;
      rainNode.g.gain.value += ((inside ? 0.015 : 0.05) - rainNode.g.gain.value) * Math.min(1, dt * 2); rainNode.f.frequency.value = inside ? 700 : 1800;
    } else if (rainNode) { try { rainNode.n.stop(); } catch (e) {} rainNode = null; }
    wxT += dt;
    if (wxT > 1) { wxT = 0; const t = date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
      wxChip.textContent = 'Hamburg ' + t + (WX.ok || WX.override ? ' · ' + (WX.temp != null ? Math.round(WX.temp) + ' °C · ' : '') + wxDesc(code) : ''); }
  }
  let wxT = 9, insideK = 0, wxUntil = 0, wasActive = false, lastP = new V3(), hudTxt = '', hudUntil = 0;
  { const s3 = document.createElement('style'); s3.textContent = '#rgWx{transition:opacity .8s}#hud{transition:opacity .8s}#hud.rgFade{opacity:0}'; document.head.appendChild(s3); }
  function uiTick(now) {
    const p = RG.player.start, jump = p.distanceTo(lastP) > 4 && !RG.drive; lastP.copy(p);
    if ((RG.active && !wasActive) || jump) wxUntil = now + 10000;   // Start oder Spawn/Teleport
    wasActive = RG.active;
    wxChip.hidden = !RG.active; wxChip.style.opacity = now < wxUntil ? '1' : '0';
    const hud = document.getElementById('hud'); if (hud) { const t = hud.textContent; if (t !== hudTxt) { hudTxt = t; hudUntil = now + 4000; } hud.classList.toggle('rgFade', now > hudUntil); }
  }
  // Live-Abfrage: alle 30 s
  const loadLive = () => fetch(BASE + '/live', { credentials: 'same-origin', cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
    if (!j) return; const was = LIVE.working; LIVE.working = !!j.working; LIVE.screen = j.screen || null; LIVE.ok = true;
    if (was !== LIVE.working || !alexMoved) { setAlex(LIVE.working); alexMoved = true; } drawMonitor(); }).catch(() => {});
  if (RG.RG_MAP) scene.children.forEach(o => {   // 02.12.: Deckenleuchte Flur hing im Kriechboden (über dem Zwischenboden) -> an die Flurdecke darunter
    const x = o.position.x, y = -o.position.z; if (!(x > -0.8 && x < 3.9 && y > 0.65 && y < 3.75)) return;
    if (o.isPointLight && Math.abs(o.position.y - 3.2) < 0.05) o.position.y = 2.38;
    else if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' && o.geometry.parameters.width === 0.6 && o.geometry.parameters.height === 0.02 && Math.abs(o.position.y - 3.4) < 0.05) o.position.y = 2.538; });
  let alexMoved = false; loadLive(); setInterval(loadLive, 30e3);
  let tvChk = 0;
  let monT = 0;
  function liveTick(dt, now) {
    worldTick(dt, now); uiTick(now); pqTick(dt);
    if (monOn && !(LIVE.screen && LIVE.screen.kind === 'artist' && LIVE.screen.project) && (monT += dt) > 0.05) { monT = 0; const e = RG.player.end; if (PQ.talking || (Math.hypot(e.x - mon.position.x, e.z - mon.position.z) < 9 && Math.abs(e.y - mon.position.y) < 3)) drawMonitor(now); }
    if (tvOn) { tvT += dt; if (tvT > 0.15) { tvT = 0; drawTV(now); } }
    if ((tvChk += dt) > 0.15) {
      tvChk = 0; tvNear = false;
      if (tvPos && RG.active && !RG.drive) { const e = RG.player.end, dx = e.x - tvPos.x, dz = e.z - tvPos.z;
        const rem = (heldG() || {}).cfg && heldG().cfg.id === 'fernbedienung';   // 03.12.: mit Fernbedienung aus der ganzen Lounge
        if (dz < -0.3 && Math.hypot(dx, dz) < (rem ? 7.5 : 4.5) && Math.abs(e.y - tvPos.y) < 2) { const d = tvPos.clone().sub(e), L = d.length(), r = (RG.octW || RG.octree).rayIntersect(new T.Ray(e.clone(), d.normalize())); tvNear = (!r || r.distance > L - 0.2) && !!aimHit([tvObjMesh()]); } }
      const other = !bPick.hidden || !bCar.hidden || (document.getElementById('rgTalk') && !document.getElementById('rgTalk').hidden);
      bTv.hidden = !tvNear || other; bTv.innerHTML = (tvOn ? 'Ausschalten' : 'Einschalten') + (RG.touch ? '' : '<kbd>E</kbd>');
      bTvGo.hidden = !(tvNear && tvOn && RG.coinStart && !other); bTvGo.innerHTML = '▶ Vinyl Collecting Game' + (RG.touch ? '' : '<kbd>Enter</kbd>');
      { const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean), y = !!(gp && gp.buttons[0] && gp.buttons[0].pressed); if (y && !padTvY && tvNear && tvOn) tvGo(); padTvY = y; }
    }
  }
  let tvT = 0;
  /* ---------- Optik: Klinker-, Pflaster- und Parkett-Struktur, Sonnenschatten, Spiegelungen (29.11.2026) ---------- */
  const rnd = (a, b) => a + Math.random() * (b - a);
  function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = RG.renderer.capabilities.getMaxAnisotropy ? Math.min(8, RG.renderer.capabilities.getMaxAnisotropy()) : 1; return t; }
  const shade = (hex, f) => { const c = new T.Color(hex); c.offsetHSL(rnd(-0.012, 0.012), rnd(-0.06, 0.06), f); return '#' + c.getHexString(); };
  // Klinker (NF 24 × 7,1 cm, Fuge 1 cm), Kachel 0,5 × 0,486 m = 2 Steine × 6 Schichten, Läuferverband
  const brickTex = canvasTex(1024, 1024, (x, W, H) => {
    x.fillStyle = '#8f877c'; x.fillRect(0, 0, W, H);
    const cw = W / 2, ch = H / 6, j = 20;
    for (let r = 0; r < 6; r++) for (let k = -1; k < 3; k++) {
      const off = (r % 2) * cw / 2, x0 = k * cw + off + j / 2, y0 = r * ch + j / 2, bw = cw - j, bh = ch - j;
      const base = shade(['#7e3828', '#733224', '#86402d', '#6a2f22', '#8c4532', '#5e2a1f'][Math.floor(Math.random() * 5)], rnd(-0.05, 0.04));
      x.fillStyle = base; x.fillRect(x0, y0, bw, bh);
      for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '20,10,5' : '255,220,190'},${rnd(0.03, 0.09)})`; x.fillRect(x0 + rnd(0, bw), y0 + rnd(0, bh), rnd(2, 9), rnd(2, 6)); }
      x.fillStyle = 'rgba(255,230,200,.10)'; x.fillRect(x0, y0, bw, 4);           // Kante oben hell
      x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(x0, y0 + bh - 5, bw, 5);         // Kante unten dunkel
    }
  });
  // Kopfsteinpflaster („Hubbelstraße“): unregelmäßig eckige Natursteine (Voronoi aus versetztem Raster, 4–6 Ecken, leicht gefaste Kanten), beige bis grau, ca. 11–14 cm, Kachel 1 × 1 m (02.12.: eckig statt rund)
  const paveTex = canvasTex(1024, 1024, (x, W, H) => {
    x.fillStyle = '#7a7366'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '40,36,30' : '150,140,120'},${rnd(0.1, 0.3)})`; x.fillRect(rnd(0, W), rnd(0, H), rnd(1, 3), rnd(1, 3)); }   // Fugensand
    const rows = 5, cols = 5, ch = H / rows, cw = W / cols, pts = [];
    for (let r = 0; r < rows; r++) { const off = rnd(0, cw); for (let k = 0; k < cols; k++) pts.push([k * cw + off + rnd(-0.2, 0.2) * cw, (r + 0.5) * ch + rnd(-0.2, 0.2) * ch]); }   // Reihen mit zufälligem Versatz, Steine leicht verrückt
    const nb = []; for (const p of pts) for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) nb.push([p[0] + ox, p[1] + oy]);   // Nachbarn inkl. Kachel-Wiederholung (nahtlos)
    const clip = (poly, nx, ny, d) => { const out = []; for (let i = 0; i < poly.length; i++) { const A = poly[i], B = poly[(i + 1) % poly.length], da = A[0] * nx + A[1] * ny - d, db = B[0] * nx + B[1] * ny - d; if (da <= 0) out.push(A); if (da * db < 0) { const t = da / (da - db); out.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); } } return out; };
    for (const p of pts) {
      let poly = [[p[0] - cw * 2, p[1] - ch * 2], [p[0] + cw * 2, p[1] - ch * 2], [p[0] + cw * 2, p[1] + ch * 2], [p[0] - cw * 2, p[1] + ch * 2]];
      const gap = rnd(5, 8);   // halbe Fugenbreite in px (1 px ≈ 1 mm)
      for (const q of nb) { const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy); if (L < 1 || L > cw * 2.6) continue; const nx = dx / L, ny = dy / L; poly = clip(poly, nx, ny, (p[0] + q[0]) / 2 * nx + (p[1] + q[1]) / 2 * ny - gap); }
      if (poly.length < 3) continue;
      const col = shade(['#a89c86', '#968f83', '#b5a991', '#8a857c', '#9f9580', '#7f7a72', '#b0a48c'][Math.floor(Math.random() * 7)], rnd(-0.05, 0.03));
      const c = new T.Color(col), hi = '#' + c.clone().offsetHSL(0, 0, 0.07).getHexString(), lo = '#' + c.clone().offsetHSL(0, 0, -0.09).getHexString();
      const rad = rnd(4, 9), spots = []; for (let k = 0; k < 30; k++) spots.push([rnd(-0.6, 0.6) * cw, rnd(-0.6, 0.6) * ch, rnd(1, 4), rnd(1, 3), Math.random() < 0.5, rnd(0.04, 0.1)]);
      for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) {
        const X = p[0] + ox, Y = p[1] + oy; if (X < -cw * 1.5 || X > W + cw * 1.5 || Y < -ch * 1.5 || Y > H + ch * 1.5) continue;
        x.save(); x.translate(ox, oy); x.beginPath();
        const n = poly.length, mid = (A, B) => [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], m0 = mid(poly[n - 1], poly[0]); x.moveTo(m0[0], m0[1]);
        for (let i = 0; i < n; i++) { const P = poly[i], Q = mid(P, poly[(i + 1) % n]); x.arcTo(P[0], P[1], Q[0], Q[1], rad); }   // Ecken leicht gefast/abgerundet
        x.closePath();
        const g = x.createLinearGradient(p[0] - cw * 0.45, p[1] - ch * 0.45, p[0] + cw * 0.45, p[1] + ch * 0.45);
        g.addColorStop(0, hi); g.addColorStop(0.5, col); g.addColorStop(1, lo);
        x.fillStyle = g; x.fill(); x.clip();
        x.lineWidth = 14; x.strokeStyle = 'rgba(30,26,20,.22)'; x.stroke();   // Kante innen dunkler -> leichte Wölbung (Hubbel-Normalen)
        x.lineWidth = 3; x.strokeStyle = 'rgba(25,22,18,.25)'; x.stroke();
        for (const s of spots) { x.fillStyle = `rgba(${s[4] ? '30,28,25' : '255,250,240'},${s[5]})`; x.fillRect(p[0] + s[0], p[1] + s[1], s[2], s[3]); }
        x.restore();
      }
    }
  });
  // Parkett (Dielen 14 cm × 1,2 m, versetzt), Kachel 1,2 × 0,84 m
  const parkTex = canvasTex(1024, 717, (x, W, H) => {
    x.fillStyle = '#5a3d24'; x.fillRect(0, 0, W, H);
    const ph = H / 6;
    for (let r = 0; r < 6; r++) {
      const off = Math.random() * W; for (let k = -1; k < 2; k++) {
        const x0 = off + k * W + 1, y0 = r * ph + 1, bw = W - 2, bh = ph - 2, base = shade('#9c6f45', rnd(-0.08, 0.04));
        x.fillStyle = base; x.fillRect(x0, y0, bw, bh);
        for (let i = 0; i < 14; i++) { x.strokeStyle = `rgba(70,40,20,${rnd(0.05, 0.14)})`; x.lineWidth = rnd(0.6, 1.8); x.beginPath(); const yy = y0 + rnd(3, bh - 3); x.moveTo(x0, yy); x.bezierCurveTo(x0 + bw * 0.3, yy + rnd(-4, 4), x0 + bw * 0.7, yy + rnd(-4, 4), x0 + bw, yy + rnd(-3, 3)); x.stroke(); }
      }
    }
  });
  // Weltkoordinaten-Projektion (Modelle haben keine UVs): Wände seitlich, Böden von oben
  function triplanar(m, tex, scale) {
    m.color = new T.Color(0xffffff);
    m.onBeforeCompile = sh => {
      sh.uniforms.tTri = { value: tex }; sh.uniforms.tTriS = { value: scale };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTriP; varying vec3 vTriN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTriP = (modelMatrix * vec4(transformed, 1.0)).xyz; vTriN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tTri; uniform vec2 tTriS; varying vec3 vTriP; varying vec3 vTriN;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 an = abs(normalize(vTriN)); vec2 tuv = an.y > 0.6 ? vec2(vTriP.x, -vTriP.z) : (an.x > an.z ? vec2(-vTriP.z, vTriP.y) : vec2(vTriP.x, vTriP.y));\n  vec3 tc = texture2D(tTri, tuv * tTriS).rgb; diffuseColor.rgb *= pow(tc, vec3(2.2)); }');
    };
    m.customProgramCacheKey = () => 'tri' + tex.uuid; m.needsUpdate = true;
  }

  const GL_NOISE = `
float rgH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float rgN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rgH(i), rgH(i + vec2(1, 0)), f.x), mix(rgH(i + vec2(0, 1)), rgH(i + vec2(1, 1)), f.x), f.y); }`;
  // Fischgrätparkett (Dielen 7 × 42 cm, 45°), außer in Julians Raum (dort gerade Dielen)
  function herringbone(m) {
    m.color = new T.Color(0xffffff); m.roughness = 0.45;
    m.onBeforeCompile = sh => {
      sh.uniforms.tTri = { value: parkTex };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTriP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTriP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tTri; varying vec3 vTriP;' + GL_NOISE)
        .replace('#include <map_fragment>', `#include <map_fragment>
{ vec2 bp = vec2(vTriP.x, -vTriP.z); vec3 wood;
  bool julian = vTriP.y > 3.5 && bp.x > 8.6 && bp.x < 12.6 && bp.y > 0.7 && bp.y < 5.5;
  bool rot90 = vTriP.y > 3.5 && bp.x > 4.2 && bp.x < 12.6 && bp.y > -4.2 && bp.y < 0.5;   // 02.12.: Regie 2 + Aufnahme 2 um 90° gedreht
  if (julian) { wood = pow(texture2D(tTri, bp.yx * vec2(1.0 / 1.2, 1.0 / 0.84)).rgb, vec3(2.2)); }   // 02.12.: Julian um 90° gedreht
  else {
    vec2 hp = rot90 ? vec2(bp.y, -bp.x) : bp; vec2 r = vec2(hp.x + hp.y, hp.y - hp.x) * 0.70710678 / 0.07; float L = 6.0;
    vec2 c = floor(r); float s = c.x + c.y, m = mod(s, 2.0 * L); vec2 id; float u, v;
    if (m < L) { id = vec2(c.x - m, c.y); u = (r.x - id.x) / L; v = fract(r.y); } else { id = vec2(c.x, c.y - (m - L)); u = (r.y - id.y) / L; v = fract(r.x); }
    float h = rgH(id), g = rgN(vec2(u * 3.0 + h * 10.0, v * 18.0 + h * 5.0));
    vec3 base = mix(vec3(0.22, 0.12, 0.055), vec3(0.34, 0.20, 0.10), h * 0.8 + 0.1);   // 03.12.: Fischgraet dunkler (Julian unveraendert)
    wood = base * (0.86 + 0.24 * g);
    float j = min(min(v, 1.0 - v) * 0.07, min(u, 1.0 - u) * 0.42); wood *= mix(0.45, 1.0, smoothstep(0.0, 0.0018, j));
  }
  { float wear = smoothstep(0.55, 0.85, rgN(bp * 0.45)) * 0.10; wood = mix(wood, wood * 1.25 + 0.012, wear);   // abgelaufene Stellen
    float st = smoothstep(0.78, 0.92, rgN(bp * 1.7 + 13.0)) * 0.22; wood *= 1.0 - st;                         // Flecken
    vec2 sr = bp * vec2(9.0, 1.3); float sc = smoothstep(0.985, 1.0, rgN(sr + 5.0)) * smoothstep(0.9, 1.0, rgN(bp * 0.8)); wood = mix(wood, wood * 1.5, sc * 0.6);   // Kratzer
  }
  diffuseColor.rgb *= wood; }`);
    };
    m.customProgramCacheKey = () => 'herring'; m.needsUpdate = true;
  }
  // Weiße Wände: Sichtbeton (mittelgrau) bzw. weiße Fliesen in bestimmten Bereichen
  function wallZones(m, brickOut) {
    m.onBeforeCompile = sh => {
      if (brickOut) { sh.uniforms.tTri = { value: brickTex }; sh.uniforms.tTriS = { value: new T.Vector2(1 / 0.5, 1 / 0.486) }; }   // 09.12.: Laibungen/Fensterbänke außen in Klinker
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTriP; varying vec3 vTriN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTriP = (modelMatrix * vec4(transformed, 1.0)).xyz; vTriN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#define RG_WALLZ\n' + (brickOut ? '#define RG_BRICKOUT\nuniform sampler2D tTri; uniform vec2 tTriS;\n' : '') + '#include <common>\nvarying vec3 vTriP; varying vec3 vTriN;' + GL_NOISE)
        .replace('#include <map_fragment>', `#include <map_fragment>
{ vec3 n = normalize(vTriN); float bx = vTriP.x, by = -vTriP.z, h = vTriP.y; int z = 0;
  if (abs(n.y) < 0.5) {
    // Fliesen: EG-WC und OG-Bad (Innenseiten)
    if (bx > 2.77 && bx < 3.97 && by > 3.86 && by < 5.80 && h < 2.56) z = 2;                    // EG-Bad innen (Flurseite der Wände nicht)
    if (bx > -0.88 && bx < 2.70 && by > 3.86 && by < 5.80 && h < 2.56) z = 2;                   // Werkstatt innen nur so hoch wie die Bad-Box daneben (02.12.: darüber war die alte Bad-Decke)
    if (bx > 1.60 && bx < 3.97 && by > 4.21 && by < 5.80 && h > 4.07 && h < 6.62) z = 2;        // OG-Bad innen (Küchenseite nicht)
    if (z == 0) {
      if (n.x > 0.7 && bx > -0.92 && bx < -0.45 && by > -4.6 && by < 0.5) z = 1;                 // Treppenhaus West
      if (n.x < -0.7 && bx > 3.5 && bx < 3.98 && by > -4.6 && by < 0.5) z = 1;                   // Treppenhaus Ost
      if (n.x > 0.7 && bx > 4.0 && bx < 4.3 && by > 0.3 && by < 5.8 && h > 4.0) z = 1;           // Lounge West
      if (n.x > 0.7 && bx > -0.95 && bx < -0.45 && by > 0.4 && by < 2.12 && h > 4.0) z = 1;       // Küche: Nische West (Kühlschrank)
      if (n.x < -0.7 && bx > -1.2 && bx < -0.95 && h > 4.0) z = 1;                               // OG-Leerfläche: Ostwand
      if (n.x > 0.7 && bx < -13.95 && bx > -14.2 && h < 3.8) z = 1;                                             // Westgiebel innen nur EG (Aufnahme 1)
      float bm = bx;   // Leerhäuser haben eigenes Beton-Material
      if (((bm > -1.135 && bm < -0.845) || (bm > 3.925 && bm < 4.215)) && by > -4.5 && by < 5.78) z = 1;
      if (bm > 3.925 && bm < 3.96 && by > 0.6 && by < 2.0 && h < 2.6) z = 0;   // Abstell-Kabuff: Betonwand innen weiß gestrichen   // Betonwände Nord-Süd ringsum grau (auch Laibungen)
    }
  }
  float fh = h < 3.95 ? h : h - 4.08; bool skirt = abs(n.y) < 0.5 && fh > -0.02 && fh < 0.075 && z == 0;
  if (h > 3.0 && bx > -0.9 && bx < 3.98 && ((bx > 0.3 && bx < 2.8 && by > -2.15 && by < 2.12) || by < -3.49)) skirt = false;   // Luftraum/Treppenauge: keine Sockelleiste
  if (h > 3.0 && bx > -0.9 && bx < 3.98 && by > -4.6 && ((by < 0.62 && ((bx > 0.3 && bx < 2.8) || by < -3.49 || abs(n.z) < 0.5)) || (by < 2.05 && bx > 0.25 && bx < 2.85))) fh = h;   // 08.12.: Treppenhaus über dem Luftraum = eine Wand von unten bis oben (kein zweiter Schmutzstreifen auf OG-Höhe)
  if (z == 1) { vec2 p = abs(n.x) > abs(n.z) ? vec2(by, h) : vec2(bx, h);
    float nn = rgN(p * 3.0) * 0.5 + rgN(p * 11.0) * 0.3 + rgN(p * 37.0) * 0.2;
    vec3 c = vec3(0.235) * (0.86 + 0.24 * nn);
    vec2 q = fract(p / vec2(1.25, 0.5)); float hole = length((q - vec2(0.5)) * vec2(1.25, 0.5)); c *= mix(0.55, 1.0, smoothstep(0.012, 0.02, hole));   // Ankerlöcher
    diffuseColor.rgb = c; }
  if (z == 2) { vec2 p = abs(n.x) > abs(n.z) ? vec2(by, h) : vec2(bx, h); vec2 f = fract(p / 0.2); float g = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * 0.2;
    diffuseColor.rgb = mix(vec3(0.62), vec3(0.93), smoothstep(0.0012, 0.0022, g)); }
  if (skirt) diffuseColor.rgb = vec3(0.82) * (fh > 0.066 ? 0.6 : 1.0);   // Fußleiste
  if (abs(n.y) < 0.5 && !skirt && z != 2) { vec2 wp = abs(n.x) > abs(n.z) ? vec2(by, h) : vec2(bx, h);
    float grime = (1.0 - smoothstep(0.07, 0.30, fh)) * 0.035;   // 09.12.: nur noch ganz leicht dunkler direkt über dem Boden – keine Flecken, Abriebe, Griffspuren mehr
    diffuseColor.rgb *= 1.0 - grime; }
#ifdef RG_BRICKOUT
  if (by < -4.68 || by > 5.82 || bx > 12.975 || bx < -14.12) {   // außerhalb der Fensterebene: Laibung/Fensterbank/Sturz außen = Klinker wie die Fassade
    vec3 an = abs(n); vec2 tuv = an.y > 0.6 ? vec2(vTriP.x, -vTriP.z) : (an.x > an.z ? vec2(-vTriP.z, vTriP.y) : vec2(vTriP.x, vTriP.y));
    diffuseColor.rgb = pow(texture2D(tTri, tuv * tTriS).rgb, vec3(2.2)); }
#endif
}`);
    };
    m.customProgramCacheKey = () => 'wallzones' + (brickOut ? 'b' : ''); m.needsUpdate = true;
  }
  const mats = new Map(); scene.traverse(o => { if (!o.isMesh) return; for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m && m.name) { if (!mats.has(m.name)) mats.set(m.name, []); mats.get(m.name).push(m); } });
  const each = (re, fn) => { for (const [n, list] of mats) if (re.test(n)) new Set(list).forEach(fn); };
  each(/^Klinker/, m => triplanar(m, brickTex, new T.Vector2(1 / 0.5, 1 / 0.486)));
  each(/^Parkett/, m => herringbone(m));
  each(/^(Bestand Mauerwerk|Innenwand)/, m => wallZones(m, /^Bestand/.test(m.name)));
  // Holzmaserung (Weltkoordinaten, ohne Texturen – auch ohne HD): dunkles Holz, Rahmen, Couchtisch, Sitzecke, Küchenblende, Türrahmen
  function woodify(m) {
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = sh => { if (prev) prev(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWdP; varying vec3 vWdN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWdP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWdN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWdP; varying vec3 vWdN;' + GL_NOISE)
        .replace('#include <map_fragment>', `#include <map_fragment>
{ vec3 n = abs(normalize(vWdN)); vec3 p = vWdP;
  vec2 q = n.x > 0.6 ? vec2(p.z, p.y) : (n.y > 0.6 ? vec2(p.x, p.z) : vec2(p.x, p.y));   // Maserung entlang der Fläche
  float warp = rgN(q * vec2(0.8, 3.0)) * 0.9 + rgN(q * vec2(2.5, 9.0)) * 0.25;
  float band = 0.5 + 0.5 * sin((q.y + warp * 0.12) * 95.0);
  float fine = rgN(vec2(q.x * 3.0, q.y * 160.0));
  float knot = smoothstep(0.86, 0.97, rgN(q * vec2(1.6, 4.0) + 21.0)) * 0.35;
  diffuseColor.rgb *= 0.78 + 0.22 * band + 0.10 * (fine - 0.5) - knot * 0.4; }`); };
    m.customProgramCacheKey = () => 'wood' + (prev ? 'p' : ''); m.needsUpdate = true;
  }
  each(/^Holz dunkelbraun/, woodify);
  // 08.12.: Trägerbalken, Stützen, Kopfbänder, Streben (Stütze Holz) + Sparren mit Holzmaserung entlang der Balkenachse (Jahresringe, Fasern, Äste); Stütze Holz sandfarbener, dunkler, weniger rot
  function beamWood(m, col) {
    if (col) m.color = new T.Color().setRGB(col[0], col[1], col[2]); m.roughness = 0.78;
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = function (sh, r) { if (prev) prev.call(this, sh, r);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aWAx; attribute vec3 aWCt; varying vec3 vBmP; varying vec3 vBmA; varying vec3 vBmC;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBmP = (modelMatrix * vec4(transformed, 1.0)).xyz; vBmA = aWAx; vBmC = aWCt;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBmP; varying vec3 vBmA; varying vec3 vBmC;' + GL_NOISE)
        .replace('#include <map_fragment>', `#include <map_fragment>
{ vec3 A = normalize(vBmA + vec3(1e-5)); vec3 rel = vBmP - vBmC; float al = dot(rel, A); vec3 pp = rel - A * al;
  vec3 B1 = normalize(cross(A, abs(A.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))); vec3 B2 = cross(A, B1);
  vec2 pc = vec2(dot(pp, B1), dot(pp, B2)); float hs = rgH(vBmC.xz * 3.1 + vBmC.y);
  vec2 pith = vec2(0.30 + 0.25 * hs, -0.15 + 0.3 * fract(hs * 7.3));   // Kern außerhalb des Balkens -> Fladern/Streifen
  float rr = length(pc - pith) + rgN(vec2(al * 0.7, hs * 50.0)) * 0.035 + rgN(vec2(al * 2.3, pc.x * 9.0)) * 0.008;
  float ring = fract(rr * 48.0);
  float late = smoothstep(0.62, 0.80, ring) * (1.0 - smoothstep(0.88, 1.0, ring));   // dunkles Spätholz
  float fib = rgN(vec2(al * 3.0, rr * 300.0)) * 0.6 + rgN(vec2(al * 0.9, rr * 90.0)) * 0.4;   // Fasern längs
  float knot = smoothstep(0.91, 0.985, rgN(vec2(al * 1.7, hs * 13.0 + (pc.x + pc.y) * 5.0)));
  diffuseColor.rgb *= (0.94 - 0.24 * late + 0.12 * (fib - 0.5)) * (1.0 - 0.45 * knot);
  diffuseColor.rgb *= vec3(1.0, 0.985, 0.96) + vec3(-0.02, 0.0, 0.03) * late; }`); };
    m.customProgramCacheKey = () => 'beam' + (prev ? 'p' : ''); m.needsUpdate = true;
  }
  { const used = new Map(), list = [];
    scene.traverse(o => { if (!o.isMesh || !o.geometry || !o.material) return; const ms = [].concat(o.material); if (!ms.some(m => m && /^(Stütze Holz|Sparren Holz)/.test(m.name || ''))) return; list.push(o); used.set(o.geometry, (used.get(o.geometry) || 0) + 1); });
    const v = new T.Vector3();
    for (const o of list) {   // Achse je zusammenhängendem Teil (die Seite fasst Flächen gleichen Materials zu einem Mesh zusammen)
      if (used.get(o.geometry) > 1) o.geometry = o.geometry.clone();
      if (o.geometry.index) o.geometry = o.geometry.toNonIndexed();
      o.updateMatrixWorld(true); const pa = o.geometry.attributes.position, n = pa.count, P = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; }
      const par = new Int32Array(n).map((_, i) => i), fd = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, un = (a, b) => { a = fd(a); b = fd(b); if (a !== b) par[a] = b; };
      const key = new Map(); for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 500) + ',' + Math.round(P[i * 3 + 1] * 500) + ',' + Math.round(P[i * 3 + 2] * 500); const e = key.get(k); if (e === undefined) key.set(k, i); else un(i, e); }
      for (let t = 0; t + 2 < n; t += 3) { un(t, t + 1); un(t, t + 2); }
      const grp = new Map(); for (let i = 0; i < n; i++) { const r = fd(i); if (!grp.has(r)) grp.set(r, []); grp.get(r).push(i); }
      const A = new Float32Array(n * 3), C = new Float32Array(n * 3);
      for (const idx of grp.values()) {
        let cx = 0, cy = 0, cz = 0; for (const i of idx) { cx += P[i * 3]; cy += P[i * 3 + 1]; cz += P[i * 3 + 2]; } cx /= idx.length; cy /= idx.length; cz /= idx.length;
        let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0; for (const i of idx) { const dx = P[i * 3] - cx, dy = P[i * 3 + 1] - cy, dz = P[i * 3 + 2] - cz; xx += dx * dx; xy += dx * dy; xz += dx * dz; yy += dy * dy; yz += dy * dz; zz += dz * dz; }
        let ax = new T.Vector3(0.577, 0.578, 0.576); for (let k = 0; k < 30; k++) { const nx = xx * ax.x + xy * ax.y + xz * ax.z, ny = xy * ax.x + yy * ax.y + yz * ax.z, nz = xz * ax.x + yz * ax.y + zz * ax.z; ax.set(nx, ny, nz); if (ax.lengthSq() < 1e-14) { ax.set(0, 1, 0); break; } ax.normalize(); }   // Hauptachse (Potenzmethode)
        for (const i of idx) { A[i * 3] = ax.x; A[i * 3 + 1] = ax.y; A[i * 3 + 2] = ax.z; C[i * 3] = cx; C[i * 3 + 1] = cy; C[i * 3 + 2] = cz; } }
      o.geometry.setAttribute('aWAx', new T.BufferAttribute(A, 3)); o.geometry.setAttribute('aWCt', new T.BufferAttribute(C, 3)); }
    each(/^Stütze Holz/, m => beamWood(m, [0.16, 0.108, 0.062]));
    each(/^Sparren Holz/, m => beamWood(m, null)); }
  // Spiegel ohne echte Spiegelung: wenigstens verchromt glänzend (Umgebungslicht)
  each(/^Spiegel/, m => { m.metalness = 0.55; m.roughness = 0.08; m.color = new T.Color(0x9fc3dd); m.emissive = new T.Color(0x34506a); m.emissiveIntensity = 0.55; m.envMapIntensity = 1.6; m.needsUpdate = true; });   // bläulich + leichtes Eigenleuchten: auch ohne echte Spiegelung als Spiegel erkennbar (vorher fast schwarz)
  // Sofas: glänzendes Leder
  each(/^Sofa/, m => { m.roughness = 0.34; m.metalness = 0.02; m.envMapIntensity = 1.2; m.needsUpdate = true; });
  // Lack, Chrom, Glas: glänzend (für die Umgebungs-Spiegelung)
  each(/^Autolack schwarz/, m => { m.metalness = 0.35; m.roughness = 0.22; });
  each(/^Autolack (silber|beige)/, m => { m.metalness = 0.65; m.roughness = 0.3; });
  each(/^Chrom/, m => { m.metalness = 1; m.roughness = 0.14; });
  each(/^(Glas|Autoglas)/, m => { m.roughness = 0.04; m.metalness = 0.1; });
  // Sonnenschatten (folgt dem Spieler), auf dem Handy kleinere Schattenkarte
  if (sunL) {
    const R = RG.renderer; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    sunL.castShadow = HD; sunL.shadow.mapSize.set(2048, 2048);
    const sc = sunL.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 140; sc.updateProjectionMatrix();
    sunL.shadow.bias = -0.0006; sunL.shadow.normalBias = 0.04; scene.add(sunL.target);
    scene.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; const glass = ms.some(m => m && (m.transparent || /glas/i.test(m.name || '')));
      o.castShadow = !glass && o !== rain && o !== snow; o.receiveShadow = true; ms.forEach(m => { if (m) m.needsUpdate = true; }); });
  }
  // Umgebungslicht als Spiegelquelle (RoomEnvironment), Stärke folgt Tag/Nacht
  let envOk = false, envIn = null, envOut = null, envT = 0;
  import('three/addons/environments/RoomEnvironment.js').then(({ RoomEnvironment }) => {
    const pm = new T.PMREMGenerator(RG.renderer); envIn = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = envIn;
    { const sk = new T.Scene(), sm = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec3 vD; void main(){ float y = vD.y; vec3 top = vec3(0.42, 0.52, 0.62), hor = vec3(0.70, 0.73, 0.76), gnd = vec3(0.16, 0.155, 0.15); vec3 c = y > 0.0 ? mix(hor, top, pow(y, 0.6)) : mix(hor, gnd, pow(-y, 0.35)); gl_FragColor = vec4(c * 1.6, 1.0); }' });
      sk.add(new T.Mesh(new T.SphereGeometry(10, 32, 16), sm)); envOut = pm.fromScene(sk, 0).texture; }   // 03.12. 23:05: draußen Himmel statt RoomEnvironment – dessen helle Licht-Rechtecke spiegelten sich wie Fenster auf Pflaster und Autolack und wanderten mit
    pm.dispose(); envOk = true;
  }).catch(() => {});
  RG.look = { brickTex, paveTex, parkTex };
  RG.live = { LIVE, WX, setAlex, drawMonitor, tvToggle, sunPos, loadLive, set: o => { WX.override = o; } };
  RG.bat = { strike, state, broken, props, get has() { return has; }, give() { has = true; scene.remove(pick); scene.remove(ring); } };
  /* ---------- 29.11.: Dach (außen schwarz, innen Längsbretter), Lüftung, Lebenspunkte, Armbrust, Dosenwerfen, 2. Keule ---------- */
  each(/^Dach Holz/, m => {
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTriP; varying vec3 vTriN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTriP = (modelMatrix * vec4(transformed, 1.0)).xyz; vTriN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTriP; varying vec3 vTriN;' + GL_NOISE)
        .replace('#include <map_fragment>', `#include <map_fragment>
{ vec3 n = normalize(vTriN); float bx = vTriP.x, by = -vTriP.z;
  if (n.y < -0.25) {   // Unterseite: lange Bretter Ost-West (14 cm), durchgehend (01.12.)
    float px = by / 0.14, id = floor(px), u = fract(px), hh = rgH(vec2(id, 7.0));
    float grain = rgN(vec2(u * 6.0 + hh * 30.0, bx * 0.9 + hh * 40.0)) * 0.6 + rgN(vec2(u * 40.0 + hh * 9.0, bx * 0.12)) * 0.4;
    float v = (0.8 + 0.3 * hh) * (0.86 + 0.26 * grain);
    v *= mix(0.45, 1.0, smoothstep(0.0, 0.035, min(u, 1.0 - u)));   // Fuge
    diffuseColor.rgb *= v;
  } else {             // außen: schwarze Dachbahn
    float nn = rgN(vec2(bx, by) * 6.0) * 0.6 + rgN(vec2(bx, by) * 40.0) * 0.4;
    vec2 q = fract(vec2(bx / 1.0, by)); float seam = smoothstep(0.0, 0.012, min(q.x, 1.0 - q.x));
    diffuseColor.rgb = vec3(0.026) * (0.8 + 0.4 * nn) * mix(0.6, 1.0, seam);
  } }`);
    };
    m.customProgramCacheKey = () => 'roof2'; m.needsUpdate = true;
  });
  const addStatic = grp => { grp.updateMatrixWorld(true); grp.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; statics.push(o); } }); };
  // Lüftungsanlage auf dem Dach über dem OG-Bad, rauscht in der Nähe
  const VENT = RG.b2t(2.6, 4.55, 0); VENT.y = floorAt(VENT.x, 12, VENT.z);
  {
    const g = new T.Group(), grey = mat(0x9ea4aa, 0.45, 0.6), dk = mat(0x2c3034, 0.6, 0.4), add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    add(new T.BoxGeometry(1.4, 0.22, 1.0), dk, 0, 0.11, 0);                          // Sockel (sitzt auf dem Dach, ragt nicht mehr nach innen durch)
    add(new T.BoxGeometry(1.25, 0.75, 0.85), grey, 0, 0.5, 0);                       // Gehäuse
    for (let i = 0; i < 7; i++) add(new T.BoxGeometry(0.9, 0.025, 0.02), dk, -0.05, 0.25 + i * 0.075, 0.43);   // Lamellen
    add(new T.CylinderGeometry(0.34, 0.34, 0.08, 28), dk, 0.1, 0.91, 0);             // Ventilator
    for (const r of [0.12, 0.22, 0.31]) add(new T.TorusGeometry(r, 0.008, 6, 28), grey, 0.1, 0.96, 0).rotation.x = Math.PI / 2;
    const duct = add(new T.CylinderGeometry(0.13, 0.13, 0.9, 16), grey, -0.85, 0.45, -0.1); duct.rotation.z = Math.PI / 2;
    g.position.copy(VENT); scene.add(g); addStatic(g);
  }
  let ventSrc = null, ventG = null;
  let outK = 1;
  function outMix() {   // 1 draußen, 0,3 im Treppenhaus, 0 in allen anderen Räumen
    const p = cam.position, x = p.x, y = -p.z, inB = p.x > BLD.x0 && p.x < BLD.x1 && p.z > BLD.z0 && p.z < BLD.z1; if (!inB || p.y > 8.4) return 1;
    const fl = p.y > 3.9 ? 'OG' : 'EG', r = RG.DATA.rooms.find(r => r.fl === fl && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1);
    return r && /-M1$/.test(r.id) ? 0.3 : 0; }
  function ventTick() {
    outK += (outMix() - outK) * 0.08;
    if (!ok()) { if (ventG) ventG.gain.value = 0; return; }
    if (!ventSrc) {
      ventSrc = ac.createBufferSource(); ventSrc.buffer = noise(); ventSrc.loop = true;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; const bp = ac.createBiquadFilter(); bp.type = 'peaking'; bp.frequency.value = 180; bp.gain.value = 9;
      ventG = ac.createGain(); ventG.gain.value = 0; ventSrc.connect(lp).connect(bp).connect(ventG).connect(OUTB()); ventSrc.start();
      const hum = ac.createOscillator(), hg = ac.createGain(); hum.frequency.value = 100; hg.gain.value = 0.18; hum.connect(hg).connect(ventG); hum.start();
    }
    const pf = RG.player.start, fx_ = pf.x, fy_ = -pf.z, feet = pf.y - RG.R;
    const onTop = feet > 7.3 || (feet > 6.55 && feet < 7.2 && fx_ > 1.4 && fx_ < 3.9 && fy_ > 3.4 && fy_ < 5.7);   // Dach oder OG-Bad-Box
    const d = RG.player.end.distanceTo(new T.Vector3(VENT.x, VENT.y + 0.5, VENT.z)), k = onTop ? Math.max(0.15, 1 - d / 10) : 0;
    ventG.gain.value = RG.active ? 0.22 * k * k : 0;
  }
  // Lebenspunkte: Sturz ab OG-Höhe (4 m) = 20 % Schaden; leer = Game over
  let hp = 100, apex = null, lastFP = null, hpUntil = 0, hpWasActive = false;
  const hpBox = document.createElement('div'); hpBox.id = 'rgHp'; hpBox.innerHTML = '<i></i>'; document.body.appendChild(hpBox);
  const flash = document.createElement('div'); flash.id = 'rgHurt'; document.body.appendChild(flash);
  { const s = document.createElement('style'); s.textContent = '#rgHp{transition:opacity .6s;position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top));transform:translateX(-50%);width:150px;height:9px;border-radius:5px;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.35);z-index:15;overflow:hidden;pointer-events:none}#rgHp i{display:block;height:100%;width:100%;background:#4ccf6a;transition:width .3s,background .3s}' +
    '#rgHurt{position:fixed;inset:0;pointer-events:none;z-index:14;box-shadow:inset 0 0 160px 40px rgba(220,20,20,.75);opacity:0;transition:opacity .5s}' +
    '#rgCross{position:fixed;left:50%;top:50%;width:22px;height:22px;margin:-11px 0 0 -11px;pointer-events:none;z-index:15}#rgCross:before,#rgCross:after{content:"";position:absolute;background:#fff;box-shadow:0 0 2px #000}#rgCross:before{left:10px;top:0;width:2px;height:22px}#rgCross:after{top:10px;left:0;height:2px;width:22px}' +
    '#rgAmmo{position:fixed;left:50%;top:calc(50% + 22px);transform:translateX(-50%);color:#fff;font:700 13px system-ui,sans-serif;text-shadow:0 1px 3px #000;pointer-events:none;z-index:15}' +
    '#rgCans{position:fixed;left:50%;bottom:calc(92px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:16;min-height:48px;padding:0 20px;border-radius:24px;background:#2f7d5a;border:0;color:#fff;font:700 15px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35);cursor:pointer;touch-action:manipulation}#rgCans kbd{background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);border-radius:5px;padding:1px 6px;margin-left:8px;font:600 12px system-ui}';
    document.head.appendChild(s); }
  const hpDraw = () => { const i = hpBox.firstChild; i.style.width = hp + '%'; i.style.background = hp > 50 ? '#4ccf6a' : hp > 20 ? '#f0b429' : '#e5483b'; };
  function hurt(n) {
    RG.lastHurt = performance.now();
    if (RG.shake) RG.shake(0.55);
    if (overT || hp <= 0) return; hp = Math.max(0, hp - n); hpDraw(); hpUntil = performance.now() + 5000;
    flash.style.transition = 'none'; flash.style.opacity = 1; requestAnimationFrame(() => { flash.style.transition = 'opacity .6s'; flash.style.opacity = 0; });
    if (ok()) { burst(0.25, 0.45, 'lowpass', 160, 1); tone(110, 0.25, 0.06, 'sine'); }
    if (hp <= 0) gameOver();
  }
  const FALL_MIN = 4.0;   // Sturzschaden erst ab OG-Bodenhöhe (4,1 m; 0,1 m Toleranz fürs Runtertreten): OG-Fenster -> VW-Dach (ca. 2,2 m) bleibt ohne Schaden
  function fallTick() {
    { const nw = performance.now(); if (RG.active && !hpWasActive) hpUntil = nw + 5000; hpWasActive = RG.active; hpBox.hidden = !RG.active; hpBox.style.opacity = nw < hpUntil ? '1' : '0'; }   // nur 5 s am Anfang und 5 s nach Schaden
    const p = RG.player.start;
    if (!RG.active || RG.frozen || RG.drive || overT || (lastFP && lastFP.distanceTo(p) > 2.5)) { apex = null; lastFP = p.clone(); return; }
    lastFP = p.clone();
    if (RG.onFloor) { if (apex !== null && apex - p.y > FALL_MIN) hurt(20); else if (apex !== null && apex - p.y > 1.0 && RG.shake) RG.shake(0.15 + (apex - p.y - 1) * 0.15); apex = null; }
    else apex = apex === null ? p.y : Math.max(apex, p.y);
  }
  RG.hp = { get v() { return hp; }, hurt };
  // Armbrust: 10 Bolzen, Fadenkreuz, unbegrenzte Reichweite, Schaden wie geworfene Gitarre; Bolzen wieder einsammeln
  const BOLT_MAX = 10; let ammo = BOLT_MAX; const bolts = [];
  const makeBolt = () => { const g = new T.Group(), sh = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 0.38, 6), mat(0x6b4a2a, 0.7)), tip = new T.Mesh(new T.ConeGeometry(0.012, 0.05, 6), mat(0x8a9096, 0.3, 0.9));
    sh.rotation.x = Math.PI / 2; tip.rotation.x = -Math.PI / 2; tip.position.z = -0.21; g.add(sh, tip);
    for (const a of [0, 2.1, 4.2]) { const f = new T.Mesh(new T.BoxGeometry(0.002, 0.022, 0.06), mat(0xc8371e, 0.8)); f.position.set(Math.sin(a) * 0.01, Math.cos(a) * 0.01, 0.16); f.rotation.z = -a; g.add(f); }
    return g; };   // Spitze zeigt nach -z
  const makeXbow = () => {   // lokal: vorne +y, oben +z
    const g = new T.Group(), wood = mat(0x5a3a22, 0.6), dk = mat(0x24272b, 0.5, 0.6), add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    add(new T.BoxGeometry(0.05, 0.72, 0.055), wood, 0, -0.03, 0);              // Schaft
    add(new T.BoxGeometry(0.06, 0.2, 0.1), wood, 0, -0.38, -0.02);             // Kolben
    add(new T.BoxGeometry(0.035, 0.05, 0.12), wood, 0, -0.16, -0.08);          // Griff
    add(new T.BoxGeometry(0.012, 0.5, 0.012), dk, 0, 0.08, 0.033);             // Laufschiene
    const arc = 1.7, prod = add(new T.TorusGeometry(0.33, 0.013, 8, 24, arc), dk, 0, 0.0, 0.02); prod.rotation.z = Math.PI / 2 - arc / 2;
    const ex = 0.33 * Math.sin(arc / 2), ey = 0.33 * Math.cos(arc / 2);
    for (const s of [-1, 1]) { const L = Math.hypot(ex, ey - 0.02), st = add(new T.CylinderGeometry(0.002, 0.002, L, 4), mat(0xe8e2d0, 0.9), s * ex / 2, (ey + 0.02) / 2, 0.025); st.rotation.z = s * Math.atan2(ex, ey - 0.02); }
    add(new T.TorusGeometry(0.05, 0.007, 6, 12), dk, 0, 0.36, 0.02);           // Steigbügel
    const b = makeBolt(); b.rotation.x = Math.PI / 2; b.position.set(0, 0.2, 0.05); b.name = 'bolt'; g.add(b);
    return g;
  };
  const XBOW = addGuitar({ id: 'armbrust', name: 'Armbrust', make: makeXbow, gt: 0.13, x: -9.2, y: -1.4, z: 4.1, yaw: 0.6, swing: { pw: 0, reach: 0 }, snd: v => sClack(v) });
  const xbHold = new T.Group(); xbHold.position.set(0.17, -0.2, -0.5); cam.add(xbHold); XBOW.h.rotation.set(-Math.PI / 2, 0, 0); XBOW.h.scale.setScalar(0.55); XBOW.h.position.set(0, 0, 0); xbHold.add(XBOW.h);
  const cross = document.createElement('div'); cross.id = 'rgCross'; cross.hidden = true; document.body.appendChild(cross);
  const ammoEl = document.createElement('div'); ammoEl.id = 'rgAmmo'; ammoEl.hidden = true; document.body.appendChild(ammoEl);
  let ammoShowT = 0, recoil = 0;
  const sShoot = () => { if (!ok()) return; burst(0.09, 0.4, 'bandpass', 1400, 1.2); tone(180, 0.12, 0.08, 'triangle'); burst(0.3, 0.12, 'highpass', 3000, 0.7, 0.02); };
  function shoot() {
    if (RG.drive || !RG.active || RG.frozen || gThrowT >= 0) return;
    if (ammo <= 0) { if (ok()) tone(900, 0.04, 0.04, 'square'); toast('Keine Bolzen mehr – sammel sie wieder ein', 2200); return; }
    ammo--; ammoShowT = 2.5; recoil = 1; sShoot();
    const o = cam.getWorldPosition(new T.Vector3()), d = cam.getWorldDirection(new T.Vector3());
    const m = makeBolt(); m.position.copy(o).addScaledVector(d, 0.4); m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, -1), d); scene.add(m);
    bolts.push({ m, state: 'fly', o: o.clone(), d, s: 0.4, hit: cast(o, d, 3000), vy: 0 });
  }
  function boltLand(b, mesh) {
    const p = b.m.position, fl = floorAt(p.x, p.y + 0.05, p.z);
    if (mesh || p.y - fl > 1.9) { b.state = 'fall'; b.vy = 0; } else b.state = 'stuck';
  }
  function boltTick(dt) {
    const p = RG.player.start, feet = p.y - RG.R;
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      if (b.state === 'fly') {
        b.s += 160 * dt; const end = b.hit ? b.hit.dist : 400;
        if (b.s >= end) {
          if (!b.hit) { scene.remove(b.m); bolts.splice(i, 1); continue; }
          const mh = b.hit.mesh; b.m.position.copy(b.o).addScaledVector(b.d, b.hit.dist - 0.12);
          if (mh) { impact(mh, b.d, 1.3); if (wins.includes(mh.object) && !mh.object.visible) { b.o = b.m.position.clone(); b.s = 0; b.hit = cast(b.o.clone().addScaledVector(b.d, 0.2), b.d, 3000); continue; } }
          else sThud();
          boltLand(b, mh && !wins.includes(mh.object) ? mh : null);
        } else b.m.position.copy(b.o).addScaledVector(b.d, b.s);
      } else if (b.state === 'fall') {
        b.vy -= 9.8 * dt; b.m.position.y += b.vy * dt; const fl = floorAt(b.m.position.x, b.m.position.y + 0.3, b.m.position.z);
        if (b.m.position.y <= fl + 0.012) { b.m.position.y = fl + 0.012; b.state = 'stuck'; b.m.quaternion.setFromEuler(new T.Euler(0, Math.random() * 6.28, 0)); }
      }
      if (b.state === 'stuck' && RG.active && !RG.drive && ammo < BOLT_MAX) {
        const q = b.m.position, dy = q.y - feet;
        if (Math.hypot(q.x - p.x, q.z - p.z) < 1.1 && dy > -0.6 && dy < 2.3) { scene.remove(b.m); bolts.splice(i, 1); ammo++; ammoShowT = 2; if (ok()) tone(1320, 0.06, 0.04, 'triangle'); }
      }
    }
    const H = heldG() === XBOW && RG.active && !RG.drive;
    xbHold.visible = H; cross.hidden = !H && !(RG.gunHeld && RG.gunHeld());
    if (H) { recoil = Math.max(0, recoil - dt * 6); xbHold.position.z = -0.5 + recoil * 0.05; xbHold.rotation.x = recoil * 0.12; const bm = XBOW.h.getObjectByName('bolt'); if (bm) bm.visible = ammo > 0; }
    { const wb = XBOW.w.getObjectByName('bolt'); if (wb) wb.visible = ammo > 0; }
    ammoShowT -= dt; ammoEl.hidden = !(RG.active && (H || ammoShowT > 0)); ammoEl.textContent = 'Bolzen ' + ammo + ' / ' + BOLT_MAX;
  }
  // Dosenwerfen: 3 Tische an der Westwand der OG-Leerfläche mit je 6 Dosen
  const CAN_R = 0.036, CAN_H = 0.15, canGeo = new T.CylinderGeometry(CAN_R, CAN_R, CAN_H, 16);
  const canMats = [0xc8271e, 0x1f6fc8, 0x2a9d4a].map(c => [mat(c, 0.35, 0.6), mat(0xc9cdd1, 0.25, 0.9), mat(0xc9cdd1, 0.25, 0.9)]);
  const TABLES = [], CANS = [];
  const oct = () => RG.octW || RG.octree;
  for (const [ti, Y] of [-2.6, 0.6, 3.6].entries()) {
    const p0 = RG.b2t(-10, Y, 0); const fl = floorAt(p0.x, 6.5, p0.z); p0.y = fl + 1;
    const r = oct().rayIntersect(new T.Ray(p0.clone(), new T.Vector3(-1, 0, 0))); const wx = r ? p0.x - r.distance : -13.5;
    const cx = wx + 0.42, top = fl + 0.9, tz = p0.z;
    const g = new T.Group(), wood = mat(0x8a6a48, 0.7), leg = mat(0x33363a, 0.5, 0.6);
    const tp = new T.Mesh(new T.BoxGeometry(0.7, 0.04, 1.4), wood); tp.position.set(cx, top - 0.02, tz); g.add(tp);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = new T.Mesh(new T.BoxGeometry(0.04, 0.88, 0.04), leg); l.position.set(cx + sx * 0.3, fl + 0.44, tz + sz * 0.65); g.add(l); }
    scene.add(g); addStatic(g);
    const t = { i: ti, cx, cz: tz, top, fl, cans: [] }; TABLES.push(t);
    const slots = [[-1, 0], [0, 0], [1, 0], [-0.5, 1], [0.5, 1], [0, 2]];
    slots.forEach(([k, row], j) => {
      const m = new T.Mesh(canGeo, canMats[ti]); m.castShadow = m.receiveShadow = true;
      const c = { t, j, m, home: new T.Vector3(cx, top + CAN_H / 2 + row * CAN_H + 0.001, tz + k * (CAN_R * 2 + 0.004)), state: 'stand', vel: new T.Vector3(), axis: new T.Vector3(1, 0, 0), spin: 0, row, sup: [] };
      m.userData.onHit = (h, d, pw) => kick(c, d, pw, true);
      scene.add(m); hitExtra.push(m); t.cans.push(c); CANS.push(c);
    });
    const C = t.cans; C[3].sup = [C[0], C[1]]; C[4].sup = [C[1], C[2]]; C[5].sup = [C[3], C[4]];
  }
  const sCan = v => { if (!ok()) return; [1850, 2600, 3400].forEach(f => tone(f * (0.9 + Math.random() * 0.2), 0.08 + Math.random() * 0.08, 0.025 * v, 'triangle')); burst(0.06, 0.2 * v, 'bandpass', 2500, 1.5); };
  function standCans(t) { for (const c of t.cans) { c.state = 'stand'; c.vel.set(0, 0, 0); c.m.position.copy(c.home); c.m.rotation.set(0, Math.random() * 6.28, 0); c.m.visible = true; } }
  TABLES.forEach(standCans);
  function kick(c, d, pw, direct) {
    const f = direct ? 3.5 + 4 * Math.max(0.3, pw) : 1.5 + 1.5 * pw;
    c.state = 'fly'; c.vel.copy(d).multiplyScalar(f); c.vel.y += (direct ? 1.2 : 0.6) + Math.random() * 0.8;
    c.vel.x += (Math.random() - 0.5) * 1.2; c.vel.z += (Math.random() - 0.5) * 1.2;
    c.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); c.spin = 8 + Math.random() * 14;
    if (direct) { sCan(1); for (const o of c.t.cans) if (o !== c && o.state === 'stand' && o.m.position.distanceTo(c.m.position) < 0.15) kick(o, d, pw * 0.5, false); }
  }
  function canTick(dt) {
    for (const c of CANS) {
      if (c.state === 'stand' && c.sup.length && c.sup.some(s => s.state !== 'stand')) { c.state = 'fly'; c.vel.set((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6); c.axis.set(1, 0, Math.random() - 0.5).normalize(); c.spin = 4 + Math.random() * 4; }
      if (c.state !== 'fly') { c.ft = 0; continue; }
      c.ft = (c.ft || 0) + dt; if (c.ft > 3 && c.vel.length() < 0.4) { c.state = 'rest'; c.m.quaternion.setFromEuler(new T.Euler(Math.PI / 2, 0, Math.random() * 6.28, 'YXZ')); c.m.position.y = floorAt(c.m.position.x, c.m.position.y + 0.2, c.m.position.z) + CAN_R + 0.001; continue; }
      const SUB = 4, h = dt / SUB, pos = c.m.position;
      for (let s = 0; s < SUB && c.state === 'fly'; s++) {
        c.vel.y -= 9.8 * h; const mv = c.vel.clone().multiplyScalar(h), L = mv.length(); if (L < 1e-7) continue;
        const dir = mv.clone().divideScalar(L); let hit = null;
        for (const oc of [oct(), RG.winOct]) { if (!oc) continue; const r = oc.rayIntersect(new T.Ray(pos.clone(), dir)); if (r && r.distance < L + CAN_R && (!hit || r.distance < hit.distance)) hit = r; }
        if (!hit) { pos.add(mv); continue; }
        const n = hit.triangle.getNormal(new T.Vector3()); if (n.dot(dir) > 0) n.negate();
        pos.addScaledVector(dir, Math.max(0, hit.distance - CAN_R));
        const vn = c.vel.dot(n); if (vn < 0) { if (-vn > 1.2) sCan(Math.min(1, -vn / 5) * 0.6); const vN = n.clone().multiplyScalar(vn); c.vel.sub(vN).multiplyScalar(0.7).addScaledVector(vN, -0.35); c.spin *= 0.6; }
        if (n.y > 0.6 && Math.abs(c.vel.y) < 0.6 && Math.hypot(c.vel.x, c.vel.z) < 0.5) {
          c.state = 'rest'; pos.y = hit.position.y + CAN_R + 0.001; c.m.quaternion.setFromEuler(new T.Euler(Math.PI / 2, 0, Math.random() * 6.28, 'YXZ'));
        }
      }
      if (c.state === 'fly') { c.m.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(c.axis, c.spin * dt)); if (pos.y < -5) { c.state = 'rest'; c.m.visible = false; } }
    }
  }
  const bCans = document.createElement('button'); bCans.id = 'rgCans'; bCans.hidden = true; document.body.appendChild(bCans);
  let canNear = null, cChk = 0;
  const restack = () => { if (canNear) { standCans(canNear); if (ok()) [660, 880].forEach((f, i) => tone(f, 0.1, 0.04, 'triangle', i * 0.08)); } };
  bCans.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); restack(); });
  bCans.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); restack(); }, { passive: false });
  bCans.addEventListener('mousedown', e => e.stopPropagation());
  addEventListener('keydown', e => { if (e.code === 'KeyT' && !e.repeat) restack(); });
  function canUiTick(dt) {
    if ((cChk += dt) < 0.15) return; cChk = 0;
    const p = RG.player.start; canNear = null;
    if (RG.active && !RG.drive && !RG.frozen) for (const t of TABLES) if (Math.hypot(p.x - t.cx, p.z - t.cz) < 2.2 && Math.abs(p.y - RG.R - t.fl) < 1 && t.cans.some(c => c.state !== 'stand') && aimSphere(t.cx, t.top + 0.15, t.cz, 0.75)) canNear = t;
    bCans.hidden = !canNear || !bPick.hidden; if (canNear) bCans.innerHTML = 'Dosen aufbauen' + (RG.touch ? '' : '<kbd>T</kbd>');
  }
  // 08.12.: zweite Baseballkeule (östlich neben dem Gebäude) entfernt
  RG.extraReset = () => { if (SK.on) skOff(true); skHome(); if (RG.bike) { if (RG.bike.BK.on) RG.bike.off(true); RG.bike.home(); } if (RG.goblin) RG.goblin.reset(); hp = 100; hpDraw(); apex = null; ammo = BOLT_MAX; for (const b of bolts) scene.remove(b.m); bolts.length = 0; TABLES.forEach(standCans); };
  RG.xbow = { shoot, get ammo() { return ammo; }, bolts, CANS, TABLES };
  const WET = { value: 0 }, TIME = { value: 0 }; RG.WET = WET;
  /* ---------- Rasen hinter dem Gebäude (Nordseite), sonst Pflaster ---------- */
  const NWALL = (() => { const o = RG.b2t(-0.4, 14, 1), r = (RG.octW || RG.octree).rayIntersect(new T.Ray(o, new T.Vector3(0, 0, 1))); return r ? 14 - r.distance : 6.0; })();
  const DRY = { value: 0 };
  each(/^(Asphalt|Pflaster innen)/, m => {   // Pflaster innen (Treppenhaus/Nische): gleicher Look, wird aber nicht nass
    m.color = new T.Color(0xffffff); m.roughness = 0.9;
    m.onBeforeCompile = sh => {
      sh.uniforms.tTri = { value: paveTex }; sh.uniforms.uNW = { value: NWALL }; sh.uniforms.uWet = RG.RG_MAP && /innen/.test(m.name) ? DRY : WET;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTriP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTriP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tTri; uniform float uNW; uniform float uWet; varying vec3 vTriP;' + GL_NOISE)
        .replace('#include <roughnessmap_fragment>', RG.RG_MAP ? '#include <roughnessmap_fragment>\n{ vec2 wq = vec2(vTriP.x, -vTriP.z); float hb = dot(texture2D(tTri, wq).rgb, vec3(0.333)); roughnessFactor = mix(roughnessFactor, mix(0.62, 0.38, hb), uWet); }'   /* nass: nur leichter Glanz auf den Steinkuppen, Pfützen sind eigene Flächen */
          : '#include <roughnessmap_fragment>\n{ vec2 wq = vec2(vTriP.x, -vTriP.z); float pud = smoothstep(0.62, 0.75, rgN(wq * 0.35)); roughnessFactor = mix(roughnessFactor, mix(0.35, 0.04, pud), uWet); }')
        .replace('#include <normal_fragment_maps>', RG.RG_MAP ? `#include <normal_fragment_maps>
{ vec2 bq = vec2(vTriP.x, -vTriP.z); if (bq.y <= uNW + 0.02) {   // Hubbel: Höhe aus der Pflaster-Helligkeit -> gebrochene Lichtkanten/Spiegelungen
  float e = 0.012, h0 = dot(texture2D(tTri, bq).rgb, vec3(0.333)), hx = dot(texture2D(tTri, bq + vec2(e, 0.0)).rgb, vec3(0.333)), hy = dot(texture2D(tTri, bq + vec2(0.0, e)).rgb, vec3(0.333));
  vec3 nw = normalize(vec3(-(hx - h0) * 2.2, 1.0, (hy - h0) * 2.2)); normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz); } }` : '#include <normal_fragment_maps>')
        .replace('#include <map_fragment>', `#include <map_fragment>
{ vec2 bp = vec2(vTriP.x, -vTriP.z);
  if (bp.y > uNW + 0.02) {   // Rasen
    float n1 = rgN(bp * 0.35), n2 = rgN(bp * 2.3), n3 = rgN(bp * 31.0), n4 = rgH(floor(bp * 140.0));
    vec3 g = mix(vec3(0.075, 0.16, 0.035), vec3(0.16, 0.27, 0.06), n1 * 0.6 + n2 * 0.4);
    g = mix(g, vec3(0.20, 0.25, 0.09), smoothstep(0.62, 0.9, n1) * 0.5);   // trockene Stellen
    g *= 0.78 + 0.3 * n3 + 0.12 * (n4 - 0.5);
    diffuseColor.rgb = g;
  } else diffuseColor.rgb *= pow(texture2D(tTri, vec2(vTriP.x, -vTriP.z)).rgb, vec3(2.2));
  diffuseColor.rgb *= mix(1.0, 0.62, uWet);
}`);
    };
    m.customProgramCacheKey = () => RG.RG_MAP ? 'ground3' : 'ground2'; m.needsUpdate = true;
  });
  if (RG.RG_MAP) {   // 02.12.: Pfützen bei Regen – nur die sind spiegelglatt (SSR nur auf ihnen), der Rest bleibt diffus
    const pm = new T.MeshStandardMaterial({ color: 0x050607, roughness: 0.0, metalness: 0.0, envMapIntensity: 1.6, side: T.DoubleSide, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const PUD = [[-6, -8, 1.2], [4.5, -14, 1.8], [-12, -12, 1.0], [9, -9.5, 0.9], [14, -17, 1.6], [-3, -19, 2.2], [-18, -7.5, 1.1], [20, -8, 1.3], [0.5, -24, 1.4], [-25, -15, 1.7], [26, -14, 1.2], [7, -21, 1.0], [-9, -25, 1.3], [-0.8, -7.0, 0.7], [11, -27, 1.5], [-30, -9, 1.2]];
    const puds = [];
    PUD.forEach(([x, y, r], i) => { const N = 30, pos = [0, 0, 0], idx = [];
      for (let k = 0; k <= N; k++) { const a = k / N * Math.PI * 2, rr = r * (1 + 0.22 * Math.sin(3 * a + i * 1.7) + 0.12 * Math.sin(5 * a + i * 2.9) + 0.07 * Math.sin(9 * a + i)); pos.push(Math.cos(a) * rr * 1.25, 0, Math.sin(a) * rr); if (k) idx.push(0, k, k + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const nrm = g.attributes.normal; for (let k = 0; k < nrm.count; k++) nrm.setXYZ(k, 0, 1, 0);
      const w = RG.b2tN(x, y, 0), hit = (RG.octW || RG.octree).rayIntersect(new T.Ray(new T.Vector3(w.x, 3, w.z), new T.Vector3(0, -1, 0)));
      const m = new T.Mesh(g, pm); m.position.set(w.x, (hit ? 3 - hit.distance : 0) + 0.006, w.z); m.rotation.y = i * 0.9; m.userData.puddle = true; m.userData.noAO = true; m.visible = false; m.receiveShadow = true; scene.add(m); puds.push(m); });
    setInterval(() => { const k = WET.value; pm.opacity = Math.min(0.78, k * 1.1); for (const m of puds) m.visible = k > 0.03; }, 400);
    // 02.12.: echtes Spiegelbild in den Pfützen – ein Reflector mit allen Pfützenflächen; rendert nur bei Nässe und wenn man draußen vor dem Haus ist
    import('three/addons/objects/Reflector.js').then(({ Reflector }) => {
      const P = [], I = []; let y0 = 0; for (const m of puds) y0 += m.position.y / puds.length;
      for (const m of puds) { m.updateMatrixWorld(true); const pa = m.geometry.attributes.position, ix = m.geometry.index, b = P.length / 3, v = new T.Vector3();
        for (let k = 0; k < pa.count; k++) { v.fromBufferAttribute(pa, k).applyMatrix4(m.matrixWorld); P.push(v.x, -v.z, v.y - y0); }
        for (let k = 0; k < ix.count; k++) I.push(b + ix.getX(k)); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
      const res = 512, rf = new Reflector(g, { textureWidth: res, textureHeight: res, color: 0x7d7f80, multisample: 0, clipBias: 0.003 });
      rf.material.transparent = true; rf.material.depthWrite = false; rf.material.side = T.DoubleSide; rf.material.uniforms.uOp = { value: 0 };   // DoubleSide: Flächen zeigten nach unten -> wurden weggeschnitten (02.12. 22:54)
      rf.material.fragmentShader = rf.material.fragmentShader.replace('uniform vec3 color;', 'uniform vec3 color; uniform float uOp;').replace('gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );', 'gl_FragColor = vec4( blendOverlay( base.rgb, color ), uOp );');
      {   const m = rf.material;   // 02.12. 22:58: Regentropfen-Ringe + leichtes Wabern/Weichzeichnen statt 1:1-Spiegel
            m.uniforms.uTm = TIME; m.uniforms.uRain = WET;
        m.vertexShader = m.vertexShader.replace('varying vec4 vUv;', 'varying vec4 vUv; varying vec2 vWp;').replace('vUv = textureMatrix * vec4( position, 1.0 );', 'vUv = textureMatrix * vec4( position, 1.0 ); vWp = ( modelMatrix * vec4( position, 1.0 ) ).xz;');
        m.fragmentShader = m.fragmentShader.replace('varying vec4 vUv;', `varying vec4 vUv; varying vec2 vWp; uniform float uTm; uniform float uRain;
      float rfH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float rfN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rfH(i), rfH(i + vec2(1, 0)), f.x), mix(rfH(i + vec2(0, 1)), rfH(i + vec2(1, 1)), f.x), f.y); }`)
          .replace('vec4 base = texture2DProj( tDiffuse, vUv );', `vec2 off = vec2(0.0);
        for (int i = 0; i < 2; i++) { float sc = i == 0 ? 0.45 : 0.31; vec2 g = vWp / sc + float(i) * 7.3, id = floor(g);
          for (int dx = -1; dx <= 1; dx++) for (int dy = -1; dy <= 1; dy++) { vec2 c = id + vec2(float(dx), float(dy)); float h = rfH(c + float(i) * 3.1);
            vec2 ctr = c + vec2(rfH(c + 1.7), rfH(c + 5.3)); float t = fract(uTm * (0.55 + 0.3 * h) + h); vec2 d = g - ctr; float L = length(d), r = t * 1.1;
            float w = (1.0 - t) * smoothstep(0.18, 0.0, abs(L - r)); off += (L > 0.001 ? d / L : vec2(0.0)) * sin((L - r) * 40.0) * w; } }
        off *= 0.014 * clamp(uRain, 0.0, 1.0);
        off += vec2(rfN(vWp * 3.0 + uTm * 0.3) - 0.5, rfN(vWp * 3.0 + 9.0 - uTm * 0.25) - 0.5) * 0.008;
        vec4 q = vUv; q.xy += off * q.w; vec2 bl = vec2(0.005) * q.w;
        vec4 base = (texture2DProj(tDiffuse, q) * 2.0 + texture2DProj(tDiffuse, q + vec4(bl.x, 0.0, 0.0, 0.0)) + texture2DProj(tDiffuse, q - vec4(bl.x, 0.0, 0.0, 0.0)) + texture2DProj(tDiffuse, q + vec4(0.0, bl.y, 0.0, 0.0)) + texture2DProj(tDiffuse, q - vec4(0.0, bl.y, 0.0, 0.0))) / 6.0;`); }
      rf.rotation.x = -Math.PI / 2; rf.position.set(0, y0 + 0.008, 0); rf.renderOrder = 2; rf.userData.noAO = true; rf.visible = false; scene.add(rf);
      setInterval(() => { const k = WET.value, cp = cam.position; rf.material.uniforms.uOp.value = Math.min(0.9, k * 1.2); rf.visible = HD && RG.active && k > 0.08 && cp.y < 3.6 && -cp.z < -4.7; }, 300);   // echtes Spiegelbild nur mit HD-Grafik (wie die Badspiegel)
    }).catch(() => {});
    // 02.12.: Autos bei Regen nass – Lack glänzender, mehr Spiegelung
    setInterval(() => { const k = WET.value; for (const c of CARS) for (const o of (c.ms || [])) for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (!m || !m.isMeshStandardMaterial || m.transparent || (m.emissive && m.emissive.getHex() && m.emissiveIntensity > 0)) continue;
      if (m.userData.r0 === undefined) { m.userData.r0 = m.roughness; m.userData.e0 = m.envMapIntensity; }
      m.roughness = m.userData.r0 + (Math.min(m.userData.r0, 0.12) - m.userData.r0) * k; m.envMapIntensity = m.userData.e0 * (1 + 0.7 * k); } }, 1000);
  }
  /* ---------- Geister-Skateboard hinter dem Haus: fahren, Ollie, Kickflip, 360 Shove-it, Grinden ---------- */
  const SKH = RG.b2t(-4.0, 2.4, 4.1); SKH.y = groundAt(SKH.x, SKH.z, 4.5);   // Skateboard in der geheimen OG-Fläche
  const skB = new T.Group(), skDeck = new T.Group(); skB.add(skDeck); scene.add(skB);
  {   // normales Trick-Skateboard: Popsicle-Form, beide Kicktails, leicht konkav, schwarzes Griptape, Ahorn-Kanten, Achsen + weiße Rollen
    const L = 0.80, W = 0.205, R = W / 2, K = 0.255, KA = 0.34, DY = 0.074;
    const outline = () => { const s = new T.Shape(), N = 14; s.moveTo(-R, -(L / 2 - R));
      for (let i = 1; i <= N; i++) s.lineTo(-R, -(L / 2 - R) + (L - 2 * R) * i / N);
      s.absarc(0, L / 2 - R, R, Math.PI, 0, true);
      for (let i = 1; i <= N; i++) s.lineTo(R, (L / 2 - R) - (L - 2 * R) * i / N);
      s.absarc(0, -(L / 2 - R), R, 0, Math.PI, true); return s; };
    const bend = (g, y0) => { g.rotateX(-Math.PI / 2); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), az = Math.abs(z); let y = p.getY(i) + y0 + (x * x) * 0.5;
        if (az > K) y += (az - K) * Math.tan(KA); p.setY(i, y); } g.computeVertexNormals(); return g; };
    const deckG = bend(new T.ExtrudeGeometry(outline(), { depth: 0.011, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 18 }), DY);
    const gripS = outline(); const gripG = bend(new T.ExtrudeGeometry(gripS, { depth: 0.0012, bevelEnabled: false, curveSegments: 18 }), DY + 0.0128);
    gripG.scale(0.985, 1, 0.99);
    const maple = mat(0xd9b98a, 0.55), bottom = mat(0x2a4f7a, 0.5), grip = new T.MeshStandardMaterial({ color: 0x141414, roughness: 1 });
    const metal = mat(0xb9bdc2, 0.32, 0.9), bush = mat(0xd8c24a, 0.6), whl = mat(0xf4f1e8, 0.45), brg = mat(0x2b2b2e, 0.4, 0.6);
    const dk = new T.Mesh(deckG, [bottom, maple]); dk.castShadow = true; skDeck.add(dk);
    const gp = new T.Mesh(gripG, grip); gp.castShadow = true; skDeck.add(gp);
    const add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; skDeck.add(o); return o; };
    for (const s of [-1, 1]) { const z = s * 0.205;
      add(new T.BoxGeometry(0.058, 0.008, 0.085), metal, 0, DY - 0.004, z);                         // Grundplatte
      add(new T.CylinderGeometry(0.012, 0.012, 0.014, 10), bush, 0, DY - 0.015, z + s * 0.004);      // Lenkgummi
      add(new T.BoxGeometry(0.11, 0.02, 0.026), metal, 0, 0.04, z);                                 // Achskörper
      add(new T.CylinderGeometry(0.0045, 0.0045, 0.205, 8), metal, 0, 0.027, z).rotation.z = Math.PI / 2;   // Achse
      for (const w of [-1, 1]) { add(new T.CylinderGeometry(0.0265, 0.0265, 0.031, 20), whl, w * 0.085, 0.027, z).rotation.z = Math.PI / 2;
        add(new T.CylinderGeometry(0.011, 0.011, 0.032, 12), brg, w * 0.085, 0.027, z).rotation.z = Math.PI / 2; } }
  }
  // Grind-Rail (Stange) in der geheimen OG-Fläche; Box-Ledge entfernt
  const RAILS = [];
  {
    const steel = mat(0x8c939b, 0.3, 0.9), g = new T.Group();
    const ra = RG.b2tN(-3.5, -19.1, 0), rb = RG.b2tN(-0.3, -19.1, 0),   /* 13.12.: um 15 m nach Westen wie die Halfpipe */ gy = groundAt(ra.x, ra.z, 1.0), RH = gy + 0.38;   // 11.12.: aus der leeren OG-Fläche in den Hof, 5 m östlich der Halfpipe (Halfpipe x −3,5…6,5)
    const tube = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, ra.distanceTo(rb), 12), steel); tube.rotation.z = Math.PI / 2; tube.position.set((ra.x + rb.x) / 2, RH, ra.z); g.add(tube);
    for (const x of [ra.x + 0.3, (ra.x + rb.x) / 2, rb.x - 0.3]) { const p = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.38, 8), steel); p.position.set(x, gy + 0.19, ra.z); g.add(p);
      const f = new T.Mesh(new T.BoxGeometry(0.3, 0.02, 0.08), steel); f.position.set(x, gy + 0.01, ra.z); g.add(f); }
    RAILS.push({ a: new T.Vector3(ra.x, RH + 0.02, ra.z), b: new T.Vector3(rb.x, RH + 0.02, rb.z), name: 'Rail', vis: g }); g.visible = false; RG.railG = g;   // 13.12.: nur auf dem Skateboard sichtbar und grindbar
    for (const yb of [-5.834, -6.704, -7.574]) RAILS.push({ a: RG.b2tN(12.528, yb, 0.82), b: RG.b2tN(13.258, yb, 0.82), name: 'Fahrradbügel' });   // 13.12.: Fahrradbügel an der SO-Ecke (Modell v11j, Oberkante 0,80)
    RAILS.ledge = { x0: 1, x1: 0, z0: 1, z1: 0, top: -99 };   // keine Ledge mehr
    /* 12.12.: Geländer zum Grinden (Oberkante Handlauf aus dem Modell v11g, Blender-Koordinaten) */
    for (const [n, a, b] of [['Geländer Lauf 1 außen', [2.685, -2.014, 1.045], [2.685, 0.610, 3.086]], ['Geländer Lauf 1 innen', [1.625, -2.014, 1.045], [1.625, 0.610, 3.086]],
      ['Geländer Lauf 2 außen', [0.405, -2.039, 5.125], [0.405, 0.611, 3.085]], ['Geländer Lauf 2 innen', [1.465, -2.039, 5.125], [1.465, 0.611, 3.085]],
      ['Geländer Galerie Ost', [2.750, -2.040, 5.130], [2.750, 0.457, 5.130]], ['Geländer Galerie West', [0.340, -2.040, 5.130], [0.340, 0.457, 5.130]],
      ['Geländer Luftraum Eingang', [-0.860, -3.490, 5.130], [3.940, -3.490, 5.130]], ['Geländer Treppenauge Süd', [1.485, -2.060, 5.130], [2.750, -2.060, 5.130]]])
      RAILS.push({ a: RG.b2tN(a[0], a[1], a[2] + 0.02), b: RG.b2tN(b[0], b[1], b[2] + 0.02), name: n });
    scene.add(g);   /* 13.12.: keine feste Kollision mehr (Rail ist nur auf dem Board da) */
  }
  const SK = { on: false, pos: new T.Vector3(), th: 0, v: 0, vy: 0, air: false, grind: null, flip: -1, shov: -1, done: [], apex: 0, slope: 0, prevJ: false, prevF: false, prevS: false, cam: new T.Vector3(), bail: 0 };
  const skHome = () => { SK.pos.copy(SKH); SK.th = 0.6; SK.sw = false; SK.cruise = false; SK.v = 0; SK.vy = 0; SK.air = false; SK.grind = null; SK.flip = SK.shov = -1; placeBoard(0); };
  const skFwd = th => new T.Vector3(-Math.sin(th), 0, -Math.cos(th));
  const skMH = () => SK.th + (SK.sw ? Math.PI : 0);   // 12.12.: Fahrtrichtung (Switch/Goofy: Brett-Tail vorn)
  // 08.12.: Halfpipe vor dem Gebäude (südlich hinter den Findlingen, Achse Ost–West) – nur sichtbar und befahrbar, solange man auf dem Skateboard steht
  const mkPipe = o => {   // 13.12.: Halfpipe als Baukasten; o.one = Quarterpipe (nur eine Seite, Rampe läuft von u = 0 bis zur Wand)
    const one = !!o.one, F = o.F, R = o.R, H = o.H, D = o.D, L = o.L,   /* 12.12.: 50 cm höher (vorher R 2,4 / H 2,2) */ WT = Math.sqrt(R * R - (R - H) * (R - H)), A = F + WT + D;   // flacher Boden 3 m, Radius 2,4, Höhe 2,2, Plattform 1,2, Länge 10 m
    const C = RG.b2tN(o.x, o.y, 0), U = RG.b2tN(o.x + o.ux, o.y + o.uy, 0).sub(C).setY(0).normalize(), W = U.clone().cross(new T.Vector3(0, 1, 0)).normalize();
    const prof = a => a <= F ? 0 : a <= F + WT ? R - Math.sqrt(Math.max(0, R * R - (a - F) * (a - F))) : H;
    const sh = new T.Shape(), N = 22;
    if (one) { sh.moveTo(0, -0.3); sh.lineTo(0, 0); for (let i = 0; i <= N; i++) { const a = F + WT * i / N; sh.lineTo(a, prof(a)); } sh.lineTo(A, H); sh.lineTo(A, -0.3); sh.lineTo(0, -0.3); }
    else { sh.moveTo(-A, -0.3); sh.lineTo(-A, H);   /* 10.12.: Körper reicht 30 cm in den Boden, Fahrfläche 3 cm über dem Boden (Flimmern) */ sh.lineTo(-F - WT, H);
    for (let i = N; i >= 0; i--) { const a = F + WT * i / N; sh.lineTo(-a, prof(a)); }
    for (let i = 0; i <= N; i++) { const a = F + WT * i / N; sh.lineTo(a, prof(a)); }
    sh.lineTo(A, H); sh.lineTo(A, -0.3); sh.lineTo(-A, -0.3); }
    const geo = new T.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false, curveSegments: 1 }); geo.translate(0, 0, -L / 2); geo.computeVertexNormals();
    const g = new T.Group(), M = new T.Matrix4().makeBasis(U, new T.Vector3(0, 1, 0), W); g.quaternion.setFromRotationMatrix(M); g.visible = false;
    const wood = new T.MeshStandardMaterial({ color: 0xb79a72, roughness: 0.72, metalness: 0 });
    wood.onBeforeCompile = shd => { shd.vertexShader = shd.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHpP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHpP = position;');
      shd.fragmentShader = shd.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHpP;' + GL_NOISE).replace('#include <map_fragment>', `#include <map_fragment>
{ float s = vHpP.z / 1.22; float seam = smoothstep(0.0, 0.01, min(fract(s), 1.0 - fract(s)));   // Plattenstöße alle 1,22 m
  float gr = rgN(vec2(vHpP.z * 1.5, (vHpP.x + vHpP.y) * 30.0)) * 0.6 + rgN(vHpP.xz * 6.0) * 0.4;
  diffuseColor.rgb *= (0.88 + 0.16 * gr) * mix(0.55, 1.0, seam); }`); };
    const body = new T.Mesh(geo, wood); body.castShadow = body.receiveShadow = true; g.add(body);
    const steel = new T.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.25, metalness: 0.9 });
    for (const sgn of (one ? [1] : [-1, 1])) { const cp = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, L, 12), steel); cp.rotation.x = Math.PI / 2; cp.position.set(sgn * (F + WT), H, 0); g.add(cp); }   // Coping
    const base = new T.Vector3(); let y0 = null;
    const place = () => { y0 = groundAt(C.x, C.z, 1.0) + 0.03; g.position.set(C.x, y0, C.z); };
    scene.add(g);
    const loc = (x, z) => { base.set(x - C.x, 0, z - C.z); return { u: base.dot(U), w: base.dot(W) }; };
    const at = (x, z) => { if (!g.visible) return null; if (y0 === null) place(); const q = loc(x, z); if (Math.abs(q.w) > L / 2 || Math.abs(q.u) > A || (one && q.u < 0)) return null; return y0 + prof(Math.abs(q.u)); };
    const slopeAt = (x, z) => { const q = loc(x, z), au = Math.abs(q.u); if (au <= F || au >= F + WT) return null; const d = au - F, k = d / Math.sqrt(Math.max(1e-4, R * R - d * d)); return { k, s: Math.sign(q.u) }; };   // 10.12.: Steigung der Rundung (für die Brett-Neigung)
    const cope = [];   // 12.12.: Coping = Grind-Rail (nur solange die Halfpipe sichtbar ist)
    const mkCope = () => { if (cope.length) return; for (const sg of (one ? [1] : [-1, 1])) { const c0 = C.clone().addScaledVector(U, sg * (F + WT)); const a = c0.clone().addScaledVector(W, -L / 2 + 0.1), b = c0.clone().addScaledVector(W, L / 2 - 0.1); a.y = b.y = y0 + H + 0.03; const r = { a, b, name: 'Coping', hp: self }; cope.push(r); RAILS.push(r); } };
    const self = { g, U, W, F, WT, H, L, A, one, prof, loc, at, slopeAt, show(v) { if (v && y0 === null) place(); if (v) mkCope(); g.visible = v; }, get y0() { return y0; } };
    return self;
  };
  // 13.12.: Halfpipe 5 m westlich vom VW-Bus und 5 m weiter nördlich (von der geheimen Westfläche aus erreichbar); Quarterpipes 1 m niedriger:
  // an der Westwand des Südost-Gebäudes (NB6, Wand x 23,30) und an der Nordwand des Südgebäudes (NB4, Wand y −30,00), dort nur östliche Hälfte
  const HP = mkPipe({ x: -13.5, y: -14.1, ux: 0, uy: 1, F: 1.5, R: 3.0, H: 2.7, D: 1.2, L: 10 });
  const QP1 = mkPipe({ x: 19.50, y: -22.36, ux: 1, uy: 0, F: 1.0, R: 2.0, H: 1.7, D: 0.8, L: 20, one: true });
  const QP2 = mkPipe({ x: 4.61, y: -26.20, ux: 0, uy: -1, F: 1.0, R: 2.0, H: 1.7, D: 0.8, L: 11, one: true });
  const PIPES = [HP, QP1, QP2]; RG.pipes = PIPES;
  const pipeAt = (x, z) => { for (const P of PIPES) { const h = P.at(x, z); if (h !== null) return { P, h }; } return null; };
  RG.halfpipe = HP;
  function skGround(x, z, y) { let g = groundAt(x, z, y, 0.6); for (const P of PIPES) { const hh = P.at(x, z); if (hh !== null && hh <= y + 0.55) g = Math.max(g, hh); } const L = RAILS.ledge; if (x > L.x0 - 0.05 && x < L.x1 + 0.05 && z > L.z0 - 0.05 && z < L.z1 + 0.05 && y > L.top - 0.2) g = Math.max(g, L.top); return g; }
  const skXA = new T.Vector3(1, 0, 0), skQ = new T.Quaternion(), skQt = new T.Quaternion(), skN = new T.Vector3(0, 1, 0), skMx = new T.Matrix4(), skYawQ = new T.Quaternion(), skUp = new T.Vector3(0, 1, 0);
  function skNormal(x, z, y, out) {   // 10.12.: Bodennormale unter dem Brett (Halfpipe analytisch, sonst 4 Messpunkte)
    { const pa = pipeAt(x, z); if (pa) { const hs = pa.P.slopeAt(x, z); if (!hs) return out.set(0, 1, 0); return out.set(-pa.P.U.x * hs.s * hs.k, 1, -pa.P.U.z * hs.s * hs.k).normalize(); } }
    const e = 0.18, hx0 = skGround(x - e, z, y), hx1 = skGround(x + e, z, y), hz0 = skGround(x, z - e, y), hz1 = skGround(x, z + e, y);
    const gx = (hx1 - hx0) / (2 * e), gz = (hz1 - hz0) / (2 * e); if (Math.abs(gx) > 1.5 || Math.abs(gz) > 1.5) return out.set(0, 1, 0);   // Kante/Stufe: nicht kippen
    return out.set(-gx, 1, -gz).normalize();
  }
  function placeBoard(pitch, dt) {
    skB.position.copy(SK.pos);
    if (pitch === undefined || dt === undefined) { skB.rotation.set(0, SK.th, 0); skB.rotateX(-(pitch || 0)); skQ.copy(skB.quaternion); }
    else {
      skYawQ.setFromAxisAngle(skUp, SK.th);
      if (SK.hp && SK.air && SK.hpQ) { const d = SK.th - SK.hp.th0; skQt.setFromAxisAngle(skUp, d); skQ.copy(SK.hpQ).multiply(skQt); }   // 10.12.: Drehen in der Luft um die eigene Hochachse des Bretts (bleibt parallel zur Rampe)   // Halfpipe-Air: Neigung vom Absprung halten, nur drehen
      else {
        if (SK.air || SK.grind) skN.lerp(skUp, Math.min(1, 3 * dt)).normalize(); else skN.copy(skNormal(SK.pos.x, SK.pos.z, SK.pos.y, new T.Vector3()));
        const fw = new T.Vector3(0, 0, 1).applyQuaternion(skYawQ); fw.addScaledVector(skN, -fw.dot(skN)).normalize(); const sd = new T.Vector3().crossVectors(skN, fw).normalize();
        skMx.makeBasis(sd, skN, fw); skQt.setFromRotationMatrix(skMx);
        skQ.slerp(skQt, SK.air || SK.grind ? Math.min(1, 6 * dt) : Math.min(1, 18 * dt));
      }
      skB.quaternion.copy(skQ);
      { const G = SK.grind, xa = G ? (G.v === 'n' ? -0.26 : G.v === 't' ? 0.26 : 0) : (SK.manA || 0), ya = G && G.v === 'bl' ? Math.PI / 2 : G && G.v === 'br' ? -Math.PI / 2 : 0;   // 11.12.: Boardslide quer, Nosegrind/5-0 und Manual geneigt
        if (ya) { skB.quaternion.multiply(skQt.setFromAxisAngle(skUp, ya)); skB.position.y -= 0.06; }
        if (Math.abs(xa) > 1e-3) { skB.quaternion.multiply(skQt.setFromAxisAngle(skXA, xa)); skB.position.y += 0.3 * Math.abs(Math.sin(xa)); } }
    }
    skDeck.rotation.set(0, SK.flip >= 0 && SK.tr ? SK.flip * Math.PI * SK.tr.sy : 0, SK.flip >= 0 && SK.tr ? SK.flip * Math.PI * 2 * SK.tr.fz : 0); skDeck.position.y = (SK.flip >= 0 ? Math.sin(SK.flip * Math.PI) * 0.12 : 0);
  }
  skHome();
  const trickEl = document.createElement('div'); trickEl.id = 'rgTrick'; trickEl.hidden = true; document.body.appendChild(trickEl);
  const bSk = document.createElement('button'); bSk.id = 'rgSk'; bSk.hidden = true; document.body.appendChild(bSk);
  { const s = document.createElement('style'); s.textContent = '#rgTrick{position:fixed;left:50%;top:22%;transform:translateX(-50%);color:#fff;font:800 28px system-ui,sans-serif;letter-spacing:.02em;text-shadow:0 2px 10px rgba(0,0,0,.6);pointer-events:none;z-index:15;text-align:center}#rgTrick small{display:block;font-size:14px;font-weight:600;opacity:.85}' +
    '#rgSk{position:fixed;left:50%;bottom:calc(30px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:16;min-height:52px;padding:0 22px;border-radius:26px;background:#6a3fb5;border:0;color:#fff;font:700 15px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35);cursor:pointer;touch-action:manipulation}#rgSk.up{bottom:calc(92px + env(safe-area-inset-bottom))}#rgSk.on{left:auto;right:calc(20px + env(safe-area-inset-right));top:calc(60px + env(safe-area-inset-top));bottom:auto;transform:none;min-height:40px}#rgSk kbd{background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);border-radius:5px;padding:1px 6px;margin-left:8px;font:600 12px system-ui}' +
    'html.rgSkate #bRun{display:none}html.rgSkate #bJump{right:calc(36px + env(safe-area-inset-right));bottom:calc(132px + env(safe-area-inset-bottom))}#bPush{right:calc(24px + env(safe-area-inset-right));bottom:calc(28px + env(safe-area-inset-bottom));width:88px;height:88px;background:rgba(106,63,181,.45);border-color:#9b74e0;font-size:14px}#bFlip{right:calc(124px + env(safe-area-inset-right));bottom:calc(28px + env(safe-area-inset-bottom));background:rgba(255,196,46,.35);border-color:#ffc42e;font-size:13px}#bShov{right:calc(124px + env(safe-area-inset-right));bottom:calc(118px + env(safe-area-inset-bottom));background:rgba(255,196,46,.35);border-color:#ffc42e;font-size:13px}';
    document.head.appendChild(s); }
  let trickT = 0; const showTrick = (t, sub) => { trickEl.innerHTML = t + (sub ? '<small>' + sub + '</small>' : ''); trickEl.hidden = false; trickT = 2.0; };   // 12.12. 22:29: Tricknamen wieder an (2 s nach Abschluss), trotz RG_INFO_OFF
  const tb = (id, txt) => { const b = document.createElement('div'); b.className = 'tbtn'; b.id = id; b.textContent = txt; b.hidden = true; (document.getElementById('touch') || document.body).appendChild(b); return b; };
  const bPush = tb('bPush', 'Anschieben'), bFlip = tb('bFlip', 'Flip'), bShov = tb('bShov', 'Shove-it');
  let pushDown = false, tFlip = false, tShov = false;
  bPush.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); pushDown = true; }, { passive: false });
  bPush.addEventListener('touchend', e => { e.preventDefault(); pushDown = false; }, { passive: false });
  bFlip.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); tFlip = true; }, { passive: false });
  bShov.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); tShov = true; }, { passive: false });
  let mFlip = false; addEventListener('mousedown', e => { if (SK.on && e.button === 0) mFlip = true; }, true);
  // Rollgeräusch + Grind
  let rollN = null;
  function skSound(on, v, grind, grass) {
    if (!ok()) { if (rollN) rollN.g.gain.value = 0; return; }
    if (!rollN) { const s = ac.createBufferSource(); s.buffer = noise(); s.loop = true; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; const g = ac.createGain(); g.gain.value = 0;
      const s2 = ac.createBufferSource(); s2.buffer = noise(); s2.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 4; const g2 = ac.createGain(); g2.gain.value = 0;
      s.connect(lp).connect(g).connect(OUTB()); s2.connect(bp).connect(g2).connect(OUTB()); s.start(); s2.start(); rollN = { g, lp, g2 }; }
    rollN.g.gain.value = on && !grind ? Math.min(0.2, v * 0.03) * (grass ? 0.35 : 1) : 0; rollN.lp.frequency.value = grass ? 250 : 380 + v * 60;
    rollN.g2.gain.value = on && grind ? 0.1 : 0;
  }
  const sPop = () => { if (!ok()) return; burst(0.08, 0.5, 'bandpass', 900, 1.5); tone(260, 0.08, 0.06, 'triangle'); };
  const sLand = v => { if (!ok()) return; burst(0.14, 0.45 * v, 'lowpass', 400, 1); burst(0.05, 0.25 * v, 'bandpass', 1800, 1.2); };
  function skMount() {
    if (SK.on || !RG.active || RG.drive) return;
    buildWorldOct(); SK.on = true; SK.hp = null; PIPES.forEach(P => P.show(true)); if (RG.railG) RG.railG.visible = true; { const pa = pipeAt(SK.pos.x, SK.pos.z); if (pa && pa.h > SK.pos.y) SK.pos.y = pa.h; } SK.sw = false; SK.cruise = false; SK.v = 0; SK.air = false; SK.grind = null; SK.flip = SK.shov = -1; SK.cam.copy(SK.pos).addScaledVector(skFwd(SK.th), -1.75).setY(SK.pos.y + 0.95); SK.camYaw = SK.th; SK.trQ = [];
    RG.drive = skStep; hand.visible = false; hand2.visible = false; bPick.hidden = true; play('menu');
    if (RG.onTp && !RG.onTp.__sk) { const prev = RG.onTp; RG.onTp = Object.assign(v => { if (SK.on) skOff(true); prev(v); }, { __sk: true, __car: prev.__car }); }
    document.documentElement.classList.add('rgSkate');
    if (!RG.touch) keyHint('Skateboard', [['W', 'Anschieben'], ['S', 'Bremsen'], ['A / D', 'Lenken'], ['Leertaste', 'Ollie'], ['Klick / F', 'Flip in der Luft, Richtung mit WASD (8 Flips)'], ['G', 'Grinden (über der Rail)'], ['W→S / S→W schnell', 'Manual / Nose Manual'], ['E', 'Absteigen']], 7000); else toast('Skaten: ' + (RG.touch ? 'Stick vor = fahren, zurück = bremsen, <b>Ollie</b> halten = schneller, loslassen = springen, <b>Flip</b> + Stickrichtung = 8 Flips, <b>Grind</b> über der Rail, Stick vor→zurück = Manual' : '<b>W</b> anschieben, <b>S</b> bremsen, <b>A/D</b> lenken, <b>Leertaste</b> Ollie, in der Luft <b>Klick/F</b> Kickflip, <b>R</b> 360 Shove-it, <b>E</b> absteigen') + (RG.pad ? ' · Controller: RT schieben, ✕ halten = Gas, loslassen = Ollie, □ + Stick = Flip, △ über der Rail = Grind' : '') + '.', 7000);
  }
  function skOff(force) {
    if (!SK.on) return; SK.on = false; SK.hp = null; PIPES.forEach(P => P.show(false)); if (RG.railG) RG.railG.visible = false; RG.drive = null; SK.v = 0; SK.grind = null; SK.flip = SK.shov = -1; SK.air = false;
    SK.pos.y = skGround(SK.pos.x, SK.pos.z, SK.pos.y + 0.5); placeBoard(0); skSound(false); document.documentElement.classList.remove('rgSkate');
    if (force) return;
    const r = new T.Vector3(Math.cos(SK.th), 0, -Math.sin(SK.th)), test = RG.player.clone(); let spot = null;
    for (const d of [r.clone().multiplyScalar(0.6), r.clone().multiplyScalar(-0.6), skFwd(SK.th).multiplyScalar(-0.8), new T.Vector3()]) {
      const p = SK.pos.clone().add(d); test.start.set(p.x, p.y + RG.R + 0.06, p.z); test.end.set(p.x, p.y + RG.H - RG.R + 0.06, p.z);
      if (!RG.octW.capsuleIntersect(test) && !(RG.winOct && RG.winOct.capsuleIntersect(test))) { spot = p; break; } }
    spot = spot || SK.pos.clone().setY(SK.pos.y + 0.5);
    RG.player.start.set(spot.x, spot.y + RG.R + 0.05, spot.z); RG.player.end.set(spot.x, spot.y + RG.H - RG.R + 0.05, spot.z); RG.vel.set(0, 0, 0); cam.rotation.set(0, SK.th, 0);
  }
  const skCap = new (RG.player.constructor)();
  const PG = 12, PIPE_VMAX = Infinity, PIPE_LAND_H = 0.35, PIPE_PUSH_H = 0.25;   /* 13.12. 17:37: kein Limit, aber sanfter Anstieg: Wieder-Reindroppen +0,35 m Energie, Springen an der Kante +0,25 m (zusammen ca. +0,6 m pro Sprung, nach ~10 Sprüngen Gebäudehöhe); keine Reibung in der Rampe */   // 13.12. 16:54: Rampen-Physik über Energie (gleiche Schwerkraft wie in der Luft), Höchsttempo, Bonus beim Wieder-Reindroppen
  const HP_PUSH = 2.2;   // 11.12.: Schub nach oben durch Springen in der Halfpipe (m/s), max. bei voll gehaltenem Knopf
  const MULTN = ['', '', 'Double', 'Triple', 'Quadruple'];
  const multName = (n, c) => { if (c < 2) return n; const m = MULTN[c] || c + '×', deg = c * 180;   // 13.12.: echte Namen für mehrfache Tricks
    if (n === 'Pop Shove-it') return deg + ' Shove-it'; if (n === 'Frontside Pop Shove-it') return 'Frontside ' + deg + ' Shove-it';
    if (n === 'Varial Kickflip') return c === 2 ? 'Double Tre Flip' : deg + ' ' + m + ' Flip'; if (n === 'Varial Heelflip') return c === 2 ? 'Double Laser Flip' : deg + ' ' + m + ' Heelflip';
    return m + ' ' + n; };
  const trickJoin = a => { const o = []; for (const n of a) { const L = o[o.length - 1]; if (L && L.n === n) L.c++; else o.push({ n, c: 1 }); } return o.map(x => multName(x.n, x.c)).join(' + '); };
  const FLIPS = [   // 11.12.: Stickrichtung beim Flip-Knopf (0 = rechts, gegen den Uhrzeigersinn): fz = Kickflip(+1)/Heelflip(−1), sy = Pop Shove-it Richtung (180°)
    { n: 'Kickflip', fz: 1, sy: 0 }, { n: 'Varial Kickflip', fz: 1, sy: 1 }, { n: 'Pop Shove-it', fz: 0, sy: 1 }, { n: 'Inward Heelflip', fz: -1, sy: 1 },
    { n: 'Heelflip', fz: -1, sy: 0 }, { n: 'Varial Heelflip', fz: -1, sy: -1 }, { n: 'Frontside Pop Shove-it', fz: 0, sy: -1 }, { n: 'Hardflip', fz: 1, sy: -1 }];
  const flipFor = (x, y) => Math.hypot(x, y) < 0.35 ? FLIPS[0] : FLIPS[((Math.round(Math.atan2(y, x) / (Math.PI / 4)) % 8) + 8) % 8];
  function railNear() { for (const R of RAILS) { if (R.hp || (R.vis && !R.vis.visible)) continue;   /* 12.12. 22:19: Coping sperrt die Luftdrehung nicht (sonst in der Halfpipe keine Drehung) */ const ab = R.b.clone().sub(R.a), L = ab.length(), u = ab.divideScalar(L), d = SK.pos.clone().sub(R.a), t = d.dot(u); if (t > -0.5 && t < L + 0.5 && Math.hypot(d.x - u.x * t, d.z - u.z * t) < 1.2 && SK.pos.y > R.a.y - 0.3) return true; } return false; }
  function manEnd(quiet) { if (SK.man && !SK.air && !quiet && (SK.manL || 0) > 0.5) showTrick(SK.man > 0 ? 'Manual' : 'Nose Manual', Math.round(SK.manL * 10) / 10 + ' m'); SK.man = 0; SK.manL = 0; }
  function skStep(dt) {
    const k = RG.keys || {}, ip = RG.inp || {}, pi = RG.padIn, live = RG.active && !RG.frozen && !overT;
    const gp = gp_(), bv = i => gp && gp.buttons[i] ? gp.buttons[i].value : 0;
    let thr = 0, str = 0, J = false, F = false, S = false;
    if (live) {
      thr = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + (ip.y || 0) + (pi ? pi.y : 0)   /* 10.12.: Stick vor = anschieben, zurück = bremsen (Knopf „Anschieben“ entfällt) */ + bv(7) - bv(6);
      str = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + (ip.x || 0) + (pi ? pi.x : 0);
      thr = Math.max(-1, Math.min(1, thr)); str = Math.max(-1, Math.min(1, str));
      SK.stx = str; SK.sty = thr; J = !!(k.Space || ip.jump || bv(0) > 0.5);  /* 20.12.: Ollie nur ✕ (○ = Absteigen) */ F = !!(k.KeyF || mFlip || tFlip || bv(2) > 0.5); S = !!(k.KeyR || tShov); { const gq = !!(k.KeyG || bv(3) > 0.5 || SK.tGrind); if (gq && !SK.prevG) SK.gReq = SK.clk; SK.gHold = gq; SK.prevG = gq; SK.tGrind = false; }   // 11.12.: Grinden auf △ (Taste G)
    }
    if (!live) { SK.stx = 0; SK.sty = 0; }
    mFlip = tFlip = tShov = false;
    { // 11.12.: Manual – Stick schnell vor -> zurück (Manual) bzw. zurück -> vor (Nose Manual), max. 0,5 s Abstand; geht auch in der Luft (gilt ab der Landung)
      const y = SK.sty || 0, py = SK.pSty || 0; SK.pSty = y;
      if (y > 0.6 && py <= 0.6) { if (SK.clk - (SK.mB ?? -9) < 0.5 && !SK.grind) { SK.man = -1; SK.mB = -9; SK.manL = 0; } else SK.mF = SK.clk; }
      if (y < -0.6 && py >= -0.6) { if (SK.clk - (SK.mF ?? -9) < 0.5 && !SK.grind) { SK.man = 1; SK.mF = -9; SK.manL = 0; } else SK.mB = SK.clk; }
    }
    SK.clk = (SK.clk || 0) + dt;   // Spielzeit (für das Push-Fenster)
    if (J) SK.jT = Math.min(1, (SK.prevJ ? (SK.jT || 0) : 0) + dt);   // 10.12.: Sprung erst beim Loslassen, Höhe nach Haltedauer (max. 1 s = volle Höhe)
    const jRel = !J && SK.prevJ; if (jRel) { SK.jRelT = SK.clk; SK.jRelK = Math.sqrt(0.2 + 0.8 * Math.min(1, SK.jT || 0)); }
    const jP = !J && SK.prevJ && !SK.air && !SK.hpNear, jK = Math.sqrt(0.2 + 0.8 * Math.min(1, SK.jT || 0)), fP = F && !SK.prevF, sP = S && !SK.prevS; SK.prevJ = J; SK.prevF = F; SK.prevS = S; if (jP) SK.jT = 0;
    const grass = -SK.pos.z > NWALL + 0.02 && !SK.air && SK.pos.y < 0.3;
    if (SK.bail > 0) { SK.bail -= dt; thr = 0; }
    let f = skFwd(skMH());
    if (SK.grind) {   // auf Rail/Ledge rutschen
      const G = SK.grind, R = G.r, L = R.a.distanceTo(R.b);
      G.s += G.dir * SK.v * dt; SK.v *= Math.exp(-0.35 * dt);
      SK.pos.copy(R.a).lerp(R.b, G.s / L);
      if (jP) { SK.grind = null; SK.air = true; SK.vy = 4.65 * jK; SK.ad = skMH(); sPop(); }   // 12.12.: 20 % niedriger (vorher 5,2)
      else if (G.s < -0.05 || G.s > L + 0.05 || SK.v < 0.8) { SK.grind = null; SK.air = true; SK.vy = 0.8; SK.ad = skMH(); }
      if (!SK.grind && SK.trQ) SK.trQ.length = 0;
      if (!SK.grind) showTrick(G.trick, (G.s * 0 + Math.round(G.len * 10) / 10) + ' m');
      else G.len += SK.v * dt;
      if (Math.random() < 0.5) spray(SK.pos.clone().setY(SK.pos.y + 0.01), 0xffc060, 2, 1.5, 0.012);
    } else {
      if (!SK.air) {
        SK.th -= str * (Math.abs(SK.v) < 0.3 ? 3.2 : 1.9 - Math.min(0.9, Math.abs(SK.v) / 10) + 2.5 * Math.max(0, 1 - Math.abs(SK.v) / 4)) * dt;   // 11.12. 22:18: im Stand auf der Stelle drehen; fahrend: je langsamer desto enger, schnell wie früher
        f = skFwd(skMH());
        const inHP = !!pipeAt(SK.pos.x, SK.pos.z), VM = grass ? 2.4 : 99;   /* 13.12. 17:57: Schwung aus der Pipe bleibt draußen erhalten (kein 4,4-m/s-Deckel mehr, nur Wiese bremst) */   // 10.12. 23:16: Höchstgeschwindigkeit halbiert (in der Halfpipe bleibt Schwung bis 8,5)
        { if ((SK.sty || 0) > 0.25) SK.cruise = true; const cr = (grass ? 0.55 : 1) * ((J && SK.v > 0.5) ? 3.9 : 3.2), fw = SK.cruise || (J && SK.v > 0.5);   // 12.12.: einmal vor = losfahren, dann Standardtempo ohne Halten (THPS)   // 11.12. 22:42: ✕ allein fährt nicht los, macht nur etwas schneller (Ducken wie bei THPS)
          if (J && inHP && SK.slope * Math.sign(SK.v || 1) < -0.15) SK.v += Math.sign(SK.v || 1) * 1.6 * dt;   // Ducken in der Rundung bergab = Schwung holen (Pumpen)   // 11.12. 22:18: Stick vor = konstantes Reisetempo (kurz hochbeschleunigen), X gehalten = etwas schneller
          if (fw && SK.v < cr && (!inHP || Math.abs(SK.slope || 0) < 0.12)) SK.v = Math.min(cr, SK.v + 5 * dt);   // 13.12.: in der Rampe nur im flachen Teil anschieben
          else if (fw && SK.v > cr && grass) SK.v = Math.max(cr, SK.v - 2 * dt); }   // 13.12. 17:57: schneller als Reisetempo bleibt schnell (außer Wiese)
        if (thr < 0) { SK.v = Math.max(0, SK.v + thr * 10 * dt); SK.cruise = false; }   // 12.12.: zurück = bremsen bis Stillstand, nicht rückwärts   // 10.12.: bremst schneller (10 statt 5 m/s²)   // 10.12.: rückwärts (Fakie aus der Halfpipe) normal abbremsen
        SK.v *= Math.exp(-(grass ? 0.45 : (inHP || SK.v > 3.95) ? 0 : 0.12) * dt);   /* über Reisetempo kein Ausrollen */ if (SK.v > VM && !inHP) SK.v -= (SK.v - VM) * Math.min(1, 2 * dt);   // ohne Stick: ausrollen
        const gF = skGround(SK.pos.x + f.x * 0.3, SK.pos.z + f.z * 0.3, SK.pos.y), gB = skGround(SK.pos.x - f.x * 0.3, SK.pos.z - f.z * 0.3, SK.pos.y);
        SK.slope = (gF - gB) / 0.6; if (!inHP) SK.v -= 9.8 * Math.max(-0.8, Math.min(0.8, SK.slope)) * 0.85 * dt;   // 13.12.: in Rampen rechnet die Energie (unten)
        if (SK.v < 0) { SK.v = -SK.v; SK.sw = !SK.sw; f = skFwd(skMH()); SK.slope = -SK.slope; }
        SK.pE = inHP ? SK.v * SK.v / 2 + PG * SK.pos.y : undefined;   // 13.12.: Energie vor dem Schritt (Tempo + Höhe)
        if (inHP && SK.cruise && thr >= 0) { const pa0 = pipeAt(SK.pos.x, SK.pos.z); if (pa0) SK.pE = Math.max(SK.pE, PG * (pa0.P.y0 + pa0.P.H) + 2); }   // 13.12. 17:37: mit normalem Fahren kommt man bis zur Kante (wie Pumpen)   // 12.12.: rollt zurück -> fährt jetzt Switch (Kamera schwenkt hinter die Fahrtrichtung)
        if (jP && SK.bail <= 0) { manEnd(); SK.air = true; SK.vy = 4.83 * jK; SK.ad = skMH(); SK.apex = SK.pos.y; SK.done = []; sPop(); }   // 12.12.: Ollie 20 % niedriger (vorher 5,4)
        SK.hpNear = false; if (!SK.air) for (const P of PIPES) { if (!P.g.visible) continue; const qn = P.loc(SK.pos.x, SK.pos.z), an = Math.abs(qn.u); if ((!P.one || qn.u >= 0) && Math.abs(qn.w) < P.L / 2 && an > P.F + P.WT * 0.6 && an < P.F + P.WT && Math.sign(SK.v) * (f.x * P.U.x + f.z * P.U.z) * Math.sign(qn.u) > 0) { SK.hpNear = true; break; } }   // nur beim Hochfahren Richtung Kante (13.12.: alle Rampen)
        if (SK.hpNear && jRel) { SK.hpPend = SK.jRelK; SK.hpPK = SK.jRelK * SK.jRelK; }   // 10.12. 23:16: oben in der Halfpipe springen = beim Abheben höher
        if (!SK.hpNear && !SK.air) SK.hpPend = 0;
        if (!SK.air && !pipeAt(SK.pos.x, SK.pos.z)) SK.hpN = 0;   // außerhalb der Halfpipe: nächster Sprung ist wieder der erste
        if (!SK.air && Math.abs(SK.v) > 0.6) for (const HP of PIPES) { if (SK.air || !HP.g.visible || (HP.one && HP.loc(SK.pos.x, SK.pos.z).u < 0)) continue;   // 13.12.: für jede Rampe; Halfpipe: oben an der Rundung senkrecht in die Luft; 10.12.: keine automatische Drehung, auch rückwärts (Fakie)
          const q = HP.loc(SK.pos.x, SK.pos.z), au = Math.abs(q.u), sv = Math.sign(SK.v), sp = Math.abs(SK.v);
          if (Math.abs(q.w) < HP.L / 2 && au > HP.F + HP.WT * 0.9 && au < HP.F + HP.WT) {
            const Uo = HP.U.clone().multiplyScalar(Math.sign(q.u)), out = (f.x * Uo.x + f.z * Uo.z) * sv;
            if (out > 0.25) { const along = (f.x * HP.W.x + f.z * HP.W.z) * sv;
              SK.hp = { P: HP, vx: HP.W.x * along * sp, vz: HP.W.z * along * sp, sp, th0: SK.th, th1: SK.th, uo: Uo.clone(), t: 0, T: 0 };
              SK.air = true; SK.ad = skMH(); SK.vy = sp * out; SK.hpT = SK.clk; SK.spin = 0; SK.hpPush = false; SK.hpLip = SK.pos.y;   // 11.12. 23:52: Höhe kommt aus dem Tempo (schneller = höher); Sprung gibt Schub, Fall macht schneller
              if (SK.hpPend || SK.clk - (SK.jRelT || -9) < 0.2) { SK.vy = Math.sqrt(SK.vy * SK.vy + 2 * PG * PIPE_PUSH_H * (SK.hpPend || SK.jRelK || 1)); SK.hpPend = 0; SK.hpPush = true;
              }   // 12.12.: erster Sprung in der Halfpipe = Ollie-Höhe über der Kante
              if (!SK.hpN) { const lip = HP.y0 + HP.H, over = SK.hpPush ? 1.0 : 0.3;   /* 13.12. 17:37: erster Sprung mit Springen 1 m über die Kante, ohne Springen knapp drüber */ SK.vy = Math.max(SK.vy, Math.sqrt(2 * 12 * Math.max(0, lip + over - SK.pos.y))); }   // 12.12. 22:29: erster Sprung in der Halfpipe mind. 0,5 m über die Kante (mit Sprung bis Ollie-Höhe)
              SK.hpN = (SK.hpN || 0) + 1; SK.pos.y += 0.01; SK.apex = SK.pos.y; SK.done = []; SK.hpQ = skQ.clone(); } }
        }
      } else { const rs = railNear() ? 0 : str * 5.25 * dt; SK.th -= rs; SK.spin = (SK.spin || 0) + rs; f = skFwd(SK.ad ?? skMH()); }   // 12.12.: 360 in 2/3 der Zeit (vorher 7 rad/s); Flugrichtung bleibt, nur das Brett dreht   // 11.12.: über der Rail dreht der Stick nicht (er wählt den Grind); beim Flip darf man drehen   // 10.12. 23:16: in der Luft schnell drehen (540° möglich)
      // 10.12.: in der Halfpipe-Luft keine automatische Drehung mehr – nur mit dem Stick (SK.th oben)
      if (SK.hp && SK.air && !SK.hpPush && jRel && SK.vy > 0) { SK.vy = Math.sqrt(SK.vy * SK.vy + 2 * PG * PIPE_PUSH_H * SK.jRelK); SK.hpPush = true; }   /* 11.12. 23:52: Sprung geht, solange man noch steigt */   // Push: Springen im richtigen Moment an der Kante (bis 0,2 s davor/danach) = höher
      const np = SK.hp && SK.air ? SK.pos.clone().add(new T.Vector3(SK.hp.vx * dt, 0, SK.hp.vz * dt)) : SK.pos.clone().addScaledVector(f, SK.v * dt / (!SK.air && SK.pE !== undefined ? Math.sqrt(1 + Math.min(36, (SK.slope || 0) * (SK.slope || 0))) : 1));   // f = Fahrt-/Flugrichtung; 13.12.: in der Rampe Tempo entlang der Rundung
      for (const P of PIPES) { const hn = P.at(np.x, np.z); if (hn !== null && hn > SK.pos.y + 0.55) { np.x = SK.pos.x; np.z = SK.pos.z; if (Math.abs(SK.v) > 3) sLand(0.6); SK.v *= -0.2; break; } }   // Seitenwände der Halfpipe
      // Wände
      skCap.start.set(np.x, np.y + 0.43, np.z); skCap.end.set(np.x, np.y + 0.43, np.z); skCap.radius = 0.23;   // 13.12. 17:37: auf dem Brett zählt nur die Brett-Höhe (0,20…0,66 m) – z. B. unter der Absturzstange im OG-Fenster durch
      for (const oc of [RG.octW, RG.winOct]) { if (!oc) continue; const r = oc.capsuleIntersect(skCap); if (r && oc === RG.winOct && SK.air && SK.flip >= 0) {   // 12.12.: mit Flip durchs Fenster = Scheibe zerspringt, man fliegt weiter
          const c = np.clone().setY(np.y + 0.75), bx = new T.Box3(); let hitW = null;
          for (const w of wins) { if (!w.visible) continue; bx.setFromObject(w).expandByScalar(0.35); if (bx.containsPoint(c)) { hitW = w; break; } }
          if (hitW) { hitW.userData.cracked = true; hitWindow({ object: hitW, point: c, distance: 0 }, 2); continue; } }
        if (r && Math.abs(r.normal.y) < 0.6) { np.addScaledVector(r.normal, r.depth); skCap.translate(r.normal.clone().multiplyScalar(r.depth)); const into = -f.dot(r.normal); if (into > 0.3) { if (Math.abs(SK.v) > 3) sLand(0.6); SK.v *= into > 0.8 ? -0.2 : 0.5; } } }
      SK.pos.x = np.x; SK.pos.z = np.z;
      const g = skGround(SK.pos.x, SK.pos.z, SK.pos.y);
      if (!SK.air) {
        if (pipeAt(SK.pos.x, SK.pos.z)) { SK.pos.y = g;   // in der Halfpipe am Boden kleben (Rundung)
          if (SK.pE !== undefined) { const e = SK.pE - PG * g; if (e > 0.03) SK.v = Math.min(PIPE_VMAX, Math.sqrt(2 * e)); else { SK.v = 0.25; SK.sw = !SK.sw; f = skFwd(skMH()); } } }   // 13.12. 16:54: Energie bleibt erhalten – oben langsam, unten schnell; reicht sie nicht, rollt man zurück (Switch)
        else if (g < SK.pos.y - 0.3) { SK.air = true; SK.vy = Math.max(0, SK.v * SK.slope); SK.ad = skMH(); SK.apex = SK.pos.y; SK.done = []; }   // Kante/Rampe: abheben
        else SK.pos.y += (g - SK.pos.y) * Math.min(1, 25 * dt);
      }
      if (SK.air) {
        SK.vy -= 12 * dt;
        if (SK.vy > 0) { const oc = RG.octW || RG.octree, rc = oc && oc.rayIntersect(new T.Ray(new T.Vector3(SK.pos.x, SK.pos.y + 0.3, SK.pos.z), new T.Vector3(0, 1, 0))); if (rc && rc.distance < 0.4 + SK.vy * dt) SK.vy = 0; }   // 12.12.: Kopf an der Decke -> fällt zurück (vorher landete man auf dem Dach)
        SK.pos.y += SK.vy * dt; SK.apex = Math.max(SK.apex, SK.pos.y);
        if (fP || sP) { const tr = flipFor(SK.stx || 0, SK.sty || 0); if (SK.flip < 0) { SK.tr = tr; SK.flip = 0; } else (SK.trQ = SK.trQ || []).push(tr); }   // 12.12.: weitere Drücke werden direkt angehängt   // 11.12.: ein Flip-Knopf, Stickrichtung wählt einen von 8 Flips
        // Grind fangen
        if (SK.vy < 1) for (const R of RAILS) {
          if ((R.hp && !R.hp.g.visible) || (R.vis && !R.vis.visible)) continue;
          const ab = R.b.clone().sub(R.a), L = ab.length(), u = ab.clone().divideScalar(L), t = Math.max(0, Math.min(L, SK.pos.clone().sub(R.a).dot(u))), q = R.a.clone().addScaledVector(u, t);
          const uh = Math.hypot(u.x, u.z) || 1; let al = (f.x * u.x + f.z * u.z) / uh; if (R.hp && SK.hp) { const hv = SK.hp.vx * u.x + SK.hp.vz * u.z; al = Math.abs(hv) > 0.3 ? Math.sign(hv) : 1; }   // Coping aus der Halfpipe-Luft: entlang der Kante
          if (Math.hypot(q.x - SK.pos.x, q.z - SK.pos.z) < 0.55 && SK.pos.y - q.y > -0.3 && SK.pos.y - q.y < 0.6 && (Math.abs(al) > 0.5 || R.hp) && t > 0.05 && t < L - 0.05 && SK.flip < 0 && SK.shov < 0 && (SK.gHold || SK.clk - (SK.gReq ?? -9) < 0.6)) {   // nur mit △ (gehalten oder bis 0,6 s vorher gedrückt)
            const gx = SK.stx || 0, gy_ = SK.sty || 0, gv = Math.abs(gx) > 0.5 && Math.abs(gx) >= Math.abs(gy_) ? (gx < 0 ? 'bl' : 'br') : gy_ > 0.5 ? 'n' : gy_ < -0.5 ? 't' : '';   // 11.12.: vor = Nosegrind, zurück = 5-0, links/rechts = Boardslide
            const gName = { '': '50-50 Grind', n: 'Nosegrind', t: '5-0 Grind', bl: 'Boardslide', br: 'Boardslide (Fersen vorn)' }[gv]; manEnd(true);
            SK.grind = { r: R, s: t, dir: Math.sign(al || 1), len: 0, v: gv, trick: gName + (SK.done.length ? ' + ' + trickJoin(SK.done) : '') };
            SK.th = Math.atan2(-u.x * Math.sign(al || 1), -u.z * Math.sign(al || 1)); SK.sw = false; SK.hp = null; SK.v = Math.max(2.8, Math.abs(SK.v) * Math.max(0.5, Math.abs(al))); SK.air = false; SK.vy = 0; sLand(0.5); break;
          }
        }
        if (!SK.grind && SK.pos.y <= g && (SK.vy <= 0 || !SK.hp)) {   // Landung (Halfpipe: erst im Fallen)
          SK.vy0 = SK.vy;   // Fallgeschwindigkeit: wird in der Halfpipe zum Fahrtempo
          const drop = SK.apex - g; SK.pos.y = g; SK.air = false; SK.vy = 0;
          if (!SK.hp && SK.ad !== undefined) { let dd = SK.th - SK.ad; dd = Math.abs(Math.atan2(Math.sin(dd), Math.cos(dd))); SK.sw = dd > Math.PI / 2; f = skFwd(skMH());   // 12.12. 22:19: Brett landet so, wie es gerade gedreht ist; gefahren wird in Brettrichtung (Nose oder Tail vorn), Kamera schwenkt hinterher
            if (Math.abs(dd - Math.PI / 2) < 10 * Math.PI / 180) { SK.v = 0; SK.cruise = false; } }   // quer gelandet (90° ± 10°): stehen bleiben   // 12.12.: mit dem Tail vorn gelandet = Switch (Goofy), Kamera hinter der Nose
          if (SK.hp) { const H_ = SK.hp; SK.hp = null; SK._hpL = true; const bf = skFwd(SK.th), inw = -(bf.x * H_.uo.x + bf.z * H_.uo.z); SK.v = Math.min(PIPE_VMAX, Math.max(1, Math.sqrt((SK.vy0 ?? H_.sp) * (SK.vy0 ?? H_.sp) + 2 * PG * PIPE_LAND_H)));   /* 13.12. 16:54: wieder reingedroppt = 15 % schneller; je höher, desto schneller (Fallgeschwindigkeit) */ SK.sw = inw < 0; f = skFwd(skMH());   /* 12.12.: Nose zeigt nach außen -> Switch (Tail vorn), Brett bleibt wie es ist */   /* Kamera schwenkt über camYaw sichtbar herum (kein Schnitt) */   /* 10.12.: rückwärts gelandet -> das ist jetzt vorwärts (Kamera wechselt hinter das Brett) */ let d = SK.th - H_.th0; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); if (SK.flip < 0 && SK.shov < 0 && !SK.done.length && drop > 0.25) { const deg = Math.round(Math.abs(SK.spin || 0) / Math.PI) * 180; SK.done.push(deg >= 180 ? 'Air ' + deg : 'Air'); } }   // Landung: vorwärts oder rückwärts den Hang runter, je nach Brettrichtung
          const bad = SK.flip >= 0 && SK.flip < 0.82; if (bad) SK.man = 0;
          if (bad) { SK.bail = 0.9; SK.v *= 0.15; showTrick('Bail!'); sLand(1); }
          else { const t = SK.done.slice(); if (SK.flip >= 0) t.push(SK.tr.n);
            const name = t.length ? trickJoin(t) : (drop > 0.5 && !SK.man ? 'Ollie' : '');
            if (name) showTrick(name, drop > 1.5 ? Math.round(drop * 10) / 10 + ' m Drop' : ''); sLand(Math.min(1, 0.4 + drop * 0.2)); if (drop > 0.8 && RG.shake) RG.shake(Math.min(0.5, drop * 0.12)); }
          SK.flip = SK.shov = -1; if (SK.trQ) SK.trQ.length = 0;
          if (!SK._hpL && pipeAt(SK.pos.x, SK.pos.z)) { const pa_ = pipeAt(SK.pos.x, SK.pos.z), hs_ = pa_.P.slopeAt(SK.pos.x, SK.pos.z), s_ = hs_ ? Math.abs(hs_.k) : 0; if (s_ > 0.25) { SK.v = Math.min(PIPE_VMAX, Math.hypot(SK.v, Math.abs(SK.vy0 || 0) * s_ / Math.sqrt(1 + s_ * s_))); SK._hpL = true; } }   // 13.12.: von oben in die Rundung gedroppt (z. B. aus dem Fenster) = Fall wird zu Tempo, keine Verletzung
          if (drop > 2.0 && !SK._hpL) hurt(20); SK._hpL = false;
        }
      }
      if (SK.flip >= 0 && SK.air) { SK.flip += dt / 0.346; if (SK.flip >= 1) { SK.done.push(SK.tr.n); if (SK.tr.sy) SK.th += SK.tr.sy * Math.PI;   /* Shove-it: Brett ist jetzt 180° gedreht (kein Zurückspringen) */ if (SK.trQ && SK.trQ.length) { SK.tr = SK.trQ.shift(); SK.flip -= 1; } else SK.flip = -1; } }   // 12.12.: 30 % schneller (0,45 s -> 0,35 s), ohne Pause weiter
    }
    if (SK.man && !SK.air && !SK.grind) { SK.manL = (SK.manL || 0) + Math.abs(SK.v) * dt; if (Math.abs(SK.v) < 0.4) manEnd(); }
    SK.manA = (SK.manA || 0) + (((SK.man && !SK.air && !SK.grind) ? (SK.man > 0 ? 0.2 : -0.2) : 0) - (SK.manA || 0)) * Math.min(1, 14 * dt);
    if (SK.pos.y < -5) { skHome(); }
    placeBoard(0, dt);   // 10.12.: Brett liegt parallel zum Boden (Neigung + Seitenneigung), in der Halfpipe-Luft bleibt die Absprung-Neigung
    RG.player.start.set(SK.pos.x, SK.pos.y + RG.R + 0.15, SK.pos.z); RG.player.end.set(SK.pos.x, SK.pos.y + RG.H - RG.R + 0.15, SK.pos.z); RG.vel.set(0, 0, 0);
    // Verfolgerkamera
    const dY = Math.atan2(Math.sin(cam.rotation.y - lastYaw), Math.cos(cam.rotation.y - lastYaw)), dP = cam.rotation.x - lastPitch;
    offYaw = Math.max(-Math.PI, Math.min(Math.PI, offYaw + dY)); offPitch = Math.max(-0.35, Math.min(0.5, offPitch + dP)); if (Math.abs(SK.v) > 1.5) offYaw *= Math.exp(-1.5 * dt);
    // 11.12.: Kamera wie bei THPS – folgt der Fahrtrichtung weich mit Verzögerung, dreht in der Luft nicht mit (Spins sieht man von außen), in der Halfpipe-Luft bleibt sie unten und schaut hoch
    if (SK.camYaw === undefined) SK.camYaw = SK.th;
    if (!SK.air) { const mh = skMH(), dd = Math.atan2(Math.sin(mh - SK.camYaw), Math.cos(mh - SK.camYaw)); SK.camYaw += dd * (1 - Math.exp(-(Math.abs(dd) > 2 ? 3.6 : 4.5) * dt)); }   // 12.12.: hinter die Fahrtrichtung (Switch: hinter die Nose), nach der Landung zügiger Schwenk
    const yw = SK.camYaw + offYaw, back = new T.Vector3(Math.sin(yw), 0, Math.cos(yw));
    if (SK.camH === undefined) SK.camH = SK.pos.y;   // 11.12. 23:01: Höhe gedämpft wie THPS – kleine Ollies/Flips heben die Kamera kaum, in der Halfpipe-Luft steigt sie mit
    SK.camH += (SK.pos.y - SK.camH) * (1 - Math.exp(-(SK.air && !SK.hp ? 1.2 : SK.hp ? 5 : 10) * dt));
    const camY = SK.camH + (SK.air && SK.hp ? 1.4 : 1.2);
    const tgt = SK.pos.clone().setY(SK.camH + 0.2 + (SK.pos.y - SK.camH) * 0.6), want = SK.pos.clone().setY(camY - offPitch * 1.4).addScaledVector(back, SK.air && SK.hp ? 3.0 : 1.9);
    SK.cam.lerp(want, 1 - Math.exp(-6 * dt));
    const dir = SK.cam.clone().sub(tgt), L = dir.length(); dir.normalize(); const hit = RG.octW.rayIntersect(new T.Ray(tgt.clone(), dir));
    cam.position.copy(hit && hit.distance < L ? tgt.clone().addScaledVector(dir, Math.max(0.3, hit.distance - 0.2)) : SK.cam);
    cam.lookAt(tgt); lastYaw = cam.rotation.y; lastPitch = cam.rotation.x;
    skSound(true, Math.abs(SK.v), !!SK.grind, grass);
  }
  let skChk = 0, skNear = false, padSk = false;
  const skCanOff = () => { if (!SK.on || SK.air || SK.grind) return false;   // 18.12.: △ am Boden ohne Rail/Geländer in der Nähe = Absteigen, sonst Grind
    for (const R of RAILS) { if (R.hp || (R.vis && !R.vis.visible)) continue; const ab = R.b.clone().sub(R.a), L = ab.length(), u = ab.divideScalar(L), t = Math.max(0, Math.min(L, SK.pos.clone().sub(R.a).dot(u))), q = R.a.clone().addScaledVector(u, t);
      if (Math.hypot(q.x - SK.pos.x, q.z - SK.pos.z) < 1.5 && Math.abs(q.y - SK.pos.y) < 1.6) return false; }
    return true; };
  const skKey = () => { if (SK.on) { skOff(false); return true; } if (skNear) { skMount(); return true; } return false; };
  addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat && (SK.on || (skNear && bPick.hidden && bCar.hidden && !bSk.hidden))) { e.stopImmediatePropagation(); skKey(); } }, true);
  bSk.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); skKey(); });
  bSk.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); skKey(); }, { passive: false });
  bSk.addEventListener('mousedown', e => e.stopPropagation());
  function skTick(dt) {
    if ((trickT -= dt) <= 0) trickEl.hidden = true;
    if ((skChk += dt) > 0.12) {
      skChk = 0; const p = RG.player.start, feet = p.y - RG.R;
      skNear = !SK.on && !RG.drive && RG.active && !RG.frozen && !overT && Math.hypot(p.x - SK.pos.x, p.z - SK.pos.z) < 1.4 && Math.abs(feet - SK.pos.y) < 0.8 && aimSphere(SK.pos.x, SK.pos.y + 0.08, SK.pos.z, 0.45);
      bSk.hidden = !(SK.on || skNear) || (!SK.on && (!bPick.hidden || !bCar.hidden)); bSk.classList.toggle('on', SK.on);
      bSk.innerHTML = (SK.on ? 'Absteigen' : 'Skateboard fahren') + (RG.touch ? '' : '<kbd>E</kbd>');
      const tOn = SK.on && RG.touch; bPush.hidden = true; bFlip.hidden = !tOn; bShov.hidden = true; pushDown = false;
      const bj = document.getElementById('bJump'); if (bj && SK.on) bj.textContent = 'Ollie'; else if (bj && !RG.drive && bj.textContent === 'Ollie') bj.textContent = 'Springen';
    }
    if (gp_()) { const B = gp_().buttons, b = SK.on ? !!(B[1] && B[1].pressed) : !!(B[3] && B[3].pressed); if (b && !padSk && (SK.on || (skNear && bPick.hidden && bCar.hidden))) skKey(); padSk = !!b; }   // 20.12.: Controller auf dem Board: ○ = Absteigen, ✕ = Ollie, △ = nur Grind
  }
  RG.skate = { SK, mount: skMount, off: skOff, RAILS, NWALL, canOff: skCanOff };
  /* ---------- 03.12.: Fahrrad fahren (schwarzes Herrenrad an der Südfassade): treten, bremsen, lenken, Bunny Hop, Wheelie ---------- */
  const BKH = { x: 8.375, y: -5.49, lean: 0.21 };   // Abstellplatz (neue Koordinaten): Mitte zwischen den Naben, an die Fassade gelehnt
  const bkB = new T.Group(), bkP = new T.Group(), bkM = new T.Group(); bkB.add(bkP); bkP.add(bkM); scene.add(bkB);
  bkP.position.z = 0.54; bkM.position.z = -0.54;   // Drehpunkt für den Wheelie = Aufstandspunkt Hinterrad
  const BKW = [], bkCrank = new T.Group(), bkFront = new T.Group();
  {
    const frm = mat(0x111214, 0.35, 0.4), alu = mat(0x9ea3a8, 0.3, 0.9), rub = mat(0x0d0d0d, 0.85), blk = mat(0x161618, 0.5);
    const P = (u, h, w = 0) => new T.Vector3(w, h, -(u - 0.54));   // Blender-Bauplan (u vorwärts ab Hinterrad, h hoch) -> lokal (vorn = −z)
    const tube = (par, a, b, r, m) => { const d = b.clone().sub(a), o = new T.Mesh(new T.CylinderGeometry(r, r, d.length(), 10), m); o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); o.castShadow = true; par.add(o); return o; };
    const wheel = (u, par) => { const g = new T.Group(); g.position.copy(P(u, 0.355)); par.add(g);
      const t = new T.Mesh(new T.TorusGeometry(0.335, 0.02, 8, 40), rub); t.rotation.y = Math.PI / 2; t.castShadow = true; g.add(t);
      const rim = new T.Mesh(new T.TorusGeometry(0.31, 0.008, 6, 36), alu); rim.rotation.y = Math.PI / 2; g.add(rim);
      for (let k = 0; k < 8; k++) { const a = Math.PI * k / 8; tube(g, new T.Vector3(0, -0.3 * Math.sin(a), 0.3 * Math.cos(a)), new T.Vector3(0, 0.3 * Math.sin(a), -0.3 * Math.cos(a)), 0.0025, alu); }
      const hub = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.1, 10), alu); hub.rotation.z = Math.PI / 2; g.add(hub); BKW.push(g); return g; };
    wheel(0.0, bkM);
    for (const [a, b, r] of [['bb', 'st', 0.016], ['st', 'ht', 0.015], ['bb', 'hb', 0.018], ['hr', 'bb', 0.01], ['hr', 'st', 0.009]]) {
      const Q = { hr: P(0, 0.355), bb: P(0.43, 0.29), st: P(0.31, 0.86), ht: P(0.96, 0.86), hb: P(1.0, 0.72) }; for (const s of [-1, 1]) if (r <= 0.01) { tube(bkM, Q[a].clone().setX(s * 0.04), Q[b].clone().setX(s * 0.03), r, frm); } if (r > 0.01) tube(bkM, Q[a], Q[b], r, frm); }
    tube(bkM, P(0.31, 0.86), P(0.29, 0.93), 0.012, alu);
    const sad = new T.Mesh(new T.BoxGeometry(0.13, 0.05, 0.26), blk); sad.position.copy(P(0.29, 0.955)); sad.castShadow = true; bkM.add(sad);
    const nose = new T.Mesh(new T.BoxGeometry(0.06, 0.04, 0.1), blk); nose.position.copy(P(0.43, 0.95)); bkM.add(nose);
    // Lenkung: Gabel, Vorderrad, Vorbau, Lenker drehen um das Steuerrohr
    bkFront.position.copy(P(0.98, 0)); bkM.add(bkFront); const F = (u, h, w = 0) => P(u, h, w).sub(bkFront.position);
    for (const s of [-1, 1]) tube(bkFront, F(1.0, 0.72, s * 0.045), F(1.08, 0.355, s * 0.05), 0.011, frm);
    tube(bkFront, F(0.96, 0.86), F(1.0, 0.72), 0.02, frm); tube(bkFront, F(0.96, 0.86), F(0.93, 1.0), 0.012, alu); tube(bkFront, F(0.93, 1.0, -0.28), F(0.93, 1.0, 0.28), 0.011, frm);
    for (const s of [-1, 1]) tube(bkFront, F(0.93, 1.0, s * 0.22), F(0.93, 1.0, s * 0.28), 0.016, blk);
    const fw = wheel(1.08, bkFront); fw.position.copy(F(1.08, 0.355));
    // Kurbel mit Pedalen
    bkCrank.position.copy(P(0.43, 0.29)); bkM.add(bkCrank);
    const ring = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.006, 24), alu); ring.rotation.z = Math.PI / 2; ring.position.x = 0.05; bkCrank.add(ring);
    for (const s of [-1, 1]) { const arm = new T.Group(); arm.rotation.x = s > 0 ? 0 : Math.PI; bkCrank.add(arm);
      tube(arm, new T.Vector3(s * 0.07, 0, 0), new T.Vector3(s * 0.07, -0.17, 0), 0.009, alu);
      const ped = new T.Mesh(new T.BoxGeometry(0.1, 0.02, 0.07), blk); ped.position.set(s * 0.13, -0.17, 0); ped.castShadow = true; arm.add(ped); ped.userData.ped = arm; }
  }
  // Modell-Fahrrad aus dem GLB ausblenden (das eigene steht an derselben Stelle)
  { const rm = []; scene.traverse(o => { if (/^Fahrrad/.test(o.name || '')) rm.push(o); }); for (const o of rm) if (o.parent) o.parent.remove(o); }
  const BK = { on: false, pos: new T.Vector3(), th: 0, v: 0, vy: 0, air: false, apex: 0, slope: 0, pitch: 0, lean: 0, steer: 0, crank: 0, roll: 0, prevJ: false, cam: new T.Vector3(), wd: 0, tick: 0 };
  const bkHome = () => { const p = RG.b2tN(BKH.x, BKH.y, 0); BK.pos.set(p.x, groundAt(p.x, p.z, 1.5), p.z); BK.th = -Math.PI / 2; BK.v = BK.vy = 0; BK.air = false; BK.pitch = 0; BK.lean = BKH.lean; BK.steer = 0.25; bkPlace(); };
  function bkPlace() {
    bkB.position.copy(BK.pos); bkB.rotation.set(0, BK.th, 0, 'YXZ'); bkB.rotateZ(BK.lean); bkB.rotateX(Math.atan(BK.slope) * (BK.air ? 0 : 1));
    bkP.rotation.x = BK.pitch; bkFront.rotation.y = BK.steer; bkCrank.rotation.x = BK.crank;
    bkCrank.traverse(o => { if (o.userData.ped) o.rotation.x = -BK.crank - o.userData.ped.rotation.x; });   // Pedale bleiben waagerecht
    for (const w of BKW) w.rotation.x = BK.roll;
  }
  bkHome();
  const bBk = document.createElement('button'); bBk.id = 'rgBk'; bBk.hidden = true; document.body.appendChild(bBk);
  { const src = [...document.querySelectorAll('style')].find(s => s.textContent.includes('#rgSk{')); const s = document.createElement('style');
    s.textContent = (src ? src.textContent.split("html.rgSkate")[0].replace(/#rgSk/g, '#rgBk').replace(/#rgTrick[^}]*}(#rgTrick small[^}]*})?/g, '') : '') +
      '#bTret{right:calc(24px + env(safe-area-inset-right));bottom:calc(28px + env(safe-area-inset-bottom));width:88px;height:88px;background:rgba(106,63,181,.45);border-color:#9b74e0;font-size:14px}#bWhee{right:calc(124px + env(safe-area-inset-right));bottom:calc(28px + env(safe-area-inset-bottom));background:rgba(255,196,46,.35);border-color:#ffc42e;font-size:13px}#bBrems{right:calc(124px + env(safe-area-inset-right));bottom:calc(118px + env(safe-area-inset-bottom));background:rgba(220,70,60,.35);border-color:#e0584c;font-size:13px}';
    document.head.appendChild(s); }
  const bTret = tb('bTret', 'Treten'), bWhee = tb('bWhee', 'Wheelie'), bBrems = tb('bBrems', 'Bremsen');
  let tretDown = false, wheeDown = false, bremsDown = false, mWhee = false;
  for (const [b, f] of [[bTret, v => tretDown = v], [bWhee, v => wheeDown = v], [bBrems, v => bremsDown = v]]) {
    b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); f(true); }, { passive: false });
    b.addEventListener('touchend', e => { e.preventDefault(); f(false); }, { passive: false }); b.addEventListener('touchcancel', () => f(false)); }
  addEventListener('mousedown', e => { if (BK.on && e.button === 0) mWhee = true; }, true); addEventListener('mouseup', e => { if (e.button === 0) mWhee = false; }, true);
  function bkMount() {
    if (BK.on || SK.on || !RG.active || RG.drive) return;
    buildWorldOct(); BK.on = true; BK.v = 0; BK.air = false; BK.pitch = 0; BK.wd = 0; BK.lean = 0; BK.steer = 0; BK.pos.y = groundAt(BK.pos.x, BK.pos.z, BK.pos.y + 0.5);
    BK.cam.copy(BK.pos).add(new T.Vector3(0, 1.8, 3.0));   // 03.12.: von Süden auf das Rad (nicht von der Wandseite)
    offYaw = Math.atan2(Math.sin(-BK.th), Math.cos(-BK.th)); offPitch = 0; lastYaw = cam.rotation.y; lastPitch = cam.rotation.x;
    RG.drive = bkStep; hand.visible = false; if (hand2) hand2.visible = false; bPick.hidden = true; play('menu');
    if (RG.onTp && !RG.onTp.__bk) { const prev = RG.onTp; RG.onTp = Object.assign(v => { if (BK.on) bkOff(true); prev(v); }, { __bk: true, __sk: prev.__sk, __car: prev.__car }); }
    document.documentElement.classList.add('rgSkate');
    if (!RG.touch) keyHint('Fahrrad', [['W', 'Treten'], ['S', 'Bremsen'], ['A / D', 'Lenken'], ['Leertaste', 'Bunny Hop'], ['Maustaste / Q', 'Wheelie (halten)'], ['E', 'Absteigen']], 7000); else toast('Fahrrad: ' + (RG.touch ? 'Stick = lenken, <b>Treten</b>, <b>Bremsen</b>, <b>Bunny Hop</b>, <b>Wheelie</b> halten' : '<b>W</b> treten, <b>S</b> bremsen, <b>A/D</b> lenken, <b>Leertaste</b> Bunny Hop, <b>Maustaste/Q</b> halten = Wheelie, <b>E</b> absteigen') + (RG.pad ? ' · Controller: RT treten, LT bremsen, A Bunny Hop, B Wheelie' : ''), 6500);
  }
  function bkOff(force) {
    if (!BK.on) return; BK.on = false; RG.drive = null; BK.v = 0; BK.air = false; BK.pitch = 0;
    BK.pos.y = groundAt(BK.pos.x, BK.pos.z, BK.pos.y + 0.5); BK.lean = 0; BK.slope = 0; bkPlace(); skSound(false); document.documentElement.classList.remove('rgSkate');
    if (force) return;
    const r = new T.Vector3(Math.cos(BK.th), 0, -Math.sin(BK.th)), test = RG.player.clone(); let spot = null;
    for (const d of [r.clone().multiplyScalar(0.7), r.clone().multiplyScalar(-0.7), skFwd(BK.th).multiplyScalar(-1.2), new T.Vector3()]) {
      const p = BK.pos.clone().add(d); test.start.set(p.x, p.y + RG.R + 0.06, p.z); test.end.set(p.x, p.y + RG.H - RG.R + 0.06, p.z);
      if (!RG.octW.capsuleIntersect(test) && !(RG.winOct && RG.winOct.capsuleIntersect(test))) { spot = p; break; } }
    spot = spot || BK.pos.clone().setY(BK.pos.y + 0.5);
    RG.player.start.set(spot.x, spot.y + RG.R + 0.05, spot.z); RG.player.end.set(spot.x, spot.y + RG.H - RG.R + 0.05, spot.z); RG.vel.set(0, 0, 0);
    cam.rotation.set(-0.35, Math.atan2(-(BK.pos.x - spot.x), -(BK.pos.z - spot.z)), 0);   // 03.12.: Blick aufs Rad -> „Fahrrad fahren“ erscheint wieder
    { const bj = document.getElementById('bJump'); if (bj) bj.textContent = 'Springen'; } bTret.hidden = bWhee.hidden = bBrems.hidden = true; bkChk = 1; if (RG.btnArb) RG.btnArb();
    { const br = document.getElementById('bRun'); if (br) { br.hidden = false; br.style.display = ''; br.style.translate = ''; br.classList.remove('rgSupp'); } document.documentElement.classList.remove('rgSkate'); }
    BK.lean = 0.12; BK.steer = 0.3; bkPlace();   // abgestellt: leicht schräg auf dem Ständer
  }
  const bkCap = new (RG.player.constructor)();
  function bkStep(dt) {
    const k = RG.keys || {}, ip = RG.inp || {}, pi = RG.padIn, live = RG.active && !RG.frozen && !overT;
    const gp = gp_(), bv = i => gp && gp.buttons[i] ? gp.buttons[i].value : 0;
    let thr = 0, br = 0, str = 0, J = false, Wh = false;
    if (live) {
      thr = (k.KeyW || k.ArrowUp ? 1 : 0) + (RG.touch ? (tretDown ? 1 : 0) : Math.max(0, ip.y || 0)) + (pi ? Math.max(0, pi.y) : 0) + bv(7);
      br = (k.KeyS || k.ArrowDown ? 1 : 0) + (RG.touch ? (bremsDown ? 1 : 0) : Math.max(0, -(ip.y || 0))) + (pi ? Math.max(0, -pi.y) : 0) + bv(6);
      str = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + (ip.x || 0) + (pi ? pi.x : 0);
      thr = Math.min(1, thr); br = Math.min(1, br); str = Math.max(-1, Math.min(1, str));
      J = !!(k.Space || ip.jump || bv(0) > 0.5); Wh = !!(k.KeyQ || mWhee || wheeDown || bv(1) > 0.5);
    }
    const jP = J && !BK.prevJ; BK.prevJ = J;
    const grass = -BK.pos.z > NWALL + 0.02 && !BK.air && BK.pos.y < 0.3, VM = grass ? 4.5 : 9.5;
    if (!BK.air) {
      const turn = str * (2.2 - Math.min(1.4, Math.abs(BK.v) / 6)) * dt * Math.min(1, Math.abs(BK.v) / 1.2 + 0.15) * (BK.v < 0 ? -1 : 1);
      BK.th -= turn * (BK.pitch > 0.2 ? 0.5 : 1);
      if (thr > 0 && BK.v < VM) BK.v += thr * (grass ? 2.0 : 3.0) * (1 - BK.v / (VM + 2)) * dt;
      if (br > 0) BK.v = BK.v > 0 ? Math.max(0, BK.v - br * 7 * dt) : Math.max(-1.2, BK.v - br * 1.0 * dt);
      BK.v *= Math.exp(-(grass ? 0.35 : 0.06) * dt); if (BK.v > VM) BK.v -= (BK.v - VM) * Math.min(1, 2 * dt);
      const f0 = skFwd(BK.th), gF = groundAt(BK.pos.x + f0.x * 0.5, BK.pos.z + f0.z * 0.5, BK.pos.y + 0.4), gB = groundAt(BK.pos.x - f0.x * 0.5, BK.pos.z - f0.z * 0.5, BK.pos.y + 0.4);
      BK.slope = Math.max(-0.8, Math.min(0.8, (gF - gB) / 1.0)); BK.v -= 9.8 * BK.slope * 0.8 * dt;
      if (jP) { BK.air = true; BK.vy = 4.1 + Math.min(0.8, Math.abs(BK.v) * 0.06); BK.apex = BK.pos.y; BK.hop = true; sPop(); }
    } else BK.th -= str * 0.9 * dt;
    // Wheelie: Vorderrad hoch, solange gehalten und genug Tempo; beim Bunny Hop kurz mit Vorderrad zuerst
    const wT = BK.air ? (BK.vy > 0 ? 0.28 : 0.05) : (Wh && BK.v > 1.2 ? 0.45 : 0);
    BK.pitch += (wT - BK.pitch) * Math.min(1, (wT > BK.pitch ? 3.2 : 4.5) * dt);
    if (!BK.air && BK.pitch > 0.3) { BK.wd += Math.abs(BK.v) * dt; BK.v -= 0.25 * dt; }
    else if (BK.wd > 0 && (!Wh || BK.air || BK.v <= 1.2)) { if (BK.wd > 2) showTrick('Wheelie', Math.round(BK.wd * 10) / 10 + ' m'); BK.wd = 0; }
    const f = skFwd(BK.th), np = BK.pos.clone().addScaledVector(f, BK.v * dt);
    bkCap.start.set(np.x, np.y + 0.5, np.z); bkCap.end.set(np.x, np.y + 1.1, np.z); bkCap.radius = 0.3;
    for (const oc of [RG.octW, RG.winOct]) { if (!oc) continue; const r = oc.capsuleIntersect(bkCap); if (r && Math.abs(r.normal.y) < 0.6) { np.addScaledVector(r.normal, r.depth); bkCap.translate(r.normal.clone().multiplyScalar(r.depth)); const into = -f.dot(r.normal); if (into > 0.3) { if (Math.abs(BK.v) > 3) sLand(0.7); BK.v *= into > 0.8 ? -0.15 : 0.5; } } }
    BK.pos.x = np.x; BK.pos.z = np.z;
    const g = groundAt(BK.pos.x, BK.pos.z, BK.pos.y + 0.4);
    if (!BK.air) { if (g < BK.pos.y - 0.3) { BK.air = true; BK.vy = Math.max(0, BK.v * BK.slope); BK.apex = BK.pos.y; BK.hop = false; } else BK.pos.y += (g - BK.pos.y) * Math.min(1, 25 * dt); }
    if (BK.air) { BK.vy -= 12 * dt; BK.pos.y += BK.vy * dt; BK.apex = Math.max(BK.apex, BK.pos.y);
      if (BK.pos.y <= g) { const drop = BK.apex - g; BK.pos.y = g; BK.air = false; BK.vy = 0; sLand(Math.min(1, 0.4 + drop * 0.2));
        if (BK.hop && drop > 0.35) showTrick('Bunny Hop', drop > 1.2 ? Math.round(drop * 10) / 10 + ' m' : ''); else if (drop > 1.5) showTrick('Drop', Math.round(drop * 10) / 10 + ' m');
        if (drop > 0.8 && RG.shake) RG.shake(Math.min(0.5, drop * 0.12)); if (drop > 2.2) hurt(20); BK.hop = false; } }
    if (BK.pos.y < -5) { bkOff(true); bkHome(); return; }
    // Optik: Lenkeinschlag, Schräglage in Kurven, Räder + Kurbel (Freilauf: Kurbel steht beim Rollen)
    BK.steer += (str * 0.45 * (1 - Math.min(0.7, Math.abs(BK.v) / 12)) - BK.steer) * Math.min(1, 10 * dt);
    BK.lean += ((BK.air ? 0 : -str * Math.min(1, Math.abs(BK.v) / 5) * 0.38) - BK.lean) * Math.min(1, 5 * dt);
    BK.roll -= BK.v / 0.355 * dt; if (thr > 0 && !BK.air) BK.crank -= Math.max(2.2, BK.v / 0.355 / 2.4) * dt;
    if (!(thr > 0) && Math.abs(BK.v) > 0.8 && (BK.tick -= dt * BK.v) < 0) { BK.tick = 0.35; if (ok()) tone(3200, 0.006, 0.006, 'square'); }   // Freilauf-Klicken
    bkPlace();
    RG.player.start.set(BK.pos.x, BK.pos.y + RG.R + 0.15, BK.pos.z); RG.player.end.set(BK.pos.x, BK.pos.y + RG.H - RG.R + 0.15, BK.pos.z); RG.vel.set(0, 0, 0);
    const dY = Math.atan2(Math.sin(cam.rotation.y - lastYaw), Math.cos(cam.rotation.y - lastYaw)), dP = cam.rotation.x - lastPitch;
    offYaw = Math.max(-Math.PI, Math.min(Math.PI, offYaw + dY)); offPitch = Math.max(-0.35, Math.min(0.5, offPitch + dP)); if (Math.abs(BK.v) > 1.5) offYaw *= Math.exp(-1.5 * dt);
    const yw = BK.th + offYaw, back = new T.Vector3(Math.sin(yw), 0, Math.cos(yw));
    const tgt = BK.pos.clone().setY(BK.pos.y + 0.7), want = BK.pos.clone().setY(BK.pos.y + 1.85 - offPitch * 1.6).addScaledVector(back, 3.1);   // 03.12.: etwas weiter weg
    BK.cam.lerp(want, 1 - Math.exp(-7 * dt));
    const dir = BK.cam.clone().sub(tgt), L = dir.length(); dir.normalize(); const hit = RG.octW.rayIntersect(new T.Ray(tgt.clone(), dir));
    cam.position.copy(hit && hit.distance < L ? tgt.clone().addScaledVector(dir, Math.max(0.3, hit.distance - 0.2)) : BK.cam);
    cam.lookAt(tgt); lastYaw = cam.rotation.y; lastPitch = cam.rotation.x;
    skSound(true, Math.abs(BK.v) * 0.55, false, grass);
  }
  let bkChk = 0, bkNear = false, padBk = false;
  const bkKey = () => { if (BK.on) { bkOff(false); return true; } if (bkNear) { bkMount(); return true; } return false; };
  addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat && (BK.on || (bkNear && bPick.hidden && bCar.hidden && bSk.hidden && !bBk.hidden))) { e.stopImmediatePropagation(); bkKey(); } }, true);
  bBk.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); bkKey(); });
  bBk.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); bkKey(); }, { passive: false });
  bBk.addEventListener('mousedown', e => e.stopPropagation());
  function bkTick(dt) {
    if (!RG.drive && document.documentElement.classList.contains('rgSkate')) document.documentElement.classList.remove('rgSkate');   // Sicherheitsnetz: Rennen-Knopf nach Rad/Board wieder da
    if ((bkChk += dt) > 0.12) {
      bkChk = 0; const p = RG.player.start, feet = p.y - RG.R;
      bkNear = !BK.on && !SK.on && !RG.drive && RG.active && !RG.frozen && !overT && Math.hypot(p.x - BK.pos.x, p.z - BK.pos.z) < 1.8 && Math.abs(feet - BK.pos.y) < 0.9 && aimSphere(BK.pos.x, BK.pos.y + 0.6, BK.pos.z, 0.75);
      bBk.hidden = !(BK.on || bkNear) || (!BK.on && (!bPick.hidden || !bCar.hidden || !bSk.hidden)); bBk.classList.toggle('on', BK.on);
      bBk.innerHTML = (BK.on ? 'Absteigen' : 'Fahrrad fahren') + (RG.touch ? '' : '<kbd>E</kbd>');
      const tOn = BK.on && RG.touch; bTret.hidden = bWhee.hidden = bBrems.hidden = !tOn; if (!tOn) tretDown = wheeDown = bremsDown = false;
      const bj = document.getElementById('bJump'); if (bj && BK.on) bj.textContent = 'Bunny Hop'; else if (bj && !RG.drive && bj.textContent === 'Bunny Hop') bj.textContent = 'Springen';
    }
    if (gp_()) { const b = gp_().buttons[3] && gp_().buttons[3].pressed; if (b && !padBk && (BK.on || (bkNear && bPick.hidden && bCar.hidden && bSk.hidden))) bkKey(); padBk = !!b; }
  }
  RG.bike = { BK, mount: bkMount, off: bkOff, home: bkHome };
  /* ---------- Realismus 29.11.: Himmel, Bäume, Zaun, Fußleisten, Steckdosen, Heizkörper, AO + Glühen, Schritte + Raumhall ---------- */
  // Himmel als Kuppel (Verlauf + Wolken), weiter Boden bis zum Horizont
  const skyMat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { uH: { value: new T.Color() }, uZ: { value: new T.Color() }, uC: { value: 0.3 }, uD: { value: 1 }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: 'uniform vec3 uH; uniform vec3 uZ; uniform float uC; uniform float uD; uniform float uT; varying vec3 vP;' + GL_NOISE + `
void main(){ vec3 d = normalize(vP); float e = max(d.y, 0.0);
  vec3 c = mix(uH, uZ, pow(e, 0.55));
  vec2 q = d.xz / (d.y + 0.12) * 1.6 + vec2(uT * 0.004, uT * 0.0015);
  float n = rgN(q) * 0.55 + rgN(q * 2.3) * 0.28 + rgN(q * 5.1) * 0.17;
  float cov = smoothstep(1.0 - uC * 0.95, 1.05 - uC * 0.6, n) * smoothstep(0.0, 0.18, d.y);
  vec3 cloudC = mix(uH * 0.55, vec3(1.0), uD * 0.85) * (0.75 + 0.25 * n);
  c = mix(c, cloudC, cov * 0.9);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}` });
  const sky = new T.Mesh(new T.SphereGeometry(250, 32, 16), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; sky.userData.noAO = true; scene.add(sky);
  const farG = new T.Mesh(new T.RingGeometry(30, 280, 48, 1), new T.MeshStandardMaterial({ color: 0x46563a, roughness: 1 })); farG.rotation.x = -Math.PI / 2; farG.position.y = -0.04; farG.receiveShadow = true; scene.add(farG);
  const zen = new T.Color();
  function skyTick(dt) {
    const bg = scene.background && scene.background.isColor ? scene.background : new T.Color(0xbfc9d1), w = RG.wxNow || { cloud: 0.3, day: 1 };
    skyMat.uniforms.uH.value.copy(bg); zen.copy(bg).offsetHSL(0.03, 0.12, -0.12); zen.lerp(new T.Color(0x3d6fb0), 0.35 * w.day * (1 - w.cloud)); skyMat.uniforms.uZ.value.copy(zen);
    skyMat.uniforms.uC.value = Math.max(0.15, w.cloud); skyMat.uniforms.uD.value = w.day; skyMat.uniforms.uT.value += dt;
    sky.position.copy(cam.position);
    farG.material.color.setRGB(0.28, 0.34, 0.22).multiplyScalar(0.35 + 0.65 * w.day);
  }
  // (Bäume + Zaun am 29.11. wieder entfernt)
  // Steckdosen, Lichtschalter, Heizkörper (Positionen per Strahl an die echten Wände)
  {
    const white = mat(0xf2f1ec, 0.4), dkS = mat(0x3a3a3a, 0.6), rad = mat(0xf4f4f2, 0.35, 0.1);
    const onWall = (o, d, h) => { const r = (RG.octW || RG.octree).rayIntersect(new T.Ray(o, d)); if (!r || r.distance > 9) return null; const n = r.triangle.getNormal(new T.Vector3()); if (n.dot(d) > 0) n.negate(); if (Math.abs(n.y) > 0.3) return null; return { p: r.position.clone(), n }; };
    const put = (obj, hit, off) => { obj.position.copy(hit.p).addScaledVector(hit.n, off); obj.lookAt(hit.p.clone().addScaledVector(hit.n, 5)); scene.add(obj); };
    const socket = n2 => { const g = new T.Group(); for (let i = 0; i < n2; i++) { const f = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 0.012), white); f.position.x = (i - (n2 - 1) / 2) * 0.081; g.add(f); const c = new T.Mesh(new T.CylinderGeometry(0.024, 0.024, 0.006, 16), white); c.rotation.x = Math.PI / 2; c.position.set(f.position.x, 0, 0.008); g.add(c);
      for (const s of [-1, 1]) { const h = new T.Mesh(new T.CylinderGeometry(0.003, 0.003, 0.004, 6), dkS); h.rotation.x = Math.PI / 2; h.position.set(f.position.x + s * 0.0095, 0, 0.011); g.add(h); } } return g; };
    const swtch = () => { const g = new T.Group(), f = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 0.012), white), w = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 0.008), white); w.position.z = 0.009; w.rotation.x = 0.06; g.add(f, w); return g; };
    // (Steckdosen am 29.11. entfernt – Positionen kommen später)
  }
  // (Heizkörper + Lichtschalter am 29.11. wieder entfernt)
  // Nachbearbeitung (Desktop): Umgebungsverdeckung (GTAO) + leichtes Glühen heller Lichtquellen
  let fx = null;
  let fxLoading = false; const loadFx = () => { if (fxLoading) return; fxLoading = true; Promise.all(['EffectComposer', 'RenderPass', 'GTAOPass', 'UnrealBloomPass', 'OutputPass', 'ShaderPass', 'SSRPass'].map(n => import('three/addons/postprocessing/' + n + '.js'))).then(([E, Rp, G, B, O, SP, SR]) => {
    const R = RG.renderer, w = innerWidth, h = innerHeight, comp = new E.EffectComposer(R); comp.setPixelRatio(Math.min(1.5, R.getPixelRatio())); comp.setSize(w, h);
    const rp = new Rp.RenderPass(scene, cam), ao = new G.GTAOPass(scene, cam, w, h), bl = new B.UnrealBloomPass(new T.Vector2(w, h), 0.45, 0.4, 1.9), op = new O.OutputPass();
    ao.blendIntensity = 0.85; ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1, scale: 1 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    const wetSel = []; scene.traverse(o => { if (o.isMesh && o.material && (RG.RG_MAP ? o.userData.puddle : /^Asphalt/.test(o.material.name || ''))) wetSel.push(o); });   // Vorschau: nur die Pfützen spiegeln glatt
    const ssr = new SR.SSRPass({ renderer: R, scene, camera: cam, width: w, height: h, groundReflector: null, selects: wetSel }); ssr.maxDistance = RG.RG_MAP ? 40 : 10; ssr.thickness = 0.03; ssr.opacity = RG.RG_MAP ? 0.95 : 0.55; ssr.blur = !RG.RG_MAP; ssr.bouncing = false; ssr.infiniteThick = false; ssr.enabled = false;
    const rb = new SP.ShaderPass({ uniforms: { tDiffuse: { value: null }, uS: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform sampler2D tDiffuse; uniform float uS; varying vec2 vUv; void main(){ vec2 d = vUv - 0.5; float k = smoothstep(0.15, 0.7, length(d)) * uS; vec4 c = vec4(0.0); for (int i = 0; i < 8; i++) c += texture2D(tDiffuse, vUv - d * k * float(i) / 7.0); gl_FragColor = c / 8.0; }' }); rb.enabled = false;
    // 03.12.: Kamera-Effekte (HD): Tiefenunschärfe mit Autofokus (Tiefe aus der AO-Vorstufe), danach Farblook + leichte Farbsäume am Bildrand
    const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';
    const dof = new SP.ShaderPass({ uniforms: { tDiffuse: { value: null }, tDepth: { value: ao.depthTexture }, uNear: { value: cam.near }, uFar: { value: cam.far }, uFocus: { value: 5 }, uK: { value: 7.2 }, uRes: { value: new T.Vector2(w, h) } }, vertexShader: VS,
      fragmentShader: `uniform sampler2D tDiffuse; uniform sampler2D tDepth; uniform float uNear; uniform float uFar; uniform float uFocus; uniform float uK; uniform vec2 uRes; varying vec2 vUv;
#include <packing>
float vz(vec2 q){ return -perspectiveDepthToViewZ(texture2D(tDepth, q).x, uNear, uFar); }
float coc(float d){ float c = uK * (1.0 / uFocus - 1.0 / d); c = c > 0.0 ? c : -c * 0.5 * smoothstep(0.9, 1.4, d); return clamp(c, 0.0, 7.0) * uRes.y / 1080.0; }
void main(){ vec4 c0 = texture2D(tDiffuse, vUv); float r0 = coc(vz(vUv)); if (r0 < 0.45) { gl_FragColor = c0; return; }
  vec3 acc = c0.rgb; float ws = 1.0;
  for (int i = 0; i < 16; i++) { float fi = float(i) + 0.5, r = sqrt(fi / 16.0) * r0, a = fi * 2.39996; vec2 q = vUv + vec2(cos(a), sin(a)) * r / uRes;
    float w = clamp(coc(vz(q)) - r * 0.5 + 0.5, 0.0, 1.0); acc += texture2D(tDiffuse, q).rgb * w; ws += w; }
  gl_FragColor = vec4(acc / ws, c0.a); }` });
    const grade = new SP.ShaderPass({ uniforms: { tDiffuse: { value: null }, uCA: { value: 1 } }, vertexShader: VS,
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uCA; varying vec2 vUv;
void main(){ vec2 d = vUv - 0.5; vec2 ca = d * dot(d, d) * uCA * 0.010;
  vec3 c = vec3(texture2D(tDiffuse, vUv - ca).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + ca).b);
  float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, 1.08); c = clamp(c, 0.0, 1.0); c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);
  c *= mix(vec3(0.985, 1.0, 1.025), vec3(1.025, 1.0, 0.975), smoothstep(0.25, 0.8, l)); gl_FragColor = vec4(c, 1.0); }` });
    comp.addPass(rp); comp.addPass(ssr); comp.addPass(ao); comp.addPass(bl); comp.addPass(dof); comp.addPass(rb); comp.addPass(op); comp.addPass(grade);
    setInterval(() => { const on = !RG.RG_MAP && WET.value > 0.25; if (ssr.enabled !== on) { ssr.enabled = on; rp.enabled = !on; } }, 500);
    { const ov = ao.overrideVisibility.bind(ao); ao.overrideVisibility = () => { ov(); scene.traverse(o => { if (o.userData.noAO || (o.material && o.material.transparent && !o.material.depthWrite)) o.visible = false; }); }; }   // Lichtstrahlen, Himmel, Glas nicht in die Verdeckung
    scene.traverse(o => { if (o.isMesh && o.material && o.material.isMeshBasicMaterial && o.material.color && o.material.color.getHex() === 0xfff6e8) { o.material = o.material.clone(); o.material.color.multiplyScalar(3.2); } });   // Deckenleuchten: HDR-hell -> glühen
    const orig = R.render.bind(R); let inside = false, frames = 0, t0 = performance.now();
    fx = { comp, ao, bl, rb, ssr, dof, grade, on: HD };
    R.render = (s, c) => {
      if (inside || !fx.on || s !== scene || c !== cam) return orig(s, c);
      inside = true; try { rp.camera = c; ao.camera = c; ssr.camera = c; const cf = RG.camFx; dof.enabled = !!(cf && cf.on && ao.enabled); grade.enabled = !!(cf && cf.on); if (dof.enabled) { dof.uniforms.uFocus.value = cf.focus; dof.uniforms.uNear.value = c.near; dof.uniforms.uFar.value = c.far; dof.uniforms.uRes.value.set(comp.renderTarget1.width, comp.renderTarget1.height); } comp.render(); } finally { inside = false; }
    };
    addEventListener('resize', () => comp.setSize(innerWidth, innerHeight));
    RG.fx = fx;
  }).catch(e => console.warn('fx', e)); };
  if (!RG.touch || HD) loadFx();   // Handy: Effekte nur laden, wenn HD an ist
  // Schritte je Boden + Raumhall
  let stepAcc = 0;
  const surfaceAt = () => {
    const p = RG.player.start, x = p.x, y = -p.z, h = p.y - RG.R;
    const inB = x > BLD.x0 && x < BLD.x1 && p.z > BLD.z0 && p.z < BLD.z1;
    if (h > 7) return 'roof';
    if (!inB) return y > NWALL + 0.02 ? 'grass' : 'cobble';
    if (h > 3.9 && x < -1) return 'concrete';
    if ((x > 2.75 && x < 3.7 && y > 3.46 && y < 5.6) || (x > 1.63 && x < 3.7 && y > 3.62 && h > 3.9)) return 'tile';
    if (x > -0.8 && x < 3.88 && y < 0.4) return 'stairs';
    return 'wood';
  };
  function footstep(kind, v) {
    if (!ok()) return; const r = 0.85 + Math.random() * 0.3;
    if (kind === 'wood') { burst(0.09, 0.16 * v, 'lowpass', 340 * r, 1.4); burst(0.03, 0.05 * v, 'bandpass', 2200 * r, 2); }
    else if (kind === 'concrete' || kind === 'stairs') { burst(0.07, 0.13 * v, 'lowpass', 700 * r, 1); burst(0.025, 0.08 * v, 'bandpass', 3200 * r, 1.5); }
    else if (kind === 'tile') { burst(0.05, 0.1 * v, 'lowpass', 900 * r, 1); burst(0.02, 0.1 * v, 'bandpass', 4200 * r, 2); }
    else if (kind === 'cobble') { burst(0.1, 0.12 * v, 'bandpass', 2400 * r, 0.7); burst(0.06, 0.1 * v, 'lowpass', 500 * r, 1); }
    else if (kind === 'grass') { burst(0.16, 0.07 * v, 'highpass', 2500 * r, 0.6); burst(0.08, 0.05 * v, 'lowpass', 250, 1); }
    else if (kind === 'roof') { burst(0.12, 0.12 * v, 'bandpass', 1600 * r, 0.6); burst(0.06, 0.08 * v, 'lowpass', 300, 1); }
  }
  function stepTick(dt) {
    if (!RG.active || RG.drive || RG.frozen || !RG.onFloor || !RG.vel) { stepAcc = Math.min(stepAcc, 0.4); return; }
    const sp = Math.hypot(RG.vel.x, RG.vel.z); if (sp < 0.8) { stepAcc = 0.5; return; }
    stepAcc += sp * dt; const stride = (0.7 + sp * 0.09) * (sp < 3 ? 0.5 : 1);   // 23.12.: beim Gehen doppelt so viele Schritte
    if (stepAcc > stride) { stepAcc = 0; footstep(surfaceAt(), Math.min(1.3, 0.55 + sp * 0.1)); }
  }
  const REV = { 'EG-M1': [1.9, 0.33], 'OG-M1': [1.9, 0.33], 'EG-M2': [1.1, 0.2], 'OG-L': [2.6, 0.38], 'EG-L1': RG.RG_MAP ? [2.3, 0.34] : [0.3, 0.07], 'EG-L1b': RG.RG_MAP ? [2.3, 0.34] : [0.3, 0.07], 'EG-R3': [0.25, 0.06], 'OG-R4': [0.3, 0.07],
    'EG-L2': RG.RG_MAP ? [2.3, 0.34] : [0.3, 0.06], 'EG-R1': RG.RG_MAP ? [0.55, 0.11] : [0.35, 0.07], 'EG-R2': [0.35, 0.07], 'OG-R3': [0.35, 0.07], out: [0.5, RG.RG_MAP ? 0 : 0.05] };   // 03.12.: draußen kein Hall
  const irCache = {}; const makeIR = sec => { if (irCache[sec]) return irCache[sec]; const n = Math.max(1, Math.round(ac.sampleRate * sec)), b = ac.createBuffer(2, n, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < ac.sampleRate * 0.004 ? i / (ac.sampleRate * 0.004) : 1); } return irCache[sec] = b; };
  let revKey = '', revT = 0;
  function revTick(dt) {
    if (!bus.conv || (revT += dt) < 0.3) return; revT = 0;
    const p = cam.position, x = p.x, y = -p.z, fl = p.y > 3.9 ? 'OG' : 'EG', inB = x > BLD.x0 && x < BLD.x1 && p.z > BLD.z0 && p.z < BLD.z1;
    const r = inB ? RG.DATA.rooms.find(r => r.fl === fl && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) : null;
    const key = !inB ? 'out' : r ? (r.id in REV ? r.id : 'room') : 'room', cfg = REV[key] || [0.7, 0.13];
    if (key === revKey) return; revKey = key; const t = ac.currentTime;
    bus.wet.gain.cancelScheduledValues(t); bus.wet.gain.setTargetAtTime(0, t, 0.03);
    setTimeout(() => { if (revKey !== key) return; bus.conv.buffer = makeIR(cfg[0]); bus.wet.gain.setTargetAtTime(cfg[1], ac.currentTime, 0.08); }, 120);
  }
  function realTick(dt) { skyTick(dt); stepTick(dt); revTick(dt); real2Tick(dt); }
  /* ---------- 29.11. (2): Augenanpassung, Raum-Spiegelungen, Gebrauchsspuren, Kamera-Wippen, Filmkorn/Vignette ---------- */
  // Belichtung passt sich wie das Auge an (drinnen/draußen, Tag/Nacht); Tone Mapping ACES bleibt, etwas weicher belichtet
  const R0 = RG.renderer; let expo = 0.9;
  function exposureTick(dt) {
    const p = cam.position, inB = p.x > BLD.x0 && p.x < BLD.x1 && p.z > BLD.z0 && p.z < BLD.z1, w = RG.wxNow || { day: 1, cloud: 0.3 };
    const tgt = inB ? (0.82 + 0.3 * (1 - w.day)) : (0.95 + 0.12 * w.cloud + 0.4 * (1 - w.day));
    const k = tgt > expo ? 0.55 : 1.4;   // ins Dunkle: langsam öffnen (~2 s), ins Helle: schneller schließen
    expo += (tgt - expo) * (1 - Math.exp(-k * dt)); R0.toneMappingExposure = expo;
  }
  // Spiegelungen: beim Raumwechsel wird der aktuelle Raum einmal als Umgebung aufgenommen (Boden, Glas, Lack spiegeln den echten Raum)
  let probeKey = '', probeT = 0, probeEnv = null, roomEnvTex = null;
  const cubeRT = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType }), cubeCam = new T.CubeCamera(0.1, 60, cubeRT), pmrem = new T.PMREMGenerator(R0);
  function probeTick(dt) {
    if ((probeT += dt) < 0.4 || !envOk) return; probeT = 0;
    if (!roomEnvTex) roomEnvTex = scene.environment;
    const p = cam.position, x = p.x, y = -p.z, fl = p.y > 3.9 ? 'OG' : 'EG', inB = x > BLD.x0 && x < BLD.x1 && p.z > BLD.z0 && p.z < BLD.z1;
    const r = inB ? RG.DATA.rooms.find(r => r.fl === fl && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) : null;
    const key = !inB ? 'out' : r ? r.id : fl, wk = Math.round(((RG.wxNow && RG.wxNow.day) || 1) * 4);
    if (key + wk === probeKey) return; probeKey = key + wk;
    const c = r ? (RG.b2tN || RG.b2t)((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, r.z + 1.4) : !inB ? new T.Vector3(p.x, 30, p.z) : p.clone();   // 03.12.: draußen von hoch oben aufnehmen (Himmel) – vorher fest an der Stelle, wo man rausging -> Fenster spiegelten sich mitwandernd in Pflaster und Autos
    const hid = []; scene.traverse(o => { if (o.visible && (o === sky || o.isPoints || o.isLineSegments || o === hand || o === hand2 || o === xbHold)) { hid.push(o); o.visible = false; } });
    if (!inB) hid.forEach(o => { if (o === sky) o.visible = true; });
    const env0 = scene.environment; scene.environment = roomEnvTex; cubeCam.position.copy(c);
    const fxOn = RG.fx && RG.fx.on; if (RG.fx) RG.fx.on = false;
    try { cubeCam.update(R0, scene); } finally { if (RG.fx) RG.fx.on = fxOn; }
    hid.forEach(o => o.visible = true);
    if (probeEnv) probeEnv.dispose(); probeEnv = pmrem.fromCubemap(cubeRT.texture); scene.environment = probeEnv.texture;
  }
  // Glas: dünner, spiegelt stärker im flachen Winkel (Fresnel kommt aus dem Material)
  each(/^Glas( innen)?$/, m => { m.transparent = true; m.opacity = Math.min(m.opacity, 0.22); m.depthWrite = false; m.envMapIntensity = 1.6; m.roughness = 0.02; m.metalness = 0.0; });
  // Kamera: leichtes Kopfwippen beim Gehen (nur beim Zeichnen versetzt)
  let bobPh = 0, bobK = 0; const bobV = new T.Vector3();
  function bobTick(dt) {
    const sp = RG.vel ? Math.hypot(RG.vel.x, RG.vel.z) : 0, on = RG.active && !RG.drive && RG.onFloor && sp > 0.6 && !(typeof view !== 'undefined' && view > 0);
    bobK += ((on ? Math.min(1, sp / 3) : 0) - bobK) * Math.min(1, dt * 6); bobPh += dt * (4.2 + sp * 1.25);
  }
  { const orig = R0.render.bind(R0);
    R0.render = (s, c) => {
      const tr = typeof trauma !== 'undefined' ? trauma * trauma : 0;
      if (s !== scene || c !== cam || ((bobK < 0.01 || RG.drive) && tr < 0.001)) return orig(s, c);
      const run = RG.vel ? Math.hypot(RG.vel.x, RG.vel.z) > 4.5 : false, a = run ? 1.5 : 1, bk = RG.drive ? 0 : bobK, tt = performance.now() / 1000;
      bobV.set(Math.sin(bobPh) * 0.012 * a, Math.abs(Math.sin(bobPh)) * 0.022 * a - 0.011 * a, 0).multiplyScalar(bk);
      bobV.x += (Math.sin(tt * 37) + Math.sin(tt * 23.3)) * 0.04 * tr; bobV.y += (Math.sin(tt * 41.7) + Math.sin(tt * 29.1)) * 0.035 * tr; bobV.applyQuaternion(c.quaternion);
      const q0 = c.quaternion.clone(); if (tr > 0.001) c.quaternion.multiply(new T.Quaternion().setFromEuler(new T.Euler(Math.sin(tt * 31) * 0.03 * tr, Math.sin(tt * 27) * 0.03 * tr, Math.sin(tt * 19) * 0.05 * tr)));
      c.position.add(bobV); c.updateMatrixWorld();
      try { orig(s, c); } finally { c.position.sub(bobV); c.quaternion.copy(q0); c.updateMatrixWorld(); }
    }; }
  // Filmkorn + leichte Vignette (CSS-Ebene, kostet fast nichts)
  { const v = document.createElement('div'); v.id = 'rgVig'; document.body.appendChild(v);
    const gc = document.createElement('canvas'); gc.id = 'rgGrain'; gc.width = gc.height = 256; document.body.appendChild(gc);
    const s = document.createElement('style'); s.textContent = '#rgVig{position:fixed;inset:0;pointer-events:none;z-index:9;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 58%,rgba(0,0,0,.28) 100%)}#rgGrain{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9;opacity:.0075;mix-blend-mode:overlay}';
    document.head.appendChild(s);
    const gx = gc.getContext('2d'), img = gx.createImageData(256, 256); let gT = 0;
    RG.grain = dt => { v.hidden = gc.hidden = !RG.active; if (!RG.active || (gT += dt) < 0.08) return; gT = 0; const d = img.data; for (let i = 0; i < d.length; i += 4) { const n = Math.random() * 255; d[i] = d[i + 1] = d[i + 2] = n; d[i + 3] = 255; } gx.putImageData(img, 0, 0); };
  }
  function real2Tick(dt) { exposureTick(dt); bobTick(dt);   if (envOk && envOut && (envT += dt) > 0.25) { envT = 0; const cp = cam.position, inB = cp.x > BLD.x0 && cp.x < BLD.x1 && cp.z > BLD.z0 && cp.z < BLD.z1, want = inB ? envIn : envOut; if (scene.environment !== want && (scene.environment === envIn || scene.environment === envOut)) scene.environment = want; }   // probeTick aus (Ruckler beim Raumwechsel)
    RG.grain(dt); real3Tick(dt); }
  /* ---------- 29.11. (3): Sonnenstrahlen + Staub, Licht je Raum + flackernde Röhre, echte Spiegel, Regen auf Scheiben, Goblin ---------- */
  // Sonnenstrahlen durch die Fenster (leicht sichtbar) + Staub in der Luft
  const shaftMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false,
    uniforms: { uA: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'attribute float aT; varying float vT; varying vec3 vP; void main(){ vT = aT; vP = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float uA; uniform float uT; varying float vT; varying vec3 vP;' + GL_NOISE + 'void main(){ float n = rgN(vP.xz * 2.0 + vec2(uT * 0.05, 0.0)) * 0.5 + 0.5; gl_FragColor = vec4(vec3(1.0, 0.93, 0.78) * uA * (1.0 - vT) * n, 1.0); }' });
  const shafts = [], SHAFTS_ON = false;   // 30.11.: Lichtstrahlen + Staub aus (ruckelte selbst am M1)
  { const inRoom = p => { const x = p.x, y = -p.z, fl = p.y > 3.9 ? 'OG' : 'EG'; return RG.DATA.rooms.find(r => !r.hidden && r.fl === fl && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1); };
    for (const w of wins) { if (!w.geometry) continue; const b = new T.Box3().setFromObject(w), sz = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3());
      const nx = sz.x < sz.z, n = nx ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, 1); if ((nx ? sz.z : sz.x) < 0.4 || sz.y < 0.4) continue;
      let ok_ = false; for (const s of [1, -1]) if (inRoom(c.clone().addScaledVector(n, s * 0.6))) { n.multiplyScalar(s); ok_ = true; break; } if (!ok_) continue;
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(8 * 3), 3)); geo.setAttribute('aT', new T.BufferAttribute(new Float32Array([0, 0, 0, 0, 1, 1, 1, 1]), 1));
      geo.setIndex([0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]);
      const m = new T.Mesh(geo, shaftMat); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; m.userData.noAO = true; scene.add(m);
      const q = nx ? [[c.x, b.min.y, b.min.z], [c.x, b.min.y, b.max.z], [c.x, b.max.y, b.max.z], [c.x, b.max.y, b.min.z]] : [[b.min.x, b.min.y, c.z], [b.max.x, b.min.y, c.z], [b.max.x, b.max.y, c.z], [b.min.x, b.max.y, c.z]];
      shafts.push({ m, q: q.map(a => new T.Vector3(...a)), n }); } }
  const dustN = 500, dustP = new Float32Array(dustN * 3), dustG = new T.BufferGeometry(); dustG.setAttribute('position', new T.BufferAttribute(dustP, 3));
  const dust = new T.Points(dustG, new T.PointsMaterial({ color: 0xfff1d6, size: 0.012, transparent: true, opacity: 0, depthWrite: false })); dust.frustumCulled = false; scene.add(dust);
  const dustV = Array.from({ length: dustN }, () => new T.Vector3((Math.random() - 0.5) * 8, Math.random() * 3, (Math.random() - 0.5) * 8));
  let shaftT = 9; const sunDir = new T.Vector3();
  function sunTick(dt) {
    const w = RG.wxNow || { day: 1, cloud: 0.3 }, p = cam.position, inB = p.x > BLD.x0 && p.x < BLD.x1 && p.z > BLD.z0 && p.z < BLD.z1;
    const on = sunL && sunL.intensity > 0.8 && w.cloud < 0.65; shaftMat.uniforms.uT.value += dt;
    shaftMat.uniforms.uA.value += (((on && inB) ? 0.035 * (1 - w.cloud) : 0) - shaftMat.uniforms.uA.value) * Math.min(1, dt * 2);
    if ((shaftT += dt) > 1.5 && sunL) { shaftT = 0; sunDir.copy(sunL.target.position).sub(sunL.position).normalize();
      for (const s of shafts) { const facing = sunDir.dot(s.n); s.m.visible = on && HD && SHAFTS_ON && facing > 0.15; if (!s.m.visible) continue; const a = s.m.geometry.attributes.position;
        s.q.forEach((v, i) => { a.setXYZ(i, v.x, v.y, v.z); const e = v.clone().addScaledVector(sunDir, 4.5); a.setXYZ(i + 4, e.x, e.y, e.z); }); a.needsUpdate = true; } }
    const dOn = inB && RG.active && HD && SHAFTS_ON; dust.material.opacity += ((dOn ? (on ? 0.55 : 0.18) : 0) - dust.material.opacity) * Math.min(1, dt * 2); dust.visible = dust.material.opacity > 0.01;
    if (dust.visible) { const fl = p.y > 3.9 ? 4.1 : 0;
      for (let i = 0; i < dustN; i++) { const v = dustV[i]; v.x += Math.sin(shaftMat.uniforms.uT.value * 0.3 + i) * 0.02 * dt; v.y += (Math.sin(i * 1.7 + shaftMat.uniforms.uT.value * 0.2) * 0.03 - 0.004) * dt; v.z += Math.cos(shaftMat.uniforms.uT.value * 0.25 + i) * 0.02 * dt;
        if (v.y < 0.1) v.y = 2.9; if (v.y > 3) v.y = 0.2; dustP[i * 3] = p.x + v.x; dustP[i * 3 + 1] = fl + v.y; dustP[i * 3 + 2] = p.z + v.z;
        if (Math.abs(v.x) > 4) v.x = -Math.sign(v.x) * 3.9; if (Math.abs(v.z) > 4) v.z = -Math.sign(v.z) * 3.9; }
      dustG.attributes.position.needsUpdate = true; }
  }
  // Licht je Raum: Regien/Lounge warm, Flur/Treppenhaus/Küche kühler; eine Röhre im Treppenhaus flackert ab und zu
  const LCOL = { 'EG-L2': 0xffcf9e, 'EG-R1': 0xffcf9e, 'OG-R3': 0xffcf9e, 'OG-R1': 0xffc993, 'EG-L1': 0xffe0bd, 'EG-R3': 0xffe0bd, 'OG-R4': 0xffe0bd, 'EG-R2': 0xffd8ae, 'OG-R2': 0xfff0dc,
    'EG-M1': 0xe6efff, 'OG-M1': 0xe6efff, 'EG-M2': 0xe9f0ff, 'OG-M2': 0xf3f5ff };
  for (const rl of roomLights) { const c = LCOL[rl.room]; if (c != null) rl.L.color.set(c); if (rl.panel) rl.pm0 = new T.Color(c != null ? c : 0xfff6e8).multiplyScalar(3.0); }   // Panels HDR-hell -> glühen (Desktop)
  const flick = roomLights.find(rl => rl.room === 'EG-M1'); let flT = 0, flOn = 1, flNext = 4 + Math.random() * 8;
  // 09.12.: Licht nur von echten Lampen + Sonne. (1) Raumlampen und Hängelampen wirken nur in ihrem Raum (Box je Licht im Shader, kein Durchleuchten
  // von Wänden/Decken, z. B. Flur -> Kriechboden), dazu etwas Streulicht der Lampe im eigenen Raum; (2) im Gebäude kein Himmels-/Umgebungslicht;
  // (3) Sonne im Gebäude nur mit HD (dort mit Schatten, kommt also nur durch Fenster). Außen bleibt alles wie bisher.
  const LBX = (() => {
    const N = 64, A = Array.from({ length: N * 2 }, () => new T.Vector4(0, 0, 0, 0));
    const U = { rgLB: { value: A }, rgAmbIn: { value: 0.5 }, rgSunIn: { value: HD ? 1 : 0 } };   // 09.12. 20:55: innen 50 % Grundlicht (vorher 35 %, zu dunkel); 12:20: innen 35 % Grundlicht (Ersatz für Licht, das von Wand zu Wand springt), Lampen bleiben Hauptlicht
    const DECL = `uniform vec4 rgLB[ ${N * 2} ]; uniform float rgAmbIn; uniform float rgSunIn;
float rgInB( vec3 w, vec4 a, vec4 b ) { float wy = - w.z; bool trh = ( w.x > -0.9 && w.x < 3.95 && wy > -4.6 && wy < 0.53 ) || ( w.x > 0.25 && w.x < 2.85 && wy > 0.4 && wy < 2.05 ); if ( a.w > 0.5 && a.w < 1.5 && trh ) return 0.0; if ( a.w > 1.5 && ! trh ) return 0.0; if ( a.w < 0.5 ) return 1.0; vec3 d = max( a.xyz - w, w - b.xyz ); return 1.0 - smoothstep( 0.0, 0.05, max( max( d.x, d.y ), d.z ) ); }
float rgInBld( vec3 w ) { float bx = w.x, by = - w.z, bz = w.y; float rf = 4.08 + 3.30 + ( by + 3.51 ) * ( 1.30 / 9.27 );
  return ( bx > -14.07 && bx < 12.90 && by > -4.55 && by < 5.85 && bz > -0.5 && bz < rf + 0.02 ) ? 1.0 : 0.0; }   // Innenseite der Bestandsmauern`;
    const BEGIN = T.ShaderChunk.lights_fragment_begin
      .replace('vec3 geometryPosition = - vViewPosition;', 'vec3 geometryPosition = - vViewPosition;\nvec3 rgW = transpose( mat3( viewMatrix ) ) * ( geometryPosition - viewMatrix[ 3 ].xyz ); float rgIn = rgInBld( rgW );')
      .replace('getPointLightInfo( pointLight, geometryPosition, directLight );', `getPointLightInfo( pointLight, geometryPosition, directLight );
		#if NUM_POINT_LIGHTS <= ${N}
		{ float rgK = rgInB( rgW, rgLB[ UNROLLED_LOOP_INDEX * 2 ], rgLB[ UNROLLED_LOOP_INDEX * 2 + 1 ] ); directLight.color *= rgK; reflectedLight.indirectDiffuse += rgK * rgLB[ UNROLLED_LOOP_INDEX * 2 + 1 ].w * pointLight.color * BRDF_Lambert( material.diffuseColor ); }
		#endif`)
      .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= mix( 1.0, rgSunIn, rgIn );');
    const END = `#if defined( RE_IndirectDiffuse )
	irradiance *= mix( 1.0, rgAmbIn, rgIn ); iblIrradiance *= mix( 1.0, rgAmbIn, rgIn );
#endif
#if defined( RE_IndirectSpecular )
	radiance *= mix( 1.0, 0.5, rgIn );
#endif
` + T.ShaderChunk.lights_fragment_end;
    const okBegin = BEGIN.includes('rgInB( rgW') && BEGIN.includes('rgSunIn');
    if (!okBegin) console.warn('Licht-Boxen: Shader-Stelle nicht gefunden');
    const PROTO = T.Material.prototype.customProgramCacheKey;
    function patch(m) {
      if (!okBegin || !m || m.userData.rgLB || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) return;
      m.userData.rgLB = 1; const prev = m.onBeforeCompile, pk = m.customProgramCacheKey !== PROTO ? m.customProgramCacheKey : null, pks = pk ? '' : (prev ? prev.toString() : '');
      m.onBeforeCompile = function (sh, r) { if (prev) prev.call(this, sh, r); Object.assign(sh.uniforms, U);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + DECL).replace('#include <lights_fragment_begin>', BEGIN).replace('#include <lights_fragment_end>', END); };
      m.customProgramCacheKey = function () { return (pk ? pk.call(this) : pks) + '|rglb1'; }; m.needsUpdate = true;
    }
    function scan() { scene.traverse(o => { if (o.isMesh || o.isSkinnedMesh || o.isInstancedMesh) for (const m of [].concat(o.material)) patch(m); }); }
    const boxes = new WeakMap(); let warned = false;
    function lampRoom(L) { L.updateWorldMatrix(true, false); const p = new T.Vector3().setFromMatrixPosition(L.matrixWorld), x = p.x, y = -p.z, h = p.y, fl = h > 4.0 ? 'OG' : 'EG';
      const r = rooms.find(q => q.fl === fl && x >= q.x0 - 0.05 && x <= q.x1 + 0.05 && y >= q.y0 - 0.05 && y <= q.y1 + 0.05); return r ? { r, h } : null; }
    function boxOf(L) {
      if (boxes.has(L)) return boxes.get(L);
      const q = lampRoom(L); let b = null;
      if (q) { const r = q.r, z0 = (r.id === 'OG-M1' || r.fl === 'EG') ? -0.2 : 3.95, z1 = (r.id === 'OG-M2' || r.id === 'OG-R1') ? 9.5 : q.h + 0.35, m = 0.05, bounce = L.userData.hang ? 0.04 : 0.015;
        const y1 = r.id === 'OG-M1' ? 2.05 : r.y1;   /* Küche + Lounge ohne eigene Decke: Licht bis unters Dach (z1 9,5) */   /* 09.12. 20:50: 2,05 statt 2,15 – Nischen-Nordwand Küchenseite (y 2,105) lag im Schacht und bekam kein Küchenlicht */   // Treppenhaus-Leuchte auch in der Nische unter dem Podest; a.w = 2: einzige Lampe, die im Treppenhaus-Schacht (x 0,25–2,85 / y 0,55–2,15) wirkt (09.12.: Küchen-/Flurlampe färbten die Wände am Absatz)
        b = [new T.Vector4(r.x0 - m, z0, -(y1 + m), (r.id === 'OG-M1' || r.id === 'EG-M1') ? 2 : 1), new T.Vector4(r.x1 + m, z1, -(r.y0 - m), bounce), r.id]; }
      boxes.set(L, b); return b;
    }
    let t = 0, ts = 0;
    function tick(dt) {
      U.rgSunIn.value = HD ? 1 : 0;
      if ((ts -= dt) <= 0) { ts = 3; scan(); }
      if ((t -= dt) > 0) return; t = 0.5;
      const list = []; scene.traverseVisible(o => { if (o.isPointLight && o.layers.test(RG.camera.layers)) list.push(o); });
      if (list.length > N && !warned) { warned = true; console.warn('Licht-Boxen: mehr als', N, 'Punktlichter'); }
      for (let i = 0; i < N; i++) { const L = list[i], b = L && L.userData.rgRoom ? boxOf(L) : null;
        if (b) { A[i * 2].copy(b[0]); A[i * 2 + 1].copy(b[1]); } else { A[i * 2].w = 0; A[i * 2 + 1].w = 0; } }
    }
    return { tick, scan, lampRoom, U };
  })();
  RG.lightBox = LBX;
  for (const rl of roomLights) rl.L.userData.rgRoom = true;
  // Lampen mit echtem Schatten – nur im Raum, in dem man gerade ist (Deckenleuchte bzw. Hängelampen; bis zu 2 Spots nach unten, nur HD).
  // Immer dieselben 2 Lichter (wandern mit) -> keine Shader-Neuübersetzung beim Raumwechsel; je Spot Schattenkarte jedes 2. Bild (abwechselnd).
  const SHL = (() => {
    const mk = () => { const s = new T.SpotLight(0xffe7c8, 0, 9, 1.22, 0.55, 2); s.castShadow = HD; s.shadow.mapSize.set(1024, 1024); s.shadow.camera.near = 0.12; s.shadow.camera.far = 9;
      s.shadow.bias = -0.0006; s.shadow.normalBias = 0.035; s.shadow.autoUpdate = false; s.position.set(0, -50, 0); s.target.position.set(0, -60, 0); scene.add(s); scene.add(s.target); return s; };
    const ON = false;   // 09.12. 12:30: Live-Schatten der Lampen aus (Ruckeln) – Licht soll eingebacken werden
    const S = ON ? [mk(), mk()] : []; let lamps = null, cur = [], room = null, t = 0, fr = 0;
    const camRoom = () => { const c = RG.camera.position, x = c.x, y = -c.z, fl = c.y > 3.9 ? 'OG' : 'EG'; return rooms.find(r => r.fl === fl && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) || null; };
    function list() { const out = roomLights.map(rl => ({ L: rl.L, room: rl.room, hang: false })); scene.traverse(o => { if (o.isPointLight && o.userData.hang) { const q = LBX.lampRoom(o); if (q) out.push({ L: o, room: q.r.id, hang: true }); } }); return out; }
    function release() { cur.forEach((c, i) => { if (c.L.intensity === c.set) c.L.intensity = c.base; const s = S[i]; s.intensity = 0; s.shadow.autoUpdate = false; s.position.set(0, -50, 0); s.target.position.set(0, -60, 0); s.target.updateMatrixWorld(); }); cur = []; room = null; }
    function place(i, c) { c.L.updateWorldMatrix(true, false); const s = S[i], p = new T.Vector3().setFromMatrixPosition(c.L.matrixWorld); s.position.copy(p); s.position.y -= 0.05; s.target.position.copy(p); s.target.position.y -= 3; s.target.updateMatrixWorld();
      s.angle = c.hang ? 1.05 : 1.22; s.penumbra = c.hang ? 0.45 : 0.55; s.shadow.needsUpdate = true; }
    return { lights: S, release, tick(dt) {
      if (!ON) return;
      if (!HD) { if (cur.length) release(); return; }
      if ((t -= dt) <= 0) { t = 0.25; if (!lamps) lamps = list(); const r = camRoom(), id = r ? (r.id === 'EG-M1' ? 'OG-M1' : r.id) : null;
        if (id !== room) { release(); room = id; if (id) { cur = lamps.filter(l => l.room === id).slice(0, 2).map(l => ({ L: l.L, hang: l.hang, base: l.L.intensity, set: -1 })); cur.forEach((c, i) => place(i, c)); } } }
      fr++;
      cur.forEach((c, i) => { if (c.L.intensity !== c.set) c.base = c.L.intensity; c.set = c.base * 0.25; c.L.intensity = c.set; S[i].intensity = c.base * 0.95; if (fr % 2 === i) S[i].shadow.needsUpdate = true; });
    } };
  })();
  RG.shadowLamp = SHL;
  function lightTick(dt) {
    SHL.tick(dt); LBX.tick(dt);
    if (!flick) return; flT += dt;
    if (flT > flNext) { flOn = Math.random() < 0.5 ? 0.15 : 0.55; if (flT > flNext + 0.06 + Math.random() * 0.12) { flOn = 1; flNext = flT + (Math.random() < 0.35 ? 0.15 : 5 + Math.random() * 12); if (ok() && flick.L.intensity > 5) tone(120, 0.04, 0.01, 'square'); } }
    flick.L.intensity *= flOn; if (flick.panel) flick.panel.material.color.multiplyScalar(flOn < 1 ? 0.35 : 1);
  }
  // Echte Spiegel im Bad (nur in der Nähe aktiv)
  const mirrors = [];
  import('three/addons/objects/Reflector.js').then(({ Reflector }) => {
    each(/^Spiegel/, () => {});
    const found = [];
    scene.traverse(o => { if (!o.isMesh || !o.material || o.userData.rgMirror) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach((m, mi) => { if (!m || !/^Spiegel/.test(m.name || '')) return; o.userData.rgMirror = true;
        const g = o.geometry, pos = g.attributes.position, idx = g.index, bb = new T.Box3(), v = new T.Vector3();
        const groups = Array.isArray(o.material) ? g.groups.filter(gr => gr.materialIndex === mi) : [{ start: 0, count: idx ? idx.count : pos.count }];
        for (const gr of groups) for (let i = gr.start; i < gr.start + gr.count; i++) { v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(o.matrixWorld); bb.expandByPoint(v); }
        // zusammenhängende Spiegel trennen (zusammengefasste Objekte): grob über Abstand
        found.push(bb); }); });
    for (const b of found) {
      const sz = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()), nx = sz.x < sz.z, w = nx ? sz.z : sz.x; if (w > 2.5 || sz.y < 0.2) continue;
      let n = nx ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, 1);
      const inR = p => { const x = p.x, y = -p.z, fl = p.y > 3.9 ? 'OG' : 'EG'; return !!RG.DATA.rooms.find(r => r.fl === fl && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1); };
      if (!inR(c.clone().addScaledVector(n, 0.3)) && inR(c.clone().addScaledVector(n, -0.3))) n.negate();   // Spiegel zeigt in den Raum
      const rf = new Reflector(new T.PlaneGeometry(w * 0.98, sz.y * 0.98), { textureWidth: 512, textureHeight: 512, color: 0xcfd3d6 });
      rf.position.copy(c).addScaledVector(n, (nx ? sz.x : sz.z) / 2 + 0.002); rf.lookAt(rf.position.clone().add(n)); rf.visible = false; rf.userData.noAO = true; scene.add(rf); mirrors.push(rf); }
  }).catch(() => {});
  let mirT = 0; const mirRay = new T.Ray();
  function mirrorTick() { if ((mirT += 1 / 60) < 0.2) return; mirT = 0;
    for (const m of mirrors) { const cp = cam.position, d = cp.distanceTo(m.position); let vis = RG.active && d < 3.2 && Math.abs(cp.y - m.position.y) < 1.8;
      if (vis) { const dir = m.position.clone().sub(cp).normalize(); mirRay.set(cp.clone(), dir); const r = (RG.octW || RG.octree).rayIntersect(mirRay); if (r && r.distance < d - 0.15) vis = false; }
      m.visible = vis && HD; } }   // echte Spiegel nur im HD-Modus (seit 01.12. auch auf dem Handy)
  // Regen: Tropfen auf den Scheiben, nasse Flächen draußen (WET kommt aus dem Wetter)
  each(/^Glas$/, m => {
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = sh => { sh.uniforms.uWet = WET; sh.uniforms.uTm = TIME; sh.uniforms.uFog = FOG;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGP; varying vec3 vGN; varying vec3 vLP; varying vec3 vLN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGP = (modelMatrix * vec4(transformed, 1.0)).xyz; vGN = normalize(mat3(modelMatrix) * objectNormal); vLP = transformed; vLN = objectNormal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet; uniform float uTm; uniform float uFog; varying vec3 vGP; varying vec3 vGN; varying vec3 vLP; varying vec3 vLN;' + GL_NOISE)
        .replace('#include <map_fragment>', `#include <map_fragment>
if (uWet > 0.01) { vec3 n = normalize(vGN); vec2 p = (abs(n.x) > abs(n.z) ? vec2(-vGP.z, vGP.y) : vec2(vGP.x, vGP.y)) * 28.0;
  vec2 c = floor(p), f = fract(p) - 0.5; float h = rgH(c); float d1 = h > 0.62 ? smoothstep(0.22 + 0.15 * h, 0.05, length(f * vec2(1.0, 0.85))) : 0.0;
  float col = floor(p.x / 2.0), sp = 0.15 + rgH(vec2(col, 3.0)) * 0.35, y = fract(p.y / 30.0 + uTm * sp + rgH(vec2(col, 9.0)));
  float run = smoothstep(0.04, 0.0, abs(fract(p.x / 2.0) - 0.5) - 0.06) * smoothstep(0.0, 0.03, y) * smoothstep(0.25, 0.03, y) * step(0.55, rgH(vec2(col, 1.0)));
  float drop = clamp(d1 + run, 0.0, 1.0) * uWet; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 1.0), drop * 0.55); diffuseColor.a = max(diffuseColor.a, drop * 0.55); }
if (uFog > 0.01) { vec3 an = abs(vLN); vec2 lq = an.x > 0.5 ? vLP.zy : (an.z > 0.5 ? vLP.xy : vLP.xz); float edge = 1.0, bot = 0.5;
  if (max(abs(lq.x), abs(lq.y)) < 0.6) { edge = 1.0 - smoothstep(0.0, 0.18, min(0.5 - abs(lq.x), 0.5 - abs(lq.y))); bot = 0.5 - lq.y; }
  vec3 n2 = normalize(vGN); vec2 wp = (abs(n2.x) > abs(n2.z) ? vec2(-vGP.z, vGP.y) : vec2(vGP.x, vGP.y));
  float f = uFog * clamp(0.25 + 0.55 * edge + 0.35 * bot, 0.0, 1.0) * (0.55 + 0.45 * rgN(wp * 3.0)) * (0.85 + 0.3 * rgN(wp * 60.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.9, 0.92), f * 0.7); diffuseColor.a = max(diffuseColor.a, f * 0.6); }`); if (prev) prev(sh); };
    m.customProgramCacheKey = () => 'glasrain'; m.needsUpdate = true;
  });
  /* ---------- Goblin: läuft vorm Gebäude rum, nervt beim Ansprechen, lässt sich verprügeln ---------- */
  const GOB = { home: RG.b2t(-7.5, 2.2, 4.1), free: false, escape: null, vy: 0, pos: new T.Vector3(), tgt: new T.Vector3(), yaw: 0, hp: 100, dead: false, flee: 0, hurtT: 0, walkPh: 0, wait: 0, talkT: 0, lastLine: -1, fallK: 0, kb: new T.Vector3() };
  buildWorldOct();   // Welt ohne Autos (Autos dann in RG.winOct) – Goblin läuft nicht aufs Autodach
  GOB.home.y = floorAt(GOB.home.x, 5.5, GOB.home.z);   // spawnt in der leeren OG-Fläche (West)
  const OGL = { x0: -13.3, x1: -1.6, y0: -3.6, y1: 4.6 };   // Blender-Koordinaten der Leerfläche
  const inOGL = p => p.x > OGL.x0 && p.x < OGL.x1 && -p.z > OGL.y0 && -p.z < OGL.y1;
  const clampOGL = p => { p.x = Math.max(OGL.x0, Math.min(OGL.x1, p.x)); p.z = -Math.max(OGL.y0, Math.min(OGL.y1, -p.z)); return p; };
  const roamTarget = () => { for (let i = 0; i < 20; i++) { const x = -22 + Math.random() * 42, y = -15 + Math.random() * 29; const p = RG.b2t(x, y, 0);
    if (p.x > BLD.x0 - 1.2 && p.x < BLD.x1 + 1.2 && p.z > BLD.z0 - 1.2 && p.z < BLD.z1 + 1.2) continue; return p; } return RG.b2t(4.5, -9, 0); };
  const gob = new T.Group(); scene.add(gob);
  const gParts = {};
  { const skin = mat(0x6f9a3a, 0.75), skinD = mat(0x56782c, 0.8), cloth = mat(0x5b4632, 0.95), belt = mat(0x2e241a, 0.8), eyeW = mat(0xf2e9b8, 0.4), pup = mat(0x1a0f08, 0.3), tooth = mat(0xe8e2c8, 0.5);
    const add = (geo, m, x, y, z, p) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); (p || gob).add(o); o.castShadow = true; return o; };
    const body = new T.Group(); body.position.y = 0.42; gob.add(body); gParts.body = body;
    add(new T.SphereGeometry(0.17, 16, 12), cloth, 0, 0.1, 0, body).scale.set(1, 1.15, 0.85);                 // Bauch/Kittel
    add(new T.CylinderGeometry(0.15, 0.17, 0.05, 14), belt, 0, 0.02, 0, body);
    const head = new T.Group(); head.position.set(0, 0.38, 0.02); body.add(head); gParts.head = head;
    add(new T.SphereGeometry(0.15, 18, 14), skin, 0, 0, 0, head).scale.set(1, 0.92, 0.95);
    add(new T.ConeGeometry(0.035, 0.13, 10), skinD, 0, -0.01, 0.16, head).rotation.x = Math.PI / 2 + 0.25;       // lange Nase
    for (const s of [-1, 1]) { const ear = add(new T.ConeGeometry(0.045, 0.24, 8), skin, s * 0.17, 0.04, -0.01, head); ear.rotation.z = -s * (Math.PI / 2 - 0.25); ear.scale.z = 0.4;
      add(new T.SphereGeometry(0.032, 12, 10), eyeW, s * 0.055, 0.035, 0.125, head); add(new T.SphereGeometry(0.014, 8, 8), pup, s * 0.055, 0.035, 0.153, head);
      add(new T.BoxGeometry(0.06, 0.012, 0.01), skinD, s * 0.055, 0.075, 0.13, head).rotation.z = s * 0.35; }   // Augenbrauen
    add(new T.BoxGeometry(0.09, 0.012, 0.01), pup, 0, -0.07, 0.135, head);                                        // Mund
    for (const s of [-1, 1]) add(new T.ConeGeometry(0.008, 0.02, 4), tooth, s * 0.025, -0.06, 0.14, head).rotation.x = Math.PI;
    for (const s of [-1, 1]) { const arm = new T.Group(); arm.position.set(s * 0.17, 0.22, 0); body.add(arm); gParts['arm' + s] = arm;
      add(new T.CylinderGeometry(0.028, 0.024, 0.28, 8), skin, 0, -0.14, 0, arm); add(new T.SphereGeometry(0.035, 10, 8), skin, 0, -0.29, 0.01, arm);
      const leg = new T.Group(); leg.position.set(s * 0.075, 0.43, 0); gob.add(leg); gParts['leg' + s] = leg;
      add(new T.CylinderGeometry(0.035, 0.03, 0.4, 8), skinD, 0, -0.2, 0, leg); add(new T.BoxGeometry(0.07, 0.04, 0.13), belt, 0, -0.41, 0.03, leg); }
    const phone = add(new T.BoxGeometry(0.04, 0.075, 0.008), mat(0x111111, 0.3, 0.4), 0, -0.3, 0.05, gParts['arm1']); phone.rotation.x = -0.6;   // Handy (mit KI-App …)
  }
  const gClub = batWorld(); gClub.scale.setScalar(0.75); gClub.position.set(0, -0.3, 0.05); gClub.rotation.x = -Math.PI / 2 + 0.3; gClub.visible = false; gParts['arm1'].add(gClub);
  // HD-Goblin (01.12.2026): „Goblin“ von CDmir (OpenGameArt, CC0) mit Skelett + Animationen; nur bei HD-Grafik, sonst der gebaute
  const GHD = { state: 'none', root: null, mix: null, act: {}, cur: '', hand: null, url: 'https://cdn.jsdelivr.net/gh/anastrophe2/studio-rundgang@49aa0644d389135e6a48f5fa83e03bf833e27d2e/hd/goblin_hd.glb' };
  async function gobHdLoad() {
    if (GHD.state !== 'none') return; GHD.state = 'loading';
    try {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const gl = await new GLTFLoader().loadAsync(GHD.url), r = gl.scene;
      r.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(r), sc = 1.0 / Math.max(0.01, bb.max.y - bb.min.y);
      r.scale.setScalar(sc); r.position.set(-(bb.min.x + bb.max.x) / 2 * sc, -bb.min.y * sc, -(bb.min.z + bb.max.z) / 2 * sc);
      r.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false;
        for (const m of [].concat(o.material)) { if (!m) continue; if (m.map) { m.color.setScalar(1.7); m.roughness = 0.6; } if (/Gold/.test(m.name)) m.metalness = 0.35; m.needsUpdate = true; } } });   // 02.12.: Textur war sehr dunkel
      const holder = new T.Group(); holder.add(r); holder.visible = false; gob.add(holder); GHD.root = holder; GHD.sc = sc;
      GHD.mix = new T.AnimationMixer(r);
      for (const c of gl.animations) GHD.act[c.name.replace(/\..*$/, '')] = GHD.mix.clipAction(c);
      for (const k of ['Attack', 'Die']) if (GHD.act[k]) { GHD.act[k].setLoop(T.LoopOnce, 1); GHD.act[k].clampWhenFinished = true; }
      GHD.hand = r.getObjectByName('hand_R'); GHD.bones = []; r.traverse(o => { if (o.isBone && !/IK|master/i.test(o.name)) GHD.bones.push(o); });
      GHD.state = 'ready'; gobHdShow(HD); RG.GHD = GHD;
    } catch (e) { GHD.state = 'error'; console.warn('Goblin HD', e); }
  }
  function gobHdShow(on) {
    const hd = on && GHD.state === 'ready';
    if (GHD.root) GHD.root.visible = hd;
    for (const k in gParts) if (k === 'body' || /^leg|^arm/.test(k)) gParts[k].visible = !hd;
    if (typeof gClub !== 'undefined' && GHD.hand) {   // Keule wandert in die rechte Hand des HD-Goblins
      if (hd && gClub.parent !== GHD.hand) { GHD.hand.add(gClub); gClub.scale.setScalar(0.75 / GHD.sc); gClub.position.set(0, 0.6, 0); gClub.rotation.set(0, 0, Math.PI); }
      else if (!hd && gClub.parent !== gParts['arm1']) { gParts['arm1'].add(gClub); gClub.scale.setScalar(0.75); gClub.position.set(0, -0.3, 0.05); gClub.rotation.set(-Math.PI / 2 + 0.3, 0, 0); }
    }
  }
  function gobHdAnim(dt, mv, dead) {
    if (GHD.state !== 'ready' || !GHD.root.visible) return false;
    const want = dead ? 'Die' : GOB.swing >= 0 ? 'Attack' : mv > 2.6 ? 'Run' : mv > 0.2 ? 'Walk' : 'Idle';
    const a = GHD.act[want] || GHD.act.Idle;
    if (GHD.cur !== want && a) { const old = GHD.act[GHD.cur]; a.reset().fadeIn(0.18).play(); if (old) old.fadeOut(0.18); GHD.cur = want; }
    if (want === 'Walk' && a) a.timeScale = Math.max(2.7, Math.min(7.8, mv / 0.25));   // 3× schnellere Beinbewegung (01.12. 22:44)
    if (want === 'Run' && a) a.timeScale = Math.max(2.4, Math.min(4.8, mv / 3.5 * 3));   // 3× schnellere Beine (02.12.)
    GHD.mix.update(dt);
    { const r = GHD.root.children[0]; r.updateMatrixWorld(true); let mn = Infinity; const v = GHD.tmp || (GHD.tmp = new T.Vector3());   // Füße auf den Boden: tiefster Knochen ~2,5 cm über Grund
      for (const b of GHD.bones) { b.getWorldPosition(v); if (v.y < mn) mn = v.y; }
      if (mn < Infinity) GHD.root.position.y += (gob.position.y + 0.025 - mn) / Math.max(0.01, gob.scale.y); }
    return true;
  }
  const gHit = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 1.0, 10), new T.MeshBasicMaterial({ visible: false })); gHit.position.y = 0.5; gob.add(gHit); hitExtra.push(gHit);
  const gobCap = new (RG.player.constructor)(); gobCap.radius = 0.25;
  const gRay3 = new T.Ray(), gD = new T.Vector3();
  function gobClear(from, to) { gD.set(to.x - from.x, 0, to.z - from.z); const L = gD.length(); if (L < 0.2) return true; gD.divideScalar(L);
    for (const hgt of [0.3, 0.8]) { gRay3.origin.set(from.x, from.y + hgt, from.z); gRay3.direction.copy(gD);
      for (const oc of [RG.octW || RG.octree, RG.winOct]) { if (!oc) continue; const r = oc.rayIntersect(gRay3); if (r && r.distance < L + 0.35) return false; }
      for (const side of [-0.22, 0.22]) { gRay3.origin.set(from.x - gD.z * side, from.y + hgt, from.z + gD.x * side); const r = (RG.octW || RG.octree).rayIntersect(gRay3); if (r && r.distance < L + 0.3) return false; } }
    return true; }
  function gobPick() { let best = null;
    for (let i = 0; i < 24; i++) { const t = GOB.free ? roamTarget() : clampOGL(new T.Vector3(OGL.x0 + Math.random() * (OGL.x1 - OGL.x0), 0, -(OGL.y0 + Math.random() * (OGL.y1 - OGL.y0))));
      const d = Math.hypot(t.x - GOB.pos.x, t.z - GOB.pos.z); if (d < 2) continue; if (gobClear(GOB.pos, t)) { best = t; if (d > 4) break; } }
    if (!best) { const a = Math.random() * 6.28; best = GOB.pos.clone().add(new T.Vector3(Math.cos(a), 0, Math.sin(a))); }
    GOB.tgt.copy(best); GOB.stuck = 0; }
  function gobAhead() { const L = Math.hypot(GOB.tgt.x - GOB.pos.x, GOB.tgt.z - GOB.pos.z); if (L < 0.5) return false; gD.set(GOB.tgt.x - GOB.pos.x, 0, GOB.tgt.z - GOB.pos.z).divideScalar(L);
    gRay3.origin.set(GOB.pos.x, GOB.pos.y + 0.5, GOB.pos.z); gRay3.direction.copy(gD); for (const oc of [RG.octW || RG.octree, RG.winOct]) { if (!oc) continue; const r = oc.rayIntersect(gRay3); if (r && r.distance < 0.55) return true; } return false; }
  const gobGround = (x, z, y) => {   // Boden direkt unter dem Goblin (kurzer Strahl ab Hüfthöhe; der lange Auto-Strahl fand beim Springen das Dach)
    const r = (RG.octW || RG.octree).rayIntersect(new T.Ray(new T.Vector3(x, y + 0.8, z), new T.Vector3(0, -1, 0))); return r && r.distance < 40 ? y + 0.8 - r.distance : (y < 0.5 ? 0 : y - 0.5); };
  function gobReset() { GOB.angry = false; GOB.atkT = 1.5; GOB.swing = -1; if (typeof gClub !== 'undefined') gClub.visible = false; GOB.walkT = 18; GOB.stuck = 0; GOB.free = false; GOB.escape = null; GOB.escJ = false; GOB.vy = 0; GOB.pos.copy(GOB.home); GOB.tgt.copy(GOB.home); GOB.hp = 100; GOB.dead = false; GOB.flee = 0; GOB.fallK = 0; GOB.kb.set(0, 0, 0); gob.rotation.set(0, 0, 0); gob.position.copy(GOB.pos); }
  gobReset();
  const LINES = ['Hast du Free Beats?', 'Ich zahle doch kein Geld für Musik.', 'Prompten ist auch Kunst.', 'Musik machen kann doch jeder.', 'Spiel mal Wonderwall.', 'Hast du Autotune?', 'Ich hab nen Song geschrieben, der kommt auf jeden Fall ins Radio.', 'Masterst du meinen Song? Kann dir direkt das MP3 schicken.'];   // 08.12.: Repertoire neu
  const bubble = document.createElement('div'); bubble.id = 'rgBubble'; bubble.hidden = true; document.body.appendChild(bubble);
  const bGob = document.createElement('button'); bGob.id = 'rgGob'; bGob.hidden = true; document.body.appendChild(bGob);
  { const s = document.createElement('style'); s.textContent = '#rgBubble{position:fixed;z-index:15;transform:translate(-50%,-100%);max-width:240px;padding:8px 12px;border-radius:14px;background:#fff;color:#1c1b19;font:700 14px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3);pointer-events:none;text-align:center}#rgBubble:after{content:"";position:absolute;left:50%;bottom:-8px;margin-left:-8px;border:8px solid transparent;border-bottom:0;border-top-color:#fff}' +
    '#rgGob{position:fixed;left:50%;bottom:calc(30px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:16;min-height:52px;padding:0 22px;border-radius:26px;background:#5f8f2e;border:0;color:#fff;font:700 15px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35);cursor:pointer;touch-action:manipulation}#rgGob kbd{background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);border-radius:5px;padding:1px 6px;margin-left:8px;font:600 12px system-ui}';
    document.head.appendChild(s); }
  const gobVoice = (n, pitch) => { if (!ok()) return; for (let i = 0; i < n; i++) { const f = pitch * (0.8 + Math.random() * 0.6); tone(f, 0.06, 0.035, 'square', i * 0.075); tone(f * 1.5, 0.05, 0.015, 'sawtooth', i * 0.075 + 0.01); } };
  let gobNear = false;
  function gobTalk() {
    if (!gobNear) return; let txt;
    if (GOB.dead) { txt = 'Aua.'; gobVoice(2, 260); }
    else { let i; do { i = Math.random() * LINES.length | 0; } while (i === GOB.lastLine && LINES.length > 1); GOB.lastLine = i; txt = LINES[i]; gobVoice(Math.min(12, 3 + txt.length / 6 | 0), 620); GOB.wait = 2.5; }
    bubble.textContent = txt; GOB.talkT = Math.max(3.2, txt.length * 0.065); play('menu');
  }
  bGob.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); gobTalk(); });
  bGob.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); gobTalk(); }, { passive: false });
  bGob.addEventListener('mousedown', e => e.stopPropagation());
  addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat && gobNear && !bGob.hidden && bPick.hidden && bCar.hidden && !(typeof skNear !== 'undefined' && skNear)) gobTalk(); });
  function sFlesh(v = 1) {   // matschiger Treffer: dumpfer Schlag + nasses Schmatzen + kurzes Knacken
    burst(0.16, 0.5 * v, 'lowpass', 420, 0.8); burst(0.09, 0.28 * v, 'bandpass', 1100, 3.5, 0.015); burst(0.22, 0.22 * v, 'bandpass', 520, 7, 0.04);
    burst(0.05, 0.12 * v, 'highpass', 2600, 1.2, 0.01); burst(0.3, 0.12 * v, 'lowpass', 180, 1, 0.06); }
  gHit.userData.flesh = true;
  gHit.userData.onHit = (h, d, pw) => {
    if (GOB.dead) { if (ok()) sFlesh(0.6); return; }
    if (RG.gunShot && h.point) { const lp = gHit.worldToLocal(h.point.clone()); if (lp.y > 0.2) {   // 08.12.: Kopftreffer mit Schusswaffe = sofort tot (oberes Drittel der Trefferzone)
      GOB.hp = 0; GOB.hurtT = 0.3; GOB.kb.set(d.x, 0, d.z).normalize().multiplyScalar(3.5); spray(h.point, 0x6f9a3a, 26, 3.2, 0.035); if (ok()) sFlesh(1.4); if (RG.shake) RG.shake(0.12);
      GOB.dead = true; GOB.fallK = 0; GOB.fallDir = Math.atan2(d.x, d.z); gobVoice(4, 380); bubble.textContent = 'Aaarg!'; GOB.talkT = 1.5; return; } }
    GOB.hp -= 6 * Math.max(0.5, pw); GOB.hurtT = 0.3; GOB.kb.set(d.x, 0, d.z).normalize().multiplyScalar(2.5 + pw);   // wie der X1: ~17 Keulenschläge
    spray(h.point || GOB.pos.clone().setY(GOB.pos.y + 0.6), 0x6f9a3a, 14, 2.5, 0.03); if (ok()) { sFlesh(Math.min(1.4, 0.8 + pw * 0.2)); }
    if (RG.shake) RG.shake(0.08);
    if (GOB.hp <= 0) { GOB.dead = true; GOB.fallK = 0; GOB.fallDir = Math.atan2(d.x, d.z); gobVoice(4, 380); bubble.textContent = 'Aaarg!'; GOB.talkT = 1.5; }
    else if (GOB.hp <= 70) { if (!GOB.angry) { GOB.angry = true; gClub.visible = true; bubble.textContent = 'Jetzt reicht’s!'; GOB.talkT = 1.6; gobVoice(5, 300); } GOB.flee = 0; }
    else { GOB.flee = 6; gobVoice(3, 900); bubble.textContent = ['Hey!', 'Aua! Lass das!', 'Ich sag’s Suno!', 'Hilfe!'][Math.random() * 4 | 0]; GOB.talkT = 1.4; }
  };
  function gobFall(n) {   // 03.12. 23:31: Sturzschaden Goblin
    if (GOB.dead) return; GOB.hp -= n; GOB.hurtT = 0.3; if (ok()) { burst(0.2, 0.4, 'lowpass', 180, 1); sFlesh(0.8); }
    spray(GOB.pos.clone().setY(GOB.pos.y + 0.3), 0x6f9a3a, 10, 2, 0.03);
    if (GOB.hp <= 0) { GOB.dead = true; GOB.fallK = 0; GOB.fallDir = GOB.yaw; gobVoice(4, 380); bubble.textContent = 'Aaarg!'; GOB.talkT = 1.5; }
    else { bubble.textContent = ['Aua, mein Rücken!', 'Uff! Das tat weh!', 'Wer hat das Loch da hingemacht?'][Math.random() * 3 | 0]; GOB.talkT = 1.6; gobVoice(3, 700); }
  }
  RG.gob = { GOB, fall: gobFall };
  const gV = new T.Vector3();
  function gobTick(dt) {
    const p = RG.player.start;
    if (drv && !GOB.dead) {   // Auto trifft Goblin: unter 30 km/h Schaden, darüber sofort tot
      const c = drv, sp = Math.hypot(c.vel.x, c.vel.z), dx = GOB.pos.x - c.x, dz = GOB.pos.z - c.z, cs = Math.cos(c.th), sn = Math.sin(c.th), lx = cs * dx - sn * dz, lz = sn * dx + cs * dz, nw = performance.now();
      if (sp > 0.8 && Math.abs(lx) < c.hx + 0.3 && Math.abs(lz) < c.hz + 0.3 && Math.abs(GOB.pos.y - c.y) < 1.4 && nw - (GOB.carT || 0) > 700) {
        GOB.carT = nw; const d = new T.Vector3(c.vel.x, 0, c.vel.z).normalize(), h = { point: GOB.pos.clone().setY(GOB.pos.y + 0.6) };
        gHit.userData.onHit(h, d, sp * 3.6 > 30 ? 100 : Math.max(0.5, sp / 2)); if (RG.shake) RG.shake(0.15); } }
    if (!GOB.dead) {
      const toP = new T.Vector3(GOB.pos.x - p.x, 0, GOB.pos.z - p.z), dP = toP.length();
      let speed = 0;
      // Ausbruch: erst wenn eine Scheibe der Leerfläche kaputt ist
      if (!GOB.free) { const b = broken.find(b => b.max.x < -1.0 && b.min.y > 3.5); if (b) { GOB.free = true; const c = b.getCenter(new T.Vector3()); GOB.escape = [new T.Vector3(c.x, 0, c.z - 0.9), new T.Vector3(c.x, 0, c.z + 1.6)]; GOB.flee = 0; GOB.wait = 0; bubble.textContent = 'Freiheit!'; GOB.talkT = 2; gobVoice(4, 700); } }
      if (GOB.escape) { const e = GOB.escape[0]; GOB.tgt.copy(e); speed = 5.0; if (Math.hypot(GOB.pos.x - e.x, GOB.pos.z - e.z) < 0.35) GOB.escape.shift(); if (!GOB.escape.length || GOB.pos.y < 1) { GOB.escape = null; GOB.tgt.copy(roamTarget()); } }
      else if (GOB.angry) {   // Angriff: auf den Spieler zu, alle 3 s ein Keulenschlag (−5 %)
        const dPl = Math.hypot(p.x - GOB.pos.x, p.z - GOB.pos.z), feetY = p.y - RG.R;
        GOB.tgt.set(p.x, 0, p.z); if (!GOB.free) clampOGL(GOB.tgt);
        if (GOB.stuck > 0.4) { GOB.side = 1.2; GOB.sideDir = Math.random() < 0.5 ? -1 : 1; }
        if ((GOB.side || 0) > 0) { GOB.side -= dt; const a = Math.atan2(p.x - GOB.pos.x, p.z - GOB.pos.z) + GOB.sideDir * 1.3; GOB.tgt.set(GOB.pos.x + Math.sin(a) * 2, 0, GOB.pos.z + Math.cos(a) * 2); }
        speed = dPl > 1.1 ? 5.5 : 0;
        GOB.atkT -= dt;
        if (dPl < 1.4 && Math.abs(feetY - GOB.pos.y) < 1.2 && GOB.atkT <= 0 && RG.active && !RG.drive) { GOB.atkT = 3; GOB.swing = 0; }
      }
      else if (GOB.flee > 0) { GOB.flee -= dt; GOB.tgt.copy(GOB.pos).addScaledVector(toP.normalize(), 2); if (!GOB.free) clampOGL(GOB.tgt); speed = 6.2; }
      else if (GOB.wait > 0) GOB.wait -= dt;
      else { GOB.walkT -= dt;
        if (Math.hypot(GOB.pos.x - GOB.tgt.x, GOB.pos.z - GOB.tgt.z) < 0.3 || GOB.stuck > 0.3 || gobAhead()) {
          if (GOB.walkT <= 0) { GOB.wait = 0.5 + Math.random() * 2.5; GOB.walkT = 16 + Math.random() * 8; } gobPick(); }
        speed = 4.5; }   // rennt (vorher 1,5 m/s)
      if (gobNear && GOB.flee <= 0 && !GOB.escape && !GOB.angry) { speed = 0; const ty = Math.atan2(p.x - GOB.pos.x, p.z - GOB.pos.z); GOB.yaw += Math.atan2(Math.sin(ty - GOB.yaw), Math.cos(ty - GOB.yaw)) * Math.min(1, dt * 5); }
      gV.set(GOB.tgt.x - GOB.pos.x, 0, GOB.tgt.z - GOB.pos.z); const L = gV.length();
      if (speed > 0 && L > 0.05) { gV.multiplyScalar(Math.min(L, speed * 0.8 * dt) / L);   /* 01.12.: 20 % langsamer */ const wy = Math.atan2(gV.x, gV.z); GOB.yaw += Math.atan2(Math.sin(wy - GOB.yaw), Math.cos(wy - GOB.yaw)) * Math.min(1, dt * 8); }
      else gV.set(0, 0, 0);
      gV.addScaledVector(GOB.kb, dt); GOB.kb.multiplyScalar(Math.exp(-(GOB.vy !== 0 ? 0.6 : 6) * dt));   // in der Luft kaum bremsen (Schwung aus dem Portal)
      const np = GOB.pos.clone().add(gV); gobCap.start.set(np.x, GOB.pos.y + 0.3, np.z); gobCap.end.set(np.x, GOB.pos.y + 0.75, np.z);
      let blocked = false; for (const oc of [RG.octW || RG.octree, RG.winOct]) { if (!oc) continue; const r = oc.capsuleIntersect(gobCap); if (r && Math.abs(r.normal.y) < 0.6) { np.x += r.normal.x * r.depth; np.z += r.normal.z * r.depth; blocked = true; } }
      GOB.stuck = blocked && gV.lengthSq() > 1e-8 ? (GOB.stuck || 0) + dt : 0; if (GOB.flee > 0 && GOB.stuck > 0.3) { GOB.flee = 0; gobPick(); }
      if (!GOB.free && !inOGL(np)) { np.x = GOB.pos.x; np.z = GOB.pos.z; gobPick(); }
      GOB.pos.x = np.x; GOB.pos.z = np.z;
      { const onG = GOB.vy === 0, nw = performance.now();   // Springen (02.12.): über die Fensterstange beim Ausbruch, wenn er hängen bleibt, und ab und zu einfach so
        if (onG && nw - (GOB.jT || 0) > 900) {
          let j = 0;
          if (GOB.escape && GOB.escape.length === 1 && !GOB.escJ) { j = 7.2; GOB.escJ = true; }   // aus dem Fenster: hoch genug über die Stange
          else if (GOB.stuck > 0.4 && speed > 0 && Math.random() < 0.3) j = 3.6;
          else if (speed > 0 && Math.random() < dt * 0.035) j = 3.2;
          if (j) { GOB.vy = j; GOB.jT = nw; GOB.pos.y += 0.02; if (ok()) { tone(300, 0.08, 0.025, 'triangle'); } } } }
      { const gy = gobGround(GOB.pos.x, GOB.pos.z, GOB.pos.y); if (GOB.pos.y > gy + 0.25 || GOB.vy > 0) { GOB.apex = Math.max(GOB.apex == null ? GOB.pos.y : GOB.apex, GOB.pos.y); GOB.vy -= 17 * dt; GOB.pos.y += GOB.vy * dt; if (GOB.pos.y <= gy) { GOB.pos.y = gy; const drop = GOB.apex - gy; GOB.apex = null;
          if (drop > FALL_MIN) gobFall(20); else if (GOB.vy < -9) { bubble.textContent = 'Uff!'; GOB.talkT = 1.2; if (ok()) burst(0.15, 0.3, 'lowpass', 200, 1); } GOB.vy = 0; } }   // 03.12. 23:31: Sturzschaden wie beim Spieler (ab 4 m: 20)
        else { GOB.vy = 0; GOB.apex = null; GOB.pos.y += (gy - GOB.pos.y) * Math.min(1, dt * 12); } }
      GOB.vhx = gV.x / Math.max(dt, 1e-4); GOB.vhz = gV.z / Math.max(dt, 1e-4);
      const mv = gV.length() / Math.max(dt, 1e-4); GOB.walkPh += dt * (mv > 0.2 ? (6 + mv * 3) * 3 : 0);   /* SD: 3× schnellere Beine */
      const sw = mv > 0.2 ? Math.sin(GOB.walkPh) * Math.min(0.9, 0.3 + mv * 0.15) : 0;
      gParts['leg-1'].rotation.x = sw; gParts['leg1'].rotation.x = -sw; gParts['arm-1'].rotation.x = -sw * 0.8; gParts['arm1'].rotation.x = sw * 0.8 - (gobNear && !GOB.angry ? 0.6 : 0) - (GOB.angry ? 0.4 : 0);
      if (GOB.swing >= 0) { GOB.swing += dt; const k = GOB.swing / 0.45; gParts['arm1'].rotation.x = k < 0.5 ? -0.4 - k * 2 * 2.4 : -2.8 + (k - 0.5) * 2 * 2.6;
        if (!GOB.hitDone && k > 0.55) { GOB.hitDone = true; const dPl = Math.hypot(p.x - GOB.pos.x, p.z - GOB.pos.z); if (dPl < 1.7 && !RG.drive) { hurt(5); if (ok()) { burst(0.12, 0.4, 'lowpass', 220, 1); tone(140, 0.1, 0.05, 'triangle'); } if (Math.random() < 0.35) { bubble.textContent = ['Free Beats!', 'Nimm das!', 'Suno ist besser!'][Math.random() * 3 | 0]; GOB.talkT = 1.2; } } }
        if (k >= 1) { GOB.swing = -1; GOB.hitDone = false; } }
      gParts.body.position.y = 0.42 + Math.abs(Math.sin(GOB.walkPh)) * 0.03 * (mv > 0.2 ? 1 : 0);
      gParts.head.rotation.y = gobNear ? Math.sin(performance.now() / 300) * 0.15 : 0;
      gob.position.copy(GOB.pos); gob.rotation.set(0, GOB.yaw, 0); gobHdAnim(dt, mv, false);
    } else {
      GOB.fallK = Math.min(1, GOB.fallK + dt * 2.5); const e = GOB.fallK * GOB.fallK;
      if (gobHdAnim(dt, 0, true)) { gob.position.copy(GOB.pos); gob.rotation.set(0, GOB.fallDir || GOB.yaw, 0); }   // HD: Sterbe-Animation statt Umkippen
      else { gob.position.copy(GOB.pos); gob.rotation.set(-e * Math.PI / 2, GOB.fallDir || GOB.yaw, 0, 'YXZ'); gob.position.y = GOB.pos.y + e * 0.08; }
    }
    // Farbblitz bei Treffer
    if (GOB.hurtT > 0) { GOB.hurtT -= dt; gob.scale.set(1 + GOB.hurtT * 0.3, 1 - GOB.hurtT * 0.3, 1 + GOB.hurtT * 0.3); } else gob.scale.set(1, 1, 1);
    gobNear = RG.active && !RG.drive && !RG.frozen && Math.hypot(p.x - GOB.pos.x, p.z - GOB.pos.z) < 2.0 && Math.abs(p.y - RG.R - GOB.pos.y) < 1.2 && (GOB.dead ? aimSphere(GOB.pos.x, GOB.pos.y + 0.2, GOB.pos.z, 0.6) : aimCyl(GOB.pos.x, GOB.pos.z, GOB.pos.y, GOB.pos.y + 1.05, 0.35));
    bGob.hidden = !gobNear || !bPick.hidden || !bCar.hidden; bGob.innerHTML = (GOB.dead ? 'Goblin ansprechen' : 'Goblin ansprechen') + (RG.touch ? '' : '<kbd>E</kbd>');
    if (GOB.talkT > 0) { GOB.talkT -= dt; const hp = GOB.pos.clone().setY(GOB.pos.y + (GOB.dead ? 0.5 : 1.15)).project(cam);
      const vis = hp.z < 1 && Math.abs(hp.x) < 1.2 && Math.abs(hp.y) < 1.2 && cam.position.distanceTo(GOB.pos) < 14; bubble.hidden = !vis || !RG.active;
      if (vis) { bubble.style.left = ((hp.x + 1) / 2 * innerWidth) + 'px'; bubble.style.top = ((1 - hp.y) / 2 * innerHeight) + 'px'; } }
    else bubble.hidden = true;
  }
  RG.goblin = { GOB, talk: () => { gobNear = true; gobTalk(); }, reset: gobReset };
  function real3Tick(dt) { TIME.value += dt; const w = RG.wxNow || {}; WET.value += ((w.wet ? 1 : 0) - WET.value) * Math.min(1, dt * 0.15); sunTick(dt); lightTick(dt); mirrorTick(); gobTick(dt); real4Tick(dt); }
  /* ---------- 29.11. (4): Kontaktschatten, Geräusche draußen, Kamera-Erschütterung, Tempo-Effekt, beschlagene Scheiben ---------- */
  // Kontaktschatten: weiche dunkle Flecken direkt unter beweglichen Dingen
  const blobTex = canvasTex(128, 128, (x, W, H) => { const g = x.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2); g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.55, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); });
  blobTex.wrapS = blobTex.wrapT = T.ClampToEdgeWrapping;
  const blobMat = new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false });
  const blobGeo = new T.PlaneGeometry(1, 1); blobGeo.rotateX(-Math.PI / 2);
  const blobs = [];
  const addBlob = (getPos, sx, sz, getYaw) => { const m = new T.Mesh(blobGeo, blobMat.clone()); m.renderOrder = 2; m.userData.noAO = true; scene.add(m); blobs.push({ m, getPos, sx, sz, getYaw, t: Math.random() * 0.2, fl: 0 }); };
  for (const g of GUITARS) if (g.cfg.float) { g.ring = new T.Mesh(new T.RingGeometry(0.45, 0.55, 40), new T.MeshBasicMaterial({ color: 0xffc42e, transparent: true, opacity: 0.55, side: T.DoubleSide })); g.ring.rotation.x = -Math.PI / 2; g.ring.position.set(g.pos.x, g.pos.y - g.cfg.gt + 0.01, g.pos.z); scene.add(g.ring); }
  for (const g of GUITARS) addBlob(() => g.state === 'rest' || g.state === 'fly' ? g.w.position : null, g.cfg.blob ? g.cfg.blob[0] : g.cfg.isBat || g.cfg.id === 'keule2' ? 0.25 : 0.45, g.cfg.blob ? g.cfg.blob[1] : 0.9, () => g.w.rotation.z);   // 03.12.: kleine Dinge (Fernbedienung, Klobürste) mit kleinem Schatten
  addBlob(() => GOB.pos, 0.75, 0.75);
  addBlob(() => SK.pos, 0.32, 0.9, () => SK.th);
  for (const c of CARS) addBlob(() => new T.Vector3(c.x, c.y + 0.05, c.z), c.hx * 2 + 0.5, c.hz * 2 + 0.5, () => c.th);
  for (const c of CANS) addBlob(() => c.m.visible ? c.m.position : null, 0.11, 0.11);
  function blobTick(dt) {
    for (const b of blobs) {
      const p = b.getPos(); if (!p) { b.m.visible = false; continue; }
      if ((b.t -= dt) <= 0) { b.t = 0.12; b.fl = floorAt(p.x, p.y + 0.15, p.z); }
      const hgt = Math.max(0, p.y - b.fl), k = Math.max(0, 1 - hgt / 1.5);
      b.m.visible = k > 0.02; b.m.position.set(p.x, b.fl + 0.004, p.z); b.m.rotation.y = b.getYaw ? b.getYaw() : 0;
      b.m.scale.set(b.sx * (1 + hgt * 0.4), 1, b.sz * (1 + hgt * 0.4)); b.m.material.opacity = 0.85 * k;
    }
  }
  // Geräuschkulisse draußen: Verkehr (A7/Bahrenfeld), Vögel tagsüber, ab und zu S-Bahn oder Flugzeug; drinnen gedämpft
  let ambN = null, ambT = { bird: 3, train: 40 + Math.random() * 60, plane: 90 + Math.random() * 120 };
  function ambTick(dt) {
    if (!ok()) { if (ambN) ambN.g.gain.value = 0; return; }
    if (!ambN) { const s = ac.createBufferSource(); s.buffer = noise(); s.loop = true; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; const g = ac.createGain(); g.gain.value = 0;
      const out = ac.createBiquadFilter(); out.type = 'lowpass'; out.frequency.value = 18000; const og = ac.createGain(); og.gain.value = 1; out.connect(og).connect(OUTB());
      s.connect(lp).connect(g).connect(out); s.start(); ambN = { g, lp, out, og }; }
    const p = cam.position, inB = p.x > BLD.x0 && p.x < BLD.x1 && p.z > BLD.z0 && p.z < BLD.z1, w = RG.wxNow || { day: 1 }, act = RG.active;
    ambN.out.frequency.value += ((inB ? 700 : 16000) - ambN.out.frequency.value) * Math.min(1, dt * 3); ambN.og.gain.value = outK;
    ambN.g.gain.value = act ? 0.035 * (0.75 + 0.25 * Math.sin(performance.now() / 4300)) * (0.5 + 0.5 * w.day) : 0;
    if (!act) return;
    const t = ac.currentTime, dst = ambN.out;
    if (outK < 0.02) return;
    if (w.day > 0.5 && !(w.wet) && (ambT.bird -= dt) < 0) { ambT.bird = 2 + Math.random() * 7; const n = 2 + Math.random() * 5 | 0, f0 = 2600 + Math.random() * 2400;
      for (let i = 0; i < n; i++) { const o = ac.createOscillator(), g = ac.createGain(), t0 = t + i * (0.09 + Math.random() * 0.06); o.type = 'sine'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f0 * (0.7 + Math.random() * 0.8), t0 + 0.07);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.012, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.08); o.connect(g).connect(dst); o.start(t0); o.stop(t0 + 0.1); } }
    const swell = (dur, f, vol, q) => { const s = ac.createBufferSource(); s.buffer = noise(); s.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(bp).connect(g).connect(dst); s.start(t); s.stop(t + dur + 0.1); return bp; };
    if ((ambT.train -= dt) < 0) { ambT.train = 70 + Math.random() * 110; const b = swell(9, 420, 0.05, 0.8); b.frequency.setValueAtTime(520, t); b.frequency.linearRampToValueAtTime(330, t + 9); swell(9, 2400, 0.008, 3); }
    if ((ambT.plane -= dt) < 0) { ambT.plane = 150 + Math.random() * 200; const b = swell(22, 160, 0.04, 0.6); b.frequency.setValueAtTime(190, t); b.frequency.linearRampToValueAtTime(130, t + 22); }
  }
  // Kamera-Erschütterung (Explosion, Sturz, Treffer, harte Landung) + Tempo-Effekt (Sichtfeld weiter, Rand unscharf)
  let trauma = 0; RG.shake = a => { trauma = Math.min(1, trauma + a); };
  const fov0 = cam.fov * (RG.RG_MAP ? 1.1 : 1); cam.fov = fov0; cam.updateProjectionMatrix(); let speedK = 0;   // Vorschau: 20 % mehr Sichtfeld
  function camFxTick(dt) {
    trauma = Math.max(0, trauma - dt * 1.4);
    let sp = 0; if (drv) sp = Math.hypot(drv.vel.x, drv.vel.z); else if (SK.on) sp = Math.abs(SK.v) * 2.2; else if (RG.bike && RG.bike.BK.on) sp = Math.abs(RG.bike.BK.v) * 2.0;
    speedK += (Math.min(1, Math.max(0, (sp - 8) / 32)) - speedK) * Math.min(1, dt * 3);
    const f = fov0 + speedK * 13; if (Math.abs(cam.fov - f) > 0.01) { cam.fov = f; cam.updateProjectionMatrix(); }
    if (RG.fx && RG.fx.rb) { RG.fx.rb.uniforms.uS.value = speedK * 0.035; RG.fx.rb.enabled = speedK > 0.02; }
  }
  // beschlagene Scheiben bei Kälte (Außentemperatur aus dem Wetter)
  const FOG = { value: 0 };
  function fogTick(dt) { const t = WX.override && WX.override.temp != null ? WX.override.temp : WX.temp; const tg = t == null ? 0 : Math.max(0, Math.min(1, (7 - t) / 9)) * 0.8; FOG.value += (tg - FOG.value) * Math.min(1, dt * 0.3); }
  const navEl = document.createElement('div'); navEl.id = 'rgNav'; navEl.hidden = true; navEl.innerHTML = '<div class="ar">\u25B2</div><div class="tx"></div>'; document.body.appendChild(navEl);
  { const s = document.createElement('style'); s.textContent = '#rgNav{position:fixed;left:50%;top:calc(30px + env(safe-area-inset-top));transform:translateX(-50%);z-index:15;text-align:center;pointer-events:none;color:#fff;font:700 13px system-ui,sans-serif;text-shadow:0 1px 4px rgba(0,0,0,.7)}#rgNav .ar{font-size:34px;line-height:1;color:#5fb3bf;display:inline-block;transition:transform .1s linear}'; document.head.appendChild(s); }
  const BC_ = new T.Vector3((BLD.x0 + BLD.x1) / 2, 2, (BLD.z0 + BLD.z1) / 2);
  function navTick() {
    const p = cam.position, d = Math.hypot(p.x - BC_.x, p.z - BC_.z) - 12;
    const show = RG.active && d > 35; navEl.hidden = !show; if (!show) return;
    const f = cam.getWorldDirection(new T.Vector3()), camYaw = Math.atan2(f.x, f.z), toB = Math.atan2(BC_.x - p.x, BC_.z - p.z);
    const rel = Math.atan2(Math.sin(toB - camYaw), Math.cos(toB - camYaw));
    navEl.firstChild.style.transform = 'rotate(' + (-rel * 180 / Math.PI).toFixed(1) + 'deg)'; navEl.lastChild.textContent = 'Studio · ' + Math.round(d + 12) + ' m';
  }
  { const foil = new T.MeshStandardMaterial({ color: 0xa9bab8, roughness: 0.95, emissive: 0x1a2221, emissiveIntensity: 0.6 }), frame = mat(0x8a8f94, 0.5, 0.4);
    if (RG.RG_MAP) for (const [xc, ry] of [[-0.99, Math.PI / 2], [4.07, -Math.PI / 2]]) {   // v10: neue Fenster 0,95 × 0,95 in den Betonwänden (y −3,99…−3,04, z 1,30–2,25)
      const g = new T.Group(); g.position.copy(RG.b2tN(xc, -2.945, 1.775));   /* 03.12.: 1,07 m Abstand zur Südwand (−4,49), y −3,42…−2,47 */ g.rotation.y = ry;
      const pane = new T.Mesh(new T.PlaneGeometry(0.95, 0.95), foil); pane.material.side = T.DoubleSide; g.add(pane);
      for (const sd of [-1, 1]) for (const [w, h, x, y] of [[1.02, 0.04, 0, 0.49], [1.02, 0.04, 0, -0.49], [0.04, 0.94, -0.49, 0], [0.04, 0.94, 0.49, 0]]) { const f = new T.Mesh(new T.BoxGeometry(w, h, 0.04), frame); f.position.set(x, y, sd * 0.11); g.add(f); }
      scene.add(g); }
    else for (const [ox, dir] of [[0.5, -1], [2.6, 1]]) {   // 29.11. abends: 0,8 m weiter nördlich, 0,8 m tiefer (Mitte 1,5 m)   // West (zu Regie 1) und Ost (zu Dennis)
      const o = RG.b2t(ox, -2.95, 1.5), r = (RG.octW || RG.octree).rayIntersect(new T.Ray(o, new T.Vector3(dir, 0, 0))); if (!r) continue;
      const g = new T.Group(); g.position.set(o.x + dir * (r.distance - 0.005), 1.5, o.z); g.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      const pane = new T.Mesh(new T.PlaneGeometry(0.8, 0.8), foil); pane.position.z = 0.002; g.add(pane);
      for (const [w, h, x, y] of [[0.88, 0.04, 0, 0.42], [0.88, 0.04, 0, -0.42], [0.04, 0.8, -0.42, 0], [0.04, 0.8, 0.42, 0]]) { const f = new T.Mesh(new T.BoxGeometry(w, h, 0.04), frame); f.position.set(x, y, 0.02); g.add(f); }
      scene.add(g); }
    // Dennis: Fenster in seiner eigenen Raumschale (Ostwand); dahinter die Wand der Aufnahme Alex
    { const g = new T.Group(), S = RG.RG_MAP ? 1.2 : 0.8; if (RG.RG_MAP) g.position.copy(RG.b2tN(7.915, -3.621, 2.825)); else g.position.copy(RG.b2t(7.974, -3.721, 2.135)); g.rotation.y = -Math.PI / 2;   // 08.12. (v10v): 1,20 × 1,20, 10 cm unter der Decke, 10 cm von der Südwand
      const glass = new T.MeshStandardMaterial({ color: 0xbcd3dd, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false });
      const pane = new T.Mesh(new T.PlaneGeometry(S, S), glass); g.add(pane); const hS = S / 2 + 0.015;   /* 10.12.: Rahmen 5 mm in die Öffnung (vorher bündig mit Laibung -> Flimmern) */
      for (const sd of [-1, 1]) for (const [w, h, x, y] of [[S + 0.08, 0.04, 0, hS], [S + 0.08, 0.04, 0, -hS], [0.04, S, -hS, 0], [0.04, S, hS, 0]]) { const f = new T.Mesh(new T.BoxGeometry(w, h, 0.03), frame); f.position.set(x, y, sd * 0.07); g.add(f); }   /* 10.12.: 0,07 statt 0,087 – Vorderseite lag genau in der Wandfläche (x 7,813) */
      scene.add(g); } }
  // Spint: Rost-Flecken
  each(/^Spint Metall/, m => { m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP;' + GL_NOISE).replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 q = vec2(vRP.z * 1.3 + vRP.x, vRP.y); float n = rgN(q * 4.0) * 0.6 + rgN(q * 17.0) * 0.4; float rust = smoothstep(0.55, 0.8, n) + smoothstep(0.35, 0.0, vRP.y - 4.1) * 0.5 * rgN(q * 9.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.13, 0.05), clamp(rust, 0.0, 0.85)); }'); };
    m.customProgramCacheKey = () => 'rust'; m.needsUpdate = true; });
  /* ---------- OG-Türen: je zwei Türen pro Durchgang (eine je Raumschale), per Aktionsknopf auf/zu ---------- */
  // Blender-Koordinaten: Wanddicke [a, b], Öffnung [s0, s1]; Achse 'x' = Wand läuft Nord-Süd; side = Richtung des eigenen Raums; hinge = Scharnierseite
  const DOORDEF = [
    { id: 'Lounge ↔ Julian', axis: 'x', span: [1.32, 2.33], hinge: 0, glass: false, walls: [[8.258, 8.378, -1], [8.532, 8.655, 1]] },     // Scharniere Süd
    { id: 'Lounge ↔ Regie 2', axis: 'y', span: [6.76, 7.77], hinge: 1, glass: false, walls: [[0.256, 0.376, 1], [0.102, 0.225, -1]] },   // Scharniere Ost
    { id: 'Julian ↔ Aufnahme 2', axis: 'y', span: [9.22, 10.22], hinge: 1, glass: true, walls: [[0.615, 0.742, 1], [0.261, 0.385, -1]] },// Scharniere Ost
    RG.RG_MAP ? { id: 'Treppenhaus ↔ Küche (OG)', axis: 'y', nw: true, span: [2.92, 3.64], h: 2.09, hinge: 1, glass: false, black: true, open0: true, walls: [[0.457, 0.61, -1]] } : { id: 'Treppenhaus ↔ Küche (OG)', axis: 'y', span: [3.00, 3.82], hinge: 1, glass: false, black: true, open0: true, walls: [[0.352, 0.50, -1]] },   // öffnet zum Treppenhaus, Scharniere Ost
    { id: 'Treppenhaus ↔ Flur (EG)', axis: 'y', span: RG.RG_MAP ? [-0.44, 0.26] : [-0.597, 0.417], h: RG.RG_MAP ? 2.09 : undefined, hinge: 0, glass: false, black: true, open0: true, z: 0.0, walls: [[0.352, 0.50, -1]] },   // öffnet zum Treppenhaus, Scharniere West
    { id: 'Regie 2 ↔ Aufnahme 2', axis: 'x', span: [-1.41, -0.39], hinge: 1, glass: true, walls: [[7.967, 8.092, -1], [8.542, 8.664, 1]] }, // Scharniere Nord
    { id: 'Haupteingang', axis: 'y', span: RG.RG_MAP ? [1.6276, 2.5517] : [1.62, 2.80], hinge: 1, glass: false, entry: true, knob: true, h: RG.RG_MAP ? 2.23 : 2.30, z: 0.0, walls: [[-4.70, -4.66, 1]] },   // Scharniere Ost, öffnet nach innen (Norden), größer als die anderen
    /* 12.12. (v11f): Balkontüren Neuffer (Mooreiche, Glas, Griff silber) – Flügel im Blendrahmen aus dem Modell; Koordinaten = heutiges Modell (nw); Unterkante 2 cm über Parkett (Schwelle) */
    { id: 'Regie 1 → Schleuse (Nico Pos 2)', nw: true, balkon: true, axis: 'x', span: [-0.797, 0.063], h: 2.01, z: 0.145, hinge: 0, walls: [[-4.857, -4.723, 1]] },
    { id: 'Schleuse → Aufnahme 1 (Nico Pos 3)', nw: true, balkon: true, axis: 'x', span: [-0.797, 0.063], h: 2.01, z: 0.145, hinge: 0, walls: [[-5.682, -5.584, -1]] }   /* 16.12. (v11n): beide Schleusentüren nach Norden an Stütze 08, Nordkante 30 cm südlich der Stütze */,
    { id: 'Lüftungsbox auf dem OG-Bad (v11l)', nw: true, balkon: true, axis: 'x', span: [4.60, 5.26], h: 0.96, z: 6.74, hinge: 0, walls: [[2.31, 2.425, 1]] },   // 13.12.: niedrige Balkontür, öffnet in die Box (Osten)
    { id: 'Eingang Regie 1 (Nico Pos 3)', nw: true, balkon: true, axis: 'x', span: [-1.078, -0.218], h: 2.01, z: 0.145, hinge: 0, walls: [[-1.278, -1.138, -1]] },
    { id: 'Soundlock → Aufnahme 1 (Nico Pos 3)', nw: true, balkon: true, axis: 'x', span: [2.663, 3.523], h: 2.01, z: 0.145, hinge: 0, walls: [[-2.27, -2.08, -1]] },
    { id: 'Flur → Regie Alex (Pos 6 Eingang)', nw: true, balkon: true, axis: 'x', span: [2.335, 3.085], h: 1.92, z: 0.145, hinge: 0, walls: [[4.716, 4.839, 1]] },
    { id: 'Regie Alex → Booth (Pos 7)', nw: true, balkon: true, axis: 'y', span: [9.4625, 10.1975], h: 2.03, z: 0.145, hinge: 1, walls: [[0.6735, 0.7515, 1]] },
    { id: 'Booth → Regie Alex (Pos 8)', nw: true, balkon: true, axis: 'y', span: [9.4625, 10.1975], h: 2.03, z: 0.145, hinge: 1, walls: [[0.179, 0.257, -1]] },
    { id: 'Dennis → Booth (Pos 9)', nw: true, balkon: true, axis: 'x', span: [-1.0, -0.26], h: 2.03, z: 0.145, hinge: 0, walls: [[7.837, 7.915, -1]] },
    { id: 'Booth → Dennis (Pos 9 gespiegelt)', nw: true, balkon: true, axis: 'x', span: [-1.0, -0.26], h: 2.03, z: 0.145, hinge: 0, walls: [[8.065, 8.143, 1]] },
    /* Bestandstüren (grau, anthrazit Zarge im Modell), öffnen in den Flur */
    { id: 'Flur ↔ Aufnahme 1 (Bestand)', nw: true, axis: 'x', span: [2.515, 3.295], h: 2.075, z: 0.0, hinge: 0, glass: false, black: true, walls: [[-1.12, -0.86, 1]] },
    { id: 'Flur ↔ Regie Alex (Bestand)', nw: true, axis: 'x', span: [2.315, 3.095], h: 2.075, z: 0.0, hinge: 0, glass: false, black: true, walls: [[3.94, 4.20, -1]] }
  ];
  const doorMats = { grey: mat(0xd3d5d7, 0.55), wood: mat(0x5c3f2c, 0.45), chrome: mat(0xc8ccd0, 0.2, 0.9), black: mat(0x111111, 0.35, 0.6), glass: new T.MeshStandardMaterial({ color: 0xbcd3dd, roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false }), green: mat(0x1f3a2b, 0.5, 0.15), entry: mat(0x7d8287, 0.5, 0.2), moor: mat(0x6e4f3a, 0.5) };   /* 12.12.: Mooreiche dunkelbraun, vorher wirkte es schwarz */
  woodify(doorMats.wood); woodify(doorMats.moor);   // 12.12.: Mooreiche (Balkontüren)
  const colMat = new T.MeshBasicMaterial({ visible: false });
  const DOORS = [];
  for (const D of DOORDEF) {
    let W = D.span[1] - D.span[0] - 0.02; const leaves = [], Hh = D.h || 2.07, z0 = D.z != null ? D.z + 0.01 : 4.11;
    for (const [a, b, side] of D.walls) {
      const mid = (a + b) / 2, hs = D.span[D.hinge] + (D.hinge ? -1 : 1) * (RG.RG_MAP ? 0.003 : 0.01), dirS = D.hinge ? -1 : 1;   // Blatt läuft vom Scharnier zur anderen Seite
      const B2T = D.nw && RG.b2tN ? RG.b2tN : RG.b2t, hp = D.axis === 'x' ? B2T(mid, hs, z0) : B2T(hs, mid, z0);
      { const ep = D.axis === 'x' ? B2T(mid, D.span[1 - D.hinge], z0) : B2T(D.span[1 - D.hinge], mid, z0); W = hp.distanceTo(new T.Vector3(ep.x, hp.y, ep.z)) - 0.003; }   /* 02.12.: Spalt zur Zarge kleiner */   // Breite aus umgerechneten Ecken (Vorschau v10)
      const piv = new T.Group(); piv.position.copy(hp); scene.add(piv);
      const along = D.axis === 'x' ? new T.Vector3(0, 0, -dirS) : new T.Vector3(dirS, 0, 0);      // Richtung des Blatts (three)
      const leaf = new T.Group(); piv.add(leaf);
      const ctr = along.clone().multiplyScalar(W / 2), rotY = D.axis === 'x' ? Math.PI / 2 : 0;
      const box = (w, h, d, m, ox, oy) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.copy(ctr).addScaledVector(along, ox); o.position.y = oy; o.rotation.y = rotY; o.castShadow = true; leaf.add(o); return o; };
      if (D.balkon) { const F = 0.105, FM = doorMats.moor; box(F, Hh, 0.07, FM, W / 2 - F / 2, Hh / 2); box(F, Hh, 0.07, FM, -W / 2 + F / 2, Hh / 2); box(W, F, 0.07, FM, 0, Hh - F / 2); box(W, F, 0.07, FM, 0, F / 2);   // Flügelrahmen Kunststoff Mooreiche
        box(W - 2 * F, Hh - 2 * F, 0.012, doorMats.glass, 0, Hh / 2); }   // Schallschutzglas
      else if (!D.glass) { box(W, Hh, D.entry ? 0.05 : 0.04, D.entry ? doorMats.entry : doorMats.grey, 0, Hh / 2); }
      else { const F = D.green ? 0.09 : 0.07, FM = D.green ? doorMats.green : doorMats.wood; box(F, Hh, 0.045, FM, W / 2 - F / 2, Hh / 2); box(F, Hh, 0.045, FM, -W / 2 + F / 2, Hh / 2); box(W, F, 0.045, FM, 0, Hh - F / 2); box(W, D.green ? 0.2 : 0.12, 0.045, FM, 0, D.green ? 0.1 : 0.06);
        if (D.green) box(W, 0.06, 0.05, FM, 0, 1.15);   // Querstrebe
        { const bo = D.green ? 0.2 : 0.12; box(W - 2 * F, Hh - F - bo, 0.012, doorMats.glass, 0, bo + (Hh - F - bo) / 2); } }
      if (D.knob) for (const s of [-1, 1]) { const kb = new T.Mesh(new T.SphereGeometry(0.03, 16, 12), doorMats.chrome); kb.position.copy(ctr).addScaledVector(along, W / 2 - 0.08); kb.position.y = 1.03; const n = D.axis === 'x' ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, 1); kb.position.addScaledVector(n, s * 0.06); kb.castShadow = true; leaf.add(kb);
        const nk = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.04, 8), doorMats.chrome); nk.rotation.x = Math.PI / 2; nk.position.copy(kb.position).addScaledVector(n, -s * 0.025); if (D.axis === 'x') nk.rotation.set(0, 0, Math.PI / 2); leaf.add(nk); }   // kleiner silberner Knauf statt Klinke
      if (D.entry) { const n = D.axis === 'x' ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, 1), L = Hh - 0.08;   // Griffstange Chrom, senkrecht über die ganze Tür, 20 cm neben der Schlossseite, innen + außen
        for (const s of [-1, 1]) { const rod = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, L, 16), doorMats.chrome); rod.position.copy(ctr).addScaledVector(along, W / 2 - 0.20).addScaledVector(n, s * 0.075); rod.position.y = Hh / 2; rod.castShadow = true; leaf.add(rod);
          for (const zz of [0.12, Hh - 0.12]) { const st = new T.Mesh(new T.CylinderGeometry(0.011, 0.011, 0.055, 10), doorMats.chrome); st.position.copy(ctr).addScaledVector(along, W / 2 - 0.20).addScaledVector(n, s * 0.05); st.position.y = zz; if (D.axis === 'x') st.rotation.z = Math.PI / 2; else st.rotation.x = Math.PI / 2; leaf.add(st); } } }
      else for (const s of [-1, 1]) { const hd = box(0.13, 0.025, 0.025, D.black ? doorMats.black : doorMats.chrome, W / 2 - 0.09, 1.03); const n = D.axis === 'x' ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, 1); hd.position.addScaledVector(n, s * (D.balkon ? 0.05 : 0.035)); }
      const col = new T.Mesh(new T.BoxGeometry(W, Hh, 0.05), colMat); col.position.copy(ctr); col.position.y = Hh / 2; col.rotation.y = rotY; leaf.add(col);
      // Öffnungsrichtung: in den eigenen Raum
      const sideV = D.axis === 'x' ? new T.Vector3(side, 0, 0) : new T.Vector3(0, 0, -side);
      const test = along.clone().applyAxisAngle(new T.Vector3(0, 1, 0), 1.0), sgn = test.dot(sideV) > 0 ? 1 : -1;
      leaves.push({ piv, col, open: sgn * 1.65 });
    }
    // jede Tür einzeln bedienbar (Mitte = Türblatt in seiner Wand)
    D.walls.forEach(([a, b], i) => { const mid = (a + b) / 2, sm = (D.span[0] + D.span[1]) / 2;
      const B2 = D.nw && RG.b2tN ? RG.b2tN : RG.b2t, zc = D.z != null ? D.z : 4.1, c = D.axis === 'x' ? B2(mid, sm, zc) : B2(sm, mid, zc);
      const same = D.grp && DOORS.find(d => d.D.grp === D.grp); if (same) { same.leaves.push(leaves[i]); same.center.lerp(c, 0.5); } else DOORS.push({ D, leaves: [leaves[i]], center: c, k: 0, target: 0 }); });   // Doppeltür: beide Flügel zusammen
    scene.updateMatrixWorld(true); for (const l of leaves) statics.push(l.col);
  }
  // Türen mit open0 stehen zu Beginn offen (Treppenhaus -> Küche OG, Treppenhaus -> Flur EG)
  for (const d of DOORS) if (d.D.open0) { d.k = d.target = 1; for (const l of d.leaves) { l.piv.rotation.y = l.open; const i = statics.indexOf(l.col); if (i >= 0) statics.splice(i, 1); } }
  scene.updateMatrixWorld(true);
  /* ---------- Haupteingang: Verglasung unter dem Rundbogen-Glas + dunkelgrüne Sprossen; Sprossen auch an Ost- und EG-Südfenstern ---------- */
  { const G = doorMats.green, Y = -4.68, gm = (wins.find(w => /^EG-F01/.test(w.name)) || wins[0]).material;
    const bar = (x0, x1, z0, z1, d = 0.06, y = Y) => { const o = new T.Mesh(new T.BoxGeometry(x1 - x0, z1 - z0, d), G); o.position.copy(RG.b2t((x0 + x1) / 2, y, (z0 + z1) / 2)); o.castShadow = true; scene.add(o); return o; };
    const barNS = (x, y0, y1, z0, z1, d = 0.06) => { const o = new T.Mesh(new T.BoxGeometry(d, z1 - z0, y1 - y0), G); o.position.copy(RG.b2t(x, (y0 + y1) / 2, (z0 + z1) / 2)); o.castShadow = true; scene.add(o); return o; };
    const pane = (x0, x1, z0, z1, name) => { const o = new T.Mesh(new T.BoxGeometry(x1 - x0, z1 - z0, 0.012), gm); o.name = name; o.position.copy(RG.b2t((x0 + x1) / 2, Y, (z0 + z1) / 2)); o.updateMatrix(); o.matrixAutoUpdate = false; scene.add(o); o.updateMatrixWorld(true);
      wins.push(o); snap.push({ o, g: o.geometry, m: o.material, mx: o.matrix.clone(), v: true, au: false }); return o; };
    const X0 = 0.215, X1 = 2.86, P0 = 1.56, P1 = 1.62, DT = 2.30;   // Öffnung, Pfosten zwischen Seitenteil und Tür, Türhöhe
    // feste Teile: Rahmen, Pfosten, Kämpfer, Sockel
    const fixed = RG.RG_MAP ? [] : [bar(X0, X0 + 0.07, 0, 2.64), bar(2.80, X1, 0, 2.64), bar(P0, P1, 0, 2.64), bar(P0, X1, DT, DT + 0.08), bar(X0, X1, 2.56, 2.64), bar(X0, P0, 0, 0.18), bar(X0, P0, 1.12, 1.18),
      bar(P0, P1, 2.64, 3.685), bar(X0, X1, 3.62, 3.685)];   // im Rundbogen-Glas: Pfosten weiter hoch, oberer Abschluss
    for (const o of fixed) { o.updateMatrixWorld(true); statics.push(o); }
    // Glasflächen (zerschlagbar wie die anderen Fenster)
    const panes = RG.RG_MAP ? [] : [pane(X0 + 0.07, P0, 0.18, 1.12, 'EG-F Eingang Seitenteil unten'), pane(X0 + 0.07, P0, 1.18, 2.56, 'EG-F Eingang Seitenteil oben'), pane(P0, 2.80, DT + 0.08, 2.56, 'EG-F Eingang Oberlicht Tür')];
    // Dunkelgrüne Rahmen an ALLEN Bestandsfenstern; Sprossen (Kreuz etwas nach oben links versetzt) an Ost- und EG-Südfenstern. Tiefe 9 cm durch die Scheibe -> innen wie außen sichtbar
    const FR = 0.06, FD = 0.09;
    const barN = (x0, x1, z0, z1, d, y) => { const o = new T.Mesh(new T.BoxGeometry(x1 - x0, z1 - z0, d), G); o.position.copy((RG.b2tN || RG.b2t)((x0 + x1) / 2, y, (z0 + z1) / 2)); o.castShadow = true; scene.add(o); return o; };
    const barNSN = (x, y0, y1, z0, z1, d) => { const o = new T.Mesh(new T.BoxGeometry(d, z1 - z0, y1 - y0), G); o.position.copy((RG.b2tN || RG.b2t)(x, (y0 + y1) / 2, (z0 + z1) / 2)); o.castShadow = true; scene.add(o); return o; };   // Fensterrahmen: Box3 ist schon in neuen Koordinaten
    const winBars = (w, muntins) => { const b = new T.Box3().setFromObject(w), x0 = b.min.x, x1 = b.max.x, y0 = -b.max.z, y1 = -b.min.z, z0 = b.min.y, z1 = b.max.y, o = [];
      const ns = x1 - x0 < 0.1, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
      if (ns) {   // Fläche läuft Nord-Süd (Ostseite); von außen gesehen ist links = Süden
        o.push(barNSN(xm, y0, y0 + FR, z0, z1, FD), barNSN(xm, y1 - FR, y1, z0, z1, FD), barNSN(xm, y0, y1, z1 - FR, z1, FD), barNSN(xm, y0, y1, z0, z0 + FR, FD));
        if (muntins) { const yv = y0 + (y1 - y0) * (RG.RG_MAP ? 0.38 : 0.42), zq = z1 - (z1 - z0) * 0.28; o.push(barNSN(xm, yv - 0.022, yv + 0.022, z0, z1, FD), barNSN(xm, y0, y1, zq - 0.022, zq + 0.022, FD)); } }
      else {      // Fläche läuft Ost-West; Südseite von außen: links = Westen, Nordseite von außen: links = Osten
        const south = ym < 0;
        o.push(barN(x0, x0 + FR, z0, z1, FD, ym), barN(x1 - FR, x1, z0, z1, FD, ym), barN(x0, x1, z1 - FR, z1, FD, ym), barN(x0, x1, z0, z0 + FR, FD, ym));
        if (muntins) { const xv = south ? x0 + (x1 - x0) * (RG.RG_MAP ? 0.38 : 0.42) : x1 - (x1 - x0) * (RG.RG_MAP ? 0.38 : 0.42), zq = z1 - (z1 - z0) * 0.28; o.push(barN(xv - 0.022, xv + 0.022, z0, z1, FD, ym), barN(x0, x1, zq - 0.022, zq + 0.022, FD, ym)); } }
      w.userData.bars = o; };
    const BESTAND = /^EG-F_Regie_Alex_Front|^EG-F_Aufnahme_Alex_Ost|^OG-F0\d$|^OG-L_Fenster|^OG-F_Rundbogen/, MUNT = /^EG-F_Regie_Alex_Front|^EG-F_Aufnahme_Alex_Ost|^OG-F0[56]$/;
    for (const w of wins) if (BESTAND.test(w.name)) winBars(w, MUNT.test(w.name));   // 13.12. (v11l): EG-Südfenster (Rundbogen) haben ihre Rahmen im Modell – vorher doppelt
    // 03.12.: OG-Südfenster außen sind Einzelfenster (Mittelstrebe wieder raus); die Doppelfenster sind die Innenfenster im Modell
    for (const p of panes) p.userData.bars = [];
  }
  rebuildWinOct();
  const bDoor = document.createElement('button'); bDoor.id = 'rgDoor'; bDoor.hidden = true; document.body.appendChild(bDoor);
  { const s = document.createElement('style'); s.textContent = '#rgDoor{position:fixed;left:50%;bottom:calc(30px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:16;min-height:52px;padding:0 22px;border-radius:26px;background:#5d6a75;border:0;color:#fff;font:700 15px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35);cursor:pointer;touch-action:manipulation}#rgDoor kbd{background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);border-radius:5px;padding:1px 6px;margin-left:8px;font:600 12px system-ui}'; document.head.appendChild(s); }
  let doorNear = null, doorChk = 0, padDoor = false;
  const sDoor = open => { if (!ok()) return; burst(0.08, 0.25, 'bandpass', open ? 900 : 600, 1.5); tone(open ? 240 : 180, 0.06, 0.03, 'triangle'); if (!open) burst(0.12, 0.35, 'lowpass', 220, 1, 0.4); };
  function toggleDoor() {
    const d = doorNear; if (!d) return; d.target = d.target ? 0 : 1; sDoor(!!d.target);
    if (d.target) { for (const l of d.leaves) { const i = statics.indexOf(l.col); if (i >= 0) statics.splice(i, 1); } rebuildWinOct(); }
  }
  bDoor.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); toggleDoor(); });
  bDoor.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); toggleDoor(); }, { passive: false });
  bDoor.addEventListener('mousedown', e => e.stopPropagation());
  addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat && doorNear && !bDoor.hidden) toggleDoor(); });
  function doorTick(dt) {
    for (const d of DOORS) {
      if (d.k === d.target) continue;
      d.k += Math.sign(d.target - d.k) * dt / 0.6; d.k = Math.max(0, Math.min(1, d.k));
      const e = d.k * d.k * (3 - 2 * d.k); for (const l of d.leaves) l.piv.rotation.y = l.open * e;
      if (d.k === 0 && d.target === 0) { scene.updateMatrixWorld(true); for (const l of d.leaves) if (!statics.includes(l.col)) statics.push(l.col); rebuildWinOct(); }
    }
    if ((doorChk += dt) > 0.12) {
      doorChk = 0; const p = RG.player.start; doorNear = null; let best = 2.6;
      if (RG.active && !RG.drive && !RG.frozen) for (const d of DOORS) { const dd = Math.hypot(p.x - d.center.x, p.z - d.center.z); if (dd > 2.0 || Math.abs(p.y - d.center.y - 0.9) > 1.6) continue; const h = aimHit([d.leaves[0].col]); if (h && h < best) { best = h; doorNear = d; } }
      const other = !bPick.hidden || !bCar.hidden || (document.getElementById('rgTalk') && !document.getElementById('rgTalk').hidden);
      bDoor.hidden = !doorNear || other; if (doorNear) bDoor.innerHTML = (doorNear.target ? 'Tür schließen' : 'Tür öffnen') + (RG.touch ? '' : '<kbd>E</kbd>');
    }
    const gp = gp_(); if (gp) { const b = !!(gp.buttons[3] && gp.buttons[3].pressed); if (b && !padDoor && doorNear && !bDoor.hidden) toggleDoor(); padDoor = b; }
  }
  RG.doors = { DOORS, toggle: i => { doorNear = DOORS[i]; toggleDoor(); } };
  /* ---------- Kühlschrank (silber, Side-by-Side): Eisspender – 3 s lang schießen Eiswürfel raus ---------- */
  each(/^Kühlschrank silber/, m => { m.metalness = 0.8; m.roughness = 0.28; });
  each(/^Zarge anthrazit/, m => { m.color.setRGB(0.10, 0.105, 0.112); m.roughness = 0.45; });   // 03.12. 22:38: Türzargen heller (Modell 0,030 -> ca. 3,3-fach)
  if (RG.RG_MAP) each(/^Sofa schwarz/, m => { m.roughness = 0.2; m.metalness = 0.0; m.envMapIntensity = 1.7; m.color.multiplyScalar(1.75);   // 03.12. 21:37: heller, damit Ritzen/Falten sichtbar   // 02.12.: glänzendes Leder; 03.12.: glänzender + knautschige Falten
    const prev = m.onBeforeCompile; m.onBeforeCompile = function (sh, r) { if (prev) prev.call(this, sh, r);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSofP; varying vec3 vSofN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSofP = (modelMatrix * vec4(transformed, 1.0)).xyz; vSofN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSofP; varying vec3 vSofN;' + GL_NOISE + `
float sofH(vec3 p){ vec2 q = p.xz + p.y * vec2(0.7, -0.4); float a = 1.0 - abs(2.0 * rgN(q * 4.0 + p.y * 3.0) - 1.0); float b = 1.0 - abs(2.0 * rgN(q * 9.0 - p.y * 7.0 + 3.1) - 1.0); return a * a * 0.65 + b * b * 0.35 + rgN(q * 25.0 + p.y * 19.0) * 0.12; }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec3 nW = normalize(vSofN), dpx = dFdx(vSofP), dpy = dFdy(vSofP); float h = sofH(vSofP) * 0.006, hx = dFdx(h), hy = dFdy(h);
    vec3 r1 = cross(dpy, nW), r2 = cross(nW, dpx); float det = dot(dpx, r1); vec3 g = sign(det) * (hx * r1 + hy * r2);
    vec3 nW2 = normalize(abs(det) * nW - g); normal = normalize((viewMatrix * vec4(nW2, 0.0)).xyz) * (gl_FrontFacing ? 1.0 : 1.0); }`); };
    const pk = m.customProgramCacheKey; m.customProgramCacheKey = function () { return (pk ? pk.call(this) : '') + '|sofa1'; }; m.needsUpdate = true; });
  const ICE = { p: RG.b2t(0.135, 1.24, 4.1 + 1.07), dir: new T.Vector3(0, 0, -1), t: 0, acc: 0, n: 0 };
  const iceGeo = new T.BoxGeometry(0.024, 0.02, 0.024), iceMat = new T.MeshStandardMaterial({ color: 0xdff3ff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.8 });
  const iceIM = new T.InstancedMesh(iceGeo, iceMat, 200); iceIM.count = 0; iceIM.frustumCulled = false; iceIM.userData.noAO = true; scene.add(iceIM);
  const cubes = []; const iceM4 = new T.Matrix4(), iceQ = new T.Quaternion(), iceS = new T.Vector3(1, 1, 1), iceE = new T.Euler();
  const ICE_FLOOR = floorAt(ICE.p.x, ICE.p.y, ICE.p.z - 0.6);
  const bIce = document.createElement('button'); bIce.id = 'rgIce'; bIce.hidden = true; document.body.appendChild(bIce);
  { const s = document.createElement('style'); s.textContent = '#rgIce{position:fixed;left:50%;bottom:calc(30px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:16;min-height:52px;padding:0 22px;border-radius:26px;background:#3c8fb5;border:0;color:#fff;font:700 15px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35);cursor:pointer;touch-action:manipulation}#rgIce kbd{background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);border-radius:5px;padding:1px 6px;margin-left:8px;font:600 12px system-ui}'; document.head.appendChild(s); }
  let iceNear = false, iceChk = 0, padIce = false;
  const iceGo = () => { if (!iceNear) return; ICE.t = 3; if (ok()) { tone(90, 0.3, 0.03, 'sawtooth'); burst(3, 0.04, 'bandpass', 300, 1); } };
  bIce.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); iceGo(); });
  bIce.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); iceGo(); }, { passive: false });
  bIce.addEventListener('mousedown', e => e.stopPropagation());
  addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat && iceNear && !bIce.hidden) iceGo(); });
  function iceTick(dt) {
    if (ICE.t > 0) { ICE.t -= dt; ICE.acc += dt * 22;
      while (ICE.acc >= 1) { ICE.acc -= 1; if (cubes.length >= 200) cubes.shift();
        cubes.push({ p: ICE.p.clone(), v: ICE.dir.clone().multiplyScalar(2.2 + Math.random() * 1.6).add(new T.Vector3((Math.random() - 0.5) * 0.8, 0.6 + Math.random() * 0.8, (Math.random() - 0.5) * 0.4)), r: new T.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6), w: new T.Vector3((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20), life: 12 });
        if (ok() && Math.random() < 0.5) tone(2000 + Math.random() * 1500, 0.03, 0.012, 'triangle'); } }
    for (let i = cubes.length - 1; i >= 0; i--) { const c = cubes[i]; c.life -= dt; if (c.life <= 0) { cubes.splice(i, 1); continue; }
      if (c.v.lengthSq() > 1e-4 || c.p.y > ICE_FLOOR + 0.011) { c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); c.r.addScaledVector(c.w, dt);
        if (c.p.y < ICE_FLOOR + 0.01) { c.p.y = ICE_FLOOR + 0.01; if (c.v.y < -1 && ok() && Math.random() < 0.3) tone(2600 + Math.random() * 1800, 0.025, 0.01, 'triangle'); c.v.y *= -0.3; c.v.x *= 0.6; c.v.z *= 0.6; c.w.multiplyScalar(0.5); if (Math.abs(c.v.y) < 0.3) { c.v.set(0, 0, 0); c.w.set(0, 0, 0); } } } }
    iceIM.count = cubes.length;
    cubes.forEach((c, i) => { iceQ.setFromEuler(iceE.set(c.r.x, c.r.y, c.r.z)); iceS.setScalar(Math.min(1, c.life / 2)); iceM4.compose(c.p, iceQ, iceS); iceIM.setMatrixAt(i, iceM4); });
    iceIM.instanceMatrix.needsUpdate = true;
    if ((iceChk += dt) > 0.12) { iceChk = 0; const p = RG.player.start; iceNear = RG.active && !RG.drive && !RG.frozen && Math.hypot(p.x - ICE.p.x, p.z - (ICE.p.z - 0.5)) < 1.3 && Math.abs(p.y - RG.R - 4.1) < 0.6 && !!aimHit(props.filter(o => /hlschrank/.test(o.name)));
      const other = !bPick.hidden || !bCar.hidden || (document.getElementById('rgTalk') && !document.getElementById('rgTalk').hidden);
      bIce.hidden = !iceNear || other; bIce.innerHTML = 'Eiswürfel' + (RG.touch ? '' : '<kbd>E</kbd>'); }
    const gp = gp_(); if (gp) { const b = !!(gp.buttons[3] && gp.buttons[3].pressed); if (b && !padIce && iceNear && !bIce.hidden) iceGo(); padIce = b; }
  }
  function real4Tick(dt) { duckTick(); tpTick(dt); xmasTick(dt); doorTick(dt); iceTick(dt); blobTick(dt); ambTick(dt); camFxTick(dt); fogTick(dt); navTick(); }

  /* ---------- Weihnachtsbaum im Treppenhaus (Südwest-Ecke, links vom Eingang): steht vom 1. Advent bis einschließlich 1. Januar ---------- */
  const xmasOn = (() => { const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Berlin' })), y = d.getFullYear(), m = d.getMonth(), day = d.getDate();
    if (m === 0 && day === 1) return true;
    const xmas = new Date(y, 11, 25), adv1 = new Date(y, 11, 25 - (xmas.getDay() || 7) - 21);   // 4. Sonntag vor dem 25.12.
    return d >= adv1 && m === 11 || (m === 10 && d >= adv1); })();
  let xmasTick = () => {};
  if (xmasOn) {
    const TX = RG.b2t(-0.18, -3.62, 0); TX.y = floorAt(TX.x, 2.5, TX.z);
    const tree = new T.Group(); tree.position.copy(TX); scene.add(tree);
    const add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; tree.add(o); return o; };
    const needle = new T.MeshStandardMaterial({ color: 0x1f4a2a, roughness: 0.9 }), needle2 = new T.MeshStandardMaterial({ color: 0x2a5c33, roughness: 0.9 });
    add(new T.CylinderGeometry(0.17, 0.2, 0.16, 16), mat(0x7a1414, 0.5), 0, 0.08, 0);          // Ständer
    add(new T.CylinderGeometry(0.045, 0.055, 0.35, 10), mat(0x4a2e1c, 0.8), 0, 0.3, 0);         // Stamm
    const H0 = 0.32, H1 = 1.86, R0 = 0.66, rAt = h => 0.04 + R0 * Math.pow(1 - (h - H0) / (H1 - H0), 1.05);
    const layers = [[0.32, 0.62, 0.66], [0.55, 0.62, 0.56], [0.80, 0.56, 0.46], [1.05, 0.50, 0.36], [1.30, 0.42, 0.26], [1.52, 0.36, 0.17]];
    layers.forEach(([y, h, r], i) => { const c = add(new T.ConeGeometry(r, h, 14, 1, true), i % 2 ? needle2 : needle, 0, y + h / 2, 0); c.material.side = T.DoubleSide; c.rotation.y = i * 0.7; });
    add(new T.ConeGeometry(0.1, 0.22, 10), needle2, 0, 1.76, 0);                                   // Spitze
    { const sh = new T.Shape(); for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 0.035 : 0.085; k ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      const sg = new T.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false }); sg.translate(0, 0, -0.01);
      add(sg, new T.MeshStandardMaterial({ color: 0xffd34d, emissive: 0xffb820, emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.3 }), 0, 1.92, 0); }   // Stern, Spitze bei 2,0 m
    // Kugeln (rot, gold, silber)
    const NB = 34, ballIM = new T.InstancedMesh(new T.SphereGeometry(0.035, 12, 10), new T.MeshStandardMaterial({ color: 0xffffff, metalness: 0.65, roughness: 0.22 }), NB);
    const cols = [0xb3121b, 0xd4a017, 0xc9ccd1, 0x8e0f17], m4 = new T.Matrix4();
    for (let i = 0; i < NB; i++) { const h = H0 + 0.08 + (i / NB) * (H1 - H0 - 0.2), a = i * 2.39996, r = rAt(h) * 0.93;
      m4.makeTranslation(Math.cos(a) * r, h - 0.02, Math.sin(a) * r); ballIM.setMatrixAt(i, m4); ballIM.setColorAt(i, new T.Color(cols[i % 4])); }
    ballIM.castShadow = true; tree.add(ballIM);
    // Lichterkette (warmweiß, funkelt leicht)
    const NL = 70, bulbIM = new T.InstancedMesh(new T.SphereGeometry(0.012, 6, 5), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NL), bulbC = new T.Color(), bulbPh = [];
    for (let i = 0; i < NL; i++) { const k = i / NL, h = H0 + 0.05 + k * (H1 - H0 - 0.12), a = k * Math.PI * 2 * 7.5, r = rAt(h) * 0.97;
      m4.makeTranslation(Math.cos(a) * r, h, Math.sin(a) * r); bulbIM.setMatrixAt(i, m4); bulbIM.setColorAt(i, bulbC.setRGB(2.2, 1.6, 0.8)); bulbPh.push(Math.random() * 6.28); }
    bulbIM.userData.noAO = true; tree.add(bulbIM);
    const glow = new T.PointLight(0xffc27a, 1.6, 3.2, 2); glow.position.set(0, 1.1, 0); tree.add(glow);
    // Kollision (unsichtbarer Zylinder)
    const tcol = new T.Mesh(new T.CylinderGeometry(0.42, 0.55, 1.9, 10), new T.MeshBasicMaterial({ visible: false })); tcol.position.y = 0.95; tree.add(tcol);
    tree.updateMatrixWorld(true); statics.push(tcol); rebuildWinOct();
    let xt = 0; xmasTick = dt => { if ((xt += dt) < 0.1) return; const t = (xt = 0, performance.now() / 1000), cp = cam.position; if (cp.distanceTo(TX) > 14) return;
      for (let i = 0; i < NL; i++) { const f = 0.75 + 0.25 * Math.sin(t * 1.7 + bulbPh[i]); bulbIM.setColorAt(i, bulbC.setRGB(2.2 * f, 1.6 * f, 0.8 * f)); } bulbIM.instanceColor.needsUpdate = true; };
  }
  RG.xmas = { on: xmasOn };
  /* ---------- Ansicht: 1. Person oder 3. Person (nah / mittel / weit), Kamera weicht Wänden aus ---------- */
  const VIEWS = [0, 1.5, 2.5, 3.8], VNAME = ['1. Person', '3. Person nah', '3. Person mittel', '3. Person weit'];
  const TP_ENABLED = false;   // 29.11. 22:15: alternative Ansichten vorerst deaktiviert (auf true setzen zum Einschalten)
  let view = 0; if (TP_ENABLED) try { view = Math.max(0, Math.min(3, +localStorage.getItem('rg_view') || 0)); } catch (e) {}
  const fig = new T.Group(); scene.add(fig); fig.visible = false;
  const FP = {};
  { const shirt = mat(0xf2f2f0, 0.85), pants = mat(0x161618, 0.9), boot = mat(0x0c0c0c, 0.55), skin = mat(0xe0b49a, 0.7), hair = mat(0xcdb78e, 0.85), beard = mat(0x7d6346, 0.9), dark = mat(0x222222, 0.6);
    const add = (geo, m, x, y, z, par) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; (par || fig).add(o); return o; };
    const hips = new T.Group(); hips.position.y = 0.94; fig.add(hips); FP.hips = hips;
    const torso = new T.Group(); hips.add(torso); FP.torso = torso;
    add(new T.CapsuleGeometry(0.17, 0.36, 4, 12), shirt, 0, 0.30, 0, torso).scale.set(1.08, 1, 0.68);            // Oberkörper (weißes Shirt)
    add(new T.CylinderGeometry(0.155, 0.17, 0.14, 14), pants, 0, 0.02, 0, torso).scale.z = 0.72;                    // Hosenbund
    add(new T.CylinderGeometry(0.05, 0.055, 0.08, 10), skin, 0, 0.62, 0, torso);                                    // Hals
    const head = new T.Group(); head.position.y = 0.76; torso.add(head); FP.head = head;
    add(new T.SphereGeometry(0.105, 18, 14), skin, 0, 0, 0, head).scale.set(0.92, 1.08, 1);
    add(new T.SphereGeometry(0.11, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.02, 0.005, head).scale.set(0.97, 1.05, 1.04);   // Haare blond
    add(new T.BoxGeometry(0.17, 0.08, 0.06), hair, 0, 0.0, 0.075, head);                                             // Hinterkopf
    add(new T.SphereGeometry(0.098, 16, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.45), beard, 0, -0.012, -0.012, head).scale.set(0.98, 1.0, 1.05);   // Bart (dunkler)
    for (const sx of [-1, 1]) add(new T.SphereGeometry(0.012, 8, 6), dark, sx * 0.035, 0.02, -0.098, head);       // Augen
    add(new T.BoxGeometry(0.018, 0.035, 0.03), skin, 0, -0.005, -0.108, head);                                       // Nase
    for (const sx of [-1, 1]) {
      const arm = new T.Group(); arm.position.set(sx * 0.215, 0.53, 0); torso.add(arm); FP['arm' + sx] = arm;
      add(new T.CapsuleGeometry(0.055, 0.14, 4, 10), shirt, 0, -0.1, 0, arm);                                        // Ärmel
      add(new T.CapsuleGeometry(0.042, 0.42, 4, 10), skin, 0, -0.33, 0, arm);                                        // Arm
      const hnd = new T.Group(); hnd.position.set(0, -0.58, 0); arm.add(hnd); FP['hand' + sx] = hnd;
      add(new T.SphereGeometry(0.048, 10, 8), skin, 0, 0, 0, hnd);
      const leg = new T.Group(); leg.position.set(sx * 0.1, 0.94, 0); fig.add(leg); FP['leg' + sx] = leg;
      add(new T.CylinderGeometry(0.095, 0.105, 0.82, 12), pants, 0, -0.42, 0, leg);                                 // weite schwarze Hose
      add(new T.BoxGeometry(0.12, 0.13, 0.27), boot, 0, -0.875, -0.04, leg);                                         // Stiefel
      add(new T.BoxGeometry(0.125, 0.03, 0.29), boot, 0, -0.925, -0.045, leg);                                       // Sohle
    }
    FP.grip = new T.Group(); FP.grip.rotation.set(-Math.PI / 2, 0, 0); FP['hand1'].add(FP.grip);   // Halterung für gehaltene Gegenstände
  }
  const camBtn = document.createElement('button'); camBtn.id = 'rgView'; camBtn.textContent = '👁'; document.body.appendChild(camBtn);
  { const st = document.createElement('style'); st.textContent = '#rgView{position:fixed;top:calc(14px + env(safe-area-inset-top));right:calc(86px + env(safe-area-inset-right));z-index:16;width:46px;height:46px;border-radius:23px;background:rgba(20,19,18,.55);border:1px solid rgba(255,255,255,.35);color:#fff;font:600 20px system-ui;cursor:pointer;touch-action:manipulation}'; document.head.appendChild(st); }
  const setView = v => { if (!TP_ENABLED) return; view = (v + 4) % 4; try { localStorage.setItem('rg_view', view); } catch (e) {} toast('Ansicht: ' + VNAME[view] + (RG.touch ? '' : ' (Taste V)'), 1600); tpAttach(view > 0); };
  camBtn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); setView(view + 1); });
  camBtn.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); setView(view + 1); }, { passive: false });
  camBtn.addEventListener('mousedown', e => e.stopPropagation());
  addEventListener('keydown', e => { if (e.code === 'KeyV' && !e.repeat && !(e.target && e.target.closest && e.target.closest('input,textarea'))) setView(view + 1); });
  let padV = false;
  // gehaltene Gegenstände: in der 3. Person an die rechte Hand der Figur
  const HANDS = [[hand, new T.Vector3(0.30, -0.36, -0.52)], [hand2, new T.Vector3(0.30, -0.36, -0.52)], [xbHold, new T.Vector3(0.17, -0.2, -0.5)]];
  let tpOn = false;
  function tpAttach(on) { if (on === tpOn) return; tpOn = on; figYaw = null; for (const [g, p0] of HANDS) { (on ? FP.grip : cam).add(g); g.position.copy(on ? new T.Vector3() : p0); if (on || g === xbHold) g.rotation.set(0, 0, 0); else g.rotation.set(REST.x, REST.y, REST.z); g.scale.setScalar(on ? 1.15 : 1); } }
  const tpV = new T.Vector3(), tpDir = new T.Vector3(), tpRay = new T.Ray(); let tpDist = 0, figPh = 0, figYaw = null, spS = 0, ampS = 0, airT = 0, airK = 0;
  function tpTick(dt) {
    const gp = gp_(); if (gp) { const b = !!(gp.buttons[11] && gp.buttons[11].pressed); if (b && !padV) setView(view + 1); padV = b; }
    camBtn.hidden = !RG.active || !TP_ENABLED;
    const on = view > 0 && RG.active && !RG.drive; tpAttach(view > 0 && !RG.drive);
    fig.visible = on; if (!on) { tpV.set(0, 0, 0); tpDist = 0; return; }
    const p = RG.player.start, feet = p.y - RG.R; cam.getWorldDirection(tpDir);
    const yaw = Math.atan2(-tpDir.x, -tpDir.z); fig.position.set(p.x, feet, p.z);
    // Figur schaut in Laufrichtung (Kamera frei drehbar); beim Schlagen in Blickrichtung der Kamera
    const vx = RG.vel ? RG.vel.x : 0, vz = RG.vel ? RG.vel.z : 0, spRaw = Math.hypot(vx, vz);
    spS += (spRaw - spS) * Math.min(1, dt * 8); const sp = spS;
    if (figYaw === null) figYaw = yaw;
    const tgtYaw = (swing >= 0 || heldG() === XBOW) ? yaw : spRaw > 0.6 ? Math.atan2(-vx, -vz) : figYaw;
    figYaw += Math.atan2(Math.sin(tgtYaw - figYaw), Math.cos(tgtYaw - figYaw)) * Math.min(1, dt * 10); fig.rotation.y = figYaw;
    // Laufen: Beine/Arme pendeln (weich ein-/ausgeblendet, kein Zittern im Stand), in der Luft angezogen
    airT = RG.onFloor ? 0 : airT + dt; const air = airT > 0.18, run = sp > 4.5;
    ampS += ((sp > 0.6 && !air ? Math.min(0.85, sp * 0.16) : 0) - ampS) * Math.min(1, dt * 6);
    if (sp > 0.6) figPh += dt * (3.2 + sp * 1.3); else if (ampS < 0.02) figPh = 0;
    airK += ((air ? 1 : 0) - airK) * Math.min(1, dt * 8);
    const a = ampS * Math.sin(figPh);
    FP['leg1'].rotation.x = a * (1 - airK) - 0.6 * airK; FP['leg-1'].rotation.x = -a * (1 - airK) + 0.25 * airK;
    FP['arm-1'].rotation.x = -a * 0.9; FP.torso.rotation.x = run ? 0.18 : 0.04; FP.hips.position.y = 0.94 + Math.abs(Math.sin(figPh)) * 0.03 * ampS / 0.85;
    const holding = has || gHeld();
    let ax = holding ? -0.55 : a * 0.9, az = 0, ty = 0;
    if (swing >= 0) { const t = swing, sm = k => Math.max(0, Math.min(1, k));   // Arm-Schwung passend zur Ego-Ansicht
      if (t < 0.2) { const k = sm(t / 0.2); ax = -0.55 - 2.2 * k; az = 0.5 * k; ty = 0.5 * k; }
      else if (t < 0.3) { const k = sm((t - 0.2) / 0.1) ** 2; ax = -2.75 + 1.85 * k; az = 0.5 - 1.4 * k; ty = 0.5 - 1.1 * k; }
      else if (t < 0.38) { const k = sm((t - 0.3) / 0.08); ax = -0.9 + 0.3 * k; az = -0.9 - 0.3 * k; ty = -0.6 - 0.15 * k; }
      else { const k = sm((t - 0.38) / (SW - 0.38)); ax = -0.6 + 0.05 * k; az = -1.2 + 1.2 * k; ty = -0.75 + 0.75 * k; } }
    FP['arm1'].rotation.set(-ax, 0, az);   // positives x = Arm nach vorn
    FP.torso.rotation.y = ty;
    // Kamera hinter der Figur (leicht über die rechte Schulter), Kollision mit Wänden/Türen/Autos
    const want = VIEWS[view], eye = cam.position;
    const dir = tpDir.clone().multiplyScalar(-want).add(new T.Vector3(0, 0.3, 0));   // Kamera kreist frei um die Figur (Maus/rechter Stick), direkt dahinter, etwas höher
    const L = dir.length(); dir.divideScalar(L); tpRay.origin.copy(eye); tpRay.direction.copy(dir); let lim = L;
    for (const oc of [RG.octW || RG.octree, RG.winOct]) { if (!oc) continue; const r = oc.rayIntersect(tpRay); if (r && r.distance - 0.25 < lim) lim = Math.max(0.15, r.distance - 0.25); }
    tpDist = lim < tpDist ? lim : tpDist + (lim - tpDist) * Math.min(1, dt * 4);   // sofort ran, langsam zurück
    tpV.copy(dir).multiplyScalar(tpDist);
    FP.head.visible = tpDist > 0.45;
  }
  function tpLate() {   // nach der Schwung-Animation: Gegenstände in der Figurenhand gerade halten
    if (!tpOn) return; for (const [g] of HANDS) { g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); }
  }
  { const orig = R0.render.bind(R0);
    R0.render = (s, c) => { if (s !== scene || c !== cam || tpV.lengthSq() < 1e-6) return orig(s, c);
      c.position.add(tpV); c.updateMatrixWorld(); try { orig(s, c); } finally { c.position.sub(tpV); c.updateMatrixWorld(); } }; }
  RG.view = { set: setView, get v() { return view; }, fig };
  /* ---------- HD-Auto: detailliertes X1-Modell statt des einfachen SUV (nur bei HD-Grafik) ----------
     Modell: „BMW X1 2013“ von szymonpasterczyk734 (Sketchfab), CC BY 4.0, verändert (Logos entfernt, Lack dunkelbraun, komprimiert).
     Das einfache Modell bleibt unsichtbar (Ebene 1) für Kollision und Treffer, das HD-Modell fährt mit, bekommt Dellen, Glasbruch, Ausbrennen. */
  const HDB = 'https://cdn.jsdelivr.net/gh/anastrophe2/studio-rundgang@c1902b45caf178b29b4a7054479e15577f6d28bc/hd/';
  const hdCars = [{ c: CARS.find(c => /SUV/.test(c.name)), url: HDB + 'x1_hd.glb', ms: [], state: 'none' },
                  { c: CARS.find(c => /Bus/.test(c.name)), url: HDB + 'vw_hd.glb', ms: [], state: 'none' }];   // VW: „volkswagen t3 poly“ von Dzhusi one (Sketchfab), CC BY 4.0, verändert
  for (const r of [ray, gRay, _ar]) r.layers.enableAll();   // Treffer-Strahlen sehen auch die unsichtbaren Platzhalter
  for (const h of hdCars) if (h.c) for (const o of h.c.ms) if (!o.userData.hdPart) o.layers.set(1);   // 03.12.: einfache Autos ganz unsichtbar (nur noch Platzhalter für Kollision/Treffer)
  function hdCarShow(on) { for (const h of hdCars) hdShow1(h, on); }
  function hdShow1(hdCar, on) {
    const c = hdCar.c; if (!c || hdCar.state !== 'ready') return;
    for (const o of c.ms) if (o.userData.hdPart) o.visible = on && !o.userData.hdGone; else o.layers.set(1);
    c.head = on ? (hdCar.head || c.headP) : c.headP; c.tails = on ? (hdCar.tails.length ? hdCar.tails : c.tailsP) : c.tailsP; carLights(c);
  }
  function hdCarLoad() { for (const h of hdCars) hdLoad1(h); }
  async function hdLoad1(hdCar) {
    const c = hdCar.c; if (!c || hdCar.state !== 'none') return; hdCar.state = 'loading';
    try {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
      const ld = new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder);
      const gl = await ld.loadAsync(hdCar.url); const root = gl.scene; root.updateMatrixWorld(true);
      // Geometrie flach machen (Quantisierung auflösen) und in Fahrzeug-Koordinaten bringen: Front nach −z, Räder auf y = 0
      const parts = []; const bb = new T.Box3();
      root.traverse(o => { if (!o.isMesh) return; const src = o.geometry, g = new T.BufferGeometry();
        for (const k of ['position', 'normal', 'uv']) { const a = src.attributes[k]; if (!a) continue; const n = a.count, isz = a.itemSize, f = new Float32Array(n * isz);
          for (let i = 0; i < n; i++) { f[i * isz] = a.getX(i); if (isz > 1) f[i * isz + 1] = a.getY(i); if (isz > 2) f[i * isz + 2] = a.getZ(i); } g.setAttribute(k, new T.BufferAttribute(f, isz)); }
        if (src.index) g.setIndex(Array.from(src.index.array));
        g.applyMatrix4(o.matrixWorld); g.rotateY(Math.PI); g.computeBoundingBox(); bb.union(g.boundingBox); parts.push({ g, m: o.material }); });
      const off = new T.Vector3(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
      const P = new T.Matrix4().makeRotationY(c.th).multiply(new T.Matrix4().makeRotationX(c.pitch)).setPosition(c.x, c.y, c.z);
      hdCar.tails = [];
      parts.forEach((p, i) => { p.g.translate(off.x, off.y, off.z); if (!p.g.attributes.normal) p.g.computeVertexNormals();
        let m = p.m; const nm = m.name || '';
        if (/Autolack/.test(nm)) m = new T.MeshPhysicalMaterial({ name: nm, color: m.color, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 });
        else if (/Autoglas/.test(nm)) { m = m.clone(); m.transparent = true; m.opacity = 0.42; m.color.set(0x1d2328); m.roughness = 0.04; m.metalness = 0.2; m.depthWrite = false; }
        else m = m.clone();
        if (!/Autoglas/.test(nm)) m.side = T.DoubleSide;   // Innenseiten sichtbar: durch die Scheiben sieht man Karosserie statt Straße (30.11.)
        const o = new T.Mesh(p.g, m); o.name = c.name + '_' + (100 + i); o.userData.hdPart = true; o.castShadow = true; o.receiveShadow = true; o.matrixAutoUpdate = false;
        if (/Scheinwerfer/.test(nm)) { o.material.emissive = new T.Color(0xfff2d0); o.material.emissiveIntensity = 0; hdCar.head = o; }
        if (/Rücklicht/.test(nm)) { o.material.emissive = new T.Color(0xff1a0a); o.material.emissiveIntensity = 0; hdCar.tails.push(o); }
        scene.add(o); c.ms.push(o); c.rel.push(new T.Matrix4()); things.push(o); hdCar.ms.push(o);
        snap.push({ o, g: o.geometry, m: o.material, mx: o.matrix.clone(), v: true, au: false, hd: true }); });
      try { hdWheelSplit(c, hdCar); } catch (e) { console.warn('HD-Räder', e); }   // 03.12.: Räder der HD-Modelle drehen sich
      c.headP = c.head; c.tailsP = c.tails;
      placeCar(c); for (const sn of snap) if (sn.hd) sn.mx = sn.o.matrix.clone();
      hdCar.state = 'ready'; hdShow1(hdCar, true);
      try { await R0.compileAsync(scene, cam); } catch (e) {}
      hdShow1(hdCar, true);
    } catch (e) { console.warn('HD-Auto', e); hdCar.state = 'error'; }
  }
  // 03.12.: HD-Autos – Räder abtrennen: Reifen = runde, tiefe Teile außen (Zusammenhangskomponenten); alles, was in so einen Radzylinder passt (Felge, Bremse, Radkappe), gehört zum Rad
  function hdComps(g) {
    const p = g.attributes.position, n = p.count, I = g.index ? g.index.array : Array.from({ length: n }, (_, i) => i), rep = new Int32Array(n), ids = new Map();
    for (let i = 0; i < n; i++) { const k = Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4); if (!ids.has(k)) ids.set(k, i); rep[i] = ids.get(k); }
    const par = new Int32Array(n).map((_, i) => i), fd = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    for (let t = 0; t < I.length; t += 3) { const a = fd(rep[I[t]]); par[fd(rep[I[t + 1]])] = a; par[fd(rep[I[t + 2]])] = a; }
    const cm = new Map(), triC = new Int32Array(I.length / 3);
    for (let t = 0; t < I.length; t += 3) { const r = fd(rep[I[t]]); let c = cm.get(r); if (!c) cm.set(r, c = { id: cm.size, b: new T.Box3() }); triC[t / 3] = c.id; for (let q = 0; q < 3; q++) c.b.expandByPoint(new V3().fromBufferAttribute(p, I[t + q])); }
    return { I, triC, comps: [...cm.values()] };
  }
  let hdRimMat = null;
  function hdWheelSplit(c, hdCar) {
    const meshes = hdCar.ms.filter(o => o.userData.hdPart && !/Autoglas|Autolack|Scheinwerfer|Rücklicht/.test(o.material.name || '')), info = new Map(), tyres = [];
    for (const o of meshes) { const ci = hdComps(o.geometry); info.set(o, ci);
      for (const cc of ci.comps) { const s = cc.b.getSize(new V3()), m = cc.b.getCenter(new V3()); if (s.y > 0.45 && s.y < 0.85 && Math.abs(s.y - s.z) < 0.08 && cc.b.min.y < 0.08 && Math.abs(m.x) > 0.45) { tyres.push({ c: m, r: s.y / 2 }); cc.tyre = true; } } }
    const H = {}; for (const t of tyres) { const k = (t.c.x > 0 ? 'r' : 'l') + (t.c.z > 0 ? 'b' : 'f'); const h = H[k] = H[k] || { c: new V3(), r: 0, n: 0, front: k[1] === 'f' }; h.c.add(t.c); h.r = Math.max(h.r, t.r); h.n++; }
    const W = Object.values(H).map(h => (h.c.divideScalar(h.n), h)); if (W.length !== 4) return;
    for (const o of meshes) { const ci = info.get(o), g = o.geometry, p = g.attributes.position, nr = g.attributes.normal;
      const wOf = ci.comps.map(cc => { const s = cc.b.getSize(new V3()), m = cc.b.getCenter(new V3()); for (let i = 0; i < 4; i++) { const h = W[i]; if (s.y <= 2 * h.r + 0.03 && s.z <= 2 * h.r + 0.03 && Math.hypot(m.y - h.c.y, m.z - h.c.z) < h.r && Math.abs(m.x - h.c.x) < 0.3) return i; } return -1; });
      if (wOf.every(v => v < 0)) continue;
      const G = W.map(() => ({ p: [], n: [] })), GT = W.map(() => ({ p: [], n: [] })), rest = { p: [], n: [] };
      for (let t = 0; t < ci.I.length; t += 3) { const wi = wOf[ci.triC[t / 3]], d = wi < 0 ? rest : (ci.comps[ci.triC[t / 3]].tyre ? GT : G)[wi], h = wi < 0 ? null : W[wi];
        for (let q = 0; q < 3; q++) { const k = ci.I[t + q]; d.p.push(p.getX(k) - (h ? h.c.x : 0), p.getY(k) - (h ? h.c.y : 0), p.getZ(k) - (h ? h.c.z : 0)); if (nr) d.n.push(nr.getX(k), nr.getY(k), nr.getZ(k)); } }
      const mk = d => { const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(d.p, 3)); if (d.n.length) gg.setAttribute('normal', new T.Float32BufferAttribute(d.n, 3)); else gg.computeVertexNormals(); gg.computeBoundingSphere(); return gg; };
      o.geometry = mk(rest); const sn0 = snap.find(x => x.o === o); if (sn0) sn0.g = o.geometry;
      const rim = /SUV/.test(c.name) ? (hdRimMat = hdRimMat || new T.MeshStandardMaterial({ color: 0xc8ccd1, metalness: 0.9, roughness: 0.22, envMapIntensity: 1.3 })) : null;   // 13.12.: X1-Felgen silber (04.12.: schwarz)
      [...G.map((d, i) => [d, i]), ...GT.map((d, i) => [d, i])].map(([d, i]) => [d, i, rim && o.material.color && (o.material.color.r + o.material.color.g + o.material.color.b) / 3 > 0.2 ? rim : null]).forEach(([d, i, mt], gi) => { if (!d.p.length) return; const w = new T.Mesh(mk(d), mt || o.material); w.name = c.name + '_' + (300 + meshes.indexOf(o) * 8 + gi); w.userData.hdPart = true; w.userData.wh = W[i]; w.castShadow = true; w.receiveShadow = true; w.matrixAutoUpdate = false; w.visible = o.visible;
        scene.add(w); c.ms.push(w); c.rel.push(new T.Matrix4().makeTranslation(W[i].c.x, W[i].c.y, W[i].c.z)); things.push(w); hdCar.ms.push(w); snap.push({ o: w, g: w.geometry, m: w.material, mx: w.matrix.clone(), v: true, au: false, hd: true }); }); }
  }
  RG.hdCars = hdCars;
  /* ---------- Einstellung „HD-Grafik“ im Pause-/Startmenü ---------- */
  let hdBusy = false;
  function hdLoadUI(on, f) {   // Ladebalken beim Umschalten (Shader werden neu übersetzt)
    let el = document.getElementById('rgHdLoad');
    if (!el) { el = document.createElement('div'); el.id = 'rgHdLoad'; el.innerHTML = '<div style="width:min(340px,72vw);text-align:center"><div style="margin-bottom:12px;font:600 15px system-ui">Grafik wird umgestellt …</div><div style="height:10px;border-radius:6px;background:#2a2725;overflow:hidden;border:1px solid #3a3632"><div class="b" style="height:100%;width:0;background:#5fb3bf;transition:width .2s"></div></div></div>';
      el.style.cssText = 'position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(15,14,13,.82);color:#ece8e2'; document.body.appendChild(el); }
    el.hidden = !on; if (f != null) el.querySelector('.b').style.width = Math.round(f * 100) + '%';
  }
  // 23.12.: Am Handy wird nicht im laufenden Spiel umgestellt (alte HD-Puffer + neue Shader gleichzeitig -> Grafikspeicher voll, WebGL-Kontext verloren),
  // sondern gespeichert, der Grafikspeicher freigegeben und neu geladen; danach steht man wieder an derselben Stelle.
  let hdReload = false; addEventListener('webglcontextlost', e => { if (hdReload) e.stopImmediatePropagation(); }, true);
  function hdRestart(v) {
    try { localStorage.setItem('rg_hdv', '3'); localStorage.setItem('rg_hd', v ? '1' : '0'); localStorage.setItem('rgbc2', 'OK'); const p = RG.player.start, q = cam.rotation; sessionStorage.setItem('rg_back', JSON.stringify({ t: Date.now(), p: [p.x, p.y, p.z], r: [q.x, q.y] })); } catch (e) {}
    setTimeout(() => { hdReload = true; try { if (RG.setActive) RG.setActive(false); R0.setAnimationLoop(null); R0.forceContextLoss(); } catch (e) {} setTimeout(() => location.reload(), 150); }, 80);
  }
  { let b = null; try { b = JSON.parse(sessionStorage.getItem('rg_back') || 'null'); sessionStorage.removeItem('rg_back'); } catch (e) {}
    if (b && Date.now() - b.t < 120e3 && b.p.every(Number.isFinite)) { const t0 = performance.now(), iv = setInterval(() => { if (!RG.active) { if (performance.now() - t0 > 90e3) clearInterval(iv); return; } clearInterval(iv);
      RG.player.start.set(b.p[0], b.p[1] + 0.05, b.p[2]); RG.player.end.set(b.p[0], b.p[1] + 0.05 + RG.H - 2 * RG.R, b.p[2]); RG.vel.set(0, 0, 0); cam.rotation.set(b.r[0], b.r[1], 0); }, 60); } }
  async function setHD(v) {
    if (hdBusy) return; hdBusy = true; hdLoadUI(true, 0.08);
    if (RG.touch) { hdRestart(!!v); return; }
    const raf = () => new Promise(r => requestAnimationFrame(() => r()));
    await raf(); await raf(); hdLoadUI(true, 0.25);
    HD = !!v; try { localStorage.setItem('rg_hd', HD ? '1' : '0'); } catch (e) {}
    if (sunL) sunL.castShadow = HD; SHL.lights.forEach(l => { l.castShadow = HD; }); if (!HD) SHL.release(); LBX.U.rgSunIn.value = HD ? 1 : 0; if (RG.fx) RG.fx.on = HD; else if (HD) loadFx();
    if (!HD) { for (const m of mirrors) m.visible = false; for (const s of shafts) s.m.visible = false; }
    try { R0.setPixelRatio(HD ? Math.min(devicePixelRatio, 1.5) : 1); R0.setSize(innerWidth, innerHeight); if (RG.fx && RG.fx.comp) { RG.fx.comp.setPixelRatio(Math.min(1.5, R0.getPixelRatio())); RG.fx.comp.setSize(innerWidth, innerHeight); } } catch (e) {}   // HD aus am Rechner: volle statt 1,5-fache Auflösung -> deutlich flüssiger
    Object.assign(QL, { lv: 0, low: 0, before: 0, stop: false, n: 0, t: 0, skip: performance.now() + 4000 }); if (HD && RG.fx) { RG.fx.ao.enabled = true; RG.fx.bl.enabled = true; }
    hdCarLoad(); if (HD) { gobHdLoad(); lmInject(); } hdCarShow(true); gobHdShow(HD);   // 03.12.: Autos immer HD; vorberechnetes Licht fest in HD
    hdLoadUI(true, 0.45); await raf();
    try { if (R0.compileAsync) await R0.compileAsync(scene, cam); } catch (e) {}
    hdLoadUI(true, 0.85); await raf(); await raf();
    hdLoadUI(true, 1); setTimeout(() => { hdLoadUI(false); hdBusy = false; }, 200);
  }
  if (!RG.touch && !HD) { try { R0.setPixelRatio(1); R0.setSize(innerWidth, innerHeight); } catch (e) {} }
  { const st = document.createElement('style'); st.textContent = '#rgHdBox{display:flex;align-items:center;gap:10px;margin:12px 0 4px;font:600 14px system-ui;color:inherit;cursor:pointer}#rgHdBox input{width:20px;height:20px;accent-color:#5fb3bf}#rgHdBox small{display:block;font-weight:400;opacity:.7;font-size:12px}'; document.head.appendChild(st);
    const add = () => { const card = document.querySelector('#start .card'); if (!card || document.getElementById('rgHdBox')) return;
      const l = document.createElement('label'); l.id = 'rgHdBox'; l.innerHTML = '<input type="checkbox"><span>HD-Grafik<small>Schatten, vorberechnetes Licht, Kamera-Effekte, Spiegel, volle Auflösung. Aus = flüssiger</small></span>';
      const cb = l.querySelector('input'); cb.checked = HD; cb.addEventListener('change', () => setHD(cb.checked)); l.addEventListener('click', e => e.stopPropagation()); l.addEventListener('pointerdown', e => e.stopPropagation());
      const snd = card.querySelector('#rgSnd'); if (snd && snd.parentNode) snd.parentNode.after(l); else (card.querySelector('#rgSet') || card).appendChild(l); };
    add(); setInterval(add, 1000); }
  RG.hd = { get on() { return HD; }, set: setHD };
  /* ---------- 03.12.: Vorberechnetes Licht (Lightmap aus Blender), Tageslicht durch die Fenster, Kamera-Effekte, FPS-Anzeige ---------- */
  const LS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v === '1'; } catch (e) { return d; } }, LSset = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) {} };
  const LM = { get on() { return HD; }, ready: false, U: { tLM: { value: null }, uLm: { value: 0 }, uLmDay: { value: 0 }, uLmAO: { value: 1 }, uLmTint: { value: new T.Color(1, 1, 1) } } };
  const LM_ON = false;   // 09.12.: vorberechnetes Licht abgeschaltet (Alex: fleckig) – erst wieder, wenn das Gebäude fertig ist und neu eingebacken wird
  { const at = scene.getObjectByName('LIGHTMAP_ATLAS'); if (at) { if (LM_ON) { LM.U.tLM.value = at.material.map; LM.ready = !!at.material.map; } at.parent.remove(at); } }
  function lmInject() {
    if (LM.done || !LM.ready) return; LM.done = true; const mats = new Set(), lmMeshes = [];
    scene.traverse(o => { if (o.isMesh && (o.userData.lm || (o.parent && o.parent.userData.lm))) { lmMeshes.push(o); for (const m of [].concat(o.material)) if (m && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) mats.add(m); } });
    const cl = new Map();   // Teile ohne Lightmap, die dasselbe Material benutzen: UV auf das neutrale Feld (Ecke unten links)
    scene.traverse(o => { if (!o.isMesh || o.userData.lm || (o.parent && o.parent.userData.lm) || !o.geometry || !o.material) return; const ms = [].concat(o.material); if (!ms.some(m => mats.has(m))) return;
      const neutral = g => g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(2 / 2048), 2));
      if (!o.geometry.attributes.uv) neutral(o.geometry);
      else if (!ms.some(m => m.map || m.normalMap || m.roughnessMap || m.aoMap || m.alphaMap)) { o.geometry = o.geometry.clone(); neutral(o.geometry); }   // eigene Kopie, damit andere Nutzer der Geometrie ihre UVs behalten
      else o.material = Array.isArray(o.material) ? o.material.map(m => mats.has(m) ? (cl.get(m) || cl.set(m, Object.assign(m.clone(), { onBeforeCompile: m.onBeforeCompile, customProgramCacheKey: m.customProgramCacheKey })).get(m)) : m) : (cl.get(o.material) || cl.set(o.material, Object.assign(o.material.clone(), { onBeforeCompile: o.material.onBeforeCompile, customProgramCacheKey: o.material.customProgramCacheKey })).get(o.material)); });
    for (const m of mats) { const prev = m.onBeforeCompile, pk = m.customProgramCacheKey;
      m.onBeforeCompile = function (sh, r) { if (prev) prev.call(this, sh, r); Object.assign(sh.uniforms, LM.U);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLmUv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLmUv = uv;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tLM; uniform float uLm; uniform float uLmDay; uniform float uLmAO; uniform vec3 uLmTint; varying vec2 vLmUv;')
          .replace('#include <emissivemap_fragment>', 'vec3 lmS = texture2D(tLM, vLmUv).rgb * 2.0; float lmW = (lmS.g - 1.0) * uLmDay;\n#ifdef RG_WALLZ\n if (vTriP.x > -1.2 && vTriP.x < 4.25 && -vTriP.z > -4.6 && (-vTriP.z < 0.65 || (-vTriP.z < 2.15 && vTriP.x > 0.25 && vTriP.x < 2.85))) { lmW = 0.0; lmS.r = 1.0; }   // 09.12.: Treppenhauswände ganz neutral (Bake hatte Stufen an EG-Decke/OG-Boden)\n#endif\n diffuseColor.rgb *= mix(vec3(1.0), mix(1.0, lmS.r, uLmAO) * max(0.2, 1.0 + lmW) * mix(vec3(1.0), uLmTint, clamp(lmW * 1.5, 0.0, 1.0)), uLm);\n#include <emissivemap_fragment>'); };
      m.customProgramCacheKey = function () { return (pk ? pk.call(this) : '') + '|lm1'; }; m.needsUpdate = true; }
    console.log('Lightmap:', lmMeshes.length, 'Teile,', mats.size, 'Materialien');
  }
  function lmTick(dt) {
    if (!LM.done) return; const w = RG.wxNow || { day: 1, cloud: 0.3 }, U = LM.U;
    U.uLm.value += ((LM.on ? 1 : 0) - U.uLm.value) * Math.min(1, dt * 4);
    U.uLmDay.value = Math.min(2.2, 0.85 * w.day * (0.55 + 0.45 * (1 - w.cloud)) + (w.flash || 0) * 5);   // Tageslicht von draußen: Tag/Nacht, Wolken, Blitz
    U.uLmAO.value = HD && RG.fx && RG.fx.on && RG.fx.ao && RG.fx.ao.enabled ? 0.5 : 1;   // mit Live-Verdeckung (HD) nur halb, sonst doppelt dunkel
    if (w.sky) { const c = w.sky, mx = Math.max(c.r, c.g, c.b, 1e-3); U.uLmTint.value.setRGB(c.r / mx, c.g / mx, c.b / mx).lerp(new T.Color(1, 1, 1), 0.45); if (w.dusk) U.uLmTint.value.lerp(new T.Color(1.0, 0.78, 0.55), Math.min(0.6, w.dusk * 0.6)); }
  }
  if (HD) lmInject();
  // Kamera-Effekte: Autofokus per Strahl aus der Bildmitte (im Fahrzeug/auf Rad/Board aufs Fahrzeug)
  RG.camFx = { on: true, focus: 5 }; let focT = 0, focW = 5; const _fr = new T.Ray(), _fd = new T.Vector3(), _fa = new T.Vector3();   // 03.12.: fest in HD
  function camFocusTick(dt) {
    if (!RG.camFx.on || !HD) return;
    if ((focT += dt) > 0.1) { focT = 0;
      if (RG.drive) focW = Math.max(1.2, cam.position.distanceTo(RG.player.start));
      else { cam.getWorldDirection(_fd); _fr.set(cam.position, _fd); const h = RG.octW && RG.octW.rayIntersect(_fr); const ha = RG.alexBox && !RG.alexBox.isEmpty() ? _fr.intersectBox(RG.alexBox, _fa) : null; focW = Math.max(0.6, Math.min(60, h ? h.distance : 60, ha ? ha.distanceTo(cam.position) : 60)); } }   // 23.12.: auch auf die Figur scharfstellen
    RG.camFx.focus += (focW - RG.camFx.focus) * Math.min(1, dt * 4);
  }
  // FPS-Anzeige (zum Vergleichen der Leistung)
  const fpsEl = document.createElement('div'); fpsEl.id = 'rgFps'; fpsEl.style.cssText = 'position:fixed;left:calc(10px + env(safe-area-inset-left));bottom:calc(8px + env(safe-area-inset-bottom));z-index:20;font:600 12px ui-monospace,monospace;color:#fff;background:rgba(0,0,0,.45);padding:3px 7px;border-radius:6px;pointer-events:none';
  fpsEl.hidden = true; document.body.appendChild(fpsEl); let fpsN = 0, fpsT = 0;   // 03.12.: FPS-Anzeige wieder raus
  function fpsTick(dt) { if (fpsEl.hidden) return; fpsN++; fpsT += dt; if (fpsT >= 0.5) { fpsEl.textContent = Math.round(fpsN / fpsT) + ' FPS' + (HD ? ' · HD' : '') + (LM.on ? ' · Licht' : '') + (HD && RG.camFx.on ? ' · Kamera' : ''); fpsN = 0; fpsT = 0; } }
  // (03.12. 22:06: Schalter „Vorberechnetes Licht“, „Kamera-Effekte“, „FPS anzeigen“ entfernt – Licht + Kamera fest in HD)
  /* ---------- 13.12.: Briefkasten – Brief an Justin, Nico, Dennis, Julian oder Alex einwerfen (max. 300 Zeichen); der Empfänger kann ihn hier lesen ---------- */
  // Backend: Worker /rundgang/mail (GET = { me, to, letters }, POST { to, text }, POST /mail/read { id }); Gäste über /rundgang/s/<token>/mail
  {
    const MBS = [RG.b2t(0.66, -5.30, 0.95), RG.b2t(1.18, -5.30, 0.95)], MB = RG.b2t(0.92, -5.30, 0.9), base = location.pathname.startsWith('/rundgang/s/') ? location.pathname.replace(/\/+$/, '') : '/rundgang';
    const TO0 = [{ id: 'justin', n: 'Justin' }, { id: 'nico', n: 'Nico' }, { id: 'dennis-koppler', n: 'Dennis' }, { id: 'julian', n: 'Julian' }, { id: 'alex', n: 'Alex' }];
    let info = null, loading = null;
    const isAlex = () => { try { return !!(window.rgIsAlex && window.rgIsAlex()); } catch (e) { return false; } };
    let asK = false; try { asK = localStorage.getItem('rg_as_kunde') === '1'; } catch (e) {}   // 13.12.: Alex läuft als Test-Kunde „anastrophe“ (Menü)
    const hdr = (h = {}) => (asK && isAlex() ? Object.assign(h, { 'x-rg-as': 'kunde' }) : h);
    const load = () => loading || (loading = fetch(base + '/mail', { credentials: 'same-origin', cache: 'no-store', headers: hdr() }).then(r => r.ok ? r.json() : null).then(j => { info = j && j.ok ? j : { ok: false }; loading = null; return info; }).catch(() => { info = { ok: false }; loading = null; return info; }));
    load();
    const st = document.createElement('style');
    st.textContent = '#rgMail,#rgMailOpen{position:fixed;left:50%;transform:translateX(-50%);z-index:16;min-height:50px;padding:0 22px;border-radius:25px;border:0;color:#fff;font:700 15px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35);pointer-events:auto;touch-action:manipulation;cursor:pointer;white-space:nowrap}' +
      '#rgMail{bottom:calc(30px + env(safe-area-inset-bottom));background:#2d6370}#rgMailOpen{bottom:calc(90px + env(safe-area-inset-bottom));background:#c8371e}#rgMail kbd,#rgMailOpen kbd{background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);border-radius:5px;padding:1px 6px;margin-left:8px;font:600 12px system-ui}' +
      '#rgMailBox{position:fixed;inset:0;z-index:46;display:grid;place-items:center;background:rgba(10,12,13,.55);padding:16px}' +
      '#rgMailBox .bx{width:min(460px,94vw);max-height:min(86vh,640px);display:flex;flex-direction:column;background:#121618;border:1px solid #232a2d;border-radius:10px;box-shadow:0 12px 32px rgba(0,0,0,.45);color:#e8edef;font:15px/1.5 Inter,system-ui,sans-serif;padding:20px 22px 16px;box-sizing:border-box}' +
      '#rgMailBox h2{font:400 34px/1 "Bebas Neue",Impact,sans-serif;letter-spacing:.04em;margin:0 0 10px}#rgMailBox h2::before{content:"";display:inline-block;width:18px;height:14px;background:#2d6370;transform:skewX(-25deg);margin-right:12px;vertical-align:5px}' +
      '#rgMailBox .lab{font:600 12px Inter,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.08em;color:#5fb3bf;margin:6px 0 6px}' +
      '#rgMailBox .to{display:flex;flex-wrap:wrap;gap:8px}#rgMailBox .to button{min-height:40px;padding:0 14px;border-radius:20px;border:1px solid #3a4448;background:#1b2124;color:#e8edef;font:600 14px Inter,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}#rgMailBox .to button.on{background:#2d6370;border-color:#5fb3bf}' +
      '#rgMailBox textarea{width:100%;box-sizing:border-box;min-height:120px;resize:vertical;margin-top:4px;padding:10px 12px;border-radius:8px;border:1px solid #3a4448;background:#0d1012;color:#e8edef;font:16px/1.45 Inter,system-ui,sans-serif}' +
      '#rgMailBox .cnt{align-self:flex-end;font:12px Inter,system-ui,sans-serif;color:#8a969a;margin-top:4px}#rgMailBox .err{color:#ff8a7a;font-size:13px;min-height:18px;margin-top:4px}' +
      '#rgMailBox .row{display:flex;gap:10px;margin-top:12px}#rgMailBox .row button{flex:1;min-height:48px;border-radius:8px;border:1px solid #3a4448;background:#1b2124;color:#e8edef;font:700 15px Inter,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}#rgMailBox .row button.go{background:#2d6370;border-color:#2d6370;color:#fff}' +
      '#rgMailBox .list{overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;margin:0 -4px;padding:0 4px}#rgMailBox .lt{border:1px solid #232a2d;border-radius:8px;padding:10px 12px;margin-bottom:8px;background:#161b1d}#rgMailBox .lt.neu{border-color:#c8371e}' +
      '#rgMailBox .lt .von{font:600 13px Inter,system-ui,sans-serif;color:#5fb3bf;display:flex;justify-content:space-between;gap:8px}#rgMailBox .lt .von i{font-style:normal;color:#8a969a;font-weight:500}#rgMailBox .lt p{margin:6px 0 0;white-space:pre-wrap;word-wrap:break-word;color:#d5dcdf}#rgMailBox .lt .nb{color:#ff8a7a;font-weight:700}#rgMailBox .leer{color:#b3aca2;margin:4px 0 8px}';
    document.head.appendChild(st);
    const mk = id => { const b = document.createElement('button'); b.id = id; b.hidden = true; document.body.appendChild(b); for (const ev of ['mousedown', 'touchstart']) b.addEventListener(ev, e => e.stopPropagation(), { passive: true }); return b; };
    const bIn = mk('rgMail'), bOut = mk('rgMailOpen');
    const box = document.createElement('div'); box.id = 'rgMailBox'; box.hidden = true; document.body.appendChild(box);
    for (const ev of ['touchstart', 'touchmove', 'pointerdown', 'mousedown', 'wheel']) box.addEventListener(ev, e => e.stopPropagation(), { passive: true });
    const H = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let open = false, myFreeze = false;
    const sMail = () => { try { if (!ok()) return; burst(0.05, 0.22, 'bandpass', 1800, 2); burst(0.18, 0.3, 'lowpass', 500, 1, 0.08); tone(160, 0.12, 0.05, 'triangle'); } catch (e) {} };   // Klappe + Brief fällt
    const close = () => { if (!open) return; open = false; box.hidden = true; box.innerHTML = ''; if (myFreeze) { RG.frozen = false; myFreeze = false; } try { play('menu'); } catch (e) {} };
    const show = html => { box.innerHTML = '<div class="bx">' + html + '</div>'; box.hidden = false; open = true; if (document.pointerLockElement) document.exitPointerLock(); if (!RG.frozen) { RG.frozen = true; myFreeze = true; } try { play('menu'); } catch (e) {} };
    addEventListener('keydown', e => { if (!open) return; if (e.code === 'Escape') { e.preventDefault(); close(); } e.stopImmediatePropagation(); }, true);   // beim Schreiben keine Spieltasten
    addEventListener('keyup', e => { if (open) e.stopImmediatePropagation(); }, true);
    function compose(pre) {
      const to = (info && info.to) || TO0; let sel = pre || null;
      show('<h2>Brief einwerfen</h2><div class="lab">An wen?</div><div class="to">' + to.map(t => '<button type="button" data-id="' + H(t.id) + '">' + H(t.n) + '</button>').join('') + '</div>' +
        '<div class="lab" style="margin-top:12px">Dein Brief</div><textarea maxlength="300" placeholder="Schreib etwas Nettes …"></textarea><div class="cnt">0 / 300</div><div class="err"></div>' +
        '<div class="row"><button type="button" class="no">Abbrechen</button><button type="button" class="go">Einwerfen</button></div>');
      const ta = box.querySelector('textarea'), cnt = box.querySelector('.cnt'), err = box.querySelector('.err'), go = box.querySelector('.go');
      const mark = () => box.querySelectorAll('.to button').forEach(b => b.classList.toggle('on', b.dataset.id === sel));
      box.querySelectorAll('.to button').forEach(b => b.addEventListener('click', e => { e.preventDefault(); sel = b.dataset.id; mark(); err.textContent = ''; })); mark();
      ta.addEventListener('input', () => { const n = [...ta.value].length; cnt.textContent = n + ' / 300'; if (n > 300) ta.value = [...ta.value].slice(0, 300).join(''); });
      if (!RG.touch) setTimeout(() => ta.focus(), 60);
      box.querySelector('.no').addEventListener('click', e => { e.preventDefault(); close(); });
      go.addEventListener('click', async e => { e.preventDefault(); const text = ta.value.trim();
        if (!sel) { err.textContent = 'Bitte wähle aus, an wen der Brief geht.'; return; } if (!text) { err.textContent = 'Der Brief ist noch leer.'; ta.focus(); return; }
        go.disabled = true; go.textContent = 'Wird eingeworfen …';
        try { const r = await fetch(base + '/mail', { method: 'POST', credentials: 'same-origin', headers: hdr({ 'content-type': 'application/json' }), body: JSON.stringify({ to: sel, text }) });
          const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.error || (r.status === 404 ? 'Der Briefkasten ist noch nicht freigeschaltet.' : 'Das hat leider nicht geklappt.'));
          sMail(); const n = (to.find(t => t.id === sel) || {}).n || '';
          show('<h2>Eingeworfen</h2><p>Dein Brief an <b>' + H(n) + '</b> liegt jetzt im Briefkasten.</p><div class="row"><button type="button" class="go">Alles klar</button></div>');
          box.querySelector('.go').addEventListener('click', ev => { ev.preventDefault(); close(); });
        } catch (x) { err.textContent = x.message; go.disabled = false; go.textContent = 'Einwerfen'; } });
    }
    async function readMine() {   // 13.12. 13:46: nur die 5 Studio-Leute lesen; erst „Post für dich – öffnen?“, dann die Briefe
      show('<h2>Dein Briefkasten</h2><p class="leer">Wird geöffnet …</p>');
      info = null; const j = await load();
      if (!open) return;
      const L = (j && j.letters) || [], neu = L.filter(l => !l.gelesen);
      const fmt = t => { const d = new Date(t); return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + ' · ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); };
      const list = A => { show('<h2>Dein Briefkasten</h2><div class="list">' + A.map(l => '<div class="lt' + (l.gelesen ? '' : ' neu') + '"><div class="von"><span>Von ' + H(l.von || 'Gast') + '</span><i>' + fmt(l.at) + '</i></div><p>' + H(l.text) + '</p></div>').join('') + '</div><div class="row"><button type="button" class="go">Zumachen</button></div>');
        box.querySelector('.go').addEventListener('click', e => { e.preventDefault(); close(); });
        for (const l of A) if (!l.gelesen) { l.gelesen = Date.now(); fetch(base + '/mail/read', { method: 'POST', credentials: 'same-origin', headers: hdr({ 'content-type': 'application/json' }), body: JSON.stringify({ id: l.id }) }).catch(() => {}); } };
      if (neu.length) {
        const von = [...new Set(neu.map(l => l.von || 'Gast'))], vt = von.length > 1 ? von.slice(0, -1).map(H).join(', ') + ' und ' + H(von[von.length - 1]) : H(von[0]);
        show('<h2>Post für dich!</h2><p>' + (neu.length === 1 ? 'Es ist ein Brief von <b>' + vt + '</b> für dich da. Möchtest du ihn öffnen?' : 'Es sind ' + neu.length + ' Briefe für dich da – von <b>' + vt + '</b>. Möchtest du sie öffnen?') + '</p><div class="row"><button type="button" class="no">Später</button><button type="button" class="go">Öffnen</button></div>');
        box.querySelector('.no').addEventListener('click', e => { e.preventDefault(); close(); });
        box.querySelector('.go').addEventListener('click', e => { e.preventDefault(); sMail(); list(neu); });
        return; }
      show('<h2>Dein Briefkasten</h2><p class="leer">Für dich ist gerade keine neue Post da.</p><div class="row">' + (L.length ? '<button type="button" class="no">Alte Briefe lesen</button>' : '') + '<button type="button" class="go">Zumachen</button></div>');
      box.querySelector('.go').addEventListener('click', e => { e.preventDefault(); close(); });
      if (L.length) box.querySelector('.no').addEventListener('click', e => { e.preventDefault(); list(L); });
    }
    const act = (b, f) => { b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); f(); }); };
    act(bIn, () => compose()); act(bOut, () => readMine());
    let near = false, lastLoad = 0;
    addEventListener('keydown', e => { if (open || !near || e.repeat) return; if (e.code === 'KeyE' && !bIn.hidden) { e.preventDefault(); e.stopImmediatePropagation(); compose(); } else if ((e.code === 'KeyE' || e.code === 'KeyR') && !bOut.hidden) { e.preventDefault(); e.stopImmediatePropagation(); readMine(); } }, true);
    setInterval(() => {
      const p = RG.player && RG.player.end; near = false;
      if (p && RG.active && !RG.drive && !RG.frozen && !open && !(RG.skate && RG.skate.SK.on)) {   // 13.12. 16:54: wie bei allem anderen nur im Visier und direkt davor (ca. 50 cm)
        const co = cam.getWorldPosition(new T.Vector3()), cd = cam.getWorldDirection(new T.Vector3());
        for (const m of MBS) { const dh = Math.hypot(p.x - m.x, p.z - m.z), v = m.clone().sub(co), L = v.length(); if (dh < 1.0 && Math.abs(p.y - m.y) < 1.8 && L > 0.01 && v.dot(cd) / L > Math.cos(34 * Math.PI / 180)) { near = true; break; } } }
      const other = !!document.querySelector('#rgPick:not([hidden]), #rgCar:not([hidden]), #rgTalk:not([hidden]), #rgSk:not([hidden]), #rgDoor:not([hidden]), #rgTv:not([hidden]), #rgGob:not([hidden])');
      if (near && performance.now() - lastLoad > 20000) { lastLoad = performance.now(); info = null; load(); }   // ungelesene Briefe frisch zählen
      bIn.hidden = !near || other || !!(info && info.me); bIn.innerHTML = '✉️ Brief einwerfen'   /* 13.12. 13:46: die 5 Studio-Leute schreiben keine Briefe, sie lesen */ + (RG.touch ? '' : '<kbd>E</kbd>');
      const me = info && info.me, nu = me ? (info.letters || []).filter(l => !l.gelesen).length : 0;
      bOut.hidden = !near || other || !me; bOut.innerHTML = (nu ? '📬 Post für dich (' + nu + ')' : '📭 Briefkasten öffnen') + (RG.touch ? '' : '<kbd>E</kbd>');
    }, 200);
    { const s2 = document.createElement('style'); s2.textContent = '#rgAsK{display:flex;align-items:center;gap:10px;margin:12px 0 4px;font:600 14px system-ui;color:inherit;cursor:pointer}#rgAsK input{width:20px;height:20px;accent-color:#c8371e}#rgAsK small{display:block;font-weight:400;opacity:.7;font-size:12px}#rgAsKChip{position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top));transform:translateX(-50%);z-index:17;padding:4px 12px;border-radius:14px;background:rgba(200,55,30,.85);color:#fff;font:700 12px system-ui;letter-spacing:.04em;pointer-events:none}html:not(.hubfs) #hh ~ #rgAsKChip{top:calc(70px + env(safe-area-inset-top))}'; document.head.appendChild(s2);
      const chip = document.createElement('div'); chip.id = 'rgAsKChip'; chip.textContent = '👤 ALS KUNDE: ANASTROPHE'; chip.hidden = true; document.body.appendChild(chip);
      const sync = () => { chip.hidden = !(asK && isAlex()); };
      const addK = () => { const card = document.querySelector('#start .card'); if (!card || !isAlex() || document.getElementById('rgAsK')) return;
        const l = document.createElement('label'); l.id = 'rgAsK'; l.innerHTML = '<input type="checkbox"><span>Als Kunde rumlaufen<small>Du bist im Rundgang der Test-Kunde „anastrophe“ (z. B. Brief einwerfen). Aus = wieder du.</small></span>';
        const cb = l.querySelector('input'); cb.checked = asK;
        cb.addEventListener('change', () => { asK = cb.checked; try { localStorage.setItem('rg_as_kunde', asK ? '1' : '0'); } catch (e) {} info = null; load(); sync(); });
        l.addEventListener('click', e => e.stopPropagation()); l.addEventListener('pointerdown', e => e.stopPropagation());
        const hd = document.getElementById('rgHdBox'); if (hd) hd.after(l); else (card.querySelector('#rgSet') || card).appendChild(l); };
      addK(); setInterval(() => { addK(); sync(); }, 1000); }
    RG.mail = { compose, readMine, get info() { return info; }, get asKunde() { return asK && isAlex(); } };
  }
  /* ---------- 03.12.: Raum-Infos (virtuelles Museum, erster Schritt) + Klatschen ---------- */
  // Jeder Raum zeigt beim ersten Betreten (pro Gerät) ein Info-Fenster im Hub-Design. Zonen in Blender-Koordinaten (v10), ca. 1 m in den Raum hinein.
  // Nicht während der Coin-Jagd, nicht im Auto, nicht bei offenem Menü/Gespräch. Gelesene Räume: localStorage rg_info_seen.
  {
    const INFO = [
      { id: 'studio', x: [-2.5, 5.5], y: [-13.5, -5.3], f: [-1, 2.5], t: 'Moin!',
        b: '<p>Schön, dass du vorbeischaust! Hier entsteht auf 350&nbsp;m² eines der größten Tonstudios Hamburgs.</p><p>Wir bauen gerade noch fleißig, aber du kannst schon jetzt einen virtuellen Rundgang machen. Die Räume im Rundgang wachsen parallel zu den echten Räumen immer weiter mit.</p><p>Schau dich gerne um – viel Spaß!</p>' },
      { id: 'treppenhaus', x: [-0.6, 3.7], y: [-4.2, 0.3], f: [-1, 1.5], t: 'Unser Tonstudio',
        b: '<dl><dt>Erdgeschoss links</dt><dd>Elevate Studios – Aufnahme 1 und Regie 1</dd><dt>Erdgeschoss vorne rechts</dt><dd>Koppler (Atmos-Regie)</dd><dt>Erdgeschoss hinten rechts</dt><dd>Alexander Luebbe – Regie und Aufnahme (über den Flur)</dd><dt>Erdgeschoss geradeaus</dt><dd>Werkstatt und Badezimmer</dd><dt>Obergeschoss geradeaus</dt><dd>Küche, Badezimmer und Lounge</dd><dt>Obergeschoss, von der Lounge aus</dt><dd>Linke Tür: Julians Regie<br>Rechte Tür: Elevate Studios – Regie 2 und Aufnahme 2</dd></dl>' },
      { id: 'elevate1', x: [-13.0, -2.1], y: [-3.2, 4.4], f: [-1, 2.5], t: 'Elevate Studios', s: 'Regie 1 und Aufnahme 1',
        b: '<p>Elevate Studios – das sind Nico (Inhaber, Produzent) und Justin (Engineer).</p><p>Hier entsteht der große Aufnahmeraum des Studios: Auf rund 80&nbsp;m² lassen sich Live-Aufnahmen mit mehreren Instrumenten gleichzeitig umsetzen – ebenso Chöre oder klassische Ensembles. Auch für Drum-Aufnahmen ist der große Raum bestens geeignet.</p><p>Außerdem bietet er sich für Videoproduktionen im Studio-Kontext und Live-Video-Sessions an.</p>' },
      { id: 'koppler', x: [5.1, 7.1], y: [-3.6, -0.5], f: [-1, 2.5], t: 'Koppler', s: 'Atmos-Regie',
        b: '<p>Hier entsteht eine hochmoderne Atmos-Regie von Dennis. Hier werden Audioproduktionen von Musik bis Film zum Leben erweckt.</p><p><b>Was ist Atmos?</b></p><p>Dolby Atmos ist ein 3D-Audioformat: Klänge werden nicht mehr nur links und rechts verteilt, sondern frei im Raum platziert – auch über dem Kopf. Dafür sind in der Regie zusätzliche Lautsprecher rundherum und an der Decke verbaut. So entstehen immersive Mixe, die man zum Beispiel bei Apple Music, im Kino oder mit Kopfhörern räumlich erleben kann. Für Musik und Film heißt das: mehr Raum, mehr Tiefe und ein Sound, der die Hörer mitten ins Geschehen holt.</p>' },
      { id: 'aufnahmeAlex', x: [8.9, 11.5], y: [-3.6, -0.5], f: [-1, 2.5], t: 'Alexander Luebbe', s: 'Recording Room',
        b: '<p>Hier entsteht der Aufnahmeraum von Alexander Luebbe – ideal für Aufnahmen von Vocals, Gitarren-Amps oder akustischen Instrumenten.</p>' },
      { id: 'regieAlex', x: [5.1, 11.6], y: [1.5, 4.4], f: [-1, 2.5], t: 'Alexander Luebbe', s: 'Production Space',
        b: '<p>Hier entstehen die Räume von Alexander Luebbe. In der großzügigen Regie (35&nbsp;m²) erblicken eure Songs das Licht der Welt.</p><p>Bald gibt es hier mehr Infos.</p>' },
      { id: 'kueche', x: [-0.4, 3.5], y: [1.0, 3.9], f: [3.9, 5.5], t: 'Küche und Lounge',
        b: '<p>Hier könnt ihr essen, entspannen und jede erdenkliche Spielekonsole anschmeißen. Fühlt euch wie zu Hause!</p>' },
      { id: 'julian', x: [9.5, 11.7], y: [1.9, 4.8], f: [3.9, 6.0], t: 'Julian', s: 'Regie und Production Space',
        b: '<p>Hier entsteht Julians Regie und Production Studio.</p><p>Bald gibt es hier mehr Infos.</p>' },
      { id: 'elevateA2', x: [9.5, 11.7], y: [-3.2, -0.5], f: [3.9, 6.0], t: 'Elevate Studios', s: 'Aufnahme 2',
        b: '<p>Hier finden neben musikalischen Produktionen auch Sprachaufnahmen statt.</p>' },
      { id: 'lueftung', x: [1.5, 3.94], y: [4.1, 5.76], f: [6.4, 7.6], t: 'Durchatmen', s: 'Lüftungs- und Klimasystem',
        b: '<p>Das gesamte Studio ist über ein speziell schallisoliertes Lüftungs- und Klimasystem miteinander verbunden. So herrscht in jedem Raum immer die perfekte Temperatur für eure Instrumente – und eure Köpfe werden mit dem nötigen Sauerstoff versorgt.</p>' }];
    let seen = {}; try { seen = JSON.parse(localStorage.getItem('rg_info_seen') || '{}') || {}; } catch (e) {}
    let alexMode = false, alexOff = false; const sess = {};   // Alex: Fenster in jeder Sitzung neu (nur je Raum einmal pro Sitzung), per Backend-Knopf für die Sitzung abschaltbar
    fetch('/rundgang/upload', { credentials: 'same-origin' }).then(r => { if (r.status === 404) alexMode = true; }).catch(() => {});   // gleiche Erkennung wie das Upload-Menü: 404 = Besitzer
    const st = document.createElement('style');
    st.textContent = '#rgInfo{position:fixed;inset:0;z-index:45;display:grid;place-items:center;background:rgba(10,12,13,.5);padding:16px}' +
      '#rgInfo .bx{width:min(440px,92vw);max-height:min(72vh,580px);display:flex;flex-direction:column;background:#121618;border:1px solid #232a2d;border-radius:10px;box-shadow:0 12px 32px rgba(0,0,0,.45);color:#e8edef;font:15px/1.5 Inter,system-ui,sans-serif;padding:20px 22px 16px;box-sizing:border-box}' +
      '#rgInfo h2{font:400 36px/1 "Bebas Neue",Impact,sans-serif;letter-spacing:.04em;margin:0 0 6px;color:#e8edef}#rgInfo h2::before{content:"";display:inline-block;width:18px;height:14px;background:#2d6370;transform:skewX(-25deg);margin-right:12px;vertical-align:5px}' +
      '#rgInfo .sub{font:600 12px Inter,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.08em;color:#5fb3bf;margin:0 0 10px}#rgInfo .tx{overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;color:#c9d2d5;margin-top:6px}#rgInfo .tx p{margin:0 0 10px}#rgInfo .tx.more{-webkit-mask-image:linear-gradient(to bottom,#000 72%,transparent);mask-image:linear-gradient(to bottom,#000 72%,transparent)}#rgInfo .hint{align-self:flex-end;height:0;overflow:visible;position:relative;top:-6px;color:#5fb3bf;font:600 18px/1 system-ui;opacity:0;transition:opacity .2s;pointer-events:none}#rgInfo .hint.on{opacity:1;animation:rgBob 1.4s ease-in-out infinite}@keyframes rgBob{50%{transform:translateY(4px)}}' +
      '#rgInfo dl{margin:0}#rgInfo dt{font-weight:700;color:#e8edef;margin-top:10px}#rgInfo dt:first-child{margin-top:0}#rgInfo dd{margin:2px 0 0}' +
      '#rgInfo .adm{margin-top:10px;min-height:0;padding:7px 10px;background:transparent;border:1px dashed #4a5357;border-radius:6px;color:#8a969a;font:500 12px ui-monospace,Menlo,monospace;letter-spacing:0}#rgInfo .adm::before{content:"⚙ "}' +
      '#rgInfo button.ok{margin-top:14px;min-height:50px;border:1px solid #2d6370;border-radius:8px;background:#2d6370;color:#fff;font:700 16px Inter,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}#rgInfo button kbd{font:600 11px system-ui;margin-left:8px;padding:1px 6px;border:1px solid rgba(255,255,255,.4);border-radius:5px}' +
      '#rgClap{position:fixed;left:50%;bottom:calc(30px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:16;min-height:52px;min-width:52px;padding:0 14px;border-radius:26px;background:rgba(18,22,24,.55);border:1px solid rgba(255,255,255,.28);color:#fff;font:400 24px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.25);pointer-events:auto;touch-action:manipulation;cursor:pointer}#rgClap.up{bottom:calc(92px + env(safe-area-inset-bottom))}#rgClap.up2{bottom:calc(154px + env(safe-area-inset-bottom))}#rgClap kbd{background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);border-radius:5px;padding:1px 6px;color:#fff;margin-left:8px;font:600 12px system-ui}';
    document.head.appendChild(st);
    const box = document.createElement('div'); box.id = 'rgInfo'; box.hidden = true; document.body.appendChild(box);
    for (const ev of ['touchstart', 'touchmove', 'pointerdown', 'mousedown']) box.addEventListener(ev, e => e.stopPropagation());
    let open = null, myFreeze = false;
    const close = () => { if (!open) return; if (alexMode) sess[open] = 1; else { seen[open] = 1; try { localStorage.setItem('rg_info_seen', JSON.stringify(seen)); } catch (e) {} } open = null; box.hidden = true; if (myFreeze) { RG.frozen = false; myFreeze = false; } play('menu'); };
    const show = z => { open = z.id; box.innerHTML = '<div class="bx"><h2>' + z.t + '</h2>' + (z.s ? '<div class="sub">' + z.s + '</div>' : '') + '<div class="tx">' + z.b + '</div><div class="hint">⌄</div><button type="button" class="ok">Alles klar' + (RG.touch ? '' : '<kbd>E</kbd>') + '</button>' + (alexMode ? '<button type="button" class="adm">Admin: Pop-ups für diese Sitzung aus</button>' : '') + '</div>';
      box.querySelector('button.ok').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); close(); });
      { const tx = box.querySelector('.tx'), hi = box.querySelector('.hint'), upd = () => { const m = tx.scrollHeight - tx.clientHeight - tx.scrollTop > 6; tx.classList.toggle('more', m); hi.classList.toggle('on', m); }; tx.addEventListener('scroll', upd, { passive: true }); requestAnimationFrame(upd); setTimeout(upd, 300); }   // Hinweis: unten ausblenden + Pfeil, solange mehr Text kommt
      const ad = box.querySelector('button.adm'); if (ad) ad.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); alexOff = true; close(); }); box.hidden = false; if (!RG.frozen) { RG.frozen = true; myFreeze = true; } play('menu'); };
    addEventListener('keydown', e => { if (!open) return; if (['KeyE', 'Enter', 'Space', 'Escape'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);
    addEventListener('mousedown', e => { if (open && document.pointerLockElement && !box.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);   // Maus gefangen: Klick irgendwo = schließen
    addEventListener('wheel', e => { if (open && document.pointerLockElement) { const t = box.querySelector('.tx'); if (t) t.scrollTop += e.deltaY; } }, { passive: true });
    const coinRun = () => { const i = document.querySelector('.rgCoinIco'), h = i && i.parentElement; return !!(h && !h.hidden && h.offsetParent !== null); };
    const busy = () => { const t = document.getElementById('rgTalk'), s = document.getElementById('start'); return !RG.active || RG.drive || RG.frozen || (t && !t.hidden) || (s && !s.hidden) || coinRun(); };
    if (RG.RG_MAP) setInterval(() => {
      if (open || busy()) return; const p = RG.player.start, x = p.x, y = -p.z, f = p.y - RG.R;
      if (alexMode && alexOff) return;
      const z = INFO.find(z => !(alexMode ? sess[z.id] : seen[z.id]) && x > z.x[0] && x < z.x[1] && y > z.y[0] && y < z.y[1] && f > z.f[0] && f < z.f[1]); if (z) show(z);
    }, 250);
    RG.info = { reset() { seen = {}; try { localStorage.removeItem('rg_info_seen'); } catch (e) {} }, show: id => { const z = INFO.find(z => z.id === id); if (z) show(z); } };
    // Klatschen: beim Betreten eines Raums (auch nach draußen) 8 s lang als Aktionsknopf; am Rechner jederzeit Taste C. Direktschall + Hall des Raums (draußen ohne Hall)
    const CL = [[1500, 0.9, 0.07], [1250, 1.1, 0.085], [1800, 0.8, 0.06], [1100, 1.2, 0.095], [1650, 1.0, 0.075]];
    const sClap = () => { if (!ok()) return; const [fq, q, d] = CL[Math.floor(Math.random() * CL.length)], k = 0.9 + Math.random() * 0.2;
      burst(0.012, 0.32 * k, 'bandpass', fq * 1.15, q, 0); burst(0.012, 0.42 * k, 'bandpass', fq * 1.05, q, 0.005 + Math.random() * 0.002);
      burst(d, 0.75 * k, 'bandpass', fq, q, 0.011 + Math.random() * 0.003); burst(0.035, 0.22 * k, 'lowpass', 420, 0.7, 0.011); };
    const bClap = document.createElement('button'); bClap.id = 'rgClap'; bClap.hidden = true; bClap.innerHTML = '👏' + (RG.touch ? '' : '<kbd>C</kbd>'); bClap.title = 'Klatschen'; document.body.appendChild(bClap);
    const doClap = e => { if (e) { e.preventDefault(); e.stopPropagation(); } sClap(); };
    bClap.addEventListener('click', doClap); bClap.addEventListener('touchstart', doClap, { passive: false }); bClap.addEventListener('mousedown', e => e.stopPropagation());
    const CLAP_ON = false;   // 05.12.: Klatschen vorerst aus (erst wenn alles fertig ist) – true schaltet Knopf + Taste C wieder ein
    const STUDIO = /^(EG-L|EG-R|OG-R[234])/;   // Klatschen nur in den Studioräumen
    let clapKey = null, clapUntil = 0, inStudio = false, wasOther = false, clapPend = false;
    addEventListener('keydown', e => { if (e.code === 'KeyC' && !e.repeat && RG.active && !RG.drive && !open && inStudio && CLAP_ON) sClap(); });
    if (CLAP_ON) setInterval(() => {
      const p = cam.position, x = p.x, y = -p.z, fl = p.y > 3.9 ? 'OG' : 'EG', inB = x > BLD.x0 && x < BLD.x1 && p.z > BLD.z0 && p.z < BLD.z1;
      const r = inB ? RG.DATA.rooms.find(r => r.fl === fl && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) : null, key = !inB ? 'out' : r ? r.id : 'room';
      inStudio = STUDIO.test(key);
      if (key !== clapKey) { clapUntil = clapKey !== null && RG.active && inStudio ? performance.now() + 5000 : 0; clapPend = false; clapKey = key; }
      const other = !!document.querySelector('#rgPick:not([hidden]), #rgCar:not([hidden]), #rgPq:not([hidden]), #rgTv:not([hidden]), #rgTvGo:not([hidden]), #rgCans:not([hidden]), #rgSk:not([hidden]), #rgGob:not([hidden]), #rgDoor:not([hidden]), #rgIce:not([hidden])');
      if (other && !wasOther) clapPend = performance.now() < clapUntil; if (!other && wasOther && clapPend && inStudio) { clapUntil = performance.now() + 5000; clapPend = false; } wasOther = other;   // anderer Aktionsknopf verdrängt Klatschen; danach wieder 5 s
      bClap.hidden = !(inStudio && !other && performance.now() < clapUntil && RG.active && !RG.drive && !open && !busy());
    }, 200);
  }
  setTimeout(() => { hdCarLoad(); if (HD) gobHdLoad(); }, 1500);   // 03.12.: HD-Autos auch ohne HD-Grafik   // nach dem Start im Hintergrund laden (verlängert den Ladebalken nicht)
  /* ---------- Schirmlampe über dem Esstisch (OG-Essnische), an Eisenkette von der Decke; immer an ---------- */
  function hangLamp(LX, LY, tabTop, wp, nw) { const bot = wp ? wp.y : tabTop + 1.5, shH = 0.3;   // wp: Weltposition (Leerhäuser, ohne echtes Licht); nw: LX/LY schon in neuen Koordinaten
    const p0 = wp || (nw && RG.b2tN ? RG.b2tN(LX, LY, bot) : RG.b2t(LX, LY, bot)), up = (RG.octW || RG.octree).rayIntersect(new T.Ray(new T.Vector3(p0.x, bot + shH + 0.05, p0.z), new T.Vector3(0, 1, 0)));
    const ceil = up ? bot + shH + 0.05 + up.distance : bot + 2.0, g = new T.Group(), K = 0.85; g.position.set(p0.x, bot, p0.z); scene.add(g);   // K: Schirm 15 % kleiner (30.11.)
    const outer = new T.MeshStandardMaterial({ color: 0x3a3c3f, roughness: 0.45, metalness: 0.6, side: T.FrontSide }), inner = new T.MeshStandardMaterial({ color: 0xfff4e0, emissive: 0xffe2b8, emissiveIntensity: RG.RG_MAP ? 0.05 : 0.8, side: T.BackSide });   // 02.12.: nochmals dunkler (23:18 halbiert, blendete)   // halb so hell (30.11.), Vorschau 02.12.: blendet weniger
    const shade = new T.Mesh(new T.CylinderGeometry(0.09 * K, 0.42 * K, shH * K, 40, 1, true), outer); shade.position.y = shH / 2; shade.castShadow = true; g.add(shade);
    const shadeIn = new T.Mesh(new T.CylinderGeometry(0.088 * K, 0.418 * K, shH * K, 40, 1, true), inner); shadeIn.position.y = shH / 2; g.add(shadeIn);
    const capM = new T.Mesh(new T.CylinderGeometry(0.06 * K, 0.09 * K, 0.06, 20), outer); capM.position.y = shH + 0.03; g.add(capM);
    const bulb = new T.Mesh(new T.SphereGeometry(0.06 * K, 16, 12), new T.MeshBasicMaterial({ color: RG.RG_MAP ? 0x37332c : 0xb3a996, toneMapped: false })); bulb.position.y = shH - 0.1; g.add(bulb);
    const iron = new T.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.55, metalness: 0.8 }), linkL = 0.05, nL = Math.max(1, Math.floor((ceil - bot - shH - 0.06) / linkL));
    const chain = new T.InstancedMesh(new T.TorusGeometry(0.014, 0.0035, 6, 10), iron, nL), mm = new T.Matrix4(), q = new T.Quaternion();
    for (let k = 0; k < nL; k++) { q.setFromEuler(new T.Euler(0, k % 2 ? Math.PI / 2 : 0, Math.PI / 2)); mm.compose(new T.Vector3(0, shH + 0.06 + (k + 0.5) * linkL, 0), q, new T.Vector3(1, 1.6, 1)); chain.setMatrixAt(k, mm); }
    g.add(chain);
    const rose = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.025, 20), iron); rose.position.y = ceil - bot - 0.012; g.add(rose);
    if (!wp) { const lamp = new T.PointLight(0xffd6a0, RG.RG_MAP ? 2.6 : 3, 7, 2); lamp.position.set(0, shH - 0.15, 0); lamp.userData.hang = true; lamp.userData.rgRoom = true; g.add(lamp); } else { inner.emissiveIntensity = 1.6; bulb.material.color.set(0xfff1d6); }   // je Hängelampe 1 Licht (feste Anzahl)   // 09.12.: Licht 5 statt 1,2 – ohne Himmelslicht machen die Hängelampen das Licht in Küche/Lounge
  }
  hangLamp(0.43, 4.31, 4.1 + 0.76);                                   // Esstisch Küche/Essnische
  if (RG.RG_MAP && RG.b2tN) { const e = RG.b2t(6.858, 3.81, 4.5), xe = e.x, yN = -e.z, xc = (4.197 + 8.297) / 2; for (const lx of [2 * xc - xe, xe]) hangLamp(lx, yN, 4.08 + 0.46 + 1.0, null, true); }   // 03.12.: 1 m höher, West-Lampe gespiegelt -> Ost–West symmetrisch im Raum (Lounge x 4,197…8,297)
  else for (const lx of [5.958, 6.858]) hangLamp(lx, 3.81, 4.1 + 0.46);   // 2 über dem Couchtisch in der Lounge (Tisch Blender x 6,41 / y 3,81, Höhe 0,46)
  if (RG.RG_MAP) {   // Leerhäuser (edit4.py „Leerhaus-Element“): je Raum eine Hängelampe ohne echtes Licht – gleiche Maße wie im Blender-Skript
    const WE = 22.73, HX = 3.30, ZT = 4.08 + HX, ROOF = y => 4.08 + 3.30 + (y + 3.51) * 1.30 / 9.27, TY = -5.00 - 25 - 5.00, LX = [-7.6, (4.20 + 8.13) / 2];
    const add = (x, y, z) => hangLamp(0, 0, 0, RG.b2tN(x, y, z));
    for (const x of [-16.565, -32.39, -52.575]) for (const c of [3.79, ROOF(0.8) - 0.16]) add(x, 0.8, c - 1.1);   // 13.12. (v11j): Leerhaus West neu gegliedert (1 Fenster | Eingang | 4 Fenster | Eingang | 3 Fenster | Eingang) – je Raum eine Lampe
    const SH = 13.29 - 22.31;   // 02.12. 23:07 (v10f): Nachbargebäude 1 gegenüber mit Ostkante bündig zu unserer + 1 Element nach Westen
    for (const tx of [-14.54 + SH - WE, -14.54 + SH, -14.54 + SH + WE]) for (const lx of LX) for (const c of [3.79, ZT - 0.29, ROOF(0.8) + HX - 0.16]) add(tx - lx - 3.0, TY - 0.8, c - 1.1);   // 13.12.: Reihe gegenüber 3 m nach Westen
    for (const lx of LX) for (const c of [3.79, ROOF(0.8) - 0.16]) { add(0.8 + 28.297, -lx - 27.12, c - 1.1); add(lx + 37.41 - 2.0, 6.151 - (6.151 - 0.8) * 0.8655, c - 1.1); }   // 13.12.: Gebäude Ost 2 m nach Westen, in y gestaucht (Südwand 1,5 m nördlicher)   // Nachbargebäude 2 (90° gedreht, östlich gegenüber) und 3 (10 m östlich von uns)
  }
  /* ---------- Kriechboden über Flur/Bad (EG, 1,06 m Luft): automatisch ducken, Rennen aus ---------- */
  let duck = false; RG.duck = false; const capT = RG.player.clone(), HC = 0.95;
  const inSlab = RG.RG_MAP ? (x, y, m) => (x > 2.66 - m && x < 3.96 + m && y > 3.75 - m && y < 5.78 + m) || (x > -0.88 - m && x < 3.96 + m && y > 0.6 - m && y < 3.79 + m)   // v10: Zwischenboden 2,55
    : (x, y, m) => (x > 2.6 - m && x < 3.95 + m && y > 0.45 - m && y < 5.65 + m) || (x > -0.85 - m && x < 3.95 + m && y > 0.45 - m && y < 3.45 + m);
  function duckTick() {
    if (!RG.active || RG.drive) return;
    const p = RG.player.start, feet = p.y - RG.R, onStair = RG.RG_MAP && p.x > 0.3 && p.x < 2.78 && -p.z < 2.0, air = !!RG.vel && Math.abs(RG.vel.y) > 0.05, bx = p.x, by = -p.z;
    const inBox = (m) => bx > 1.495 - m && bx < 3.94 + m && by > 4.105 - m && by < 5.76 + m;   // OG-Badbox: oben drauf nur geduckt (Sparren/Balken darüber)
    if (RG.RG_MAP && air && RG.vel.y > 3 && RG.vel.y < 6.7 && bx > 0.75 && bx < 1.5 && by > 5.4 && by < 5.8 && Math.abs(feet - 5.58) < 0.15) RG.vel.y = 7.8;   // 03.12. 22:38: vom Tresen (1,50 m) auf die Badbox (2,64 m) – normaler Sprung (0,95 m) reicht nicht ganz
    const want = (feet > 2.25 && feet < 3.4 && !onStair && inSlab(bx, by, 0.6)) || (RG.RG_MAP && air && feet > 1.0 && feet < 3.4 && !onStair && inSlab(bx, by, 0.9))   // 02.12.: schon im Sprung ducken, sonst stößt der Kopf an die Decke, bevor man oben ist
      || (RG.RG_MAP && feet > 5.75 && feet < 7.6 && inBox(air ? 0.9 : 0.6));   // Treppe/Podest: nicht ducken (sonst ruckelt man im oberen Lauf in die Stufen)
    if (want) { duck = true; RG.player.end.set(p.x, p.y + (HC - 2 * RG.R), p.z); }
    else if (duck) { capT.start.copy(p); capT.end.set(p.x, p.y + RG.H - 2 * RG.R, p.z); capT.radius = RG.R;
      if (!(RG.octree.capsuleIntersect(capT) || (RG.winOct && RG.winOct.capsuleIntersect(capT)))) { duck = false; RG.player.end.set(p.x, p.y + RG.H - 2 * RG.R, p.z); }
      else RG.player.end.set(p.x, p.y + (HC - 2 * RG.R), p.z); }
    RG.duck = duck;
  }

  /* ---------- 02.12. Vorschau: Testwaffen in der OG-Leerfläche (Pistole, Uzi, Panzerfaust, Portal-Gun) + Schlüssel-Schwert mit 3er-Kombo ---------- */
  const GUNS = [];
  if (RG.RG_MAP) {
    const blk = mat(0x1d1f22, 0.45, 0.6), gry = mat(0x55595e, 0.4, 0.7), olive = mat(0x4b5320, 0.7, 0.1), wood_ = mat(0x6b4423, 0.6), orangeM = mat(0xe8742a, 0.35, 0.3), blueM = mat(0x2a8fe8, 0.35, 0.3), whiteM = mat(0xe9ecef, 0.3, 0.2);
    const part = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o; };
    const B = (w, h, d) => new T.BoxGeometry(w, h, d), C = (r1, r2, h, n = 14) => new T.CylinderGeometry(r1, r2, h, n);
    const makePistol = () => { const g = new T.Group(); part(g, B(0.035, 0.035, 0.19), blk, 0, 0.06, -0.02); part(g, B(0.03, 0.1, 0.045), blk, 0, 0, 0.04, -0.25); part(g, B(0.006, 0.03, 0.03), blk, 0, 0.025, 0.0); return g; };
    const makeUzi = () => { const g = new T.Group(); part(g, B(0.05, 0.07, 0.26), blk, 0, 0.06, -0.03); part(g, C(0.009, 0.009, 0.08), gry, 0, 0.065, -0.2, Math.PI / 2); part(g, B(0.03, 0.17, 0.04), blk, 0, -0.04, 0.0, -0.1); part(g, B(0.028, 0.09, 0.035), blk, 0, 0.0, 0.08, -0.3); return g; };
    const makeRpg = () => { const g = new T.Group(); part(g, C(0.045, 0.045, 1.0, 16), olive, 0, 0.0, 0, Math.PI / 2); part(g, C(0.06, 0.03, 0.22, 16), olive, 0, 0.0, -0.58, Math.PI / 2);
      part(g, C(0.075, 0.075, 0.03, 16), blk, 0, 0, 0.5, Math.PI / 2); part(g, B(0.03, 0.12, 0.04), wood_, 0, -0.08, 0.1, -0.2); part(g, B(0.02, 0.05, 0.05), blk, 0, 0.065, -0.1); const war = new T.Group(); war.name = 'war';
      part(war, C(0.04, 0.04, 0.16, 12), olive, 0, 0, -0.62, Math.PI / 2); part(war, new T.ConeGeometry(0.06, 0.2, 14), olive, 0, 0, -0.8, -Math.PI / 2); g.add(war); return g; };
    const makePortal = () => { const g = new T.Group(); part(g, B(0.08, 0.1, 0.3), whiteM, 0, 0.05, 0); part(g, C(0.03, 0.05, 0.12, 14), blk, 0, 0.06, -0.2, Math.PI / 2);
      part(g, new T.SphereGeometry(0.035, 12, 10), new T.MeshBasicMaterial({ color: 0x6fd0ff }), 0, 0.06, -0.27); part(g, B(0.03, 0.12, 0.04), blk, 0, -0.06, 0.05, -0.2); return g; };
    const flat = f => () => { const g = new T.Group(), m = f(); m.rotation.set(-Math.PI / 2, 0, 0); g.add(m); return g; };   // liegt flach am Boden
    const gunDef = (id, name, make, x, y, opt) => {
      const sc = opt.sc || 1, hs = opt.hs || 1, hp = opt.hp || [0.2, -0.24, -0.45];
      const G = addGuitar(Object.assign({ id, name, make: () => { const g = flat(make)(); g.scale.setScalar(sc); return g; }, gt: 0.03 * sc, x, y, z: 4.1, yaw: Math.random() * 6, swing: { pw: 0, reach: 0 }, snd: v => sClack(v), gun: true }, opt));
      const hold = new T.Group(); hold.position.set(hp[0], hp[1], hp[2]); cam.add(hold); hold.visible = false;
      G.h.parent && G.h.parent.remove(G.h); G.h = make(); G.h.scale.setScalar(hs); G.h.visible = false; hold.add(G.h); G.hold = hold; G.hz = hp[2]; G.hs = hs; G.rec = 0; G.cool = 0; GUNS.push(G); return G; };
    const sBang = (v = 1, f = 900) => { if (!ok()) return; burst(0.12, 0.55 * v, 'bandpass', f, 0.9); burst(0.35, 0.25 * v, 'lowpass', 220, 1, 0.01); tone(95, 0.15, 0.08 * v, 'sine'); };
    const sBoom = (v = 1) => { if (!ok()) return; burst(1.2, 0.8 * v, 'lowpass', 160, 0.7); burst(0.5, 0.5 * v, 'lowpass', 600, 1); burst(0.25, 0.3 * v, 'highpass', 2000, 0.8, 0.02); tone(48, 0.9, 0.12 * v, 'sine'); };
    const sZap = (hi) => { if (!ok()) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = 'sine'; o.frequency.setValueAtTime(hi ? 900 : 500, t); o.frequency.exponentialRampToValueAtTime(hi ? 2400 : 1400, t + 0.18); g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25); o.connect(g).connect(OUTB()); o.start(t); o.stop(t + 0.3); };
    const flashM = new T.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, depthWrite: false });
    const muzzle = (G, z) => { const f = new T.Mesh(new T.SphereGeometry(0.03 * G.hs, 8, 6), flashM); f.position.set(0, 0.06 * G.hs, z * G.hs); G.hold.add(f); setTimeout(() => G.hold.remove(f), 45); };
    const hitscan = (pw, spread = 0) => { const o = cam.getWorldPosition(new T.Vector3()), d = cam.getWorldDirection(new T.Vector3());
      if (spread) d.add(new T.Vector3((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread)).normalize();
      const h = cast(o, d, 300); if (!h) return; const pt = o.clone().addScaledVector(d, h.dist);
      if (h.mesh) { RG.gunShot = true; try { impact(h.mesh, d, pw); } finally { RG.gunShot = false; } } else { spray(pt, 0xd8cfc0, 6, 1.6, 0.02); if (ok()) burst(0.05, 0.06, 'highpass', 2500, 1); } };
    const PISTOL = gunDef('pistole', 'Pistole', makePistol, -3.6, 3.2, { sc: 2.2, hs: 1.6, hp: [0.24, -0.27, -0.5], fire: G => { hitscan(1.0); sBang(1, 1100); G.rec = 1; muzzle(G, -0.12); } });
    const UZI = gunDef('uzi', 'Uzi', makeUzi, -4.6, 3.2, { sc: 1.8, hs: 1.4, hp: [0.24, -0.28, -0.5], auto: 0.075, fire: G => { hitscan(0.45, 0.04); sBang(0.55, 1500); G.rec = 0.6; muzzle(G, -0.25); } });
    const rockets = [];
    const mkRocket = () => { const m = new T.Group(); part(m, C(0.04, 0.04, 0.16, 12), olive, 0, 0, 0, Math.PI / 2); part(m, new T.ConeGeometry(0.06, 0.2, 14), olive, 0, 0, -0.18, -Math.PI / 2); m.traverse(o => { o.castShadow = false; }); return m; };   // 12.12.: kein Schatten (Schatten-Shader musste beim ersten Schuss erst übersetzt werden)
    const RPG = gunDef('panzerfaust', 'Panzerfaust', makeRpg, -6.0, 3.4, { sc: 1.4, hs: 1.0, hp: [0.22, -0.2, -0.3], fire: G => { const o = cam.getWorldPosition(new T.Vector3()), d = cam.getWorldDirection(new T.Vector3());
      const m = mkRocket();
      m.position.copy(o).addScaledVector(d, 0.8); m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, -1), d); scene.add(m);
      rockets.push({ m, o: m.position.clone(), d, s: 0, hit: cast(m.position.clone(), d, 400) }); G.rec = 2; const w = G.h.getObjectByName('war'); if (w) w.visible = false; G.reload = 2.5;
      if (ok()) { burst(0.6, 0.4, 'lowpass', 400, 0.7); const f = burst(0.5, 0.15, 'bandpass', 700, 0.8); f.frequency.exponentialRampToValueAtTime(2000, ac.currentTime + 0.4); } } });
    const fbMat0 = new T.MeshBasicMaterial({ color: 0xffb04a, transparent: true, opacity: 0.9, depthWrite: false }), smMat0 = new T.MeshBasicMaterial({ color: 0x1d1a18, transparent: true, opacity: 0.7, depthWrite: false });   // 23.12.: ohne Lichtberechnung, füllt oft das ganze Bild
    setTimeout(() => { try {   // 04.12.: Explosion vorab übersetzen (sonst Ruckler beim ersten Panzerfaust-Treffer)
      const w = new T.Group(); w.add(new T.Mesh(new T.SphereGeometry(1, 8, 6), fbMat0), new T.Mesh(new T.SphereGeometry(1, 8, 6), smMat0));
      const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(new Float32Array(3), 3)); w.add(new T.Points(pg, new T.PointsMaterial({ color: 0xffffff, size: 0.05, transparent: true, opacity: 1 }))); w.add(mkRocket());
      w.position.set(cam.position.x, cam.position.y - 300, cam.position.z); scene.add(w); cast(cam.position.clone(), new T.Vector3(0, -1, 0), 400);
      const done = () => scene.remove(w), R = RG.renderer; if (R.compileAsync) R.compileAsync(scene, cam).then(done, done); else { R.compile(scene, cam); done(); } } catch (e) {} }, 9000);
    function boom(pt) {
      play('explosion', 1); sBoom(0.6); if (RG.shake) RG.shake(Math.max(0.35, 1 - pt.distanceTo(cam.getWorldPosition(new T.Vector3())) / 40));   // gleicher Knall wie beim Auto
      spray(pt, 0xffa53a, 140, 11, 0.1); spray(pt, 0x3a3633, 90, 6, 0.13); spray(pt, 0xffe08a, 70, 14, 0.06); spray(pt, 0xff5a1a, 60, 8, 0.11);
      { const fb = new T.Mesh(new T.SphereGeometry(1, 20, 14), fbMat0.clone()); fb.position.copy(pt); scene.add(fb);
        const sm = new T.Mesh(new T.SphereGeometry(1, 16, 12), smMat0.clone()); sm.position.copy(pt); scene.add(sm);
        let t = 0; const grow = () => { t += 1 / 60; const k = Math.min(1, t / 0.35); fb.scale.setScalar(0.3 + 3.2 * k); fb.material.opacity = 0.9 * (1 - k); fb.material.color.setHSL(0.08 - 0.05 * k, 1, 0.6 - 0.25 * k);
          sm.scale.setScalar(0.5 + 4.5 * Math.min(1, t / 1.6)); sm.position.y = pt.y + t * 1.2; sm.material.opacity = 0.7 * Math.max(0, 1 - t / 1.8);
          if (t < 1.8) requestAnimationFrame(grow); else { scene.remove(fb); scene.remove(sm); } }; grow(); }
      const fl = takeLight(0xffa040, 24); fl.position.copy(pt); let k = 1; const fade = () => { k -= 0.08; fl.intensity = 80 * Math.max(0, k); if (k > 0) requestAnimationFrame(fade); else freeLight(fl); }; fade();   // 23.12.: Licht aus der festen Reserve (neue Lampe = alle Shader neu übersetzen = Hänger bei jedem Treffer)
      for (const c of (RG.car && RG.car.list) || []) { const dd = Math.hypot(c.x - pt.x, c.z - pt.z); if (dd < 7.5 && Math.abs(c.y - pt.y) < 3) { const st = st8(c.name); if (!st.boom) { st.hits += 100; st.boom = true; explode(c.name, new T.Vector3(c.x - pt.x, 2, c.z - pt.z).normalize()); } } }
      for (const g of hitExtra) if (g.userData.flesh && g.userData.onHit) { const gp = g.getWorldPosition(new T.Vector3()); if (gp.distanceTo(pt) < 6) g.userData.onHit({ point: gp, object: g }, gp.clone().sub(pt).setY(0).normalize(), 100); }
      winOctHold = true; try { for (const w of wins) if (w.visible) { const wp = new T.Box3().setFromObject(w).getCenter(new T.Vector3()); if (wp.distanceTo(pt) < 6) hitWindow({ object: w, point: wp, distance: wp.distanceTo(pt) }, 3); } } finally { winOctHold = false; if (winOctWant) { winOctWant = false; rebuildWinOct(); } }   // Kollision nur einmal neu, nicht je Scheibe
      const pp = RG.player.start; if (pp.distanceTo(pt) < 4 && typeof hurt === 'function' && !RG.drive) hurt(Math.round(45 * (1 - pp.distanceTo(pt) / 4)) + 10);
    }
    // Portal-Gun: abwechselnd blaues und oranges Portal an Wand/Boden; durchlaufen = rüber zum anderen
    const portals = [null, null]; let pNext = 0;
    const PORTAL = gunDef('portalgun', 'Portal-Gun', makePortal, -7.6, 3.2, { sc: 1.7, hs: 1.6, hp: [0.2, -0.26, -0.45], fire: G => { const o = cam.getWorldPosition(new T.Vector3()), d = cam.getWorldDirection(new T.Vector3()), h = cast(o, d, 120);
      sZap(pNext === 1); G.rec = 0.7; if (!h) return; const n = h.n.clone().normalize(), pt = o.clone().addScaledVector(d, h.dist).addScaledVector(n, 0.02);
      const i = pNext; pNext = 1 - pNext; if (portals[i]) scene.remove(portals[i].m);
      const m = new T.Mesh(new T.RingGeometry(0.42, 0.55, 40), new T.MeshBasicMaterial({ color: i ? 0xff8a1f : 0x2f9bff, side: T.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false }));
      const inner = new T.Mesh(new T.CircleGeometry(0.42, 40), new T.MeshBasicMaterial({ color: i ? 0x5a2a05 : 0x06243f, side: T.DoubleSide })); m.add(inner);
      m.scale.set(1, 1.6, 1); m.position.copy(pt); m.lookAt(pt.clone().add(n)); if (Math.abs(n.y) < 0.7) { m.up.set(0, 1, 0); m.lookAt(pt.clone().add(n)); } scene.add(m); portals[i] = { m, p: pt.clone(), n }; } });
    // 02.12.: Portal wie im Spiel: Richtung und Tempo werden mitgenommen (vorwärts rein = vorwärts raus, rückwärts rein = mit Blick aufs Portal raus),
    // kein Anhalten, keine Sperrzeit – das Austrittsportal ist nur gesperrt, bis man seinen Bereich verlassen hat (Boden + Decke = endlos fallen)
    let pLock = -1; const pPrev = new T.Vector3(), YAX = new T.Vector3(0, 1, 0);
    const sPortal = () => { if (!ok()) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();   // Durchgangs-Sound: Zisch + gleitender Ton
      o.type = 'triangle'; o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(1300, t + 0.22); o.frequency.exponentialRampToValueAtTime(700, t + 0.38);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42); o.connect(g).connect(OUTB()); o.start(t); o.stop(t + 0.45);
      const f = burst(0.35, 0.22, 'bandpass', 900, 2.5); if (f && f.frequency) f.frequency.exponentialRampToValueAtTime(3200, t + 0.3); };
    const pWall = P => Math.abs(P.n.y) < 0.7;
    const pNear = (P, pp, feet) => { const c = P.p; return pWall(P) ? Math.hypot(pp.x - c.x, pp.z - c.z) < 0.62 && feet > c.y - 1.1 && feet < c.y + 0.3
      : Math.hypot(pp.x - c.x, pp.z - c.z) < 0.55 && (P.n.y > 0 ? feet - c.y < 0.45 && feet - c.y > -0.6 : (pp.y - RG.R + RG.H) - c.y > -0.45 && (pp.y - RG.R + RG.H) - c.y < 0.6); };
    let gLock = -1;
    function gobPortal() {   // 03.12. 23:31: Goblin läuft zufällig durch ein Portal – gleiche Logik wie beim Spieler (Richtung + Schwung mitnehmen)
      const G = RG.gob && RG.gob.GOB; if (!G || G.dead || !portals[0] || !portals[1]) { gLock = -1; return; }
      const feet = G.pos.y, head = feet + 1.1, near = P => { const c = P.p, r = Math.hypot(G.pos.x - c.x, G.pos.z - c.z);
        return pWall(P) ? r < 0.6 && feet > c.y - 1.1 && feet < c.y + 0.3 : P.n.y > 0 ? r < 0.55 && feet - c.y < 0.45 && feet - c.y > -0.6 : r < 0.55 && head - c.y > -0.45 && head - c.y < 0.6; };
      if (gLock >= 0 && !near(portals[gLock])) gLock = -1;
      for (let i = 0; i < 2; i++) { const P = portals[i], Q = portals[1 - i]; if (i === gLock || !near(P)) continue;
        const vin = new T.Vector3(G.vhx || 0, G.vy || 0, G.vhz || 0), inD = P.n.clone().negate(), outD = Q.n.clone();
        if (pWall(P) && pWall(Q)) vin.applyAxisAngle(YAX, Math.atan2(outD.x, outD.z) - Math.atan2(inD.x, inD.z));
        else { const q = new T.Quaternion(); if (inD.dot(outD) < -0.999) q.setFromAxisAngle(pWall(P) ? YAX : new T.Vector3(1, 0, 0), Math.PI); else q.setFromUnitVectors(inD.normalize(), outD.normalize()); vin.applyQuaternion(q); }
        const c = Q.p, out = c.clone().addScaledVector(outD, pWall(Q) ? 0.55 : 0); let nf;
        if (pWall(Q)) { nf = pWall(P) ? c.y + (feet - P.p.y) : c.y - 0.85; const fl = floorAt(out.x, c.y + 0.3, out.z); if (isFinite(fl)) nf = Math.max(nf, fl + 0.01); if (Math.hypot(vin.x, vin.z) < 2) { vin.x = outD.x * 2; vin.z = outD.z * 2; } }
        else if (Q.n.y > 0) { nf = c.y + 0.05; if (vin.y < 3) vin.y = 3; }
        else nf = c.y - 1.15;
        G.pos.set(out.x, nf, out.z); G.vy = vin.y > 0 ? vin.y : Math.min(vin.y, -0.01); G.kb.set(vin.x, 0, vin.z); G.apex = null; G.free = true; G.escape = null;
        if (Math.hypot(vin.x, vin.z) > 0.1) G.yaw = Math.atan2(vin.x, vin.z);
        gLock = 1 - i; sPortal(); break; }
    }
    function portalTick(dt) {
      gobPortal();
      if (!portals[0] || !portals[1] || RG.drive) { pLock = -1; if (RG.vel) pPrev.copy(RG.vel); return; }
      const pp = RG.player.start, feet = pp.y - RG.R;
      if (pLock >= 0 && !pNear(portals[pLock], pp, feet)) pLock = -1;
      for (let i = 0; i < 2; i++) { const P = portals[i], Q = portals[1 - i];
        if (i === pLock || !pNear(P, pp, feet)) continue;
        const vin = RG.vel ? (pPrev.lengthSq() > RG.vel.lengthSq() ? pPrev.clone() : RG.vel.clone()) : new T.Vector3();   // Tempo von vor dem Aufprall (Kollision hat es schon gebremst)
        const inD = P.n.clone().negate(), outD = Q.n.clone(); let yawAdd = null, yawSet = null;
        if (pWall(P) && pWall(Q)) { const rot = Math.atan2(outD.x, outD.z) - Math.atan2(inD.x, inD.z); vin.applyAxisAngle(YAX, rot); yawAdd = rot; }
        else { const q = new T.Quaternion(); if (inD.dot(outD) < -0.999) q.setFromAxisAngle(pWall(P) ? YAX : new T.Vector3(1, 0, 0), Math.PI); else q.setFromUnitVectors(inD.normalize(), outD.normalize()); vin.applyQuaternion(q);
          if (pWall(Q)) yawSet = Math.atan2(-outD.x, -outD.z); }
        let nf;   // neue Fußhöhe
        const c = Q.p, out = c.clone().addScaledVector(outD, pWall(Q) ? 0.66 : 0);
        if (pWall(Q)) { nf = pWall(P) ? c.y + (feet - P.p.y) : c.y - 0.85; const fl = floorAt(out.x, c.y + 0.3, out.z); if (isFinite(fl)) nf = Math.max(nf, fl + 0.01); }
        else if (Q.n.y > 0) { nf = c.y + 0.05; if (vin.y < 2.5) vin.y = 2.5; }   // aus dem Boden: nach oben raus
        else nf = c.y - RG.H - 0.05;   // aus der Decke: Kopf knapp darunter, Fallen geht weiter
        RG.player.start.set(out.x, nf + RG.R, out.z); RG.player.end.set(out.x, nf + RG.H - RG.R, out.z); if (RG.vel) RG.vel.copy(vin);
        if (yawAdd !== null) cam.rotation.y += yawAdd; else if (yawSet !== null) cam.rotation.y = yawSet;
        pLock = 1 - i; sPortal(); break; }
      if (RG.vel) pPrev.copy(RG.vel);
    }
    // Feuern: Klick/F/Knopf „Schlagen“; Uzi feuert, solange gedrückt
    let gDown = false;
    RG.gunDown = G => { gDown = true; if (G.reload > 0 || G.cool > 0) return; G.cfg.fire(G); G.cool = G.cfg.auto || 0.18; };
    const up = () => { gDown = false; };
    addEventListener('mouseup', e => { if (e.button === 0) up(); }); addEventListener('keyup', e => { if (e.code === 'KeyF') up(); });
    { const bh = document.getElementById('bHit'); if (bh) bh.addEventListener('touchend', up); }
    RG.gunHeld = () => { const H = heldG(); return !!(H && H.cfg.gun && RG.active && !RG.drive); };
    RG.gunTick = dt => {
      const H = heldG();
      for (const G of GUNS) { const on = H === G && RG.active && !RG.drive; G.hold.visible = on; G.h.visible = on; G.cool -= dt; if (G.reload > 0) { G.reload -= dt; if (G.reload <= 0) { const w = G.h.getObjectByName('war'); if (w) w.visible = true; } }
        G.rec = Math.max(0, G.rec - dt * 7); G.hold.position.z = G.hz + G.rec * 0.04; G.hold.rotation.x = G.rec * 0.15;
        if (on && gDown && G.cfg.auto && G.cool <= 0) { G.cfg.fire(G); G.cool = G.cfg.auto; } }
      if (!H || !H.cfg.gun) gDown = false;
      for (let i = rockets.length - 1; i >= 0; i--) { const r = rockets[i]; r.s += 45 * dt; const end = r.hit ? r.hit.dist : 400;
        if (r.s >= end) { const pt = r.o.clone().addScaledVector(r.d, Math.max(0, end - 0.1)); scene.remove(r.m); rockets.splice(i, 1); if (r.hit && r.hit.mesh) impact(r.hit.mesh, r.d, 3); if (r.hit) boom(pt); continue; }
        r.m.position.copy(r.o).addScaledVector(r.d, r.s); if (Math.random() < 0.6) spray(r.m.position.clone(), 0xbdb6ad, 2, 0.4, 0.04); }
      portalTick(dt);
    };
    // Schlüssel-Schwert: Bart/Griff gold, Klinge (Schaft mit Bart-Zähnen) silber, 1,30 m
    const makeKey = () => { const g = new T.Group(), gold = mat(0xc9a03a, 0.45, 0.7), silver = mat(0xb9bec4, 0.55, 0.6);   // matteres Metall (02.12.)
      for (const [w, h, x, y] of [[0.40, 0.05, 0, 0.025], [0.40, 0.05, 0, 0.375], [0.05, 0.40, -0.175, 0.2], [0.05, 0.40, 0.175, 0.2]]) part(g, B(w, h, 0.045), gold, x, y, 0);   // Griff: viereckiger Ring 40 cm
      part(g, C(0.045, 0.045, 0.30, 16), mat(0x141414, 0.85, 0.05), 0, 0.2, 0);   /* 02.12.: Griff = Klinge läuft durch den Ring, schwarz ummantelt */
      part(g, B(0.09, 0.06, 0.06), gold, 0, 0.43, 0); part(g, B(0.12, 0.02, 0.07), gold, 0, 0.47, 0);
      part(g, C(0.04, 0.04, 0.99, 16), silver, 0, 0.975, 0); part(g, new T.ConeGeometry(0.04, 0.05, 16), silver, 0, 1.495, 0);   // Klinge: 5-cm-Stange
      for (const [y, w] of [[1.26, 0.10], [1.33, 0.07], [1.40, 0.10]]) part(g, B(w, 0.055, 0.03), silver, 0.04 + w / 2, y, 0);
      part(g, B(0.06, 0.2, 0.03), silver, 0.065, 1.33, 0); return g; };
    const keyWorld = () => { const g = new T.Group(), k = makeKey(); k.position.y = -0.65; g.add(k); return g; };
    addGuitar({ id: 'schluesselschwert', name: 'Schlüssel-Schwert', make: keyWorld, gt: 0.03, drop: 0.03, x: -9.8, y: 2.6, z: 4.1, yaw: 0.8, swing: { pw: 1.5, reach: 2.6 }, combo: true,
      hold: h => { h.scale.setScalar(0.72); h.position.set(0, (0.65 - 0.2) * 0.72, 0); }, snd: v => sClang() });   // Hand am Ring
  }
  // Startbereit erst, wenn alle Shader übersetzt sind (Ladebalken der Seite wartet darauf)
  RG.ready = new Promise(res => requestAnimationFrame(() => requestAnimationFrame(async () => { try { for (const m of (typeof mirrors !== 'undefined' ? mirrors : [])) m.visible = true; setTimeout(() => { for (const m of mirrors) m.visible = false; }, 2000); } catch (e) {}
      try { for (const o of things) if (cars.includes(o) && (kind(o) === 'body' || kind(o) === 'light')) { prep(o); const sn = snap.find(x => x.o === o); if (sn) { sn.pg = o.geometry.clone(); sn.pm = o.material.clone(); } } } catch (e) { console.warn(e); } try { if (R0.compileAsync) await R0.compileAsync(scene, cam); } catch (e) {} requestAnimationFrame(() => requestAnimationFrame(res)); })));


  // Aktionsknöpfe unten mittig: immer nur einer sichtbar (Reihenfolge = Vorrang); obere Reihe ebenso, und nur passend zum unteren Knopf
  { const st = document.createElement('style'); st.textContent = '.rgSupp{display:none!important}'; document.head.appendChild(st); }
  const BTN_LOW = ['rgTalk', 'rgPick', 'rgCar', 'rgGob', 'rgSk', 'rgDoor', 'rgTv', 'rgPq', 'rgIce'], BTN_HIGH = ['rgTvGo', 'rgCans'];
  const btnEl = id => { const el = document.getElementById(id); if (el && !el._rgP) { el._rgP = true;   // .hidden meldet auch "unterdrückt" -> Tastatur (E/Enter) löst nur den sichtbaren Knopf aus
      Object.defineProperty(el, 'hidden', { configurable: true, get() { return this.hasAttribute('hidden') || this.classList.contains('rgSupp'); }, set(v) { if (v) this.setAttribute('hidden', ''); else this.removeAttribute('hidden'); } }); } return el; };
  function btnArbiter() {
    let win = null;
    for (const id of BTN_LOW) { const el = btnEl(id); if (!el) continue; const want = !el.hasAttribute('hidden'); if (want && !win) { win = id; el.classList.remove('rgSupp'); } else el.classList.toggle('rgSupp', want); }
    let hi = null;
    for (const id of BTN_HIGH) { const el = btnEl(id); if (!el) continue; const want = !el.hasAttribute('hidden'), ok_ = want && !(id === 'rgTvGo' && win && win !== 'rgTv'); if (ok_ && !hi) { hi = id; el.classList.remove('rgSupp'); } else el.classList.toggle('rgSupp', want); }
  }
  RG.btnArb = btnArbiter;
  // 11.12.: Touch-Steuerung im PlayStation-Layout (△ oben = Aktion/Grinden, ○ rechts, ✕ unten = Springen/Gas, □ links = Rennen/Flip/Bremse); Hinweis mittig statt Aktionsknöpfen
  const PS = (() => {   // 18.12.: Touch-Knöpfe wie am Controller (Retroid Pocket / Backbone): rechts die Raute, Position = Knopf am Gerät; △ oben = Aktion, R1 = Werfen
    const st = document.createElement('style');
    st.textContent = '#rgPS{position:fixed;transition:opacity .5s;right:calc(8px + env(safe-area-inset-right));bottom:calc(6px + env(safe-area-inset-bottom));width:160px;height:160px;z-index:12;pointer-events:none}' +
      '#rgPS .ps{position:absolute;width:55px;height:55px;border-radius:50%;background:rgba(20,22,24,.38);border:1.5px solid rgba(255,255,255,.3);display:grid;place-items:center;text-align:center;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;font:600 11px system-ui;letter-spacing:-.02em;line-height:1.05;color:rgba(235,235,235,.9);overflow:hidden;padding:0 2px;box-sizing:border-box}' +
      '#rgPS .ps.on{background:rgba(255,255,255,.3)}#rgPS .t{left:52.5px;top:0}#rgPS .c{right:0;top:52.5px}#rgPS .x{left:52.5px;bottom:0}#rgPS .q{left:0;top:52.5px}' +
      '#rgPS .ps.act{background:rgba(200,55,30,.55);border-color:rgba(255,255,255,.5)}' +
      '#rgPS .r1{right:0;top:-46px;width:66px;height:34px;border-radius:12px 12px 8px 8px}' +
      '#rgPS .ps.run{box-shadow:0 0 0 2px rgba(255,255,255,.8) inset}' +
      'html.rgPS #bJump,html.rgPS #bRun,html.rgPS #bFlip,html.rgPS #bShov,html.rgPS #bPush,html.rgPS #bHit,html.rgPS #bThrow,html.rgPS #bGas,html.rgPS #bBrk,html.rgPS #bTret,html.rgPS #bWhee,html.rgPS #bBrems{opacity:0!important;pointer-events:none!important}' +
      'html.rgPS #rgTalk,html.rgPS #rgPick,html.rgPS #rgCar,html.rgPS #rgGob,html.rgPS #rgSk,html.rgPS #rgBk,html.rgPS #rgDoor,html.rgPS #rgTv,html.rgPS #rgPq,html.rgPS #rgIce,html.rgPS #rgTvGo,html.rgPS #rgCans,html.rgPS #rgMail,html.rgPS #rgMailOpen{opacity:0!important;pointer-events:none!important}' +
      '#rgPS .ps[hidden],#rgPS[hidden]{display:none!important}';   // Aktionsknöpfe mittig gibt es auf dem Handy nicht mehr – sie stehen auf △
    document.head.appendChild(st);
    const box = document.createElement('div'); box.id = 'rgPS'; box.hidden = true;
    const mk = cls => { const b = document.createElement('div'); b.className = 'ps ' + cls; box.appendChild(b); return b; };
    const bT = mk('t'), bC = mk('c'), bX = mk('x'), bQ = mk('q'), bR = mk('r1');
    document.body.appendChild(box);   // nicht in #touch: sonst schiebt die Knopf-Anordnung (btnLayout) das Pad weg
    const E = id => document.getElementById(id), vis = el => el && !el.hidden && !el.hasAttribute('hidden');
    const fire = (el, type) => { if (el) el.dispatchEvent(new Event(type, { bubbles: false, cancelable: true })); };
    const LOW = ['rgTalk', 'rgPick', 'rgCar', 'rgGob', 'rgSk', 'rgBk', 'rgDoor', 'rgTv', 'rgPq', 'rgIce', 'rgMailOpen', 'rgMail'], HIGH = ['rgTvGo', 'rgCans'];
    const first = ids => { for (const id of ids) { const el = E(id); if (vis(el)) return el; } return null; };
    const actFire = el => { if (!el) return; if (/^rgMail/.test(el.id)) el.click(); else fire(el, 'touchstart'); };
    const sk = () => RG.skate && RG.skate.SK;
    const mode = () => { const h = document.documentElement.classList; return sk() && sk().on ? 'skate' : h.contains('rgSkate') ? 'bike' : h.contains('rgDrv') ? 'car' : 'walk'; };
    const label = el => (el ? (el.textContent || '').replace(/\s*\b[EGQRT]\b\s*$/, '').trim() : '');
    const held = {};
    const hold = (key, t, down) => { if (down) { held[key] = t; fire(t, 'touchstart'); } else { fire(held[key] || t, 'touchend'); held[key] = null; } };
    const press = (key, el, down) => { el.classList.toggle('on', down); const m = mode();
      if (key === 't') { if (!down) return; const S = sk();
        if (m === 'skate' && S) { S.tGrind = true; return; }   // 20.12.: △ auf dem Board = nur Grind
        const a = first(LOW); if (a) actFire(a); else if (m === 'walk' && vis(E('bThrow'))) fire(E('bThrow'), 'touchstart'); return; }   // 23.12.: △ = Aktion, sonst Werfen
      if (key === 'x') { if (m === 'walk') { if (!down) return; const hi = first(HIGH); if (hi) fire(hi, 'touchstart'); else if (vis(E('bHit'))) fire(E('bHit'), 'touchstart'); return; }   // ✕ zu Fuß: TV starten / Dosen, sonst Schlagen/Schießen
        hold('x', m === 'car' ? E('bGas') : m === 'bike' ? E('bTret') : E('bJump'), down); return; }
      if (key === 'c') { if (m === 'walk') return hold('c', E('bJump'), down); if (m === 'car') return hold('c', E('bJump'), down); if (m === 'bike') return hold('c', E('bWhee'), down); if (m === 'skate') { if (down) fire(E('rgSk'), 'touchstart'); return; } return; }   // ○ = Springen / Handbremse / Wheelie; auf dem Board Absteigen
      if (key === 'q') hold('q', m === 'car' ? E('bBrk') : m === 'bike' ? E('bBrems') : m === 'skate' ? E('bFlip') : E('bRun'), down);
    };
    for (const [key, el] of [['t', bT], ['c', bC], ['x', bX], ['q', bQ], ['r', bR]]) {
      el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); RG.evT = e.timeStamp; press(key, el, true); }, { passive: false });
      for (const ev of ['touchend', 'touchcancel']) el.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); RG.evT = e.timeStamp; press(key, el, false); }, { passive: false });
    }
    if (RG.lookOn) RG.lookOn(bQ, () => mode() === 'walk' && !RG.drive);   // 23.12.: auf „Rennen“ halten und wischen = umschauen
    let tt = 0, padRun = false, padMail = false, padCan = false;
    return { tick(dt) {
      // Controller: □ = Rennen (zu Fuß), über die Shift-Taste der Seite
      const gp = gp_(), q = !!(gp && gp.buttons[2] && gp.buttons[2].pressed) && mode() === 'walk' && !RG.drive;
      if (q !== padRun) { padRun = q; if (RG.keys) RG.keys.ShiftRight = q; }
      { const y = !!(gp && gp.buttons[3] && gp.buttons[3].pressed); if (y && !padMail && mode() === 'walk') { const mo = E('rgMailOpen'), mi = E('rgMail'); if (vis(mo)) mo.click(); else if (vis(mi)) mi.click(); } padMail = y; }   // 18.12.: Briefkasten auch mit △
      { const y = !!(gp && gp.buttons[0] && gp.buttons[0].pressed); if (y && !padCan && mode() === 'walk' && vis(E('rgCans'))) fire(E('rgCans'), 'touchstart'); padCan = y; }   // Dosen aufstellen mit ✕ (wie am Handy)
      if ((tt += dt) < 0.12) return; tt = 0;
      const on = !!(RG.touch && RG.active && !document.getElementById('touch')?.hidden);
      document.documentElement.classList.toggle('rgPS', !!RG.touch); document.documentElement.classList.remove('rgPSw'); box.hidden = !on;
      if (!on) return;
      const m = mode(), S = sk(), hb = E('bHit'), hi = first(HIGH), lo = first(LOW);
      const L = m === 'skate' ? { x: 'Ollie', c: 'Absteigen', q: 'Flip', t: 'Grind', r: null }
        : m === 'car' ? { x: 'Gas', q: 'Bremse', c: 'Hand\u00adbremse', t: label(E('rgCar')) || 'Aussteigen', r: null }
        : m === 'bike' ? { x: 'Treten', q: 'Bremse', c: 'Wheelie', t: label(E('rgBk')) || 'Absteigen', r: null }
        : { c: 'Springen', q: E('bRun') && E('bRun').classList.contains('lock') ? 'Rennen fest' : 'Rennen', x: hi ? label(hi) : vis(hb) ? label(hb) || 'Schlagen' : null, t: lo ? label(lo) : vis(E('bThrow')) ? label(E('bThrow')) : null, r: null };
      for (const [b, k] of [[bT, 't'], [bC, 'c'], [bX, 'x'], [bQ, 'q'], [bR, 'r']]) { b.hidden = !L[k]; if (L[k] && b.innerHTML !== L[k]) { b.innerHTML = L[k]; const n = L[k].replace(/\u00ad/g, '').length; b.style.fontSize = n > 14 ? '8.5px' : n > 7 ? '9.5px' : ''; } }
      bT.classList.toggle('act', m === 'walk' && !!lo); bX.classList.toggle('act', m === 'walk' && !!hi);
      bQ.classList.toggle('run', m === 'walk' && !!E('bRun') && E('bRun').classList.contains('on'));
    } };
  })();
  // Knöpfe dürfen sich nie überlappen (Handy + Rechner): alle 0,15 s prüfen und überlappende Knöpfe nach oben (notfalls nach links) schieben.
  // Feste Steuerknöpfe haben Vorrang, Aktionsknöpfe weichen aus. Verschoben wird nur über die CSS-Eigenschaft translate (die eigentliche Position bleibt).
  const LAY_FIRST = ['stick', 'bPause', 'bGas', 'bPush', 'bBrk', 'bJump', 'bRun', 'bFlip', 'bShov', 'bHit', 'bThrow'];
  let layT = 0;
  function btnLayout(dt) {
    if ((layT += dt) < 0.15) return; layT = 0;
    const els = [...document.querySelectorAll('#touch > *, body > button')];
    const rank = e => { const i = LAY_FIRST.indexOf(e.id); return i < 0 ? 100 : i; };
    els.sort((a, b) => rank(a) - rank(b));
    for (const e of els) e.style.translate = '';
    const placed = [], G = 8, gap = (a, b) => a.left < b.right + G && a.right > b.left - G && a.top < b.bottom + G && a.bottom > b.top - G;
    for (const e of els) {
      const r0 = e.getBoundingClientRect(); if (r0.width < 2 || r0.height < 2 || getComputedStyle(e).visibility === 'hidden') continue;
      let dx = 0, dy = 0;
      const box = () => ({ left: r0.left + dx, right: r0.right + dx, top: r0.top + dy, bottom: r0.bottom + dy });
      for (let k = 0; k < 24; k++) { const h = placed.find(p => gap(box(), p)); if (!h) break; dy = h.top - G - r0.bottom; }
      if (r0.top + dy < 56) { dy = 0; for (let k = 0; k < 24; k++) { const h = placed.find(p => gap(box(), p)); if (!h) break; dx = h.left - G - r0.right; } }   // oben kein Platz: nach links
      if (dx || dy) e.style.translate = Math.round(dx) + 'px ' + Math.round(dy) + 'px';
      placed.push(box());
    }
  }
  // 23.12.: HD passt sich laufend der Leistung an (ersetzt die einmalige Messung beim Start). Läuft es 2 × 2,5 s unter 48 FPS: Stufe 1 = Umgebungsverdeckung + Tiefenunschärfe aus,
  // 2 = Auflösung 1,15, 3 = Auflösung 1,0 + Glühen aus. Bringt eine Stufe nichts (z. B. Stromsparmodus mit festen 30 FPS), wird sie zurückgenommen und nicht weiter reduziert.
  const QL = { lv: 0, n: 0, t: 0, last: 0, low: 0, before: 0, skip: 0, stop: false, fps: 0 }; RG.quality = QL;
  function qualSet(lv) {
    const f = RG.fx; if (!f) return; QL.lv = lv; f.ao.enabled = lv < 1; f.bl.enabled = lv < 3;
    const base = Math.min(devicePixelRatio, 1.5), pr = lv >= 3 ? 1 : lv >= 2 ? Math.min(base, 1.15) : base;
    if (Math.abs(R0.getPixelRatio() - pr) > 0.01) { R0.setPixelRatio(pr); R0.setSize(innerWidth, innerHeight); f.comp.setPixelRatio(pr); f.comp.setSize(innerWidth, innerHeight); }
    QL.skip = performance.now() + 1500; QL.n = QL.t = 0;
  }
  function qualTick() {
    const n = performance.now(), d = n - QL.last; QL.last = n;
    if (QL.stop || !HD || !RG.fx || !RG.fx.on || !RG.active || document.hidden || n < QL.skip) { QL.n = QL.t = 0; return; }
    if (d > 350) { if ((QL.hic = (QL.hic || 0) + 1) < 4) return; } else QL.hic = 0;   // einzelne Hänger (Laden, Übersetzen) zählen nicht
    QL.n++; QL.t += d; if (QL.t < 2500) return;
    const fps = QL.fps = 1000 * QL.n / QL.t; QL.n = QL.t = 0;
    if (QL.before) { const b = QL.before; QL.before = 0; if (fps < b * 1.08) { qualSet(QL.lv - 1); QL.stop = true; return; } }
    if (fps >= 48) { QL.low = 0; return; }
    if (++QL.low >= 2 && QL.lv < 3) { QL.low = 0; QL.before = fps; qualSet(QL.lv + 1); }
  }
  function extraTick(dt) { qualTick(); PS.tick(dt); ventTick(); fallTick(); boltTick(dt); canTick(dt); canUiTick(dt); skTick(dt); bkTick(dt); realTick(dt); lmTick(dt); camFocusTick(dt); fpsTick(dt); }
  /* ---------- Schleife ---------- */
  const batPos = RG.b2t(BAT.x, BAT.y, BAT.z), tmp = new T.Vector3();
  let last = performance.now();
  (function tick() {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    hand.visible = has && RG.active && !gHeld() && !RG.drive;
    { const HG = heldG(); bHit.hidden = !((has || (HG && HG.cfg.swing)) && RG.active && RG.touch && !RG.drive); bHit.textContent = (HG === XBOW || (HG && HG.cfg.gun)) ? 'Schießen' : 'Schlagen'; RG.wpn = !!(has || (HG && !HG.cfg.noDmg && (HG === XBOW || HG.cfg.gun || HG.cfg.swing))); }   // 11.12.: Waffe in der Hand -> Gaming-Overlay (nicht bei Klobürste/Fernbedienung)
    const ph = padHit(); if (ph && !padPrev) doSwing(); padPrev = ph;
    climbBoost(now);
    if (RG.active && wasFloor && !RG.onFloor && RG.vel && RG.vel.y > 4.5) play('jump', 0.7); wasFloor = !!RG.onFloor;
    fireTick(dt, now);
    gTick(dt);
    { const H = heldG(), key = (has ? 'bat' : '') + (H ? H.cfg.id : ''), veh = RG.drive ? 'car' : SK.on ? 'sk' : BK.on ? 'bk' : '';   // 04.12.: Tastenhilfe bei Wechsel
      if (key !== hintKey) { if (key && !veh) itemHint(H || BATG); else if (!key && hintKey && !veh) keyHint('Zu Fuß', WALK_KEYS, 4000); hintKey = key; }
      if (veh !== hintVeh) { if (!veh && hintVeh) keyHint('Zu Fuß', WALK_KEYS, 4000); hintVeh = veh; } }
    carTick(dt);
    liveTick(dt, now);
    extraTick(dt);
    if (RG.gunTick) RG.gunTick(dt);
    SP.rest.p[1] = restY();   // Ruhehöhe je nach gehaltenem Gegenstand
    if (swing >= 0) {
      swing += dt; const t = swing;
      // realistischer Schwung: über die rechte Schulter ausholen, schnell diagonal durch die Mitte, durchschwingen, zurück
      const ease = (a, b, k, f) => swingPose(a, b, f(Math.max(0, Math.min(1, k))));
      const CP = comboStep === 1 ? SPL : comboStep === 2 ? SPO : SP;
      if (!hitDone && t > 0.27) { hitDone = true; const HG = heldG(); if (HG && HG.cfg.swing) strike(HG.cfg.swing.pw * (comboStep === 2 ? 2 : 1), HG.cfg.swing.reach, HG.cfg.snd); else strike(comboStep === 2 ? 2 : 1); }   // unabhängig von der Bildrate (vorher übersprungen bei Rucklern)
      if (t < 0.20) ease(SP.rest, CP.wind, t / 0.20, k => 1 - (1 - k) * (1 - k));
      else if (t < 0.30) ease(CP.wind, CP.hit, (t - 0.20) / 0.10, k => k * k);
      else if (t < 0.38) ease(CP.hit, CP.follow, (t - 0.30) / 0.08, k => 1 - (1 - k) * (1 - k));
      else if (t < SW) ease(CP.follow, SP.rest, (t - 0.38) / (SW - 0.38), k => k * k * (3 - 2 * k));
      else { swingPose(SP.rest, SP.rest, 0); swing = -1; comboEnd = performance.now(); if (swQ) { swQ = false; doSwing(); } }   // Druck während des Schlags wird gemerkt -> Kombo flüssig
    } else if (has) hand.position.y = restY();
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i]; q.life -= dt; const a = q.p.geometry.attributes.position;
      for (let j = 0; j < q.vel.length; j++) { q.vel[j].y -= GRAV * dt; a.array[j * 3] += q.vel[j].x * dt; a.array[j * 3 + 1] = Math.max(0.01, a.array[j * 3 + 1] + q.vel[j].y * dt); a.array[j * 3 + 2] += q.vel[j].z * dt; }
      a.needsUpdate = true; q.p.material.opacity = Math.max(0, q.life / 1.3);
      if (q.life <= 0) { scene.remove(q.p); q.p.geometry.dispose(); parts.splice(i, 1); }
    }
    for (let i = chunks.length - 1; i >= 0; i--) {
      const q = chunks[i]; q.life -= dt; q.v.y -= GRAV * dt; q.m.position.addScaledVector(q.v, dt);
      if (q.m.position.y < q.floor) { q.m.position.y = q.floor; q.v.y *= -0.3; q.v.x *= 0.6; q.v.z *= 0.6; q.w.multiplyScalar(0.6); }
      q.m.rotation.x += q.w.x * dt; q.m.rotation.y += q.w.y * dt; q.m.rotation.z += q.w.z * dt;
      if (q.life <= 0) { scene.remove(q.m); chunks.splice(i, 1); }
    }
    for (let i = shakes.length - 1; i >= 0; i--) {
      const s = shakes[i]; s.t -= dt; const amp = Math.max(0, s.t) * 0.06;
      for (const o of things) {
        if (carOf(o) !== s.car) continue; if (!o.userData.base) o.userData.base = o.matrix.clone();
        o.matrix.copy(o.userData.base); if (s.t > 0) { tmp.set((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp * 0.5, (Math.random() - 0.5) * amp); o.matrix.elements[12] += tmp.x; o.matrix.elements[13] += tmp.y; o.matrix.elements[14] += tmp.z; }
        o.matrixWorldNeedsUpdate = true;
      }
      if (s.t <= 0) shakes.splice(i, 1);
    }
    tpLate();
    btnArbiter();
    btnLayout(dt);
    requestAnimationFrame(tick);
  })();
}
