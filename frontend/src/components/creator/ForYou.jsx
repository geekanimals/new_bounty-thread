"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiCreator, applyTo, homeCard } from "@/services/creator";

/**
 * 🎯 Auto-fill (creator side) — home par 2 naye card (purane cards ko nahi chhedta):
 * 1) "Campaigns for you" — live campaigns jinke brief ki har shart ye creator poori karta hai → 1 tap Apply
 * 2) "Unlock N more campaigns" — sirf wo profile fields jo un campaigns ko chahiye (age / city / gender …)
 * Data: api.my_autofill (khud ke rows ~5 min mein dobara check) + list_open_campaigns (naam, reward, cover)
 */
const FIELD = { age: "date of birth", gender: "gender", location: "city", followers: "Instagram", instagram: "Instagram", categories: "content type", category: "content type", pet: "pet details", languages: "languages" };
const WHY_ICON = { location: "📍", followers: "📈", gender: "👤", age: "🎂", categories: "🎨", pet: "🐾" };

export default function ForYou({ openList = [], covers = {}, onApplied, preview = null }) {
  const router = useRouter();
  const [d, setD] = useState(preview);
  const [busy, setBusy] = useState("");
  const [done, setDone] = useState({});
  const [err, setErr] = useState("");

  useEffect(() => {
    if (preview) return;
    let on = true;
    apiCreator("my_autofill").then((r) => {
      if (on && r && !r.error && r.data) setD(r.data);
    });
    return () => {
      on = false;
    };
  }, [preview]);

  if (!d) return null;
  const byId = Object.fromEntries(openList.map((x) => [String(x.campaign_id), x]));
  const matched = (d.matched || [])
    .map((m) => ({ m, x: byId[String(m.campaign_id)] }))
    .filter(({ x }) => x && !x.applications_closed && (!x.my_stage || done[x.campaign_id]))
    .slice(0, 3);
  const un = d.unlock || {};
  const mk = Object.keys(un.missing || {});
  // seedha us page par jahan wo field bharti hai
  const unlockHref = mk.some((k) => ["age", "gender", "pet"].includes(k))
    ? "/creator/profile/about"
    : mk.includes("location")
      ? "/creator/profile/address"
      : mk.some((k) => ["categories", "category", "languages"].includes(k))
        ? "/creator/profile/content"
        : "/creator/profile/finish";
  const miss = Object.entries(un.missing || {})
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => FIELD[k] || k.replace(/_/g, " "))
    .filter((v, i, a) => a.indexOf(v) === i);
  if (!matched.length && !(un.campaigns > 0 && miss.length)) return null;

  const apply = async (id) => {
    setErr("");
    setBusy(id);
    const r = await applyTo(id);
    setBusy("");
    if (r.ok) {
      setDone((s) => ({ ...s, [id]: true }));
      onApplied && onApplied();
      return;
    }
    // Instagram / eligibility ka kaam bacha → campaign page (wahi purana flow sambhalta hai)
    if (r.needIg || r.notEligible) return router.push(`/creator/discover/${id}`);
    setErr(r.error || "Could not apply. Please try again.");
  };

  return (
    <div className="fy">
      {matched.length > 0 && (
        <div className="hh-card fy-box">
          <div className="fy-head">
            <span className="hh-quest__icon" aria-hidden>🎯</span>
            <span>
              <strong>Campaigns for you</strong>
              <small>You match everything these brands asked for. Apply in one tap.</small>
            </span>
          </div>
          {matched.map(({ m, x }) => {
            const c = homeCard(x, covers);
            const ok = !!done[c.id];
            return (
              <div key={c.id} className="fy-row">
                <Link href={`/creator/discover/${c.id}`} className="fy-img">
                  {c.img ? <img src={c.img} alt="" /> : <span aria-hidden>🏆</span>}
                </Link>
                <div className="fy-mid">
                  <Link href={`/creator/discover/${c.id}`} className="fy-t">
                    {c.brand ? `${c.brand} · ` : ""}
                    {c.title}
                  </Link>
                  <span className="fy-get">
                    🎁 {c.reward || "Brand collab"}
                    {c.till ? ` · Apply by ${c.till}` : ""}
                  </span>
                  {(m.why || []).length > 0 && (
                    <span className="fy-why">
                      {(m.why || []).slice(0, 3).map((w) => (
                        <i key={w.k}>
                          {WHY_ICON[w.k] || "✓"} {w.t}
                        </i>
                      ))}
                    </span>
                  )}
                </div>
                <button type="button" className={`fy-btn ${ok ? "is-done" : ""}`} disabled={ok || busy === c.id} onClick={() => apply(c.id)}>
                  {ok ? "Applied ✓" : busy === c.id ? "Applying…" : "Apply"}
                </button>
              </div>
            );
          })}
          {err && <small className="fy-err">{err}</small>}
        </div>
      )}

      {un.campaigns > 0 && miss.length > 0 && (
        <Link href={unlockHref} className="hh-card fy-box fy-unlock">
          <span className="hh-quest__icon" aria-hidden>🔓</span>
          <span className="fy-mid">
            <strong>
              Unlock {un.campaigns} more campaign{un.campaigns === 1 ? "" : "s"}
            </strong>
            <small>
              Add your {miss.slice(0, 3).join(", ")} — brands need {miss.length === 1 ? "it" : "these"} to pick you. Takes 1 minute.
            </small>
          </span>
          <span className="fy-go">Add now →</span>
        </Link>
      )}

      <style>{`
        .fy { display: grid; gap: 12px; margin: 12px 0; }
        .hh-card.fy-box { display: block; }
        .fy a, .fy a:hover { text-decoration: none; }
        .fy-head { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
        .fy-row { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid rgba(0,0,0,.08); }
        .fy-img { width: 54px; height: 54px; border-radius: 12px; overflow: hidden; flex-shrink: 0; display: grid; place-items: center; background: rgba(0,0,0,.06); font-size: 24px; }
        .fy-img img { width: 100%; height: 100%; object-fit: cover; }
        .fy-mid { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
        .fy-t { font-weight: 700; font-size: 14.5px; color: inherit; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .fy-get { font-size: 12.5px; opacity: .85; }
        .fy-why { display: flex; flex-wrap: wrap; gap: 4px; }
        .fy-why i { font-style: normal; font-size: 11px; padding: 2px 7px; border-radius: 999px; background: rgba(18,53,36,.08); white-space: nowrap; }
        .fy-btn { flex-shrink: 0; min-width: 84px; height: 38px; padding: 0 14px; border-radius: 999px; border: 0; background: #123524; color: #fbf3e2; font-weight: 700; font-size: 13.5px; cursor: pointer; }
        .fy-btn:disabled { opacity: .7; cursor: default; }
        .fy-btn.is-done { background: #2e7d4f; opacity: 1; }
        .fy-err { color: #c0392b !important; margin-top: 6px; }
        .hh-card.fy-unlock { display: flex; align-items: center; gap: 12px; }
        .fy-go { flex-shrink: 0; font-weight: 700; font-size: 13px; color: #b7791f; }
        @media (max-width: 767px) {
          .fy-row { border-top-color: rgba(232,176,74,.2); }
          .fy-img { width: 46px; height: 46px; background: rgba(251,243,226,.08); }
          .fy-t { font-size: 13.5px; }
          .fy-why i { background: rgba(251,243,226,.1); }
          .fy-btn { background: #e8b04a; color: #123524; min-width: 74px; height: 34px; font-size: 13px; }
          .fy-btn.is-done { background: #6fcf97; color: #0b2a1b; }
          .fy-go { color: #e8b04a; }
        }
      `}</style>
    </div>
  );
}
