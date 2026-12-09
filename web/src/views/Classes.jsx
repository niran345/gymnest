import React, { useEffect, useState } from "react";
import { sessionsForWeek, session, startOfWeek, addDays, fmtDate, DAYS, book, cancelBooking, findMembers, memberById, fullName, memberStatus, uid } from "../lib/gym.js";
import { Avatar, Modal, Field, Empty, Pill, StatusPill, Bar } from "../ui.jsx";

function Roster({ ws, update, today, toast, s, onClose }) {
  const [q, setQ] = useState("");
  const live = session(ws, s.cls, s.date);
  const past = s.date < today;
  const hits = q.trim() ? findMembers(ws, q, 6) : [];
  const setStatus = (id, status) => update((w) => { w.bookings.find((b) => b.id === id).status = status; });
  const all = (ws.bookings || []).filter((b) => b.session === live.key && b.status !== "cancelled" && b.status !== "waitlist");
  return (
    <Modal title={`${s.cls.icon || "🏋️"} ${s.cls.name}`} onClose={onClose} wide>
      <p className="muted">{fmtDate(s.date, { weekday: "long", month: "long", day: "numeric" })} · {s.cls.time} · {s.cls.duration} min · {s.cls.coach} · {s.cls.room}</p>
      <div className="row gap"><Bar value={live.cap ? (live.booked.length / live.cap) * 100 : 0} /><b>{live.booked.length}/{live.cap || "∞"}</b>{live.waitlist.length > 0 && <Pill tone="warn">{live.waitlist.length} on waitlist</Pill>}</div>
      <Field label="Book a member">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, code or phone" />
      </Field>
      {hits.length > 0 && (
        <ul className="list compact">
          {hits.map((m) => { const st = memberStatus(ws, m, today); return (
            <li key={m.id} onClick={() => {
              let r;
              update((w) => { r = book(w, w.classes.find((c) => c.id === s.cls.id), s.date, w.members.find((x) => x.id === m.id)); }, `${m.first} booked into ${s.cls.name}`);
              const wl = live.full;
              toast(wl ? `${m.first} added to the waitlist` : `${m.first} booked`);
              setQ("");
            }}>
              <Avatar m={m} size={30} /><div className="li-main">{fullName(m)}<small>{m.code}</small></div><StatusPill st={st} />
            </li>
          ); })}
        </ul>
      )}
      <h4 className="grp">{past ? "Attendance" : "Booked"}</h4>
      {all.length ? (
        <ul className="list compact">
          {all.map((b) => { const m = memberById(ws, b.memberId); return (
            <li key={b.id}>
              <Avatar m={m} size={30} />
              <div className="li-main">{fullName(m)}</div>
              <div className="seg3">
                <button className={b.status === "attended" ? "on ok" : ""} onClick={() => setStatus(b.id, "attended")}>✓ Here</button>
                <button className={b.status === "no_show" ? "on bad" : ""} onClick={() => setStatus(b.id, "no_show")}>No-show</button>
                <button title="Cancel booking" onClick={() => { let promoted; update((w) => { promoted = cancelBooking(w, b.id); }, `Booking cancelled: ${fullName(m)}`); toast("Booking cancelled"); }}>✕</button>
              </div>
            </li>
          ); })}
        </ul>
      ) : <p className="muted small">Nobody booked yet.</p>}
      {live.waitlist.length > 0 && (<>
        <h4 className="grp">Waitlist</h4>
        <ol className="list compact">{live.waitlist.map((b, i) => { const m = memberById(ws, b.memberId); return <li key={b.id}><span className="muted">{i + 1}.</span><Avatar m={m} size={30} /><div className="li-main">{fullName(m)}</div><button className="btn ghost small" onClick={() => update((w) => { w.bookings.find((x) => x.id === b.id).status = "cancelled"; })}>✕</button></li>; })}</ol>
        <p className="muted small">When someone cancels, the first person on the waitlist moves up automatically.</p>
      </>)}
    </Modal>
  );
}

function ClassForm({ ws, initial, onSave, onClose, onDelete }) {
  const [f, setF] = useState(initial || { name: "", day: 1, time: "18:00", duration: 60, capacity: 15, coach: ws.staff?.[0]?.name || "", room: "", icon: "🏋️", active: true });
  const S = (k, v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Modal title={initial ? "✏️ Edit class" : "➕ New weekly class"} onClose={onClose}>
      <div className="form2">
        <Field label="Class name"><input autoFocus value={f.name} onChange={(e) => S("name", e.target.value)} placeholder="e.g. Spin 45" /></Field>
        <Field label="Icon"><select value={f.icon} onChange={(e) => S("icon", e.target.value)}>{["🏋️", "🔥", "🚴", "🧘", "🥊", "🤸", "🏃", "⛺", "💃", "🏊", "🥋", "⚡"].map((i) => <option key={i}>{i}</option>)}</select></Field>
        <Field label="Day"><select value={f.day} onChange={(e) => S("day", Number(e.target.value))}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></Field>
        <Field label="Start time"><input type="time" value={f.time} onChange={(e) => S("time", e.target.value)} /></Field>
        <Field label="Length (minutes)"><input type="number" min="10" value={f.duration} onChange={(e) => S("duration", Number(e.target.value))} /></Field>
        <Field label="Capacity" hint="0 = no limit"><input type="number" min="0" value={f.capacity} onChange={(e) => S("capacity", Number(e.target.value))} /></Field>
        <Field label="Coach"><input list="coaches" value={f.coach} onChange={(e) => S("coach", e.target.value)} /><datalist id="coaches">{(ws.staff || []).map((s) => <option key={s.id} value={s.name} />)}</datalist></Field>
        <Field label="Room"><input value={f.room} onChange={(e) => S("room", e.target.value)} placeholder="Studio A" /></Field>
      </div>
      <div className="row between">
        {initial ? <button className="btn danger" onClick={onDelete}>Delete</button> : <span />}
        <div className="row gap"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!f.name.trim()} onClick={() => onSave(f)}>Save</button></div>
      </div>
    </Modal>
  );
}

