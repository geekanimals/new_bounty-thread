"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { rpc, useRpc, invoke, errText } from "@/lib/supabase";

/**
 * 📗 Google Sheets sync — four sheets per campaign (Manager, Client, Agency, Courier), each its own Google file, tab "Bounty sync".
 *  • GoogleConnectCard — Settings: connect the account from GOOGLE_SYNC_EMAIL (once).
 *  • CampaignSheetPanel — campaign Overview: per sheet Create / paste any sheet link / Open / Share by email; Sync all, Pause, recent changes.
 *  • SheetCell — campaigns list: open the sheet(s), or "+ Google Sheet" → pick the sheet type → Create / paste a link.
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
const COL = { courier: "Courier / tracking", delivered: "Delivered", post_link: "Post link", creator_ok: "Creator OK?", video_ok: "Video OK?" };
const STATE = { create_pending: "Creating…", link_pending: "Connecting…", ready: "Syncing", error: "Needs attention" };
const ROLES = [
  { k: "manager", label: "Manager", who: "Your team", info: "Everything. ✏️ Courier + Tracking, Delivered, Post link, Notes." },
  { k: "client", label: "Client", who: "The brand", info: "Creator, Instagram, followers, status, video, post — no phone or address. ✏️ Creator OK? (Approve / Reject), Video OK? (Approve / Changes needed), Reason, Notes." },
  { k: "agency", label: "Agency", who: "Partner agency", info: "Same as the Client sheet: everything needed to approve creators and videos — no phone or address." },
  { k: "courier", label: "Courier", who: "Courier partner", info: "Creators with a confirmed address: name, phone, address, PIN. ✏️ Courier + Tracking, Delivered, Notes." },
];
const roleLabel = (k) => (ROLES.find((r) => r.k === k) || {}).label || k;
const isLink = (v) => /docs\.google\.com\/spreadsheets\/d\//.test(v || "");

/** after Create / link / Sync now: run the worker right away (it also runs every minute on its own),
 *  then read that sheet's real state back — returns { error } if it could not be opened/written. */
