"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { PageHead } from "@/components/admin/ui";
import { useRpc, errText } from "@/lib/supabase";
import { SheetCell } from "@/components/admin/GoogleSheets";
import { ManagerCell, CtStyle } from "@/components/admin/CampaignTeam";
import { useIsMgr } from "@/components/admin/AdminShell";
import { campTypeLabel, campStatusPick, campInBucket, statusTone, REPORT_APPROVED, inviteStepRank, fmtDate } from "@/components/admin/campaign/live";

/* Campaign list ke tabs — har tab apna route (Back ek step) */
const TABS = [
  { k: "all", label: "All", href: "/vault/campaigns", test: () => true },
  { k: "live", label: "Live", href: "/vault/campaigns/live", test: (c) => c.status === "Live" },
  { k: "draft", label: "Draft", href: "/vault/campaigns/draft", test: (c) => c.status === "Draft" },
  { k: "barter", label: "Barter", href: "/vault/campaigns/barter", test: (c) => campInBucket(c.raw, "barter") },
  { k: "paid", label: "Paid", href: "/vault/campaigns/paid", test: (c) => campInBucket(c.raw, "paid") },
  { k: "barter_paid", label: "Barter + Paid", href: "/vault/campaigns/barter-paid", test: (c) => campInBucket(c.raw, "barter_paid") },
  { k: "visit", label: "📍 Physical visit", href: "/vault/campaigns/visit", test: (c) => campInBucket(c.raw, "visit") },
  { k: "monthly", label: "📅 Monthly programme", href: "/vault/campaigns/monthly", test: (c) => campInBucket(c.raw, "monthly") },
  { k: "completed", label: "Completed", href: "/vault/campaigns/completed", test: (c) => c.status === "Completed" },
  // purane app ke filter: ⭐ Stories (celebrity story barter) · ⏳ Awaiting approval
  { k: "stories", label: "⭐ Stories", href: "/vault/campaigns/stories", test: (c) => c.raw?.barter_subtype === "celebrity_story" || (!c.raw?.barter_subtype && /celebrity/i.test(c.raw?.type || "")) },
  { k: "pr_package", label: "🎁 PR package", href: "/vault/campaigns/pr-package", test: (c) => campInBucket(c.raw, "pr_package") },
  { k: "approval", label: "⏳ Awaiting approval", href: "/vault/campaigns/approval", test: (c) => c.status === "Approval" || c.raw?.status === "Approval" },
];

const pct = (a, b) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0);
// "__reg" jaise keys ginti nahi, alag info hain
const sum = (o, pred) => Object.entries(o || {}).reduce((n, [k, v]) => n + (!k.startsWith("__") && pred(k) ? Number(v) || 0 : 0), 0);

const REJECTED_STAGES = ["ineligible", "brand_declined", "dropped", "rejected"];
/* admin_campaigns ki ek row → list ki row */
// Bilkul campaign ke Creators tab wale boxes jaisa hisaab (same rows: campaign ke log + jo invite abhi join nahi hue):
//  Creators = Total (rejected nahi — woh sirf Rejected box mein) · Approved = brand ne haan kaha · Done = post up
//  awaiting screening = Applied box (applied / eligible + invite wale jo Geek OS par aa gaye, abhi join nahi hue)
function toRow(c, inv = {}) {
  const pc = c.pipeline_stage_counts || {};
  const iv = inv || {};
  const applied = Math.max(0, (Number(c.applied) || 0) - (Number(c.declined) || 0)) + sum(pc, (k) => !REJECTED_STAGES.includes(k)) + sum(iv, () => true);
  const approved = (Number(c.approved) || 0) + sum(pc, REPORT_APPROVED) + sum(iv, (k) => inviteStepRank(k) >= 3);
  const done = sum(pc, (k) => k === "published" || k === "completed") + sum(iv, (k) => k === "posted");
  const pending = sum(pc, (k) => k === "applied" || k === "eligible") + (Number(iv.__reg) || 0) + Math.max(0, (Number(c.applied) || 0) - (Number(c.approved) || 0) - (Number(c.declined) || 0));
  const status = campStatusPick(c.status);
  const risk =
    status === "Approval" ? "Waiting for approval" : status === "Completed" ? "Closed" : status === "Draft" ? "Not visible to creators" : pending ? `${pending} awaiting screening` : approved && done >= approved ? "All posted" : "On track";
  return { id: c.id, raw: c, name: c.name || "Untitled", brand: c.brand || c.org_name || "", type: (campTypeLabel(c.campaign_type, c.barter_subtype) || c.campaign_type || "—").replace(" · Normal", ""), status, applied, approved, done, ends: c.end_date ? fmtDate(c.end_date) : "—", risk };
}

