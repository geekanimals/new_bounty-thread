"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import BrandShell from "@/components/brands/BrandShell";
import { BrLoading, BrError } from "@/components/brands/BrandStates";
import { useAdsMe } from "@/services/brand/ads";
import { Target, Lock, Facebook, Instagram } from "@/components/ui/Icons";

const TABS = [
  { label: "Overview", href: "/brands/ads", also: ["/brands/ads/campaign"] },
  { label: "Create ad", href: "/brands/ads/new", prefix: true },
  { label: "Audiences", href: "/brands/ads/audiences" },
  { label: "Activity", href: "/brands/ads/activity" },
  { label: "Team access", href: "/brands/ads/team", manager: true },
  { label: "Setup", href: "/brands/ads/setup" },
];

/**
 * Ads ke saare pages ka common frame: heading + tabs + gates (Geek ne on kiya? is login ko access? setup hua?).
 * children(me, reload) — me = api.brand_ads_me. needSetup = setup ke bina page na khule.
 */
export default function AdsFrame({ title, children, needSetup = true, wide = false }) {
  const me = useAdsMe();
  const pathname = usePathname() || "";
  const d = me.data;
  const on = (t) => pathname === t.href || (t.prefix && pathname.startsWith(t.href)) || (t.also || []).some((p) => pathname.startsWith(p));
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
      <title>{`${title || "Meta Ads"} — Meta Ads — Geek OS Brand`}</title>
      <div className={`mta-frame ${wide ? "is-wide" : ""}`}>
        <p className="br-eyebrow">Social</p>
        <div className="mta-head">
          <div>
            <h1 className="br-h1">Meta Ads</h1>
            <p className="br-sub">Create and manage your Facebook &amp; Instagram ads, audiences and results — all in one place.</p>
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
          <nav className="br-tabs mta-tabs" aria-label="Meta Ads sections">
            {TABS.filter((t) => !t.manager || d.manager).map((t) => (
              <Link key={t.href} href={t.href} className={on(t) ? "is-active" : ""}>
                {t.label}
              </Link>
            ))}
          </nav>
        )}
        <div className="mta-body">{body()}</div>
      </div>
      <style>{`
        .mta-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
        .mta-acc { display: flex; gap: 8px; flex-wrap: wrap; }
        .mta-acc span { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 12px; border-radius: 999px; background: var(--br-blue-bg); color: var(--br-fb); font-size: 12px; font-weight: 700; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .mta-tabs { margin-top: 22px; }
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
