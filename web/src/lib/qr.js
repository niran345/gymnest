// QR codes: draw member cards (qrcode) and scan them with the camera (jsQR, works in
// every browser, Electron and Android WebView; uses the native BarcodeDetector when present).
import QRCode from "qrcode";
import jsQR from "jsqr";

export const qrDataUrl = (text, size = 240) => QRCode.toDataURL(String(text), { width: size, margin: 1, errorCorrectionLevel: "M", color: { dark: "#101418", light: "#FFFFFF" } });

export async function startScanner(video, onCode) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
  video.srcObject = stream;
  video.setAttribute("playsinline", "true");
  await video.play();
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const native = "BarcodeDetector" in window ? new window.BarcodeDetector({ formats: ["qr_code"] }) : null;
  let stopped = false, last = "", lastAt = 0;
  const hit = (text) => {
    const now = Date.now();
    if (text && (text !== last || now - lastAt > 4000)) { last = text; lastAt = now; onCode(text); }
  };
  const tick = async () => {
    if (stopped) return;
    if (video.readyState >= 2) {
      try {
        if (native) { const r = await native.detect(video); if (r[0]) hit(r[0].rawValue); }
        else {
          const w = Math.min(640, video.videoWidth), h = Math.round(video.videoHeight * (w / video.videoWidth));
          canvas.width = w; canvas.height = h;
          ctx.drawImage(video, 0, 0, w, h);
          const r = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
          if (r) hit(r.data);
        }
      } catch {}
    }
    setTimeout(tick, 180);
  };
  tick();
  return () => { stopped = true; stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
}
