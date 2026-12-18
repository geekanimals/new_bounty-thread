"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import BountyShell from "@/components/creator/BountyShell";
import { useSession, useCreator, useMyIg, needsMe, STAGE_TXT, STAGE_SHORT, profileProgress, homeCard, useMyCampaignRows, useOpenCampaigns, useMyProfile, useProfileRequirements, useCovers, useMyDreams, useDreamAccess, useDreamAnswers, apiCreator } from "@/services/creator";
import { getSidekick } from "@/components/creator/data";
import { ArrowRight } from "@/components/ui/Icons";
import { holdSteps } from "@/components/creator/ApplySteps";
import ForYou from "@/components/creator/ForYou";
import PushAsk from "@/components/creator/PushAsk";
import { gaEvent } from "@/lib/ga";
import { useMoodName, moodSrc, moodCls } from "@/components/creator/mood";

/* stage → chhoti line */
const stageNote = (m) => STAGE_TXT[m.stage] || String(m.stage || "").replace(/_/g, " ");
/* kitni campaign poori → level ka naam */
const DREAM_ICON = { travel: "✈️", skill: "📚", money: "💰", things: "🎁", lifestyle: "🏡" };
const levelName = (n) => (n >= 7 ? "Pro Creator" : n >= 4 ? "Star Creator" : n >= 2 ? "Rising Creator" : "New Creator");

/**
 * /creator/home — options home (My Adventure · Active Quest · 6 tiles)
 * Data: get_my_campaigns · list_open_campaigns · get_my_profile · get_profile_requirements · social_accounts
 * Level = poori hui campaigns + 1 · ring / bar = profile kitna poora (asli data)
 * "Ask <sidekick>" → site ka sidekick chat (BountyShell "bounty-rumi" event)
 */
