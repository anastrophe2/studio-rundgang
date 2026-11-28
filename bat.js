// Studio Rundgang – Baseballkeule (Easteregg, 28.11.2026)
// Eigenes Modul (KV app:rundgang:bat). Braucht window.RG aus der Seite und RG.cars (Auto-Meshes, einzeln geladen).
// Keule liegt in der ungenutzten OG-Fläche (über das Easteregg erreichbar). Einsammeln = hingehen.
// Schlagen: Klick / F, Touch-Knopf „Schlagen“, Controller B oder RT. Autos und Kühlschrank bekommen Dellen, Scheiben splittern,
// Klos und Waschbecken zerspringen nach 3 Schlägen, Gebäudefenster lassen sich einschlagen (danach durchklettern).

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
  const unlock = () => { try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) {} };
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
    const wall = RG.octree.rayIntersect(new T.Ray(o, d));
    if (!hits.length) { if (wall && wall.distance < REACH) sThud(); return; }
    const h = hits[0]; if (wall && wall.distance < h.distance - 0.08) { sThud(); return; }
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
      dent(car, h.point, d, 0.38, 0.11);
      spray(h.point, /Bus/.test(car) ? 0xd9c7a0 : 0x2a2b2e, 18, 2.2, 0.03); spray(h.point, 0xffd36b, 12, 3, 0.025);
      sClang();
    }
    const pct = Math.min(100, Math.round(s.hits * 6 + s.glass * 4));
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
    for (const w of wins.concat(props)) if (w.visible) { const geo = w.geometry.clone(); geo.applyMatrix4(w.matrixWorld); g.add(new T.Mesh(geo)); n++; }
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
  function doSwing() { if (!has || !RG.active || RG.frozen || swing >= 0) return; swing = 0; hitDone = false; sWhoosh(); }
  addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat) doSwing(); });
  addEventListener('mousedown', e => { if (e.button === 0 && RG.locked) doSwing(); });
  bHit.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); doSwing(); }, { passive: false });
  let padPrev = false;
  const padHit = () => { const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean); if (!gp) return false; const b = i => !!gp.buttons[i] && gp.buttons[i].pressed; return b(1) || b(7); };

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
        if (ok()) [523, 659, 784].forEach((f, i) => tone(f, 0.18, 0.06, 'square', i * 0.08));
      }
    }
    hand.visible = has && RG.active;
    bHit.hidden = !(has && RG.active && RG.touch);
    const ph = padHit(); if (ph && !padPrev) doSwing(); padPrev = ph;
    climbBoost(now);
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
