import React from "react";
import { summary, revenueTrend, overdueMembers, dueSoonMembers, atRisk, birthdaysSoon, sessionsForWeek, checkinsOn, memberById, fullName, money, fmtDate, planMix } from "../lib/gym.js";
import { Avatar, Columns, Bar, Pill, StatusPill, Empty } from "../ui.jsx";

export default function Dashboard({ ws, today, go, ask }) {
  const cur = ws.gym?.currency || "USD";
  const $ = (n) => money(n, cur);
  const s = summary(ws, today);
  const od = overdueMembers(ws, today);
  const soon = dueSoonMembers(ws, today);
  const risk = atRisk(ws, today);
  const bdays = birthdaysSoon(ws, today);
  const todays = sessionsForWeek(ws, today).filter((x) => x.date === today);
  const recent = checkinsOn(ws, today).slice().sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  const mix = planMix(ws);
  const mixMax = Math.max(1, ...mix.map((x) => x.count));
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="grid dash">
      <section className="card hero">
        <div className="hero-txt">
          <p className="muted small">{fmtDate(today, { weekday: "long", month: "long", day: "numeric" })}</p>
          <h2>{hello} 👋</h2>
          <p className="muted">{s.checkinsToday} check-ins so far today, {todays.length} class{todays.length === 1 ? "" : "es"} on the schedule and {s.overdue ? <b className="t-bad">{s.overdue} member{s.overdue === 1 ? "" : "s"} overdue</b> : "nobody overdue"}.</p>
          <div className="row gap wrap">
            <button className="btn primary" onClick={() => go("checkin")}>📲 Check someone in</button>
            <button className="btn" onClick={() => go("members", "new")}>➕ New member</button>
            <button className="btn" onClick={() => ask("What should I do today?")}>💬 What should I do today?</button>
          </div>
        </div>
        <div className="hero-stat">
          <b>{$(s.mrr)}</b><span>monthly recurring revenue</span>
          <small>{s.activeMembers} active members · {s.retention}% retention this month</small>
        </div>
      </section>

      <div className="kpis">
        <button className="kpi" onClick={() => go("members")}><b>{s.activeMembers}</b><span>Active members</span></button>
        <button className="kpi" onClick={() => go("checkin")}><b className="ok">{s.checkinsToday}</b><span>Check-ins today</span></button>
        <button className="kpi" onClick={() => go("payments")}><b className={s.overdue ? "bad" : "ok"}>{$(s.overdueAmount)}</b><span>{s.overdue} overdue</span></button>
        <button className="kpi" onClick={() => go("payments")}><b className={s.dueSoon ? "warn" : ""}>{s.dueSoon}</b><span>Due in 7 days</span></button>
        <button className="kpi" onClick={() => go("reports")}><b>{$(s.revenueThisMonth)}</b><span>Collected this month</span></button>
        <button className="kpi" onClick={() => go("classes")}><b>{s.fillRate}%</b><span>Class fill this week</span></button>
      </div>

      <section className="card">
        <div className="card-head"><h3>💵 Revenue, last 6 months</h3><button className="linkish" onClick={() => go("reports")}>Reports →</button></div>
        <Columns data={revenueTrend(ws, today)} money={$} />
      </section>

      <section className="card">
        <div className="card-head"><h3>📅 Today's classes</h3><button className="linkish" onClick={() => go("classes")}>Schedule →</button></div>
        {todays.length ? (
          <ul className="list">
            {todays.map((x) => (
              <li key={x.key} onClick={() => go("classes", x.key)}>
                <span className="li-ic">{x.cls.icon || "🏋️"}</span>
                <div className="li-main">{x.cls.time} · {x.cls.name}<small>{x.cls.coach} · {x.cls.room}</small></div>
                <div className="mini-bar"><Bar value={x.cap ? (x.booked.length / x.cap) * 100 : 0} /><small>{x.booked.length}/{x.cap}{x.waitlist.length ? ` +${x.waitlist.length} waitlist` : ""}</small></div>
              </li>
            ))}
          </ul>
        ) : <Empty icon="🛋️" text="No classes scheduled today." />}
      </section>

      <section className="card">
        <div className="card-head"><h3>💳 Needs payment</h3><button className="linkish" onClick={() => go("payments")}>All payments →</button></div>
        {od.length || soon.length ? (
          <ul className="list">
            {[...od, ...soon].slice(0, 7).map(({ m, st, days }) => (
              <li key={m.id} onClick={() => go("members", m.id)}>
                <Avatar m={m} />
                <div className="li-main">{fullName(m)}<small>{st === "overdue" ? `${days} day${days === 1 ? "" : "s"} late` : st === "due_soon" ? `renews ${fmtDate(m.renewal, { month: "short", day: "numeric" })}` : `${m.credits || 0} credits left`}</small></div>
                <StatusPill st={st} />
              </li>
            ))}
          </ul>
        ) : <Empty icon="🎉" text="Everyone is paid up." />}
      </section>

      <section className="card">
        <div className="card-head"><h3>⚠️ At risk of leaving</h3><Pill tone={risk.length ? "warn" : "ok"}>{risk.length}</Pill></div>
        <p className="muted small">Active members with no visit for 14+ days. A quick "we miss you" message keeps them.</p>
        {risk.length ? (
          <ul className="list">
            {risk.slice(0, 5).map(({ m, last, days }) => (
              <li key={m.id} onClick={() => go("members", m.id)}>
                <Avatar m={m} />
                <div className="li-main">{fullName(m)}<small>{last ? `last visit ${fmtDate(last, { month: "short", day: "numeric" })}` : "no visits yet"}</small></div>
                <Pill tone="warn">{days} days</Pill>
              </li>
            ))}
          </ul>
        ) : <Empty icon="💪" text="Everyone has visited in the last two weeks." />}
      </section>

      <section className="card">
        <div className="card-head"><h3>🕒 Latest check-ins</h3><button className="linkish" onClick={() => go("checkin")}>Check-in desk →</button></div>
        {recent.length ? (
          <ul className="list compact">
            {recent.map((c) => { const m = memberById(ws, c.memberId); return (
              <li key={c.id} onClick={() => m && go("members", m.id)}>
                <Avatar m={m} size={30} />
                <div className="li-main">{fullName(m)}</div>
                <span className="muted small">{new Date(c.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>
              </li>
            ); })}
          </ul>
        ) : <Empty icon="🚪" text="No check-ins yet today." />}
      </section>

      <section className="card">
        <h3>🧾 Plan mix</h3>
        <div className="fams">
          {mix.map(({ plan, count }) => (
            <div key={plan.id} className="fam"><span className="fam-name">{plan.name}</span><Bar value={(count / mixMax) * 100} tone="ok" /><span className="fam-num">{count}</span></div>
          ))}
        </div>
        {bdays.length > 0 && (<>
          <h3>🎂 Birthdays this week</h3>
          <ul className="list compact">
            {bdays.map((m) => <li key={m.id} onClick={() => go("members", m.id)}><Avatar m={m} size={30} /><div className="li-main">{fullName(m)}</div><span className="muted small">{fmtDate(`2000-${m.birthday.slice(5)}`, { month: "short", day: "numeric" })}</span></li>)}
          </ul>
        </>)}
      </section>
    </div>
  );
}
