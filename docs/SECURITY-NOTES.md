# Security notes

- Member data stays on the device unless you connect your own server. Use HTTPS for any server and set a long random `GYMNEST_API_KEY`.
- The API key is compared in constant time and is required on every endpoint except `/api/health`.
- Restrict `CORS_ORIGINS` to your web app's URL in production.
- The desktop app allows only one device permission, the camera, for QR scanning. External links open in the system browser.
- AI mode (optional) sends totals only: member counts, revenue, plan names and class fill. No names, phone numbers or emails.
- Set a **staff PIN** in Settings before putting a tablet in kiosk mode.
- GymNest does not store card numbers and does not process payments.
- Export backups regularly (Settings → Export backup). On a server, back up the `GYMNEST_DATA_DIR` volume.
