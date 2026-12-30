"use client";

import { useState } from "react";
import Link from "next/link";
import AdsFrame from "@/components/brands/AdsFrame";
import { BrLoading, BrError, BrEmpty, useToast } from "@/components/brands/BrandStates";
import { useAds, useAdsActivity, adsCall, adMoney, adNum, adPct } from "@/services/brand/ads";
import AdsCampaignTable, { ugcMapOf } from "@/components/brands/AdsCampaignTable";
import { Plus } from "@/components/ui/Icons";

const RANGES = [
  [1, "Today"],
  [7, "7 days"],
  [30, "30 days"],
  [90, "90 days"],
];

/** /brands/ads — Ads overview: account totals + every campaign (results, spend), on / off */
export default function AdsOverview() {
  return <AdsFrame title="Overview">{(me) => <Overview me={me} />}</AdsFrame>;
}

function Overview({ me }) {
  const [days, setDays] = useState(30);
  const L = useAds({ action: "list", days });
  const act = useAdsActivity();
  const ugc = ugcMapOf(act.list);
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
          <Link href="/brands/ads/new?type=normal" className="br-btn br-btn--primary">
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
                  <Link href="/brands/ads/new?type=normal" className="br-btn br-btn--primary">
                    <Plus size={14} /> Create ad
                  </Link>
                )}
              </BrEmpty>
            ) : (
              <AdsCampaignTable list={list} me={me} cur={cur} busy={busy} onFlip={flip} ugc={ugc} />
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
