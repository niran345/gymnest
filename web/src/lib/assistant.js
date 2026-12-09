// "Ask GymNest" assistant.
// 1) Offline mode (default): answers from a built-in knowledge base plus the live gym data.
//    Nothing leaves the device.
// 2) Optional AI mode: with the gym's own Anthropic or OpenAI key, questions go to that
//    provider with a short SUMMARY of totals and plan names. Member names, phone numbers
//    and emails are never sent.
import {
  summary, overdueMembers, dueSoonMembers, atRisk, birthdaysSoon, sessionsForWeek, checkinsOn, planMix, findMembers,
  memberStatus, planOf, fullName, money, fmtDate, lastVisit, visitsSince, addDays, STATUS_LABEL, PERIODS, revenueTrend, activeMembers,
} from "./gym.js";

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9\- ]+/g, " ").replace(/\s+/g, " ").trim();
const list = (items, n = 6) => items.slice(0, n).map((x) => `• ${x}`).join("\n") + (items.length > n ? `\n…and ${items.length - n} more.` : "");
const cur = (ws) => ws.gym?.currency || "USD";
const short = (d) => fmtDate(d, { month: "short", day: "numeric" });

function memberCard(ws, m, today) {
  const p = planOf(ws, m), st = memberStatus(ws, m, today), lv = lastVisit(ws, m.id);
  return `**${fullName(m)}** (${m.code})\nPlan: ${p ? `${p.name}, ${money(p.price, cur(ws))}` : "none"} · Status: **${STATUS_LABEL[st]}**\n${p?.period === "pack" ? `Credits left: ${m.credits || 0}` : `Renews: ${m.renewal ? fmtDate(m.renewal) : "not set"}`}\nVisits in the last 30 days: ${visitsSince(ws, m.id, addDays(today, -30))} · Last visit: ${lv ? fmtDate(lv) : "never"}${m.waiver ? "" : "\n⚠️ Waiver not signed"}${m.notes ? `\nNote: ${m.notes}` : ""}`;
}

