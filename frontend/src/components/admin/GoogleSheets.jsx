"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { rpc, useRpc, invoke, errText } from "@/lib/supabase";

/**
 * 📗 Google Sheets sync (Phase 1 — Manager sheet, tab "Bounty sync").
 *  • GoogleConnectCard — Settings: connect the account from GOOGLE_SYNC_EMAIL (once).
 *  • CampaignSheetPanel — campaign Overview: Create sheet / paste any sheet link, Sync now, Pause, recent changes.
 *  • SheetCell — campaigns list column: open the sheet, or Create / paste a link right there.
 * Sync runs on the server about every minute; these only start it and show where it stands.
 */
const ago = (iso) => {
  if (!iso) return "never";
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};
const COL = { courier: "Courier / tracking", delivered: "Delivered", post_link: "Post link" };
const STATE = { create_pending: "Creating the sheet…", link_pending: "Connecting the sheet…", ready: "Syncing", error: "Needs attention" };

/** after Create / link / Sync now: run the worker right away (it also runs every minute on its own),
 *  then read the sheet's real state back — returns { error } if the sheet could not be opened/written. */
async function runNow(campaignId) {
  const w = await invoke("admin", "campaign-sheets", { action: "run", campaign_id: campaignId });
  const st = await rpc("admin", "api.gsheet_status", { p_campaign: campaignId });
  const sh = ((st.data && st.data.sheets) || []).find((x) => x.role === "manager");
  if (sh && sh.last_error && (sh.state === "error" || !sh.last_sync_at)) return { error: sh.last_error };
  if (sh && !sh.last_sync_at && sh.state !== "ready") return { pending: true };
  if (w.error && !sh) return { error: errText(w.error) };
  return {};
}

export function GoogleConnectCard() {
  const q = useRpc("admin", "api.gsheet_google_status", {});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    try {
      const u = new URL(window.location.href);
      const g = u.searchParams.get("google");
      if (!g) return;
      const m = { ok: g === "ok", text: u.searchParams.get("msg") || (g === "ok" ? "Connected" : "Could not connect") };
      u.searchParams.delete("google");
      u.searchParams.delete("msg");
      window.history.replaceState(window.history.state, "", u.pathname + u.search);
      Promise.resolve().then(() => setMsg(m));
    } catch {
      /* ok */
    }
  }, []);
  const connect = async () => {
    setBusy(true);
    setMsg(null);
    const r = await invoke("admin", "campaign-sheets", { action: "connect_start" });
    if (r.error || !r.data?.url) {
      setMsg({ ok: false, text: errText(r.error) || "Could not start Google sign-in" });
      setBusy(false);
      return;
    }
    window.location.href = r.data.url;
  };
  const d = q.data || {};
  return (
    <section className="gsx-card">
      <div className="gsx-row">
        <span className="gsx-ic" aria-hidden>
          📗
        </span>
        <span className="gsx-mid">
          <strong>Google Sheets sync</strong>
          <small>
            {d.connected
              ? `Connected: ${d.email}${d.connected_at ? " · since " + new Date(d.connected_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""}. Campaign sheets sync about every minute.`
              : "Connect the Google account set in GOOGLE_SYNC_EMAIL once. Then add a sheet to any campaign — create one, or paste a sheet link — and it stays in sync."}
          </small>
        </span>
        <button type="button" className={`gsx-btn ${d.connected ? "is-ghost" : ""}`} onClick={connect} disabled={busy || q.loading}>
          {busy ? "Opening Google…" : d.connected ? "Reconnect" : "Connect Google"}
        </button>
      </div>
      {msg && <p className={`gsx-msg ${msg.ok ? "is-ok" : "is-err"}`}>{msg.ok ? "✓ " : ""}{msg.text}</p>}
      <GsxStyle />
    </section>
  );
}

