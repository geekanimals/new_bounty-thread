"use client";

import { useEffect, useRef, useState } from "react";
import { DREAM_BRANDS } from "@/components/creator/data";
import { saveDream, deleteDream, saveDreamAnswers, addDreamBrand, errText } from "@/services/creator";
import { QUESTIONS, labelOf, reactionOf } from "./questions";
import { DETAILS, detailKeyOf, detailReaction, applyDetail, withOwn } from "./details";
import { suggestDreams, thinkingLines } from "./suggest";
import { optImg, dreamImg } from "./media";

const ICON = { travel: "✈️", money: "💰", things: "🎁", skill: "📚", lifestyle: "🏡" };
const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const fmtD = (d) => (d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { month: "short", year: "numeric" }) : "");
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Dream Life — "Pehle socho, phir Sprout Dream Board banaye" (pilot).
 * intro → 6–7 sawaal (tiles + reaction) → sidekick soch raha hai → 2–3 sapne chuno → har sapne ki detail → review → Dream Board mein save.
 * Dream brands onboarding mein chun liye hon to brand wala sawaal nahi aata.
 * Jawab har kadam par private save (api.save_dream_answers), sapne api.save_dream se, brands api.upsert_dream_brand se.
 * props: sk (sidekick), ctx (asli Bounty data), start (pehle ke jawab), haveTitles, haveBrands, onClose, onDone
 */
