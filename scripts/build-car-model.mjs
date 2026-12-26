// Dev-only asset builder: converts the Draco-compressed Ferrari 458 base GLB
// into a compact, mobile-friendly plain GLB (vertex-clustered + quantized).
// Run: node scripts/build-car-model.mjs [targetTriangles]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGLB } from './decode-glb.mjs';

const require = createRequire(import.meta.url);
const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const THREE = require(join(rootDir, 'vendor/three.min.js'));
globalThis.window = globalThis;
globalThis.THREE = THREE;

const targetTris = Number(process.argv[2]) || 62000;
const srcPath = join(rootDir, 'scripts/_ferrari_source.glb');
const dstPath = join(rootDir, 'assets/models/ferrari.glb');

const scene = await parseGLB(srcPath, THREE);
scene.updateMatrixWorld(true);
const drop = /^(leather|interior_light|interior_dark|carpet|steering_wheel)$/i;
for (const o of [...scene.children]) {
  o.traverse(n => { if (drop.test(n.name || '') && n.parent) n.parent.remove(n); });
}

// Collect world-space mesh triangles + material names
const parts = [];
scene.traverse(o => {
  if (!o.isMesh || !o.geometry) return;
  const g = o.geometry;
  const posAttr = g.attributes.position, norAttr = g.attributes.normal, idx = g.index;
  if (!posAttr) return;
  const p = new Float32Array(posAttr.count * 3);
  const n = new Float32Array(norAttr ? norAttr.count * 3 : posAttr.count * 3);
  const v = new THREE.Vector3(), nv = new THREE.Vector3();
  const nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i).applyMatrix4(o.matrixWorld);
    p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z;
    if (norAttr) nv.fromBufferAttribute(norAttr, i).applyMatrix3(nm).normalize();
    else nv.set(0, 1, 0);
    n[i * 3] = nv.x; n[i * 3 + 1] = nv.y; n[i * 3 + 2] = nv.z;
  }
  const inds = idx ? new Uint32Array(idx.array) : Uint32Array.from({ length: posAttr.count }, (_, i) => i);
  parts.push({
    name: o.name || ('part_' + parts.length),
    material: Array.isArray(o.material) ? o.material[0].name : (o.material && o.material.name) || 'Body_Color',
    pos: p, nor: n, idx: inds
  });
});

function cluster(part, step) {
  const map = new Map();
  const inv = 1 / step;
  const pos = [], nor = [], outIdx = [];
  const total = part.idx.length;
  for (let t = 0; t < total; t += 3) {
    const tri = [];
    for (let k = 0; k < 3; k++) {
      const vi = part.idx[t + k];
      const x = part.pos[vi * 3], y = part.pos[vi * 3 + 1], z = part.pos[vi * 3 + 2];
      const key = Math.round(x * inv) + ',' + Math.round(y * inv) + ',' + Math.round(z * inv);
      let e = map.get(key);
      if (!e) {
        e = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, c: 0, id: pos.length / 3 };
        map.set(key, e);
        pos.push(0, 0, 0); nor.push(0, 0, 0);
      }
      e.x += x; e.y += y; e.z += z;
      e.nx += part.nor[vi * 3]; e.ny += part.nor[vi * 3 + 1]; e.nz += part.nor[vi * 3 + 2];
      e.c++;
      tri.push(e.id);
    }
    if (tri[0] !== tri[1] && tri[1] !== tri[2] && tri[2] !== tri[0]) outIdx.push(tri[0], tri[1], tri[2]);
  }
  for (const e of map.values()) {
    const id = e.id * 3;
    const nl = Math.hypot(e.nx, e.ny, e.nz) || 1;
    pos[id] = e.x / e.c; pos[id + 1] = e.y / e.c; pos[id + 2] = e.z / e.c;
    nor[id] = e.nx / nl; nor[id + 1] = e.ny / nl; nor[id + 2] = e.nz / nl;
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(outIdx) };
}

let step = 0.012, built = null, tris = Infinity;
for (let attempt = 0; attempt < 12; attempt++) {
  built = parts.map(p => cluster(p, step));
  tris = built.reduce((a, b) => a + b.idx.length / 3, 0);
  console.log('cluster step', step.toFixed(4), 'tris', tris);
  if (tris <= targetTris) break;
  step *= 1.22;
}

// Global bounds → root node scale/translation so Int16 normalized positions fit [-1,1]
let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
for (const b of built) for (let i = 0; i < b.pos.length; i += 3) for (let c = 0; c < 3; c++) {
  const val = b.pos[i + c];
  if (val < min[c]) min[c] = val;
  if (val > max[c]) max[c] = val;
}
const center = min.map((v, c) => (v + max[c]) * 0.5);
const half = max.map((v, c) => Math.max(1e-5, (v - min[c]) * 0.5));

