"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import BountyShell from "@/components/creator/BountyShell";
import CampaignCard from "@/components/creator/CampaignCard";
import { RumiTip } from "@/components/creator/OnboardShell";
import Link from "next/link";
import { useSession, useMyIg, useJoinGate, useOpenCampaigns, useCovers, campaignCard, kindOf, isCeleb, pendingApply, markStayOn, errText } from "@/services/creator";
import { getSidekick } from "@/components/creator/data";
import { ChevronDown } from "@/components/ui/Icons";
import { holdSteps, CSS as AS_CSS } from "@/components/creator/ApplySteps";

const FILTERS = [
  { key: "for", label: "For you" },
  { key: "all", label: "All" },
  { key: "paid", label: "Paid" },
  { key: "barter", label: "Barter" },
  { key: "both", label: "Paid + Barter" },
  { key: "visit", label: "📍 Visit" },
];
const FIRST = 6;

// Har type apne filter mein: Paid = sirf paid, Barter = sirf barter (story nahi), Paid + Barter = sirf barter_paid
const match = (f, x) => {
  const t = kindOf(x);
  if (f === "paid") return t === "paid";
  if (f === "barter") return t === "barter" && !isCeleb(x);
  if (f === "both") return t === "barter_paid";
  if (f === "visit") return t === "visit";
  return true;
};
// "For you": jo campaign creator ke liye pakka nahi hai (bhara hua data brand ki shart se match nahi — followers, shehar,
// gender, umar…) wo yahan nahi. Sirf missing details wali dikhti hain (bharne par mil sakti hai). Apply ki hui hamesha dikhe.
const OUT = ["ineligible", "rejected", "brand_declined", "dropped"];
const fitsMe = (x) => {
  if (x.my_stage && !OUT.includes(String(x.my_stage))) return true;
  if (OUT.includes(String(x.my_stage || ""))) return false;
  const el = x.eligibility;
  if (!el || el.eligible !== false) return true;
  return holdSteps(el).mismatch.length === 0;
};

/**
 * /creator/discover — "Made for your world": saari open campaigns (Supabase), filter ke saath.
 * Instagram/WhatsApp abhi connect nahi (my_join_status) → public list sirf dekhne ke liye, Apply par Instagram maangte hain.
 */
