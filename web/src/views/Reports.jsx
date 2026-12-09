import React, { useState } from "react";
import { paymentsIn, revenueIn, joinedIn, cancelledIn, retention, overdueMembers, memberById, fullName, money, fmtMonth, fmtDate, monthKey, mrr, activeMembers, planOf, DAYS, addMonths, csv, revenueTrend } from "../lib/gym.js";
import { download } from "../lib/store.js";
import { Logo } from "../App.jsx";

export function monthReport(ws, key, today) {
  const pays = paymentsIn(ws, key);
  const checkins = (ws.checkins || []).filter((c) => monthKey(c.at) === key);
  const byPlan = {}, byMethod = {}, byHour = Array(24).fill(0), byDay = Array(7).fill(0), byMember = {};
  for (const p of pays) {
    const name = ws.plans.find((x) => x.id === p.planId)?.name || "Other";
    byPlan[name] = (byPlan[name] || 0) + Number(p.amount);
    byMethod[p.method] = (byMethod[p.method] || 0) + Number(p.amount);
  }
  for (const c of checkins) {
    byHour[Number(String(c.at).slice(11, 13)) || 0]++;
    byDay[new Date(`${String(c.at).slice(0, 10)}T12:00`).getDay()]++;
    byMember[c.memberId] = (byMember[c.memberId] || 0) + 1;
  }
  const classes = {};
  for (const b of ws.bookings || []) {
    const [cid, d] = b.session.split("@");
    if (monthKey(d) !== key || d >= today || !["attended", "no_show", "booked"].includes(b.status)) continue;
    const c = ws.classes.find((k) => k.id === cid);
    const name = c ? c.name : "Deleted class";
    classes[name] ||= { name, icon: c?.icon || "", attended: 0, noShow: 0, sessions: new Set() };
    classes[name].sessions.add(b.session);
    if (b.status === "attended") classes[name].attended++;
    else classes[name].noShow++;
  }
  return {
    key, pays, total: revenueIn(ws, key), prevTotal: revenueIn(ws, monthKey(addMonths(`${key}-01`, -1))),
    byPlan: Object.entries(byPlan).sort((a, b) => b[1] - a[1]), byMethod: Object.entries(byMethod).sort((a, b) => b[1] - a[1]),
    checkins: checkins.length, byHour, byDay,
    top: Object.entries(byMember).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id, n]) => ({ m: memberById(ws, id), n })),
    joined: joinedIn(ws, key), cancelled: cancelledIn(ws, key), retention: retention(ws, key),
    classes: Object.values(classes).map((c) => ({ ...c, sessions: c.sessions.size, rate: c.attended + c.noShow ? Math.round((c.attended / (c.attended + c.noShow)) * 100) : 0 })).sort((a, b) => b.attended - a.attended),
  };
}

const Spark = ({ values, labels }) => {
  const max = Math.max(1, ...values);
  return <div className="spark">{values.map((v, i) => <div key={i} title={`${labels[i]}: ${v}`}><i style={{ height: `${(v / max) * 100}%` }} /><span>{labels[i]}</span></div>)}</div>;
};

