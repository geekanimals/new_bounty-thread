"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { PageHead } from "@/components/admin/ui";
import { rpc, useRpc, errText } from "@/lib/supabase";
import { kindOf, when } from "@/components/admin/OpsIssues";

/** /vault/issues/[id] — ek issue ki poori detail: kya hua, kahan, kisne kya likha, kitni baar, aur "Mark as fixed". */
const LABEL = {
  campaign: "Campaign", sheet: "Sheet", creator: "Creator", column: "Column", was: "Value in Bounty", typed: "What was typed",
  row: "Row ID", when: "When", link: "Sheet link", page: "Page", door: "Panel", browser: "Browser", user: "User ID", role: "Role",
  code: "Error code", hint: "Hint", detail: "Detail", status: "Status", times: "Times", last: "Last time", job: "Job", stack: "Technical details",
  file: "File", line: "Line", digest: "Error ID", example: "Example", at: "At", campaign_id: "Campaign ID", state: "State", mode: "Mode", kind: "Kind",
};
const show = (v) => (v == null || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v, null, 2) : String(v));
const isLink = (v) => typeof v === "string" && /^https?:\/\//i.test(v);

export default function IssuePage() {
  const { id } = useParams();
  const res = useRpc("admin", "api.ops_alert_get", { p_id: Number(id) }, { skip: !id });
  const hist = useRpc("admin", "api.ops_alert_history", { p_id: Number(id), p_limit: 300 }, { skip: !id }); // every time it happened
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const a = res.data;
  useEffect(() => {
    if (a && !a.seen && !a.resolved_at) rpc("admin", "api.ops_alerts_seen", { p_ids: [a.id], p_campaign: null });
  }, [a]);
  const fix = async () => {
    setBusy(true);
    setErr("");
    const { error } = await rpc("admin", "api.ops_alert_resolve", { p_id: a.id, p_note: null });
    if (error) setErr(errText(error));
    await res.reload(true);
    setBusy(false);
  };
  const [ic, label] = a ? kindOf(a.kind) : ["", ""];
  const details = a?.details && typeof a.details === "object" ? Object.entries(a.details).filter(([, v]) => v != null && v !== "") : [];
  return (
    <AdminShell>
      <Link href="/vault/issues" className="oi-back">← All issues</Link>
      {res.error && !a ? (
        <p className="oi-err">{errText(res.error)}</p>
      ) : !a ? (
        <p className="oi-muted">Loading…</p>
      ) : (
        <>
          <PageHead title={`${ic} ${a.title}`} sub={`${label}${a.campaign ? " · " + a.campaign : ""} · ${a.hits > 1 ? `happened ${a.hits} times, last ${when(a.last_at)}` : when(a.last_at)}`}>
            {!a.resolved_at && (
              <button type="button" className="ga-btn ga-btn--primary" disabled={busy} onClick={fix}>
                {busy ? "…" : "✓ Mark as fixed"}
              </button>
            )}
            {a.campaign_id && (
              <Link href={`/vault/campaigns/${a.campaign_id}`} className="ga-btn ga-btn--ghost">Open campaign</Link>
            )}
          </PageHead>
          {err && <p className="oi-err">{err}</p>}
          <section className="ga-card oi-sec">
            <h2 className="ga-h2">What happened</h2>
            <p className="oi-why">{a.body || "—"}</p>
            {a.kind === "sheet_refused" && !a.resolved_at && (
              <p className="oi-tip">The value stays in the sheet (red cell). As soon as what is needed is filled in that row, Bounty saves it by itself and this issue closes.</p>
            )}
            {a.resolved_at && <p className="oi-ok">✓ Fixed {when(a.resolved_at)}{a.resolved_note ? ` — ${a.resolved_note}` : ""}</p>}
          </section>
          <section className="ga-card oi-sec">
            <h2 className="ga-h2">Details</h2>
            <dl className="oi-dl">
              {details.map(([k, v]) => (
                <div key={k} className={k === "stack" ? "oi-wide" : ""}>
                  <dt>{LABEL[k] || k.replace(/_/g, " ")}</dt>
                  <dd>{isLink(v) ? <a href={v} target="_blank" rel="noreferrer">{v}</a> : k === "stack" ? <pre>{show(v)}</pre> : show(v)}</dd>
                </div>
              ))}
              <div><dt>Source</dt><dd>{show(a.source)}</dd></div>
              <div><dt>First seen</dt><dd>{when(a.first_at)}</dd></div>
              <div><dt>Last seen</dt><dd>{when(a.last_at)}</dd></div>
              <div><dt>Times</dt><dd>{a.hits}</dd></div>
            </dl>
          </section>
          <section className="ga-card oi-sec">
            <h2 className="ga-h2">Every time it happened ({a.hits})</h2>
            {!hist.data ? (
              <p className="oi-muted">Loading…</p>
            ) : (
              <div className="oi-hist">
                {hist.data.map((h, i) => {
                  const d = Object.entries(h.details || {}).filter(([k, v]) => v != null && v !== "" && !["browser", "at", "stack"].includes(k));
                  return (
                    <div key={i} className="oi-hrow">
                      <span>{when(h.at)}</span>
                      <span>{d.length ? d.map(([k, v]) => `${LABEL[k] || k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join(" · ") : (h.body || "").split("\n")[0]}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
      <style>{`
        .oi-back { display: inline-block; margin-bottom: 14px; color: #5b5fe8; font-weight: 700; text-decoration: none; font-size: 13.5px; }
        .oi-sec { padding: 22px 24px; margin-bottom: 18px; }
        .oi-sec .ga-h2 { margin: 0 0 12px; }
        .oi-why { margin: 0; font-size: 15px; line-height: 1.55; color: #a3262b; white-space: pre-wrap; word-break: break-word; }
        .oi-tip { margin: 12px 0 0; padding: 12px 14px; border-radius: 12px; background: #fff7e9; border: 1px solid #f6dfb2; color: #986016; font-size: 13px; line-height: 1.5; }
        .oi-ok { margin: 12px 0 0; color: #1e6b3d; font-weight: 700; font-size: 14px; }
        .oi-dl { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 16px 24px; margin: 0; }
        .oi-dl > div { min-width: 0; }
        .oi-dl .oi-wide { grid-column: 1 / -1; }
        .oi-dl dt { font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: #7a8099; margin-bottom: 4px; }
        .oi-dl dd { margin: 0; font-size: 14px; word-break: break-word; white-space: pre-wrap; }
        .oi-dl dd a { color: #5b5fe8; }
        .oi-dl pre { margin: 0; padding: 12px; border-radius: 10px; background: #f6f7fb; font-size: 12px; overflow-x: auto; white-space: pre-wrap; }
        .oi-muted { color: #7a8099; font-size: 14px; }
        .oi-hist { display: flex; flex-direction: column; max-height: 420px; overflow-y: auto; }
        .oi-hrow { display: grid; grid-template-columns: 170px 1fr; gap: 14px; padding: 9px 0; border-bottom: 1px solid var(--ad-line, #eef0f5); font-size: 13.5px; }
        .oi-hrow span:first-child { color: #7a8099; white-space: nowrap; }
        .oi-hrow span:last-child { word-break: break-word; }
        .oi-err { color: #a3262b; font-size: 14px; }
      `}</style>
    </AdminShell>
  );
}
