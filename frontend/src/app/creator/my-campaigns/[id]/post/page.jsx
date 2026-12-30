"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BountyShell from "@/components/creator/BountyShell";
import TrackerFrame, { useTracker, TrackerWait, StepMismatch } from "@/components/creator/TrackerSteps";
import PostStats from "@/components/creator/PostStats";
import InsightsUpload from "@/components/creator/InsightsUpload";
import { postProgress, recordPost, recordStoryShot } from "@/services/creator";
import { Instagram } from "@/components/ui/Icons";

/**
 * /creator/my-campaigns/[id]/post — purane "Approved — let's post!" + openPostModal jaisa:
 * kya post kiya (Reel / Story / Feed post) + Instagram link + caption → api.record_campaign_post
 * (caption ka hashtag/mention check server par). Har deliverable post hone tak yahi step.
 */
export default function PostStep() {
  const t = useTracker();
  const router = useRouter();
  const [link, setLink] = useState("");
  const [caption, setCaption] = useState("");
  const [kind, setKind] = useState("");
  const [err, setErr] = useState("");
  const [warn, setWarn] = useState("");
  const [busy, setBusy] = useState(false);
  const [shot, setShot] = useState(null); // story ka screenshot (File)
  const shotUrl = useMemo(() => (shot ? URL.createObjectURL(shot) : ""), [shot]);
  useEffect(() => () => shotUrl && URL.revokeObjectURL(shotUrl), [shotUrl]);

  if (!t.m)
    return (
      <BountyShell>
        <TrackerWait t={t} />
      </BountyShell>
    );
  const { c, m } = t;
  const onStep = t.step === "post";
  const pp = postProgress(m);
  const first = (pp.left[0] || "Reel").toLowerCase();
  const mt = kind || (first === "post" ? "post" : first);

  const submit = async () => {
    setErr("");
    setWarn("");
    // Story: proof = screenshot (link nahi chahiye)
    if (mt === "story") {
      if (!shot) return setErr("Upload a screenshot of your story — that's the proof for the brand.");
      setBusy(true);
      const r = await recordStoryShot(m.participation_id, c.id || m.campaign_id, shot, caption.trim());
      setBusy(false);
      if (r.error) return setErr(r.error.message || String(r.error));
      setShot(null);
      setCaption("");
      setKind("");
      // link / story aa gaya → sab baaki kaam (insights, reviews) ek page par
      router.push(`/creator/insights/${m.campaign_id || c.id}`);
      return;
    }
    const permalink = link.trim();
    if (!/^https?:\/\/(www\.|m\.)?instagram\.com\/(reel|reels|p|tv|stories)\//i.test(permalink))
      return setErr("Paste the Instagram link of the post (instagram.com/reel/… , /p/… or /stories/…).");
    setBusy(true);
    const r = await recordPost(m.participation_id, { media_type: mt, permalink, caption: caption.trim() });
    setBusy(false);
    if (r.error) return setErr(r.error.message || String(r.error));
    if (r.data && r.data.caption_check === "issues")
      setWarn("Recorded — but your caption looks like it's missing a required hashtag or mention from the brief. Check your alerts and update it.");
    setLink("");
    setCaption("");
    setKind("");
    // caption mein kuch kami ho to pehle wo dikhe (yahin), warna sab baaki kaam (insights, reviews) ek page par
    if (r.data && r.data.caption_check === "issues") return t.reload();
    router.push(`/creator/insights/${m.campaign_id || c.id}`);
  };

  const body = () => {
    if (!onStep) return <StepMismatch t={t} />;
    return (
      <>
        <span className="ts-ic ts-ic--green">✓</span>
        <h2>{m.stage === "published" ? `Next: post your ${pp.left.join(" + ")}` : "Approved — post it on Instagram!"}</h2>
        <p>
          {m.stage === "published"
            ? "Your first post is live ✓. The campaign completes when every post is up — post the rest, then add its link here."
            : "Post with the collab tag and #ad, then paste the link here. We check the caption against the brief and start tracking its performance."}
        </p>
        {pp.items.length > 0 && (
          <div className="po-pp">
            {pp.items.map((x) => (
              <span key={x.key} className={x.done >= x.need ? "is-ok" : ""}>
                {x.done >= x.need ? "✓ " : ""}
                {x.label} <b>{x.done}/{x.need}</b>
              </span>
            ))}
          </div>
        )}
        <label className="bx-label" htmlFor="po-kind">
          What did you post?
        </label>
        <select id="po-kind" className="bx-input" value={mt} onChange={(e) => setKind(e.target.value)}>
          <option value="reel">Reel</option>
          <option value="story">Story</option>
          <option value="post">Feed post</option>
        </select>
        {mt === "story" ? (
          <>
            <label className="bx-label" htmlFor="po-shot">
              📸 Screenshot of your story
            </label>
            <label className="po-shot" htmlFor="po-shot">
              {shot ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={shotUrl} alt="Your story screenshot" />
                  <span>{shot.name} · tap to change</span>
                </>
              ) : (
                <span>Tap to choose the screenshot — take it while your story is live (it shows the brand tag)</span>
              )}
            </label>
            <input id="po-shot" type="file" accept="image/*" hidden onChange={(e) => setShot((e.target.files && e.target.files[0]) || null)} />
          </>
        ) : (
          <>
            <label className="bx-label" htmlFor="po-link">
              <Instagram size={12} /> Your post link
            </label>
            <input id="po-link" className="bx-input" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.instagram.com/reel/…" />
          </>
        )}
        <label className="bx-label" htmlFor="po-cap">
          {mt === "story" ? "Text / tags on your story (optional)" : "Caption you used"}
        </label>
        <textarea id="po-cap" className="bx-input" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Paste your caption incl. #hashtags and @mentions" />
        {err && <p className="ts-err">{err}</p>}
        {warn && <p className="ts-note">{warn}</p>}
        <div className="po-btns">
          <button type="button" className="bx-btn bx-btn--dark ts-mt" disabled={busy} onClick={submit}>
            {busy ? (mt === "story" ? "Uploading…" : "Recording…") : mt === "story" ? "Upload story screenshot →" : "Submit link →"}
          </button>
          <Link href={`/creator/instagram?p=${m.participation_id}`} className="bx-btn bx-btn--ghost ts-mt">
            📲 Post from Bounty
          </Link>
        </div>
        <PostStats m={m} />
      </>
    );
  };

  return (
    <BountyShell>
      <title>{`Post link — ${c.title} — Bounty`}</title>
      <TrackerFrame t={t} step={onStep ? "post" : undefined}>
        {body()}
        {/* 📊 after a reel / story link is added: its insights screenshot right here */}
        {(m.posts || []).length > 0 && <InsightsUpload participationId={m.participation_id} reload={(m.posts || []).length} />}
      </TrackerFrame>
      <style>{`
        .po-pp { display: flex; gap: 6px; flex-wrap: wrap; margin: 0 0 12px; }
        .po-pp span { padding: 4px 10px; border-radius: 999px; background: #fffaf0; border: 1px solid var(--bx-line); font-size: 12px; }
        .po-pp span.is-ok { background: var(--bx-ok-bg); border-color: transparent; color: var(--bx-ok); }
        .po-btns { display: flex; gap: 10px; flex-wrap: wrap; }
        .po-shot { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; min-height: 120px; padding: 14px; border: 1.5px dashed var(--bx-line); border-radius: 14px; background: #fffdf6; cursor: pointer; text-align: center; font-size: 13px; color: #6b6553; }
        .po-shot img { max-height: 260px; max-width: 100%; border-radius: 10px; object-fit: contain; }
      `}</style>
    </BountyShell>
  );
}
