<div align="center">

<img src="assets/splash.png" width="180" alt="RAFTAAR App Icon" />

# RAFTAAR: Jahan Rukna Mana Hai

**A real-time Three.js 3D arcade racer — playable in the browser as an installable PWA and shippable as an Android APK**

[Live PWA](https://ashutosh9151.github.io/raftaar-racing/) · [Report an issue](https://github.com/ashutosh9151/raftaar-racing/issues)

</div>

> **Fan-made project.** Not affiliated with Rockstar Games or any vehicle manufacturer. All vehicle names, circuits, sponsors and branding are original.

---

## Overview

RAFTAAR started life as a 2D Canvas pseudo-3D racer. The racing view is now a **full Three.js 3D engine** (`js/engine3d.js` + modular helpers in `js/`), while the 2D Canvas showroom, menus, modals and HUD continue to work exactly as before. If WebGL is unavailable (or the engine cannot start), the game automatically falls back to the original 2D pseudo-3D renderer so nobody is locked out.

- **6 handcrafted circuits** with real closed-loop spline geometry, curvature, racing lines and corner-speed profiles
- **16 vehicles** — 12 supercars and 4 superbikes — with paint, neon underglow, rims, spoilers, exhausts and 5-tier tuning
- **6 game modes** — Career (50 events), Quick Race, Police Chase, Bike vs Car, Time Trial and Daily Challenge
- **7 AI rivals** on every grid, plus dedicated police interceptors or rival superbikes in the special modes
- **Bilingual Hindi + English live voice commentary** with a context-aware Voice Director
- **Installable PWA** with offline play, plus **one-click Android APK builds** via GitHub Actions

---

## The 3D Racing Engine — Feature Breakdown

| # | Feature | How it is implemented |
| :-: | :--- | :--- |
| 1 | **Loft-geometry cars** | `js/car-loft.js` builds each car body from cross-section lofting, with a separate wheel/steering group per wheel, front and rear wings, headlights, taillights, exhaust flames and neon underglow. Superbikes get a fairing, forks and a rider. |
| 2 | **Procedural canvas textures** | `js/textures.js` paints asphalt with rubber marks, red/white kerbs, glossy liveries with racing stripes and door numbers, a fictional sponsor atlas, start-gantry banner, checkerboard finish and track-specific ground — all generated at runtime, no image downloads. |
| 3 | **Single-sun soft shadows** | A directional sun with PCF soft shadow mapping follows the player car and re-centres its shadow frustum every frame, so shadows stay crisp over the whole 2–3 km lap. |
| 4 | **GPU instancing** | Thousands of animated fans (with a vertex-shader wobble uniform), instanced trees (trunks, pines, leafy canopies), instanced fence posts and rails are drawn with `InstancedMesh` / custom instanced geometry in `js/track3d.js`. |
| 5 | **Racing-line AI** | `js/ai3d.js` makes rivals follow a pre-computed racing line, brake for upcoming corners using the track's corner-speed profile, pull out to overtake slower cars, avoid contact and gently rubber-band to keep races close. |
| 6 | **Golden-evening sky & glossy paint** | A custom sky dome shader blends a sunset gradient with sun glow and horizon haze; paint materials are glossy with a generated environment map for real reflections, plus clearcoat-style highlights on bodywork. |
| 7 | **God rays & bloom** | `js/fx3d.js` (`RT_FX.PostFX`) renders the scene to an HDR buffer, extracts bright pixels, runs a separable blur for bloom and a radial light-shaft pass for god rays, then composites the final image with ACES tone mapping, gamma correction and a vignette. |
| 8 | **Sparks & tyre smoke** | A GPU point-sprite particle system spawns sparks and tyre smoke on drifts, nitro bursts, wall collisions, crashes and off-road excursions. |
| 9 | **Motion blur with a sharp player car** | The player car lives on Three.js layer 1. The post-processing pipeline renders the world (layer 0) into a motion-blurred buffer and the player (layer 1, with its own lights) into a separate crisp buffer, then composites the sharp car over the blurred scene. |
| 10 | **Full race HUD** | DOM HUD shows live position (`3/8`), lap counter, speed, gear, nitro, damage, race timer, distance, off-road warning, circular minimap traced from the real spline and the active 3D FX quality chip. |

### Adaptive quality & performance

The 3D renderer watches the frame rate and steps quality up or down automatically (`AUTO (ADAPTIVE)` mode):

- **CINEMATIC (desktop default)** — high pixel ratio, 2048 shadow map, bloom + god rays + motion blur.
- **BALANCED (mobile default in adaptive mode)** — moderate pixel ratio, 1024 shadow map, bloom only.
- **PERFORMANCE** — pixel ratio 1, 512 shadow map, all post-processing disabled.

When FPS drops below the target for consecutive windows, god rays and motion blur are the first things disabled; when FPS recovers for several seconds, quality is raised again. You can pin any level in **AUDIO settings → `3D FX`** (`AUTO`, `CINEMATIC`, `PERFORMANCE`); the choice is saved with your progress. When the renderer is running in 2D fallback, the HUD chip reads `2D FALLBACK`.

---

## Bilingual Voice Commentary

The commentary system in `js/voice.js` (`RT_Voice`, the "Voice Director") replaces the old single-line callouts:

- **17 event keys**, each with 2–3 Hindi and 2–3 English variants picked at random so repeated events do not sound robotic: race start, overtake, taking P1, losing the lead, crash, near miss, nitro, police warning, off-road, back on road, jump, lap complete, final lap, finish, podium, mid-pack finish and busted.
- **Dynamic placeholders** — lap callouts speak the current lap number (e.g. "Lap 2 of 3").
- **Bilingual delivery** — Hindi lines use a `hi-IN` voice, English lines an Indian-English `en-IN` voice (falling back gracefully through `en-GB`, `en-AU`, `en-US`).
- **Priority, cooldown and banner sync** — important events (finish, crash, police) pre-empt lower-priority chatter with per-key cooldowns; every line is also displayed in the on-screen commentary banner.
- **Silence-safe** — respects the mute toggle and volume slider, and falls back to the built-in legacy `LINES` table if the module is missing.
- Test the voice packs any time from **AUDIO settings → `TEST COMMENTATOR VOICE`**. If `index.html` is opened without the module (e.g. a stripped build), the legacy single-line commentary still works.

---

## Game Features

- **Acoustic-first Web Audio engine** — multi-gear engine synthesised from each vehicle's pitch value, turbo whistle, nitro bass drop, wind rush, crash, police sirens and adaptive EDM.
- **Real arcade steering physics** — corners have genuine curvature that pushes the car outward unless you steer into the apex; steering builds lateral velocity and body yaw, drifting (brake + steer at speed) loosens grip and recharges nitro, and off-road excursions add heavy drag.
- **Solid collisions & damage** — hitting barriers or rivals costs speed, adds damage, bounces the car back with a camera shake and screen flash; rivals hold their racing line instead of auto-dodging, while clean close passes still pay a near-miss bonus. Above 70% damage the engine smokes and top speed / acceleration are reduced.
- **Career mode** — 50 events from Rookie to Legend with coin rewards and stage progression.
- **Rival Challenge (VS)** — each track/mode has a named rival with stats and a taunt; challenge them straight from the home card.
- **Daily Goals & Daily Bonus** — four daily tasks (finish a race, win a race, fire Nitro five times, hit 280 KM/H) with claimable coin rewards, plus a once-a-day bonus.
- **Garage 2.0** — a full-screen showroom listing all 16 machines (locked ones previewable in full 3D), with ALL / CARS / BIKES / OWNED filters, an explicit BUY or EQUIP action so nothing is purchased by accident, and a customise panel with paint, neon underglow, rims, spoilers, exhaust styles, engine/turbo/tires/nitro upgrades and a power score.
- **Game-style home lobby** — compact top status bar, the selected machine on a 3D turntable, mode strip, clickable circuit and Daily Goals / Rival VS cards, and a dominant RACE NOW dock with quick GARAGE and CIRCUITS access.
- **Auto-save** — coins, XP, level, career stage, owned vehicles, upgrades, cosmetics, audio, language and 3D FX mode are stored in `localStorage`. Vehicles unlock at their required level before they can be bought.
- **Offline-first PWA** — the service worker (`sw.js`) pre-caches the full app shell and runtime-caches the rest, so the game runs without a network after the first load.
- **Mobile-first controls** — compact inline-SVG UI, large 64px+ steering and pedal buttons with clear press feedback, a first-race controls hint during the countdown, safe-area padding for notches and a wake lock so the screen does not sleep mid-race.

---

## Controls

| Action | Keyboard | Mobile touch |
| :--- | :---: | :---: |
| Accelerate (Gas) | `W` / `↑` | **GAS** button |
| Brake / initiate drift | `S` / `↓` | **BRAKE / DRIFT** button |
| Steer left / right | `A` / `D` / `←` / `→` | **◀ / ▶** buttons |
| Ignite Nitro | `Space` | **IGNITE NITRO** |
| Rotate lobby showroom / garage preview | Click & drag | Touch & drag |
| Exit race | — | Pause icon button in the HUD |

---

## Circuits & Modes

| Circuit | Weather | Character |
| :--- | :--- | :--- |
| Mumbai Coastal Road | Rain | Sea spray, coastal bridges, long sweepers |
| Delhi Neon Night | Neon | Midnight neon, sharp corners, dense skyline |
| Ladakh Snow Mountain | Snow | High-altitude snowfall, mountain fog |
| Jaipur Desert Sunset | Dust | Royal sunset, palace arches, desert dust |
| Tokyo Neon City | Rain + Neon | Cyberpunk rain, tight hairpins |
| Dubai Highway | Clear | Golden hour, mega straight built for 340 KM/H |

**Modes:** Career, Quick Race, Police Chase (outrun interceptors for 3 minutes), Bike vs Car (mixed hypercars and superbikes), Time Trial (beat your sector best) and Daily Challenge (double coins and XP).

---

## Run Locally

The web build has **no bundler and no build step** — it is plain HTML, CSS and classic scripts. Serve the repository root over HTTP (the service worker needs `http://localhost` or HTTPS; opening `index.html` via `file://` works for a quick look but disables the PWA).

```bash
# any static server works, e.g.:
python3 -m http.server 8080
# then open http://localhost:8080
```

or

```bash
npx serve .
```

The Three.js runtime is vendored in `vendor/` (`three.min.js`, `GLTFLoader.js`, `DRACOLoader.js` and the DRACO decoder), so the game works completely offline with no CDN dependency.

### Rebuilding 3D model assets (optional)

The GLB/Draco car models in `assets/models/` were produced by the scripts in `scripts/` (`build-car-model.mjs`, `decode-glb.mjs`, `decode-draco-glb.cjs`, `preview-cars.mjs`). You only need them if you want to regenerate the baked models; regular gameplay and the APK build do not depend on running them.

---

## Install as a PWA

The site is live at **https://ashutosh9151.github.io/raftaar-racing/** (GitHub Pages, `main` branch, repository root).

**Android (Chrome / Edge)**

1. Open the live URL.
2. Tap **⋮ → Install app** (or the **INSTALL APP** button in the main menu).
3. Launch RAFTAAR from the home screen — it opens fullscreen in landscape and works offline after the first load.

**iPhone / iPad (Safari)**

1. Open the live URL in Safari.
2. Tap **Share → Add to Home Screen**.
3. Launch from the home screen. (iOS does not honour the manifest's landscape lock, so rotate the device manually.)

> `manifest.json` provides the app name, custom icons (192 / 512 / maskable / Apple touch / favicon), fullscreen display, landscape orientation, theme colour and screenshots.

---

## Build an Android APK

The app is packaged for Android with **Capacitor 8** (`com.ashutosh.raftaar`). There are three ways to get an APK:

### Option A — GitHub Actions (recommended, no local setup)

Every push to `main` that touches the web game, `scripts/`, `native/` or the workflow file triggers **Actions → Build Android APK** (it can also be started manually via **Run workflow**). The workflow:

1. Sets up Node.js 22, Java 21 and Android SDK (platform 36 + build-tools 36).
2. Runs `npm install` and `npm run prepare-web`, which copies the web game into `www/`.
3. Adds the Capacitor Android platform, applies native icons, splash screens, landscape lock, fullscreen and keep-screen-on via `scripts/configure-android.mjs`, then syncs web assets.
4. Builds `app-debug.apk` with Gradle and uploads it as the **`raftaar-racing-debug-apk`** artifact.

Download the artifact ZIP from the workflow run, extract `app-debug.apk`, allow "Install unknown apps" on the phone and install. The debug APK is for testing and personal sharing; use Option B for a Play Store upload.

### Option B — PWABuilder (signed APK/AAB for the Play Store)

1. Make sure the PWA is live over HTTPS (GitHub Pages).
2. Go to [pwabuilder.com](https://www.pwabuilder.com), enter the live URL and choose **Package for stores → Android**.
3. Use package ID `com.ashutosh.raftaar`, app name `Raftaar Racing` and let PWABuilder create a new signing key (keep that key safe).
4. Download the APK for testing or the AAB for the [Google Play Console](https://play.google.com/console) (one-time $25 developer fee).

### Option C — Build locally with Capacitor

Requires **Node.js 22+**, **Java 21** and the **Android SDK (platform 36)**.

```bash
npm install
chmod +x node_modules/@capacitor/cli/bin/capacitor || true
npm run prepare-web
npx cap add android
node scripts/configure-android.mjs
npx cap sync android
cd android
chmod +x gradlew
./gradlew assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. For a signed release build run `npx cap open android` and use **Build → Generate Signed Bundle / APK** in Android Studio.

Native icons and splash screens already live in `native/android/res/`, so no extra image tooling (`sharp`, `capacitor-assets`) is needed.

---

## Project Structure

```text
raftaar-racing/
├── index.html                    # Game shell: UI, HUD, game loop, menus, voice fallback, state
├── js/
│   ├── engine3d.js               # RT_Engine — Three.js scene, player camera, adaptive quality, frame loop
│   ├── track3d.js                # RT_Track — spline road, kerbs, gantry, instanced fans/trees/fence, sponsor boards
│   ├── car-loft.js               # RT_CarLoft — loft-geometry cars, bikes, wheels, wings, lights, flames
│   ├── textures.js               # RT_Textures — procedural canvas textures (asphalt, kerbs, liveries, sponsors, ground)
│   ├── ai3d.js                   # RT_AI — racing-line rivals, corner braking, overtaking, rubber-banding
│   ├── fx3d.js                   # RT_FX.PostFX — bloom, god rays, motion blur composite, particles, weather
│   ├── voice.js                  # RT_Voice — bilingual Voice Director for live commentary
│   ├── cars3d.js                 # Garage 3D showroom models (existing)
│   ├── vehicle-renderer.js       # Garage showroom WebGL renderer (existing)
│   └── glb-car.js                # GLB/Draco loader helpers (existing)
├── vendor/                       # Vendored Three.js r149, GLTFLoader, DRACOLoader, DRACO decoder
├── assets/                       # App icon/splash source, GLB models, bundled fonts
├── icons/                        # PWA icons (192 / 512 / maskable / Apple touch / favicon)
├── screenshots/                  # Preview screenshots
├── native/android/res/           # Prebuilt Android launcher/adaptive icons + splash screens
├── scripts/
│   ├── prepare-web.mjs           # Copies the web game into www/ for Capacitor
│   ├── configure-android.mjs     # Copies native icons/splash, applies landscape + fullscreen + keep-screen-on
│   └── ...                       # Optional 3D model build/preview scripts
├── manifest.json                 # PWA manifest
├── sw.js                         # Service worker (offline cache)
├── capacitor.config.json         # Android app id / name / webDir
├── package.json                  # Capacitor scripts and dependencies
├── .github/workflows/build-android.yml  # Automatic APK builder
├── .nojekyll                     # Disables Jekyll processing on GitHub Pages
└── README.md
```

---

## Customization & Maintenance

**Changing cache/update behaviour**
- The service worker uses network-first for HTML and cache-first for everything else, so new `index.html` files arrive on the next online load. When you add or change static assets, bump `CACHE_NAME` in `sw.js` (currently `raftaar-racing-v8` → `v9`, `v10`, …) and add any new files to the `appShell` precache list.

**Adding a new 3D asset or module**
- Drop the file under `js/` (or `assets/`), add a `<script>` tag in `index.html` before `js/engine3d.js`, and add it to `sw.js`'s `appShell`. `scripts/prepare-web.mjs` already copies the whole `js/`, `vendor/` and `assets/` folders into the APK.
- If you add a new 3D track, define it in `TRACKS` in `index.html`; `RT_Track` derives road, kerbs, fences, stands, fans, trees, boards and AI speed profiles from its shape automatically.

**Leaving `js/textures.js` out or loading modules in a different order**
- `js/textures.js` must load before any 3D module because it sets `THREE.ColorManagement.legacyMode = false` for consistent linear-space colours. The script order in `index.html` is `textures → car-loft → track3d → ai3d → fx3d → voice → engine3d`.

**Changing app identity**
- App name / package id: `capacitor.config.json` (`appName`, `appId`) and `manifest.json` (`name`, `short_name`). `scripts/configure-android.mjs` discovers `MainActivity.java` from the current package automatically.
- Icons and splash: replace the PNGs in `icons/` and `native/android/res/mipmap-*/ic_launcher*.png` + `native/android/res/drawable*/splash.png` (keep the file names).

**Unlocking orientation**
- `manifest.json`: set `"orientation": "any"`.
- `scripts/configure-android.mjs`: change `sensorLandscape` to `unspecified`.

**Play Store listing checklist**
- Feature graphic 1024×500, at least two screenshots (`screenshots/` already has some), 512×512 icon (`icons/icon-512.png`).
- A privacy policy URL — the game is fully offline and collects no data, so a simple page stating that is enough.

---

## Troubleshooting

| Problem | Fix |
| :--- | :--- |
| HUD chip shows `2D FALLBACK` | WebGL could not start (disabled/unsupported browser, or GPU context lost). The game is still playable in 2D. Try another browser or enable hardware acceleration. |
| Game feels slow on an old phone | In **AUDIO settings → 3D FX** choose `PERFORMANCE` (or leave it on `AUTO`, which steps down automatically). |
| The live site shows the old 2D version | Hard-reload once; the new service worker (`v8`) installs and takes over, and the old cache is deleted on activation. |
| Install button does not appear | Must be served over HTTPS (GitHub Pages) or `localhost`, then reload; or use Chrome's **⋮ → Install app**. |
| Offline play does not work | Load the game online once and wait ~10 seconds for the service worker to finish caching; check **DevTools → Application → Service Workers**. |
| Actions workflow is not listed | Confirm `.github/workflows/build-android.yml` was pushed (it is a hidden folder); open the Actions tab and enable workflows if prompted. |
| APK shows the default Capacitor icon | Make sure `native/android/res/` was pushed and look for the `[configure-android]` lines in the workflow log. |
| APK build fails on SDK/Java | The workflow pins Node 22 + Java 21 + Android SDK 36. For local builds use JDK 21 and keep `webDir` at `www`. |
| `cap: Permission denied` during local build | Run `chmod +x node_modules/@capacitor/cli/bin/capacitor` (already done in the workflow). |
| APK will not install | Allow "Install unknown apps" for the file manager/browser; uninstall any older copy with a different signature first. |
| No sound | Tap **IGNITE ENGINE & ENTER** on the first screen — browsers only allow audio after a user gesture. |
| Progress reset | **Main menu → AUDIO → RESET ALL PROGRESS** (clears coins, cars, upgrades and settings). |

---

## Credits & Disclaimer

- Original game design, game loop, audio engine, garage and UI: **RAFTAAR: Jahan Rukna Mana Hai** (vanilla JavaScript + Web Audio API).
- 3D racing engine and the ten visual/gameplay features described above were built on top of the existing game using [Three.js](https://threejs.org/) r149 (MIT License), vendored locally.
- Speech synthesis uses the browser's built-in Web Speech API voices.

**Fan-made project.** Not affiliated with, endorsed by or connected to Rockstar Games, Google, or any car or motorcycle brand. All vehicle names, circuits, sponsors and branding are fictional and original.
