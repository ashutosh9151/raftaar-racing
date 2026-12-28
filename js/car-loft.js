/* ============================================================================
   RAFTAAR 3D — Loft car builder
   Smooth car bodies lofted from superellipse cross-sections, separate spinning
   wheels, front & rear wings, glass canopy, lights, police kit, bikes & riders.
   Model forward = +Z, up = +Y, origin on the ground under the car centre.
   Classic script (no modules). Requires global THREE.
   ============================================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) return;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const PI = Math.PI;

  let _shared = null;
  function sharedMats() {
    if (_shared) return _shared;
    _shared = {
      carbon: new T.MeshStandardMaterial({ color: 0x12151c, metalness: 0.65, roughness: 0.34 }),
      dark: new T.MeshStandardMaterial({ color: 0x090b10, metalness: 0.35, roughness: 0.62 }),
      glass: new T.MeshPhysicalMaterial({
        color: 0x0b1626, metalness: 0.85, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04,
        envMapIntensity: 1.6
      }),
      tire: new T.MeshStandardMaterial({ color: 0x0b0c10, metalness: 0.05, roughness: 0.86 }),
      chrome: new T.MeshStandardMaterial({ color: 0xd7deea, metalness: 1, roughness: 0.18, envMapIntensity: 1.4 }),
      gunmetal: new T.MeshStandardMaterial({ color: 0x3a4250, metalness: 0.9, roughness: 0.28, envMapIntensity: 1.2 }),
      gold: new T.MeshStandardMaterial({ color: 0xd4a017, metalness: 1, roughness: 0.22, envMapIntensity: 1.5 }),
      head: new T.MeshBasicMaterial({ color: 0xdff2ff }),
      headWarm: new T.MeshBasicMaterial({ color: 0xfff0c4 }),
      tail: new T.MeshBasicMaterial({ color: 0xff2238 }),
      tailBrake: new T.MeshBasicMaterial({ color: 0xff7a86 }),
      exhaust: new T.MeshStandardMaterial({ color: 0x2b2f38, metalness: 0.95, roughness: 0.25 }),
      suit: new T.MeshStandardMaterial({ color: 0x101827, metalness: 0.25, roughness: 0.68 }),
      helmet: new T.MeshPhysicalMaterial({ color: 0xf4f7fb, metalness: 0.4, roughness: 0.2, clearcoat: 1 }),
      visor: new T.MeshStandardMaterial({ color: 0x050d18, metalness: 0.9, roughness: 0.08 })
    };
    return _shared;
  }

  /* ---------------------------------------------------------------------------
     Loft geometry: superellipse cross-sections swept along Z.
     stations: [{ z, w, yBot, yTop, taper, p }]
     k=0 is bottom centre, M/4 right side, M/2 top centre, 3M/4 left side.
     UV: u = k/M (0.5 = top), v = rear..front.
  --------------------------------------------------------------------------- */
  function buildLoftGeometry(stations, radial, capped) {
    const M = radial || 18;
    const S = stations.length;
    const zMin = stations[0].z, zMax = stations[S - 1].z;
    const zSpan = (zMax - zMin) || 1;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < S; i++) {
      const st = stations[i];
      const w = st.w, yB = st.yBot, yT = st.yTop;
      const cy = (yB + yT) * 0.5, ry = (yT - yB) * 0.5;
      const p = st.p || 3.2;
      const taper = st.taper != null ? st.taper : 0.82;
      for (let k = 0; k < M; k++) {
        const th = (k / M) * Math.PI * 2 - Math.PI / 2;
        const cx = Math.cos(th), sy = Math.sin(th);
        const ex = 2 / p;
        const px = Math.sign(cx) * Math.pow(Math.abs(cx), ex) * w;
        const py = Math.sign(sy) * Math.pow(Math.abs(sy), ex) * ry;
        const y = cy + py;
        // taper top half inward (tumblehome / fenders narrower at roof)
        let frac = ry > 0.0001 ? clamp((py + ry) / (2 * ry), 0, 1) : 0;
        const sm = frac * frac * (3 - 2 * frac);
        const x = px * (1 - (1 - taper) * sm);
        pos.push(x, y, st.z);
        uv.push(k / M, i / (S - 1));
      }
    }
    for (let i = 0; i < S - 1; i++) {
      for (let k = 0; k < M; k++) {
        const k2 = (k + 1) % M;
        const a = i * M + k, b = i * M + k2, c = (i + 1) * M + k2, d = (i + 1) * M + k;
        idx.push(a, b, c, a, c, d);
      }
    }
    if (capped !== false) {
      // front cap (+z) and rear cap (-z)
      const fBase = pos.length / 3;
      const fs = stations[S - 1], rs = stations[0];
      pos.push(0, (fs.yBot + fs.yTop) * 0.5, fs.z); uv.push(0.5, 0.5);
      pos.push(0, (rs.yBot + rs.yTop) * 0.5, rs.z); uv.push(0.5, 0.5);
      const frontCenter = fBase, rearCenter = fBase + 1;
      for (let k = 0; k < M; k++) {
        const k2 = (k + 1) % M;
        idx.push(frontCenter, (S - 1) * M + k, (S - 1) * M + k2);
        idx.push(rearCenter, k2, k);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }

  function specFor(id, isBike) {
    const h = (window.RT_Textures ? window.RT_Textures.hashStr(id || 'car') : 1234) >>> 0;
    const r = (window.RT_Textures ? window.RT_Textures.rng(h) : Math.random);
    if (isBike) {
      return { len: 0.98 + r() * 0.05, wid: 0.95 + r() * 0.08, hgt: 0.96 + r() * 0.08, seed: h };
    }
    return {
      len: 0.97 + r() * 0.07,
      wid: 0.96 + r() * 0.08,
      hgt: 0.95 + r() * 0.12,
      wedge: 0.9 + r() * 0.2,
      wing: 0.92 + r() * 0.18,
      seed: h
    };
  }

  const BASE_BODY = [
    { z: -2.16, w: 0.54, yBot: 0.36, yTop: 0.72, taper: 0.84, p: 3.0 },
    { z: -2.02, w: 0.82, yBot: 0.25, yTop: 0.86, taper: 0.80, p: 3.2 },
    { z: -1.45, w: 0.97, yBot: 0.16, yTop: 0.92, taper: 0.78, p: 3.4 },
    { z: -0.75, w: 0.99, yBot: 0.14, yTop: 0.88, taper: 0.80, p: 3.4 },
    { z: 0.05, w: 0.91, yBot: 0.14, yTop: 0.80, taper: 0.80, p: 3.4 },
    { z: 0.85, w: 0.95, yBot: 0.15, yTop: 0.74, taper: 0.78, p: 3.4 },
    { z: 1.55, w: 0.87, yBot: 0.20, yTop: 0.62, taper: 0.80, p: 3.2 },
    { z: 2.05, w: 0.69, yBot: 0.26, yTop: 0.46, taper: 0.84, p: 3.0 },
    { z: 2.24, w: 0.38, yBot: 0.30, yTop: 0.38, taper: 0.90, p: 2.8 }
  ];
  const BASE_CANOPY = [
    { z: -1.14, w: 0.50, yBot: 0.80, yTop: 0.87, taper: 0.70, p: 2.4 },
    { z: -0.78, w: 0.68, yBot: 0.84, yTop: 1.10, taper: 0.64, p: 2.4 },
    { z: -0.26, w: 0.66, yBot: 0.82, yTop: 1.19, taper: 0.60, p: 2.3 },
    { z: 0.34, w: 0.62, yBot: 0.78, yTop: 1.07, taper: 0.62, p: 2.3 },
    { z: 0.96, w: 0.55, yBot: 0.69, yTop: 0.82, taper: 0.70, p: 2.4 },
    { z: 1.30, w: 0.38, yBot: 0.60, yTop: 0.65, taper: 0.80, p: 2.4 }
  ];

  function scaleStations(list, spec) {
    return list.map(s => ({
      z: s.z * spec.len,
      w: s.w * spec.wid,
      yBot: s.yBot * spec.hgt,
      yTop: s.yTop * (s.z > 0.5 ? spec.hgt * spec.wedge : spec.hgt),
      taper: s.taper,
      p: s.p
    }));
  }

  function buildWheel(R, width, rimStyle, detailed, neonColor) {
    const mats = sharedMats();
    const g = new T.Group();
    const tire = new T.Mesh(new T.CylinderGeometry(R, R, width, detailed ? 20 : 12), mats.tire);
    tire.rotation.z = PI / 2;
    tire.castShadow = true;
    g.add(tire);
    // sidewall shoulder ring for depth (hero cars only)
    if (detailed) {
      const shoulder = new T.Mesh(new T.CylinderGeometry(R * 0.995, R * 0.995, width * 0.72, 18), mats.dark);
      shoulder.rotation.z = PI / 2;
      g.add(shoulder);
    }
    // rim
    let rimMat = mats.chrome;
    if (rimStyle === 1) rimMat = mats.gunmetal;
    else if (rimStyle === 2) rimMat = mats.gold;
    else if (rimStyle === 3) rimMat = new T.MeshStandardMaterial({ color: neonColor || 0x00f0ff, metalness: 0.9, roughness: 0.2, emissive: neonColor || 0x00f0ff, emissiveIntensity: 0.4 });
    const rim = new T.Mesh(new T.CylinderGeometry(R * 0.64, R * 0.64, width + 0.015, detailed ? 14 : 10), rimMat);
    rim.rotation.z = PI / 2;
    g.add(rim);
    if (detailed) {
      // spokes in the YZ plane (wheel axis = X)
      for (let i = 0; i < 5; i++) {
        const sp = new T.Mesh(new T.BoxGeometry(width * 0.55, R * 1.12, R * 0.13), rimMat);
        sp.rotation.x = (i / 5) * PI;
        g.add(sp);
      }
      const hub = new T.Mesh(new T.CylinderGeometry(R * 0.2, R * 0.2, width + 0.05, 10), mats.dark);
      hub.rotation.z = PI / 2;
      g.add(hub);
    }
    return g;
  }

  function addWing(root, mats, paintMat, carbonMat, spec, opts) {
    const detailed = !!opts.isPlayer;
    const grp = new T.Group();
    const wingStyle = opts.spoilerStyle || 0;
    const zRear = -2.0 * spec.len;
    const baseY = 0.9 * spec.hgt;
    const wingW = 1.62 * spec.wid * spec.wing;
    const high = wingStyle === 1 ? 0.34 : (wingStyle === 2 ? 0.10 : 0.22);
    grp.position.set(0, baseY + high, zRear);
    const plane = new T.Mesh(new T.BoxGeometry(wingW, 0.055, 0.44), carbonMat);
    plane.rotation.x = -0.16;
    plane.castShadow = true;
    grp.add(plane);
    // second flap (hero cars only)
    if (detailed) {
      const flap = new T.Mesh(new T.BoxGeometry(wingW * 0.96, 0.04, 0.16), carbonMat);
      flap.position.set(0, 0.07, -0.2);
      flap.rotation.x = -0.34;
      grp.add(flap);
    }
    // endplates
    for (const sx of [-1, 1]) {
      const ep = new T.Mesh(new T.BoxGeometry(0.045, 0.34, 0.52), carbonMat);
      ep.position.set(sx * wingW * 0.5, -0.02, -0.02);
      grp.add(ep);
      // swan-neck pylons (hero cars only)
      if (detailed) {
        const py = new T.Mesh(new T.BoxGeometry(0.055, high + 0.16, 0.12), carbonMat);
        py.position.set(sx * wingW * 0.26, -(high + 0.16) * 0.5, 0.04);
        py.rotation.x = 0.18;
        grp.add(py);
      }
    }
    root.add(grp);

    // Front wing / splitter + canards
    const fw = new T.Group();
    fw.position.set(0, 0.19 * spec.hgt, 2.08 * spec.len);
    const splitter = new T.Mesh(new T.BoxGeometry(1.92 * spec.wid, 0.045, 0.46), carbonMat);
    fw.add(splitter);
    const frontPlane = new T.Mesh(new T.BoxGeometry(1.84 * spec.wid, 0.04, 0.26), carbonMat);
    frontPlane.position.set(0, 0.09, 0.12);
    frontPlane.rotation.x = 0.1;
    fw.add(frontPlane);
    for (const sx of [-1, 1]) {
      const ep = new T.Mesh(new T.BoxGeometry(0.04, 0.18, 0.46), carbonMat);
      ep.position.set(sx * 0.95 * spec.wid, 0.07, 0.08);
      fw.add(ep);
      if (detailed) {
        const canard = new T.Mesh(new T.BoxGeometry(0.26, 0.03, 0.18), carbonMat);
        canard.position.set(sx * 0.93 * spec.wid, 0.26 * spec.hgt, -0.36);
        canard.rotation.z = sx * 0.22;
        fw.add(canard);
      }
    }
    root.add(fw);
  }

  function createCar(opts) {
    opts = opts || {};
    const mats = sharedMats();
    const isBike = opts.type === 'BIKE';
    const isPolice = !!opts.isPolice;
    const detailed = !!opts.isPlayer;
    const paint = isPolice ? (opts.paint || '#eef2f7') : (opts.paint || '#ff1e38');
    const neonColor = opts.neon || '#00f0ff';
    const spec = specFor(opts.id, isBike);
    const root = new T.Group();
    const chassis = new T.Group();
    root.add(chassis);

    const paintMat = new T.MeshPhysicalMaterial({
      map: window.RT_Textures ? window.RT_Textures.livery(isPolice ? '#f1f5fb' : paint, spec.seed, {
        number: opts.number != null ? opts.number : 7 + (spec.seed % 90),
        police: isPolice
      }) : null,
      color: paintMatColor(paint, isPolice),
      metalness: 0.58,
      roughness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.055,
      envMapIntensity: 1.45
    });
    const carbonMat = mats.carbon;
    const accMat = new T.MeshPhysicalMaterial({
      color: opts.accent || '#ffc233', metalness: 0.5, roughness: 0.3, clearcoat: 0.8, envMapIntensity: 1.2
    });
    const tailMat = new T.MeshBasicMaterial({ color: 0xff2238 });

    const wheels = [];
    const steerGroups = [];
    const flames = [];
    let wheelR = 0.34, wheelWidth = 0.27;

    if (!isBike) {
      spec.hgt = spec.hgt || 1;
      const bodyStations = scaleStations(BASE_BODY, spec);
      const canopyStations = scaleStations(BASE_CANOPY, spec);
      const bodyGeo = buildLoftGeometry(bodyStations, detailed ? 22 : 14, true);
      const body = new T.Mesh(bodyGeo, paintMat);
      body.castShadow = true;
      chassis.add(body);

      const canopy = new T.Mesh(buildLoftGeometry(canopyStations, detailed ? 18 : 12, true), mats.glass);
      canopy.castShadow = true;
      chassis.add(canopy);

      // roof spine in body paint
      const roofline = new T.Mesh(new T.BoxGeometry(0.14 * spec.wid, 0.03, 1.0 * spec.len), paintMat);
      roofline.position.set(0, 1.2 * spec.hgt, -0.22 * spec.len);
      chassis.add(roofline);

      // dark underbody / diffuser
      const under = new T.Mesh(new T.BoxGeometry(1.66 * spec.wid, 0.16, 3.7 * spec.len), mats.dark);
      under.position.set(0, 0.25 * spec.hgt, 0);
      chassis.add(under);
      const diff = new T.Mesh(new T.BoxGeometry(1.5 * spec.wid, 0.12, 0.34), carbonMat);
      diff.position.set(0, 0.28 * spec.hgt, -2.06 * spec.len);
      diff.rotation.x = 0.28;
      chassis.add(diff);

      // side mirrors (hero cars only)
      if (detailed) {
        for (const sx of [-1, 1]) {
          const mir = new T.Mesh(new T.BoxGeometry(0.2, 0.07, 0.12), paintMat);
          mir.position.set(sx * 0.86 * spec.wid, 0.86 * spec.hgt, 0.55);
          chassis.add(mir);
        }
      }

      // wings (front + rear)
      addWing(chassis, mats, paintMat, carbonMat, spec, { spoilerStyle: opts.spoilerStyle || 0, isPlayer: detailed });

      // lights
      const headMat = isPolice ? mats.head : (spec.seed % 3 === 0 ? mats.headWarm : mats.head);
      for (const sx of [-1, 1]) {
        const hl = new T.Mesh(new T.BoxGeometry(0.34 * spec.wid, 0.075, 0.08), headMat);
        hl.position.set(sx * 0.56 * spec.wid, 0.46 * spec.hgt, 2.19 * spec.len);
        hl.rotation.y = sx * -0.16;
        chassis.add(hl);
      }
      const tail = new T.Mesh(new T.BoxGeometry(1.42 * spec.wid, 0.065, 0.075), tailMat);
      tail.position.set(0, 0.68 * spec.hgt, -2.15 * spec.len);
      chassis.add(tail);
      // side tail accents (hero cars only)
      if (detailed) {
        for (const sx of [-1, 1]) {
          const t2 = new T.Mesh(new T.BoxGeometry(0.06, 0.2, 0.08), tailMat);
          t2.position.set(sx * 0.76 * spec.wid, 0.64 * spec.hgt, -2.06 * spec.len);
          chassis.add(t2);
        }
      }

      // exhausts + nitro flames
      for (const sx of [-1, 1]) {
        const ex = new T.Mesh(new T.CylinderGeometry(0.075, 0.09, 0.24, 10), mats.exhaust);
        ex.rotation.x = PI / 2;
        ex.position.set(sx * 0.36 * spec.wid, 0.34 * spec.hgt, -2.15 * spec.len);
        chassis.add(ex);
        const flame = new T.Mesh(
          new T.ConeGeometry(0.085, 0.75, 8, 1, true),
          new T.MeshBasicMaterial({ color: 0x55e8ff, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false })
        );
        flame.rotation.x = -PI / 2;
        flame.position.set(sx * 0.36 * spec.wid, 0.34 * spec.hgt, -2.55 * spec.len);
        flame.visible = false;
        chassis.add(flame);
        flames.push(flame);
      }

      // wheels (separate spinning groups)
      wheelR = 0.345;
      wheelWidth = 0.28;
      const axleZf = 1.38 * spec.len, axleZr = -1.4 * spec.len;
      const wx = 0.86 * spec.wid;
      const rimStyle = opts.rimStyle || 0;
      for (const [zPos, front] of [[axleZf, true], [axleZr, false]]) {
        for (const sx of [-1, 1]) {
          const w = buildWheel(wheelR, wheelWidth, rimStyle, detailed, neonColor);
          if (front) {
            const sg = new T.Group();
            sg.position.set(sx * wx, wheelR, zPos);
            sg.add(w);
            root.add(sg);
            steerGroups.push(sg);
            wheels.push({ spin: w, steer: sg, front: true });
          } else {
            w.position.set(sx * wx, wheelR, zPos);
            root.add(w);
            wheels.push({ spin: w, steer: null, front: false });
          }
        }
      }

      // police lightbar
      if (isPolice) {
        const barL = new T.Mesh(new T.BoxGeometry(0.44, 0.075, 0.2), new T.MeshBasicMaterial({ color: 0x2563eb }));
        barL.position.set(-0.25, 1.27 * spec.hgt, -0.16);
        const barR = new T.Mesh(new T.BoxGeometry(0.44, 0.075, 0.2), new T.MeshBasicMaterial({ color: 0xef4444 }));
        barR.position.set(0.25, 1.27 * spec.hgt, -0.16);
        chassis.add(barL, barR);
        chassis.userData.policeMats = [barL.material, barR.material];
      }
    } else {
      // ------------------------------ SUPERBIKE ------------------------------
      const lenS = spec.len, widS = spec.wid, hgtS = spec.hgt;
      const bikeStations = [
        { z: -0.86 * lenS, w: 0.13, yBot: 0.70, yTop: 0.82, taper: 0.75, p: 2.6 },
        { z: -0.58 * lenS, w: 0.20, yBot: 0.62, yTop: 0.88, taper: 0.78, p: 2.8 },
        { z: -0.15 * lenS, w: 0.25, yBot: 0.50, yTop: 0.94 * hgtS, taper: 0.80, p: 3.0 },
        { z: 0.28 * lenS, w: 0.27, yBot: 0.44, yTop: 0.98 * hgtS, taper: 0.78, p: 3.0 },
        { z: 0.62 * lenS, w: 0.25, yBot: 0.46, yTop: 0.94 * hgtS, taper: 0.74, p: 2.9 },
        { z: 0.88 * lenS, w: 0.19, yBot: 0.56, yTop: 0.84 * hgtS, taper: 0.74, p: 2.7 },
        { z: 1.02 * lenS, w: 0.10, yBot: 0.66, yTop: 0.74 * hgtS, taper: 0.8, p: 2.5 }
      ];
      const fairing = new T.Mesh(buildLoftGeometry(bikeStations, detailed ? 16 : 10, true), paintMat);
      fairing.castShadow = true;
      chassis.add(fairing);
      const screen = new T.Mesh(new T.BoxGeometry(0.3 * widS, 0.02, 0.3), mats.glass);
      screen.position.set(0, 0.98 * hgtS, 0.68 * lenS);
      screen.rotation.x = -0.55;
      chassis.add(screen);
      const seat = new T.Mesh(new T.BoxGeometry(0.26, 0.08, 0.55), mats.dark);
      seat.position.set(0, 0.86 * hgtS, -0.42 * lenS);
      chassis.add(seat);
      const headlight = new T.Mesh(new T.BoxGeometry(0.24, 0.09, 0.06), mats.head);
      headlight.position.set(0, 0.82 * hgtS, 0.98 * lenS);
      chassis.add(headlight);
      const tailLight = new T.Mesh(new T.BoxGeometry(0.16, 0.06, 0.06), tailMat);
      tailLight.position.set(0, 0.8, -0.86 * lenS);
      chassis.add(tailLight);
      // forks + handlebar
      for (const sx of [-1, 1]) {
        const fork = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.78, 8), mats.chrome);
        fork.position.set(sx * 0.14, 0.62, 0.78 * lenS);
        fork.rotation.x = 0.28;
        chassis.add(fork);
      }
      const bar = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.62, 8), mats.dark);
      bar.rotation.z = PI / 2;
      bar.position.set(0, 1.0 * hgtS, 0.56 * lenS);
      chassis.add(bar);
      // exhaust
      const ex = new T.Mesh(new T.CylinderGeometry(0.07, 0.09, 0.5, 10), mats.exhaust);
      ex.rotation.x = PI / 2 - 0.2;
      ex.position.set(0.2 * widS, 0.52, -0.62 * lenS);
      chassis.add(ex);
      const flame = new T.Mesh(
        new T.ConeGeometry(0.08, 0.6, 8, 1, true),
        new T.MeshBasicMaterial({ color: 0x55e8ff, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false })
      );
      flame.rotation.x = -PI / 2 + 0.2;
      flame.position.set(0.2 * widS, 0.58, -0.98 * lenS);
      flame.visible = false;
      chassis.add(flame);
      flames.push(flame);

      // rider (tucked racing posture)
      const rider = new T.Group();
      const torso = new T.Mesh(new T.BoxGeometry(0.4, 0.56, 0.26), mats.suit);
      torso.position.set(0, 1.14, -0.12);
      torso.rotation.x = -0.72;
      rider.add(torso);
      const stripe = new T.Mesh(new T.BoxGeometry(0.41, 0.16, 0.27), accMat);
      stripe.position.set(0, 1.16, -0.1);
      stripe.rotation.x = -0.72;
      rider.add(stripe);
      for (const sx of [-1, 1]) {
        const arm = new T.Mesh(new T.CylinderGeometry(0.055, 0.065, 0.56, 8), mats.suit);
        arm.position.set(sx * 0.22, 1.08, 0.28);
        arm.rotation.x = 1.18;
        arm.rotation.z = sx * -0.16;
        rider.add(arm);
        const leg = new T.Mesh(new T.BoxGeometry(0.15, 0.22, 0.52), mats.suit);
        leg.position.set(sx * 0.2, 0.68, -0.22);
        leg.rotation.x = 0.25;
        rider.add(leg);
      }
      const torsoLean = new T.Group(); // rider leans with the bike
      const helmet = new T.Mesh(new T.SphereGeometry(0.17, 12, 10), opts.paint ? mats.helmet : mats.helmet);
      helmet.position.set(0, 1.44, 0.16);
      rider.add(helmet);
      const visor = new T.Mesh(new T.BoxGeometry(0.24, 0.08, 0.1), mats.visor);
      visor.position.set(0, 1.45, 0.3);
      rider.add(visor);
      torsoLean.add(rider);
      chassis.add(torsoLean);

      wheelR = 0.33;
      const rimStyle = opts.rimStyle || 0;
      for (const [zPos, front] of [[0.76 * lenS, true], [-0.74 * lenS, false]]) {
        const w = buildWheel(wheelR, 0.15, rimStyle, detailed, neonColor);
        if (front) {
          const sg = new T.Group();
          sg.position.set(0, wheelR, zPos);
          sg.add(w);
          root.add(sg);
          steerGroups.push(sg);
          wheels.push({ spin: w, steer: sg, front: true });
        } else {
          w.position.set(0, wheelR, zPos);
          root.add(w);
          wheels.push({ spin: w, steer: null, front: false });
        }
      }
      const swing = new T.Mesh(new T.BoxGeometry(0.1, 0.1, 0.66), mats.chrome);
      swing.position.set(0, 0.42, -0.42 * lenS);
      chassis.add(swing);
    }

    // neon underglow pool
    let neonMesh = null;
    if (window.RT_Textures) {
      const glowMat = new T.MeshBasicMaterial({
        map: window.RT_Textures.glow(neonColor),
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity: detailed ? 0.85 : 0.6
      });
      neonMesh = new T.Mesh(new T.PlaneGeometry(isBike ? 1.8 : 3.1, isBike ? 3.2 : 5.6), glowMat);
      neonMesh.rotation.x = -PI / 2;
      neonMesh.position.y = 0.045;
      neonMesh.renderOrder = 3;
      root.add(neonMesh);
    }

    // headlight glow beams (additive cones, subtle)
    let headGlow = null;
    if (detailed && window.RT_Textures) {
      const hgMat = new T.MeshBasicMaterial({
        map: window.RT_Textures.glow('#fff2c9'), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.5
      });
      headGlow = new T.Mesh(new T.PlaneGeometry(4.4, 5.5), hgMat);
      headGlow.rotation.x = -PI / 2;
      headGlow.position.set(0, 0.06, 3.2);
      headGlow.renderOrder = 2;
      root.add(headGlow);
    }

    root.userData = {
      kind: isBike ? 'bike' : 'car',
      isBike,
      isPolice,
      id: opts.id || '',
      chassis,
      wheels,
      steerGroups,
      paintMat,
      neonMesh,
      headGlow,
      flames: flames,
      tailMats: [tailMat],
      tailMesh: null,
      wheelR,
      spec,
      exhausts: isBike ? [[0.2, 0.55, -1.0]] : [[-0.42 * spec.wid, 0.34 * spec.hgt, -2.2 * spec.len], [0.42 * spec.wid, 0.34 * spec.hgt, -2.2 * spec.len]],
      rearWheels: isBike ? [[0, 0.2, -0.74 * spec.len]] : [[-0.86 * spec.wid, 0.15, -1.4 * spec.len], [0.86 * spec.wid, 0.15, -1.4 * spec.len]]
    };
    // collect tail light mesh for brake flash
    let tailM = null;
    chassis.traverse(o => { if (!tailM && o.isMesh && o.material === tailMat) tailM = o; });
    root.userData.tailMesh = tailM;
    root.userData.policeMats = chassis.userData.policeMats || null;
    return root;
  }

  function paintMatColor(paint, isPolice) {
    // tint the white-bodied police livery lightly; normal cars are white-tinted so the map colour shows true
    return isPolice ? '#ffffff' : '#ffffff';
  }

  window.RT_CarLoft = {
    createCar: createCar,
    buildLoftGeometry: buildLoftGeometry,
    sharedMats: sharedMats
  };
})();
