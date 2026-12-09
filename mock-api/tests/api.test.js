import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createServer } from "../server.js";
import { makeDemo } from "../../web/src/lib/demo.js";
import { overdueMembers } from "../../web/src/lib/gym.js";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gymnest-api-"));
const NOW = new Date(2026, 11, 9, 7, 30);
const T = "2026-12-09";
let srv, base;
before(async () => { srv = createServer({ apiKey: "k", dataDir: dir, now: () => NOW }); await new Promise((r) => srv.listen(0, r)); base = `http://localhost:${srv.address().port}`; });
after(() => { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const call = (p, opts = {}) => fetch(base + p, { ...opts, headers: { "content-type": "application/json", "x-api-key": "k", ...(opts.headers || {}) } });

test("health is open, everything else needs the key", async () => {
  assert.equal((await fetch(`${base}/api/health`)).status, 200);
  assert.equal((await fetch(`${base}/api/workspace`)).status, 401);
  assert.equal((await call("/api/workspace", { headers: { "x-api-key": "nope" } })).status, 401);
  assert.equal((await fetch(`${base}/api/workspace`, { method: "OPTIONS" })).status, 204);
});

test("empty server", async () => {
  assert.equal((await call("/api/workspace")).status, 404);
  assert.equal((await call("/api/summary")).status, 404);
});

test("rejects invalid data", async () => {
  assert.equal((await call("/api/workspace", { method: "PUT", body: "{\"x\":1}" })).status, 400);
  assert.equal((await call("/api/workspace", { method: "PUT", body: "nope" })).status, 400);
  assert.equal((await call("/api/checkins", { method: "POST", body: "{}" })).status, 400);
});

test("save, load, summary and check-in", async () => {
  const ws = makeDemo(T);
  const r = await call("/api/workspace", { method: "PUT", body: JSON.stringify(ws) });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).members, ws.members.length);
  const back = await (await call("/api/workspace")).json();
  assert.equal(back.gym.name, "Iron Peak Fitness");
  const s = await (await call("/api/summary")).json();
  assert.equal(s.activeMembers, 48);
  assert.ok(s.mrr > 0);

  const before = s.checkinsToday;
  const okMember = ws.members.find((m) => m.code === "GN-1002");
  const c1 = await call("/api/checkins", { method: "POST", body: JSON.stringify({ code: okMember.code.toLowerCase() }) });
  assert.equal(c1.status, 200);
  assert.equal((await c1.json()).member, "Liam Martinez");
  assert.equal((await (await call("/api/summary")).json()).checkinsToday, before + 1);

  const late = overdueMembers(ws, T).find((x) => x.days > 3 && x.st === "overdue").m;
  const c2 = await call("/api/checkins", { method: "POST", body: JSON.stringify({ code: late.code }) });
  assert.equal(c2.status, 403);
  assert.match((await c2.json()).reasons[0], /overdue/);

  const frozen = ws.members.find((m) => m.status === "frozen");
  assert.equal((await call("/api/checkins", { method: "POST", body: JSON.stringify({ code: frozen.code }) })).status, 403);
  assert.equal((await call("/api/checkins", { method: "POST", body: JSON.stringify({ code: "GN-0000" }) })).status, 404);
  assert.equal((await call("/api/nothing")).status, 404);
});