export function CampaignSheetPanel({ campaignId }) {
  const skip = !campaignId || campaignId === "sample";
  const q = useRpc("admin", "api.gsheet_status", { p_campaign: campaignId }, { skip, refreshMs: 20000 });
  const [link, setLink] = useState("");
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const ready = !!q.data;
  useEffect(() => {
    // from the campaigns list "+ Add sheet" → bring this panel into view once it has drawn
    if (!ready || typeof window === "undefined" || window.location.hash !== "#gsheet") return;
    const t = setTimeout(() => document.getElementById("gsheet")?.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
    return () => clearTimeout(t);
  }, [ready]);
  if (skip) return null;
  const d = q.data || {};
  const sh = (d.sheets || []).find((s) => s.role === "manager");
  const act = async (k, fn, args, okText) => {
    setBusy(k);
    setMsg(null);
    const r = await rpc("admin", fn, args);
    if (r.error) {
      setMsg({ ok: false, text: errText(r.error) });
      setBusy("");
      return;
    }
    const w = await runNow(campaignId);
    if (w.error) setMsg({ ok: false, text: w.error });
    else if (w.pending) setMsg({ ok: true, text: "Started — it will finish within a minute." });
    else setMsg({ ok: true, text: okText });
    await q.reload();
    // the worker may still be finishing (or the minute job picked it up) — refresh again shortly
    setTimeout(() => q.reload(), 8000);
    setTimeout(() => q.reload(), 20000);
    setBusy("");
    setEdit(false);
    setLink("");
  };
  const create = () => act("create", "api.gsheet_set", { p_campaign: campaignId, p_url: null }, "Sheet created and filled.");
  const useLink = () => act("link", "api.gsheet_set", { p_campaign: campaignId, p_url: link.trim() }, "Sheet connected and filled.");
  const syncNow = () => act("sync", "api.gsheet_sync_now", { p_campaign: campaignId }, "Synced.");
  const pause = () => act("pause", "api.gsheet_pause", { p_campaign: campaignId, p_on: !sh.sync_on }, sh.sync_on ? "Sync paused." : "Sync is on again.");

  const linkBox = (
    <div className="gsx-link">
      <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste a Google Sheet link (any owner)" aria-label="Google Sheet link" />
      <button type="button" className="gsx-btn" onClick={useLink} disabled={!!busy || !/docs\.google\.com\/spreadsheets\/d\//.test(link)}>
        {busy === "link" ? "Connecting…" : "Use this sheet"}
      </button>
      <small>
        Share the sheet with <b>{d.google || "the sync Google account"}</b> as Editor first. We add one tab, “Bounty sync” — your other tabs are not touched.
      </small>
    </div>
  );

  return (
    <section id="gsheet" className="ga-card wo-card gsx-panel">
      <h2 className="ga-h2">📗 Google Sheet</h2>
      {!d.google && !q.loading && <p className="gsx-msg is-err">Google is not connected yet — Super Admin → Settings → Connect Google.</p>}
      {!sh ? (
        <>
          <p className="gsx-sub">Keep this campaign in a Google Sheet that updates both ways about every minute.</p>
          <div className="gsx-actions">
            <button type="button" className="gsx-btn" onClick={create} disabled={!!busy || !d.google}>
              {busy === "create" ? "Creating…" : "Create sheet"}
            </button>
            <span className="gsx-or">or</span>
          </div>
          {linkBox}
        </>
      ) : (
        <>
          <div className="gsx-row">
            <span className={`gsx-dot is-${sh.state === "error" ? "err" : sh.sync_on ? "on" : "off"}`} />
            <span className="gsx-mid">
              <strong>{!sh.sync_on ? "Paused" : STATE[sh.state] || sh.state}</strong>
              <small>
                {sh.mode === "linked" ? "Your sheet" : "Created by Bounty"} · last synced {ago(sh.last_sync_at)}
                {d.changes_today ? ` · ${d.changes_today} change${d.changes_today === 1 ? "" : "s"} from the sheet today` : ""}
              </small>
            </span>
            {sh.url && (
              <a className="gsx-btn" href={sh.url} target="_blank" rel="noopener noreferrer">
                Open sheet ↗
              </a>
            )}
          </div>
          {sh.last_error && <p className="gsx-msg is-err">⚠️ {sh.last_error}</p>}
          <div className="gsx-actions">
            <button type="button" className="gsx-btn is-ghost" onClick={syncNow} disabled={!!busy || !sh.sync_on}>
              {busy === "sync" ? "Syncing…" : "Sync now"}
            </button>
            <button type="button" className="gsx-btn is-ghost" onClick={pause} disabled={!!busy}>
              {sh.sync_on ? "Pause sync" : "Resume sync"}
            </button>
            <button type="button" className="gsx-btn is-ghost" onClick={() => setEdit(!edit)} disabled={!!busy}>
              {edit ? "Cancel" : "Change sheet"}
            </button>
          </div>
          {edit && (
            <>
              <div className="gsx-actions">
                <button type="button" className="gsx-btn" onClick={create} disabled={!!busy || !d.google}>
                  {busy === "create" ? "Creating…" : "Create a new sheet"}
                </button>
                <span className="gsx-or">or</span>
              </div>
              {linkBox}
            </>
          )}
          <p className="gsx-help">
            In the sheet, the ✏️ columns go back to Bounty: <b>Courier</b> + <b>Tracking</b>, <b>Delivered</b> (Yes), <b>Post link</b>. <b>Notes</b> stay in the sheet. Other columns come from Bounty.
          </p>
          {(d.log || []).length > 0 && (
            <ul className="gsx-log">
              {(d.log || []).slice(0, 6).map((l, i) => (
                <li key={i} className={l.result === "applied" ? "is-ok" : "is-err"}>
                  <span>{l.result === "applied" ? "✓" : "✕"}</span> {COL[l.col] || l.col}: <b>{l.new || "—"}</b>
                  {l.result !== "applied" && l.message ? ` — ${l.message}` : ""} <i>{ago(l.at)}</i>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {msg && !(!msg.ok && sh && msg.text === sh.last_error) && <p className={`gsx-msg ${msg.ok ? "is-ok" : "is-err"}`}>{msg.ok ? "✓ " : ""}{msg.text}</p>}
      <GsxStyle />
    </section>
  );
}

/** Campaigns list: one small cell. `info` = api.gsheet_list()[campaign id].
 *  No sheet yet → "+ Google Sheet" opens a small box: Create sheet, or paste any Google Sheet link. */
export function SheetCell({ campaignId, campaignName, info, onChange }) {
  const [open, setOpen] = useState(false);
  if (info && info.url) {
    return (
      <span className="gsx-cell">
        <a href={info.url} target="_blank" rel="noopener noreferrer" title={`Last synced ${ago(info.last_sync_at)}`}>
          {info.error ? "⚠️" : "📗"} Google Sheet ↗
        </a>
        <GsxStyle />
      </span>
    );
  }
  if (info) {
    return (
      <span className="gsx-cell">
        <a className="gsx-muted" href={`/vault/campaigns/${campaignId}/overview#gsheet`}>
          {info.state === "error" ? "⚠️ Check sheet" : "⏳ Setting up…"}
        </a>
        <GsxStyle />
      </span>
    );
  }
  return (
    <span className="gsx-cell">
      <button type="button" className="gsx-add" onClick={() => setOpen(true)}>
        + Google Sheet
      </button>
      {open && <SheetDialog campaignId={campaignId} campaignName={campaignName} onClose={() => setOpen(false)} onDone={onChange} />}
      <GsxStyle />
    </span>
  );
}

function SheetDialog({ campaignId, campaignName, onClose, onDone }) {
  const g = useRpc("admin", "api.gsheet_google_status", {});
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    const k = (e) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [busy, onClose]);
  const go = async (kind) => {
    setBusy(kind);
    setMsg(null);
    const r = await rpc("admin", "api.gsheet_set", { p_campaign: campaignId, p_url: kind === "link" ? link.trim() : null });
    if (r.error) {
      setMsg({ ok: false, text: errText(r.error) });
      setBusy("");
      return;
    }
    const w = await runNow(campaignId);
    setBusy("");
    if (w.error) {
      setMsg({ ok: false, text: w.error });
      onDone && onDone();
      return;
    }
    onDone && onDone();
    onClose();
  };
  const connected = !!g.data?.connected;
  const okLink = /docs\.google\.com\/spreadsheets\/d\//.test(link);
  // portal: the list's sticky Action column would otherwise sit above the dim layer
  return createPortal(
    <div className="gsx-dim" onClick={() => !busy && onClose()}>
      <div className="gsx-dlg" role="dialog" aria-modal="true" aria-label="Google Sheet" onClick={(e) => e.stopPropagation()}>
        <div className="gsx-dlg-h">
          <strong>📗 Google Sheet</strong>
          <button type="button" className="gsx-x" onClick={onClose} disabled={!!busy} aria-label="Close">
            ✕
          </button>
        </div>
        {campaignName && <p className="gsx-dlg-c">{campaignName}</p>}
        {!connected && !g.loading && <p className="gsx-msg is-err">Google is not connected yet — Settings → Integrations → Connect Google.</p>}
        <div className="gsx-dlg-b">
          <h4>Create a new sheet</h4>
          <p>Bounty makes the sheet in the Drive of {g.data?.email || "the sync Google account"} and fills it.</p>
          <button type="button" className="gsx-btn" onClick={() => go("create")} disabled={!!busy || !connected}>
            {busy === "create" ? "Creating…" : "Create sheet"}
          </button>
        </div>
        <div className="gsx-dlg-or">
          <span>or</span>
        </div>
        <div className="gsx-dlg-b">
          <h4>Use an existing sheet</h4>
          <p>
            Share it with <b>{g.data?.email || "the sync Google account"}</b> as Editor first. We add one tab, “Bounty sync” — other tabs are not touched.
          </p>
          <div className="gsx-link">
            <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste the Google Sheet link" aria-label="Google Sheet link" />
            <button type="button" className="gsx-btn" onClick={() => go("link")} disabled={!!busy || !connected || !okLink}>
              {busy === "link" ? "Connecting…" : "Link sheet"}
            </button>
          </div>
        </div>
        {msg && <p className={`gsx-msg ${msg.ok ? "is-ok" : "is-err"}`}>{msg.text}</p>}
      </div>
      <GsxStyle />
    </div>,
    document.body
  );
}

function GsxStyle() {
  return (
    <style>{`
      .gsx-card { border: 1px solid var(--ad-line, #e6e1d4); border-radius: 14px; padding: 16px 18px; background: var(--ad-card, #fff); margin: 12px 0; }
      .gsx-row { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
      .gsx-panel .gsx-row { margin-top: 6px; }
      .gsx-ic { font-size: 22px; }
      .gsx-mid { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
      .gsx-mid small { color: var(--ad-muted, #6b6253); line-height: 1.4; }
      .gsx-btn { flex-shrink: 0; height: 34px; padding: 0 14px; border-radius: 9px; border: 1px solid #123524; background: #123524; color: #fff; font-weight: 700; font-size: 13px; cursor: pointer; display: inline-flex; align-items: center; text-decoration: none; }
      .gsx-btn.is-ghost { background: transparent; color: #123524; }
      .gsx-btn:disabled { opacity: .5; cursor: default; }
      .gsx-msg { margin: 10px 0 0; font-size: 13px; font-weight: 600; }
      .gsx-msg.is-ok { color: #2f7a4b; }
      .gsx-msg.is-err { color: var(--ad-red, #b3261e); }
      .gsx-sub, .gsx-help { margin: 6px 0 10px; font-size: 13px; color: var(--ad-muted, #6b6253); line-height: 1.45; }
      .gsx-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 14px 0; }
      .gsx-or { font-size: 12px; color: var(--ad-muted, #6b6253); }
      .gsx-link { display: grid; grid-template-columns: 1fr auto; gap: 10px; margin-top: 4px; }
      .gsx-link input { height: 34px; border: 1px solid var(--ad-line, #e6e1d4); border-radius: 9px; padding: 0 10px; font-size: 13px; min-width: 0; }
      .gsx-link small { grid-column: 1 / -1; color: var(--ad-muted, #6b6253); font-size: 12px; line-height: 1.4; }
      @media (max-width: 560px) { .gsx-link { grid-template-columns: 1fr; } .gsx-link .gsx-btn { justify-content: center; } .gsx-row .gsx-btn { width: 100%; justify-content: center; } }
      .gsx-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
      .gsx-dot.is-on { background: #2f8a55; box-shadow: 0 0 0 3px rgba(47, 138, 85, .18); }
      .gsx-dot.is-off { background: #b9b2a3; }
      .gsx-dot.is-err { background: #c0392b; }
      .gsx-log { list-style: none; margin: 12px 0 0; padding: 0; display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; }
      .gsx-log li i { color: var(--ad-muted, #6b6253); font-style: normal; margin-left: 4px; }
      .gsx-log li.is-ok span { color: #2f7a4b; font-weight: 800; }
      .gsx-log li.is-err span { color: var(--ad-red, #b3261e); font-weight: 800; }
      .gsx-cell { display: flex; align-items: center; gap: 6px; margin-top: 6px; font-size: 12.5px; white-space: nowrap; }
      .gsx-cell a { color: #1d6b3e; font-weight: 700; text-decoration: none; }
      .gsx-muted { color: var(--ad-muted, #6b6253); }
      .gsx-add { display: inline-block; border: 1px dashed #9aa79c; border-radius: 7px; padding: 3px 9px; font-size: 11.5px; font-weight: 700; color: #123524 !important; text-decoration: none; cursor: pointer; background: transparent; }
      .gsx-dim { position: fixed; inset: 0; z-index: 1000; background: rgba(20, 24, 20, .38); display: flex; align-items: center; justify-content: center; padding: 20px; white-space: normal; }
      .gsx-dlg { width: 100%; max-width: 460px; background: var(--ad-card, #fff); border-radius: 16px; padding: 20px 22px 22px; box-shadow: 0 20px 50px rgba(0, 0, 0, .22); text-align: left; }
      .gsx-dlg-h { display: flex; align-items: center; justify-content: space-between; font-size: 16px; }
      .gsx-dlg-c { margin: 4px 0 0; font-size: 13px; color: var(--ad-muted, #6b6253); }
      .gsx-dlg-b { margin-top: 16px; }
      .gsx-dlg-b h4 { margin: 0 0 4px; font-size: 14px; }
      .gsx-dlg-b p { margin: 0 0 10px; font-size: 12.5px; line-height: 1.45; color: var(--ad-muted, #6b6253); }
      .gsx-dlg-or { display: flex; align-items: center; gap: 10px; margin: 18px 0 0; color: var(--ad-muted, #6b6253); font-size: 12px; }
      .gsx-dlg-or::before, .gsx-dlg-or::after { content: ""; flex: 1; height: 1px; background: var(--ad-line, #e6e1d4); }
      .gsx-x { border: 0; background: transparent; font-size: 16px; cursor: pointer; color: var(--ad-muted, #6b6253); padding: 4px 6px; }
    `}</style>
  );
}
