import React, { useEffect, useRef, useState } from "react";
import { findMembers, checkinVerdict, applyCheckin, checkinsOn, memberById, fullName, planOf, fmtDate, memberStatus, money } from "../lib/gym.js";
import { nowLocal } from "../lib/store.js";
import { startScanner } from "../lib/qr.js";
import { Avatar, StatusPill, Empty, Pill } from "../ui.jsx";
import { Logo } from "../App.jsx";

/** Today's booking that a check-in at `at` belongs to (class starts 90 min before to 45 min after). */
function bookingFor(ws, m, at) {
  const day = at.slice(0, 10);
  const mins = Number(at.slice(11, 13)) * 60 + Number(at.slice(14, 16));
  for (const b of ws.bookings || []) {
    if (b.memberId !== m.id || b.status !== "booked" || !b.session.endsWith(`@${day}`)) continue;
    const cls = (ws.classes || []).find((c) => `${c.id}@${day}` === b.session);
    if (!cls) continue;
    const start = Number(cls.time.slice(0, 2)) * 60 + Number(cls.time.slice(3, 5));
    if (mins >= start - 90 && mins <= start + 45) return { id: b.id, cls };
  }
  return null;
}

function useScanner(active, onCode) {
  const video = useRef();
  const [err, setErr] = useState("");
  const cb = useRef(onCode);
  cb.current = onCode;
  useEffect(() => {
    if (!active) return;
    let stop = null, alive = true;
    setErr("");
    if (!navigator.mediaDevices?.getUserMedia) { setErr("This device has no camera access. Type the member code instead."); return; }
    startScanner(video.current, (t) => cb.current(t)).then((s) => { if (alive) stop = s; else s(); }).catch((e) => setErr(e.name === "NotAllowedError" ? "Camera permission was denied. Allow it in your browser or device settings." : `Camera unavailable: ${e.message}`));
    return () => { alive = false; stop?.(); };
  }, [active]);
  return { video, err };
}

