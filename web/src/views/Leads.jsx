import React, { useState } from "react";
import { fmtDate, uid, monthKey } from "../lib/gym.js";
import { Modal, Field, Pill } from "../ui.jsx";
import { MemberForm, addMember } from "./Members.jsx";
import { applyPayment } from "../lib/gym.js";

const STAGES = [["new", "🆕 New enquiry"], ["trial", "🎟 Trial booked"], ["joined", "🎉 Joined"], ["lost", "🚫 Lost"]];
const SOURCES = ["Walk-in", "Instagram", "Facebook", "Google", "Website form", "Referral", "TikTok", "Flyer", "Other"];

function LeadForm({ ws, initial, onSave, onClose, onDelete }) {
  const [f, setF] = useState(initial || { name: "", phone: "", email: "", source: "Walk-in", stage: "new", interest: ws.plans?.[0]?.name || "", trialDate: "", notes: "" });
  const S = (k, v) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Modal title={initial ? `🎯 ${initial.name}` : "➕ New lead"} onClose={onClose}>
      <div className="form2">
        <Field label="Name"><input autoFocus value={f.name} onChange={(e) => S("name", e.target.value)} /></Field>
        <Field label="Phone"><input type="tel" value={f.phone} onChange={(e) => S("phone", e.target.value)} /></Field>
        <Field label="Email"><input type="email" value={f.email} onChange={(e) => S("email", e.target.value)} /></Field>
        <Field label="Source"><select value={f.source} onChange={(e) => S("source", e.target.value)}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Stage"><select value={f.stage} onChange={(e) => S("stage", e.target.value)}>{STAGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Trial date"><input type="date" value={f.trialDate} onChange={(e) => S("trialDate", e.target.value)} /></Field>
      </div>
      <Field label="Interested in"><input list="plans-l" value={f.interest} onChange={(e) => S("interest", e.target.value)} /><datalist id="plans-l">{ws.plans.map((p) => <option key={p.id} value={p.name} />)}</datalist></Field>
      <Field label="Notes"><textarea rows={2} value={f.notes} onChange={(e) => S("notes", e.target.value)} /></Field>
      <div className="row between">
        {initial ? <button className="btn danger" onClick={onDelete}>Delete</button> : <span />}
        <div className="row gap"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!f.name.trim()} onClick={() => onSave(f)}>Save</button></div>
      </div>
    </Modal>
  );
}

export default function Leads({ ws, update, today, toast }) {
  const [edit, setEdit] = useState(null);
  const [convert, setConvert] = useState(null);
  const leads = ws.leads || [];
  const key = monthKey(today);
  const thisMonth = leads.filter((l) => monthKey(l.added || "") === key);
  const decided = leads.filter((l) => l.stage === "joined" || l.stage === "lost");
  const conv = decided.length ? Math.round((leads.filter((l) => l.stage === "joined").length / decided.length) * 100) : 0;
  const move = (l, stage) => update((w) => { w.leads.find((x) => x.id === l.id).stage = stage; }, `Lead ${l.name} → ${stage}`);
  const wa = (p) => { const d = String(p || "").replace(/\D/g, ""); return d ? `https://wa.me/${d.length === 10 ? "1" + d : d}` : null; };
  return (
    <div className="grid">
      <section className="card">
        <div className="card-head">
          <h3>🎯 Leads & trials</h3>
          <div className="row gap"><Pill>{thisMonth.length} new this month</Pill><Pill tone="ok">{conv}% convert</Pill><button className="btn primary small" onClick={() => setEdit({})}>➕ New lead</button></div>
        </div>
        <div className="board">
          {STAGES.map(([k, label]) => (
            <div key={k} className="lane">
              <div className="lane-h">{label}<span>{leads.filter((l) => l.stage === k).length}</span></div>
              {leads.filter((l) => l.stage === k).sort((a, b) => (b.added || "").localeCompare(a.added || "")).map((l) => (
                <div key={l.id} className="lead">
                  <button className="linkish" onClick={() => setEdit(l)}>{l.name}</button>
                  <small>{l.source} · {l.interest}</small>
                  {l.trialDate && <small>🎟 Trial {l.trialDate === today ? <b>today</b> : fmtDate(l.trialDate, { weekday: "short", month: "short", day: "numeric" })}</small>}
                  {l.notes && <small className="muted">{l.notes}</small>}
                  <div className="row gap wrap">
                    {l.phone && <a className="btn ghost small" href={`tel:${l.phone}`} title="Call">📞</a>}
                    {wa(l.phone) && <a className="btn ghost small" href={wa(l.phone)} target="_blank" rel="noreferrer" title="WhatsApp">🟢</a>}
                    {k === "new" && <button className="btn small" onClick={() => { const d = prompt("Trial date (YYYY-MM-DD)?", today); if (d) update((w) => { const x = w.leads.find((y) => y.id === l.id); x.stage = "trial"; x.trialDate = d; }, `Trial booked for ${l.name}`); }}>Book trial</button>}
                    {(k === "new" || k === "trial") && <button className="btn small primary" onClick={() => setConvert(l)}>Sign up</button>}
                    {(k === "new" || k === "trial") && <button className="btn ghost small" onClick={() => move(l, "lost")}>Lost</button>}
                    {k === "lost" && <button className="btn ghost small" onClick={() => move(l, "new")}>Reopen</button>}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>
      {edit && <LeadForm ws={ws} initial={edit.id ? edit : null} onClose={() => setEdit(null)}
        onDelete={() => { update((w) => { w.leads = w.leads.filter((x) => x.id !== edit.id); }); setEdit(null); }}
        onSave={(f) => { update((w) => { if (f.id) Object.assign(w.leads.find((x) => x.id === f.id), f); else w.leads.push({ ...f, id: uid("l"), added: today }); }, `${f.id ? "Updated" : "New"} lead ${f.name}`); setEdit(null); }} />}
      {convert && <MemberForm ws={ws} today={today}
        initial={{ first: convert.name.split(" ")[0], last: convert.name.split(" ").slice(1).join(" "), email: convert.email || "", phone: convert.phone || "", planId: (ws.plans.find((p) => p.name === convert.interest) || ws.plans[0])?.id, start: today, birthday: "", emergency: "", goal: "", notes: convert.notes || "", waiver: "", payNow: true }}
        onClose={() => setConvert(null)}
        onSave={(f) => {
          update((w) => {
            const m = addMember(w, f, today);
            const plan = w.plans.find((p) => p.id === f.planId);
            if (f.payNow && plan) applyPayment(w, m, { amount: plan.price, date: today, method: "card", note: "First payment" }, today);
            const l = w.leads.find((x) => x.id === convert.id); l.stage = "joined"; l.memberId = m.id;
          }, `${convert.name} joined`);
          toast(`🎉 ${convert.name} is now a member`);
          setConvert(null);
        }} />}
    </div>
  );
}
