// GymNest business rules: memberships, dues, renewals, check-ins, classes and revenue.
// Pure functions, no DOM: shared by the web app, the Node API and the tests.
// Dates are local calendar dates as "YYYY-MM-DD" strings.

export const PERIODS = {
  week: { label: "Weekly", months: 0, days: 7, perMonth: 52 / 12 },
  month: { label: "Monthly", months: 1, days: 0, perMonth: 1 },
  quarter: { label: "Every 3 months", months: 3, days: 0, perMonth: 1 / 3 },
  year: { label: "Yearly", months: 12, days: 0, perMonth: 1 / 12 },
  pack: { label: "Class pack", months: 0, days: 0, perMonth: 0 },
};
export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const DUE_SOON_DAYS = 7;
export const AT_RISK_DAYS = 14;
export const LOW_CREDITS = 2;

// ---------- dates ----------
const pad = (n) => String(n).padStart(2, "0");
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s) => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
export const diffDays = (a, b) => Math.round((parse(a) - parse(b)) / 864e5); // a - b
export function addMonths(s, n) {
  const d = parse(s), day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return ymd(d);
}
export const weekday = (s) => parse(s).getDay();
export const monthKey = (s) => String(s).slice(0, 7);
export const startOfWeek = (s) => addDays(s, -((weekday(s) + 6) % 7)); // Monday
export function fmtDate(s, opts = { month: "short", day: "numeric", year: "numeric" }) {
  if (!s) return "";
  return parse(s).toLocaleDateString("en-US", opts);
}
export const fmtMonth = (key) => parse(`${key}-01`).toLocaleDateString("en-US", { month: "long", year: "numeric" });

// ---------- money ----------
export const money = (n, cur = "USD") => {
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency: cur || "USD", maximumFractionDigits: Math.round(n) === n ? 0 : 2 }).format(n || 0); }
  catch { return `$${(n || 0).toFixed(2)}`; }
};
const round2 = (n) => Math.round(n * 100) / 100;

// ---------- lookups ----------
export const planOf = (ws, m) => (ws.plans || []).find((p) => p.id === m?.planId);
export const memberById = (ws, id) => (ws.members || []).find((m) => m.id === id);
export const fullName = (m) => (m ? `${m.first || ""} ${m.last || ""}`.trim() : "Unknown");
export const initials = (m) => `${(m?.first || "?")[0]}${(m?.last || "")[0] || ""}`.toUpperCase();

/** Next renewal after paying for one period starting at `from`. */
export function nextRenewal(from, period) {
  const p = PERIODS[period];
  if (!p || period === "pack") return null;
  return p.months ? addMonths(from, p.months) : addDays(from, p.days);
}

/**
 * Billing status of a member on `today`:
 * cancelled · frozen · overdue · due_soon · current · no_credits · low_credits · no_plan
 */
export function memberStatus(ws, m, today) {
  if (!m) return "no_plan";
  if (m.status === "cancelled") return "cancelled";
  if (m.status === "frozen") return "frozen";
  const plan = planOf(ws, m);
  if (!plan) return "no_plan";
  if (plan.period === "pack") {
    const c = Number(m.credits || 0);
    return c <= 0 ? "no_credits" : c <= LOW_CREDITS ? "low_credits" : "current";
  }
  if (!m.renewal) return "overdue";
  const d = diffDays(m.renewal, today);
  if (d < 0) return "overdue";
  if (d <= DUE_SOON_DAYS) return "due_soon";
  return "current";
}
export const STATUS_LABEL = {
  current: "Paid up", due_soon: "Due soon", overdue: "Overdue", frozen: "Frozen", cancelled: "Cancelled",
  no_credits: "No credits", low_credits: "Low credits", no_plan: "No plan",
};
export const STATUS_TONE = {
  current: "ok", due_soon: "warn", overdue: "bad", frozen: "muted", cancelled: "muted", no_credits: "bad", low_credits: "warn", no_plan: "muted",
};

export const isActive = (m) => m && m.status !== "cancelled" && m.status !== "frozen";
export const activeMembers = (ws) => (ws.members || []).filter(isActive);

