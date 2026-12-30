"use client";

import Link from "next/link";
import AdsFrame from "@/components/brands/AdsFrame";
import { useAds } from "@/services/brand/ads";
import { Instagram } from "@/components/ui/Icons";

/** /brands/ads/ugc/partnership — Partnership ads ("Paid partnership" with the creator's handle): coming soon */
export default function UgcPartnership() {
  return <AdsFrame title="Partnership ads">{() => <Soon />}</AdsFrame>;
}

function Soon() {
  const caps = useAds({ action: "caps" });
  const ready = !!(caps.data && caps.data.partnership_ready);
  return (
    <div className="br-card mta-gate ugp">
      <span className="mta-gate__ic"><Instagram size={22} /></span>
      <span className="ugp-pill">{ready ? "Almost ready" : "Coming soon"}</span>
      <h2>Partnership ads</h2>
      <p>
        Run a creator&apos;s live post as an ad from their own handle — people see it as “Paid partnership with your brand”. It usually feels more real than an ad from your Page.
      </p>
      <ul className="ugp-list">
        <li>The creator allows your brand to run their post as an ad</li>
        <li>You pick the post, budget and audience here</li>
        <li>Results show next to the creator&apos;s organic numbers</li>
      </ul>
      <p className="ugp-note">We&apos;re waiting for Meta to approve this for Geek OS. Until then, use <Link href="/brands/ads/ugc">UGC ads</Link> — the same creator videos, run from your Page.</p>
      <style>{`
        .ugp-pill { font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 999px; background: #fff4e5; color: #b45309; }
        .ugp-list { margin: 0 0 6px; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 8px; text-align: left; font-size: 13.5px; color: var(--br-text); }
        .ugp-list li::before { content: "✓ "; color: var(--br-primary); font-weight: 700; }
        .ugp-note { font-size: 13px !important; color: var(--br-muted); }
      `}</style>
    </div>
  );
}
