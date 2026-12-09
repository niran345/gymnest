import React, { useEffect, useState } from "react";
import { overdueMembers, dueSoonMembers, applyPayment, planOf, fullName, fmtDate, fmtMonth, money, monthKey, memberById, findMembers, reminderLinks, csv, PERIODS, uid, activeMembers, mrr } from "../lib/gym.js";
import { download } from "../lib/store.js";
import { Avatar, Modal, Field, Empty, Pill, StatusPill } from "../ui.jsx";

const METHODS = [["card", "Card"], ["cash", "Cash"], ["ach", "Bank transfer (ACH)"], ["zelle", "Zelle"], ["venmo", "Venmo"], ["paypal", "PayPal"], ["check", "Check"], ["other", "Other"]];

export function PayForm({ ws, today, member, onSave, onClose }) {
  const [mid, setMid] = useState(member?.id || "");
  const [q, setQ] = useState("");
  const m = memberById(ws, mid);
  const plan = m ? planOf(ws, m) : null;
  const [f, setF] = useState({ amount: plan?.price ?? "", date: today, method: "card", note: "" });
  useEffect(() => { if (plan) setF((x) => ({ ...x, amount: plan.price })); }, [mid]);
  const S = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const hits = q.trim() ? findMembers(ws, q, 6) : [];
  const after = m && plan ? (() => { const w = structuredClone(ws); const mm = w.members.find((x) => x.id === m.id); applyPayment(w, mm, { ...f, amount: Number(f.amount) }, today); return plan.period === "pack" ? `${mm.credits} credits` : `paid up to ${fmtDate(mm.renewal)}`; })() : "";
  return (
    <Modal title="💳 Record a payment" onClose={onClose}>
      {!m ? (<>
        <Field label="Member"><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, code or phone" /></Field>
        <ul className="list compact">{hits.map((x) => <li key={x.id} onClick={() => setMid(x.id)}><Avatar m={x} size={30} /><div className="li-main">{fullName(x)}<small>{x.code} · {planOf(ws, x)?.name}</small></div></li>)}</ul>
      </>) : (<>
        <div className="row gap"><Avatar m={m} /><div className="li-main"><b>{fullName(m)}</b><small className="muted"> {m.code} · {plan?.name || "No plan"}</small></div>{!member && <button className="btn ghost small" onClick={() => setMid("")}>Change</button>}</div>
        <div className="form2">
          <Field label={`Amount (${ws.gym?.currency || "USD"})`}><input type="number" min="0" step="0.01" value={f.amount} onChange={(e) => S("amount", e.target.value)} /></Field>
          <Field label="Date"><input type="date" value={f.date} onChange={(e) => S("date", e.target.value)} /></Field>
          <Field label="Method"><select value={f.method} onChange={(e) => S("method", e.target.value)}>{METHODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Note"><input value={f.note} onChange={(e) => S("note", e.target.value)} placeholder="optional" /></Field>
        </div>
        {after && <p className="okbox">After this payment {m.first} will be <b>{after}</b>.</p>}
        <p className="muted small">GymNest records payments you take at the desk or through your own card processor, payment link, Zelle or cash. It doesn't charge cards itself.</p>
        <div className="row end gap"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!(Number(f.amount) > 0)} onClick={() => onSave(m, { ...f, amount: Number(f.amount) })}>Save payment</button></div>
      </>)}
    </Modal>
  );
}

