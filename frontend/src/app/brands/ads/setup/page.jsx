"use client";

import { useEffect, useState } from "react";
import AdsFrame from "@/components/brands/AdsFrame";
import { BrLoading } from "@/components/brands/BrandStates";
import { adsCall, adsConnectFacebook } from "@/services/brand/ads";
import { Facebook, Instagram, Target, Check } from "@/components/ui/Icons";

/** /brands/ads/setup — Facebook connect + ad account / Page / Instagram / Pixel chuno */
export default function AdsSetup() {
  return (
    <AdsFrame title="Setup" needSetup={false}>
      {(me, reload) => <Setup me={me} reload={reload} />}
    </AdsFrame>
  );
}

function Setup({ me, reload }) {
  const S = me.setup;
  const [edit, setEdit] = useState(!S);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const connect = async () => {
    setBusy("fb");
    setErr("");
    const r = await adsConnectFacebook();
    if (r && r.error) {
      setBusy("");
      setErr(r.error.message);
    }
  };
  const [sure, setSure] = useState(false);
  const disconnect = async () => {
    if (!sure) {
      setSure(true);
      setTimeout(() => setSure(false), 4000);
      return setErr("Tap Disconnect again to confirm. Your ads keep running on Facebook — you just won't manage them here until you connect again.");
    }
    setSure(false);
    setErr("");
    setBusy("off");
    const r = await adsCall({ action: "disconnect" });
    setBusy("");
    if (r.error) return setErr(r.error.message);
    reload();
    setEdit(true);
  };
  const canDisconnect = me.manager || (S && S.connected_by === me.me);
  return (
    <>
      {S && !edit && (
        <div className="br-card mta-sec">
          <h3>Connected</h3>
          <p className="mta-hint">
            Connected by <b>{S.connected_by_name || "your team"}</b>
            {S.updated_at ? ` · last changed ${new Date(S.updated_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}` : ""}. Meta charges your ad account&apos;s own payment method — Bounty never touches ad money.
          </p>
          <div className="as-grid">
            <div className="as-item"><Target size={16} /><span>Ad account</span><b>{S.account_name || S.account_id}</b><small>{S.account_id} · {S.currency}</small></div>
            <div className="as-item"><Facebook size={16} /><span>Facebook Page</span><b>{S.page_name || "—"}</b></div>
            <div className="as-item"><Instagram size={16} /><span>Instagram</span><b>{S.ig_username ? `@${S.ig_username}` : "Not added — ads run on Instagram using your Page"}</b></div>
            <div className="as-item"><Check size={16} /><span>Pixel</span><b>{S.pixel_name || "Not added (needed for Leads / Sales goals)"}</b></div>
          </div>
          {me.can_write && (
            <div className="as-acts">
              <button type="button" className="br-btn br-btn--soft" onClick={() => setEdit(true)}>Change</button>
              {canDisconnect && (
                <button type="button" className="br-btn br-btn--ghost" disabled={busy === "off"} onClick={disconnect}>{sure ? "Tap again to disconnect" : "Disconnect"}</button>
              )}
            </div>
          )}
          {err && <p className="mta-err">{err}</p>}
        </div>
      )}
      {edit && me.can_write && (
        <div className="br-card mta-sec">
          <h3>{S ? "Change your ad account" : "Connect Facebook & Instagram"}</h3>
          <p className="mta-hint">
            Log in with the Facebook account that manages your brand&apos;s ad account and Page. Allow every permission Facebook asks for — then pick what your ads run from. Your teammates with Ads access use this connection too.
          </p>
          {!me.fb_linked ? (
            <>
              <button type="button" className="br-btn br-btn--primary as-fb" disabled={busy === "fb"} onClick={connect}>
                <Facebook size={15} /> {busy === "fb" ? "Opening Facebook…" : "Continue with Facebook"}
              </button>
              {err && <p className="mta-err">{err}</p>}
            </>
          ) : (
            <Pickers me={me} onSaved={(m) => { setMsg("Ads setup saved"); setEdit(false); reload(); }} onCancel={S ? () => setEdit(false) : null} onReconnect={connect} />
          )}
        </div>
      )}
      {msg && <p className="mta-ok">{msg}</p>}
      {!me.can_write && !S && <p className="mta-err">This login can only view Ads — ask your admin to finish the setup.</p>}
      <style>{`
        .as-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; }
        .as-item { display: grid; grid-template-columns: 22px 1fr; column-gap: 8px; row-gap: 3px; padding: 16px; border-radius: 14px; border: 1px solid var(--br-border); background: #fcfcfe; }
        .as-item svg { grid-row: span 3; color: var(--br-primary); margin-top: 2px; }
        .as-item span { font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--br-faint); }
        .as-item b { font-size: 14px; color: var(--br-ink); word-break: break-word; }
        .as-item small { font-size: 12px; color: var(--br-muted); }
        .as-acts { display: flex; gap: 10px; margin-top: 18px; }
        .as-fb { background: #1877f2; border-color: #1877f2; }
      `}</style>
    </>
  );
}

