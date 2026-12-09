import React, { useCallback, useEffect, useRef, useState } from "react";
import { loadWorkspace, saveWorkspace, loadSettings, saveSettings, pushWorkspace, today as todayFn } from "./lib/store.js";
import { overdueMembers } from "./lib/gym.js";
import Dashboard from "./views/Dashboard.jsx";
import CheckIn from "./views/CheckIn.jsx";
import Members from "./views/Members.jsx";
import Classes from "./views/Classes.jsx";
import Payments from "./views/Payments.jsx";
import Leads from "./views/Leads.jsx";
import Reports from "./views/Reports.jsx";
import Settings from "./views/Settings.jsx";
import Chat from "./views/Chat.jsx";

const TABS = [
  ["dashboard", "🏠", "Dashboard", "Home"],
  ["checkin", "📲", "Check-in"],
  ["members", "👥", "Members"],
  ["classes", "📅", "Classes"],
  ["payments", "💳", "Payments", "Pay"],
  ["leads", "🎯", "Leads"],
  ["reports", "📊", "Reports"],
  ["settings", "⚙️", "Settings", "More"],
];

function useInstall() {
  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] = useState(() => window.matchMedia?.("(display-mode: standalone)").matches);
  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); setPrompt(e); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const shell = /Electron|Capacitor/i.test(navigator.userAgent) || !!window.Capacitor;
  return { canInstall: !!prompt && !installed, ios: ios && !installed && !shell, install: async () => { if (!prompt) return; prompt.prompt(); await prompt.userChoice; setPrompt(null); } };
}

export const Logo = ({ size = 36 }) => (
  <svg viewBox="0 0 40 40" width={size} height={size} className="logo" aria-hidden="true">
    <rect x="1" y="1" width="38" height="38" rx="11" fill="#FF5A36" />
    <rect x="7" y="14" width="4" height="12" rx="1.6" fill="#fff" /><rect x="11.5" y="11" width="4" height="18" rx="1.6" fill="#fff" />
    <rect x="15.5" y="18.4" width="9" height="3.2" rx="1.2" fill="#fff" />
    <rect x="24.5" y="11" width="4" height="18" rx="1.6" fill="#fff" /><rect x="29" y="14" width="4" height="12" rx="1.6" fill="#fff" />
  </svg>
);

export default function App() {
  const [ws, setWs] = useState(loadWorkspace);
  const [settings, setSettingsState] = useState(loadSettings);
  const [tab, setTab] = useState(() => (TABS.some(([k]) => k === location.hash.slice(1)) ? location.hash.slice(1) : "dashboard"));
  const [focus, setFocus] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [seed, setSeed] = useState(null);
  const [iosHelp, setIosHelp] = useState(false);
  const [kiosk, setKiosk] = useState(false);
  const [today, setToday] = useState(todayFn);
  const inst = useInstall();
  const pushTimer = useRef();

  const toast = useCallback((m) => { setToastMsg(m); clearTimeout(toast.t); toast.t = setTimeout(() => setToastMsg(null), 3200); }, []);

  const persist = useCallback((next) => {
    if (!saveWorkspace(next)) toast("This device's storage is full. Export a backup in Settings.");
    if (settings.apiUrl) {
      clearTimeout(pushTimer.current);
      pushTimer.current = setTimeout(() => pushWorkspace(settings, next).catch(() => toast("Saved on this device. Server sync failed.")), 800);
    }
  }, [settings, toast]);

  const update = useCallback((fn, log) => {
    setWs((prev) => {
      const next = structuredClone(prev);
      for (const k of ["plans", "staff", "classes", "members", "payments", "checkins", "bookings", "leads", "activity"]) next[k] ||= [];
      next.gym ||= {};
      fn(next);
      if (log) next.activity = [{ at: new Date().toISOString(), text: log }, ...next.activity].slice(0, 300);
      persist(next);
      return next;
    });
  }, [persist]);
  const replace = useCallback((data) => { setWs(data); persist(data); }, [persist]);
  const setSettings = (s) => { setSettingsState(s); saveSettings(s); };

  const go = (t, f = null) => { setTab(t); setFocus(f); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const ask = (q) => { setSeed(q); setChatOpen(true); };

  useEffect(() => { history.replaceState(null, "", "#" + tab); }, [tab]);
  useEffect(() => {
    const onHash = () => { const h = location.hash.slice(1); if (TABS.some(([k]) => k === h)) setTab(h); };
    window.addEventListener("hashchange", onHash);
    const tick = setInterval(() => setToday(todayFn()), 60000);
    return () => { window.removeEventListener("hashchange", onHash); clearInterval(tick); };
  }, []);

  const od = overdueMembers(ws, today).length;
  const props = { ws, update, today, go, toast, ask, focus, setFocus };

  if (kiosk) return <div className="app kiosk-app"><CheckIn {...props} kiosk exitKiosk={() => setKiosk(false)} /></div>;

  return (
    <div className="app">
      <header className="top noprint">
        <div className="brand">
          <Logo />
          <div><b>Gym<span className="accent">Nest</span></b><small>{ws.gym?.name || "Gym & studio manager"}</small></div>
        </div>
        {ws.demo && <span className="demo">● Demo gym</span>}
        <div className="tools">
          {inst.canInstall && <button className="btn install" onClick={inst.install}>⬇ Install app</button>}
          {inst.ios && <button className="btn install" onClick={() => setIosHelp(true)}>⬇ Install app</button>}
          <button className="btn askbtn" onClick={() => go("checkin")}>📲 Check in</button>
        </div>
      </header>
      <nav className="tabs noprint" aria-label="Sections">
        {TABS.map(([k, ic, lbl, short]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => go(k)} aria-current={tab === k ? "page" : undefined}>
            <span className="ic">{ic}</span><span className="lbl">{lbl}</span><span className="lbls">{short || lbl}</span>{k === "payments" && od > 0 && <span className="badge">{od}</span>}
          </button>
        ))}
      </nav>
      <main>
        {tab === "dashboard" && <Dashboard {...props} />}
        {tab === "checkin" && <CheckIn {...props} startKiosk={() => setKiosk(true)} />}
        {tab === "members" && <Members {...props} />}
        {tab === "classes" && <Classes {...props} />}
        {tab === "payments" && <Payments {...props} />}
        {tab === "leads" && <Leads {...props} />}
        {tab === "reports" && <Reports {...props} />}
        {tab === "settings" && <Settings {...props} replace={replace} settings={settings} setSettings={setSettings} />}
      </main>
      <footer className="foot noprint">GymNest · your members' data stays on your devices unless you connect your own server</footer>
      <div className="noprint"><Chat ws={ws} today={today} settings={settings} open={chatOpen} setOpen={setChatOpen} seed={seed} clearSeed={() => setSeed(null)} go={go} /></div>
      {toastMsg && <div className="toast noprint" role="status">{toastMsg}</div>}
      {iosHelp && (
        <div className="modal" onClick={() => setIosHelp(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3>⬇ Install on iPhone / iPad</h3>
            <p>In Safari, tap <b>Share</b> ⬆️ then <b>Add to Home Screen</b> ➕. GymNest then opens full-screen and works offline.</p>
            <button className="btn primary wide" onClick={() => setIosHelp(false)}>OK</button>
          </div>
        </div>
      )}
    </div>
  );
}