async function runNow(campaignId, role = "manager") {
  const w = await invoke("admin", "campaign-sheets", { action: "run", campaign_id: campaignId });
  const st = await rpc("admin", "api.gsheet_status", { p_campaign: campaignId });
  const sh = ((st.data && st.data.sheets) || []).find((x) => x.role === role);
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
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const ready = !!q.data;
  useEffect(() => {
    // from the campaigns list → bring this panel into view once it has drawn
    if (!ready || typeof window === "undefined" || window.location.hash !== "#gsheet") return;
    const t = setTimeout(() => document.getElementById("gsheet")?.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
    return () => clearTimeout(t);
  }, [ready]);
  if (skip) return null;
  const d = q.data || {};
  const sheets = d.sheets || [];
  const any = sheets.length > 0;
  const allOn = sheets.every((s) => s.sync_on);
  const refresh = async () => {
    await q.reload();
    // the worker may still be finishing (or the minute job picked it up) — refresh again shortly
    setTimeout(() => q.reload(), 8000);
    setTimeout(() => q.reload(), 20000);
  };
  const act = async (k, fn, args, okText, role) => {
    setBusy(k);
    setMsg(null);
    const r = await rpc("admin", fn, args);
    if (r.error) {
      setMsg({ ok: false, text: errText(r.error) });
      setBusy("");
      return false;
    }
    const w = await runNow(campaignId, role || "manager");
    if (w.error) setMsg({ ok: false, text: w.error, role });
    else if (w.pending) setMsg({ ok: true, text: "Started — it will finish within a minute." });
    else setMsg({ ok: true, text: okText });
    await refresh();
    setBusy("");
    return !w.error;
  };
  const syncNow = () => act("sync", "api.gsheet_sync_now", { p_campaign: campaignId }, "Synced.");
  const pause = () => act("pause", "api.gsheet_pause", { p_campaign: campaignId, p_on: !allOn }, allOn ? "Sync paused." : "Sync is on again.");

  return (
    <section id="gsheet" className="ga-card wo-card gsx-panel">
      <h2 className="ga-h2">📗 Google Sheets</h2>
      {!d.google && !q.loading && <p className="gsx-msg is-err">Google is not connected yet — Super Admin → Settings → Connect Google.</p>}
      <p className="gsx-sub">
        Four separate sheets, each synced with Bounty both ways about every minute. Only the ✏️ columns go back to Bounty — every other column comes from Bounty.
      </p>
      <div className="gsx-roles">
        {ROLES.map((r) => (
          <SheetRoleRow
            key={r.k}
            role={r}
            sheet={sheets.find((s) => s.role === r.k)}
            google={d.google}
            busy={busy}
            setBusy={setBusy}
            campaignId={campaignId}
            act={act}
            setMsg={setMsg}
            refresh={refresh}
          />
        ))}
      </div>
      {any && (
        <div className="gsx-actions">
          <button type="button" className="gsx-btn is-ghost" onClick={syncNow} disabled={!!busy || !allOn}>
            {busy === "sync" ? "Syncing…" : "Sync all now"}
          </button>
          <button type="button" className="gsx-btn is-ghost" onClick={pause} disabled={!!busy}>
            {allOn ? "Pause sync" : "Resume sync"}
          </button>
          {d.changes_today ? <small className="gsx-muted">{d.changes_today} change{d.changes_today === 1 ? "" : "s"} from the sheets today</small> : null}
        </div>
      )}
      {(d.log || []).length > 0 && (
        <ul className="gsx-log">
          {(d.log || []).slice(0, 8).map((l, i) => (
            <li key={i} className={l.result === "applied" ? "is-ok" : "is-err"}>
              <span>{l.result === "applied" ? "✓" : "✕"}</span> <em>{roleLabel(l.role || "manager")}</em> · {COL[l.col] || l.col}: <b>{l.new || "—"}</b>
              {l.result !== "applied" && l.message ? ` — ${l.message}` : ""} <i>{ago(l.at)}</i>
            </li>
          ))}
        </ul>
      )}
      {msg && !(!msg.ok && msg.role && (sheets.find((s) => s.role === msg.role) || {}).last_error === msg.text) && (
        <p className={`gsx-msg ${msg.ok ? "is-ok" : "is-err"}`}>
          {msg.ok ? "✓ " : ""}
          {msg.text}
        </p>
      )}
      <GsxStyle />
    </section>
  );
}

/** one sheet type in the campaign panel: Create / Link, or Open + Share + Change */
function SheetRoleRow({ role, sheet, google, busy, setBusy, campaignId, act, setMsg, refresh }) {
  const [open, setOpen] = useState(""); // "" | "link" | "share"
  const [link, setLink] = useState("");
  const [email, setEmail] = useState("");
  const k = role.k;
  const create = async () => {
    if (await act("create:" + k, "api.gsheet_set", { p_campaign: campaignId, p_url: null, p_role: k }, `${role.label} sheet created and filled.`, k)) setOpen("");
  };
  const useLink = async () => {
    if (await act("link:" + k, "api.gsheet_set", { p_campaign: campaignId, p_url: link.trim(), p_role: k }, `${role.label} sheet connected and filled.`, k)) {
      setOpen("");
      setLink("");
    }
  };
  const share = async () => {
    setBusy("share:" + k);
    setMsg(null);
    const r = await invoke("admin", "campaign-sheets", { action: "share", campaign_id: campaignId, role: k, email: email.trim() });
    setBusy("");
    if (r.error || r.data?.error) {
      setMsg({ ok: false, text: r.data?.error || errText(r.error) });
      return;
    }
    setMsg({ ok: true, text: `${role.label} sheet shared with ${email.trim()} (Editor). Google emails them the link.` });
    setEmail("");
    setOpen("");
    refresh();
  };
  const st = sheet ? (sheet.state === "error" ? "err" : sheet.sync_on ? "on" : "off") : "none";
  return (
    <div className={`gsx-role is-${st}`}>
      <div className="gsx-role-top">
        <span className={`gsx-dot is-${st === "none" ? "off" : st}`} />
        <span className="gsx-mid">
          <strong>
            {role.label} <span className="gsx-who">· {role.who}</span>
          </strong>
          <small>
            {sheet
              ? `${!sheet.sync_on ? "Paused" : STATE[sheet.state] || sheet.state} · ${sheet.mode === "linked" ? "your sheet" : "created by Bounty"} · synced ${ago(sheet.last_sync_at)}`
              : role.info}
          </small>
        </span>
        <span className="gsx-role-btns">
          {sheet ? (
            <>
              {sheet.url && (
                <a className="gsx-btn" href={sheet.url} target="_blank" rel="noopener noreferrer">
                  Open ↗
                </a>
              )}
              {sheet.mode === "created" && sheet.state === "ready" && (
                <button type="button" className="gsx-btn is-ghost" onClick={() => setOpen(open === "share" ? "" : "share")} disabled={!!busy}>
                  Share
                </button>
              )}
              <button type="button" className="gsx-btn is-ghost" onClick={() => setOpen(open === "change" ? "" : "change")} disabled={!!busy}>
                {open === "change" ? "Cancel" : "Change"}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="gsx-btn" onClick={create} disabled={!!busy || !google}>
                {busy === "create:" + k ? "Creating…" : "Create"}
              </button>
              <button type="button" className="gsx-btn is-ghost" onClick={() => setOpen(open === "link" ? "" : "link")} disabled={!!busy || !google}>
                {open === "link" ? "Cancel" : "Link sheet"}
              </button>
            </>
          )}
        </span>
      </div>
      {sheet && sheet.last_error && <p className="gsx-msg is-err">⚠️ {sheet.last_error}</p>}
      {sheet && (sheet.shared_with || []).length > 0 && <p className="gsx-shared">Shared with {(sheet.shared_with || []).join(", ")}</p>}
      {open === "share" && (
        <div className="gsx-drawer">
          <div className="gsx-dr-h">Share this sheet</div>
          <div className="gsx-link">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={`${role.who} email`} aria-label={`Share the ${role.label} sheet with`} />
          <button type="button" className="gsx-btn" onClick={share} disabled={!!busy || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())}>
            {busy === "share:" + k ? "Sharing…" : "Share"}
          </button>
          <small>They get Editor access and an email from Google. They should edit only the ✏️ columns.</small>
          </div>
        </div>
      )}
      {(open === "link" || open === "change") && (
        <div className="gsx-drawer">
          {open === "change" && (
            <>
              <div className="gsx-dr-h">Start a fresh sheet</div>
              <div>
                <button type="button" className="gsx-btn" onClick={create} disabled={!!busy || !google}>
                  {busy === "create:" + k ? "Creating…" : "Create a new sheet"}
                </button>
              </div>
              <div className="gsx-dlg-or">or</div>
            </>
          )}
          <div className="gsx-dr-h">Link a sheet you already have</div>
          <div className="gsx-link">
            <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste Google Sheet link" aria-label={`${role.label} sheet link`} />
            <button type="button" className="gsx-btn" onClick={useLink} disabled={!!busy || !isLink(link)}>
              {busy === "link:" + k ? "Connecting…" : "Use this sheet"}
            </button>
            <small>
              Share it with <b>{google || "the sync Google account"}</b> as Editor first. We add one tab, “Bounty sync” — other tabs are not touched.
            </small>
          </div>
        </div>
      )}
    </div>
  );
}

