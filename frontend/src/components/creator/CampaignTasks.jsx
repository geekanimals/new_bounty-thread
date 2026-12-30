"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { uploadMedia } from "@/lib/media";
import { DOOR, api, recordPost, submitReviewLink, uploadReviewProof, startInstagramConnect } from "@/services/creator";

/**
 * Campaign ke saare baaki kaam ek jagah (/creator/insights/<campaign> — WhatsApp ka insights link bhi yahi):
 *  - Reel / Story / Post: link (jisne bhi daala) + insights → Instagram connected ho to apne aap (creator_token),
 *    warna screenshot (R2 "insights" → api.creator_insights_add). Post hi nahi hai to yahin link / story screenshot.
 *  - Google / District review: link (api.submit_review_link) YA screenshot (api.submit_review_proof) — ek kaafi.
 * data = api.creator_campaign_tasks (getCampaignTasks), reload() = dobara laao.
 */
const errText = (e) => (e && (e.message || e.msg)) || String(e || "Something went wrong");
const short = (u) => String(u || "").replace(/^https?:\/\/(www\.)?/, "").replace(/\?.*$/, "").replace(/\/$/, "").slice(0, 64);
// ci_deliverables_progress ke kinds: reel / story / feed (static post + carousel) — campaign jo maange wahi dikhe
const POST_KINDS = { reel: "Reel", story: "Story", feed: "Feed post" };
const kindOf = (mt) => (mt === "reel" ? "reel" : mt === "story" ? "story" : "feed");
const REVIEWS = { google_review: { icon: "⭐", label: "Google review", hint: "https://g.co/kgs/…" }, district_review: { icon: "🎟️", label: "District review", hint: "https://www.district.in/…" } };

/** har deliverable ke slots: need jitne (kam se kam), aur jitne post pehle se hain */
export function buildTasks(d) {
  if (!d) return { posts: [], reviews: [], done: 0, total: 0 };
  const items = (d.deliverables || []).filter((x) => POST_KINDS[x.kind]);
  const posts = [];
  items.forEach((it) => {
    const mine = (d.posts || []).filter((p) => kindOf(p.media_type) === it.kind);
    const n = Math.max(Number(it.need) || 0, mine.length);
    for (let i = 0; i < n; i++) {
      const p0 = mine[i] || null;
      const p = p0 && { ...p0, shots: [...new Set(p0.shots || [])] }; // ek screenshot ek hi baar
      const state = !p ? "missing" : p.auto ? "auto" : p.shots.length ? "shot" : "todo";
      // key slot ki (kind + number) — post ban jaane par bhi wahi card, uska message wahin dikhe
      posts.push({ key: `${it.kind}-${i}`, kind: it.kind, label: n > 1 ? `${POST_KINDS[it.kind]} ${i + 1}` : POST_KINDS[it.kind], post: p, state, first: i === 0 && !mine.length });
    }
  });
  const need = d.review_need || {};
  const reviews = Object.keys(REVIEWS)
    .filter((k) => Number(need[k]) > 0)
    .map((k) => {
      const proofs = (d.reviews || []).filter((r) => r.kind === k);
      return { kind: k, need: Number(need[k]), proofs, done: proofs.length >= Number(need[k]) };
    });
  const done = posts.filter((x) => x.state === "auto" || x.state === "shot").length + reviews.filter((r) => r.done).length;
  return { posts, reviews, done, total: posts.length + reviews.length };
}

