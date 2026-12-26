// Generates RAFTAAR logo/icons, splash screens and circuit artwork from SVG.
// Usage: node scripts/gen-assets.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import opentype from 'opentype.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const wasm = readFileSync(join(root, 'node_modules/@resvg/resvg-wasm/index_bg.wasm'));
await initWasm(wasm);

const FONT_DISPLAY = join(root, 'assets/fonts/RussoOne-Regular.ttf');
const FONT_FILES = [FONT_DISPLAY];
const _fBuf = readFileSync(FONT_DISPLAY);
const russo = opentype.parse(_fBuf.buffer.slice(_fBuf.byteOffset, _fBuf.byteOffset + _fBuf.byteLength));

function textWidth(text, size, tracking = 0) {
  let x = 0;
  for (const ch of text) x += russo.getAdvanceWidth(ch, size) + tracking;
  return x - tracking;
}
// Returns an SVG path `d` with the text baseline at `baseY`, horizontally centered on `cx`.
function centeredText(text, cx, baseY, size, tracking = 0) {
  const width = textWidth(text, size, tracking);
  let x = cx - width / 2;
  const parts = [];
  for (const ch of text) {
    parts.push(russo.getPath(ch, x, baseY, size).toPathData(1));
    x += russo.getAdvanceWidth(ch, size) + tracking;
  }
  return parts.join(' ');
}
function svgText(text, cx, baseY, size, fill, tracking = 0) {
  return `<path d="${centeredText(text, cx, baseY, size, tracking)}" fill="${fill}"/>`;
}

function renderPng(svg, width, outPath) {
  const fontCfg = { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: 'Russo One' };
  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: fontCfg });
  const png = resvg.render().asPng();
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, png);
  console.log('png', outPath, width);
}

