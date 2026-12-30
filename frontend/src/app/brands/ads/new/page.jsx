"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdsFrame, { NewSteps } from "@/components/brands/AdsFrame";
import { BrLoading } from "@/components/brands/BrandStates";
import { useDraft, OBJECTIVES, clearDraft } from "@/services/brand/ads";

/** /brands/ads/new — Step 1: ad type + goal + campaign name */
export default function NewGoal() {
  return <AdsFrame title="Create ad">{(me) => <Goal me={me} />}</AdsFrame>;
}

function Goal({ me }) {
  const [d, set] = useDraft();
  const [sure, setSure] = useState(false);
  // Meta Ads → Create ad opens ?type=normal; UGC Ads → Creator videos opens ?type=ugc (draft already filled)
  useEffect(() => {
    if (!d) return;
    const t = new URLSearchParams(window.location.search).get("type");
    if (t === "normal" && d.ad_type !== "normal") set({ ad_type: "normal", ugc: null });
  }, [!!d]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return <BrLoading rows={2} />;
  if (!me.can_write) return <p className="mta-err">This login can only view Ads.</p>;
  const pixel = !!(me.setup && me.setup.pixel_id);
  const ugc = d.ad_type === "ugc";
  return (
    <>
      <NewSteps at="goal" />
      {ugc && (
        <div className="br-card mta-sec nty-ugc">
          <div>
            <h3>UGC ad{d.ugc && d.ugc.name ? ` — ${d.ugc.name}'s video` : ""}</h3>
            <p className="mta-hint">This ad uses a creator&apos;s video from your campaign and runs from your Page. Results show in UGC Ads → My UGC ads.</p>
          </div>
          <Link href="/brands/ads/ugc" className="br-btn br-btn--ghost br-btn--sm">Pick another video</Link>
        </div>
      )}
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
        .nty-ugc { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; background: #f6f4ff; border-color: #ddd6fe; }
        .nty-ugc .mta-hint { margin: 0; }
      `}</style>
    </>
  );
}
