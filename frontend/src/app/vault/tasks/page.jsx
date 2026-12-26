"use client";

import { useState } from "react";
import AdminShell from "@/components/admin/AdminShell";
import { PageHead } from "@/components/admin/ui";
import { useRpc, errText } from "@/lib/supabase";
import { TaskCard, ComplaintCard, TASK_CSS } from "@/components/admin/OpsTasks";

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
          {state === "open" && comps.length > 0 && <h3 className="ot-h">Tasks</h3>}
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
      `}</style>
    </AdminShell>
  );
}
