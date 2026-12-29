"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdsFrame from "@/components/brands/AdsFrame";
import { BrLoading, BrError, useToast } from "@/components/brands/BrandStates";
import { useAds, adsCall, adMoney, adNum, adPct, resultOf, OBJ_LABEL } from "@/services/brand/ads";
import { Pause, Play, Copy, Trash, Edit, ArrowLeft } from "@/components/ui/Icons";

const BREAK = [
  ["", "Overall by day"],
  ["age", "Age"],
  ["gender", "Gender"],
  ["age_gender", "Age & gender"],
  ["platform", "Platform"],
  ["placement", "Placement"],
  ["region", "State / region"],
  ["device", "Device"],
];
const RANGES = [[7, "7 days"], [14, "14 days"], [30, "30 days"], [90, "90 days"]];
const isOn = (x) => (x.effective_status || x.status) === "ACTIVE" || x.status === "ACTIVE";

/** /brands/ads/campaign?id= — ek campaign: results, breakdowns, ad sets (budget), ads; on/off, rename, duplicate, delete */
export default function AdsCampaign() {
  const [id, setId] = useState(null);
  useEffect(() => {
    setId(new URLSearchParams(window.location.search).get("id") || "");
  }, []);
  return <AdsFrame title="Campaign">{(me) => (id === null ? <BrLoading rows={4} /> : <Camp me={me} id={id} />)}</AdsFrame>;
}

