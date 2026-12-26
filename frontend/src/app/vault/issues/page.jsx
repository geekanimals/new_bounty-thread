"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { PageHead } from "@/components/admin/ui";
import { rpc, useRpc, errText } from "@/lib/supabase";
import { IssueCard, ISSUE_CSS } from "@/components/admin/OpsIssues";

/**
 * /vault/issues — jo Bounty nahi kar paaya: Google Sheet ke changes jo save nahi hue (campaign team ko),
 * aur software admin ko app / background ki har galti. ?campaign=<id> → sirf us campaign ke.
 */
const TABS = [
  ["open", "Open"],
  ["resolved", "Fixed"],
  ["all", "All"],
];

export default function IssuesPage() {
  const sp = useSearchParams();
  const campaign = sp.get("campaign") || null;
  const [status, setStatus] = useState("open");
  const [limit, setLimit] = useState(30);
  const [busy, setBusy] = useState(false);
  const res = useRpc("admin", "api.ops_alerts", { p_campaign: campaign, p_status: status, p_limit: limit }, { refreshMs: 60000 });
  const d = res.data || {};
  const items = d.items || [];
  const seenAll = async () => {
    setBusy(true);
    await rpc("admin", "api.ops_alerts_seen", { p_ids: null, p_campaign: campaign });
    await res.reload(true);
    setBusy(false);
  };
  return (
    <AdminShell>
      <PageHead
        title={campaign && items[0]?.campaign ? `Issues · ${items[0].campaign}` : "Issues"}
        sub={d.dev ? "Google Sheet changes Bounty could not save, and every error anywhere in Bounty — with full details." : "Changes Bounty could not save in your campaigns — what was typed, why, and what is needed."}
      >
        {Number(d.new) > 0 && (
          <button type="button" className="ga-btn ga-btn--ghost" disabled={busy} onClick={seenAll}>
            {busy ? "…" : "Mark all as seen"}
          </button>
        )}
      </PageHead>
      <div className="oi-tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={status === k} className={`ga-tab ${status === k ? "is-on" : ""}`} onClick={() => { setStatus(k); setLimit(30); }}>
            {label}{k === "open" && d.open ? ` · ${d.open}` : ""}
          </button>
        ))}
        {campaign && (
          <Link href="/vault/issues" className="oi-clear">Show all campaigns ✕</Link>
        )}
      </div>
      {res.error && !res.data ? (
        <p className="oi-err">{errText(res.error)}</p>
      ) : res.loading && !res.data ? (
        <p className="oi-muted">Loading…</p>
      ) : items.length ? (
        <div className="oi-list">{items.map((a) => <IssueCard key={a.id} a={a} />)}</div>
      ) : (
        <p className="oi-empty">{status === "open" ? "Nothing open — all good ✓" : "Nothing here yet."}</p>
      )}
      {items.length >= limit && limit < 100 && (
        <div className="oi-more">
          <button type="button" className="ga-btn ga-btn--ghost" onClick={() => setLimit((l) => Math.min(100, l + 30))}>
            Load more
          </button>
        </div>
      )}
      <style>{`
        ${ISSUE_CSS}
        .oi-tabs { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 20px; }
        .oi-tabs .ga-tab { height: 37px; }
        .oi-clear { margin-left: auto; font-size: 13px; font-weight: 700; color: #5b5fe8; text-decoration: none; }
        .oi-list { gap: 12px; }
        .oi-card { padding: 16px 18px; }
        .oi-more { display: flex; justify-content: center; margin-top: 20px; }
        .oi-muted { color: #7a8099; font-size: 14px; }
        .oi-err { color: #a3262b; font-size: 14px; }
      `}</style>
    </AdminShell>
  );
}
