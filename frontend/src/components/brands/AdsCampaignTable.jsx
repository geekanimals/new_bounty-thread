"use client";

import Link from "next/link";
import { adMoney, adNum, adPct, resultOf, OBJ_LABEL } from "@/services/brand/ads";
import { Pause, Play } from "@/components/ui/Icons";

export const stPill = (c) => {
  const s = c.effective_status || c.status;
  if (s === "ACTIVE") return ["Active", "is-on"];
  if (s === "PAUSED" || s === "CAMPAIGN_PAUSED" || s === "ADSET_PAUSED") return ["Paused", ""];
  if (/REVIEW|PENDING|PREAPPROVED/.test(s)) return ["In review", "is-warn"];
  if (/DISAPPROVED|WITH_ISSUES/.test(s)) return ["Needs attention", "is-bad"];
  return [String(s || "").toLowerCase().replace(/_/g, " "), ""];
};

/** Campaigns table (Ads Overview + UGC Ads → My UGC ads). ugc = Map(campaign id → { creator, handle, campaign }) */
export default function AdsCampaignTable({ list, me, cur, busy, onFlip, ugc, showCreator = false }) {
  return (
    <div className="br-table-wrap">
      <table className="br-table">
        <thead>
          <tr>
            <th>Campaign</th>
            {showCreator && <th>Creator</th>}
            <th>Goal</th>
            <th>Budget</th>
            <th>Results</th>
            <th>Spent</th>
            <th>Reach</th>
            <th>CTR</th>
            <th>CPC</th>
            <th>On / off</th>
          </tr>
        </thead>
        <tbody>
          {list.map((c) => {
            const [sl, sc] = stPill(c);
            const [rv, rl] = resultOf(c, c.objective);
            const active = (c.effective_status || c.status) === "ACTIVE" || c.status === "ACTIVE";
            const u = ugc && ugc.get(String(c.id));
            return (
              <tr key={c.id}>
                <td>
                  <Link href={`/brands/ads/campaign?id=${c.id}`} className="act-name">
                    {c.name}
                  </Link>
                  <span className={`mta-pill ${sc}`}>{sl}</span>
                  {u && !showCreator && <span className="mta-pill act-ugc">UGC</span>}
                </td>
                {showCreator && (
                  <td>
                    {u && u.creator ? (
                      <>
                        <b>{u.creator}</b>
                        <small className="act-sub act-blk">{[u.handle && `@${String(u.handle).replace(/^@/, "")}`, u.campaign].filter(Boolean).join(" · ")}</small>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                )}
                <td>{OBJ_LABEL[c.objective] || String(c.objective || "").replace(/OUTCOME_|_/g, " ").toLowerCase()}</td>
                <td>{c.daily_budget ? `${adMoney(c.daily_budget, cur)}/day` : c.lifetime_budget ? `${adMoney(c.lifetime_budget, cur)} total` : "—"}</td>
                <td>
                  <b>{adNum(rv)}</b> <small className="act-sub">{rl}</small>
                </td>
                <td>{adMoney(c.spend, cur)}</td>
                <td>{adNum(c.reach)}</td>
                <td>{adPct(c.ctr)}</td>
                <td>{adMoney(c.cpc, cur)}</td>
                <td>
                  {me.can_write ? (
                    <button type="button" className={`br-btn br-btn--sm ${active ? "br-btn--ghost" : "br-btn--soft"}`} disabled={busy === c.id || c.status === "DELETED"} onClick={() => onFlip(c)}>
                      {active ? <><Pause size={12} /> Pause</> : <><Play size={12} /> Turn on</>}
                    </button>
                  ) : (
                    <span className="act-sub">View only</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <style>{`
        .act-name { display: block; max-width: 280px; overflow: hidden; text-overflow: ellipsis; font-weight: 700; color: var(--br-ink); text-decoration: none; margin-bottom: 4px; }
        .act-name:hover { color: var(--br-primary); }
        .act-sub { color: var(--br-faint); font-size: 12px; }
        .act-blk { display: block; margin-top: 2px; }
        .act-ugc { margin-left: 6px; background: #f1effd; color: #5b21b6; }
      `}</style>
    </div>
  );
}

/** Map(campaign id → ugc info) from the Ads activity log (campaign_created with ad_type ugc) */
export function ugcMapOf(activity) {
  const m = new Map();
  (activity || []).forEach((x) => {
    if (x && x.action === "campaign_created" && x.details && x.details.ad_type === "ugc" && x.id) m.set(String(x.id), x.details.ugc || {});
  });
  return m;
}