export default function DreamThink({ sk, ctx, start = {}, haveTitles = [], haveBrands = [], liveBrands = [], onClose, onDone }) {
  const saved = start.progress && typeof start.progress === "object" ? start.progress : null; // pichli baar jahan chhoda
  const [step, setStep] = useState(saved && saved.step >= 0 ? -2 : -1); // -2 "wapas aaye" · -1 intro · 0..6 sawaal · 7 soch · 8 sapne chuno · 10 detail · 11 review · 9 ho gaya
  const [a, setA] = useState(() => {
    const { progress, ...rest } = start; // eslint-disable-line no-unused-vars
    return rest;
  });
  const [line, setLine] = useState(0);
  const [picks, setPicks] = useState([]); // suggestions (editable) + on
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [made, setMade] = useState(0);
  const [react, setReact] = useState(""); // pichhle jawab par sidekick ka reaction
  const [dIdx, setDIdx] = useState(0); // detail screen: chune sapnon mein kaunsa
  const [fIdx, setFIdx] = useState(0); // us sapne ka kaunsa sawaal (ek screen = ek sawaal, mobile par scroll nahi)
  const [det, setDet] = useState(() => ({ ...(start.details || {}) })); // { travel: {place, with, do}, … }
  const [review, setReview] = useState([]);
  const box = useRef(null);
  // jisne onboarding mein dream brands chun liye — brand wala sawaal dobara nahi
  const QS = haveBrands.length ? QUESTIONS.filter((q) => q.key !== "brands") : QUESTIONS;
  const Q = step >= 0 && step < QS.length ? QS[step] : null;
  const chosen = picks.filter((p) => p.on);
  // brands: software wale dream brands (photo ke saath) + abhi Bounty par campaign chala rahe brands + creator ke apne likhe
  const brandList = (() => {
    const out = [];
    const seen = new Set();
    const push = (b) => {
      const k = norm(b.name);
      if (!k || seen.has(k)) return;
      seen.add(k);
      out.push(b);
    };
    DREAM_BRANDS.forEach((b) => push({ name: b.name, img: b.img }));
    liveBrands.forEach((b) => push({ name: b.name, img: b.img, live: true }));
    (a.brands || []).forEach((n) => push({ name: n }));
    return out;
  })();

  /* ---------- auto-save: jawab + progress har kadam par, chune sapne seedha Dream Board par ----------
   * ids = { sapne ki key: dream_id } — dobara save par wahi sapna update (duplicate nahi), uncheck kiya to board se hata
   * Chhod ke gaye (X, phone Back, doosra page, app band / background) tab bhi aakhri haal save. */
  const ids = useRef({ ...((saved && saved.ids) || {}) });
  const brandsDone = useRef(new Set([...haveBrands.map(norm), ...((saved && saved.brands_done) || [])]));
  const live = useRef({ a, det, picks, review, step, dIdx });
  useEffect(() => {
    live.current = { a, det, picks, review, step, dIdx };
  });
  const chain = useRef(Promise.resolve());
  const finished = useRef(false);

  const progressOf = (s = live.current) => ({
    step: s.step === 7 ? 8 : s.step === 9 ? -1 : s.step < 0 ? 0 : s.step,
    d: s.dIdx,
    picks: (s.picks || []).map((p) => ({ k: p.key, t: String(p.title || "").slice(0, 80), on: !!p.on })),
    titles: (s.review || []).map((p) => ({ k: p.key, t: String(p.title || "").slice(0, 80), on: !!p.on })),
    ids: ids.current,
    brands_done: [...brandsDone.current].slice(0, 20),
  });
  const cleanAns = (x) => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== "" && v != null && !(Array.isArray(v) && !v.length) && !(typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length)));
  const keep = (next = live.current.a, s = live.current) => {
    if (finished.current) return;
    const body = cleanAns({ ...next, details: s.det, progress: progressOf(s) });
    saveDreamAnswers(body).catch(() => {}); // beech ka save — fail ho to bhi aage chalo
  };
  // sapne (abhi jaise dikh rahe) → Dream Board. Ek ke baad ek (chain) taaki do baar na bane.
  const listNow = (s = live.current) => {
    if (s.step === 11 && s.review.length) return s.review;
    if (s.step === 10 || s.step === 8) return s.picks.map((d) => ({ ...applyDetail(d, s.det[detailKeyOf(d, s.a)] || {}, s.a), on: d.on }));
    return [];
  };
  const syncDreams = (list) => {
    const run = async () => {
      for (const d of list) {
        const id = ids.current[d.key];
        const title = String(d.title || "").trim();
        if (!d.on || title.length < 2) {
          if (id) {
            await deleteDream(id).catch(() => {});
            delete ids.current[d.key];
          }
          continue;
        }
        const body = {
          category: d.category,
          title: title.slice(0, 80),
          note: [d.why, d.note].filter(Boolean).join(" · ").slice(0, 500),
          target_date: d.target_date || "",
          target_amount: d.target_amount ? String(d.target_amount) : "",
          status: "dreaming",
          steps: d.steps.map((x) => ({ t: x.t, done: !!x.done })),
        };
        let r = await saveDream(id ? { dream_id: id, ...body } : body);
        if (r.error && id) r = await saveDream(body); // board se khud hata diya tha → naya
        if (r.error) {
          const m = "Couldn't save “" + title + "”: " + errText(r.error);
          setErr(m);
          return m;
        }
        if (r.data) ids.current[d.key] = String(r.data);
      }
      // dream brands → wishlist (ek baar)
      const want = (live.current.a.brands || []).filter((b) => !brandsDone.current.has(norm(b)));
      for (const b of want) {
        await addDreamBrand(b, brandsDone.current.size + 1, { corr: "dreamlife", reload: false }).catch(() => {});
        brandsDone.current.add(norm(b));
      }
      return "";
    };
    chain.current = chain.current.then(run, run).catch(() => "Couldn't save — please check your internet and try again.");
    return chain.current;
  };
  // jahan bhi chhode — aakhri haal save
  const flush = () => {
    if (finished.current) return Promise.resolve();
    const s = live.current;
    const list = listNow(s);
    const p = list.length ? syncDreams(list) : Promise.resolve();
    return p.then(() => keep(s.a, s));
  };
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  });
  useEffect(() => {
    const hide = () => document.visibilityState === "hidden" && flushRef.current();
    const ph = () => flushRef.current();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", ph);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", ph);
      flushRef.current(); // doosre page par gaye (component hata)
    };
  }, []);

  // phone ka Back = wizard band (page se bahar nahi)
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    window.history.pushState({ ...(window.history.state || {}), dreamThink: 1 }, "");
    const pop = () => flushRef.current().finally(() => closeRef.current());
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  // X / Done: pehle save, phir apni history entry hata ke band (Back dabane par dobara wizard na aaye)
  const shut = (fn) => {
    const go = () => {
      if (window.history.state && window.history.state.dreamThink) window.history.back();
      else fn();
    };
    setBusy(true);
    flush().finally(() => {
      setBusy(false);
      go();
    });
  };
  // page ke andar khulta hai (header, sidebar, neeche ka menu dikhte rahein); Esc = band
  useEffect(() => {
    const k = (e) => e.key === "Escape" && !busy && shut(onClose);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  // har naye sawaal par wizard ka upar wala hissa dikhe
  const toTop = () => {
    const el = box.current;
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - 80;
    if (window.scrollY > y) window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
  };
  useEffect(toTop, [step]);

  const go = (n) => {
    setErr("");
    setStep(n);
    keep(live.current.a, { ...live.current, step: n });
  };
  const next = (patch = {}) => {
    const n = { ...a, ...patch };
    setA(n);
    setReact(reactionOf(Q, n[Q.key]));
    if (step < QS.length - 1) {
      keep(n, { ...live.current, a: n, step: step + 1 });
      setErr("");
      setStep(step + 1);
    } else think(n);
  };
  const suggestFor = (n) => suggestDreams(n, ctx).map((d) => ({ ...d, on: !!ids.current[d.key] || !haveTitles.map(norm).includes(norm(d.title)) }));
  const think = (n) => {
    setErr("");
    setStep(7);
    setLine(0);
    const L = thinkingLines(n, labelOf);
    L.forEach((_, i) => setTimeout(() => setLine(i + 1), 700 * (i + 1)));
    setTimeout(() => {
      const s = suggestFor(n);
      setPicks(s);
      setStep(8);
      keep(n, { ...live.current, a: n, picks: s, step: 8 });
    }, 700 * (L.length + 1) + 300);
  };

  // "wapas aaye": pichhli baar wala haal wapas
  const resume = () => {
    const p = saved || {};
    const st = Number(p.step) || 0;
    if (st < 7) return go(Math.min(st, QS.length - 1));
    const base = suggestFor(a);
    const pk = base.map((d) => {
      const o = (p.picks || []).find((x) => x.k === d.key);
      return o ? { ...d, title: o.t || d.title, on: !!o.on } : d;
    });
    setPicks(pk);
    if (st === 8 || !pk.some((x) => x.on)) return go(8);
    const ch = pk.filter((x) => x.on);
    if (st === 10) {
      setDIdx(Math.min(Number(p.d) || 0, ch.length - 1));
      return go(10);
    }
    setReview(
      ch.map((d) => {
        const o = (p.titles || []).find((x) => x.k === d.key);
        const r = applyDetail(d, det[detailKeyOf(d, a)] || {}, a);
        return { ...r, title: (o && o.t) || r.title, on: o ? !!o.on : true };
      })
    );
    go(11);
  };

  const toggle = (key, v, max) => {
    const cur = Array.isArray(a[key]) ? a[key] : [];
    const has = cur.includes(v);
    if (!has && cur.length >= max) return setErr(`Pick up to ${max}.`);
    setErr("");
    setA({ ...a, [key]: has ? cur.filter((x) => x !== v) : [...cur, v] });
  };

  // chune sapne → seedha Dream Board par (auto-save) → har ek ki detail screen → review
  const toDetails = () => {
    if (!chosen.length) return setErr("Pick at least one dream — or close and come back anytime.");
    syncDreams(picks.map((d) => ({ ...applyDetail(d, det[detailKeyOf(d, a)] || {}, a), on: d.on })));
    setDIdx(0);
    setReact("");
    go(10);
  };
  const dreamNow = chosen[dIdx];
  const dk = dreamNow ? detailKeyOf(dreamNow, a) : null;
  const D = dk ? withOwn(DETAILS[dk]) : null;
  const dv = (dk && det[dk]) || {};
  const fNow = D ? D.fields[Math.min(fIdx, D.fields.length - 1)] : null;
  const setDv = (k, v) => setDet({ ...det, [dk]: { ...dv, [k]: v } });
  const togDv = (k, v, max) => {
    const cur = Array.isArray(dv[k]) ? dv[k] : [];
    if (!cur.includes(v) && cur.length >= max) return setErr(`Pick up to ${max}.`);
    setErr("");
    setDv(k, cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]);
  };
  const detailNext = () => {
    setErr("");
    setReact(detailReaction(dk, dv));
    syncDreams(picks.map((d) => ({ ...applyDetail(d, det[detailKeyOf(d, a)] || {}, a), on: d.on })));
    if (dIdx < chosen.length - 1) {
      setDIdx(dIdx + 1);
      keep(a, { ...live.current, dIdx: dIdx + 1 });
      toTop();
    } else {
      const rv = chosen.map((d) => ({ ...applyDetail(d, det[detailKeyOf(d, a)] || {}, a), on: true }));
      setReview(rv);
      setErr("");
      setStep(11);
      keep(a, { ...live.current, review: rv, step: 11 });
    }
  };

  // agla sawaal (isi sapne ka) — aakhri ho to agla sapna / review
  const fieldNext = () => {
    setErr("");
    if (D && fIdx < D.fields.length - 1) {
      setFIdx(fIdx + 1);
      keep(a, live.current);
      toTop();
    } else {
      setFIdx(0);
      detailNext();
    }
  };
  const fieldNextRef = useRef(fieldNext);
  useEffect(() => {
    fieldNextRef.current = fieldNext;
  });
  // ek-tap wale jawab (tile / chip) → chuna aur thodi der mein agla sawaal
  const pickDv = (k, v, r) => {
    const off = dv[k] === v;
    setDv(k, off ? "" : v);
    if (off) return;
    if (r) setReact(r);
    setTimeout(() => fieldNextRef.current(), 300);
  };

  const create = async () => {
    const list = review.filter((p) => p.on && String(p.title || "").trim().length > 1);
    if (!list.length) return setErr("Pick at least one dream — or close and come back anytime.");
    setBusy(true);
    setErr("");
    const failed = await syncDreams(review);
    if (failed) {
      setErr(failed);
      setBusy(false);
      return;
    }
    // poora hua: progress hata ke jawab "finished"
    finished.current = true;
    await saveDreamAnswers(cleanAns({ ...a, details: det }), true).catch(() => {});
    setBusy(false);
    setMade(list.length);
    setStep(9);
  };

  const pct = step < 0 ? 0 : step <= 6 ? Math.round(((step + 1) / (QS.length + 3)) * 100) : step === 10 ? Math.round(((QS.length + 1 + (dIdx + 1) / Math.max(1, chosen.length)) / (QS.length + 3)) * 100) : step === 11 ? 96 : 90;

  return (
    <section className="dt" aria-label={`Find your dream with ${sk.name}`}>
      <div className="dt-in" ref={box}>
        <div className="dt-top">
          {(step >= 0 && step <= 6) || step === 10 || step === 11 ? (
            <button type="button" className="dt-back" onClick={() => (step === 10 ? (fIdx > 0 ? setFIdx(fIdx - 1) : dIdx > 0 ? setDIdx(dIdx - 1) : go(8)) : step === 11 ? (setDIdx(chosen.length - 1), go(10)) : go(step - 1))} aria-label="Back">
              ←
            </button>
          ) : (
            <span />
          )}
          {step >= 0 && step !== 9 && (
            <span className="dt-bar" aria-hidden="true">
              <i style={{ width: `${pct}%` }} />
            </span>
          )}
          <button type="button" className="dt-x" onClick={() => shut(onClose)} disabled={busy} aria-label="Close">
            ✕
          </button>
        </div>

        {step === -2 && (
          <div className="dt-intro">
            <img className="dt-sk dt-sk--big" src={sk.img} alt="" />
            <h2>Welcome back! 👋</h2>
            <p>
              {saved && saved.ids && Object.keys(saved.ids).length
                ? "Your dreams are already saved on your Dream Board. Let's finish the details and make them real."
                : "Your answers are saved. Pick up right where you left off — it only takes a minute."}
            </p>
            <button type="button" className="dt-go" onClick={resume}>
              Continue where I left off →
            </button>
            <button type="button" className="dt-skip" onClick={() => go(-1)}>
              Start over
            </button>
          </div>
        )}

        {step === -1 && (
          <div className="dt-intro">
            <img className="dt-sk dt-sk--big" src={sk.img} alt="" />
            <h2>Let&apos;s think about your dream first.</h2>
            <p>
              I&apos;ll ask you {QS.length} quick questions — just tap. Then a few details about each dream, and I&apos;ll build a Dream Board made for you, with real steps.
            </p>
            <ul className="dt-promise">
              <li>🔒 Only you see your answers — never brands.</li>
              <li>⏱️ About 3 minutes. Skip anything.</li>
              <li>✏️ You can change everything later.</li>
            </ul>
            <button type="button" className="dt-go" onClick={() => go(0)}>
              Let&apos;s start 🌱
            </button>
          </div>
        )}

        {Q && (
          <div className="dt-q">
            <div className="dt-say">
              <img className="dt-sk" src={sk.img} alt="" />
              <p>
                {react && <span className="dt-react">{react}</span>}
                <b>{sk.name}:</b> {Q.title}
              </p>
            </div>
            <p className="dt-sub">{Q.sub}</p>

            {Q.kind === "single" && (
              <div className="dt-tiles has-img">
                {Q.options.map((o) => (
                  <Tile key={o.v} img={optImg(Q.key, o.v)} icon={o.icon} t={o.t} on={a[Q.key] === o.v} onClick={() => (Q.text ? setA({ ...a, [Q.key]: o.v }) : next({ [Q.key]: o.v }))} />
                ))}
                {!Q.text && a[Q.key] && !Q.options.some((o) => o.v === a[Q.key]) && <Tile icon="✍️" t={a[Q.key]} on onClick={() => next()} />}
              </div>
            )}
            {Q.kind === "single" && !Q.text && <OwnInput key={Q.key} ph="Something else? Type it" onAdd={(v) => next({ [Q.key]: v })} btn="Next" />}
            {Q.kind === "single" && Q.text && (
              <>
                <label className="dt-own">
                  Or in your own words <small>(optional)</small>
                  <input value={a[Q.text] || ""} maxLength={300} onChange={(e) => setA({ ...a, [Q.text]: e.target.value })} placeholder="e.g. Take my parents to Kedarnath" />
                </label>
                <button type="button" className="dt-go" disabled={!a[Q.key] && !String(a[Q.text] || "").trim()} onClick={() => next()}>
                  Next
                </button>
              </>
            )}

            {Q.kind === "multi" && (
              <>
                <div className="dt-tiles has-img">
                  {Q.options.map((o) => (
                    <Tile key={o.v} img={optImg(Q.key, o.v)} icon={o.icon} t={o.t} on={(a[Q.key] || []).includes(o.v)} check onClick={() => toggle(Q.key, o.v, Q.max)} />
                  ))}
                  {(a[Q.key] || []).filter((v) => !Q.options.some((o) => o.v === v)).map((v) => (
                    <Tile key={v} icon="✍️" t={v} on check onClick={() => toggle(Q.key, v, Q.max)} />
                  ))}
                </div>
                <OwnInput key={Q.key} ph="Add your own…" onAdd={(v) => toggle(Q.key, v, Q.max)} />
                <button type="button" className="dt-go" disabled={!(a[Q.key] || []).length} onClick={() => next()}>
                  Next
                </button>
              </>
            )}

            {Q.kind === "brands" && (
              <>
                <div className="dt-brands">
                  {brandList.map((b) => (
                    <button key={b.name} type="button" className={`dt-brand ${(a.brands || []).includes(b.name) ? "is-on" : ""}`} onClick={() => toggle("brands", b.name, Q.max)}>
                      {b.img ? <img src={b.img} alt="" /> : <span className="dt-brand__ph">{b.name.slice(0, 1)}</span>}
                      <span>{b.name}</span>
                      {b.live && <small>On Bounty now</small>}
                    </button>
                  ))}
                </div>
                <OwnInput key="brands" ph="Another brand? Type its name" onAdd={(v) => toggle("brands", v, Q.max)} />
                <button type="button" className="dt-go" onClick={() => next()}>
                  {(a.brands || []).length ? "Next" : "None of these — next"}
                </button>
              </>
            )}

            {Q.kind === "plan" && (
              <>
                <p className="dt-mini">Time I can give</p>
                <div className="dt-chips">
                  {Q.time.map((o) => (
                    <button key={o.v} type="button" className={`dt-chip ${a.time_week === o.v ? "is-on" : ""}`} onClick={() => setA({ ...a, time_week: o.v })}>
                      {o.t}
                    </button>
                  ))}
                </div>
                <p className="dt-mini">I want it within</p>
                <div className="dt-chips">
                  {Q.horizon.map((o) => (
                    <button key={o.v} type="button" className={`dt-chip ${a.horizon === o.v ? "is-on" : ""}`} onClick={() => setA({ ...a, horizon: o.v })}>
                      {o.t}
                    </button>
                  ))}
                </div>
                <button type="button" className="dt-go" disabled={!a.time_week || !a.horizon} onClick={() => next()}>
                  Show me my Dream Board ✨
                </button>
              </>
            )}

            {err && <p className="dt-err">{err}</p>}
            {Q.kind !== "plan" && (
              <button type="button" className="dt-skip" onClick={() => next({ [Q.key]: Q.kind === "single" ? "" : [] })}>
                Skip this one
              </button>
            )}
          </div>
        )}

        {step === 7 && (
          <div className="dt-think" aria-live="polite">
            <img className="dt-sk dt-sk--big dt-bob" src={sk.img} alt="" />
            <h2>{sk.name} is thinking…</h2>
            <ul>
              {thinkingLines(a, labelOf).map((t, i) => (
                <li key={i} className={i < line ? "is-in" : ""}>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        )}

        {step === 8 && (
          <div className="dt-sug">
            <div className="dt-say">
              <img className="dt-sk" src={sk.img} alt="" />
              <p>
                <b>{sk.name}:</b> Here&apos;s what I think you&apos;re working towards. Keep the ones that feel right — change anything.
              </p>
            </div>
            {picks.map((d, i) => (
              <div key={d.key} className={`dt-dream ${d.on ? "is-on" : ""}`}>
                <label className="dt-dream__head">
                  <input type="checkbox" checked={d.on} onChange={() => setPicks(picks.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))} />
                  <img className="dt-dream__img" src={dreamImg(d)} alt="" />
                  <span className="dt-dream__i">{ICON[d.category]}</span>
                  <input className="dt-dream__t" value={d.title} maxLength={80} onChange={(e) => setPicks(picks.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} aria-label="Dream title" />
                </label>
                <p className="dt-why">{d.why}</p>
                <p className="dt-meta">
                  {d.target_amount ? `🎯 ${inr(d.target_amount)}` : ""}
                  {d.target_amount && d.target_date ? " · " : ""}
                  {d.target_date ? `📅 By ${fmtD(d.target_date)}` : ""}
                  {d.steps.length ? ` · 🪜 ${d.steps.length} steps` : ""}
                </p>
                <ol className="dt-steps">
                  {d.steps.map((s) => (
                    <li key={s.t} className={s.done ? "is-done" : ""}>
                      {s.done ? "✓ " : ""}
                      {s.t}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
            {err && <p className="dt-err">{err}</p>}
            <button type="button" className="dt-go" disabled={!chosen.length} onClick={toDetails}>
              {chosen.length ? `Next — tell me a bit more about ${chosen.length === 1 ? "it" : "them"} ✨` : "Pick at least one"}
            </button>
            <button type="button" className="dt-skip" onClick={() => { setReact(""); go(0); }}>
              Answer again
            </button>
          </div>
        )}

        {step === 10 && D && (
          <div className="dt-q">
            <div className="dt-say">
              <img className="dt-sk" src={sk.img} alt="" />
              <p>
                {react && <span className="dt-react">{react}</span>}
                <b>{sk.name}:</b> {fIdx === 0 ? D.title + " " : ""}
                {fNow.q}
              </p>
            </div>
            <p className="dt-sub">
              Dream {dIdx + 1} of {chosen.length}: <b>{dreamNow.title}</b> · {Math.min(fIdx, D.fields.length - 1) + 1}/{D.fields.length}
            </p>
            {[fNow].map((f) => (
              <div key={f.k} className="dt-field">
                {f.kind === "tiles" && (
                  <div className={`dt-tiles has-img ${f.options.length > 9 ? "is-xl" : ""}`}>
                    {f.options.map((o) => (
                      <Tile key={o.v} img={optImg(f.k, o.v)} icon={o.icon} t={o.t || o.v} on={dv[f.k] === o.v} onClick={() => pickDv(f.k, o.v, o.r)} />
                    ))}
                  </div>
                )}
                {f.kind === "tiles" && !f.text && <OwnInput key={dk + f.k} ph="Something else? Type it" onAdd={(v) => setDv(f.k, v)} />}
                {f.kind === "tiles" && f.text && (
                  <input className="dt-text" value={f.options.some((o) => o.v === dv[f.k]) ? "" : dv[f.k] || ""} maxLength={60} placeholder={f.text} onChange={(e) => setDv(f.k, e.target.value)} />
                )}
                {f.kind === "chips" && (
                  <div className="dt-chips">
                    {f.options.map((o) => (
                      <button key={o.v} type="button" className={`dt-chip ${dv[f.k] === o.v ? "is-on" : ""}`} onClick={() => pickDv(f.k, o.v)}>
                        {o.t}
                      </button>
                    ))}
                    {dv[f.k] && !f.options.some((o) => o.v === dv[f.k]) && (
                      <button type="button" className="dt-chip is-on" onClick={() => setDv(f.k, "")}>
                        ✍️ {MONEY_K.has(f.k) ? "₹" + Number(dv[f.k]).toLocaleString("en-IN") : dv[f.k]}
                      </button>
                    )}
                    <OwnChip key={dk + f.k} money={MONEY_K.has(f.k)} onAdd={(v) => setDv(f.k, v)} />
                  </div>
                )}
                {f.kind === "text" && (
                  <input className="dt-text dt-text--solo" value={dv[f.k] || ""} maxLength={f.max || 120} placeholder={f.ph} onChange={(e) => setDv(f.k, e.target.value)} />
                )}
                {f.kind === "multi" && (
                  <div className="dt-chips">
                    {f.options.map((o) => (
                      <button key={o.v} type="button" className={`dt-chip ${(dv[f.k] || []).includes(o.v) ? "is-on" : ""}`} onClick={() => togDv(f.k, o.v, f.max)}>
                        {o.t}
                      </button>
                    ))}
                    {(dv[f.k] || []).filter((v) => !f.options.some((o) => o.v === v)).map((v) => (
                      <button key={v} type="button" className="dt-chip is-on" onClick={() => togDv(f.k, v, f.max)}>
                        ✍️ {v}
                      </button>
                    ))}
                    <OwnChip key={dk + f.k} onAdd={(v) => togDv(f.k, v, f.max)} />
                  </div>
                )}
              </div>
            ))}
            {err && <p className="dt-err">{err}</p>}
            <button type="button" className="dt-go" onClick={fieldNext}>
              {fIdx < D.fields.length - 1 ? "Next" : dIdx < chosen.length - 1 ? "Next dream →" : "Show my Dream Board ✨"}
            </button>
            <div className="dt-skips">
              <button type="button" className="dt-skip" onClick={fieldNext}>
                Skip this one
              </button>
              <button type="button" className="dt-skip" onClick={() => { setFIdx(0); detailNext(); }}>
                Skip the rest
              </button>
            </div>
            <p className="dt-saved">✓ Saved to your Dream Board as you go — you can leave anytime.</p>
          </div>
        )}

        {step === 11 && (
          <div className="dt-sug">
            <div className="dt-say">
              <img className="dt-sk" src={sk.img} alt="" />
              <p>
                {react && <span className="dt-react">{react}</span>}
                <b>{sk.name}:</b> Here&apos;s your Dream Board. Tweak anything — then let&apos;s make it real.
              </p>
            </div>
            {review.map((d, i) => (
              <div key={d.key} className={`dt-dream ${d.on ? "is-on" : ""}`}>
                <label className="dt-dream__head">
                  <input type="checkbox" checked={d.on} onChange={() => setReview(review.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))} />
                  <img className="dt-dream__img" src={dreamImg(d)} alt="" />
                  <span className="dt-dream__i">{ICON[d.category]}</span>
                  <input className="dt-dream__t" value={d.title} maxLength={80} onChange={(e) => setReview(review.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} aria-label="Dream title" />
                </label>
                <p className="dt-why">{d.why}</p>
                <p className="dt-meta">
                  {d.target_amount ? `🎯 ${inr(d.target_amount)}` : ""}
                  {d.target_amount && d.target_date ? " · " : ""}
                  {d.target_date ? `📅 By ${fmtD(d.target_date)}` : ""}
                  {d.steps.length ? ` · 🪜 ${d.steps.length} steps` : ""}
                </p>
                <ol className="dt-steps">
                  {d.steps.map((s) => (
                    <li key={s.t} className={s.done ? "is-done" : ""}>
                      {s.done ? "✓ " : ""}
                      {s.t}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
            {err && <p className="dt-err">{err}</p>}
            <button type="button" className="dt-go" disabled={busy || !review.some((x) => x.on)} onClick={create}>
              {busy ? "Saving your board…" : `Finish my Dream Board — ${review.filter((x) => x.on).length} dream${review.filter((x) => x.on).length === 1 ? "" : "s"} 🌱`}
            </button>
            <p className="dt-saved">✓ Already saved as you go — this just finishes your board.</p>
          </div>
        )}

        {step === 9 && (
          <div className="dt-intro">
            <img className="dt-sk dt-sk--big dt-bob" src={sk.img} alt="" />
            <h2>Your Dream Board is ready! 🎉</h2>
            <p>
              {made} dream{made === 1 ? "" : "s"} added{(a.brands || []).length ? ` and ${a.brands.length} dream brand${a.brands.length === 1 ? "" : "s"} saved` : haveBrands.length ? " — your dream brands from sign-up are already saved ✓" : ""}. Every campaign you finish moves you closer — tick the steps as you go.
            </p>
            <button type="button" className="dt-go" onClick={() => shut(onDone)}>
              See my Dream Board
            </button>
          </div>
        )}
      </div>

      <style>{`
        .dt { position: relative; display: flex; justify-content: center; margin: 4px 0 24px; border-radius: 20px; border: 1.5px solid rgba(232,176,74,.45); background: radial-gradient(circle at 50% 10%, #1d4a35 0%, #0f2e22 75%); color: #fbf3e2; box-shadow: 0 18px 40px -28px rgba(0,0,0,.7); }
        .dt-in { width: 100%; max-width: 620px; padding: 14px 16px 28px; }
        .dt-top { display: flex; align-items: center; gap: 12px; padding: 4px 0 10px; }
        .dt-back, .dt-x { width: 36px; height: 36px; flex-shrink: 0; border-radius: 50%; border: 1px solid rgba(251,243,226,.35); background: rgba(10,34,25,.5); color: #fbf3e2; font-size: 16px; cursor: pointer; }
        .dt-x { margin-left: auto; }
        .dt-bar { flex: 1; height: 6px; border-radius: 6px; background: rgba(255,255,255,.14); overflow: hidden; }
        .dt-bar i { display: block; height: 100%; background: linear-gradient(90deg, #e8b04a, #f6d98b); transition: width .4s ease; }
        .dt-sk { width: 52px; height: 52px; object-fit: contain; flex-shrink: 0; filter: drop-shadow(0 6px 10px rgba(0,0,0,.4)); }
        .dt-sk--big { display: block; width: 130px; height: 130px; margin: 18px auto 6px; }
        .dt-bob { animation: dtBob 2.2s ease-in-out infinite; }
        @keyframes dtBob { 50% { transform: translateY(-8px); } }
        .dt-intro { text-align: center; padding-top: 10px; }
        .dt-intro h2, .dt-think h2 { margin: 8px 0 10px; font-family: var(--bx-serif); font-size: 28px; font-weight: 600; line-height: 1.2; }
        .dt-intro p { margin: 0 auto 16px; max-width: 420px; font-size: 15px; line-height: 1.5; color: rgba(251,243,226,.9); }
        .dt-promise { list-style: none; margin: 0 auto 22px; padding: 12px 16px; max-width: 380px; border-radius: 14px; border: 1px solid rgba(232,176,74,.35); background: rgba(10,34,25,.55); text-align: left; font-size: 14px; line-height: 1.9; }
        .dt-say { display: flex; align-items: flex-end; gap: 10px; margin-top: 6px; }
        .dt-say p { margin: 0; padding: 12px 14px; border-radius: 16px 16px 16px 4px; background: #fbf1dc; color: #14231a; font-family: var(--bx-serif); font-size: 17px; line-height: 1.35; }
        .dt-say b { color: #b8452f; font-weight: 700; }
        .dt-react { display: block; margin-bottom: 6px; font-family: var(--bx-jak); font-size: 13.5px; font-weight: 600; font-style: normal; color: #2e6b4a; }
        .dt-field { margin-bottom: 6px; }
        .dt-field .dt-tile { flex-direction: row; align-items: center; min-height: 54px; gap: 10px; padding: 10px 12px; }
        .dt-field .dt-tile__i { font-size: 22px; }
        .dt-text { width: 100%; height: 44px; margin-top: 10px; padding: 0 14px; border-radius: 12px; border: 1.5px solid rgba(251,243,226,.3); background: rgba(10,34,25,.6); color: #fbf3e2; font-size: 15px; }
        .dt-sub b { color: #f6d98b; }
        .dt-text--solo { margin-top: 0; }
        .dt-saved { margin: 10px 0 0; text-align: center; font-size: 12.5px; color: rgba(251,243,226,.7); }
        .dt-sub { margin: 12px 0 14px; font-size: 14px; color: rgba(251,243,226,.8); }
        .dt-tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .dt-tile { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; min-height: 92px; padding: 12px; border-radius: 16px; border: 1.5px solid rgba(251,243,226,.22); background: rgba(10,34,25,.55); color: #fbf3e2; font-family: var(--bx-jak); font-size: 14px; font-weight: 700; line-height: 1.25; text-align: left; cursor: pointer; transition: transform .12s, border-color .12s, background .12s; }
        .dt-tile:active { transform: scale(.97); }
        .dt-tile.is-on { border-color: #e8b04a; background: rgba(232,176,74,.18); box-shadow: 0 0 0 3px rgba(232,176,74,.18); }
        .dt-tile__i { font-size: 26px; line-height: 1; }
        .dt-tiles.has-img { grid-template-columns: 1fr; }
        .dt-tile--img { flex-direction: row; align-items: center; gap: 12px; min-height: 76px; padding: 0 12px 0 0; overflow: hidden; }
        .dt-tile__ph { position: relative; align-self: stretch; width: 96px; min-height: 76px; flex-shrink: 0; background: #123524; }
        .dt-tile__ph img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
        .dt-tile__em { position: absolute; left: 6px; bottom: 6px; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: rgba(10,34,25,.8); font-size: 14px; }
        .dt-tile__t { flex: 1; min-width: 0; font-size: 14px; }
        .dt-tile__ck { display: grid; place-items: center; width: 22px; height: 22px; flex-shrink: 0; border-radius: 6px; border: 1.5px solid rgba(251,243,226,.4); font-size: 13px; color: #14231a; }
        .dt-tile.is-on .dt-tile__ck { background: #e8b04a; border-color: #e8b04a; }
        .dt-field .dt-tile--img { padding: 0 12px 0 0; min-height: 68px; }
        .dt-field .dt-tile--img .dt-tile__ph { width: 84px; min-height: 68px; }
        .dt-brands { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
        .dt-brand { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 8px; border-radius: 14px; border: 1.5px solid rgba(251,243,226,.22); background: rgba(10,34,25,.55); color: #fbf3e2; font-family: var(--bx-jak); font-size: 13px; font-weight: 700; cursor: pointer; }
        .dt-brand img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 10px; }
        .dt-brand.is-on { border-color: #e8b04a; background: rgba(232,176,74,.18); }
        .dt-own { display: grid; gap: 6px; margin-top: 14px; font-size: 13px; font-weight: 600; color: rgba(251,243,226,.9); }
        .dt-own small { font-weight: 400; color: rgba(251,243,226,.6); }
        .dt-own input { height: 46px; padding: 0 14px; border-radius: 12px; border: 1.5px solid rgba(251,243,226,.3); background: rgba(10,34,25,.6); color: #fbf3e2; font-size: 15px; }
        .dt-mini { margin: 18px 0 10px; font-family: var(--bx-serif); font-size: 17px; font-weight: 600; line-height: 1.35; color: #fbf3e2; }
        .dt-own2 { display: flex; gap: 8px; margin-top: 10px; }
        .dt-own2 input, .dt-ownchip input { flex: 1; min-width: 0; height: 44px; padding: 0 14px; border-radius: 12px; border: 1.5px dashed rgba(251,243,226,.4); background: rgba(10,34,25,.6); color: #fbf3e2; font-family: var(--bx-jak); font-size: 14px; }
        .dt-own2 button, .dt-ownchip button { height: 44px; padding: 0 16px; border: 0; border-radius: 12px; background: #e8b04a; color: #14231a; font-family: var(--bx-jak); font-size: 14px; font-weight: 800; cursor: pointer; }
        .dt-own2 button:disabled { opacity: .4; cursor: default; }
        .dt-ownchip { display: inline-flex; gap: 6px; flex: 1 1 220px; }
        .dt-ownchip input, .dt-ownchip button { height: 42px; }
        .dt-chip--add { border-style: dashed !important; color: #f6d98b !important; }
        .dt-brand small { font-size: 10px; font-weight: 700; color: #9be3b5; }
        .dt-brand__ph { display: grid; place-items: center; width: 100%; aspect-ratio: 1; border-radius: 10px; background: rgba(232,176,74,.25); font-family: var(--bx-serif); font-size: 26px; font-weight: 700; }
        .dt-chips { display: flex; flex-wrap: wrap; gap: 8px; }
        .dt-chip { height: 42px; padding: 0 16px; border-radius: 999px; border: 1.5px solid rgba(251,243,226,.3); background: rgba(10,34,25,.55); color: #fbf3e2; font-family: var(--bx-jak); font-size: 14px; font-weight: 700; cursor: pointer; }
        .dt-chip.is-on { border-color: #e8b04a; background: rgba(232,176,74,.2); }
        .dt-go { display: block; width: 100%; height: 52px; margin-top: 20px; border: 0; border-radius: 16px; background: #e8b04a; color: #14231a; font-family: var(--bx-jak); font-size: 16px; font-weight: 800; cursor: pointer; }
        .dt-go:disabled { opacity: .45; cursor: default; }
        .dt-skip { display: block; margin: 14px auto 0; border: 0; background: none; color: rgba(251,243,226,.75); font-family: var(--bx-jak); font-size: 14px; font-weight: 600; text-decoration: underline; cursor: pointer; }
        .dt-err { margin: 12px 0 0; color: #ffd0bf; font-size: 13.5px; }
        .dt-think { text-align: center; }
        .dt-think ul { list-style: none; margin: 10px auto 0; padding: 0; max-width: 420px; text-align: left; }
        .dt-think li { margin: 0 0 10px; padding: 10px 14px; border-radius: 12px; background: rgba(10,34,25,.55); font-size: 14.5px; line-height: 1.4; opacity: 0; transform: translateY(6px); transition: opacity .35s, transform .35s; }
        .dt-think li.is-in { opacity: 1; transform: none; }
        .dt-sug .dt-say { margin-bottom: 14px; }
        .dt-dream { margin: 0 0 12px; padding: 14px; border-radius: 16px; border: 1.5px solid rgba(251,243,226,.2); background: rgba(10,34,25,.55); opacity: .65; transition: opacity .15s, border-color .15s; }
        .dt-dream.is-on { opacity: 1; border-color: #e8b04a; }
        .dt-dream__head { display: flex; align-items: center; gap: 10px; }
        .dt-dream__head input[type=checkbox] { width: 20px; height: 20px; accent-color: #e8b04a; flex-shrink: 0; }
        .dt-dream__i { display: none; }
        .dt-dream__head { flex-wrap: wrap; }
        .dt-dream__head .dt-dream__t { flex: 1 1 200px; }
        .dt-dream__img { width: 56px; height: 56px; flex-shrink: 0; border-radius: 10px; object-fit: cover; background: #123524; }
        .dt-dream__t { flex: 1; min-width: 0; height: 40px; padding: 0 10px; border-radius: 10px; border: 1px solid rgba(251,243,226,.25); background: rgba(0,0,0,.18); color: #fbf3e2; font-family: var(--bx-serif); font-size: 17px; font-weight: 600; }
        .dt-why { margin: 10px 0 4px; font-size: 13.5px; font-style: italic; color: rgba(251,243,226,.85); }
        .dt-meta { margin: 0 0 8px; font-size: 13px; color: #f6d98b; font-weight: 700; }
        .dt-steps { margin: 0; padding-left: 20px; font-size: 13.5px; line-height: 1.7; color: rgba(251,243,226,.92); }
        .dt-steps li.is-done { color: #9be3b5; }
        .dt-skips { display: flex; justify-content: center; gap: 22px; }
        @media (min-width: 768px) { .dt-tiles { grid-template-columns: repeat(3, 1fr); } .dt-tiles.has-img { grid-template-columns: repeat(2, 1fr); } .dt-in { padding: 22px 24px 32px; } }
        /* mobile: ek sawaal ek screen mein (scroll ke bina) */
        @media (max-width: 767px) {
          .dt { margin: 0 0 12px; border-radius: 18px; }
          .dt-in { padding: 10px 12px 16px; }
          .dt-top { padding: 0 0 6px; }
          .dt-back, .dt-x { width: 32px; height: 32px; font-size: 14px; }
          .dt-sk { width: 42px; height: 42px; }
          .dt-sk--big { width: 70px; height: 70px; margin: 0 auto 2px; }
          .dt-intro { padding-top: 0; }
          .dt-say p, .dt-mini { font-size: 16px; }
          .dt-say p { padding: 10px 12px; }
          .dt-react { font-size: 12.5px; margin-bottom: 4px; }
          .dt-sub { margin: 8px 0 10px; font-size: 13px; }
          .dt-tiles.has-img { grid-template-columns: 1fr 1fr; gap: 8px; }
          .dt-tile--img { min-height: 62px; gap: 8px; padding: 0 8px 0 0; border-radius: 14px; }
          .dt-tile__ph { width: 54px; min-height: 62px; }
          .dt-field .dt-tile--img .dt-tile__ph { width: 54px; min-height: 58px; }
          .dt-field .dt-tile--img { min-height: 58px; }
          .dt-tile__em { width: 20px; height: 20px; font-size: 11px; left: 4px; bottom: 4px; }
          .dt-tile__t { font-size: 13px; line-height: 1.2; }
          .dt-tile__ck { width: 18px; height: 18px; font-size: 11px; }
          .dt-brands { grid-template-columns: repeat(4, 1fr); gap: 6px; }
          .dt-brand { padding: 5px; font-size: 11px; border-radius: 12px; }
          .dt-chip { height: 38px; padding: 0 13px; font-size: 13.5px; }
          .dt-own2, .dt-text { margin-top: 8px; }
          .dt-own2 input, .dt-own2 button, .dt-text { height: 40px; }
          .dt-go { height: 48px; margin-top: 12px; font-size: 15px; }
          .dt-skip { margin-top: 8px; font-size: 13px; }
          .dt-saved { margin-top: 6px; font-size: 11.5px; }
          /* aur tight — 6 option + apna jawab + Next bhi ek screen mein */
          .dt-sk { width: 36px; height: 36px; }
          .dt-say { margin-top: 2px; gap: 8px; }
          .dt-say p, .dt-mini { font-size: 15px; line-height: 1.3; }
          .dt-react { font-size: 12px; }
          .dt-sub { margin: 6px 0 8px; font-size: 12.5px; }
          .dt-tiles.has-img { gap: 6px; }
          .dt-tile--img { min-height: 52px; }
          .dt-tile__ph { width: 48px; min-height: 52px; }
          .dt-own { margin-top: 8px; font-size: 0; gap: 0; }
          .dt-own input { height: 40px; font-size: 14px; }
          .dt-go { height: 46px; margin-top: 10px; }
          .dt-skip { margin-top: 6px; }
          .dt-in { padding-top: 8px; }
          .dt-top { padding: 0 0 4px; gap: 10px; }
          .dt-back, .dt-x { width: 28px; height: 28px; font-size: 13px; }
          /* intro / welcome back / soch raha: Rumi bada (jagah hai) */
          .dt-sk.dt-sk--big { width: 130px; height: 130px; margin: 4px auto 6px; }
          /* ek jaisa layout: har sawaal par wahi Rumi, wahi tile (photo left, same height) */
          .dt-say .dt-sk { width: 48px; height: 48px; }
          .dt-tiles.has-img { gap: 5px; }
          .dt-tile--img, .dt-field .dt-tile--img { min-height: 47px; gap: 8px; padding: 0 8px 0 0; }
          .dt-tile__ph, .dt-field .dt-tile--img .dt-tile__ph { width: 46px; min-height: 47px; }
          .dt-tile__t { font-size: 13px; line-height: 1.2; }
          .dt-tiles.is-xl { grid-template-columns: repeat(3, 1fr); gap: 6px; }
          .dt-tiles.is-xl .dt-tile__ph { width: 36px; }
          .dt-tiles.is-xl .dt-tile__em { display: none; }
          .dt-tiles.is-xl .dt-tile__t { font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .dt-field ~ .dt-saved, .dt-sug .dt-saved { display: none; }
          /* sujhav / review: steps ki poori list mobile par nahi (sirf ginti) — screen chhoti rahe */
          .dt-sug .dt-steps { display: none; }
          .dt-sug .dt-why { margin: 6px 0 2px; font-size: 12.5px; }
          .dt-dream { padding: 10px 12px; margin-bottom: 8px; }
          .dt-dream__img { width: 44px; height: 44px; }
          .dt-intro h2, .dt-think h2 { margin: 4px 0 6px; font-size: 21px; }
          .dt-intro p { font-size: 13.5px; line-height: 1.45; margin-bottom: 10px; }
          .dt-promise { margin-bottom: 4px; padding: 8px 12px; line-height: 1.65; font-size: 12.5px; }
        }
      `}</style>
    </section>
  );
}

/** photo-left tile (campaign card jaisa); photo na ho to sirf emoji */
function Tile({ img, icon, t, on, check = false, onClick }) {
  return (
    <button type="button" className={`dt-tile ${img ? "dt-tile--img" : ""} ${on ? "is-on" : ""}`} onClick={onClick} aria-pressed={on}>
      {img ? (
        <span className="dt-tile__ph">
          <img src={img} alt="" loading="lazy" />
          <span className="dt-tile__em">{icon}</span>
        </span>
      ) : (
        <span className="dt-tile__i">{icon}</span>
      )}
      <span className="dt-tile__t">{t}</span>
      {check && <span className="dt-tile__ck" aria-hidden="true">{on ? "✓" : ""}</span>}
    </button>
  );
}

// ₹ wale sawaal (apna amount sirf number)
const MONEY_K = new Set(["amount", "budget", "now"]);

/** "apna likho" — chhota input + Add (tiles ke neeche) */
function OwnInput({ ph, onAdd, btn = "Add" }) {
  const [v, setV] = useState("");
  const go = () => {
    const t = v.trim().replace(/\s+/g, " ").slice(0, 60);
    if (t.length < 2) return;
    onAdd(t);
    setV("");
  };
  return (
    <div className="dt-own2">
      <input value={v} maxLength={60} placeholder={ph} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), go())} />
      <button type="button" disabled={v.trim().length < 2} onClick={go}>
        {btn}
      </button>
    </div>
  );
}

/** chips ke saath "+ Other" → wahin chhota input */
function OwnChip({ onAdd, money = false }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState("");
  const go = () => {
    const t = money ? v.replace(/[^0-9]/g, "").slice(0, 8) : v.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!t || (money && Number(t) < 100) || (!money && t.length < 2)) return;
    onAdd(t);
    setV("");
    setOpen(false);
  };
  if (!open)
    return (
      <button type="button" className="dt-chip dt-chip--add" onClick={() => setOpen(true)}>
        ＋ {money ? "Other amount" : "Other"}
      </button>
    );
  return (
    <span className="dt-ownchip">
      <input autoFocus value={v} inputMode={money ? "numeric" : "text"} maxLength={money ? 9 : 40} placeholder={money ? "₹ amount" : "Type it"} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), go())} />
      <button type="button" onClick={go}>
        Add
      </button>
    </span>
  );
}
