// Demo gym (fictional): Iron Peak Fitness, Austin, TX. Generated relative to `today`
// with a fixed seed, so it always looks current and the tests are repeatable.
import { addDays, addMonths, weekday, startOfWeek, uid } from "./gym.js";

export const PLANS = [
  { id: "p-basic", name: "Basic Monthly", price: 39, period: "month", desc: "Gym floor access, 5 am – 11 pm" },
  { id: "p-unl", name: "Unlimited Classes", price: 89, period: "month", desc: "Gym floor + every group class" },
  { id: "p-student", name: "Student Monthly", price: 29, period: "month", desc: "Gym floor, valid student ID" },
  { id: "p-quarter", name: "Quarterly Saver", price: 219, period: "quarter", desc: "Unlimited classes, billed every 3 months" },
  { id: "p-annual", name: "Annual All-Access", price: 699, period: "year", desc: "Everything, 2 guest passes a month" },
  { id: "p-pack10", name: "10-Class Pack", price: 150, period: "pack", credits: 10, desc: "Any 10 classes, no expiry" },
  { id: "p-drop", name: "Drop-in Class", price: 20, period: "pack", credits: 1, desc: "One class" },
];

export const STAFF = [
  { id: "s1", name: "Maya Torres", role: "Coach", phone: "(512) 555-0141" },
  { id: "s2", name: "Jordan Lee", role: "Coach", phone: "(512) 555-0142" },
  { id: "s3", name: "Priya Shah", role: "Coach", phone: "(512) 555-0143" },
  { id: "s4", name: "Marcus Bell", role: "Coach", phone: "(512) 555-0144" },
  { id: "s5", name: "Ava Kim", role: "Front desk", phone: "(512) 555-0145" },
];

export const CLASSES = [
  ["k1", "HIIT Burn", 1, "06:00", 45, 16, "Maya Torres", "Studio A", "🔥"],
  ["k2", "HIIT Burn", 3, "06:00", 45, 16, "Maya Torres", "Studio A", "🔥"],
  ["k3", "HIIT Burn", 5, "06:00", 45, 16, "Maya Torres", "Studio A", "🔥"],
  ["k4", "Spin 45", 1, "18:00", 45, 20, "Jordan Lee", "Cycle room", "🚴"],
  ["k5", "Spin 45", 3, "18:00", 45, 20, "Jordan Lee", "Cycle room", "🚴"],
  ["k6", "Yoga Flow", 2, "07:00", 60, 18, "Priya Shah", "Studio B", "🧘"],
  ["k7", "Yoga Flow", 4, "07:00", 60, 18, "Priya Shah", "Studio B", "🧘"],
  ["k8", "Boxing Basics", 2, "18:30", 60, 14, "Marcus Bell", "Studio A", "🥊"],
  ["k9", "Boxing Basics", 4, "18:30", 60, 14, "Marcus Bell", "Studio A", "🥊"],
  ["k10", "Strength Club", 5, "17:30", 60, 12, "Jordan Lee", "Gym floor", "🏋️"],
  ["k11", "Saturday Bootcamp", 6, "09:00", 60, 24, "Maya Torres", "Outdoor turf", "⛺"],
  ["k12", "Pilates Core", 0, "10:00", 50, 12, "Priya Shah", "Studio B", "🤸"],
].map(([id, name, day, time, duration, capacity, coach, room, icon]) => ({ id, name, day, time, duration, capacity, coach, room, icon, active: true }));

