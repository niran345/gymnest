// Electron shell for Windows, macOS and Linux. Loads the built PWA from ./app.
const { app, BrowserWindow, shell, session } = require("electron");
const path = require("path");

function createWindow() {
  const win = new BrowserWindow({
    width: 1380, height: 880, minWidth: 380, minHeight: 600,
    title: "GymNest", backgroundColor: "#14171F", autoHideMenuBar: true,
    icon: path.join(__dirname, "app", "icon-512.png"),
    webPreferences: { contextIsolation: true, sandbox: true },
  });
  win.loadFile(path.join(__dirname, "app", "index.html"));
  // Open external links (WhatsApp, email, payment links) in the user's browser or mail app.
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith("file:")) { e.preventDefault(); shell.openExternal(url); } });
}

// The only device permission GymNest uses is the camera, for scanning member QR codes.
function permissions() {
  const allow = (perm, details) => perm === "media" && (!details?.mediaTypes || details.mediaTypes.every((t) => t === "video"));
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb, details) => cb(allow(perm, details)));
  session.defaultSession.setPermissionCheckHandler((_wc, perm) => perm === "media");
}

if (!app.requestSingleInstanceLock()) app.quit();
app.whenReady().then(() => { permissions(); createWindow(); });
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
