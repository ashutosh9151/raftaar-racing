<div align="center">

<img src="assets/splash.png" width="180" alt="RAFTAAR App Icon" />

# RAFTAAR: Jahan Rukna Mana Hai

**3D Arcade Racing Game — ab ek installable Mobile App (PWA + Android APK)**

</div>

> **Fan Made** — Rockstar Games se koi affiliation nahi hai.

---

## 🆕 Is ZIP me kya hai?

Pehle game sirf browser me chalta tha. Ab isme **PWA (Progressive Web App)** aur **Android APK build** ka pura setup hai:

- ✅ **`manifest.json`** — app ka naam, custom icons, fullscreen display, landscape lock, theme color, screenshots
- ✅ **`sw.js`** — service worker, pura game offline cache hota hai (internet ke bina bhi chalega)
- ✅ **App icons** — 192px, 512px, maskable, Apple touch icon, favicon (sab custom RAFTAAR icons)
- ✅ **`index.html` updated** — PWA tags, **"⬇️ INSTALL APP"** button, screen wake lock, notch/safe-area padding
- ✅ **Game fixes** — progress auto-save (localStorage), daily bonus sirf din me ek baar, level se pehle vehicle unlock nahi hoga, collision par speed/damage ek-ek frame me drain nahi hote, touch controls reliable (pointer cancel/window blur handled), settings me **RESET ALL PROGRESS** button
- ✅ **Naya Mobile UI (v3)** — bade-bade emoji icons ki jagah compact **inline SVG icons**; home screen par hero vehicle stats, **Daily Goals** card (claim karke coins pao), **Rival Challenge (VS)** card, 6 compact mode buttons, Garage me 2-column customizer + stat bars wale vehicle cards, Circuits me track-shape preview map, race HUD me top-left **circular minimap**, top-center speed + gear + distance + timer, rivals ke upar **1st / 2nd / 3rd** position tags, bottom par compact steer + nitro + DRIFT/GAS pedals, result screen par **RACE AGAIN** button aur ready goals chips
- ✅ **Android (Capacitor 8) setup** — `capacitor.config.json`, `package.json`, `scripts/prepare-web.mjs`, `scripts/configure-android.mjs` (landscape lock + fullscreen + keep screen on)
- ✅ **Ready-made native icons + splash** — `native/android/res/` me launcher icons, Android 8+ adaptive icons (foreground + background) aur sab density ke splash screens pehle se bane hue hain; `configure-android.mjs` inhe Android project me copy karta hai (koi extra image tool ya `sharp` nahi chahiye)
- ✅ **GitHub Actions workflow** — `.github/workflows/build-android.yml` — GitHub par hi automatically **APK build** ho jayega, PC ki zaroorat nahi

### 📁 Folder Structure

```
raftaar-racing/
├── index.html                      ← Game (PWA-ready + fixes)
├── manifest.json                   ← PWA app info
├── sw.js                           ← Offline cache (service worker)
├── icons/                          ← PWA icons
├── screenshots/                    ← Store/preview screenshots
├── assets/                         ← 1024px icon + splash source (PWABuilder/store ke liye)
├── native/android/res/             ← Android launcher icons + adaptive icons + splash PNGs
├── scripts/
│   ├── prepare-web.mjs             ← www/ banata hai (Capacitor ke liye)
│   └── configure-android.mjs       ← Icons/splash copy + landscape + fullscreen + screen-on
├── capacitor.config.json           ← Android app config
├── package.json                    ← Build dependencies/scripts (Capacitor 8)
├── .github/workflows/build-android.yml  ← Auto APK builder
├── .nojekyll
└── README.md
```

---

## 🚀 STEP 1 — GitHub par upload karo

### Tarika A: Website se (sabse aasan)

