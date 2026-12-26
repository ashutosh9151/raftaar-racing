// Dev QA tool: supersampled software renderer for the procedural 3D vehicles.
// Smooth interpolated normals, Blinn-Phong + studio environment reflections,
// 2x supersampling with box downsample. Usage: node scripts/preview-cars.mjs [front|rear]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { parseGLB } from './decode-glb.mjs';

const require = createRequire(import.meta.url);
const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');

/* ----------------------------- PNG encoder -------------------------------- */
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0); const td = Buffer.concat([Buffer.from(type, 'ascii'), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0); return Buffer.concat([len, td, crc]); }
function encodePNG(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) { raw[y * (width * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

/* --------------------------- Three.js + factory --------------------------- */
const THREE = require(join(rootDir, 'vendor/three.min.js'));
globalThis.window = globalThis;
globalThis.THREE = THREE;
new Function(readFileSync(join(rootDir, 'js/glb-car.js'), 'utf8'))();
new Function(readFileSync(join(rootDir, 'js/cars3d.js'), 'utf8'))();
// Use pre-decoded plain GLB for Node preview (Draco WASM async hangs in this env).
const glbScene = await parseGLB(join(rootDir, 'scripts/_ferrari_plain.glb'), THREE);
window.GLBCar.inject(glbScene);

const VEHS = JSON.parse(readFileSync(join(rootDir, 'scripts/_vehs.json'), 'utf8'));
const view = process.argv[2] || 'front';
const CW = 400, CH = 260, COLS = 4, SS = 2;
const SW = CW * SS, SH = CH * SS;
const rows = Math.ceil(VEHS.length / COLS);
const W = CW * COLS, H = CH * rows;
const png = { data: new Uint8Array(W * H * 4) };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 4, g = y / H;
  png.data[i] = 14 + 20 * g; png.data[i + 1] = 22 + 28 * g; png.data[i + 2] = 46 + 54 * g; png.data[i + 3] = 255;
}

function project(cam, v) {
  const p = v.clone().project(cam);
  return [(p.x * 0.5 + 0.5) * SW, (1 - (p.y * 0.5 + 0.5)) * SH, p.z];
}
function aces(x) { return Math.max(0, Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14))); }
function studioEnv(dir) {
  // Soft studio gradient with bright overhead softbox + cyan/orange side strips
  const up = Math.max(0, dir.y);
  let r = 0.10 + 0.24 * up, g = 0.14 + 0.28 * up, b = 0.24 + 0.34 * up;
  const top = Math.pow(Math.max(0, dir.y), 12);
  r += 1.25 * top; g += 1.28 * top; b += 1.35 * top;
  const cyan = Math.pow(Math.max(0, -dir.x * 0.8 + dir.y * 0.35), 10);
  r += 0.14 * cyan; g += 0.72 * cyan; b += 1.05 * cyan;
  const warm = Math.pow(Math.max(0, dir.x * 0.75 - dir.y * 0.2), 12);
  r += 0.95 * warm; g += 0.55 * warm; b += 0.18 * warm;
  return [r, g, b];
}

const baseCam = new THREE.PerspectiveCamera(26, CW / CH, 0.1, 60);
if (view === 'front') baseCam.position.set(3.1, 1.65, -4.4);
else baseCam.position.set(-3.2, 1.75, 4.4);
baseCam.lookAt(0, 0.62, 0);
baseCam.updateMatrixWorld(true);
baseCam.updateProjectionMatrix();
const L1 = new THREE.Vector3(4.5, 8.5, -5.5).normalize();
const L2 = new THREE.Vector3(-5.5, 4.2, 6).normalize();
const L3 = new THREE.Vector3(-2.5, 2.8, -6).normalize();

