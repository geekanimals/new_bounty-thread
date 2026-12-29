"use client";

import Link from "next/link";
import AdsFrame, { NewSteps } from "@/components/brands/AdsFrame";
import { BrLoading, useToast } from "@/components/brands/BrandStates";
import { useDraft, adMoney } from "@/services/brand/ads";

const local = (d) => {
  const x = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return x.toISOString().slice(0, 16);
};

/** /brands/ads/new/budget — Step 3: budget, schedule, bid */
export default function NewBudget() {
  return <AdsFrame title="Create ad — Budget">{(me) => <Budget me={me} />}</AdsFrame>;
}

function Budget({ me }) {
  const [d, set] = useDraft();
  const [toast, say] = useToast();
  if (!d) return <BrLoading rows={3} />;
  const cur = (me.setup && me.setup.currency) || "INR";
  const life = d.budget_type === "lifetime";
  const days = d.start && d.end ? Math.max(1, Math.round((new Date(d.end) - new Date(d.start)) / 86400000)) : null;
  const okBudget = Number(d.budget) > 0 && (!life || !!d.end) && (!d.end || !d.start || new Date(d.end) > new Date(d.start));
  return (
    <>
      <NewSteps at="budget" />
      {toast}
      <div className="br-card mta-sec">
        <h3>Budget</h3>
        <p className="mta-hint">You only pay Meta for what is spent — from your ad account&apos;s own payment method.</p>
        <div className="br-seg" style={{ marginBottom: 16 }}>
          <button type="button" className={!life ? "is-on" : ""} onClick={() => set({ budget_type: "daily" })}>Daily budget</button>
          <button type="button" className={life ? "is-on" : ""} onClick={() => set({ budget_type: "lifetime" })}>Total (lifetime) budget</button>
        </div>
        <div className="mta-row">
          <label className="mta-field">
            <span className="br-label">{life ? "Total budget" : "Per day"} ({cur})</span>
            <input className="br-input" type="number" min="1" step="1" value={d.budget} onChange={(e) => set({ budget: e.target.value })} />
          </label>
        </div>
        <p className="mta-hint">
          {life ? (days ? `About ${adMoney(Number(d.budget) / days, cur)} a day for ${days} days.` : "A total budget needs an end date.") : days ? `Up to about ${adMoney(Number(d.budget) * days, cur)} over ${days} days.` : "Runs every day until you pause it (or until the end date)."}
        </p>
      </div>
      <div className="br-card mta-sec">
        <h3>Schedule</h3>
        <div className="mta-row">
          <label className="mta-field">
            <span className="br-label">Start (leave empty to start right after review)</span>
            <input className="br-input" type="datetime-local" min={local(new Date())} value={d.start} onChange={(e) => set({ start: e.target.value })} />
          </label>
          <label className="mta-field">
            <span className="br-label">End {life ? "(needed)" : "(optional)"}</span>
            <input className="br-input" type="datetime-local" min={d.start || local(new Date())} value={d.end} onChange={(e) => set({ end: e.target.value })} />
          </label>
        </div>
      </div>
      <div className="br-card mta-sec">
        <h3>Bid strategy</h3>
        <div className="mta-pick">
          <button type="button" className={`mta-opt ${d.bid_strategy !== "COST_CAP" ? "is-on" : ""}`} onClick={() => set({ bid_strategy: "LOWEST_COST_WITHOUT_CAP" })}>
            <b>Highest volume (recommended)</b>
            <span>Meta gets the most results for your budget.</span>
          </button>
          <button type="button" className={`mta-opt ${d.bid_strategy === "COST_CAP" ? "is-on" : ""}`} onClick={() => set({ bid_strategy: "COST_CAP" })}>
            <b>Cost per result goal</b>
            <span>Keep the average cost per result around your number.</span>
          </button>
        </div>
        {d.bid_strategy === "COST_CAP" && (
          <label className="mta-field" style={{ marginTop: 14, maxWidth: 280 }}>
            <span className="br-label">Cost per result goal ({cur})</span>
            <input className="br-input" type="number" min="1" value={d.bid_amount} onChange={(e) => set({ bid_amount: e.target.value })} />
          </label>
        )}
      </div>
      <div className="mta-nav">
        <Link href="/brands/ads/new/audience" className="br-btn br-btn--ghost">← Back</Link>
        <Link href="/brands/ads/new/placements" className={`br-btn br-btn--primary ${okBudget ? "" : "is-disabled"}`} onClick={(e) => { if (!okBudget) { e.preventDefault(); say(life && !d.end ? "A total budget needs an end date." : "Add a budget (and check the dates)."); } }}>Next: Placements →</Link>
      </div>
      <style>{`.is-disabled { opacity: .55; }`}</style>
    </>
  );
}