const KB = [
  { id: "hello", keys: ["hello", "hi", "hey", "help", "what can you do", "start"], a: (ws, t) => { const s = summary(ws, t); return `Hi! I'm **Ask GymNest** 👋 I can tell you about your members, payments, classes and the app.\n\nRight now: **${s.activeMembers}** active members, **${s.checkinsToday}** check-ins today, **${s.overdue}** overdue.\n\nTry: "What should I do today?", "Who is overdue?", "Revenue this month", "Who hasn't been in lately?" or a member's name.`; } },
  { id: "today", keys: ["today", "todo", "to do", "priorities", "what should", "focus", "first"], a: (ws, t) => {
    const s = summary(ws, t), out = [];
    const od = overdueMembers(ws, t), soon = dueSoonMembers(ws, t), risk = atRisk(ws, t), trials = (ws.leads || []).filter((l) => l.stage === "trial" && l.trialDate === t), newLeads = (ws.leads || []).filter((l) => l.stage === "new"), b = birthdaysSoon(ws, t, 0);
    const full = sessionsForWeek(ws, t).filter((x) => x.date === t && x.full);
    const nowaiver = activeMembers(ws).filter((m) => !m.waiver);
    if (od.length) out.push(`💳 Chase **${od.length} overdue** payment${od.length === 1 ? "" : "s"} (${money(s.overdueAmount, cur(ws))}). Payments → tap 🟢 or 💬 to send reminders.`);
    if (trials.length) out.push(`🎟 **${trials.length} trial${trials.length === 1 ? "" : "s"} today**: ${trials.map((l) => l.name).join(", ")}. Make them feel welcome and offer to sign them up.`);
    if (newLeads.length) out.push(`🎯 Call back **${newLeads.length} new lead${newLeads.length === 1 ? "" : "s"}** and book their trial.`);
    if (risk.length) out.push(`⚠️ Message **${risk.length} member${risk.length === 1 ? "" : "s"}** who haven't visited in 2+ weeks.`);
    if (soon.length) out.push(`🟡 ${soon.length} renewal${soon.length === 1 ? "" : "s"} or class pack${soon.length === 1 ? "" : "s"} due this week.`);
    if (full.length) out.push(`📅 ${full.map((x) => `${x.cls.name} ${x.cls.time}`).join(", ")} ${full.length === 1 ? "is" : "are"} full. Consider an extra session.`);
    if (nowaiver.length) out.push(`✍️ ${nowaiver.length} member${nowaiver.length === 1 ? " has" : "s have"} no signed waiver.`);
    if (b.length) out.push(`🎂 Wish ${b.map((m) => m.first).join(", ")} a happy birthday!`);
    return out.length ? `Here's today's list:\n\n${out.join("\n")}` : "All clear today. Everyone's paid up, no trials or leads waiting. 🎉";
  } },
  { id: "overdue", keys: ["overdue", "owe", "owes", "owing", "late", "unpaid", "debt", "behind", "chase"], a: (ws, t) => { const od = overdueMembers(ws, t); return od.length ? `**${od.length} member${od.length === 1 ? " is" : "s are"} overdue**, ${money(od.reduce((s, x) => s + x.amount, 0), cur(ws))} in total:\n\n${list(od.map((x) => `${fullName(x.m)}: ${x.st === "no_credits" ? "no credits left" : `${x.days} days late`} (${money(x.amount, cur(ws))})`), 8)}\n\nOpen **Payments** to send reminders or take a payment.` : "Nobody is overdue. 🎉"; } },
  { id: "due", keys: ["due", "renew", "renewal", "renewals", "upcoming", "expiring", "this week"], a: (ws, t) => { const d = dueSoonMembers(ws, t); return d.length ? `**${d.length}** due in the next 7 days:\n\n${list(d.map((x) => `${fullName(x.m)}: ${x.st === "low_credits" ? `${x.m.credits} credits left` : `renews ${short(x.m.renewal)}`}`), 8)}` : "No renewals due in the next 7 days."; } },
  { id: "revenue", keys: ["revenue", "money", "income", "sales", "collected", "earn", "earned", "mrr", "recurring", "takings"], a: (ws, t) => { const s = summary(ws, t), tr = revenueTrend(ws, t, 3); return `💵 **${money(s.revenueThisMonth, cur(ws))}** collected so far this month.\nMonthly recurring revenue (MRR): **${money(s.mrr, cur(ws))}** from ${s.activeMembers} active members.\n\nLast months: ${tr.slice(0, -1).map((x) => `${x.label} ${money(x.total, cur(ws))}`).join(" · ")}.\n\nSee **Reports** for revenue by plan and payment method.`; } },
  { id: "members", keys: ["members", "how many", "count", "active", "headcount", "frozen"], a: (ws, t) => { const s = summary(ws, t); return `👥 **${s.activeMembers}** active members, ${s.frozen} frozen. ${s.newThisMonth} joined and ${s.cancelledThisMonth} cancelled this month (retention ${s.retention}%).\n\nBy plan:\n${list(planMix(ws).map((x) => `${x.plan.name}: ${x.count}`), 8)}`; } },
  { id: "checkins", keys: ["check-ins", "checkins", "checked", "visits", "attendance", "busy", "busiest", "traffic", "in today"], a: (ws, t) => { const c = checkinsOn(ws, t); const byHour = {}; for (const x of ws.checkins || []) { if (x.at >= addDays(t, -30)) { const h = Number(x.at.slice(11, 13)); byHour[h] = (byHour[h] || 0) + 1; } } const top = Object.entries(byHour).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([h]) => { h = Number(h); return h === 12 ? "12 pm" : h > 12 ? `${h - 12} pm` : `${h} am`; }); return `🚪 **${c.length}** check-ins today.\nBusiest hours over the last 30 days: ${top.join(", ") || "not enough data yet"}.`; } },
  { id: "risk", keys: ["risk", "at risk", "churn", "leaving", "quit", "missing", "haven t", "hasn t", "lately", "inactive", "miss"], a: (ws, t) => { const r = atRisk(ws, t); return r.length ? `⚠️ **${r.length}** active member${r.length === 1 ? " hasn't" : "s haven't"} visited in 14+ days:\n\n${list(r.map((x) => `${fullName(x.m)}: ${x.days} days${x.last ? ` (last ${short(x.last)})` : ""}`), 8)}\n\nA short "we miss you, want to book a class?" message from their profile works well.` : "Everyone has visited in the last 2 weeks. 💪"; } },
  { id: "classes", keys: ["class", "classes", "schedule", "timetable", "session", "sessions", "full", "waitlist", "booking", "bookings", "book"], a: (ws, t) => { const s = sessionsForWeek(ws, t).filter((x) => x.date === t); return s.length ? `📅 Today's classes:\n\n${list(s.map((x) => `${x.cls.time} ${x.cls.name} with ${x.cls.coach}: ${x.booked.length}/${x.cap || "∞"}${x.waitlist.length ? `, ${x.waitlist.length} waitlisted` : ""}`), 10)}\n\nOpen **Classes** to book members, take attendance or edit the weekly schedule. Full classes put new bookings on a waitlist that moves up automatically.` : "No classes today. Open **Classes** to see the week or add a class."; } },
  { id: "leads", keys: ["lead", "leads", "trial", "trials", "prospect", "prospects", "enquiry", "enquiries", "inquiries", "sign up", "signups"], a: (ws, t) => { const L = ws.leads || []; const open = L.filter((l) => l.stage === "new" || l.stage === "trial"); return `🎯 ${open.length} open lead${open.length === 1 ? "" : "s"}: ${L.filter((l) => l.stage === "new").length} new, ${L.filter((l) => l.stage === "trial").length} with a trial booked.\n${open.length ? list(open.map((l) => `${l.name} (${l.source})${l.trialDate ? `, trial ${short(l.trialDate)}` : ""}`)) : ""}\n\nIn **Leads**, tap **Sign up** to turn a lead into a member in one step.`; } },
  { id: "birthday", keys: ["birthday", "birthdays", "bday"], a: (ws, t) => { const b = birthdaysSoon(ws, t, 7); return b.length ? `🎂 Birthdays in the next 7 days:\n${list(b.map((m) => `${fullName(m)}: ${fmtDate(`2000-${m.birthday.slice(5)}`, { month: "long", day: "numeric" })}`))}` : "No birthdays in the next week."; } },
  { id: "plans", keys: ["plan", "plans", "price", "prices", "pricing", "membership types", "packages", "pack", "packs"], a: (ws) => `🏷 Your plans:\n\n${list((ws.plans || []).map((p) => `${p.name}: ${money(p.price, cur(ws))} ${p.period === "pack" ? `for ${p.credits} class${p.credits === 1 ? "" : "es"}` : PERIODS[p.period]?.label.toLowerCase()}${p.active === false ? " (not offered)" : ""}`), 12)}\n\nEdit them under **Payments → Plans & pricing**. A price change applies from each member's next payment.` },
  { id: "waiver", keys: ["waiver", "waivers", "liability", "consent"], a: (ws) => { const n = activeMembers(ws).filter((m) => !m.waiver); return `✍️ ${n.length ? `**${n.length}** active member${n.length === 1 ? " has" : "s have"} no signed waiver${n.length <= 6 ? `: ${n.map(fullName).join(", ")}` : ""}.` : "Every active member has a signed waiver."}\n\nGymNest records the date a waiver was signed. Keep the signed form itself in your records (paper or your e-sign tool). Check-in shows a warning for anyone without one.`; } },
  { id: "howcheckin", keys: ["how check", "check in", "check someone", "checking", "check-in", "check people", "checkin how", "qr", "scan", "scanner", "kiosk", "card", "barcode", "self check"], a: () => "📲 **Checking members in**\n• **Check-in** tab: type a name, member code (GN-1001) or the last 4 digits of a phone number, or tap **📷 Scan** to read their QR code.\n• GymNest warns about overdue payments, missing waivers and low class credits, and blocks frozen or cancelled memberships (staff can override).\n• **Kiosk mode** turns a tablet into a self check-in screen. Set a staff PIN in Settings so members can't exit it.\n• Each member's QR card is under **Members → 🪪 Card & QR**. Print it or let them photograph it." },
  { id: "howpay", keys: ["record payment", "take payment", "payment", "payments", "pay", "charge", "card payment", "stripe", "square", "cash", "invoice"], a: () => "💳 **Payments**\n• Tap **Record payment** (Payments tab, a member's profile, or the check-in screen) and choose cash, card, ACH, Zelle, Venmo, PayPal or check.\n• Monthly, quarterly and yearly plans move the renewal date forward one period. Class packs add credits.\n• GymNest **records** payments. It doesn't charge cards itself, so you keep your own card reader or processor. Add a Stripe, Square or PayPal payment link in **Settings** and it's included in every reminder." },
  { id: "remind", keys: ["remind", "reminder", "reminders", "whatsapp", "sms", "text", "message", "email members"], a: () => "📨 **Reminders**: in **Payments** (or a member's profile) tap 🟢 WhatsApp, 💬 SMS or ✉️ Email. GymNest opens a ready-to-send friendly message on your phone or computer, with the amount, due date and your payment link. Nothing is sent without you pressing send." },
  { id: "freeze", keys: ["freeze", "pause", "hold", "holiday", "vacation", "unfreeze", "cancel", "cancellation"], a: () => "❄️ Open the member's profile → **Freeze** and pick an end date. Frozen members can't check in and don't count toward MRR. When you **Unfreeze**, their renewal date moves later by the number of days they were frozen, so they don't lose paid time. **Cancel membership** keeps their history for reports and can be undone with **Reactivate**." },
  { id: "install", keys: ["install", "download", "windows", "mac", "android", "iphone", "ipad", "desktop", "app store", "tablet", "phone"], a: () => "⬇ **Install GymNest**\n• Windows: run `GymNest-Setup-1.0.0.exe` (first time: More info → Run anyway)\n• Mac: open the .dmg, drag to Applications (first time: right-click → Open)\n• Linux: double-click the .AppImage or install the .deb\n• Android: open `GymNest.apk` → Install\n• iPhone/iPad: open your web link in Safari → Share → **Add to Home Screen**\n• Any browser: click **⬇ Install app** in the header." },
  { id: "data", keys: ["data", "privacy", "private", "where stored", "stored", "backup", "export", "import", "secure", "security", "gdpr", "lose", "csv"], a: () => "🔒 **Your data**: everything is stored on this device (browser storage) and works offline. Nothing is sent anywhere unless you connect your own server or turn on AI mode, and AI mode only sends totals, never member names or contact details.\n\nUse **Settings → Export backup** regularly. Members, payments and check-ins can also be exported as CSV for Excel or Google Sheets." },
  { id: "sync", keys: ["sync", "server", "share", "team", "multiple devices", "aws", "cloud", "api", "spring", "staff devices"], a: () => "🔄 To share one gym across several devices, run the included **Spring Boot API** (or the Docker setup) on your server or AWS, then enter its URL and API key in **Settings → Server sync**. Every change saves to the server automatically. Prefer not to do it yourself? The **AWS deployment add-on** sets it up for you within 3 business days." },
  { id: "support", keys: ["support", "contact", "bug", "problem", "issue", "refund", "update", "updates"], a: () => "🛟 Lifetime support is included. Reply to your Gumroad receipt email with your question and we'll help. Free updates arrive through Gumroad too." },
];

