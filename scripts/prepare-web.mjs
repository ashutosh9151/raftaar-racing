// Copies the web game files (source of truth = repo root) into www/ for Capacitor.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const www = join(root, 'www');

const ITEMS = ['index.html', 'manifest.json', 'sw.js', 'icons', 'screenshots', 'vendor', 'js', 'assets'];

rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });

for (const item of ITEMS) {
  const src = join(root, item);
  if (!existsSync(src)) {
    console.warn(`[prepare-web] missing: ${item}`);
    continue;
  }
  cpSync(src, join(www, item), { recursive: true });
}

console.log('[prepare-web] www/ ready');
