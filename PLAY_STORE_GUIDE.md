# Reelist — Website + Google Play Store (TWA) Setup

Reelist is configured as both:
1. **Installable Web App (PWA)** at `https://reelist-ufzq.vercel.app/` (Service Worker `/sw.js`, `site.webmanifest`, offline shell, and 1-tap `Install App` button in supported browsers).
2. **Google Play Store Android App (Trusted Web Activity / TWA)** — the same architecture used by BookMyShow Lite, Flipkart, and JioCinema so every web update automatically reflects inside your Play Store app, and Google OAuth works natively in Chrome Custom Tabs.

## Already Configured in Repo
- `public/sw.js` + automatic registration in `src/main.jsx`
- `public/site.webmanifest` (512×512 & 192×192 `any` + `maskable` icons, standalone display, shortcuts)
- `public/.well-known/assetlinks.json` (`com.reelist.cinema`)
- `android-twa/twa-manifest.json`
- `vercel.json` headers for `worker-src 'self'`, `/.well-known/assetlinks.json`, and `/sw.js`

## Generate Play Store `.aab` + `.apk` (2 Options)

### Option 1: Fastest — PWABuilder (No Android Studio needed)
1. Ensure latest changes are deployed to `https://reelist-ufzq.vercel.app/`.
2. Open `https://www.pwabuilder.com/`, enter `https://reelist-ufzq.vercel.app/`, click **Start** → **Package for Stores** → **Android** → **Download Package**.
3. Inside the downloaded ZIP:
   - Upload `Reelist-*.aab` to **Google Play Console** (`https://play.google.com/console`).
   - Install `app-release-signed.apk` directly on your Android phone to test.
   - Open `assetlinks.json` inside the ZIP (or copy the **Play App Signing SHA-256 fingerprint** from Play Console → Setup → App signing) and paste it into `public/.well-known/assetlinks.json`, then push to Vercel so the Chrome URL bar disappears completely in fullscreen app mode.

### Option 2: CLI (`@bubblewrap/cli`)
1. From `android-twa/`:
   ```bash
   npx @bubblewrap/cli update
   npx @bubblewrap/cli build
   ```
2. Bubblewrap outputs `app-release-bundle.aab` (for Play Console) and `app-release-signed.apk` (for phone testing).
3. Copy your signing keystore's SHA-256 fingerprint (`keytool -list -v -keystore android.keystore -alias reelist-release`) or Play App Signing SHA-256 into `public/.well-known/assetlinks.json` and deploy.
