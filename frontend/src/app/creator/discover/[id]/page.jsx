"use client";

import BriefBlocks from "@/components/creator/BriefBlocks";
import ApplySteps, { holdSteps } from "@/components/creator/ApplySteps";
import IgHandleBox from "@/components/creator/IgHandleBox";
import { STEP_NAME } from "@/lib/steps";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import BountyShell, { ConnectInstagramSheet } from "@/components/creator/BountyShell";
import { RumiTip } from "@/components/creator/OnboardShell";
import { useSession, useJoinGate, useOpenCampaigns, useCovers, coverOf, typeKey, kindOf, compLine, compSub, delivLine, whoList, fdate, applyTo, myApplyProfiles, codeFill, safeLink, errText, pendingApply, clearPendingApply, markStayOn, noteSource, rememberApply, feeOf, feeMyOffer, money } from "@/services/creator";
import FeeDeal from "@/components/creator/FeeDeal";
import { TYPE_LABEL, journeyFor, deadlineFrom, getSidekick } from "@/components/creator/data";
import { ArrowLeft, Gift, Film, Calendar, ShieldCheck, Megaphone, Lock, FileText, ChevronDown } from "@/components/ui/Icons";

// participation stage → chhota label (purane STAGE_SHORT / spill)
const STAGE = { ...STEP_NAME, invited: "Invited" };

/**
 * /creator/discover/[id] — campaign ka brief (Supabase) + Apply.
 * Apply = purane applyToCampaign: eligibility check → (ek se zyada profile ho to chuno) → apply_to_campaign_v2.
 * Instagram/WhatsApp connect nahi → Connect Instagram sheet.
 */
// approve ke baad wale step — inke liye brief nahi, seedha My campaigns ka campaign page
const TRACK_STAGES = new Set(["brand_confirmed", "accepted", "contract_sent", "contract_signed", "address_confirmed", "product_sent", "content_created", "changes_requested", "content_submitted", "content_approved", "completed"]);

// journey ke har step ki ek line (tap karne par)
const JOURNEY_HELP = {
  Apply: "Tap Apply now — it takes about 30 seconds.",
  "Get selected": "The brand reviews applications. If you're picked, we tell you on WhatsApp and in the app.",
  "Sign agreement": "Read and sign your agreement in the app — your fee is written in it.",
  "Receive kit": "We ship the product to the address you confirm in the app.",
  "Visit the place": "Visit on the date and time booked for you.",
  Create: "Make your video as per the brief and upload it in the app. Post only after the brand approves it.",
  "Get paid": "Your fee is paid to your bank / UPI after your post goes live.",
  "Your analytics": "See how your post is doing under Analytics.",
};