const FIRST = ["Olivia", "Liam", "Emma", "Noah", "Ava", "Elijah", "Sophia", "James", "Isabella", "Mateo", "Mia", "Lucas", "Amelia", "Benjamin", "Harper", "Ethan", "Evelyn", "Daniel", "Abigail", "Henry", "Emily", "Jackson", "Ella", "Sebastian", "Camila", "Aiden", "Luna", "Owen", "Sofia", "Samuel", "Avery", "Wyatt", "Scarlett", "Leo", "Chloe", "Gabriel", "Layla", "Julian", "Riley", "Grayson", "Zoey", "Isaac", "Nora", "Ezra", "Lily", "Caleb", "Hannah", "Diego", "Aaliyah", "Ryan", "Nina", "Jayden", "Zara", "Andre"];
const LAST = ["Johnson", "Martinez", "Nguyen", "Smith", "Garcia", "Williams", "Brown", "Davis", "Rodriguez", "Wilson", "Anderson", "Thomas", "Hernandez", "Moore", "Jackson", "Lee", "Patel", "Thompson", "White", "Lopez", "Harris", "Clark", "Lewis", "Robinson", "Walker", "Young", "Allen", "King", "Wright", "Scott", "Green", "Baker", "Adams", "Nelson", "Hill", "Ramirez", "Campbell", "Mitchell", "Roberts", "Carter", "Phillips", "Evans", "Turner", "Torres", "Parker", "Collins", "Edwards", "Stewart", "Flores", "Morris", "Kim", "Reyes", "Cook", "Bailey"];
const GOALS = ["Lose weight", "Build strength", "Train for a marathon", "Stay active", "Rehab after injury", "Boxing fitness", "Flexibility", "Tone up"];
const METHODS = ["card", "card", "card", "card", "ach", "cash", "zelle"];

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function makeDemo(today) {
  const r = rng(20261209);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const plans = structuredClone(PLANS);
  const planById = Object.fromEntries(plans.map((p) => [p.id, p]));
  const members = [], payments = [], checkins = [], bookings = [];

  // Plan mix weighted towards monthly plans.
  const mix = ["p-basic", "p-basic", "p-basic", "p-unl", "p-unl", "p-unl", "p-unl", "p-student", "p-quarter", "p-quarter", "p-annual", "p-annual", "p-pack10", "p-pack10"];
  // Fixed roles for a believable dashboard: overdue, due soon, frozen, cancelled, at-risk.
  const role = (i) => ([3, 11, 19, 27, 38, 45].includes(i) ? "overdue" : [5, 14, 23, 33, 41].includes(i) ? "due" : [8, 30].includes(i) ? "frozen" : [16, 36, 47, 51].includes(i) ? "cancelled" : "ok");

  for (let i = 0; i < FIRST.length; i++) {
    const r0 = role(i);
    const planId = i === 7 || i === 29 ? "p-pack10" : r0 === "overdue" || r0 === "due" ? pick(["p-basic", "p-unl", "p-student"]) : pick(mix);
    const plan = planById[planId];
    const months = { month: 1, quarter: 3, year: 12 }[plan.period] || 0;
    // Renewal date first, then a start date a whole number of periods earlier, so the
    // payment history lines up exactly with the renewal date.
    const renewal = r0 === "overdue" ? addDays(today, -int(2, 19)) : r0 === "due" ? addDays(today, int(1, 6)) : i < 4 ? addDays(addMonths(today, 1), -int(1, 8)) : addDays(today, int(9, 26));
    const periods = !months ? 0 : i < 4 ? 1 : months === 12 ? 1 : months === 3 ? int(1, 4) : int(2, 14);
    const start = months ? addMonths(renewal, -months * periods) : addDays(today, -int(25, 300));
    const by = 1965 + int(0, 41);
    let birthday = `${by}-${String(int(1, 12)).padStart(2, "0")}-${String(int(1, 28)).padStart(2, "0")}`;
    if (i === 12 || i === 26) birthday = `${by}${addDays(today, i === 12 ? 2 : 5).slice(4)}`;
    const m = {
      id: `m${i + 1}`, code: `GN-${1001 + i}`, first: FIRST[i], last: LAST[i],
      email: `${FIRST[i].toLowerCase()}.${LAST[i].toLowerCase()}@example.com`,
      phone: `(512) 555-${String(100 + i).padStart(4, "0")}`,
      planId, start, status: "active", birthday,
      waiver: i % 13 === 6 ? "" : start,
      emergency: `${pick(FIRST)} ${LAST[i]} · (512) 555-${String(300 + i).padStart(4, "0")}`,
      goal: pick(GOALS), notes: i === 2 ? "Knee surgery last year, avoid deep jumps." : i === 9 ? "Prefers early-morning classes." : "",
      renewal: months ? renewal : null, credits: 0,
    };

    if (plan.period === "pack") {
      const packs = int(1, 3);
      for (let k = 0; k < packs; k++) payments.push({ id: uid("p"), memberId: m.id, planId, amount: plan.price, date: addDays(start, k * 40), method: pick(METHODS), note: "" });
      m.credits = i === 7 ? 1 : i === 29 ? 0 : int(3, 8);
    } else {
      for (let k = 0; k < periods; k++) {
        const from = addMonths(start, months * k), to = addMonths(start, months * (k + 1));
        if (from > today) break;
        payments.push({ id: uid("p"), memberId: m.id, planId, amount: plan.price, date: from, method: pick(METHODS), note: "", covers: `${from} → ${to}` });
      }
    }
    if (r0 === "frozen") { m.status = "frozen"; m.freezeUntil = addDays(today, int(10, 40)); m.notes = "Travelling for work, frozen."; }
    if (r0 === "cancelled") { m.status = "cancelled"; m.cancelledOn = addDays(today, -int(2, 70)); if (m.cancelledOn < start || i === 16) m.cancelledOn = addDays(today, -2); m.notes = pick(["Moved out of state.", "Cost.", "Switched to home workouts."]); }
    members.push(m);

    // Visits over the last 45 days.
    const atRisk = [10, 21, 34, 44].includes(i);
    const perWeek = r0 === "cancelled" || r0 === "frozen" ? 0 : atRisk ? 0 : int(1, 5);
    for (let d = 45; d >= 0; d--) {
      const day = addDays(today, -d);
      if (day < start || perWeek === 0) continue;
      if (r() < perWeek / 7) {
        const hour = pick([5, 6, 6, 7, 7, 8, 12, 12, 17, 17, 18, 18, 19, 20]);
        if (d === 0 && hour > 11) continue;
        checkins.push({ id: uid("c"), memberId: m.id, at: `${day}T${String(hour).padStart(2, "0")}:${String(int(0, 59)).padStart(2, "0")}:00` });
      }
    }
    if (atRisk) checkins.push({ id: uid("c"), memberId: m.id, at: `${addDays(today, -int(16, 40))}T07:15:00` });
  }
  // A few check-ins this morning so the front desk looks live.
  for (const i of [0, 1, 4, 6, 9, 13, 17, 20]) {
    if (!checkins.some((c) => c.memberId === `m${i + 1}` && c.at.startsWith(today))) checkins.push({ id: uid("c"), memberId: `m${i + 1}`, at: `${today}T0${5 + (i % 4)}:${String((7 + i * 7) % 60).padStart(2, "0")}:00` });
  }
  checkins.sort((a, b) => a.at.localeCompare(b.at));

  // Bookings for this week and next week.
  const RISK = new Set(["m11", "m22", "m35", "m45"]);
  const active = members.filter((m) => m.status === "active" && !RISK.has(m.id));
  const wk = startOfWeek(today);
  for (let d = 0; d < 14; d++) {
    const day = addDays(wk, d);
    for (const k of CLASSES.filter((c) => c.day === weekday(day))) {
      const want = d >= 7 ? int(2, Math.round(k.capacity * 0.6)) : int(Math.round(k.capacity * 0.45), k.capacity + 2);
      const pool = [...active].sort(() => r() - 0.5).slice(0, want);
      pool.forEach((m, j) => {
        let status = j >= k.capacity ? "waitlist" : "booked";
        if (day < today) status = status === "waitlist" ? "cancelled" : r() < 0.88 ? "attended" : "no_show";
        bookings.push({ id: uid("b"), session: `${k.id}@${day}`, memberId: m.id, status });
        // Everyone who attended a class also checked in that day.
        if (status === "attended" && !checkins.some((c) => c.memberId === m.id && c.at.startsWith(day))) {
          const [h, mi] = k.time.split(":").map(Number), t = h * 60 + mi - int(5, 20);
          checkins.push({ id: uid("c"), memberId: m.id, at: `${day}T${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}:00` });
        }
      });
    }
  }

  const leads = [
    { id: "l1", name: "Chris Ortega", phone: "(512) 555-0201", email: "chris.o@example.com", source: "Instagram", stage: "new", interest: "Unlimited Classes", added: addDays(today, -1), trialDate: "", notes: "Asked about boxing." },
    { id: "l2", name: "Dana Whitfield", phone: "(512) 555-0202", email: "dana.w@example.com", source: "Walk-in", stage: "trial", interest: "Basic Monthly", added: addDays(today, -4), trialDate: addDays(today, 1), notes: "" },
    { id: "l3", name: "Kevin Huang", phone: "(512) 555-0203", email: "kevin.h@example.com", source: "Google", stage: "trial", interest: "Annual All-Access", added: addDays(today, -6), trialDate: today, notes: "Wants a tour of the turf." },
    { id: "l4", name: "Rosa Delgado", phone: "(512) 555-0204", email: "rosa.d@example.com", source: "Referral", stage: "new", interest: "Yoga Flow", added: addDays(today, -2), trialDate: "", notes: "Referred by Sophia Nguyen." },
    { id: "l5", name: "Tyler Brooks", phone: "(512) 555-0205", email: "tyler.b@example.com", source: "Facebook", stage: "joined", interest: "Unlimited Classes", added: addDays(today, -18), trialDate: addDays(today, -15), notes: "" },
    { id: "l6", name: "Hailey Morgan", phone: "(512) 555-0206", email: "hailey.m@example.com", source: "Google", stage: "lost", interest: "Student Monthly", added: addDays(today, -25), trialDate: addDays(today, -21), notes: "Chose a gym closer to campus." },
    { id: "l7", name: "Omar Haddad", phone: "(512) 555-0207", email: "omar.h@example.com", source: "Website form", stage: "new", interest: "10-Class Pack", added: today, trialDate: "", notes: "" },
  ];

  checkins.sort((a, b) => a.at.localeCompare(b.at));
  payments.sort((a, b) => a.date.localeCompare(b.date));
  return {
    demo: true,
    version: 1,
    gym: { name: "Iron Peak Fitness", city: "Austin, TX", phone: "(512) 555-0100", email: "hello@ironpeak.example", currency: "USD", taxRate: 0, payLink: "", graceDays: 3, staffPin: "", openHours: "Mon–Fri 5 am – 11 pm · Sat–Sun 7 am – 8 pm" },
    plans, staff: structuredClone(STAFF), classes: structuredClone(CLASSES),
    members, payments, checkins, bookings, leads,
    activity: [{ at: `${today}T08:00:00`, text: "Demo gym loaded" }],
  };
}

export function emptyWorkspace(name = "My Gym") {
  return {
    demo: false, version: 1,
    gym: { name, city: "", phone: "", email: "", currency: "USD", taxRate: 0, payLink: "", graceDays: 3, staffPin: "", openHours: "" },
    plans: structuredClone(PLANS).filter((p) => ["p-basic", "p-unl", "p-annual", "p-pack10", "p-drop"].includes(p.id)),
    staff: [], classes: [], members: [], payments: [], checkins: [], bookings: [], leads: [], activity: [],
  };
}

