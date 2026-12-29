"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import AdsFrame, { NewSteps } from "@/components/brands/AdsFrame";
import { BrLoading, useToast } from "@/components/brands/BrandStates";
import { SearchAdd } from "@/components/brands/AdsPickers";
import { useDraft, useAds, adsCall, targetingOf, adNum } from "@/services/brand/ads";

const AGES = Array.from({ length: 48 }, (_, i) => i + 18);

/** /brands/ads/new/audience — Step 2: kaun dekhe (location, age, gender, language, interests, audiences, exclusions) */
export default function NewAudience() {
  return <AdsFrame title="Create ad — Audience">{(me) => <Audience me={me} />}</AdsFrame>;
}

function Audience({ me }) {
  const [d, set] = useDraft();
  const [toast, say] = useToast();
  const aud = useAds({ action: "audiences" });
  const [est, setEst] = useState({ lower: null, upper: null, loading: false, error: "" });
  const t = useRef(null);
  const key = d ? JSON.stringify([d.aud, d.objective]) : "";
  useEffect(() => {
    if (!d) return;
    clearTimeout(t.current);
    t.current = setTimeout(async () => {
      if (!(d.aud.locations || []).length) return setEst({ lower: null, upper: null, loading: false, error: "" });
      setEst((s) => ({ ...s, loading: true }));
      const r = await adsCall({ action: "estimate", targeting: targetingOf(d.aud), objective: d.objective });
      setEst({ lower: r.data && r.data.lower, upper: r.data && r.data.upper, loading: false, error: r.error ? r.error.message : "" });
    }, 700);
    return () => clearTimeout(t.current);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return <BrLoading rows={3} />;
  const a = d.aud;
  const setA = (patch) => set((cur) => ({ ...cur, aud: { ...cur.aud, ...patch } }));
  const audList = (aud.data && aud.data.audiences) || [];
  const toggleAud = (field, x) => {
    const cur = a[field] || [];
    setA({ [field]: cur.some((y) => y.id === x.id) ? cur.filter((y) => y.id !== x.id) : [...cur, { id: x.id, name: x.name }] });
  };
  return (
    <>
      <NewSteps at="audience" />
      {toast}
      <div className="nau">
        <div>
          <div className="br-card mta-sec">
            <h3>Locations</h3>
            <p className="mta-hint">Countries, states, cities (with a radius) or PIN codes.</p>
            <SearchAdd kind="locations" value={a.locations} onChange={(v) => setA({ locations: v })} placeholder="Search a country, state, city or PIN code" locationRadius />
            <p className="mta-hint nau-gap">Leave out (optional)</p>
            <SearchAdd kind="locations" value={a.exclude} onChange={(v) => setA({ exclude: v })} placeholder="Places to exclude" exclude />
          </div>
          <div className="br-card mta-sec">
            <h3>Age, gender &amp; language</h3>
            <div className="mta-row">
              <label className="mta-field">
                <span className="br-label">Age from</span>
                <select className="br-input" value={a.age_min} onChange={(e) => setA({ age_min: Number(e.target.value), age_max: Math.max(Number(e.target.value), a.age_max) })}>
                  {AGES.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
              <label className="mta-field">
                <span className="br-label">Age to</span>
                <select className="br-input" value={a.age_max} onChange={(e) => setA({ age_max: Number(e.target.value) })}>
                  {AGES.filter((x) => x >= a.age_min).map((x) => <option key={x} value={x}>{x === 65 ? "65+" : x}</option>)}
                </select>
              </label>
              <div className="mta-field">
                <span className="br-label">Gender</span>
                <div className="br-seg">
                  {[["all", "All"], ["women", "Women"], ["men", "Men"]].map(([k, l]) => (
                    <button key={k} type="button" className={a.gender === k ? "is-on" : ""} onClick={() => setA({ gender: k })}>{l}</button>
                  ))}
                </div>
              </div>
            </div>
            <span className="br-label">Languages (optional — leave empty for all)</span>
            <SearchAdd kind="languages" value={a.languages} onChange={(v) => setA({ languages: v })} placeholder="e.g. Hindi, English, Tamil" />
          </div>
          <div className="br-card mta-sec">
            <h3>Detailed targeting</h3>
            <p className="mta-hint">People who match <b>any</b> of these — interests, behaviours and demographics.</p>
            <span className="br-label">Interests</span>
            <SearchAdd kind="interests" value={a.interests} onChange={(v) => setA({ interests: v })} placeholder="e.g. Fashion, Pets, Fitness, Cooking" />
            <div className="nau-gap" />
            <span className="br-label">Behaviours</span>
            <SearchAdd kind="behaviors" value={a.behaviors} onChange={(v) => setA({ behaviors: v })} placeholder="e.g. Frequent travellers, Engaged shoppers" />
            <div className="nau-gap" />
            <span className="br-label">Demographics (life events, jobs, education, relationship…)</span>
            <SearchAdd kind="demographics" value={a.demographics} onChange={(v) => setA({ demographics: v })} placeholder="e.g. Newly engaged, Parents, Business owners" />
            <div className="nau-gap" />
            <span className="br-label">Must ALSO match (narrow down — optional)</span>
            <SearchAdd kind="interests" value={a.narrow} onChange={(v) => setA({ narrow: v })} placeholder="People must also be interested in…" />
            <div className="nau-gap" />
            <span className="br-label">Exclude people interested in (optional)</span>
            <SearchAdd kind="interests" value={a.exclude_interests} onChange={(v) => setA({ exclude_interests: v })} placeholder="Interests to leave out" exclude />
          </div>
          <div className="br-card mta-sec">
            <h3>Your audiences</h3>
            <p className="mta-hint">Custom and lookalike audiences from your ad account. Make new ones in Meta Ads → Audiences.</p>
            {aud.loading ? <BrLoading rows={1} /> : !audList.length ? <p className="mta-hint">No audiences yet.</p> : (
              <div className="nau-aud">
                {audList.map((x) => {
                  const inc = (a.audiences || []).some((y) => y.id === x.id), exc = (a.exclude_audiences || []).some((y) => y.id === x.id);
                  return (
                    <div key={x.id} className="nau-arow">
                      <span><b>{x.name}</b><small>{String(x.subtype || "").toLowerCase()}{x.lower ? ` · ${adNum(x.lower)}+ people` : ""}</small></span>
                      <button type="button" className={`br-btn br-btn--sm ${inc ? "br-btn--primary" : "br-btn--ghost"}`} disabled={exc} onClick={() => toggleAud("audiences", x)}>{inc ? "Included" : "Include"}</button>
                      <button type="button" className={`br-btn br-btn--sm ${exc ? "br-btn--danger" : "br-btn--ghost"}`} disabled={inc} onClick={() => toggleAud("exclude_audiences", x)}>{exc ? "Excluded" : "Exclude"}</button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="br-card mta-sec">
            <label className="nau-adv">
              <input type="checkbox" checked={!!d.advantage} onChange={(e) => set({ advantage: e.target.checked })} />
              <span><b>Advantage+ audience</b> — let Meta also find people beyond your choices when it expects better results. Your locations, ages you exclude and exclusions are still respected.</span>
            </label>
          </div>
        </div>
        <aside className="br-card nau-est">
          <p className="br-label">Estimated audience size</p>
          <p className="nau-num">{est.loading ? "…" : est.lower ? `${adNum(est.lower)} – ${adNum(est.upper)}` : "—"}</p>
          <p className="mta-hint">{est.error || "People on Facebook & Instagram who match. Estimates change as you add options."}</p>
        </aside>
      </div>
      <div className="mta-nav">
        <Link href="/brands/ads/new" className="br-btn br-btn--ghost">← Back</Link>
        <Link href="/brands/ads/new/budget" className={`br-btn br-btn--primary ${!(a.locations || []).length ? "is-disabled" : ""}`} onClick={(e) => { if (!(a.locations || []).length) { e.preventDefault(); say("Pick at least one location."); } }}>Next: Budget →</Link>
      </div>
      <style>{`
        .nau { display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 20px; align-items: start; }
        .nau-est { position: sticky; top: 90px; padding: 22px; }
        .nau-num { margin: 6px 0 8px; font-size: 24px; font-weight: 800; color: var(--br-ink); }
        .nau-gap { height: 14px; }
        .nau-aud { display: flex; flex-direction: column; gap: 8px; }
        .nau-arow { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border: 1px solid var(--br-border); border-radius: 12px; }
        .nau-arow span { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .nau-arow small { font-size: 12px; color: var(--br-muted); }
        .nau-adv { display: flex; gap: 10px; align-items: flex-start; font-size: 13.5px; line-height: 1.55; color: var(--br-text); cursor: pointer; }
        .nau-adv input { margin-top: 3px; }
        .is-disabled { opacity: .55; }
        @media (max-width: 980px) { .nau { grid-template-columns: 1fr; } .nau-est { position: static; } }
      `}</style>
    </>
  );
}
