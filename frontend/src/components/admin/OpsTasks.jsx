"use client";

import Link from "next/link";

/**
 * Campaign autopilot — shared bits for /vault/tasks and /vault/tasks/[id].
 * A task = one step of one campaign that its owner must move today ("Applied → screen these 24 creators").
 * Bounty makes them itself from each campaign's end date; done only when the creators really moved.
 */
export const OWNER = { team: "Team step", brand: "Waiting on the brand", creator: "Waiting on the creator", courier: "Waiting on the courier" };

export const dt = (v) => {
  if (!v) return "—";
  try {
    return new Date(v).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  } catch {
    return String(v);
  }
};
export const late = (h) => {
  const n = Number(h) || 0;
  if (n <= 0) return "";
  return n >= 48 ? `${Math.floor(n / 24)} days late` : `${n} h late`;
};
export const dueText = (t) => {
  const ms = new Date(t.due_at).getTime() - Date.now();
  if (ms <= 0) return `Overdue since ${dt(t.due_at)}`;
  return `Due ${dt(t.due_at)}`;
};

export function TaskCard({ t, showPerson }) {
  const isLate = new Date(t.due_at).getTime() < Date.now();
  return (
    <Link href={`/vault/tasks/${t.id}`} className={`ot-card ga-card ${t.complaint ? "is-comp" : isLate ? "is-late" : ""}`}>
      <div className="ot-top">
        <span className="ot-camp">{t.campaign}</span>
        {t.state === "done" ? <span className="ot-chip ot-chip--ok">Done ✓</span> : t.complaint ? <span className="ot-chip ot-chip--bad">Complaint raised</span> : isLate ? <span className="ot-chip ot-chip--warn">Late</span> : <span className="ot-chip">Today</span>}
      </div>
      <p className="ot-step">
        <b>{t.step}</b> · {t.state === "done" ? "all moved ahead" : `${t.count} creator${t.count === 1 ? "" : "s"}`}
        {t.state !== "done" && t.late ? <span className="ot-late"> · {t.late} late</span> : null}
      </p>
      <p className="ot-todo">{t.todo}</p>
      <div className="ot-meta">
        <span>{t.state === "done" ? `Finished ${dt(t.done_at)}` : dueText(t)}</span>
        <span>{OWNER[t.owner] || ""}</span>
        {t.reminders ? <span>{t.reminders} reminder{t.reminders === 1 ? "" : "s"}</span> : null}
        {showPerson && t.person_name ? <span>👤 {t.person_name}</span> : null}
        {t.ends_on ? <span>Campaign ends {new Date(t.ends_on).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span> : null}
      </div>
    </Link>
  );
}

export function ComplaintCard({ k }) {
  return (
    <Link href={`/vault/tasks/${k.task_id}`} className="ot-card ga-card is-comp">
      <div className="ot-top">
        <span className="ot-camp">{k.campaign}</span>
        <span className="ot-chip ot-chip--bad">{late(k.worst_hours)}</span>
      </div>
      <p className="ot-step">
        👤 <b>{k.person_name}</b> did not move <b>{k.count}</b> creator{k.count === 1 ? "" : "s"} at <b>{k.step}</b>
      </p>
      <p className="ot-todo">{k.todo}</p>
      <div className="ot-meta">
        <span>Raised {dt(k.created_at)}</span>
        {k.reminders ? <span>{k.reminders} reminders sent</span> : null}
      </div>
    </Link>
  );
}

export const TASK_CSS = `
  .ot-list { display: flex; flex-direction: column; gap: 12px; }
  .ot-card { display: block; padding: 18px 20px; text-decoration: none; color: inherit; border-left: 4px solid #c9cde3; transition: box-shadow .15s; }
  .ot-card:hover { box-shadow: 0 6px 22px rgba(30, 34, 80, .08); }
  .ot-card.is-late { border-left-color: #e0a100; }
  .ot-card.is-comp { border-left-color: #d64545; }
  .ot-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 6px; }
  .ot-camp { font-size: 12px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; color: #6b7090; }
  .ot-chip { font-size: 12px; font-weight: 700; padding: 3px 10px; border-radius: 999px; background: #eef0ff; color: #4a4fd1; white-space: nowrap; }
  .ot-chip--warn { background: #fff3d6; color: #8a5a00; }
  .ot-chip--bad { background: #fde7e7; color: #a3262b; }
  .ot-chip--ok { background: #e3f6ea; color: #1f7a45; }
  .ot-step { margin: 0 0 4px; font-size: 16px; color: #1d2140; }
  .ot-late { color: #b0451f; font-weight: 700; }
  .ot-todo { margin: 0 0 10px; font-size: 14px; color: #3c415f; }
  .ot-meta { display: flex; flex-wrap: wrap; gap: 8px 18px; font-size: 13px; color: #7a8099; }
  .ot-h { font-size: 15px; font-weight: 800; color: #1d2140; margin: 26px 0 12px; }
  .ot-h:first-child { margin-top: 0; }
  .ot-empty { color: #5d6280; font-size: 15px; padding: 26px 0; }
`;
