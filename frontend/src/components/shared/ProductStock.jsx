"use client";

import { useState } from "react";
import { rpc, useRpc, errText } from "@/lib/supabase";

/**
 * 🎁 Products creators pick from — campaign page par (Barter / Barter + Paid, sirf jab product list ho).
 * Har product: stock · kitne chune gaye · kitne bache (team stock badal sakti hai).
 * Har creator ka pick dikhta hai; team kisi ka pick badal sakti hai (stock 0 ho to "anyway" se).
 * Data: api.campaign_products · api.admin_product_qty · api.admin_set_picks.
 */
export default function ProductStock({ campaignId, door = "admin" }) {
  const q = useRpc(door, "api.campaign_products", { p_campaign: campaignId }, { skip: !campaignId, refreshMs: 60000 });
  const [qty, setQty] = useState({});
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(null); // participation_id
  const [sel, setSel] = useState([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const d = q.data;
  if (!d && q.error) return null; // not a product campaign / no access — nothing to show
  if (!d || !(d.products || []).length) return null;
  const admin = d.role === "admin" && door === "admin";
  const prods = d.products;
  const byId = Object.fromEntries(prods.map((p) => [p.id, p]));
  const rows = d.creators || [];
  const waiting = rows.filter((r) => r.stage === "contract_signed" && !(r.picks || []).length).length;
  const picked = rows.filter((r) => (r.picks || []).length).length;
  const totalLeft = prods.filter((p) => p.active).reduce((a, p) => a + p.left, 0);

  const saveQty = async (p) => {
    const v = parseInt(qty[p.id], 10);
    if (isNaN(v) || v < 0) return setMsg("Stock must be 0 or more.");
    setBusy(true);
    setMsg("");
    const r = await rpc("admin", "api.admin_product_qty", { p_product: p.id, p_qty: v });
    setBusy(false);
    if (r.error) return setMsg(errText(r.error));
    setQty((x) => ({ ...x, [p.id]: undefined }));
    setMsg(`✓ ${p.name}: stock is now ${v}`);
    q.reload(true);
  };

  const savePick = async (r, force = false) => {
    setBusy(true);
    setMsg("");
    const res = await rpc("admin", "api.admin_set_picks", { p_participation: r.participation_id, p_products: sel, p_force: force });
    setBusy(false);
    if (res.error) {
      const t = errText(res.error);
      if (!force && /out of stock/i.test(t) && window.confirm(`${t}\n\nGive it to this creator anyway? (Stock goes below what you have.)`)) return savePick(r, true);
      return setMsg(t);
    }
    setEdit(null);
    setMsg("✓ Pick saved");
    q.reload(true);
  };

  return (
    <div className="ps-box">
      <div className="ps-head">
        <b>🎁 Products creators pick from</b>
        <span className="ps-small">
          Each creator picks up to {d.per_creator} · {picked} picked · {totalLeft} left in stock
          {waiting > 0 && ` · ${waiting} signed, not picked yet`}
        </span>
      </div>
      {totalLeft === 0 && <p className="ps-warn">⚠ Everything is picked. Add stock below if more creators still need to pick.</p>}
      <div className="ps-table">
        <div className="ps-tr ps-th">
          <span>Product</span>
          <span>Stock</span>
          <span>Picked</span>
          <span>Left</span>
        </div>
        {prods.map((p) => (
          <div key={p.id} className={`ps-tr ${p.active ? "" : "is-off"}`}>
            <span className="ps-name">
              {p.link ? (
                <a href={p.link} target="_blank" rel="noopener noreferrer">
                  {p.name} ↗
                </a>
              ) : (
                p.name
              )}
              {!p.active && <em> (removed from the list)</em>}
            </span>
            <span>
              {admin && p.active ? (
                <span className="ps-qty">
                  <input type="number" min={0} value={qty[p.id] ?? p.total} aria-label={`Stock for ${p.name}`} onChange={(e) => setQty((x) => ({ ...x, [p.id]: e.target.value }))} />
                  {qty[p.id] !== undefined && String(qty[p.id]) !== String(p.total) && (
                    <button type="button" className="ps-btn" disabled={busy} onClick={() => saveQty(p)}>
                      Save
                    </button>
                  )}
                </span>
              ) : (
                p.total
              )}
            </span>
            <span>{p.picked}</span>
            <span className={p.left <= 0 ? "ps-zero" : p.left <= 3 ? "ps-low" : ""}>{p.left}</span>
          </div>
        ))}
      </div>
      <button type="button" className="ps-btn ps-btn--ghost" onClick={() => setOpen(!open)}>
        {open ? "Hide creators' picks" : `Show creators' picks (${rows.length})`}
      </button>
      {open && (
        <div className="ps-list">
          {!rows.length && <p className="ps-small">Creators show here once they sign.</p>}
          {rows.map((r) => (
            <div key={r.participation_id} className="ps-cr">
              <div className="ps-crow">
                <b>{r.name || (r.handle ? "@" + r.handle : "Creator")}</b>
                {r.handle && <span className="ps-small">@{r.handle}</span>}
                {(r.picks || []).length ? (
                  r.picks.map((id) => (
                    <span key={id} className="ps-chip">
                      {(byId[id] && byId[id].name) || "Product"}
                    </span>
                  ))
                ) : (
                  <span className="ps-chip ps-chip--wait">{r.stage === "contract_signed" ? "Not picked yet" : "No pick"}</span>
                )}
                {r.shipped && <span className="ps-chip ps-chip--ok">Shipped</span>}
                {admin && (
                  <button
                    type="button"
                    className="ps-btn ps-btn--ghost"
                    onClick={() => {
                      setEdit(edit === r.participation_id ? null : r.participation_id);
                      setSel(r.picks || []);
                      setMsg("");
                    }}
                  >
                    {edit === r.participation_id ? "Cancel" : "Change"}
                  </button>
                )}
              </div>
              {edit === r.participation_id && (
                <div className="ps-edit">
                  {prods
                    .filter((p) => p.active || (r.picks || []).includes(p.id))
                    .map((p) => (
                      <label key={p.id} className="ps-opt">
                        <input type="checkbox" checked={sel.includes(p.id)} onChange={() => setSel(sel.includes(p.id) ? sel.filter((x) => x !== p.id) : [...sel, p.id])} />
                        {p.name} <small>({p.left} left)</small>
                      </label>
                    ))}
                  <button type="button" className="ps-btn" disabled={busy} onClick={() => savePick(r)}>
                    {busy ? "Saving…" : "Save pick"}
                  </button>
                  {r.shipped && <small className="ps-small">Already shipped — change only if you are sending a different parcel.</small>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {msg && <p className={msg.startsWith("✓") ? "ps-ok" : "ps-err"}>{msg}</p>}
      <style>{`
        .ps-box { margin: 14px 0; padding: 14px 16px; border: 1px solid #e6e2f2; border-radius: 14px; background: #fff; font-size: 13.5px; }
        .ps-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 12px; margin-bottom: 10px; }
        .ps-small { font-size: 12.5px; color: var(--ad-muted, #8793a9); }
        .ps-warn { margin: 0 0 10px; padding: 8px 12px; border-radius: 10px; background: #fff4e5; color: #8a5a00; font-size: 13px; font-weight: 600; }
        .ps-table { display: grid; border: 1px solid #eef0f5; border-radius: 10px; overflow: hidden; margin-bottom: 10px; }
        .ps-tr { display: grid; grid-template-columns: minmax(0, 1fr) 150px 80px 70px; gap: 10px; align-items: center; padding: 8px 12px; border-top: 1px solid #eef0f5; }
        .ps-tr:first-child { border-top: 0; }
        .ps-th { background: #f7f8fb; font-size: 11.5px; font-weight: 800; letter-spacing: .4px; text-transform: uppercase; color: #8793a9; }
        .ps-tr.is-off { opacity: .6; }
        .ps-name { font-weight: 700; overflow-wrap: anywhere; }
        .ps-name a { color: var(--ad-primary, #5a4bf2); text-decoration: none; }
        .ps-qty { display: inline-flex; gap: 6px; align-items: center; }
        .ps-qty input { width: 72px; height: 32px; padding: 0 8px; border: 1px solid #dfe2ec; border-radius: 8px; font: inherit; }
        .ps-zero { color: #c0392b; font-weight: 800; }
        .ps-low { color: #b26a00; font-weight: 800; }
        .ps-btn { height: 32px; padding: 0 12px; border: 0; border-radius: 8px; background: var(--ad-primary, #5a4bf2); color: #fff; font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; }
        .ps-btn:disabled { opacity: .6; cursor: wait; }
        .ps-btn--ghost { background: #f1efff; color: var(--ad-primary, #5a4bf2); }
        .ps-list { display: grid; gap: 8px; margin-top: 10px; }
        .ps-cr { padding: 8px 10px; border: 1px solid #eef0f5; border-radius: 10px; }
        .ps-crow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
        .ps-chip { padding: 2px 9px; border-radius: 999px; background: #f1efff; color: #4b3fc0; font-size: 12px; font-weight: 700; }
        .ps-chip--wait { background: #fff4e5; color: #8a5a00; }
        .ps-chip--ok { background: #e7f6ee; color: #1c7a4a; }
        .ps-edit { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; margin-top: 8px; padding-top: 8px; border-top: 1px dashed #e6e2f2; }
        .ps-opt { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; cursor: pointer; }
        .ps-ok { margin: 8px 0 0; font-size: 13px; font-weight: 700; color: #1c7a4a; }
        .ps-err { margin: 8px 0 0; font-size: 13px; font-weight: 700; color: #c0392b; }
        @media (max-width: 640px) { .ps-tr { grid-template-columns: minmax(0, 1fr) 110px 56px 48px; } }
      `}</style>
    </div>
  );
}