/** Members who owe money now: overdue renewals and packs with no credits. Amount = one plan price. */
export function overdueMembers(ws, today) {
  return activeMembers(ws)
    .map((m) => ({ m, st: memberStatus(ws, m, today), plan: planOf(ws, m) }))
    .filter((x) => x.st === "overdue" || x.st === "no_credits")
    .map((x) => ({ ...x, days: x.m.renewal ? Math.max(0, diffDays(today, x.m.renewal)) : 0, amount: x.plan ? Number(x.plan.price) : 0 }))
    .sort((a, b) => b.days - a.days);
}
export function dueSoonMembers(ws, today) {
  return activeMembers(ws)
    .map((m) => ({ m, st: memberStatus(ws, m, today), plan: planOf(ws, m) }))
    .filter((x) => x.st === "due_soon" || x.st === "low_credits")
    .map((x) => ({ ...x, days: x.m.renewal ? diffDays(x.m.renewal, today) : null }))
    .sort((a, b) => (a.days ?? 99) - (b.days ?? 99));
}

/** Monthly recurring revenue from active (not frozen) members on recurring plans. */
export function mrr(ws) {
  return round2(activeMembers(ws).reduce((sum, m) => {
    const p = planOf(ws, m);
    return p && PERIODS[p.period] ? sum + Number(p.price) * PERIODS[p.period].perMonth : sum;
  }, 0));
}

export const paymentsIn = (ws, key) => (ws.payments || []).filter((p) => monthKey(p.date) === key);
export const revenueIn = (ws, key) => round2(paymentsIn(ws, key).reduce((s, p) => s + Number(p.amount || 0), 0));

/** Revenue for the last `n` months ending with the month of `today`, oldest first. */
export function revenueTrend(ws, today, n = 6) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const key = monthKey(addMonths(`${monthKey(today)}-01`, -i));
    out.push({ key, label: parse(`${key}-01`).toLocaleDateString("en-US", { month: "short" }), total: revenueIn(ws, key) });
  }
  return out;
}

// ---------- check-ins ----------
export const checkinsOn = (ws, day) => (ws.checkins || []).filter((c) => String(c.at).slice(0, 10) === day);
export function lastVisit(ws, memberId) {
  let last = null;
  for (const c of ws.checkins || []) if (c.memberId === memberId && (!last || c.at > last)) last = c.at;
  return last ? String(last).slice(0, 10) : null;
}
export function visitsSince(ws, memberId, since) {
  return (ws.checkins || []).filter((c) => c.memberId === memberId && String(c.at).slice(0, 10) >= since).length;
}

/** Active members who haven't visited for AT_RISK_DAYS (or never since joining that long ago). */
export function atRisk(ws, today) {
  return activeMembers(ws)
    .map((m) => { const lv = lastVisit(ws, m.id); return { m, last: lv, days: diffDays(today, lv || m.start || today) }; })
    .filter((x) => x.days >= AT_RISK_DAYS)
    .sort((a, b) => b.days - a.days);
}

