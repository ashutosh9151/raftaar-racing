<div align="center" style="bgcolor:white;">

<img src="assets/splash.png" width="160" alt="RAFTAAR App Icon" />

# RAFTAAR: Jahan Rukna Mana Hai

**A real-time Three.js 3D arcade racer — playable in the browser as an installable PWA and shippable as an Android APK**

[Live PWA](https://ashutosh9151.github.io/raftaar-racing/) · [Report an issue](https://github.com/ashutosh9151/raftaar-racing/issues)

</div>

> **Fan-made project.** Not affiliated with Rockstar Games or any vehicle manufacturer. All vehicle names, circuits, sponsors and branding are original.

---

## What is RAFTAAR?

A fast, mobile-first arcade racer built with plain HTML, CSS and classic scripts (no bundler). The race view runs on a custom **Three.js 3D engine** (`js/engine3d.js`), with a 2D Canvas fallback when WebGL is unavailable.

- **6 circuits** — Mumbai Coastal Road, Delhi Neon Night, Ladakh Snow Mountain, Jaipur Desert Sunset, Tokyo Neon City and Dubai Highway, each with real closed-loop spline geometry, weather and its own sky/lighting theme.
- **16 vehicles** — 12 supercars and 4 superbikes with paint, neon underglow, rims, spoilers, exhausts and 5-tier tuning. The car you equip in the lobby/garage is the exact model you drive on track.
- **6 modes** — Career (50 events), Quick Race, Police Chase, Bike vs Car, Time Trial and Daily Challenge.
- **7 racing-line AI rivals** plus police interceptors or rival superbikes in the special modes.
- **Bilingual commentary** — Hindi and English live voice lines via the browser's speech synthesis, with priority, cooldowns and on-screen banners.
- **Garage 2.0 & game-style lobby** — full-screen 3D showroom, ALL / CARS / BIKES / OWNED filters, explicit BUY / EQUIP actions, live customiser and a turntable lobby.
- **Real arcade handling** — corners pull the car outward, steering builds lateral grip and body yaw, drifting recharges nitro, and barrier or rival hits cost speed, add damage, shake the camera and (above 70% damage) sap power while the engine smokes.
- **Offline-first PWA** — service worker precaching, installable on Android/iOS, plus a GitHub Actions workflow that builds a debug Android APK on every push.

### Performance modes

`3D FX` in **AUDIO settings** can be set to `AUTO`, `CINEMATIC` or `PERFORMANCE`:

- **PERFORMANCE** (mobile default in AUTO) — 0.72 render scale, no shadow pass, no post-processing, reduced particles.
- **BALANCED** — 1.0 render scale, 1024 shadow map, bloom only.
- **CINEMATIC** (desktop default in AUTO) — 1.5 render scale, 2048 shadow map, bloom + god rays + motion blur.

In `AUTO` the engine watches real frame time and steps quality down when FPS drops, then back up when it recovers. Without WebGL the HUD chip reads `2D FALLBACK` and the game stays playable.

---

## Controls

| Action | Keyboard | Touch |
| :--- | :---: | :---: |
| Accelerate | `W` / `↑` | **GAS** |
| Brake / drift | `S` / `↓` | **BRAKE / DRIFT** |
| Steer | `A` / `D` / `←` / `→` | **◀ / ▶** |
| Nitro | `Space` | **IGNITE NITRO** |
| Rotate showroom / garage car | Click & drag | Touch & drag |
| Pause / exit race | — | HUD pause button |

---

## Run & Play

The web app has no build step. Serve the repo root over HTTP:

```bash
python3 -m http.server 8080   # open http://localhost:8080
# or: npx serve .
```

Three.js r149, GLTFLoader, DRACOLoader and the DRACO decoder are vendored in `vendor/`, so the game runs fully offline with no CDN.

**Install as PWA:** open the live URL → Android Chrome: menu → *Install app* (or the in-game **INSTALL APP** button); iOS Safari: *Share → Add to Home Screen*.

### Android APK

- **GitHub Actions (recommended):** every push touching the web game, `scripts/`, `native/` or `.github/workflows/build-android.yml` builds `app-debug.apk` with Node 22 + Java 21 + Android SDK 36 and uploads it as the `raftaar-racing-debug-apk` artifact.
- **PWABuilder:** enter the live URL at [pwabuilder.com](https://www.pwabuilder.com), package for Android using `com.ashutosh.raftaar` / `Raftaar Racing`.
- **Local:** `npm install && npm run android:apk` (requires Node 22+, Java 21 and Android SDK 36). The APK lands in `android/app/build/outputs/apk/debug/`.

---

## Project Layout

```text
index.html              Game shell: UI, HUD, lobby, garage, race loop, state
js/engine3d.js          RT_Engine — Three.js scene, player car, camera, adaptive quality
js/track3d.js           RT_Track — spline road, kerbs, gantry, instanced fans/trees/fence
js/car-loft.js          RT_CarLoft — lightweight loft cars used for rivals and fallback
js/cars3d.js            CarFactory — procedural showroom/player models + GLB adapter
js/glb-car.js           GLB/Draco loader and material/look adapter
js/vehicle-renderer.js  Showroom/garage WebGL sprite compositor
js/textures.js          Procedural canvas textures (asphalt, kerbs, liveries, ground)
js/ai3d.js              RT_AI — racing-line rivals, braking, overtaking, rubber-band
js/fx3d.js              RT_FX — bloom, god rays, motion blur, particles, weather
js/voice.js             RT_Voice — bilingual commentary director
vendor/                 Vendored Three.js r149 + GLTF/Draco loaders
assets/, icons/         Models, fonts, app icon/splash, PWA icons
native/android/res/     Prebuilt Android launcher icons and splash screens
scripts/                prepare-web.mjs, configure-android.mjs, optional model tools
sw.js, manifest.json    Service worker cache and PWA manifest
```

**Notes for contributors**

- `js/textures.js` must load before the other 3D modules (it configures linear colour management). Script order in `index.html`: `textures → car-loft → track3d → ai3d → fx3d → voice → engine3d`.
- When changing static assets, bump `CACHE_NAME` in `sw.js` and update the precache list if files were added. HTML is network-first; the rest is cache-first.
- To add a track, define it in `TRACKS` in `index.html` — `RT_Track` derives road, kerbs, fences, stands, fans, trees and AI speed profiles from its shape automatically.
- App identity (`com.ashutosh.raftaar` / `Raftaar Racing`) lives in `capacitor.config.json` and `manifest.json`.

---

## Troubleshooting

| Problem | Fix |
| :--- | :--- |
| HUD shows `2D FALLBACK` | WebGL could not start (disabled/unsupported GPU). The game still runs in 2D; try another browser or enable hardware acceleration. |
| Low FPS on an old phone | Choose `PERFORMANCE` in **AUDIO → 3D FX**, or leave it on `AUTO`. |
| Old version loads from cache | Hard-reload once; the updated service worker replaces the old cache. |
| No sound | Tap **IGNITE ENGINE & ENTER** first — browsers only allow audio after a user gesture. |
| Install button missing | Needs HTTPS or `localhost`; reload, or use Chrome's menu → *Install app*. |
| Reset progress | **Main menu → AUDIO → RESET ALL PROGRESS**. |

---

## Credits & Disclaimer

- Original game design, game loop, audio engine, garage and UI: **RAFTAAR: Jahan Rukna Mana Hai** (vanilla JavaScript + Web Audio API).
- 3D rendering uses [Three.js](https://threejs.org/) r149 (MIT License), vendored locally.
- Voice commentary uses the browser's built-in Web Speech API.

**Fan-made project.** Not affiliated with, endorsed by or connected to Rockstar Games, Google, or any car or motorcycle brand. All vehicle names, circuits, sponsors and branding are fictional and original.
