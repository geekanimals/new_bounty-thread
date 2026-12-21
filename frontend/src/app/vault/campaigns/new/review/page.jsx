"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Wizard, { useDraft, saveCampaign } from "@/components/admin/campaign/Wizard";

/* Figma: New campaign — 5 Review */
export default function NewCampaignReview() {
  const router = useRouter();
  const { d, set, clear } = useDraft();
  const [done, setDone] = useState("");
  const [err, setErr] = useState("");
  const n = (k) => Number(d[k]) || 0;
  const plural = (v, one, many) => `${v} ${v === 1 ? one : many}`;
  const parts = [n("reels") && plural(n("reels"), "Reel", "Reels"), n("stories") && plural(n("stories"), "Story", "Stories"), n("posts") && plural(n("posts"), "Post", "Posts"), n("carousels") && plural(n("carousels"), "Carousel", "Carousels"), n("googleReviews") && plural(n("googleReviews"), "Google review", "Google reviews"), n("districtReviews") && plural(n("districtReviews"), "District review", "District reviews")].filter(Boolean);

  // har check / line → us step ka link, jis field mein kami hai us par cursor (?focus=)
  const eq = d.editId ? `edit=${d.editId}&` : "";
  const to = (step, f) => `/vault/campaigns/new/${step}?${eq}focus=${f}`;
  const pickable = (d.type === "Barter" || d.type === "Barter + Paid") && !!d.multiProducts;
  const prodList = pickable ? (Array.isArray(d.products) ? d.products : []).filter((x) => String(x.name || "").trim()) : [];
  const giftOnly = d.type === "Barter" && d.subtype === "pr_package" && parts.length === 0;
  const inrS = (v) => "₹" + Number(v).toLocaleString("en-IN");
  const feeLine =
    (d.feeMode || "fixed") === "fixed"
      ? `🔒 fixed fee ${Number(d.feeFixed) > 0 ? inrS(d.feeFixed) : "₹—"} per creator${Number(d.feeAdvance) > 0 ? ` (${d.feeAdvance}% advance)` : ""}`
      : d.feeMode === "quote"
      ? `💬 creators quote their fee${Number(d.feeMin) > 0 || Number(d.feeMax) > 0 ? ` (${Number(d.feeMin) > 0 ? inrS(d.feeMin) : "any"} – ${Number(d.feeMax) > 0 ? inrS(d.feeMax) : "any"})` : ""} · you negotiate and finalise`
      : "each creator's fee is set in Payments";
  const checks = [
    { t: "Campaign name and brand", ok: !!(d.name.trim() && d.brand.trim()), href: to("basics", !d.name.trim() ? "name" : "brand"), fix: !d.name.trim() ? "Add the campaign name" : "Add the brand" },
    giftOnly
      ? { t: "PR package — pure gift (no content asked; the creator is done once the package arrives)", ok: true, href: to("deliverables", "reels"), fix: "" }
      : { t: "Deliverables defined", ok: parts.length > 0, href: to("deliverables", "reels"), fix: "Add how many reels / stories / posts" },
    d.type === "Paid"
      ? { t: "Payment terms (when creators are paid)", ok: !String(d.payDue ?? "").trim() || Number(d.payDue) > 0, href: to("basics", "payDue"), fix: "Add in how many days creators are paid" }
      : d.type === "Physical visit"
      ? { t: "Place to visit", ok: !!(d.vSelf && d.vSelf.place) || (d.vVenues || []).some((v) => String(v.name || "").trim() && String(v.address || "").trim()), href: to("basics", "vMode"), fix: "Add the place name and address" }
      : prodList.length
      ? { t: "Products to pick from", ok: prodList.every((x) => /^\d+$/.test(String(x.qty ?? "").trim())), href: to("basics", "products"), fix: "Add the stock for every product" }
      : { t: "Product / payment terms", ok: !!(d.reward.trim() && d.value), href: to("deliverables", !d.reward.trim() ? "reward" : "value"), fix: !d.reward.trim() ? "Add the product / reward" : "Add the product value ₹" },
    ...(d.type === "Paid" || d.type === "Barter + Paid"
      ? [{ t: "Creator fee", ok: (d.feeMode || "fixed") !== "fixed" || Number(d.feeFixed) > 0, href: to("basics", "feeFixed"), fix: "Add the fee every creator gets" }]
      : []),
    { t: "Creative brief", ok: !!d.brief.trim(), href: to("terms", "brief"), fix: "Write what creators should shoot" },
    { t: "Tracking destination, if enabled", ok: !d.tracking || !!d.url.trim(), href: to("eligibility", d.tracking ? "url" : "tracking"), fix: "Add the shop link" },
  ];

  /* Save — public.campaigns insert/update (purana openCampaignModal). Naya campaign → seedha Bulk sheet (creators add karo) */
  const finish = async () => {
    setErr("");
    try {
      const r = await saveCampaign(d);
      const wasEdit = !!d.editId;
      clear();
      setDone(wasEdit ? "✓ Campaign saved" : d.status === "Draft" ? "✓ Saved as draft" : "✓ Campaign launched — add creators next");
      setTimeout(() => router.push(r.id ? (wasEdit ? `/vault/campaigns/${r.id}/overview` : `/vault/campaigns/${r.id}/upload`) : "/vault/campaigns"), 900);
    } catch (e) {
      setErr(e.message || "Couldn't save.");
    }
    return false;
  };

  return (
    <Wizard step={4} draft={{ d, set }} onNext={finish} error={err} nextLabel={d.editId ? "Save changes" : d.status === "Draft" ? "Save as draft" : "Launch campaign"}>
      <div className="nr-box">
        <h2>Review campaign draft</h2>
        <Link href={to("basics", "name")} className="nr-line">
          <b>{d.name.trim() || "Untitled campaign"}</b>· {d.brand.trim() || "No brand yet"} · {d.type}
        </Link>
        <Link href={to("deliverables", "reels")} className="nr-line">
          {parts.join(" · ") || (giftOnly ? "No content — pure gift" : "No deliverables")} · {n("target")} creators · {n("due")} days due after {d.type === "Physical visit" ? "the visit" : d.type === "Paid" ? "the brief" : "delivery"}
        </Link>
        {d.type === "Monthly programme" && (
          <Link href={to("basics", "mManaged")} className="nr-line">
            📅 {d.mMonths || 3} month(s){Number(d.mRenew) > 0 ? ` + ${d.mRenew} on renewal` : ""} · ₹{d.mFee || "—"} per month · pay within {d.mPayDays || 15} days after each month · {Number(d.mProducts) > 0 ? `${d.mProducts} products / month` : "no products"} · {d.mManaged === "brand" ? "Brand works directly with the creator" : "Geek manages & follows up"} · {d.mRevisions || 2} change round(s), {d.mReviewDays || 5} days to review · {d.mNotice || 15} days notice{d.mProfile !== false ? ` · dedicated ${d.mPlatform || "Instagram"} profile` : ""}
          </Link>
        )}
        {prodList.length > 0 && (
          <Link href={to("basics", "products")} className="nr-line">
            🎁 Creators pick {Math.max(1, parseInt(d.perCreator) || 1)} of {prodList.length}: {prodList.map((x) => `${x.name.trim()} (${parseInt(x.qty) || 0} in stock)`).join(", ")}
          </Link>
        )}
        {d.type === "Physical visit" ? (
          <Link href={to("basics", "vMode")} className="nr-line">
            📍 {d.vMode === "experience" ? "Experience only (no payment)" : `Visit + payment · ${d.vPayMode === "full_after" ? "full payment after the campaign" : `${d.vAdvPct || 0}% advance + balance`}`} ·{" "}
            {(d.vVenues || []).filter((v) => v.name).map((v) => v.name + (v.city ? ` (${v.city})` : "")).join(", ") || (d.vSelf && d.vSelf.place ? "Creator picks the place" : "No place added")} ·{" "}
            {{ local: "local creators only", travel_covered: "travel + stay paid", travel_own: "anyone, own cost" }[d.vReach] || ""} · {n("rights")} month(s) usage rights
          </Link>
        ) : d.type === "Paid" ? (
          <Link href={to("basics", "payDue")} className="nr-line">
            💸 Paid · no product, nothing is shipped · {feeLine} · pay within {d.payDue || 7} days after the post · {n("rights")} month(s) usage rights
          </Link>
        ) : (
          <Link href={to("deliverables", "reward")} className="nr-line">
            {d.reward.trim() || (prodList.length ? "Product: the creator's pick" : "Reward not specified")}{prodList.length ? "" : ` · ₹${d.value || "—"}`}{d.type === "Barter + Paid" ? ` · 💸 ${feeLine}` : ""} · {n("rights")} month(s) usage rights
          </Link>
        )}
        <Link href={to("basics", "startDate")} className="nr-line">
          Dates: {d.startDate || "—"} → {d.endDate || (d.deadline ? `${d.deadline} days from launch` : "—")}
          {d.type !== "Barter" && d.type !== "Monthly programme" && !(d.type === "Physical visit" && d.vMode === "experience") && ` · Budget ₹${d.budget || "—"} · pay within ${d.payDue || 7} days`}
        </Link>
        <Link href={to("eligibility", "locations")} className="nr-line">
          Eligibility:{" "}
          {[
            d.locations.trim() || "Any location",
            d.gender ? { female: "Female", male: "Male", other: "Other" }[d.gender] : "",
            d.minF || d.maxF ? `${d.minF || "0"}–${d.maxF || "∞"} followers` : "",
            d.cats ? d.cats : "",
            d.minEng ? `${d.minEng}%+ engagement` : "",
            d.ageMin || d.ageMax ? `age ${d.ageMin || "?"}–${d.ageMax || "?"}` : "",
            d.pet === "yes" ? `pet${d.petType ? ` (${d.petType})` : ""}` : d.pet === "no" ? "no pet" : "",
            d.marital ? (d.marital === "single" ? "unmarried" : "married") : "",
            d.barterOpen ? "open to barter" : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        </Link>
        <Link href={to("basics", "cover")} className="nr-line">
          Photo: {d.cover ? "added" : "stock photo"} · Files: {(Array.isArray(d.files) ? d.files : []).length}
        </Link>
        <Link href={to("eligibility", "tracking")} className="nr-line">
          Tracking: {d.tracking ? "Enabled" : "Off"}
          {d.tracking && ` · ${d.url.trim() ? "Shop URL added" : "Shop URL missing"}`}
        </Link>
      </div>

      <p className="nc-sec">Pre-launch checks</p>
      <div className="nr-checks">
        {checks.map((c) => (
          <Link key={c.t} href={c.href} className={`nr-check ${c.ok ? "" : "is-bad"}`}>
            <span className="nr-ic">{c.ok ? "✓" : "!"}</span>
            <b>
              {c.t}
              {!c.ok && <small>{c.fix} → tap to fix</small>}
            </b>
            <span className={`ga-badge ga-badge--${c.ok ? "green" : "orange"}`}>{c.ok ? "Ready · edit" : "Needs detail"}</span>
          </Link>
        ))}
      </div>
      <p className="nr-note">Saving creates the campaign for every admin; creators see it once it is Live.</p>
      {done && <div className="ga-toast">{done}</div>}

      <style>{`
        .nr-box { padding: 18px 16px 22px; border-radius: 14px; background: #f5f3ff; border: 1px solid #e3dfff; color: #6257a1; }
        .nr-box h2 { font-family: var(--ad-head); font-size: 17px; font-weight: 800; letter-spacing: -0.4px; }
        .nr-box p, .nr-line { display: block; margin-top: 14px; font-size: 14px; line-height: 1.33; color: inherit; }
        .nr-box h2 + .nr-line { margin-top: 16px; }
        .nr-line { border-radius: 8px; margin-left: -6px; padding: 2px 6px; }
        .nr-line:hover { background: #ebe7ff; color: #4b3fb5; }
        .nr-line::after { content: " ✏️"; opacity: 0; font-size: 12px; }
        .nr-line:hover::after { opacity: 1; }
        .nr-box b { font-weight: 700; }
        .nr-box + .nc-sec { margin-top: 24px; }
        .nr-checks { display: flex; flex-direction: column; gap: 9px; }
        .nr-check { display: flex; align-items: center; gap: 14px; min-height: 66px; padding: 12px 13px; border-radius: 12px; border: 1px solid var(--ad-line); }
        .nr-check { cursor: pointer; transition: border-color .15s, background .15s; }
        .nr-check:hover { border-color: #6657e9; background: #faf9ff; }
        .nr-check.is-bad { border-color: #f3dfbd; background: #fffaf2; }
        .nr-check b { flex: 1; min-width: 0; font-size: 14px; font-weight: 700; color: var(--ad-ink); }
        .nr-check b small { display: block; margin-top: 3px; font-size: 12px; font-weight: 600; color: #b26a00; }
        .nr-ic { width: 38px; height: 38px; flex-shrink: 0; border-radius: 10px; display: grid; place-items: center; background: var(--ad-soft); font-size: 19px; color: var(--ad-ink); }
        .nr-note { margin-top: 12px; font-size: 12px; color: var(--ad-muted); }
      `}</style>
    </Wizard>
  );
}
