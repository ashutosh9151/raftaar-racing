// Dev-only CJS helper: decode KHR_draco_mesh_compression in a GLB into plain
// accessors/bufferViews using the shipped Draco WASM decoder.
// Usage: node scripts/decode-draco-glb.cjs <in.glb> <out.glb>
const fs = require('fs');
const path = require('path');

function readGLB(file) {
  const buf = fs.readFileSync(file);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
  const binOff = 20 + jsonLen + 8;
  const bin = buf.slice(binOff, binOff + buf.readUInt32LE(binOff - 4));
  return { json, bin };
}
const pad4 = n => (n + 3) & ~3;

async function main() {
  const [inPath, outPath] = process.argv.slice(2);
  const { json, bin } = readGLB(inPath);
  const dracoDir = path.join(__dirname, '..', 'vendor', 'draco');
  const factory = require(path.join(dracoDir, 'draco_wasm_wrapper.js'));
  const m = await factory({ wasmBinary: fs.readFileSync(path.join(dracoDir, 'draco_decoder.wasm')) });
  const dec = new m.Decoder();
  const chunks = [bin];
  let offset = bin.length;
  const append = (b) => {
    const pos = offset;
    chunks.push(b);
    offset += b.length;
    const pad = pad4(offset) - offset;
    if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
    return pos;
  };

  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      const ext = prim.extensions && prim.extensions.KHR_draco_mesh_compression;
      if (!ext) continue;
      const bv = json.bufferViews[ext.bufferView];
      const data = new Uint8Array(bin.buffer, bin.byteOffset + (bv.byteOffset || 0), bv.byteLength);
      const db = new m.DecoderBuffer();
      db.Init(data, data.length);
      const dm = new m.Mesh();
      const st = dec.DecodeBufferToMesh(db, dm);
      if (!st.ok()) throw new Error('Draco decode failed: ' + st.error_msg());
      const nFaces = dm.num_faces();
      const indices = new m.DracoInt32Array();
      const idxArr = nFaces * 3 > 65535 ? new Uint32Array(nFaces * 3) : new Uint16Array(nFaces * 3);
      for (let f = 0; f < nFaces; f++) {
        dec.GetFaceFromMesh(dm, f, indices);
        idxArr[f * 3] = indices.GetValue(0);
        idxArr[f * 3 + 1] = indices.GetValue(1);
        idxArr[f * 3 + 2] = indices.GetValue(2);
      }
      const idxOff = append(Buffer.from(idxArr.buffer));
      json.bufferViews.push({ buffer: 0, byteOffset: idxOff, byteLength: idxArr.byteLength, target: 34963 });
      prim.indices = json.accessors.length;
      json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType: idxArr instanceof Uint32Array ? 5125 : 5123, count: idxArr.length, type: 'SCALAR' });

      prim.attributes = {};
      for (const [semantic, dracoId] of Object.entries(ext.attributes || {})) {
        if (semantic === 'TEXCOORD_0') continue; // game uses solid PBR materials
        const attr = dec.GetAttribute(dm, dracoId);
        if (!attr) throw new Error('missing Draco attribute ' + semantic);
        const comps = attr.num_components(), dt = attr.data_type(), n = attr.size();
        let arr;
        if (dt === 9) {
          const out = new m.DracoFloat32Array();
          dec.GetAttributeFloatForAllPoints(dm, attr, out);
          arr = new Float32Array(n * comps);
          for (let i = 0; i < n * comps; i++) arr[i] = out.GetValue(i);
        } else if (dt === 2) {
          const out = new m.DracoUInt8Array();
          dec.GetAttributeUInt8ForAllPoints(dm, attr, out);
          arr = new Uint8Array(n * comps);
          for (let i = 0; i < n * comps; i++) arr[i] = out.GetValue(i);
        } else throw new Error('unsupported draco data_type ' + dt);
        const aOff = append(Buffer.from(arr.buffer));
        json.bufferViews.push({ buffer: 0, byteOffset: aOff, byteLength: arr.byteLength, target: 34962 });
        prim.attributes[semantic] = json.accessors.length;
        const acc = {
          bufferView: json.bufferViews.length - 1,
          componentType: dt === 9 ? 5126 : 5121, count: n,
          type: comps === 1 ? 'SCALAR' : comps === 2 ? 'VEC2' : comps === 3 ? 'VEC3' : 'VEC4'
        };
        if (semantic === 'POSITION') {
          const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
          for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) {
            const v = arr[i * 3 + c];
            if (v < min[c]) min[c] = v;
            if (v > max[c]) max[c] = v;
          }
          acc.min = min; acc.max = max;
        }
        json.accessors.push(acc);
      }
      delete prim.extensions.KHR_draco_mesh_compression;
      if (!Object.keys(prim.extensions).length) delete prim.extensions;
    }
  }
  json.extensionsUsed = (json.extensionsUsed || []).filter(e => e !== 'KHR_draco_mesh_compression');
  json.extensionsRequired = (json.extensionsRequired || []).filter(e => e !== 'KHR_draco_mesh_compression');
  if (!json.extensionsRequired.length) delete json.extensionsRequired;
  const outBin = Buffer.concat(chunks);
  json.buffers[0].byteLength = outBin.length;
  const jsonBuf = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonPad = pad4(jsonBuf.length) - jsonBuf.length;
  const size = 12 + 8 + jsonBuf.length + jsonPad + 8 + outBin.length;
  const out = Buffer.alloc(size);
  out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(size, 8);
  out.writeUInt32LE(jsonBuf.length + jsonPad, 12); out.write('JSON', 16, 'ascii');
  jsonBuf.copy(out, 20); out.fill(0x20, 20 + jsonBuf.length, 20 + jsonBuf.length + jsonPad);
  const binChunkOff = 20 + jsonBuf.length + jsonPad;
  out.writeUInt32LE(outBin.length, binChunkOff); out.write('BIN\0', binChunkOff + 4, 'ascii');
  outBin.copy(out, binChunkOff + 8);
  fs.writeFileSync(outPath, out);
  console.log('decoded ->', outPath, (size / 1048576).toFixed(2), 'MB');
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
