// Dev-only helper: decode a Draco GLB via the CJS WASM worker and parse it into
// a THREE.Group using the same GLTFLoader shipped to the game.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');

export async function parseGLB(glbPath, THREE) {
  globalThis.window = globalThis;
  globalThis.THREE = THREE;
  if (!globalThis.FileReader) globalThis.FileReader = class {};
  require(join(rootDir, 'vendor/GLTFLoader.js'));

  const buf = readFileSync(glbPath);
  const json = JSON.parse(buf.slice(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
  let src = buf;
  const tmp = join(rootDir, 'scripts', '_decoded_tmp.glb');
  if ((json.extensionsRequired || []).includes('KHR_draco_mesh_compression')) {
    execFileSync(process.execPath, [join(rootDir, 'scripts/decode-draco-glb.cjs'), glbPath, tmp], { stdio: 'inherit' });
    src = readFileSync(tmp);
    unlinkSync(tmp);
  }
  return new Promise((resolve, reject) => {
    new THREE.GLTFLoader().parse(
      src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength), '',
      (gltf) => resolve(gltf.scene), reject
    );
  });
}
