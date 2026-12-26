/* ============================================================================
   RAFTAAR 3D — Hi-DPI WebGL vehicle compositor
   Renders procedural CarFactory models onto the existing 2D game canvas using
   an offscreen Three.js renderer with MSAA, soft shadows, studio reflections
   and a resolution-matched sprite cache. Falls back to 2D when WebGL is absent.
   Requires global THREE (vendor/three.min.js) and window.CarFactory (js/cars3d.js).
   ============================================================================ */
(function () {
  'use strict';
  const MAX_CACHE = 96, MAX_PX = 768, MIN_PX = 384;
  const ASPECT = 16 / 9;
  const CAR_IDS = ['falcon_gt', 'venom_x', 'phantom_s', 'blaze_r', 'night_viper', 'storm_falcon',
    'inferno_gtr', 'apex_one', 'hyperion_x', 'ghost_rider', 'titan_v12', 'legend_one'];
  const BIKE_IDS = ['falcon_600', 'viper_r1', 'ghost_1000rr', 'hyper_1300'];

  let THREE = null, Factory = null;
  let renderer = null, scene = null, camera = null, ground = null, mounted = null;
  let showroomRoot = null, showroomKey = '';
  let ready = false, disabled = false, bufW = 0, bufH = 0;
  const cache = new Map();

  function dpr() { return Math.min(window.devicePixelRatio || 1, 2); }

  function setBuffer(pxW) {
    const w = Math.max(MIN_PX, Math.min(MAX_PX, Math.round(pxW)));
    const h = Math.round(w / ASPECT);
    if (w === bufW && h === bufH) return;
    bufW = w; bufH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function init() {
    if (ready) return true;
    if (disabled) return false;
    THREE = window.THREE;
    Factory = window.CarFactory;
    if (!THREE || !Factory || !THREE.WebGLRenderer) { disabled = true; return false; }

    // Load the detailed GLB car base once; swap cached procedural sprites on arrival.
    if (Factory.load && !Factory.ready()) {
      Factory.load('./assets/models/ferrari.glb', './vendor/draco/').then((ok) => {
        if (!ok) return;
        clearCache();
        unmount();
        if (typeof window.onVehicleAssetsReady === 'function') window.onVehicleAssetsReady();
      });
    }
    try {
      const c = document.createElement('canvas');
      renderer = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(1);
      renderer.setClearColor(0x000000, 0);
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.45;
      renderer.physicallyCorrectLights = false;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      scene = new THREE.Scene();
      scene.add(new THREE.AmbientLight(0xc8d8f0, 0.42));
      scene.add(new THREE.HemisphereLight(0xf0f6ff, 0x101522, 0.72));

      const key = new THREE.DirectionalLight(0xfff6ea, 2.15);
      key.position.set(4.5, 8.5, -5.5);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 24;
      key.shadow.camera.left = -4.5;
      key.shadow.camera.right = 4.5;
      key.shadow.camera.top = 4.5;
      key.shadow.camera.bottom = -4.5;
      key.shadow.bias = -0.0006;
      key.shadow.normalBias = 0.02;
      scene.add(key);

      const fill = new THREE.DirectionalLight(0x7fdfff, 1.25);
      fill.position.set(-5.5, 3.8, 6);
      scene.add(fill);
      const kicker = new THREE.DirectionalLight(0xffb45a, 0.85);
      kicker.position.set(-2.5, 2.2, -6);
      scene.add(kicker);

      // Transparent shadow-catcher ground (only the shadow is drawn)
      ground = new THREE.Mesh(new THREE.PlaneGeometry(18, 18),
        new THREE.ShadowMaterial({ color: 0x00040d, opacity: 0.56 }));
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = 0.004;
      ground.receiveShadow = true;
      scene.add(ground);

      // Studio softbox environment for realistic metallic paint & glass reflections
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const envScene = new THREE.Scene();
        envScene.background = new THREE.Color(0x1b2a44);
        const panel = (col, x, y, z, w, h, ry, rx) => {
          const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
            new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
          m.position.set(x, y, z);
          if (ry) m.rotation.y = ry;
          if (rx) m.rotation.x = rx;
          envScene.add(m);
        };
        panel(0xffffff, 0, 7, 0, 16, 5, 0, Math.PI / 2);
        panel(0xd8f0ff, 0, 4, -8, 12, 6, 0);
        panel(0x8fdcff, -7, 2.5, -2, 7, 9, Math.PI / 2);
        panel(0xffd089, 7, 2.5, 2, 7, 9, -Math.PI / 2);
        panel(0x3a4d70, 0, -5, 0, 14, 12, 0, Math.PI / 2);
        const rt = pmrem.fromScene(envScene, 0.03);
        scene.environment = rt.texture;
        pmrem.dispose();
      } catch (e) { /* reflection env optional */ }

      camera = new THREE.PerspectiveCamera(28, ASPECT, 0.1, 60);
      setBuffer(512);
      ready = true;
      return true;
    } catch (e) {
      disabled = true;
      return false;
    }
  }

  function unmount() {
    if (mounted) {
      scene.remove(mounted);
      if (Factory && Factory.disposeGroup) Factory.disposeGroup(mounted);
      mounted = null;
    }
    showroomRoot = null;
    showroomKey = '';
  }

  function enableShadows(root) {
    root.traverse(o => {
      if (o.isMesh && o.material && !o.material.transparent) o.castShadow = true;
    });
  }

  function frame(isBike, view) {
    const zoom = isBike ? 0.62 : 0.94;
    const targetY = isBike ? 0.70 : 0.62;
    if (view === 'front') camera.position.set(3.2, 1.7, -4.5).multiplyScalar(zoom);
    else camera.position.set(-3.2, 1.72, 4.5).multiplyScalar(zoom);
    if (isBike) camera.position.y = 1.0;
    camera.lookAt(0, targetY, 0);
    camera.updateMatrixWorld(true);
  }

  function renderModel(root, isBike, view, angle) {
    unmount();
    enableShadows(root);
    root.rotation.y = angle || 0;
    scene.add(root);
    mounted = root;
    frame(isBike, view);
    renderer.render(scene, camera);
  }

  function renderShowroom(vehId, isBike, look, angle) {
    const key = [vehId, isBike ? 'B' : 'C', look.paint, look.neon,
      look.rimIdx, look.spoilerIdx, look.exhaustIdx].join('|');
    if (key !== showroomKey || !showroomRoot) {
      unmount();
      showroomRoot = Factory.create({ id: vehId, type: isBike ? 'BIKE' : 'CAR', color: look.paint }, look);
      enableShadows(showroomRoot);
      showroomKey = key;
      scene.add(showroomRoot);
      mounted = showroomRoot;
    }
    showroomRoot.rotation.y = angle || 0;
    frame(isBike, 'front');
    renderer.render(scene, camera);
  }

  function fallbackId(isBike, seed) {
    const list = isBike ? BIKE_IDS : CAR_IDS;
    return list[Math.abs(seed | 0) % list.length];
  }

  function sprite(o, vehId, isBike, view, look, pxW) {
    const res = Math.round(pxW / 64);
    const key = [vehId, isBike ? 'B' : 'C', view, look.paint, look.neon,
      look.rimIdx, look.spoilerIdx, look.exhaustIdx, o.isPolice ? 1 : 0, o.nitro ? 1 : 0, res].join('|');
    const hit = cache.get(key);
    if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
    setBuffer(res * 64);
    const root = Factory.create({ id: vehId, type: isBike ? 'BIKE' : 'CAR', color: look.paint },
      Object.assign({}, look, { police: !!o.isPolice }));
    if (o.nitro) for (const f of root.userData.flames || []) f.visible = true;
    renderModel(root, isBike, view, 0);
    const snap = document.createElement('canvas');
    snap.width = bufW; snap.height = bufH;
    snap.getContext('2d').drawImage(renderer.domElement, 0, 0);
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
    cache.set(key, snap);
    return snap;
  }

  function draw(ctx, o) {
    if (!init()) return false;
    o = o || {};
    const isBike = !!o.isBike;
    const vehId = o.vehId || fallbackId(isBike, o.seed || 0);
    const look = {
      paint: o.bodyColor || '#ff1e38',
      neon: o.neonColor || '#00f0ff',
      rimIdx: o.rimIdx | 0,
      spoilerIdx: o.spoilerIdx | 0,
      exhaustIdx: o.exhaustIdx | 0
    };
    const scale = o.scale != null ? o.scale : 1;
    const showroom = !!o.showroom;
    const view = showroom ? 'front' : 'rear';
    const dw = (isBike ? 158 : 212) * scale;
    const dh = dw / ASPECT;
    const pxW = dw * dpr();

    ctx.save();
    ctx.translate(o.cx || 0, o.cy || 0);
    ctx.rotate(o.lean || 0);

    // Ground shadow + neon underglow pool
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(0, 14 * scale, dw * 0.36, 7 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = look.neon;
    ctx.beginPath();
    ctx.ellipse(0, 12 * scale, dw * 0.30, 5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (showroom) {
      setBuffer(pxW);
      renderShowroom(vehId, isBike, look, o.angle || 0);
      ctx.drawImage(renderer.domElement, -dw / 2, -dh + 22 * scale, dw, dh);
    } else {
      const img = sprite(o, vehId, isBike, view, look, pxW);
      ctx.drawImage(img, -dw / 2, -dh + 20 * scale, dw, dh);
    }
    ctx.restore();
    return true;
  }

  function clearCache() { cache.clear(); }

  window.VehicleRenderer = { init, draw, clearCache };
})();
