"use client";

import { useCallback, useEffect, useState } from "react";
import { rpc } from "@/lib/supabase";
import { uploadMedia } from "@/lib/media";
import { DOOR } from "@/services/creator/core";

/**
 * Insights screenshots for each reel / story the creator posted (post link page + /insights page).
 * Image → Cloudflare R2 (media-upload "insights") → api.creator_insights_add saves it on that post →
 * the AI reads the numbers into the campaign report, and the WhatsApp insights reminders stop.
 * reload: bump it (e.g. after a new post link) to show the new post's box.
 */
const errText = (e) => (e && (e.message || e.msg)) || String(e || "Something went wrong");
const short = (u) => String(u || "").replace(/^https?:\/\/(www\.)?/, "").replace(/\?.*$/, "").slice(0, 60);

export default function InsightsUpload({ participationId, reload = 0, title = "Share your insights", always = false }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    if (!participationId) return;
    const r = await rpc(DOOR, "api.creator_insights", { p_participation: participationId });
    if (r.error) return setErr(errText(r.error));
    setErr("");
    setD(r.data);
  }, [participationId]);
  useEffect(() => {
    load();
  }, [load, reload]);

  const send = async (kind, postId, files) => {
    const list = Array.from(files || []).filter((f) => /^image\//.test(f.type || ""));
    if (!list.length) return setMsg("Pick a screenshot (image).");
    setBusy(postId || kind);
    setMsg("");
    try {
      for (const f of list.slice(0, 6)) {
        const up = await uploadMedia(DOOR, "insights", f, { scope: participationId, jpeg: true });
        if (!up || !up.url) throw new Error("The screenshot did not upload — try again");
        const r = await rpc(DOOR, "api.creator_insights_add", { p_participation: participationId, p_post: postId || null, p_kind: kind, p_url: up.url });
        if (r.error) throw new Error(errText(r.error));
      }
      setMsg("Thank you! Your insights are saved — the numbers are added to the report by themselves.");
      await load();
    } catch (e) {
      setMsg(errText(e));
    }
    setBusy("");
  };

  if (err) return <p className="isu-err">{err}</p>;
  if (!d) return null;
  const posts = d.posts || [];
  if (!posts.length && !always) return null; // insights come after a post link is added (always = upload page: show reel + story boxes anyway)
  const reels = posts.filter((p) => p.media_type !== "story");
  const stories = posts.filter((p) => p.media_type === "story");

  const box = (kind, post, label) => {
    const shots = [...new Set((post && post.shots) || [])]; // AI read wahi screenshot_url apni row mein bhi rakhta hai — ek hi baar dikhao
    const key = (post && post.post_id) || kind;
    return (
      <div className="isu-box" key={key}>
        <div className="isu-top">
          <b>{label}</b>
          {shots.length > 0 ? <span className="isu-ok">✓ Insights submitted</span> : <span className="isu-wait">Insights pending</span>}
        </div>
        {post && post.permalink && (
          <a className="isu-link" href={post.permalink} target="_blank" rel="noreferrer">
            {short(post.permalink)}
          </a>
        )}
        {shots.length > 0 && (
          <div className="isu-shots">
            {shots.map((u) => (
              <a key={u} href={u} target="_blank" rel="noreferrer">
                <img src={u} alt="Your insights screenshot" />
              </a>
            ))}
          </div>
        )}
        <label className={`isu-up ${busy === key ? "is-busy" : ""}`}>
          <input type="file" accept="image/*" multiple disabled={!!busy} onChange={(e) => send(kind, post && post.post_id, e.target.files)} />
          {busy === key ? "Uploading…" : shots.length ? "+ Add another screenshot" : `📸 Upload ${kind} insights screenshot`}
        </label>
      </div>
    );
  };

  return (
    <section className="isu">
      <h3>📊 {title}</h3>
      <p className="isu-sub">On Instagram open your post → View insights, take a screenshot and upload it here. Wait a day after posting so the numbers settle.</p>
      {reels.length > 0 && (
        <>
          <p className="isu-h">Reel insights</p>
          {reels.map((p, i) => box("reel", p, reels.length > 1 ? `Reel ${i + 1}` : "Your reel"))}
        </>
      )}
      {stories.length > 0 && (
        <>
          <p className="isu-h">Story insights</p>
          {stories.map((p, i) => box("story", p, stories.length > 1 ? `Story ${i + 1}` : "Your story"))}
        </>
      )}
      {!posts.length && always && (
        <>
          <p className="isu-h">Reel insights</p>
          {box("reel", null, "Your reel")}
          <p className="isu-h">Story insights</p>
          {box("story", null, "Your story")}
        </>
      )}
      {msg && <p className={/Thank you/.test(msg) ? "isu-done" : "isu-err"}>{msg}</p>}
      <style>{`
        .isu { margin-top: 22px; padding-top: 18px; border-top: 1px solid #ececf2; text-align: left; }
        .isu h3 { font-size: 17px; margin: 0 0 4px; }
        .isu-sub { color: #6b6b7b; font-size: 13px; line-height: 1.5; margin: 0 0 8px; }
        .isu-h { font-size: 13px; font-weight: 700; margin: 14px 0 8px; color: #3a3a48; }
        .isu-box { border: 1px solid #ececf2; border-radius: 14px; padding: 14px; margin-bottom: 10px; background: #fff; }
        .isu-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .isu-ok { font-size: 12px; font-weight: 600; color: #128a4c; background: #e8f7ee; padding: 3px 10px; border-radius: 99px; }
        .isu-wait { font-size: 12px; font-weight: 600; color: #9a6a00; background: #fff6e0; padding: 3px 10px; border-radius: 99px; }
        .isu-link { display: block; font-size: 12px; color: #6b6b7b; margin-top: 4px; word-break: break-all; }
        .isu-shots { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
        .isu-shots img { width: 72px; height: 128px; object-fit: cover; border-radius: 8px; border: 1px solid #ececf2; }
        .isu-up { display: flex; align-items: center; justify-content: center; margin-top: 12px; min-height: 48px; border: 1.5px dashed #c9bffd;
                  border-radius: 12px; color: #6b4ef6; font-weight: 600; font-size: 14px; cursor: pointer; text-align: center; padding: 8px; }
        .isu-up input { display: none; }
        .isu-up.is-busy { opacity: .6; cursor: wait; }
        .isu-err { color: #c62828; font-size: 14px; margin-top: 10px; }
        .isu-done { color: #128a4c; font-size: 14px; margin-top: 10px; font-weight: 600; }
      `}</style>
    </section>
  );
}
