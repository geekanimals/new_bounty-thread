"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import { PageHead } from "@/components/admin/ui";
import { useRpc, errText } from "@/lib/supabase";
import { OWNER, dt, late, dueText, TASK_CSS } from "@/components/admin/OpsTasks";

/** /vault/tasks/[id] — one task: which creators, how late each is, and its full history (opened, reminders, complaint, done). */
const EV = {
  opened: ["🆕", "Task given"],
  reminder: ["🔔", "Reminder sent"],
  progress: ["✅", "Some creators moved ahead"],
  more: ["➕", "More creators reached this step"],
  complaint: ["⚠️", "Complaint raised — 2 days past the deadline"],
  done: ["🏁", "Done — every creator moved ahead"],
};
const evText = (e) => {
  const d = e.detail || {};
  if (e.kind === "opened") return `${d.count} creator${d.count === 1 ? "" : "s"} · due ${dt(d.due_at)}`;
  if (e.kind === "progress" || e.kind === "more") return `${d.from} → ${d.to} left`;
  if (e.kind === "reminder") return `${d.count} left${d.late ? ` · ${d.late} late` : ""}`;
  if (e.kind === "complaint") return `${d.late} creator${d.late === 1 ? "" : "s"} late · after ${d.reminders || 0} reminders`;
  return "";
};

export default function TaskPage() {
  const { id } = useParams();
  const res = useRpc("admin", "api.ops_task_get", { p_id: Number(id) }, { skip: !id, refreshMs: 60000 });
  const t = res.data;
  return (
    <AdminShell>
      <Link href="/vault/tasks" className="otd-back">← All tasks</Link>
      {res.error && !t ? (
        <p className="otd-err">{errText(res.error)}</p>
      ) : !t ? (
        <p className="ot-empty">Loading…</p>
      ) : (
        <>
          <PageHead title={`${t.step} · ${t.campaign}`} sub={t.todo} />
          <section className="ga-card otd-box">
            <div className="otd-grid">
              <div><span>Status</span><b>{t.state === "done" ? `Done ${dt(t.done_at)}` : t.complaint ? "Complaint raised" : dueText(t)}</b></div>
              <div><span>Creators left</span><b>{t.count}{t.late ? ` (${t.late} late)` : ""}</b></div>
              <div><span>Who</span><b>{t.person_name || "—"}</b></div>
              <div><span>Step owner</span><b>{OWNER[t.owner] || "—"}</b></div>
              <div><span>Reminders</span><b>{t.reminders || 0}</b></div>
              <div><span>Campaign ends</span><b>{t.ends_on ? new Date(t.ends_on).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"}</b></div>
            </div>
            <Link href={`/vault/campaigns/${t.campaign_id}`} className="ga-btn ga-btn--primary otd-go">Open the campaign →</Link>
          </section>

          {t.items?.length > 0 && (
            <>
              <h3 className="ot-h">Creators to move</h3>
              <section className="ga-card otd-tbl">
                {t.items.map((c) => (
                  <div key={c.key} className="otd-row">
                    <span className="otd-name">{c.name || "—"}</span>
                    {c.key?.startsWith("i:") && <span className="otd-tag">Not on Geek</span>}
                    <span className="otd-due">Due {dt(c.due_at)}</span>
                    <span className={`otd-late ${c.late_hours >= 48 ? "is-bad" : ""}`}>{late(c.late_hours) || "on time"}</span>
                  </div>
                ))}
              </section>
            </>
          )}

          <h3 className="ot-h">History</h3>
          <section className="ga-card otd-tbl">
            {(t.events || []).map((e, i) => {
              const [ic, label] = EV[e.kind] || ["•", e.kind];
              return (
                <div key={i} className="otd-row">
                  <span className="otd-ic">{ic}</span>
                  <span className="otd-name">{label}</span>
                  <span className="otd-due">{evText(e)}</span>
                  <span className="otd-when">{dt(e.at)}</span>
                </div>
              );
            })}
          </section>
        </>
      )}
      <style>{`
        ${TASK_CSS}
        .otd-back { display: inline-block; margin: 0 0 14px; font-size: 14px; font-weight: 700; color: #5b5fe8; text-decoration: none; }
        .otd-err { color: #a3262b; font-size: 14px; }
        .otd-box { padding: 22px 24px; }
        .otd-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 18px 24px; margin-bottom: 20px; }
        .otd-grid span { display: block; font-size: 12px; font-weight: 700; color: #7a8099; text-transform: uppercase; letter-spacing: .04em; margin-bottom: 4px; }
        .otd-grid b { font-size: 15px; color: #1d2140; }
        .otd-tbl { padding: 6px 20px; }
        .otd-row { display: flex; align-items: center; gap: 14px; padding: 12px 0; border-bottom: 1px solid #eef0f6; font-size: 14px; }
        .otd-row:last-child { border-bottom: 0; }
        .otd-name { flex: 1; font-weight: 600; color: #1d2140; }
        .otd-tag { font-size: 12px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: #fff1d6; color: #8a5a00; }
        .otd-due, .otd-when { color: #7a8099; font-size: 13px; }
        .otd-late { min-width: 90px; text-align: right; font-weight: 700; color: #8a5a00; font-size: 13px; }
        .otd-late.is-bad { color: #a3262b; }
        .otd-ic { width: 22px; text-align: center; }
      `}</style>
    </AdminShell>
  );
}
