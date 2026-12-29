/* ============================================================================
   RAFTAAR 3D — Full WebGL race engine
   Golden-hour sky shader with clouds + PMREM reflections, one sun with soft
   shadow mapping that follows the player, loft cars, closed-loop circuits with
   instanced crowds/trees/fences, racing-line AI grid, sparks & tyre smoke,
   bloom, god rays and camera motion blur (player car stays sharp).
   Classic script (no modules). Requires THREE, RT_Textures, RT_CarLoft,
   RT_Track, RT_AI, RT_FX.
   ============================================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  if (!T || !window.RT_FX || !window.RT_Track || !window.RT_CarLoft) {
    window.RT_Engine = {
      available: false, start: function () { return false; }, stop: function () {},
      frame: function () {}, setQualityMode: function () {}, getQuality: function () { return '2D'; },
      burst: function () {}, kick: function () {}, sampleInto: function () {}, isRunning: function () { return false; }
    };
    return;
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const X_TO_M = window.RT_Track.X_TO_M || 7.0;

  /* ------------------------------ THEMES ---------------------------------- */
  const TRACK_THEMES = {
    mumbai: {
      top: '#101d44', mid: '#7d3f6b', horizon: '#ff9e58', sun: '#ffe0a0', cloudLit: '#ffcf9e', cloudDark: '#5a3560',
      fog: 0xe89a62, fogDensity: 0.00185, sunDir: [-0.55, 0.155, -0.82], sunLight: 0xffc07a,
      hemiSky: 0xffd6a4, hemiGround: 0x2e2a32, fill: 0x7fa8ff, exposure: 1.12, cloudAmt: 1.0, bg: 0x1a1320
    },
    delhi: {
      top: '#151238', mid: '#8a3d63', horizon: '#ff8f4d', sun: '#ffd998', cloudLit: '#ffc58f', cloudDark: '#4d2f5e',
      fog: 0xe08a58, fogDensity: 0.00195, sunDir: [-0.42, 0.145, -0.9], sunLight: 0xffb870,
      hemiSky: 0xffcfa0, hemiGround: 0x2d2830, fill: 0x8f8cff, exposure: 1.1, cloudAmt: 0.92, bg: 0x150f22
    },
    ladakh: {
      top: '#1a2a52', mid: '#8a5a78', horizon: '#ffc07a', sun: '#fff0c8', cloudLit: '#ffe3c2', cloudDark: '#6a5578',
      fog: 0xe6b48a, fogDensity: 0.0019, sunDir: [-0.62, 0.19, -0.76], sunLight: 0xffd49a,
      hemiSky: 0xffe2c4, hemiGround: 0x4a4550, fill: 0x94b8ff, exposure: 1.1, cloudAmt: 0.85, bg: 0x1b1626
    },
    jaipur: {
      top: '#2a1c4a', mid: '#a1485a', horizon: '#ffa34a', sun: '#ffe2a6', cloudLit: '#ffd29a', cloudDark: '#6b3a4e',
      fog: 0xec9c5e, fogDensity: 0.00205, sunDir: [-0.48, 0.14, -0.86], sunLight: 0xffb86a,
      hemiSky: 0xffd5a6, hemiGround: 0x4a3a30, fill: 0x9a9cff, exposure: 1.13, cloudAmt: 0.8, bg: 0x201322
    },
    tokyo: {
      top: '#0f1438', mid: '#6b366e', horizon: '#ff7d5a', sun: '#ffd6a2', cloudLit: '#ffb894', cloudDark: '#3f2a5c',
      fog: 0xd98568, fogDensity: 0.0019, sunDir: [-0.38, 0.15, -0.91], sunLight: 0xffb478,
      hemiSky: 0xffc9a8, hemiGround: 0x262a36, fill: 0x6f8cff, exposure: 1.1, cloudAmt: 0.95, bg: 0x120f22
    },
    dubai: {
      top: '#1c2c5c', mid: '#b8625c', horizon: '#ffb45e', sun: '#ffe8b4', cloudLit: '#ffd8a6', cloudDark: '#6d4c60',
      fog: 0xf0aa6c, fogDensity: 0.00175, sunDir: [-0.6, 0.16, -0.78], sunLight: 0xffc27a,
      hemiSky: 0xffdcb2, hemiGround: 0x4b3d34, fill: 0x8cb0ff, exposure: 1.14, cloudAmt: 0.72, bg: 0x1e1526
    }
  };

  /* ------------------------------ SKY SHADER ------------------------------ */
  const SKY_VERT = [
    'varying vec3 vDir;',
    'void main() {',
    '  vDir = normalize(position);',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '}'
  ].join('\n');
  const SKY_FRAG = [
    'uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uSunColor;',
    'uniform vec3 uCloudLit; uniform vec3 uCloudDark; uniform vec3 uSunDir;',
    'uniform float uTime; uniform float uCloudAmt;',
    'varying vec3 vDir;',
    'float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }',
    'float vnoise(vec2 p) {',
    '  vec2 i = floor(p); vec2 f = fract(p);',
    '  f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);',
    '}',
    'float fbm(vec2 p) {',
    '  float v = 0.0; float a = 0.5;',
    '  for (int i = 0; i < 3; i++) { v += a * vnoise(p); p = p * 2.03 + vec2(7.1, 3.7); a *= 0.5; }',
    '  return v;',
    '}',
    'void main() {',
    '  vec3 d = normalize(vDir);',
    '  float h = max(d.y, -0.08);',
    '  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.30, h));',
    '  col = mix(col, uTop, smoothstep(0.22, 0.9, h));',
    '  vec3 sd3 = normalize(uSunDir);',
    '  float sd = max(dot(d, sd3), 0.0);',
    '  col += uSunColor * pow(sd, 6.0) * 0.32;',
    '  col += uSunColor * pow(sd, 42.0) * 0.55;',
    '  float disc = smoothstep(0.99905, 0.99955, sd);',
    '  col = mix(col, uSunColor * 2.2, disc);',
    '  vec2 cp = d.xz / max(0.09, d.y + 0.22);',
    '  cp = cp * 0.92 + vec2(uTime * 0.006, uTime * 0.0025);',
    '  float n = fbm(cp * 1.3);',
    '  float n2 = fbm(cp * 2.8 + vec2(4.1, 2.3));',
    '  float cov = smoothstep(0.47, 0.76, n * 0.7 + n2 * 0.3) * uCloudAmt;',
    '  cov *= smoothstep(0.015, 0.16, d.y) * (1.0 - smoothstep(0.72, 1.0, d.y) * 0.55);',
    '  vec3 ccol = mix(uCloudDark, uCloudLit, smoothstep(0.32, 0.92, n2 + sd * 0.5));',
    '  ccol += uSunColor * pow(sd, 9.0) * 0.55;',
    '  col = mix(col, ccol, cov);',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  /* ------------------------------ STATE ----------------------------------- */
  let renderer = null, postfx = null, scene = null, camera = null, canvas = null;
  let inited = false, failed = false, running = false;
  let skyMat = null, skyMesh = null, sunLight = null, hemiLight = null, fillLight = null;
  let trackGroup = null, trackId = null, trackInfo = null, theme = null;
  let envCache = {};
  let playerCar = null, rivalCars = [];
  let sparks = null, smoke = null, weather = null;
  let getState = null, callbacks = {};
  let qualityMode = 'auto';
  let qualityLevel = 1;
  let onQualityChange = null;
  let viewW = 1, viewH = 1, pixelRatio = 1, dprCap = 1.6;
  let time = 0, camFov = 62, sunDirV = new T.Vector3(-0.55, 0.16, -0.82).normalize();
  let camReady = false;
  let fpsTimer = 0, fpsFrames = 0, curFps = 60, lowStreak = 0, highStreak = 0;
  let touchDevice = false;
  let playerWheelAngle = 0, lastSpeed = 0, accelSmooth = 0, flashVal = 0;
  let lastPlayerPos = new T.Vector3(), camShake = 0;

  const smp = { x: 0, z: 0, tx: 0, tz: 0, sx: 0, sz: 0, k: 0 };
  const smpB = { x: 0, z: 0, tx: 0, tz: 0, sx: 0, sz: 0, k: 0 };
  const vUp = new T.Vector3(0, 1, 0);
  const vTan = new T.Vector3(), vSide = new T.Vector3(), vLeft = new T.Vector3();
  const vPos = new T.Vector3(), vLook = new T.Vector3(), vTmp = new T.Vector3(), vTmp2 = new T.Vector3();
  const baseMat = new T.Matrix4(), quat = new T.Quaternion(), qYaw = new T.Quaternion();
  const camLook = new T.Vector3();

  function setLayerRecursive(obj, layer) {
    obj.traverse(o => { o.layers.set(layer); });
  }
  function disposeCar(car) {
    if (!car) return;
    if (car.userData && car.userData.factory && car.userData.factoryRoot && window.CarFactory && window.CarFactory.disposeGroup) {
      window.CarFactory.disposeGroup(car.userData.factoryRoot);
      return;
    }
    const shared = window.RT_CarLoft.sharedMats ? window.RT_CarLoft.sharedMats() : {};
    const sharedList = Object.keys(shared).map(k => shared[k]);
    const mats = [];
    car.traverse(o => {
      if (o.isMesh || o.isPoints) {
        if (o.geometry) o.geometry.dispose();
        const m = o.material;
        if (Array.isArray(m)) m.forEach(x => mats.push(x));
        else if (m) mats.push(m);
      }
    });
    for (const m of mats) {
      if (m && sharedList.indexOf(m) < 0) m.dispose();
    }
  }
  function disposeTrack() {
    if (!trackGroup) return;
    scene.remove(trackGroup);
    const transient = trackGroup.userData.transientMats || [];
    trackGroup.traverse(o => {
      if (o.isMesh || o.isPoints) {
        if (o.geometry) o.geometry.dispose();
        if (o.material && transient.indexOf(o.material) >= 0) o.material.dispose();
      }
    });
    trackGroup = null;
    trackId = null;
  }

  /* ------------------------------ INIT ------------------------------------ */
  function init() {
    if (inited) return true;
    if (failed) return false;
    canvas = document.getElementById('race-canvas');
    if (!canvas) { failed = true; return false; }
    try {
      touchDevice = (navigator.maxTouchPoints || 0) > 0;
      renderer = new T.WebGLRenderer({ canvas: canvas, antialias: !touchDevice, alpha: false, stencil: false, powerPreference: 'high-performance' });
    } catch (e) {
      console.warn('[RT_Engine] WebGL unavailable, using 2D fallback', e);
      failed = true;
      return false;
    }
    try {
      renderer.outputEncoding = T.LinearEncoding || T.sRGBEncoding;
      renderer.toneMapping = T.NoToneMapping;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      renderer.setClearColor(0x1a1320, 1);

      scene = new T.Scene();
      scene.fog = new T.FogExp2(0xe89a62, 0.00185);
      camera = new T.PerspectiveCamera(62, 16 / 9, 0.12, 950);
      camera.position.set(0, 3, -8);
      camera.layers.enable(0);
      camera.layers.enable(1);

      postfx = new window.RT_FX.PostFX(renderer);

      sunLight = new T.DirectionalLight(0xffc07a, 2.75);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.left = -38;
      sunLight.shadow.camera.right = 38;
      sunLight.shadow.camera.top = 38;
      sunLight.shadow.camera.bottom = -38;
      sunLight.shadow.camera.near = 5;
      sunLight.shadow.camera.far = 170;
      sunLight.shadow.bias = -0.0006;
      sunLight.shadow.normalBias = 0.035;
      if (sunLight.shadow.camera.layers) sunLight.shadow.camera.layers.enable(1);
      sunLight.shadow.camera.updateProjectionMatrix();
      scene.add(sunLight);
      scene.add(sunLight.target);

      hemiLight = new T.HemisphereLight(0xffd6a4, 0x2e2a32, 0.8);
      scene.add(hemiLight);
      fillLight = new T.DirectionalLight(0x7fa8ff, 0.42);
      fillLight.position.set(-40, 30, 40);
      scene.add(fillLight);
      // The player car is rendered on layer 1 (sharp pass for motion blur); lights
      // must be visible on that layer too or the player pass would be unlit.
      sunLight.layers.enable(1);
      hemiLight.layers.enable(1);
      fillLight.layers.enable(1);

      skyMat = new T.ShaderMaterial({
        uniforms: {
          uTop: { value: new T.Color('#101d44') },
          uMid: { value: new T.Color('#7d3f6b') },
          uHorizon: { value: new T.Color('#ff9e58') },
          uSunColor: { value: new T.Color('#ffe0a0') },
          uCloudLit: { value: new T.Color('#ffcf9e') },
          uCloudDark: { value: new T.Color('#5a3560') },
          uSunDir: { value: sunDirV.clone() },
          uTime: { value: 0 },
          uCloudAmt: { value: 1.0 }
        },
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: T.BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
        toneMapped: false
      });
      skyMesh = new T.Mesh(new T.SphereGeometry(1, 32, 18), skyMat);
      skyMesh.scale.setScalar(880);
      skyMesh.renderOrder = -100;
      skyMesh.frustumCulled = false;
      scene.add(skyMesh);

      // particle pools
      sparks = new window.RT_FX.ParticleSystem(scene, 320, { additive: true });
      smoke = new window.RT_FX.ParticleSystem(scene, 260, { additive: false });

      window.addEventListener('resize', onResize);
      canvas.addEventListener('webglcontextlost', function (ev) {
        ev.preventDefault();
        running = false;
        if (callbacks && callbacks.onContextLost) callbacks.onContextLost();
      });
      inited = true;
      return true;
    } catch (e) {
      console.warn('[RT_Engine] init error', e);
      failed = true;
      return false;
    }
  }

  function onResize() {
    if (!inited) return;
    resize();
  }

  function resize() {
    if (!renderer) return;
    const w = Math.max(2, canvas.clientWidth || window.innerWidth || 640);
    const h = Math.max(2, canvas.clientHeight || window.innerHeight || 360);
    pixelRatio = Math.min(window.devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    viewW = w; viewH = h;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    postfx.setSize(Math.floor(w * pixelRatio), Math.floor(h * pixelRatio));
  }

  /* ------------------------------ ENV MAP --------------------------------- */
  function linColor(hex) {
    // ColorManagement.legacyMode = false already converts sRGB hex -> linear.
    return new T.Color(hex);
  }
  function applySkyTheme(th) {
    const u = skyMat.uniforms;
    u.uTop.value.copy(linColor(th.top));
    u.uMid.value.copy(linColor(th.mid));
    u.uHorizon.value.copy(linColor(th.horizon));
    u.uSunColor.value.copy(linColor(th.sun));
    u.uCloudLit.value.copy(linColor(th.cloudLit));
    u.uCloudDark.value.copy(linColor(th.cloudDark));
    sunDirV.set(th.sunDir[0], th.sunDir[1], th.sunDir[2]).normalize();
    u.uSunDir.value.copy(sunDirV);
    u.uCloudAmt.value = th.cloudAmt != null ? th.cloudAmt : 1;
    sunLight.color.set(th.sunLight);
    sunLight.intensity = 2.75;
    hemiLight.color.set(th.hemiSky);
    hemiLight.groundColor.set(th.hemiGround);
    hemiLight.intensity = 0.82;
    fillLight.color.set(th.fill || 0x7fa8ff);
    fillLight.intensity = 0.42;
    scene.fog = new T.FogExp2(th.fog, th.fogDensity || 0.0018);
  }
  function buildEnv(trackKey, th) {
    try {
      const envScene = new T.Scene();
      const mat = skyMat.clone();
      const u = mat.uniforms;
      u.uTop.value.copy(linColor(th.top));
      u.uMid.value.copy(linColor(th.mid));
      u.uHorizon.value.copy(linColor(th.horizon));
      u.uSunColor.value.copy(linColor(th.sun));
      u.uCloudLit.value.copy(linColor(th.cloudLit));
      u.uCloudDark.value.copy(linColor(th.cloudDark));
      u.uSunDir.value.copy(sunDirV);
      u.uCloudAmt.value = (th.cloudAmt || 1) * 0.9;
      mat.depthTest = true;
      const dome = new T.Mesh(new T.SphereGeometry(10, 24, 12), mat);
      envScene.add(dome);
      const groundMat = new T.MeshBasicMaterial({ color: linColor('#3a3028') });
      const ground = new T.Mesh(new T.SphereGeometry(9, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), groundMat);
      ground.material.side = T.BackSide;
      envScene.add(ground);
      const pmrem = new T.PMREMGenerator(renderer);
      const rt = pmrem.fromScene(envScene, 0.035, 0.1, 60);
      pmrem.dispose();
      dome.geometry.dispose(); mat.dispose(); ground.geometry.dispose(); groundMat.dispose();
      envCache[trackKey] = rt;
      return rt.texture;
    } catch (e) {
      console.warn('[RT_Engine] env generation skipped', e);
      return null;
    }
  }

  /* ------------------------------ CARS ------------------------------------ */
  // Build the player car from the same CarFactory model the showroom/garage draws
  // (GLB clone when loaded, procedural per-vehicle model otherwise) so the car you
  // pick in the lobby is the exact car you drive in the race. Falls back to the
  // lightweight loft car only if CarFactory is not present.
  function buildPlayerCar(p) {
    const F = window.CarFactory;
    if (F && F.create) {
      try {
        const isBike = p.type === 'BIKE';
        const veh = { id: p.id || 'falcon_gt', type: isBike ? 'BIKE' : 'CAR', color: p.paint || '#ff1e38' };
        const model = F.create(veh, {
          paint: p.paint || '#ff1e38', neon: p.neon || '#00f0ff',
          rimIdx: p.rimStyle || 0, spoilerIdx: p.spoilerStyle || 0, exhaustIdx: p.exhaustStyle || 0,
          number: p.number != null ? p.number : 7
        });
        if (model) {
          const root = new T.Group();
          const chassisGroup = new T.Group();
          const flip = new T.Group();
          flip.rotation.y = Math.PI; // CarFactory models face -Z, the track expects +Z forward
          flip.add(model);
          chassisGroup.add(flip);
          root.add(chassisGroup);
          const ud = model.userData || {};
          const wheels = [];
          for (const w of (ud.wheels || [])) wheels.push({ spin: w, steer: null });
          for (const pv of (ud.frontPivots || [])) {
            const fw = pv.children && pv.children[0];
            if (fw) wheels.push({ spin: fw, steer: pv });
          }
          root.userData = {
            kind: ud.kind || (isBike ? 'bike' : 'car'),
            isBike,
            factory: true,
            factoryRoot: model,
            spinSign: -1,
            chassis: chassisGroup,
            wheels,
            flames: ud.flames || [],
            wheelR: ud.wheelRadius || 0.35,
            tailMats: ud.tailMats || [],
            paintMats: ud.paintMats || [],
            neonMats: ud.neonMats || [],
            headGlow: null,
            neonMesh: null
          };
          return root;
        }
      } catch (e) {
        console.warn('[RT_Engine] CarFactory player failed, using loft fallback', e);
      }
    }
    return window.RT_CarLoft.createCar({
      id: p.id || 'falcon_gt', type: p.type || 'CAR', paint: p.paint || '#ff1e38', neon: p.neon || '#00f0ff',
      isPlayer: true, isPolice: false, rimStyle: p.rimStyle || 0, spoilerStyle: p.spoilerStyle || 0,
      number: p.number != null ? p.number : 7
    });
  }

  function buildCars(opts) {
    const p = opts.player || {};
    playerCar = buildPlayerCar(p);
    setLayerRecursive(playerCar, 1);
    playerCar.traverse(o => {
      if (o.isMesh) {
        const m = o.material;
        const isFx = m && (m.transparent || m.blending === T.AdditiveBlending);
        if (!isFx) o.castShadow = true;
      }
    });
    scene.add(playerCar);

    rivalCars = [];
    const rivalCarIds = ['venom_x', 'phantom_s', 'blaze_r', 'night_viper', 'storm_falcon', 'inferno_gtr', 'apex_one', 'hyperion_x'];
    const rivalBikeIds = ['falcon_600', 'viper_r1', 'ghost_1000rr', 'hyper_1300'];
    (opts.rivals || []).forEach((r, i) => {
      const isBike = !!r.isBike;
      const id = isBike ? rivalBikeIds[i % rivalBikeIds.length] : rivalCarIds[i % rivalCarIds.length];
      const car = window.RT_CarLoft.createCar({
        id: id, type: isBike ? 'BIKE' : 'CAR',
        paint: r.isPolice ? '#eef2f7' : (r.color || '#00d4ff'),
        neon: r.isPolice ? '#3b82f6' : (r.color || '#00d4ff'),
        isPlayer: false, isPolice: !!r.isPolice, rimStyle: 1, spoilerStyle: i % 3, number: i + 2
      });
      setLayerRecursive(car, 0);
      car.traverse(o => {
        if (o.isMesh) {
          const m = o.material;
          const isFx = m && (m.transparent || m.blending === T.AdditiveBlending);
          if (!isFx) o.castShadow = true;
        }
      });
      car.userData.rivalIndex = i;
      car.userData.steerVis = 0;
      car.userData.prevX = r.x || 0;
      car.userData.spinAngle = 0;
      car.matrixAutoUpdate = true;
      scene.add(car);
      rivalCars.push(car);
    });
  }
  function disposeCars() {
    if (playerCar) { scene.remove(playerCar); disposeCar(playerCar); playerCar = null; }
    for (const c of rivalCars) { scene.remove(c); disposeCar(c); }
    rivalCars = [];
  }

  /* ------------------------------ QUALITY --------------------------------- */
  function qualityLabel() {
    if (qualityMode === 'performance' || qualityLevel === 0) return 'PERFORMANCE';
    if (qualityLevel === 1) return 'BALANCED';
    return 'CINEMATIC';
  }
  function applyQuality(level) {
    qualityLevel = clamp(level, 0, 2);
    let shadowSize;
    if (qualityMode === 'performance' || qualityLevel === 0) {
      dprCap = 0.72; shadowSize = 0; postfx.enabled = { bloom: false, rays: false, motion: false };
    } else if (qualityLevel === 1) {
      dprCap = 1.0; shadowSize = 1024; postfx.enabled = { bloom: true, rays: false, motion: false };
    } else {
      dprCap = 1.5; shadowSize = 2048; postfx.enabled = { bloom: true, rays: true, motion: true };
    }
    if (renderer && renderer.shadowMap) renderer.shadowMap.enabled = shadowSize > 0;
    if (sunLight) {
      // Shadow map pass is the biggest cost on phones: skip it in performance mode.
      sunLight.castShadow = shadowSize > 0;
      if (shadowSize > 0 && sunLight.shadow.mapSize.x !== shadowSize) {
        sunLight.shadow.mapSize.set(shadowSize, shadowSize);
        if (sunLight.shadow.map) {
          sunLight.shadow.map.dispose();
          sunLight.shadow.map = null;
        }
      } else if (shadowSize === 0 && sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }
    resize();
    if (onQualityChange) onQualityChange(qualityLabel(), qualityLevel, curFps);
  }
  function setQualityMode(mode, cb) {
    if (mode !== 'auto' && mode !== 'full' && mode !== 'performance') mode = 'auto';
    qualityMode = mode;
    if (cb) onQualityChange = cb;
    if (!inited) return;
    if (mode === 'performance') applyQuality(0);
    else if (mode === 'full') applyQuality(2);
    else applyQuality(touchDevice ? 0 : 2);
  }

  /* ------------------------------ START ----------------------------------- */
  function start(opts) {
    if (!init()) return false;
    opts = opts || {};
    getState = opts.getState;
    callbacks = opts.callbacks || {};
    if (opts.onQuality) onQualityChange = opts.onQuality;
    if (opts.qualityMode) qualityMode = opts.qualityMode;

    const tid = opts.trackId || 'mumbai';
    if (trackId !== tid || !trackGroup) {
      disposeTrack();
      trackId = tid;
      trackInfo = window.RT_Track.getInfo(tid);
      trackGroup = window.RT_Track.build(tid);
      scene.add(trackGroup);
    } else {
      trackInfo = window.RT_Track.getInfo(tid);
    }
    theme = TRACK_THEMES[tid] || TRACK_THEMES.mumbai;
    applySkyTheme(theme);
    scene.environment = envCache[tid] ? envCache[tid].texture : buildEnv(tid, theme);
    scene.environment = scene.environment || null;

    if (weather) {
      if (weather.points) {
        scene.remove(weather.points);
        if (weather.points.geometry) weather.points.geometry.dispose();
        if (weather.points.material) weather.points.material.dispose();
      }
      weather = null;
    }
    weather = new window.RT_FX.WeatherSystem(scene, opts.weather || 'CLEAR');

    disposeCars();
    buildCars(opts);

    time = 0; camReady = false; camFov = 62; playerWheelAngle = 0; lastSpeed = 0; accelSmooth = 0;
    flashVal = 0; lowStreak = 0; highStreak = 0; fpsTimer = 0; fpsFrames = 0;

    // reset particle pools
    sparks.count = 0; smoke.count = 0;

    canvas.classList.remove('hidden');
    if (qualityMode === 'performance') applyQuality(0);
    else if (qualityMode === 'full') applyQuality(2);
    else applyQuality(touchDevice ? 0 : 2);

    running = true;
    return true;
  }

  function stop() {
    running = false;
    getState = null;
    callbacks = {};
    if (canvas) canvas.classList.add('hidden');
    if (playerCar) playerCar.visible = false;
    disposeCars();
    if (weather) {
      if (weather.points) {
        scene.remove(weather.points);
        if (weather.points.geometry) weather.points.geometry.dispose();
        if (weather.points.material) weather.points.material.dispose();
      }
      weather = null;
    }
  }

  /* ------------------------------ HELPERS --------------------------------- */
  function placeOnTrack(car, info, s, xNorm, yLift, steerYaw, roll, pitch, dt, speed, st) {
    window.RT_Track.sampleInto(info, s, smp);
    const latM = xNorm * X_TO_M;
    vPos.set(smp.x + smp.sx * latM, 0.02 + yLift, smp.z + smp.sz * latM);
    vTan.set(smp.tx, 0, smp.tz);
    vSide.set(smp.sx, 0, smp.sz);
    vLeft.copy(vSide).negate();
    baseMat.makeBasis(vLeft, vUp, vTan);
    quat.setFromRotationMatrix(baseMat);
    if (steerYaw) {
      qYaw.setFromAxisAngle(vUp, -steerYaw);
      quat.premultiply(qYaw);
    }
    car.position.copy(vPos);
    car.quaternion.copy(quat);
    const ud = car.userData;
    if (ud.chassis) {
      ud.chassis.rotation.z = roll || 0;
      ud.chassis.rotation.x = pitch || 0;
    }
    // wheels
    ud.spinAngle = (ud.spinAngle || 0) + (speed * 0.42 / (ud.wheelR || 0.34)) * dt;
    const wheels = ud.wheels || [];
    for (let i = 0; i < wheels.length; i++) {
      const w = wheels[i];
      if (w.spin) w.spin.rotation.x = ud.spinAngle * (ud.spinSign || 1);
      if (w.steer) w.steer.rotation.y = -steerYaw * 0.85;
    }
    // nitro flames
    const flames = ud.flames || [];
    const nitroOn = !!(st && st.nitroActive);
    for (let i = 0; i < flames.length; i++) {
      flames[i].visible = nitroOn;
      if (nitroOn) {
        const sc = 0.85 + Math.random() * 0.45;
        flames[i].scale.set(1, sc, 1);
      }
    }
    return { x: vPos.x, y: vPos.y, z: vPos.z, tx: vTan.x, tz: vTan.z, sx: vSide.x, sz: vSide.z };
  }

  function burst(type) {
    if (!running || !playerCar || !trackInfo) return;
    const s = sparks;
    const p = playerCar.position, t = playerCar.userData._lastTan || vTan;
    if (type === 'sparks' || type === 'crash') {
      for (let i = 0; i < 46; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 4 + Math.random() * 10;
        s.emit({
          x: p.x + (Math.random() - 0.5) * 1.4, y: 0.25 + Math.random() * 0.5, z: p.z + (Math.random() - 0.5) * 1.4,
          vx: Math.cos(a) * sp + (t.x || 0) * 6, vy: 1 + Math.random() * 5, vz: Math.sin(a) * sp + (t.z || 0) * 6,
          life: 0.3 + Math.random() * 0.45, size: 0.10 + Math.random() * 0.09, sizeEnd: 0.02,
          r: 1.0, g: 0.55 + Math.random() * 0.35, b: 0.12 + Math.random() * 0.2, alpha: 1, gravity: 11, drag: 0.5
        });
      }
      camShake = Math.max(camShake, 0.55);
      flashVal = Math.max(flashVal, 0.1);
    }
    if (type === 'smoke' || type === 'crash') {
      for (let i = 0; i < 12; i++) emitTyreSmoke(1.15, 0.85);
    }
  }

  function emitTyreSmoke(sideSign, density) {
    if (!playerCar || !smoke) return;
    const p = playerCar.position;
    const t = playerCar.userData._lastTan || vTan;
    const sd = playerCar.userData._lastSide || vSide;
    const dark = playerCar.userData._offroad;
    const col = dark ? 0.62 : 0.88;
    const side = sideSign || (Math.random() < 0.5 ? -1 : 1);
    const rx = p.x - t.x * 1.25 + sd.x * side * 0.82;
    const rz = p.z - t.z * 1.25 + sd.z * side * 0.82;
    smoke.emit({
      x: rx + (Math.random() - 0.5) * 0.25, y: 0.18 + Math.random() * 0.12, z: rz + (Math.random() - 0.5) * 0.25,
      vx: -t.x * (1.4 + Math.random() * 2.2) + sd.x * side * (0.5 + Math.random()),
      vy: 0.5 + Math.random() * 1.1,
      vz: -t.z * (1.4 + Math.random() * 2.2) + sd.z * side * (0.5 + Math.random()),
      life: 0.75 + Math.random() * 0.7, size: 0.45 + Math.random() * 0.3, sizeEnd: 2.1 + Math.random() * 1.3,
      r: dark ? 0.72 : col, g: dark ? 0.58 : col, b: dark ? 0.44 : col + 0.03,
      alpha: (dark ? 0.5 : 0.38) * (density || 1), gravity: -0.45, drag: 1.35
    });
  }
  function emitSpark(sideSign) {
    if (!playerCar || !sparks) return;
    const p = playerCar.position;
    const t = playerCar.userData._lastTan || vTan;
    const sd = playerCar.userData._lastSide || vSide;
    const side = sideSign || (Math.random() < 0.5 ? -1 : 1);
    sparks.emit({
      x: p.x - t.x * 1.4 + sd.x * side * (0.55 + Math.random() * 0.35),
      y: 0.10 + Math.random() * 0.12,
      z: p.z - t.z * 1.4 + sd.z * side * (0.55 + Math.random() * 0.35),
      vx: -t.x * (3 + Math.random() * 4) + (Math.random() - 0.5) * 4,
      vy: 0.8 + Math.random() * 2.8,
      vz: -t.z * (3 + Math.random() * 4) + (Math.random() - 0.5) * 4,
      life: 0.22 + Math.random() * 0.3, size: 0.075 + Math.random() * 0.06, sizeEnd: 0.015,
      r: 1.0, g: 0.62 + Math.random() * 0.3, b: 0.16 + Math.random() * 0.2, alpha: 1, gravity: 8.5, drag: 0.4
    });
  }

  function emitNitroEmber() {
    if (!playerCar || !sparks) return;
    const p = playerCar.position;
    const t = playerCar.userData._lastTan || vTan;
    const sd = playerCar.userData._lastSide || vSide;
    const side = Math.random() < 0.5 ? -1 : 1;
    sparks.emit({
      x: p.x - t.x * 2.2 + sd.x * side * 0.42, y: 0.34, z: p.z - t.z * 2.2 + sd.z * side * 0.42,
      vx: -t.x * (6 + Math.random() * 5) + (Math.random() - 0.5) * 1.6, vy: 0.3 + Math.random() * 1.2,
      vz: -t.z * (6 + Math.random() * 5) + (Math.random() - 0.5) * 1.6,
      life: 0.2 + Math.random() * 0.22, size: 0.10 + Math.random() * 0.09, sizeEnd: 0.02,
      r: 0.35, g: 0.8, b: 1.0, alpha: 0.95, gravity: -1.2, drag: 1.2
    });
  }

  // Damaged engine (>70%) — thick grey smoke pouring from the hood
  function emitEngineSmoke() {
    if (!playerCar || !smoke) return;
    const p = playerCar.position;
    const t = playerCar.userData._lastTan || vTan;
    smoke.emit({
      x: p.x + t.x * 1.25 + (Math.random() - 0.5) * 0.35, y: 0.78 + Math.random() * 0.2, z: p.z + t.z * 1.25 + (Math.random() - 0.5) * 0.35,
      vx: -t.x * (1.0 + Math.random() * 1.6) + (Math.random() - 0.5) * 0.9,
      vy: 1.1 + Math.random() * 1.1,
      vz: -t.z * (1.0 + Math.random() * 1.6) + (Math.random() - 0.5) * 0.9,
      life: 0.55 + Math.random() * 0.55, size: 0.26 + Math.random() * 0.12, sizeEnd: 1.5 + Math.random() * 0.8,
      r: 0.16, g: 0.17, b: 0.2, alpha: 0.5, gravity: -1.1, drag: 1.25
    });
  }

  /* ------------------------------ FRAME ----------------------------------- */
  function frame(dt, rawDt) {
    if (!running || !getState || !renderer) return;
    const realDt = Math.min(0.25, Math.max(0.001, rawDt != null ? rawDt : (dt || 0.016)));
    dt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    const st = getState();
    if (!st) return;
    time += dt;

    const info = trackInfo;
    const L = info.length;
    const speedN = clamp(st.speed / 320, 0, 1.35);

    /* ---- player car placement ---- */
    const sPlayer = ((st.z % L) + L) % L;
    const steer = clamp(st.steerSm != null ? st.steerSm : (st.steer || 0), -1, 1);
    const heading = clamp(st.heading || 0, -0.75, 0.75);
    const latV = clamp(st.vx || 0, -3, 3);
    const wob = clamp(st.wobble || 0, 0, 1.4);
    const brake = st.braking ? 1 : 0;
    accelSmooth += (((st.speed - lastSpeed) / Math.max(dt, 0.001)) * 0.002 - accelSmooth) * Math.min(1, dt * 6);
    lastSpeed = st.speed;
    const accelVis = clamp(accelSmooth, -1, 1);
    // Steering now visibly yaws + rolls the car; heading comes straight from lateral physics
    const roll = steer * (0.05 + speedN * 0.08) * (st.drifting ? 1.8 : 1) + clamp(latV * 0.035, -0.08, 0.08);
    const pitch = brake * 0.045 + (accelVis > 0 ? -accelVis * 0.022 : 0) - clamp((st.airY || 0) * 0.06, 0, 0.15);
    const wobYaw = Math.sin(time * 38) * wob * (0.05 + speedN * 0.09);
    const yawVis = heading + steer * (0.04 + speedN * 0.035) * (st.drifting ? 0.9 : 1) + wobYaw;
    // engine-smoothed throttle/brake for steering visual
    const pWorld = placeOnTrack(playerCar, info, sPlayer, st.x, clamp(st.airY || 0, 0, 3) * 0.38, yawVis, roll, pitch, dt, st.speed, st);
    playerCar.userData._lastTan = { x: pWorld.tx, z: pWorld.tz };
    playerCar.userData._lastSide = { x: pWorld.sx, z: pWorld.sz };
    playerCar.userData._offroad = !!st.offroad;

    // tail light brake flash
    if (playerCar.userData.tailMats && playerCar.userData.tailMats[0]) {
      playerCar.userData.tailMats[0].color.setHex(brake ? 0xff8794 : 0xff2238);
    }
    if (playerCar.userData.headGlow) playerCar.userData.headGlow.material.opacity = 0.36 + 0.12 * Math.sin(time * 7);
    if (playerCar.userData.neonMesh) {
      playerCar.userData.neonMesh.material.opacity = 0.7 + 0.18 * Math.sin(time * 5.2) + (st.nitroActive ? 0.15 : 0);
    }

    /* ---- rival cars ---- */
    const rivals = st.rivals || [];
    for (let i = 0; i < rivalCars.length && i < rivals.length; i++) {
      const car = rivalCars[i];
      const r = rivals[i];
      const s = ((r.z % L) + L) % L;
      let diff = r.z - st.z;
      diff = ((diff % L) + L) % L;
      if (diff > L / 2) diff -= L;
      const visible = Math.abs(diff) < 320;
      car.visible = visible;
      if (!visible) continue;
      r._prevX = (r._prevX != null ? r._prevX : r.x);
      const vx = clamp((r.x - r._prevX) / Math.max(dt, 0.001), -2, 2);
      car.userData.steerVis += (clamp(vx * 0.5, -1, 1) - car.userData.steerVis) * Math.min(1, dt * 8);
      r._prevX = r.x;
      const yawR = car.userData.steerVis * 0.13;
      const rollR = car.userData.steerVis * 0.045;
      placeOnTrack(car, info, s, r.x, 0, yawR, rollR, 0, dt, r.speed, null);
      if (car.userData.tailMats && car.userData.tailMats[0]) car.userData.tailMats[0].color.setHex(0xff2238);
      if (car.userData.policeMats) {
        const ph = Math.floor(time * 8 + i) % 2;
        car.userData.policeMats[0].color.setHex(ph ? 0xff2b3a : 0x1b2a5c);
        car.userData.policeMats[1].color.setHex(ph ? 0x1b2a5c : 0xff2b3a);
      }
      // police mode: make sure hidden police cars show only police bar colours
    }

    /* ---- particles emission ---- */
    const emitMul = qualityLevel === 0 ? 0.35 : 1;
    const rnd = Math.random;
    const drifting = !!st.drifting && st.speed > 70;
    if (drifting) {
      const n = (dt * 46 * emitMul);
      const steps = Math.floor(n) + (rnd() < n % 1 ? 1 : 0);
      for (let i = 0; i < steps; i++) emitTyreSmoke(rnd() < 0.5 ? -1 : 1, 0.9);
      if (rnd() < dt * 34 * emitMul) emitSpark(rnd() < 0.5 ? -1 : 1);
    }
    if (st.offroad && st.speed > 60) {
      if (rnd() < dt * 26 * emitMul) emitTyreSmoke(rnd() < 0.5 ? -1 : 1, 0.8);
      if (rnd() < dt * 12 * emitMul) emitSpark(rnd() < 0.5 ? -1 : 1);
    }
    if (brake && st.speed > 190 && rnd() < dt * 16 * emitMul) {
      emitSpark(rnd() < 0.5 ? -1 : 1);
    }
    if (st.nitroActive) {
      if (rnd() < dt * 50 * emitMul) emitNitroEmber();
    }
    if ((st.damage || 0) > 70 && st.speed > 25 && rnd() < dt * 24 * emitMul) emitEngineSmoke();
    // minor sparkle when scraping kerb edge at high speed
    if (!st.offroad && Math.abs(st.x) > 0.88 && st.speed > 120 && rnd() < dt * 20 * emitMul) {
      emitSpark(st.x > 0 ? 1 : -1);
    }

    // continuous raindrop / snow / dust weather
    if (weather) weather.update(dt, camera, time);

    /* ---- update sky + lights + shadows ---- */
    skyMesh.position.copy(camera.position);
    skyMat.uniforms.uTime.value = time;
    if (trackGroup && trackGroup.userData.fansUniform) trackGroup.userData.fansUniform.value = time;

    vTmp.copy(playerCar.position);
    sunLight.position.copy(vTmp).addScaledVector(sunDirV, 72);
    sunLight.target.position.copy(vTmp);
    sunLight.target.updateMatrixWorld();
    fillLight.position.set(vTmp.x - sunDirV.x * 40, 30, vTmp.z - sunDirV.z * 40);
    fillLight.target.position.copy(vTmp);
    fillLight.target.updateMatrixWorld();

    /* ---- chase camera ---- */
    const countdown = st.countdown || 0;
    const tanX = pWorld.tx, tanZ = pWorld.tz, sideX = pWorld.sx, sideZ = pWorld.sz;
    vPos.set(pWorld.x, pWorld.y, pWorld.z);
    if (countdown > 0.08) {
      const a = 0.55 + (3 - Math.min(3, countdown)) * 0.86;
      const dist = 6.2, rad = 4.6;
      vTmp.set(
        vPos.x - tanX * (dist - Math.cos(a) * 2.2) + sideX * Math.sin(a) * rad,
        vPos.y + 2.1 + Math.max(0, Math.sin(a)) * 0.6,
        vPos.z - tanZ * (dist - Math.cos(a) * 2.2) + sideZ * Math.sin(a) * rad
      );
      vLook.set(vPos.x + tanX * 1.5, vPos.y + 0.85, vPos.z + tanZ * 1.5);
    } else {
      // The chase camera swings partway toward the car's heading so steering and
      // drifting read clearly while the road bends naturally behind the car.
      const ch = heading * 0.62;
      const ccos = Math.cos(ch), csin = Math.sin(ch);
      const fx = tanX * ccos + sideX * csin, fz = tanZ * ccos + sideZ * csin;
      const rx = sideX * ccos - tanX * csin, rz = sideZ * ccos - tanZ * csin;
      const dist = 7.0 + speedN * 1.75;
      const height = 2.9 + speedN * 0.32;
      const camSide = steer * 0.55 + latV * 0.42 + st.x * 0.85;
      const lookSide = latV * 0.75 + heading * 1.4;
      vTmp.set(
        vPos.x - fx * dist - rx * camSide,
        vPos.y * 0.55 + height,
        vPos.z - fz * dist - rz * camSide
      );
      vLook.set(
        vPos.x + fx * (8.5 + speedN * 9.5) + rx * lookSide,
        vPos.y * 0.45 + 1.12,
        vPos.z + fz * (8.5 + speedN * 9.5) + rz * lookSide
      );
    }
    if (!camReady) {
      camera.position.copy(vTmp);
      camLook.copy(vLook);
      camReady = true;
    } else {
      const k = 1 - Math.exp(-dt * (countdown > 0.08 ? 4.6 : 9.5));
      camera.position.lerp(vTmp, k);
      camLook.lerp(vLook, 1 - Math.exp(-dt * 12));
    }
    if (camera.position.y < 0.55) camera.position.y = 0.55;
    // camera shake from nitro / crashing / collision wobble
    camShake = Math.max(0, camShake - dt * 2.4);
    if (st.nitroActive) camShake = Math.max(camShake, 0.12);
    if (camShake > 0.005 || wob > 0.01) {
      const amp = camShake * 0.35 + wob * 0.22;
      camera.position.x += (Math.random() - 0.5) * amp;
      camera.position.y += (Math.random() - 0.5) * amp * 0.8;
    }
    camera.lookAt(camLook);

    const targetFov = 60 + speedN * 14 + (st.nitroActive ? 7 : 0);
    camFov += (targetFov - camFov) * Math.min(1, dt * 5.5);
    camera.fov = camFov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    /* ---- particles update ---- */
    const vpH = viewH * pixelRatio;
    sparks.update(dt, vpH, camera.fov);
    smoke.update(dt, vpH, camera.fov);

    /* ---- sun screen position for god rays ---- */
    vTmp.copy(camera.position).addScaledVector(sunDirV, 600);
    camera.getWorldDirection(vTmp2);
    const facing = sunDirV.dot(vTmp2);
    vTmp.project(camera);
    let sunUvX = vTmp.x * 0.5 + 0.5, sunUvY = vTmp.y * 0.5 + 0.5;
    let sunStrength = 0;
    if (facing > 0.04) {
      const off = Math.max(Math.abs(vTmp.x), Math.abs(vTmp.y));
      const inView = 1 - clamp((off - 1.05) / 0.7, 0, 1);
      sunStrength = inView * clamp(facing * 1.5, 0, 1) * 1.15;
    }
    if (sunStrength < 0.01) sunStrength = 0;

    /* ---- render ---- */
    const en = postfx.enabled;
    const motionOn = !!en.motion;
    const motionVec = [(steer * 0.6 + heading * 0.55) * 0.022 * speedN, 0];
    // radial zoom blur grows with speed, fades slightly when almost stopped
    const radial = motionOn ? (0.006 + 0.034 * speedN + (st.nitroActive ? 0.022 : 0)) : 0;
    // flash decays
    flashVal = Math.max(0, flashVal - dt * 1.6);
    postfx.render(scene, camera, {
      bloom: !!en.bloom,
      rays: !!en.rays && sunStrength > 0,
      motion: motionOn,
      sunUv: [sunUvX, sunUvY],
      sunStrength: sunStrength,
      motionVec: motionVec,
      radial: radial,
      exposure: (theme && theme.exposure) || 1.12,
      vignette: 0.32,
      flash: flashVal,
      bgColor: (theme && theme.bg) || 0x1a1320
    });

    /* ---- adaptive quality (turn off god rays + motion blur when FPS drops) ---- */
    fpsFrames++;
    fpsTimer += realDt;
    if (fpsTimer >= 0.75) {
      curFps = fpsFrames / fpsTimer;
      fpsFrames = 0; fpsTimer = 0;
      if (qualityMode === 'auto') {
        if (curFps < 44 && qualityLevel > 0) {
          lowStreak++; highStreak = 0;
          if (lowStreak >= 2) { applyQuality(qualityLevel - 1); lowStreak = 0; }
        } else if (curFps > 57 && qualityLevel < (touchDevice ? 1 : 2)) {
          highStreak++; lowStreak = 0;
          if (highStreak >= 8) { applyQuality(qualityLevel + 1); highStreak = 0; }
        } else {
          lowStreak = 0; highStreak = 0;
        }
      }
    }
  }

  window.RT_Engine = {
    available: true,
    start: start,
    stop: stop,
    frame: frame,
    burst: burst,
    kick: function (amount) { camShake = Math.max(camShake, clamp(Number(amount) || 0.35, 0, 1.2)); },
    setQualityMode: setQualityMode,
    getQuality: qualityLabel,
    getStats: function () {
      const pud = playerCar && playerCar.userData ? playerCar.userData : null;
      const pcol = pud && pud.paintMats && pud.paintMats[0] && pud.paintMats[0].color;
      return {
        running: running, fps: curFps, level: qualityLevel, quality: qualityLabel(),
        halfFloat: inited ? postfx.isHalf : false,
        track: trackGroup && trackGroup.userData.stats ? trackGroup.userData.stats : null,
        playerModel: pud ? (pud.factory ? 'factory' : 'loft') : null,
        playerVehId: pud && pud.factoryRoot && pud.factoryRoot.userData ? (pud.factoryRoot.userData.vehId || null) : null,
        playerPaint: pcol ? '#' + pcol.getHexString() : null,
        playerWheels: pud && pud.wheels ? pud.wheels.length : 0
      };
    },
    isRunning: function () { return running; }
  };
})();
