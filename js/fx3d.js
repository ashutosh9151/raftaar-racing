/* ============================================================================
   RAFTAAR 3D — Post-processing & particles
   - Bloom (bright-pass + separable gaussian at half & quarter res)
   - Screen-space god rays (radial light shafts from the sun, occluded by trees,
     stands and fences via bright-pass)
   - Camera motion blur (radial + directional) with the player car rendered on a
     separate layer and composited sharp on top
   - GPU point particle systems: sparks, tyre smoke / drift dust
   - Weather points (rain / snow / dust)
   Classic script (no modules). Requires global THREE.
   ============================================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) return;

  const VERT = [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = vec4(position.xy, 0.0, 1.0);',
    '}'
  ].join('\n');

  const BRIGHT_FRAG = [
    'uniform sampler2D tDiffuse;',
    'uniform float uThreshold;',
    'uniform float uKnee;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec3 c = texture2D(tDiffuse, vUv).rgb;',
    '  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));',
    '  float soft = clamp((lum - uThreshold + uKnee) / (2.0 * uKnee), 0.0, 1.0);',
    '  float contrib = max(soft * soft * uKnee, lum - uThreshold);',
    '  contrib /= max(lum, 0.0001);',
    '  gl_FragColor = vec4(c * contrib, 1.0);',
    '}'
  ].join('\n');

  const BLUR_FRAG = [
    'uniform sampler2D tDiffuse;',
    'uniform vec2 uDir;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;',
    '  sum += texture2D(tDiffuse, vUv + uDir * 1.3846153846).rgb * 0.3162162162;',
    '  sum += texture2D(tDiffuse, vUv - uDir * 1.3846153846).rgb * 0.3162162162;',
    '  sum += texture2D(tDiffuse, vUv + uDir * 3.2307692308).rgb * 0.0702702703;',
    '  sum += texture2D(tDiffuse, vUv - uDir * 3.2307692308).rgb * 0.0702702703;',
    '  gl_FragColor = vec4(sum, 1.0);',
    '}'
  ].join('\n');

  const RAYS_FRAG = [
    'uniform sampler2D tDiffuse;',
    'uniform vec2 uSun;',
    'uniform float uStrength;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec2 delta = uSun - vUv;',
    '  vec2 stepv = delta / 26.0 * 0.94;',
    '  vec2 uv = vUv;',
    '  float illum = 1.0;',
    '  vec3 acc = vec3(0.0);',
    '  for (int i = 0; i < 26; i++) {',
    '    uv += stepv;',
    '    vec3 s = texture2D(tDiffuse, clamp(uv, 0.002, 0.998)).rgb;',
    '    float l = dot(s, vec3(0.35, 0.55, 0.1));',
    '    acc += s * smoothstep(0.35, 0.95, l) * illum;',
    '    illum *= 0.955;',
    '  }',
    '  acc /= 26.0;',
    '  float edge = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x)) * smoothstep(0.0, 0.1, vUv.y) * (1.0 - smoothstep(0.9, 1.0, vUv.y));',
    '  gl_FragColor = vec4(acc * uStrength * (0.55 + 0.45 * edge), 1.0);',
    '}'
  ].join('\n');

  const FINAL_FRAG = [
    'uniform sampler2D tScene;',
    'uniform sampler2D tBloomA;',
    'uniform sampler2D tBloomB;',
    'uniform sampler2D tRays;',
    'uniform sampler2D tPlayer;',
    'uniform float uPlayerOn;',
    'uniform float uBloomOn;',
    'uniform float uRaysOn;',
    'uniform float uMotionOn;',
    'uniform vec2 uMotion;',
    'uniform float uRadial;',
    'uniform float uExposure;',
    'uniform float uVignette;',
    'uniform float uFlash;',
    'varying vec2 vUv;',
    'vec3 aces(vec3 x) {',
    '  const float a = 2.51; const float b = 0.03; const float c = 2.43; const float d = 0.59; const float e = 0.14;',
    '  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);',
    '}',
    'void main() {',
    '  vec2 uv = vUv;',
    '  vec3 col;',
    '  if (uMotionOn > 0.5) {',
    '    vec2 ctr = vec2(0.5, 0.52);',
    '    vec3 acc = vec3(0.0);',
    '    for (int i = 0; i < 9; i++) {',
    '      float t = (float(i) / 8.0) - 0.5;',
    '      vec2 off = ((uv - ctr) * uRadial + uMotion) * t;',
    '      acc += texture2D(tScene, clamp(uv + off, 0.001, 0.999)).rgb;',
    '    }',
    '    col = acc / 9.0;',
    '  } else {',
    '    col = texture2D(tScene, uv).rgb;',
    '  }',
    '  if (uPlayerOn > 0.5) {',
    '    vec4 pl = texture2D(tPlayer, uv);',
    '    col = col * (1.0 - pl.a) + pl.rgb;',
    '  }',
    '  if (uBloomOn > 0.5) {',
    '    vec3 bloom = texture2D(tBloomA, uv).rgb * 0.55 + texture2D(tBloomB, uv).rgb * 0.95;',
    '    col += bloom * vec3(1.0, 0.86, 0.68) * 0.62;',
    '  }',
    '  if (uRaysOn > 0.5) {',
    '    vec3 rays = texture2D(tRays, uv).rgb;',
    '    col += rays * vec3(1.0, 0.66, 0.36) * 0.85;',
    '  }',
    '  float vd = distance(vUv, vec2(0.5, 0.52));',
    '  col *= 1.0 - uVignette * smoothstep(0.38, 0.95, vd);',
    '  col *= uExposure;',
    '  col = aces(col);',
    '  col = pow(col, vec3(1.0 / 2.2));',
    '  col = mix(col, vec3(1.0), uFlash);',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function PostFX(renderer) {
    this.renderer = renderer;
    this.w = 0; this.h = 0;
    this.quadScene = new T.Scene();
    this.quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), null);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    const gl = renderer.getContext();
    const isGL2 = !!(renderer.capabilities && renderer.capabilities.isWebGL2);
    let half = false;
    try {
      // WebGL2 RGBA16F targets are always filterable once renderable; on WebGL1
      // half-float colour buffers also need linear filtering or they sample black.
      half = isGL2 ? (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'))
        : (renderer.extensions.has('EXT_color_buffer_half_float') && renderer.extensions.has('OES_texture_half_float_linear'));
    } catch (e) { half = false; }
    this.rtType = half ? T.HalfFloatType : T.UnsignedByteType;
    this.isHalf = half;

    const mat = (frag, uniforms) => new T.ShaderMaterial({
      uniforms: uniforms,
      vertexShader: VERT,
      fragmentShader: frag,
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    });
    this.brightMat = mat(BRIGHT_FRAG, { tDiffuse: { value: null }, uThreshold: { value: 0.62 }, uKnee: { value: 0.25 } });
    this.blurMat = mat(BLUR_FRAG, { tDiffuse: { value: null }, uDir: { value: new T.Vector2() } });
    this.raysMat = mat(RAYS_FRAG, { tDiffuse: { value: null }, uSun: { value: new T.Vector2(0.5, 0.7) }, uStrength: { value: 1.0 } });
    this.finalMat = mat(FINAL_FRAG, {
      tScene: { value: null },
      tBloomA: { value: null },
      tBloomB: { value: null },
      tRays: { value: null },
      tPlayer: { value: null },
      uPlayerOn: { value: 0 },
      uBloomOn: { value: 0 },
      uRaysOn: { value: 0 },
      uMotionOn: { value: 0 },
      uMotion: { value: new T.Vector2(0, 0) },
      uRadial: { value: 0 },
      uExposure: { value: 1.12 },
      uVignette: { value: 0.34 },
      uFlash: { value: 0 }
    });
    this.rts = {};
    this.enabled = { bloom: true, rays: true, motion: true };
  }

  PostFX.prototype.disposeTargets = function () {
    for (const k in this.rts) {
      if (this.rts[k]) this.rts[k].dispose();
    }
    this.rts = {};
  };

  PostFX.prototype.setSize = function (w, h) {
    w = Math.max(2, Math.floor(w));
    h = Math.max(2, Math.floor(h));
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.disposeTargets();
    const type = this.rtType;
    const full = (div) => [Math.max(2, Math.floor(w / div)), Math.max(2, Math.floor(h / div))];
    const mk = (div, depth) => {
      const s = full(div);
      const rt = new T.WebGLRenderTarget(s[0], s[1], {
        minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat,
        type: type, depthBuffer: !!depth, stencilBuffer: false
      });
      rt.texture.generateMipmaps = false;
      return rt;
    };
    this.rts.scene = mk(1, true);
    this.rts.player = mk(1, true);
    this.rts.bright = mk(2, false);
    this.rts.bloomA1 = mk(2, false);
    this.rts.bloomB1 = mk(2, false);
    this.rts.bloomA2 = mk(4, false);
    this.rts.bloomB2 = mk(4, false);
    this.rts.rays = mk(2, false);
    this.bloomW = Math.max(2, Math.floor(w / 2));
    this.bloomH = Math.max(2, Math.floor(h / 2));
    this.quarterW = Math.max(2, Math.floor(w / 4));
    this.quarterH = Math.max(2, Math.floor(h / 4));
  };

  PostFX.prototype._pass = function (material, target) {
    const r = this.renderer;
    this.quad.material = material;
    r.setRenderTarget(target || null);
    r.render(this.quadScene, this.quadCam);
  };

  // params: { bloom, rays, motion, sunUv:[x,y], sunStrength, motionVec:[x,y], radial, exposure, vignette, flash }
  PostFX.prototype.render = function (scene, camera, params) {
    const r = this.renderer;
    const bloom = !!params.bloom;
    const rays = !!params.rays && params.sunStrength > 0.001;
    const motion = !!params.motion;
    const rt = this.rts;

    // Shadows are refreshed once per frame (first scene pass only) — the extra
    // player pass reuses the same shadow map.
    if (r.shadowMap) { r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true; }

    // 1) scene render into linear HDR-ish buffer
    r.setClearColor(params.bgColor != null ? params.bgColor : 0x1a1420, 1);
    if (motion) {
      camera.layers.set(0);
      r.setRenderTarget(rt.scene);
      r.render(scene, camera);
      camera.layers.set(1);
      r.setClearColor(0x000000, 0);
      r.setRenderTarget(rt.player);
      r.render(scene, camera);
      camera.layers.enable(0);
      camera.layers.enable(1);
    } else {
      camera.layers.enable(0);
      camera.layers.enable(1);
      r.setRenderTarget(rt.scene);
      r.render(scene, camera);
    }

    // 2) bloom chain
    if (bloom) {
      this.brightMat.uniforms.tDiffuse.value = rt.scene.texture;
      this._pass(this.brightMat, rt.bright);
      // half-res blur
      this.blurMat.uniforms.tDiffuse.value = rt.bright.texture;
      this.blurMat.uniforms.uDir.value.set(1 / this.bloomW, 0);
      this._pass(this.blurMat, rt.bloomA1);
      this.blurMat.uniforms.tDiffuse.value = rt.bloomA1.texture;
      this.blurMat.uniforms.uDir.value.set(0, 1 / this.bloomH);
      this._pass(this.blurMat, rt.bloomB1);
      // quarter-res wide blur
      this.blurMat.uniforms.tDiffuse.value = rt.bloomB1.texture;
      this.blurMat.uniforms.uDir.value.set(1 / this.quarterW, 0);
      this._pass(this.blurMat, rt.bloomA2);
      this.blurMat.uniforms.tDiffuse.value = rt.bloomA2.texture;
      this.blurMat.uniforms.uDir.value.set(0, 1 / this.quarterH);
      this._pass(this.blurMat, rt.bloomB2);
      this.blurMat.uniforms.tDiffuse.value = rt.bloomB2.texture;
      this.blurMat.uniforms.uDir.value.set(1.6 / this.quarterW, 0);
      this._pass(this.blurMat, rt.bloomA2);
      this.blurMat.uniforms.tDiffuse.value = rt.bloomA2.texture;
      this.blurMat.uniforms.uDir.value.set(0, 1.6 / this.quarterH);
      this._pass(this.blurMat, rt.bloomB2);
    }

    // 3) god rays from bright-pass, radially gathered toward the sun
    if (rays) {
      this.raysMat.uniforms.tDiffuse.value = rt.bright.texture;
      this.raysMat.uniforms.uSun.value.set(params.sunUv[0], params.sunUv[1]);
      this.raysMat.uniforms.uStrength.value = params.sunStrength;
      this._pass(this.raysMat, rt.rays);
    }

    // 4) final composite to screen (ACES tonemap + sRGB)
    const u = this.finalMat.uniforms;
    u.tScene.value = rt.scene.texture;
    u.tBloomA.value = bloom ? rt.bloomB1.texture : null;
    u.tBloomB.value = bloom ? rt.bloomB2.texture : null;
    u.tRays.value = rays ? rt.rays.texture : null;
    u.tPlayer.value = rt.player.texture;
    u.uPlayerOn.value = motion ? 1 : 0;
    u.uBloomOn.value = bloom ? 1 : 0;
    u.uRaysOn.value = rays ? 1 : 0;
    u.uMotionOn.value = motion ? 1 : 0;
    const mv = params.motionVec || [0, 0];
    u.uMotion.value.set(mv[0], mv[1]);
    u.uRadial.value = params.radial || 0;
    u.uExposure.value = params.exposure != null ? params.exposure : 1.12;
    u.uVignette.value = params.vignette != null ? params.vignette : 0.34;
    u.uFlash.value = params.flash || 0;
    r.setClearColor(0x000000, 1);
    this._pass(this.finalMat, null);
  };

  /* ------------------------------ PARTICLES ------------------------------- */
  const PART_VERT = [
    'uniform float uScale;',
    'attribute float aSize;',
    'attribute float aAlpha;',
    'attribute vec3 aColor;',
    'varying float vAlpha;',
    'varying vec3 vColor;',
    'void main() {',
    '  vAlpha = aAlpha; vColor = aColor;',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  gl_PointSize = clamp(aSize * uScale / max(0.6, -mv.z), 1.0, 260.0);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');
  const PART_FRAG = [
    'varying float vAlpha;',
    'varying vec3 vColor;',
    'void main() {',
    '  vec2 c = gl_PointCoord - 0.5;',
    '  float d = length(c);',
    '  float a = (1.0 - smoothstep(0.06, 0.5, d)) * vAlpha;',
    '  if (a < 0.008) discard;',
    '  gl_FragColor = vec4(vColor, a);',
    '}'
  ].join('\n');

  function ParticleSystem(scene, max, opts) {
    opts = opts || {};
    this.max = max;
    this.count = 0;
    this.pos = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.color = new Float32Array(max * 3);
    this.parts = [];
    for (let i = 0; i < max; i++) {
      this.parts.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, size: 1, sizeEnd: 1, r: 1, g: 1, b: 1, alpha: 1, gravity: opts.gravity != null ? opts.gravity : 9, drag: opts.drag != null ? opts.drag : 0.6, grow: opts.grow != null ? opts.grow : 0 });
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(this.pos, 3));
    geo.setAttribute('aSize', new T.BufferAttribute(this.size, 1));
    geo.setAttribute('aAlpha', new T.BufferAttribute(this.alpha, 1));
    geo.setAttribute('aColor', new T.BufferAttribute(this.color, 3));
    geo.setDrawRange(0, 0);
    this.geo = geo;
    this.mat = new T.ShaderMaterial({
      uniforms: { uScale: { value: 600 } },
      vertexShader: PART_VERT,
      fragmentShader: PART_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: opts.additive ? T.AdditiveBlending : T.NormalBlending,
      toneMapped: false
    });
    this.points = new T.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = opts.additive ? 6 : 5;
    scene.add(this.points);
  }

  ParticleSystem.prototype.emit = function (p) {
    if (this.count >= this.max) return;
    const i = this.count++;
    const s = this.parts[i];
    s.active = true;
    s.x = p.x; s.y = p.y; s.z = p.z;
    s.vx = p.vx || 0; s.vy = p.vy || 0; s.vz = p.vz || 0;
    s.life = p.life || 0.6; s.maxLife = s.life;
    s.size = p.size || 0.5; s.sizeEnd = p.sizeEnd != null ? p.sizeEnd : s.size;
    s.r = p.r != null ? p.r : 1; s.g = p.g != null ? p.g : 0.6; s.b = p.b != null ? p.b : 0.2;
    s.alpha = p.alpha != null ? p.alpha : 1;
    s.gravity = p.gravity != null ? p.gravity : 9;
    s.drag = p.drag != null ? p.drag : 0.8;
  };

  ParticleSystem.prototype.update = function (dt, viewportH, fov) {
    const parts = this.parts;
    let w = 0;
    for (let i = 0; i < this.count; i++) {
      const s = parts[i];
      s.life -= dt;
      if (s.life <= 0) continue;
      const d = Math.exp(-s.drag * dt);
      s.vx *= d; s.vz *= d; s.vy = s.vy * d - s.gravity * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.y < 0.03) { s.y = 0.03; s.vy = Math.abs(s.vy) * 0.35; }
      if (w !== i) parts[w] = s;
      const t = 1 - s.life / s.maxLife;
      this.pos[w * 3] = s.x; this.pos[w * 3 + 1] = s.y; this.pos[w * 3 + 2] = s.z;
      this.size[w] = s.size + (s.sizeEnd - s.size) * t;
      this.alpha[w] = s.alpha * Math.min(1, (1 - t) * 2.4) * Math.min(1, t * 12);
      this.color[w * 3] = s.r; this.color[w * 3 + 1] = s.g; this.color[w * 3 + 2] = s.b;
      w++;
    }
    this.count = w;
    this.geo.setDrawRange(0, w);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.points.visible = w > 0;
    const f = fov || 62;
    this.mat.uniforms.uScale.value = (viewportH * 0.5) / Math.tan((f * Math.PI / 180) * 0.5);
  };

  /* ------------------------------ WEATHER --------------------------------- */
  function WeatherSystem(scene, weather) {
    this.kind = weather || 'CLEAR';
    this.count = this.kind === 'CLEAR' ? 0 : 340;
    this.speed = this.kind === 'SNOW' ? 4.5 : (this.kind === 'DUST' ? 6 : 34);
    this.wind = this.kind === 'SNOW' ? 1.6 : (this.kind === 'DUST' ? 5.5 : 4.5);
    this.color = this.kind === 'SNOW' ? 0xffffff : (this.kind === 'DUST' ? 0xffb066 : 0xbfe6ff);
    this.size = this.kind === 'SNOW' ? 0.22 : (this.kind === 'DUST' ? 0.18 : 0.11);
    this.pos = new Float32Array(Math.max(1, this.count) * 3);
    this.vel = new Float32Array(Math.max(1, this.count) * 3);
    if (this.count > 0) {
      for (let i = 0; i < this.count; i++) {
        this.pos[i * 3] = (Math.random() - 0.5) * 60;
        this.pos[i * 3 + 1] = Math.random() * 26;
        this.pos[i * 3 + 2] = (Math.random() - 0.5) * 60;
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(this.pos, 3));
      this.mat = new T.PointsMaterial({
        color: this.color, size: this.size, transparent: true, opacity: this.kind === 'SNOW' ? 0.85 : 0.55,
        depthWrite: false, sizeAttenuation: true
      });
      this.points = new T.Points(geo, this.mat);
      this.points.frustumCulled = false;
      scene.add(this.points);
    }
  }
  WeatherSystem.prototype.update = function (dt, camera, time) {
    if (!this.count) return;
    const p = this.pos;
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    const kind = this.kind;
    for (let i = 0; i < this.count; i++) {
      const k = i * 3;
      if (kind === 'SNOW' || kind === 'DUST') {
        p[k] += (Math.sin(time * 0.9 + i) * this.wind + this.wind) * dt;
        p[k + 1] -= this.speed * dt;
        p[k + 2] += Math.cos(time * 0.7 + i * 1.3) * 1.4 * dt;
      } else {
        p[k] += this.wind * dt;
        p[k + 1] -= this.speed * dt;
        p[k + 2] += 1.5 * dt;
      }
      // wrap inside a camera-centred box
      if (p[k + 1] < cy - 4) p[k + 1] += 26;
      if (p[k] < cx - 30) p[k] += 60; else if (p[k] > cx + 30) p[k] -= 60;
      if (p[k + 2] < cz - 30) p[k + 2] += 60; else if (p[k + 2] > cz + 30) p[k + 2] -= 60;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  };

  window.RT_FX = { PostFX: PostFX, ParticleSystem: ParticleSystem, WeatherSystem: WeatherSystem };
})();
