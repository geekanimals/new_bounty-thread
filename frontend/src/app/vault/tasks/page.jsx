"use client";

import { useState } from "react";
import AdminShell from "@/components/admin/AdminShell";
import { PageHead } from "@/components/admin/ui";
import { useRpc, errText } from "@/lib/supabase";
import Link from "next/link";
import { TaskCard, ComplaintCard, TASK_CSS, dt } from "@/components/admin/OpsTasks";

/**
 * /vault/tasks — Campaign autopilot. Bounty moves every live campaign to "Posted" by its end date; whatever it needs
 * a person for is a task here (made from each step's deadline). Reminders 10 AM + 4 PM; 2 days past the deadline →
 * complaint (managers + Super Admin see those).
 */
const TABS = [
  ["open", "To do"],
  ["done", "Done"],
];

export default function TasksPage() {
  const [state, setState] = useState("open");
  const res = useRpc("admin", "api.ops_tasks", { p_state: state, p_limit: 200 }, { refreshMs: 60000 });
  const d = res.data || {};
  const items = d.items || [];
  const comps = d.complaints || [];
  const sheet = d.sheet_issues || [];
  const others = d.scope !== "own";
  return (
    <AdminShell>
      <PageHead
        title="Tasks"
        sub="Bounty pushes every live campaign to Posted by its end date. These are the steps it needs you for — finish them today. A task closes by itself once the creators move ahead in Bounty or the sheet."
      />
      <div className="ot-tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={state === k} className={`ga-tab ${state === k ? "is-on" : ""}`} onClick={() => setState(k)}>
            {label}
            {k === "open" && d.open ? ` · ${d.open}` : ""}
          </button>
        ))}
      </div>
      {res.error && !res.data ? (
        <p className="ot-err">{errText(res.error)}</p>
      ) : res.loading && !res.data ? (
        <p className="ot-empty">Loading…</p>
      ) : (
        <>
          {state === "open" && comps.length > 0 && (
            <>
              <h3 className="ot-h">⚠️ Complaints · not done 2 days after the deadline</h3>
              <div className="ot-list">{comps.map((k) => <ComplaintCard key={k.id} k={k} />)}</div>
            </>
          )}
          {state === "open" && sheet.length > 0 && (
            <>
              <h3 className="ot-h">📄 Sheet changes not saved · fix them in the sheet</h3>
              <div className="ot-list">
                {sheet.map((a) => {
                  const x = a.details || {};
                  return (
                    <div key={a.id} className="ot-sheet">
                      <div className="ot-sheet__top">
                        <b>{x.creator || "A creator"} · {x.column || "a column"}</b>
                        <span>{dt(a.last_at)}</span>
                      </div>
                      <p className="ot-sheet__why">{a.body}</p>
                      <p className="ot-sheet__meta">
                        {[a.campaign || x.campaign, x.sheet, x.typed ? `typed: ${x.typed}` : "", x.was ? `Bounty has: ${x.was}` : ""].filter(Boolean).join(" · ")}
                      </p>
                      {a.campaign_id && <Link className="ot-sheet__go" href={`/vault/campaigns/${a.campaign_id}`}>Open the campaign →</Link>}
                    </div>
                  );
                })}
              </div>
              <p className="ot-note">Each one closes by itself once the sheet is fixed — saved, or put back to what Bounty has.</p>
            </>
          )}
          {state === "open" && (comps.length > 0 || sheet.length > 0) && <h3 className="ot-h">Tasks</h3>}
          {items.length ? (
            <div className="ot-list">{items.map((t) => <TaskCard key={t.id} t={t} showPerson={others} />)}</div>
          ) : (
            <p className="ot-empty">{state === "open" ? "Nothing due right now — every campaign is on track ✓" : "No finished tasks yet."}</p>
          )}
        </>
      )}
      <style>{`
        ${TASK_CSS}
        .ot-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 22px; }
        .ot-tabs .ga-tab { height: 37px; }
        .ot-err { color: #a3262b; font-size: 14px; }
        .ot-sheet { background: #fff; border: 1px solid #f3d3d3; border-left: 4px solid #e5484d; border-radius: 14px; padding: 16px 18px; }
        .ot-sheet__top { display: flex; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
        .ot-sheet__top b { font-size: 14.5px; color: #1d1f2b; }
        .ot-sheet__top span { font-size: 12.5px; color: #8a8fa3; white-space: nowrap; }
        .ot-sheet__why { margin: 8px 0 6px; font-size: 14px; color: #a3262b; line-height: 1.45; }
        .ot-sheet__meta { margin: 0 0 10px; font-size: 12.5px; color: #6b7080; }
        .ot-sheet__go { font-size: 13px; font-weight: 600; color: #4f46e5; text-decoration: none; }
        .ot-note { margin: 10px 0 26px; font-size: 12.5px; color: #8a8fa3; }
      `}</style>
    </AdminShell>
  );
}
