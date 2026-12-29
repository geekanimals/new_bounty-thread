"use client";

import { useState } from "react";
import AdsFrame from "@/components/brands/AdsFrame";
import { BrLoading, BrError, BrEmpty, useToast } from "@/components/brands/BrandStates";
import { useAds, adsCall, adNum } from "@/services/brand/ads";

const KINDS = [
  ["instagram", "Instagram engagers", "People who engaged with your Instagram account"],
  ["page", "Facebook Page engagers", "People who engaged with your Facebook Page"],
  ["website", "Website visitors", "People who visited your website (needs your Pixel)"],
  ["lookalike", "Lookalike", "New people similar to one of your audiences"],
];

/** /brands/ads/audiences — custom + lookalike audiences: list, create, delete */
export default function AdsAudiences() {
  return <AdsFrame title="Audiences">{(me) => <Audiences me={me} />}</AdsFrame>;
}

function Audiences({ me }) {
  const L = useAds({ action: "audiences" });
  const [f, setF] = useState({ kind: "instagram", name: "", days: 90, url_contains: "", source_id: "", ratio: 1, country: "IN" });
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [toast, say] = useToast();
  const [armed, setArmed] = useState("");
  const list = (L.data && L.data.audiences) || [];
  const S = me.setup || {};
  const blocked = (f.kind === "instagram" && !S.ig_id) || (f.kind === "website" && !S.pixel_id) || (f.kind === "lookalike" && !list.length);
  const create = async () => {
    setBusy("new");
    setErr("");
    const r = await adsCall({ action: "create_audience", ...f, ratio: Number(f.ratio) / 100 });
    setBusy("");
    if (r.error) return setErr(r.error.message);
    say("Audience created — Meta fills it in over a few hours");
    setF({ ...f, name: "" });
    L.reload(true);
  };
  const del = async (a) => {
    if (armed !== a.id) {
      setArmed(a.id);
      setTimeout(() => setArmed(""), 4000);
      return say(`Tap Delete again to delete "${a.name}" — ads using it may stop delivering to it.`);
    }
    setArmed("");
    setBusy(a.id);
    const r = await adsCall({ action: "delete_audience", audience_id: a.id });
    setBusy("");
    if (r.error) return say(r.error.message);
    say("Audience deleted");
    L.reload(true);
  };
  return (
    <>
      {me.can_write && (
        <div className="br-card mta-sec">
          <h3>Create an audience</h3>
          <p className="mta-hint">Use these in Create ad → Audience to show ads to (or leave out) these people.</p>
          <div className="mta-pick">
            {KINDS.map(([k, l, t]) => (
              <button key={k} type="button" className={`mta-opt ${f.kind === k ? "is-on" : ""}`} onClick={() => setF({ ...f, kind: k })}>
                <b>{l}</b>
                <span>{t}</span>
              </button>
            ))}
          </div>
          <div className="mta-row" style={{ marginTop: 18 }}>
            <label className="mta-field">
              <span className="br-label">Audience name</span>
              <input className="br-input" value={f.name} maxLength={100} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Instagram engagers — 90 days" />
            </label>
            {f.kind !== "lookalike" ? (
              <label className="mta-field">
                <span className="br-label">Last how many days</span>
                <select className="br-input" value={f.days} onChange={(e) => setF({ ...f, days: Number(e.target.value) })}>
                  {[7, 14, 30, 60, 90, 180, 365].map((x) => <option key={x} value={x}>{x} days</option>)}
                </select>
              </label>
            ) : (
              <>
                <label className="mta-field">
                  <span className="br-label">Based on</span>
                  <select className="br-input" value={f.source_id} onChange={(e) => setF({ ...f, source_id: e.target.value })}>
                    <option value="">Choose an audience…</option>
                    {list.filter((a) => a.subtype !== "LOOKALIKE").map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </label>
                <label className="mta-field">
                  <span className="br-label">Size (1% = most similar)</span>
                  <select className="br-input" value={f.ratio} onChange={(e) => setF({ ...f, ratio: Number(e.target.value) })}>
                    {[1, 2, 3, 5, 10].map((x) => <option key={x} value={x}>{x}% of the country</option>)}
                  </select>
                </label>
                <label className="mta-field">
                  <span className="br-label">Country (2-letter code)</span>
                  <input className="br-input" value={f.country} maxLength={2} onChange={(e) => setF({ ...f, country: e.target.value.toUpperCase() })} />
                </label>
              </>
            )}
            {f.kind === "website" && (
              <label className="mta-field">
                <span className="br-label">Page link contains (optional)</span>
                <input className="br-input" value={f.url_contains} onChange={(e) => setF({ ...f, url_contains: e.target.value })} placeholder="e.g. /product or leave empty for all pages" />
              </label>
            )}
          </div>
          {blocked && <p className="mta-err">{f.kind === "instagram" ? "Add your Instagram account in Setup first." : f.kind === "website" ? "Add your Pixel in Setup first." : "Create another audience first — a lookalike copies one."}</p>}
          {err && <p className="mta-err">{err}</p>}
          <button type="button" className="br-btn br-btn--primary" style={{ marginTop: 8 }} disabled={busy === "new" || blocked || !f.name.trim() || (f.kind === "lookalike" && !f.source_id)} onClick={create}>
            {busy === "new" ? "Creating…" : "Create audience"}
          </button>
        </div>
      )}
      <div className="br-card mta-sec">
        <h3>Your audiences</h3>
        {L.loading ? <BrLoading rows={3} /> : L.error ? <BrError error={L.error} onRetry={() => L.reload()} /> : !list.length ? <BrEmpty title="No audiences yet" text="Create one above." /> : (
          <div className="br-table-wrap">
            <table className="br-table">
              <thead><tr><th>Name</th><th>Type</th><th>Size</th><th>Status</th><th>Created</th><th></th></tr></thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.id}>
                    <td><b>{a.name}</b></td>
                    <td>{String(a.subtype || "").toLowerCase().replace(/_/g, " ")}</td>
                    <td>{a.lower ? `${adNum(a.lower)} – ${adNum(a.upper)}` : "Filling in…"}</td>
                    <td>{a.delivery || a.status || "—"}</td>
                    <td>{a.created ? new Date(a.created).toLocaleDateString("en-IN", { dateStyle: "medium" }) : "—"}</td>
                    <td>{me.can_write && <button type="button" className="br-btn br-btn--ghost br-btn--sm" disabled={busy === a.id} onClick={() => del(a)}>{armed === a.id ? "Tap again to delete" : "Delete"}</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {toast}
    </>
  );
}