1. ZIP ko phone/PC par **extract** karo → `raftaar-racing` folder milega.
2. GitHub par apni repo kholo (ya **New repository** banao, naam `raftaar-racing`).
3. **Add file → Upload files** par click karo.
4. `raftaar-racing` folder ke **andar ka sara content** select karke drag-and-drop karo:
   - `index.html`, `manifest.json`, `sw.js`, `icons/`, `screenshots/`, `assets/`, `native/`, `scripts/`, `package.json`, `capacitor.config.json`, `README.md`, `.github/`, `.gitignore`, `.nojekyll`
   - ⚠️ `index.html` **repo ke root me** hona chahiye, kisi folder ke andar nahi.
   - ⚠️ `.github` aur `native` folder zaroor upload ho (hidden folder `.github` na dikhe to browser ke file picker me hidden files dikhane ka option on karo, ya Tarika B use karo).
   - Agar `.github` upload nahi ho paya to GitHub me **Add file → Create new file** karke naam `.github/workflows/build-android.yml` do aur is ZIP wali file ka content paste kar do.
5. Commit message likho: `Add PWA + Android APK build` → **Commit changes**.

### Tarika B: Git commands se (recommended)

```bash
cd raftaar-racing
git init
git add .
git commit -m "Add PWA + Android APK build"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/raftaar-racing.git
git push -u origin main --force
```

---

## 🌐 STEP 2 — GitHub Pages on karo (Live PWA website)

1. Repo → **Settings → Pages**
2. **Build and deployment → Source** = `Deploy from a branch`
3. **Branch** = `main`, folder = `/ (root)` → **Save**
4. 1–2 minute wait karo. URL milega:
   `https://<YOUR_USERNAME>.github.io/raftaar-racing/`
5. Phone Chrome me ye URL kholo. Game load hone ke baad main menu me **⬇️ INSTALL APP** button dikhega (ya Chrome menu ⋮ → **Install app / Add to Home screen**).

> Agar repo ka naam `raftaar-racing` hai to URL `https://<username>.github.io/raftaar-racing/` hi hoga. Naam alag hai to usi hisaab se URL banega.

---

## 📱 STEP 3 — Phone me App ki tarah install karo

### Android (Chrome / Edge)

1. Upar wala live URL Chrome me kholo.
2. **⋮ menu → Install app** (ya **Add to Home screen**) par tap karo.
   - Ya game ke menu me **⬇️ INSTALL APP** button dabao.
3. Confirm karo → Home screen par **RAFTAAR** icon aa jayega.
4. Icon tap karo → **fullscreen** game khulega, address bar nahi dikhega.
5. Ek baar load hone ke baad **offline bhi chalega** (service worker ne cache kar liya).
6. Progress (coins, level, owned cars, paint, settings) phone me automatically save rehta hai.

### iPhone / iPad (Safari)

1. Live URL **Safari** me kholo (Chrome me nahi).
2. Neeche **Share** button (□↑) → **Add to Home Screen** → **Add**.
3. Home screen par RAFTAAR icon → tap karo → fullscreen game.

> Note: iOS par "Install app" ka browser prompt nahi aata, isliye Share → Add to Home Screen use karo. iOS PWA me landscape lock nahi hota (phone ghumane par game ghumega).

---

## 🤖 STEP 4 — Asli APK file banao (Android app)

Install karke doosron ko WhatsApp/direct share karni ho ya Play Store par daalna ho, to APK banao. **3 tarike** hain:

### Option A: GitHub Actions se (FREE, PC ki zaroorat nahi) ⭐ Recommended

Setup pehle se is ZIP me hai. Bas:

1. Code GitHub `main` branch par push/upload karo (Step 1).
2. Repo → **Actions** tab kholo.
3. Agar "Workflows aren't being run on this repository" dikhe to enable karo.
4. **Build Android APK** workflow select karo → **Run workflow** → branch `main` → **Run workflow**.
   - (Push karne par bhi automatic chalu ho jata hai.)
