"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdsFrame from "@/components/brands/AdsFrame";
import { BrLoading, BrError, BrEmpty, useToast } from "@/components/brands/BrandStates";
import { useAds, useAdsActivity, adsCall, adMoney, adNum, adPct } from "@/services/brand/ads";
import AdsCampaignTable, { ugcMapOf } from "@/components/brands/AdsCampaignTable";
import { Plus } from "@/components/ui/Icons";

const RANGES = [
  [7, "7 days"],
  [30, "30 days"],
  [90, "90 days"],
];

/** /brands/ads/ugc/ads — UGC Ads: only the ads made from creators' videos, with results */
export default function MyUgcAds() {
  return <AdsFrame title="My UGC ads">{(me) => <List me={me} />}</AdsFrame>;
}

function List({ me }) {
  const [days, setDays] = useState(30);
  const L = useAds({ action: "list", days });
  const act = useAdsActivity();
  const [busy, setBusy] = useState("");
  const [fresh, setFresh] = useState("");
  const [toast, say] = useToast();
  useEffect(() => {
    try {
      setFresh(new URLSearchParams(window.location.search).get("new") || "");
    } catch {
      /* ok */
    }
  }, []);
  const cur = (me.setup && me.setup.currency) || "INR";
  const ugc = ugcMapOf(act.list);
  const list = ((L.data && L.data.campaigns) || []).filter((c) => ugc.has(String(c.id)));
  const sum = (k) => list.reduce((s, c) => s + (Number(c[k]) || 0), 0);
  const clicks = sum("link_clicks"), impr = sum("impressions"), spend = sum("spend");
  const flip = async (c) => {
    const to = (c.effective_status || c.status) === "ACTIVE" ? "PAUSED" : "ACTIVE";
    setBusy(c.id);
    const r = await adsCall({ action: "set_status", id: c.id, status: to, level: "campaign" });
    setBusy("");
    if (r.error) return say(r.error.message);
    say(to === "PAUSED" ? "Ad paused" : "Ad turned on");
    L.reload(true);
  };
  return (
    <>
      <div className="uga-bar">
        <div className="br-seg" role="tablist" aria-label="Date range">
          {RANGES.map(([d, l]) => (
            <button key={d} type="button" className={days === d ? "is-on" : ""} onClick={() => setDays(d)}>
              {l}
            </button>
          ))}
        </div>
        {me.can_write && (
          <Link href="/brands/ads/ugc" className="br-btn br-btn--primary">
            <Plus size={14} /> Create UGC ad
          </Link>
        )}
      </div>
      {fresh && <p className="mta-ok">Your UGC ad was created on Meta. It shows below — turn it on whenever you&apos;re ready.</p>}
      {L.loading || act.loading ? (
        <BrLoading rows={4} />
      ) : L.error ? (
        <BrError error={L.error} onRetry={() => L.reload()} />
      ) : (
        <>
          <div className="br-stats uga-stats">
            {[
              ["UGC ads", adNum(list.length)],
              ["Amount spent", adMoney(spend, cur)],
              ["Reach", adNum(sum("reach"))],
              ["Impressions", adNum(impr)],
              ["Link clicks", adNum(clicks)],
              ["CTR", adPct(impr ? (clicks / impr) * 100 : null)],
            ].map(([k, v]) => (
              <div key={k} className="br-stat">
                <p className="br-stat__label">{k}</p>
                <p className="br-stat__value">{v}</p>
              </div>
            ))}
          </div>
          <div className="br-card uga-list">
            <div className="br-card__head">
              <div>
                <p className="br-card__title">My UGC ads</p>
                <p className="br-card__sub">Ads made from your creators&apos; videos · results for the selected dates</p>
              </div>
            </div>
            {!list.length ? (
              <BrEmpty title="No UGC ads yet" text="Pick a creator's video in Creator videos and turn it into an ad — it shows here with its results.">
                {me.can_write && (
                  <Link href="/brands/ads/ugc" className="br-btn br-btn--primary">
                    <Plus size={14} /> Create UGC ad
                  </Link>
                )}
              </BrEmpty>
            ) : (
              <AdsCampaignTable list={list} me={me} cur={cur} busy={busy} onFlip={flip} ugc={ugc} showCreator />
            )}
          </div>
        </>
      )}
      {toast}
      <style>{`
        .uga-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 20px; }
        .uga-stats { margin: 0 0 22px; }
        .uga-list { padding: 22px; }
        .uga-list .br-card__head { margin-bottom: 16px; }
        .uga-bar + .mta-ok { margin: 0 0 18px; }
      `}</style>
    </>
  );
}