function Camp({ me, id }) {
  const [days, setDays] = useState(30);
  const [bd, setBd] = useState("");
  const T = useAds({ action: "tree", campaign_id: id, days });
  const I = useAds({ action: "insights", id, days, breakdown: bd, daily: !bd });
  const [busy, setBusy] = useState("");
  const [bud, setBud] = useState(null);
  const [toast, say] = useToast();
  const [nm, setNm] = useState(null);
  const [sure, setSure] = useState(false);
  const router = useRouter();
  const cur = (me.setup && me.setup.currency) || "INR";
  if (T.loading) return <BrLoading rows={5} />;
  if (T.error) return <BrError error={T.error} onRetry={() => T.reload()} />;
  const c = T.data.campaign, sets = T.data.adsets || [], ads = T.data.ads || [];
  const act = async (body, ok) => {
    setBusy(body.action + body.id);
    const r = await adsCall(body);
    setBusy("");
    if (r.error) return say(r.error.message), false;
    say(ok);
    T.reload(true);
    return r;
  };
  const rename = async () => {
    if (nm === null) return setNm(c.name);
    const n = nm.trim();
    setNm(null);
    if (n && n !== c.name) act({ action: "rename", id: c.id, name: n, level: "campaign" }, "Renamed");
  };
  const dup = async () => {
    const r = await act({ action: "duplicate", id: c.id, level: "campaign" }, "Copy created (paused)");
    if (r && r.data && r.data.id) router.push(`/brands/ads/campaign?id=${r.data.id}`);
  };
  const del = async () => {
    if (!sure) {
      setSure(true);
      setTimeout(() => setSure(false), 4000);
      return say(`Tap Delete again to delete "${c.name}" — it stops running and can't be turned back on.`);
    }
    setSure(false);
    const r = await adsCall({ action: "delete", id: c.id, level: "campaign" });
    if (r.error) return say(r.error.message);
    router.push("/brands/ads");
  };
  const [rv, rl] = resultOf(c, c.objective);
  const rows = (I.data && I.data.rows) || [];
  const maxSpend = Math.max(1, ...rows.map((r) => r.spend || 0));
  const W = me.can_write;
  return (
    <>
      <Link href="/brands/ads" className="br-back"><ArrowLeft size={13} /> All campaigns</Link>
      <div className="ac-top">
        <div>
          <h2 className="ac-name">{c.name}</h2>
          <p className="ac-meta">
            <span className={`mta-pill ${isOn(c) ? "is-on" : ""}`}>{isOn(c) ? "Active" : String(c.effective_status || c.status).toLowerCase().replace(/_/g, " ")}</span>
            {OBJ_LABEL[c.objective] || c.objective} · created {c.created ? new Date(c.created).toLocaleDateString("en-IN", { dateStyle: "medium" }) : ""}
          </p>
        </div>
        {W && c.status !== "DELETED" && (
          <div className="ac-acts">
            <button type="button" className={`br-btn ${isOn(c) ? "br-btn--ghost" : "br-btn--primary"}`} disabled={!!busy} onClick={() => act({ action: "set_status", id: c.id, status: isOn(c) ? "PAUSED" : "ACTIVE", level: "campaign" }, isOn(c) ? "Paused" : "Turned on")}>
              {isOn(c) ? <><Pause size={13} /> Pause</> : <><Play size={13} /> Turn on</>}
            </button>
            {nm === null ? (
              <button type="button" className="br-btn br-btn--ghost" onClick={rename}><Edit size={13} /> Rename</button>
            ) : (
              <>
                <input className="br-input" style={{ width: 220 }} value={nm} autoFocus onChange={(e) => setNm(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") rename(); if (e.key === "Escape") setNm(null); }} aria-label="New campaign name" />
                <button type="button" className="br-btn br-btn--primary" onClick={rename}>Save name</button>
                <button type="button" className="br-btn br-btn--ghost" onClick={() => setNm(null)}>Cancel</button>
              </>
            )}
            <button type="button" className="br-btn br-btn--ghost" disabled={!!busy} onClick={dup}><Copy size={13} /> Duplicate</button>
            <button type="button" className="br-btn br-btn--ghost" onClick={del}><Trash size={13} /> {sure ? "Tap again to delete" : "Delete"}</button>
          </div>
        )}
      </div>
      <div className="ac-bar">
        <div className="br-seg">
          {RANGES.map(([d, l]) => <button key={d} type="button" className={days === d ? "is-on" : ""} onClick={() => setDays(d)}>{l}</button>)}
        </div>
      </div>
      <div className="br-stats ac-stats">
        {[["Results", `${adNum(rv)} ${rl}`], ["Amount spent", adMoney(c.spend, cur)], ["Reach", adNum(c.reach)], ["Impressions", adNum(c.impressions)], ["Frequency", c.frequency ? c.frequency.toFixed(2) : "—"], ["Link clicks", adNum(c.link_clicks)], ["CTR", adPct(c.ctr)], ["CPC", adMoney(c.cpc, cur)], ["CPM", adMoney(c.cpm, cur)]].map(([k, v]) => (
          <div key={k} className="br-stat"><p className="br-stat__label">{k}</p><p className="br-stat__value">{v}</p></div>
        ))}
      </div>

      <div className="br-card mta-sec">
        <div className="ac-h">
          <h3>Insights</h3>
          <select className="br-input ac-sel" value={bd} onChange={(e) => setBd(e.target.value)}>
            {BREAK.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        {I.loading ? <BrLoading rows={3} /> : I.error ? <p className="mta-err">{I.error.message}</p> : !rows.length ? <p className="mta-hint">No results for these dates yet.</p> : (
          <>
            {!bd && (
              <div className="ac-chart" aria-label="Spend by day">
                {rows.map((r) => (
                  <div key={r.date} className="ac-bar1" title={`${r.date}: ${adMoney(r.spend, cur)} · ${adNum(r.reach)} reach · ${adNum(r.link_clicks)} clicks`}>
                    <i style={{ height: `${Math.max(3, (r.spend / maxSpend) * 100)}%` }} />
                    <small>{r.date ? r.date.slice(8) : ""}</small>
                  </div>
                ))}
              </div>
            )}
            <div className="br-table-wrap">
              <table className="br-table">
                <thead>
                  <tr><th>{bd ? BREAK.find((x) => x[0] === bd)[1] : "Day"}</th><th>Spent</th><th>Reach</th><th>Impressions</th><th>Link clicks</th><th>CTR</th><th>CPC</th><th>Results</th></tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td><b>{bd ? [r.age, r.gender, r.platform, r.position && r.position.replace(/_/g, " "), r.region, r.device].filter(Boolean).join(" · ") || "—" : r.date}</b></td>
                      <td>{adMoney(r.spend, cur)}</td><td>{adNum(r.reach)}</td><td>{adNum(r.impressions)}</td><td>{adNum(r.link_clicks)}</td><td>{adPct(r.ctr)}</td><td>{adMoney(r.cpc, cur)}</td>
                      <td>{adNum(resultOf(r, c.objective)[0])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="br-card mta-sec">
        <h3>Ad sets</h3>
        <p className="mta-hint">Budget, schedule and audience live here.</p>
        {sets.map((s) => (
          <div key={s.id} className="ac-item">
            <div className="ac-item__main">
              <b>{s.name}</b>
              <small>
                <span className={`mta-pill ${isOn(s) ? "is-on" : ""}`}>{isOn(s) ? "Active" : String(s.effective_status || s.status).toLowerCase().replace(/_/g, " ")}</span>{" "}
                {s.daily_budget ? `${adMoney(s.daily_budget, cur)}/day` : s.lifetime_budget ? `${adMoney(s.lifetime_budget, cur)} total` : ""} · {s.end ? `ends ${new Date(s.end).toLocaleDateString("en-IN", { dateStyle: "medium" })}` : "no end date"} · spent {adMoney(s.spend, cur)} · {adNum(s.reach)} reach
              </small>
              {bud && bud.id === s.id && (
                <div className="ac-bud">
                  <input className="br-input" type="number" min="1" value={bud.v} onChange={(e) => setBud({ ...bud, v: e.target.value })} />
                  <span>{bud.life ? "total" : "per day"} ({cur})</span>
                  <button type="button" className="br-btn br-btn--primary br-btn--sm" disabled={!(Number(bud.v) > 0) || !!busy} onClick={async () => { const r = await act({ action: "set_budget", id: s.id, level: "adset", [bud.life ? "lifetime" : "daily"]: Number(bud.v) }, "Budget changed"); if (r) setBud(null); }}>Save</button>
                  <button type="button" className="br-btn br-btn--ghost br-btn--sm" onClick={() => setBud(null)}>Cancel</button>
                </div>
              )}
            </div>
            {W && s.status !== "DELETED" && (
              <div className="ac-item__acts">
                <button type="button" className="br-btn br-btn--ghost br-btn--sm" onClick={() => setBud({ id: s.id, life: !s.daily_budget && !!s.lifetime_budget, v: String(s.daily_budget || s.lifetime_budget || "") })}>Budget</button>
                <button type="button" className="br-btn br-btn--ghost br-btn--sm" disabled={!!busy} onClick={() => act({ action: "set_status", id: s.id, status: isOn(s) ? "PAUSED" : "ACTIVE", level: "adset" }, isOn(s) ? "Ad set paused" : "Ad set on")}>{isOn(s) ? "Pause" : "Turn on"}</button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="br-card mta-sec">
        <h3>Ads</h3>
        {ads.map((x) => (
          <div key={x.id} className="ac-item">
            {x.thumb ? <img className="ac-thumb" src={x.thumb} alt="" /> : <span className="ac-thumb" />}
            <div className="ac-item__main">
              <b>{x.name}</b>
              <small>
                <span className={`mta-pill ${isOn(x) ? "is-on" : /DISAPPROVED|WITH_ISSUES/.test(x.effective_status) ? "is-bad" : /REVIEW|PENDING/.test(x.effective_status) ? "is-warn" : ""}`}>{isOn(x) ? "Active" : String(x.effective_status || x.status).toLowerCase().replace(/_/g, " ")}</span>{" "}
                {x.title || ""} · spent {adMoney(x.spend, cur)} · {adNum(x.link_clicks)} clicks · CTR {adPct(x.ctr)}
              </small>
            </div>
            <div className="ac-item__acts">
              {x.preview && <a className="br-btn br-btn--ghost br-btn--sm" href={x.preview} target="_blank" rel="noopener noreferrer">Preview</a>}
              {W && x.status !== "DELETED" && <button type="button" className="br-btn br-btn--ghost br-btn--sm" disabled={!!busy} onClick={() => act({ action: "set_status", id: x.id, status: isOn(x) ? "PAUSED" : "ACTIVE", level: "ad" }, isOn(x) ? "Ad paused" : "Ad on")}>{isOn(x) ? "Pause" : "Turn on"}</button>}
            </div>
          </div>
        ))}
      </div>
      {toast}
      <style>{`
        .ac-top { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; align-items: flex-start; margin: 14px 0 18px; }
        .ac-name { margin: 0; font-size: 22px; font-weight: 800; color: var(--br-ink); }
        .ac-meta { margin: 8px 0 0; display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--br-muted); }
        .ac-acts { display: flex; gap: 8px; flex-wrap: wrap; }
        .ac-bar { margin-bottom: 18px; }
        .ac-stats { margin-bottom: 22px; }
        .ac-h { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 16px; }
        .ac-sel { width: auto; min-width: 200px; }
        .ac-chart { display: flex; align-items: flex-end; gap: 4px; height: 150px; margin-bottom: 18px; padding: 8px 4px 0; border-bottom: 1px solid var(--br-border); }
        .ac-bar1 { flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 4px; min-width: 6px; }
        .ac-bar1 i { width: 100%; max-width: 26px; border-radius: 6px 6px 2px 2px; background: linear-gradient(180deg, #8b7cf8, #6757f5); }
        .ac-bar1 small { font-size: 9.5px; color: var(--br-faint); }
        .ac-item { display: flex; align-items: center; gap: 14px; padding: 14px 0; border-bottom: 1px solid var(--br-border); }
        .ac-item:last-child { border-bottom: 0; }
        .ac-item__main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
        .ac-item__main b { font-size: 14px; color: var(--br-ink); }
        .ac-item__main small { font-size: 12.5px; color: var(--br-muted); line-height: 1.6; }
        .ac-item__acts { display: flex; gap: 8px; flex-wrap: wrap; }
        .ac-thumb { width: 56px; height: 56px; border-radius: 10px; object-fit: cover; background: #f1f1f6; flex-shrink: 0; }
        .ac-bud { display: flex; align-items: center; gap: 8px; margin-top: 6px; flex-wrap: wrap; }
        .ac-bud .br-input { width: 140px; }
        .ac-bud span { font-size: 12.5px; color: var(--br-muted); }
        @media (max-width: 640px) { .ac-item { flex-wrap: wrap; } }
      `}</style>
    </>
  );
}
