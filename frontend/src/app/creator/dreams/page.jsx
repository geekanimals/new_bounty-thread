"use client";

import { Fragment, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import BountyShell from "@/components/creator/BountyShell";
import { useMyIg, useMyCampaignRows, useMyProfile, useProfileRequirements, profileProgress, useMyDreams, saveDream, deleteDream, errText, useSession, useDreamAccess, useDreamAnswers, useJoinGate, useOpenCampaigns, useCovers, useCampaignFlows, coverOf } from "@/services/creator";
import { DREAM_BRANDS, getSidekick } from "@/components/creator/data";
import DreamThink from "@/components/creator/dreamlife/DreamThink";
import DreamCampaigns from "@/components/creator/dreamlife/DreamCampaigns";
import { campaignsFor, picksForJoy, earnPlan, FEE_DATA } from "@/components/creator/dreamlife/match";
import { dreamImg } from "@/components/creator/dreamlife/media";
import { RumiTip } from "@/components/creator/OnboardShell";
import { holdSteps } from "@/components/creator/ApplySteps";
import { ArrowRight, Close } from "@/components/ui/Icons";

/* sapno ke type — photo hamari theme ke public/creator se */
const CATS = [
  { k: "travel", icon: "✈️", t: "Travel", img: "/creator/cat-travel.jpg", ph: "e.g. See the cherry blossoms in Japan" },
  { k: "skill", icon: "📚", t: "Skills", img: "/creator/cat-education.jpg", ph: "e.g. Learn video editing" },
  { k: "money", icon: "💰", t: "Money", img: "/creator/cat-lifestyle.jpg", ph: "e.g. Earn ₹50,000 from collabs" },
  { k: "things", icon: "🎁", t: "Things", img: "/creator/cat-tech.jpg", ph: "e.g. Buy a new camera" },
  { k: "lifestyle", icon: "🏡", t: "Lifestyle", img: "/creator/cat-home.jpg", ph: "e.g. Set up my own studio corner" },
];
const catOf = (k) => CATS.find((c) => c.k === k) || CATS[0];
const CHEERS = ["Big dreams start small ✨", "Step by step 👣", "I can do this 💪", "Every collab gets me closer 🌱", "Dream it. Plan it. Do it.", "My future is bright ☀️"];
const STATUS = { dreaming: "Dreaming", working: "Working on it", achieved: "Achieved 🎉" };
const ORDER = ["applied", "eligible", "shortlisted", "sent_to_brand", "brand_confirmed", "accepted", "contract_sent", "contract_signed", "address_confirmed", "product_sent", "content_created", "content_submitted", "changes_requested", "content_approved", "published", "completed"];
const at = (st) => ORDER.indexOf(String(st || ""));
const fmtD = (d) => (d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");
const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
// Discover ke "For you" jaisa: jo campaign creator ke profile se pakka match nahi (followers, shehar, gender…) wo sujhav mein nahi
const OUT = ["ineligible", "rejected", "brand_declined", "dropped"];
const fitsMe = (x) => {
  if (x.my_stage) return !OUT.includes(String(x.my_stage));
  const el = x.eligibility;
  if (!el || el.eligible !== false) return true;
  return holdSteps(el).mismatch.length === 0;
};
const blank = (k = "travel") => ({ category: k, title: "", note: "", target_date: "", target_amount: "", status: "dreaming", steps: [] });

/**
 * /creator/dreams — My Dreams (Dream Board + My Journey)
 * Dreams: api.my_dreams / save_dream / delete_dream · Dream brands: profile (api.upsert_dream_brand)
 * Journey badges asli data se: Instagram, profile %, campaigns ki stage, dreams
 */
const noSub = () => () => {};
const readThink = () => {
  try {
    return new URLSearchParams(window.location.search).get("think") === "1";
  } catch {
    return false;
  }
};

export default function MyDreams() {
  const dreams = useMyDreams();
  const ig = useMyIg();
  const mine = useMyCampaignRows();
  const prof = useMyProfile();
  const req = useProfileRequirements();

  const list = Array.isArray(dreams.data) ? dreams.data : [];
  const [filter, setFilter] = useState("all");
  const [edit, setEdit] = useState(null); // form khula ho to dream object
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [local, setLocal] = useState({}); // dream_id → turant dikhane wala badlav (steps / status)
  const [openId, setOpenId] = useState(null); // board par khula sapna
  const [skTip, setSkTip] = useState(0); // board wale sidekick ki baat (tap par agli)
  // Dream Life (pilot): "pehle socho, phir Sprout Dream Board banaye"
  const [sess] = useSession();
  const access = useDreamAccess();
  const answers = useDreamAnswers();
  const [think, setThink] = useState(false);
  const dlOn = !!(access.data && access.data.enabled);
  const thought = !!(answers.data && answers.data.finished_at);
  // beech mein chhoda tha (auto-save) → "wahi se shuru"
  const resumable = !!(answers.data && answers.data.answers && answers.data.answers.progress);
  // home se ?think=1 → access aate hi wizard khud khule; band karne par URL se param hata do (refresh par dobara na khule)
  const wantThink = useSyncExternalStore(noSub, readThink, () => false);
  const [thinkDismissed, setThinkDismissed] = useState(false);
  const showThink = think || (dlOn && wantThink && !thinkDismissed);
  const endThink = () => {
    setThink(false);
    setThinkDismissed(true);
    const q = new URLSearchParams(window.location.search);
    if (q.has("think")) {
      q.delete("think");
      window.history.replaceState(window.history.state, "", window.location.pathname + (q.toString() ? "?" + q : "") + window.location.hash);
    }
  };

  const p = prof.data || {};
  const brands = Array.isArray(p.dream_brands) ? p.dream_brands : [];
  const brandImg = (x) => DREAM_BRANDS.find((b) => b.name.toLowerCase().replace(/[^a-z]/g, "") === String(x.submitted_brand_name || "").toLowerCase().replace(/[^a-z]/g, ""))?.img;
  const rows = Array.isArray(mine.data) ? mine.data : [];
  const progress = profileProgress(req.data, prof.data, !!ig.acct);

  const view = list.map((d) => ({ ...d, ...(local[d.dream_id] || {}) }));
  const shown = filter === "all" || filter === "brand" ? view : view.filter((d) => d.category === filter);
  const openIdx = shown.findIndex((d) => d.dream_id === openId);
  const openD = openIdx >= 0 ? shown[openIdx] : view.find((d) => d.dream_id === openId) || null;
  // board wale sidekick ki baatein: asli agle kaam pehle, phir hausla
  const skTips = [
    ...view.filter((d) => d.status !== "achieved").map((d) => {
      const nx = (d.steps || []).find((x) => !x.done);
      return nx ? `Next for “${d.title}”: ${nx.t}.` : `“${d.title}” — all steps done! Mark it achieved 🎉`;
    }),
    "Small steps every week beat one big jump. You've got this! 💪",
    "Every campaign you finish gets you closer — check Discover for new ones.",
  ];
  // "Ideas for action": har sapne ka pehla adhoora step (achieved chhod ke), max 3
  const nextSteps = view
    .filter((d) => d.status !== "achieved")
    .map((d) => {
      const i = (d.steps || []).findIndex((x) => !x.done);
      return i >= 0 ? { d, i, t: d.steps[i].t } : null;
    })
    .filter(Boolean)
    .slice(0, 3);
  const achieved = view.filter((d) => d.status === "achieved").length;
  const stepsAll = view.reduce((a, d) => a + (d.steps || []).length, 0);
  const stepsDone = view.reduce((a, d) => a + (d.steps || []).filter((s) => s.done).length, 0);

  // ---------- My Journey: badges asli data se ----------
  const maxAt = rows.reduce((m, c) => Math.max(m, at(c.stage)), -1);
  const doneN = rows.filter((c) => ["completed", "published"].includes(String(c.stage))).length;
  const badges = useMemo(
    () => [
      { icon: "🌱", t: "Joined Bounty", how: "Sign in with WhatsApp", ok: true },
      { icon: "📸", t: "Instagram connected", how: "Connect your Instagram", ok: !!ig.acct, href: "/creator/onboarding/meta" },
      { icon: "🪪", t: "Profile complete", how: "Finish your profile", ok: !!progress?.complete, href: "/creator/profile/finish" },
      { icon: "✋", t: "First application", how: "Apply to a campaign", ok: rows.length > 0, href: "/creator/discover" },
      { icon: "🤝", t: "First selection", how: "Get selected by a brand", ok: maxAt >= at("brand_confirmed") },
      { icon: "🎬", t: "First video submitted", how: "Submit your first video", ok: maxAt >= at("content_submitted") },
      { icon: "🚀", t: "First post live", how: "Post your first collab", ok: maxAt >= at("published") },
      { icon: "🥉", t: "3 campaigns done", how: "Complete 3 campaigns", ok: doneN >= 3 },
      { icon: "🏆", t: "10 campaigns done", how: "Complete 10 campaigns", ok: doneN >= 10 },
      { icon: "💖", t: "Dream brands picked", how: "Pick your dream brands", ok: brands.length > 0, href: "/creator/profile/dream-brands" },
      { icon: "✨", t: "First dream added", how: "Add a dream to your board", ok: list.length > 0 },
      { icon: "🎉", t: "First dream achieved", how: "Achieve one of your dreams", ok: achieved > 0 },
    ],
    [ig.acct, progress?.complete, rows.length, maxAt, doneN, brands.length, list.length, achieved]
  );
  const won = badges.filter((b) => b.ok).length;

  // ---------- Sapna poora karne mein madad: abhi khuli campaigns + asli kamai ----------
  const gate = useJoinGate();
  const open = useOpenCampaigns({ publicList: gate.locked, skip: gate.loading });
  const covers = useCovers();
  const flows = useCampaignFlows();
  const followers = Number(ig.acct?.followers_count) || 0;
  const brandNames = brands.map((x) => x.submitted_brand_name).filter(Boolean);
  const joy = (answers.data && answers.data.answers && Array.isArray(answers.data.answers.joy) && answers.data.answers.joy) || [];
  const fit = open.list.filter((x) => gate.locked || fitsMe(x));
  // jo brands abhi Bounty par campaign chala rahe hain (wizard ke brand sawaal mein photo ke saath)
  const liveBrands = [];
  open.list.forEach((x) => {
    const n = String(x.brand || "").trim();
    if (n && !liveBrands.some((b) => b.name.toLowerCase() === n.toLowerCase())) liveBrands.push({ name: n, img: coverOf(x, covers) });
  });
  const unfit = open.list.filter((x) => !gate.locked && !fitsMe(x));
  const matchOf = {};
  const notYet = {}; // is sapne se judi par abhi profile fit nahi (jaise followers kam)
  view.forEach((d) => {
    matchOf[d.dream_id] = d.status === "achieved" ? [] : campaignsFor(d, fit, { brands: brandNames });
    notYet[d.dream_id] = d.status === "achieved" ? 0 : campaignsFor(d, unfit, { brands: brandNames }).length;
  });
  const joyPicks = dlOn && (joy.length || brandNames.length) ? picksForJoy(joy, fit, new Set(), brandNames) : [];
  // Bounty se mili asli kamai (payouts "paid") — kul aur is mahine
  const earned = { all: 0, month: 0 };
  {
    const F = flows.data || {};
    const now = new Date();
    rows.forEach((c) => {
      const pay = (F[c.participation_id] || {}).payment;
      ((pay && pay.payouts) || []).forEach((o) => {
        if (o.status !== "paid") return;
        const v = Number(o.amount) || 0;
        earned.all += v;
        const t = o.paid_at ? new Date(o.paid_at) : null;
        if (t && t.getMonth() === now.getMonth() && t.getFullYear() === now.getFullYear()) earned.month += v;
      });
    });
  }
  // sidekick ka ek sujhav (shell ka sidekick thodi der ruko to bolta hai)
  const topPick = (() => {
    for (const d of view) {
      const m = matchOf[d.dream_id] && matchOf[d.dream_id].find((x) => !x.c.my_stage);
      if (m) return { d, m };
    }
    const j = joyPicks.find((x) => !x.c.my_stage);
    return j ? { d: null, m: j } : null;
  })();

  // Esc = khula sapna band
  useEffect(() => {
    if (!openId) return undefined;
    const k = (e) => e.key === "Escape" && setOpenId(null);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [openId]);

  // #journey se aaye to wahan scroll
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash === "#journey") setTimeout(() => document.getElementById("journey")?.scrollIntoView({ behavior: "smooth" }), 400);
  }, []);

  // ---------- save / delete ----------
  const submit = async (e) => {
    e.preventDefault();
    if (!edit.title.trim()) return setErr("Please write your dream.");
    setBusy(true);
    setErr("");
    const payload = {
      ...(edit.dream_id ? { dream_id: edit.dream_id } : {}),
      category: edit.category,
      title: edit.title.trim(),
      note: edit.note || "",
      target_date: edit.target_date || "",
      // har sapne ka budget (pehle sirf money / things — travel edit karne par budget mit jaata tha)
      target_amount: edit.target_amount !== "" && edit.target_amount != null ? String(edit.target_amount) : "",
      status: edit.status,
      steps: (edit.steps || []).filter((s) => s.t.trim()),
    };
    const r = await saveDream(payload);
    setBusy(false);
    if (r.error) return setErr(errText(r.error) || "Could not save. Please try again.");
    setEdit(null);
    setLocal({});
    dreams.reload();
  };
  const quick = async (d, patch) => {
    setLocal((x) => ({ ...x, [d.dream_id]: { ...(x[d.dream_id] || {}), ...patch } }));
    const r = await saveDream({ dream_id: d.dream_id, status: patch.status || d.status, ...(patch.steps ? { steps: patch.steps } : {}) });
    if (r.error) {
      setLocal((x) => ({ ...x, [d.dream_id]: {} }));
      setErr(errText(r.error) || "Could not save. Please try again.");
    }
  };
  const toggleStep = (d, i) => {
    const steps = (d.steps || []).map((s, j) => (j === i ? { ...s, done: !s.done } : s));
    const allDone = steps.length && steps.every((s) => s.done);
    quick(d, { steps, status: d.status === "achieved" ? "achieved" : allDone || steps.some((s) => s.done) ? "working" : d.status });
  };
  const remove = async (d) => {
    if (!window.confirm(`Remove "${d.title}" from your dream board?`)) return;
    const r = await deleteDream(d.dream_id);
    if (r.error) return setErr(errText(r.error) || "Could not remove it.");
    setEdit(null);
    dreams.reload();
  };

  // har category card: sapna hai to uski photo + naam + ginti + Edit; nahi to saaf "+ Add" (example text ab nahi — lagta tha kuch add hai)
  const EMPTY_TXT = { travel: "No travel dream yet", skill: "No skill dream yet", money: "No money goal yet", things: "Nothing on your wishlist yet", lifestyle: "No lifestyle dream yet" };
  const catCard = (c) => {
    const mine = view.filter((d) => d.category === c.k);
    const first = mine[0];
    return { ...c, n: mine.length, first, img: first ? dreamImg(first) : c.img, sub: first ? first.title + (mine.length > 1 ? ` +${mine.length - 1} more` : "") : EMPTY_TXT[c.k] };
  };
  const brandNamesTxt = brands.map((x) => x.submitted_brand_name).filter(Boolean);
  const cards = [
    catCard(CATS[0]),
    { k: "brand", icon: "⭐", t: "Dream Brands", n: brandNamesTxt.length, img: (brands[0] && brandImg(brands[0])) || "/creator/brand-nike.jpg", sub: brandNamesTxt.length ? brandNamesTxt.slice(0, 3).join(", ") : "No dream brands yet", href: "/creator/profile/dream-brands" },
    ...CATS.slice(1).map(catCard),
  ];
  const openEdit = (d) => {
    setErr("");
    setEdit({ ...blank(), ...d, note: d.note || "", target_date: d.target_date || "", target_amount: d.target_amount ?? "", steps: d.steps || [] });
  };


  // ek sapne ka poora card (board ke badal par tap → sheet mein, ek-ek karke)
  const dreamCard = (d) => {
    const c = catOf(d.category);
    const st = d.steps || [];
    const pct = d.status === "achieved" ? 100 : st.length ? Math.round((100 * st.filter((s) => s.done).length) / st.length) : 0;
    return (
    <div className={`dr-card dr-item ${d.status === "achieved" ? "is-won" : ""}`}>
      <div className="dr-item__head">
        <img className="dr-item__img" src={dreamImg(d)} alt="" loading="lazy" />
        <div className="dr-item__hd">
          <div className="dr-item__top">
            <span className="dr-chip">
              {c.icon} {c.t}
            </span>
            <span className={`dr-pill dr-pill--${d.status}`}>{STATUS[d.status] || d.status}</span>
          </div>
          <h3>{d.title}</h3>
          {(d.target_date || d.target_amount) && (
            <p className="dr-meta">
              {d.target_amount ? `🎯 ${money(d.target_amount)}` : ""}
              {d.target_amount && d.target_date ? " · " : ""}
              {d.target_date ? `📅 By ${fmtD(d.target_date)}` : ""}
            </p>
          )}
        </div>
      </div>
      {d.note && <p className="dr-note">{d.note}</p>}
      <span className="dr-bar" aria-label={`${pct}% done`}>
        <i style={{ width: `${pct}%` }} />
      </span>
      {/* asli kamai se apne aap progress (paise / kharide wale sapne) */}
      {d.status !== "achieved" && Number(d.target_amount) > 0 && ["money", "things", "travel"].includes(d.category) && (
        <p className="dr-live">
          {d.category === "money"
            ? `💸 Earned on Bounty this month: ${money(earned.month)} of ${money(d.target_amount)}`
            : `💰 Earned on Bounty so far: ${money(earned.all)} — ${earned.all >= Number(d.target_amount) ? "enough for this dream! 🎉" : `${money(Number(d.target_amount) - earned.all)} to go`}`}
          <span className="dr-bar dr-bar--live">
            <i style={{ width: `${Math.min(100, Math.round((100 * (d.category === "money" ? earned.month : earned.all)) / Number(d.target_amount)))}%` }} />
          </span>
        </p>
      )}
      {st.length > 0 && (
        <ul className="dr-steps">
          {st.map((s, i) => (
            <li key={i}>
              <label>
                <input type="checkbox" checked={!!s.done} onChange={() => toggleStep(d, i)} />
                <span className={s.done ? "is-done" : ""}>{s.t}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {d.category === "money" && d.status !== "achieved" && Number(d.target_amount) > 0 && <EarnPlan target={Number(d.target_amount)} followers={followers} />}
      <div className="dr-item__acts">
        <button type="button" className="dr-act" onClick={() => openEdit({ ...d, steps: st })}>
          ✏️ Edit
        </button>
        {d.status !== "achieved" ? (
          <button type="button" className="dr-act dr-act--gold" onClick={() => quick(d, { status: "achieved" })}>
            🎉 Mark achieved
          </button>
        ) : (
          <button type="button" className="dr-act" onClick={() => quick(d, { status: "working" })}>
            ↩ Not achieved yet
          </button>
        )}
        <button type="button" className="dr-act dr-act--del" onClick={() => remove(d)} aria-label={`Remove “${d.title}”`}>
          🗑 Remove
        </button>
      </div>
      {d.status !== "achieved" && (
        <DreamCampaigns
          items={matchOf[d.dream_id] || []}
          covers={covers}
          empty={
            open.loading
              ? ""
              : notYet[d.dream_id]
                ? `${notYet[d.dream_id]} open campaign${notYet[d.dream_id] === 1 ? " matches" : "s match"} this dream but need${notYet[d.dream_id] === 1 ? "s" : ""} something your profile doesn't have yet (like more followers). Keep growing — they'll show up here with an Apply button as soon as you fit.`
                : "No open campaign fits this dream right now — new ones are added every week, and they'll show up here."
          }
        />
      )}
    </div>
    );
  };

  return (
    <BountyShell tone="forest">
      <title>My Dreams — Bounty</title>

      {/* sawaal khule hon to bada title nahi — mobile par poora sawaal ek screen mein */}
      {!showThink && (
        <>
          <h1 className="bx-title dr-title">My Dreams ⭐</h1>
          <p className="bx-lede dr-lede">Big dreams. Real steps. Your journey.</p>
        </>
      )}

      {/* Dream Life (pilot): ek hi shuruaat — sapna nahi to sirf "find your dream" card (khud likhne ka chhota link); sapne hon to Dream Board mein chhota "Rethink" */}
      {dlOn && !list.length && !dreams.loading && !showThink && (
        <section className="dr-card dr-think">
          <img src={getSidekick(sess.sidekick).img} alt="" />
          <span className="dr-think__mid">
            <strong>{resumable ? "Pick up where you left off 🌱" : thought ? "Let's find your dream again" : "Let's find your dream together 🌱"}</strong>
            <small>{resumable ? `Your answers are saved. Finish with ${getSidekick(sess.sidekick).name} in a minute.` : `A few quick taps with ${getSidekick(sess.sidekick).name} — then a Dream Board made for you, with real steps. Only you see it.`}</small>
          </span>
          <span className="dr-think__go">
            <button type="button" className="dr-cream dr-cream--gold" onClick={() => setThink(true)}>
              {resumable ? "Continue →" : "Start 🌱"}
            </button>
            <button type="button" className="dr-link dr-think__own" onClick={() => { setErr(""); setEdit(blank("travel")); }}>
              or add one yourself
            </button>
          </span>
        </section>
      )}
      {showThink && (
        <DreamThink
          sk={getSidekick(sess.sidekick)}
          ctx={{ followers: Number(ig.acct?.followers_count) || 0, done: doneN, hasKit: !!ig.acct }}
          start={(answers.data && answers.data.answers) || {}}
          haveTitles={list.map((d) => d.title)}
          haveBrands={brands.map((x) => x.submitted_brand_name).filter(Boolean)}
          liveBrands={liveBrands}
          onClose={() => {
            endThink();
            answers.reload();
            dreams.reload();
            prof.reload && prof.reload();
          }}
          onDone={() => {
            endThink();
            answers.reload();
            dreams.reload();
            prof.reload && prof.reload();
          }}
        />
      )}

      {!showThink && topPick && (
        <RumiTip text={topPick.d ? `“${topPick.m.c.name}” can move your dream “${topPick.d.title}” forward — tap Apply on that dream.` : `You love ${topPick.m.joy} — “${topPick.m.c.name}” is open right now. Have a look below!`} />
      )}

      {!showThink && (
      <>
      {/* Dream Board — rangeen board, har sapna ek badal; tap = poora card (sheet) */}
      {!(dlOn && !list.length && !dreams.loading) && (
        <section className="db" aria-label="My Dream Board">
          <div className="db-head">
            <div className="db-headr">
              <h2 className="db-title">My Dream Board</h2>
              <p className="db-tag">✍️ A place for my dreams &amp; goals</p>
              <p className="db-stats">
                {list.length ? `${list.length} dream${list.length === 1 ? "" : "s"} · ${achieved} achieved · ${stepsDone}/${stepsAll} steps` : "Private to you"}
              </p>
            </div>
            {/* board par Rumi — tap = agla kaam / hausla */}
            <button type="button" className="db-sk" onClick={() => setSkTip((n) => n + 1)} aria-label={`Tip from ${getSidekick(sess.sidekick).name}`}>
              <img src={getSidekick(sess.sidekick).img} alt="" />
            </button>
          </div>
          {skTip > 0 && (
            <p className="db-sktip" key={skTip} role="status">
              <b>{getSidekick(sess.sidekick).name}:</b> {skTips[(skTip - 1) % skTips.length]}
            </p>
          )}
          {/* journey path — har sapna ek tara: poora = jalta, chal raha = aadha */}
          {list.length > 0 && (
            <div className="db-path" aria-label={`${achieved} of ${list.length} dreams achieved`}>
              <span className="db-path__line">
                <i style={{ width: `${Math.round((100 * (stepsDone + achieved)) / Math.max(1, stepsAll + list.length))}%` }} />
              </span>
              {view.map((d) => (
                <span key={d.dream_id} className={`db-path__dot ${d.status === "achieved" ? "is-won" : (d.steps || []).some((x) => x.done) ? "is-go" : ""}`} title={d.title}>
                  {d.status === "achieved" ? "★" : ""}
                </span>
              ))}
              <span className="db-path__end">🏆</span>
            </div>
          )}
          {filter !== "all" && filter !== "brand" && (
            <button type="button" className="db-filter" onClick={() => setFilter("all")}>
              Showing {catOf(filter).t.toLowerCase()} dreams · Show all ✕
            </button>
          )}
          {dreams.loading && !list.length ? (
            <p className="db-msg">Loading your dreams…</p>
          ) : dreams.error && !list.length ? (
            <p className="db-msg">Couldn&apos;t load your dreams — please refresh the page.</p>
          ) : (
            <div className="db-grid">
              {shown.map((d, i) => {
                const st = d.steps || [];
                const pct = d.status === "achieved" ? 100 : st.length ? Math.round((100 * st.filter((s) => s.done).length) / st.length) : 0;
                return (
                  <Fragment key={d.dream_id}>
                    {i > 0 && i % 2 === 0 && <span className={`db-bubble db-bubble--${(i / 2) % 4}`}>{CHEERS[(i / 2 - 1) % CHEERS.length]}</span>}
                    <button type="button" className={`db-cloud db-cloud--${i % 3} ${d.status === "achieved" ? "is-won" : ""}`} style={{ "--i": i }} onClick={() => setOpenId(d.dream_id)}>
                      <span className="db-cloud__img">
                        <img src={dreamImg(d)} alt="" loading="lazy" />
                        {d.status === "achieved" && <span className="db-spark" aria-hidden="true">✨</span>}
                        <span className="db-ring" style={{ "--p": pct }} aria-label={`${pct}% done`}>
                          {d.status === "achieved" ? "🎉" : `${pct}%`}
                        </span>
                      </span>
                      <span className="db-cloud__t">{d.title}</span>
                      <span className="db-cloud__m">
                        {catOf(d.category).icon} {d.status === "achieved" ? "Achieved" : d.target_date ? `By ${new Date(d.target_date + "T00:00:00").toLocaleDateString("en-IN", { month: "short", year: "numeric" })}` : STATUS[d.status] || "Dreaming"}
                      </span>
                    </button>
                  </Fragment>
                );
              })}
              <button type="button" className="db-cloud db-cloud--add" style={{ "--i": shown.length }} onClick={() => { setErr(""); setEdit(blank(filter !== "all" && filter !== "brand" ? filter : "travel")); }}>
                <span className="db-plus">+</span>
                <span className="db-cloud__t">{shown.length ? "Add a dream" : filter !== "all" ? `Add a ${catOf(filter).t.toLowerCase()} dream` : "Add your first dream"}</span>
                <span className="db-cloud__m">A trip, a skill, a goal…</span>
              </button>
            </div>
          )}
          {/* agle kaam — saare sapnon ke pehle adhoore steps (tap = wahi sapna khule) */}
          {nextSteps.length > 0 && (
            <div className="db-ideas">
              <p className="db-ideas__h">💡 Ideas for action</p>
              <ul>
                {nextSteps.map((x) => (
                  <li key={x.d.dream_id + x.i}>
                    <button type="button" onClick={() => setOpenId(x.d.dream_id)}>
                      <span>{x.t}</span>
                      <small>{x.d.title}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {dlOn && list.length > 0 && (
            <button type="button" className="db-rethink" onClick={() => setThink(true)}>
              {resumable ? `🌱 Finish your Dream Board with ${getSidekick(sess.sidekick).name} →` : `🌱 Rethink with ${getSidekick(sess.sidekick).name}`}
            </button>
          )}
        </section>
      )}
      {err && !edit && <p className="dr-err">{err}</p>}

      {/* Categories */}
      <p className="dr-label">— My dreams —</p>
      <div className="dr-row">
        {cards.map((c) => {
          const has = c.n > 0;
          const body = (
            <>
              <img src={c.img} alt="" />
              {has && <span className="dr-cat__n">✓ {c.n}</span>}
              <span className="dr-cat__txt">
                <strong>
                  {c.icon} {c.t}
                </strong>
                <small>{c.sub}</small>
              </span>
            </>
          );
          // brands: apne page par (pick / edit)
          if (c.href)
            return (
              <div key={c.k} className={`dr-cat ${has ? "is-has" : "is-empty"}`}>
                <Link href={c.href} className="dr-cat__hit" aria-label={has ? `Edit your dream brands` : "Pick your dream brands"} />
                {body}
                <Link href={c.href} className="dr-cat__act">
                  {has ? "✏️ Edit" : "+ Pick brands"}
                </Link>
              </div>
            );
          // sapna hai: card = list filter, button = edit (ek ho to) / dekho (zyada hon) · nahi hai: card + button = naya sapna is category mein
          const add = () => {
            setErr("");
            setEdit(blank(c.k));
          };
          return (
            <div key={c.k} className={`dr-cat ${has ? "is-has" : "is-empty"} ${filter === c.k ? "is-on" : ""}`}>
              <button type="button" className="dr-cat__hit" aria-label={has ? `Show my ${c.t.toLowerCase()} dreams` : `Add a ${c.t.toLowerCase()} dream`} onClick={() => (has ? setFilter(filter === c.k ? "all" : c.k) : add())} />
              {body}
              <button type="button" className="dr-cat__act" onClick={() => (!has ? add() : c.n === 1 ? openEdit(c.first) : setFilter(c.k))}>
                {!has ? "+ Add" : c.n === 1 ? "✏️ Edit" : `View ${c.n}`}
              </button>
            </div>
          );
        })}
      </div>

      {joyPicks.length > 0 && (
        <section className="dr-card dr-joy">
          <DreamCampaigns items={joyPicks} covers={covers} title="Picked for you — your dream brands and what you love" max={3} />
        </section>
      )}

      {/* My Journey */}
      <section id="journey" className="dr-card dr-hero dr-journey">
        <span className="dr-hero__icon" aria-hidden>🏆</span>
        <span className="dr-hero__mid">
          <strong>My Journey</strong>
          <small>
            {won} achievement{won === 1 ? "" : "s"} · {doneN} campaign{doneN === 1 ? "" : "s"} completed
          </small>
          <span className="dr-bar dr-bar--gold">
            <i style={{ width: `${Math.round((100 * won) / badges.length)}%` }} />
          </span>
        </span>
      </section>
      <div className="dr-badges">
        {badges.map((b) => {
          const body = (
            <>
              <span className="dr-badge__icon" aria-hidden>
                {b.ok ? b.icon : "🔒"}
              </span>
              <strong>{b.t}</strong>
              <small>{b.ok ? "Unlocked" : b.how}</small>
            </>
          );
          return !b.ok && b.href ? (
            <Link key={b.t} href={b.href} className="dr-badge">
              {body}
            </Link>
          ) : (
            <div key={b.t} className={`dr-badge ${b.ok ? "is-on" : ""}`}>
              {body}
            </div>
          );
        })}
      </div>

      </>
      )}

      {/* ek sapna — board ke badal par tap; aage / peeche se ek-ek karke */}
      {openD && !edit && (
        <div className="dr-sheet" role="dialog" aria-modal="true" aria-label={openD.title} onClick={(e) => e.target === e.currentTarget && setOpenId(null)}>
          <div className="dr-dsheet">
            <div className="dr-dsheet__bar">
              <button type="button" className="dr-x" aria-label="Previous dream" disabled={openIdx <= 0} onClick={() => setOpenId(shown[openIdx - 1].dream_id)}>
                ‹
              </button>
              <span>
                Dream {openIdx + 1} of {shown.length}
              </span>
              <button type="button" className="dr-x" aria-label="Next dream" disabled={openIdx >= shown.length - 1} onClick={() => setOpenId(shown[openIdx + 1].dream_id)}>
                ›
              </button>
              <button type="button" className="dr-x dr-dsheet__close" aria-label="Close" onClick={() => setOpenId(null)}>
                <Close size={16} />
              </button>
            </div>
            {dreamCard(openD)}
          </div>
        </div>
      )}

      {/* Add / edit sheet */}
      {edit && (
        <div className="dr-sheet" role="dialog" aria-modal="true" aria-label={edit.dream_id ? "Edit dream" : "Add a dream"} onClick={(e) => e.target === e.currentTarget && !busy && setEdit(null)}>
          <form className="dr-form" onSubmit={submit}>
            <div className="dr-form__head">
              <h2>{edit.dream_id ? "Edit your dream" : "Add a dream"}</h2>
              <button type="button" className="dr-x" aria-label="Close" onClick={() => !busy && setEdit(null)}>
                <Close size={16} />
              </button>
            </div>
            <p className="dr-flabel">What kind of dream?</p>
            <div className="dr-types">
              {CATS.map((c) => (
                <button key={c.k} type="button" className={edit.category === c.k ? "is-on" : ""} onClick={() => setEdit({ ...edit, category: c.k })}>
                  {c.icon} {c.t}
                </button>
              ))}
            </div>
            <label className="dr-flabel" htmlFor="dr-t">
              Your dream
            </label>
            <input id="dr-t" className="dr-in" maxLength={80} value={edit.title} placeholder={catOf(edit.category).ph} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            <label className="dr-flabel" htmlFor="dr-n">
              Why it matters (optional)
            </label>
            <textarea id="dr-n" className="dr-in" rows={2} maxLength={500} value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} />
            <div className="dr-two">
              <span>
                <label className="dr-flabel" htmlFor="dr-d">
                  Target date (optional)
                </label>
                <input id="dr-d" type="date" className="dr-in" value={edit.target_date} onChange={(e) => setEdit({ ...edit, target_date: e.target.value })} />
              </span>
              {(
                <span>
                  <label className="dr-flabel" htmlFor="dr-a">
                    Amount in ₹ (optional)
                  </label>
                  <input id="dr-a" type="number" min="0" inputMode="numeric" className="dr-in" value={edit.target_amount} onChange={(e) => setEdit({ ...edit, target_amount: e.target.value })} />
                </span>
              )}
            </div>
            <p className="dr-flabel">Steps to get there (optional)</p>
            {(edit.steps || []).map((s, i) => (
              <div key={i} className="dr-stepin">
                <input className="dr-in" maxLength={120} value={s.t} placeholder={`Step ${i + 1}`} onChange={(e) => setEdit({ ...edit, steps: edit.steps.map((x, j) => (j === i ? { ...x, t: e.target.value } : x)) })} />
                <button type="button" className="dr-x" aria-label="Remove step" onClick={() => setEdit({ ...edit, steps: edit.steps.filter((_, j) => j !== i) })}>
                  <Close size={14} />
                </button>
              </div>
            ))}
            {(edit.steps || []).length < 12 && (
              <button type="button" className="dr-link dr-addstep" onClick={() => setEdit({ ...edit, steps: [...(edit.steps || []), { t: "", done: false }] })}>
                + Add a step
              </button>
            )}
            <p className="dr-flabel">Status</p>
            <div className="dr-types">
              {Object.entries(STATUS).map(([k, v]) => (
                <button key={k} type="button" className={edit.status === k ? "is-on" : ""} onClick={() => setEdit({ ...edit, status: k })}>
                  {v}
                </button>
              ))}
            </div>
            {err && <p className="dr-err">{err}</p>}
            <div className="dr-form__foot">
              {edit.dream_id && (
                <button type="button" className="dr-link dr-del" disabled={busy} onClick={() => remove(edit)}>
                  Remove
                </button>
              )}
              <button type="submit" className="dr-cream dr-cream--dark" disabled={busy}>
                {busy ? "Saving…" : "Save dream"} <ArrowRight size={14} />
              </button>
            </div>
          </form>
        </div>
      )}

      <style>{`
        /* ---------- Desktop (cream, purani theme) ---------- */
        .dr-title { margin-bottom: 2px; }
        .dr-lede { margin-bottom: 16px; }
        .dr-card { border-radius: 16px; background: #fbf1dc; border: 1px solid #e6d5ae; color: #14231a; box-shadow: 0 12px 24px -20px rgba(0,0,0,.45); }
        .dr-hero { display: flex; align-items: center; flex-wrap: wrap; gap: 14px; padding: 16px 18px; background: #123524; border-color: rgba(232,176,74,.55); color: #fbf3e2; }
        .dr-hero__icon { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 14px; background: rgba(251,243,226,.1); font-size: 26px; flex-shrink: 0; }
        .dr-hero__mid { flex: 1; min-width: 0; }
        .dr-hero strong { display: block; font-family: var(--bx-serif); font-size: 20px; font-weight: 600; color: #fbf3e2; }
        .dr-hero small { display: block; font-size: 13px; color: #d9cdb2; }
        .dr-think { display: flex; align-items: center; gap: 14px; margin-bottom: 12px; padding: 14px 16px; background: linear-gradient(120deg, #1d4a35, #123524); border: 1.5px solid #e8b04a; color: #fbf3e2; }
        .dr-think img { width: 54px; height: 54px; object-fit: contain; flex-shrink: 0; filter: drop-shadow(0 6px 10px rgba(0,0,0,.4)); }
        .dr-think__mid { flex: 1; min-width: 0; }
        .dr-think__mid strong { display: block; font-family: var(--bx-serif); font-size: 17px; font-weight: 600; line-height: 1.25; }
        .dr-think__mid small { display: block; margin-top: 3px; font-size: 13px; line-height: 1.4; color: rgba(251,243,226,.85); }
        .dr-think__go { display: flex; flex-direction: column; align-items: center; gap: 6px; flex-shrink: 0; }
        .dr-think__own { border: 0; background: none; color: rgba(251,243,226,.8) !important; font-size: 12.5px; text-decoration: underline; cursor: pointer; }
        .dr-rethink { flex-basis: 100%; margin-top: 4px; border: 0; background: none; padding: 0; text-align: left; color: #f6d98b; font-family: var(--bx-jak); font-size: 13px; font-weight: 700; cursor: pointer; }
        .dr-cream--gold { background: #e8b04a !important; color: #14231a !important; }
        @media (max-width: 767px) { .dr-think { flex-wrap: wrap; } .dr-think__go { width: 100%; } .dr-think .dr-cream { width: 100%; justify-content: center; } }
        .dr-cream { display: inline-flex; align-items: center; gap: 6px; height: 38px; padding: 0 16px; border: 0; border-radius: 999px; background: #fbf3e2; color: #14231a; font-family: var(--bx-jak); font-size: 13.5px; font-weight: 700; cursor: pointer; flex-shrink: 0; white-space: nowrap; }
        .dr-cream--dark { background: #123524; color: #fbf3e2; }
        .dr-cream:disabled { opacity: .6; cursor: default; }
        .dr-label { margin: 22px 0 10px; text-align: center; font-family: var(--bx-serif); font-size: 12px; font-weight: 600; letter-spacing: 1.7px; text-transform: uppercase; color: #14231a; }
        .dr-row { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(150px, 1fr); gap: 12px; overflow-x: auto; padding-bottom: 4px; scroll-snap-type: x mandatory; }
        .dr-cat { position: relative; display: block; height: 150px; overflow: hidden; border-radius: 14px; border: 2px solid transparent; padding: 0; background: #123524; cursor: pointer; scroll-snap-align: start; text-align: left; font: inherit; }
        .dr-cat.is-on { border-color: #e8b04a; }
        .dr-cat img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
        .dr-cat::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(10,34,25,.88)); }
        .dr-cat__txt { position: absolute; left: 10px; right: 10px; bottom: 9px; z-index: 1; }
        .dr-cat strong { display: block; font-family: var(--bx-serif); font-size: 15px; font-weight: 600; color: #fbf3e2; }
        .dr-cat small { display: block; font-size: 11.5px; line-height: 1.3; color: #e9dfc6; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .dr-listhead { display: flex; justify-content: space-between; align-items: center; margin: 22px 0 10px; }
        .dr-listhead h2 { font-family: var(--bx-serif); font-size: 18px; font-weight: 600; color: #14231a; }
        .dr-link { padding: 0; border: 0; background: none; font-family: var(--bx-jak); font-size: 13px; font-weight: 700; color: #2e9c94; cursor: pointer; }
        .dr-empty { margin: 0; font-size: 14px; color: #3e4b52; }
        .dr-emptycard { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 16px 18px; }
        .dr-emptycard p { margin: 0; font-size: 14px; }
        .dr-err { margin: 10px 0 0; font-size: 13.5px; font-weight: 600; color: #b8401f; }
        .dr-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        .dr-item { padding: 14px 16px; }
        .dr-item.is-won { border-color: #e8b04a; }
        .dr-item__top { display: flex; justify-content: space-between; gap: 8px; }
        .dr-chip { font-family: var(--bx-jak); font-size: 11.5px; font-weight: 700; color: #7a6a4a; }
        .dr-pill { padding: 2px 9px; border-radius: 999px; font-family: var(--bx-jak); font-size: 11px; font-weight: 700; background: #f3e6c6; color: #7a6a4a; }
        .dr-pill--working { background: rgba(46,156,148,.15); color: #1f7a73; }
        .dr-pill--achieved { background: rgba(232,176,74,.25); color: #8a5a12; }
        .dr-item h3 { margin: 6px 0 2px; font-family: var(--bx-serif); font-size: 17px; font-weight: 600; color: #14231a; }
        /* ---------- Dream Board — apni theme (hara + cream + gold), simple ---------- */
        .db { position: relative; margin: 0 0 6px; padding: 16px 14px 14px; border-radius: 20px; border: 1.5px solid rgba(232,176,74,.6); background: linear-gradient(160deg, #1d4a35 0%, #123524 70%); color: #fbf3e2; box-shadow: 0 16px 34px -24px rgba(0,0,0,.7); }
        .db-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
        .db-title { margin: 0; font-family: var(--bx-serif); font-size: 21px; font-weight: 600; line-height: 1.1; color: #fbf3e2; }
        .db-title br { display: none; }
        .db-headr { text-align: right; min-width: 0; }
        .db-tag { margin: 0; font-size: 12px; color: #d9cdb2; }
        .db-stats { margin: 2px 0 0; font-family: var(--bx-jak); font-size: 12px; font-weight: 700; color: #f6d98b; }
        .db-filter { margin: 0 0 10px; padding: 5px 12px; border: 1px solid rgba(232,176,74,.6); border-radius: 999px; background: none; color: #f6d98b; font-family: var(--bx-jak); font-size: 12px; font-weight: 700; cursor: pointer; }
        .db-msg { margin: 8px 0; font-size: 14px; color: #d9cdb2; }
        .db-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
        .db-cloud { display: flex; flex-direction: column; align-items: center; gap: 6px; min-height: 140px; padding: 14px 10px 12px; border: 0; border-radius: 18px; background: #fbf1dc; color: #14231a; text-align: center; cursor: pointer; box-shadow: 0 8px 18px -14px rgba(0,0,0,.6); transition: transform .12s; }
        .db-cloud:active { transform: scale(.97); }
        .db-cloud.is-won { box-shadow: 0 0 0 2.5px #e8b04a; }
        .db-cloud__img { position: relative; width: 58px; height: 58px; flex-shrink: 0; }
        .db-cloud__img img { width: 58px; height: 58px; border-radius: 50%; object-fit: cover; border: 2.5px solid #fff; }
        .db-ring { position: absolute; right: -10px; bottom: -4px; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; isolation: isolate;
          background: conic-gradient(#2e9c6a calc(var(--p) * 1%), #e6d8b8 0); font-family: var(--bx-jak); font-size: 9.5px; font-weight: 800; color: #14231a; }
        .db-ring::before { content: ""; position: absolute; inset: 3px; border-radius: 50%; background: #fbf1dc; z-index: -1; }
        .db-cloud__t { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-family: var(--bx-serif); font-size: 14.5px; font-weight: 600; line-height: 1.2; }
        .db-cloud__m { font-family: var(--bx-jak); font-size: 11px; font-weight: 700; color: #6b5a3a; }
        .db-cloud--add { background: transparent; border: 1.5px dashed rgba(232,176,74,.7); color: #fbf3e2; box-shadow: none; }
        .db-cloud--add .db-cloud__m { color: #d9cdb2; }
        .db-plus { display: grid; place-items: center; width: 44px; height: 44px; margin-top: 6px; border-radius: 50%; background: #e8b04a; color: #14231a; font-size: 26px; line-height: 1; }
        .db-bubble { grid-column: 1 / -1; justify-self: center; padding: 4px 12px; border-radius: 999px; border: 1px solid rgba(232,176,74,.5); color: #f6d98b; font-family: var(--bx-serif); font-size: 13px; font-style: italic; }
        .db-ideas { margin-top: 12px; padding: 12px; border-radius: 16px; background: rgba(10,34,25,.55); border: 1px solid rgba(251,243,226,.15); }
        .db-ideas__h { margin: 0 0 6px; font-family: var(--bx-jak); font-size: 13px; font-weight: 800; color: #f6d98b; }
        .db-ideas ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
        .db-ideas button { display: grid; gap: 1px; width: 100%; padding: 8px 10px; border: 0; border-radius: 10px; background: rgba(251,243,226,.07); text-align: left; cursor: pointer; }
        .db-ideas button span { font-family: var(--bx-jak); font-size: 13px; font-weight: 700; color: #fbf3e2; }
        .db-ideas button small { font-size: 11.5px; color: #d9cdb2; }
        .db-rethink { display: block; margin: 12px 0 0; padding: 0; border: 0; background: none; color: #f6d98b; font-family: var(--bx-jak); font-size: 13px; font-weight: 700; cursor: pointer; }
        /* ---------- cool: polaroid tiles, pop-in, chamak, Rumi, journey path ---------- */
        .db { overflow: hidden; }
        .db::after { content: "✦  ·  ✧    ·   ✦ ·    ✧  ·"; position: absolute; top: 8px; left: 0; right: 0; text-align: center; color: rgba(246,217,139,.35); font-size: 12px; letter-spacing: 6px; pointer-events: none; }
        .db-head { position: relative; z-index: 1; align-items: center; }
        .db-headr { flex: 1; min-width: 0; text-align: left; }
        .db-headr .db-title { margin-bottom: 4px; }
        .db-headr .db-tag { display: inline-block; padding: 0; transform: none; background: none; color: #d9cdb2; font-size: 12px; font-weight: 600; }
        .db-sk { flex-shrink: 0; width: 58px; height: 58px; padding: 0; border: 0; background: none; cursor: pointer; animation: dbBob 2.6s ease-in-out infinite; }
        .db-sk img { width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(0 6px 8px rgba(0,0,0,.45)); }
        .db-sktip { position: relative; margin: -4px 0 10px; padding: 9px 12px; border-radius: 14px 4px 14px 14px; background: #fbf1dc; color: #14231a; font-family: var(--bx-serif); font-size: 14px; line-height: 1.35; animation: dbPop .35s ease both; }
        .db-sktip b { color: #b8452f; }
        .db-path { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 6px; margin: 0 2px 14px; height: 24px; }
        .db-path__line { position: absolute; left: 10px; right: 14px; top: 50%; height: 4px; margin-top: -2px; border-radius: 4px; background: rgba(251,243,226,.15); }
        .db-path__line i { display: block; height: 100%; border-radius: 4px; background: linear-gradient(90deg, #e8b04a, #f6d98b); box-shadow: 0 0 10px rgba(246,217,139,.7); animation: dbGrow 1.2s ease both; }
        .db-path__dot { position: relative; z-index: 1; display: grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; border: 2px solid rgba(251,243,226,.4); background: #123524; font-size: 10px; color: #14231a; }
        .db-path__dot.is-go { border-color: #f6d98b; background: radial-gradient(circle, #f6d98b 0 35%, #123524 40%); }
        .db-path__dot.is-won { border-color: #f6d98b; background: #f6d98b; box-shadow: 0 0 10px #f6d98b; }
        .db-path__end { position: relative; z-index: 1; font-size: 16px; }
        .db-cloud { padding: 8px 8px 10px; border-radius: 6px; background: #fffdf6; gap: 4px; justify-content: flex-start; transform: rotate(-1.5deg); animation: dbPop .45s cubic-bezier(.2,.9,.3,1.3) both; animation-delay: calc(var(--i, 0) * 70ms); box-shadow: 0 10px 18px -12px rgba(0,0,0,.7); }
        .db-cloud--1 { transform: rotate(1.5deg); }
        .db-cloud--2 { transform: rotate(-.6deg); }
        .db-cloud::before { content: ""; position: absolute; top: -7px; left: 50%; width: 46px; height: 14px; margin-left: -23px; background: rgba(232,176,74,.75); transform: rotate(-3deg); border-radius: 2px; }
        .db-cloud { position: relative; }
        .db-grid { gap: 18px 12px; padding-top: 6px; }
        .db-cloud__img { display: block; width: 100%; height: auto; aspect-ratio: 4 / 3; overflow: hidden; }
        .db-cloud__img img { width: 100%; height: 100%; border-radius: 3px; border: 0; object-fit: cover; }
        .db-ring { right: 6px; bottom: 6px; box-shadow: 0 2px 6px rgba(0,0,0,.35); }
        .db-cloud__t { margin-top: 4px; font-size: 14px; }
        .db-cloud:hover { transform: rotate(0deg) translateY(-3px); }
        .db-cloud.is-won { box-shadow: 0 0 0 2.5px #e8b04a, 0 0 22px rgba(246,217,139,.55); }
        .db-spark { position: absolute; left: 6px; top: 4px; font-size: 18px; animation: dbTwinkle 1.4s ease-in-out infinite; }
        .db-cloud.db-cloud--add { border-radius: 6px; transform: rotate(1deg); background: rgba(251,243,226,.06); border: 1.5px dashed rgba(232,176,74,.7); box-shadow: none; justify-content: center; }
        .db-cloud--add::before { display: none; }
        .db-cloud--add .db-plus { margin-top: 18px; }
        @keyframes dbPop { from { opacity: 0; translate: 0 14px; scale: .92; } to { opacity: 1; translate: 0 0; scale: 1; } }
        @keyframes dbBob { 50% { transform: translateY(-5px); } }
        @keyframes dbGrow { from { width: 0; } }
        @keyframes dbTwinkle { 50% { opacity: .35; scale: .8; } }
        @media (prefers-reduced-motion: reduce) { .db-cloud, .db-sk, .db-spark, .db-path__line i, .db-sktip { animation: none; } }
        @media (min-width: 768px) { .db { padding: 20px 20px 16px; } .db-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; } .db-title { font-size: 24px; } .db-ideas ul { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
        /* sapne ki sheet (ek-ek karke) */
        .dr-dsheet { width: min(560px, 100%); max-height: calc(100vh - 32px); overflow-y: auto; padding: 12px 14px 16px; border-radius: 18px; background: #fbf1dc; box-shadow: 0 24px 60px -20px rgba(0,0,0,.6); }
        .dr-dsheet__bar { position: sticky; top: -12px; z-index: 2; display: flex; align-items: center; gap: 8px; margin: -12px -14px 8px; padding: 10px 14px; background: inherit; }
        .dr-dsheet__bar span { flex: 1; text-align: center; font-family: var(--bx-jak); font-size: 13px; font-weight: 700; color: #6b5a3a; }
        .dr-dsheet__bar .dr-x:disabled { opacity: .35; cursor: default; }
        .dr-dsheet__bar .dr-x { font-size: 18px; }
        .dr-dsheet .dr-item { border: 0; box-shadow: none; padding: 0; background: transparent; }
        .dr-item__head { display: flex; gap: 12px; align-items: flex-start; }
        .dr-item__img { width: 92px; height: 92px; flex-shrink: 0; border-radius: 12px; object-fit: cover; background: #123524; }
        .dr-item__hd { flex: 1; min-width: 0; }
        .dr-item__head + .dr-note { margin-top: 8px; }
        .dr-live { margin: 8px 0 0; font-size: 12.5px; font-weight: 700; color: #24533b; }
        .dr-bar--live { margin-top: 5px; }
        .dr-bar--live i { background: #e8b04a; }
        .dr-plan { margin-top: 10px; border-radius: 12px; background: rgba(46,107,74,.08); border: 1px solid rgba(46,107,74,.2); }
        .dr-plan__h { display: flex; justify-content: space-between; align-items: center; width: 100%; padding: 10px 12px; border: 0; background: none; color: #24533b; font-family: var(--bx-jak); font-size: 13.5px; font-weight: 800; text-align: left; cursor: pointer; }
        .dr-plan__h span { font-size: 10px; }
        .dr-plan__p { margin: 0 12px 8px; font-size: 13px; line-height: 1.45; color: #2d3b33; }
        .dr-plan__steps { margin: 0 12px 10px; padding-left: 20px; font-size: 13px; line-height: 1.55; color: #2d3b33; }
        .dr-joy { margin-top: 14px; padding: 4px 16px 14px; }
        .dr-joy .dc2 { border-top: 0; }
        .dr-note { margin: 0; font-size: 13px; color: #3e4b52; }
        .dr-meta { margin: 4px 0 0; font-size: 12.5px; color: #3e4b52; }
        .dr-bar { display: block; height: 6px; margin: 10px 0 2px; border-radius: 999px; background: #e6d8b8; overflow: hidden; }
        .dr-bar i { display: block; height: 100%; border-radius: 999px; background: #2e9c94; transition: width .4s ease; }
        .dr-bar--gold { background: rgba(251,243,226,.18); margin-top: 8px; }
        .dr-bar--gold i { background: linear-gradient(90deg, #e8b04a, #f6d98b); }
        .dr-steps { list-style: none; margin: 8px 0 0; padding: 0; }
        .dr-steps label { display: flex; align-items: flex-start; gap: 8px; padding: 3px 0; font-size: 13.5px; cursor: pointer; }
        .dr-steps input { margin-top: 3px; accent-color: #2e9c94; }
        .dr-steps .is-done { text-decoration: line-through; opacity: .6; }
        .dr-item__acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
        .dr-act { height: 34px; padding: 0 14px; border-radius: 999px; border: 1px solid rgba(20,35,26,.2); background: #fffdf6; color: #14231a; font-family: var(--bx-jak); font-size: 13px; font-weight: 700; cursor: pointer; }
        .dr-act--gold { background: #e8b04a; border-color: #e8b04a; }
        .dr-act--del { margin-left: auto; color: #b8401f; border-color: rgba(184,64,31,.3); }
        .dr-cat__hit { position: absolute; inset: 0; z-index: 2; border: 0; padding: 0; background: none; cursor: pointer; }
        .dr-cat__n { position: absolute; top: 8px; right: 8px; z-index: 1; padding: 3px 8px; border-radius: 999px; background: #e8b04a; color: #14231a; font-family: var(--bx-jak); font-size: 11px; font-weight: 800; }
        .dr-cat.is-empty img { filter: saturate(.35) brightness(.7); }
        .dr-cat.is-empty small { font-style: italic; }
        .dr-cat__act { position: absolute; top: 8px; left: 8px; z-index: 3; display: inline-flex; align-items: center; height: 26px; padding: 0 10px; border-radius: 999px; border: 1px solid rgba(251,243,226,.5); background: rgba(10,34,25,.75); color: #fbf3e2; font-family: var(--bx-jak); font-size: 11.5px; font-weight: 800; text-decoration: none; cursor: pointer; }
        .dr-cat.is-empty .dr-cat__act { background: #e8b04a; border-color: #e8b04a; color: #14231a; }
        .dr-journey { margin-top: 26px; }
        .dr-badges { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-top: 12px; }
        .dr-badge { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 12px 8px; border-radius: 14px; background: #fbf1dc; border: 1px dashed #d9c79e; text-align: center; color: #14231a; opacity: .75; }
        .dr-badge.is-on { opacity: 1; border-style: solid; border-color: #e8b04a; background: #fff6df; }
        .dr-badge__icon { font-size: 24px; }
        .dr-badge strong { font-size: 12.5px; font-weight: 700; line-height: 1.25; }
        .dr-badge small { font-size: 11px; color: #7a6a4a; }

        .dr-sheet { position: fixed; inset: 0; z-index: 80; display: grid; place-items: center; padding: 16px; background: rgba(10,20,14,.55); }
        .dr-form { width: min(520px, 100%); max-height: calc(100vh - 32px); overflow-y: auto; padding: 18px 18px 16px; border-radius: 18px; background: #fffaf0; border: 1px solid #e6d5ae; color: #14231a; box-shadow: 0 24px 60px -20px rgba(0,0,0,.6); }
        .dr-form__head { display: flex; justify-content: space-between; align-items: center; }
        .dr-form h2 { font-family: var(--bx-serif); font-size: 20px; font-weight: 600; }
        .dr-x { display: grid; place-items: center; width: 30px; height: 30px; border: 0; border-radius: 50%; background: #f3e6c6; color: #14231a; cursor: pointer; flex-shrink: 0; }
        .dr-flabel { display: block; margin: 12px 0 6px; font-family: var(--bx-jak); font-size: 12.5px; font-weight: 700; color: #3e4b52; }
        .dr-types { display: flex; flex-wrap: wrap; gap: 6px; }
        .dr-types button { padding: 6px 11px; border-radius: 999px; border: 1px solid #e2d3b0; background: #fbf1dc; font-family: var(--bx-jak); font-size: 12.5px; font-weight: 700; color: #14231a; cursor: pointer; }
        .dr-types button.is-on { background: #123524; border-color: #123524; color: #fbf3e2; }
        .dr-in { width: 100%; padding: 9px 12px; border-radius: 10px; border: 1px solid #e2d3b0; background: #fff; font: inherit; font-size: 14px; color: #14231a; }
        .dr-two { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; }
        .dr-stepin { display: flex; gap: 6px; align-items: center; margin-bottom: 6px; }
        .dr-addstep { margin-top: 2px; }
        .dr-form__foot { display: flex; justify-content: flex-end; align-items: center; gap: 16px; margin-top: 16px; }
        .dr-del { margin-right: auto; color: #b8401f; }

        @media (max-width: 900px) { .dr-list { grid-template-columns: minmax(0, 1fr); } .dr-badges { grid-template-columns: repeat(3, minmax(0, 1fr)); } }

        /* ---------- Mobile (dark jungle, purani theme) ---------- */
        @media (max-width: 767px) {
          .dr-title { color: #fbf3e2; }
          .dr-lede { color: #d9cdb2; }
          .dr-card { background: rgba(10,34,25,.68); border-color: rgba(232,176,74,.45); color: #fbf3e2; }
          .dr-hero { background: rgba(10,34,25,.78); border: 1.5px solid #e8b04a; padding: 13px 14px; flex-wrap: wrap; }
          .dr-hero .dr-cream { width: 100%; justify-content: center; }
          .dr-label { color: #f6d98b; }
          .dr-row { grid-auto-columns: 132px; }
          .dr-cat { height: 140px; }
          .dr-listhead h2 { color: #fbf3e2; }
          .dr-link { color: #3fd9e8; }
          .dr-act { background: rgba(251,243,226,.08); border-color: rgba(251,243,226,.3); color: #fbf3e2; }
          .dr-act--gold { background: #e8b04a; border-color: #e8b04a; color: #14231a; }
          .dr-act--del { color: #f3a08f; border-color: rgba(243,160,143,.4); }
          .dr-empty, .dr-emptycard p { color: #d9cdb2; }
          .dr-emptycard { flex-direction: column; align-items: flex-start; }
          .dr-cream--dark { background: #fbf3e2; color: #14231a; }
          .dr-chip { color: #e8b04a; }
          .dr-pill { background: rgba(251,243,226,.12); color: #e9dfc6; }
          .dr-pill--working { background: rgba(63,217,232,.15); color: #9beef6; }
          .dr-pill--achieved { background: rgba(232,176,74,.25); color: #f6d98b; }
          .dr-item h3 { color: #fbf3e2; }
          .dr-note, .dr-meta { color: #d9cdb2; }
          .dr-item__img { width: 78px; height: 78px; }
          .dr-live { color: #9be3b5; }
          .dr-plan { background: rgba(155,227,181,.08); border-color: rgba(155,227,181,.25); }
          .dr-plan__h { color: #9be3b5; }
          .dr-plan__p, .dr-plan__steps { color: #e9dfc6; }
          .dr-bar { background: rgba(251,243,226,.16); }
          .dr-badges { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .dr-badge { background: rgba(10,34,25,.6); border-color: rgba(232,176,74,.35); color: #fbf3e2; }
          .dr-badge.is-on { background: rgba(232,176,74,.16); border-color: #e8b04a; }
          .dr-badge small { color: #d9cdb2; }
          .dr-err { color: #f3a08f; }
          .dr-sheet { align-items: end; padding: 0; }
          .dr-dsheet { width: 100%; max-height: 90vh; border-radius: 18px 18px 0 0; background: #0f2e22; border-top: 1.5px solid #e8b04a; }
          .dr-dsheet__bar span { color: #d9cdb2; }
          .dr-dsheet .dr-x { background: rgba(251,243,226,.12); color: #fbf3e2; }
          .dr-form { width: 100%; max-height: 88vh; border-radius: 18px 18px 0 0; }
          .dr-form .dr-err { color: #b8401f; }
          .dr-form .dr-cream--dark { background: #123524; color: #fbf3e2; }
          .dr-form .dr-link { color: #2e9c94; }
          .dr-form .dr-del { color: #b8401f; }
        }
      `}</style>
    </BountyShell>
  );
}

/** Paise wale sapne ka seedha, sachcha rasta — Bounty ke asli paid collabs ke average se */
function EarnPlan({ target, followers }) {
  const [open, setOpen] = useState(false);
  const p = earnPlan(target, followers);
  const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
  return (
    <div className="dr-plan">
      <button type="button" className="dr-plan__h" onClick={() => setOpen(!open)} aria-expanded={open}>
        🧭 How you&apos;ll reach {inr(target)} a month <span>{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <>
          <p className="dr-plan__p">
            On Bounty, a paid collab pays about {inr(FEE_DATA.all)} on average ({inr(FEE_DATA.small)} under 5K followers, {inr(FEE_DATA.mid)} at 5K–20K). With your {followers ? followers.toLocaleString("en-IN") : "current"} followers, that&apos;s about <b>{p.per} paid collabs a month</b> for {inr(target)} — so let&apos;s climb step by step:
          </p>
          <ol className="dr-plan__steps">
            {p.ladder.map((x, i) => (
              <li key={x.amt}>
                <b>{inr(x.amt)} a month</b> — about {x.n} paid collab{x.n === 1 ? "" : "s"}
                {i === 0 ? ". Apply to every paid campaign that fits (they show up below)." : i === 1 && p.tier === "small" ? ". Grow past 5K followers — fees go up." : i === p.ladder.length - 1 ? ". Bigger accounts get bigger fees — keep growing past 20K." : "."}
              </li>
            ))}
          </ol>
          <p className="dr-plan__p">
            <b>More ways to get there:</b> affiliate links on products you love, UGC videos for brands (no posting needed), and editing reels for other creators.
          </p>
        </>
      )}
    </div>
  );
}

