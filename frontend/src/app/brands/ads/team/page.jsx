"use client";

import { useState } from "react";
import AdsFrame from "@/components/brands/AdsFrame";
import { useToast } from "@/components/brands/BrandStates";
import { adsTeamSet, ROLE_LABEL } from "@/services/brand";

/** /brands/ads/team — brand admin: kis login ko Ads access (owner / admin ko hamesha) */
export default function AdsTeam() {
  return <AdsFrame title="Team access" needSetup={false}>{(me, reload) => <Team me={me} reload={reload} />}</AdsFrame>;
}

function Team({ me, reload }) {
  const [busy, setBusy] = useState("");
  const [toast, say] = useToast();
  if (!me.manager) return <p className="mta-err">Only your brand&apos;s admin can change who has Ads access.</p>;
  const set = async (m, on) => {
    setBusy(m.member_id);
    const r = await adsTeamSet(m.member_id, on);
    setBusy("");
    if (r.error) return say(r.error.message);
    say(on ? `${m.name || m.email} can now use Ads` : `Ads access removed for ${m.name || m.email}`);
    reload();
  };
  return (
    <div className="br-card mta-sec">
      <h3>Who can use Ads</h3>
      <p className="mta-hint">Admins always have access. Give or remove access for the rest of your team — every change is saved in Activity. View-only logins can see Ads but can&apos;t change anything.</p>
      <div className="br-table-wrap">
        <table className="br-table">
          <thead><tr><th>Login</th><th>Role</th><th>Ads access</th><th>Given by</th><th></th></tr></thead>
          <tbody>
            {(me.team || []).map((m) => (
              <tr key={m.member_id}>
                <td><b>{m.name || "—"}</b><br /><small className="at-sub">{m.email}</small></td>
                <td>{ROLE_LABEL[m.role] || m.role}</td>
                <td><span className={`mta-pill ${m.access ? "is-on" : ""}`}>{m.always ? "Always (admin)" : m.access ? (m.role === "viewer" ? "Can view" : "Yes") : "No"}</span></td>
                <td>{m.always ? "—" : m.added_by ? `${m.added_by} · ${new Date(m.added_at).toLocaleDateString("en-IN", { dateStyle: "medium" })}` : "—"}</td>
                <td>
                  {!m.always && (
                    <button type="button" className={`br-btn br-btn--sm ${m.access ? "br-btn--ghost" : "br-btn--primary"}`} disabled={busy === m.member_id} onClick={() => set(m, !m.access)}>
                      {m.access ? "Remove access" : "Give access"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {toast}
      <style>{`.at-sub { color: var(--br-faint); font-size: 12px; }`}</style>
    </div>
  );
}