export function answerOffline(question, ws, today) {
  const q = norm(question);
  if (!q) return KB[0].a(ws, today);
  let best = null, bestScore = 0;
  for (const e of KB) {
    let s = 0;
    for (const k of e.keys) if (k.includes(" ") ? q.includes(k) : q.split(" ").includes(k)) s += k.includes(" ") ? 3 : 2;
    if (s > bestScore) { best = e; bestScore = s; }
  }
  // A member's name or code in the question → their card (unless a stronger topic matched).
  const tokens = q.split(" ").filter((w) => w.length >= 3);
  const named = (ws.members || []).filter((m) => {
    const f = norm(m.first), l = norm(m.last), c = norm(m.code);
    return (f && l && q.includes(`${f} ${l}`)) || (c && q.includes(c)) || (tokens.includes(f) && tokens.includes(l));
  });
  const firstOnly = named.length ? [] : (ws.members || []).filter((m) => tokens.includes(norm(m.first)) || tokens.includes(norm(m.last)));
  if (named.length === 1 && bestScore < 3) return memberCard(ws, named[0], today);
  if (best && bestScore >= 2) return best.a(ws, today);
  if (firstOnly.length === 1) return memberCard(ws, firstOnly[0], today);
  if (firstOnly.length > 1) return `I found ${firstOnly.length} members with that name:\n${list(firstOnly.map((m) => `${fullName(m)} (${m.code})`))}\n\nAsk again with the full name or member code.`;
  const hits = findMembers(ws, question, 2);
  if (hits.length === 1) return memberCard(ws, hits[0], today);
  return "I'm not sure about that one. Try **\"What should I do today?\"**, **\"Who is overdue?\"**, **\"Revenue this month\"**, **\"Today's classes\"**, a member's name, or how to **check in**, **record a payment** or **install**.\n\nFor anything else, reply to your Gumroad receipt for lifetime support.";
}