export default function CampaignBrief() {
  const { id } = useParams();
  const router = useRouter();
  const [s] = useSession();
  const gate = useJoinGate();
  const locked = gate.locked;
  const covers = useCovers();
  // login wala har creator (Instagram connect na bhi ho) — apni list (my_stage + eligibility) taaki apply ke baad "on hold" steps dikhe
  const { loading, list, error, reload } = useOpenCampaigns({ publicList: false, skip: gate.loading });
  const x = useMemo(() => list.find((r) => String(r.campaign_id) === String(id)), [list, id]);

  const [why, setWhy] = useState(null); // eligibility jab not eligible
  const [briefOpen, setBriefOpen] = useState(true);
  const [jStep, setJStep] = useState(null); // journey ka step tap → ek line mein kya hota hai (Clarity: log in par tap kar rahe the)
  const [sheet, setSheet] = useState(false);
  const [needIg, setNeedIg] = useState(false); // Instagram handle / naam chahiye (apply se pehle)
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [pick, setPick] = useState(null); // { profiles, value }
  const [appliedAs, setAppliedAs] = useState(null);
  const [sending, setSending] = useState(0); // 0 = nahi, 1..3 = "Submitting" ke steps
  const [party, setParty] = useState(false); // 🎉 verify hote hi
  // 8 Dec 2026: Apply dabaya → mobile par poora apply process full screen (desktop par wahi box); link se aaye to sirf Apply tak scroll
  const [full, setFull] = useState(false);
  // 📱 Mobile: "Apply now" button page ke neeche hota tha — Clarity mein 15 mein se 15 log bina scroll kiye nikal gaye.
  // Jab asli Apply button screen par na dikhe → neeche chipka "Apply now" (wahi kaam karta hai).
  const [applyEl, setApplyEl] = useState(null);
  const [applySeen, setApplySeen] = useState(true);
  useEffect(() => {
    if (!applyEl || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setApplySeen(e.isIntersecting), { rootMargin: "0px 0px -90px 0px" });
    io.observe(applyEl);
    return () => io.disconnect();
  }, [applyEl]);
  // login ke turant baad apne aap apply wala aaya (guest ne Apply dabaya tha) → load hote waqt bhi wahi bataao
  const [autoMode, setAutoMode] = useState(false);
  useEffect(() => {
    if (pendingApply() === String(id)) setAutoMode(true);
  }, [id]);
  const [glow, setGlow] = useState(false);

  const sk = getSidekick(s.sidekick);
  useEffect(() => setWhy(null), [id]);
  // "View brief" (card se #brief) → seedha brief wala hissa, khula hua
  useEffect(() => {
    if (typeof window === "undefined" || window.location.hash !== "#brief") return;
    setBriefOpen(true);
    let n = 0;
    const t = setInterval(() => {
      const el = document.getElementById("brief");
      if (el || ++n > 25) {
        clearInterval(t);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 250);
    return () => clearInterval(t);
  }, [id]);
  // ---------- Apply ----------
  // Apply first, complete later: sabko apply karne do. Profile mein kuch MISSING ho to application "on hold" +
  // steps (ApplySteps). Sirf asli mismatch (data hai par brief se bahar) par backend mana karta hai → sach batao.
  const doApply = async (profile) => {
    setBusy(true);
    setErr("");
    setSending(1);
    const t0 = Date.now();
    const tick = setInterval(() => setSending((n) => Math.min(n + 1, 4)), 550);
    const r = await applyTo(x.campaign_id, profile);
    // poora process dikhe (save → matching → check → brand) — bahut tez ho to bhi har step ek pal
    const wait = 2300 - (Date.now() - t0);
    if (wait > 0) await new Promise((ok) => setTimeout(ok, wait));
    clearInterval(tick);
    setSending(0);
    setBusy(false);
    if (r.needIg) return setNeedIg(true);
    if (r.notEligible) return setWhy(r.notEligible);
    if (r.error) return setErr(r.error);
    try {
      window.sessionStorage.setItem(`bx_hold_${x.campaign_id}`, "1");
    } catch {
      /* ignore */
    }
    setPick(null);
    setAppliedAs(profile || "");
    noteSource(x.campaign_id);
    reload();
  };
  // 💰 "creator quotes" campaign: apply se pehle apni fee — apply hote hi team ko jaati hai (baat-cheet My campaigns / yahin)
  const [askQuote, setAskQuote] = useState(false);
  const [quote, setQuote] = useState("");
  const qKey = x ? `bx_quote_${x.campaign_id}` : "";
  const fee = feeOf(x);
  const quoteMode = !!(fee && fee.mode === "quote");
  const pendingQuote = () => {
    try {
      return qKey ? window.sessionStorage.getItem(qKey) : null;
    } catch {
      return null;
    }
  };
  const submitQuote = (e) => {
    e.preventDefault();
    const v = Math.round(Number(String(quote || s.rates?.reel || "").replace(/[^\d]/g, "")));
    if (!(v > 0)) return setErr("Enter your fee in ₹.");
    if (fee.min && v < Number(fee.min)) return setErr(`The fee for this campaign is ${money(fee.min)}${fee.max ? ` – ${money(fee.max)}` : " or more"}.`);
    if (fee.max && v > Number(fee.max)) return setErr(`The fee for this campaign is ${fee.min ? `${money(fee.min)} – ` : "up to "}${money(fee.max)}.`);
    try {
      window.sessionStorage.setItem(qKey, String(v));
    } catch {
      /* ignore */
    }
    setErr("");
    setAskQuote(false);
    startApply(true);
  };
  // apply ho gaya + quote abhi bheja nahi → bhejo (ek baar)
  const quoteSent = useRef(false);
  const [qTick, setQTick] = useState(0); // quote jaate hi fee box dobara load
  useEffect(() => {
    const pid = x && x.my_participation_id;
    const q = pendingQuote();
    if (!pid || !q || quoteSent.current) return;
    quoteSent.current = true;
    feeMyOffer(pid, Number(q)).then((r) => {
      if (!r.error)
        try {
          window.sessionStorage.removeItem(qKey);
        } catch {
          /* ignore */
        }
      setQTick((n) => n + 1);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [x && x.my_participation_id]);
  // pehle se is campaign mein (approve ho chuke — contract / address / video wale step) → seedha apne campaign page par
  const goneOn = !!(x && x.my_participation_id && TRACK_STAGES.has(String(x.my_stage || "")));
  useEffect(() => {
    if (goneOn) router.replace(`/creator/my-campaigns/${x.my_participation_id}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goneOn]);
  const startApply = async (quoted) => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); // keyboard khula ho to band (full screen aadha na dikhe)
    setFull(true);
    setGlow(false);
    if (quoteMode && quoted !== true && !pendingQuote()) return setAskQuote(true);
    setBusy(true);
    setErr("");
    const profs = await myApplyProfiles();
    setBusy(false);
    // ek se zyada profile → chuno; ek hi ho to wahi
    if (profs.length > 1) return setPick({ profiles: profs, value: profs[0].handle });
    return doApply(profs[0] ? profs[0].handle : null);
  };
  // Share / ad link se aaya: login ke baad yahin aaya → apne aap apply (ek baar). Baaki steps (Instagram, profile) neeche ApplySteps mein.
  const autoDone = useRef(false);
  const hasStage = !!(x && x.my_stage);
  // card ka "Apply" (#apply) → seedha Apply box tak, chamak ke saath (apply creator khud dabaye)
  const hashDone = useRef(false);
  useEffect(() => {
    if (!x || hashDone.current || typeof window === "undefined" || window.location.hash !== "#apply") return;
    hashDone.current = true;
    setTimeout(() => {
      document.getElementById("apply")?.scrollIntoView({ behavior: "smooth", block: "center" });
      setGlow(true);
    }, 400);
  }, [x]);
  useEffect(() => {
    if (!x || autoDone.current) return;
    const pend = pendingApply();
    if (!pend) return;
    // creator ne khud koi doosra campaign khola → purana "apply karna hai" bhool jao (warna baad mein wahi zabardasti khulta)
    if (pend !== String(id) && pend !== String(x.campaign_id)) return clearPendingApply();
    autoDone.current = true;
    clearPendingApply();
    markStayOn(String(id));
    if (hasStage) return; // pehle se applied
    // guest ne login se pehle Apply dabaya tha → ab apne aap apply (mobile par seedha full screen, page idhar-udhar scroll nahi);
    // jo kami hai (Instagram / profile) wahi ApplySteps mein turant bharwate hain
    if (window.innerWidth > 760) document.getElementById("apply")?.scrollIntoView({ behavior: "smooth", block: "center" });
    startApply();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [x, id, hasStage]);
  // on hold tha → ab sab poora (Instagram connect / profile bhara) → ek baar 🎉
  const elOk = !!(x && (x.my_stage || appliedAs !== null) && x.eligibility && x.eligibility.eligible === true);
  useEffect(() => {
    if (!elOk) return;
    try {
      if (!window.sessionStorage.getItem(`bx_hold_${id}`)) return;
      window.sessionStorage.removeItem(`bx_hold_${id}`);
    } catch {
      return;
    }
    const t = setTimeout(() => setParty(true), 0);
    return () => clearTimeout(t);
  }, [elOk, id]);

  // beech ke step (Instagram / profile) se wapas aaye aur abhi on hold → process phir full screen
  const holdBack = !!(x && x.my_stage && x.eligibility && x.eligibility.eligible === false && !holdSteps(x.eligibility).final);
  useEffect(() => {
    try {
      if (holdBack && window.sessionStorage.getItem(`bx_hold_${id}`)) setFull(true);
    } catch {
      /* ignore */
    }
  }, [holdBack, id]);
  useEffect(() => {
    if (!full || typeof window === "undefined" || !window.matchMedia("(max-width: 767px)").matches) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [full]);

  if ((gate.loading && !x) || (loading && !x))
    return (
      <BountyShell>
        {autoMode ? (
          <div className="cb-msg cb-msg--auto" role="status">
            <span className="cb-send__spin" aria-hidden="true" />
            <b>You&apos;re logged in ✓</b>
            <span>Opening the campaign to finish your application…</span>
          </div>
        ) : (
          <p className="cb-msg">Loading brief…</p>
        )}
        <style>{`.cb-msg--auto { display: flex; flex-direction: column; align-items: center; gap: 8px; margin: 80px auto; } .cb-msg--auto b { font-size: 16px; color: #14231a; } .cb-msg--auto .cb-send__spin { width: 34px; height: 34px; border-radius: 50%; border: 3px solid rgba(18,53,36,.2); border-top-color: #123524; animation: cbSpinA .8s linear infinite; } @keyframes cbSpinA { to { transform: rotate(360deg); } }`}</style>
        <style>{`.cb-msg { margin: 40px auto; text-align: center; font-size: 14px; color: #3e4b52; }`}</style>
      </BountyShell>
    );
  if (error || !x)
    return (
      <BountyShell>
        <Link href="/creator/discover" className="cb-back0">
          <ArrowLeft size={13} /> Back to campaigns
        </Link>
        <p className="cb-msg">
          {error ? (
            <>
              Couldn&apos;t load this campaign — {errText(error)}{" "}
              <button type="button" onClick={() => reload()}>
                Retry
              </button>
            </>
          ) : (
            "This campaign isn't open any more."
          )}
        </p>
        <style>{`.cb-msg { margin: 40px auto; text-align: center; font-size: 14px; color: #3e4b52; } .cb-msg button { border: 0; background: none; font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; } .cb-back0 { display: inline-flex; align-items: center; gap: 6px; margin: 10px 0; font-size: 14px; font-weight: 700; color: #14231a; }`}</style>
      </BountyShell>
    );

  const k = kindOf(x);
  const noProd = k === "paid" || k === "visit";
  const vz = k === "visit" && x.visit && typeof x.visit === "object" ? x.visit : null;
  const COVER_TXT = { food: "Food / meal", stay: "Stay", entry: "Entry / experience", travel: "Travel", service: "Service / treatment" };
  const t = x.terms || {};
  const b = x.video_brief || {};
  const who = whoList(x);
  const el = x.eligibility || null;
  const stage = x.my_stage;
  const applied = !!stage || !!appliedAs;
  const tags = [].concat(x.hashtags || [], (x.mentions || []).map((m) => (String(m).charAt(0) === "@" ? m : "@" + m)));
  const deadline = t.content_days ? `${t.content_days} days after ${deadlineFrom(k)}` : x.ends_on ? `Till ${fdate(x.ends_on)}` : "Shown in your agreement";
  const usage = t.ad_rights_months ? `${t.ad_rights_months} month${t.ad_rights_months > 1 ? "s" : ""}` : "None";


  const notOk = why ? (why.criteria || []).filter((c) => !c.ok) : [];
  // sirf jo profile mein BHARA hi nahi hai uske liye seedha us field par le jaane wala button (85 followers jaisi asli kami par nahi)
  const fixOf = (c, cid) => {
    const have = String(c.have || "");
    if (!/not in your profile|not set in your profile|no city|no categories|not connected|not yet|add it/i.test(have)) return null;
    const back = `&back=${encodeURIComponent(`/creator/discover/${cid}`)}`;
    const k = String(c.key || "").toLowerCase();
    if (k === "gender") return { label: "Add your gender", href: `/creator/profile/about?focus=ab-gender${back}` };
    if (k === "age") return { label: "Add your birthday", href: `/creator/profile/about?focus=ab-dob${back}` };
    if (k === "location" || k === "city") return { label: "Add your city", href: `/creator/profile/content?focus=yc-city${back}` };
    if (k === "categories" || k === "category") return { label: "Pick your categories", href: `/creator/profile/content?focus=yc-cats${back}` };
    if (k === "instagram" || k === "followers" || k === "engagement") return { label: "Connect Instagram", href: `/creator/profile/instagram?x=1${back}` };
    return { label: "Update your profile", href: `/creator/profile?x=1${back}` };
  };
  const fixable = notOk.some((c) => /not in your profile|not set in your profile|no city|no categories|not connected/i.test(c.have || ""));
  const line = (label, v) => {
    v = codeFill(x, v);
    return v ? (
      <>
        <p className="cb-k">{label}</p>
        <p className="cb-v cb-pre">{v}</p>
      </>
    ) : null;
  };

  return (
    <BountyShell>
      <title>{`${x.name || "Campaign"} — Bounty`}</title>

      <div className="cb">
        {/* ---------- Left: details ---------- */}
        <section className="cb-left">
          <Link href="/creator/discover" className="cb-back">
            <ArrowLeft size={13} /> Back to campaigns
          </Link>
          <div className="cb-img">
            <img src={coverOf(x, covers)} alt="" />
            <span className="cb-type">{TYPE_LABEL[typeKey(x)]}</span>
          </div>
          <h1 className="cb-title">{x.name || "Campaign"}</h1>
          <p className="cb-brand">{x.brand}</p>

          <div className="cb-grid">
            <div className="cb-box">
              <Gift size={16} />
              <span>
                <strong>{compLine(x)}</strong>
                <small>{compSub(x)}</small>
              </span>
            </div>
            <div className="cb-box">
              <Film size={16} />
              <span>
                <strong>{delivLine(x)}</strong>
                <small>Submit draft for approval</small>
              </span>
            </div>
            <div className="cb-box">
              <Calendar size={15} />
              <span>
                <b>Deadline:</b>
                <small>{deadline}</small>
              </span>
            </div>
            <div className="cb-box">
              <ShieldCheck size={15} />
              <span>
                <b>Usage rights:</b>
                <small>{usage}</small>
              </span>
            </div>
            <div className="cb-box">
              <Megaphone size={15} />
              <span>
                <b>Collab post:</b>
                <small>{t.collab_rights ? "Required" : "Not required"}</small>
              </span>
            </div>
            <div className="cb-box">
              <Lock size={15} />
              <span>
                <b>Exclusivity:</b>
                <small>{t.exclusivity || "None"}</small>
              </span>
            </div>
          </div>

          <ol className="cb-journey">
            {journeyFor(k, vz).map(([ic, j]) => (
              <li key={j}>
                <button type="button" className={jStep === j ? "is-on" : ""} onClick={() => setJStep(jStep === j ? null : j)} aria-expanded={jStep === j}>
                  <span>{ic}</span>
                  {j}
                </button>
              </li>
            ))}
          </ol>
          {jStep && JOURNEY_HELP[jStep] && <p className="cb-jhelp">{JOURNEY_HELP[jStep]}</p>}
        </section>

        {/* ---------- Right: apply + brief ---------- */}
        <section className="cb-right">
          <div id="apply" className={`cb-cta ${full ? "is-full" : ""} ${glow ? "is-glow" : ""}`}>
            {full && (
              <div className="cb-full__top">
                <button type="button" className="cb-full__x" onClick={() => setFull(false)} aria-label="Back to campaign">
                  ← Back to campaign
                </button>
                <span className="cb-full__name">{x.name || "Campaign"}</span>
              </div>
            )}
            {sending ? (
              <div className="cb-send" role="status" aria-live="polite">
                <span className="cb-send__spin" aria-hidden="true" />
                <p className="cb-send__h">Applying to {x.name || "this campaign"}…</p>
                <ul>
                  <li className={sending >= 1 ? "is-on" : ""}>{sending > 1 ? "✓" : "•"} Saving your application</li>
                  <li className={sending >= 2 ? "is-on" : ""}>{sending > 2 ? "✓" : "•"} Matching your profile with the brief</li>
                  <li className={sending >= 3 ? "is-on" : ""}>{sending > 3 ? "✓" : "•"} Checking followers, city &amp; category</li>
                  <li className={sending >= 4 ? "is-on" : ""}>• Getting it ready for the brand</li>
                </ul>
              </div>
            ) : applied ? (
              <>
                {party && (
                  <div className="cb-party" role="status">
                    <div className="cb-party__dots" aria-hidden="true">
                      {Array.from({ length: 14 }).map((_, i) => (
                        <i key={i} style={{ "--i": i }} />
                      ))}
                    </div>
                    🎉 <b>You&apos;re all set!</b> Your application is now with our team for review.
                  </div>
                )}
                {["applied", "eligible", undefined, null, ""].includes(stage) && el && el.eligible === false ? (
                  <ApplySteps el={el} cid={x.campaign_id || id} onChange={reload} />
                ) : (
                  <div className="cb-done">✓ {stage && stage !== "applied" ? STAGE[stage] || "Applied" : `Applied — under review${appliedAs ? " · @" + appliedAs : ""}`}</div>
                )}
                {quoteMode && x.my_participation_id && (qTick > 0 || !pendingQuote()) && <FeeDeal key={`${x.my_participation_id}:${qTick}`} pid={x.my_participation_id} dark suggest={s.rates?.reel || ""} />}
                <p>
                  {x.my_participation_id ? (
                    <Link href={`/creator/my-campaigns/${x.my_participation_id}`}>Track it in My campaigns →</Link>
                  ) : (
                    <Link href="/creator/my-campaigns">Track it in My campaigns →</Link>
                  )}
                </p>
              </>
            ) : x.applications_closed ? (
              <>
                <div className="cb-done cb-done--off">🔒 Applications closed</div>
                <p>The brand has picked its creators. <Link href="/creator/discover">Find campaigns that fit you →</Link></p>
              </>
            ) : askQuote ? (
              <form className="cb-quote" onSubmit={submitQuote} noValidate>
                <p className="cb-quote__h">💰 What fee do you want?</p>
                <p className="cb-quote__sub">
                  One fee for all the deliverables ({delivLine(x)}).{" "}
                  {fee.min || fee.max ? `This campaign pays ${fee.min ? money(fee.min) : "any amount"} – ${fee.max ? money(fee.max) : "any amount"}. ` : ""}
                  The team may reply with an offer — you&apos;ll see it in My campaigns.
                </p>
                <label className="cb-quote__l" htmlFor="cb-quote-in">
                  Your fee (₹)
                </label>
                <input
                  id="cb-quote-in"
                  className="bx-input cb-quote__in"
                  inputMode="numeric"
                  autoFocus
                  placeholder={s.rates?.reel ? String(s.rates.reel) : "e.g. 5000"}
                  value={quote}
                  onChange={(e) => (setQuote(e.target.value.replace(/[^\d]/g, "").slice(0, 8)), setErr(""))}
                />
                {s.rates?.reel && !quote && <p className="cb-quote__hint">Your rate card says {money(s.rates.reel)} per reel — tap Apply to use it, or type a new fee.</p>}
                <button type="submit" className="bx-btn bx-btn--sky bx-btn--lg bx-btn--block cb-quote__cta" disabled={busy}>
                  Apply with this fee →
                </button>
                <p>
                  <button type="button" className="cb-linkbtn" onClick={() => setAskQuote(false)}>
                    Cancel
                  </button>
                </p>
              </form>
            ) : pick ? (
              <>
                <div className="cb-pick" role="radiogroup" aria-label="Apply with">
                  <p className="cb-pick__h">Pick the profile you want to apply with — the brand reviews this one.</p>
                  {pick.profiles.map((p) => (
                    <label key={p.handle} className={pick.value === p.handle ? "is-on" : ""}>
                      <input type="radio" name="cb-pick" checked={pick.value === p.handle} onChange={() => setPick({ ...pick, value: p.handle })} />
                      <span>
                        <b>@{p.handle}</b>
                        <small>
                          {p.label}
                          {p.followers != null ? ` · ${Number(p.followers).toLocaleString("en-IN")} followers` : ""}
                        </small>
                      </span>
                    </label>
                  ))}
                </div>
                <button type="button" className="bx-btn bx-btn--sky bx-btn--lg bx-btn--block" disabled={busy} onClick={() => doApply(pick.value)}>
                  {busy ? "Applying…" : "Apply →"}
                </button>
                <p>
                  <button type="button" className="cb-linkbtn" onClick={() => setPick(null)}>
                    Cancel
                  </button>
                </p>
              </>
            ) : needIg ? (
              <IgHandleBox
                onSaved={() => {
                  setNeedIg(false);
                  startApply();
                }}
                onConnect={() => {
                  rememberApply(x.campaign_id || id);
                  setSheet(true);
                }}
                onCancel={() => setNeedIg(false)}
              />
            ) : why ? (
              <div className="cb-why">
                <p>
                  <b>😕 Oops! You&apos;re not eligible for this campaign.</b>
                </p>
                {(why.criteria || []).length > notOk.length && (
                  <p className="cb-why__sum">
                    You match {(why.criteria || []).length - notOk.length} of {(why.criteria || []).length} things this brand asked for:
                  </p>
                )}
                <ul>
                  {(why.criteria || [])
                    .filter((c) => c.ok)
                    .map((c) => (
                      <li key={"ok-" + (c.key || c.need)} className="cb-why__ok">
                        <span className="cb-why__t">
                          ✓ <b>{c.need}</b>
                          {c.have && <small>{c.have}</small>}
                        </span>
                      </li>
                    ))}
                  {notOk.map((c) => {
                    // jo field missing hai → bagal mein use bharne ka button (Add your … / Connect Instagram); baaki par kuch nahi
                    const fx = fixOf(c, x.campaign_id || id);
                    return (
                      <li key={c.key || c.need}>
                        <span className="cb-why__t">
                          ✗ <b>{c.need}</b>
                          <small>{c.have}</small>
                        </span>
                        {fx && (
                          <Link href={fx.href} className="cb-fix">
                            {fx.label} →
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <p>
                  <Link href="/creator/discover">Find campaigns that fit you →</Link>
                </p>
              </div>
            ) : (
              <>
                <button ref={setApplyEl} type="button" className="bx-btn bx-btn--sky bx-btn--lg bx-btn--block" disabled={busy} onClick={startApply}>
                  {busy ? "One moment…" : "Apply now →"}
                </button>
                <p>Takes 30 seconds. You review and accept terms if selected.</p>
                {!applySeen && !full && (
                  <div className="cb-stick">
                    <span className="cb-stick__t">
                      <b>{x.name || "This campaign"}</b>
                      <small>{compLine(x) || "Brand collab"} · takes 30 sec</small>
                    </span>
                    <button type="button" className="bx-btn bx-btn--sky" disabled={busy} onClick={() => startApply()}>
                      {busy ? "…" : "Apply now →"}
                    </button>
                  </div>
                )}
              </>
            )}
            {err && <p className="cb-err">{err}</p>}
          </div>

          <div id="brief" className="bx-card cb-brief" style={{ scrollMarginTop: 80 }}>
            <button type="button" className="cb-brief__head" onClick={() => setBriefOpen(!briefOpen)} aria-expanded={briefOpen}>
              <FileText size={15} /> Read full creative brief
              <ChevronDown size={15} />
            </button>
            {briefOpen && (
              <div className="cb-brief__body">
                {!b.what_to_shoot && line("Brief", x.brief)}
                <BriefBlocks
                  brief={b}
                  deliverables={x.deliverables_text}
                  more={[
                    { key: "km", icon: "💬", label: "Key messages", text: b.key_messages },
                    { key: "dos", icon: "✅", label: "Do's", text: b.dos },
                    { key: "donts", icon: "🚫", label: "Don'ts", text: b.donts },
                    { key: "cap", icon: "✍️", label: "Caption to use", text: b.caption },
                    { key: "tags", icon: "#️⃣", label: "Must include in caption", text: tags.join(" ") },
                    { key: "refs", icon: "🔗", label: "References", text: b.reference_links },
                    { key: "post", icon: "🗓️", label: "Posting note", text: b.posting_note },
                  ]}
                />
                {vz && (
                  <div className="cb-visit">
                    <p className="cb-k">📍 Where you go</p>
                    {(vz.venues || []).map((v, i) => (
                      <div key={i} className="cb-vplace">
                        <b>{v.name}</b>
                        {v.city ? ` · ${v.city}` : ""}
                        <small>{v.address}</small>
                        {v.map_url && (
                          <a href={safeLink(v.map_url)} target="_blank" rel="noopener noreferrer">
                            Open in Google Maps ↗
                          </a>
                        )}
                      </div>
                    ))}
                    <p className="cb-v">
                      {vz.mode === "experience" ? "🎁 Free experience — no payment" : `💰 Visit + payment${vz.pay_mode === "full_after" ? " · paid in full after the campaign" : vz.advance_pct ? ` · ${vz.advance_pct}% advance, the rest after posting` : ""}`}
                    </p>
                    {(vz.covers || []).length > 0 && <p className="cb-v">Covered for you: {(vz.covers || []).map((c) => COVER_TXT[c] || c).join(", ")}{vz.plus_one ? " · plus one allowed" : ""}</p>}
                    <p className="cb-v">
                      {{ local: "For creators who live near this place.", travel_covered: "Creators from other cities can apply — travel and stay are covered.", travel_own: "Creators from other cities can apply if they can come on their own." }[vz.reach] || ""}
                    </p>
                    {(vz.window_start || vz.window_end) && (
                      <p className="cb-v">
                        Visit between {vz.window_start ? fdate(vz.window_start) : "—"} and {vz.window_end ? fdate(vz.window_end) : "—"}
                      </p>
                    )}
                    {vz.slots && <p className="cb-v">Slots: {vz.slots}</p>}
                    {vz.notes && <p className="cb-v cb-pre">{vz.notes}</p>}
                  </div>
                )}
                <p className="cb-k">Deliverables</p>
                <p className="cb-v cb-pre">{x.deliverables_text || delivLine(x)}</p>
                {x.product_link && (
                  <p className="cb-v">
                    <a href={safeLink(x.product_link)} target="_blank" rel="noopener noreferrer">
                      View product ↗
                    </a>
                  </p>
                )}
                {(x.attachments || []).length > 0 && (
                  <>
                    <p className="cb-k">Files</p>
                    {(x.attachments || []).map((a, i) => (
                      <p key={i} className="cb-v">
                        <a href={safeLink(a.url)} target="_blank" rel="noopener noreferrer">
                          📎 {a.name || "file"}
                        </a>
                      </p>
                    ))}
                  </>
                )}
                <p className="cb-terms">ⓘ Terms &amp; disclosure</p>
                <ul>
                  {t.content_days && (
                    <li>
                      Post within <b>{t.content_days} days</b> of {k === "visit" ? "your visit" : noProd ? "getting the video brief" : "receiving the product"}
                    </li>
                  )}
                  <li>
                    Submit your video in the app first — post <b>only after the brand approves it</b>
                  </li>
                  {t.ad_rights_months && (
                    <li>
                      Ad rights: the brand may use your content for <b>{usage}</b>
                    </li>
                  )}
                  {t.collab_rights && (
                    <li>
                      Add the brand as an Instagram <b>collaborator</b> on the post
                    </li>
                  )}
                  {k && k !== "barter" && !(vz && vz.mode === "experience") && (
                    <li>
                      <b>Paid:</b> your fee is written into your own agreement
                    </li>
                  )}
                  {t.blacklist_clause && (
                    <li>
                      Not delivering after you {k === "visit" ? "visit" : noProd ? "sign" : "receive the product"} blocks your account
                      {t.reship_clause && !noProd ? " and you must re-ship the product" : ""}
                    </li>
                  )}
                  <li>Disclose the collaboration (Paid partnership / #ad) as per ASCI</li>
                </ul>
                {(x.cities || []).length > 0 && (
                  <>
                    <p className="cb-k">Cities</p>
                    <p className="cb-v">{x.cities.join(", ")}</p>
                  </>
                )}
                {(x.languages || []).length > 0 && (
                  <>
                    <p className="cb-k">Languages</p>
                    <p className="cb-v">{x.languages.join(", ")}</p>
                  </>
                )}
                {line("Posting note", b.posting_note)}
              </div>
            )}
          </div>

          <RumiTip className="cb-rumi" name={sk.name} img={sk.img} text={`The deadline starts after ${deadlineFrom(k)} — read the brief first.`} />
        </section>
      </div>

      <ConnectInstagramSheet open={sheet} onClose={() => setSheet(false)} />

      <style>{`
        .cb { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 22px; align-items: start; }
        .cb-left { padding: 0; }
        .cb-back { display: inline-flex; align-items: center; gap: 6px; margin: 10px 0 10px; font-size: 14px; font-weight: 700; color: #14231a; }
        .cb-back:hover { color: #b8401f; }
        .cb-img { position: relative; height: 185px; border-radius: 4px; overflow: hidden; }
        .cb-img img { width: 100%; height: 100%; object-fit: cover; }
        .cb-type { position: absolute; left: 0; bottom: 12px; padding: 4px 10px; border-radius: 0 999px 999px 0; background: rgba(20,35,26,.9); border: 1px solid #3fd9e8; border-left: 0; color: #3fd9e8; font-family: var(--bx-jak); font-size: 10px; font-weight: 800; letter-spacing: .6px; text-transform: uppercase; }
        .cb-title { margin-top: 18px; text-align: center; font-family: var(--bx-serif); font-size: 30px; font-weight: 600; line-height: 1.2; color: #14231a; }
        .cb-brand { margin: 2px 0 18px; text-align: center; font-family: var(--bx-serif); font-size: 15px; font-weight: 400; letter-spacing: 3px; text-transform: uppercase; color: #3e4b52; }
        .cb-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .cb-box { display: flex; gap: 10px; align-items: flex-start; padding: 12px 14px; border-radius: 12px; background: #f3e4c3; border: 1px solid #e2d0a8; font-size: 12px; line-height: 1.4; color: #4a4436; }
        .cb-box svg { flex-shrink: 0; margin-top: 2px; color: #c0702a; }
        .cb-box strong { display: block; font-family: var(--bx-serif); font-size: 15px; font-weight: 600; line-height: 1.2; color: #14231a; }
        .cb-box small { display: block; font-size: 12px; color: #4a4436; }
        .cb-box b { font-size: 13px; font-weight: 700; color: #14231a; }
        .cb-box--wide { grid-column: 1 / -1; }
        .cb-journey { list-style: none; margin: 20px 0 0; padding: 0; display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; text-align: center; font-size: 11.5px; font-weight: 500; color: #14231a; }
        .cb-journey button { display: block; width: 100%; padding: 0; border: 0; background: none; font: inherit; color: inherit; cursor: pointer; }
        .cb-journey button.is-on span { border-color: var(--bx-gold, #e8b04a); background: #fff1cf; }
        .cb-jhelp { margin: 10px 0 0; padding: 9px 12px; border-radius: 10px; background: #fff7e3; border: 1px solid #ecd9ad; font-size: 13px; line-height: 1.45; color: #14231a; }
        .cb-journey span { display: grid; place-items: center; width: 36px; height: 36px; margin: 0 auto 5px; border-radius: 50%; border: 1px solid var(--bx-line); background: #fffaf0; font-size: 14px; }

        .cb-right { display: grid; gap: 14px; position: sticky; top: 90px; }
        .cb-quote { text-align: left; color: #fbf3e2; }
        .cb-quote p.cb-quote__h { margin: 0; font-size: 17px; font-weight: 800; color: #fbf3e2; }
        .cb-quote p.cb-quote__sub { margin: 4px 0 10px; font-size: 13.5px; line-height: 1.45; color: rgba(251,243,226,.85); }
        .cb-quote .cb-quote__l { display: block; margin: 6px 0 6px; font-size: 12px; font-weight: 800; letter-spacing: .6px; text-transform: uppercase; color: #fbf3e2; }
        .cb-quote .cb-quote__in { height: 48px; background: #fffdf6; border: 1px solid #e2d0a8; color: #14231a; -webkit-text-fill-color: #14231a; font-size: 18px; font-weight: 700; }
        .cb-quote .cb-quote__in::placeholder { color: #9a8f78; -webkit-text-fill-color: #9a8f78; font-weight: 500; }
        .cb-quote p.cb-quote__hint { margin: 6px 0 0; font-size: 12px; color: rgba(251,243,226,.8); }
        .cb-quote .cb-quote__cta { margin-top: 14px; }
        .cb-full__top { display: none; }
        .cb-cta.is-glow { box-shadow: 0 0 0 3px #e8b04a, 0 0 28px rgba(232,176,74,.55); animation: cbGlow 1.4s ease-in-out 3; }
        @keyframes cbGlow { 50% { box-shadow: 0 0 0 5px #f6d98b, 0 0 36px rgba(232,176,74,.75); } }
        .cb-cta { margin-top: 74px; padding: 14px 14px 12px; border-radius: 14px; background: #3d2f22; color: var(--bx-cream); text-align: center; }
        .cb-cta .bx-btn { height: 56px; font-family: var(--bx-jak); font-size: 19px; font-weight: 800; letter-spacing: -0.1px; color: #0b2530; }
        .cb-cta p { margin: 12px 0 0; font-size: 12px; font-weight: 500; color: #fbf3e2; line-height: 1.5; }
        .cb-cta a { color: var(--bx-gold-2); font-weight: 700; text-decoration: underline; }
        .cb-pre { white-space: pre-wrap; }
        .cb-brief a { font-weight: 700; color: #2e9c94; }
        .cb-err { color: #ffd3c4 !important; }
        .cb-done--off { background: #f8dcd2 !important; color: #b8401f !important; }
        .cb-linkbtn { border: 0; background: none; padding: 0; font: inherit; font-weight: 700; color: var(--bx-gold-2); text-decoration: underline; cursor: pointer; }
        .cb-why { margin-top: 12px; text-align: left; }
        .cb-send { padding: 10px 4px 4px; text-align: center; }
        .cb-send__spin { display: block; width: 38px; height: 38px; margin: 0 auto 10px; border-radius: 50%; border: 4px solid rgba(255,255,255,.18); border-top-color: var(--bx-sky); animation: cb-spin .8s linear infinite; }
        .cb-send__h { margin: 0 0 8px !important; font-size: 16px !important; font-weight: 800 !important; color: #fff !important; }
        .cb-send ul { margin: 0 auto; padding: 0; list-style: none; display: inline-grid; gap: 4px; text-align: left; }
        .cb-send li { font-size: 12.5px; color: rgba(251,243,226,.45); transition: color .3s; }
        .cb-send li.is-on { color: #fbf3e2; }
        @keyframes cb-spin { to { transform: rotate(360deg); } }
        .cb-party { position: relative; margin-bottom: 10px; padding: 12px; border-radius: 14px; background: rgba(46,160,90,.2); border: 1px solid rgba(110,210,140,.45); font-size: 13.5px; color: #e3f5e8; text-align: left; overflow: hidden; }
        .cb-party b { color: #fff; }
        .cb-party__dots i { position: absolute; top: -8px; left: calc(var(--i) * 7%); width: 7px; height: 11px; border-radius: 2px; background: hsl(calc(var(--i) * 47), 85%, 62%); animation: cb-fall 1.6s ease-in calc(var(--i) * 60ms) 2 both; }
        @keyframes cb-fall { from { transform: translateY(0) rotate(0); opacity: 1; } to { transform: translateY(90px) rotate(400deg); opacity: 0; } }
        @media (prefers-reduced-motion: reduce) { .cb-send__spin, .cb-party__dots i { animation: none; } }
        .cb-why p { margin: 0 0 8px !important; }
        .cb-why ul { margin: 0 0 8px; padding: 0; list-style: none; display: grid; gap: 6px; }
        .cb-why li { padding: 8px 10px; border-radius: 10px; background: rgba(255,211,196,.12); font-size: 12.5px; color: #ffd3c4; line-height: 1.4; }
        .cb-why li { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .cb-why__t { min-width: 0; }
        .cb-why__t small { display: block; margin-top: 2px; }
        .cb-fix { flex-shrink: 0; margin-left: auto; white-space: nowrap; display: inline-flex; align-items: center; margin-top: 0; padding: 7px 12px; border-radius: 999px; background: #fbf1dc; color: #1b2a20 !important; font-size: 12.5px; font-weight: 800; text-decoration: none !important; }
        .cb-fix:hover { background: #fff; }
        .cb-why li b { color: #fbf3e2; }
        .cb-why li.cb-why__ok { background: rgba(110,210,140,.14); color: #c9f2d5; }
        .cb-why__sum { font-size: 12.5px; color: #e3d8bd; }
        .cb-why small { color: #e9cdbd; }
        @media (max-width: 520px) { .cb-why li { flex-direction: column; align-items: flex-start; } .cb-fix { margin-left: 0; } }
        .cb-pick { display: grid; gap: 8px; margin-bottom: 12px; text-align: left; }
        .cb-pick__h { margin: 0 !important; }
        .cb-pick label { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border-radius: 12px; border: 1px solid rgba(251,243,226,.25); cursor: pointer; }
        .cb-pick label.is-on { border-color: #3fd9e8; background: rgba(63,217,232,.08); }
        .cb-pick input { margin-top: 3px; accent-color: #3fd9e8; }
        .cb-pick b { display: block; font-size: 14px; color: #fbf3e2; }
        .cb-pick small { font-size: 12px; color: #d9cdb2; }
        .cb-done { height: 50px; border-radius: 999px; background: var(--bx-ok-bg); color: var(--bx-ok); display: grid; place-items: center; font-size: 16px; font-weight: 800; }

        .cb-brief { padding: 2px 14px 14px; border-radius: 12px; background: #f6e8c9; border: 1px solid #e2d3b0; box-shadow: none; }
        .cb-brief__head { display: flex; align-items: center; gap: 8px; width: 100%; padding: 12px 0; border: 0; background: none; font-family: var(--bx-serif); font-size: 16px; font-weight: 600; text-align: left; color: #14231a; }
        .cb-brief__head svg:last-child { margin-left: auto; transition: transform .2s; }
        .cb-brief__head[aria-expanded="true"] svg:last-child { transform: rotate(180deg); }
        .cb-brief__body { padding-bottom: 4px; }
        .cb-v { margin: 0; font-size: 13.5px; color: #14231a; }
        .cb-visit { margin: 10px 0 12px; padding: 12px; border-radius: 10px; background: #f6f9f4; border: 1px solid #e1ead9; }
        .cb-vplace { display: flex; flex-direction: column; gap: 2px; margin: 6px 0 10px; font-size: 13.5px; }
        .cb-vplace small { color: #5b6b60; font-size: 12.5px; }
        .cb-vplace a { font-size: 12.5px; font-weight: 700; }
        .cb-terms { margin: 12px 0 6px; font-size: 13px; font-weight: 500; color: #14231a; }
        .cb-brief li { margin-bottom: 4px; }
        .cb-brief li b { font-weight: 700; }
        .cb-k { margin: 10px 0 4px; font-size: 12px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #8a6b32; }
        .cb-brief ul { margin: 0; padding-left: 17px; font-size: 13px; line-height: 1.5; color: #14231a; }
        .cb-brief__more { display: inline-flex; align-items: center; gap: 4px; margin-top: 6px; border: 0; background: none; padding: 0; font-size: 12.5px; font-weight: 700; color: var(--bx-teal); }
        .cb-rumi { justify-content: center; }

        @media (max-width: 1023px) {
          .cb { grid-template-columns: minmax(0, 1fr); }
          .cb-right { position: static; }
          .cb-cta { margin-top: 0; }
        }
        @media (max-width: 767px) {
          .cb-cta { margin-top: 0; }
          /* Apply process full screen (mobile) */
          .cb-cta.is-full { position: fixed; inset: 0; z-index: 95; margin: 0; padding: 0 18px 28px; border-radius: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; display: flex; flex-direction: column; text-align: center; box-shadow: none; animation: cbUp .22s ease; }
          .cb-cta.is-full > :not(.cb-full__top) { width: 100%; }
          .cb-cta.is-full .cb-full__top { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0 -18px 18px; padding: 14px 18px; background: #3d2f22; border-bottom: 1px solid rgba(232,176,74,.3); }
          .cb-full__x { padding: 0; border: 0; background: none; color: #f6d98b; font-family: var(--bx-jak); font-size: 14px; font-weight: 700; cursor: pointer; }
          .cb-full__name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: #d9cdb2; }
          @keyframes cbUp { from { transform: translateY(24px); opacity: 0; } to { transform: none; opacity: 1; } }
          .cb-cta .bx-btn { font-size: 16px; }
          .cb-back { font-family: var(--bx-jak); font-size: 13px; margin-top: 4px; }
          .cb-img { height: 200px; margin: 0 -16px; border-radius: 0; }
          .cb-title { font-size: 26px; }
          .cb-journey { font-size: 10.5px; font-weight: 600; }
          .cb-title { font-size: 26px; }
          .cb-journey span { width: 32px; height: 32px; }
        }
        /* chipka Apply — sirf mobile, bottom nav ke theek upar */
        .cb-stick { display: none; }
        @media (max-width: 767px) {
          .cb-stick {
            position: fixed; left: 10px; right: 10px; bottom: calc(104px + env(safe-area-inset-bottom)); z-index: 34;
            display: flex; align-items: center; gap: 10px; padding: 10px 10px 10px 14px; border-radius: 16px;
            background: #123524; border: 1px solid rgba(232,176,74,.55); box-shadow: 0 14px 30px -12px rgba(0,0,0,.6);
            color: #fbf3e2; text-align: left; animation: cbStick .2s ease;
          }
          .cb-stick__t { flex: 1; min-width: 0; display: flex; flex-direction: column; }
          .cb-stick__t b { font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .cb-stick__t small { font-size: 11.5px; color: #d9cdb2; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .cb-stick .bx-btn { flex-shrink: 0; height: 40px; padding: 0 16px; font-size: 14px; }
          @keyframes cbStick { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
        }
      `}</style>
    </BountyShell>
  );
}