export default function Reports({ ws, today }) {
  const [key, setKey] = useState(monthKey(today));
  const cur = ws.gym?.currency;
  const $ = (n) => money(n, cur);
  const r = monthReport(ws, key, today);
  const months = [...new Set([monthKey(today), ...ws.payments.map((p) => monthKey(p.date)), ...ws.checkins.map((c) => monthKey(c.at))])].sort().reverse();
  const change = key < monthKey(today) && r.prevTotal ? Math.round(((r.total - r.prevTotal) / r.prevTotal) * 100) : null;
  const od = overdueMembers(ws, today);
  const hours = r.byHour.map((v, h) => ({ v, h })).slice(5, 23);
  const hourLbl = (h) => (h === 12 ? "12p" : h > 12 ? `${h - 12}p` : `${h}a`);
  const trend = revenueTrend(ws, `${key}-15`, 6);
  return (
    <div className="audit">
      <div className="card noprint row between wrap gap">
        <div className="row gap"><b>📊 Monthly report</b><select value={key} onChange={(e) => setKey(e.target.value)}>{months.map((k) => <option key={k} value={k}>{fmtMonth(k)}</option>)}</select></div>
        <div className="row gap wrap">
          <button className="btn" onClick={() => download(`checkins-${key}.csv`, csv([["Date", "Time", "Member", "Code"], ...ws.checkins.filter((c) => monthKey(c.at) === key).map((c) => { const m = memberById(ws, c.memberId); return [c.at.slice(0, 10), c.at.slice(11, 16), fullName(m), m?.code]; })]), "text/csv")}>⬇ Check-ins CSV</button>
          <button className="btn primary" onClick={() => window.print()}>🖨 Print / save as PDF</button>
        </div>
      </div>
      <article className="paper">
        <div className="paper-head">
          <div className="row gap"><Logo size={44} /><div><h1>{ws.gym?.name || "GymNest"}: {fmtMonth(key)}</h1><p>{ws.gym?.city} · Report generated {fmtDate(today)}</p></div></div>
          <div className="paper-score"><b>{$(r.total)}</b><span>{key === monthKey(today) ? "collected so far" : "collected"}{change !== null ? ` · ${change >= 0 ? "▲" : "▼"} ${Math.abs(change)}%` : ""}</span></div>
        </div>
        <div className="pkpis">
          <div><b>{activeMembers(ws).length}</b><span>Active members now</span></div>
          <div><b>{$(mrr(ws))}</b><span>Monthly recurring revenue</span></div>
          <div><b>{r.joined.length}</b><span>New members</span></div>
          <div><b>{r.cancelled.length}</b><span>Cancellations</span></div>
          <div><b>{r.retention}%</b><span>Retention</span></div>
          <div><b>{r.checkins}</b><span>Check-ins</span></div>
        </div>

        <h2>Revenue</h2>
        <div className="pcols">
          <div><h3>By plan</h3><table className="ptable"><tbody>{r.byPlan.map(([k, v]) => <tr key={k}><td>{k}</td><td className="num">{$(v)}</td></tr>)}{!r.byPlan.length && <tr><td className="muted">No payments</td></tr>}</tbody></table></div>
          <div><h3>By method</h3><table className="ptable"><tbody>{r.byMethod.map(([k, v]) => <tr key={k}><td>{k}</td><td className="num">{$(v)}</td></tr>)}</tbody></table>
            <h3>Last 6 months</h3><Spark values={trend.map((t) => t.total)} labels={trend.map((t) => t.label)} /></div>
        </div>

        <h2>Attendance</h2>
        <div className="pcols">
          <div><h3>Busiest hours</h3><Spark values={hours.map((x) => x.v)} labels={hours.map((x) => hourLbl(x.h))} /></div>
          <div><h3>Busiest days</h3><Spark values={[1, 2, 3, 4, 5, 6, 0].map((d) => r.byDay[d])} labels={[1, 2, 3, 4, 5, 6, 0].map((d) => DAYS[d])} /></div>
        </div>
        <h3>Classes</h3>
        <table className="ptable">
          <thead><tr><th>Class</th><th className="num">Sessions</th><th className="num">Attended</th><th className="num">No-shows</th><th className="num">Show-up rate</th></tr></thead>
          <tbody>{r.classes.map((c) => <tr key={c.name}><td>{c.icon} {c.name}</td><td className="num">{c.sessions}</td><td className="num">{c.attended}</td><td className="num">{c.noShow}</td><td className="num">{c.rate}%</td></tr>)}{!r.classes.length && <tr><td colSpan={5} className="muted">No class attendance recorded.</td></tr>}</tbody>
        </table>

        <div className="pcols">
          <div className="pblock"><h2>Most active members</h2><table className="ptable"><tbody>{r.top.map(({ m, n }, i) => <tr key={m?.id || i}><td>{i + 1}. {fullName(m)}</td><td className="num">{n} visits</td></tr>)}</tbody></table></div>
          <div className="pblock">
            <h2>Members</h2>
            <h3>Joined</h3><p>{r.joined.length ? r.joined.map((m) => `${fullName(m)} (${planOf(ws, m)?.name || "—"})`).join(", ") : "None"}</p>
            <h3>Cancelled</h3><p>{r.cancelled.length ? r.cancelled.map((m) => `${fullName(m)}${m.notes ? ` – ${m.notes}` : ""}`).join("; ") : "None"}</p>
          </div>
        </div>

        <div className="pblock">
          <h2>Overdue today ({od.length})</h2>
          <table className="ptable"><thead><tr><th>Member</th><th>Phone</th><th>Plan</th><th className="num">Days late</th><th className="num">Owed</th></tr></thead>
            <tbody>{od.map(({ m, plan, days, amount }) => <tr key={m.id}><td>{fullName(m)}</td><td>{m.phone}</td><td>{plan?.name}</td><td className="num">{m.renewal ? days : "—"}</td><td className="num">{$(amount)}</td></tr>)}{!od.length && <tr><td colSpan={5} className="muted">Nobody is overdue.</td></tr>}</tbody></table>
        </div>
        <p className="muted small pfoot">Prepared with GymNest. Figures come from the payments and check-ins recorded in the app.</p>
      </article>
    </div>
  );
}
