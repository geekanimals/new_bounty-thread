"use client";

import Link from "next/link";
import { useState } from "react";
import Wizard, { Field, useDraft, DELIV_KINDS, uploadCampaignFile } from "@/components/admin/campaign/Wizard";

/* Figma: New campaign — 2 Deliverables */
const LABELS = { reel: "Reels", story: "Stories", post: "Feed posts", carousel: "Carousels", google_review: "Google reviews", district_review: "District reviews" };
/* har deliverable ka reference: reel = sirf reel ka link · story / post / carousel = link ya image · review = sample screenshot */
const REF = {
  reel: { link: "Reference reel", ph: "Paste a reference reel link", img: false },
  story: { link: "Reference story", ph: "Paste a story / highlight link", img: "Story screenshot" },
  post: { link: "Reference post", ph: "Paste a reference post link", img: "Reference image" },
  carousel: { link: "Reference carousel", ph: "Paste a reference carousel link", img: "Reference image" },
  google_review: { link: false, img: "Sample review screenshot" },
  district_review: { link: false, img: "Sample review screenshot" },
};
const okUrl = (u) => /^https?:\/\/[^\s]+\.[^\s]+/i.test(String(u || "").trim());

export default function NewCampaignDeliverables() {
  const { d, set } = useDraft();
  const n = (k) => Number(d[k]) || 0;
  const briefs = d.dBriefs && typeof d.dBriefs === "object" ? d.dBriefs : {};
  const setBrief = (key, patch) => set("dBriefs", { ...briefs, [key]: { central: true, text: "", ...(briefs[key] || {}), ...patch } });
  const central = String(d.brief || "").trim();
  // har deliverable ki reference images (review ka screenshot review mein, reel ka reel mein)
  const [up, setUp] = useState({});
  const [upErr, setUpErr] = useState("");
  const [lk, setLk] = useState({}); // key → link jo abhi type ho raha hai
  const addLink = (key) => {
    const url = String(lk[key] || "").trim();
    if (!okUrl(url)) return setUpErr("Please paste a full link that starts with https://");
    setUpErr("");
    const cur = Array.isArray((briefs[key] || {}).links) ? briefs[key].links : [];
    if (cur.some((x) => x.url === url)) return setLk((l) => ({ ...l, [key]: "" }));
    setBrief(key, { links: [...cur, { url, note: "" }] });
    setLk((l) => ({ ...l, [key]: "" }));
  };
  const addImgs = async (key, list) => {
    setUpErr("");
    let acc = Array.isArray((briefs[key] || {}).images) ? briefs[key].images.slice() : [];
    for (const f of list) {
      setUp((u) => ({ ...u, [key]: `Uploading ${f.name}…` }));
      try {
        const r = await uploadCampaignFile(f, "file");
        acc = [...acc, { url: r.url, note: "" }];
        setBrief(key, { images: acc });
      } catch (e) {
        setUpErr(e.message || String(e));
      }
    }
    setUp((u) => ({ ...u, [key]: "" }));
  };
  return (
    <Wizard step={1} draft={{ d, set }}>
      <p className="nc-sec">{d.type === "Monthly programme" ? "What each creator delivers — every month" : "What each creator delivers"}</p>
      {d.type === "Barter" && d.subtype === "pr_package" && (
        <p className="db-pr">
          🎁 <b>PR package</b> — leave every number at 0 for a pure gift: no video is asked and the creator is done as soon as the package arrives. Add a number if you want content —
          then it works like a normal barter (draft → post).
        </p>
      )}
      <div className="db-central">
        <b>📋 Central brief</b>
        {central ? <p>{central.length > 220 ? central.slice(0, 220) + "…" : central}</p> : <p className="db-muted">Not written yet — it goes in the next step (Terms &amp; creative). Every deliverable with “Follow the central brief” ticked uses it.</p>}
        <Link href={`/vault/campaigns/new/terms?${d.editId ? `edit=${d.editId}&` : ""}focus=brief`}>{central ? "Edit central brief ›" : "Write central brief ›"}</Link>
      </div>
      <div className="db-list">
        {DELIV_KINDS.map((x) => {
          const on = n(x.k) > 0;
          const b = briefs[x.key] || {};
          const useC = b.central !== false;
          return (
            <div key={x.key} className={`db-card ${on ? "is-on" : ""} ${on && !useC ? "is-own" : ""}`}>
              <div className="db-card__h">
                <label className="db-name" htmlFor={`nc-${x.k}`}>
                  {x.icon} {LABELS[x.key]}
                </label>
                <input id={`nc-${x.k}`} className="ga-input db-num" type="number" min={0} value={d[x.k] ?? ""} placeholder="0" onChange={(e) => set(x.k, e.target.value)} />
              </div>
              {(x.key === "google_review" || x.key === "district_review") && <small className="db-muted">Creator uploads a screenshot of the review.</small>}
              {on ? (
                <>
                  <label className="db-tick">
                    <input type="checkbox" checked={useC} onChange={(e) => setBrief(x.key, { central: e.target.checked })} />
                    <span>Follow the central brief</span>
                  </label>
                  <textarea
                    className="ga-input db-area"
                    value={b.text || ""}
                    onChange={(e) => setBrief(x.key, { text: e.target.value })}
                    placeholder={useC ? `Anything extra just for the ${x.label.toLowerCase()} (optional) — hook, length, what to show` : `Brief for the ${x.label.toLowerCase()} — what to shoot / write, length, hook, must-show items…`}
                  />
                  <small className="db-muted">{useC ? `Creators see the central brief${b.text ? " + these extra notes" : ""}.` : "Creators see only this brief for it."}</small>
                  {REF[x.key]?.link && (
                    <div className="db-links">
                      {(Array.isArray(b.links) ? b.links : []).map((l, j) => (
                        <div key={l.url + j} className="db-link">
                          <a href={l.url} target="_blank" rel="noopener noreferrer" title={l.url}>
                            ▶ {REF[x.key].link} {j + 1}
                          </a>
                          <input className="ga-input" value={l.note || ""} placeholder="Note, e.g. copy the hook / transitions" onChange={(e) => setBrief(x.key, { links: b.links.map((y, k) => (k === j ? { ...y, note: e.target.value } : y)) })} />
                          <button type="button" aria-label="Remove link" onClick={() => setBrief(x.key, { links: b.links.filter((_, k) => k !== j) })}>
                            ✕
                          </button>
                        </div>
                      ))}
                      <div className="db-linkadd">
                        <input
                          className="ga-input"
                          type="url"
                          value={lk[x.key] || ""}
                          placeholder={REF[x.key].ph}
                          onChange={(e) => setLk((l) => ({ ...l, [x.key]: e.target.value }))}
                          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLink(x.key); } }}
                        />
                        <button type="button" onClick={() => addLink(x.key)}>
                          ＋ Add
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="db-refs">
                    {(Array.isArray(b.images) ? b.images : []).map((im, j) => (
                      <div key={im.url + j} className="db-ref">
                        <img src={im.url} alt="" />
                        <input className="ga-input" value={im.note || ""} placeholder="Note, e.g. copy this style" onChange={(e) => setBrief(x.key, { images: b.images.map((y, k) => (k === j ? { ...y, note: e.target.value } : y)) })} />
                        <button type="button" aria-label="Remove image" onClick={() => setBrief(x.key, { images: b.images.filter((_, k) => k !== j) })}>
                          ✕
                        </button>
                      </div>
                    ))}
                    {REF[x.key]?.img && (
                      <label className="db-refadd">
                        <input type="file" accept="image/*" multiple hidden onChange={(e) => { const l = [...(e.target.files || [])]; e.target.value = ""; addImgs(x.key, l); }} />
                        {up[x.key] || `＋ ${REF[x.key].img}`}
                      </label>
                    )}
                  </div>
                </>
              ) : (
                <small className="db-muted">Set a number to add it and write its brief.</small>
              )}
            </div>
          );
        })}
      </div>
      {upErr && <p className="db-err">{upErr}</p>}
      <div className="nc-grid">
        <Field full label="Anything else each creator does (optional)" k="other" d={d} set={set} placeholder="e.g. tag the store location" />
      </div>
      {/* Paid: sirf video + payment — koi product / courier nahi (har creator ki fee approve karte waqt) */}
      <p className="nc-sec">{d.type === "Physical visit" || d.type === "Paid" ? "Content timing & rights" : "Commercial value"}</p>
      <div className="nc-grid">
        {d.type !== "Physical visit" && d.type !== "Paid" && !(d.type === "Monthly programme" && !(Number(d.mProducts) > 0)) && <Field label={d.type === "Monthly programme" ? "Products every month (what they are)" : "Product / reward"} k="reward" d={d} set={set} placeholder="e.g. curated PR kit" />}
        {d.type !== "Physical visit" && d.type !== "Monthly programme" && d.type !== "Paid" && <Field label="Product value ₹" k="value" d={d} set={set} type="number" placeholder="e.g. 2000" />}
        <Field label={d.type === "Physical visit" ? "Content due after the visit (days)" : d.type === "Paid" ? "Video due after the brief (days)" : "Content due after delivery (days)"} k="due" d={d} set={set} type="number" />
        <Field label="Usage / ad rights (months)" k="rights" d={d} set={set} type="number" />
        {d.type !== "Paid" && d.type !== "Physical visit" && !(d.type === "Monthly programme" && !(Number(d.mProducts) > 0)) && <Field full label="Product link (optional)" k="productLink" d={d} set={set} type="url" placeholder="https://brand.example/product" />}
      </div>
      <div className="nd-sum">
        <p className="nd-sum__t">Creator-facing summary</p>
        <p className="nd-sum__v">
          {n("reels")} Reel(s) · {n("stories")} Story(ies) · {n("posts")} Post(s) · {n("carousels")} Carousel(s)
          {n("googleReviews") ? ` · ${n("googleReviews")} Google review(s)` : ""}
          {n("districtReviews") ? ` · ${n("districtReviews")} District review(s)` : ""}
          {d.other ? ` · ${d.other}` : ""}
        </p>
        {(n("googleReviews") > 0 || n("districtReviews") > 0) && <p className="nd-sum__n">⭐ Reviews: each creator uploads a screenshot of the review (or you upload a folder of screenshots in Content → Review screenshots). A creator isn’t marked done until the screenshots are in.</p>}
        <p className="nd-sum__n">Use explicit licensing scope and fee, especially for paid amplification and perpetual usage.</p>
      </div>
      <style>{`
        .db-pr { margin: 0 0 12px; padding: 12px 14px; border-radius: 12px; background: #fff8e8; border: 1px solid #f1dfb0; font-size: 13px; line-height: 1.5; color: #5a4a1c; }
        .db-central { display: grid; gap: 6px; padding: 14px 16px; border-radius: 14px; background: #f5f3ff; border: 1px solid #e3dfff; margin-bottom: 12px; }
        .db-central b { font-size: 14px; color: #3d347a; }
        .db-central p { margin: 0; font-size: 13px; line-height: 1.5; color: #4b4470; white-space: pre-line; }
        .db-central a { justify-self: start; font-size: 12.5px; font-weight: 700; color: #6257a1; }
        .db-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); gap: 12px; margin-bottom: 14px; }
        .db-card { display: grid; align-content: start; gap: 8px; padding: 12px 14px; border-radius: 14px; background: #fafbfd; border: 1px solid var(--ad-line, #e6e8f0); }
        .db-card.is-on { background: #fff; border-color: #d6d0fb; }
        .db-name { font-size: 14px; font-weight: 700; color: #1d2340; }
        .db-num { width: 84px; text-align: center; }
        .db-card.is-own { border-color: #b9aef5; box-shadow: 0 0 0 3px #f1eeff; }
        .db-card__h { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
        .db-card__h b { font-size: 14px; color: #1d2340; }
        .db-card__h small { font-weight: 500; color: var(--ad-muted, #8793a9); }
        .db-tick { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; color: #4b4470; cursor: pointer; }
        .db-tick input { width: 16px; height: 16px; accent-color: #6257a1; }
        .db-refs { display: flex; flex-wrap: wrap; gap: 8px; }
        .db-links { display: grid; gap: 6px; }
        .db-link { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 6px; }
        .db-link a { font-size: 12.5px; font-weight: 700; color: #6257a1; white-space: nowrap; }
        .db-link .ga-input { height: 32px; font-size: 12.5px; }
        .db-link button { width: 26px; height: 26px; border: 0; border-radius: 50%; background: #f1eeff; color: #4b4470; cursor: pointer; }
        .db-linkadd { display: flex; gap: 6px; }
        .db-linkadd .ga-input { flex: 1; min-width: 0; height: 34px; font-size: 12.5px; }
        .db-linkadd button { height: 34px; padding: 0 12px; border-radius: 10px; border: 1px dashed #b9aef5; background: #f5f3ff; color: #6257a1; font-size: 12.5px; font-weight: 700; cursor: pointer; white-space: nowrap; }
        .db-ref { position: relative; display: grid; gap: 4px; width: 120px; }
        .db-ref img { width: 120px; height: 140px; object-fit: cover; border-radius: 8px; background: #f2f3f7; border: 1px solid var(--ad-line, #e6e8f0); }
        .db-ref input { font-size: 11.5px; padding: 6px 8px; }
        .db-ref button { position: absolute; top: 4px; right: 4px; width: 22px; height: 22px; border-radius: 50%; border: 0; background: rgba(0,0,0,.6); color: #fff; font-size: 11px; cursor: pointer; }
        .db-refadd { display: grid; place-items: center; min-height: 44px; padding: 8px 12px; border-radius: 10px; border: 1.5px dashed #c9c2f5; background: #f8f7ff; color: #4b3fc0; font-size: 12.5px; font-weight: 700; cursor: pointer; }
        .db-err { margin: 0 0 10px; font-size: 13px; color: #c0392b; }
        .db-area { min-height: 84px; resize: vertical; font-size: 13px; }
        .db-muted { margin: 0; font-size: 12px; color: var(--ad-muted, #8793a9); }
        .nd-sum { margin-top: 4px; padding: 17px 16px 34px; border-radius: 14px; background: #f5f3ff; border: 1px solid #e3dfff; }
        .nd-sum__t { font-size: 14px; font-weight: 700; color: #6257a1; }
        .nd-sum__v { margin-top: 14px; font-size: 14px; color: #6257a1; }
        .nd-sum__n { margin-top: 14px; font-size: 12px; color: var(--ad-muted); }
      `}</style>
    </Wizard>
  );
}
