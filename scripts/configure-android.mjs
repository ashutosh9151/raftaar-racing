// Applies native Android tweaks after `npx cap add android`:
//  - custom RAFTAAR launcher icons + adaptive icons + splash screens
//  - landscape-only game orientation
//  - always-on screen + fullscreen in MainActivity
import { cpSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const androidDir = join(root, 'android');
const resDir = join(androidDir, 'app/src/main/res');
const nativeResDir = join(root, 'native/android/res');
const manifestPath = join(androidDir, 'app/src/main/AndroidManifest.xml');

if (!existsSync(androidDir)) {
  console.error('[configure-android] android/ folder not found. Run "npx cap add android" first.');
  process.exit(1);
}

// 1) Custom icons + splash screens (overwrites Capacitor defaults)
if (existsSync(nativeResDir) && existsSync(resDir)) {
  cpSync(nativeResDir, resDir, { recursive: true, force: true });
  console.log('[configure-android] Custom launcher icons + adaptive icons + splash screens applied');
} else {
  console.warn('[configure-android] native/android/res not found, skipping custom icons');
}

// 2) Landscape lock in AndroidManifest.xml
if (existsSync(manifestPath)) {
  let xml = readFileSync(manifestPath, 'utf8');
  if (/android:screenOrientation=/.test(xml)) {
    xml = xml.replace(/android:screenOrientation="[^"]*"/, 'android:screenOrientation="sensorLandscape"');
  } else {
    xml = xml.replace(/<activity(\s)/, '<activity android:screenOrientation="sensorLandscape"$1');
  }
  writeFileSync(manifestPath, xml);
  console.log('[configure-android] Landscape orientation set');
} else {
  console.warn('[configure-android] AndroidManifest.xml not found, skipped orientation');
}

// 3) Find MainActivity.java (works even if the app id was changed)
function findFile(dir, name) {
  if (!existsSync(dir)) return null;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    let st;
    try { st = statSync(full); } catch (e) { continue; }
    if (st.isDirectory()) {
      const found = findFile(full, name);
      if (found) return found;
    } else if (entry === name) {
      return full;
    }
  }
  return null;
}

const mainActivityPath =
  findFile(join(androidDir, 'app/src/main/java'), 'MainActivity.java') ||
  join(androidDir, 'app/src/main/java/com/ashutosh/raftaar/MainActivity.java');

// 4) Keep screen on + immersive fullscreen in MainActivity.java
if (existsSync(mainActivityPath)) {
  let java = readFileSync(mainActivityPath, 'utf8');
  if (!java.includes('FLAG_KEEP_SCREEN_ON')) {
    const replacement = `public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_FULLSCREEN);
    }
}`;
    const next = java.replace(/public class MainActivity extends BridgeActivity\s*\{\s*\}/, replacement);
    if (next !== java) {
      writeFileSync(mainActivityPath, next);
      console.log('[configure-android] MainActivity: keep-screen-on + fullscreen added');
    } else {
      console.warn('[configure-android] MainActivity pattern not matched, skipped');
    }
  } else {
    console.log('[configure-android] MainActivity already configured');
  }
} else {
  console.warn('[configure-android] MainActivity.java not found, skipped');
}