/** Find a member by QR/member code, phone, email or name. Returns the best matches. */
export function findMembers(ws, q, n = 8) {
  const s = String(q || "").trim().toLowerCase();
  if (!s) return [];
  const digits = s.replace(/\D/g, "");
  const exact = (ws.members || []).find((m) => String(m.code || "").toLowerCase() === s);
  if (exact) return [exact];
  return (ws.members || [])
    .map((m) => {
      const name = fullName(m).toLowerCase();
      let score = 0;
      if (name.startsWith(s) || String(m.last || "").toLowerCase().startsWith(s)) score = 3;
      else if (name.includes(s)) score = 2;
      else if (digits.length >= 4 && String(m.phone || "").replace(/\D/g, "").endsWith(digits)) score = 3;
      else if (String(m.email || "").toLowerCase().includes(s)) score = 1;
      else if (String(m.code || "").toLowerCase().includes(s)) score = 1;
      return { m, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || fullName(a.m).localeCompare(fullName(b.m)))
    .slice(0, n)
    .map((x) => x.m);
}

/**
 * Can this member check in? Returns { ok, level: "ok" | "warn" | "block", reasons[] }.
 * Blocks cancelled/frozen members and packs with no credits; warns on overdue dues,
 * missing waiver, low credits and a repeat check-in the same day.
 */
export function checkinVerdict(ws, m, today, { graceDays = 0 } = {}) {
  const st = memberStatus(ws, m, today);
  const reasons = [];
  let level = "ok";
  const bump = (l) => { if (l === "block" || (l === "warn" && level === "ok")) level = l; };
  if (st === "cancelled") { reasons.push("Membership is cancelled."); bump("block"); }
  if (st === "frozen") { reasons.push(`Membership is frozen${m.freezeUntil ? ` until ${fmtDate(m.freezeUntil)}` : ""}.`); bump("block"); }
  if (st === "no_plan") { reasons.push("No membership plan."); bump("block"); }
  if (st === "no_credits") { reasons.push("No class credits left."); bump("block"); }
  if (st === "overdue") {
    const late = m.renewal ? diffDays(today, m.renewal) : 999;
    reasons.push(m.renewal ? `Payment overdue by ${late} day${late === 1 ? "" : "s"}.` : "No payment on file.");
    bump(late > graceDays ? "block" : "warn");
  }
  if (st === "low_credits") { reasons.push(`Only ${m.credits} class credit${m.credits === 1 ? "" : "s"} left.`); bump("warn"); }
  if (!m.waiver) { reasons.push("Liability waiver not signed."); bump("warn"); }
  if (checkinsOn(ws, today).some((c) => c.memberId === m.id)) { reasons.push("Already checked in today."); bump("warn"); }
  return { ok: level !== "block", level, reasons, status: st };
}

/** Apply a check-in to a workspace (mutates). Class packs use one credit. */
export function applyCheckin(ws, m, at, extra = {}) {
  ws.checkins ||= [];
  const c = { id: uid("c"), memberId: m.id, at, ...extra };
  ws.checkins.push(c);
  const plan = planOf(ws, m);
  if (plan?.period === "pack") m.credits = Math.max(0, Number(m.credits || 0) - 1);
  return c;
}

/**
 * Record a payment (mutates). Recurring plans move the renewal date forward one period
 * from the later of today and the current renewal date (so early payers don't lose days and
 * late payers restart from today). Class packs add the plan's credits.
 */
export function applyPayment(ws, m, { amount, date, method = "card", note = "" }, today) {
  ws.payments ||= [];
  const plan = planOf(ws, m);
  const pay = { id: uid("p"), memberId: m.id, planId: plan?.id || null, amount: round2(Number(amount)), date: date || today, method, note };
  if (plan) {
    if (plan.period === "pack") m.credits = Number(m.credits || 0) + Number(plan.credits || 0);
    else {
      const base = m.renewal && m.renewal > today ? m.renewal : today;
      m.renewal = nextRenewal(base, plan.period);
      pay.covers = `${base} → ${m.renewal}`;
    }
  }
  ws.payments.push(pay);
  return pay;
}

// ---------- classes ----------
/** All class sessions in the 7 days starting at `from`, with bookings and fill. */
export function sessionsForWeek(ws, from) {
  const out = [];
  for (let i = 0; i < 7; i++) {
    const day = addDays(from, i);
    for (const k of (ws.classes || []).filter((c) => c.day === weekday(day) && c.active !== false)) out.push(session(ws, k, day));
  }
  return out.sort((a, b) => (a.date + a.cls.time).localeCompare(b.date + b.cls.time));
}
export function session(ws, cls, date) {
  const key = `${cls.id}@${date}`;
  const list = (ws.bookings || []).filter((b) => b.session === key && b.status !== "cancelled");
  const booked = list.filter((b) => b.status !== "waitlist");
  return { key, cls, date, booked, waitlist: list.filter((b) => b.status === "waitlist"), cap: Number(cls.capacity || 0), full: cls.capacity ? booked.length >= cls.capacity : false };
}
/** Book a member into a session (mutates). Over capacity → waitlist. Returns the booking or an error string. */
export function book(ws, cls, date, m) {
  ws.bookings ||= [];
  const s = session(ws, cls, date);
  if ([...s.booked, ...s.waitlist].some((b) => b.memberId === m.id)) return "Already booked.";
  const b = { id: uid("b"), session: s.key, memberId: m.id, status: s.full ? "waitlist" : "booked" };
  ws.bookings.push(b);
  return b;
}
/** Cancel a booking (mutates) and promote the first waitlisted member if a seat opened. */
export function cancelBooking(ws, bookingId) {
  const b = (ws.bookings || []).find((x) => x.id === bookingId);
  if (!b) return null;
  const freed = b.status === "booked" || b.status === "attended";
  b.status = "cancelled";
  if (freed) {
    const next = (ws.bookings || []).find((x) => x.session === b.session && x.status === "waitlist");
    if (next) { next.status = "booked"; return next; }
  }
  return null;
}
/** Average fill % of sessions in a week (only classes with a capacity). */
export function fillRate(ws, from) {
  const s = sessionsForWeek(ws, from).filter((x) => x.cap > 0);
  if (!s.length) return 0;
  return Math.round((s.reduce((t, x) => t + Math.min(1, x.booked.length / x.cap), 0) / s.length) * 100);
}

// ---------- members over time ----------
export const joinedIn = (ws, key) => (ws.members || []).filter((m) => monthKey(m.start || "") === key);
export const cancelledIn = (ws, key) => (ws.members || []).filter((m) => m.status === "cancelled" && monthKey(m.cancelledOn || "") === key);
/** Retention for a month: share of members active at the start who didn't cancel during it. */
export function retention(ws, key) {
  const start = `${key}-01`;
  const atStart = (ws.members || []).filter((m) => (m.start || "") < start && !(m.status === "cancelled" && (m.cancelledOn || "") < start));
  if (!atStart.length) return 100;
  const lost = atStart.filter((m) => m.status === "cancelled" && monthKey(m.cancelledOn || "") === key).length;
  return Math.round(((atStart.length - lost) / atStart.length) * 100);
}
export function birthdaysSoon(ws, today, days = 7) {
  return activeMembers(ws).filter((m) => {
    if (!m.birthday) return false;
    for (let i = 0; i <= days; i++) if (addDays(today, i).slice(5) === m.birthday.slice(5)) return true;
    return false;
  });
}
export function planMix(ws) {
  return (ws.plans || []).map((p) => ({ plan: p, count: activeMembers(ws).filter((m) => m.planId === p.id).length })).filter((x) => x.count > 0).sort((a, b) => b.count - a.count);
}

// ---------- reminders ----------
/** Friendly payment reminder text for email, SMS or WhatsApp. */
export function reminderText(ws, m, today) {
  const g = ws.gym || {};
  const plan = planOf(ws, m);
  const st = memberStatus(ws, m, today);
  const amt = plan ? money(plan.price, g.currency) : "";
  let line;
  if (st === "overdue") line = `your ${plan?.name || "membership"} payment of ${amt} was due on ${fmtDate(m.renewal, { month: "long", day: "numeric" })}`;
  else if (st === "due_soon") line = `your ${plan?.name || "membership"} renews on ${fmtDate(m.renewal, { month: "long", day: "numeric" })} (${amt})`;
  else if (st === "no_credits" || st === "low_credits") line = `you have ${m.credits || 0} class credit${m.credits === 1 ? "" : "s"} left. A new ${plan?.name || "pack"} is ${amt}`;
  else line = `your membership is all paid up. Thank you`;
  const pay = g.payLink ? ` You can pay here: ${g.payLink}` : g.phone ? ` Reply or call us at ${g.phone} to pay.` : "";
  return `Hi ${m.first || "there"}, this is ${g.name || "your gym"}. Just a friendly reminder that ${line}.${pay} See you soon! 💪`;
}
export function reminderLinks(ws, m, today) {
  const text = reminderText(ws, m, today);
  const g = ws.gym || {};
  const phone = String(m.phone || "").replace(/[^\d+]/g, "");
  const wa = phone.replace(/^\+/, "");
  return {
    text,
    email: m.email ? `mailto:${m.email}?subject=${encodeURIComponent(`${g.name || "Gym"} membership reminder`)}&body=${encodeURIComponent(text)}` : null,
    sms: phone ? `sms:${phone}?&body=${encodeURIComponent(text)}` : null,
    whatsapp: wa ? `https://wa.me/${wa.length === 10 ? "1" + wa : wa}?text=${encodeURIComponent(text)}` : null,
  };
}

// ---------- misc ----------
let n = 0;
export function uid(prefix = "x") { n = (n + 1) % 1e6; return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}${n}`; }
/** Next free member code like GN-1049. */
export function nextCode(ws) {
  const max = (ws.members || []).reduce((mx, m) => Math.max(mx, Number(String(m.code || "").replace(/\D/g, "")) || 0), 1000);
  return `GN-${max + 1}`;
}

export function csv(rows) {
  const esc = (v) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return rows.map((r) => r.map(esc).join(",")).join("\n");
}

/** Headline numbers used by the dashboard, the assistant, the report and the API summary. */
export function summary(ws, today) {
  const key = monthKey(today);
  const od = overdueMembers(ws, today);
  return {
    gym: ws.gym?.name || "",
    activeMembers: activeMembers(ws).length,
    frozen: (ws.members || []).filter((m) => m.status === "frozen").length,
    checkinsToday: checkinsOn(ws, today).length,
    overdue: od.length,
    overdueAmount: round2(od.reduce((s, x) => s + x.amount, 0)),
    dueSoon: dueSoonMembers(ws, today).length,
    mrr: mrr(ws),
    revenueThisMonth: revenueIn(ws, key),
    newThisMonth: joinedIn(ws, key).length,
    cancelledThisMonth: cancelledIn(ws, key).length,
    retention: retention(ws, key),
    atRisk: atRisk(ws, today).length,
    fillRate: fillRate(ws, startOfWeek(today)),
    leadsOpen: (ws.leads || []).filter((l) => l.stage === "new" || l.stage === "trial").length,
  };
}
