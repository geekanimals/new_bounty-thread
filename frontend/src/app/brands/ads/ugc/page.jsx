"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdsFrame from "@/components/brands/AdsFrame";
import { BrLoading, BrEmpty } from "@/components/brands/BrandStates";
import { adsCall, driveDirect, saveDraft, EMPTY_DRAFT } from "@/services/brand/ads";
import { useBrandCampaigns, loadBrandCampaign } from "@/services/brand";
import { Film } from "@/components/ui/Icons";

/** /brands/ads/ugc — UGC Ads: every creator video from the brand's campaigns → "Create UGC ad" */
export default function UgcVideos() {
  return <AdsFrame title="Creator videos">{(me) => <Videos me={me} />}</AdsFrame>;
}

function Videos({ me }) {
  const camps = useBrandCampaigns();
  const [rows, setRows] = useState({ list: [], loading: true });
  const [cid, setCid] = useState("all");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState({});
  const router = useRouter();
  const campList = camps.list || [];
  const campKey = campList.map((x) => x.id || x.campaign_id).join(",");
  useEffect(() => {
    if (camps.loading) return;
    let stop = false;
    (async () => {
      setRows({ list: [], loading: true });
      const out = [];
      for (const c of campList) {
        const id = c.id || c.campaign_id;
        const r = await loadBrandCampaign(id);
        ((r.data && r.data.creators) || []).forEach((x, i) => {
          const url = x.video && x.video.url;
          if (!url || /instagram\.com/i.test(url)) return;
          out.push({ key: `${id}:${i}`, campaign_id: id, campaign: c.name || c.title || "Campaign", name: x.name || x.handle || "Creator", handle: x.handle || x.ig_username || "", url, status: (x.status && x.status.label) || "", at: (x.video && x.video.submitted_at) || "" });
        });
      }
      if (!stop) setRows({ list: out.sort((a, b) => String(b.at).localeCompare(String(a.at))), loading: false });
    })();
    return () => (stop = true);
  }, [camps.loading, campKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const make = async (v) => {
    setBusy(v.key);
    setErr((e) => ({ ...e, [v.key]: "" }));
    const r = await adsCall({ action: "upload", kind: "video", url: driveDirect(v.url), name: `UGC — ${v.name}`.slice(0, 100) });
    setBusy("");
    if (r.error) return setErr((e) => ({ ...e, [v.key]: r.error.message }));
    // a fresh UGC draft with this video — the normal create steps take it from here
    saveDraft({
      ...EMPTY_DRAFT,
      ad_type: "ugc",
      ugc: { name: v.name, handle: v.handle, campaign: v.campaign },
      name: `UGC — ${v.name} — ${v.campaign}`.slice(0, 200),
      creative: { ...EMPTY_DRAFT.creative, format: "video", video_id: r.data.video_id, video_ready: false, thumbnail: "" },
    });
    router.push("/brands/ads/new?type=ugc");
  };

  const shown = cid === "all" ? rows.list : rows.list.filter((x) => x.campaign_id === cid);
  return (
    <>
      <div className="br-card mta-sec">
        <h3>Creator videos</h3>
        <p className="mta-hint">
          Every video your creators made for your campaigns. Pick one and tap <b>Create UGC ad</b> — it runs from {(me.setup && me.setup.page_name) || "your Page"} as your ad, with your budget and audience.
          Results show in <Link href="/brands/ads/ugc/ads">My UGC ads</Link>.
        </p>
        {campList.length > 1 && (
          <select className="br-input ugv-sel" value={cid} onChange={(e) => setCid(e.target.value)}>
            <option value="all">All campaigns</option>
            {campList.map((x) => <option key={x.id || x.campaign_id} value={x.id || x.campaign_id}>{x.name || x.title}</option>)}
          </select>
        )}
      </div>
      {rows.loading || camps.loading ? (
        <BrLoading rows={4} />
      ) : !shown.length ? (
        <BrEmpty title="No creator videos yet" text="When your creators send their videos for a campaign, they show here and you can turn any of them into an ad." />
      ) : (
        <div className="ugv-grid">
          {shown.map((v) => (
            <div key={v.key} className="br-card ugv-card">
              <div className="ugv-ic"><Film size={18} /></div>
              <div className="ugv-who">
                <b>{v.name}</b>
                <small>{[v.handle && `@${String(v.handle).replace(/^@/, "")}`, v.campaign].filter(Boolean).join(" · ")}</small>
                {v.status && <span className="mta-pill">{v.status}</span>}
              </div>
              <div className="ugv-act">
                <a href={v.url} target="_blank" rel="noopener noreferrer" className="br-btn br-btn--ghost br-btn--sm">Watch</a>
                {me.can_write && (
                  <button type="button" className="br-btn br-btn--primary br-btn--sm" disabled={!!busy} onClick={() => make(v)}>
                    {busy === v.key ? "Sending to Meta…" : "Create UGC ad"}
                  </button>
                )}
              </div>
              {err[v.key] && (
                <p className="mta-err">
                  {err[v.key]} {/drive|google|link|read/i.test(err[v.key]) ? "— ask the creator to share the Drive file as “Anyone with the link”, or download it and upload it in Create ad." : ""}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
      <style>{`
        .ugv-sel { max-width: 320px; }
        .ugv-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }
        .ugv-card { display: flex; flex-direction: column; gap: 14px; padding: 20px; }
        .ugv-ic { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; background: #f1effd; color: var(--br-primary); }
        .ugv-who { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; min-width: 0; }
        .ugv-who b { font-size: 14.5px; color: var(--br-ink); }
        .ugv-who small { font-size: 12.5px; color: var(--br-muted); }
        .ugv-act { display: flex; gap: 8px; margin-top: auto; }
        .ugv-card .mta-err { margin: 0; }
      `}</style>
    </>
  );
}
