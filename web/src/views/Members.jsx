import React, { useEffect, useMemo, useState } from "react";
import { memberStatus, planOf, fullName, fmtDate, money, lastVisit, visitsSince, addDays, nextCode, uid, csv, applyPayment, reminderLinks, PERIODS, STATUS_LABEL } from "../lib/gym.js";
import { download } from "../lib/store.js";
import { Avatar, StatusPill, Field, Modal, Empty, QR, Pill } from "../ui.jsx";

const blank = (ws, today) => ({ first: "", last: "", email: "", phone: "", planId: ws.plans?.[0]?.id || "", start: today, birthday: "", emergency: "", goal: "", notes: "", waiver: "", payNow: true });

export function MemberForm({ ws, today, initial, onSave, onClose }) {
  const [f, setF] = useState(initial || blank(ws, today));
  const S = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const isNew = !initial?.id;
  const plan = (ws.plans || []).find((p) => p.id === f.planId);
  const ok = f.first.trim() && (f.phone.trim() || f.email.trim());
  return (
    <Modal title={isNew ? "➕ New member" : `✏️ Edit ${fullName(initial)}`} onClose={onClose} wide>
      <div className="form2">
        <Field label="First name *"><input autoFocus value={f.first} onChange={(e) => S("first", e.target.value)} /></Field>
        <Field label="Last name"><input value={f.last} onChange={(e) => S("last", e.target.value)} /></Field>
        <Field label="Mobile phone" hint="Used for SMS / WhatsApp reminders and phone check-in"><input type="tel" value={f.phone} onChange={(e) => S("phone", e.target.value)} placeholder="(512) 555-0100" /></Field>
        <Field label="Email"><input type="email" value={f.email} onChange={(e) => S("email", e.target.value)} /></Field>
        <Field label="Membership plan"><select value={f.planId} onChange={(e) => S("planId", e.target.value)}>{(ws.plans || []).filter((p) => p.active !== false || p.id === f.planId).map((p) => <option key={p.id} value={p.id}>{p.name} · {money(p.price, ws.gym?.currency)} {PERIODS[p.period]?.label.toLowerCase()}</option>)}</select></Field>
        <Field label="Start date"><input type="date" value={f.start} onChange={(e) => S("start", e.target.value)} /></Field>
        <Field label="Birthday"><input type="date" value={f.birthday} onChange={(e) => S("birthday", e.target.value)} /></Field>
        <Field label="Waiver signed on" hint="Leave empty if not signed yet"><input type="date" value={f.waiver} onChange={(e) => S("waiver", e.target.value)} /></Field>
        <Field label="Emergency contact"><input value={f.emergency} onChange={(e) => S("emergency", e.target.value)} placeholder="Name · phone" /></Field>
        <Field label="Goal"><input value={f.goal} onChange={(e) => S("goal", e.target.value)} placeholder="e.g. Build strength" /></Field>
      </div>
      <Field label="Notes (injuries, preferences)"><textarea rows={2} value={f.notes} onChange={(e) => S("notes", e.target.value)} /></Field>
      {isNew && plan && <label className="check"><input type="checkbox" checked={f.payNow} onChange={(e) => S("payNow", e.target.checked)} /> Record first payment now ({money(plan.price, ws.gym?.currency)})</label>}
      {isNew && <label className="check"><input type="checkbox" checked={!!f.waiver} onChange={(e) => S("waiver", e.target.checked ? today : "")} /> Waiver signed today</label>}
      <div className="row end gap"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!ok} onClick={() => onSave(f)}>{isNew ? "Add member" : "Save"}</button></div>
      {!ok && <p className="muted small">A first name and a phone or email are required.</p>}
    </Modal>
  );
}