// ---------------------------------------------------------------------------
// LOGO / ICON
// ---------------------------------------------------------------------------
function logoSvg({ rounded = true, bg = true } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <radialGradient id="bg" cx="50%" cy="42%" r="78%">
      <stop offset="0" stop-color="#1d6dff"/>
      <stop offset="0.45" stop-color="#0a2f86"/>
      <stop offset="0.82" stop-color="#051638"/>
      <stop offset="1" stop-color="#020a1c"/>
    </radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fffbd0"/>
      <stop offset="0.28" stop-color="#ffe04a"/>
      <stop offset="0.55" stop-color="#ffc41a"/>
      <stop offset="0.82" stop-color="#ff9400"/>
      <stop offset="1" stop-color="#ff6a00"/>
    </linearGradient>
    <linearGradient id="cyan" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#9ff3ff"/>
      <stop offset="1" stop-color="#00a6ff"/>
    </linearGradient>
    <linearGradient id="redline" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ff2a45" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#ff2a45"/>
      <stop offset="1" stop-color="#ffb400" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="48%" r="50%">
      <stop offset="0" stop-color="#ffc21a" stop-opacity="0.55"/>
      <stop offset="0.55" stop-color="#ffb400" stop-opacity="0.14"/>
      <stop offset="1" stop-color="#ffb400" stop-opacity="0"/>
    </radialGradient>
    <pattern id="check" width="56" height="56" patternUnits="userSpaceOnUse">
      <rect width="56" height="56" fill="#06142f"/>
      <rect width="28" height="28" fill="#eaf4ff"/>
      <rect x="28" y="28" width="28" height="28" fill="#eaf4ff"/>
    </pattern>
    <pattern id="carbon" width="34" height="34" patternUnits="userSpaceOnUse">
      <rect width="34" height="34" fill="none"/>
      <path d="M0 34L34 0M-8 8L8 -8M26 42L42 26" stroke="#7fd0ff" stroke-opacity="0.10" stroke-width="4"/>
    </pattern>
    <filter id="soft" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="18"/>
    </filter>
    <clipPath id="clip"><rect width="1024" height="1024" rx="${rounded ? 215 : 0}"/></clipPath>
  </defs>
  <g clip-path="url(#clip)">
    ${bg ? `<rect width="1024" height="1024" fill="url(#bg)"/>
    <rect width="1024" height="1024" fill="url(#carbon)"/>
    <path d="M-80 780L700 150L840 150L-80 990Z" fill="#0b3fa8" opacity="0.38"/>
    <path d="M160 1040L980 250L1060 250L260 1040Z" fill="#03122e" opacity="0.55"/>` : ''}
    <circle cx="512" cy="492" r="400" fill="url(#glow)"/>
    <!-- speedometer ring -->
    <circle cx="512" cy="500" r="372" fill="none" stroke="#8fd8ff" stroke-opacity="0.28" stroke-width="10" stroke-dasharray="26 22"/>
    <path d="M176 620A360 360 0 1 1 848 620" fill="none" stroke="url(#cyan)" stroke-width="16" stroke-linecap="round" opacity="0.85"/>
    <path d="M230 700A310 310 0 0 1 794 700" fill="none" stroke="#ffd21f" stroke-opacity="0.35" stroke-width="6" stroke-dasharray="8 24"/>
    <circle cx="512" cy="500" r="410" fill="none" stroke="#ffd21f" stroke-opacity="0.22" stroke-width="4"/>
    <!-- speed lines -->
    <path d="M118 420H360" stroke="url(#cyan)" stroke-width="18" stroke-linecap="round" opacity="0.9"/>
    <path d="M86 476H300" stroke="#ffd21f" stroke-width="14" stroke-linecap="round" opacity="0.8"/>
    <path d="M126 532H272" stroke="#ffffff" stroke-width="9" stroke-linecap="round" opacity="0.45"/>
    <!-- diagonal slash / road stripe -->
    <path d="M-40 890C220 730 470 650 1064 380L1064 540C620 750 360 860 60 1000Z" fill="#071a3f" opacity="0.92"/>
    <path d="M-40 890C220 730 470 650 1064 380" fill="none" stroke="url(#redline)" stroke-width="14"/>
    <path d="M60 1000C360 860 620 750 1064 540" fill="none" stroke="#ffd21f" stroke-width="10" opacity="0.9"/>
    <!-- R emblem -->
    <g transform="translate(512 0) skewX(-8) translate(-512 0)">
      <path d="${centeredText('R', 512, 770, 690)}" fill="#03102b" stroke="#03102b" stroke-width="46" stroke-linejoin="round" opacity="0.55" filter="url(#soft)"/>
      <path d="${centeredText('R', 512, 770, 690)}" fill="none" stroke="#041431" stroke-width="52" stroke-linejoin="round"/>
      <path d="${centeredText('R', 512, 770, 690)}" fill="url(#gold)"/>
      <path d="${centeredText('R', 512, 770, 690)}" fill="none" stroke="#fff6c0" stroke-width="6" opacity="0.5"/>
    </g>
    <!-- lightning notch -->
    <path d="M742 286L652 466H722L636 660L826 420H752L842 286Z" fill="#9ff3ff" stroke="#031233" stroke-width="14" stroke-linejoin="round" opacity="0.96"/>
    <!-- checkered strip -->
    <path d="M742 856L1040 700L1040 780L786 918Z" fill="url(#check)" opacity="0.9"/>
    <path d="M742 856L1040 700" stroke="#ffd21f" stroke-width="10"/>
    <!-- glow dots -->
    <circle cx="162" cy="212" r="12" fill="#ffe04a"/>
    <circle cx="894" cy="640" r="8" fill="#9ff3ff"/>
    <circle cx="900" cy="188" r="6" fill="#ffffff" opacity="0.7"/>
  </g>
  <rect x="8" y="8" width="1008" height="1008" rx="${rounded ? 210 : 0}" fill="none" stroke="#9dd8ff" stroke-opacity="0.35" stroke-width="10"/>
</svg>`;
}

const ICON_SVG = logoSvg({ rounded: true });
writeFileSync(join(root, 'assets/img/logo-icon.svg'), ICON_SVG);

// PWA + web icons
renderPng(ICON_SVG, 1024, join(root, 'assets/icon-only.png'));
renderPng(ICON_SVG, 512, join(root, 'icons/icon-512.png'));
renderPng(ICON_SVG, 192, join(root, 'icons/icon-192.png'));
renderPng(ICON_SVG, 180, join(root, 'icons/apple-touch-icon.png'));
renderPng(ICON_SVG, 64, join(root, 'icons/favicon.png'));

// maskable icon: extra safe-zone padding
const ICON_INNER = ICON_SVG.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
const maskableInner = ICON_INNER.replace(' clip-path="url(#clip)"', '').replace(/<rect x="8" y="8"[\s\S]*?\/>/, '');
const maskableSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs><radialGradient id="mb" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="#1557d6"/><stop offset="0.6" stop-color="#071f52"/><stop offset="1" stop-color="#020a1c"/></radialGradient></defs>
  <rect width="1024" height="1024" fill="url(#mb)"/>
  <g transform="translate(112 112) scale(0.78)">${maskableInner}</g>
</svg>`;
renderPng(maskableSvg, 512, join(root, 'icons/icon-maskable-512.png'));

// Android native launcher icons (legacy + adaptive)
const DENSITIES = {
  mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4
};
const ROUND_CLIP = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs><clipPath id="rc"><circle cx="512" cy="512" r="512"/></clipPath></defs><g clip-path="url(#rc)">${ICON_SVG.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></svg>`;
const roundIconPng = new Resvg(ROUND_CLIP, { fitTo: { mode: 'width', value: 1024 }, font: { fontFiles: FONT_FILES, loadSystemFonts: false } }).render().asPng();
writeFileSync(join(root, 'assets/img/logo-icon-round.png'), roundIconPng);

const adaptiveFgEmblem = ICON_INNER
  .replace(' clip-path="url(#clip)"', '')
  .replace(/<rect width="1024" height="1024" fill="url\(#bg\)"\/>/, '')
  .replace(/<rect width="1024" height="1024" fill="url\(#carbon\)"\/>/, '')
  .replace(/<path d="M-80 780[^>]*\/>/, '')
  .replace(/<path d="M160 1040[^>]*\/>/, '')
  .replace(/<rect x="8" y="8"[\s\S]*?\/>/, '');
const adaptiveFg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><g transform="translate(168 168) scale(0.672)">${adaptiveFgEmblem}</g></svg>`;
const adaptiveBg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs><radialGradient id="bg" cx="50%" cy="42%" r="78%"><stop offset="0" stop-color="#1d6dff"/><stop offset="0.45" stop-color="#0a2f86"/><stop offset="0.82" stop-color="#051638"/><stop offset="1" stop-color="#020a1c"/></radialGradient></defs><rect width="1024" height="1024" fill="url(#bg)"/></svg>`;

for (const [d, mul] of Object.entries(DENSITIES)) {
  const dir = join(root, 'native/android/res', `mipmap-${d}`);
  const legacy = Math.round(48 * mul);
  const fg = Math.round(108 * mul);
  const lgSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">${ICON_SVG.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;
  const rnd = (w) => new Resvg(w, { fitTo: { mode: 'width', value: 1024 } }).render().asPng();
  // Legacy square (rounded corners like Play Store style)
  renderPng(lgSvg, legacy, join(dir, 'ic_launcher.png'));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'ic_launcher_round.png'), roundIconPng && legacy ? new Resvg(ROUND_CLIP, { fitTo: { mode: 'width', value: legacy } }).render().asPng() : roundIconPng);
  // Adaptive foreground/background (foreground uses only the emblem; safe zone kept)
  renderPng(adaptiveFg, fg, join(dir, 'ic_launcher_foreground.png'));
  renderPng(adaptiveBg, fg, join(dir, 'ic_launcher_background.png'));
}
writeFileSync(join(root, 'native/android/res/values/ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#071F52</color>\n</resources>\n`);

// ---------------------------------------------------------------------------
// SPLASH SCREENS
// ---------------------------------------------------------------------------
function splashSvg(w, h) {
  const m = Math.min(w, h);
  const cx = w / 2;
  const cy = h / 2;
  const iconSize = m * 0.34;
  const iconX = cx - iconSize / 2;
  const iconY = cy - m * 0.33;
  const titleSize = m * 0.102;
  const tagSize = m * 0.032;
  const iconSvg = logoSvg({ rounded: true });
  const inner = iconSvg.replace(/^<svg[^>]*>|<\/svg>$/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <radialGradient id="sbg" cx="50%" cy="42%" r="85%">
      <stop offset="0" stop-color="#123a8e"/>
      <stop offset="0.42" stop-color="#071d4c"/>
      <stop offset="0.8" stop-color="#030d22"/>
      <stop offset="1" stop-color="#01060f"/>
    </radialGradient>
    <linearGradient id="sgold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff6b8"/>
      <stop offset="0.5" stop-color="#ffd21f"/>
      <stop offset="1" stop-color="#ff8a00"/>
    </linearGradient>
    <radialGradient id="sglow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#ffc21a" stop-opacity="0.38"/>
      <stop offset="1" stop-color="#ffc21a" stop-opacity="0"/>
    </radialGradient>
    <pattern id="sgrid" width="90" height="90" patternUnits="userSpaceOnUse">
      <path d="M90 0H0V90" fill="none" stroke="#7fd0ff" stroke-opacity="0.07" stroke-width="2"/>
    </pattern>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#sbg)"/>
  <rect width="${w}" height="${h}" fill="url(#sgrid)"/>
  <path d="M0 ${h * 0.78} L${w} ${h * 0.44} L${w} ${h * 0.52} L0 ${h * 0.87} Z" fill="#0a2f86" opacity="0.35"/>
  <path d="M0 ${h * 0.86} L${w} ${h * 0.52} L${w} ${h * 0.57} L0 ${h * 0.92} Z" fill="#ffb400" opacity="0.14"/>
  <circle cx="${cx}" cy="${iconY + iconSize / 2}" r="${iconSize * 0.85}" fill="url(#sglow)"/>
  <g transform="translate(${iconX} ${iconY}) scale(${iconSize / 1024})">${inner}</g>
  <g transform="translate(${cx} 0) skewX(-7) translate(-${cx} 0)">
    <path d="${centeredText('RAFTAAR', cx, iconY + iconSize + titleSize * 1.25, titleSize, titleSize * 0.08)}" fill="#03102b" stroke="#03102b" stroke-width="${titleSize * 0.09}" stroke-linejoin="round" opacity="0.85"/>
    <path d="${centeredText('RAFTAAR', cx, iconY + iconSize + titleSize * 1.25, titleSize, titleSize * 0.08)}" fill="none" stroke="#041431" stroke-width="${titleSize * 0.075}" stroke-linejoin="round"/>
    <path d="${centeredText('RAFTAAR', cx, iconY + iconSize + titleSize * 1.25, titleSize, titleSize * 0.08)}" fill="url(#sgold)"/>
  </g>
  <path d="${centeredText('JAHAN RUKNA MANA HAI', cx, iconY + iconSize + titleSize * 1.78, tagSize, tagSize * 0.28)}" fill="#a9c8f5"/>
  <rect x="${cx - m * 0.19}" y="${iconY + iconSize + titleSize * 2.08}" width="${m * 0.38}" height="${Math.max(5, m * 0.008)}" rx="9" fill="url(#sgold)" opacity="0.9"/>
</svg>`;
}

renderPng(splashSvg(2732, 2732), 1366, join(root, 'assets/splash.png'));
writeFileSync(join(root, 'assets/splash-dark.png'), readFileSync(join(root, 'assets/splash.png')));

const SPLASH_TARGETS = [
  ['drawable-land-mdpi', 480, 320], ['drawable-land-hdpi', 800, 480], ['drawable-land-xhdpi', 1280, 720],
  ['drawable-land-xxhdpi', 1600, 960], ['drawable-land-xxxhdpi', 1920, 1280],
  ['drawable-port-mdpi', 320, 480], ['drawable-port-hdpi', 480, 800], ['drawable-port-xhdpi', 720, 1280],
  ['drawable-port-xxhdpi', 960, 1600], ['drawable-port-xxxhdpi', 1280, 1920],
  ['drawable', 2732, 2732]
];
for (const [dir, w, h] of SPLASH_TARGETS) {
  renderPng(splashSvg(w, h), Math.min(w, 1920), join(root, 'native/android/res', dir, 'splash.png'));
}

// ---------------------------------------------------------------------------
// TRACK ARTWORK (stylized vector scenes)
// ---------------------------------------------------------------------------
function stars(seed, n, w, h, maxY, color = '#cfe9ff') {
  let s = seed, out = '';
  const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  for (let i = 0; i < n; i++) {
    const x = (rnd() * w).toFixed(1), y = (rnd() * maxY).toFixed(1), r = (0.6 + rnd() * 2.2).toFixed(2), o = (0.25 + rnd() * 0.7).toFixed(2);
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${o}"/>`;
  }
  return out;
}
function rain(seed, n, w, h, color = '#bfe6ff') {
  let s = seed, out = '';
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  for (let i = 0; i < n; i++) {
    const x = (rnd() * w * 1.1 - w * 0.05).toFixed(0), y = (rnd() * h * 0.85).toFixed(0), len = (14 + rnd() * 26).toFixed(0);
    out += `<path d="M${x} ${y}l-${len * 0.32} ${len}" stroke="${color}" stroke-opacity="${(0.10 + rnd() * 0.25).toFixed(2)}" stroke-width="${1 + (rnd() * 1.4).toFixed(1)}"/>`;
  }
  return out;
}
function buildings(seed, x0, x1, baseY, minH, maxH, colors, w = 800) {
  let s = seed, out = '';
  const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  let x = x0;
  while (x < x1) {
    const bw = 28 + rnd() * 54;
    const bh = minH + rnd() * (maxH - minH);
    const col = colors[Math.floor(rnd() * colors.length)];
    out += `<rect x="${x.toFixed(0)}" y="${(baseY - bh).toFixed(0)}" width="${bw.toFixed(0)}" height="${bh.toFixed(0)}" fill="${col}"/>`;
    // windows
    const lit = rnd() > 0.35 ? '#ffd76a' : '#7fe3ff';
    for (let wy = baseY - bh + 10; wy < baseY - 8; wy += 14) {
      for (let wx = x + 6; wx < x + bw - 6; wx += 11) {
        if (rnd() > 0.62) out += `<rect x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="5" height="6" fill="${rnd() > 0.5 ? lit : '#ff7ad9'}" opacity="${(0.35 + rnd() * 0.55).toFixed(2)}"/>`;
      }
    }
    x += bw + 2 + rnd() * 10;
  }
  return out;
}
function road(y, h, color = '#141b2b', stripe = '#ffd21f', w = 800) {
  return `<path d="M0 ${y} H${w} V${y + h} H0Z" fill="${color}"/>
  <path d="M0 ${y} H${w}" stroke="${stripe}" stroke-opacity="0.7" stroke-width="4"/>
  <path d="M${w * 0.5 - 20} ${y} L${w * 0.5 - 110} ${y + h} M${w * 0.5 + 20} ${y} L${w * 0.5 + 110} ${y + h}" stroke="#ffffff" stroke-opacity="0.18" stroke-width="6"/>
  <path d="M${w * 0.5} ${y} L${w * 0.5} ${y + h}" stroke="${stripe}" stroke-width="5" stroke-dasharray="26 30" opacity="0.8"/>`;
}

const TRACK_ART = {
  mumbai: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#041022"/><stop offset="0.55" stop-color="#0b2748"/><stop offset="1" stop-color="#165a86"/></linearGradient>
      <radialGradient id="moon" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffffff"/><stop offset="0.25" stop-color="#ffeac0"/><stop offset="0.35" stop-color="#ffd48a" stop-opacity="0.45"/><stop offset="1" stop-color="#ffd48a" stop-opacity="0"/></radialGradient>
      <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d3c5f"/><stop offset="1" stop-color="#061a2d"/></linearGradient>
      <linearGradient id="refl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb400" stop-opacity="0.35"/><stop offset="1" stop-color="#ffb400" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="800" height="450" fill="url(#sky)"/>
    ${stars(11, 90, 800, 450, 200)}
    <circle cx="640" cy="86" r="150" fill="url(#moon)"/><circle cx="640" cy="86" r="34" fill="#fff3d6"/>
    <rect y="290" width="800" height="90" fill="url(#sea)"/>
    <path d="M0 290H800" stroke="#4fb7ff" stroke-opacity="0.35" stroke-width="2"/>
    ${buildings(7, 480, 800, 292, 30, 130, ['#07182c', '#0a2138', '#061423'])}
    <!-- sea link bridge -->
    <g stroke="#8fd8ff" stroke-opacity="0.55">
      <path d="M0 330H800" stroke="#0a1a2c" stroke-width="10"/>
      <path d="M70 330L210 120M130 330L210 120M210 120L290 330M350 330L470 150M470 150L590 330" stroke-width="3"/>
      <path d="M210 120V90M470 150V124" stroke-width="5"/>
    </g>
    <g fill="#ffd76a">${Array.from({ length: 18 }, (_, i) => `<circle cx="${20 + i * 44}" cy="${328 - Math.abs(Math.sin(i * 1.7)) * 6}" r="3.2" opacity="0.9"/>`).join('')}</g>
    <!-- palm left -->
    <g fill="#04101e">
      <path d="M86 360C92 300 96 250 92 208L104 208C108 254 108 306 112 360Z"/>
      <path d="M98 208C60 186 30 198 6 222C38 204 66 204 98 220ZM98 208C120 176 160 168 190 184C156 180 128 190 100 216ZM98 208C130 200 166 214 190 246C160 222 130 214 100 218ZM98 208C64 214 36 236 20 268C46 240 72 226 98 218ZM98 208C84 178 52 164 22 166C58 168 82 184 100 208Z"/>
    </g>
    ${road(360, 110, '#0c1926', '#ffb400')}
    <rect x="0" y="360" width="800" height="90" fill="url(#refl)" opacity="0.4"/>
    <g fill="#ffca4a" opacity="0.55">
      <rect x="300" y="382" width="10" height="34" rx="5"/><rect x="480" y="398" width="14" height="30" rx="5"/><rect x="150" y="372" width="6" height="22" rx="3"/>
    </g>
    ${rain(3, 120, 800, 450)}
  </svg>`,

  delhi: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0419"/><stop offset="0.55" stop-color="#2a0b46"/><stop offset="1" stop-color="#7a1a63"/></linearGradient>
      <radialGradient id="neon" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ff4fd8" stop-opacity="0.75"/><stop offset="1" stop-color="#ff4fd8" stop-opacity="0"/></radialGradient>
      <radialGradient id="neon2" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#3ee8ff" stop-opacity="0.7"/><stop offset="1" stop-color="#3ee8ff" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="800" height="450" fill="url(#sky)"/>
    ${stars(21, 70, 800, 450, 170, '#ffd6ff')}
    <ellipse cx="170" cy="230" rx="180" ry="120" fill="url(#neon)" opacity="0.45"/>
    <ellipse cx="630" cy="200" rx="190" ry="130" fill="url(#neon2)" opacity="0.4"/>
    ${buildings(19, 0, 230, 320, 60, 200, ['#160a33', '#1b0c3d', '#120928'])}
    ${buildings(23, 560, 800, 320, 70, 210, ['#160a33', '#1b0c3d', '#120928'])}
    <!-- neon signs -->
    <g>
      <rect x="40" y="150" width="120" height="38" rx="8" fill="#ff2ea6" opacity="0.9"/>${svgText('DELHI', 100, 177, 20, '#fff')}
      <rect x="640" y="120" width="120" height="38" rx="8" fill="#22d3ee" opacity="0.9"/>${svgText('NITRO', 700, 147, 20, '#041022')}
      <rect x="646" y="180" width="80" height="30" rx="7" fill="#ffd21f"/>${svgText('RACE', 686, 201, 16, '#180b00')}
    </g>
    <!-- India Gate silhouette -->
    <g fill="#0c0620">
      <path d="M300 330V190C300 160 330 140 400 140S500 160 500 190V330H470V220C470 200 440 186 400 186S330 200 330 220V330Z"/>
      <rect x="286" y="176" width="228" height="22" rx="6"/><rect x="292" y="198" width="216" height="12"/>
      <rect x="360" y="112" width="80" height="44" rx="6"/><rect x="392" y="82" width="16" height="34"/>
      <rect x="270" y="318" width="260" height="16" rx="4"/>
    </g>
    <g fill="#ffd76a" opacity="0.85">
      <circle cx="378" cy="296" r="4"/><circle cx="400" cy="296" r="4"/><circle cx="422" cy="296" r="4"/>
      <rect x="394" y="176" width="12" height="46" rx="6" opacity="0.5"/>
    </g>
    ${road(330, 120, '#100a20', '#ff2ea6')}
    <g opacity="0.5">
      <rect x="330" y="360" width="12" height="42" rx="6" fill="#ff2ea6"/><rect x="500" y="376" width="16" height="48" rx="7" fill="#22d3ee"/><rect x="120" y="372" width="10" height="36" rx="5" fill="#ffd21f"/>
    </g>
    ${rain(5, 90, 800, 450, '#ffb6f5')}
  </svg>`,

  ladakh: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c2038"/><stop offset="0.6" stop-color="#3d6a96"/><stop offset="1" stop-color="#b9d9f2"/></linearGradient>
      <linearGradient id="m1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eaf6ff"/><stop offset="0.6" stop-color="#8fb3d6"/><stop offset="1" stop-color="#4b6d91"/></linearGradient>
      <linearGradient id="m2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.55" stop-color="#7fa3c7"/><stop offset="1" stop-color="#37587b"/></linearGradient>
      <radialGradient id="sun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff8da"/><stop offset="0.3" stop-color="#ffdf8a" stop-opacity="0.8"/><stop offset="1" stop-color="#ffdf8a" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="800" height="450" fill="url(#sky)"/>
    <circle cx="160" cy="84" r="120" fill="url(#sun)"/><circle cx="160" cy="84" r="28" fill="#fff6d8"/>
    <path d="M0 300L120 160L220 250L330 110L460 270L590 150L720 260L800 190V360H0Z" fill="url(#m2)"/>
    <path d="M330 110L300 200L330 190L360 232L392 170Z" fill="#ffffff" opacity="0.85"/>
    <path d="M590 150L560 230L600 215L630 256L660 205Z" fill="#ffffff" opacity="0.75"/>
    <path d="M0 360L140 250L280 320L420 230L580 330L700 270L800 320V450H0Z" fill="url(#m1)"/>
    <path d="M0 420C120 360 260 350 400 390C520 424 660 416 800 380V450H0Z" fill="#dcecfa" opacity="0.75"/>
    <!-- winding road -->
    <path d="M240 450C280 380 420 380 430 340C440 306 330 300 350 276C366 258 470 274 500 300C550 344 480 400 520 450Z" fill="#2b3d55"/>
    <path d="M250 450C300 380 430 384 442 344" fill="none" stroke="#ffd21f" stroke-width="5" stroke-dasharray="18 20" opacity="0.85"/>
    <path d="M510 450C470 396 540 350 502 310" fill="none" stroke="#ffd21f" stroke-width="4" stroke-dasharray="14 18" opacity="0.6"/>
    <!-- prayer flags -->
    <path d="M40 236C120 250 170 268 230 318" fill="none" stroke="#5c7fa3" stroke-width="2"/>
    <g>${['#ff3b55', '#ffd21f', '#3ec8ff', '#38d996', '#ffffff'].map((c, i) => `<path d="M${56 + i * 34} ${240 + i * 12}l16 4l-8 16z" fill="${c}" opacity="0.92"/>`).join('')}</g>
    <g fill="#ffffff">${Array.from({ length: 70 }, (_, i) => `<circle cx="${(i * 113) % 800}" cy="${(i * 67) % 430}" r="${1.5 + (i % 3)}" opacity="${0.35 + (i % 5) * 0.1}"/>`).join('')}</g>
  </svg>`,

  jaipur: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a0b3f"/><stop offset="0.45" stop-color="#b3344f"/><stop offset="0.78" stop-color="#ff7a2f"/><stop offset="1" stop-color="#ffc94a"/></linearGradient>
      <radialGradient id="sun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff3c4"/><stop offset="0.45" stop-color="#ffd06a"/><stop offset="0.7" stop-color="#ff9b3d" stop-opacity="0.55"/><stop offset="1" stop-color="#ff9b3d" stop-opacity="0"/></radialGradient>
      <linearGradient id="dune" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e88b3a"/><stop offset="1" stop-color="#7a2e1f"/></linearGradient>
    </defs>
    <rect width="800" height="450" fill="url(#sky)"/>
    <circle cx="560" cy="210" r="190" fill="url(#sun)"/><circle cx="560" cy="210" r="64" fill="#fff0bf"/>
    <path d="M0 320C160 270 300 300 420 290C560 278 680 290 800 330V450H0Z" fill="url(#dune)"/>
    <!-- palace silhouette -->
    <g fill="#43142b">
      <rect x="40" y="212" width="230" height="100"/>
      <rect x="40" y="194" width="230" height="18"/>
      <path d="M120 212C120 170 140 150 155 150S190 170 190 212Z"/>
      <path d="M60 194C60 168 72 152 84 152S108 168 108 194Z"/>
      <path d="M212 194C212 168 224 152 236 152S260 168 260 194Z"/>
      <rect x="150" y="112" width="10" height="40"/><circle cx="155" cy="112" r="7"/>
      <path d="M76 212V240C76 252 88 262 100 262S124 252 124 240V212ZM182 212V240C182 252 194 262 206 262S230 252 230 240V212Z" fill="#ffc56a" opacity="0.35"/>
      <g fill="#ffd88a" opacity="0.85">
        <rect x="92" y="226" width="16" height="26" rx="8"/><rect x="198" y="226" width="16" height="26" rx="8"/>
        <circle cx="52" cy="204" r="4"/><circle cx="150" cy="204" r="4"/><circle cx="258" cy="204" r="4"/>
        <circle cx="82" cy="202" r="3"/><circle cx="228" cy="202" r="3"/>
      </g>
    </g>
    <g fill="#2a0e20" opacity="0.75">
      <path d="M640 330C660 290 690 260 720 250C716 290 740 310 760 330ZM680 336C700 312 736 300 764 304C742 322 730 334 720 340Z"/>
      <rect x="700" y="322" width="12" height="40"/>
    </g>
    ${road(348, 102, '#2a1414', '#ffd21f')}
    <path d="M120 390H260M480 398H640" stroke="#ffcf7a" stroke-opacity="0.25" stroke-width="8" stroke-linecap="round"/>
  </svg>`,

  tokyo: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#040714"/><stop offset="0.55" stop-color="#131a44"/><stop offset="1" stop-color="#3d1b5e"/></linearGradient>
      <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ff3fd0" stop-opacity="0.55"/><stop offset="1" stop-color="#ff3fd0" stop-opacity="0"/></radialGradient>
      <radialGradient id="glow2" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#2ee6ff" stop-opacity="0.55"/><stop offset="1" stop-color="#2ee6ff" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="800" height="450" fill="url(#sky)"/>
    ${stars(33, 50, 800, 450, 160, '#bfe9ff')}
    ${buildings(41, 0, 230, 330, 120, 290, ['#080c20', '#0b1230', '#070a1a'])}
    ${buildings(43, 560, 800, 330, 120, 300, ['#080c20', '#0b1230', '#070a1a'])}
    <ellipse cx="400" cy="300" rx="260" ry="160" fill="url(#glow)" opacity="0.45"/>
    <ellipse cx="250" cy="220" rx="170" ry="110" fill="url(#glow2)" opacity="0.4"/>
    <!-- neon signs -->
    <g>
      <rect x="30" y="90" width="150" height="34" rx="6" fill="#ff2f8f"/>${svgText('TOKYO', 105, 115, 19, '#fff')}
      <rect x="60" y="140" width="110" height="30" rx="6" fill="#22d3ee"/>${svgText('NEON', 115, 162, 15, '#041022')}
      <rect x="30" y="182" width="80" height="52" rx="6" fill="#ffd21f"/>${svgText('24H', 70, 205, 15, '#1b1200')}${svgText('RACE', 70, 224, 13, '#1b1200')}
      <rect x="630" y="100" width="140" height="34" rx="6" fill="#8b5cf6"/>${svgText('DRIFT', 700, 125, 18, '#fff')}
      <rect x="650" y="150" width="100" height="60" rx="6" fill="#ff2f8f"/>${svgText('TURBO', 700, 176, 15, '#fff')}${svgText('NIGHTS', 700, 198, 15, '#fff')}
      <rect x="330" y="120" width="140" height="30" rx="15" fill="#22d3ee" opacity="0.9"/>${svgText('SHIBUYA', 400, 142, 15, '#041022')}
    </g>
    ${road(330, 120, '#0c1020', '#ff3fd0')}
    <g opacity="0.5">
      <rect x="250" y="352" width="12" height="52" rx="6" fill="#22d3ee"/><rect x="540" y="366" width="16" height="56" rx="7" fill="#ff3fd0"/><rect x="120" y="372" width="10" height="40" rx="5" fill="#ffd21f"/><rect x="660" y="380" width="12" height="42" rx="6" fill="#8b5cf6"/>
    </g>
    ${rain(9, 100, 800, 450, '#d6b6ff')}
  </svg>`,

  dubai: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2a6b"/><stop offset="0.45" stop-color="#c25a4b"/><stop offset="0.78" stop-color="#ffb13d"/><stop offset="1" stop-color="#ffe08a"/></linearGradient>
      <radialGradient id="sun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff6cf"/><stop offset="0.35" stop-color="#ffd56a"/><stop offset="0.7" stop-color="#ff9c3a" stop-opacity="0.5"/><stop offset="1" stop-color="#ff9c3a" stop-opacity="0"/></radialGradient>
      <radialGradient id="haze" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffd77a" stop-opacity="0.5"/><stop offset="1" stop-color="#ffd77a" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="800" height="450" fill="url(#sky)"/>
    <circle cx="590" cy="250" r="220" fill="url(#sun)"/><circle cx="590" cy="250" r="58" fill="#fff5d1"/>
    <ellipse cx="400" cy="310" rx="420" ry="70" fill="url(#haze)"/>
    <!-- skyline -->
    ${buildings(51, 0, 300, 330, 60, 170, ['#3a2340', '#2d1b38', '#432a4c'])}
    ${buildings(53, 640, 800, 330, 80, 190, ['#3a2340', '#2d1b38', '#432a4c'])}
    <!-- Burj Khalifa -->
    <g fill="#2b1c3d">
      <path d="M430 330V120L444 96L448 60L452 34L456 8L460 34L464 60L468 96L482 120V330Z"/>
      <path d="M448 60L456 8L464 60Z" fill="#4b3358"/>
      <rect x="404" y="250" width="18" height="80"/><rect x="490" y="240" width="18" height="90"/>
      <rect x="380" y="280" width="16" height="50"/><rect x="516" y="275" width="16" height="55"/>
    </g>
    <g fill="#ffd76a" opacity="0.85">
      <rect x="452" y="120" width="3" height="110"/><rect x="458" y="140" width="3" height="100"/>
      <circle cx="456" cy="48" r="3"/><circle cx="456" cy="80" r="2.5"/><circle cx="456" cy="104" r="2.5"/>
      <g opacity="0.8">${Array.from({ length: 14 }, (_, i) => `<rect x="${60 + i * 16}" y="${330 - (i % 4) * 7}" width="6" height="5" fill="${i % 2 ? '#ffe08a' : '#ffb400'}"/>`).join('')}</g>
    </g>
    <!-- highway sweeping -->
    <path d="M0 372C200 340 560 340 800 372V450H0Z" fill="#201726"/>
    <path d="M0 372C200 340 560 340 800 372" fill="none" stroke="#ffd21f" stroke-width="5" opacity="0.8"/>
    <path d="M140 450C260 382 520 378 660 450" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="26 28" opacity="0.55"/>
    <g fill="#ffe08a" opacity="0.85">
      ${Array.from({ length: 12 }, (_, i) => `<circle cx="${40 + i * 66}" cy="${366 - Math.sin((i / 11) * Math.PI) * 20}" r="4"/>`).join('')}
    </g>
  </svg>`
};

for (const [id, svg] of Object.entries(TRACK_ART)) {
  mkdirSync(join(root, 'assets/img/tracks'), { recursive: true });
  writeFileSync(join(root, 'assets/img/tracks', `${id}.svg`), svg);
  renderPng(svg, 800, join(root, 'assets/img/tracks', `${id}.png`));
  console.log('track art', id);
}

// ---------------------------------------------------------------------------
// GAME LOGO WORDMARK (for loading screen)
// ---------------------------------------------------------------------------
const wordmark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 360" width="920" height="360">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffde0"/><stop offset="0.42" stop-color="#ffd92e"/><stop offset="0.78" stop-color="#ffb000"/><stop offset="1" stop-color="#ff7a00"/></linearGradient>
    <linearGradient id="c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7fe9ff"/><stop offset="1" stop-color="#1f7bff"/></linearGradient>
  </defs>
  <g transform="translate(460 0) skewX(-7) translate(-460 0)">
    <path d="${centeredText('RAFTAAR', 460, 240, 218, 2)}" fill="#03102b" stroke="#03102b" stroke-width="22" stroke-linejoin="round" opacity="0.75"/>
    <path d="${centeredText('RAFTAAR', 460, 240, 218, 2)}" fill="none" stroke="#041431" stroke-width="20" stroke-linejoin="round"/>
    <path d="${centeredText('RAFTAAR', 460, 240, 218, 2)}" fill="url(#g)"/>
  </g>
  <rect x="190" y="278" width="540" height="8" rx="4" fill="url(#c)"/>
  <path d="${centeredText('JAHAN RUKNA MANA HAI', 460, 336, 34, 12)}" fill="#a9c8f5"/>
</svg>`;
writeFileSync(join(root, 'assets/img/logo-wordmark.svg'), wordmark);
console.log('done');
