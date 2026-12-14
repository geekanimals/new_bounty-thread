"use client";
import { useState } from "react";
import { useRpc } from "@/lib/supabase";

/**
 * 🎯 Auto-fill panel (Overview, naya — read only, koi message nahi bhejta)
 * api.campaign_autofill: har 10 min sweep → kaun creator brief se pura match (sure), kisko sirf profile field
 * chahiye (maybe), kaun bahar (no), kaun pehle se campaign mein (in). Target: 100 completers ≈ 240 applications.
 */
const FIELD = { age: "Date of birth", gender: "Gender", location: "City", followers: "Instagram", instagram: "Instagram", categories: "Content type", pet: "Pet", languages: "Languages" };
const TARGET_APPS = 240;
const n = (v) => Number(v || 0).toLocaleString("en-IN");
const kf = (v) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}K` : String(v || 0));

export default function AutoFillPanel({ campaignId }) {
  const q = useRpc("admin", "api.campaign_autofill", { p_campaign: campaignId, p_limit: 30 }, { skip: !campaignId || campaignId === "sample", refreshMs: 120000 });
  const [open, setOpen] = useState(false);
  const d = q.data;
  if (!d || q.error) return null;
  const c = d.counts || {};
  const inN = Number(c.in || 0), sure = Number(c.sure || 0), maybe = Number(c.maybe || 0), no = Number(c.no || 0);
  const pct = Math.min(100, Math.round((inN / TARGET_APPS) * 100));
  // followers + instagram dono "Instagram" hain → ek hi chip (bada number)
  const mm = {};
  Object.entries(d.missing || {}).forEach(([k, v]) => {
    const l = FIELD[k] || k;
    mm[l] = Math.max(mm[l] || 0, Number(v || 0));
  });
  const miss = Object.entries(mm).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const top = (d.top || []).filter((t) => t.bucket === "sure");
  const near = (d.top || []).filter((t) => t.bucket === "maybe");
  const upd = d.updated_at ? new Date(d.updated_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "";

  return (
    <section className="ga-card wo-card af">
      <h2 className="ga-h2">🎯 Auto-fill</h2>
      <p className="af-sub">
        Matching every creator on the platform with this brief — only the criteria the brief asks for. Checked {n(d.checked)} of {n(d.creators)}
        {upd ? ` · updated ${upd}` : ""}.
      </p>
      <div className="af-bar" title={`${inN} of ${TARGET_APPS} applications`}>
        <i style={{ width: `${pct}%` }} />
      </div>
      <p className="af-goal">
        <b>{n(inN)}</b> in campaign · goal {TARGET_APPS} applications (≈100 finish)
      </p>
      <div className="af-grid">
        <div className="af-k is-sure">
          <strong>{n(sure)}</strong>
          <span>Ready to invite</span>
          <small>match the full brief</small>
        </div>
        <div className="af-k is-maybe">
          <strong>{n(maybe)}</strong>
          <span>Need 1 profile detail</span>
          <small>would match once added</small>
        </div>
        <div className="af-k">
          <strong>{n(no)}</strong>
          <span>Not a fit</span>
          <small>brief rules don&apos;t match</small>
        </div>
      </div>
      {(d.invited > 0 || d.nudged > 0) && (
        <p className="af-out">
          📨 Invited <b>{n(d.invited)}</b> → applied <b>{n(d.invited_applied)}</b>
          {d.nudged > 0 ? <> · 🔓 asked <b>{n(d.nudged)}</b> to finish their profile</> : null}
        </p>
      )}
      {miss.length > 0 && (
        <div className="af-miss">
          <span>Missing most:</span>
          {miss.map(([k, v]) => (
            <i key={k}>
              {k} · {n(v)}
            </i>
          ))}
        </div>
      )}
      {(top.length > 0 || near.length > 0) && (
        <button type="button" className="af-more" onClick={() => setOpen((v) => !v)}>
          {open ? "Hide creators ▴" : `See best matches (${top.length + near.length}) ▾`}
        </button>
      )}
      {open && (
        <div className="af-list">
          {[...top, ...near].map((t) => (
            <div key={t.member_id} className="af-row">
              <span className={`af-dot ${t.bucket === "sure" ? "is-sure" : "is-maybe"}`} />
              <span className="af-who">
                <b>{t.name || t.handle || "Creator"}</b>
                {t.handle ? <small>@{t.handle}{t.followers ? ` · ${kf(t.followers)}` : ""}</small> : null}
              </span>
              <span className="af-why">
                {t.bucket === "maybe" && (t.missing || []).length > 0 ? `needs ${(t.missing || []).map((k) => (FIELD[k] || k).toLowerCase()).join(", ")}` : (t.reasons || []).slice(0, 2).join(" · ")}
              </span>
              <span className="af-sc">{t.score}</span>
            </div>
          ))}
        </div>
      )}
      <style>{`
        .af-sub { margin: 4px 0 10px; font-size: 12.5px; color: #5b6770; }
        .af-bar { height: 8px; border-radius: 999px; background: #ece6d6; overflow: hidden; }
        .af-bar i { display: block; height: 100%; background: linear-gradient(90deg, #2e7d4f, #6fcf97); border-radius: 999px; }
        .af-goal { margin: 6px 0 10px; font-size: 12.5px; color: #3e4b52; }
        .af-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
        .af-k { padding: 10px; border-radius: 12px; background: #f6f2e8; border: 1px solid #ebe2cc; display: flex; flex-direction: column; gap: 1px; }
        .af-k strong { font-size: 20px; line-height: 1.1; }
        .af-k span { font-size: 12.5px; font-weight: 600; }
        .af-k small { font-size: 11px; color: #6b7680; }
        .af-k.is-sure { background: #e9f6ee; border-color: #bfe3cc; }
        .af-k.is-maybe { background: #fff6e3; border-color: #f0dcae; }
        .af-out { margin: 10px 0 0; font-size: 12.5px; color: #3e4b52; }
        .af-miss { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin-top: 10px; font-size: 12px; color: #5b6770; }
        .af-miss i { font-style: normal; padding: 2px 8px; border-radius: 999px; background: #fff6e3; border: 1px solid #f0dcae; color: #7a5a12; }
        .af-more { margin-top: 10px; border: 0; background: none; padding: 0; font-weight: 600; font-size: 13px; color: #123524; cursor: pointer; }
        .af-list { margin-top: 8px; display: flex; flex-direction: column; max-height: 340px; overflow: auto; }
        .af-row { display: flex; align-items: center; gap: 8px; padding: 7px 0; border-top: 1px solid #efe9da; font-size: 12.5px; }
        .af-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
        .af-dot.is-sure { background: #2e7d4f; }
        .af-dot.is-maybe { background: #e0a526; }
        .af-who { display: flex; flex-direction: column; min-width: 0; width: 42%; }
        .af-who b, .af-who small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .af-who small { color: #6b7680; font-size: 11px; }
        .af-why { flex: 1; min-width: 0; color: #5b6770; font-size: 11.5px; }
        .af-sc { flex-shrink: 0; font-weight: 700; color: #123524; }
        @media (max-width: 640px) { .af-grid { grid-template-columns: 1fr; } .af-who { width: 50%; } }
      `}</style>
    </section>
  );
}