function Pickers({ me, onSaved, onCancel, onReconnect }) {
  const S = me.setup || {};
  const [a, setA] = useState({ data: null, loading: true, error: null });
  const [sel, setSel] = useState({ account_id: S.account_id || "", page_id: S.page_id || "", use_ig: true, pixel_id: S.pixel_id || "" });
  const [pixels, setPixels] = useState({ list: [], loading: false });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    adsCall({ action: "assets" }).then((r) => setA({ data: r.data, loading: false, error: r.error, reconnect: r.reconnect || r.notLinked }));
  }, []);
  useEffect(() => {
    if (!sel.account_id) return;
    setPixels({ list: [], loading: true });
    adsCall({ action: "pixels", account_id: sel.account_id }).then((r) => setPixels({ list: (r.data && r.data.pixels) || [], loading: false }));
  }, [sel.account_id]);
  if (a.loading) return <BrLoading rows={3} label="Loading your ad accounts and Pages…" />;
  if (a.error)
    return (
      <>
        <p className="mta-err">{a.error.message}</p>
        <button type="button" className="br-btn br-btn--primary" style={{ marginTop: 12 }} onClick={onReconnect}><Facebook size={14} /> Connect Facebook again</button>
      </>
    );
  const accounts = a.data.accounts || [], pages = a.data.pages || [];
  const page = pages.find((p) => p.id === sel.page_id);
  const save = async () => {
    setBusy(true);
    setErr("");
    const r = await adsCall({ action: "save_setup", account_id: sel.account_id, page_id: sel.page_id, ig_id: sel.use_ig && page && page.instagram ? page.instagram.id : "", pixel_id: sel.pixel_id });
    setBusy(false);
    if (r.error) return setErr(r.error.message);
    onSaved(r.data);
  };
  return (
    <>
      {!accounts.length && <p className="mta-err">Facebook didn&apos;t share any ad account. Make sure this Facebook account is an admin / advertiser of your brand&apos;s ad account, then connect again and allow all ad accounts.</p>}
      {!pages.length && <p className="mta-err">Facebook didn&apos;t share any Page. Connect again and allow your brand&apos;s Page.</p>}
      <div className="mta-row" style={{ marginTop: 6 }}>
        <label className="mta-field">
          <span className="br-label">Ad account</span>
          <select className="br-input" value={sel.account_id} onChange={(e) => setSel({ ...sel, account_id: e.target.value, pixel_id: "" })}>
            <option value="">Choose…</option>
            {accounts.map((x) => (
              <option key={x.id} value={x.id} disabled={x.status !== 1}>
                {x.name} · {x.currency}{x.business ? ` · ${x.business}` : ""}{x.status !== 1 ? " (not active)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="mta-field">
          <span className="br-label">Facebook Page (your ads show from this Page)</span>
          <select className="br-input" value={sel.page_id} onChange={(e) => setSel({ ...sel, page_id: e.target.value })}>
            <option value="">Choose…</option>
            {pages.map((p) => (
              <option key={p.id} value={p.id}>{p.name}{p.instagram ? ` · @${p.instagram.username}` : ""}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="mta-row">
        <label className="mta-field">
          <span className="br-label">Instagram account</span>
          {page && page.instagram ? (
            <select className="br-input" value={sel.use_ig ? "1" : ""} onChange={(e) => setSel({ ...sel, use_ig: !!e.target.value })}>
              <option value="1">@{page.instagram.username} (linked to this Page)</option>
              <option value="">Don&apos;t use — run Instagram ads from the Page</option>
            </select>
          ) : (
            <input className="br-input" disabled value={page ? "No Instagram linked to this Page" : "Pick a Page first"} />
          )}
        </label>
        <label className="mta-field">
          <span className="br-label">Meta Pixel (optional — for Leads / Sales and website audiences)</span>
          <select className="br-input" value={sel.pixel_id} onChange={(e) => setSel({ ...sel, pixel_id: e.target.value })} disabled={!sel.account_id || pixels.loading}>
            <option value="">{pixels.loading ? "Loading…" : pixels.list.length ? "No Pixel" : "No Pixel in this ad account"}</option>
            {pixels.list.map((p) => (
              <option key={p.id} value={p.id}>{p.name}{p.last_fired ? "" : " (never fired)"}</option>
            ))}
          </select>
        </label>
      </div>
      {err && <p className="mta-err">{err}</p>}
      <div className="as-acts">
        <button type="button" className="br-btn br-btn--primary" disabled={busy || !sel.account_id || !sel.page_id} onClick={save}>{busy ? "Saving…" : "Save setup"}</button>
        {onCancel && <button type="button" className="br-btn br-btn--ghost" onClick={onCancel}>Cancel</button>}
        <button type="button" className="br-btn br-btn--ghost" onClick={onReconnect}>Use a different Facebook account</button>
      </div>
    </>
  );
}
