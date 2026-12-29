"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { SUPABASE_URL, SUPABASE_KEY } from "@/lib/supabase";
import { compressImage } from "@/lib/media";

/**
 * /i/[token] — a creator who is not on Bounty (bulk-sheet invite) sends their insights screenshots, no sign-in.
 * The invite token is the key: images → Cloudflare R2 (media-upload "insights" + x-invite-token), each saved with
 * api.invite_insights_add; the AI reads the numbers into the campaign report and the WhatsApp reminders stop.
 */
// everything goes through media-upload, which checks the invite token (no direct database access without sign-in)
const fnUrl = `${SUPABASE_URL}/functions/v1/media-upload`;
const call = async (token, body) => {
  const res = await fetch(fnUrl, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "content-type": "application/json", "x-invite-token": String(token) },
    body: JSON.stringify(body),
  });
  const d = await res.json().catch(() => null);
  if (!res.ok) throw new Error((d && (d.error || d.message)) || "Something went wrong — try again");
  return d;
};

export default function InviteInsights() {
  const { token } = useParams();
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    try {
      setD(await call(token, { action: "insights_info" }));
      setErr("");
    } catch (e) {
      setErr(e.message);
    }
  }, [token]);
  useEffect(() => {
    load();
  }, [load]);

  const send = async (kind, link, files) => {
    const list = Array.from(files || []).filter((f) => /^image\//.test(f.type || ""));
    if (!list.length) return setMsg("Pick a screenshot (image).");
    setBusy(link || kind);
    setMsg("");
    try {
      for (const f0 of list.slice(0, 6)) {
        const f = await compressImage(f0, { maxSide: 1600, jpeg: true });
        const res = await fetch(`${fnUrl}?area=insights&name=insights.jpg`, {
          method: "POST",
          headers: { apikey: SUPABASE_KEY, "x-invite-token": String(token), "content-type": f.type || "image/jpeg" },
          body: f,
        });
        const up = await res.json().catch(() => ({}));
        if (!res.ok || !up.url) throw new Error(up.error || "The screenshot did not upload — try again");
        await call(token, { action: "insights_add", kind, link: link || null, url: up.url });
      }
      setMsg("Thank you! Your insights are saved.");
      await load();
    } catch (e) {
      setMsg(e.message);
    }
    setBusy("");
  };

  const links = (d && d.links) || [];
  const shots = (d && d.shots) || [];
  const need = (d && d.need) || "reel";
  const reels = links.filter((l) => l.kind === "reel");
  const stories = links.filter((l) => l.kind === "story");
  const row = (kind, l, label) => {
    const mine = shots.filter((s) => s.kind === kind && (!l || !s.link || s.link === l.link));
    const key = (l && l.link) || kind;
    return (
      <div className="isr-box" key={key}>
        <div className="isr-top">
          <b>{label}</b>
          {mine.length > 0 && <span className="isr-ok">✓ Submitted</span>}
        </div>
        {l && <span className="isr-link">{l.link.replace(/^https?:\/\/(www\.)?/, "").replace(/\?.*$/, "").slice(0, 60)}</span>}
        {mine.length > 0 && (
          <div className="isr-shots">
            {mine.map((s) => (
              <img key={s.url} src={s.url} alt="Your insights screenshot" />
            ))}
          </div>
        )}
        <label className={`isr-up ${busy === key ? "is-busy" : ""}`}>
          <input type="file" accept="image/*" multiple disabled={!!busy} onChange={(e) => send(kind, l && l.link, e.target.files)} />
          {busy === key ? "Uploading…" : mine.length ? "+ Add another screenshot" : `📸 Upload ${kind} insights screenshot`}
        </label>
      </div>
    );
  };

  return (
    <main className="isr">
      <title>Share your insights — Bounty</title>
      <p className="isr-brand">Bounty · Geek Creative Agency</p>
      <h1>{d && d.name ? `Hi ${d.name}, share your insights` : "Share your insights"}</h1>
      {d && <p className="isr-sub">{d.campaign} — please upload the insights screenshots of your {need}. Open the post on Instagram → View insights, then take a screenshot.</p>}
      {err && <p className="isr-err">{err}</p>}
      {!d && !err && <p className="isr-sub">Loading…</p>}
      {d && (
        <>
          {/reel/.test(need) && (
            <section>
              <h2>Reel insights</h2>
              {reels.length ? reels.map((l, i) => row("reel", l, reels.length > 1 ? `Reel ${i + 1}` : "Your reel")) : row("reel", null, "Your reel")}
            </section>
          )}
          {/story/.test(need) && (
            <section>
              <h2>Story insights</h2>
              {stories.length ? stories.map((l, i) => row("story", l, stories.length > 1 ? `Story ${i + 1}` : "Your story")) : row("story", null, "Your story")}
            </section>
          )}
          {msg && <p className={/Thank you/.test(msg) ? "isr-done" : "isr-err"}>{msg}</p>}
          <p className="isr-hint">You can also send the screenshots to us on WhatsApp.</p>
        </>
      )}
      <style>{`
        body { background: #f6f5fb; }
        .isr { max-width: 640px; margin: 0 auto; padding: 28px 16px 48px; font-family: inherit; }
        .isr-brand { font-size: 12px; font-weight: 700; color: #6b4ef6; letter-spacing: .04em; text-transform: uppercase; }
        .isr h1 { font-size: 24px; margin: 8px 0 6px; }
        .isr h2 { font-size: 16px; margin: 22px 0 10px; }
        .isr-sub, .isr-hint { color: #6b6b7b; font-size: 14px; line-height: 1.5; }
        .isr-hint { margin-top: 20px; }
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
    </main>
  );
}