const pad4 = n => (n + 3) & ~3;
const chunks = [];
let offset = 0;
function append(buf) {
  const pos = offset;
  chunks.push(buf);
  offset += buf.length;
  const pad = pad4(offset) - offset;
  if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
  return pos;
}

const gltf = {
  asset: { version: '2.0', generator: 'raftaar-car-optimizer' },
  extensionsUsed: ['KHR_mesh_quantization'],
  scene: 0, scenes: [{ nodes: [0] }],
  nodes: [{ name: 'RootNode', children: [], scale: half, translation: center }],
  meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }]
};
// Reuse the original 17 PBR material definitions by name
const jsonRaw = readFileSync(join(rootDir, 'scripts/_ferrari_source.glb'));
const jsonLen = jsonRaw.readUInt32LE(12);
const orig = JSON.parse(jsonRaw.slice(20, 20 + jsonLen).toString('utf8'));
gltf.materials = orig.materials.map(m => ({
  name: m.name,
  pbrMetallicRoughness: m.pbrMetallicRoughness,
  alphaMode: m.alphaMode,
  doubleSided: m.doubleSided
}));

for (let i = 0; i < parts.length; i++) {
  const part = parts[i], b = built[i];
  const vCount = b.pos.length / 3;
  const posI16 = new Int16Array(b.pos.length);
  for (let j = 0; j < b.pos.length; j++) {
    const q = Math.round((b.pos[j] - center[j % 3]) / half[j % 3] * 32767);
    posI16[j] = Math.max(-32767, Math.min(32767, q));
  }
  const norI8 = new Int8Array(b.nor.length);
  for (let j = 0; j < b.nor.length; j++) {
    norI8[j] = Math.max(-127, Math.min(127, Math.round(b.nor[j] * 127)));
  }
  const idxArr = vCount <= 65535 ? new Uint16Array(b.idx) : new Uint32Array(b.idx);

  const pOff = append(Buffer.from(posI16.buffer));
  gltf.bufferViews.push({ buffer: 0, byteOffset: pOff, byteLength: posI16.byteLength, target: 34962 });
  const posAcc = gltf.accessors.length;
  gltf.accessors.push({ bufferView: gltf.bufferViews.length - 1, componentType: 5122, count: vCount, type: 'VEC3', normalized: true, min: [-1, -1, -1], max: [1, 1, 1] });

  const nOff = append(Buffer.from(norI8.buffer));
  gltf.bufferViews.push({ buffer: 0, byteOffset: nOff, byteLength: norI8.byteLength, target: 34962 });
  const norAcc = gltf.accessors.length;
  gltf.accessors.push({ bufferView: gltf.bufferViews.length - 1, componentType: 5120, count: vCount, type: 'VEC3', normalized: true });

  const iOff = append(Buffer.from(idxArr.buffer));
  gltf.bufferViews.push({ buffer: 0, byteOffset: iOff, byteLength: idxArr.byteLength, target: 34963 });
  const idxAcc = gltf.accessors.length;
  gltf.accessors.push({ bufferView: gltf.bufferViews.length - 1, componentType: idxArr instanceof Uint16Array ? 5123 : 5125, count: idxArr.length, type: 'SCALAR' });

  const matIdx = gltf.materials.findIndex(m => m.name === part.material);
  gltf.meshes.push({ name: part.name, primitives: [{ attributes: { POSITION: posAcc, NORMAL: norAcc }, indices: idxAcc, material: matIdx >= 0 ? matIdx : 0 }] });
  gltf.nodes.push({ name: part.name, mesh: i });
  gltf.nodes[0].children.push(i + 1);
}

const bin = Buffer.concat(chunks);
gltf.buffers[0].byteLength = bin.length;
const jsonBuf = Buffer.from(JSON.stringify(gltf), 'utf8');
const jsonPad = pad4(jsonBuf.length) - jsonBuf.length;
const total = 12 + 8 + jsonBuf.length + jsonPad + 8 + bin.length;
const out = Buffer.alloc(total);
out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(total, 8);
out.writeUInt32LE(jsonBuf.length + jsonPad, 12); out.write('JSON', 16, 'ascii');
jsonBuf.copy(out, 20); out.fill(0x20, 20 + jsonBuf.length, 20 + jsonBuf.length + jsonPad);
const binOff = 20 + jsonBuf.length + jsonPad;
out.writeUInt32LE(bin.length, binOff); out.write('BIN\0', binOff + 4, 'ascii');
bin.copy(out, binOff + 8);
writeFileSync(dstPath, out);
console.log('wrote', dstPath, 'tris', tris, 'meshes', gltf.meshes.length, (out.length / 1048576).toFixed(2), 'MB');