export function MemberCard({ ws, m, onClose }) {
  const g = ws.gym || {};
  return (
    <Modal title="🪪 Member card" onClose={onClose}>
      <div className="mcard printable">
        <div className="mcard-top"><b>{g.name || "GymNest"}</b><small>{g.city}</small></div>
        <div className="mcard-body"><QR text={m.code} size={150} /><div><h3>{fullName(m)}</h3><p className="mono">{m.code}</p><p className="small">{planOf(ws, m)?.name}</p><p className="small">Member since {fmtDate(m.start, { month: "short", year: "numeric" })}</p></div></div>
        <div className="mcard-foot">Scan at the front desk to check in · {g.phone}</div>
      </div>
      <p className="muted small">Print it, or let the member take a photo of the QR code with their phone. The code is their member number, so it works at the kiosk too.</p>
      <div className="row end gap"><button className="btn primary" onClick={() => window.print()}>🖨 Print card</button></div>
    </Modal>
  );
}

export function addMember(w, f, today) {
  const plan = w.plans.find((p) => p.id === f.planId);
  const m = { id: uid("m"), code: nextCode(w), first: f.first.trim(), last: f.last.trim(), email: f.email.trim(), phone: f.phone.trim(), planId: f.planId, start: f.start || today, status: "active", birthday: f.birthday, waiver: f.waiver, emergency: f.emergency, goal: f.goal, notes: f.notes, renewal: plan && plan.period !== "pack" ? f.start || today : null, credits: 0 };
  w.members.push(m);
  return m;
}