/** Campaigns list: one small cell. `info` = api.gsheet_list()[campaign id].
 *  No sheet yet → "+ Google Sheet". With sheets → "📗 N sheets ↗" (opens the campaign's sheet panel) and "+" for the missing ones. */
export function SheetCell({ campaignId, campaignName, info, onChange }) {
  const [open, setOpen] = useState(false);
  const have = Object.keys((info && info.sheets) || {});
  const err = have.some((r) => info.sheets[r].error);
  return (
    <span className="gsx-cell">
      {have.length === 0 ? (
        <button type="button" className="gsx-add" onClick={() => setOpen(true)}>
          + Google Sheet
        </button>
      ) : (
        <>
          {have.length === 1 && info.sheets[have[0]].url ? (
            <a href={info.sheets[have[0]].url} target="_blank" rel="noopener noreferrer" title={`${roleLabel(have[0])} sheet`}>
              {err ? "⚠️" : "📗"} {roleLabel(have[0])} sheet ↗
            </a>
          ) : (
            <a href={`/vault/campaigns/${campaignId}/overview#gsheet`} title={have.map(roleLabel).join(", ")}>
              {err ? "⚠️" : "📗"} {have.length} sheets
            </a>
          )}
          {have.length < 4 && (
            <button type="button" className="gsx-add gsx-add-sm" onClick={() => setOpen(true)} aria-label="Add another Google Sheet">
              +
            </button>
          )}
        </>
      )}
      {open && <SheetDialog campaignId={campaignId} campaignName={campaignName} have={have} onClose={() => setOpen(false)} onDone={onChange} />}
      <GsxStyle />
    </span>
  );
}