/** Totals only: no member names, phones or emails go to an AI provider. */
export function contextSummary(ws, today) {
  const s = summary(ws, today);
  const classes = sessionsForWeek(ws, today).filter((x) => x.date === today).map((x) => `${x.cls.time} ${x.cls.name} ${x.booked.length}/${x.cap || "unlimited"}`);
  const plans = planMix(ws).map((x) => `${x.plan.name} (${money(x.plan.price, cur(ws))} ${x.plan.period}) ${x.count}`);
  const tr = revenueTrend(ws, today, 6).map((x) => `${x.label} ${Math.round(x.total)}`);
  return `Gym: ${ws.gym?.name || "unknown"}, ${ws.gym?.city || ""}. Currency ${cur(ws)}. Today ${today}.
Active members ${s.activeMembers}, frozen ${s.frozen}, new this month ${s.newThisMonth}, cancelled this month ${s.cancelledThisMonth}, retention ${s.retention}%.
Check-ins today ${s.checkinsToday}. At-risk (14+ days no visit) ${s.atRisk}. Overdue ${s.overdue} (${Math.round(s.overdueAmount)} owed), due within 7 days ${s.dueSoon}.
MRR ${Math.round(s.mrr)}. Collected this month ${Math.round(s.revenueThisMonth)}. Last 6 months: ${tr.join(", ")}.
Plans (members): ${plans.join("; ") || "none"}. Today's classes: ${classes.join("; ") || "none"}. Class fill this week ${s.fillRate}%. Open leads ${s.leadsOpen}.`;
}

