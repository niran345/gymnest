import React, { useEffect, useState } from "react";
import { qrDataUrl } from "./lib/qr.js";
import { STATUS_LABEL, STATUS_TONE, initials } from "./lib/gym.js";

export const Pill = ({ tone = "muted", children }) => <span className={`pill ${tone}`}>{children}</span>;
export const StatusPill = ({ st }) => <Pill tone={STATUS_TONE[st]}>{STATUS_LABEL[st]}</Pill>;

export function Field({ label, children, hint }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="modal" onClick={onClose}>
      <div className={`sheet ${wide ? "wide" : ""}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="sheet-head"><h3>{title}</h3><button className="btn ghost small" onClick={onClose} aria-label="Close">✕</button></div>
        {children}
      </div>
    </div>
  );
}

export function Empty({ icon, text, children }) {
  return <div className="empty"><div className="empty-ic">{icon}</div><p>{text}</p>{children}</div>;
}

const HUES = [12, 32, 160, 200, 220, 262, 290, 330];
export function Avatar({ m, size = 36 }) {
  const h = HUES[(String(m?.id || "").split("").reduce((a, c) => a + c.charCodeAt(0), 0)) % HUES.length];
  return <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: `hsl(${h} 70% 92%)`, color: `hsl(${h} 60% 32%)` }}>{initials(m)}</span>;
}

export function QR({ text, size = 160 }) {
  const [src, setSrc] = useState("");
  useEffect(() => { let on = true; qrDataUrl(text, size * 2).then((u) => on && setSrc(u)); return () => { on = false; }; }, [text, size]);
  return src ? <img src={src} width={size} height={size} alt={`QR code ${text}`} className="qr" /> : <div style={{ width: size, height: size }} />;
}

// Simple SVG column chart (no chart library).
export function Columns({ data, money: fmt, height = 150 }) {
  const max = Math.max(1, ...data.map((d) => d.total));
  return (
    <div className="cols" style={{ height }}>
      {data.map((d, i) => (
        <div key={d.key} className="col" title={`${d.label}: ${fmt(d.total)}`}>
          <small>{d.total ? fmt(d.total) : ""}</small>
          <div className={`col-bar ${i === data.length - 1 ? "now" : ""}`} style={{ height: `${Math.max(2, (d.total / max) * 100)}%` }} />
          <span>{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Bar({ value, tone }) {
  const t = tone || (value >= 85 ? "bad" : value >= 60 ? "ok" : "warn");
  return <div className="bar"><div className={`bar-fill ${t}`} style={{ width: `${Math.min(100, value)}%` }} /></div>;
}

// Tiny markdown: **bold**, `code`, line breaks and bullets. Used by the chat.
export function Md({ text }) {
  return (
    <div className="md">
      {String(text).split("\n").map((line, i) => {
        const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, j) =>
          p.startsWith("**") ? <b key={j}>{p.slice(2, -2)}</b> : p.startsWith("`") ? <code key={j}>{p.slice(1, -1)}</code> : p);
        return line.trim() === "" ? <div key={i} className="md-gap" /> : <div key={i}>{parts}</div>;
      })}
    </div>
  );
}
