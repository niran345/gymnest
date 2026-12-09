// Local persistence (localStorage) and optional server sync with the team API.
import { makeDemo } from "./demo.js";

const WS_KEY = "gymnest-ws-v1";
const SET_KEY = "gymnest-settings-v1";
// The user's local calendar date as YYYY-MM-DD.
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// Local timestamp without a timezone suffix, so check-ins show the gym's wall-clock time.
export const nowLocal = () => { const d = new Date(); return `${today()}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`; };

export function loadWorkspace() {
  try { const s = localStorage.getItem(WS_KEY); if (s) return JSON.parse(s); } catch {}
  return makeDemo(today());
}
export function saveWorkspace(ws) {
  try { localStorage.setItem(WS_KEY, JSON.stringify(ws)); return true; } catch { return false; }
}

export const DEFAULT_SETTINGS = { apiUrl: "", apiKey: "", aiProvider: "off", aiKey: "", aiModel: "" };
export function loadSettings() {
  const cfg = typeof window !== "undefined" ? window.GYMNEST_CONFIG || {} : {};
  let s = {};
  try { s = JSON.parse(localStorage.getItem(SET_KEY) || "{}"); } catch {}
  return { ...DEFAULT_SETTINGS, apiUrl: cfg.apiUrl || "", ...s };
}
export function saveSettings(s) { try { localStorage.setItem(SET_KEY, JSON.stringify(s)); } catch {} }

// ---- Optional server sync (Spring Boot API in /backend or the Node API in /mock-api) ----
const headers = (s) => ({ "content-type": "application/json", ...(s.apiKey ? { "x-api-key": s.apiKey } : {}) });
const base = (s) => s.apiUrl.replace(/\/$/, "");
export async function pullWorkspace(s) {
  const r = await fetch(`${base(s)}/api/workspace`, { headers: headers(s) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Server error ${r.status}`);
  return r.json();
}
export async function pushWorkspace(s, ws) {
  const r = await fetch(`${base(s)}/api/workspace`, { method: "PUT", headers: headers(s), body: JSON.stringify(ws) });
  if (!r.ok) throw new Error(`Server error ${r.status}`);
  return r.json();
}
export async function ping(s) {
  const r = await fetch(`${base(s)}/api/health`, { headers: headers(s) });
  return r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`));
}

export function download(name, text, type = "application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
