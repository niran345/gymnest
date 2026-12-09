import { test } from "node:test";
import assert from "node:assert/strict";
import { answerOffline, contextSummary } from "../src/lib/assistant.js";
import { makeDemo } from "../src/lib/demo.js";

const T = "2026-12-09";
const ws = makeDemo(T);
const ask = (q) => answerOffline(q, ws, T);

test("greets and lists what it can do", () => { assert.match(ask("hello"), /Ask GymNest/); assert.match(ask(""), /Ask GymNest/); });
test("today's priorities", () => assert.match(ask("What should I do today?"), /overdue/i));
test("overdue members", () => assert.match(ask("Who is overdue?"), /overdue/));
test("revenue and MRR", () => { const a = ask("revenue this month"); assert.match(a, /MRR/); assert.match(a, /\$/); });
test("at-risk members", () => assert.match(ask("Who hasn't been in lately?"), /14\+ days/));
test("classes today", () => assert.match(ask("today's classes"), /HIIT|Spin|classes/));
test("member lookup by full name and by code", () => {
  assert.match(ask("Olivia Johnson"), /GN-1001/);
  assert.match(ask("tell me about GN-1002"), /Liam Martinez/);
});
test("how-to answers", () => {
  assert.match(ask("How do I check someone in?"), /Kiosk mode/);
  assert.match(ask("how do I record a payment"), /doesn't charge cards/);
  assert.match(ask("install on android"), /apk/);
  assert.match(ask("where is my data stored"), /this device/);
  assert.match(ask("freeze a membership"), /Unfreeze/);
  assert.match(ask("whatsapp reminders"), /WhatsApp/);
});
test("unknown question gives a helpful fallback", () => assert.match(ask("zzqx blorp"), /not sure/));
test("AI summary never contains member names, phones or emails", () => {
  const s = contextSummary(ws, T);
  for (const m of ws.members) {
    assert.ok(!s.includes(`${m.first} ${m.last}`), m.first);
    assert.ok(!s.includes(m.phone));
    assert.ok(!s.includes(m.email));
  }
  assert.match(s, /Active members \d+/);
});
