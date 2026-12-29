"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import BountyShell from "@/components/creator/BountyShell";
import { rpc } from "@/lib/supabase";
import { uploadMedia } from "@/lib/media";
import { DOOR } from "@/services/creator/core";

/**
 * /creator/my-campaigns/[id]/insights — the creator sends the insights screenshots of their reel / story.
 * Images → Cloudflare R2 (media-upload area "insights"); each one is saved on the post (api.creator_insights_add),
 * the AI reads the numbers into the campaign report by itself, and the WhatsApp insights reminders stop.
 */
const errText = (e) => (e && (e.message || e.msg)) || String(e || "Something went wrong");

export default function InsightsPage() {
  const { id } = useParams();
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const r = await rpc(DOOR, "api.creator_insights", { p_participation: id });
    if (r.error) return setErr(errText(r.error));
    setErr("");
    setD(r.data);
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  const send = async (kind, postId, files) => {
    const list = Array.from(files || []).filter((f) => /^image\//.test(f.type || ""));
    if (!list.length) return setMsg("Pick a screenshot (image).");
    setBusy(postId || kind);
    setMsg("");
    try {
      for (const f of list.slice(0, 6)) {
        const up = await uploadMedia(DOOR, "insights", f, { scope: id, jpeg: true });
        if (!up || !up.url) throw new Error("The screenshot did not upload — try again");
        const r = await rpc(DOOR, "api.creator_insights_add", { p_participation: id, p_post: postId || null, p_kind: kind, p_url: up.url });
        if (r.error) throw new Error(errText(r.error));
      }
      setMsg("Thank you! Your insights are saved — the numbers are added to the report by themselves.");
      await load();
    } catch (e) {
      setMsg(errText(e));
    }
    setBusy("");
  };

  const posts = (d && d.posts) || [];
  const reels = posts.filter((p) => p.media_type !== "story");
  const stories = posts.filter((p) => p.media_type === "story");
  const need = (d && d.need) || "reel";
  const wantStory = /story/.test(need) || stories.length > 0;
  const wantReel = /reel/.test(need) || reels.length > 0;

  const Box = ({ kind, post, label }) => {
    const shots = (post && post.shots) || [];
    const key = (post && post.post_id) || kind;
    return (
      <div className="isr-box">
        <div className="isr-top">
          <b>{label}</b>
          {shots.length > 0 && <span className="isr-ok">✓ Submitted</span>}
        </div>
        {post && post.permalink && (
          <a className="isr-link" href={post.permalink} target="_blank" rel="noreferrer">
            {post.permalink.replace(/^https?:\/\/(www\.)?/, "").replace(/\?.*$/, "").slice(0, 60)}
          </a>
        )}
        {shots.length > 0 && (
          <div className="isr-shots">
            {shots.map((u) => (
              <a key={u} href={u} target="_blank" rel="noreferrer">
                <img src={u} alt="Your insights screenshot" />
              </a>
            ))}
          </div>
        )}
        <label className={`isr-up ${busy === key ? "is-busy" : ""}`}>
          <input type="file" accept="image/*" multiple disabled={!!busy} onChange={(e) => send(kind, post && post.post_id, e.target.files)} />
          {busy === key ? "Uploading…" : shots.length ? "+ Add another screenshot" : `📸 Upload ${kind} insights screenshot`}
        </label>
      </div>
    );
  };

  return (
    <BountyShell>
      <title>Share your insights — Bounty</title>
      <div className="isr">
        <Link href={`/creator/my-campaigns/${id}`} className="isr-back">
          ← Back to campaign
        </Link>
        <h1>Share your insights</h1>
        {d && <p className="isr-sub">{d.campaign} — please upload the insights screenshots of your {need}. Open the post on Instagram → View insights, then take a screenshot.</p>}
        {err && <p className="isr-err">{err}</p>}
        {!d && !err && <p className="isr-sub">Loading…</p>}
        {d && (
          <>
            {wantReel && (
              <section>
                <h2>Reel insights</h2>
                {reels.length ? reels.map((p, i) => <Box key={p.post_id} kind="reel" post={p} label={reels.length > 1 ? `Reel ${i + 1}` : "Your reel"} />) : <Box kind="reel" post={null} label="Your reel" />}
              </section>
            )}
            {wantStory && (
              <section>
                <h2>Story insights</h2>
                {stories.length ? stories.map((p, i) => <Box key={p.post_id} kind="story" post={p} label={stories.length > 1 ? `Story ${i + 1}` : "Your story"} />) : <Box kind="story" post={null} label="Your story" />}
              </section>
            )}
            {msg && <p className={/Thank you/.test(msg) ? "isr-done" : "isr-err"}>{msg}</p>}
            <p className="isr-hint">You can also send the screenshots to us on WhatsApp.</p>
          </>
        )}
      </div>
      <style>{`
        .isr { max-width: 640px; margin: 0 auto; padding: 20px 16px 48px; }
        .isr h1 { font-size: 24px; margin: 10px 0 6px; }
        .isr h2 { font-size: 16px; margin: 22px 0 10px; }
        .isr-sub, .isr-hint { color: #6b6b7b; font-size: 14px; line-height: 1.5; }
        .isr-hint { margin-top: 20px; }
        .isr-back { font-size: 13px; color: #6b4ef6; text-decoration: none; }
        .isr-box { border: 1px solid #ececf2; border-radius: 14px; padding: 14px; margin-bottom: 12px; background: #fff; }
        .isr-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .isr-ok { font-size: 12px; font-weight: 600; color: #128a4c; background: #e8f7ee; padding: 3px 10px; border-radius: 99px; }
        .isr-link { display: block; font-size: 12px; color: #6b6b7b; margin-top: 4px; word-break: break-all; }
        .isr-shots { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
        .isr-shots img { width: 72px; height: 128px; object-fit: cover; border-radius: 8px; border: 1px solid #ececf2; }
        .isr-up { display: flex; align-items: center; justify-content: center; margin-top: 12px; min-height: 48px; border: 1.5px dashed #c9bffd;
                  border-radius: 12px; color: #6b4ef6; font-weight: 600; font-size: 14px; cursor: pointer; text-align: center; padding: 8px; }
        .isr-up input { display: none; }
        .isr-up.is-busy { opacity: .6; cursor: wait; }
        .isr-err { color: #c62828; font-size: 14px; margin-top: 12px; }
        .isr-done { color: #128a4c; font-size: 14px; margin-top: 12px; font-weight: 600; }
      `}</style>
    </BountyShell>
  );
}