VEHS.forEach((veh, idx) => {
  const col = idx % COLS, row = Math.floor(idx / COLS);
  const ox = col * CW, oy = row * CH;
  const zbuf = new Float32Array(SW * SH).fill(Infinity);
  const color = new Float32Array(SW * SH * 3);
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    const gi = ((oy + (y >> 1)) * W + ox + (x >> 1)) * 4;
    const i = (y * SW + x) * 3;
    color[i] = png.data[gi] / 255; color[i + 1] = png.data[gi + 1] / 255; color[i + 2] = png.data[gi + 2] / 255;
  }

  const cellCam = new THREE.PerspectiveCamera(28, CW / CH, 0.1, 60);
  cellCam.position.copy(baseCam.position);
  cellCam.lookAt(0, 0.58, 0);
  if (veh.type === 'BIKE' && process.argv[3] !== 'nobikezoom') {
    cellCam.position.multiplyScalar(0.62); cellCam.position.y = 1.0;
    cellCam.lookAt(0, 0.70, 0);
  }
  cellCam.updateMatrixWorld(true); cellCam.updateProjectionMatrix();

  // soft contact shadow
  const shadowPts = [];
  for (let a = 0; a < 32; a++) { const t = a / 32 * Math.PI * 2; shadowPts.push(project(cellCam, new THREE.Vector3(Math.cos(t) * (veh.type === 'BIKE' ? 0.65 : 1.25), 0.005, Math.sin(t) * (veh.type === 'BIKE' ? 1.2 : 2.35)))); }
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    let inside = false;
    for (let i = 0, j = shadowPts.length - 1; i < shadowPts.length; j = i++) {
      const xi = shadowPts[i][0], yi = shadowPts[i][1], xj = shadowPts[j][0], yj = shadowPts[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    if (inside) { const i = (y * SW + x) * 3; color[i] *= 0.48; color[i + 1] *= 0.50; color[i + 2] *= 0.60; }
  }

  const car = CarFactory.create(veh, { paint: veh.color, neon: '#00f0ff', rimIdx: 1, spoilerIdx: 0, exhaustIdx: 1 });
  car.updateMatrixWorld(true);
  const meshes = [];
  car.traverse(o => { if (o.isMesh && o.visible && o.geometry) meshes.push(o); });
  meshes.sort((a, b) => (a.material.transparent ? 1 : 0) - (b.material.transparent ? 1 : 0));

  for (const mesh of meshes) {
    const geo = mesh.geometry, pos = geo.attributes.position, nor = geo.attributes.normal, idx = geo.index;
    const m = mesh.material, mat4 = mesh.matrixWorld;
    const nm = new THREE.Matrix3().getNormalMatrix(mat4);
    const base = m.color || { r: 1, g: 1, b: 1 };
    const em = m.emissive || null;
    const basic = m.isMeshBasicMaterial || (!m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial);
    const alphaM = m.transparent ? (m.opacity != null ? m.opacity : 1) : 1;
    const metal = m.metalness || 0, rough = m.roughness != null ? m.roughness : 0.5;
    const count = pos.count;
    const pts = [], world = [], wnorm = [];
    for (let i = 0; i < count; i++) {
      const wv = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mat4);
      world.push(wv);
      pts.push(project(cellCam, wv));
      const ln = nor ? new THREE.Vector3().fromBufferAttribute(nor, i) : new THREE.Vector3(0, 1, 0);
      wnorm.push(ln.applyMatrix3(nm).normalize());
    }
    const triCount = idx ? idx.count / 3 : count / 3;
    for (let t = 0; t < triCount; t++) {
      const ia = idx ? idx.getX(t * 3) : t * 3, ib = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, ic = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      const pa = pts[ia], pb = pts[ib], pc = pts[ic];
      if (pa[2] > 1 || pb[2] > 1 || pc[2] > 1 || pa[2] < -1 || pb[2] < -1 || pc[2] < -1) continue;
      const A = world[ia], B = world[ib], C = world[ic];
      const fn = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(C, A)).normalize();
      const viewDir0 = new THREE.Vector3().subVectors(cellCam.position, A).normalize();
      const facing = fn.dot(viewDir0);
      if ((!m.side || m.side === THREE.FrontSide) && facing < 0) continue;
      if (m.side === THREE.BackSide && facing > 0) continue;
      const nA = wnorm[ia], nB = wnorm[ib], nC = wnorm[ic];
      const orient = facing < 0 ? -1 : 1;
      const minX = Math.max(0, Math.floor(Math.min(pa[0], pb[0], pc[0])));
      const maxX = Math.min(SW - 1, Math.ceil(Math.max(pa[0], pb[0], pc[0])));
      const minY = Math.max(0, Math.floor(Math.min(pa[1], pb[1], pc[1])));
      const maxY = Math.min(SH - 1, Math.ceil(Math.max(pa[1], pb[1], pc[1])));
      const area = (pb[0] - pa[0]) * (pc[1] - pa[1]) - (pb[1] - pa[1]) * (pc[0] - pa[0]);
      if (Math.abs(area) < 1e-6) continue;
      const inv = 1 / area;
      for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w0 = ((pb[0] - pa[0]) * (py - pa[1]) - (pb[1] - pa[1]) * (px - pa[0])) * inv;
        const w1 = ((pc[0] - pb[0]) * (py - pb[1]) - (pc[1] - pb[1]) * (px - pb[0])) * inv;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = pa[2] * w2 + pb[2] * w1 + pc[2] * w0;
        const pi = y * SW + x;
        if (z >= zbuf[pi]) continue;
        if (alphaM >= 0.99) zbuf[pi] = z;
        let r, g, b;
        if (basic) { r = base.r; g = base.g; b = base.b; }
        else {
          const nx = (nA.x * w2 + nB.x * w1 + nC.x * w0) * orient;
          const ny = (nA.y * w2 + nB.y * w1 + nC.y * w0) * orient;
          const nz = (nA.z * w2 + nB.z * w1 + nC.z * w0) * orient;
          const nl = Math.hypot(nx, ny, nz) || 1;
          const N = new THREE.Vector3(nx / nl, ny / nl, nz / nl);
          const V = new THREE.Vector3().subVectors(cellCam.position,
            new THREE.Vector3(A.x * w2 + B.x * w1 + C.x * w0, A.y * w2 + B.y * w1 + C.y * w0, A.z * w2 + B.z * w1 + C.z * w0)).normalize();
          const d1 = Math.max(0, N.dot(L1)), d2 = Math.max(0, N.dot(L2)), d3 = Math.max(0, N.dot(L3));
          const diff = 0.30 + 0.98 * d1 + 0.48 * d2 + 0.26 * d3;
          const shininess = 12 + (1 - rough) * 110;
          const Hv = L1.clone().add(V).normalize();
          const spec = Math.pow(Math.max(0, N.dot(Hv)), shininess) * (0.25 + metal * 0.85) * (1 - rough * 0.7);
          const R = N.clone().multiplyScalar(2 * N.dot(V)).sub(V);
          const env = studioEnv(R);
          const fres = Math.pow(1 - Math.max(0, N.dot(V)), 4);
          const refl = (0.10 + metal * 0.52 + fres * 0.35) * (1 - rough * 0.55);
          r = base.r * diff + spec + env[0] * refl;
          g = base.g * diff + spec + env[1] * refl;
          b = base.b * diff + spec + env[2] * refl;
          if (em) { r += em.r * 0.35; g += em.g * 0.35; b += em.b * 0.35; }
        }
        // ACES tone map + sRGB gamma
        r = Math.pow(aces(r * 1.08), 1 / 2.2); g = Math.pow(aces(g * 1.08), 1 / 2.2); b = Math.pow(aces(b * 1.08), 1 / 2.2);
        const ci = pi * 3, a = alphaM * 0.85;
        color[ci] = color[ci] * (1 - a) + r * a;
        color[ci + 1] = color[ci + 1] * (1 - a) + g * a;
        color[ci + 2] = color[ci + 2] * (1 - a) + b * a;
      }
    }
  }
  // box-filter downsample + cell border
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    const gi = ((oy + y) * W + ox + x) * 4;
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) {
      const ci = ((y * SS + dy) * SW + x * SS + dx) * 3;
      r += color[ci]; g += color[ci + 1]; b += color[ci + 2];
    }
    const n = SS * SS;
    png.data[gi] = Math.min(255, Math.round(r / n * 255));
    png.data[gi + 1] = Math.min(255, Math.round(g / n * 255));
    png.data[gi + 2] = Math.min(255, Math.round(b / n * 255));
    png.data[gi + 3] = 255;
  }
  for (let x = 0; x < CW; x++) { for (const yy of [0, CH - 1]) { const gi = ((oy + yy) * W + ox + x) * 4; png.data[gi] = 40; png.data[gi + 1] = 70; png.data[gi + 2] = 120; } }
  for (let y = 0; y < CH; y++) { for (const xx of [0, CW - 1]) { const gi = ((oy + y) * W + ox + xx) * 4; png.data[gi] = 40; png.data[gi + 1] = 70; png.data[gi + 2] = 120; } }
  CarFactory.disposeGroup(car);
});
const out = join(rootDir, 'scripts', `_preview_${view}.png`);
writeFileSync(out, encodePNG(W, H, png.data));
console.log('wrote', out, W, H);
