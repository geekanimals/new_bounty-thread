"use client";

import { useCallback, useEffect, useState } from "react";
import { getFeeThread, feeMyOffer, feeMyAccept, money, errText } from "@/services/creator";

const fmtWhen = (t) => {
  try {
    return new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
};

/**
 * 💰 Fee ki baat-cheet — "creator quotes" wala Paid / Barter + Paid campaign (creator side).
 * Creator apni fee maangta hai → team accept kare ya counter → creator accept / counter → creator ke agree ke baad team FINAL karti hai.
 * dark = campaign page ka bhoora apply box; warna halka card (My campaigns).
 */
export default function FeeDeal({ pid, dark = false, suggest = "", onChange }) {
  const [t, setT] = useState(null);
  const [amt, setAmt] = useState("");
  const [note, setNote] = useState("");
  const [counter, setCounter] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    if (!pid) return;
    const r = await getFeeThread(pid);
    if (!r.error && r.data) setT(r.data);
  }, [pid]);
  useEffect(() => {
    const id = setTimeout(load, 0);
    const iv = setInterval(load, 30000);
    return () => {
      clearTimeout(id);
      clearInterval(iv);
    };
  }, [load]);

  if (!t || t.mode !== "quote") return null;
  const range = t.min && t.max ? `${money(t.min)} – ${money(t.max)}` : t.min ? `from ${money(t.min)}` : t.max ? `up to ${money(t.max)}` : "";
  const offers = Array.isArray(t.offers) ? t.offers : [];

  const send = async (e) => {
    e && e.preventDefault();
    const v = Math.round(Number(String(amt || suggest).replace(/[^\d.]/g, "")));
    if (!(v > 0)) return setErr("Enter your fee in ₹.");
    if (t.min && v < Number(t.min)) return setErr(`The fee for this campaign is ${range}.`);
    if (t.max && v > Number(t.max)) return setErr(`The fee for this campaign is ${range}.`);
    setBusy(true);
    setErr("");
    const r = await feeMyOffer(pid, v, note);
    setBusy(false);
    if (r.error) return setErr(errText(r.error));
    setT(r.data);
    setAmt("");
    setNote("");
    setCounter(false);
    onChange && onChange(r.data);
  };
  const accept = async () => {
    setBusy(true);
    setErr("");
    const r = await feeMyAccept(pid);
    setBusy(false);
    if (r.error) return setErr(errText(r.error));
    setT(r.data);
    onChange && onChange(r.data);
  };

  const form = (label, cta) => (
    <form className="fd-form" onSubmit={send} noValidate>
      <label className="fd-l" htmlFor={`fd-amt-${pid}`}>
        {label}
      </label>
      <div className="fd-row">
        <span className="fd-rs">₹</span>
        <input
          id={`fd-amt-${pid}`}
          className="fd-in"
          inputMode="numeric"
          placeholder={suggest ? String(suggest) : "e.g. 5000"}
          value={amt}
          onChange={(e) => (setAmt(e.target.value.replace(/[^\d]/g, "").slice(0, 8)), setErr(""))}
        />
      </div>
      <input className="fd-in fd-note" placeholder="Add a note (optional)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      {range && <p className="fd-hint">Allowed for this campaign: {range}</p>}
      <button type="submit" className="fd-btn" disabled={busy}>
        {busy ? "Sending…" : cta}
      </button>
    </form>
  );

  let body;
  if (t.status === "final") {
    body = <p className="fd-final">✓ Fee agreed: <b>{money(t.amount)}</b> for all the deliverables. Your agreement comes next.</p>;
  } else if (t.status === "creator_agreed") {
    body = <p className="fd-wait">You accepted <b>{money(t.amount)}</b>. The team will confirm it shortly — then your agreement comes.</p>;
  } else if (t.status === "open" && t.last_side === "team") {
    body = (
      <>
        <p className="fd-offer">
          The team offers <b>{money(t.amount)}</b> for all the deliverables.
        </p>
        {!counter ? (
          <div className="fd-acts">
            <button type="button" className="fd-btn" disabled={busy} onClick={accept}>
              {busy ? "Saving…" : `✓ Accept ${money(t.amount)}`}
            </button>
            <button type="button" className="fd-link" onClick={() => setCounter(true)}>
              Ask for a different fee
            </button>
          </div>
        ) : (
          form("Your counter-offer", "Send counter-offer")
        )}
      </>
    );
  } else if (t.status === "open") {
    body = (
      <>
        <p className="fd-wait">
          You asked for <b>{money(t.amount)}</b>. The team will accept it or reply with an offer here.
        </p>
        {!counter ? (
          <button type="button" className="fd-link" onClick={() => setCounter(true)}>
            Change my fee
          </button>
        ) : (
          form("Your new fee", "Update my fee")
        )}
      </>
    );
  } else {
    body = form("Your fee for all the deliverables", "Send my fee");
  }

  return (
    <div className={`fd ${dark ? "fd--dark" : ""}`}>
      <p className="fd-h">💰 Your fee</p>
      {body}
      {err && <p className="fd-err">{err}</p>}
      {offers.length > 1 && (
        <ul className="fd-log">
          {offers.map((o, i) => (
            <li key={i}>
              <span>{o.side === "creator" ? "You" : "Team"}</span> {money(o.amount)}
              {o.note ? ` — “${o.note}”` : ""} <small>{fmtWhen(o.at)}</small>
            </li>
          ))}
        </ul>
      )}
      <style>{`
        .fd { margin: 12px 0 0; padding: 14px; border-radius: 14px; background: #fffdf6; border: 1px solid #e2d0a8; color: #14231a; text-align: left; }
        .fd--dark { background: rgba(255,253,246,.08); border-color: rgba(251,243,226,.25); color: #fbf3e2; }
        .fd p.fd-h { margin: 0 0 6px; font-size: 14px; font-weight: 800; color: inherit; }
        .fd p.fd-offer, .fd p.fd-wait, .fd p.fd-final { margin: 0 0 8px; font-size: 13.5px; line-height: 1.45; color: inherit; }
        .fd p.fd-final { color: #1f7a4a; font-weight: 600; }
        .fd--dark p.fd-final { color: #9ee3b5; }
        .fd .fd-l { display: block; margin: 4px 0 6px; font-size: 12px; font-weight: 800; letter-spacing: .5px; text-transform: uppercase; color: inherit; }
        .fd .fd-row { display: flex; align-items: center; gap: 6px; }
        .fd .fd-rs { font-weight: 800; font-size: 16px; }
        .fd .fd-in { width: 100%; height: 44px; padding: 0 12px; border-radius: 10px; border: 1px solid #e2d0a8; background: #fff; color: #14231a; -webkit-text-fill-color: #14231a; font-size: 16px; font-weight: 600; outline: none; }
        .fd .fd-in::placeholder { color: #9a8f78; -webkit-text-fill-color: #9a8f78; font-weight: 500; }
        .fd .fd-in:focus { border-color: #e8b04a; box-shadow: 0 0 0 3px rgba(232,176,74,.3); }
        .fd .fd-note { margin-top: 8px; height: 40px; font-size: 14px; font-weight: 500; }
        .fd p.fd-hint { margin: 6px 0 0; font-size: 12px; opacity: .8; color: inherit; }
        .fd .fd-btn { margin-top: 10px; height: 42px; padding: 0 16px; border: 0; border-radius: 10px; background: #1f7a4a; color: #fff; font-size: 14px; font-weight: 800; cursor: pointer; }
        .fd .fd-btn:disabled { opacity: .7; cursor: default; }
        .fd .fd-acts { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
        .fd .fd-link { margin-top: 8px; padding: 0; border: 0; background: none; color: inherit; font-size: 13px; font-weight: 700; text-decoration: underline; cursor: pointer; }
        .fd p.fd-err { margin: 8px 0 0; font-size: 12.5px; font-weight: 600; color: #c0392b; }
        .fd--dark p.fd-err { color: #ffb4a3; }
        .fd .fd-log { margin: 10px 0 0; padding: 8px 0 0; border-top: 1px dashed rgba(127,127,127,.35); list-style: none; font-size: 12.5px; }
        .fd .fd-log li { margin: 2px 0; }
        .fd .fd-log li span { font-weight: 800; }
        .fd .fd-log small { opacity: .7; }
      `}</style>
    </div>
  );
}