export default function CreatorHome() {
  const [s] = useSession();
  const sk = getSidekick(s.sidekick);
  const skMood = useMoodName();
  const skImg = moodSrc(sk.img, skMood);
  const ig = useMyIg();
  const mine = useMyCampaignRows();
  const open = useOpenCampaigns();
  const prof = useMyProfile();
  const req = useProfileRequirements();
  const covers = useCovers();
  const dreamsQ = useMyDreams();
  const myDreams = (Array.isArray(dreamsQ.data) ? dreamsQ.data : []).filter((d) => d.status !== "achieved").slice(0, 3);
  const locked = !ig.loading && !ig.acct;
  // Dream Life (pilot): abhi tak Sprout ke saath socha nahi → home se seedha soch wala flow
  const dlAccess = useDreamAccess();
  const dlAns = useDreamAnswers();
  const dlInvite = !!(dlAccess.data && dlAccess.data.enabled) && !dlAns.loading && !(dlAns.data && dlAns.data.finished_at);
  const dreamsHref = dlInvite ? "/creator/dreams?think=1" : "/creator/dreams";

  const p = prof.data || {};
  const firstName = String((p.personal || {}).first_name || (p.professional || {}).display_name || ig.acct?.name || ig.acct?.username || "").split(" ")[0];
  const handle = String(ig.acct?.username || "").toLowerCase();
  const myList = (Array.isArray(mine.data) ? mine.data : []).filter((c) => !c.applied_profile || !handle || String(c.applied_profile).toLowerCase().replace(/^@/, "") === handle);
  const yours = needsMe(myList);
  // ek hi % har jagah: wahi checklist jo top bar + Profile page use karte hain (manual details samet)
  const cr = useCreator();
  const progress = cr.req ? profileProgress({ items: cr.req.items }, prof.data, !!ig.acct) : profileProgress(req.data, prof.data, !!ig.acct);
  // 🎉 profile 100% → celebration push + Analytics/Clarity (sirf jab pehle adhoora dekha tha)
  const pctNow = progress ? progress.pct : null;
  const doneNow = !!(progress && progress.complete);
  useEffect(() => {
    if (pctNow == null || !req.data || !prof.data) return;
    try {
      const before = localStorage.getItem("bty_prof_pct");
      localStorage.setItem("bty_prof_pct", doneNow ? "100" : String(pctNow));
      if (doneNow && before !== null && Number(before) < 100) {
        gaEvent("profile_complete");
        apiCreator("push_milestone", { p_key: "profile_done" });
      }
    } catch {
      /* ok */
    }
  }, [pctNow, doneNow, req.data, prof.data]);
  const pct = progress ? progress.pct : 0;
  const doneN = myList.filter((c) => ["completed", "published"].includes(String(c.stage))).length;
  const level = doneN + 1;
  const openList = open.list;
  const fresh = openList.filter((x) => !x.my_stage && !x.applications_closed).map((x) => homeCard(x, covers));

  // Active Quest — abhi ka sabse zaroori kaam (pehle wale "Next step" jaisa)
  const held = openList.find((x) => x.my_stage === "applied" && x.eligibility && x.eligibility.eligible === false && holdSteps(x.eligibility).steps > 0);
  const heldN = held ? holdSteps(held.eligibility).steps : 0;
  let act;
  if (held) act = { red: true, t: `Your application for ${held.name || "a campaign"} is on hold`, s: `${heldN || 1} quick step${heldN === 1 ? "" : "s"} left to send it to the brand.`, href: `/creator/discover/${held.campaign_id}` };
  else if (locked) act = { red: true, t: "Connect Instagram to apply", s: "Brands check your real reach when you apply.", href: "/creator/onboarding/meta" };
  else if (yours[0]) act = { red: true, t: `${yours[0].brand ? yours[0].brand + " · " : ""}${STAGE_SHORT[yours[0].stage] || yours[0].campaign || "Campaign"}`, s: stageNote(yours[0]), href: `/creator/my-campaigns/${yours[0].participation_id || yours[0].campaign_id}` };
  else if (progress && !progress.complete) act = { t: `Your profile is ${progress.pct}% complete`, s: "Brands pick complete profiles first.", href: "/creator/profile/finish" };
  else act = { t: "Complete your next campaign", s: `${fresh.length} campaign${fresh.length === 1 ? "" : "s"} open for you right now.`, href: "/creator/discover" };

  const tiles = [
    { k: "camp", icon: "🏆", t: "Campaigns", d: "Find and manage brand work", href: "/creator/discover" },
    { k: "kit", icon: "📸", t: "Media Kit", d: "Your Instagram profile and work", href: "/creator/media-kit" },
    { k: "dream", icon: "⭐", t: "My Dreams", d: dlInvite ? `Think it through with ${sk.name} 🌱` : "Your personal dream board", href: dreamsHref },
    { k: "skills", icon: "📚", t: "My Skills", d: "Build, learn and level up", href: "/creator/profile/skills" },
    { k: "journey", icon: "🏅", t: "My Journey", d: "Achievements and milestones", href: "/creator/dreams#journey" },
    { k: "ask", icon: null, t: `Ask ${sk.name}`, d: "Get help, discover and plan", ask: true },
  ];
  const openSidekick = () => window.dispatchEvent(new Event("bounty-rumi"));

  // ring ka gol (SVG)
  const R = 26, C = 2 * Math.PI * R;

  // naam browser par (prerender ke baad)
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  return (
    <BountyShell tone="forest">
      <title>Home — Bounty</title>

      <div className="hh-hi">
        <img src={skImg} alt="" className={`hh-hi__sk ${moodCls(skMood)}`} />
        <div>
          <h1>Hey {ready && firstName ? firstName : "creator"}! 👋</h1>
          <p>Ready for your next adventure?</p>
        </div>
      </div>

      {/* My Adventure */}
      {/* My Adventure → wahi Profile page jo neeche ka Profile tab kholta hai (wahan "x% complete — tap to finish" checklist tak le jaata hai) */}
      <Link href="/creator/profile" className="hh-card hh-adv">
        <span className="hh-adv__icon" aria-hidden>🌿</span>
        <span className="hh-adv__mid">
          <strong>My Adventure</strong>
          <small>
            Level {level} · {levelName(doneN)}
          </small>
          <span className="hh-bar" aria-label={`Profile ${pct}% complete`}>
            <i style={{ width: `${pct}%` }} />
          </span>
          <small className="hh-adv__sub">Profile {pct}% complete</small>
        </span>
        <img src={skImg} alt="" className={`hh-adv__sk ${moodCls(skMood)}`} />
        <span className="hh-ring" aria-hidden>
          <svg viewBox="0 0 64 64" width="64" height="64">
            <circle cx="32" cy="32" r={R} className="hh-ring__bg" />
            <circle cx="32" cy="32" r={R} className="hh-ring__fg" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} transform="rotate(-90 32 32)" />
          </svg>
          <b>{pct}%</b>
        </span>
      </Link>

      {/* Active Quest */}
      <Link href={act.href} className={`hh-card hh-quest ${act.red ? "is-red" : ""}`}>
        <span className="hh-quest__icon" aria-hidden>🧭</span>
        <span className="hh-quest__mid">
          <strong>Active Quest</strong>
          <span className="hh-quest__t">{act.t}</span>
          <small>{act.s}</small>
        </span>
        <ArrowRight size={18} />
      </Link>

      {/* 🎯 Auto-fill: campaigns that match you + unlock more (new, additive) */}
      <ForYou openList={openList} covers={covers} onApplied={() => open.reload && open.reload()} />
      <PushAsk />

      {/* Selected dreams */}
      <Link href={dreamsHref} className={`hh-card hh-dreams ${dlInvite ? "is-invite" : ""}`}>
        <span className="hh-quest__icon" aria-hidden>{dlInvite ? "🌱" : "⭐"}</span>
        <span className="hh-quest__mid">
          <strong>My Dreams</strong>
          {dlInvite && (
            <span className="hh-quest__t">
              Not sure what to dream? Let&apos;s find it with {sk.name} — quick taps, only you see it.
            </span>
          )}
          {myDreams.length ? (
            <span className="hh-dreams__row">
              {myDreams.map((d) => (
                <span key={d.dream_id} className="hh-dream">
                  {DREAM_ICON[d.category] || "✨"} {d.title}
                </span>
              ))}
            </span>
          ) : dlInvite ? null : (
            <small>Add your first dream — a trip, a skill, a money goal…</small>
          )}
        </span>
        <ArrowRight size={18} />
      </Link>

      {/* Options */}
      <div className="hh-grid">
        {tiles.map((x) =>
          x.ask ? (
            <button key={x.k} type="button" className="hh-card hh-tile" onClick={openSidekick}>
              <img src={skImg} alt="" className={`hh-tile__sk ${moodCls(skMood)}`} />
              <span>
                <strong>{x.t}</strong>
                <small>{x.d}</small>
              </span>
            </button>
          ) : (
            <Link key={x.k} href={x.href} className="hh-card hh-tile">
              <span className="hh-tile__icon" aria-hidden>
                {x.icon}
              </span>
              <span>
                <strong>{x.t}</strong>
                <small>{x.d}</small>
              </span>
            </Link>
          )
        )}
      </div>

      <style>{`
        /* ---------- Desktop / tablet (cream cards, purani theme) ---------- */
        .hh-hi { display: flex; align-items: center; gap: 14px; margin: 4px 0 18px; }
        .hh-hi__sk { width: 56px; height: 56px; border-radius: 50%; object-fit: contain; background: #fbf1dc; border: 2px solid #e8b04a; flex-shrink: 0; }
        .hh-hi h1 { margin: 0; font-family: var(--bx-serif); font-size: 30px; font-weight: 600; line-height: 1.2; color: #14231a; }
        .hh-hi p { margin: 2px 0 0; font-size: 14.5px; color: #3e4b52; }

        .hh-card { display: flex; align-items: center; gap: 14px; width: 100%; padding: 16px 18px; border-radius: 16px; background: #fbf1dc; border: 1px solid #e6d5ae; color: #14231a; text-align: left; box-shadow: 0 12px 24px -20px rgba(0,0,0,.45); transition: transform .15s ease, box-shadow .15s ease; }
        .hh-card:hover { transform: translateY(-1px); box-shadow: 0 16px 28px -18px rgba(0,0,0,.5); }
        .hh-card strong { display: block; font-family: var(--bx-serif); font-size: 18px; font-weight: 600; color: #14231a; }
        .hh-card small { display: block; font-size: 13px; line-height: 1.35; color: #3e4b52; }

        .hh-adv { background: #123524; border-color: rgba(232,176,74,.55); color: #fbf3e2; }
        .hh-adv strong { color: #fbf3e2; font-size: 20px; }
        .hh-adv small { color: #d9cdb2; }
        .hh-adv__icon { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 14px; background: rgba(251,243,226,.1); font-size: 26px; flex-shrink: 0; }
        .hh-adv__mid { flex: 1; min-width: 0; }
        .hh-bar { display: block; height: 8px; margin: 8px 0 4px; border-radius: 999px; background: rgba(251,243,226,.18); overflow: hidden; }
        .hh-bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #e8b04a, #f6d98b); }
        .hh-adv__sub { font-size: 12px !important; }
        .hh-ring { position: relative; width: 64px; height: 64px; flex-shrink: 0; }
        .hh-ring__bg { fill: none; stroke: rgba(251,243,226,.18); stroke-width: 6; }
        .hh-ring__fg { fill: none; stroke: #e8b04a; stroke-width: 6; stroke-linecap: round; transition: stroke-dashoffset .6s ease; }
        .hh-ring b { position: absolute; inset: 0; display: grid; place-items: center; font-family: var(--bx-jak); font-size: 14px; font-weight: 800; color: #fbf3e2; }

        .hh-quest { margin-top: 12px; }
        .hh-quest__icon { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 12px; background: #f3e6c6; font-size: 22px; flex-shrink: 0; }
        .hh-quest__mid { flex: 1; min-width: 0; }
        .hh-quest strong { font-size: 13px; font-family: var(--bx-jak); font-weight: 700; letter-spacing: .6px; text-transform: uppercase; color: #2e9c94; }
        .hh-quest.is-red strong { color: #c0392b; }
        .hh-quest__t { display: block; margin: 2px 0; font-family: var(--bx-serif); font-size: 17px; font-weight: 600; color: #14231a; }
        .hh-quest svg { flex-shrink: 0; color: #2e9c94; }

        .hh-adv__sk { width: 54px; height: 54px; object-fit: contain; flex-shrink: 0; filter: drop-shadow(0 6px 10px rgba(0,0,0,.35)); }
        .hh-dreams { margin-top: 12px; }
        .hh-dreams.is-invite { border: 1.5px solid #e8b04a; }
        .hh-dreams.is-invite .hh-quest__t { display: block; margin-top: 2px; }
        .hh-dreams strong { font-size: 13px; font-family: var(--bx-jak); font-weight: 700; letter-spacing: .6px; text-transform: uppercase; color: #b8452f; }
        .hh-dreams svg { flex-shrink: 0; color: #2e9c94; }
        .hh-dreams__row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
        .hh-dream { max-width: 100%; padding: 4px 10px; border-radius: 999px; background: #f3e6c6; font-size: 12.5px; font-weight: 600; color: #14231a; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .hh-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin-top: 18px; }
        .hh-tile { align-items: flex-start; min-height: 96px; cursor: pointer; font: inherit; }
        .hh-tile__icon { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 12px; background: #f3e6c6; font-size: 22px; flex-shrink: 0; }
        .hh-tile__sk { width: 44px; height: 44px; border-radius: 12px; object-fit: contain; background: #f3e6c6; flex-shrink: 0; }

        @media (max-width: 1000px) { .hh-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }

        /* ---------- Mobile (dark jungle, purani theme) ---------- */
        @media (max-width: 767px) {
          .hh-hi { margin: 2px 0 14px; }
          .hh-hi__sk { width: 48px; height: 48px; background: rgba(10,34,25,.6); }
          .hh-hi h1 { font-size: 24px; color: #fbf3e2; }
          .hh-hi p { color: #d9cdb2; }
          .hh-card { padding: 13px 14px; gap: 12px; background: rgba(10,34,25,.68); border-color: rgba(232,176,74,.45); color: #fbf3e2; }
          .hh-card strong { color: #fbf3e2; font-size: 16px; }
          .hh-card small { color: #d9cdb2; font-size: 12.5px; }
          .hh-adv { background: rgba(10,34,25,.78); border: 1.5px solid #e8b04a; }
          .hh-adv strong { font-size: 18px; }
          .hh-ring, .hh-ring svg { width: 56px; height: 56px; }
          .hh-quest__icon, .hh-tile__icon, .hh-tile__sk { background: rgba(251,243,226,.1); }
          .hh-quest strong { color: #3fd9e8; }
          .hh-quest.is-red strong { color: #f3a08f; }
          .hh-quest__t { color: #fbf3e2; font-size: 15.5px; }
          .hh-quest svg, .hh-dreams svg { color: #f6d98b; }
          .hh-dreams strong { color: #f6d98b; }
          .hh-dream { background: rgba(251,243,226,.12); color: #fbf3e2; }
          .hh-adv__sk { width: 44px; height: 44px; }
          .hh-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 12px; }
          .hh-tile { flex-direction: column; gap: 8px; min-height: 0; padding: 12px; }
          .hh-tile strong { font-size: 15px; }
        }
      `}</style>
    </BountyShell>
  );
}
