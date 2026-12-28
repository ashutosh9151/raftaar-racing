/* ============================================================================
   RAFTAAR 3D — Closed-loop spline circuits
   Per-track Catmull-Rom racing loops sampled uniformly, with curvature, racing
   line, corner speed profile, ribbon road, kerbs, start gantry, sponsor boards,
   grandstands + thousands of instanced fans, trees and fence posts.
   Classic script (no modules). Requires global THREE + RT_Textures.
   ============================================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) return;

  const N = 1024;                    // samples around the lap
  const ROAD_HALF = 6.65;            // asphalt half-width in metres (x = 0.95)
  const X_TO_M = 7.0;                // race.x (normalised) -> metres
  const KERB_W = 0.9;
  const FENCE_OFF = ROAD_HALF + 1.95;

  const TRACK_DEFS = {
    mumbai: {
      length: 2480,
      pts: [[-80, -50], [-30, -86], [40, -82], [86, -46], [60, -6], [88, 34], [50, 78], [-10, 86], [-64, 62], [-88, 10], [-58, -24]]
    },
    delhi: {
      length: 2420,
      pts: [[-86, -56], [-20, -82], [56, -76], [88, -36], [55, -6], [70, 30], [88, 66], [25, 86], [-30, 68], [0, 25], [-45, 5], [-85, 25], [-92, -15]]
    },
    ladakh: {
      length: 2680,
      pts: [[-90, -20], [-60, -72], [-15, -40], [20, -82], [70, -60], [90, -10], [65, 25], [92, 62], [45, 88], [5, 55], [-30, 85], [-75, 65], [-92, 20]]
    },
    jaipur: {
      length: 2520,
      pts: [[-88, -25], [-50, -74], [0, -50], [45, -82], [88, -50], [82, 0], [92, 46], [55, 80], [10, 62], [-15, 88], [-60, 75], [-90, 35], [-70, 5]]
    },
    tokyo: {
      length: 2320,
      pts: [[-80, -45], [-35, -80], [15, -45], [55, -78], [90, -40], [72, 0], [20, 12], [10, 48], [50, 82], [-5, 88], [-35, 52], [-75, 72], [-92, 25], [-60, -5]]
    },
    dubai: {
      length: 2960,
      pts: [[-95, -25], [-55, -62], [20, -65], [85, -42], [95, 0], [60, 25], [15, 22], [35, 55], [88, 62], [75, 88], [5, 82], [-55, 70], [-92, 35]]
    }
  };

  const THEMES = {
    mumbai: { ground: 'grass', treeCount: 720, leaf: [0x2f5d34, 0x3f7a3d, 0x254b2c, 0x4c8a44], concrete: 0x9aa2ad, roof: 0x2e3442, cloud: 1.0, fanDensity: 1.0 },
    delhi: { ground: 'urban', treeCount: 420, leaf: [0x2f6b43, 0x3c7c4f, 0x27553a], concrete: 0xa39d95, roof: 0x3a2f3f, cloud: 0.9, fanDensity: 1.1 },
    ladakh: { ground: 'snow', treeCount: 300, leaf: [0x3c5a46, 0x4a6b50, 0x30503e], concrete: 0xb0b6c0, roof: 0x394150, cloud: 0.85, fanDensity: 0.75 },
    jaipur: { ground: 'sand', treeCount: 340, leaf: [0x4f6b35, 0x63803f, 0x445c2e], concrete: 0xc7a889, roof: 0x5a3d3a, cloud: 0.8, fanDensity: 1.0 },
    tokyo: { ground: 'urban', treeCount: 480, leaf: [0x265a4c, 0x2f705c, 0x1f4b42], concrete: 0x8f98a8, roof: 0x2a2f45, cloud: 0.95, fanDensity: 1.2 },
    dubai: { ground: 'sand', treeCount: 280, leaf: [0x4a6b3c, 0x5c7f45, 0x3f5d34], concrete: 0xcbb598, roof: 0x4a3f3a, cloud: 0.7, fanDensity: 1.15 }
  };

  const _infoCache = {};
  const _matCache = {};

  function smoothArray(arr, radius, passes) {
    const n = arr.length;
    let src = arr;
    for (let p = 0; p < passes; p++) {
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        let s = 0;
        for (let k = -radius; k <= radius; k++) s += src[(i + k + n) % n];
        out[i] = s / (radius * 2 + 1);
      }
      src = out;
    }
    return src;
  }

  function getInfo(trackId) {
    if (_infoCache[trackId]) return _infoCache[trackId];
    const def = TRACK_DEFS[trackId] || TRACK_DEFS.mumbai;
    let pts3 = def.pts.map(p => new T.Vector3(p[0], 0, p[1]));
    let curve = new T.CatmullRomCurve3(pts3, true, 'centripetal', 0.5);
    const rawLen = curve.getLength() || 1;
    const sc = def.length / rawLen;
    pts3 = pts3.map(p => p.clone().multiplyScalar(sc));
    curve = new T.CatmullRomCurve3(pts3, true, 'centripetal', 0.5);
    const length = curve.getLength();
    const ds = length / N;
    const spaced = curve.getSpacedPoints(N);
    const pos = new Array(N), tan = new Array(N), side = new Array(N);
    for (let i = 0; i < N; i++) {
      pos[i] = spaced[i].clone();
      pos[i].y = 0;
    }
    for (let i = 0; i < N; i++) {
      const a = pos[(i - 1 + N) % N], b = pos[(i + 1) % N];
      const t = new T.Vector3().subVectors(b, a);
      t.y = 0;
      t.normalize();
      tan[i] = t;
      side[i] = new T.Vector3(-t.z, 0, t.x);
    }
    // signed curvature (+ = right-hand corner)
    let curv = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = tan[(i - 1 + N) % N], b = tan[(i + 1) % N];
      const dx = b.x - a.x, dz = b.z - a.z;
      curv[i] = (dx * side[i].x + dz * side[i].z) / (2 * ds);
    }
    curv = smoothArray(curv, 4, 2);

    // Racing line in normalised lateral units (apices on the inside of corners)
    let lineRaw = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      lineRaw[i] = Math.max(-1, Math.min(1, curv[i] / 0.042)) * 0.62;
    }
    let line = smoothArray(lineRaw, 10, 2);
    line = smoothArray(line, 20, 1);
    for (let i = 0; i < N; i++) line[i] = Math.max(-0.62, Math.min(0.62, line[i] * 1.55));

    // Per-sample corner speed limit (game speed units, 1 unit ≈ 0.42 m/s)
    const cornerSpeed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      let ka = 0;
      for (let k = -6; k <= 6; k++) {
        const v = Math.abs(curv[(i + k + N) % N]);
        if (v > ka) ka = v;
      }
      cornerSpeed[i] = Math.max(132, Math.min(332, 332 - 2600 * ka));
    }

    // Minimap polyline normalised to 0..100 preserving aspect
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < N; i++) {
      minX = Math.min(minX, pos[i].x); maxX = Math.max(maxX, pos[i].x);
      minZ = Math.min(minZ, pos[i].z); maxZ = Math.max(maxZ, pos[i].z);
    }
    const range = Math.max(maxX - minX, maxZ - minZ) || 1;
    const ox = 50 - (minX + maxX) * 0.5 / range * 80;
    const oz = 50 - (minZ + maxZ) * 0.5 / range * 80;
    const minimap = [];
    const MSTEP = 16;
    for (let i = 0; i < N; i += MSTEP) {
      minimap.push([
        ox + (pos[i].x / range) * 80,
        oz + (pos[i].z / range) * 80
      ]);
    }

    const info = {
      id: trackId, length, ds, N, pos, tan, side, curv, line, cornerSpeed, minimap,
      theme: THEMES[trackId] || THEMES.mumbai
    };
    _infoCache[trackId] = info;
    return info;
  }

  // Interpolated sample along the loop at distance s (metres, any sign)
  function sampleInto(info, s, out) {
    const u = (((s / info.length) % 1) + 1) % 1 * info.N;
    const i0 = Math.floor(u) % info.N;
    const i1 = (i0 + 1) % info.N;
    const f = u - Math.floor(u);
    const p0 = info.pos[i0], p1 = info.pos[i1];
    out.x = p0.x + (p1.x - p0.x) * f;
    out.z = p0.z + (p1.z - p0.z) * f;
    const t0 = info.tan[i0], t1 = info.tan[i1];
    let tx = t0.x + (t1.x - t0.x) * f, tz = t0.z + (t1.z - t0.z) * f;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl; tz /= tl;
    out.tx = tx; out.tz = tz;
    out.sx = -tz; out.sz = tx;
    out.k = info.curv[i0] + (info.curv[i1] - info.curv[i0]) * f;
    out.i0 = i0; out.i1 = i1; out.f = f;
    return out;
  }

  function curveAt(trackId, t) {
    const info = getInfo(trackId);
    const u = (((t % 1) + 1) % 1) * info.N;
    const i0 = Math.floor(u) % info.N, i1 = (i0 + 1) % info.N, f = u - Math.floor(u);
    return info.curv[i0] + (info.curv[i1] - info.curv[i0]) * f;
  }
  function lineAt(trackId, t) {
    const info = getInfo(trackId);
    const u = (((t % 1) + 1) % 1) * info.N;
    const i0 = Math.floor(u) % info.N, i1 = (i0 + 1) % info.N, f = u - Math.floor(u);
    return info.line[i0] + (info.line[i1] - info.line[i0]) * f;
  }
  function getLength(trackId) { return getInfo(trackId).length; }

  // ---------------- Geometry helpers ----------------
  function mergeGeoms(geoms) {
    const pos = [], norm = [], uv = [];
    for (const g of geoms) {
      const src = g.index ? g.toNonIndexed() : g;
      const p = src.getAttribute('position'), n = src.getAttribute('normal'), u = src.getAttribute('uv');
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i));
        if (n) norm.push(n.getX(i), n.getY(i), n.getZ(i)); else norm.push(0, 1, 0);
        if (u) uv.push(u.getX(i), u.getY(i)); else uv.push(0, 0);
      }
      if (src !== g) src.dispose();
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
    out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    out.computeBoundingSphere();
    return out;
  }
  function mat4FromBasis(x, y, z, pos) {
    const m = new T.Matrix4();
    m.makeBasis(x, y, z);
    m.setPosition(pos);
    return m;
  }
  function rotatedBox(w, h, d, localPos, localRot, transform) {
    const g = new T.BoxGeometry(w, h, d);
    const m = new T.Matrix4().compose(
      localPos,
      new T.Quaternion().setFromEuler(localRot || new T.Euler()),
      new T.Vector3(1, 1, 1)
    );
    g.applyMatrix4(m);
    if (transform) g.applyMatrix4(transform);
    g.computeVertexNormals();
    return g;
  }

  function ribbonGeometry(info, leftOff, rightOff, y, vScale, uAcross) {
    const SEG = 512, STEP = info.N / SEG;
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= SEG; j++) {
      const i = (j * STEP) % info.N;
      const p = info.pos[i], s = info.side[i];
      const v = (j * STEP * info.ds) / vScale;
      pos.push(p.x + s.x * leftOff, y, p.z + s.z * leftOff);
      pos.push(p.x + s.x * rightOff, y, p.z + s.z * rightOff);
      uv.push(uAcross ? 0 : 0, v);
      uv.push(uAcross ? 1 : 1, v);
    }
    for (let j = 0; j < SEG; j++) {
      const a = j * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  function getMat(key, make) {
    if (!_matCache[key]) _matCache[key] = make();
    return _matCache[key];
  }

  // ---------------- Build full static track ----------------
  function build(trackId) {
    const info = getInfo(trackId);
    const theme = info.theme;
    const TX = window.RT_Textures;
    const group = new T.Group();
    const dummy = new T.Object3D();
    const up = new T.Vector3(0, 1, 0);

    /* ---- Road surface with asphalt canvas texture ---- */
    const roadTex = TX.asphalt();
    roadTex.wrapS = T.ClampToEdgeWrapping;
    roadTex.wrapT = T.RepeatWrapping;
    const roadMat = getMat('road', () => new T.MeshStandardMaterial({
      map: roadTex, roughness: 0.92, metalness: 0.04, color: 0xffffff
    }));
    const road = new T.Mesh(ribbonGeometry(info, -ROAD_HALF, ROAD_HALF, 0.02, 12, true), roadMat);
    road.receiveShadow = true;
    group.add(road);

    /* ---- Red / white kerbs on both sides ---- */
    const kerbTex = TX.kerb();
    const kerbMat = getMat('kerb', () => new T.MeshStandardMaterial({ map: kerbTex, roughness: 0.8, metalness: 0.02 }));
    const kerbL = new T.Mesh(ribbonGeometry(info, -(ROAD_HALF + KERB_W), -ROAD_HALF, 0.035, 2.4, true), kerbMat);
    const kerbR = new T.Mesh(ribbonGeometry(info, ROAD_HALF, ROAD_HALF + KERB_W, 0.035, 2.4, true), kerbMat);
    kerbL.receiveShadow = true; kerbR.receiveShadow = true;
    group.add(kerbL, kerbR);

    /* ---- Terrain ground ---- */
    const groundMat = new T.MeshLambertMaterial({ map: TX.ground(theme.ground), color: 0xffffff });
    const ground = new T.Mesh(new T.CircleGeometry(760, 48), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.07;
    ground.receiveShadow = true;
    group.add(ground);

    /* ---- Start / finish checker line + gantry ---- */
    const i0 = 0;
    const p0 = info.pos[i0], t0 = info.tan[i0], s0 = info.side[i0];
    const startPos = p0.clone();
    const startBasis = mat4FromBasis(s0.clone().negate(), up.clone(), t0.clone(), startPos.clone());
    const checkerGeo = new T.PlaneGeometry(ROAD_HALF * 2, 1.5);
    checkerGeo.rotateX(-Math.PI / 2);
    const checker = new T.Mesh(checkerGeo, new T.MeshStandardMaterial({
      map: TX.checker(), roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    }));
    checker.applyMatrix4(startBasis);
    checker.position.y = 0.045;
    group.add(checker);

    const gantry = new T.Group();
    gantry.position.copy(startPos);
    gantry.quaternion.setFromRotationMatrix(startBasis);
    const postMat = getMat('gantryPost', () => new T.MeshStandardMaterial({ color: 0x1f2530, metalness: 0.7, roughness: 0.35 }));
    for (const sx of [-1, 1]) {
      const post = new T.Mesh(new T.BoxGeometry(0.5, 7.0, 0.5), postMat);
      post.position.set(sx * (ROAD_HALF + 1.0), 3.5, 0);
      post.castShadow = true;
      gantry.add(post);
    }
    const bannerMat = getMat('banner', () => new T.MeshBasicMaterial({ map: TX.startBanner() }));
    const bannerBox = new T.Mesh(new T.BoxGeometry((ROAD_HALF + 1.0) * 2 + 1.0, 1.35, 0.42),
      [postMat, postMat, postMat, postMat, bannerMat, bannerMat]);
    bannerBox.position.set(0, 6.35, 0);
    gantry.add(bannerBox);
    // hanging lights
    const lampMat = getMat('gantryLamp', () => new T.MeshBasicMaterial({ color: 0xfff0c8 }));
    for (const sx of [-1, 0, 1]) {
      const lamp = new T.Mesh(new T.BoxGeometry(0.9, 0.16, 0.3), lampMat);
      lamp.position.set(sx * 3.4, 5.55, 0);
      gantry.add(lamp);
    }
    group.add(gantry);

    /* ---- Grandstands ---- */
    const standSamples = [30, 160, 300, 445, 590, 730, 870, 995];
    const stands = [];
    const terraceGeoms = [], roofGeoms = [];
    const fanMats = [], fanColors = [], fanPhases = [];
    const fanPalette = ['#f43f5e', '#f59e0b', '#f8fafc', '#3b82f6', '#22c55e', '#eab308', '#ec4899', '#14b8a6', '#fb923c', '#a855f7'];
    const rand = (TX && TX.rng) ? TX.rng((TX.hashStr(trackId) ^ 0x9e3779b9) >>> 0) : Math.random;
    const standRng = (TX && TX.rng) ? TX.rng((TX.hashStr(trackId) + 77) >>> 0) : Math.random;

    standSamples.forEach((si, idx) => {
      si = si % info.N;
      const p = info.pos[si], t = info.tan[si], s = info.side[si];
      const kHere = info.curv[si];
      let dirSign = kHere > 0.004 ? -1 : (kHere < -0.004 ? 1 : (idx % 2 === 0 ? 1 : -1));
      const away = s.clone().multiplyScalar(dirSign);
      const xAxis = t.clone().multiplyScalar(dirSign);
      const zAxis = away.clone();
      const center = p.clone().addScaledVector(away, ROAD_HALF + 8.9);
      const basis = mat4FromBasis(xAxis, up.clone(), zAxis, center);
      stands.push({ center, radius: 14 });
      // terraces: 4 stepped rows, nearest row lowest
      for (let r = 0; r < 4; r++) {
        const h = 0.62 * (r + 1);
        const zLocal = -3.4 + r * 2.16;
        terraceGeoms.push(rotatedBox(17.2, h, 2.3, new T.Vector3(0, h / 2, zLocal), null, basis));
        // fans on this row
        const fanDepth = 2;
        for (let c = 0; c < 40; c++) {
          for (let dd = 0; dd < fanDepth; dd++) {
            if (rand() > 0.80 * (theme.fanDensity || 1)) continue;
            const lx = -8.25 + c * 0.423 + (standRng() - 0.5) * 0.2;
            const lz = zLocal + (dd === 0 ? -0.5 : 0.45) + (standRng() - 0.5) * 0.3;
            const wp = new T.Vector3(lx, h, lz).applyMatrix4(basis);
            // matrix: rotation = stand basis, position = wp
            const m = new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromRotationMatrix(basis));
            m.setPosition(wp);
            fanMats.push(m);
            fanColors.push(new T.Color(fanPalette[Math.floor(rand() * fanPalette.length)]));
            fanPhases.push(rand() * Math.PI * 2);
          }
        }
      }
      // back wall + roof
      roofGeoms.push(rotatedBox(17.6, 6.8, 0.45, new T.Vector3(0, 3.4, 4.55), null, basis));
      roofGeoms.push(rotatedBox(18.8, 0.32, 10.4, new T.Vector3(0, 7.1, 0.35), new T.Euler(-0.09, 0, 0), basis));
      // side walls
      for (const sx of [-1, 1]) {
        roofGeoms.push(rotatedBox(0.4, 6.4, 8.8, new T.Vector3(sx * 8.5, 3.2, 0.3), null, basis));
      }
    });

    const concreteMat = getMat('concrete_' + trackId, () => new T.MeshLambertMaterial({ color: theme.concrete || 0x9aa2ad }));
    const roofMat = getMat('roof_' + trackId, () => new T.MeshLambertMaterial({ color: theme.roof || 0x2e3442 }));
    const terraces = new T.Mesh(mergeGeoms(terraceGeoms), concreteMat);
    terraces.receiveShadow = true; terraces.castShadow = false;
    const roofs = new T.Mesh(mergeGeoms(roofGeoms), roofMat);
    roofs.castShadow = true;
    group.add(terraces, roofs);
    terraceGeoms.forEach(g => g.dispose());
    roofGeoms.forEach(g => g.dispose());

    /* ---- Instanced fans (thousands, animated with a vertex shader) ---- */
    const fansUniform = { value: 0 };
    const fanGeo = new T.BoxGeometry(0.44, 0.8, 0.32);
    fanGeo.translate(0, 0.4, 0);
    fanGeo.setAttribute('aPhase', new T.InstancedBufferAttribute(new Float32Array(fanPhases), 1));
    const fanMat = new T.MeshLambertMaterial({ color: 0xffffff });
    fanMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = fansUniform;
      shader.vertexShader = 'uniform float uTime;\nattribute float aPhase;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n' +
        '  transformed.y += (sin(uTime * 3.6 + aPhase * 5.0) * 0.5 + 0.5) * 0.16 * step(0.35, sin(aPhase * 3.7 + 1.3));\n' +
        '  transformed.x += sin(uTime * 1.9 + aPhase * 2.3) * 0.035;'
      );
    };
    const fanMesh = new T.InstancedMesh(fanGeo, fanMat, fanMats.length);
    for (let i = 0; i < fanMats.length; i++) {
      fanMesh.setMatrixAt(i, fanMats[i]);
      fanMesh.setColorAt(i, fanColors[i]);
    }
    fanMesh.instanceMatrix.needsUpdate = true;
    if (fanMesh.instanceColor) fanMesh.instanceColor.needsUpdate = true;
    fanMesh.frustumCulled = false;
    fanMesh.castShadow = false; fanMesh.receiveShadow = false;
    group.add(fanMesh);

    /* ---- Instanced sponsor boards (single merged mesh, atlas texture) ---- */
    const atlas = TX.sponsorAtlas();
    const rows = atlas.rows;
    const bPos = [], bUv = [], bIdx = [], bNorm = [];
    const boardStep = 24;
    let boardCount = 0;
    for (let si = 0; si < info.N; si += boardStep) {
      if (si < 8 || si > info.N - 8) continue;
      // skip boards right in front of grandstands
      if (standSamples.some(v => Math.abs(((si - v + info.N + info.N / 2) % info.N) - info.N / 2) < 10)) continue;
      for (const dir of [-1, 1]) {
        const p = info.pos[si], t = info.tan[si], s = info.side[si];
        const c = p.clone().addScaledVector(s, dir * (ROAD_HALF + 1.35));
        const hw = 3.1;
        const cell = boardCount % rows;
        const vTop = 1 - cell / rows, vBot = 1 - (cell + 1) / rows;
        const base = bPos.length / 3;
        const y0 = 0.08, y1 = 1.5;
        // Winding + u direction chosen so boards read left-to-right from the road on
        // BOTH sides of the circuit (front face normal points toward the track).
        const ud = dir > 0 ? 1 : -1;
        const ax = c.x + t.x * hw * ud, az = c.z + t.z * hw * ud;   // u = 0
        const bx = c.x - t.x * hw * ud, bz = c.z - t.z * hw * ud;   // u = 1
        const corners = [
          [ax, y0, az, 0, vBot],
          [bx, y0, bz, 1, vBot],
          [bx, y1, bz, 1, vTop],
          [ax, y1, az, 0, vTop]
        ];
        for (const q of corners) { bPos.push(q[0], q[1], q[2]); bUv.push(q[3], q[4]); bNorm.push(-s.x * dir, 0, -s.z * dir); }
        bIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        boardCount++;
      }
    }
    const boardGeo = new T.BufferGeometry();
    boardGeo.setAttribute('position', new T.Float32BufferAttribute(bPos, 3));
    boardGeo.setAttribute('uv', new T.Float32BufferAttribute(bUv, 2));
    boardGeo.setAttribute('normal', new T.Float32BufferAttribute(bNorm, 3));
    boardGeo.setIndex(bIdx);
    boardGeo.computeBoundingSphere();
    const boardMat = new T.MeshLambertMaterial({ map: atlas.texture, side: T.DoubleSide });
    const boards = new T.Mesh(boardGeo, boardMat);
    group.add(boards);

    /* ---- Instanced fence posts + rails ---- */
    const fenceMat = getMat('fence', () => new T.MeshLambertMaterial({ color: 0xaeb7c4 }));
    const postStep = 2;
    const postCount = (info.N / postStep) * 2;
    const postGeo = new T.BoxGeometry(0.1, 1.12, 0.1);
    postGeo.translate(0, 0.56, 0);
    const posts = new T.InstancedMesh(postGeo, fenceMat, postCount);
    const intervals = info.N / postStep;
    const railGeo = new T.BoxGeometry(0.055, 0.085, 1);
    const rails = new T.InstancedMesh(railGeo, fenceMat, intervals * 2 * 2);
    let pi = 0, ri = 0;
    const qYaw = new T.Quaternion(), scl = new T.Vector3(1, 1, 1), tmpM = new T.Matrix4();
    const xAxis = new T.Vector3(), zAxis = new T.Vector3(), yAxis = new T.Vector3(0, 1, 0);
    for (const dir of [-1, 1]) {
      let prevP = null;
      for (let j = 0; j < intervals; j++) {
        const i = (j * postStep) % info.N;
        const p = info.pos[i], s = info.side[i], t = info.tan[i];
        const wp = new T.Vector3(p.x + s.x * dir * FENCE_OFF, 0, p.z + s.z * dir * FENCE_OFF);
        qYaw.setFromAxisAngle(yAxis, Math.atan2(t.x, t.z));
        tmpM.compose(wp, qYaw, scl);
        posts.setMatrixAt(pi++, tmpM);
        if (prevP) {
          const seg = new T.Vector3().subVectors(wp, prevP);
          const len = seg.length();
          zAxis.copy(seg).multiplyScalar(1 / (len || 1));
          xAxis.crossVectors(yAxis, zAxis).normalize();
          const mid = new T.Vector3().addVectors(wp, prevP).multiplyScalar(0.5);
          const zh = new T.Vector3(1, 1, len + 0.12);
          for (const hy of [0.52, 0.98]) {
            const mp = mid.clone(); mp.y = hy;
            const bm = new T.Matrix4().makeBasis(xAxis, yAxis, zAxis);
            bm.setPosition(mp);
            bm.scale(zh);
            rails.setMatrixAt(ri++, bm);
          }
        }
        prevP = wp;
      }
    }
    rails.count = ri;
    posts.instanceMatrix.needsUpdate = true;
    rails.instanceMatrix.needsUpdate = true;
    posts.frustumCulled = false; rails.frustumCulled = false;
    group.add(posts, rails);

    /* ---- Instanced trees (trunks + pine cones + broadleaf crowns) ---- */
    const treeTarget = theme.treeCount || 400;
    const leafPalette = (theme.leaf || [0x2f5d34, 0x3f7a3d]).map(h => new T.Color(h));
    const trunkGeo = new T.CylinderGeometry(0.15, 0.26, 2.6, 5);
    trunkGeo.translate(0, 1.3, 0);
    const pineGeo = new T.ConeGeometry(1.55, 3.6, 6);
    pineGeo.translate(0, 3.75, 0);
    const leafGeo = new T.IcosahedronGeometry(1.65, 0);
    leafGeo.translate(0, 3.9, 0);
    const trunkMat = new T.MeshLambertMaterial({ color: 0x5a4030 });
    const leafMat = new T.MeshLambertMaterial({ color: 0xffffff });
    const treeRng = (TX && TX.rng) ? TX.rng((TX.hashStr(trackId) + 1234) >>> 0) : Math.random;
    const treeData = [];
    const minStandDist = 17;
    for (let tries = 0; tries < treeTarget * 4 && treeData.length < treeTarget; tries++) {
      const i = Math.floor(treeRng() * info.N);
      const dir = treeRng() < 0.5 ? -1 : 1;
      const off = ROAD_HALF + 4.6 + treeRng() * 48;
      const p = info.pos[i], s = info.side[i];
      const x = p.x + s.x * dir * off + (treeRng() - 0.5) * 6;
      const z = p.z + s.z * dir * off + (treeRng() - 0.5) * 6;
      // don't plant on top of the road (any part of the loop) or inside a stand
      let ok = true;
      const clearR = ROAD_HALF + 3.0;
      for (let q = 0; q < info.N; q += 3) {
        const qp = info.pos[q];
        if ((qp.x - x) * (qp.x - x) + (qp.z - z) * (qp.z - z) < clearR * clearR) { ok = false; break; }
      }
      if (!ok) continue;
      for (const st of stands) {
        if ((st.center.x - x) * (st.center.x - x) + (st.center.z - z) * (st.center.z - z) < minStandDist * minStandDist) { ok = false; break; }
      }
      if (!ok) continue;
      const sc = 0.75 + treeRng() * 0.95;
      const pine = treeRng() < 0.62;
      treeData.push({ x, z, sc, pine, yaw: treeRng() * Math.PI * 2, col: leafPalette[Math.floor(treeRng() * leafPalette.length)] });
    }
    const pineCount = treeData.filter(t => t.pine).length;
    const leafCount = treeData.length - pineCount;
    const trunks = new T.InstancedMesh(trunkGeo, trunkMat, treeData.length);
    const pines = new T.InstancedMesh(pineGeo, leafMat, Math.max(1, pineCount));
    const leafy = new T.InstancedMesh(leafGeo, leafMat, Math.max(1, leafCount));
    let tp = 0, tl = 0;
    const sclV = new T.Vector3();
    treeData.forEach((td, idx) => {
      qYaw.setFromAxisAngle(yAxis, td.yaw);
      sclV.set(td.sc, td.sc * (td.pine ? 0.95 + (idx % 5) * 0.05 : 1), td.sc);
      tmpM.compose(new T.Vector3(td.x, 0, td.z), qYaw, sclV);
      trunks.setMatrixAt(idx, tmpM);
      if (td.pine) {
        pines.setMatrixAt(tp, tmpM);
        pines.setColorAt(tp, td.col);
        tp++;
      } else {
        leafy.setMatrixAt(tl, tmpM);
        leafy.setColorAt(tl, td.col);
        tl++;
      }
    });
    trunks.instanceMatrix.needsUpdate = true;
    pines.instanceMatrix.needsUpdate = true;
    leafy.instanceMatrix.needsUpdate = true;
    if (pines.instanceColor) pines.instanceColor.needsUpdate = true;
    if (leafy.instanceColor) leafy.instanceColor.needsUpdate = true;
    pines.count = tp; leafy.count = tl;
    trunks.frustumCulled = false; pines.frustumCulled = false; leafy.frustumCulled = false;
    pines.castShadow = false; leafy.castShadow = false; trunks.castShadow = false;
    group.add(trunks, pines, leafy);

    const transientMats = [groundMat, fanMat, boardMat, trunkMat, leafMat, checker.material];
    group.userData = {
      info,
      theme,
      fansUniform,
      fanMesh,
      transientMats,
      stats: { fans: fanMats.length, trees: treeData.length, posts: postCount, rails: ri, boards: boardCount }
    };
    return group;
  }

  window.RT_Track = {
    N, ROAD_HALF, X_TO_M, THEMES, TRACK_DEFS,
    getInfo, build, sampleInto, curveAt, lineAt, getLength
  };
})();