export default function Classes({ ws, update, today, toast, focus, setFocus }) {
  const [from, setFrom] = useState(startOfWeek(today));
  const [open, setOpen] = useState(null);
  const [edit, setEdit] = useState(null);
  useEffect(() => {
    if (focus && focus.includes("@")) {
      const [cid, d] = focus.split("@"); const cls = ws.classes.find((c) => c.id === cid);
      if (cls) { setFrom(startOfWeek(d)); setOpen({ cls, date: d }); }
      setFocus(null);
    }
  }, [focus]);
  const sessions = sessionsForWeek(ws, from);
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const saveClass = (f) => {
    update((w) => { if (f.id) Object.assign(w.classes.find((c) => c.id === f.id), f); else w.classes.push({ ...f, id: uid("k") }); }, `${f.id ? "Updated" : "Added"} class ${f.name}`);
    setEdit(null);
  };
  return (
    <div className="grid">
      <section className="card">
        <div className="card-head">
          <h3>📅 Week of {fmtDate(from, { month: "long", day: "numeric" })}</h3>
          <div className="row gap">
            <button className="btn small" onClick={() => setFrom(addDays(from, -7))}>‹ Prev</button>
            <button className="btn small" onClick={() => setFrom(startOfWeek(today))}>This week</button>
            <button className="btn small" onClick={() => setFrom(addDays(from, 7))}>Next ›</button>
            <button className="btn primary small" onClick={() => setEdit({})}>➕ Class</button>
          </div>
        </div>
        {ws.classes.length ? (
          <div className="week">
            {days.map((d) => (
              <div key={d} className={`wday ${d === today ? "today" : ""}`}>
                <div className="wday-h"><b>{DAYS[new Date(`${d}T12:00`).getDay()]}</b><span>{fmtDate(d, { month: "short", day: "numeric" })}</span></div>
                {sessions.filter((s) => s.date === d).map((s) => (
                  <button key={s.key} className={`sess ${s.full ? "full" : ""} ${d < today ? "past" : ""}`} onClick={() => setOpen({ cls: s.cls, date: s.date })}>
                    <span className="sess-t">{s.cls.time}</span>
                    <b>{s.cls.icon} {s.cls.name}</b>
                    <small>{s.cls.coach}</small>
                    <span className="sess-f">{s.booked.length}/{s.cap || "∞"}{s.waitlist.length ? ` · +${s.waitlist.length}` : ""}{s.full && " · Full"}</span>
                  </button>
                ))}
                {!sessions.some((s) => s.date === d) && <p className="muted small center">Rest day</p>}
              </div>
            ))}
          </div>
        ) : <Empty icon="📅" text="No classes yet. Add your weekly schedule."><button className="btn primary" onClick={() => setEdit({})}>➕ Add a class</button></Empty>}
      </section>
      <section className="card">
        <h3>🗓 Weekly schedule</h3>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Day</th><th>Time</th><th>Class</th><th>Coach</th><th>Room</th><th>Capacity</th></tr></thead>
          <tbody>{ws.classes.slice().sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7) || a.time.localeCompare(b.time)).map((c) => (
            <tr key={c.id} className="click" onClick={() => setEdit(c)}><td>{DAYS[c.day]}</td><td>{c.time}</td><td>{c.icon} {c.name}</td><td>{c.coach}</td><td>{c.room}</td><td>{c.capacity || "∞"}</td></tr>
          ))}</tbody>
        </table></div>
      </section>
      {open && <Roster ws={ws} update={update} today={today} toast={toast} s={open} onClose={() => setOpen(null)} />}
      {edit && <ClassForm ws={ws} initial={edit.id ? edit : null} onSave={saveClass} onClose={() => setEdit(null)} onDelete={() => { if (confirm(`Delete ${edit.name}? Past bookings stay in reports.`)) { update((w) => { w.classes = w.classes.filter((c) => c.id !== edit.id); }, `Deleted class ${edit.name}`); setEdit(null); } }} />}
    </div>
  );
}
