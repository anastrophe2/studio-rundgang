// Studio Rundgang – Baseballkeule (Easteregg, 28.11.2026)
// Eigenes Modul (KV app:rundgang:bat). Braucht window.RG aus der Seite und RG.cars (Auto-Meshes, einzeln geladen).
// Keule liegt in der ungenutzten OG-Fläche (über das Easteregg erreichbar). Einsammeln = hingehen.
// Schlagen: Klick / F, Touch-Knopf „Schlagen“, Controller B oder RT. Autos und Kühlschrank bekommen Dellen, Scheiben splittern,
// Klos und Waschbecken zerspringen nach 3 Schlägen, Gebäudefenster lassen sich einschlagen (danach durchklettern).
// Gitarre in Aufnahme 1: Knopf „Aufheben“ (E/G, Controller X), werfen wie schlagen; Aufprall wirkt wie die Keule.

const BAT = { x: -7.5, y: 0.5, z: 4.1 };      // Blender-Koordinaten: Mitte der ungenutzten OG-Fläche
const REACH = 1.9;                            // Reichweite ab Auge (m)

export function init(RG) {
  const T = RG.THREE, cam = RG.camera, scene = RG.scene;
  if (!cam.parent) scene.add(cam);            // damit die Keule in der Hand mitgerendert wird
  const cars = (RG.cars || []).filter(o => o.isMesh);
  const wins = (RG.windows || []).filter(o => o.isMesh);       // Gebäudefenster (einzeln geladen, eigene Kollision RG.winOct)
  const props = (RG.props || []).filter(o => o.isMesh);       // Kühlschrank, Klos, Waschbecken (einzeln, Kollision in RG.winOct)
  const things = cars.concat(props);
  const broken = [];                                           // zerschlagene Fenster: Box3 (Welt) zum Durchklettern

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
  // in der Hand (Ego-Perspektive)
  const hand = new T.Group(); hand.position.set(0.30, -0.36, -0.52); cam.add(hand);
  const held = makeBat(); hand.add(held); hand.visible = false;
  const REST = { x: 0.35, y: 0.0, z: -0.35 }, UP = { x: 0.75, y: 0.2, z: -0.6 }, HIT = { x: -1.25, y: -0.45, z: 1.1 };
  const setPose = (a, b, k) => { hand.rotation.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k); };
  setPose(REST, REST, 0);

  /* ---------- Oberfläche ---------- */
  const st = document.createElement('style');
  st.textContent = '#bHit{right:calc(28px + env(safe-area-inset-right));bottom:calc(122px + env(safe-area-inset-bottom));background:rgba(200,55,30,.45);border-color:#c8371e}' +
    '#rgBatToast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:18;padding:9px 15px;border-radius:10px;background:rgba(20,19,18,.86);font:600 14px system-ui;color:#ece8e2;pointer-events:none;text-align:center}';
  document.head.appendChild(st);
  const bHit = document.createElement('div'); bHit.className = 'tbtn'; bHit.id = 'bHit'; bHit.textContent = 'Schlagen'; bHit.hidden = true;
  (document.getElementById('touch') || document.body).appendChild(bHit);
  let toastT; const toast = (msg, ms = 3500) => { let t = document.getElementById('rgBatToast'); if (!t) { t = document.createElement('div'); t.id = 'rgBatToast'; document.body.appendChild(t); } t.innerHTML = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, ms); };

  /* ---------- Sound ---------- */
  let ac = null;
  const sndOn = () => { try { return localStorage.getItem('rg_snd') !== '0'; } catch (e) { return true; } };
  const unlock = () => { try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); decodeAll(); } catch (e) {} };
  ['pointerdown', 'keydown', 'touchend'].forEach(ev => addEventListener(ev, unlock, { capture: true, passive: true }));
  const ok = () => sndOn() && ac && ac.state === 'running';
  let nb = null; const noise = () => { if (nb) return nb; const n = ac.sampleRate; nb = ac.createBuffer(1, n, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return nb; };
  const burst = (dur, vol, type, f, q = 1, t0 = 0) => { const t = ac.currentTime + t0, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(ac.destination); s.start(t, Math.random() * 0.5, dur + 0.05); return fl; };
  const tone = (f, dur, vol, type = 'triangle', t0 = 0) => { const t = ac.currentTime + t0, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.05); };
  const sWhoosh = () => { if (!ok()) return; const f = burst(0.22, 0.12, 'bandpass', 500, 0.8); f.frequency.exponentialRampToValueAtTime(2200, ac.currentTime + 0.2); };
  const sClang = () => { if (!ok()) return; burst(0.12, 0.35, 'bandpass', 900, 0.7); [317, 523, 781, 1140].forEach((f, i) => tone(f * (0.95 + Math.random() * 0.1), 0.35 + i * 0.1, 0.06, 'triangle')); burst(0.25, 0.15, 'lowpass', 300, 1); };
  const sGlass = () => { if (!ok()) return; burst(0.7, 0.3, 'highpass', 3500, 0.7); for (let i = 0; i < 9; i++) tone(2500 + Math.random() * 4000, 0.12 + Math.random() * 0.2, 0.025, 'sine', Math.random() * 0.45); };
  const sThud = () => { if (!ok()) return; burst(0.16, 0.3, 'lowpass', 220, 1); };
  /* eigene Sounds von Alex (MP3 im Repo, über jsDelivr) */
  const SND_BASE = 'https://cdn.jsdelivr.net/gh/anastrophe2/studio-rundgang@c5d290cdc9a6556ad3108343084978cf54ccac9d/sounds/';
  const SFX = {}, sRaw = {}, ATK = ['attack1', 'attack2', 'attack3', 'powerattack'], YEAH = ['powerup', 'ohyeah'];
  function decode(n) { if (!ac || !sRaw[n] || SFX[n]) return; const b = sRaw[n]; delete sRaw[n]; SFX[n] = 'pending'; ac.decodeAudioData(b).then(x => { SFX[n] = x; }, () => { delete SFX[n]; }); }
  function decodeAll() { for (const n in sRaw) decode(n); }
  ['menu', 'jump', 'explosion', 'gameover', ...ATK, ...YEAH].forEach(n => fetch(SND_BASE + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).then(b => { if (b) { sRaw[n] = b; decode(n); } }).catch(() => {}));
  const play = (names, vol = 0.85) => {
    if (!sndOn() || !ac) return false;
    const n = Array.isArray(names) ? names[Math.random() * names.length | 0] : names, b = SFX[n];
    if (!b || b === 'pending') return false;
    const src = ac.createBufferSource(), g = ac.createGain(); g.gain.value = vol; src.buffer = b; src.connect(g).connect(ac.destination); src.start(); return true;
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
  const label = g => /SUV/.test(g) ? 'Mini-SUV' : /Bus/.test(g) ? 'VW-Bus' : /hlschrank/.test(g) ? 'Kühlschrank' : /WC/.test(g) ? 'Klo' : /aschbecken/.test(g) ? 'Waschbecken' : g;
  const fragile = g => /WC|aschbecken/.test(g);                  // zerspringt nach 3 Schlägen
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
    o.material = o.material.clone(); o.material.side = T.DoubleSide;
    const k = kind(o);
    if (k === 'body' || k === 'light') {
      const plastic = /kunststoff/i.test(o.material.name);
      o.geometry = tess(o.geometry, k === 'light' ? 0.1 : plastic ? 0.2 : 0.14); o.userData.orig = o.geometry.attributes.position.array.slice();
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
  function strike() {
    const o = cam.getWorldPosition(new T.Vector3()), d = cam.getWorldDirection(new T.Vector3());
    ray.set(o, d); ray.far = REACH;
    const hits = ray.intersectObjects(things.concat(wins).filter(c => c.visible), false);
    const wall = (RG.octW || RG.octree).rayIntersect(new T.Ray(o, d));
    if (!hits.length) { if (wall && wall.distance < REACH) sThud(); return; }
    const h = hits[0]; if (wall && wall.distance < h.distance - (cars.includes(h.object) ? 0.4 : 0.08)) { sThud(); return; }   // Auto: Kollision bleibt an der ursprünglichen Form, Dellen liegen bis 0,28 m dahinter
    impact(h, d, 1);
  }
  function impact(h, d, pw) {          // Treffer an Auto/Einrichtung/Fenster (Keule: pw 1, geworfene Gitarre: je nach Tempo)
    if (wins.includes(h.object)) { hitWindow(h); return; }
    const m = h.object, car = carOf(m), k = kind(m), s = st8(car); RG.bat.last = m.name + '|' + k + '|' + h.distance.toFixed(2);
    if (fragile(car) && k !== 'glass') { hitFragile(car, h, d); return; }
    prep(m); s.hits++;
    shakes.push({ car, t: 0.35 });
    if (k === 'glass') {
      s.glass++;
      if (!m.userData.cracked) { m.userData.cracked = true; m.material.color.set(0xcfdbe3); m.material.transparent = true; m.material.opacity = 0.62; m.material.roughness = 0.95; spray(h.point, 0xd8f0ff, 40, 3.2, 0.035); sGlass(); }
      else { m.visible = false; spray(h.point, 0xd8f0ff, 90, 4, 0.03); sGlass(); }
    } else {
      if (k === 'light') { m.material.color.set(0x3a3a3a); m.material.emissive && m.material.emissive.set(0x000000); spray(h.point, 0xffffff, 25, 2.5, 0.03); sGlass(); }
      dent(car, h.point, d, 0.38 * Math.min(1.3, 0.75 + pw * 0.25), 0.11 * pw);
      spray(h.point, /Bus/.test(car) ? 0xb4b8bd : 0x2a2b2e, 18, 2.2, 0.03); spray(h.point, 0xffd36b, 12, 3, 0.025);
      sClang();
    }
    const pct = Math.min(100, Math.round(s.hits * 6 + s.glass * 4));
    if (pct >= 100 && !s.boom && /^Parkplatz/.test(car)) { s.boom = true; explode(car, d); }
    toast(label(car) + ': ' + (fragile(car) ? 'Spiegel kaputt' : pct + ' % Schaden' + (pct >= 100 ? ' – Totalschaden!' : '')), 1800);
  }

  /* ---------- Klos + Waschbecken: 3 Schläge, dann zerspringen ---------- */
  const chunks = [], chunkMat = new T.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.25 }), chunkGeo = new T.TetrahedronGeometry(0.05);
  const sPorc = big => { if (!ok()) return; burst(big ? 0.6 : 0.18, big ? 0.32 : 0.2, 'highpass', 2200, 0.8); [1760, 2350, 3120].forEach((f, i) => tone(f * (0.96 + Math.random() * 0.08), big ? 0.35 : 0.18, 0.04, 'sine', i * 0.03)); if (big) burst(0.3, 0.2, 'lowpass', 400, 1, 0.05); };
  function hitFragile(g, h, d) {
    const s = st8(g); if (s.gone) return; s.hits++;
    const parts_ = things.filter(o => carOf(o) === g && kind(o) !== 'glass');
    if (s.hits < 3) {
      for (const o of parts_) { if (!o.userData.rgPrep) { o.userData.rgPrep = true; o.material = o.material.clone(); } if (kind(o) === 'porcelain') o.material.color.multiplyScalar(0.9); }
      spray(h.point, 0xffffff, 30, 2.6, 0.03); sPorc(false); shakes.push({ car: g, t: 0.25 });
      toast(label(g) + ': ' + s.hits + ' / 3', 1300);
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
      toast(label(g) + ' zersprungen!', 1800);
    }
  }

  /* ---------- Gebäudefenster ---------- */
  function rebuildWinOct() {
    const g = new T.Group(); let n = 0;
    for (const w of wins.concat(props, RG.octW ? cars : [])) if (w.visible) { const geo = w.geometry.clone(); geo.applyMatrix4(w.matrixWorld); g.add(new T.Mesh(geo)); n++; }
    if (!n || !RG.Octree) { RG.winOct = null; return; }
    g.updateMatrixWorld(true); const o = new RG.Octree(); o.fromGraphNode(g); RG.winOct = o;
  }
  function hitWindow(h) {
    const w = h.object; RG.bat.last = w.name + '|fenster|' + h.distance.toFixed(2);
    if (!w.userData.rgPrep) { w.userData.rgPrep = true; w.material = w.material.clone(); }
    if (!w.userData.cracked) {
      w.userData.cracked = true; w.material.color.set(0xe3ecf2); w.material.transparent = true; w.material.opacity = 0.75; w.material.roughness = 1;
      spray(h.point, 0xd8f0ff, 45, 3, 0.035); sGlass(); toast('Fenster gesprungen – nochmal!', 1500);
    } else {
      w.visible = false; spray(h.point, 0xd8f0ff, 140, 4.5, 0.03); sGlass();
      broken.push(new T.Box3().setFromObject(w)); rebuildWinOct();
      toast('Fenster kaputt – hier kommst du jetzt durch', 2000);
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
  const SW = 0.42;
  function doSwing() { if (RG.drive) return; if (gHeld()) { doThrow(); return; } if (!has || !RG.active || RG.frozen || swing >= 0) return; swing = 0; hitDone = false; sWhoosh(); play(ATK); }
  addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat) doSwing(); });
  addEventListener('mousedown', e => { if (e.button === 0 && RG.locked) doSwing(); });
  bHit.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); doSwing(); }, { passive: false });
  let padPrev = false;
  const padHit = () => { const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean); if (!gp) return false; const b = i => !!gp.buttons[i] && gp.buttons[i].pressed; return b(1) || b(7); };


  /* ---------- Totalschaden: Explosion + Feuer ---------- */
  let wasFloor = true;
  const fires = [];
  const fireTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.65)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  function explode(car, d) {
    const box = new T.Box3(), mine = things.filter(o => carOf(o) === car);
    for (const o of mine) box.expandByObject(o);
    const c = box.getCenter(new T.Vector3()), sz = box.getSize(new T.Vector3());
    play('explosion', 1); sClang();
    for (const o of mine) {                                     // ausgebrannt: Scheiben weg, Lack verkohlt
      const k = kind(o);
      if (k === 'glass') { o.visible = false; continue; }
      if (k === 'body' || k === 'light') { prep(o); const ca = o.geometry.attributes.color; if (ca) { for (let i = 0; i < ca.array.length; i++) ca.array[i] = ca.array[i] * 0.22 + 0.03; ca.needsUpdate = true; } }
      else { if (!o.userData.rgPrep) { o.userData.rgPrep = true; o.material = o.material.clone(); } o.material.color.multiplyScalar(0.35); }
    }
    dent(car, new T.Vector3(c.x, box.max.y, c.z), new T.Vector3(0, -1, 0), 0.9, 0.12);
    spray(c, 0xffb347, 160, 9, 0.06); spray(c, 0xff5a1f, 120, 7, 0.08); spray(c, 0x333333, 80, 5, 0.07);
    shakes.push({ car, t: 1.1 });
    const flash = new T.PointLight(0xffa040, 80, 30, 2); flash.position.copy(c).y += 1; scene.add(flash);
    const N = 110, M = 46, fp = new Float32Array(N * 3), fc = new Float32Array(N * 3), sp = new Float32Array(M * 3);
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(fp, 3)); fg.setAttribute('color', new T.BufferAttribute(fc, 3));
    const flames = new T.Points(fg, new T.PointsMaterial({ size: 0.75, map: fireTex, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
    const smoke = new T.Points(sg, new T.PointsMaterial({ size: 1.7, map: fireTex, color: 0x2b2826, transparent: true, opacity: 0.32, depthWrite: false }));
    flames.frustumCulled = smoke.frustumCulled = false; scene.add(flames, smoke);
    const light = new T.PointLight(0xff7a2a, 10, 12, 2); light.position.set(c.x, box.max.y + 0.6, c.z); scene.add(light);
    const f = { box, c, sz, flames, smoke, light, flash, fl: [], sm: [], t: 0 };
    const spawnF = p => { p.x = box.min.x + 0.25 + Math.random() * (sz.x - 0.5); p.z = box.min.z + 0.25 + Math.random() * (sz.z - 0.5); p.y = box.min.y + 0.35 + Math.random() * sz.y * 0.7;
      p.vx = (Math.random() - 0.5) * 0.4; p.vy = 0.9 + Math.random() * 1.6; p.vz = (Math.random() - 0.5) * 0.4; p.max = p.life = 0.5 + Math.random() * 0.9; };
    const spawnS = p => { p.x = c.x + (Math.random() - 0.5) * sz.x * 0.6; p.z = c.z + (Math.random() - 0.5) * sz.z * 0.6; p.y = box.max.y + Math.random() * 0.4;
      p.vx = (Math.random() - 0.5) * 0.3 + 0.15; p.vy = 0.8 + Math.random() * 0.8; p.vz = (Math.random() - 0.5) * 0.3; p.max = p.life = 2.5 + Math.random() * 2.5; };
    for (let i = 0; i < N; i++) { const p = {}; spawnF(p); p.life *= Math.random(); f.fl.push(p); }
    for (let i = 0; i < M; i++) { const p = {}; spawnS(p); p.life *= Math.random(); f.sm.push(p); }
    f.spawnF = spawnF; f.spawnS = spawnS; fires.push(f);
    toast(label(car) + ': Totalschaden – brennt!', 2500);
  }
  function fireTick(dt, now) {
    for (const f of fires) {
      f.t += dt;
      if (f.flash) { f.flash.intensity *= Math.exp(-5 * dt); if (f.flash.intensity < 0.5) { scene.remove(f.flash); f.flash = null; } }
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
  const hand2 = new T.Group(); hand2.position.set(0.28, -0.46, -0.66); cam.add(hand2); hand2.visible = false;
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
    pre.connect(ws).connect(hp).connect(lp).connect(g).connect(ac.destination);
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
  const home = g => { const c = g.cfg, p = RG.b2t(c.x, c.y, c.z); p.y = floorAt(p.x, p.y + 1.5, p.z) + c.gt; restAt(g, p, c.yaw); };
  function addGuitar(cfg) {
    const w = cfg.make(); scene.add(w);
    const h = cfg.make(); h.scale.setScalar(0.8); h.position.set(0, -0.05, 0); h.rotation.set(-0.25, -0.35, 0.85); h.visible = false; hand2.add(h);
    const g = { cfg, w, h, state: 'rest', pos: new T.Vector3(), vel: new T.Vector3(), axis: new T.Vector3(1, 0, 0), spin: 0, fly: 0, yaw: 0, near: false, first: true, lastImp: 0 };
    GUITARS.push(g); home(g); return g;
  }
  addGuitar({ id: 'akustik', name: 'Gitarre', make: makeAcoustic, gt: 0.05, x: -11.3, y: 1.6, z: 0, yaw: 0.7, snd: v => sTwang(v) });
  addGuitar({ id: 'egitarre', name: 'E-Gitarre', make: makeElectric, gt: 0.027, x: 11.4, y: 1.5, z: 4.1, yaw: -0.5, snd: v => sMetal(v) });   // Julian (OG-R2), vor der Tür-Seite
  let gThrowT = -1;
  const heldG = () => GUITARS.find(g => g.state === 'held');
  function gHeld() { return !!heldG(); }
  function pickUp() {
    if (heldG()) return;
    const g = GUITARS.find(g => g.state === 'rest' && g.near); if (!g) return;
    g.state = 'held'; g.w.visible = false; bPick.hidden = true; if (swing >= 0) { swing = -1; setPose(REST, REST, 0); }
    if (!play(YEAH) && ok()) [392, 494, 587].forEach((f, i) => tone(f, 0.16, 0.05, 'triangle', i * 0.06));
    if (g.first) { g.first = false; toast(g.cfg.name + ' aufgehoben! Werfen: ' + (RG.touch ? 'Knopf <b>Werfen</b>' : 'Klick oder <b>F</b>') + (RG.pad ? ' · Controller <b>B</b>/<b>RT</b>' : '') + ' – wo sie einschlägt, gibt es Schaden', 5000); }
  }
  function doThrow() { if (RG.drive || !RG.active || RG.frozen || gThrowT >= 0 || !heldG()) return; gThrowT = 0; play(ATK); }
  function release(g) {
    const o = cam.getWorldPosition(new T.Vector3()), d = cam.getWorldDirection(new T.Vector3());
    g.pos.copy(o).addScaledVector(d, 0.25); g.pos.y -= 0.12;
    g.vel.copy(d).multiplyScalar(12.5); g.vel.y += 2.4; if (RG.vel) g.vel.addScaledVector(RG.vel, 0.5);
    g.axis.set(1, 0, 0).applyQuaternion(cam.getWorldQuaternion(new T.Quaternion())).normalize(); g.spin = -9 - Math.random() * 4;
    g.h.getWorldQuaternion(g.w.quaternion); g.w.position.copy(g.pos); g.w.visible = true;
    g.state = 'fly'; g.fly = 0; sWhoosh();
  }
  const gRay = new T.Raycaster();
  function cast(o, d, far) {
    let best = null;
    gRay.set(o, d); gRay.far = far;
    const mh = gRay.intersectObjects(things.concat(wins).filter(c => c.visible), false)[0];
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
      g.vel.y -= 9.8 * h; g.vel.multiplyScalar(1 - 0.02 * h);
      mv.copy(g.vel).multiplyScalar(h); const len = mv.length(); if (len < 1e-7) continue;
      dv.copy(mv).divideScalar(len);
      const hit = cast(g.pos, dv, len + GR);
      if (!hit) { g.pos.add(mv); continue; }
      const hp = g.pos.clone().addScaledVector(dv, hit.dist);
      g.pos.addScaledVector(dv, Math.max(0, hit.dist - GR));
      const sp = g.vel.length(), vn = g.vel.dot(hit.n), now = performance.now();
      if (vn < 0) {
        if (hit.mesh && sp > 3 && now - g.lastImp > 180) { g.lastImp = now; impact(hit.mesh, g.vel.clone().normalize(), Math.min(1.5, sp / 9)); g.cfg.snd(Math.min(1, sp / 10));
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
  const gTick = dt => {
    for (const g of GUITARS) if (g.state === 'fly') step(g, dt);
    const H = heldG();
    if ((gChk += dt) > 0.12) {
      gChk = 0; const p = RG.player.start, feet = p.y - RG.R; let near = null;
      for (const g of GUITARS) {
        const dy = g.pos.y - feet;
        g.near = !H && !RG.drive && g.state === 'rest' && RG.active && !RG.frozen && Math.hypot(p.x - g.pos.x, p.z - g.pos.z) < 1.6 && dy > -0.8 && dy < 2.0;
        if (g.near) {   // nicht durch Wände hindurch aufheben
          const eye = RG.player.end, d = g.pos.clone().sub(eye), L = d.length(), r = RG.octree.rayIntersect(new T.Ray(eye.clone(), d.normalize()));
          if (r && r.distance < L - 0.25) g.near = false;
        }
        if (g.near && !near) near = g;
      }
      const talk = document.getElementById('rgTalk'), talkOn = talk && !talk.hidden;
      bPick.hidden = !near; bPick.classList.toggle('up', !!talkOn);
      if (near) bPick.innerHTML = near.cfg.name + ' aufheben' + (RG.touch ? '' : '<kbd>' + (talkOn ? 'G' : 'E') + '</kbd>');
    }
    const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean);
    if (gp) { const b = !!(gp.buttons[2] && gp.buttons[2].pressed), t = document.getElementById('rgTalk'); if (b && !padPick) { if (!t || t.hidden) pickUp(); else play('menu'); } padPick = b; }
    for (const g of GUITARS) g.h.visible = g.state === 'held';
    hand2.visible = !!H && RG.active && !RG.drive;
    if (gThrowT >= 0) {
      gThrowT += dt; const k = gThrowT;
      if (k < 0.16) { const a = k / 0.16; hand2.position.set(0.28 + 0.04 * a, -0.46 + 0.2 * a, -0.66 + 0.24 * a); hand2.rotation.set(-0.7 * a, 0, 0.2 * a); }
      else if (H) { release(H); hand2.position.set(0.28, -0.46, -0.66); hand2.rotation.set(0, 0, 0); }
      if (k > 0.4) gThrowT = -1;
    } else if (H) hand2.position.y = -0.46 + Math.sin(performance.now() / 260) * (RG.onFloor ? 0.004 : 0);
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
      CARS.push({ name, ms, box0: box.clone(), x0: c.x, z0: c.z, x: c.x, z: c.z, th: 0, vel: new V3(), w: 0, steer: 0,
        hx: Math.min(0.93, sz.x / 2), hz: sz.z / 2, h: sz.y, rel: ms.map(o => inv.clone().multiply(o.matrix)), lastCrash: 0 });
    }
  }
  const fwdOf = c => new V3(-Math.sin(c.th), 0, -Math.cos(c.th)), rightOf = c => new V3(Math.cos(c.th), 0, -Math.sin(c.th));
  const placeCar = c => {
    const P = new T.Matrix4().makeRotationY(c.th).setPosition(c.x, 0, c.z);
    c.ms.forEach((o, i) => { o.matrixAutoUpdate = false; o.matrix.multiplyMatrices(P, c.rel[i]); o.userData.base = o.matrix.clone(); o.matrixWorldNeedsUpdate = true; o.updateMatrixWorld(true); });
  };
  // Kollisions-Octree der Welt ohne Autos (einmalig beim ersten Einsteigen); Autos kommen in RG.winOct
  function buildWorldOct() {
    if (RG.octW) return;
    const set = new Set(), boxes = CARS.map(c => c.box0.clone().expandByScalar(0.08));
    (function walk(n) { for (const t of n.triangles) set.add(t); for (const s of n.subTrees) walk(s); })(RG.octree);
    const o = new RG.Octree();
    for (const t of set) if (!boxes.some(b => b.containsPoint(t.a) && b.containsPoint(t.b) && b.containsPoint(t.c))) o.addTriangle(t);
    o.build(); RG.octW = o; rebuildWinOct();
  }
  const capC = RG.player.clone();
  const carCap = (c, yc = 0.95) => { const f = fwdOf(c), r = c.hx * 0.95, L = Math.max(0.05, c.hz - r);
    capC.radius = r; capC.start.set(c.x - f.x * L, yc, c.z - f.z * L); capC.end.set(c.x + f.x * L, yc, c.z + f.z * L); return capC; };
  const ext = (c, n) => c.hx * Math.abs(n.dot(rightOf(c))) + c.hz * Math.abs(n.dot(fwdOf(c)));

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
    o1.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lp.frequency.value = 420; g.gain.value = 0.0001; o1.connect(lp); o2.connect(lp); lp.connect(g).connect(ac.destination); o1.start(); o2.start();
    const ns = ac.createBufferSource(); ns.buffer = noise(); ns.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2300; bp.Q.value = 3; const sg = ac.createGain(); sg.gain.value = 0; ns.connect(bp).connect(sg).connect(ac.destination); ns.start();
    eng = { o1, o2, lp, g, ns, sg }; };
  const engStop = () => { if (!eng) return; try { eng.o1.stop(); eng.o2.stop(); eng.ns.stop(); } catch (e) {} eng = null; };

  let drv = null, near = null, overT = 0, offYaw = 0, offPitch = 0, lastYaw = 0, lastPitch = 0;
  const camS = new V3();
  function enter(c) {
    if (drv || !RG.active) return;
    buildWorldOct();
    drv = c; c.vel.set(0, 0, 0); c.w = 0; offYaw = 0; offPitch = 0;
    camS.copy(new V3(c.x, 0, c.z)).addScaledVector(fwdOf(c), -6).setY(2.6);
    bCar.hidden = true; bPick.hidden = true; hand.visible = false; hand2.visible = false;
    if (RG.onTp && !RG.onTp.__car) { const prev = RG.onTp; RG.onTp = Object.assign(v => { if (drv) leave(true); prev(v); }, { __car: true }); }
    else if (!RG.onTp) RG.onTp = Object.assign(() => { if (drv) leave(true); }, { __car: true });
    RG.drive = driveStep; engStart(); play('menu');
    const bj = document.getElementById('bJump'); if (bj) bj.textContent = 'Handbremse';
    toast('Fahren: ' + (RG.touch ? 'Stick = lenken, <b>Gas</b> / <b>Bremse</b> rechts, <b>Handbremse</b> zum Driften' : '<b>W/S</b> Gas/Bremse, <b>A/D</b> lenken, <b>Leertaste</b> Handbremse, <b>E</b> aussteigen') + (RG.pad ? ' · Controller: RT/LT, Stick, A = Handbremse' : ''), 6000);
  }
  function leave(force) {
    const c = drv; if (!c) return;
    if (!force && Math.hypot(c.vel.x, c.vel.z) > 2.5) { toast('Erst langsamer werden …', 1200); return; }
    drv = null; RG.drive = null; engStop(); dash.hidden = true;
    const bj = document.getElementById('bJump'); if (bj) bj.textContent = 'Springen';
    rebuildWinOct();
    if (force) return;
    const f = fwdOf(c), r = rightOf(c), test = RG.player.clone();
    const cands = [r.clone().multiplyScalar(-(c.hx + 0.6)), r.clone().multiplyScalar(c.hx + 0.6), f.clone().multiplyScalar(-(c.hz + 0.6)), f.clone().multiplyScalar(c.hz + 0.6)];
    let spot = null;
    for (const d of cands) {
      const p = new V3(c.x + d.x, 0, c.z + d.z); p.y = floorAt(p.x, 1.2, p.z);
      test.start.set(p.x, p.y + RG.R + 0.06, p.z); test.end.set(p.x, p.y + RG.H - RG.R + 0.06, p.z);
      if (!(RG.octW.capsuleIntersect(test)) && !(RG.winOct && RG.winOct.capsuleIntersect(test))) { spot = p; break; }
    }
    if (!spot) spot = new V3(c.x, c.h + 0.2, c.z);
    RG.player.start.set(spot.x, spot.y + RG.R + 0.05, spot.z); RG.player.end.set(spot.x, spot.y + RG.H - RG.R + 0.05, spot.z);
    RG.vel.set(0, 0, 0); cam.rotation.set(0, c.th, 0);
  }
  function crash(c, sp, n, mult) {      // n zeigt in das Auto hinein; 1 Keulenschlag = 1 Treffer
    const now = performance.now(); if (now - c.lastCrash < 260) return; c.lastCrash = now;
    const s = st8(c.name); if (s.boom) return;
    s.hits += 3 * Math.min(2, Math.max(0.5, sp / 7)) * mult;
    const ctr = new V3(c.x, 0.75, c.z), pt = ctr.clone().addScaledVector(n, -ext(c, n));
    dent(c.name, pt, n, 0.5, 0.1 * Math.min(1.6, sp / 7) * mult);
    spray(pt, 0xffd36b, 22, 3.5, 0.03); spray(pt, /Bus/.test(c.name) ? 0xb4b8bd : 0x2a2b2e, 20, 2.5, 0.03); sClang(); sThud();
    if (sp > 9) for (const o of c.ms) if (kind(o) === 'glass' && Math.random() < 0.35) { prep(o); if (!o.userData.cracked) { o.userData.cracked = true; o.material.color.set(0xcfdbe3); o.material.transparent = true; o.material.opacity = 0.62; } }
    const pct = Math.min(100, Math.round(s.hits * 6 + s.glass * 4));
    toast(label(c.name) + ': ' + pct + ' % Schaden' + (pct >= 100 ? ' – Totalschaden!' : ''), 1500);
    if (pct >= 100 && !s.boom) { s.boom = true; explode(c.name, n); if (c === drv) gameOver(); }
  }
  function gameOver() { if (overT) return; overT = performance.now(); over.hidden = false; engStop(); setTimeout(() => play('gameover', 1), 650); setTimeout(() => softReset(), 3000); }

  const nW = new V3();
  function worldCollide(c, damage) {
    for (let k = 0; k < 3; k++) {
      const r = RG.octW.capsuleIntersect(carCap(c)); if (!r) return;
      nW.set(r.normal.x, 0, r.normal.z); if (nW.lengthSq() < 1e-6) return; nW.normalize();
      c.x += nW.x * r.depth; c.z += nW.z * r.depth;
      const vn = c.vel.dot(nW);
      if (vn < 0) { const vt = c.vel.clone().addScaledVector(nW, -vn); c.vel.copy(vt.multiplyScalar(0.85)).addScaledVector(nW, -0.3 * vn); c.w *= 0.5;
        if (damage && -vn > 2.5) crash(c, -vn, nW, 1); }
    }
  }
  function carCar(a, b) {               // OBB gegen OBB (2D, Trennachsen)
    const axes = [fwdOf(a), rightOf(a), fwdOf(b), rightOf(b)], d = new V3(a.x - b.x, 0, a.z - b.z);
    let best = Infinity, bn = null;
    for (const ax of axes) { const ov = ext(a, ax) + ext(b, ax) - Math.abs(d.dot(ax)); if (ov <= 0) return; if (ov < best) { best = ov; bn = ax.clone().multiplyScalar(d.dot(ax) >= 0 ? 1 : -1); } }
    a.x += bn.x * best * 0.55; a.z += bn.z * best * 0.55; b.x -= bn.x * best * 0.45; b.z -= bn.z * best * 0.45;
    const vr = a.vel.clone().sub(b.vel).dot(bn);
    if (vr < 0) { const j = -1.3 * vr / 2; a.vel.addScaledVector(bn, j); b.vel.addScaledVector(bn, -j); b.w += (Math.random() - 0.5) * -vr * 0.3;
      if (-vr > 2.5) { crash(a, -vr, bn, 1); crash(b, -vr, bn.clone().negate(), 1.3); } }
    placeCar(b);
  }
  function driveStep(dt) {
    const c = drv; if (!c) return;
    const k = RG.keys || {}, ip = RG.inp || {}, pi = RG.padIn, live = RG.active && !RG.frozen && !overT;
    const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean), bv = i => gp && gp.buttons[i] ? gp.buttons[i].value : 0;
    let thr = 0, str = 0, hb = false;
    if (live) {
      thr = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + (RG.touch ? (gasDown ? 1 : 0) - (brkDown ? 1 : 0) : (ip.y || 0)) + (pi ? pi.y : 0) + bv(7) - bv(6);   // Handy: Stick nur lenken, Gas/Bremse eigene Knöpfe
      str = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + (ip.x || 0) + (pi ? pi.x : 0);
      hb = !!(k.Space || ip.jump || (pi && pi.jump));
      thr = Math.max(-1, Math.min(1, thr)); str = Math.max(-1, Math.min(1, str));
    }
    c.steer += (str - c.steer) * (1 - Math.exp(-7 * dt));
    let f = fwdOf(c), r = rightOf(c), vF = c.vel.dot(f), vR = c.vel.dot(r);
    if (thr > 0) vF += thr * (vF < 0 ? 14 : 8) * dt;
    else if (thr < 0) vF += thr * (vF > 0.3 ? 14 : 5) * dt;
    vF = Math.max(-6, Math.min(18, vF));
    vF *= Math.exp(-(thr === 0 ? 0.55 : 0.12) * dt) ; if (thr === 0 && Math.abs(vF) < 0.15) vF = 0;
    if (hb) vF *= Math.exp(-0.9 * dt);
    const grip = hb ? 0.9 : Math.abs(vR) > 3 ? 3.5 : 10;
    vR *= Math.exp(-grip * dt);
    const delta = c.steer * 0.62 * (1 - Math.min(0.55, Math.abs(vF) / 36));
    let yaw = vF / 2.7 * Math.tan(delta) * (hb ? 1.7 : 1);
    c.w += (yaw - c.w) * (1 - Math.exp(-(hb ? 4 : 12) * dt));
    c.th -= c.w * dt;
    f = fwdOf(c); r = rightOf(c);
    c.vel.copy(f).multiplyScalar(vF).addScaledVector(r, vR);
    c.x += c.vel.x * dt; c.z += c.vel.z * dt;
    worldCollide(c, true);
    for (const o of CARS) if (o !== c) carCar(c, o);
    placeCar(c);
    // Spieler-Kapsel fährt mit (Coins einsammeln geht weiter)
    RG.player.start.set(c.x, RG.R + 0.05, c.z); RG.player.end.set(c.x, RG.H - RG.R + 0.05, c.z); RG.vel.set(0, 0, 0);
    // Verfolgerkamera (Umschauen mit Maus/Stick bleibt möglich, schwenkt zurück)
    const dY = Math.atan2(Math.sin(cam.rotation.y - lastYaw), Math.cos(cam.rotation.y - lastYaw)), dP = cam.rotation.x - lastPitch;
    offYaw = Math.max(-Math.PI, Math.min(Math.PI, offYaw + dY)); offPitch = Math.max(-0.35, Math.min(0.5, offPitch + dP));
    if (Math.abs(vF) > 2) offYaw *= Math.exp(-1.2 * dt);
    const yw = c.th + offYaw, back = new V3(Math.sin(yw), 0, Math.cos(yw));
    const tgt = new V3(c.x, 1.3, c.z).addScaledVector(f, 1.2);
    const want = new V3(c.x, 2.6 - offPitch * 3, c.z).addScaledVector(back, 6.2);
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
      dash.hidden = false; dash.innerHTML = Math.round(Math.abs(vF) * 3.6) + ' km/h' + (hb ? ' <span class="hb">· Handbremse</span>' : '') + '<small>' + label(c.name) + ' · Schaden ' + pct + ' %</small>'; }
  }
  let dashT = 0;
  // geschobenes Gegner-Auto rollt aus
  function idleCars(dt) {
    for (const c of CARS) {
      if (c === drv || c.vel.lengthSq() < 1e-4) { if (c !== drv) c.vel.set(0, 0, 0); continue; }
      c.vel.multiplyScalar(Math.exp(-2.8 * dt)); c.w *= Math.exp(-3 * dt); c.th -= c.w * dt;
      c.x += c.vel.x * dt; c.z += c.vel.z * dt; if (RG.octW) worldCollide(c, false); placeCar(c);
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
          if (Math.hypot(p.x - door.x, p.z - door.z) < 1.25 && feet < 0.8 && feet > -0.5) { near = c; break; }
        }
      }
      const talk = document.getElementById('rgTalk'), up = (talk && !talk.hidden) || !bPick.hidden;
      bCar.hidden = !(near || (drv && !overT)); bCar.classList.toggle('up', !!up && !drv); bCar.classList.toggle('drv', !!drv);
      bCar.innerHTML = (drv ? 'Aussteigen' : 'Einsteigen') + (RG.touch ? '' : '<kbd>E</kbd>');
      const tOn = !!(drv && RG.touch && !overT); bGas.hidden = bBrk.hidden = !tOn; document.documentElement.classList.toggle('rgDrv', !!drv);
      if (!tOn) { gasDown = brkDown = false; bGas.classList.remove('on'); bBrk.classList.remove('on'); }
    }
    if (gp_()) { const b = gp_().buttons[2] && gp_().buttons[2].pressed; if (b && !padCar && (drv || (near && bPick.hidden))) enterKey(); padCar = !!b; }
  }
  const gp_ = () => [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean);

  /* ---------- Neustart nach Game over: alles auf Anfang ---------- */
  const snap = things.concat(wins).map(o => ({ o, g: o.geometry, m: o.material, mx: o.matrix.clone(), v: o.visible, au: o.matrixAutoUpdate }));
  function softReset() {
    if (drv) { drv = null; RG.drive = null; } engStop(); dash.hidden = true;
    const bj = document.getElementById('bJump'); if (bj) bj.textContent = 'Springen';
    for (const s of snap) { const o = s.o; o.geometry = s.g; o.material = s.m; o.visible = s.v; o.matrix.copy(s.mx); o.matrixAutoUpdate = s.au; o.matrixWorldNeedsUpdate = true;
      delete o.userData.rgPrep; delete o.userData.orig; delete o.userData.base; delete o.userData.cracked; o.updateMatrixWorld(true); }
    for (const c of CARS) { c.x = c.x0; c.z = c.z0; c.th = 0; c.vel.set(0, 0, 0); c.w = 0; c.steer = 0; }
    for (const k in state) delete state[k];
    broken.length = 0; shakes.length = 0;
    for (const q of parts) scene.remove(q.p); parts.length = 0;
    for (const q of chunks) scene.remove(q.m); chunks.length = 0;
    for (const f of fires) { scene.remove(f.flames, f.smoke, f.light); if (f.flash) scene.remove(f.flash); } fires.length = 0;
    for (const g of GUITARS) home(g); gThrowT = -1;
    has = false; swing = -1; setPose(REST, REST, 0); if (!pick.parent) scene.add(pick); if (!ring.parent) scene.add(ring);
    rebuildWinOct();
    over.hidden = true; overT = 0;
    RG.teleport('start'); RG.vel.set(0, 0, 0);
    toast('Neue Runde – alles wieder heil', 2200);
  }
  RG.car = { list: CARS, enter: i => enter(CARS[i || 0]), leave: () => leave(true), get driving() { return drv && drv.name; }, reset: softReset, crash };
  RG.bat = { strike, state, broken, props, get has() { return has; }, give() { has = true; scene.remove(pick); scene.remove(ring); } };
  /* ---------- Schleife ---------- */
  const batPos = RG.b2t(BAT.x, BAT.y, BAT.z), tmp = new T.Vector3();
  let last = performance.now();
  (function tick() {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!has) {
      floorBat.rotation.y += dt * 1.6; pick.position.y = batPos.y + 0.75 + Math.sin(now / 450) * 0.06;
      const p = RG.player.end;
      if (RG.active && Math.hypot(p.x - batPos.x, p.z - batPos.z) < 1.0 && Math.abs(p.y - (batPos.y + 1.5)) < 1.2) {
        has = true; scene.remove(pick); scene.remove(ring);
        toast('Baseballkeule eingesammelt! ' + (RG.touch ? 'Knopf <b>Schlagen</b>' : 'Klick oder <b>F</b>') + (RG.pad ? ' · Controller <b>B</b>/<b>RT</b>' : '') + ' – die Autos stehen vorm Eingang …', 5500);
        if (!play(YEAH) && ok()) [523, 659, 784].forEach((f, i) => tone(f, 0.18, 0.06, 'square', i * 0.08));
      }
    }
    hand.visible = has && RG.active && !gHeld() && !RG.drive;
    bHit.hidden = !((has || gHeld()) && RG.active && RG.touch && !RG.drive); bHit.textContent = gHeld() ? 'Werfen' : 'Schlagen';
    const ph = padHit(); if (ph && !padPrev) doSwing(); padPrev = ph;
    climbBoost(now);
    if (RG.active && wasFloor && !RG.onFloor && RG.vel && RG.vel.y > 4.5) play('jump', 0.7); wasFloor = !!RG.onFloor;
    fireTick(dt, now);
    gTick(dt);
    carTick(dt);
    if (swing >= 0) {
      swing += dt; const k = swing / SW;
      if (k < 0.3) setPose(REST, UP, k / 0.3);
      else if (k < 0.55) { setPose(UP, HIT, (k - 0.3) / 0.25); if (!hitDone && k > 0.45) { hitDone = true; strike(); } }
      else if (k < 1) setPose(HIT, REST, (k - 0.55) / 0.45);
      else { setPose(REST, REST, 0); swing = -1; }
    } else if (has) { const b = Math.sin(now / 260) * (RG.onFloor ? 0.004 : 0); hand.position.y = -0.36 + b; }
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i]; q.life -= dt; const a = q.p.geometry.attributes.position;
      for (let j = 0; j < q.vel.length; j++) { q.vel[j].y -= 9.8 * dt; a.array[j * 3] += q.vel[j].x * dt; a.array[j * 3 + 1] = Math.max(0.01, a.array[j * 3 + 1] + q.vel[j].y * dt); a.array[j * 3 + 2] += q.vel[j].z * dt; }
      a.needsUpdate = true; q.p.material.opacity = Math.max(0, q.life / 1.3);
      if (q.life <= 0) { scene.remove(q.p); q.p.geometry.dispose(); parts.splice(i, 1); }
    }
    for (let i = chunks.length - 1; i >= 0; i--) {
      const q = chunks[i]; q.life -= dt; q.v.y -= 9.8 * dt; q.m.position.addScaledVector(q.v, dt);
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
    requestAnimationFrame(tick);
  })();
}
