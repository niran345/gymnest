# Architecture

```
web/ (React 19 PWA) ──► one codebase for every device
  ├─ Electron (apps/desktop) → Windows .exe · macOS .dmg · Linux .AppImage/.deb
  ├─ Capacitor (apps/mobile) → Android .apk · iOS (Xcode)
  └─ Browser / home-screen install (service worker, works offline)

Optional server (one gym, many devices):
  backend/  Spring Boot 3 · Java 21 · JSON file storage (swap for PostgreSQL/DynamoDB)
  mock-api/ Node 18+, zero dependencies, same REST contract
```

- **Offline first.** Data lives in the device's browser storage (`localStorage`). With a server URL set in Settings, every change is also sent to `PUT /api/workspace` (debounced) and can be loaded with `GET`.
- **Business rules** are pure functions in `web/src/lib/gym.js` (membership status, renewals, MRR, check-in rules, bookings and waitlists, retention). The Node API imports the same file. `GymService.java` mirrors them for Spring Boot.
- **QR codes**: `qrcode` draws member cards; `jsQR` (or the native `BarcodeDetector`) scans them with the camera.
- **Assistant**: `web/src/lib/assistant.js` answers offline from the live data. AI mode is optional and only sends totals (`contextSummary`), never names or contact details.
- **Tests**: `web/tests` (rules, demo data, assistant), `mock-api/tests` (every endpoint), `backend/src/test` (MockMvc). CI runs all of them on every push.
