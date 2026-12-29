"use client";

import AdsFrame from "@/components/brands/AdsFrame";
import { BrLoading, BrError, BrEmpty } from "@/components/brands/BrandStates";
import { useAdsActivity, ADS_ACTION_LABEL } from "@/services/brand/ads";

/** /brands/ads/activity — kisne kya kiya, kab (Ads) */
export default function AdsActivity() {
  return <AdsFrame title="Activity" needSetup={false}>{() => <Activity />}</AdsFrame>;
}

function Activity() {
  const A = useAdsActivity();
  if (A.loading) return <BrLoading rows={5} />;
  if (A.error) return <BrError error={A.error} />;
  if (!A.list.length) return <BrEmpty title="Nothing yet" text="Every change made in Ads — setup, new ads, pauses, budgets, team access — shows here." />;
  return (
    <div className="br-card mta-sec">
      <h3>Activity</h3>
      <p className="mta-hint">Every change made through Bounty, newest first.</p>
      <div className="br-table-wrap">
        <table className="br-table">
          <thead><tr><th>When</th><th>Who</th><th>What</th><th>Item</th><th>Details</th></tr></thead>
          <tbody>
            {A.list.map((x, i) => (
              <tr key={i}>
                <td>{new Date(x.at).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}</td>
                <td><b>{x.who}</b></td>
                <td>{ADS_ACTION_LABEL[x.action] || x.action}</td>
                <td>{[x.type && x.type.replace(/_/g, " "), x.name].filter(Boolean).join(": ") || "—"}</td>
                <td className="aa-d">{Object.entries(x.details || {}).filter(([, v]) => v != null && v !== "").map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`).join(" · ") || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <style>{`.aa-d { white-space: normal !important; min-width: 220px; color: var(--br-muted); font-size: 12.5px; }`}</style>
    </div>
  );
}