export default function Discover() {
  const router = useRouter();
  const [s] = useSession();
  const gate = useJoinGate();
  const locked = gate.locked;
  const sk = getSidekick(s.sidekick);
  const ig = useMyIg();
  // "For you" sirf Instagram connect ke baad (tab hi asli fit pata chalta hai) — tab tak "All"
  const noIg = !ig.loading && !ig.acct;
  const [pick, setF] = useState("for");
  const f = noIg && pick === "for" ? "all" : pick;
  const [shown, setShown] = useState(FIRST);
  const covers = useCovers();
  const { loading, list: rows, error, reload } = useOpenCampaigns({ publicList: locked, skip: gate.loading });

  // guest ne login se pehle Apply dabaya tha → wahi campaign kholo (purane applyHandoff)
  // (id yahan nahi mitate — campaign page usi se pehchaan kar apne aap apply karta hai, phir wahi hatata hai)
  useEffect(() => {
    const id = pendingApply();
    if (!id) return;
    markStayOn(id);
    router.push(`/creator/discover/${encodeURIComponent(id)}`);
  }, [router]);

  const list = useMemo(() => rows.filter((x) => match(f, x) && (f !== "for" || locked || fitsMe(x))).map((x) => campaignCard(x, covers)), [rows, f, covers, locked]);
  const hiddenRows = f === "for" && !locked ? rows.filter((x) => !fitsMe(x)) : [];
  const hidden = hiddenRows.length;
  // sabse zyada kaunsi shart rok rahi hai (followers, shehar…) — "Oops" box mein
  const why = useMemo(() => {
    const m = {};
    hiddenRows.forEach((x) => holdSteps(x.eligibility || {}).mismatch.forEach((c) => {
      const k = String(c.key || c.need);
      if (!m[k]) m[k] = { need: c.need, have: c.have, n: 0 };
      m[k].n += 1;
    }));
    return Object.values(m).sort((a, b) => b.n - a.n).slice(0, 3);
  }, [hiddenRows.length, rows]);

  return (
    <BountyShell tone="forest">
      <title>Discover — Bounty</title>

      <h1 className="dc-title">Made for your world.</h1>
      <p className="dc-sub">Campaigns that match your style</p>

      <div className="dc-filters" data-scroll>
        {FILTERS.filter((x) => !(noIg && x.key === "for")).map((x) => (
          <button
            key={x.key}
            type="button"
            className={`dc-pill ${f === x.key ? "is-on" : ""}`}
            onClick={() => {
              setF(x.key);
              setShown(FIRST);
            }}
          >
            {x.label}
          </button>
        ))}
      </div>

      {(locked || noIg) && (
        <div className="dc-lock">
          <span aria-hidden="true">📸</span>
          <p>Connect Instagram to unlock <b>For you</b> — campaigns picked for your profile. Meanwhile, explore everything.</p>
          <Link href="/creator/onboarding/meta">Connect</Link>
        </div>
      )}

      {gate.loading || loading ? (
        <p className="dc-empty">Loading campaigns…</p>
      ) : error ? (
        <p className="dc-empty">
          Couldn&apos;t load campaigns — {errText(error)}{" "}
          <button type="button" className="dc-retry" onClick={() => reload()}>
            Retry
          </button>
        </p>
      ) : list.length === 0 && hidden ? (
        <div className="as as--no dc-nofit">
          <p className="as-h">😕 No campaign fits your profile right now</p>
          <p className="as-sub">
            {hidden} open campaign{hidden === 1 ? " needs" : "s need"} something your profile doesn&apos;t match yet:
          </p>
          <ul className="as-list">
            {why.map((c) => (
              <li key={c.need} className="as-row as-row--no">
                <span>
                  <b>
                    {c.need}
                    {c.n > 1 ? ` · ${c.n} campaigns` : ""}
                  </b>
                  <small>{c.have}</small>
                </span>
              </li>
            ))}
          </ul>
          <button type="button" className="as-cta" onClick={() => { setF("all"); setShown(FIRST); }}>
            See all campaigns anyway →
          </button>
          <Link href="/creator/dreams" className="as-cta">
            Meanwhile, plan your dreams →
          </Link>
          <style>{AS_CSS}</style>
        </div>
      ) : list.length === 0 ? (
        <p className="dc-empty">{hidden ? "No open campaign matches your profile right now — new ones are added every week. You can still look at all campaigns in the other filters." : rows.length ? "Nothing here right now — try another filter." : "No campaigns are open right now. New ones will show up here."}</p>
      ) : (
        <>
        {hidden > 0 && (
          <p className="dc-hint">
            Showing campaigns that fit your profile. {hidden} more need{hidden === 1 ? "s" : ""} something your profile doesn&apos;t match —{" "}
            <button type="button" className="dc-retry" onClick={() => { setF("all"); setShown(FIRST); }}>
              see all
            </button>
          </p>
        )}
        <div className="dc-grid">
          {list.slice(0, shown).map((c) => (
            <CampaignCard
              key={c.id}
              c={c}
              href={`/creator/discover/${c.id}`}
              locked={locked}
              applied={!locked && !!c.myStage}
              mobile="dark"
            />
          ))}
        </div>
        </>
      )}

      {shown < list.length && (
        <div className="dc-more">
          <button type="button" className="bx-btn bx-btn--ghost" onClick={() => setShown(list.length)}>
            Load more <ChevronDown size={14} />
          </button>
        </div>
      )}

      <RumiTip
        className="dc-rumi"
        name={sk.name}
        img={sk.img}
        text={locked ? "Explore freely — tap Apply on any campaign, I'll guide you through the rest." : list.length === 0 && hidden ? "New campaigns are added every week — I'll tell you when one fits you." : "Found one you like? Tap Apply — I'll guide you through the rest."}
      />

      <style>{`
        /* Desktop (Figma: 2 · Discover campaigns) */
        .dc-title { margin: 12px 0 0; text-align: center; font-family: var(--bx-serif); font-size: 34px; font-weight: 600; letter-spacing: -0.3px; line-height: 1.2; color: #14231a; }
        .dc-sub { margin: 4px 0 0; text-align: center; font-size: 14px; color: #3e4b52; }
        .dc-hint { margin: -8px 0 16px; text-align: center; font-size: 13px; color: #d9cdb2; }
        .dc-nofit { max-width: 520px; margin: 0 auto 18px; padding: 18px 18px 16px; border-radius: 16px; background: #3d3326; border: 1px solid rgba(232,176,74,.35); box-shadow: 0 16px 30px -22px rgba(0,0,0,.6); }
        .dc-nofit .as-cta { display: block; width: 100%; margin-top: 12px; padding: 0; border: 0; background: none; cursor: pointer; font-family: var(--bx-jak); font-size: 13.5px; font-weight: 700; text-align: center; text-decoration: underline; color: #f6d98b; }
        .dc-filters { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin: 22px 0 22px; }
        .dc-filters::-webkit-scrollbar { display: none; }
        .dc-pill { flex-shrink: 0; height: 38px; padding: 0 18px; border-radius: 999px; border: 1px solid #e2d3b0; background: #fffaf0; font-size: 15px; font-weight: 500; color: #14231a; }
        .dc-pill.is-on { background: #123524; border-color: #123524; color: #fbf3e2; }
        .dc-lock { display: flex; align-items: center; gap: 10px; width: fit-content; max-width: 100%; margin: -6px auto 22px; padding: 8px 8px 8px 14px; border-radius: 14px; background: rgba(20,35,26,.86); border: 1px solid rgba(232,176,74,.5); }
        .dc-lock span { font-size: 16px; }
        .dc-lock p { margin: 0; font-size: 11.5px; font-weight: 500; color: #fbf3e2; line-height: 1.35; }
        .dc-lock a { flex-shrink: 0; display: inline-flex; align-items: center; height: 30px; padding: 0 14px; border-radius: 999px; border: 1.5px solid #3fd9e8; font-family: var(--bx-jak); font-size: 12px; font-weight: 700; color: #fbf3e2; }
        .dc-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px; }
        .dc-empty { margin: 30px auto; text-align: center; font-size: 14px; color: #3e4b52; }
        .dc-retry { border: 0; background: none; padding: 0; font: inherit; font-weight: 700; text-decoration: underline; color: inherit; cursor: pointer; }
        .dc-more { display: flex; justify-content: center; margin-top: 22px; }
        .dc-rumi { display: flex; align-items: center; justify-content: center; gap: 10px; margin-top: 24px; }
        .dc-rumi img { width: 56px; height: 56px; object-fit: contain; }
        .dc-rumi p { margin: 0; max-width: 250px; padding: 10px 14px; border-radius: 16px; background: #fffdf6; border: 1px solid #e2d3b0; font-family: var(--bx-serif); font-style: italic; font-size: 13.5px; line-height: 1.4; color: #14231a; box-shadow: 0 8px 20px -14px rgba(0,0,0,.45); }
        .dc-rumi b { font-style: normal; font-weight: 700; color: #b8452f; }

        @media (max-width: 1100px) { .dc-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        /* Mobile (Figma: dark jungle) */
        @media (max-width: 767px) {
          .dc-title { margin-top: 12px; font-size: 34px; color: #fbf3e2; }
          .dc-sub { color: #d9cdb2; }
          .dc-filters { justify-content: flex-start; margin: 18px -16px 18px; padding: 0 16px; }
          .dc-pill { height: 38px; padding: 0 18px; font-size: 14px; background: transparent; border: 1.5px solid rgba(246,217,139,.6); color: #fbf3e2; }
          .dc-pill.is-on { background: rgba(34,184,230,.14); border-color: #2bc0e4; color: #fbf3e2; }
          .dc-lock { margin: 0 0 16px; width: 100%; }
          .dc-empty { color: #fbf3e2; }
          .dc-grid { grid-template-columns: minmax(0, 1fr); gap: 14px; }
          .dc-rumi p { font-size: 12.5px; }
        }
      `}</style>
    </BountyShell>
  );
}
