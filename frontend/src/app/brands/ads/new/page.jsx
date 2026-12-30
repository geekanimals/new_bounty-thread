"use client";

import { useState } from "react";
import Link from "next/link";
import AdsFrame, { NewSteps } from "@/components/brands/AdsFrame";
import { BrLoading } from "@/components/brands/BrandStates";
import { useDraft, useAds, OBJECTIVES, AD_TYPES, clearDraft } from "@/services/brand/ads";

/** /brands/ads/new — Step 1: ad type + goal + campaign name */
export default function NewGoal() {
  return <AdsFrame title="Create ad">{(me) => <Goal me={me} />}</AdsFrame>;
}

function Goal({ me }) {
  const [d, set] = useDraft();
  const [sure, setSure] = useState(false);
  const caps = useAds({ action: "caps" });
  if (!d) return <BrLoading rows={2} />;
  if (!me.can_write) return <p className="mta-err">This login can only view Ads.</p>;
  const pixel = !!(me.setup && me.setup.pixel_id);
  const partnerReady = !!(caps.data && caps.data.partnership_ready);
  const pickType = (k) => {
    if (k === d.ad_type) return;
    // UGC ads are always a video; going back to Normal keeps whatever media is already there
    if (k === "ugc") set((cur) => ({ ...cur, ad_type: "ugc", creative: { ...cur.creative, format: "video" } }));
    else set({ ad_type: k, ugc: k === "normal" ? null : d.ugc });
  };
  return (
    <>
      <NewSteps at="goal" />
      <div className="br-card mta-sec">
        <h3>What kind of ad?</h3>
        <p className="mta-hint">UGC ads use a video your creators made for your campaign — real people, real reviews.</p>
        <div className="mta-pick nty-pick">
          {AD_TYPES.map((t) => {
            const soon = t.soon && !partnerReady;
            return (
              <button key={t.k} type="button" className={`mta-opt ${d.ad_type === t.k ? "is-on" : ""} ${soon ? "is-soon" : ""}`} disabled={soon} onClick={() => pickType(t.k)}>
                <b>
                  {t.label}
                  {soon && <em className="nty-soon">Coming soon</em>}
                </b>
                <span>{t.text}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="br-card mta-sec">
        <h3>What do you want from this ad?</h3>
        <p className="mta-hint">Meta shows your ad to the people most likely to do this.</p>
        <div className="mta-pick">
          {OBJECTIVES.map((o) => (
            <button key={o.k} type="button" className={`mta-opt ${d.objective === o.k ? "is-on" : ""}`} disabled={o.pixel && !pixel} onClick={() => set({ objective: o.k })}>
              <b>{o.label}</b>
              <span>{o.text}{o.pixel && !pixel ? " Add your Pixel in Setup to use this." : ""}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="br-card mta-sec">
        <h3>Campaign name</h3>
        <p className="mta-hint">Only you see this — e.g. &quot;Diwali sale — Bengaluru&quot;.</p>
        <input className="br-input" value={d.name} maxLength={200} placeholder="Campaign name" onChange={(e) => set({ name: e.target.value })} />
      </div>
      <div className="mta-nav">
        <button type="button" className="br-btn br-btn--ghost" onClick={() => { if (!sure) { setSure(true); setTimeout(() => setSure(false), 4000); return; } clearDraft(); window.location.reload(); }}>{sure ? "Tap again — clears this ad" : "Start over"}</button>
        <Link href="/brands/ads/new/audience" className="br-btn br-btn--primary">Next: Audience →</Link>
      </div>
      <style>{`
        .nty-pick .mta-opt b { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .nty-soon { font-style: normal; font-size: 10.5px; font-weight: 700; letter-spacing: .02em; padding: 3px 8px; border-radius: 999px; background: #fff4e5; color: #b45309; }
        .mta-opt.is-soon { cursor: not-allowed; opacity: .7; }
      `}</style>
    </>
  );
}