5. 5–10 minute wait karo (pehli baar Gradle dependencies download hoti hain).
6. Green tick ✅ aane par workflow run kholo → neeche **Artifacts** section → **`raftaar-racing-debug-apk`** download karo.
7. ZIP extract karo → **`app-debug.apk`** milega.
8. APK ko phone par bhejo → tap karo → **"Install unknown apps"** allow karo → **Install**.
9. Home screen par **Raftaar Racing** icon → kholo aur khelo! 🏁

**Workflow kya karta hai?**
- Node.js 22 + Java 21 + Android SDK setup karta hai
- Web game ko `www/` me copy karta hai
- `npx cap add android` se native Android project banata hai (Capacitor 8, compileSdk/targetSdk 36)
- `scripts/configure-android.mjs` se custom launcher icons, adaptive icons, splash screens, landscape lock, fullscreen + keep-screen-on lagata hai
- `npx cap sync android` se web assets sync karta hai
- `./gradlew assembleDebug` se APK build karke artifact me upload karta hai

> ⚠️ `app-debug.apk` testing/personal sharing ke liye hai. Play Store par upload karne ke liye **signed AAB** chahiye — neeche Option B dekho.

### Option B: PWABuilder se signed APK/AAB (Play Store ke liye)

1. Pehle Step 2 se PWA live karo (HTTPS + manifest + service worker already ready hai).
2. [https://www.pwabuilder.com](https://www.pwabuilder.com) kholo → apna live URL dalo → **Start**.
3. Report me sab green hoga → **Package for stores → Android**.
4. Options me:
   - Package ID: `com.ashutosh.raftaar`
   - App name: `Raftaar Racing`
   - **Signing key**: "Create new" (PWABuilder khud signing key banata hai; ise safe rakho)
5. **Download Package** → **APK** (testing ke liye) ya **AAB** (Play Store ke liye) milega.
6. APK phone me install karo, ya AAB ko [Google Play Console](https://play.google.com/console) me upload karo (one-time $25 developer fee).

### Option C: Apne PC / Termux par Capacitor se

**Node.js 22+**, **Java 21** aur **Android SDK (platform 36)** chahiye. (Capacitor 8 ke liye Node 22 + JDK 21 zaroori hai.)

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

APK yahan milega: `android/app/build/outputs/apk/debug/app-debug.apk`

> Icons + splash pehle se `native/android/res/` me ready hain, isliye `capacitor-assets` / `sharp` ki zaroorat nahi hai — phone/Termux par bhi ye step nahi atakta.

Android Studio se signed APK/AAB banane ke liye:
```bash
npx cap open android
# Android Studio → Build → Generate Signed Bundle / APK
```

---

## 🎮 Controls

| Action | Keyboard | Mobile Touch |
| :--- | :---: | :---: |
| Accelerate (Gas) | `W` / `↑` | **GAS** button |
| Brake / Drift | `S` / `↓` | **BRAKE / DRIFT** button |
| Steer Left / Right | `A` / `D` / `←` / `→` | **◀ / ▶** buttons |
| Ignite Nitro | `Space` | **IGNITE NITRO** |
| Rotate Showroom | Click & Drag | Touch & Drag |

---

## ✨ Features

- **Acoustic-First Web Audio Engine:** Multi-gear engine, turbo whistle, nitro bass drop, wind rush, crash, police sirens, adaptive EDM
- **Hindi + English Live Commentary:** race start, overtake, P1 lead, near-miss, crash, police warning, podium finish
- **16 Vehicles:** 12 supercars + 4 superbikes, paint, neon underglow, rims, spoiler, exhaust, 5-tier tuning; vehicle apne level par hi unlock hoga
- **6 Circuits:** Mumbai Coastal Road, Delhi Neon Night, Ladakh Snow Mountain, Jaipur Desert Sunset, Tokyo Neon City, Dubai Highway
- **6 Game Modes:** Career (50 stages), Quick Race, Police Chase, Bike vs Car, Time Trial, Daily Challenge
- **Daily Goals (naya):** har din 4 tasks — race finish karo, race jeeto, 5 baar Nitro use karo, 280 KM/H chhuo; reward coins home screen se claim karo (din badalne par auto reset)
- **8 Rival Racers (naya):** har track/mode ke liye ek rival (naam, gaadi, stats aur taunt) — home ke VS card se rival challenge modal kholo aur seedha race shuru karo
- **Track Minimap + Position Tags (naya):** race me top-left circular minimap har circuit ka asli shape dikhata hai, aur opponents ke upar unki live position (1st / 2nd / 3rd) dikhti hai
- **Auto-save:** coins, XP, level, career stage, owned vehicles, paint, neon, upgrades, volume/mute, language — sab localStorage me save
- **Offline:** PWA ek baar load hone ke baad internet ke bina chalti hai

---

## 🔧 Customization Tips

**Landscape lock hatana hai?**
- `manifest.json` me `"orientation": "landscape"` ko `"any"` karo
- `scripts/configure-android.mjs` me `sensorLandscape` ko `unspecified` karo

**Game update karne ke baad purana version dikh raha hai?**
- `sw.js` me `CACHE_NAME = 'raftaar-racing-v2'` ko `v3`, `v4`... karo (HTML network-first hai phir bhi icons ke liye version bump accha hai)

**App ka naam / package ID badalna hai?**
- `capacitor.config.json` me `appId` (e.g. `com.yourname.raftaar`) aur `appName` badlo
- `scripts/configure-android.mjs` khud naye package ka `MainActivity.java` dhundh leta hai, alag se path badalne ki zaroorat nahi
- `manifest.json` me `name` / `short_name` badlo

**Apne icon/splash badalne hain?**
- `native/android/res/mipmap-*/ic_launcher*.png` aur `native/android/res/drawable*/splash.png` replace karo (naam same rakho)
- PWA icons ke liye `icons/` wali files replace karo

**Play Store listing ke liye:**
- Feature graphic 1024×500, 2+ screenshots (already `screenshots/` me hain), 512×512 icon (`icons/icon-512.png`)
- Privacy policy URL (game offline hai, koi data collect nahi karta — simple page kaafi hai)

---

## 🛠️ Troubleshooting

| Problem | Solution |
| :--- | :--- |
| Install button nahi dikha | HTTPS URL use karo (GitHub Pages), page ko ek baar reload karo; ya Chrome menu → Install app |
| Offline nahi chal raha | Ek baar online load karke 10 sec wait karo; DevTools → Application → Service Workers check karo |
| Actions workflow nahi dikh raha | `.github/workflows/build-android.yml` upload hua check karo; Actions tab → enable workflows |
| APK me default Capacitor icon aa raha hai | `native/android/res/` upload hua check karo; workflow logs me `[configure-android] Custom launcher icons...` line dekho |
| APK build fail — SDK/Java error | Workflow already Node 22 + Java 21 + Android SDK setup karta hai; `capacitor.config.json` ka `webDir` `www` hi rakho; local build me JDK 21 use karo |
| Local build me `cap: Permission denied` | `chmod +x node_modules/@capacitor/cli/bin/capacitor` chalao (workflow me already hai) |
| APK install nahi ho raha | Phone settings me "Install unknown apps" allow karo; pehle se installed app ho to uninstall karke try karo |
| Game audio nahi aa raha | Pehle screen par tap karke "IGNITE ENGINE & ENTER" dabao (browser autoplay rule) |
| Game portrait me ghum raha hai | PWA/APK landscape locked hai; browser/iOS PWA me normal orientation follow hota hai |
| Progress reset karna hai | Menu → 🔊 AUDIO → 🗑️ RESET ALL PROGRESS |

---

## 📜 Credits

Original game: **RAFTAAR: Jahan Rukna Mana Hai** — HTML5 Canvas 3D arcade racing, zero dependencies, vanilla JavaScript + Web Audio API.

**Fan Made** — Not affiliated with Rockstar Games. All vehicle names, circuits and branding are original.
