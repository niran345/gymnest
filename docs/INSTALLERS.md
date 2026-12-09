# Installers & code signing

`.github/workflows/release.yml` runs on every push to `main` (installers as workflow artifacts) and on every `v*` tag (published as a GitHub Release) and produces:

| File | Platform | Notes |
|---|---|---|
| `GymNest-Setup-x.y.z.exe` | Windows 10/11 x64 + ARM64 | NSIS **one-click** installer, per-user (no admin needed) |
| `GymNest-x.y.z.dmg` | macOS 11+ (universal) | Drag to Applications |
| `GymNest-x.y.z.AppImage` / `.deb` | Linux x64 | AppImage runs with a double-click |
| `GymNest.apk` | Android 7+ | Debug-signed unless you add a keystore |
| PWA on GitHub Pages | every OS | "Install app" button; Safari: Add to Home Screen |

## Optional secrets (Settings → Secrets → Actions)
| Secret | Purpose |
|---|---|
| `CSC_LINK`, `CSC_KEY_PASSWORD` | Windows/macOS code-signing certificate (base64 .p12) — removes SmartScreen/Gatekeeper warnings |
| `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID` | macOS notarisation |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | Release-signed APK (required for Google Play) |

Create an Android keystore:
`keytool -genkey -v -keystore release.jks -alias gymnest -keyalg RSA -keysize 2048 -validity 10000`, then `base64 -w0 release.jks`.

## iPhone / iPad native app
Apple only allows native installs through the App Store or TestFlight, and both need an Apple Developer account ($99/year). On a Mac:
```bash
cd web && npm i && npm run build
cd ../apps/mobile && npm i && npm run add:ios && npx cap open ios   # Archive → Distribute in Xcode
```
Until then, iPhone users install the PWA from Safari (Share → Add to Home Screen). It runs full-screen and offline.

## Google Play / Microsoft Store
Upload the release-signed APK (or `./gradlew bundleRelease` for an .aab) to Play Console. The PWA can be packaged for the Microsoft Store with PWABuilder.com.

## Camera (QR check-in)
- **Android**: the release workflow adds the `CAMERA` permission. Android asks the user the first time they tap **Scan**.
- **macOS**: `NSCameraUsageDescription` is set in `apps/desktop/package.json`.
- **iOS (Xcode)**: add `NSCameraUsageDescription` to `ios/App/App/Info.plist` after `npm run add:ios`.
- **Browsers** need HTTPS (or `localhost`) for camera access.