export default function Members({ ws, update, today, toast, go, focus, setFocus }) {
  const [q, setQ] = useState("");
  const [fs, setFs] = useState("all");
  const [fp, setFp] = useState("all");
  const [sort, setSort] = useState("name");
  const [sel, setSel] = useState(null);
  const [form, setForm] = useState(null);
  const [card, setCard] = useState(null);
  const cur = ws.gym?.currency;

  useEffect(() => {
    if (focus === "new") { setForm({}); setFocus(null); }
    else if (focus && ws.members.some((m) => m.id === focus)) { setSel(focus); setFocus(null); }
  }, [focus]);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = (ws.members || []).map((m) => ({ m, st: memberStatus(ws, m, today), last: lastVisit(ws, m.id) }))
      .filter(({ m, st }) => (fs === "all" ? st !== "cancelled" : fs === "active" ? !["cancelled", "frozen"].includes(st) : fs === "owing" ? ["overdue", "no_credits"].includes(st) : st === fs))
      .filter(({ m }) => fp === "all" || m.planId === fp)
      .filter(({ m }) => !s || `${fullName(m)} ${m.code} ${m.email} ${m.phone}`.toLowerCase().includes(s));
    const by = { name: (a, b) => fullName(a.m).localeCompare(fullName(b.m)), newest: (a, b) => (b.m.start || "").localeCompare(a.m.start || ""), renewal: (a, b) => (a.m.renewal || "9").localeCompare(b.m.renewal || "9"), visit: (a, b) => (a.last || "").localeCompare(b.last || "") };
    return list.sort(by[sort]);
  }, [ws, q, fs, fp, sort, today]);

  const m = (ws.members || []).find((x) => x.id === sel);
  const save = (f) => {
    if (form?.id) {
      update((w) => { const x = w.members.find((y) => y.id === form.id); Object.assign(x, { first: f.first.trim(), last: f.last.trim(), email: f.email.trim(), phone: f.phone.trim(), planId: f.planId, start: f.start, birthday: f.birthday, waiver: f.waiver, emergency: f.emergency, goal: f.goal, notes: f.notes }); }, `Updated ${f.first}`);
      toast("Saved");
    } else {
      let created;
      update((w) => {
        created = addMember(w, f, today);
        const plan = w.plans.find((p) => p.id === f.planId);
        if (f.payNow && plan) applyPayment(w, created, { amount: plan.price, date: today, method: "card", note: "First payment" }, today);
      }, `New member ${f.first} ${f.last}`);
      toast(`Welcome, ${f.first}! Member added.`);
    }
    setForm(null);
  };
  const exportCsv = () => download(`members-${today}.csv`, csv([["Code", "First", "Last", "Email", "Phone", "Plan", "Status", "Start", "Renewal", "Credits", "Last visit", "Waiver"], ...rows.map(({ m, st, last }) => [m.code, m.first, m.last, m.email, m.phone, planOf(ws, m)?.name, STATUS_LABEL[st], m.start, m.renewal, m.credits, last, m.waiver])]), "text/csv");
  const set = (patch, log) => update((w) => Object.assign(w.members.find((x) => x.id === m.id), patch), log);

  return (
    <div className={`split ${m ? "has-detail" : ""}`}>
      <section className="card">
        <div className="card-head"><h3>👥 Members <span className="muted">({rows.length})</span></h3><div className="row gap"><button className="btn small" onClick={exportCsv}>⬇ CSV</button><button className="btn primary small" onClick={() => setForm({})}>➕ New member</button></div></div>
        <div className="filters">
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, code, phone or email" />
          <select value={fs} onChange={(e) => setFs(e.target.value)}>
            <option value="all">All current</option><option value="active">Active</option><option value="owing">Owing money</option><option value="due_soon">Due soon</option><option value="frozen">Frozen</option><option value="cancelled">Cancelled</option>
          </select>
          <select value={fp} onChange={(e) => setFp(e.target.value)}><option value="all">All plans</option>{ws.plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <select value={sort} onChange={(e) => setSort(e.target.value)}><option value="name">A–Z</option><option value="newest">Newest</option><option value="renewal">Renewal date</option><option value="visit">Longest since visit</option></select>
        </div>
        {rows.length ? (
          <ul className="ctrl-list">
            {rows.map(({ m: x, st, last }) => (
              <li key={x.id} className={sel === x.id ? "on" : ""} onClick={() => setSel(x.id)}>
                <Avatar m={x} />
                <div className="li-main">{fullName(x)}<small>{x.code} · {planOf(ws, x)?.name || "No plan"} · {last ? `last visit ${fmtDate(last, { month: "short", day: "numeric" })}` : "no visits yet"}</small></div>
                <div className="ctrl-tags">{!x.waiver && <Pill tone="warn">No waiver</Pill>}<StatusPill st={st} /></div>
              </li>
            ))}
          </ul>
        ) : <Empty icon="👥" text={ws.members.length ? "No members match these filters." : "No members yet. Add your first one."}><button className="btn primary" onClick={() => setForm({})}>➕ New member</button></Empty>}
      </section>

      {m && (() => {
        const plan = planOf(ws, m), st = memberStatus(ws, m, today), links = reminderLinks(ws, m, today);
        const pays = ws.payments.filter((p) => p.memberId === m.id).slice().reverse();
        const visits30 = visitsSince(ws, m.id, addDays(today, -30));
        const upcoming = ws.bookings.filter((b) => b.memberId === m.id && ["booked", "waitlist"].includes(b.status) && b.session.split("@")[1] >= today).sort((a, b) => a.session.split("@")[1].localeCompare(b.session.split("@")[1]));
        return (
          <aside className="card detail">
            <div className="card-head"><div className="row gap"><Avatar m={m} size={52} /><div><h3>{fullName(m)}</h3><small className="muted mono">{m.code}</small></div></div><button className="btn ghost small" onClick={() => setSel(null)} aria-label="Close">✕</button></div>
            <div className="row gap wrap"><StatusPill st={st} />{!m.waiver && <Pill tone="warn">Waiver not signed</Pill>}{m.goal && <Pill>{m.goal}</Pill>}</div>
            <dl className="facts">
              <dt>Plan</dt><dd>{plan ? `${plan.name} · ${money(plan.price, cur)}` : "None"}</dd>
              {plan?.period === "pack" ? (<><dt>Credits</dt><dd>{m.credits || 0} class{m.credits === 1 ? "" : "es"} left</dd></>) : (<><dt>Renews</dt><dd>{m.renewal ? fmtDate(m.renewal) : "—"}</dd></>)}
              <dt>Member since</dt><dd>{fmtDate(m.start)}</dd>
              <dt>Visits (30 days)</dt><dd>{visits30} · last {lastVisit(ws, m.id) ? fmtDate(lastVisit(ws, m.id)) : "never"}</dd>
              <dt>Phone</dt><dd>{m.phone ? <a href={`tel:${m.phone}`}>{m.phone}</a> : "—"}</dd>
              <dt>Email</dt><dd>{m.email ? <a href={`mailto:${m.email}`}>{m.email}</a> : "—"}</dd>
              {m.birthday && <><dt>Birthday</dt><dd>{fmtDate(m.birthday, { month: "long", day: "numeric" })}</dd></>}
              {m.emergency && <><dt>Emergency</dt><dd>{m.emergency}</dd></>}
              {m.status === "frozen" && <><dt>Frozen until</dt><dd>{m.freezeUntil ? fmtDate(m.freezeUntil) : "further notice"}</dd></>}
              {m.status === "cancelled" && <><dt>Cancelled</dt><dd>{fmtDate(m.cancelledOn)}</dd></>}
            </dl>
            {m.notes && <p className="note">📝 {m.notes}</p>}
            <div className="row gap wrap">
              <button className="btn primary small" onClick={() => go("payments", `pay:${m.id}`)}>💳 Record payment</button>
              <button className="btn small" onClick={() => setCard(m)}>🪪 Card & QR</button>
              <button className="btn small" onClick={() => setForm({ ...m, payNow: false })}>✏️ Edit</button>
            </div>
            <h4 className="grp">Send a reminder</h4>
            <div className="row gap wrap">
              {links.whatsapp && <a className="btn small" href={links.whatsapp} target="_blank" rel="noreferrer">🟢 WhatsApp</a>}
              {links.sms && <a className="btn small" href={links.sms}>💬 SMS</a>}
              {links.email && <a className="btn small" href={links.email}>✉️ Email</a>}
              <button className="btn small ghost" onClick={() => { navigator.clipboard?.writeText(links.text); toast("Message copied"); }}>📋 Copy</button>
            </div>
            <h4 className="grp">Membership</h4>
            <div className="row gap wrap">
              {m.status === "active" && <button className="btn small" onClick={() => { const until = prompt("Freeze until (YYYY-MM-DD)?", addDays(today, 30)); if (until !== null) set({ status: "frozen", freezeUntil: until, frozenOn: today }, `${m.first} frozen`); }}>❄️ Freeze</button>}
              {m.status === "frozen" && <button className="btn small" onClick={() => {
                const days = m.frozenOn ? Math.max(0, Math.round((new Date(today) - new Date(m.frozenOn)) / 864e5)) : 0;
                set({ status: "active", freezeUntil: "", frozenOn: "", renewal: m.renewal ? addDays(m.renewal > today ? m.renewal : today, days) : m.renewal }, `${m.first} unfrozen (+${days} days)`);
                toast(days ? `Unfrozen. Renewal moved ${days} days later.` : "Unfrozen");
              }}>🔥 Unfreeze</button>}
              {m.status !== "cancelled" ? <button className="btn small danger" onClick={() => { if (confirm(`Cancel ${fullName(m)}'s membership?`)) set({ status: "cancelled", cancelledOn: today }, `${m.first} cancelled`); }}>Cancel membership</button>
                : <button className="btn small" onClick={() => set({ status: "active", cancelledOn: "" }, `${m.first} reactivated`)}>↺ Reactivate</button>}
              {!m.waiver && <button className="btn small" onClick={() => set({ waiver: today }, `${m.first} signed waiver`)}>✍️ Mark waiver signed</button>}
            </div>
            {upcoming.length > 0 && (<><h4 className="grp">Booked classes</h4><ul className="ev">{upcoming.slice(0, 5).map((b) => { const [cid, d] = b.session.split("@"); const c = ws.classes.find((k) => k.id === cid); return <li key={b.id}>{c?.icon} {c?.name} · {fmtDate(d, { weekday: "short", month: "short", day: "numeric" })} {c?.time}{b.status === "waitlist" && <Pill tone="warn">waitlist</Pill>}</li>; })}</ul></>)}
            <h4 className="grp">Payments</h4>
            {pays.length ? <ul className="ev">{pays.slice(0, 8).map((p) => <li key={p.id}><span className="flex1">{fmtDate(p.date)} · {p.method}</span><b>{money(p.amount, cur)}</b></li>)}</ul> : <p className="muted small">No payments yet.</p>}
          </aside>
        );
      })()}
      {form && <MemberForm ws={ws} today={today} initial={form.id ? form : null} onSave={save} onClose={() => setForm(null)} />}
      {card && <MemberCard ws={ws} m={card} onClose={() => setCard(null)} />}
    </div>
  );
}