export default function CampaignTasks({ d, reload }) {
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState({ key: "", text: "", ok: false });
  const [links, setLinks] = useState({});
  // "Upload screenshots instead" ek baar dabaya → Instagram wala card dobara nahi (ye component data aane ke baad hi banta hai — client par)
  const [noIg, setNoIg] = useState(() => {
    try {
      return typeof window !== "undefined" && window.localStorage.getItem("bx_ins_noig") === "1";
    } catch {
      return false;
    }
  });
  const t = useMemo(() => buildTasks(d), [d]);
  const pid = d.participation_id;
  const camp = d.campaign_id;

  const say = (key, text, ok = false) => setMsg({ key, text, ok });
  const run = useCallback(
    async (key, fn, okText) => {
      setBusy(key);
      say(key, "");
      try {
        await fn();
        say(key, okText, true);
        await reload();
      } catch (e) {
        say(key, errText(e));
      }
      setBusy("");
    },
    [reload]
  );

  /** insights screenshot(s) → R2 → creator_insights_add (post null = naya story post ban jata hai) */
  const sendShots = (key, kind, postId, files) =>
    run(
      key,
      async () => {
        const list = Array.from(files || []).filter((f) => /^image\//.test(f.type || ""));
        if (!list.length) throw new Error("Pick a screenshot (image).");
        for (const f of list.slice(0, 6)) {
          const up = await uploadMedia(DOOR, "insights", f, { scope: pid, jpeg: true });
          if (!up || !up.url) throw new Error("The screenshot did not upload — try again");
          const r = await api("creator_insights_add", { p_participation: pid, p_post: postId || null, p_kind: kind, p_url: up.url });
          if (r.error) throw new Error(errText(r.error));
        }
      },
      "Thank you! Your insights are saved."
    );

  const addPostLink = (key, kind) =>
    run(
      key,
      async () => {
        const permalink = String(links[key] || "").trim();
        if (!/^https?:\/\/(www\.|m\.)?instagram\.com\/(reel|reels|p|tv|stories)\//i.test(permalink))
          throw new Error("Paste the Instagram link of your post (instagram.com/reel/… or /p/…).");
        const r = await recordPost(pid, { media_type: kind === "feed" ? "post" : kind, permalink, caption: "" });
        if (r.error) throw new Error(errText(r.error));
        setLinks((s) => ({ ...s, [key]: "" }));
      },
      "Link added ✓ Now add its insights."
    );

  const addReviewLink = (kind) =>
    run(
      kind,
      async () => {
        const link = String(links[kind] || "").trim();
        if (!/^https?:\/\/\S+\.\S+/i.test(link)) throw new Error("Paste the full link of your review (starting with https://).");
        const r = await submitReviewLink(camp, kind, link);
        if (r.error) throw new Error(errText(r.error));
        setLinks((s) => ({ ...s, [kind]: "" }));
      },
      "Review link saved ✓"
    );

  const addReviewShot = (kind, files) =>
    run(
      kind,
      async () => {
        const f = files && files[0];
        if (!f) throw new Error("Pick a screenshot (image).");
        const r = await uploadReviewProof(camp, kind, f);
        if (r.error) throw new Error(errText(r.error));
      },
      "Review screenshot saved ✓"
    );

  const needInsights = t.posts.some((x) => x.state === "todo" || x.state === "missing");
  const showIg = !d.ig_connected && needInsights && !noIg;
  const allDone = t.total > 0 && t.done >= t.total;
  const pct = t.total ? Math.round((t.done / t.total) * 100) : 0;

  const note = (key) =>
    msg.key === key && msg.text ? <p className={msg.ok ? "ct-ok-msg" : "ct-err"}>{msg.text}</p> : null;

  const chip = (state) =>
    state === "auto" ? (
      <span className="ct-chip ct-chip--ok">✓ Fetched from Instagram</span>
    ) : state === "shot" ? (
      <span className="ct-chip ct-chip--ok">✓ Insights uploaded</span>
    ) : state === "missing" ? (
      <span className="ct-chip ct-chip--todo">To do · add your post</span>
    ) : (
      <span className="ct-chip ct-chip--todo">To do · upload insights</span>
    );

  const upBtn = (key, kind, postId, label) => (
    <label className={`ct-up ${busy === key ? "is-busy" : ""}`}>
      <input type="file" accept="image/*" multiple disabled={!!busy} onChange={(e) => sendShots(key, kind, postId, e.target.files)} />
      {busy === key ? "Uploading…" : label}
    </label>
  );

  return (
    <div className="ct">
      <div className="ct-progress">
        <div className="ct-progress__top">
          <b>{allDone ? "All done — thank you! 🎉" : `${t.done} of ${t.total} done`}</b>
          <span>{pct}%</span>
        </div>
        <div className="ct-bar">
          <i style={{ width: `${pct}%` }} />
        </div>
      </div>

      {showIg && (
        <div className="ct-ig">
          <div className="ct-ig__txt">
            <b>📲 Connect Instagram — skip the screenshots</b>
            <p>If you connect your Instagram, we fetch your post insights automatically. No screenshots needed.</p>
          </div>
          <div className="ct-ig__btns">
            <button type="button" className="bx-btn bx-btn--dark" onClick={() => startInstagramConnect({ after: "ins:" + camp })}>
              Connect Instagram
            </button>
            <button
              type="button"
              className="bx-btn bx-btn--ghost"
              onClick={() => {
                setNoIg(true);
                try {
                  window.localStorage.setItem("bx_ins_noig", "1");
                } catch {
                  /* ignore */
                }
              }}
            >
              Upload screenshots instead
            </button>
          </div>
        </div>
      )}

      {t.posts.length > 0 && (
        <section className="ct-sec">
          <h2>Your posts</h2>
          <p className="ct-sec__sub">On Instagram open the post → View insights → take a screenshot and upload it here. Wait a day after posting so the numbers settle.</p>
          {t.posts.map((x) => (
            <div key={x.key} className={`ct-card ${x.state === "auto" || x.state === "shot" ? "is-done" : ""}`}>
              <div className="ct-card__top">
                <b>{x.label}</b>
                {chip(x.state)}
              </div>
              {x.post && x.post.permalink ? (
                <a className="ct-link" href={x.post.permalink} target="_blank" rel="noreferrer">
                  🔗 {short(x.post.permalink)}
                </a>
              ) : x.post ? (
                <p className="ct-muted">Story added</p>
              ) : null}
              {x.post && (x.post.shots || []).length > 0 && (
                <div className="ct-shots">
                  {x.post.shots.map((u) => (
                    <a key={u} href={u} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={u} alt="Your insights screenshot" />
                    </a>
                  ))}
                </div>
              )}
              {x.state === "todo" && upBtn(x.key, x.kind === "feed" ? "reel" : x.kind, x.post.post_id, `📸 Upload ${x.kind === "feed" ? "post" : x.kind} insights screenshot`)}
              {x.state === "shot" && upBtn(x.key, x.kind === "feed" ? "reel" : x.kind, x.post.post_id, "+ Add another screenshot")}
              {x.state === "missing" &&
                (x.kind === "story" ? (
                  x.first ? (
                    upBtn(x.key, "story", null, "📸 Upload your story insights screenshot")
                  ) : (
                    <Link href={`/creator/my-campaigns/${pid}/post`} className="ct-up ct-up--link">
                      + Add this story
                    </Link>
                  )
                ) : (
                  <div className="ct-row">
                    <input
                      className="bx-input"
                      value={links[x.key] || ""}
                      onChange={(e) => setLinks((s) => ({ ...s, [x.key]: e.target.value }))}
                      placeholder={`Your ${x.kind === "feed" ? "post" : "reel"} link — https://www.instagram.com/…`}
                    />
                    <button type="button" className="bx-btn bx-btn--dark" disabled={!!busy} onClick={() => addPostLink(x.key, x.kind)}>
                      {busy === x.key ? "Adding…" : "Add link"}
                    </button>
                  </div>
                ))}
              {note(x.key)}
            </div>
          ))}
        </section>
      )}

      {t.reviews.length > 0 && (
        <section className="ct-sec">
          <h2>Your reviews</h2>
          <p className="ct-sec__sub">Post the review, then paste its link or upload a screenshot of it — either one is enough.</p>
          {t.reviews.map((r) => {
            const R = REVIEWS[r.kind];
            return (
              <div key={r.kind} className={`ct-card ${r.done ? "is-done" : ""}`}>
                <div className="ct-card__top">
                  <b>
                    {R.icon} {R.label}
                  </b>
                  {r.done ? <span className="ct-chip ct-chip--ok">✓ Done</span> : <span className="ct-chip ct-chip--todo">To do</span>}
                </div>
                {r.proofs.length > 0 && (
                  <div className="ct-proofs">
                    {r.proofs.map((p) =>
                      p.url ? (
                        <a key={p.proof_id} href={p.url} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.url} alt={`${R.label} screenshot`} />
                        </a>
                      ) : p.link ? (
                        <a key={p.proof_id} className="ct-link" href={p.link} target="_blank" rel="noreferrer">
                          🔗 {short(p.link)}
                        </a>
                      ) : null
                    )}
                  </div>
                )}
                {!r.done && (
                  <>
                    <div className="ct-row">
                      <input className="bx-input" value={links[r.kind] || ""} onChange={(e) => setLinks((s) => ({ ...s, [r.kind]: e.target.value }))} placeholder={`Review link — ${R.hint}`} />
                      <button type="button" className="bx-btn bx-btn--dark" disabled={!!busy} onClick={() => addReviewLink(r.kind)}>
                        {busy === r.kind ? "Saving…" : "Add link"}
                      </button>
                    </div>
                    <label className={`ct-up ct-up--soft ${busy === r.kind ? "is-busy" : ""}`}>
                      <input type="file" accept="image/*" disabled={!!busy} onChange={(e) => addReviewShot(r.kind, e.target.files)} />
                      or 📸 upload a screenshot of your review
                    </label>
                  </>
                )}
                {note(r.kind)}
              </div>
            );
          })}
        </section>
      )}

      {t.total === 0 && <p className="ct-muted ct-empty">Nothing to do here right now.</p>}

      <style>{`
        .ct { margin-top: 20px; text-align: left; }
        .ct-progress { background: #fffdf6; border: 1px solid var(--bx-line, #ece4d0); border-radius: 16px; padding: 16px 18px; }
        .ct-progress__top { display: flex; justify-content: space-between; align-items: center; font-size: 14px; }
        .ct-progress__top span { color: var(--bx-muted, #7a735f); font-size: 13px; font-weight: 600; }
        .ct-bar { height: 8px; border-radius: 99px; background: #efe8d6; margin-top: 10px; overflow: hidden; }
        .ct-bar i { display: block; height: 100%; background: #1f8a4c; border-radius: 99px; transition: width .3s; }
        .ct-ig { margin-top: 16px; padding: 18px; border-radius: 16px; background: linear-gradient(135deg, #fff4fb, #f3efff); border: 1px solid #eadcff; display: flex; flex-direction: column; gap: 14px; }
        .ct-ig__txt b { font-size: 15px; }
        .ct-ig__txt p { margin: 6px 0 0; font-size: 13.5px; color: #5b5b6b; line-height: 1.55; }
        .ct-ig__btns { display: flex; gap: 10px; flex-wrap: wrap; }
        .ct-sec { margin-top: 28px; }
        .ct-sec h2 { font-size: 17px; margin: 0 0 6px; }
        .ct-sec__sub { margin: 0 0 14px; font-size: 13px; color: var(--bx-muted, #7a735f); line-height: 1.55; }
        .ct-card { background: #fff; border: 1px solid var(--bx-line, #ece4d0); border-radius: 16px; padding: 16px 18px; margin-bottom: 12px; }
        .ct-card.is-done { background: #fbfefb; border-color: #cfe9d9; }
        .ct-card__top { display: flex; justify-content: space-between; align-items: center; gap: 10px; font-size: 15px; }
        .ct-chip { font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 99px; white-space: nowrap; }
        .ct-chip--ok { color: #1f8a4c; background: #def3e6; }
        .ct-chip--todo { color: #9a5b00; background: #fff1d6; }
        .ct-link { display: inline-block; margin-top: 8px; font-size: 13px; color: #6b4ef6; font-weight: 600; text-decoration: none; word-break: break-all; }
        .ct-link:hover { text-decoration: underline; }
        .ct-muted { margin: 8px 0 0; font-size: 13px; color: var(--bx-muted, #7a735f); }
        .ct-empty { text-align: center; padding: 20px 0; }
        .ct-shots, .ct-proofs { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 12px; }
        .ct-shots img { width: 64px; height: 112px; object-fit: cover; border-radius: 10px; border: 1px solid var(--bx-line, #ece4d0); display: block; }
        .ct-proofs img { width: 64px; height: 64px; object-fit: cover; border-radius: 10px; border: 1px solid var(--bx-line, #ece4d0); display: block; }
        .ct-up { display: flex; align-items: center; justify-content: center; margin-top: 14px; min-height: 48px; border: 1.5px dashed #c9bffd; border-radius: 12px;
                 color: #6b4ef6; font-weight: 600; font-size: 14px; cursor: pointer; text-align: center; padding: 8px 12px; text-decoration: none; }
        .ct-up input { display: none; }
        .ct-up.is-busy { opacity: .6; cursor: wait; }
        .ct-up--soft { min-height: 40px; border-color: var(--bx-line, #ece4d0); color: #5b5b6b; font-weight: 500; font-size: 13px; margin-top: 10px; }
        .ct-row { display: flex; gap: 8px; margin-top: 14px; }
        .ct-row .bx-input { flex: 1; min-width: 0; margin: 0; min-height: 48px; padding: 0 14px; box-sizing: border-box; font-size: 14px; }
        .ct-row .bx-btn { min-height: 48px; }
        .ct-row .bx-btn { flex: none; padding: 0 18px; }
        .ct-err { color: #c0392b; font-size: 13px; margin: 10px 0 0; }
        .ct-ok-msg { color: #1f8a4c; font-size: 13px; margin: 10px 0 0; font-weight: 600; }
        @media (max-width: 520px) { .ct-row { flex-direction: column; } .ct-row .bx-input { flex: none; width: 100%; } .ct-row .bx-btn { width: 100%; } .ct-ig__btns .bx-btn { flex: 1; } .ct-card { padding: 14px; } }
      `}</style>
    </div>
  );
}
