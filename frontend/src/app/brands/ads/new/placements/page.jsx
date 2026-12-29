"use client";

import Link from "next/link";
import AdsFrame, { NewSteps } from "@/components/brands/AdsFrame";
import { BrLoading, useToast } from "@/components/brands/BrandStates";
import { useDraft, FB_POSITIONS, IG_POSITIONS } from "@/services/brand/ads";

/** /brands/ads/new/placements — Step 4: kahan dikhe (auto ya khud chuno) */
export default function NewPlacements() {
  return <AdsFrame title="Create ad — Placements">{() => <Placements />}</AdsFrame>;
}

function Placements() {
  const [d, set] = useDraft();
  const [toast, say] = useToast();
  if (!d) return <BrLoading rows={3} />;
  const p = d.placements;
  const setP = (patch) => set((cur) => ({ ...cur, placements: { ...cur.placements, ...patch } }));
  const tog = (field, k) => setP({ [field]: (p[field] || []).includes(k) ? p[field].filter((x) => x !== k) : [...(p[field] || []), k] });
  const manual = p.mode === "manual";
  const ok = !manual || (p.publisher_platforms || []).length > 0;
  return (
    <>
      <NewSteps at="placements" />
      {toast}
      <div className="br-card mta-sec">
        <h3>Where your ad shows</h3>
        <div className="mta-pick">
          <button type="button" className={`mta-opt ${!manual ? "is-on" : ""}`} onClick={() => setP({ mode: "auto" })}>
            <b>Advantage+ placements (recommended)</b>
            <span>Meta shows your ad where it works best — Facebook, Instagram, Messenger and more.</span>
          </button>
          <button type="button" className={`mta-opt ${manual ? "is-on" : ""}`} onClick={() => setP({ mode: "manual" })}>
            <b>Choose placements</b>
            <span>Pick exactly where — e.g. only Instagram Reels and Stories.</span>
          </button>
        </div>
      </div>
      {manual && (
        <>
          <div className="br-card mta-sec">
            <h3>Platforms</h3>
            <div className="np-chk">
              {[["facebook", "Facebook"], ["instagram", "Instagram"], ["messenger", "Messenger"], ["audience_network", "Audience Network"]].map(([k, l]) => (
                <label key={k} className={`br-chip ${(p.publisher_platforms || []).includes(k) ? "is-on" : ""}`}>
                  <input type="checkbox" hidden checked={(p.publisher_platforms || []).includes(k)} onChange={() => tog("publisher_platforms", k)} />
                  {l}
                </label>
              ))}
            </div>
          </div>
          {(p.publisher_platforms || []).includes("facebook") && (
            <div className="br-card mta-sec">
              <h3>Facebook placements</h3>
              <p className="mta-hint">Leave all unticked to use every Facebook placement.</p>
              <div className="np-chk">
                {FB_POSITIONS.map(([k, l]) => (
                  <label key={k} className={`br-chip ${(p.facebook_positions || []).includes(k) ? "is-on" : ""}`}>
                    <input type="checkbox" hidden checked={(p.facebook_positions || []).includes(k)} onChange={() => tog("facebook_positions", k)} />
                    {l}
                  </label>
                ))}
              </div>
            </div>
          )}
          {(p.publisher_platforms || []).includes("instagram") && (
            <div className="br-card mta-sec">
              <h3>Instagram placements</h3>
              <p className="mta-hint">Leave all unticked to use every Instagram placement.</p>
              <div className="np-chk">
                {IG_POSITIONS.map(([k, l]) => (
                  <label key={k} className={`br-chip ${(p.instagram_positions || []).includes(k) ? "is-on" : ""}`}>
                    <input type="checkbox" hidden checked={(p.instagram_positions || []).includes(k)} onChange={() => tog("instagram_positions", k)} />
                    {l}
                  </label>
                ))}
              </div>
            </div>
          )}
          <div className="br-card mta-sec">
            <h3>Devices</h3>
            <p className="mta-hint">Leave both unticked for all devices.</p>
            <div className="np-chk">
              {[["mobile", "Mobile"], ["desktop", "Desktop"]].map(([k, l]) => (
                <label key={k} className={`br-chip ${(p.device_platforms || []).includes(k) ? "is-on" : ""}`}>
                  <input type="checkbox" hidden checked={(p.device_platforms || []).includes(k)} onChange={() => tog("device_platforms", k)} />
                  {l}
                </label>
              ))}
            </div>
          </div>
        </>
      )}
      <div className="mta-nav">
        <Link href="/brands/ads/new/budget" className="br-btn br-btn--ghost">← Back</Link>
        <Link href="/brands/ads/new/creative" className={`br-btn br-btn--primary ${ok ? "" : "is-disabled"}`} onClick={(e) => { if (!ok) { e.preventDefault(); say("Pick at least one platform."); } }}>Next: Your ad →</Link>
      </div>
      <style>{`
        .np-chk { display: flex; flex-wrap: wrap; gap: 8px; }
        .np-chk .br-chip { cursor: pointer; }
        .is-disabled { opacity: .55; }
      `}</style>
    </>
  );
}
