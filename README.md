# GymNest — Gym & Studio Membership Manager

GymNest runs the front desk of an **independent gym, CrossFit box, yoga or pilates studio, martial-arts or boxing school**. It is a complete white-label app with full source code. One codebase runs on **Windows, macOS, Linux, Android, iPhone/iPad and any web browser**, and works offline.

There are no monthly per-member fees. You own the code and your members' data.

---

## ⚡ One-click install (end users)

| Device | How to install |
|---|---|
| **Windows 10/11** | Run `GymNest-Setup-1.0.0.exe` (one-click, per-user, adds Start-menu and desktop shortcuts) |
| **macOS** (Intel & Apple Silicon) | Open `GymNest-1.0.0.dmg` → drag to Applications |
| **Linux** | Double-click `GymNest-1.0.0.AppImage` (or install the `.deb`) |
| **Android 7+** | Open `GymNest.apk` → Install |
| **iPhone / iPad** | Open the hosted web link in Safari → **Share → Add to Home Screen** |
| **Any laptop** (Chrome / Edge) | Open the hosted web link → click **⬇ Install app** in the header |

Unsigned installers show a one-time warning: on Windows click **More info → Run anyway**; on a Mac **right-click → Open** the first time. Add signing certificates to remove these (see `docs/INSTALLERS.md`).

## 🚀 Build your own installers (3 steps)

1. Create a **private** GitHub repo and push this folder to it.
2. Optional, for a hosted web link: **Settings → Pages → Source → GitHub Actions**.
3. Tag a release:
   ```bash
   git tag v1.0.0 && git push origin v1.0.0
   ```
   About 15 minutes later, **Releases** has the `.exe`, `.dmg`, `.AppImage`, `.deb` and `.apk`.

**No build tools at all?** `prebuilt/web/` is a ready-to-host copy. Upload it to any static host and it works.

## ✨ Features

**🏠 Dashboard**: monthly recurring revenue (MRR), active members, check-ins today, money overdue, renewals due this week, revenue for the last 6 months, today's classes with fill, members at risk of leaving, latest check-ins, plan mix and birthdays.

**📲 Check-in**
- Find members by name, member code or the last 4 digits of their phone, or **scan their QR code** with the camera
- Smart rules: blocks frozen or cancelled memberships and empty class packs, warns about overdue payments (with grace days), missing waivers and repeat visits. Staff can override.
- Class packs use one credit per visit. Checking in at class time marks the booking as attended.
- **Kiosk mode** turns a tablet into a self check-in screen, locked with a staff PIN

**👥 Members**: profiles with plan, renewal, credits, visits, emergency contact, goals and injury notes · printable **QR member cards** · freeze (renewal moves later by the frozen days), cancel and reactivate · waiver tracking · search, filters, sorting and CSV export

**📅 Classes**: weekly schedule, capacity, coaches and rooms · bookings with an automatic **waitlist** that moves up when someone cancels · attendance and no-shows

**💳 Payments**: overdue and due-this-week lists · one-tap **WhatsApp, SMS and email reminders** with the amount, due date and your payment link · record cash, card, ACH, Zelle, Venmo, PayPal or check · monthly, quarterly, yearly, weekly plans and class packs · payment history and CSV

**🎯 Leads**: enquiries → trial booked → joined / lost board, with call and WhatsApp buttons and one-step **sign up** into a member

**📊 Reports**: printable **monthly report PDF**: revenue by plan and method, 6-month trend, new members, cancellations, retention, busiest hours and days, class show-up rates, most active members and the overdue list

**💬 Ask GymNest assistant**
- **Offline by default**: "What should I do today?", "Who is overdue?", "Revenue this month", "Who hasn't been in lately?", a member's name, or how to use any feature. Nothing leaves the device.
- **Optional AI mode**: add your own **Anthropic (Claude)** or **OpenAI** key. Only totals are sent, never member names, phones or emails.

**Platform**
- Works fully offline; data stays on the device by default
- Export/import backups, demo gym, "Start fresh"
- Optional **team server**: the included **Spring Boot 3 (Java 21) API** keeps the front desk, coaches' phones and the owner's laptop in sync
- `POST /api/checkins` lets a **QR door reader or turnstile** use the same check-in rules
- Any currency · light and dark mode · phone to 4K layouts · print-ready reports and cards
- React 19 + Vite PWA · Spring Boot 3 · zero-dependency Node API · Electron · Capacitor · Docker · GitHub Actions CI

GymNest **records** payments. It doesn't charge cards, so you keep your own card reader or processor (Stripe, Square, PayPal). Add your payment link in Settings and it appears in every reminder.

## 🧑‍💻 Run it locally (developers)

```bash
cd web && npm install && npm run dev          # http://localhost:5173 (demo gym, no server needed)
```
Team server (optional):
```bash
docker compose up -d                          # web :8080 + Spring Boot API :8081
# or
GYMNEST_API_KEY=change-me node mock-api/server.js
cd backend && GYMNEST_API_KEY=change-me mvn spring-boot:run
```
Then in the app: **Settings → Server sync** → URL `http://localhost:8081` and your API key. You can also preset the URL in `web/public/config.js` after deploying.

## ✅ Tests & CI

```bash
cd web && npm test            # membership rules, renewals, MRR, check-in, bookings, demo data, assistant
cd mock-api && npm test       # every REST endpoint + API key
cd backend && mvn verify      # Spring MockMvc API tests
```
`.github/workflows/ci.yml` runs all three on every push. `release.yml` builds every installer on each push to `main` (as artifacts) and publishes them on `v*` tags.

## 📁 Project layout

```
web/                  React PWA
  src/lib/gym.js         membership, payment, check-in, class and revenue rules
  src/lib/demo.js        demo gym (Iron Peak Fitness, fictional)
  src/lib/assistant.js   Ask GymNest (offline + optional AI)
  src/views/             Dashboard, Check-in, Members, Classes, Payments, Leads, Reports, Settings, Chat
  public/config.js       runtime server URL
backend/              Spring Boot 3 API (Java 21) + Dockerfile
mock-api/             zero-dependency Node API with the same contract
apps/desktop/         Electron → .exe / .dmg / .AppImage / .deb
apps/mobile/          Capacitor → Android APK / iOS
prebuilt/web/         ready-to-host build
docs/                 API, architecture, AWS deploy, installers, security notes, privacy template
```

## 🎨 Customise

- **Branding**: colours are CSS variables at the top of `web/src/styles.css`; the logo is in `web/src/App.jsx` and icons in `web/public/`.
- **Plans, classes, staff, currency, grace days, payment link**: all editable in the app.
- **Default plans for new gyms**: `emptyWorkspace()` in `web/src/lib/demo.js`.

## 📜 Licence and support

Commercial licence: see `LICENSE.md`. **Lifetime support** is included: reply to your Gumroad receipt with your question.
