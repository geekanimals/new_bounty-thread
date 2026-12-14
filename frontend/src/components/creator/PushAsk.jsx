"use client";
import { useEffect, useState } from "react";
import { pushState, enablePush, refreshPush } from "@/services/creator";

/**
 * 🔔 "Turn on alerts" — chhota card, sirf tab jab abhi tak pucha nahi (ya iPhone par Home Screen chahiye).
 * "Not now" → 7 din nahi dikhega. Alerts sirf zaroori: brand ne chuna, parcel, video, payment jaise steps.
 */
const KEY = "geek_push_later";
const later = () => {
  try {
    return Number(localStorage.getItem(KEY) || 0) > Date.now();
  } catch {
    return false;
  }
};

export default function PushAsk() {
  const [st, setSt] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let on = true;
    pushState().then((s) => {
      if (!on) return;
      if (s === "on") refreshPush();
      // Android / desktop: AutoPush khud Allow maangta hai — card sirf iPhone ke liye (wahan Home Screen zaroori)
      setSt(s === "ios-home" && !later() ? s : "");
    });
    return () => {
      on = false;
    };
  }, []);

  if (!st) return null;
  const hide = () => {
    try {
      localStorage.setItem(KEY, String(Date.now() + 7 * 864e5));
    } catch {
      /* ok */
    }
    setSt("");
  };
  const turnOn = async () => {
    setBusy(true);
    setMsg("");
    const r = await enablePush();
    setBusy(false);
    if (r.ok) return setSt("done");
    if (r.error === "denied") return setMsg("Alerts are blocked in your browser settings.");
    if (r.error === "dismissed") return;
    setMsg(r.error);
  };

  return (
    <div className="hh-card pa">
      <span className="hh-quest__icon" aria-hidden>{st === "done" ? "✅" : "🔔"}</span>
      <span className="pa-mid">
        {st === "done" ? (
          <>
            <strong>Alerts are on</strong>
            <small>We&apos;ll only ping you when something needs you.</small>
          </>
        ) : st === "ios-home" ? (
          <>
            <strong>Get alerts on your iPhone</strong>
            <small>Tap Share → &quot;Add to Home Screen&quot;, open Geek OS from there, and turn on alerts.</small>
          </>
        ) : (
          <>
            <strong>Never miss a brand update</strong>
            <small>Only important alerts — selected, parcel, video, payment.</small>
            {msg && <small className="pa-err">{msg}</small>}
          </>
        )}
      </span>
      {st === "ask" && (
        <button type="button" className="pa-btn" disabled={busy} onClick={turnOn}>
          {busy ? "…" : "Turn on"}
        </button>
      )}
      {st !== "done" && (
        <button type="button" className="pa-x" aria-label="Not now" onClick={hide}>
          ✕
        </button>
      )}
      <style>{`
        .hh-card.pa { display: flex; align-items: center; gap: 12px; margin: 12px 0; }
        .pa-mid { flex: 1; min-width: 0; }
        .pa-err { color: #c0392b !important; margin-top: 2px; }
        .pa-btn { flex-shrink: 0; height: 36px; padding: 0 16px; border-radius: 999px; border: 0; background: #123524; color: #fbf3e2; font-weight: 700; font-size: 13.5px; cursor: pointer; }
        .pa-btn:disabled { opacity: .7; }
        .pa-x { flex-shrink: 0; width: 28px; height: 28px; border: 0; border-radius: 50%; background: transparent; color: inherit; opacity: .55; cursor: pointer; font-size: 13px; }
        .pa-x:hover { opacity: 1; }
        @media (max-width: 767px) {
          .pa-btn { background: #e8b04a; color: #123524; height: 32px; padding: 0 13px; font-size: 13px; }
        }
      `}</style>
    </div>
  );
}
