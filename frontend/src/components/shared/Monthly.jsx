"use client";

import { useState } from "react";
import { rpc, useRpc, errText } from "@/lib/supabase";

/**
 * 📅 Monthly programme — ek hi component teen jagah:
 *   door "creator" → creator apna har mahine ka tracker: draft link bhejo, changes dekho, post link daalo
 *   door "admin"   → Geek team: draft approve / changes, mahina close
 *   door "brand"   → brand portal (sirf "Brand direct" campaign mein approve / changes; warna sirf dekhna)
 * Data: api.monthly_tracker (ek creator) · api.monthly_campaign (poora campaign) — sab variable campaign settings se.
 */
const KIND = { reel: "Reel", story: "Story", post: "Post", carousel: "Carousel", short: "Short" };
const ST = {
  todo: ["To do", "mt-chip"],
  submitted: ["Draft sent — in review", "mt-chip mt-chip--blue"],
  changes: ["Changes asked", "mt-chip mt-chip--amber"],
  approved: ["Approved — post it", "mt-chip mt-chip--green"],
  completed: ["Done ✓", "mt-chip mt-chip--done"],
  skipped: ["Skipped", "mt-chip"],
};
const inr = (n) => (n == null || n === "" ? "—" : "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 }));
const fd = (d) => (d ? new Date(d + (String(d).length === 10 ? "T00:00:00" : "")).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—");
const today = () => new Date().toISOString().slice(0, 10);

export function monthlyLine(s) {
  if (!s) return "";
  return [
    `${s.months || 3} month${Number(s.months) === 1 ? "" : "s"}${Number(s.renew_months) > 0 ? ` (+${s.renew_months} on renewal)` : ""}`,
    s.fee_per_month != null ? `${inr(s.fee_per_month)} per month` : "",
    `paid within ${s.pay_due_days || 15} days after each month`,
    Number(s.products_per_month) > 0 ? `${s.products_per_month} products every month${s.product_value ? ` (about ${inr(s.product_value)})` : ""}` : "",
    s.video_length || "",
    s.video_format || "",
    `${s.revision_rounds ?? 2} round${Number(s.revision_rounds) === 1 ? "" : "s"} of changes per video`,
    s.dedicated_profile !== false ? `you run a dedicated ${s.platform || "Instagram"} profile for the brand` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export default function MonthlyTracker({ pid, door = "creator", onChange }) {
  const q = useRpc(door, "api.monthly_tracker", { p_participation: pid }, { skip: !pid });
  const [fresh, setFresh] = useState(null); // action ke baad server ka naya data (reload tak)
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [pickMonth, setOpen] = useState(null); // month_no
  const [f, setF] = useState({}); // slot id → { url, note, post, final, ask }

  const d = fresh || q.data;
  const months = (d && d.months) || [];
  const open = pickMonth ?? (months.find((m) => m.status === "running") || months[0] || {}).month_no;

  if (!d && q.error) return <div className="mt-box mt-err">{errText(q.error)}</div>;
  if (!d) return <div className="mt-box">Loading the monthly plan…</div>;
  const s = d.settings || {};
  const role = d.role;
  const brandRuns = s.managed_by === "brand";
  const canReview = role === "admin" || (role === "brand" && brandRuns);
  const val = (id, k) => (f[id] || {})[k] || "";
  const put = (id, k, v) => setF((x) => ({ ...x, [id]: { ...(x[id] || {}), [k]: v } }));

  const act = async (key, fn, args) => {
    setBusy(key);
    const r = await rpc(door, fn, args);
    setBusy("");
    if (r.error) {
      setErr(errText(r.error));
      setTimeout(() => setErr(""), 6000);
      return;
    }
    setErr("");
    setFresh({ ...r.data, role: d.role });
    onChange && onChange();
  };

  if (!months.length)
    return (
      <div className="mt-box">
        <b>📅 Monthly plan</b>
        <p className="mt-small">Your month-by-month plan appears here as soon as the agreement is signed.</p>
        <p className="mt-small">{monthlyLine(s)}</p>
        <MtStyle />
      </div>
    );

  const mo = months.find((m) => m.month_no === open) || months[0];
  return (
    <div className="mt-box">
      {err && <p className="mt-note mt-err">{err}</p>}
      <div className="mt-head">
        <b>📅 Monthly plan</b>
        <span className="mt-small">
          {brandRuns ? "The brand reviews your drafts" : "Geek reviews your drafts"} · fee {inr(d.fee ?? s.fee_per_month)} / month
        </span>
      </div>
      <div className="mt-tabs">
        {months.map((m) => (
          <button key={m.month_no} type="button" className={`mt-tab ${m.month_no === mo.month_no ? "is-on" : ""}`} onClick={() => setOpen(m.month_no)}>
            Month {m.month_no}
            <small>
              {m.completed_count}/{m.due_count} {m.status === "running" ? "· now" : m.status === "upcoming" ? "· later" : m.status === "closed" ? "· closed" : m.status === "paid" ? "· paid" : ""}
            </small>
          </button>
        ))}
      </div>
      <p className="mt-small">
        {fd(mo.starts_on)} – {fd(mo.ends_on)} · {mo.completed_count} of {mo.due_count} done
        {mo.status === "closed" || mo.status === "paid"
          ? ` · pay for this month ${inr(mo.amount)}${mo.payout ? ` — ${mo.payout.status === "paid" ? `paid ${fd(String(mo.payout.paid_at || "").slice(0, 10))}` : `due by ${fd(mo.payout.due_at)}`}` : ""}`
          : ` · pay = fee × done ÷ ${mo.due_count}`}
      </p>
      <div className="mt-slots">
        {(mo.slots || []).map((x) => {
          const [lab, cls] = ST[x.status] || [x.status, "mt-chip"];
          const late = ["todo", "changes"].includes(x.status) && x.due_on && x.due_on < today();
          const editable = mo.status === "running" || mo.status === "upcoming";
          return (
            <div key={x.id} className={`mt-slot ${late ? "is-late" : ""}`}>
              <div className="mt-row">
                <b>
                  #{x.slot_no} {KIND[x.kind] || x.kind}
                </b>
                <span className="mt-small">due {fd(x.due_on)}</span>
                <span className={cls}>{lab}</span>
                {late && <span className="mt-chip mt-chip--red">Late</span>}
                {x.deemed && <span className="mt-chip">Counted — no review in time</span>}
              </div>
              {x.draft_url && (
                <p className="mt-small">
                  Draft:{" "}
                  <a href={x.draft_url} target="_blank" rel="noreferrer">
                    open video
                  </a>
                  {x.draft_note ? ` — ${x.draft_note}` : ""}
                  {x.rounds ? ` · ${x.rounds} round${x.rounds > 1 ? "s" : ""} of changes so far (${s.revision_rounds ?? 2} included)` : ""}
                </p>
              )}
              {x.review_note && <p className="mt-note">{x.status === "changes" ? "✏️ Changes: " : "💬 "}{x.review_note}</p>}
              {x.post_url && (
                <p className="mt-small">
                  Post:{" "}
                  <a href={x.post_url} target="_blank" rel="noreferrer">
                    open post
                  </a>
                </p>
              )}

              {role === "creator" && editable && ["todo", "changes"].includes(x.status) && (
                <div className="mt-form">
                  <input className="mt-in" value={val(x.id, "url")} onChange={(e) => put(x.id, "url", e.target.value)} placeholder="Video link (Google Drive / Dropbox …) https://" />
                  <input className="mt-in" value={val(x.id, "note")} onChange={(e) => put(x.id, "note", e.target.value)} placeholder="Note (optional)" />
                  <button type="button" className="mt-btn" disabled={busy === x.id} onClick={() => act(x.id, "api.monthly_submit", { p_slot: x.id, p_url: val(x.id, "url"), p_note: val(x.id, "note") || null })}>
                    {busy === x.id ? "Sending…" : x.status === "changes" ? "Send the new draft" : "Send draft"}
                  </button>
                </div>
              )}
              {role === "creator" && x.status === "approved" && (
                <div className="mt-form">
                  <input className="mt-in" value={val(x.id, "post")} onChange={(e) => put(x.id, "post", e.target.value)} placeholder="Post link after you publish it https://" />
                  <input className="mt-in" value={val(x.id, "final")} onChange={(e) => put(x.id, "final", e.target.value)} placeholder="Final file link, no watermark (optional)" />
                  <button type="button" className="mt-btn" disabled={busy === x.id} onClick={() => act(x.id, "api.monthly_post", { p_slot: x.id, p_post_url: val(x.id, "post"), p_final_url: val(x.id, "final") || null })}>
                    {busy === x.id ? "Saving…" : "It's posted"}
                  </button>
                </div>
              )}
              {canReview && x.status === "submitted" && (
                <div className="mt-form">
                  <button type="button" className="mt-btn mt-btn--ok" disabled={busy === x.id} onClick={() => act(x.id, "api.monthly_review", { p_slot: x.id, p_ok: true, p_note: null })}>
                    ✓ Approve
                  </button>
                  <input className="mt-in" value={val(x.id, "ask")} onChange={(e) => put(x.id, "ask", e.target.value)} placeholder="What needs to change (one clear list)" />
                  <button type="button" className="mt-btn mt-btn--no" disabled={busy === x.id || !val(x.id, "ask").trim()} onClick={() => act(x.id, "api.monthly_review", { p_slot: x.id, p_ok: false, p_note: val(x.id, "ask") })}>
                    Ask for changes
                  </button>
                </div>
              )}
              {role === "admin" && x.status === "approved" && <p className="mt-small">Waiting for the creator to post it and add the link.</p>}
            </div>
          );
        })}
      </div>
      {role === "admin" && mo.status === "running" && (
        <button
          type="button"
          className="mt-btn mt-btn--ghost"
          disabled={busy === "close"}
          onClick={() => window.confirm(`Close month ${mo.month_no} now? Pay is worked out from what is done (${mo.completed_count} of ${mo.due_count}) and the payout is created. It closes by itself the day after the month ends.`) && act("close", "api.monthly_close", { p_month: mo.id })}
        >
          {busy === "close" ? "Closing…" : `Close month ${mo.month_no} now`}
        </button>
      )}
      <MtStyle />
    </div>
  );
}

/** Poora campaign: har creator ka chal raha mahina — team / brand ke liye, creator kholo to uska tracker */
export function MonthlyBoard({ campaignId, door = "admin" }) {
  const q = useRpc(door, "api.monthly_campaign", { p_campaign: campaignId }, { skip: !campaignId, refreshMs: 120000 });
  const [pick, setPick] = useState(null);
  const d = q.data;
  const load = () => q.reload(true);
  if (!d && q.error) return <div className="mt-box mt-err">{errText(q.error)}</div>;
  if (!d) return <div className="mt-box">Loading the monthly programme…</div>;
  const s = d.settings || {};
  const rows = d.creators || [];
  return (
    <div className="mt-box">
      <div className="mt-head">
        <b>📅 Monthly programme</b>
        <span className="mt-small">{s.managed_by === "brand" ? "Brand direct — the brand reviews drafts" : "Geek manages — our team reviews drafts and follows up"}</span>
      </div>
      <p className="mt-small">{monthlyLine(s)}</p>
      {!rows.length && <p className="mt-small">Creators show here once they sign the agreement.</p>}
      {rows.map((r) => {
        const c = r.current;
        return (
          <div key={r.participation_id} className="mt-slot">
            <div className="mt-row">
              <b>{r.name || (r.handle ? "@" + r.handle : "Creator")}</b>
              {r.handle && <span className="mt-small">@{r.handle}</span>}
              {c ? (
                <>
                  <span className="mt-chip">
                    Month {c.month_no}: {c.done}/{c.due} done
                  </span>
                  {c.waiting > 0 && <span className="mt-chip mt-chip--blue">{c.waiting} to review</span>}
                  {c.changes > 0 && <span className="mt-chip mt-chip--amber">{c.changes} with changes</span>}
                  {c.late > 0 && <span className="mt-chip mt-chip--red">{c.late} late</span>}
                </>
              ) : (
                <span className="mt-chip">{r.months ? "No month running" : "Plan starts after signing"}</span>
              )}
              <button type="button" className="mt-btn mt-btn--ghost" onClick={() => setPick(pick === r.participation_id ? null : r.participation_id)}>
                {pick === r.participation_id ? "Hide" : "Open"}
              </button>
            </div>
            {pick === r.participation_id && <MonthlyTracker pid={r.participation_id} door={door} onChange={load} />}
          </div>
        );
      })}
      <MtStyle />
    </div>
  );
}

function MtStyle() {
  return (
    <style>{`
      .mt-box { margin: 14px 0; padding: 14px 16px; border: 1px solid #e6e2f2; border-radius: 14px; background: #fff; font-size: 13.5px; }
      .mt-err { color: #b42318; background: #fff5f5; border-color: #f3c6c6; }
      .mt-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 12px; margin-bottom: 6px; }
      .mt-small { color: #6b6880; font-size: 12.5px; margin: 4px 0; }
      .mt-tabs { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
      .mt-tab { display: flex; flex-direction: column; align-items: flex-start; padding: 6px 12px; border-radius: 10px; border: 1px solid #ddd8ee; background: #faf9fe; font-weight: 700; cursor: pointer; }
      .mt-tab small { font-weight: 500; color: #6b6880; }
      .mt-tab.is-on { border-color: #6c4ef5; background: #f1edff; }
      .mt-slots { display: grid; gap: 8px; margin: 8px 0; }
      .mt-slot { padding: 10px 12px; border: 1px solid #eeebf6; border-radius: 12px; background: #fcfbff; }
      .mt-slot.is-late { border-color: #f3c6c6; }
      .mt-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }
      .mt-chip { display: inline-block; padding: 2px 9px; border-radius: 99px; background: #f0eef7; font-size: 12px; font-weight: 600; }
      .mt-chip--blue { background: #e8f0ff; color: #1d4ed8; }
      .mt-chip--amber { background: #fff4e0; color: #a15c00; }
      .mt-chip--green { background: #e6f6ec; color: #137a3c; }
      .mt-chip--done { background: #137a3c; color: #fff; }
      .mt-chip--red { background: #fde8e8; color: #b42318; }
      .mt-note { margin: 6px 0; padding: 7px 10px; border-radius: 9px; background: #fff8ea; font-size: 13px; }
      .mt-form { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
      .mt-in { flex: 1 1 220px; min-width: 0; padding: 8px 10px; border: 1px solid #ddd8ee; border-radius: 9px; font: inherit; }
      .mt-btn { padding: 8px 14px; border-radius: 9px; border: 0; background: #6c4ef5; color: #fff; font-weight: 700; cursor: pointer; }
      .mt-btn:disabled { opacity: 0.5; cursor: default; }
      .mt-btn--ok { background: #137a3c; }
      .mt-btn--no { background: #b45309; }
      .mt-btn--ghost { background: #fff; color: #4b3bb8; border: 1px solid #ddd8ee; }
      .mt-row .mt-btn--ghost { margin-left: auto; padding: 4px 10px; }
    `}</style>
  );
}