function PlanForm({ ws, initial, onSave, onClose }) {
  const [f, setF] = useState(initial || { name: "", price: 49, period: "month", credits: 10, desc: "", active: true });
  const S = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const using = initial ? ws.members.filter((m) => m.planId === initial.id && m.status !== "cancelled").length : 0;
  return (
    <Modal title={initial ? "✏️ Edit plan" : "➕ New plan"} onClose={onClose}>
      <div className="form2">
        <Field label="Plan name"><input autoFocus value={f.name} onChange={(e) => S("name", e.target.value)} placeholder="e.g. Unlimited Monthly" /></Field>
        <Field label={`Price (${ws.gym?.currency || "USD"})`}><input type="number" min="0" step="0.01" value={f.price} onChange={(e) => S("price", Number(e.target.value))} /></Field>
        <Field label="Billing"><select value={f.period} onChange={(e) => S("period", e.target.value)}>{Object.entries(PERIODS).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}</select></Field>
        {f.period === "pack" && <Field label="Classes in the pack"><input type="number" min="1" value={f.credits} onChange={(e) => S("credits", Number(e.target.value))} /></Field>}
      </div>
      <Field label="What's included"><input value={f.desc} onChange={(e) => S("desc", e.target.value)} /></Field>
      <label className="check"><input type="checkbox" checked={f.active !== false} onChange={(e) => S("active", e.target.checked)} /> Offered to new members</label>
      {using > 0 && <p className="muted small">{using} member{using === 1 ? " is" : "s are"} on this plan. A new price applies from their next payment.</p>}
      <div className="row end gap"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!f.name.trim()} onClick={() => onSave(f)}>Save</button></div>
    </Modal>
  );
}