/** Figma: Campaigns (All / Live / Draft / Barter / Paid / Completed) */
export default function CampaignList({ filter = "all" }) {
  const [q, setQ] = useState("");
  const tab = TABS.find((t) => t.k === filter) || TABS[0];
  // purana app: admin_campaigns (har 30 sec refresh)
  const { data, error, loading, reload } = useRpc("admin", "admin_campaigns", { p_status: null }, { refreshMs: 30000 });
  const invc = useRpc("admin", "api.admin_campaign_invite_counts", {}, { refreshMs: 30000 });
  const sheets = useRpc("admin", "api.gsheet_list", {}, { refreshMs: 30000 }); // 📗 Google Sheet column
  const mgrs = useRpc("admin", "api.campaign_managers_all", {}, { refreshMs: 60000 }); // 👥 Manager column
  const isMgr = useIsMgr();
  const all = useMemo(() => (Array.isArray(data) ? data.map((c) => toRow(c, (invc.data || {})[c.id])) : []), [data, invc.data]);
  const rows = all.filter(tab.test).filter((c) => `${c.name} ${c.brand}`.toLowerCase().includes(q.trim().toLowerCase()));
  const emptyMsg = error ? null : loading ? "Loading campaigns…" : q.trim() ? `No campaigns match “${q}”.` : "No campaigns here yet.";

  return (
    <AdminShell>
      <PageHead title="Campaigns" sub="A connected view of briefs, people, deliveries, creative and outcomes." mgrTitle="My campaigns" mgrSub="The campaigns you manage — everything for each one is inside its workspace.">
        <Link href="/vault/campaigns/new" className="ga-btn ga-btn--primary">
          ＋ New campaign
        </Link>
      </PageHead>

      <section className="ga-card cl">
        <div className="cl-bar">
          <input className="ga-input cl-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search campaigns or brands…" aria-label="Search campaigns or brands" />
          <nav className="ga-tabs cl-tabs" aria-label="Campaign filter" data-scroll>
            {TABS.map((t) => (
              <Link key={t.k} href={t.href} className={`ga-tab ${t.k === tab.k ? "is-on" : ""}`}>
                {t.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="cl-wrap" data-scroll>
          <table className="ga-table cl-table">
            <thead>
              <tr>
                <th>Campaign / Brand</th>
                <th>Type</th>
                <th>Status</th>
                <th>Manager</th>
                <th>Creators</th>
                <th>Approved</th>
                <th>Completed</th>
                <th>Ends</th>
                <th>Action / Risk</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/vault/campaigns/${c.id}/overview`} className="cl-name">
                      {c.name}
                    </Link>
                    <span className="cl-brand">{c.brand}</span>
                  </td>
                  <td>{c.type}</td>
                  <td>
                    <span className={`ga-badge ga-badge--${c.status === "Completed" ? "green" : statusTone(c.status)}`}>{c.status === "Shortlist completed" ? "Shortlist" : c.status}</span>
                  </td>
                  <td>
                    <ManagerCell campaignId={c.id} campaignName={c.name} managers={(mgrs.data || {})[c.id]} onChange={mgrs.reload} />
                  </td>
                  <td>{c.applied}</td>
                  <td>{c.approved}</td>
                  <td>
                    <div className="cl-prog">
                      <span className="ga-bar">
                        <i style={{ width: `${pct(c.done, c.approved)}%` }} />
                      </span>
                      <small>
                        {c.done}/{c.approved}
                      </small>
                    </div>
                  </td>
                  <td>{c.ends}</td>
                  <td>
                    <Link href={`/vault/campaigns/${c.id}/overview`} className="cl-open">
                      Open workspace →
                    </Link>
                    <Link href={`/vault/campaigns/new/basics?edit=${c.id}`} className="cl-edit">
                      ✏️ Edit
                    </Link>
                    <SheetCell campaignId={c.id} campaignName={c.name} info={(sheets.data || {})[c.id]} onChange={sheets.reload} />
                    <span className="cl-risk">{c.risk}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && emptyMsg && <p className="cl-empty">{isMgr && !q.trim() && !loading && !error ? "No campaigns are assigned to you yet. Create one, or ask a Super Admin to add you to one." : emptyMsg}</p>}
          <CtStyle />
          {error && (
            <p className="cl-empty">
              {errText(error)}{" "}
              <button type="button" className="cl-retry" onClick={() => reload()}>
                Retry
              </button>
            </p>
          )}
        </div>

        {/* Mobile: cards */}
        <div className="cl-cards">
          {rows.map((c) => (
            <Link key={c.id} href={`/vault/campaigns/${c.id}/overview`} className="cl-card">
              <div className="cl-card__top">
                <div>
                  <p className="cl-name">{c.name}</p>
                  <span className="cl-brand">
                    {c.brand} · {c.type}
                  </span>
                </div>
                <span className={`ga-badge ga-badge--${c.status === "Completed" ? "green" : statusTone(c.status)}`}>{c.status === "Shortlist completed" ? "Shortlist" : c.status}</span>
              </div>
              <div className="cl-card__nums">
                <span>
                  <b>{c.applied}</b> creators
                </span>
                <span>
                  <b>{c.approved}</b> approved
                </span>
                <span>
                  Ends <b>{c.ends}</b>
                </span>
                {((mgrs.data || {})[c.id] || [])[0] && (
                  <span>
                    👤 <b>{((mgrs.data || {})[c.id] || [])[0].name}</b>
                  </span>
                )}
              </div>
              <div className="cl-prog">
                <span className="ga-bar">
                  <i style={{ width: `${pct(c.done, c.approved)}%` }} />
                </span>
                <small>
                  {c.done}/{c.approved}
                </small>
              </div>
              <div className="cl-card__foot">
                <span className="cl-risk">{c.risk}</span>
                <span className="cl-open">Open workspace →</span>
              </div>
            </Link>
          ))}
          {!rows.length && <p className="cl-empty">{error ? errText(error) : emptyMsg}</p>}
        </div>
      </section>

      <style>{`
        .cl { padding: 22px 22px 26px; }
        .cl-bar { display: flex; align-items: center; gap: 9px; margin-bottom: 20px; }
        .cl-search { width: 270px; flex-shrink: 0; height: 43px; }
        .cl-search::placeholder { color: #757575; }
        .cl-tabs { flex-wrap: nowrap; }
        .cl-tabs .ga-tab { height: 37px; }
        .cl-tabs .ga-tab:not(.is-on) { color: #67718a; }
        .cl-wrap { overflow-x: auto; }
        .cl-table { font-size: 13px; }
        .cl-table th { background: none; padding: 14px 10px 13px; }
        .cl-table td { padding: 15px 10px 14px; height: 69.5px; }
        .cl-table th:first-child, .cl-table td:first-child { padding-left: 11px; }
        .cl-name { display: block; font-size: 13px; font-weight: 800; color: var(--ad-ink); }
        a.cl-name:hover { color: var(--ad-primary); }
        .cl-brand { display: block; margin-top: 6px; font-size: 11px; font-weight: 500; color: #9aa1b3; }
        .cl-prog { display: flex; flex-direction: column; gap: 3px; width: 116px; }
        .cl-prog .ga-bar { height: 6px; background: #eceef6; }
        .cl-prog small { font-size: 12px; color: var(--ad-muted); }
        .cl-open { display: block; font-size: 13px; font-weight: 800; color: #6151ea; }
        .cl-edit { display: inline-block; margin-top: 3px; font-size: 12px; font-weight: 800; color: #8a8f9c; }
        .cl-edit:hover { color: #6151ea; }
        .cl-open:hover { color: var(--ad-primary-2); }
        .cl-risk { display: block; margin-top: 5px; font-size: 12px; color: var(--ad-muted); }
        .cl-empty { padding: 30px 10px; text-align: center; font-size: 13px; color: var(--ad-muted); }
        .cl-cards { display: none; }
        .cl-retry { border: 0; background: none; padding: 0; font-weight: 800; color: var(--ad-primary); }

        @media (max-width: 1023px) {
          .cl-bar { flex-direction: column; align-items: stretch; }
          .cl-search { width: 100%; }
          .cl-tabs { overflow-x: auto; scrollbar-width: none; }
        }
        @media (max-width: 640px) {
          .cl { padding: 14px; }
          .cl-wrap { display: none; }
          .cl-cards { display: flex; flex-direction: column; gap: 10px; }
          .cl-card { display: flex; flex-direction: column; gap: 12px; padding: 14px; border-radius: 14px; border: 1px solid var(--ad-line); }
          .cl-card__top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
          .cl-card__nums { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12px; color: var(--ad-muted); }
          .cl-card__nums b { color: var(--ad-ink); font-weight: 700; }
          .cl-card .cl-prog { width: 100%; }
          .cl-card__foot { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding-top: 10px; border-top: 1px solid var(--ad-line); }
          .cl-card__foot .cl-risk { margin: 0; }
        }
      `}</style>
    </AdminShell>
  );
}
