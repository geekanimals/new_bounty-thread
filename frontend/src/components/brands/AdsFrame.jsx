"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import BrandShell from "@/components/brands/BrandShell";
import { BrLoading, BrError } from "@/components/brands/BrandStates";
import { useEffect, useState } from "react";
import { useAdsMe, readDraft } from "@/services/brand/ads";
import { Target, Lock, Facebook, Instagram } from "@/components/ui/Icons";

// One "Ads" menu, two sections. Setup + Team access are shared (both run on the same Meta ad account).
const SECTIONS = [
  { k: "meta", label: "Meta Ads", text: "Your own ads — image, video or carousel", href: "/brands/ads" },
  { k: "ugc", label: "UGC Ads", text: "Ads made from your creators' videos", href: "/brands/ads/ugc" },
];
const TABS = {
  meta: [
    { label: "Overview", href: "/brands/ads", also: ["/brands/ads/campaign"] },
    { label: "Create ad", href: "/brands/ads/new?type=normal", match: "/brands/ads/new", prefix: true },
    { label: "Audiences", href: "/brands/ads/audiences" },
    { label: "Activity", href: "/brands/ads/activity" },
  ],
  ugc: [
    { label: "Creator videos", href: "/brands/ads/ugc" },
    { label: "My UGC ads", href: "/brands/ads/ugc/ads" },
    { label: "Partnership ads", href: "/brands/ads/ugc/partnership", soon: true },
  ],
  common: [
    { label: "Team access", href: "/brands/ads/team", manager: true },
    { label: "Setup", href: "/brands/ads/setup" },
  ],
};
const SK = "geek_ads_section";
/** Which section a page belongs to: UGC pages, a UGC draft in the create flow, else the last one opened (Setup / Team). */
function useSection(pathname) {
  const [sec, setSec] = useState(pathname.startsWith("/brands/ads/ugc") ? "ugc" : "meta");
  useEffect(() => {
    let k = "meta";
    try {
      if (pathname.startsWith("/brands/ads/ugc")) k = "ugc";
      else if (pathname.startsWith("/brands/ads/new")) {
        const t = new URLSearchParams(window.location.search).get("type");
        k = t === "normal" ? "meta" : t === "ugc" ? "ugc" : readDraft().ad_type === "ugc" ? "ugc" : "meta";
      } else if (pathname.startsWith("/brands/ads/setup") || pathname.startsWith("/brands/ads/team")) k = window.sessionStorage.getItem(SK) || "meta";
      window.sessionStorage.setItem(SK, k);
    } catch {
      /* ok */
    }
    setSec(k);
  }, [pathname]);
  return sec;
}

/**
 * Ads ke saare pages ka common frame: heading + tabs + gates (Geek ne on kiya? is login ko access? setup hua?).
 * children(me, reload) — me = api.brand_ads_me. needSetup = setup ke bina page na khule.
 */