export default function Payments({ ws, update, today, toast, go, focus, setFocus }) {
  const [pay, setPay] = useState(null);
  const [plan, setPlan] = useState(null);
  const [month, setMonth] = useState(monthKey(today));
  const cur = ws.gym?.currency;
  const $ = (n) => money(n, cur);
  useEffect(() => {
    if (focus?.startsWith("pay:")) { setPay({ member: memberById(ws, focus.slice(4)) || null }); setFocus(null); }
  }, [focus]);
  const od = overdueMembers(ws, today), soon = dueSoonMembers(ws, today);
  const months = [...new Set([monthKey(today), ...ws.payments.map((p) => monthKey(p.date))])].sort().reverse();
  const list = ws.payments.filter((p) => monthKey(p.date) === month).slice().sort((a, b) => b.date.localeCompare(a.date));
  const total = list.reduce((s, p) => s + Number(p.amount || 0), 0);
  const byMethod = Object.entries(list.reduce((a, p) => ({ ...a, [p.method]: (a[p.method] || 0) + Number(p.amount) }), {})).sort((a, b) => b[1] - a[1]);
  const save = (m, f) => {
    update((w) => applyPayment(w, w.members.find((x) => x.id === m.id), f, today), `Payment ${money(f.amount, cur)} from ${fullName(m)}`);
    toast(`💳 ${$(f.amount)} recorded for ${m.first}`);
    setPay(null);
  };
  const remind = ({ m, st, days }) => {
    const l = reminderLinks(ws, m, today);
    return (
      <li key={m.id}>
        <Avatar m={m} />
        <div className="li-main" onClick={() => go("members", m.id)}>{fullName(m)}<small>{planOf(ws, m)?.name} · {st === "overdue" ? `${days} day${days === 1 ? "" : "s"} late` : st === "due_soon" ? `due ${fmtDate(m.renewal, { month: "short", day: "numeric" })}` : `${m.credits || 0} credits left`}</small></div>
        <div className="row gap wrap end0">
          {l.whatsapp && <a className="btn small ghost" title="WhatsApp reminder" href={l.whatsapp} target="_blank" rel="noreferrer">🟢</a>}
          {l.sms && <a className="btn small ghost" title="SMS reminder" href={l.sms}>💬</a>}
          {l.email && <a className="btn small ghost" title="Email reminder" href={l.email}>✉️</a>}
          <button className="btn small primary" onClick={() => setPay({ member: m })}>Take {$(planOf(ws, m)?.price || 0)}</button>
        </div>
      </li>
    );
  };
  return (
    <div className="grid two">
      <section className="card">
        <div className="card-head"><h3>🔴 Overdue <span className="muted">({od.length})</span></h3><button className="btn primary small" onClick={() => setPay({ member: null })}>➕ Record payment</button></div>
        {od.length ? <><p className="muted small">Total owed: <b className="t-bad">{$(od.reduce((s, x) => s + x.amount, 0))}</b>. Tap 🟢 💬 ✉️ to send a friendly reminder from your own phone or email.</p><ul className="list">{od.map(remind)}</ul></> : <Empty icon="🎉" text="Nobody is overdue." />}
        <h3>🟡 Due in the next 7 days <span className="muted">({soon.length})</span></h3>
        {soon.length ? <ul className="list">{soon.map(remind)}</ul> : <p className="muted small">Nothing due this week.</p>}
      </section>

      <section className="card">
        <div className="card-head">
          <h3>🧾 Payments</h3>
          <div className="row gap"><select value={month} onChange={(e) => setMonth(e.target.value)}>{months.map((k) => <option key={k} value={k}>{fmtMonth(k)}</option>)}</select>
            <button className="btn small" onClick={() => download(`payments-${month}.csv`, csv([["Date", "Member", "Code", "Plan", "Amount", "Method", "Covers", "Note"], ...list.map((p) => { const m = memberById(ws, p.memberId); return [p.date, fullName(m), m?.code, ws.plans.find((x) => x.id === p.planId)?.name, p.amount, p.method, p.covers, p.note]; })]), "text/csv")}>⬇ CSV</button></div>
        </div>
        <div className="kpis three">
          <div className="kpi static"><b>{$(total)}</b><span>Collected</span></div>
          <div className="kpi static"><b>{list.length}</b><span>Payments</span></div>
          <div className="kpi static"><b>{$(mrr(ws))}</b><span>MRR now</span></div>
        </div>
        {byMethod.length > 0 && <p className="muted small">{byMethod.map(([k, v]) => `${METHODS.find((x) => x[0] === k)?.[1] || k} ${$(v)}`).join(" · ")}</p>}
        {list.length ? (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Date</th><th>Member</th><th>Method</th><th className="num">Amount</th><th /></tr></thead>
            <tbody>{list.map((p) => { const m = memberById(ws, p.memberId); return (
              <tr key={p.id}><td>{fmtDate(p.date, { month: "short", day: "numeric" })}</td><td>{fullName(m)}<br /><small className="muted">{ws.plans.find((x) => x.id === p.planId)?.name}</small></td><td>{p.method}</td><td className="num"><b>{$(p.amount)}</b></td>
                <td><button className="btn ghost small" title="Delete payment" onClick={() => { if (confirm("Delete this payment? The member's renewal date won't change.")) update((w) => { w.payments = w.payments.filter((x) => x.id !== p.id); }, `Deleted payment ${$(p.amount)} from ${fullName(m)}`); }}>🗑</button></td></tr>
            ); })}</tbody>
          </table></div>
        ) : <Empty icon="🧾" text="No payments this month yet." />}
      </section>

      <section className="card span2">
        <div className="card-head"><h3>🏷 Plans & pricing</h3><button className="btn small primary" onClick={() => setPlan({})}>➕ New plan</button></div>
        <div className="plans">
          {ws.plans.map((p) => { const n = activeMembers(ws).filter((m) => m.planId === p.id).length; return (
            <button key={p.id} className={`plan ${p.active === false ? "off" : ""}`} onClick={() => setPlan(p)}>
              <b>{p.name}</b><span className="price">{$(p.price)}<small>{p.period === "pack" ? ` · ${p.credits} class${p.credits === 1 ? "" : "es"}` : ` / ${{ week: "week", month: "month", quarter: "3 months", year: "year" }[p.period]}`}</small></span>
              <small className="muted">{p.desc}</small><Pill tone={n ? "ok" : "muted"}>{n} member{n === 1 ? "" : "s"}</Pill>
            </button>
          ); })}
        </div>
      </section>
      {pay && <PayForm ws={ws} today={today} member={pay.member} onSave={save} onClose={() => setPay(null)} />}
      {plan && <PlanForm ws={ws} initial={plan.id ? plan : null} onClose={() => setPlan(null)} onSave={(f) => { update((w) => { if (f.id) Object.assign(w.plans.find((p) => p.id === f.id), f); else w.plans.push({ ...f, id: uid("p") }); }, `${f.id ? "Updated" : "Added"} plan ${f.name}`); setPlan(null); }} />}
    </div>
  );
}
