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
  function doSwing() { if (gHeld()) { doThrow(); return; } if (!has || !RG.active || RG.frozen || swing >= 0) return; swing = 0; hitDone = false; sWhoosh(); }
  addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat) doSwing(); });
  addEventListener('mousedown', e => { if (e.button === 0 && RG.locked) doSwing(); });
  bHit.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); doSwing(); }, { passive: false });
  let padPrev = false;
  const padHit = () => { const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean); if (!gp) return false; const b = i => !!gp.buttons[i] && gp.buttons[i].pressed; return b(1) || b(7); };

  /* ---------- Gitarre (Aufnahme 1): „Aufheben“, werfen, Physik; Aufprall wirkt wie die Keule ---------- */
  const GIT = { x: -11.3, y: 1.6 };              // Blender-Koordinaten, Boden Aufnahme 1
  const GR = 0.17, GT = 0.05;                    // Kollisionsradius, halbe Korpustiefe
  const gm = { top: new T.MeshStandardMaterial({ color: 0xd9a35c, roughness: 0.4 }), side: new T.MeshStandardMaterial({ color: 0x6e3f1c, roughness: 0.45 }),
    neck: new T.MeshStandardMaterial({ color: 0x5a3a1e, roughness: 0.5 }), board: new T.MeshStandardMaterial({ color: 0x24170e, roughness: 0.6 }),
    dark: new T.MeshStandardMaterial({ color: 0x0c0a08, roughness: 0.9 }), metal: new T.MeshStandardMaterial({ color: 0xd8d8d8, roughness: 0.25, metalness: 0.8 }) };
  const makeGuitar = () => {          // Ursprung = Mitte unterer Korpus, Hals Richtung +Y, Decke Richtung +Z
    const g = new T.Group(), add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    for (const [r, y] of [[0.19, 0], [0.145, 0.215]]) add(new T.CylinderGeometry(r, r, 2 * GT, 36), [gm.side, gm.top, gm.side], 0, y, 0).rotation.x = Math.PI / 2;
    add(new T.BoxGeometry(0.2, 0.12, 2 * GT), [gm.side, gm.side, gm.side, gm.side, gm.top, gm.side], 0, 0.11, 0);       // Taille
    add(new T.CircleGeometry(0.046, 28), gm.dark, 0, 0.14, GT + 0.001);                                                     // Schallloch
    add(new T.BoxGeometry(0.15, 0.028, 0.012), gm.board, 0, -0.08, GT + 0.006);                                              // Steg
    add(new T.BoxGeometry(0.048, 0.5, 0.022), gm.neck, 0, 0.53, GT - 0.008);                                                 // Hals
    add(new T.BoxGeometry(0.05, 0.47, 0.006), gm.board, 0, 0.5, GT + 0.006);                                                 // Griffbrett
    add(new T.BoxGeometry(0.075, 0.17, 0.018), gm.board, 0, 0.86, GT - 0.012);                                               // Kopf
    for (let i = 0; i < 6; i++) { const sx = (i % 3) * 0.022 - 0.022, sy = 0.81 + (i < 3 ? 0 : 0) + Math.floor(i / 3) * 0 + (i % 3) * 0.035;
      add(new T.CylinderGeometry(0.006, 0.006, 0.03, 8), gm.metal, i < 3 ? -0.05 : 0.05, sy, GT - 0.012).rotation.z = Math.PI / 2; }
    for (let i = 0; i < 6; i++) add(new T.BoxGeometry(0.0016, 0.86, 0.0016), gm.metal, -0.02 + i * 0.008, 0.36, GT + 0.012);  // Saiten
    return g;
  };
  const gw = makeGuitar(); scene.add(gw);                                        // Gitarre in der Welt
  const hand2 = new T.Group(); hand2.position.set(0.28, -0.46, -0.66); cam.add(hand2);
  const hg = makeGuitar(); hg.scale.setScalar(0.8); hg.position.set(0, -0.05, 0); hg.rotation.set(-0.25, -0.35, 0.85); hand2.add(hg); hand2.visible = false;
  const bPick = document.createElement('button'); bPick.id = 'rgPick'; bPick.hidden = true; document.body.appendChild(bPick);
  const st2 = document.createElement('style');
  st2.textContent = '#rgPick{position:fixed;left:50%;bottom:calc(30px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:16;min-height:52px;padding:0 22px;border-radius:26px;background:#c8371e;border:0;color:#fff;font:700 15px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35);pointer-events:auto;touch-action:manipulation;cursor:pointer}' +
    '#rgPick.up{bottom:calc(92px + env(safe-area-inset-bottom))}#rgPick kbd{background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.35);border-radius:5px;padding:1px 6px;color:#fff;margin-left:8px;font:600 12px system-ui}';
  document.head.appendChild(st2);
  const sTwang = v => { if (!ok()) return; [82.4, 110, 146.8, 196, 246.9, 329.6].forEach((f, i) => tone(f * (0.97 + Math.random() * 0.06), 1.1 + Math.random() * 0.5, 0.028 * v, 'sawtooth', i * 0.01)); burst(0.18, 0.28 * v, 'lowpass', 240, 1); };

  let gState = 'rest', gFirst = true, gThrowT = -1, gFly = 0, lastImp = 0, gYaw = 0.7;
  const gPos = new T.Vector3(), gVel = new T.Vector3(), gAxis = new T.Vector3(1, 0, 0); let gSpin = 0;
  function gHeld() { return gState === 'held'; }
  const floorAt = (x, y, z) => { const r = RG.octree.rayIntersect(new T.Ray(new T.Vector3(x, y, z), new T.Vector3(0, -1, 0))); return r ? y - r.distance : 0; };
  const restAt = (p, yaw) => { gState = 'rest'; gYaw = yaw; gPos.copy(p); gw.position.copy(p); gw.rotation.set(-Math.PI / 2, 0, yaw); gw.visible = true; };
  const home = () => { const p = RG.b2t(GIT.x, GIT.y, 0); p.y = floorAt(p.x, 1.5, p.z) + GT; restAt(p, 0.7); };
  home();
  function pickUp() {
    if (gState !== 'rest' || !gNear) return;
    gState = 'held'; gw.visible = false; bPick.hidden = true; if (swing >= 0) { swing = -1; setPose(REST, REST, 0); }
    if (ok()) [392, 494, 587].forEach((f, i) => tone(f, 0.16, 0.05, 'triangle', i * 0.06));
    if (gFirst) { gFirst = false; toast('Gitarre aufgehoben! Werfen: ' + (RG.touch ? 'Knopf <b>Werfen</b>' : 'Klick oder <b>F</b>') + (RG.pad ? ' · Controller <b>B</b>/<b>RT</b>' : '') + ' – wo sie einschlägt, gibt es Schaden', 5000); }
  }
  function doThrow() { if (!RG.active || RG.frozen || gThrowT >= 0) return; gThrowT = 0; }
  function release() {
    const o = cam.getWorldPosition(new T.Vector3()), d = cam.getWorldDirection(new T.Vector3());
    gPos.copy(o).addScaledVector(d, 0.25); gPos.y -= 0.12;
    gVel.copy(d).multiplyScalar(12.5); gVel.y += 2.4; if (RG.vel) gVel.addScaledVector(RG.vel, 0.5);
    gAxis.set(1, 0, 0).applyQuaternion(cam.getWorldQuaternion(new T.Quaternion())).normalize(); gSpin = -9 - Math.random() * 4;
    hg.getWorldQuaternion(gw.quaternion); gw.position.copy(gPos); gw.visible = true;
    gState = 'fly'; gFly = 0; sWhoosh();
  }
  const gRay = new T.Raycaster();
  function cast(o, d, far) {
    let best = null;
    gRay.set(o, d); gRay.far = far;
    const mh = gRay.intersectObjects(things.concat(wins).filter(c => c.visible), false)[0];
    if (mh) best = { dist: mh.distance, n: mh.face ? mh.face.normal.clone().transformDirection(mh.object.matrixWorld) : d.clone().negate(), mesh: mh };
    for (const oc of [RG.octree, RG.winOct]) {
      if (!oc) continue; const r = oc.rayIntersect(new T.Ray(o, d));
      if (r && r.distance < far && (!best || r.distance < best.dist - 0.01))
        best = { dist: r.distance, n: r.triangle.getNormal(new T.Vector3()), mesh: best && best.mesh && best.mesh.distance - r.distance < 0.25 ? best.mesh : null };
    }
    if (best && best.n.dot(d) > 0) best.n.negate();
    return best;
  }
  const vN = new T.Vector3(), vT = new T.Vector3(), mv = new T.Vector3(), dv = new T.Vector3();
  function step(dt) {
    gFly += dt;
    const SUB = 5, h = dt / SUB;
    for (let i = 0; i < SUB && gState === 'fly'; i++) {
      gVel.y -= 9.8 * h; gVel.multiplyScalar(1 - 0.02 * h);
      mv.copy(gVel).multiplyScalar(h); const len = mv.length(); if (len < 1e-7) continue;
      dv.copy(mv).divideScalar(len);
      const hit = cast(gPos, dv, len + GR);
      if (!hit) { gPos.add(mv); continue; }
      const hp = gPos.clone().addScaledVector(dv, hit.dist);
      gPos.addScaledVector(dv, Math.max(0, hit.dist - GR));
      const sp = gVel.length(), vn = gVel.dot(hit.n), now = performance.now();
      if (vn < 0) {
        if (hit.mesh && sp > 3 && now - lastImp > 180) { lastImp = now; impact(hit.mesh, gVel.clone().normalize(), Math.min(1.5, sp / 9)); sTwang(Math.min(1, sp / 10)); }
        else if (-vn > 2.2 && now - lastImp > 120) { lastImp = now; sTwang(Math.min(1, -vn / 9)); }
        vN.copy(hit.n).multiplyScalar(vn); vT.copy(gVel).sub(vN);
        gVel.copy(vT.multiplyScalar(0.72)).addScaledVector(vN, -0.32); gSpin *= 0.55;
      }
      if (hit.n.y > 0.6 && Math.abs(gVel.y) < 1.1 && Math.hypot(gVel.x, gVel.z) < 0.7) {
        const e = new T.Euler().setFromQuaternion(gw.quaternion, 'YXZ');
        restAt(new T.Vector3(gPos.x, hp.y + GT + 0.003, gPos.z), e.y); return;
      }
    }
    if (gState !== 'fly') return;
    if (gPos.y < -4) { home(); return; }
    if (gFly > 9) { const p = gPos.clone(); p.y = floorAt(p.x, p.y + 0.3, p.z) + GT; restAt(p, gYaw); return; }
    gw.position.copy(gPos);
    gw.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(gAxis, gSpin * dt));
  }
  let gNear = false, gChk = 0, padPick = false;
  addEventListener('keydown', e => {
    if (e.code === 'KeyE' && !e.repeat) { const t = document.getElementById('rgTalk'); if (!t || t.hidden) pickUp(); }
    if (e.code === 'KeyG' && !e.repeat) pickUp();
  });
  bPick.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); pickUp(); });
  bPick.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); pickUp(); }, { passive: false });
  bPick.addEventListener('mousedown', e => e.stopPropagation());
  const gTick = dt => {
    if (gState === 'fly') step(dt);
    if ((gChk += dt) > 0.12) {
      gChk = 0; const p = RG.player.start, feet = p.y - RG.R, dy = gPos.y - feet;
      gNear = gState === 'rest' && RG.active && !RG.frozen && Math.hypot(p.x - gPos.x, p.z - gPos.z) < 1.6 && dy > -0.8 && dy < 2.0;
      const talk = document.getElementById('rgTalk'), talkOn = talk && !talk.hidden;
      bPick.hidden = !gNear; bPick.classList.toggle('up', !!talkOn);
      bPick.innerHTML = 'Gitarre aufheben' + (RG.touch ? '' : '<kbd>' + (talkOn ? 'G' : 'E') + '</kbd>');
    }
    const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean);
    if (gp) { const b = !!(gp.buttons[2] && gp.buttons[2].pressed), t = document.getElementById('rgTalk'); if (b && !padPick && (!t || t.hidden)) pickUp(); padPick = b; }
    hand2.visible = gState === 'held' && RG.active || gThrowT >= 0 && gThrowT < 0.16;
    if (gThrowT >= 0) {
      gThrowT += dt; const k = gThrowT;
      if (k < 0.16) { const a = k / 0.16; hand2.position.set(0.28 + 0.04 * a, -0.46 + 0.2 * a, -0.66 + 0.24 * a); hand2.rotation.set(-0.7 * a, 0, 0.2 * a); }
      else if (gState === 'held') { release(); hand2.position.set(0.28, -0.46, -0.66); hand2.rotation.set(0, 0, 0); }
      if (k > 0.4) gThrowT = -1;
    } else if (gState === 'held') hand2.position.y = -0.46 + Math.sin(performance.now() / 260) * (RG.onFloor ? 0.004 : 0);
  };
  RG.guitar = { get state() { return gState; }, pos: gPos, vel: gVel, pickUp() { gNear = true; pickUp(); }, throwNow: doThrow, home };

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
    hand.visible = has && RG.active && !gHeld();
    bHit.hidden = !((has || gHeld()) && RG.active && RG.touch); bHit.textContent = gHeld() ? 'Werfen' : 'Schlagen';
    const ph = padHit(); if (ph && !padPrev) doSwing(); padPrev = ph;
    climbBoost(now);
    gTick(dt);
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
