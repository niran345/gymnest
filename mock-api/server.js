// Zero-dependency GymNest API (Node 18+). Same REST contract as the Spring Boot backend.
// Run:  node mock-api/server.js            → http://localhost:8081
// Env:  PORT, GYMNEST_API_KEY (optional; clients send it as X-API-Key), GYMNEST_DATA_DIR, CORS_ORIGIN
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { summary, checkinVerdict, applyCheckin, fullName } from "../web/src/lib/gym.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const pad = (n) => String(n).padStart(2, "0");
const local = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

export function createServer({ apiKey = process.env.GYMNEST_API_KEY || "", dataDir = process.env.GYMNEST_DATA_DIR || path.join(here, "data"), corsOrigin = process.env.CORS_ORIGIN || "*", now = () => new Date() } = {}) {
  const file = path.join(dataDir, "workspace.json");
  const load = () => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return null; } };
  const save = (ws) => { fs.mkdirSync(dataDir, { recursive: true }); const tmp = `${file}.tmp`; fs.writeFileSync(tmp, JSON.stringify(ws)); fs.renameSync(tmp, file); };

  const send = (res, code, body) => {
    res.writeHead(code, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": corsOrigin,
      "Access-Control-Allow-Headers": "Content-Type, X-API-Key",
      "Access-Control-Allow-Methods": "GET, PUT, POST, OPTIONS",
    });
    res.end(code === 204 ? "" : JSON.stringify(body));
  };
  const readBody = (req) => new Promise((ok, fail) => {
    let b = "", n = 0;
    req.on("data", (c) => { n += c.length; if (n > 20e6) { fail(new Error("too large")); req.destroy(); } else b += c; });
    req.on("end", () => { try { ok(b ? JSON.parse(b) : null); } catch { ok(undefined); } });
  });
  const valid = (ws) => ws && typeof ws === "object" && !Array.isArray(ws) && ws.gym && typeof ws.gym === "object" && Array.isArray(ws.members);

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    if (req.method === "OPTIONS") return send(res, 204);
    if (url.pathname === "/api/health") return send(res, 200, { status: "UP", app: "GymNest", mode: "node" });
    if (apiKey && req.headers["x-api-key"] !== apiKey) return send(res, 401, { error: "invalid or missing X-API-Key" });
    try {
      if (req.method === "GET" && url.pathname === "/api/workspace") { const ws = load(); return ws ? send(res, 200, ws) : send(res, 404, { error: "no gym data yet" }); }
      if (req.method === "PUT" && url.pathname === "/api/workspace") {
        const ws = await readBody(req);
        if (!valid(ws)) return send(res, 400, { error: "body must be GymNest data with gym and members" });
        save(ws);
        return send(res, 200, { ok: true, savedAt: new Date().toISOString(), members: ws.members.length });
      }
      if (req.method === "GET" && url.pathname === "/api/summary") {
        const ws = load();
        if (!ws) return send(res, 404, { error: "no gym data yet" });
        return send(res, 200, summary(ws, local(now()).slice(0, 10)));
      }
      if (req.method === "POST" && url.pathname === "/api/checkins") {
        const body = await readBody(req);
        const code = String(body?.code || "").trim();
        if (!code) return send(res, 400, { error: "code is required" });
        const ws = load();
        if (!ws) return send(res, 404, { error: "no gym data yet" });
        const m = (ws.members || []).find((x) => String(x.code).toLowerCase() === code.toLowerCase()) || null;
        if (!m) return send(res, 404, { ok: false, code, status: "unknown", reasons: ["Member code not found."] });
        const at = local(now());
        const v = checkinVerdict(ws, m, at.slice(0, 10), { graceDays: Number(ws.gym?.graceDays || 0) });
        if (v.ok) { applyCheckin(ws, m, at, { source: "api" }); save(ws); }
        return send(res, v.ok ? 200 : 403, { ok: v.ok, member: fullName(m), code: m.code, status: v.status, reasons: v.reasons });
      }
      return send(res, 404, { error: "not found" });
    } catch (e) {
      return send(res, 500, { error: e.message });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const PORT = Number(process.env.PORT || 8081);
  createServer().listen(PORT, () => console.log(`GymNest API on http://localhost:${PORT}`));
}
