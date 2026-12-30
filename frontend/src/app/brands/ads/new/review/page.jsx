"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdsFrame, { NewSteps } from "@/components/brands/AdsFrame";
import { BrLoading } from "@/components/brands/BrandStates";
import { useDraft, adsCall, targetingOf, clearDraft, OBJ_LABEL, AD_TYPE_LABEL, adMoney, CTA_LIST, FB_POSITIONS, IG_POSITIONS } from "@/services/brand/ads";

const names = (L) => (L || []).map((x) => x.name).join(", ");
const pos = (L, ref) => (L || []).map((k) => (ref.find((x) => x[0] === k) || [k, k])[1]).join(", ");

/** /brands/ads/new/review — Step 6: sab ek baar dekho → publish (ya paused save) */
export default function NewReview() {
  return <AdsFrame title="Create ad — Review">{(me) => <Review me={me} />}</AdsFrame>;
}

function Review({ me }) {
  const [d, set] = useDraft();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const router = useRouter();
  if (!d) return <BrLoading rows={3} />;
  const cur = (me.setup && me.setup.currency) || "INR";
  const a = d.aud, p = d.placements, c = d.creative;
  const goodCards = (c.cards || []).filter((x) => x && x.image_hash).length;
  const okMedia = c.format === "video" ? !!c.video_id : c.format === "carousel" ? goodCards >= 2 : !!c.image_hash;
  const missing = [
    !(a.locations || []).length && "a location",
    !(Number(d.budget) > 0) && "a budget",
    !okMedia && (d.ad_type === "ugc" ? "a creator's video" : c.format === "carousel" ? "at least 2 carousel images" : "your image / video"),
    d.ad_type === "partnership" && "a Normal or UGC ad type (Partnership ads are coming soon)",
    !/^https?:\/\/\S+\.\S+/.test(c.link || "") && "your website link",
  ].filter(Boolean);
  const publish = async () => {
    setBusy(true);
    setErr("");
    const draft = {
      ad_type: d.ad_type || "normal", ugc: d.ad_type === "ugc" ? d.ugc : null,
      name: d.name, objective: d.objective, budget_type: d.budget_type, budget: Number(d.budget), start: d.start || null, end: d.end || null,
      bid_strategy: d.bid_strategy, bid_amount: d.bid_amount, advantage: !!d.advantage, targeting: targetingOf(a),
      placements: p.mode === "manual" ? p : { mode: "auto" },
      creative: { format: c.format, primary_text: c.primary_text, headline: c.headline, description: c.description, link: c.link, display_link: c.display_link, cta: c.cta,
        image_hash: c.format === "image" ? c.image_hash : "", video_id: c.format === "video" ? c.video_id : "", thumbnail: c.thumbnail || "",
        cards: c.format === "carousel" ? (c.cards || []).filter((x) => x && x.image_hash) : [] },
      status: d.status,
    };
    const r = await adsCall({ action: "create", draft });
    setBusy(false);
    if (r.error) return setErr(r.error.message);
    clearDraft();
    router.push(d.ad_type === "ugc" ? `/brands/ads/ugc/ads?new=${r.data.campaign_id}` : `/brands/ads/campaign?id=${r.data.campaign_id}&new=1`);
  };
  const Row = ({ k, v, href }) => (
    <div className="nrv-row">
      <span>{k}</span>
      <b>{v || "—"}</b>
      {href && <Link href={href}>Edit</Link>}
    </div>
  );
  return (
    <>
      <NewSteps at="review" />
      <div className="br-card mta-sec">
        <h3>Check everything</h3>
        <Row k="Ad type" v={(AD_TYPE_LABEL[d.ad_type] || "Normal ad") + (d.ad_type === "ugc" && d.ugc && d.ugc.name ? ` · ${d.ugc.name}${d.ugc.handle ? ` (@${String(d.ugc.handle).replace(/^@/, "")})` : ""}` : "")} href="/brands/ads/new" />
        <Row k="Campaign" v={d.name || "(auto name)"} href="/brands/ads/new" />
        <Row k="Goal" v={OBJ_LABEL[d.objective]} href="/brands/ads/new" />
        <Row k="Locations" v={a.locations.map((l) => l.name + (l.radius ? ` +${l.radius} km` : "")).join(", ") + (a.exclude.length ? ` · excluding ${names(a.exclude)}` : "")} href="/brands/ads/new/audience" />
        <Row k="Age & gender" v={`${a.age_min}–${a.age_max === 65 ? "65+" : a.age_max} · ${a.gender === "all" ? "All genders" : a.gender === "women" ? "Women" : "Men"}`} href="/brands/ads/new/audience" />
        <Row k="Languages" v={names(a.languages) || "All"} href="/brands/ads/new/audience" />
        <Row k="Interests / behaviours" v={[names(a.interests), names(a.behaviors), names(a.demographics)].filter(Boolean).join(" · ") || "Broad (no detailed targeting)"} href="/brands/ads/new/audience" />
        {a.narrow.length > 0 && <Row k="Must also match" v={names(a.narrow)} href="/brands/ads/new/audience" />}
        {a.exclude_interests.length > 0 && <Row k="Excluded interests" v={names(a.exclude_interests)} href="/brands/ads/new/audience" />}
        {(a.audiences.length > 0 || a.exclude_audiences.length > 0) && <Row k="Your audiences" v={[names(a.audiences) && `Include ${names(a.audiences)}`, names(a.exclude_audiences) && `Exclude ${names(a.exclude_audiences)}`].filter(Boolean).join(" · ")} href="/brands/ads/new/audience" />}
        <Row k="Advantage+ audience" v={d.advantage ? "On" : "Off"} href="/brands/ads/new/audience" />
        <Row k="Budget" v={`${adMoney(d.budget, cur)} ${d.budget_type === "lifetime" ? "total" : "per day"}${d.bid_strategy === "COST_CAP" ? ` · cost goal ${adMoney(d.bid_amount, cur)}` : ""}`} href="/brands/ads/new/budget" />
        <Row k="Schedule" v={`${d.start ? new Date(d.start).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Starts after Meta's review"} → ${d.end ? new Date(d.end).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "no end date"}`} href="/brands/ads/new/budget" />
        <Row k="Placements" v={p.mode === "manual" ? [p.publisher_platforms.join(", "), pos(p.facebook_positions, FB_POSITIONS), pos(p.instagram_positions, IG_POSITIONS), (p.device_platforms || []).join(", ")].filter(Boolean).join(" · ") : "Advantage+ (automatic)"} href="/brands/ads/new/placements" />
        <Row k="Ad" v={`${c.format === "video" ? "Video" : c.format === "carousel" ? `Carousel (${(c.cards || []).filter((x) => x && x.image_hash).length} images)` : "Image"} · ${c.headline || "no headline"} · ${(CTA_LIST.find((x) => x[0] === c.cta) || [0, ""])[1]} → ${c.link}`} href="/brands/ads/new/creative" />
        <Row k="Runs from" v={[me.setup.page_name, me.setup.ig_username && `@${me.setup.ig_username}`].filter(Boolean).join(" · ")} />
      </div>
      <div className="br-card mta-sec">
        <h3>When it&apos;s created</h3>
        <div className="mta-pick">
          <button type="button" className={`mta-opt ${d.status === "ACTIVE" ? "is-on" : ""}`} onClick={() => set({ status: "ACTIVE" })}>
            <b>Publish now</b>
            <span>Goes to Meta&apos;s review and starts running once approved (spends your budget).</span>
          </button>
          <button type="button" className={`mta-opt ${d.status !== "ACTIVE" ? "is-on" : ""}`} onClick={() => set({ status: "PAUSED" })}>
            <b>Save as paused</b>
            <span>Create everything but keep it off — turn it on later from Overview.</span>
          </button>
        </div>
        {err && <p className="mta-err">{err}</p>}
        {err && /payment method|billing/i.test(err) && (
          <p className="mta-hint">
            Meta needs a payment method on your ad account before it creates any ad (even a paused one). Add a card or UPI / prepaid funds in{" "}
            <a href={`https://business.facebook.com/billing_hub/payment_settings?asset_id=${String((me.setup && me.setup.account_id) || "").replace(/^act_/, "")}`} target="_blank" rel="noreferrer">Meta Billing &amp; payments ↗</a>
            , then tap Create again. Meta charges your ad account directly — any card OTP comes from your bank on Meta&apos;s page.
          </p>
        )}
        {missing.length > 0 && <p className="mta-err">Add {missing.join(", ")} before creating — use Edit on that row.</p>}
      </div>
      <div className="mta-nav">
        <Link href="/brands/ads/new/creative" className="br-btn br-btn--ghost">← Back</Link>
        <button type="button" className="br-btn br-btn--primary" disabled={busy || missing.length > 0} onClick={publish}>
          {busy ? "Creating on Meta…" : d.status === "ACTIVE" ? "Publish ad" : "Create (paused)"}
        </button>
      </div>
      <style>{`
        .nrv-row { display: grid; grid-template-columns: 180px 1fr auto; gap: 14px; padding: 12px 0; border-bottom: 1px solid var(--br-border); font-size: 13.5px; align-items: baseline; }
        .nrv-row:last-child { border-bottom: 0; }
        .nrv-row span { color: var(--br-muted); }
        .nrv-row b { font-weight: 600; color: var(--br-ink); word-break: break-word; }
        .nrv-row a { font-size: 12.5px; font-weight: 700; color: var(--br-primary); }
        @media (max-width: 640px) { .nrv-row { grid-template-columns: 1fr auto; } .nrv-row span { grid-column: 1 / -1; } }
      `}</style>
    </>
  );
}
