/* ============================================================================
   RAFTAAR 3D — Detailed GLB vehicle adapter
   Loads the high-detail Ferrari 458 base model (Draco-compressed, PBR materials)
   and exposes the same root/userData contract as js/cars3d.js so the WebGL
   compositor and QA renderer can use it without any downstream changes.
   Requires global THREE (vendor/three.min.js) + GLTFLoader/DRACOLoader.
   ============================================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) { window.GLBCar = null; return; }

  const PI = Math.PI;
  let base = null;
  let loading = null;
  const listeners = [];

  function fireReady() {
    while (listeners.length) {
      try { listeners.shift()(); } catch (e) { console.warn('[GLBCar] ready listener', e); }
    }
  }
  function onReady(cb) {
    if (base) { if (cb) cb(); return; }
    if (cb) listeners.push(cb);
  }
  function ready() { return !!base; }
  // Interior seats/steering are never visible behind tinted glass at gameplay
  // distances; pruning them cuts ~110k triangles and speeds up mobile decoding.
  function pruneInterior(root) {
    const drop = /^(leather|interior_light|interior_dark|carpet|steering_wheel)$/i;
    const removed = [];
    root.traverse(o => { if (drop.test(o.name || '')) removed.push(o); });
    for (const o of removed) if (o.parent) o.parent.remove(o);
  }
  function inject(scene) {
    if (!scene) return;
    pruneInterior(scene);
    base = scene;
    base.updateMatrixWorld(true);
    fireReady();
  }

  function load(url, dracoPath) {
    if (base) return Promise.resolve(true);
    if (loading) return loading;
    if (!T.GLTFLoader) return Promise.resolve(false);
    loading = new Promise((resolve) => {
      try {
        const loader = new T.GLTFLoader();
        if (T.DRACOLoader && dracoPath) {
          const draco = new T.DRACOLoader();
          draco.setDecoderPath(dracoPath);
          draco.setWorkerLimit(1);
          loader.setDRACOLoader(draco);
        }
        loader.load(url, (gltf) => {
          inject(gltf.scene);
          resolve(true);
        }, undefined, (err) => {
          console.warn('[GLBCar] GLB load failed; using procedural cars', err);
          loading = null;
          resolve(false);
        });
      } catch (e) {
        console.warn('[GLBCar] GLB init failed; using procedural cars', e);
        loading = null;
        resolve(false);
      }
    });
    return loading;
  }

  function uniqueMaterial(src, overrides) {
    let mat;
    if (src && src.isMeshStandardMaterial) {
      mat = src.clone();
    } else {
      mat = new T.MeshStandardMaterial({
        color: src && src.color ? src.color.clone() : new T.Color(0xcccccc),
        metalness: 0.2, roughness: 0.7
      });
    }
    if (overrides) {
      for (const k in overrides) {
        const v = overrides[k];
        if (mat[k] && mat[k].isColor && (typeof v === 'number' || typeof v === 'string' || (v && v.isColor))) mat[k].set(v);
        else mat[k] = v;
      }
    }
    mat.userData.unique = true;
    return mat;
  }

  // Map the 17 PBR material names of the Ferrari base to game-standard roles.
  function prepareMaterials(source) {
    const byName = {};
    source.traverse(o => {
      if (o.isMesh && o.material) {
        const list = Array.isArray(o.material) ? o.material : [o.material];
        list.forEach(m => { if (m.name && !byName[m.name]) byName[m.name] = m; });
      }
    });
    const m = {};
    // Real car paint: colored clearcoat over base coat (not bare metal)
    const bodyPhysical = new T.MeshPhysicalMaterial({
      color: 0xff1e38, metalness: 0.18, roughness: 0.22,
      clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.8, reflectivity: 0.9
    });
    bodyPhysical.userData.unique = true;
    m.body = bodyPhysical;

    // Dark limo glass: hides missing interior and reads as premium/glossy.
    m.glass = uniqueMaterial(byName.Glass_Gray, {
      color: 0x05090f, metalness: 0.25, roughness: 0.03,
      transparent: false, opacity: 1.0, envMapIntensity: 2.4
    });
    m.tail = uniqueMaterial(byName.Taillight_Glass, {
      color: 0xff1e28, emissive: 0xff1a22, emissiveIntensity: 2.0,
      roughness: 0.12, metalness: 0.1
    });
    m.head = uniqueMaterial(byName.Projector_Glass, {
      color: 0xf3fbff, emissive: 0xcfeeff, emissiveIntensity: 1.35,
      roughness: 0.05, metalness: 0.2
    });
    m.signal = uniqueMaterial(byName.Turn_Signal_LED, {
      color: 0xff8c24, emissive: 0xff6a00, emissiveIntensity: 0.55, roughness: 0.2
    });
    m.tire = uniqueMaterial(byName.Tires, { color: 0x0c0d10, metalness: 0.08, roughness: 0.96 });
    m.chrome = uniqueMaterial(byName.metal_chrome, { color: 0xf3f7ff, metalness: 1.0, roughness: 0.08, envMapIntensity: 2.2 });
    m.metal = uniqueMaterial(byName.metal_gray, { color: 0x9aa6b8, metalness: 0.9, roughness: 0.22 });
    m.carbon = uniqueMaterial(byName.Carbon_Fiber, { color: 0x20242c, metalness: 0.35, roughness: 0.32 });
    m.plastic = uniqueMaterial(byName.plastic_gray, { color: 0x2a2f38, metalness: 0.2, roughness: 0.62 });
    m.leather = uniqueMaterial(byName.Leather, { color: 0x1b1e24, metalness: 0.05, roughness: 0.82 });
    m.leatherRed = uniqueMaterial(byName.Leather_red, { color: 0x4a1c22, metalness: 0.05, roughness: 0.8 });
    m.interior = uniqueMaterial(byName.Interior_dark, { color: 0x161920, metalness: 0.1, roughness: 0.75 });
    m.interiorLight = uniqueMaterial(byName.Interior_light, { color: 0x333a46, metalness: 0.15, roughness: 0.6 });
    m.carpet = uniqueMaterial(byName.Carpet, { color: 0x262a32, metalness: 0.05, roughness: 0.95 });
    m.blue = uniqueMaterial(byName._0098_DodgerBlue, { color: 0x1e90ff, metalness: 0.45, roughness: 0.25 });
    m.yellow = uniqueMaterial(byName.Ferrari_Yellow, { color: 0xffcc00, metalness: 0.4, roughness: 0.28 });
    // Per-instance rim material (cloneable/tintable by rimIdx)
    m.rim = uniqueMaterial(byName.metal_gray, { color: 0xdfe7f2, metalness: 1.0, roughness: 0.16, envMapIntensity: 2.0 });
    m.neon = new T.MeshBasicMaterial({ color: 0x00f0ff, toneMapped: false });
    m.neon.userData.unique = true;
    return m;
  }

  function roleFor(nodeName, matName) {
    const n = nodeName || '', mat = matName || '';
    if (/Glass_Gray/i.test(mat)) return 'glass';
    // Tail lights: red lens meshes / taillight glass material. (wheel brake discs are separate)
    if (/Taillight_Glass/i.test(mat) || /^lights_red$/i.test(n) || /^brakes$/i.test(n) || /tail/i.test(n)) return 'tail';
    if (/Projector_Glass/i.test(mat) || /^lights$/i.test(n) || /head/i.test(n)) return 'head';
    if (/Turn_Signal_LED/i.test(mat) || /^leds$/i.test(n)) return 'signal';
    if (/^Tires$/i.test(mat) || /^tire/i.test(n)) return 'tire';
    if (/metal_chrome/i.test(mat) || /chrome|nuts/i.test(n)) return 'chrome';
    if (/Carbon_Fiber|carbon/i.test(mat + ' ' + n)) return 'carbon';
    if (/plastic_gray/i.test(mat) || /wipers|grills/i.test(n)) return 'plastic';
    if (/Leather_red/i.test(mat) || /steering_trim/i.test(n)) return 'leatherRed';
    if (/Leather/i.test(mat)) return 'leather';
    if (/Interior_light/i.test(mat)) return 'interiorLight';
    if (/Interior_dark/i.test(mat) || /steering_column|steering_metal/i.test(n)) return 'interior';
    if (/Carpet/i.test(mat)) return 'carpet';
    if (/DodgerBlue/i.test(mat)) return 'blue';
    // Wheels/rims/calipers/discs
    if (/^rim_/i.test(n) || /^wheel/i.test(n) || /^brake/i.test(n) || /^metal$/i.test(n) || /^centre/i.test(n)) return 'rim';
    if (/Ferrari_Yellow/i.test(mat) || /yellow_trim/i.test(n) || /^centre/i.test(n)) return 'signal';
    if (/Body_Color/i.test(mat) || /^body$/i.test(n) || /^trim$/i.test(n)) return 'body';
    return 'body';
  }

  function addBox(parent, w, h, d, x, y, z, mat, rx, ry, rz) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    mesh.geometry.userData.unique = true;
    mesh.position.set(x, y, z);
    if (rx) mesh.rotation.x = rx;
    if (ry) mesh.rotation.y = ry;
    if (rz) mesh.rotation.z = rz;
    parent.add(mesh);
    return mesh;
  }

  function addRearAero(root, m, ud) {
    // Model bbox (after centering): z about -2.20 (front) .. 2.20 (rear), y 0..1.24
    const wing = new T.Group();
    wing.position.set(0, 1.08, 1.85);
    addBox(wing, 0.05, 0.22, 0.22, -0.34, -0.08, -0.04, m.carbon, -0.18, 0, 0);
    addBox(wing, 0.05, 0.22, 0.22, 0.34, -0.08, -0.04, m.carbon, -0.18, 0, 0);
    addBox(wing, 1.62, 0.04, 0.30, 0, 0.07, 0.02, m.carbon, -0.14, 0, 0);
    addBox(wing, 0.035, 0.15, 0.34, -0.81, 0.03, 0.02, m.carbon, 0, 0, -0.08);
    addBox(wing, 0.035, 0.15, 0.34, 0.81, 0.03, 0.02, m.carbon, 0, 0, 0.08);
    addBox(wing, 1.50, 0.016, 0.02, 0, 0.04, 0.17, m.neon); // neon trailing edge
    root.add(wing);
    ud.wingGroup = wing;

    // Subtle side-skirt neon + rear diffuser glow (kept thin to avoid clipping)
    for (const sx of [-1, 1]) addBox(root, 0.02, 0.02, 1.4, sx * 0.98, 0.20, 0.05, m.neon);
    addBox(root, 0.75, 0.02, 0.02, 0, 0.30, 2.18, m.neon);

    // Nitro flame cones (hidden until boost), placed at exhaust tips
    const flames = [];
    const flameGeo = new T.ConeGeometry(0.08, 0.85, 10, 1, true);
    flameGeo.userData.unique = true;
    for (const x of [-0.30, 0.30]) {
      const fmat = new T.MeshBasicMaterial({
        color: 0x00f0ff, transparent: true, opacity: 0.85,
        blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false
      });
      fmat.userData.unique = true;
      const f = new T.Mesh(flameGeo, fmat);
      f.rotation.x = PI / 2;
      f.position.set(x, 0.34, 2.65);
      f.visible = false;
      root.add(f);
      flames.push(f);
    }
    ud.flames = flames;
  }

  function addPoliceBar(root, m, ud) {
    const bar = new T.Group();
    bar.position.set(0, 1.28, 0.15);
    addBox(bar, 0.96, 0.055, 0.2, 0, 0, 0, m.carbon);
    const redM = new T.MeshBasicMaterial({ color: 0xff2030, toneMapped: false });
    const blueM = new T.MeshBasicMaterial({ color: 0x1f7bff, toneMapped: false });
    redM.userData.unique = true; blueM.userData.unique = true;
    const red = addBox(bar, 0.4, 0.08, 0.16, -0.26, 0.055, 0, redM);
    const blue = addBox(bar, 0.4, 0.08, 0.16, 0.26, 0.055, 0, blueM);
    root.add(bar);
    ud.police = { red, blue };
  }

  function applyRimStyle(mat, rimIdx, neon) {
    const styles = [
      { color: 0xe2e8f0, metal: 0.95, rough: 0.18 },
      { color: 0x1f2634, metal: 0.85, rough: 0.24 },
      { color: 0xffcf5c, metal: 0.92, rough: 0.16 },
      { color: 0x9fd8ff, metal: 0.95, rough: 0.14 }
    ];
    const s = styles[Math.max(0, Math.min(styles.length - 1, rimIdx | 0))];
    if (mat.color) mat.color.setHex(s.color);
    mat.metalness = s.metal;
    mat.roughness = s.rough;
    if (mat.emissive && rimIdx === 3 && neon) { mat.emissive.set(neon); mat.emissiveIntensity = 0.22; }
    else if (mat.emissive) { mat.emissive.setHex(0x000000); mat.emissiveIntensity = 0; }
  }

  function applyLook(root, o) {
    if (!root || !root.userData || root.userData.kind !== 'glb-car') return;
    const ud = root.userData;
    o = o || {};
    if (o.paint) for (const m of ud.paintMats || []) if (m && m.color && m.color.isColor) m.color.set(o.paint);
    if (o.neon) {
      for (const mat of ud.neonMats || []) {
        if (mat && mat.color && mat.color.isColor) mat.color.set(o.neon);
        if (mat && mat.emissive && mat.emissive.isColor) mat.emissive.set(o.neon);
      }
    }
    for (const m of ud.rimMats || []) applyRimStyle(m, o.rimIdx || 0, o.neon);
    const ex = o.exhaustIdx || 0;
    for (const f of ud.flames || []) {
      f.material.color.set(ex === 2 ? '#ffb347' : (o.neon || '#35e6ff'));
      f.scale.set(1 + ex * 0.15, 1 + ex * 0.55, 1 + ex * 0.15);
    }
    // spoiler presets: 0 = subtle ducktail, 1 = tall swan-neck, 2 = low aero blade
    const sp = o.spoilerIdx || 0;
    if (ud.wingGroup) {
      ud.wingGroup.visible = true;
      if (sp === 0) { ud.wingGroup.scale.set(0.88, 0.22, 0.72); ud.wingGroup.position.y = 1.06; ud.wingGroup.position.z = 2.02; }
      else if (sp === 1) { ud.wingGroup.scale.set(1, 1.2, 1); ud.wingGroup.position.y = 1.2; ud.wingGroup.position.z = 1.98; }
      else { ud.wingGroup.scale.set(0.96, 0.66, 0.88); ud.wingGroup.position.y = 1.1; ud.wingGroup.position.z = 2.0; }
    }
  }

  function create(veh, opts) {
    if (!base) return null;
    opts = opts || {};
    const root = base.clone(true);
    const m = prepareMaterials(base);
    const ud = {
      kind: 'glb-car', vehId: veh.id, length: 4.4, width: 2.16,
      wheelRadius: 0.36, frontAxleZ: -1.32, rearAxleZ: 1.32,
      paintMats: [m.body],
      neonMats: [m.neon],            // only custom neon strips; never taillights
      tailMats: [m.tail],
      rimMats: [m.rim], flames: [], wheels: [], frontPivots: []
    };
    root.userData = ud;
    root.scale.setScalar(0.97);

    const bound = new T.Box3().setFromObject(root);
    const cx = (bound.min.x + bound.max.x) * 0.5;
    const cz = (bound.min.z + bound.max.z) * 0.5;
    root.position.set(-cx, -bound.min.y, -cz);

    root.traverse(o2 => {
      if (!o2.isMesh) return;
      let srcName = o2.material && o2.material.name ? o2.material.name : '';
      if (!srcName) srcName = o2.name || '';
      const role = roleFor(o2.name, srcName);
      o2.material = m[role] || m.body;
      o2.castShadow = !o2.material.transparent;
      o2.receiveShadow = true;
    });
    addRearAero(root, m, ud);
    if (opts.police) addPoliceBar(root, m, ud);
    applyLook(root, {
      paint: opts.paint || veh.color || '#ff1e38',
      neon: opts.neon || '#00f0ff',
      rimIdx: opts.rimIdx || 0,
      spoilerIdx: opts.spoilerIdx || 0,
      exhaustIdx: opts.exhaustIdx || 0
    });
    return root;
  }

  function disposeGroup(root) {
    if (!root) return;
    root.traverse(obj => {
      if (obj.geometry && obj.geometry.userData && obj.geometry.userData.unique) obj.geometry.dispose();
      const ms = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
      for (const m of ms) if (m && m.userData && m.userData.unique) m.dispose();
    });
  }

  window.GLBCar = { load, inject, ready, onReady, create, applyLook, disposeGroup, applyRimStyle };
})();
