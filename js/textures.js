/* ============================================================================
   RAFTAAR 3D — Procedural canvas textures
   Asphalt with rubber marks, red/white kerbs, glossy car paint liveries with
   racing stripes, fictional sponsor boards, start gantry banner, ground.
   Classic script (no modules). Requires global THREE.
   ============================================================================ */
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) return;

  // Modern colour pipeline: hex/css colours are treated as sRGB and converted to
  // linear working space, matching the sRGB canvas textures and post pipeline.
  if (T.ColorManagement) T.ColorManagement.legacyMode = false;

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function rng(seed) {
    let s = (seed | 0) || 1;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function tex(canvas, opts) {
    opts = opts || {};
    const t = new T.CanvasTexture(canvas);
    t.encoding = opts.linear ? T.LinearEncoding : T.sRGBEncoding;
    t.wrapS = opts.wrapS != null ? opts.wrapS : T.ClampToEdgeWrapping;
    t.wrapT = opts.wrapT != null ? opts.wrapT : T.ClampToEdgeWrapping;
    if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }
  function shade(hex, f) {
    const c = new T.Color(hex);
    const hsl = {};
    c.getHSL(hsl);
    hsl.l = Math.max(0, Math.min(1, hsl.l * f));
    c.setHSL(hsl.h, hsl.s, hsl.l);
    return '#' + c.getHexString();
  }

  /* ---------------------------- ASPHALT ROAD ------------------------------ */
  // Full road-width texture: u = across the road (edge lines, lanes), v = along.
  let _asphalt = null;
  function asphaltTexture() {
    if (_asphalt) return _asphalt;
    const W = 512, H = 512, c = makeCanvas(W, H), x = c.getContext('2d');
    const r = rng(1337);
    // base asphalt gradient
    const g = x.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, '#1b1e25');
    g.addColorStop(0.5, '#22262e');
    g.addColorStop(1, '#1b1e25');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    // aggregate speckle
    for (let i = 0; i < 9000; i++) {
      const px = r() * W, py = r() * H, v = 30 + Math.floor(r() * 50);
      x.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 6) + ',' + (0.18 + r() * 0.35) + ')';
      x.fillRect(px, py, 1 + r() * 2, 1 + r() * 2);
    }
    // subtle repaired patches / darker seams
    for (let i = 0; i < 5; i++) {
      x.fillStyle = 'rgba(10,12,16,' + (0.12 + r() * 0.12) + ')';
      x.fillRect(r() * W, r() * H, 50 + r() * 110, 20 + r() * 60);
    }
    // rubber skid marks — long curved dark streaks along the driving direction
    x.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const sx = 70 + r() * (W - 140), sy = r() * H;
      const len = 70 + r() * 190;
      x.strokeStyle = 'rgba(6,7,10,' + (0.16 + r() * 0.28) + ')';
      x.lineWidth = 3 + r() * 7;
      x.beginPath();
      x.moveTo(sx, sy);
      x.bezierCurveTo(sx + (r() - 0.5) * 60, sy + len * 0.33, sx + (r() - 0.5) * 70, sy + len * 0.66, sx + (r() - 0.5) * 40, sy + len);
      x.stroke();
    }
    // tyre rubber marbles near edges
    for (let i = 0; i < 180; i++) {
      const side = r() < 0.5;
      const px = side ? 18 + r() * 40 : W - 18 - r() * 40;
      x.fillStyle = 'rgba(8,9,12,' + (0.2 + r() * 0.3) + ')';
      x.beginPath();
      x.arc(px, r() * H, 1 + r() * 2.2, 0, Math.PI * 2);
      x.fill();
    }
    // edge white lines
    x.fillStyle = 'rgba(238,242,248,0.88)';
    x.fillRect(10, 0, 6, H);
    x.fillRect(W - 16, 0, 6, H);
    // dashed lane lines (two lanes each way visual rhythm)
    x.fillStyle = 'rgba(240,244,250,0.72)';
    for (let y = 0; y < H; y += 128) {
      x.fillRect(W * 0.34 - 3, y + 18, 6, 64);
      x.fillRect(W * 0.66 - 3, y + 18, 6, 64);
    }
    // faint racing groove (darker polished line)
    const groove = x.createLinearGradient(0, 0, W, 0);
    groove.addColorStop(0, 'rgba(0,0,0,0)');
    groove.addColorStop(0.45, 'rgba(0,0,0,0.16)');
    groove.addColorStop(0.55, 'rgba(0,0,0,0.16)');
    groove.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = groove;
    x.fillRect(0, 0, W, H);
    _asphalt = tex(c, { wrapS: T.ClampToEdgeWrapping, wrapT: T.RepeatWrapping });
    return _asphalt;
  }

  /* ------------------------- RED / WHITE KERB ----------------------------- */
  let _kerb = null;
  function kerbTexture() {
    if (_kerb) return _kerb;
    const W = 64, H = 256, c = makeCanvas(W, H), x = c.getContext('2d');
    // two stripes per tile; tile repeats every ~2.4 m
    x.fillStyle = '#e9eef5';
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#d81e2c';
    x.fillRect(0, 0, W, H / 2);
    // top highlight + grime
    x.fillStyle = 'rgba(255,255,255,0.22)';
    x.fillRect(0, 0, 8, H);
    x.fillStyle = 'rgba(0,0,0,0.22)';
    x.fillRect(W - 10, 0, 10, H);
    for (let i = 0; i < 120; i++) {
      x.fillStyle = 'rgba(20,20,20,' + Math.random() * 0.22 + ')';
      x.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
    _kerb = tex(c, { wrapS: T.ClampToEdgeWrapping, wrapT: T.RepeatWrapping });
    return _kerb;
  }

  /* --------------------------- CAR PAINT LIVERY --------------------------- */
  // u = around body cross-section (0.5 = top), v = rear (0) to front (1)
  function liveryTexture(paint, seed, opts) {
    opts = opts || {};
    const W = 512, H = 1024, c = makeCanvas(W, H), x = c.getContext('2d');
    const r = rng(seed || 1);
    const base = paint || '#ff1e38';
    const isLight = (function () {
      const col = new T.Color(base);
      const hsl = {};
      col.getHSL(hsl);
      return hsl.l > 0.62;
    })();
    const stripeA = opts.police ? '#1d4ed8' : (isLight ? '#12151c' : '#f8fafc');
    const stripeB = opts.police ? '#eef2f7' : (isLight ? '#e11d2e' : '#ffc233');

    // base paint with vertical metallic gradient
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, shade(base, 0.72));
    g.addColorStop(0.45, base);
    g.addColorStop(0.62, shade(base, 1.16));
    g.addColorStop(1, shade(base, 0.78));
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);

    // metallic flake sparkle
    for (let i = 0; i < 5200; i++) {
      const a = r() * 0.14;
      x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,' + a + ')';
      x.fillRect(r() * W, r() * H, 1.6, 1.6);
    }

    if (opts.police) {
      // police livery: white doors band + blue/red batten stripes + POLICE text
      x.fillStyle = '#eef2f7';
      x.fillRect(0, H * 0.30, W, H * 0.34);
      x.fillStyle = '#1d4ed8';
      x.fillRect(0, H * 0.27, W, H * 0.035);
      x.fillStyle = '#dc2626';
      x.fillRect(0, H * 0.63, W, H * 0.03);
      x.save();
      x.fillStyle = '#0f172a';
      x.font = 'italic 900 72px "Arial Black", Impact, sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      for (const cx of [W * 0.25, W * 0.75]) {
        x.save();
        x.translate(cx, H * 0.47);
        x.rotate(Math.PI / 2);
        x.fillText('POLICE', 0, 0);
        x.restore();
      }
      x.restore();
      x.fillStyle = '#111827';
      x.fillRect(0, H * 0.08, W, H * 0.14);
      x.fillRect(0, H * 0.80, W, H * 0.14);
    } else {
      // twin racing stripes over the top of the body
      const topU = W * 0.5;
      x.fillStyle = stripeA;
      x.fillRect(topU - 54, 0, 16, H);
      x.fillRect(topU + 38, 0, 16, H);
      x.fillStyle = stripeB;
      x.fillRect(topU - 30, 0, 10, H);
      x.fillRect(topU + 20, 0, 10, H);
      // side accent blades (at u≈0.25 right side and 0.75 left side)
      x.fillStyle = stripeB;
      for (const cx of [W * 0.25, W * 0.75]) {
        x.beginPath();
        x.moveTo(cx - 7, H * 0.18);
        x.lineTo(cx + 7, H * 0.18);
        x.lineTo(cx + 7, H * 0.62);
        x.lineTo(cx - 7, H * 0.82);
        x.closePath();
        x.fill();
      }
      // hood number roundel (canvas top = front of the car in the loft UVs)
      x.fillStyle = '#f8fafc';
      x.beginPath();
      x.ellipse(topU, H * 0.18, 58, 44, 0, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = '#111827';
      x.lineWidth = 6;
      x.stroke();
      x.fillStyle = '#111827';
      x.font = 'italic 900 56px "Arial Black", Impact, sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(opts.number != null ? String(opts.number) : '07', topU, H * 0.185);
    }

    // subtle panel lines across the body
    x.strokeStyle = 'rgba(0,0,0,0.28)';
    x.lineWidth = 2;
    for (const yy of [H * 0.22, H * 0.58, H * 0.70]) {
      x.beginPath();
      x.moveTo(0, yy);
      x.lineTo(W, yy);
      x.stroke();
    }
    return tex(c);
  }

  /* --------------------------- SPONSOR ATLAS ------------------------------ */
  const SPONSORS = [
    { name: 'TURBO FUEL', sub: 'NITRO POWERED', bg: '#e63946', fg: '#fff7e6', accent: '#ffd166' },
    { name: 'APEX TYRES', sub: 'GRIP THE APEX', bg: '#0b132b', fg: '#7df9ff', accent: '#ffb703' },
    { name: 'NITRO COLA', sub: 'ICE COLD SPEED', bg: '#1d4ed8', fg: '#ffffff', accent: '#ff4d6d' },
    { name: 'SKYLINE MOTORS', sub: 'DRIVE THE FUTURE', bg: '#111827', fg: '#ffc233', accent: '#f43f5e' },
    { name: 'VELOCITY 99', sub: 'OCTANE RACING', bg: '#f59e0b', fg: '#111827', accent: '#ffffff' },
    { name: 'RAFTAR OIL', sub: 'JAHAN RUKNA MANA HAI', bg: '#7f1d1d', fg: '#ffe4a3', accent: '#fbbf24' }
  ];
  let _sponsorAtlas = null;
  function sponsorAtlas() {
    if (_sponsorAtlas) return _sponsorAtlas;
    const W = 512, cellH = 128, c = makeCanvas(W, cellH * SPONSORS.length), x = c.getContext('2d');
    SPONSORS.forEach((s, i) => {
      const y0 = i * cellH;
      x.fillStyle = s.bg;
      x.fillRect(0, y0, W, cellH);
      // diagonal accent slash
      x.fillStyle = s.accent;
      x.beginPath();
      x.moveTo(0, y0 + cellH);
      x.lineTo(70, y0 + cellH);
      x.lineTo(120, y0);
      x.lineTo(50, y0);
      x.closePath();
      x.fill();
      x.globalAlpha = 0.18;
      x.fillStyle = '#ffffff';
      x.beginPath();
      x.moveTo(W - 140, y0);
      x.lineTo(W - 60, y0);
      x.lineTo(W - 110, y0 + cellH);
      x.lineTo(W - 190, y0 + cellH);
      x.closePath();
      x.fill();
      x.globalAlpha = 1;
      // border
      x.strokeStyle = 'rgba(255,255,255,0.35)';
      x.lineWidth = 4;
      x.strokeRect(2, y0 + 2, W - 4, cellH - 4);
      // text
      x.fillStyle = s.fg;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = 'italic 900 58px "Arial Black", Impact, sans-serif';
      x.fillText(s.name, W * 0.5 + 18, y0 + 52);
      x.font = '800 22px "Arial Narrow", Arial, sans-serif';
      x.fillStyle = s.accent;
      x.fillText(s.sub, W * 0.5 + 18, y0 + 98);
    });
    _sponsorAtlas = { texture: tex(c), cells: SPONSORS.length, rows: SPONSORS.length };
    return _sponsorAtlas;
  }

  /* ----------------------------- GROUND ----------------------------------- */
  const _grounds = {};
  function groundTexture(kind) {
    const gkey = kind || 'grass';
    if (_grounds[gkey]) return _grounds[gkey];
    const W = 256, H = 256, c = makeCanvas(W, H), x = c.getContext('2d');
    const palettes = {
      grass: ['#20361f', '#28421f', '#1a2e1a', '#304a22'],
      sand: ['#8a5a33', '#9c6a3c', '#7a4e2c', '#a87645'],
      snow: ['#8f9db0', '#a7b4c4', '#7c8a9d', '#bcc7d4'],
      urban: ['#2c2f36', '#353941', '#26292f', '#3d4149']
    };
    const pal = palettes[kind] || palettes.grass;
    const r = rng(hashStr(kind));
    x.fillStyle = pal[0];
    x.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) {
      x.fillStyle = pal[Math.floor(r() * pal.length)];
      x.globalAlpha = 0.25 + r() * 0.45;
      const s = 2 + r() * 9;
      x.fillRect(r() * W, r() * H, s, s * (0.5 + r()));
    }
    x.globalAlpha = 1;
    _grounds[gkey] = tex(c, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, repeat: [70, 70] });
    return _grounds[gkey];
  }

  /* ------------------------ START GANTRY / CHECKER ------------------------ */
  let _banner = null;
  function startBanner() {
    if (_banner) return _banner;
    const W = 1024, H = 128, c = makeCanvas(W, H), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, '#111827');
    g.addColorStop(0.5, '#1f2937');
    g.addColorStop(1, '#111827');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    // checker edges
    const sq = 16;
    for (let yy = 0; yy < 2; yy++) {
      for (let xx = 0; xx < W / sq; xx++) {
        x.fillStyle = (xx + yy) % 2 ? '#ffffff' : '#111111';
        x.fillRect(xx * sq, yy * 4, sq, sq);
        x.fillRect(xx * sq, H - 36 + yy * sq, sq, sq);
      }
    }
    x.fillStyle = '#ffc233';
    x.font = 'italic 900 68px "Arial Black", Impact, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('RAFTAAR  •  START / FINISH', W / 2, H / 2 + 2);
    _banner = tex(c);
    return _banner;
  }
  let _checker = null;
  function checkerTexture() {
    if (_checker) return _checker;
    const c = makeCanvas(128, 64), x = c.getContext('2d');
    const s = 16;
    for (let yy = 0; yy < 4; yy++) {
      for (let xx = 0; xx < 8; xx++) {
        x.fillStyle = (xx + yy) % 2 ? '#f8fafc' : '#111827';
        x.fillRect(xx * s, yy * s, s, s);
      }
    }
    _checker = tex(c, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, repeat: [6, 1] });
    return _checker;
  }

  /* ---------------------------- NEON GLOW --------------------------------- */
  const _glows = {};
  function glowTexture(color) {
    const key = color || '#00f0ff';
    if (_glows[key]) return _glows[key];
    const c = makeCanvas(128, 128), x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.25, key);
    g.addColorStop(0.65, key + '55');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    const t = tex(c);
    _glows[key] = t;
    return t;
  }

  window.RT_Textures = {
    makeCanvas: makeCanvas,
    rng: rng,
    hashStr: hashStr,
    shade: shade,
    asphalt: asphaltTexture,
    kerb: kerbTexture,
    livery: liveryTexture,
    sponsorAtlas: sponsorAtlas,
    sponsors: SPONSORS,
    ground: groundTexture,
    startBanner: startBanner,
    checker: checkerTexture,
    glow: glowTexture
  };
})();
