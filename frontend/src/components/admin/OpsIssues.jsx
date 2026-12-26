"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { rpc, useRpc } from "@/lib/supabase";

/*
 * Issues (api.ops_alerts) — jo kaam Bounty nahi kar paaya, poori detail ke saath:
 *  IssuesBell          → admin top bar ka ⚠️ (Super Admin + Campaign Manager / Executive — sirf unke campaigns)
 *  CampaignIssuesStrip → campaign ke andar patti: "Google Sheet ke X change save nahi hue"
 *  Software admin (ops_dev_recipient) ko app / background ki har galti bhi yahin dikhti hai.
 */
export const when = (t) => (t ? new Date(t).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
export const KIND = {
  sheet_refused: ["📗", "Google Sheet"], sheet_error: ["📗", "Sheet sync"], app_error: ["🖥️", "App"], function_error: ["⚙️", "Background"],
  function_failed: ["⚙️", "Background"], cron_failed: ["⏰", "Scheduled job"], shot_read_failed: ["📷", "Screenshot reader"],
  ext_error: ["🧩", "Other software"],
};
export const kindOf = (k) => KIND[k] || ["⚠️", "Issue"];
const PROJECT = { crm: "Geek CRM", website: "Geek website", gbtg: "Give Back To Gurugram" };

export function IssueCard({ a, compact }) {
  const [ic, label] = kindOf(a.kind);
  return (
    <Link href={`/vault/issues/${a.id}`} className={`oi-card ${a.seen ? "" : "is-new"} ${a.resolved_at ? "is-done" : ""}`}>
      <div className="oi-top">
        <b>{ic} {a.title}</b>
        <span>{when(a.last_at)}</span>
      </div>
      <div className="oi-chips">
        {a.project && a.project !== "bounty" ? <span className="oi-chip oi-chip--dev">{PROJECT[a.project] || a.project}</span> : null}
        <span className="oi-chip">{label}</span>
        {a.campaign ? <span className="oi-chip oi-chip--camp">{a.campaign}</span> : null}
        {a.hits > 1 ? <span className="oi-chip oi-chip--hits">{a.hits}× </span> : null}
        {a.audience === "dev" ? <span className="oi-chip oi-chip--dev">Software</span> : null}
        {a.resolved_at ? <span className="oi-chip oi-chip--ok">Fixed</span> : null}
      </div>
      {!compact && a.body ? <p className="oi-body">{a.body}</p> : compact && a.body ? <p className="oi-body oi-body--1">{a.body}</p> : null}
    </Link>
  );
}

export const ISSUE_CSS = `
  .oi-card { display: block; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--ad-line, #e6e8f0); background: #fff; color: inherit; text-decoration: none; }
  .oi-card:hover { border-color: #c9cdf5; background: #fafbff; }
  .oi-card.is-new { border-color: #f3c4c4; background: #fff7f7; }
  .oi-card.is-done { opacity: .75; }
  .oi-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; font-size: 13.5px; line-height: 1.35; }
  .oi-top span { flex-shrink: 0; font-size: 11.5px; color: var(--ad-muted, #7a8099); white-space: nowrap; }
  .oi-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 7px; }
  .oi-chip { padding: 2px 8px; border-radius: 999px; background: #f1f2f7; color: #4a5068; font-size: 11px; font-weight: 700; }
  .oi-chip--camp { background: #eeebff; color: #4b3fc4; }
  .oi-chip--hits { background: #fff1d6; color: #8a5a00; }
  .oi-chip--dev { background: #e8f0fe; color: #1a4fa0; }
  .oi-chip--ok { background: #e3f5e9; color: #1e6b3d; }
  .oi-body { margin: 7px 0 0; font-size: 12.5px; color: #a3262b; line-height: 1.45; white-space: pre-wrap; word-break: break-word; }
  .oi-body--1 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .oi-list { display: grid; gap: 10px; }
  .oi-empty { margin: 8px 0; font-size: 13px; color: #22a06b; font-weight: 700; }
`;

export function IssuesBell() {
  const al = useRpc("admin", "api.ops_alerts", { p_campaign: null, p_status: "open", p_limit: 12 }, { refreshMs: 60000 });
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  const d = al.data || {};
  const fresh = Number(d.new) || 0;
  const items = d.items || [];
  useEffect(() => {
    if (!open) return;
    const off = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", off);
    return () => document.removeEventListener("mousedown", off);
  }, [open]);
  if (al.error && !al.data) return null;
  const seenAll = async () => {
    setBusy(true);
    await rpc("admin", "api.ops_alerts_seen", { p_ids: null, p_campaign: null });
    await al.reload(true);
    setBusy(false);
  };
  return (
    <div className="oi-bellwrap" ref={ref}>
      <button type="button" className={`as-icon oi-bell ${fresh ? "has-new" : ""}`} onClick={() => setOpen((o) => !o)}
        aria-label={fresh ? `${fresh} new issues` : "Issues"} title={fresh ? `${fresh} new issues — things Bounty could not do` : "Issues — all good"}>
        ⚠️{fresh > 0 && <span className="oi-count">{fresh > 99 ? "99+" : fresh}</span>}
      </button>
      {open && (
        <div className="oi-pop" role="dialog" aria-label="Issues">
          <div className="oi-pophead">
            <b>Issues {d.open ? `· ${d.open} open` : ""}</b>
            <span>{d.dev ? "Sheet changes not saved + every error in Bounty" : "Changes Bounty could not save in your campaigns"}</span>
          </div>
          <div className="oi-popbody">
            {items.length ? <div className="oi-list">{items.map((a) => <IssueCard key={a.id} a={a} compact />)}</div> : <p className="oi-empty">Nothing open — all good ✓</p>}
          </div>
          <div className="oi-btns">
            {fresh > 0 && (
              <button type="button" className="ga-btn ga-btn--ghost" disabled={busy} onClick={seenAll}>
                {busy ? "…" : "Mark all as seen"}
              </button>
            )}
            <Link href="/vault/issues" className="ga-btn ga-btn--primary" onClick={() => setOpen(false)}>
              See all issues
            </Link>
          </div>
        </div>
      )}
      <style>{`
        ${ISSUE_CSS}
        .oi-bellwrap { position: relative; }
        .oi-bell { position: relative; }
        .oi-bell.has-new { background: #fdecec; }
        .oi-count { position: absolute; top: -6px; right: -6px; min-width: 18px; height: 18px; padding: 0 5px; display: grid; place-items: center; border-radius: 999px; background: #e5484d; color: #fff; font-size: 10.5px; font-weight: 800; box-shadow: 0 0 0 2px #fff; }
        .oi-pop { position: absolute; right: 0; top: 44px; z-index: 80; width: min(420px, 92vw); padding: 16px; border-radius: 14px; border: 1px solid var(--ad-line, #e6e8f0); background: #fff; box-shadow: 0 20px 40px -18px rgba(20,22,60,.35); }
        .oi-pophead { display: flex; flex-direction: column; gap: 3px; margin-bottom: 12px; }
        .oi-pophead b { font-size: 14px; }
        .oi-pophead span { font-size: 11.5px; color: var(--ad-muted, #7a8099); }
        .oi-popbody { max-height: 380px; overflow-y: auto; }
        .oi-btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
      `}</style>
    </div>
  );
}

export function CampaignIssuesStrip({ id }) {
  const on = !!id && id !== "sample";
  const al = useRpc("admin", "api.ops_alerts", { p_campaign: id, p_status: "open", p_limit: 5 }, { skip: !on, refreshMs: 90000 });
  const n = Number(al.data?.open) || 0;
  if (!on || !n) return null;
  const sheet = (al.data?.items || []).filter((a) => a.kind === "sheet_refused").length;
  return (
    <>
      <Link href={`/vault/issues?campaign=${encodeURIComponent(id)}`} className="oi-strip">
        ⚠️ <b>{n} issue{n > 1 ? "s" : ""} in this campaign</b>
        {sheet ? ` — Google Sheet changes Bounty could not save` : ""} · see what and why →
      </Link>
      <style>{`
        .oi-strip { display: block; margin: -10px 0 18px; padding: 11px 14px; border-radius: 12px; border: 1px solid #f3c4c4; background: #fff1f1; color: #a3262b; font-size: 13.5px; text-decoration: none; }
        .oi-strip:hover { background: #ffe8e8; }
      `}</style>
    </>
  );
}