export default function AdsFrame({ title, children, needSetup = true, wide = false }) {
  const me = useAdsMe();
  const pathname = usePathname() || "";
  const d = me.data;
  const sec = useSection(pathname);
  const on = (t) => { const h = t.match || t.href; return pathname === h || (t.prefix && pathname.startsWith(h)) || (t.also || []).some((p) => pathname.startsWith(p)); };
  const body = () => {
    if (me.loading) return <BrLoading rows={4} />;
    if (me.error) return <BrError error={{ message: (me.error && (me.error.message || me.error.msg)) || String(me.error) }} onRetry={me.reload} />;
    if (!d.enabled)
      return (
        <div className="br-card mta-gate">
          <span className="mta-gate__ic"><Lock size={22} /></span>
          <h2>Meta Ads aren&apos;t switched on for your brand yet</h2>
          <p>Run your own Facebook and Instagram ads right here — create ads, pick your audience and see results. Ask the Geek team to switch Meta Ads on for your brand.</p>
        </div>
      );
    if (!d.can_use)
      return (
        <div className="br-card mta-gate">
          <span className="mta-gate__ic"><Lock size={22} /></span>
          <h2>Your login doesn&apos;t have Meta Ads access</h2>
          <p>Ask your brand&apos;s admin to give you access from Meta Ads → Team access.</p>
        </div>
      );
    if (needSetup && !(d.setup && d.setup.account_id))
      return (
        <div className="br-card mta-gate">
          <span className="mta-gate__ic mta-gate__ic--fb"><Facebook size={22} /></span>
          <h2>Connect your Facebook &amp; Instagram first</h2>
          <p>Pick the ad account, Facebook Page and Instagram account your ads will run from. It takes a minute.</p>
          <Link href="/brands/ads/setup" className="br-btn br-btn--primary">Start setup</Link>
        </div>
      );
    return children(d, me.reload);
  };
  return (
    <BrandShell>
      <title>{`${title || "Ads"} — ${sec === "ugc" ? "UGC Ads" : "Meta Ads"} — Geek OS Brand`}</title>
      <div className={`mta-frame ${wide ? "is-wide" : ""}`}>
        <p className="br-eyebrow">Social</p>
        <div className="mta-head">
          <div>
            <h1 className="br-h1">Ads</h1>
            <p className="br-sub">Meta Ads for your own ads · UGC Ads for ads made from your creators&apos; videos — both run from your Meta ad account.</p>
          </div>
          {d && d.setup && d.setup.account_id && (
            <div className="mta-acc">
              <span><Target size={13} /> {d.setup.account_name || d.setup.account_id}</span>
              {d.setup.page_name && <span><Facebook size={13} /> {d.setup.page_name}</span>}
              {d.setup.ig_username && <span><Instagram size={13} /> @{d.setup.ig_username}</span>}
            </div>
          )}
        </div>
        {d && d.enabled && d.can_use && (
          <>
            <div className="mta-secs" role="tablist" aria-label="Ads sections">
              {SECTIONS.map((x) => (
                <Link key={x.k} href={x.href} role="tab" aria-selected={sec === x.k} className={`mta-secs__it ${sec === x.k ? "is-on" : ""}`} onClick={() => { try { window.sessionStorage.setItem(SK, x.k); } catch { /* ok */ } }}>
                  <b>{x.label}</b>
                  <span>{x.text}</span>
                </Link>
              ))}
            </div>
            <nav className="br-tabs mta-tabs" aria-label={sec === "ugc" ? "UGC Ads pages" : "Meta Ads pages"}>
              {[...TABS[sec], ...TABS.common].filter((t) => !t.manager || d.manager).map((t) => (
                <Link key={t.href} href={t.href} className={on(t) ? "is-active" : ""}>
                  {t.label}
                  {t.soon && <em className="mta-soon">Soon</em>}
                </Link>
              ))}
            </nav>
          </>
        )}
        <div className="mta-body">{body()}</div>
      </div>
      <style>{`
        .mta-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
        .mta-acc { display: flex; gap: 8px; flex-wrap: wrap; }
        .mta-acc span { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border-radius: 999px; background: var(--br-blue-bg); color: var(--br-fb); font-size: 12px; font-weight: 700; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .mta-secs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 22px; max-width: 640px; }
        .mta-secs__it { display: flex; flex-direction: column; gap: 4px; padding: 14px 18px; border-radius: 14px; border: 1.5px solid var(--br-border-2); background: #fff; text-decoration: none; transition: border-color .15s, box-shadow .15s; }
        .mta-secs__it b { font-size: 15px; font-weight: 800; color: var(--br-ink); }
        .mta-secs__it span { font-size: 12.5px; color: var(--br-muted); line-height: 1.4; }
        .mta-secs__it:hover { border-color: var(--br-primary); }
        .mta-secs__it.is-on { border-color: var(--br-primary); background: #f6f4ff; box-shadow: 0 0 0 3px rgba(103,87,245,.12); }
        .mta-tabs { margin-top: 18px; }
        .mta-soon { margin-left: 6px; font-style: normal; font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: #fff4e5; color: #b45309; vertical-align: middle; }
        @media (max-width: 560px) { .mta-secs { grid-template-columns: 1fr; } }
        .mta-body { margin-top: 24px; }
        .mta-gate { max-width: 620px; margin: 10px auto; padding: 40px 32px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 12px; }
        .mta-gate h2 { margin: 6px 0 0; font-size: 19px; font-weight: 800; color: var(--br-ink); }
        .mta-gate p { margin: 0 0 8px; font-size: 14px; line-height: 1.6; color: var(--br-muted); }
        .mta-gate__ic { width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center; background: #f1effd; color: var(--br-primary); }
        .mta-gate__ic--fb { background: var(--br-blue-bg); color: var(--br-fb); }
        .mta-sec { margin-bottom: 22px; padding: 24px; }
        .mta-sec h3 { margin: 0 0 4px; font-size: 16px; font-weight: 800; color: var(--br-ink); }
        .mta-sec > p.mta-hint { margin: 0 0 16px; font-size: 13px; color: var(--br-muted); line-height: 1.55; }
        .mta-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
        .mta-field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 14px; }
        .mta-err { margin: 12px 0 0; padding: 10px 14px; border-radius: 10px; background: #fdecec; color: #b42318; font-size: 13px; line-height: 1.5; }
        .mta-ok { margin: 12px 0 0; padding: 10px 14px; border-radius: 10px; background: #e7f6ec; color: #18794e; font-size: 13px; }
        .mta-steps { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 22px; }
        .mta-steps a, .mta-steps span { display: inline-flex; align-items: center; gap: 8px; height: 34px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--br-border-2); background: #fff; font-size: 12.5px; font-weight: 700; color: var(--br-muted); text-decoration: none; }
        .mta-steps .is-on { background: var(--br-ink); border-color: var(--br-ink); color: #fff; }
        .mta-steps .is-done { color: var(--br-green); border-color: #bfe5cc; background: #f3fbf6; }
        .mta-steps b { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; background: rgba(0,0,0,.06); font-size: 11px; }
        .mta-nav { display: flex; justify-content: space-between; gap: 12px; margin-top: 8px; }
        .mta-pick { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; }
        .mta-opt { text-align: left; padding: 16px; border-radius: 14px; border: 1.5px solid var(--br-border-2); background: #fff; cursor: pointer; font: inherit; }
        .mta-opt b { display: block; font-size: 14px; color: var(--br-ink); }
        .mta-opt span { display: block; margin-top: 4px; font-size: 12.5px; color: var(--br-muted); line-height: 1.5; }
        .mta-opt.is-on { border-color: var(--br-primary); background: #f6f4ff; box-shadow: 0 0 0 3px rgba(103,87,245,.12); }
        .mta-opt:disabled { opacity: .5; cursor: not-allowed; }
        .mta-tags { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
        .mta-tag { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 6px 0 12px; border-radius: 999px; background: #f1effd; color: #3b2fc9; font-size: 12.5px; font-weight: 600; }
        .mta-tag button { width: 20px; height: 20px; border: 0; border-radius: 50%; background: rgba(0,0,0,.08); cursor: pointer; font-size: 12px; line-height: 1; }
        .mta-tag--ex { background: #fdecec; color: #b42318; }
        .mta-sugg { margin-top: 6px; border: 1px solid var(--br-border); border-radius: 12px; background: #fff; max-height: 280px; overflow: auto; box-shadow: 0 10px 30px -18px rgba(0,0,0,.4); }
        .mta-sugg button { display: flex; justify-content: space-between; gap: 10px; width: 100%; padding: 10px 14px; border: 0; border-bottom: 1px solid var(--br-border); background: #fff; text-align: left; font: inherit; font-size: 13px; cursor: pointer; }
        .mta-sugg button:hover { background: #f7f6fe; }
        .mta-sugg small { color: var(--br-faint); white-space: nowrap; }
        .mta-pill { display: inline-flex; align-items: center; height: 22px; padding: 0 9px; border-radius: 999px; font-size: 11px; font-weight: 700; background: #eef0f5; color: #4b5563; }
        .mta-pill.is-on { background: #dcf5e7; color: #15803d; }
        .mta-pill.is-warn { background: #fff4dc; color: #a16207; }
        .mta-pill.is-bad { background: #fde2e2; color: #b91c1c; }
        @media (max-width: 640px) { .mta-sec { padding: 18px; } .mta-gate { padding: 28px 18px; } }
      `}</style>
    </BrandShell>
  );
}

/** Naya ad ke steps (har step apna page) */
export const NEW_STEPS = [
  { k: "goal", label: "Goal", href: "/brands/ads/new" },
  { k: "audience", label: "Audience", href: "/brands/ads/new/audience" },
  { k: "budget", label: "Budget & schedule", href: "/brands/ads/new/budget" },
  { k: "placements", label: "Placements", href: "/brands/ads/new/placements" },
  { k: "creative", label: "Ad", href: "/brands/ads/new/creative" },
  { k: "review", label: "Review", href: "/brands/ads/new/review" },
];
export function NewSteps({ at }) {
  const i = NEW_STEPS.findIndex((s) => s.k === at);
  return (
    <div className="mta-steps">
      {NEW_STEPS.map((s, j) => (
        <Link key={s.k} href={s.href} className={j === i ? "is-on" : j < i ? "is-done" : ""}>
          <b>{j < i ? "✓" : j + 1}</b>
          {s.label}
        </Link>
      ))}
    </div>
  );
}