export default function CheckIn({ ws, update, today, toast, go, kiosk, startKiosk, exitKiosk }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(null);
  const [scan, setScan] = useState(false);
  const [flash, setFlash] = useState(null); // kiosk result
  const input = useRef();
  const g = ws.gym || {};
  const grace = Number(g.graceDays || 0);

  const doCheckin = (m, force = false) => {
    const v = checkinVerdict(ws, m, today, { graceDays: grace });
    if (!v.ok && !force) return v;
    const at = nowLocal();
    const hit = bookingFor(ws, m, at);
    update((w) => {
      const mm = w.members.find((x) => x.id === m.id);
      applyCheckin(w, mm, at, force && !v.ok ? { override: true } : {});
      if (hit) { const b = w.bookings.find((x) => x.id === hit.id); if (b) b.status = "attended"; }
    }, `${fullName(m)} checked in${force && !v.ok ? " (staff override)" : ""}`);
    return { ...v, done: true, cls: hit?.cls || null };
  };

  const onCode = (text) => {
    const code = String(text).trim();
    const hit = findMembers(ws, code, 1)[0];
    if (!hit) { kiosk ? setFlash({ level: "block", title: "Code not recognised", reasons: ["Please see the front desk."] }) : toast(`No member with code ${code}`); return; }
    if (kiosk) kioskGo(hit);
    else { setSel(hit); setQ(""); setScan(false); }
  };
  const { video, err } = useScanner(scan, onCode);

  const kioskGo = (m) => {
    const r = doCheckin(m);
    setQ("");
    const shown = r.reasons.filter((x) => !x.startsWith("Already"));
    setFlash(r.done
      ? { level: shown.length ? "warn" : "ok", m, title: `Welcome, ${m.first}! 💪`, reasons: shown, cls: r.cls }
      : { level: "block", m, title: `Sorry, ${m.first}`, reasons: [...r.reasons, "Please see the front desk."] });
  };
  useEffect(() => { if (!flash) return; const t = setTimeout(() => { setFlash(null); input.current?.focus(); }, 4000); return () => clearTimeout(t); }, [flash]);

  const results = q.trim() ? findMembers(ws, q) : [];
  const todayList = checkinsOn(ws, today).slice().sort((a, b) => b.at.localeCompare(a.at));

  if (kiosk) {
    const leave = () => {
      if (g.staffPin) { const p = prompt("Staff PIN to leave kiosk mode"); if (p !== g.staffPin) return; }
      exitKiosk();
    };
    return (
      <div className="kiosk">
        <div className="kiosk-head"><Logo size={46} /><div><b>{g.name || "Welcome"}</b><small>Scan your card or type your member code or the last 4 digits of your phone</small></div><button className="btn ghost small" onClick={leave}>Exit</button></div>
        {flash ? (
          <div className={`kiosk-flash ${flash.level}`}>
            <div className="kf-ic">{flash.level === "block" ? "✋" : "✅"}</div>
            <h2>{flash.title}</h2>
            {flash.cls && <p>You're marked in for <b>{flash.cls.name}</b> at {flash.cls.time}.</p>}
            {flash.reasons.map((r) => <p key={r}>{r}</p>)}
          </div>
        ) : (
          <div className="kiosk-body">
            <div className="kiosk-scan">{scan ? <video ref={video} muted playsInline /> : <button className="btn big" onClick={() => setScan(true)}>📷 Scan my QR code</button>}{err && <p className="warnbox">{err}</p>}</div>
            <form onSubmit={(e) => { e.preventDefault(); const list = findMembers(ws, q); if (list.length === 1) kioskGo(list[0]); else setFlash({ level: "block", title: list.length ? "More than one match" : "Not found", reasons: ["Please type your full member code, or see the front desk."] }); }}>
              <input ref={input} autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="GN-1001 or last 4 phone digits" inputMode="text" aria-label="Member code or phone" />
              <button className="btn primary big">Check in</button>
            </form>
          </div>
        )}
        <p className="kiosk-foot">{todayList.length} check-ins today · {g.openHours}</p>
      </div>
    );
  }

  const v = sel ? checkinVerdict(ws, sel, today, { graceDays: grace }) : null;
  const plan = sel ? planOf(ws, sel) : null;
  return (
    <div className="split2">
      <section className="card">
        <div className="card-head"><h3>📲 Check-in desk</h3><button className="btn small" onClick={startKiosk} title="Full-screen self check-in for a front-desk tablet">🖥 Kiosk mode</button></div>
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (results[0]) { setSel(results[0]); setQ(""); } }}>
          <input ref={input} autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, member code (GN-1001) or last 4 phone digits" aria-label="Find member" />
          <button type="button" className={`btn ${scan ? "primary" : ""}`} onClick={() => setScan(!scan)}>📷 {scan ? "Stop" : "Scan"}</button>
        </form>
        {scan && <div className="scanbox"><video ref={video} muted playsInline /><div className="scan-frame" />{err && <p className="warnbox">{err}</p>}</div>}
        {results.length > 0 && (
          <ul className="list">
            {results.map((m) => (
              <li key={m.id} onClick={() => { setSel(m); setQ(""); }}>
                <Avatar m={m} />
                <div className="li-main">{fullName(m)}<small>{m.code} · {planOf(ws, m)?.name || "No plan"}</small></div>
                <StatusPill st={memberStatus(ws, m, today)} />
              </li>
            ))}
          </ul>
        )}
        {q && !results.length && <Empty icon="🔍" text="No member found."><button className="btn" onClick={() => go("members", "new")}>➕ Add new member</button></Empty>}

        {sel && v && (
          <div className={`verdict ${v.level}`}>
            <div className="row gap">
              <Avatar m={sel} size={56} />
              <div className="li-main"><h3>{fullName(sel)}</h3><small>{sel.code} · {plan?.name || "No plan"}{plan?.period === "pack" ? ` · ${sel.credits || 0} credits` : sel.renewal ? ` · renews ${fmtDate(sel.renewal)}` : ""}</small></div>
              <StatusPill st={v.status} />
            </div>
            {sel.notes && <p className="note">📝 {sel.notes}</p>}
            {v.reasons.length > 0 && <ul className="reasons">{v.reasons.map((r) => <li key={r}>{v.level === "block" ? "⛔" : "⚠️"} {r}</li>)}</ul>}
            <div className="row gap wrap">
              {v.ok ? (
                <button className="btn primary" onClick={() => { const r = doCheckin(sel); toast(`✅ ${sel.first} checked in${r.cls ? ` for ${r.cls.name}` : ""}`); setSel(null); input.current?.focus(); }}>✅ Check in</button>
              ) : (
                <button className="btn danger" onClick={() => { if (confirm(`Check ${sel.first} in anyway?`)) { doCheckin(sel, true); toast(`${sel.first} checked in (override)`); setSel(null); } }}>Check in anyway</button>
              )}
              {(v.status === "overdue" || v.status === "no_credits" || v.status === "due_soon" || v.status === "low_credits") && <button className="btn" onClick={() => go("payments", `pay:${sel.id}`)}>💳 Take payment {plan ? `(${money(plan.price, g.currency)})` : ""}</button>}
              <button className="btn ghost" onClick={() => go("members", sel.id)}>Open profile</button>
              <button className="btn ghost" onClick={() => setSel(null)}>Cancel</button>
            </div>
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head"><h3>🕒 Today</h3><Pill tone="ok">{todayList.length} check-ins</Pill></div>
        {todayList.length ? (
          <ul className="list compact">
            {todayList.map((c) => { const m = memberById(ws, c.memberId); return (
              <li key={c.id}>
                <Avatar m={m} size={30} />
                <div className="li-main">{fullName(m)}{c.override && <small>staff override</small>}</div>
                <span className="muted small">{new Date(c.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>
                <button className="btn ghost small" title="Undo check-in" onClick={() => update((w) => {
                  w.checkins = w.checkins.filter((x) => x.id !== c.id);
                  const mm = w.members.find((x) => x.id === c.memberId);
                  if (mm && planOf(w, mm)?.period === "pack") mm.credits = Number(mm.credits || 0) + 1;
                }, `Undid check-in for ${fullName(m)}`)}>↶</button>
              </li>
            ); })}
          </ul>
        ) : <Empty icon="🚪" text="No check-ins yet today." />}
      </section>
    </div>
  );
}
