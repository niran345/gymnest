import React, { useRef, useState } from "react";
import { Field } from "../ui.jsx";
import { download, ping, pullWorkspace, pushWorkspace } from "../lib/store.js";
import { makeDemo, emptyWorkspace } from "../lib/demo.js";
import { uid, fmtDate } from "../lib/gym.js";

export const APP_VERSION = "1.0.0";
const CURRENCIES = ["USD", "CAD", "GBP", "EUR", "AUD", "NZD", "INR", "AED", "SGD", "ZAR", "MXN", "PHP"];

export default function Settings({ ws, update, replace, settings, setSettings, today, toast }) {
  const file = useRef();
  const [busy, setBusy] = useState(false);
  const [staff, setStaff] = useState({ name: "", role: "Coach", phone: "" });
  const g = ws.gym || {};
  const setG = (k, v) => update((w) => { w.gym = { ...w.gym, [k]: v }; });
  const S = (k, v) => setSettings({ ...settings, [k]: v });

  const importFile = async (f) => {
    try {
      const data = JSON.parse(await f.text());
      if (!data || typeof data !== "object" || !data.gym || !Array.isArray(data.members)) throw new Error("not a GymNest backup");
      replace(data); toast(`Backup imported: ${data.members.length} members`);
    } catch (e) { toast(`Import failed: ${e.message}`); }
  };
  const test = async () => { setBusy(true); try { const h = await ping(settings); toast(`Connected: ${h.status || "OK"}`); } catch (e) { toast(`Can't reach server: ${e.message}`); } setBusy(false); };
  const pull = async () => { setBusy(true); try { const d = await pullWorkspace(settings); if (d) { replace(d); toast("Loaded from server"); } else toast("Server has no data yet. Click Upload."); } catch (e) { toast(e.message); } setBusy(false); };
  const push = async () => { setBusy(true); try { await pushWorkspace(settings, ws); toast("Uploaded to server"); } catch (e) { toast(e.message); } setBusy(false); };

  return (
    <div className="grid two">
      <section className="card">
        <h3>🏢 Your gym</h3>
        <div className="form2">
          <Field label="Gym or studio name"><input value={g.name || ""} onChange={(e) => setG("name", e.target.value)} /></Field>
          <Field label="City"><input value={g.city || ""} onChange={(e) => setG("city", e.target.value)} placeholder="Austin, TX" /></Field>
          <Field label="Phone"><input value={g.phone || ""} onChange={(e) => setG("phone", e.target.value)} /></Field>
          <Field label="Email"><input value={g.email || ""} onChange={(e) => setG("email", e.target.value)} /></Field>
          <Field label="Currency"><select value={g.currency || "USD"} onChange={(e) => setG("currency", e.target.value)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Grace days" hint="Overdue members can still check in for this many days"><input type="number" min="0" value={g.graceDays ?? 3} onChange={(e) => setG("graceDays", Number(e.target.value))} /></Field>
          <Field label="Payment link" hint="Stripe, Square or PayPal link added to reminders"><input value={g.payLink || ""} onChange={(e) => setG("payLink", e.target.value.trim())} placeholder="https://buy.stripe.com/…" /></Field>
          <Field label="Staff PIN" hint="Needed to leave kiosk mode (optional)"><input type="password" inputMode="numeric" value={g.staffPin || ""} onChange={(e) => setG("staffPin", e.target.value)} autoComplete="off" /></Field>
        </div>
        <Field label="Opening hours"><input value={g.openHours || ""} onChange={(e) => setG("openHours", e.target.value)} placeholder="Mon–Fri 5 am – 11 pm" /></Field>
        {ws.demo && <p className="warnbox">You're viewing the <b>demo gym</b>. Click <b>Start fresh</b> below to set up your own.</p>}

        <h3>🧑‍🏫 Coaches & staff</h3>
        <ul className="ev">{(ws.staff || []).map((s) => <li key={s.id}><span className="flex1"><b>{s.name}</b> · {s.role}{s.phone ? ` · ${s.phone}` : ""}</span><button className="btn ghost small" onClick={() => update((w) => { w.staff = w.staff.filter((x) => x.id !== s.id); })}>✕</button></li>)}</ul>
        <div className="row gap wrap staff-add">
          <input value={staff.name} onChange={(e) => setStaff({ ...staff, name: e.target.value })} placeholder="Name" />
          <select value={staff.role} onChange={(e) => setStaff({ ...staff, role: e.target.value })}><option>Coach</option><option>Front desk</option><option>Manager</option><option>Owner</option></select>
          <input value={staff.phone} onChange={(e) => setStaff({ ...staff, phone: e.target.value })} placeholder="Phone" />
          <button className="btn" disabled={!staff.name.trim()} onClick={() => { update((w) => { w.staff.push({ ...staff, id: uid("s") }); }, `Added ${staff.name}`); setStaff({ name: "", role: "Coach", phone: "" }); }}>Add</button>
        </div>

        <h3>💾 Data</h3>
        <p className="muted small">Everything is stored on this device. Export a backup regularly, or connect a server below to share data between the front desk, coaches and the owner.</p>
        <div className="row gap wrap">
          <button className="btn" onClick={() => download(`gymnest-backup-${today}.json`, JSON.stringify(ws, null, 2))}>⬇ Export backup</button>
          <button className="btn" onClick={() => file.current.click()}>⬆ Import backup</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { e.target.files[0] && importFile(e.target.files[0]); e.target.value = ""; }} />
          <button className="btn" onClick={() => { if (confirm("Start with an empty gym? Export a backup first if you want to keep this data.")) { replace(emptyWorkspace(ws.demo ? "My Gym" : g.name)); toast("Fresh start. Add your gym details, plans and classes."); } }}>✨ Start fresh</button>
          <button className="btn ghost" onClick={() => { if (confirm("Replace everything with the demo gym?")) { replace(makeDemo(today)); toast("Demo data loaded"); } }}>↺ Load demo</button>
        </div>
      </section>

      <section className="card">
        <h3>💬 AI assistant (optional)</h3>
        <p className="muted small">"Ask GymNest" works offline by default. Add your own API key for free-form answers. Only totals and plan names are sent with each question, never member names, phone numbers or emails. The key stays on this device.</p>
        <div className="form2">
          <Field label="Provider"><select value={settings.aiProvider} onChange={(e) => S("aiProvider", e.target.value)}>
            <option value="off">Off (offline answers)</option><option value="anthropic">Anthropic (Claude)</option><option value="openai">OpenAI</option></select></Field>
          <Field label="Model" hint={settings.aiProvider === "anthropic" ? "default: claude-haiku-5-5" : settings.aiProvider === "openai" ? "default: gpt-4.1-mini" : ""}><input value={settings.aiModel} onChange={(e) => S("aiModel", e.target.value)} placeholder="leave blank for default" disabled={settings.aiProvider === "off"} /></Field>
        </div>
        <Field label="API key"><input type="password" value={settings.aiKey} onChange={(e) => S("aiKey", e.target.value)} placeholder="sk-…" disabled={settings.aiProvider === "off"} autoComplete="off" /></Field>

        <h3>🔄 Server sync (optional)</h3>
        <p className="muted small">Run the included Spring Boot API on your own server or AWS so every device (front desk, kiosk tablet, owner's phone) shares one gym.</p>
        <Field label="Server URL"><input value={settings.apiUrl} onChange={(e) => S("apiUrl", e.target.value.trim())} placeholder="https://api.your-gym.com" /></Field>
        <Field label="API key"><input type="password" value={settings.apiKey} onChange={(e) => S("apiKey", e.target.value)} autoComplete="off" /></Field>
        <div className="row gap wrap">
          <button className="btn" disabled={!settings.apiUrl || busy} onClick={test}>Test connection</button>
          <button className="btn" disabled={!settings.apiUrl || busy} onClick={pull}>⬇ Load from server</button>
          <button className="btn" disabled={!settings.apiUrl || busy} onClick={push}>⬆ Upload to server</button>
        </div>
        <p className="muted small">When a server is set, every change is also saved to it automatically.</p>

        <h3>🕘 Recent activity</h3>
        <ul className="ev activity">{(ws.activity || []).slice(0, 12).map((a, i) => <li key={i}><span className="muted small">{fmtDate(a.at.slice(0, 10), { month: "short", day: "numeric" })}</span> {a.text}</li>)}</ul>

        <h3>ℹ️ About</h3>
        <p className="small">GymNest v{APP_VERSION}. Member data stays on your devices, or on your own server if you connect one. GymNest records payments but doesn't charge cards. Lifetime support: reply to your Gumroad receipt.</p>
      </section>
    </div>
  );
}
