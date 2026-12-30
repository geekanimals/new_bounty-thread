"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdsFrame, { NewSteps } from "@/components/brands/AdsFrame";
import { BrLoading, useToast } from "@/components/brands/BrandStates";
import { useDraft, adsUpload, adsCall, driveDirect, CTA_LIST } from "@/services/brand/ads";
import { useBrandCampaigns, loadBrandCampaign } from "@/services/brand";
import { Upload, ImageIcon, Film, Layers, Facebook } from "@/components/ui/Icons";

/** /brands/ads/new/creative — Step 5: image / video / carousel + text + link + button */
export default function NewCreative() {
  return <AdsFrame title="Create ad — Your ad">{(me) => <Creative me={me} />}</AdsFrame>;
}

function Creative({ me }) {
  const [d, set] = useDraft();
  const [toast, say] = useToast();
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [vlink, setVlink] = useState("");
  const [pick, setPick] = useState(false);
  const c = d && d.creative;
  const setC = (patch) => set((cur) => ({ ...cur, creative: { ...cur.creative, ...patch } }));
  // video: Meta processing — poll till ready
  useEffect(() => {
    if (!c || c.format !== "video" || !c.video_id || c.video_ready) return;
    let stop = false;
    const tick = async () => {
      const r = await adsCall({ action: "video_status", video_id: c.video_id });
      if (stop) return;
      if (r.data && r.data.status === "ready") setC({ video_ready: true, thumbnail: r.data.picture || c.thumbnail });
      else if (r.data && r.data.status === "error") setErr("Meta couldn't process this video — try another file.");
      else setTimeout(tick, 4000);
    };
    tick();
    return () => (stop = true);
  }, [c && c.video_id, c && c.video_ready]); // eslint-disable-line react-hooks/exhaustive-deps
  // a UGC ad is always a video (older drafts may still say image)
  useEffect(() => {
    if (d && d.ad_type === "ugc" && d.creative && d.creative.format !== "video") set((cur) => ({ ...cur, creative: { ...cur.creative, format: "video" } }));
  }, [d && d.ad_type, d && d.creative && d.creative.format]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return <BrLoading rows={3} />;
  const upImage = async (file, card) => {
    if (!file) return;
    setErr("");
    setBusy(card != null ? `card${card}` : "img");
    const r = await adsUpload(file, "image");
    setBusy("");
    if (r.error) return setErr(r.error.message);
    if (card != null) {
      const cards = [...(c.cards || [])];
      cards[card] = { ...(cards[card] || {}), image_hash: r.data.image_hash, preview: r.data.preview };
      setC({ cards });
    } else setC({ image_hash: r.data.image_hash, image_preview: r.data.preview });
  };
  const upVideo = async (file) => {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) return setErr("This video is bigger than 20 MB — paste a public link to it instead (Google Drive 'Anyone with the link', Dropbox…).");
    setErr("");
    setBusy("vid");
    const r = await adsUpload(file, "video");
    setBusy("");
    if (r.error) return setErr(r.error.message);
    setC({ video_id: r.data.video_id, video_preview: r.data.preview, video_ready: false, thumbnail: "" });
  };
  const linkVideo = async (url, who) => {
    const u = driveDirect(String(url || "").trim());
    if (!/^https:\/\//i.test(u)) return setErr("Paste a full https:// link to the video.");
    setErr("");
    setBusy("vid");
    const r = await adsCall({ action: "upload", kind: "video", url: u, name: who && who.name ? `UGC — ${who.name}`.slice(0, 100) : "Creator video" });
    setBusy("");
    if (r.error) return setErr(r.error.message);
    setC({ video_id: r.data.video_id, video_preview: "", video_ready: false, thumbnail: "" });
    if (who) set({ ugc: { name: who.name || "", handle: who.handle || "", campaign: who.campaign || "" } });
    setPick(false);
  };
  const isUgc = d.ad_type === "ugc";
  const cards = c.cards && c.cards.length ? c.cards : [{}, {}];
  const okMedia = c.format === "video" ? !!c.video_id : c.format === "carousel" ? cards.filter((x) => x && x.image_hash).length >= 2 : !!c.image_hash;
  const ok = okMedia && /^https?:\/\/\S+\.\S+/.test(c.link || "");
  const pageName = (me.setup && me.setup.page_name) || "Your Page";
  return (
    <>
      <NewSteps at="creative" />
      {toast}
      <div className="ncr">
        <div>
          {isUgc ? (
          <div className="br-card mta-sec">
            <h3>UGC ad — a creator&apos;s video</h3>
            <p className="mta-hint">
              Pick a video one of your creators made for your campaign. It runs from {(me.setup && me.setup.page_name) || "your Page"} as your own ad.{" "}
              <Link href="/brands/ads/ugc">Pick from all creator videos</Link>
            </p>
            {d.ugc && d.ugc.name && c.video_id && (
              <p className="ncr-ugc">🎬 {d.ugc.name}{d.ugc.handle ? ` · @${String(d.ugc.handle).replace(/^@/, "")}` : ""}{d.ugc.campaign ? ` · ${d.ugc.campaign}` : ""}</p>
            )}
          </div>
          ) : (
          <div className="br-card mta-sec">
            <h3>Format</h3>
            <div className="mta-pick">
              {[["image", "Single image", ImageIcon], ["video", "Video (e.g. a creator's UGC video)", Film], ["carousel", "Carousel (2–10 images)", Layers]].map(([k, l, I]) => (
                <button key={k} type="button" className={`mta-opt ${c.format === k ? "is-on" : ""}`} onClick={() => setC({ format: k })}>
                  <b><I size={14} /> {l}</b>
                </button>
              ))}
            </div>
          </div>
          )}
          <div className="br-card mta-sec">
            <h3>{isUgc ? "Creator video" : "Media"}</h3>
            {c.format === "image" && (
              <label className="ncr-drop">
                {c.image_preview ? <img src={c.image_preview} alt="" /> : <span><Upload size={18} /> {busy === "img" ? "Uploading…" : "Upload an image (JPG / PNG, square or 4:5 works best)"}</span>}
                <input type="file" accept="image/*" hidden onChange={(e) => upImage(e.target.files && e.target.files[0])} />
              </label>
            )}
            {c.format === "video" && (
              <>
                {c.video_id ? (
                  <div className="ncr-vid">
                    {c.thumbnail ? <img src={c.thumbnail} alt="" /> : <span className="ncr-proc">Processing on Meta…</span>}
                    <div>
                      <b>{c.video_ready ? "Video ready" : "Meta is processing the video"}</b>
                      <button type="button" className="br-btn br-btn--ghost br-btn--sm" onClick={() => { setC({ video_id: "", video_ready: false, thumbnail: "", video_preview: "" }); if (isUgc) set({ ugc: null }); }}>{isUgc ? "Pick another video" : "Change video"}</button>
                    </div>
                  </div>
                ) : isUgc ? (
                  <>
                    <CreatorVideos onPick={linkVideo} busy={busy === "vid"} />
                    <div className="ncr-or">or use the creator&apos;s file directly</div>
                    <label className="ncr-drop ncr-drop--sm">
                      <span><Upload size={18} /> {busy === "vid" ? "Uploading…" : "Upload the creator's video (up to 20 MB)"}</span>
                      <input type="file" accept="video/*" hidden onChange={(e) => upVideo(e.target.files && e.target.files[0])} />
                    </label>
                    <div className="ncr-link" style={{ marginTop: 10 }}>
                      <input className="br-input" value={vlink} onChange={(e) => setVlink(e.target.value)} placeholder="Or paste the creator's public video link (Drive 'Anyone with the link', Dropbox…)" />
                      <button type="button" className="br-btn br-btn--soft" disabled={busy === "vid" || !vlink.trim()} onClick={() => linkVideo(vlink)}>Use link</button>
                    </div>
                  </>
                ) : (
                  <>
                    <label className="ncr-drop">
                      <span><Upload size={18} /> {busy === "vid" ? "Uploading…" : "Upload a video (up to 20 MB)"}</span>
                      <input type="file" accept="video/*" hidden onChange={(e) => upVideo(e.target.files && e.target.files[0])} />
                    </label>
                    <div className="ncr-or">or</div>
                    <div className="ncr-link">
                      <input className="br-input" value={vlink} onChange={(e) => setVlink(e.target.value)} placeholder="Paste a public video link (Google Drive 'Anyone with the link', Dropbox…)" />
                      <button type="button" className="br-btn br-btn--soft" disabled={busy === "vid" || !vlink.trim()} onClick={() => linkVideo(vlink)}>Use link</button>
                    </div>
                    <button type="button" className="br-btn br-btn--ghost ncr-cre" onClick={() => setPick(!pick)}>🎬 Use a creator&apos;s video from your campaigns</button>
                    {pick && <CreatorVideos onPick={linkVideo} busy={busy === "vid"} />}
                  </>
                )}
              </>
            )}
            {c.format === "carousel" && (
              <div className="ncr-cards">
                {cards.map((x, i) => (
                  <div key={i} className="ncr-card">
                    <label className="ncr-drop ncr-drop--sm">
                      {x && x.preview ? <img src={x.preview} alt="" /> : <span><Upload size={16} /> {busy === `card${i}` ? "Uploading…" : `Image ${i + 1}`}</span>}
                      <input type="file" accept="image/*" hidden onChange={(e) => upImage(e.target.files && e.target.files[0], i)} />
                    </label>
                    <input className="br-input" placeholder="Headline" value={(x && x.headline) || ""} onChange={(e) => { const L = [...cards]; L[i] = { ...(L[i] || {}), headline: e.target.value }; setC({ cards: L }); }} />
                    <input className="br-input" placeholder="Link (optional — else the main link)" value={(x && x.link) || ""} onChange={(e) => { const L = [...cards]; L[i] = { ...(L[i] || {}), link: e.target.value }; setC({ cards: L }); }} />
                    {cards.length > 2 && <button type="button" className="br-btn br-btn--ghost br-btn--sm" onClick={() => setC({ cards: cards.filter((_, j) => j !== i) })}>Remove</button>}
                  </div>
                ))}
                {cards.length < 10 && <button type="button" className="br-btn br-btn--soft" onClick={() => setC({ cards: [...cards, {}] })}>+ Add card</button>}
              </div>
            )}
            {err && <p className="mta-err">{err}</p>}
          </div>
          <div className="br-card mta-sec">
            <h3>Text &amp; link</h3>
            <label className="mta-field">
              <span className="br-label">Primary text</span>
              <textarea className="br-input" rows={4} maxLength={2000} value={c.primary_text} placeholder="Tell people what your ad is about" onChange={(e) => setC({ primary_text: e.target.value })} />
            </label>
            <div className="mta-row">
              <label className="mta-field">
                <span className="br-label">Headline</span>
                <input className="br-input" maxLength={255} value={c.headline} onChange={(e) => setC({ headline: e.target.value })} placeholder="e.g. Flat 30% off this week" />
              </label>
              <label className="mta-field">
                <span className="br-label">Description (optional)</span>
                <input className="br-input" maxLength={255} value={c.description} onChange={(e) => setC({ description: e.target.value })} />
              </label>
            </div>
            <div className="mta-row">
              <label className="mta-field">
                <span className="br-label">Website link</span>
                <input className="br-input" value={c.link} onChange={(e) => setC({ link: e.target.value })} placeholder="https://yourbrand.com/offer" />
              </label>
              <label className="mta-field">
                <span className="br-label">Display link (optional)</span>
                <input className="br-input" value={c.display_link} onChange={(e) => setC({ display_link: e.target.value })} placeholder="yourbrand.com" />
              </label>
              <label className="mta-field">
                <span className="br-label">Button</span>
                <select className="br-input" value={c.cta} onChange={(e) => setC({ cta: e.target.value })}>
                  {CTA_LIST.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </label>
            </div>
          </div>
        </div>
        <aside className="br-card ncr-prev">
          <p className="br-label">Preview</p>
          <div className="ncr-post">
            <div className="ncr-ph"><span className="ncr-av"><Facebook size={12} /></span><b>{pageName}</b><small>Sponsored</small></div>
            {c.primary_text && <p className="ncr-txt">{c.primary_text}</p>}
            <div className="ncr-media">
              {c.format === "video" ? (c.thumbnail ? <img src={c.thumbnail} alt="" /> : <span>Video</span>) : c.format === "carousel" ? ((cards[0] && cards[0].preview) ? <img src={cards[0].preview} alt="" /> : <span>Carousel</span>) : c.image_preview ? <img src={c.image_preview} alt="" /> : <span>Image</span>}
            </div>
            <div className="ncr-foot">
              <span><small>{(c.display_link || (c.link || "").replace(/^https?:\/\//, "").split("/")[0] || "yourbrand.com").toUpperCase()}</small><b>{c.headline || "Your headline"}</b></span>
              <em>{(CTA_LIST.find((x) => x[0] === c.cta) || [0, "Learn more"])[1]}</em>
            </div>
          </div>
          <p className="mta-hint">How it looks can differ a little on each placement.</p>
        </aside>
      </div>
      <div className="mta-nav">
        <Link href="/brands/ads/new/placements" className="br-btn br-btn--ghost">← Back</Link>
        <Link href="/brands/ads/new/review" className={`br-btn br-btn--primary ${ok ? "" : "is-disabled"}`} onClick={(e) => { if (!ok) { e.preventDefault(); say(okMedia ? "Add your website link (https://…)." : isUgc ? "Pick a creator's video first." : "Add your image / video first."); } }}>Next: Review →</Link>
      </div>
      <style>{`
        .ncr { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 20px; align-items: start; }
        .ncr-drop { display: grid; place-items: center; min-height: 170px; border: 1.5px dashed var(--br-border-2); border-radius: 14px; background: #fafafe; cursor: pointer; overflow: hidden; color: var(--br-muted); font-size: 13px; text-align: center; padding: 10px; }
        .ncr-drop span { display: inline-flex; align-items: center; gap: 8px; }
        .ncr-drop img { max-width: 100%; max-height: 260px; border-radius: 10px; }
        .ncr-drop--sm { min-height: 120px; }
        .ncr-or { margin: 12px 0; text-align: center; font-size: 12px; color: var(--br-faint); }
        .ncr-link { display: flex; gap: 8px; }
        .ncr-link .br-input { flex: 1; }
        .ncr-cre { margin-top: 12px; }
        .ncr-ugc { margin: 4px 0 0; padding: 10px 12px; border-radius: 12px; background: #f5f3ff; color: var(--br-ink); font-size: 13px; font-weight: 600; }
        .ncr-vid { display: flex; gap: 14px; align-items: center; }
        .ncr-vid img, .ncr-proc { width: 140px; height: 140px; object-fit: cover; border-radius: 12px; background: #f1f1f6; display: grid; place-items: center; font-size: 12px; color: var(--br-muted); text-align: center; }
        .ncr-vid div { display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
        .ncr-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
        .ncr-card { display: flex; flex-direction: column; gap: 8px; padding: 12px; border: 1px solid var(--br-border); border-radius: 14px; }
        .ncr-prev { position: sticky; top: 90px; padding: 20px; }
        .ncr-post { margin: 10px 0; border: 1px solid var(--br-border); border-radius: 12px; overflow: hidden; background: #fff; }
        .ncr-ph { display: flex; align-items: center; gap: 8px; padding: 10px 12px; font-size: 13px; }
        .ncr-ph small { margin-left: auto; color: var(--br-faint); font-size: 11px; }
        .ncr-av { width: 26px; height: 26px; border-radius: 50%; background: var(--br-blue-bg); color: var(--br-fb); display: grid; place-items: center; }
        .ncr-txt { margin: 0; padding: 0 12px 10px; font-size: 13px; line-height: 1.5; white-space: pre-wrap; color: var(--br-text); }
        .ncr-media { aspect-ratio: 1; background: #f1f1f6; display: grid; place-items: center; color: var(--br-faint); font-size: 12px; }
        .ncr-media img { width: 100%; height: 100%; object-fit: cover; }
        .ncr-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; background: #f6f7f9; }
        .ncr-foot span { display: flex; flex-direction: column; min-width: 0; }
        .ncr-foot small { font-size: 10.5px; color: var(--br-faint); }
        .ncr-foot b { font-size: 13px; color: var(--br-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .ncr-foot em { font-style: normal; font-size: 12px; font-weight: 700; padding: 7px 12px; border-radius: 8px; background: #e4e6eb; white-space: nowrap; }
        .is-disabled { opacity: .55; }
        @media (max-width: 980px) { .ncr { grid-template-columns: 1fr; } .ncr-prev { position: static; } }
      `}</style>
    </>
  );
}

/** Brand ke campaigns ke creators ke videos (Drive links) — ek chuno */
function CreatorVideos({ onPick, busy }) {
  const camps = useBrandCampaigns();
  const [cid, setCid] = useState("");
  const [rows, setRows] = useState({ list: [], loading: false });
  useEffect(() => {
    if (!cid) return;
    setRows({ list: [], loading: true });
    loadBrandCampaign(cid).then((r) => {
      const L = ((r.data && r.data.creators) || []).filter((x) => x.video && x.video.url && !/instagram\.com/i.test(x.video.url)).map((x) => ({ name: x.name || x.handle || "Creator", handle: x.handle || x.ig_username || "", url: x.video.url, status: (x.status && x.status.label) || "" }));
      setRows({ list: L, loading: false });
    });
  }, [cid]);
  const campName = ((camps.list || []).find((x) => (x.id || x.campaign_id) === cid) || {});
  return (
    <div className="cv">
      <select className="br-input" value={cid} onChange={(e) => setCid(e.target.value)}>
        <option value="">Pick a campaign…</option>
        {(camps.list || []).map((x) => <option key={x.id || x.campaign_id} value={x.id || x.campaign_id}>{x.name || x.title}</option>)}
      </select>
      {rows.loading && <BrLoading rows={1} />}
      {cid && !rows.loading && !rows.list.length && <p className="mta-hint">No creator videos in this campaign yet.</p>}
      {rows.list.map((x, i) => (
        <div key={i} className="cv-row">
          <span><b>{x.name}</b><small>{x.handle ? `@${String(x.handle).replace(/^@/, "")} · ` : ""}{x.status}</small></span>
          <a href={x.url} target="_blank" rel="noopener noreferrer" className="br-btn br-btn--ghost br-btn--sm">Watch</a>
          <button type="button" className="br-btn br-btn--primary br-btn--sm" disabled={busy} onClick={() => onPick(x.url, { name: x.name, handle: x.handle, campaign: campName.name || campName.title || "" })}>Use this video</button>
        </div>
      ))}
      <p className="mta-hint">The creator&apos;s Drive file must be shared as &quot;Anyone with the link&quot; for Meta to read it.</p>
      <style>{`
        .cv { margin-top: 12px; display: flex; flex-direction: column; gap: 8px; }
        .cv-row { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border: 1px solid var(--br-border); border-radius: 12px; }
        .cv-row span { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .cv-row small { font-size: 12px; color: var(--br-muted); }
      `}</style>
    </div>
  );
}
