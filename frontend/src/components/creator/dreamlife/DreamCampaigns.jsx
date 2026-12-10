"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { campaignCard, rememberApply, markStayOn } from "@/services/creator";

const TYPE = { paid: "💰 Paid", barter: "🎁 Barter", hybrid: "🎁 + 💰", visit: "📍 Visit" };

/**
 * Sapne ke neeche "isse sapna paas aayega" wali campaigns — campaign card jaisi (photo left), ek line "kyun", ek tap Apply.
 * Apply = campaign page khulta hai aur wahi ka apply apne aap shuru (rememberApply → discover/[id] ka pending-apply).
 * items: [{ c (raw row), why }] · covers: campaign_covers · title · max (pehle kitni)
 */
export default function DreamCampaigns({ items = [], covers = {}, title = "Campaigns that move this dream", max = 2, empty = "" }) {
  const router = useRouter();
  const [all, setAll] = useState(false);
  const [going, setGoing] = useState("");
  if (!items.length) return empty ? <p className="dc2-empty">{empty}</p> : null;
  const shown = all ? items : items.slice(0, max);
  const apply = (id) => {
    setGoing(id);
    rememberApply(id);
    markStayOn(id);
    router.push(`/creator/discover/${encodeURIComponent(id)}`);
  };
  return (
    <div className="dc2">
      <p className="dc2-h">🎯 {title}</p>
      <ul className="dc2-list">
        {shown.map(({ c: raw, why }) => {
          const c = campaignCard(raw, covers);
          const href = `/creator/discover/${c.id}`;
          return (
            <li key={c.id} className="dc2-card">
              <Link href={href} className="dc2-img" aria-label={c.title}>
                <img src={c.img} alt="" loading="lazy" />
                <span className="dc2-type">{TYPE[c.type] || TYPE.barter}</span>
              </Link>
              <div className="dc2-body">
                <p className="dc2-brand">{c.brand}</p>
                <Link href={href} className="dc2-title">
                  {c.title}
                </Link>
                <p className="dc2-reward">{c.type === "paid" ? "💰" : c.type === "visit" ? "📍" : "🎁"} {c.reward}</p>
                {why && <p className="dc2-why">{why}</p>}
                <div className="dc2-acts">
                  {c.myStage ? (
                    <Link href={href} className="dc2-done">
                      ✓ Applied — view
                    </Link>
                  ) : (
                    <button type="button" className="dc2-apply" disabled={!!going} onClick={() => apply(c.id)}>
                      {going === c.id ? "Opening…" : "Apply"}
                    </button>
                  )}
                  <Link href={`${href}#brief`} className="dc2-brief">
                    View brief →
                  </Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {items.length > max && (
        <button type="button" className="dc2-more" onClick={() => setAll(!all)}>
          {all ? "Show less" : `See all ${items.length} campaigns`}
        </button>
      )}
      <style>{CSS}</style>
    </div>
  );
}

const CSS = `
.dc2 { margin-top: 12px; padding-top: 12px; border-top: 1px dashed rgba(20,35,26,.18); }
.dc2-h { margin: 0 0 8px; font-family: var(--bx-jak); font-size: 12.5px; font-weight: 800; letter-spacing: .3px; color: #2e6b4a; }
.dc2-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.dc2-card { display: grid; grid-template-columns: 108px minmax(0, 1fr); overflow: hidden; border-radius: 14px; border: 1px solid rgba(20,35,26,.12); background: #fffdf6; }
.dc2-img { position: relative; display: block; min-height: 132px; background: #123524; }
.dc2-img img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.dc2-type { position: absolute; left: 6px; top: 6px; padding: 3px 7px; border-radius: 999px; background: rgba(10,34,25,.82); color: #fbf3e2; font-family: var(--bx-jak); font-size: 10.5px; font-weight: 800; }
.dc2-body { min-width: 0; padding: 10px 12px; }
.dc2-brand { margin: 0; font-size: 11px; font-weight: 800; letter-spacing: .4px; text-transform: uppercase; color: #8a6a2a; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dc2-title { display: block; margin: 2px 0 3px; font-family: var(--bx-serif); font-size: 15.5px; font-weight: 600; line-height: 1.25; color: #14231a; text-decoration: none; }
.dc2-reward { margin: 0; font-size: 12.5px; font-weight: 700; color: #14231a; }
.dc2-why { margin: 5px 0 0; padding: 6px 8px; border-radius: 8px; background: #eef6ee; font-size: 12.5px; line-height: 1.35; color: #24533b; }
.dc2-acts { display: flex; align-items: center; gap: 12px; margin-top: 8px; flex-wrap: wrap; }
.dc2-apply { height: 34px; padding: 0 18px; border: 0; border-radius: 10px; background: #e8b04a; color: #14231a; font-family: var(--bx-jak); font-size: 13.5px; font-weight: 800; cursor: pointer; }
.dc2-apply:disabled { opacity: .6; }
.dc2-done { font-size: 13px; font-weight: 800; color: #2e6b4a; text-decoration: none; }
.dc2-brief { font-size: 12.5px; font-weight: 700; color: #14231a; text-decoration: underline; }
.dc2-more { margin-top: 8px; border: 0; background: none; padding: 0; font-family: var(--bx-jak); font-size: 13px; font-weight: 700; color: #2e6b4a; text-decoration: underline; cursor: pointer; }
.dc2-empty { margin: 10px 0 0; font-size: 12.5px; color: #5b6b5f; }
@media (max-width: 767px) {
  .dc2 { border-top-color: rgba(251,243,226,.2); }
  .dc2-h { color: #9be3b5; }
  .dc2-card { background: rgba(10,34,25,.6); border-color: rgba(251,243,226,.16); }
  .dc2-brand { color: #f6d98b; }
  .dc2-title, .dc2-reward { color: #fbf3e2; }
  .dc2-why { background: rgba(155,227,181,.12); color: #d6f5e0; }
  .dc2-brief { color: #fbf3e2; }
  .dc2-more { color: #9be3b5; }
  .dc2-empty { color: rgba(251,243,226,.7); }
}
`;
