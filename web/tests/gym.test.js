import { test } from "node:test";
import assert from "node:assert/strict";
import * as g from "../src/lib/gym.js";
import { makeDemo, emptyWorkspace } from "../src/lib/demo.js";

const T = "2026-12-09";
const ws0 = () => makeDemo(T);
const base = () => ({ gym: { currency: "USD" }, plans: [
  { id: "mo", name: "Monthly", price: 50, period: "month" },
  { id: "yr", name: "Yearly", price: 500, period: "year" },
  { id: "wk", name: "Weekly", price: 15, period: "week" },
  { id: "pk", name: "5 pack", price: 60, period: "pack", credits: 5 },
], members: [], payments: [], checkins: [], bookings: [], classes: [], leads: [] });

test("date helpers clamp month ends and count days", () => {
  assert.equal(g.addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(g.addMonths("2028-01-31", 1), "2028-02-29");
  assert.equal(g.addMonths("2026-11-15", 3), "2027-02-15");
  assert.equal(g.addDays("2026-12-30", 3), "2027-01-02");
  assert.equal(g.diffDays("2026-12-09", "2026-11-30"), 9);
  assert.equal(g.startOfWeek("2026-12-09"), "2026-12-07"); // Wednesday → Monday
  assert.equal(g.startOfWeek("2026-12-13"), "2026-12-07"); // Sunday → previous Monday
});

test("member status: overdue, due soon, current, frozen, cancelled, packs", () => {
  const ws = base();
  const m = (o) => ({ id: "x", planId: "mo", status: "active", ...o });
  assert.equal(g.memberStatus(ws, m({ renewal: "2026-12-01" }), T), "overdue");
  assert.equal(g.memberStatus(ws, m({ renewal: "2026-12-09" }), T), "due_soon");
  assert.equal(g.memberStatus(ws, m({ renewal: "2026-12-16" }), T), "due_soon");
  assert.equal(g.memberStatus(ws, m({ renewal: "2026-12-17" }), T), "current");
  assert.equal(g.memberStatus(ws, m({ renewal: null }), T), "overdue");
  assert.equal(g.memberStatus(ws, m({ status: "frozen", renewal: "2026-01-01" }), T), "frozen");
  assert.equal(g.memberStatus(ws, m({ status: "cancelled" }), T), "cancelled");
  assert.equal(g.memberStatus(ws, m({ planId: "pk", credits: 0 }), T), "no_credits");
  assert.equal(g.memberStatus(ws, m({ planId: "pk", credits: 2 }), T), "low_credits");
  assert.equal(g.memberStatus(ws, m({ planId: "pk", credits: 3 }), T), "current");
  assert.equal(g.memberStatus(ws, m({ planId: "gone" }), T), "no_plan");
});

test("payments move renewal forward from the later of today and the old renewal", () => {
  const ws = base();
  const early = { id: "a", planId: "mo", status: "active", renewal: "2026-12-20" };
  const late = { id: "b", planId: "mo", status: "active", renewal: "2026-11-01" };
  const yearly = { id: "c", planId: "yr", status: "active", renewal: "2026-12-09" };
  const weekly = { id: "d", planId: "wk", status: "active", renewal: "2026-12-10" };
  const pack = { id: "e", planId: "pk", status: "active", credits: 1 };
  ws.members.push(early, late, yearly, weekly, pack);
  g.applyPayment(ws, early, { amount: 50 }, T);
  g.applyPayment(ws, late, { amount: 50 }, T);
  g.applyPayment(ws, yearly, { amount: 500 }, T);
  g.applyPayment(ws, weekly, { amount: 15 }, T);
  g.applyPayment(ws, pack, { amount: 60 }, T);
  assert.equal(early.renewal, "2027-01-20");
  assert.equal(late.renewal, "2027-01-09");
  assert.equal(yearly.renewal, "2027-12-09");
  assert.equal(weekly.renewal, "2026-12-17");
  assert.equal(pack.credits, 6);
  assert.equal(ws.payments.length, 5);
  assert.equal(ws.payments[0].date, T);
  assert.equal(g.revenueIn(ws, "2026-12"), 675);
});

test("MRR normalises every billing period to a month and skips frozen members", () => {
  const ws = base();
  ws.members.push({ id: "1", planId: "mo", status: "active" }, { id: "2", planId: "yr", status: "active" }, { id: "3", planId: "wk", status: "active" }, { id: "4", planId: "mo", status: "frozen" }, { id: "5", planId: "pk", status: "active" });
  assert.equal(g.mrr(ws), Math.round((50 + 500 / 12 + 15 * 52 / 12) * 100) / 100);
});

test("check-in rules block frozen, cancelled and empty packs, warn otherwise, and use credits", () => {
  const ws = base();
  const ok = { id: "1", planId: "mo", status: "active", renewal: "2027-01-01", waiver: "2026-01-01" };
  const nowaiver = { ...ok, id: "2", waiver: "" };
  const late2 = { ...ok, id: "3", renewal: "2026-12-07" };
  const late10 = { ...ok, id: "4", renewal: "2026-11-29" };
  const frozen = { ...ok, id: "5", status: "frozen" };
  const pack = { id: "6", planId: "pk", status: "active", credits: 1, waiver: "x" };
  ws.members.push(ok, nowaiver, late2, late10, frozen, pack);
  assert.equal(g.checkinVerdict(ws, ok, T).level, "ok");
  assert.equal(g.checkinVerdict(ws, nowaiver, T).level, "warn");
  assert.equal(g.checkinVerdict(ws, late2, T, { graceDays: 3 }).level, "warn");
  assert.equal(g.checkinVerdict(ws, late10, T, { graceDays: 3 }).level, "block");
  assert.equal(g.checkinVerdict(ws, frozen, T).ok, false);
  assert.equal(g.checkinVerdict(ws, pack, T).level, "warn"); // low credits
  g.applyCheckin(ws, pack, `${T}T07:00:00`);
  assert.equal(pack.credits, 0);
  assert.equal(g.checkinVerdict(ws, pack, T).level, "block");
  g.applyCheckin(ws, ok, `${T}T08:00:00`);
  assert.ok(g.checkinVerdict(ws, ok, T).reasons.some((r) => r.startsWith("Already")));
  assert.equal(g.checkinsOn(ws, T).length, 2);
});

test("booking fills a class, waitlists overflow and promotes on cancel", () => {
  const ws = base();
  const cls = { id: "k", name: "Spin", day: 3, time: "18:00", capacity: 2 };
  ws.classes.push(cls);
  const ms = ["a", "b", "c", "d"].map((id) => ({ id, planId: "mo", status: "active" }));
  ws.members.push(...ms);
  const b1 = g.book(ws, cls, T, ms[0]); g.book(ws, cls, T, ms[1]);
  const b3 = g.book(ws, cls, T, ms[2]); const b4 = g.book(ws, cls, T, ms[3]);
  assert.equal(b3.status, "waitlist"); assert.equal(b4.status, "waitlist");
  assert.equal(g.book(ws, cls, T, ms[0]), "Already booked.");
  let s = g.session(ws, cls, T);
  assert.equal(s.booked.length, 2); assert.equal(s.waitlist.length, 2); assert.ok(s.full);
  const promoted = g.cancelBooking(ws, b1.id);
  assert.equal(promoted.memberId, "c");
  s = g.session(ws, cls, T);
  assert.equal(s.booked.length, 2); assert.equal(s.waitlist.length, 1);
  assert.equal(g.sessionsForWeek(ws, "2026-12-07").length, 1);
  assert.equal(g.fillRate(ws, "2026-12-07"), 100);
});

test("member search by code, name, phone digits and email", () => {
  const ws = ws0();
  assert.equal(g.findMembers(ws, "GN-1001")[0].code, "GN-1001");
  assert.equal(g.findMembers(ws, "gn-1001").length, 1);
  assert.equal(g.fullName(g.findMembers(ws, "olivia")[0]), "Olivia Johnson");
  assert.equal(g.findMembers(ws, "0100")[0].code, "GN-1001");
  assert.ok(g.findMembers(ws, "liam.martinez@").length >= 1);
  assert.deepEqual(g.findMembers(ws, ""), []);
  assert.equal(g.nextCode(ws), `GN-${1000 + ws.members.length + 1}`);
});

test("reminders carry the amount, date and payment link", () => {
  const ws = ws0();
  ws.gym.payLink = "https://pay.example/x";
  const { m } = g.overdueMembers(ws, T)[0];
  const l = g.reminderLinks(ws, m, T);
  assert.match(l.text, /was due on/);
  assert.match(l.text, /\$\d+/);
  assert.match(l.text, /pay\.example/);
  assert.ok(l.whatsapp.startsWith("https://wa.me/1512555"));
  assert.ok(l.sms.startsWith("sms:"));
  assert.ok(l.email.startsWith("mailto:"));
});

test("demo gym is consistent", () => {
  const ws = ws0();
  const s = g.summary(ws, T);
  assert.ok(s.activeMembers >= 40);
  assert.ok(s.overdue >= 5 && s.dueSoon >= 3 && s.atRisk >= 3);
  assert.ok(s.checkinsToday >= 5);
  assert.ok(s.mrr > 1500);
  for (const m of ws.members) {
    assert.ok(/^GN-\d{4}$/.test(m.code));
    assert.ok(g.planOf(ws, m), `${m.code} has a plan`);
  }
  assert.equal(new Set(ws.members.map((m) => m.code)).size, ws.members.length);
  // Every attended past booking has a check-in the same day.
  for (const b of ws.bookings.filter((b) => b.status === "attended")) {
    const day = b.session.split("@")[1];
    assert.ok(ws.checkins.some((c) => c.memberId === b.memberId && c.at.startsWith(day)), `check-in for ${b.memberId} ${day}`);
  }
  // At-risk members really haven't visited.
  for (const { m, days } of g.atRisk(ws, T)) assert.ok(days >= 14, m.code);
  // Check-in times are valid.
  for (const c of ws.checkins) assert.ok(!isNaN(new Date(c.at)), c.at);
  assert.equal(g.revenueTrend(ws, T).length, 6);
  // Same seed, same data.
  assert.deepEqual(makeDemo(T).members.map((m) => m.renewal), ws.members.map((m) => m.renewal));
});

test("empty workspace starts clean", () => {
  const ws = emptyWorkspace("Test Gym");
  const s = g.summary(ws, T);
  assert.equal(s.activeMembers, 0); assert.equal(s.mrr, 0); assert.equal(s.retention, 100);
  assert.ok(ws.plans.length >= 3);
});

test("retention, joins and cancellations per month", () => {
  const ws = base();
  ws.members.push(
    { id: "1", planId: "mo", status: "active", start: "2026-10-01" },
    { id: "2", planId: "mo", status: "cancelled", start: "2026-10-01", cancelledOn: "2026-12-03" },
    { id: "3", planId: "mo", status: "active", start: "2026-12-02" },
  );
  assert.equal(g.joinedIn(ws, "2026-12").length, 1);
  assert.equal(g.cancelledIn(ws, "2026-12").length, 1);
  assert.equal(g.retention(ws, "2026-12"), 50);
});

test("CSV escapes commas, quotes and new lines", () => {
  assert.equal(g.csv([["a", "b,c", 'say "hi"', "x\ny", null]]), 'a,"b,c","say ""hi""","x\ny",');
});
