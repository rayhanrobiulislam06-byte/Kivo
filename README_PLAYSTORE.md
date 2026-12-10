# M2 Blocks — Google Play Store Publishing Guide

This package contains everything needed to publish your game to Google Play Store.

## Option A: Fastest (No Coding / No Android Studio) via PWABuilder
1. Upload the entire `www/` folder to Netlify Drop (https://app.netlify.com/drop) or GitHub Pages.
2. Copy your live HTTPS URL and open https://www.pwabuilder.com/
3. Paste your URL -> Click **Package for Stores** -> Select **Android (Google Play)**.
4. Download the generated `.aab` (Android App Bundle) + signing key (`signing.keystore`).
5. Upload the `.aab` to your Google Play Console (https://play.google.com/console).

## Option B: Offline Native Android App via Capacitor + Android Studio
1. Install Node.js & Android Studio on your PC.
2. Open terminal inside this folder and run:
   npm install
   npx cap add android
   npx cap sync android
   npx cap open android
3. In Android Studio: **Build -> Generate Signed Bundle / APK -> Android App Bundle (.aab)**.
4. Upload the `.aab` to Google Play Console.
