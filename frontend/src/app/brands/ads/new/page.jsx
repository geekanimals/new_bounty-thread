"use client";

import { useState } from "react";
import Link from "next/link";
import AdsFrame, { NewSteps } from "@/components/brands/AdsFrame";
import { BrLoading } from "@/components/brands/BrandStates";
import { useDraft, OBJECTIVES, clearDraft } from "@/services/brand/ads";

/** /brands/ads/new — Step 1: goal + campaign name */
export default function NewGoal() {
  return <AdsFrame title="Create ad">{(me) => <Goal me={me} />}</AdsFrame>;
}

function Goal({ me }) {
  const [d, set] = useDraft();
  const [sure, setSure] = useState(false);
  if (!d) return <BrLoading rows={2} />;
  if (!me.can_write) return <p className="mta-err">This login can only view Ads.</p>;
  const pixel = !!(me.setup && me.setup.pixel_id);
  return (
    <>
      <NewSteps at="goal" />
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
    </>
  );
}