function SheetDialog({ campaignId, campaignName, have = [], onClose, onDone }) {
  const g = useRpc("admin", "api.gsheet_google_status", {});
  const free = ROLES.filter((r) => !have.includes(r.k));
  const [role, setRole] = useState((free[0] || ROLES[0]).k);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    const k = (e) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [busy, onClose]);
  const r = ROLES.find((x) => x.k === role) || ROLES[0];
  const go = async (kind) => {
    setBusy(kind);
    setMsg(null);
    const res = await rpc("admin", "api.gsheet_set", { p_campaign: campaignId, p_url: kind === "link" ? link.trim() : null, p_role: role });
    if (res.error) {
      setMsg({ ok: false, text: errText(res.error) });
      setBusy("");
      return;
    }
    const w = await runNow(campaignId, role);
    setBusy("");
    onDone && onDone();
    if (w.error) {
      setMsg({ ok: false, text: w.error });
      return;
    }
    onClose();
  };
  const connected = !!g.data?.connected;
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
        <div className="gsx-seg" role="tablist" aria-label="Sheet type">
          {ROLES.map((x) => (
            <button
              key={x.k}
              type="button"
              role="tab"
              aria-selected={role === x.k}
              className={role === x.k ? "is-on" : ""}
              disabled={have.includes(x.k) || !!busy}
              title={have.includes(x.k) ? "Already added" : x.who}
              onClick={() => setRole(x.k)}
            >
              {x.label}
              {have.includes(x.k) ? " ✓" : ""}
            </button>
          ))}
        </div>
        <p className="gsx-dlg-info">
          <b>{r.who}:</b> {r.info}
        </p>
        <div className="gsx-dlg-b">
          <h4>Create a new sheet</h4>
          <p>Bounty makes the {r.label} sheet in the Drive of {g.data?.email || "the sync Google account"} and fills it.</p>
          <button type="button" className="gsx-btn" onClick={() => go("create")} disabled={!!busy || !connected || have.includes(role)}>
            {busy === "create" ? "Creating…" : `Create ${r.label} sheet`}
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
            <button type="button" className="gsx-btn" onClick={() => go("link")} disabled={!!busy || !connected || !isLink(link) || have.includes(role)}>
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
      .gsx-roles { display: flex; flex-direction: column; gap: 12px; margin: 14px 0 6px; }
      .gsx-role { border: 1px solid var(--ad-line, #e6e1d4); border-radius: 12px; padding: 14px 16px; background: var(--ad-card, #fff); }
      .gsx-role.is-err { border-color: rgba(192, 57, 43, .35); }
      .gsx-role-top { display: grid; grid-template-columns: 10px 1fr; align-items: start; gap: 10px 12px; }
      .gsx-role-top .gsx-dot { margin-top: 5px; }
      .gsx-role-btns { grid-column: 1 / -1; display: flex; gap: 8px; flex-wrap: wrap; margin-top: 2px; }
      .gsx-role .gsx-link { margin-top: 10px; }
      .gsx-drawer { margin-top: 14px; padding: 14px 16px 16px; border: 1px solid var(--ad-line, #e6e1d4); border-radius: 10px; background: #f8f6f0; display: flex; flex-direction: column; gap: 10px; }
      .gsx-role .gsx-drawer .gsx-link { margin-top: 0; }
      .gsx-dr-h { font-size: 12.5px; font-weight: 800; color: #123524; }
      .gsx-drawer .gsx-dlg-or { margin: 4px 0; }
      .gsx-drawer .gsx-link input { background: #fff; height: 36px; }
      .gsx-drawer .gsx-link .gsx-btn { height: 36px; }
      .gsx-drawer .gsx-link small { margin-top: 2px; }
      .gsx-role .gsx-actions { margin: 10px 0 0; }
      .gsx-who { font-weight: 500; color: var(--ad-muted, #6b6253); font-size: 12.5px; }
      .gsx-shared { margin: 8px 0 0; font-size: 12px; color: var(--ad-muted, #6b6253); }
      .gsx-log em { font-style: normal; font-weight: 700; color: #123524; }
      .gsx-add-sm { padding: 2px 8px !important; }
      .gsx-seg { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 14px; }
      .gsx-seg button { flex: 1 1 auto; height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--ad-line, #e6e1d4); background: transparent; font-size: 12.5px; font-weight: 700; color: #123524; cursor: pointer; }
      .gsx-seg button.is-on { background: #123524; color: #fff; border-color: #123524; }
      .gsx-seg button:disabled { opacity: .45; cursor: default; }
      .gsx-dlg-info { margin: 10px 0 0; font-size: 12.5px; line-height: 1.45; color: var(--ad-muted, #6b6253); }
      @media (max-width: 560px) { .gsx-role-btns .gsx-btn { flex: 1; justify-content: center; } }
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
