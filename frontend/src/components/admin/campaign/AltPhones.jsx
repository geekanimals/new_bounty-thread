"use client";

import { useState } from "react";
import { rpc, useRpc, errText } from "@/lib/supabase";

/*
 * 📞 Extra numbers — creator page (api.admin_alt_phones / api.admin_set_alt_phones).
 * Main number wahi rehta hai (WhatsApp usi par). Extra number sirf pehchaan ke liye:
 * sheet / bulk upload mein ye number aaye to isi creator se match hota hai (naya creator nahi banta).
 */
const show = (p) => {
  const d = String(p || "").replace(/\D/g, "");
  return d.length === 12 && d.startsWith("91") ? `+91 ${d.slice(2, 7)} ${d.slice(7)}` : p;
};

export default function AltPhones({ campaignId, row }) {
  const on = !!campaignId && campaignId !== "sample" && !!row;
  const args = { p_campaign: campaignId, p_participation: row && row.kind === "p" ? row.pid : null, p_invite: row && row.kind !== "p" ? row.iid : null };
  const q = useRpc("admin", "api.admin_alt_phones", args, { skip: !on });
  const [adding, setAdding] = useState(false);
  const [v, setV] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const d = q.data;
  if (!on || q.error || !d || !d.invite_id) return null;
  const alt = Array.isArray(d.alt) ? d.alt : [];

  const save = async (list, ok) => {
    setBusy(true);
    setMsg("");
    const { error } = await rpc("admin", "api.admin_set_alt_phones", { ...args, p_phones: list });
    setBusy(false);
    if (error) return setMsg("⚠ " + errText(error));
    setMsg(ok);
    setAdding(false);
    setV("");
    q.reload(true);
  };

  return (
    <section className="ga-card ap">
      <div className="ap-row">
        <div>
          <h2 className="ga-h2">📞 Numbers</h2>
          <p className="ap-t">
            Main (WhatsApp): <b>{d.main ? show(d.main) : "—"}</b>
          </p>
        </div>
        {!adding && (
          <button type="button" className="ga-btn ga-btn--ghost" onClick={() => {
              setAdding(true);
              setMsg("");
            }}>
            ＋ Add extra number
          </button>
        )}
      </div>
      {alt.length > 0 && (
        <div className="ap-list">
          {alt.map((p) => (
            <span key={p} className="ap-chip">
              {show(p)} <small>extra</small>
              <button type="button" aria-label={`Remove ${p}`} disabled={busy} onClick={() => save(alt.filter((x) => x !== p), "Removed ✓")}>
                ✕
              </button>
            </span>
          ))}
        </div>
      )}
      {adding && (
        <div className="ap-add">
          <input className="ga-input" autoFocus inputMode="tel" value={v} placeholder="10-digit number or +country code" onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && v.trim() && save([...alt, v.trim()], "Extra number saved ✓")} />
          <button type="button" className="ga-btn" disabled={busy || !v.trim()} onClick={() => save([...alt, v.trim()], "Extra number saved ✓")}>
            {busy ? "…" : "Save"}
          </button>
          <button type="button" className="ga-btn ga-btn--ghost" onClick={() => {
              setAdding(false);
              setV("");
            }}>
            Cancel
          </button>
        </div>
      )}
      <p className="ap-note">An extra number is only for matching — a sheet with this number finds this creator. Messages still go to the main number.</p>
      {msg && <p className={`ap-msg ${msg.startsWith("⚠") ? "is-bad" : ""}`}>{msg}</p>}
      <style>{`
        .ap { padding: 14px 20px; margin-top: 14px; }
        .ap-row { display: flex; gap: 12px; align-items: center; justify-content: space-between; flex-wrap: wrap; }
        .ap-t { margin-top: 4px; font-size: 13px; color: var(--ad-muted); }
        .ap-t b { color: var(--ad-ink); }
        .ap-list { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
        .ap-chip { display: inline-flex; align-items: center; gap: 6px; padding: 5px 6px 5px 11px; border-radius: 999px; background: #f1efff; color: #3f35b0; font-size: 13px; font-weight: 700; }
        .ap-chip small { font-size: 10.5px; font-weight: 700; color: #8a84c9; text-transform: uppercase; letter-spacing: .4px; }
        .ap-chip button { width: 20px; height: 20px; border-radius: 50%; border: 0; background: #fff; color: #6b6f86; font-size: 10px; cursor: pointer; }
        .ap-add { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
        .ap-add .ga-input { height: 38px; min-width: 220px; flex: 1 1 220px; }
        .ap-note { margin-top: 8px; font-size: 12px; color: var(--ad-muted); }
        .ap-msg { margin-top: 6px; font-size: 12.5px; font-weight: 700; color: #1d7a45; }
        .ap-msg.is-bad { color: var(--ad-red); }
      `}</style>
    </section>
  );
}