const SYSTEM = `You are "Ask GymNest", the assistant inside GymNest, a membership manager for independent gyms, fitness studios, yoga and martial-arts schools.
Answer briefly and practically in plain English, like a helpful gym business coach. Use the gym summary when relevant.
The app's tabs: Dashboard, Check-in (search, QR scan, kiosk mode), Members (profiles, freeze, cancel, QR cards, reminders), Classes (weekly schedule, bookings, waitlist, attendance), Payments (overdue, record payment, plans & pricing), Leads (enquiries, trials, sign up), Reports (monthly report PDF, CSV), Settings (gym details, staff, backup, AI, server sync).
GymNest records payments but does not process cards. You only see totals, not member names. Don't invent numbers that aren't in the summary.`;

export async function answerAI({ provider, key, model, question, ws, today, history = [] }) {
  const sys = `${SYSTEM}\n\nGym summary:\n${contextSummary(ws, today)}`;
  let past = history.slice(-6).map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.text }));
  while (past.length && past[0].role !== "user") past = past.slice(1);
  const msgs = [...past, { role: "user", content: question }];
  if (provider === "anthropic") {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
      body: JSON.stringify({ model: model || "claude-haiku-5-5", max_tokens: 800, system: sys, messages: msgs }),
    });
    if (!r.ok) throw new Error(`Anthropic API error ${r.status}`);
    const d = await r.json();
    return (d.content || []).map((b) => b.text || "").join("").trim();
  }
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: model || "gpt-4.1-mini", messages: [{ role: "system", content: sys }, ...msgs] }),
  });
  if (!r.ok) throw new Error(`OpenAI API error ${r.status}`);
  const d = await r.json();
  return d.choices?.[0]?.message?.content?.trim() || "";
}
