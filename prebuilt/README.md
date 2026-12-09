# Prebuilt web app (no build tools needed)

Upload the contents of `web/` to any static host (S3 + CloudFront, Netlify, cPanel, Nginx, IIS, GitHub Pages). Open the URL and click **Install app**. It starts with a demo gym. Use **Settings → Start fresh** for your own.

HTTPS is required for installing and for the camera (QR check-in). `localhost` works for testing:
`cd web && python3 -m http.server 8080` → http://localhost:8080

To preset a team server, edit `web/config.js`.
