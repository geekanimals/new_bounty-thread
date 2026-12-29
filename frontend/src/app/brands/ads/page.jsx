"use client";

import { useState } from "react";
import Link from "next/link";
import AdsFrame from "@/components/brands/AdsFrame";
import { BrLoading, BrError, BrEmpty, useToast } from "@/components/brands/BrandStates";
import { useAds, adsCall, adMoney, adNum, adPct, resultOf, OBJ_LABEL } from "@/services/brand/ads";
import { Plus, Pause, Play } from "@/components/ui/Icons";

const RANGES = [
  [1, "Today"],
  [7, "7 days"],
  [30, "30 days"],
  [90, "90 days"],
];
const stPill = (c) => {
  const s = c.effective_status || c.status;
  if (s === "ACTIVE") return ["Active", "is-on"];
  if (s === "PAUSED" || s === "CAMPAIGN_PAUSED" || s === "ADSET_PAUSED") return ["Paused", ""];
  if (/REVIEW|PENDING|PREAPPROVED/.test(s)) return ["In review", "is-warn"];
  if (/DISAPPROVED|WITH_ISSUES/.test(s)) return ["Needs attention", "is-bad"];
  return [String(s || "").toLowerCase().replace(/_/g, " "), ""];
};

/** /brands/ads — Ads overview: account totals + every campaign (results, spend), on / off */
export default function AdsOverview() {
  return <AdsFrame title="Overview">{(me) => <Overview me={me} />}</AdsFrame>;
}

function Overview({ me }) {
  const [days, setDays] = useState(30);
  const L = useAds({ action: "list", days });
  const [busy, setBusy] = useState("");
  const [toast, say] = useToast();
  const cur = (me.setup && me.setup.currency) || "INR";
  const flip = async (c) => {
    const to = (c.effective_status || c.status) === "ACTIVE" ? "PAUSED" : "ACTIVE";
    setBusy(c.id);
    const r = await adsCall({ action: "set_status", id: c.id, status: to, level: "campaign" });
    setBusy("");
    if (r.error) return say(r.error.message);
    say(to === "PAUSED" ? "Campaign paused" : "Campaign turned on");
    L.reload(true);
  };
  const t = (L.data && L.data.totals) || {};
  const list = (L.data && L.data.campaigns) || [];
  return (
    <>
      <div className="ao-bar">
        <div className="br-seg" role="tablist" aria-label="Date range">
          {RANGES.map(([d, l]) => (
            <button key={d} type="button" className={days === d ? "is-on" : ""} onClick={() => setDays(d)}>
              {l}
            </button>
          ))}
        </div>
        {me.can_write && (
          <Link href="/brands/ads/new" className="br-btn br-btn--primary">
            <Plus size={14} /> Create ad
          </Link>
        )}
      </div>
      {L.loading ? (
        <BrLoading rows={5} />
      ) : L.error ? (
        <BrError error={L.error} onRetry={() => L.reload()} />
      ) : (
        <>
          <div className="br-stats ao-stats">
            {[
              ["Amount spent", adMoney(t.spend, cur)],
              ["Reach", adNum(t.reach)],
              ["Impressions", adNum(t.impressions)],
              ["Link clicks", adNum(t.link_clicks)],
              ["CTR", adPct(t.ctr)],
              ["Cost per click", adMoney(t.cpc, cur)],
            ].map(([k, v]) => (
              <div key={k} className="br-stat">
                <p className="br-stat__label">{k}</p>
                <p className="br-stat__value">{v}</p>
              </div>
            ))}
          </div>
          <div className="br-card ao-list">
            <div className="br-card__head">
              <div>
                <p className="br-card__title">Campaigns</p>
                <p className="br-card__sub">{list.length} in {(L.data.account && L.data.account.name) || "your ad account"} · results for the selected dates</p>
              </div>
            </div>
            {!list.length ? (
              <BrEmpty title="No campaigns yet" text="Create your first ad — pick a goal, your audience and a budget.">
                {me.can_write && (
                  <Link href="/brands/ads/new" className="br-btn br-btn--primary">
                    <Plus size={14} /> Create ad
                  </Link>
                )}
              </BrEmpty>
            ) : (
              <div className="br-table-wrap">
                <table className="br-table">
                  <thead>
                    <tr>
                      <th>Campaign</th>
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
                      return (
                        <tr key={c.id}>
                          <td>
                            <Link href={`/brands/ads/campaign?id=${c.id}`} className="ao-name">
                              {c.name}
                            </Link>
                            <span className={`mta-pill ${sc}`}>{sl}</span>
                          </td>
                          <td>{OBJ_LABEL[c.objective] || String(c.objective || "").replace(/OUTCOME_|_/g, " ").toLowerCase()}</td>
                          <td>{c.daily_budget ? `${adMoney(c.daily_budget, cur)}/day` : c.lifetime_budget ? `${adMoney(c.lifetime_budget, cur)} total` : "—"}</td>
                          <td>
                            <b>{adNum(rv)}</b> <small className="ao-sub">{rl}</small>
                          </td>
                          <td>{adMoney(c.spend, cur)}</td>
                          <td>{adNum(c.reach)}</td>
                          <td>{adPct(c.ctr)}</td>
                          <td>{adMoney(c.cpc, cur)}</td>
                          <td>
                            {me.can_write ? (
                              <button type="button" className={`br-btn br-btn--sm ${active ? "br-btn--ghost" : "br-btn--soft"}`} disabled={busy === c.id || c.status === "DELETED"} onClick={() => flip(c)}>
                                {active ? <><Pause size={12} /> Pause</> : <><Play size={12} /> Turn on</>}
                              </button>
                            ) : (
                              <span className="ao-sub">View only</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
      {toast}
      <style>{`
        .ao-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 20px; }
        .ao-stats { margin-bottom: 22px; }
        .ao-list { padding: 22px; }
        .ao-list .br-card__head { margin-bottom: 16px; }
        .ao-name { display: block; max-width: 280px; overflow: hidden; text-overflow: ellipsis; font-weight: 700; color: var(--br-ink); text-decoration: none; margin-bottom: 4px; }
        .ao-name:hover { color: var(--br-primary); }
        .ao-sub { color: var(--br-faint); font-size: 12px; }
      `}</style>
    </>
  );
}
