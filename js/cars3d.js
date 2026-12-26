/* ============================================================================
   RAFTAAR 3D — Procedural vehicle factory (12 supercars + 4 superbikes)
   Every vehicle has its own body loft, cabin, lights, wing, exhausts & extras.
   Requires global THREE (vendor/three.min.js, r149). Classic script (no modules).
   ============================================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) { window.CarFactory = null; return; }
  const PI = Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ------------------------------ caches ---------------------------------- */
  const GEO = {};
  function cached(key, make) {
    if (!GEO[key]) {
      const g = make();
      g.userData.shared = true;
      GEO[key] = g;
    }
    return GEO[key];
  }

  let M = null;
  function mats() {
    if (M) return M;
    M = {};
    const mk = (name, mat) => { mat.userData.shared = true; M[name] = mat; };
    mk('carbon', new T.MeshStandardMaterial({ color: 0x0a0e17, metalness: 0.6, roughness: 0.44 }));
    mk('carbonGloss', new T.MeshStandardMaterial({ color: 0x070b12, metalness: 0.82, roughness: 0.22 }));
    mk('glass', new T.MeshPhysicalMaterial({ color: 0x081222, metalness: 0.92, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.6 }));
    mk('glassClear', new T.MeshPhysicalMaterial({ color: 0x14304f, metalness: 0.65, roughness: 0.08, transparent: true, opacity: 0.6, clearcoat: 1, envMapIntensity: 1.4 }));
    mk('chrome', new T.MeshStandardMaterial({ color: 0xd4dcea, metalness: 1, roughness: 0.16 }));
    mk('darkChrome', new T.MeshStandardMaterial({ color: 0x27303f, metalness: 0.92, roughness: 0.3 }));
    mk('barrel', new T.MeshStandardMaterial({ color: 0x151c29, metalness: 0.9, roughness: 0.34, side: T.DoubleSide }));
    mk('tire', new T.MeshStandardMaterial({ color: 0x0a0c11, metalness: 0.05, roughness: 0.88 }));
    mk('brake', new T.MeshStandardMaterial({ color: 0x6d7688, metalness: 0.92, roughness: 0.32 }));
    mk('caliper', new T.MeshStandardMaterial({ color: 0xe63946, metalness: 0.55, roughness: 0.34 }));
    mk('head', new T.MeshBasicMaterial({ color: 0xeaf6ff, toneMapped: false }));
    mk('headWarm', new T.MeshBasicMaterial({ color: 0xfff0bf, toneMapped: false }));
    mk('headCyan', new T.MeshBasicMaterial({ color: 0x5fe9ff, toneMapped: false }));
    mk('tail', new T.MeshBasicMaterial({ color: 0xff2438, toneMapped: false }));
    mk('tailMagenta', new T.MeshBasicMaterial({ color: 0xff2fd0, toneMapped: false }));
    mk('tailAmber', new T.MeshBasicMaterial({ color: 0xffb21f, toneMapped: false }));
    mk('exhaustHot', new T.MeshBasicMaterial({ color: 0x56e9ff, toneMapped: false }));
    mk('suit', new T.MeshStandardMaterial({ color: 0x0b1730, metalness: 0.25, roughness: 0.65 }));
    mk('suitDark', new T.MeshStandardMaterial({ color: 0x050a14, metalness: 0.2, roughness: 0.7 }));
    mk('visor', new T.MeshStandardMaterial({ color: 0x04101f, metalness: 0.95, roughness: 0.07 }));
    mk('white', new T.MeshStandardMaterial({ color: 0xeef4ff, metalness: 0.4, roughness: 0.32 }));
    return M;
  }

  /* --------------------------- small helpers ------------------------------ */
  function addBox(parent, w, h, d, x, y, z, mat, rx, ry, rz) {
    const geo = cached('b' + w.toFixed(3) + '_' + h.toFixed(3) + '_' + d.toFixed(3), () => new T.BoxGeometry(w, h, d));
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    parent.add(m);
    return m;
  }
  function addCyl(parent, rTop, rBot, len, x, y, z, mat, rx, ry, rz, seg) {
    seg = seg || 14;
    const geo = cached('c' + rTop.toFixed(3) + '_' + rBot.toFixed(3) + '_' + len.toFixed(3) + '_' + seg, () => new T.CylinderGeometry(rTop, rBot, len, seg));
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx || 0, ry || 0, rz || 0);
    parent.add(m);
    return m;
  }
  const _up = new T.Vector3(0, 1, 0);
  function strut(parent, a, b, r, mat, round) {
    const av = new T.Vector3(a[0], a[1], a[2]);
    const bv = new T.Vector3(b[0], b[1], b[2]);
    const dir = bv.clone().sub(av);
    const len = dir.length();
    if (len < 0.0001) return null;
    const key = (round ? 'k' : 's') + r.toFixed(3) + '_' + len.toFixed(3);
    const geo = cached(key, () => round ? new T.CapsuleGeometry(r, Math.max(0.02, len - r * 1.6), 4, 10) : new T.CylinderGeometry(r, r, len, 10));
    const m = new T.Mesh(geo, mat);
    m.position.copy(av).add(bv).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(_up, dir.normalize());
    parent.add(m);
    return m;
  }
  function uniqueMat(Ctor, opts) {
    const m = new Ctor(opts);
    m.userData.unique = true;
    return m;
  }

  /* ------------------------- lofted body shell ----------------------------- */
  function catmull(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  // station = [t, halfWidth, yBottom, yTop, topWidthFraction]
  function sampleStation(stations, t) {
    const n = stations.length;
    if (t <= stations[0][0]) return stations[0].slice(1);
    if (t >= stations[n - 1][0]) return stations[n - 1].slice(1);
    let i = 0;
    while (i < n - 2 && stations[i + 1][0] < t) i++;
    const p0 = stations[Math.max(0, i - 1)], p1 = stations[i], p2 = stations[i + 1], p3 = stations[Math.min(n - 1, i + 2)];
    const u = (t - p1[0]) / ((p2[0] - p1[0]) || 1);
    const out = [];
    for (let k = 1; k <= 4; k++) out.push(catmull(p0[k], p1[k], p2[k], p3[k], u));
    out[0] = Math.max(0.02, out[0]);
    out[3] = clamp(out[3], 0.2, 1);
    if (out[2] < out[1] + 0.03) out[2] = out[1] + 0.03;
    return out;
  }
  // 20-point superellipse closed ring, CCW when viewed from +Z (rear)
  function ringPoints(hw, yb, yt, tw) {
    const h = yt - yb, RN = 20, topF = Math.max(0.2, tw);
    const out = [];
    for (let i = 0; i < RN; i++) {
      const a = -PI * 0.25 + (i / RN) * PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.62);
      const sy = Math.sign(sa) * Math.pow(Math.abs(sa), 0.78);
      const u = 0.5 + 0.5 * sy;
      const taper = 1 - (1 - topF) * Math.pow(Math.max(0, (u - 0.55) / 0.45), 1.6);
      const inset = u < 0.12 ? (0.88 + 0.12 * (u / 0.12)) : 1;
      out.push([hw * sx * taper * inset, yb + h * u]);
    }
    return out;
  }
  function loftGeometry(stations, length) {
    const n = stations.length;
    const steps = clamp(Math.round(n * 3.2), 20, 48);
    const t0 = stations[0][0], t1 = stations[n - 1][0];
    const RN = 20;
    const pos = [], idx = [];
    for (let s = 0; s < steps; s++) {
      const tt = t0 + (t1 - t0) * (s / (steps - 1));
      const st = sampleStation(stations, tt);
      const r = ringPoints(st[0], st[1], st[2], st[3]);
      const z = -length / 2 + tt * length;
      for (let i = 0; i < RN; i++) pos.push(r[i][0], r[i][1], z);
    }
    for (let s = 0; s < steps - 1; s++) {
      for (let i = 0; i < RN; i++) {
        const a = s * RN + i, b = s * RN + ((i + 1) % RN), c = (s + 1) * RN + ((i + 1) % RN), d = (s + 1) * RN + i;
        idx.push(a, b, c, a, c, d);
      }
    }
    function cap(row, front) {
      const base = pos.length / 3;
      let sy = 0;
      for (let i = 0; i < RN; i++) sy += pos[(row * RN + i) * 3 + 1];
      const z = pos[(row * RN) * 3 + 2];
      pos.push(0, sy / RN, z);
      for (let i = 0; i < RN; i++) {
        const k = (row * RN + i) * 3;
        pos.push(pos[k], pos[k + 1], pos[k + 2]);
      }
      for (let i = 0; i < RN; i++) {
        const a = base + 1 + i, b = base + 1 + ((i + 1) % RN);
        if (front) idx.push(base, b, a); else idx.push(base, a, b);
      }
    }
    cap(0, true);
    cap(steps - 1, false);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  function uniqueLoft(stations, length) {
    const g = loftGeometry(stations, length);
    g.userData.unique = true;
    return g;
  }

  /* ------------------------------- wheels ---------------------------------- */
  const RIM_STYLES = [
    { color: 0xd7deea, emissive: 0x000000, metalness: 0.96, roughness: 0.2 },
    { color: 0xe9b53c, emissive: 0x000000, metalness: 0.96, roughness: 0.22 },
    { color: 0x222833, emissive: 0x000000, metalness: 0.72, roughness: 0.46 },
    { color: 0xa8ecff, emissive: 0x22c8ff, metalness: 0.6, roughness: 0.24 }
  ];
  function applyRim(mat, rimIdx, neon) {
    const s = RIM_STYLES[clamp(rimIdx | 0, 0, 3)];
    mat.color.setHex(s.color);
    mat.metalness = s.metalness;
    mat.roughness = s.roughness;
    if ((rimIdx | 0) === 3) { mat.emissive.set(neon || '#00f0ff'); mat.emissiveIntensity = 1.1; }
    else { mat.emissive.setHex(0x000000); mat.emissiveIntensity = 0; }
  }
  function makeWheel(R, width, rimIdx, rimMats) {
    const M2 = mats();
    const g = new T.Group();
    const tube = R * 0.22;
    const tireGeo = cached('tire_' + R.toFixed(3), () => new T.TorusGeometry(R - tube, tube, 16, 36));
    const tire = new T.Mesh(tireGeo, M2.tire);
    tire.rotation.y = PI / 2;
    tire.scale.z = width / (2 * tube);
    g.add(tire);
    // sidewall grooves + rim lip rings on both faces
    const swGeo = cached('sw_' + R.toFixed(3), () => new T.TorusGeometry(R * 0.82, 0.011, 6, 32));
    const lipGeo = cached('lip_' + R.toFixed(3), () => new T.TorusGeometry(R * 0.68, 0.016, 8, 32));
    for (const sx of [-1, 1]) {
      const sw = new T.Mesh(swGeo, M2.darkChrome);
      sw.rotation.y = PI / 2; sw.position.x = sx * width * 0.47;
      g.add(sw);
      const lip = new T.Mesh(lipGeo, M2.chrome);
      lip.rotation.y = PI / 2; lip.position.x = sx * width * 0.44;
      g.add(lip);
    }
    const rimR = R * 0.68;
    const barrel = new T.Mesh(cached('barrel_' + R.toFixed(3), () => new T.CylinderGeometry(rimR, rimR, width * 0.72, 28, 1, true)), M2.barrel);
    barrel.rotation.z = PI / 2;
    g.add(barrel);
    // brake rotor + caliper visible behind the spokes
    const rotor = new T.Mesh(cached('rotor_' + R.toFixed(3), () => new T.CylinderGeometry(rimR * 0.84, rimR * 0.84, 0.026, 28)), M2.brake);
    rotor.rotation.z = PI / 2; rotor.position.x = width * 0.14;
    g.add(rotor);
    addBox(g, 0.06, rimR * 0.62, rimR * 0.30, width * 0.20, rimR * 0.52, 0, M2.caliper);
    const spokeMat = uniqueMat(T.MeshStandardMaterial, { color: 0xd7deea, metalness: 0.95, roughness: 0.22 });
    applyRim(spokeMat, rimIdx, null);
    rimMats.push(spokeMat);
    const spokeGeo = cached('spoke_' + R.toFixed(3), () => new T.BoxGeometry(width * 0.20, rimR * 1.88, R * 0.09));
    for (let i = 0; i < 5; i++) {
      const sp = new T.Mesh(spokeGeo, spokeMat);
      sp.rotation.x = (i / 5) * PI * 2;
      sp.position.x = width * 0.28;
      g.add(sp);
    }
    const hub = new T.Mesh(cached('hub_' + R.toFixed(3), () => new T.CylinderGeometry(rimR * 0.30, rimR * 0.30, width * 0.88, 18)), spokeMat);
    hub.rotation.z = PI / 2;
    g.add(hub);
    const lugGeo = cached('lug_' + R.toFixed(3), () => new T.CylinderGeometry(rimR * 0.055, rimR * 0.055, 0.022, 8));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2;
      const lug = new T.Mesh(lugGeo, M2.chrome);
      lug.rotation.z = PI / 2;
      lug.position.set(width * 0.45, Math.cos(a) * rimR * 0.19, Math.sin(a) * rimR * 0.19);
      g.add(lug);
    }
    return g;
  }
  /* --------------------------- lamps & aero -------------------------------- */
  function addFrontLights(root, cfg, L) {
    const M2 = mats();
    const st = sampleStation(cfg.body, 0.035);
    const hw = st[0], yt = st[2], tw = st[3];
    const z = -L / 2 + L * 0.035 - 0.02;
    const y = yt - 0.06;
    const mat = M2[cfg.headMat || 'head'];
    const type = cfg.lightFront || 'strip';
    const tw2 = Math.max(0.2, tw);
    if (type === 'strip') {
      for (const sx of [-1, 1]) addBox(root, hw * 0.62, 0.05, 0.07, sx * hw * 0.56, y, z, mat, 0, sx * -0.14, sx * 0.07);
    } else if (type === 'quad') {
      for (const sx of [-1, 1]) for (const dx of [0.4, 0.7]) addBox(root, hw * 0.22, 0.075, 0.07, sx * hw * dx, y, z, mat, 0, sx * -0.16, 0);
    } else if (type === 'y') {
      for (const sx of [-1, 1]) {
        addBox(root, hw * 0.42, 0.045, 0.07, sx * hw * 0.56, y + 0.03, z, mat, 0, sx * -0.18, sx * 0.42);
        addBox(root, hw * 0.34, 0.045, 0.07, sx * hw * 0.62, y - 0.03, z, mat, 0, sx * -0.18, sx * -0.42);
      }
    } else if (type === 'fullbar') {
      addBox(root, hw * 1.26, 0.045, 0.06, 0, y + 0.01, z - 0.005, mat);
    } else if (type === 'tri') {
      for (const sx of [-1, 1]) {
        addBox(root, hw * 0.15, 0.045, 0.07, sx * hw * 0.38, y + 0.025, z, mat, 0, sx * -0.16, 0);
        addBox(root, hw * 0.24, 0.045, 0.07, sx * hw * 0.6, y + 0.005, z, mat, 0, sx * -0.16, 0);
        addBox(root, hw * 0.15, 0.045, 0.07, sx * hw * 0.8, y - 0.02, z - 0.008, mat, 0, sx * -0.16, 0);
      }
    } else if (type === 'round') {
      for (const sx of [-1, 1]) for (const dx of [0.42, 0.74]) {
        const s = new T.Mesh(cached('sphLight', () => new T.SphereGeometry(0.07, 12, 10)), mat);
        s.position.set(sx * hw * dx, y, z + 0.03);
        root.add(s);
      }
    }
  }
  function addRearLights(root, cfg, L) {
    const M2 = mats();
    const st = sampleStation(cfg.body, 0.965);
    const hw = st[0], yt = st[2];
    const z = L / 2 - L * 0.035 + 0.026;
    const y = yt - 0.105;
    const mat = M2[cfg.tailMat || 'tail'];
    const type = cfg.lightRear || 'bar';
    if (type === 'bar' || type === 'fullbar') addBox(root, hw * 1.52, 0.055, 0.05, 0, y, z, mat);
    else if (type === 'dual') {
      for (const sx of [-1, 1]) addBox(root, hw * 0.46, 0.08, 0.055, sx * hw * 0.58, y, z, mat);
    } else if (type === 'y') {
      for (const sx of [-1, 1]) {
        addBox(root, hw * 0.38, 0.05, 0.05, sx * hw * 0.62, y + 0.025, z, mat, 0, 0, sx * 0.42);
        addBox(root, hw * 0.34, 0.05, 0.05, sx * hw * 0.66, y - 0.03, z, mat, 0, 0, sx * -0.42);
      }
    } else if (type === 'tri') {
      for (const sx of [-1, 1]) {
        addBox(root, hw * 0.2, 0.05, 0.05, sx * hw * 0.46, y + 0.02, z, mat);
        addBox(root, hw * 0.3, 0.05, 0.05, sx * hw * 0.68, y, z, mat);
        addBox(root, hw * 0.18, 0.05, 0.05, sx * hw * 0.86, y - 0.025, z, mat);
      }
    }
  }
  function addWing(root, cfg, L, paintMat) {
    const w = cfg.wing;
    if (!w) return;
    const M2 = mats();
    const wg = new T.Group();
    wg.userData.isWing = true;
    root.add(wg);
    root.userData.wingGroup = wg;
    const mat = w.paint ? paintMat : M2.carbonGloss;
    const zC = w.z != null ? w.z : L / 2 - 0.22;
    const yC = w.y != null ? w.y : 0.95;
    const chord = w.chord || 0.34;
    const width = w.w || 1.6;
    if (w.type === 'duck') {
      addBox(wg, width, 0.055, chord, 0, yC, zC, mat, -0.22, 0, 0);
      return;
    }
    const rise = w.h != null ? w.h : 0.24;
    const planeY = yC + rise;
    if (w.split) {
      for (const sx of [-1, 1]) addBox(wg, width * 0.42, 0.05, chord, sx * (width * 0.27), planeY, zC, mat, -0.14, 0, 0);
    } else {
      addBox(wg, width, 0.05, chord, 0, planeY, zC, mat, -0.14, 0, 0);
    }
    if (w.type === 'lm' || w.type === 'rally' || w.type === 'gt' || w.type === 'swan' || w.type === 'active') {
      const epH = w.endplate || 0.24;
      for (const sx of [-1, 1]) addBox(wg, 0.04, epH, chord * (w.type === 'lm' ? 1.9 : 1.3), sx * (width / 2 + 0.015), planeY + 0.015, zC, mat, -0.06, 0, 0);
    }
    if (w.type === 'swan') {
      for (const sx of [-1, 1]) {
        const x = sx * width * 0.3;
        addBox(wg, 0.05, rise + 0.16, 0.075, x, (yC + planeY) / 2 + 0.02, zC + 0.09, mat, 0.32, 0, 0);
        addBox(wg, 0.05, 0.07, chord * 1.15, x, planeY + 0.055, zC + 0.02, mat, -0.08, 0, 0);
      }
    } else if (w.type === 'active') {
      for (const sx of [-1, 1]) addBox(wg, 0.055, rise + 0.04, 0.18, sx * 0.3, (yC + planeY) / 2 + 0.02, zC + 0.1, mat, 0.14, 0, 0);
    } else {
      for (const sx of [-1, 1]) addBox(wg, 0.06, rise + 0.08, 0.17, sx * width * 0.28, (yC + planeY) / 2 + 0.02, zC + 0.08, mat, 0.1, 0, 0);
    }
  }
  function addFin(root, cfg, L) {
    const f = cfg.fin;
    if (!f) return;
    const M2 = mats();
    const len = f.len || L * 0.28, h = f.h || 0.3, t = f.t || 0.05;
    const z0 = f.z != null ? f.z : -L / 2 + L * 0.6;
    const y0 = f.y != null ? f.y : 0.78;
    const shape = new T.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(len, 0);
    shape.lineTo(len, h * 0.62);
    shape.lineTo(len * 0.46, h);
    shape.lineTo(0, h * 0.82);
    shape.closePath();
    const geo = new T.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 4 });
    geo.translate(0, 0, -t / 2);
    geo.rotateY(-PI / 2);
    geo.userData.unique = true;
    const mesh = new T.Mesh(geo, f.paint ? root.userData.paintMats[0] : M2.carbonGloss);
    mesh.position.set(0, y0, z0);
    root.add(mesh);
  }
  function addStripes(root, cfg, L, mat) {
    const s = cfg.stripes;
    if (!s) return;
    const ranges = s.ranges || [[0.05, 0.42]];
    const segs = 6;
    for (const range of ranges) {
      const ta = range[0], tb = range[1];
      let prev = null;
      for (let i = 0; i <= segs; i++) {
        const tt = ta + (tb - ta) * (i / segs);
        const st = sampleStation(cfg.body, tt);
        const cur = { y: st[2] + 0.012, z: -L / 2 + tt * L };
        if (prev) {
          const dz = cur.z - prev.z, dy = cur.y - prev.y;
          const len = Math.hypot(dz, dy) + 0.025;
          const midZ = (cur.z + prev.z) / 2, midY = (cur.y + prev.y) / 2;
          const rx = -Math.atan2(dy, dz);
          if (s.single) addBox(root, s.w, 0.016, len, 0, midY, midZ, mat, rx, 0, 0);
          else for (const sx of [-1, 1]) addBox(root, s.w, 0.016, len, sx * (s.gap / 2 + s.w / 2), midY, midZ, mat, rx, 0, 0);
        }
        prev = cur;
      }
    }
  }
  function addExhausts(root, cfg, L) {
    const M2 = mats();
    const list = cfg.exhaust || [[-0.32, 0.34, 0.085], [0.32, 0.34, 0.085]];
    const z = L / 2 - 0.02;
    const flames = [], tips = [];
    for (const e of list) {
      const x = e[0], y = e[1], r = e[2] || 0.085;
      const c = addCyl(root, r, r, 0.24, x, y, z - 0.03, M2.darkChrome, PI / 2, 0, 0, 12);
      addCyl(root, r * 0.7, r * 0.7, 0.05, x, y, z + 0.09, M2.exhaustHot, PI / 2, 0, 0, 12);
      const fmat = uniqueMat(T.MeshBasicMaterial, { color: 0x35e6ff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false });
      const fgeo = cached('flame_' + r.toFixed(3), () => new T.ConeGeometry(r * 0.95, 0.95, 10, 1, true));
      const f = new T.Mesh(fgeo, fmat);
      f.rotation.x = PI / 2;
      f.position.set(x, y, z + 0.52);
      f.visible = false;
      root.add(f);
      flames.push(f);
      tips.push(new T.Vector3(x, y, z + 0.12));
      void c;
    }
    root.userData.flames = flames;
    root.userData.exhaustTips = tips;
  }
  function addPoliceBar(root, cfg, L) {
    const M2 = mats();
    let peak = -1, peakT = 0.55;
    for (const s of cfg.cabin) if (s[3] > peak) { peak = s[3]; peakT = s[0]; }
    const y = peak + 0.075, z = -L / 2 + peakT * L;
    addBox(root, 0.98, 0.06, 0.2, 0, y, z, M2.carbon);
    const redM = new T.MeshBasicMaterial({ color: 0xff2030, toneMapped: false });
    const blueM = new T.MeshBasicMaterial({ color: 0x1f7bff, toneMapped: false });
    redM.userData.unique = true; blueM.userData.unique = true;
    const red = addBox(root, 0.4, 0.085, 0.16, -0.26, y + 0.055, z, redM);
    const blue = addBox(root, 0.4, 0.085, 0.16, 0.26, y + 0.055, z, blueM);
    root.userData.police = { red, blue };
  }

  /* ---------------------------- car assembly ------------------------------- */
  function buildCar(cfg, o) {
    const M2 = mats();
    const L = cfg.L, W = cfg.W, R = cfg.R || 0.35, tireW = cfg.tireW || 0.3;
    const root = new T.Group();
    root.userData = { wheels: [], frontPivots: [], paintMats: [], neonMats: [], rimMats: [], flames: [] };
    const bodyMat = uniqueMat(T.MeshPhysicalMaterial, { color: 0xff1e38, metalness: 0.55, roughness: 0.26, clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.3 });
    root.userData.paintMats.push(bodyMat);
    root.add(new T.Mesh(uniqueLoft(cfg.body, L), bodyMat));
    root.add(new T.Mesh(uniqueLoft(cfg.cabin, L), M2.glass));
    const accentMat = uniqueMat(T.MeshStandardMaterial, { color: cfg.accent || 0xf4f7ff, metalness: 0.5, roughness: 0.3 });
    root.userData.accentMat = accentMat;

    // wheels
    const axleW = cfg.axleW != null ? cfg.axleW : (W / 2 - 0.11);
    const fz = -L * (cfg.fz != null ? cfg.fz : 0.3), rz = L * (cfg.rz != null ? cfg.rz : 0.3);
    const Rf = R, Rr = cfg.Rr || R;
    const corners = [[-1, fz, Rf, true], [1, fz, Rf, true], [-1, rz, Rr, false], [1, rz, Rr, false]];
    for (const co of corners) {
      const pivot = new T.Group();
      pivot.position.set(co[0] * axleW, co[2], co[1]);
      const wheel = makeWheel(co[2], tireW, o.rimIdx, root.userData.rimMats);
      pivot.add(wheel);
      root.add(pivot);
      root.userData.wheels.push(wheel);
      if (co[3]) root.userData.frontPivots.push(pivot);
    }
    // body-coloured wheel arch brows (all cars) so wheels sit inside muscular fenders
    if (!cfg.flares) {
      for (const co of corners) {
        addBox(root, tireW * 1.28, 0.06, co[2] * 2.35, co[0] * (axleW + tireW * 0.36), co[2] * 1.88, co[1], bodyMat);
      }
    }
    // widebody flares
    if (cfg.flares) {
      for (const co of corners) {
        addBox(root, 0.14, 0.085, co[2] * 2.7, co[0] * (axleW + tireW * 0.34), co[2] * 1.9 + 0.02, co[1], M2.carbonGloss);
        addBox(root, 0.07, 0.3, co[2] * 2.25, co[0] * (axleW + tireW * 0.66), co[2] * 1.42, co[1], M2.carbon);
      }
    }
    // stealth aero discs on the rear axle
    if (cfg.aeroDiscs) {
      for (const sx of [-1, 1]) {
        const dx = sx * (axleW + tireW * 0.5 + 0.015);
        addCyl(root, Rr * 0.92, Rr * 0.92, 0.05, dx, Rr, rz, bodyMat, 0, 0, PI / 2, 26);
        addCyl(root, Rr * 0.24, Rr * 0.24, 0.06, dx + sx * 0.012, Rr, rz, M2.chrome, 0, 0, PI / 2, 12);
      }
    }
    // splitter + skirts + diffuser
    const nose = cfg.body[0];
    const splitter = addBox(root, W * (cfg.splitterW || 0.84), 0.04, 0.36, 0, Math.max(0.1, nose[2] - 0.04), -L / 2 + 0.02, M2.carbon);
    for (const sx of [-1, 1]) addBox(root, 0.035, 0.11, 0.3, sx * W * (cfg.splitterW || 0.84) / 2, splitter.position.y + 0.05, -L / 2 + 0.06, M2.carbon);
    for (const sx of [-1, 1]) addBox(root, 0.08, 0.07, L * 0.34, sx * (W / 2 - 0.125), 0.24, 0.04, M2.carbon);
    addBox(root, W * 0.6, 0.05, 0.4, 0, 0.3, L / 2 - 0.13, M2.carbon, -0.32, 0, 0);
    for (let i = -2; i <= 2; i++) addBox(root, 0.028, 0.13, 0.38, i * W * 0.11, 0.275, L / 2 - 0.14, M2.carbon, -0.32, 0, 0);
    // mirrors
    for (const sx of [-1, 1]) {
      const mt = cfg.mirrorT || 0.44;
      const mst = sampleStation(cfg.body, mt);
      addBox(root, 0.16, 0.06, 0.1, sx * (mst[0] + 0.1), mst[2] + 0.1, -L / 2 + mt * L, bodyMat);
      addBox(root, 0.1, 0.025, 0.04, sx * (mst[0] + 0.03), mst[2] + 0.07, -L / 2 + mt * L, M2.carbon);
    }
    // extras
    if (cfg.scoop === 'hood' || cfg.scoop === 'both') {
      const st = sampleStation(cfg.body, 0.2);
      addBox(root, 0.36, 0.075, 0.52, 0, st[2] + 0.035, -L / 2 + 0.2 * L, M2.carbonGloss, -0.05, 0, 0);
    }
    if (cfg.scoop === 'roof' || cfg.scoop === 'both') {
      let peak = -1, peakT = 0.58;
      for (const s of cfg.cabin) if (s[3] > peak) { peak = s[3]; peakT = s[0]; }
      addBox(root, 0.2, 0.085, 0.36, 0, peak + 0.02, -L / 2 + peakT * L, bodyMat);
      addBox(root, 0.11, 0.05, 0.08, 0, peak + 0.065, -L / 2 + (peakT - 0.02) * L, M2.carbon);
    }
    if (cfg.canards) {
      const st = sampleStation(cfg.body, 0.1);
      for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) addBox(root, 0.24, 0.025, 0.1, sx * (st[0] + 0.06), st[2] - 0.14 - i * 0.08, -L / 2 + (0.085 + i * 0.025) * L, M2.carbon, 0, 0, sx * (0.22 + i * 0.08));
    }
    if (cfg.blades) {
      for (const sx of [-1, 1]) addBox(root, 0.05, 0.3, 0.55, sx * (W / 2 - 0.02), 0.55, L * 0.1, M2.carbonGloss, 0, sx * 0.06, 0);
    }
    if (cfg.gills) {
      for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
        const st = sampleStation(cfg.body, 0.2 + i * 0.035);
        addBox(root, 0.1, 0.02, 0.22, sx * st[0] * 0.62, st[2] + 0.008, -L / 2 + (0.2 + i * 0.035) * L, M2.carbon, 0, 0, 0);
      }
    }
    if (cfg.grille) {
      const st = cfg.body[0];
      addBox(root, st[0] * 1.3, 0.16, 0.05, 0, st[2] + 0.07, -L / 2 - 0.012, M2.carbon);
    }

    addWing(root, cfg, L, bodyMat);
    addFin(root, cfg, L);
    if (cfg.stripes) addStripes(root, cfg, L, cfg.stripes.color === 'paint' ? bodyMat : (cfg.stripes.color === '#ffffff' ? M2.white : M2.carbon));
    addFrontLights(root, cfg, L);
    addRearLights(root, cfg, L);
    addExhausts(root, cfg, L);

    // neon underglow
    const neonMat = uniqueMat(T.MeshBasicMaterial, { color: 0x00f0ff, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false });
    const neon = new T.Mesh(cached('glowPlane', () => new T.PlaneGeometry(1, 1)), neonMat);
    neon.rotation.x = -PI / 2;
    neon.scale.set(W * 1.45, L * 1.08, 1);
    neon.position.y = 0.05;
    root.add(neon);
    root.userData.neonMats.push(neonMat);
    return root;
  }
  function addSphere(parent, r, x, y, z, mat, sx, sy, sz) {
    const geo = cached('sp' + r.toFixed(3), () => new T.SphereGeometry(r, 14, 10));
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (sx || sy || sz) m.scale.set(sx || 1, sy || 1, sz || 1);
    parent.add(m);
    return m;
  }

  /* --------------------------- superbike builder --------------------------- */
  function buildRider(root, paint, accent, M2) {
    const r = new T.Group();
    // torso + pelvis
    strut(r, [0, 0.98, 0.36], [0, 1.28, -0.02], 0.16, M2.suit, true);
    addSphere(r, 0.17, 0, 0.97, 0.35, M2.suit);
    addSphere(r, 0.125, 0, 1.2, 0.1, paint, 1, 1.02, 1.2);           // racing hump
    addBox(r, 0.2, 0.05, 0.36, 0, 1.24, 0.14, paint, 0.5, 0, 0);     // back stripe
    // helmet
    addSphere(r, 0.15, 0, 1.45, -0.08, paint);
    addSphere(r, 0.145, 0, 1.38, -0.09, paint, 1, 0.6, 1.05);        // chin
    addBox(r, 0.21, 0.075, 0.09, 0, 1.46, -0.195, M2.visor, 0.1, 0, 0);
    addBox(r, 0.12, 0.04, 0.2, 0, 1.585, -0.05, accent, 0, 0, 0);    // helmet crest
    // arms
    for (const sx of [-1, 1]) {
      strut(r, [sx * 0.2, 1.2, -0.02], [sx * 0.32, 1.07, -0.2], 0.063, M2.suit, true);
      addSphere(r, 0.075, sx * 0.2, 1.21, -0.02, paint);
      strut(r, [sx * 0.32, 1.07, -0.2], [sx * 0.3, 1.045, -0.47], 0.052, M2.suit, true);
      addSphere(r, 0.065, sx * 0.3, 1.045, -0.48, M2.suitDark);
      addBox(r, 0.07, 0.03, 0.2, sx * 0.32, 1.14, -0.12, accent, 0.6, 0, 0);
      // legs
      strut(r, [sx * 0.15, 0.95, 0.34], [sx * 0.25, 0.74, 0.08], 0.09, M2.suit, true);
      addSphere(r, 0.075, sx * 0.25, 0.74, 0.06, paint);
      strut(r, [sx * 0.25, 0.74, 0.08], [sx * 0.235, 0.44, 0.14], 0.072, M2.suit, true);
      addBox(r, 0.1, 0.09, 0.27, sx * 0.235, 0.4, 0.11, M2.suitDark);
    }
    root.add(r);
    return r;
  }
  function buildBike(cfg, o) {
    const M2 = mats();
    const L = cfg.L || 2.15, R = cfg.R || 0.33;
    const root = new T.Group();
    root.userData = { wheels: [], frontPivots: [], paintMats: [], neonMats: [], rimMats: [], flames: [] };
    const paint = uniqueMat(T.MeshPhysicalMaterial, { color: 0xff1e38, metalness: 0.5, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.3 });
    root.userData.paintMats.push(paint);
    const accent = uniqueMat(T.MeshStandardMaterial, { color: cfg.accent || 0xf4f7ff, metalness: 0.5, roughness: 0.3 });
    root.userData.accentMat = accent;

    root.add(new T.Mesh(uniqueLoft(cfg.fairing, L), paint));
    if (cfg.screen) root.add(new T.Mesh(uniqueLoft(cfg.screen, L), M2.glassClear));
    // belly pan / engine block / radiator
    addBox(root, 0.34, 0.26, L * 0.46, 0, 0.46, -L * 0.02, M2.carbon);
    addCyl(root, 0.16, 0.16, 0.36, 0, 0.5, -L * 0.02, M2.darkChrome, 0, 0, PI / 2, 16);
    addBox(root, 0.28, 0.22, 0.07, 0, 0.62, -L * 0.29, M2.carbon);

    // wheels — one centered wheel per axle (single-track motorcycle)
    const fz = -L * (cfg.fz != null ? cfg.fz : 0.335), rz = L * (cfg.rz != null ? cfg.rz : 0.305);
    const Rf = R, Rr = cfg.Rr || R * 1.03;
    const track = cfg.track || 0.115;
    for (const co of [[fz, Rf, true], [rz, Rr, false]]) {
      const pivot = new T.Group();
      pivot.position.set(0, co[1], co[0]);
      const wheel = makeWheel(co[1], cfg.tireW || 0.17, o.rimIdx, root.userData.rimMats);
      pivot.add(wheel);
      root.add(pivot);
      root.userData.wheels.push(wheel);
      if (co[2]) root.userData.frontPivots.push(pivot);
    }
    // front fender arc
    const fender = new T.Mesh(cached('fender_' + Rf.toFixed(3), () => new T.TorusGeometry(Rf + 0.05, 0.045, 8, 16, PI * 0.82)), paint);
    fender.rotation.y = PI / 2;
    fender.position.set(0, Rf, fz);
    root.add(fender);
    // forks
    const forkTopZ = -L * 0.2, forkTopY = 1.03;
    for (const sx of [-1, 1]) {
      strut(root, [sx * (track * 0.78), Rf, fz], [sx * 0.1, forkTopY, forkTopZ], 0.033, M2.chrome);
      strut(root, [sx * (track * 0.78), Rf, fz], [sx * (track * 0.72), Rf + 0.33, fz + 0.115], 0.05, M2.darkChrome);
    }
    addBox(root, 0.3, 0.05, 0.1, 0, forkTopY, forkTopZ, M2.darkChrome, -0.42, 0, 0);
    // clip-on handlebars
    addCyl(root, 0.024, 0.024, 0.68, 0, 1.045, forkTopZ - 0.02, M2.darkChrome, 0, 0, PI / 2, 10);
    for (const sx of [-1, 1]) addCyl(root, 0.035, 0.035, 0.14, sx * 0.3, 1.045, forkTopZ - 0.02, M2.carbon, 0, 0, PI / 2, 10);
    // swingarm + pegs
    for (const sx of [-1, 1]) {
      strut(root, [sx * 0.14, 0.46, 0.1], [sx * (track * 0.85), Rr, rz], 0.045, M2.darkChrome);
      addCyl(root, 0.02, 0.02, 0.15, sx * 0.21, 0.42, 0.12, M2.darkChrome, 0, 0, PI / 2, 8);
    }
    // seat pad
    const seatSt = sampleStation(cfg.fairing, 0.58);
    addBox(root, 0.25, 0.055, L * 0.25, 0, seatSt[2] + 0.012, -L / 2 + 0.58 * L, M2.carbon, -0.07, 0, 0);

    // exhaust
    const ex = cfg.exhaust || 'right';
    const flamePts = [];
    const mkFlame = (x, y, z, r) => { flamePts.push({ x, y, z, r: r || 0.055 }); };
    if (ex === 'right') {
      strut(root, [0.08, 0.44, 0.02], [0.19, 0.56, 0.72], 0.05, M2.darkChrome);
      addCyl(root, 0.086, 0.075, 0.44, 0.2, 0.59, 0.85, M2.chrome, PI / 2 - 0.12, 0, 0, 14);
      addCyl(root, 0.06, 0.06, 0.04, 0.2, 0.615, 1.07, M2.exhaustHot, PI / 2, 0, 0, 12);
      mkFlame(0.2, 0.615, 1.12, 0.06);
    } else if (ex === 'dual') {
      for (const sx of [-1, 1]) {
        strut(root, [sx * 0.08, 0.44, 0.05], [sx * 0.2, 0.55, 0.68], 0.042, M2.darkChrome);
        addCyl(root, 0.068, 0.058, 0.4, sx * 0.205, 0.58, 0.83, M2.chrome, PI / 2 - 0.14, 0, 0, 12);
        mkFlame(sx * 0.205, 0.61, 1.06, 0.05);
      }
    } else if (ex === 'under') {
      addCyl(root, 0.075, 0.06, 0.34, 0.1, 0.37, 0.5, M2.darkChrome, PI / 2 - 0.2, 0, 0, 12);
      addCyl(root, 0.05, 0.05, 0.04, 0.1, 0.4, 0.7, M2.exhaustHot, PI / 2, 0, 0, 10);
      mkFlame(0.1, 0.4, 0.74, 0.05);
    } else if (ex === 'high') {
      strut(root, [0.1, 0.46, 0.1], [0.2, 0.72, 0.6], 0.05, M2.darkChrome);
      addCyl(root, 0.082, 0.068, 0.42, 0.22, 0.8, 0.78, M2.chrome, PI / 2 - 0.5, 0, 0, 14);
      mkFlame(0.22, 0.88, 1.02, 0.058);
    }
    for (const fp of flamePts) {
      const fmat = uniqueMat(T.MeshBasicMaterial, { color: 0x35e6ff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false });
      const f = new T.Mesh(cached('bflame_' + fp.r.toFixed(3), () => new T.ConeGeometry(fp.r, 0.8, 10, 1, true)), fmat);
      f.rotation.x = PI / 2 + (ex === 'high' ? 0.5 : 0.12);
      f.position.set(fp.x, fp.y, fp.z + 0.34);
      f.visible = false;
      root.add(f);
      root.userData.flames.push(f);
    }
    // winglets
    if (cfg.winglets) {
      const st = sampleStation(cfg.fairing, 0.15);
      for (const sx of [-1, 1]) {
        addBox(root, 0.24, 0.026, 0.13, sx * (st[0] + 0.08), st[2] - 0.16, -L / 2 + 0.15 * L, M2.carbonGloss, 0, sx * -0.25, sx * -0.24);
        addBox(root, 0.17, 0.024, 0.1, sx * (st[0] + 0.05), st[2] - 0.27, -L / 2 + 0.135 * L, M2.carbonGloss, 0, sx * -0.25, sx * -0.32);
      }
    }
    // glowing side blades (hyper bike)
    if (cfg.sideGlow) {
      const gmat = uniqueMat(T.MeshBasicMaterial, { color: 0x35e6ff, toneMapped: false });
      root.userData.neonMats.push(gmat);
      for (const sx of [-1, 1]) addBox(root, 0.02, 0.035, 0.56, sx * 0.275, 0.62, -0.12, gmat, 0, 0, 0);
    }
    // tail + head lights
    const tailSt = sampleStation(cfg.fairing, 0.985);
    addBox(root, 0.13, 0.04, 0.05, 0, tailSt[2] - 0.055, L / 2 - 0.03, M2.tail);
    const nose = sampleStation(cfg.fairing, 0.035);
    const hm = M2[cfg.headMat || 'head'];
    const hz = -L / 2 + L * 0.035 - 0.025, hy = nose[2] - 0.07;
    for (const sx of [-1, 1]) addBox(root, nose[0] * 0.6, 0.05, 0.06, sx * nose[0] * 0.56, hy, hz, hm, 0, sx * -0.3, sx * 0.25);
    addBox(root, nose[0] * 0.9, 0.05, 0.06, 0, hy + 0.045, hz + 0.01, M2.carbon);

    // rider
    const rider = buildRider(root, paint, accent, M2);
    rider.scale.setScalar(Math.max(0.92, Math.min(1.08, L / 2.15)));

    // neon underglow
    const neonMat = uniqueMat(T.MeshBasicMaterial, { color: 0x00f0ff, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false });
    const neon = new T.Mesh(cached('glowPlane', () => new T.PlaneGeometry(1, 1)), neonMat);
    neon.rotation.x = -PI / 2;
    neon.scale.set(0.95, L * 1.12, 1);
    neon.position.y = 0.04;
    root.add(neon);
    root.userData.neonMats.push(neonMat);
    return root;
  }

  /* ======================= 12 SUPERCARS — unique blueprints ================ */
  /* station = [t, halfWidth, yBottom, yTop, topWidthFraction] (t: 0 nose .. 1 tail) */
  const CARS = {
    /* 1. FALCON GT — classic front-engine grand tourer, ducktail, twin stripes */
    falcon_gt: {
      L: 4.45, W: 1.94, R: 0.355, tireW: 0.30, axleW: 0.85, fz: 0.30, rz: 0.70, Rr: 0.365,
      body: [
        [0.00, 0.62, 0.34, 0.56, 0.78], [0.05, 0.84, 0.28, 0.70, 0.80], [0.16, 0.94, 0.25, 0.80, 0.82],
        [0.30, 0.97, 0.24, 0.86, 0.84], [0.45, 0.97, 0.24, 0.88, 0.84], [0.62, 0.96, 0.25, 0.88, 0.80],
        [0.80, 0.95, 0.26, 0.88, 0.78], [0.93, 0.92, 0.30, 0.84, 0.78], [1.00, 0.80, 0.36, 0.74, 0.82]
      ],
      cabin: [
        [0.33, 0.80, 0.70, 0.74, 0.86], [0.40, 0.86, 0.70, 0.98, 0.86], [0.50, 0.86, 0.72, 1.12, 0.80],
        [0.64, 0.86, 0.74, 1.12, 0.78], [0.76, 0.82, 0.74, 1.02, 0.82], [0.86, 0.74, 0.74, 0.86, 0.86]
      ],
      wing: { type: 'duck', w: 1.58, chord: 0.3, y: 0.9, z: 2.0, h: 0.16 },
      stripes: { ranges: [[0.04, 0.33], [0.80, 0.97]], w: 0.16, gap: 0.12, color: '#ffffff' },
      exhaust: [[-0.42, 0.33, 0.09], [-0.28, 0.33, 0.09], [0.28, 0.33, 0.09], [0.42, 0.33, 0.09]],
      lightFront: 'strip', lightRear: 'bar', accent: '#ffd166', mirrorT: 0.44, grille: true
    },
    /* 2. VENOM X — low & wide cyan wedge, LM wing, Y-lights, roof scoop, blades */
    venom_x: {
      L: 4.6, W: 2.06, R: 0.36, tireW: 0.34, axleW: 0.9, fz: 0.29, rz: 0.69, Rr: 0.39,
      body: [
        [0.00, 0.55, 0.34, 0.46, 0.70], [0.06, 0.86, 0.26, 0.60, 0.76], [0.18, 0.98, 0.23, 0.68, 0.80],
        [0.34, 1.03, 0.22, 0.78, 0.82], [0.50, 1.03, 0.22, 0.88, 0.80], [0.68, 1.02, 0.24, 0.92, 0.76],
        [0.84, 1.00, 0.26, 0.90, 0.74], [0.95, 0.94, 0.32, 0.82, 0.80], [1.00, 0.82, 0.40, 0.72, 0.84]
      ],
      cabin: [
        [0.28, 0.72, 0.70, 0.72, 0.86], [0.36, 0.80, 0.70, 0.92, 0.84], [0.48, 0.80, 0.72, 1.08, 0.72],
        [0.62, 0.80, 0.76, 1.10, 0.66], [0.74, 0.78, 0.78, 1.00, 0.72], [0.84, 0.68, 0.76, 0.86, 0.84]
      ],
      wing: { type: 'lm', w: 1.95, chord: 0.36, y: 0.86, z: 2.06, h: 0.36, endplate: 0.32, split: true },
      scoop: 'roof', canards: true, blades: true, lightFront: 'y', lightRear: 'y',
      exhaust: [[0, 0.42, 0.105], [-0.2, 0.42, 0.09], [0.2, 0.42, 0.09]],
      accent: '#e6fbff', mirrorT: 0.42, splitterW: 0.92
    },
    /* 3. PHANTOM S — purple long-tail GT, swan-neck wing, chrome gills, cyan quad lamps */
    phantom_s: {
      L: 4.75, W: 1.98, R: 0.36, tireW: 0.30, axleW: 0.86, fz: 0.30, rz: 0.70, Rr: 0.37,
      body: [
        [0.00, 0.58, 0.36, 0.52, 0.72], [0.06, 0.86, 0.28, 0.64, 0.80], [0.20, 0.96, 0.24, 0.74, 0.84],
        [0.38, 0.98, 0.23, 0.82, 0.84], [0.55, 0.99, 0.23, 0.86, 0.80], [0.72, 0.99, 0.24, 0.88, 0.76],
        [0.86, 0.96, 0.26, 0.86, 0.74], [0.96, 0.90, 0.32, 0.80, 0.80], [1.00, 0.78, 0.40, 0.70, 0.84]
      ],
      cabin: [
        [0.36, 0.74, 0.70, 0.74, 0.86], [0.43, 0.84, 0.70, 0.96, 0.86], [0.52, 0.84, 0.72, 1.14, 0.78],
        [0.66, 0.84, 0.76, 1.14, 0.72], [0.78, 0.80, 0.78, 1.00, 0.74], [0.90, 0.68, 0.76, 0.86, 0.84]
      ],
      wing: { type: 'swan', w: 1.62, chord: 0.3, y: 0.86, z: 2.12, h: 0.30, endplate: 0.24 },
      gills: true, lightFront: 'quad', lightRear: 'fullbar', headMat: 'headCyan', tailMat: 'tailMagenta',
      exhaust: [[-0.24, 0.36, 0.08], [0, 0.36, 0.095], [0.24, 0.36, 0.08]],
      accent: '#e9d5ff', mirrorT: 0.47, splitterW: 0.86
    },
    /* 4. BLAZE R — orange rally-spec beast: flares, higher ride, twin-deck split wing, roof scoop */
    blaze_r: {
      L: 4.35, W: 2.02, R: 0.39, tireW: 0.34, axleW: 0.89, fz: 0.295, rz: 0.70, Rr: 0.41,
      flares: true,
      body: [
        [0.00, 0.66, 0.40, 0.62, 0.78], [0.06, 0.90, 0.34, 0.76, 0.80], [0.18, 0.99, 0.32, 0.84, 0.84],
        [0.32, 1.01, 0.31, 0.90, 0.84], [0.50, 1.01, 0.31, 0.92, 0.84], [0.68, 1.00, 0.32, 0.94, 0.82],
        [0.84, 0.98, 0.34, 0.92, 0.80], [0.95, 0.92, 0.40, 0.86, 0.82], [1.00, 0.80, 0.46, 0.78, 0.84]
      ],
      cabin: [
        [0.30, 0.78, 0.78, 0.80, 0.86], [0.36, 0.86, 0.78, 1.04, 0.86], [0.46, 0.86, 0.80, 1.22, 0.80],
        [0.64, 0.86, 0.82, 1.22, 0.80], [0.76, 0.84, 0.82, 1.08, 0.84], [0.84, 0.76, 0.82, 0.92, 0.86]
      ],
      wing: { type: 'rally', w: 1.86, chord: 0.34, y: 0.92, z: 2.0, h: 0.32, split: true, endplate: 0.30 },
      scoop: 'both', canards: true, stripes: { ranges: [[0.02, 0.27]], w: 0.30, gap: 0.1, single: true, color: '#111827' },
      exhaust: [[-0.46, 0.44, 0.09], [0.46, 0.44, 0.09]],
      lightFront: 'quad', lightRear: 'dual', accent: '#1f2937', mirrorT: 0.44, grille: true, splitterW: 0.9
    },
    /* 5. NIGHT VIPER — acid green track weapon: long tail, big swan wing, hood scoop, canards */
    night_viper: {
      L: 4.7, W: 2.0, R: 0.355, tireW: 0.33, axleW: 0.9, fz: 0.29, rz: 0.68, Rr: 0.38,
      body: [
        [0.00, 0.52, 0.32, 0.44, 0.74], [0.06, 0.84, 0.25, 0.56, 0.78], [0.18, 0.94, 0.22, 0.66, 0.80],
        [0.34, 0.99, 0.21, 0.76, 0.82], [0.50, 0.99, 0.21, 0.86, 0.78], [0.68, 0.98, 0.22, 0.90, 0.76],
        [0.84, 0.96, 0.24, 0.88, 0.74], [0.95, 0.90, 0.30, 0.80, 0.80], [1.00, 0.76, 0.38, 0.68, 0.84]
      ],
      cabin: [
        [0.31, 0.70, 0.68, 0.72, 0.84], [0.37, 0.80, 0.68, 0.90, 0.84], [0.47, 0.80, 0.70, 1.06, 0.74],
        [0.60, 0.80, 0.74, 1.08, 0.66], [0.70, 0.76, 0.78, 0.96, 0.72], [0.78, 0.66, 0.76, 0.84, 0.82]
      ],
      wing: { type: 'swan', w: 1.92, chord: 0.34, y: 0.86, z: 2.1, h: 0.34, endplate: 0.28, split: true },
      scoop: 'hood', canards: true, blades: true, grille: true,
      stripes: { ranges: [[0.035, 0.30]], w: 0.34, gap: 0.1, single: true, color: '#0b1220' },
      exhaust: [[-0.16, 0.40, 0.085], [0.16, 0.40, 0.085]],
      lightFront: 'strip', lightRear: 'tri', accent: '#a7f3d0', mirrorT: 0.42, splitterW: 0.92
    },
    /* 6. STORM FALCON — blue roadster speedster: short canopy, ducktail, round lamps, side gills */
    storm_falcon: {
      L: 4.5, W: 1.96, R: 0.36, tireW: 0.31, axleW: 0.86, fz: 0.30, rz: 0.70, Rr: 0.37,
      body: [
        [0.00, 0.60, 0.34, 0.54, 0.76], [0.06, 0.88, 0.27, 0.68, 0.80], [0.20, 0.96, 0.24, 0.78, 0.84],
        [0.36, 0.98, 0.23, 0.84, 0.84], [0.52, 0.98, 0.24, 0.86, 0.82], [0.68, 0.98, 0.25, 0.92, 0.78],
        [0.80, 0.96, 0.26, 0.94, 0.74], [0.93, 0.92, 0.30, 0.88, 0.78], [1.00, 0.80, 0.38, 0.76, 0.84]
      ],
      cabin: [
        [0.36, 0.74, 0.74, 0.78, 0.86], [0.42, 0.82, 0.74, 0.94, 0.84], [0.50, 0.80, 0.76, 1.06, 0.72],
        [0.60, 0.78, 0.78, 1.04, 0.68], [0.70, 0.74, 0.82, 0.94, 0.74], [0.76, 0.66, 0.80, 0.86, 0.82]
      ],
      wing: { type: 'duck', w: 1.66, chord: 0.34, y: 0.905, z: 2.02, h: 0.2, paint: true },
      gills: true, scoop: 'hood',
      stripes: { ranges: [[0.04, 0.33], [0.78, 0.97]], w: 0.15, gap: 0.13, color: '#ffffff' },
      exhaust: [[-0.3, 0.36, 0.09], [0.3, 0.36, 0.09]],
      lightFront: 'round', lightRear: 'dual', accent: '#dbeafe', mirrorT: 0.45
    },
    /* 7. INFERNO GT-R — boxy widebody red brute: big grille, four pipes, roof+hood scoops, GT wing */
    inferno_gtr: {
      L: 4.4, W: 2.08, R: 0.37, tireW: 0.35, axleW: 0.93, fz: 0.30, rz: 0.70, Rr: 0.385,
      flares: true,
      body: [
        [0.00, 0.78, 0.36, 0.64, 0.82], [0.05, 0.94, 0.30, 0.76, 0.84], [0.16, 1.02, 0.28, 0.84, 0.86],
        [0.32, 1.04, 0.27, 0.90, 0.86], [0.50, 1.04, 0.27, 0.92, 0.86], [0.68, 1.03, 0.28, 0.94, 0.84],
        [0.84, 1.02, 0.30, 0.94, 0.82], [0.95, 0.96, 0.36, 0.90, 0.84], [1.00, 0.86, 0.42, 0.80, 0.86]
      ],
      cabin: [
        [0.30, 0.84, 0.78, 0.80, 0.88], [0.37, 0.90, 0.78, 1.02, 0.88], [0.47, 0.90, 0.80, 1.20, 0.84],
        [0.65, 0.90, 0.82, 1.22, 0.84], [0.77, 0.88, 0.84, 1.10, 0.86], [0.86, 0.82, 0.84, 0.94, 0.88]
      ],
      wing: { type: 'gt', w: 1.82, chord: 0.36, y: 0.92, z: 2.02, h: 0.34, endplate: 0.32 },
      scoop: 'both', grille: true, gills: true, canards: true,
      stripes: { ranges: [[0.03, 0.14], [0.9, 0.99]], w: 0.4, gap: 0.1, single: true, color: '#111827' },
      exhaust: [[-0.44, 0.36, 0.1], [-0.22, 0.36, 0.1], [0.22, 0.36, 0.1], [0.44, 0.36, 0.1]],
      lightFront: 'quad', lightRear: 'bar', accent: '#fde68a', mirrorT: 0.44, splitterW: 0.9
    },
    /* 8. APEX ONE — yellow track prototype: needle nose, bubble canopy, shark fin, huge split swan wing */
    apex_one: {
      L: 4.55, W: 1.94, R: 0.35, tireW: 0.33, axleW: 0.9, fz: 0.285, rz: 0.69, Rr: 0.385,
      body: [
        [0.00, 0.34, 0.30, 0.42, 0.72], [0.05, 0.60, 0.26, 0.50, 0.76], [0.14, 0.82, 0.23, 0.60, 0.80],
        [0.28, 0.94, 0.22, 0.72, 0.82], [0.44, 0.96, 0.22, 0.84, 0.78], [0.62, 0.96, 0.23, 0.90, 0.74],
        [0.78, 0.95, 0.24, 0.90, 0.72], [0.92, 0.90, 0.28, 0.84, 0.78], [1.00, 0.80, 0.36, 0.72, 0.84]
      ],
      cabin: [
        [0.30, 0.56, 0.68, 0.72, 0.86], [0.38, 0.70, 0.68, 0.90, 0.84], [0.48, 0.70, 0.70, 1.08, 0.70],
        [0.60, 0.68, 0.74, 1.10, 0.60], [0.70, 0.60, 0.80, 0.94, 0.66], [0.78, 0.50, 0.84, 0.90, 0.80]
      ],
      wing: { type: 'swan', w: 1.98, chord: 0.36, y: 0.90, z: 2.12, h: 0.44, split: true, endplate: 0.36, paint: true },
      fin: { len: 0.95, h: 0.42, t: 0.05, z: -0.27, y: 0.84, paint: true },
      scoop: 'roof', canards: true, gills: true,
      exhaust: [[-0.12, 0.6, 0.075], [0.12, 0.6, 0.075]],
      lightFront: 'tri', lightRear: 'tri', accent: '#111827', mirrorT: 0.43, splitterW: 0.95
    },
    /* 9. HYPERION X — pink cab-forward teardrop hypercar: active wing, fin, triple center pipes */
    hyperion_x: {
      L: 4.65, W: 2.04, R: 0.36, tireW: 0.34, axleW: 0.92, fz: 0.295, rz: 0.695, Rr: 0.395,
      body: [
        [0.00, 0.50, 0.32, 0.44, 0.72], [0.06, 0.82, 0.25, 0.58, 0.78], [0.18, 0.94, 0.22, 0.68, 0.80],
        [0.34, 0.99, 0.21, 0.76, 0.82], [0.50, 1.02, 0.21, 0.86, 0.78], [0.68, 1.03, 0.22, 0.92, 0.74],
        [0.84, 1.00, 0.24, 0.90, 0.72], [0.95, 0.94, 0.30, 0.82, 0.78], [1.00, 0.80, 0.40, 0.70, 0.84]
      ],
      cabin: [
        [0.24, 0.64, 0.68, 0.70, 0.86], [0.32, 0.78, 0.68, 0.88, 0.86], [0.43, 0.78, 0.70, 1.06, 0.72],
        [0.58, 0.78, 0.74, 1.10, 0.62], [0.70, 0.72, 0.78, 0.96, 0.70], [0.80, 0.62, 0.78, 0.86, 0.82]
      ],
      wing: { type: 'active', w: 1.86, chord: 0.34, y: 0.88, z: 2.08, h: 0.30, endplate: 0.24 },
      fin: { len: 0.62, h: 0.22, t: 0.045, z: 0.24, y: 0.86, paint: true },
      canards: true, blades: true, lightFront: 'tri', lightRear: 'fullbar',
      exhaust: [[-0.18, 0.42, 0.09], [0, 0.45, 0.1], [0.18, 0.42, 0.09]],
      accent: '#fbcfe8', mirrorT: 0.40, splitterW: 0.94
    },
    /* 10. GHOST RIDER — white stealth machine: aero discs, flat canopy, light bars, low ducktail */
    ghost_rider: {
      L: 4.55, W: 2.0, R: 0.36, tireW: 0.32, axleW: 0.9, fz: 0.295, rz: 0.705, Rr: 0.37,
      aeroDiscs: true,
      body: [
        [0.00, 0.62, 0.34, 0.50, 0.80], [0.05, 0.90, 0.26, 0.60, 0.84], [0.18, 0.99, 0.22, 0.68, 0.86],
        [0.34, 1.02, 0.21, 0.78, 0.84], [0.52, 1.02, 0.22, 0.84, 0.80], [0.70, 1.01, 0.23, 0.88, 0.76],
        [0.86, 0.98, 0.25, 0.88, 0.74], [0.96, 0.92, 0.30, 0.82, 0.80], [1.00, 0.82, 0.38, 0.72, 0.84]
      ],
      cabin: [
        [0.30, 0.76, 0.74, 0.74, 0.86], [0.37, 0.86, 0.74, 0.90, 0.86], [0.47, 0.86, 0.76, 1.06, 0.76],
        [0.64, 0.86, 0.80, 1.08, 0.74], [0.76, 0.84, 0.80, 0.98, 0.80], [0.85, 0.74, 0.78, 0.88, 0.86]
      ],
      wing: { type: 'duck', w: 1.8, chord: 0.3, y: 0.9, z: 2.08, h: 0.16 },
      scoop: 'hood', gills: true, blades: true, grille: true,
      stripes: { ranges: [[0.04, 0.32], [0.80, 0.97]], w: 0.30, gap: 0.1, single: true, color: '#0b1220' },
      exhaust: [[-0.3, 0.36, 0.085], [0.3, 0.36, 0.085]],
      lightFront: 'fullbar', lightRear: 'fullbar', headMat: 'headCyan',
      accent: '#111827', mirrorT: 0.44, splitterW: 0.92
    },
    /* 11. TITAN V12 — amber/gold muscle GT: huge long hood, upright cabin, roof+hood scoop, high quad pipes */
    titan_v12: {
      L: 4.85, W: 2.1, R: 0.39, tireW: 0.36, axleW: 0.92, fz: 0.295, rz: 0.70, Rr: 0.40,
      flares: true,
      body: [
        [0.00, 0.80, 0.38, 0.68, 0.84], [0.05, 0.98, 0.32, 0.80, 0.86], [0.18, 1.04, 0.30, 0.88, 0.88],
        [0.34, 1.05, 0.29, 0.92, 0.88], [0.50, 1.05, 0.29, 0.94, 0.86], [0.68, 1.04, 0.30, 0.96, 0.84],
        [0.84, 1.03, 0.32, 0.96, 0.82], [0.95, 0.98, 0.38, 0.90, 0.84], [1.00, 0.88, 0.44, 0.80, 0.86]
      ],
      cabin: [
        [0.36, 0.86, 0.82, 0.84, 0.88], [0.43, 0.94, 0.82, 1.06, 0.88], [0.53, 0.94, 0.84, 1.24, 0.84],
        [0.68, 0.94, 0.86, 1.26, 0.82], [0.79, 0.90, 0.88, 1.12, 0.86], [0.87, 0.82, 0.88, 0.98, 0.88]
      ],
      wing: { type: 'gt', w: 1.92, chord: 0.4, y: 0.94, z: 2.2, h: 0.34, endplate: 0.32 },
      scoop: 'both', grille: true, gills: true, canards: true,
      stripes: { ranges: [[0.03, 0.30], [0.82, 0.98]], w: 0.36, gap: 0.1, single: true, color: '#111827' },
      exhaust: [[-0.56, 0.58, 0.095], [-0.38, 0.58, 0.095], [0.38, 0.58, 0.095], [0.56, 0.58, 0.095]],
      lightFront: 'round', lightRear: 'fullbar', accent: '#fef3c7', mirrorT: 0.45, splitterW: 0.9
    },
    /* 12. LEGEND ONE — golden flagship hypercar: swan wing + fin, aero discs, roof scoop, tri center pipes */
    legend_one: {
      L: 4.8, W: 2.12, R: 0.37, tireW: 0.36, axleW: 0.94, fz: 0.29, rz: 0.69, Rr: 0.40,
      aeroDiscs: true,
      body: [
        [0.00, 0.48, 0.32, 0.44, 0.70], [0.05, 0.84, 0.24, 0.56, 0.78], [0.16, 0.99, 0.21, 0.66, 0.80],
        [0.32, 1.04, 0.20, 0.76, 0.82], [0.48, 1.06, 0.20, 0.88, 0.78], [0.66, 1.06, 0.21, 0.94, 0.74],
        [0.82, 1.04, 0.23, 0.92, 0.72], [0.94, 0.98, 0.28, 0.84, 0.78], [1.00, 0.84, 0.38, 0.74, 0.84]
      ],
      cabin: [
        [0.22, 0.62, 0.66, 0.68, 0.86], [0.30, 0.78, 0.66, 0.86, 0.86], [0.40, 0.78, 0.68, 1.04, 0.72],
        [0.56, 0.78, 0.72, 1.10, 0.62], [0.68, 0.74, 0.78, 0.98, 0.68], [0.80, 0.62, 0.78, 0.86, 0.82]
      ],
      wing: { type: 'swan', w: 2.05, chord: 0.38, y: 0.90, z: 2.16, h: 0.40, endplate: 0.36, split: true },
      fin: { len: 0.8, h: 0.3, t: 0.05, z: 0.34, y: 0.86, paint: true },
      scoop: 'roof', canards: true, blades: true, gills: true,
      exhaust: [[-0.22, 0.44, 0.095], [0, 0.48, 0.105], [0.22, 0.44, 0.095]],
      lightFront: 'tri', lightRear: 'fullbar', accent: '#1f2937', mirrorT: 0.40, splitterW: 0.95
    }
  };

  /* ======================= 4 SUPERBIKES — unique fairings =================== */
  const BIKES = {
    /* FALCON RIDER 600 — sport-tourer, single right pipe, tall screen, comfort tail */
    falcon_600: {
      L: 2.1, R: 0.33, Rr: 0.34, tireW: 0.17, fz: 0.33, rz: 0.31, track: 0.12,
      fairing: [
        [0.00, 0.10, 0.62, 0.72, 0.60], [0.07, 0.20, 0.50, 0.84, 0.60], [0.20, 0.24, 0.45, 0.94, 0.66],
        [0.34, 0.23, 0.42, 0.90, 0.70], [0.50, 0.20, 0.42, 0.82, 0.72], [0.64, 0.17, 0.50, 0.86, 0.68],
        [0.80, 0.14, 0.60, 0.90, 0.62], [0.93, 0.10, 0.68, 0.92, 0.60], [1.00, 0.05, 0.76, 0.88, 0.60]
      ],
      screen: [
        [0.16, 0.17, 0.86, 0.90, 0.80], [0.22, 0.20, 0.88, 1.06, 0.62], [0.29, 0.20, 0.88, 1.14, 0.50], [0.32, 0.20, 0.86, 1.02, 0.60]
      ],
      exhaust: 'right', accent: '#fff7ed', headMat: 'head'
    },
    /* VIPER R1 — cyan supersport: shark nose, winglets, dual under-tail pipes */
    viper_r1: {
      L: 2.12, R: 0.335, Rr: 0.345, tireW: 0.175, fz: 0.33, rz: 0.30, track: 0.115,
      fairing: [
        [0.00, 0.08, 0.66, 0.74, 0.55], [0.06, 0.20, 0.50, 0.86, 0.58], [0.18, 0.25, 0.44, 1.00, 0.64],
        [0.32, 0.24, 0.42, 0.96, 0.68], [0.48, 0.20, 0.42, 0.84, 0.70], [0.62, 0.17, 0.50, 0.88, 0.66],
        [0.78, 0.15, 0.60, 0.95, 0.60], [0.92, 0.11, 0.70, 1.00, 0.58], [1.00, 0.05, 0.80, 0.96, 0.58]
      ],
      screen: [
        [0.14, 0.18, 0.90, 0.94, 0.80], [0.20, 0.21, 0.92, 1.10, 0.62], [0.28, 0.21, 0.90, 1.20, 0.50], [0.32, 0.20, 0.88, 1.06, 0.60]
      ],
      exhaust: 'dual', winglets: true, accent: '#e0f7ff', headMat: 'headCyan'
    },
    /* GHOST 1000RR — streetfighter-style red: stubby nose, high tail, underbelly pipe, big winglets */
    ghost_1000rr: {
      L: 2.05, R: 0.34, Rr: 0.35, tireW: 0.18, fz: 0.335, rz: 0.305, track: 0.12,
      fairing: [
        [0.00, 0.13, 0.56, 0.70, 0.62], [0.06, 0.23, 0.46, 0.86, 0.66], [0.18, 0.26, 0.42, 0.98, 0.70],
        [0.33, 0.25, 0.40, 0.94, 0.72], [0.50, 0.21, 0.40, 0.82, 0.74], [0.64, 0.18, 0.48, 0.88, 0.68],
        [0.80, 0.16, 0.60, 0.94, 0.64], [0.93, 0.12, 0.70, 1.02, 0.60], [1.00, 0.06, 0.80, 0.98, 0.60]
      ],
      screen: [
        [0.15, 0.19, 0.88, 0.96, 0.80], [0.21, 0.22, 0.90, 1.10, 0.64], [0.28, 0.22, 0.90, 1.16, 0.54], [0.33, 0.21, 0.88, 1.04, 0.62]
      ],
      exhaust: 'under', winglets: true, accent: '#fee2e2', headMat: 'headWarm'
    },
    /* HYPER STORM 1300 — purple hyperbike: huge fairing, glowing side blades, high tail cannon */
    hyper_1300: {
      L: 2.2, R: 0.34, Rr: 0.35, tireW: 0.185, fz: 0.33, rz: 0.30, track: 0.12,
      fairing: [
        [0.00, 0.07, 0.68, 0.74, 0.50], [0.06, 0.22, 0.48, 0.88, 0.56], [0.20, 0.28, 0.42, 1.02, 0.62],
        [0.34, 0.28, 0.40, 0.98, 0.68], [0.50, 0.23, 0.40, 0.86, 0.70], [0.64, 0.19, 0.48, 0.90, 0.66],
        [0.80, 0.16, 0.60, 1.00, 0.60], [0.93, 0.11, 0.70, 1.06, 0.56], [1.00, 0.05, 0.82, 1.02, 0.56]
      ],
      screen: [
        [0.15, 0.20, 0.92, 0.98, 0.80], [0.22, 0.24, 0.94, 1.14, 0.60], [0.30, 0.24, 0.92, 1.24, 0.48], [0.34, 0.22, 0.90, 1.08, 0.58]
      ],
      exhaust: 'high', winglets: true, sideGlow: true, accent: '#f5d0fe', headMat: 'headCyan'
    }
  };

  /* ------------------------------- API ------------------------------------- */
  function applyLook(root, o) {
    const ud = root.userData || {};
    if (o.paint) for (const m of ud.paintMats || []) m.color.set(o.paint);
    if (o.neon) for (const m of ud.neonMats || []) m.color.set(o.neon);
    for (const m of ud.rimMats || []) applyRim(m, o.rimIdx || 0, o.neon);
    const ex = o.exhaustIdx || 0;
    const flameLen = 1 + ex * 0.55;
    for (const f of ud.flames || []) {
      f.material.color.set(ex === 2 ? '#ffb347' : (o.neon || '#35e6ff'));
      f.scale.set(1 + ex * 0.15, flameLen, 1 + ex * 0.15);
    }
    // spoiler presets: 0 = stock, 1 = swan-neck (tall), 2 = aero blade (low)
    const sp = o.spoilerIdx || 0;
    if (ud.wingGroup) {
      ud.wingGroup.visible = true;
      if (sp === 1) { ud.wingGroup.scale.set(1, 1.22, 1); ud.wingGroup.position.y = 0.05; }
      else if (sp === 2) { ud.wingGroup.scale.set(0.9, 0.62, 1); ud.wingGroup.position.y = -0.02; }
      else { ud.wingGroup.scale.set(1, 1, 1); ud.wingGroup.position.y = 0; }
    }
    if (ud.accentMat && o.accent) ud.accentMat.color.set(o.accent);
  }
  function create(veh, opts) {
    if (!veh) return null;
    opts = opts || {};
    const isBike = veh.type === 'BIKE';
    if (!isBike && window.GLBCar && window.GLBCar.ready()) {
      return window.GLBCar.create(veh, opts);
    }
    const cfg = isBike ? (BIKES[veh.id] || BIKES.falcon_600) : (CARS[veh.id] || CARS.falcon_gt);
    const o = {
      paint: opts.paint || veh.color || '#ff1e38',
      neon: opts.neon || '#00f0ff',
      rimIdx: opts.rimIdx || 0,
      spoilerIdx: opts.spoilerIdx || 0,
      exhaustIdx: opts.exhaustIdx || 0
    };
    const root = isBike ? buildBike(cfg, o) : buildCar(cfg, o);
    const ud = root.userData;
    ud.kind = isBike ? 'bike' : 'car';
    ud.vehId = veh.id;
    ud.length = cfg.L || 2.15;
    ud.width = cfg.W || 0.9;
    ud.wheelRadius = cfg.R || (isBike ? 0.33 : 0.35);
    ud.frontAxleZ = -ud.length * (cfg.fz != null ? cfg.fz : (isBike ? 0.33 : 0.3));
    ud.rearAxleZ = ud.length * (cfg.rz != null ? cfg.rz : (isBike ? 0.305 : 0.3));
    if (opts.police) {
      root.userData.police = null;
      addPoliceBar(root, cfg, ud.length);
      ud.policeBar = root.userData.police;
    }
    applyLook(root, o);
    return root;
  }
  function setLook(root, o) {
    if (!root) return;
    if (root.userData && root.userData.kind === 'glb-car' && window.GLBCar) window.GLBCar.applyLook(root, o || {});
    else applyLook(root, o || {});
  }
  function load(url, dracoPath) {
    return window.GLBCar ? window.GLBCar.load(url, dracoPath) : Promise.resolve(false);
  }
  function ready() { return !!(window.GLBCar && window.GLBCar.ready()); }
  function onReady(cb) { if (window.GLBCar) window.GLBCar.onReady(cb); else if (cb) cb(); }
  function disposeGroup(root) {
    if (!root) return;
    root.traverse(obj => {
      if (obj.geometry && obj.geometry.userData && obj.geometry.userData.unique) obj.geometry.dispose();
      const ms = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
      for (const m of ms) if (m && m.userData && m.userData.unique) m.dispose();
    });
  }
  window.CarFactory = { create, setLook, load, ready, onReady, disposeGroup, mats, specs: function () { return { cars: Object.keys(CARS), bikes: Object.keys(BIKES) }; } };
})();
