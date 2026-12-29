"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import BrandPanel, { useBrand } from "@/components/admin/brand/BrandPanel";
import { rpc, useRpc, errText } from "@/lib/supabase";

const LABEL = {
  ads_turned_on: "Ads switched ON",
  ads_turned_off: "Ads switched OFF",
  setup_saved: "Facebook / ad account set up",
  disconnected: "Facebook disconnected",
  access_given: "Gave Ads access to",
  access_removed: "Removed Ads access from",
  campaign_created: "Created campaign",
  paused: "Paused",
  turned_on: "Turned on",
  budget_changed: "Changed budget",
  renamed: "Renamed",
  duplicated: "Duplicated",
  deleted: "Deleted",
  audience_created: "Created audience",
  audience_deleted: "Deleted audience",
  video_uploaded: "Uploaded video",
};
const when = (t) => new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/** /vault/brands/[id]/ads — Super Admin: is brand ke liye Ads on / off, setup, team access, poori history */
export default function BrandAdsPage() {
  const { id } = useParams();
  return (
    <BrandPanel id={id}>
      <BrandAds />
    </BrandPanel>
  );
}

function BrandAds() {
  const { b } = useBrand();
  const A = useRpc("admin", "api.admin_brand_ads", { p_brand: b.brand_id }, { skip: !b.brand_id });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [sure, setSure] = useState(false);
  const d = A.data;
  const flip = async () => {
    const to = !d.enabled;
    if (!sure) {
      setSure(true);
      setTimeout(() => setSure(false), 4000);
      return setMsg(to ? `Tap again to switch Ads ON for ${b.name} — their admins can then connect Facebook and run their own ads.` : `Tap again to switch Ads OFF for ${b.name} — they won't be able to open Ads in their panel (ads already running on Facebook keep running).`);
    }
    setSure(false);
    setBusy(true);
    setMsg("");
    const r = await rpc("admin", "api.admin_brand_ads_set", { p_brand: b.brand_id, p_on: to });
    setBusy(false);
    if (r.error) return setMsg(errText(r.error));
    setMsg(to ? "Ads switched on" : "Ads switched off");
    A.reload(true);
  };
  if (A.loading) return <p className="bads-muted">Loading…</p>;
  if (A.error) return <p className="bads-err">{errText(A.error)}</p>;
  const S = d.setup;
  return (
    <div className="bads">
      <section className="bads-card">
        <div className="bads-head">
          <div>
            <h3>Meta Ads (Facebook &amp; Instagram)</h3>
            <p className="bads-muted">When on, this brand&apos;s admins see <b>Meta Ads</b> in their panel: connect Facebook, create ads with full targeting, manage budgets and see insights. Meta bills the brand directly.</p>
          </div>
          <button type="button" className={`ga-btn ${d.enabled ? "ga-btn--ghost" : ""}`} disabled={busy} onClick={flip}>
            {sure ? "Tap again to confirm" : d.enabled ? "Switch Meta Ads off" : "Switch Meta Ads on"}
          </button>
        </div>
        <p className={`bads-state ${d.enabled ? "is-on" : ""}`}>{d.enabled ? "● Meta Ads are ON for this brand" : "○ Meta Ads are OFF for this brand"}</p>
        {msg && <p className="bads-ok">{msg}</p>}
      </section>

      <section className="bads-card">
        <h3>Meta connection</h3>
        {S ? (
          <div className="bads-grid">
            <div><span>Connected by</span><b>{S.connected_by_name || "—"}</b></div>
            <div><span>Ad account</span><b>{S.account_name || S.account_id}</b><small>{S.account_id} · {S.currency}</small></div>
            <div><span>Facebook Page</span><b>{S.page_name || "—"}</b></div>
            <div><span>Instagram</span><b>{S.ig_username ? `@${S.ig_username}` : "—"}</b></div>
            <div><span>Pixel</span><b>{S.pixel_name || "—"}</b></div>
            <div><span>Last changed</span><b>{S.updated_at ? when(S.updated_at) : "—"}</b></div>
          </div>
        ) : (
          <p className="bads-muted">Not connected yet{d.enabled ? " — the brand connects Facebook from Meta Ads → Setup." : "."}</p>
        )}
      </section>

      <section className="bads-card">
        <h3>Team access</h3>
        <p className="bads-muted">The brand&apos;s admin decides which of their logins can use Meta Ads.</p>
        <table className="bads-table">
          <thead><tr><th>Login</th><th>Role</th><th>Meta Ads access</th></tr></thead>
          <tbody>
            {(d.team || []).map((m, i) => (
              <tr key={i}><td><b>{m.name || "—"}</b> <small>{m.email}</small></td><td>{m.role === "owner" ? "Admin" : m.role}</td><td>{m.access ? "Yes" : "No"}</td></tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="bads-card">
        <h3>History</h3>
        {!(d.log || []).length ? <p className="bads-muted">No Meta Ads activity yet.</p> : (
          <table className="bads-table">
            <thead><tr><th>When</th><th>Who</th><th>What</th><th>Details</th></tr></thead>
            <tbody>
              {d.log.map((l, i) => (
                <tr key={i}>
                  <td>{when(l.at)}</td>
                  <td><b>{l.who}</b></td>
                  <td>{LABEL[l.action] || l.action} {l.name ? <b>{l.name}</b> : null}</td>
                  <td className="bads-d">{Object.entries(l.details || {}).filter(([, v]) => v != null && v !== "").map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`).join(" · ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <style>{`
        .bads { display: flex; flex-direction: column; gap: 18px; padding-top: 6px; }
        .bads-card { padding: 22px 24px; border-radius: 16px; border: 1px solid var(--ad-line, #e6e8f0); background: #fff; }
        .bads-card h3 { margin: 0 0 6px; font-size: 16px; font-weight: 800; color: var(--ad-ink); }
        .bads-head { display: flex; justify-content: space-between; gap: 18px; align-items: flex-start; flex-wrap: wrap; }
        .bads-head > div { flex: 1; min-width: 260px; }
        .bads-muted { margin: 0; font-size: 13px; line-height: 1.6; color: var(--ad-muted, #7a8099); }
        .bads-state { margin: 14px 0 0; font-size: 13.5px; font-weight: 700; color: #7a8099; }
        .bads-state.is-on { color: #15803d; }
        .bads-ok { margin: 10px 0 0; font-size: 13px; font-weight: 600; color: #4b3fd6; }
        .bads-err { color: #b42318; font-size: 13px; }
        .bads-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; margin-top: 10px; }
        .bads-grid div { display: flex; flex-direction: column; gap: 3px; padding: 14px; border-radius: 12px; background: #fafbff; border: 1px solid #eef0f5; }
        .bads-grid span { font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #9aa0b4; }
        .bads-grid b { font-size: 14px; color: var(--ad-ink); word-break: break-word; }
        .bads-grid small { font-size: 12px; color: #7a8099; }
        .bads-table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13px; }
        .bads-table th { text-align: left; padding: 10px 12px; background: #fafbff; color: #6b7280; font-weight: 700; font-size: 12px; border-bottom: 1px solid #eef0f5; }
        .bads-table td { padding: 11px 12px; border-bottom: 1px solid #f1f2f7; vertical-align: top; }
        .bads-table small { color: #9aa0b4; }
        .bads-d { color: #6b7280; font-size: 12.5px; }
      `}</style>
    </div>
  );
}
