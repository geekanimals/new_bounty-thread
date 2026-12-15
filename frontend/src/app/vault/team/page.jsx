"use client";

/**
 * 👥 Team — Super Admin ke liye:
 *  - Leaderboard: kaun kitne campaigns chala raha hai, kitna kaam (actions) kiya
 *  - Campaign manager add karo (Manvi, Prachi…) — naya login yahin se banta hai, ya pehle se bana login jodo
 *  - Manager band / chalu
 * Manager ko ye page nahi dikhta (AdminShell use My campaigns par bhej deta hai).
 */
import { useState } from "react";
import { createClient } from "@supabase/supabase-js";
import AdminShell, { useAdmin } from "@/components/admin/AdminShell";
import { PageHead } from "@/components/admin/ui";
import { ago } from "@/components/admin/CampaignTeam";
import { rpc, useRpc, errText, SUPABASE_URL, SUPABASE_KEY } from "@/lib/supabase";

const initial = (n) => (String(n || "?").trim()[0] || "?").toUpperCase();
const okEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || "").trim());

export default function TeamPage() {
  return (
    <AdminShell>
      <Team />
    </AdminShell>
  );
}

function Team() {
  const me = useAdmin();
  const q = useRpc("admin", "api.staff_list", {}, { skip: me?.super !== true, refreshMs: 60000 });
  const [f, setF] = useState({ name: "", email: "", pass: "" });
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const rows = Array.isArray(q.data) ? q.data : [];
  const managers = rows.filter((r) => r.kind === "manager");
  const ranked = [...rows].sort((a, b) => b.actions_30d - a.actions_30d || b.campaigns_lead - a.campaigns_lead);
  const top = ranked[0];

  const add = async () => {
    const email = f.email.trim().toLowerCase();
    if (!okEmail(email)) return setMsg({ ok: false, t: "Enter a valid email." });
    setBusy("add");
    setMsg(null);
    // 1) pehle se login hai? seedha manager banao
    let r = await rpc("admin", "api.staff_add", { p_email: email, p_name: f.name.trim() || null });
    if (r.error && /No login with this email/i.test(r.error.message || "")) {
      // 2) naya login banao (alag client — aapka Super Admin login nahi chhedta)
      if (f.pass.length < 8) {
        setBusy("");
        return setMsg({ ok: false, t: "This email has no login yet — set a temporary password (8+ characters) to create it." });
      }
      const tmp = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "geek-staff-signup" } });
      const s = await tmp.auth.signUp({ email, password: f.pass, options: { data: { full_name: f.name.trim(), role: "manager", org_name: "Geek Creative Agency team" } } });
      if (s.error) {
        setBusy("");
        return setMsg({ ok: false, t: s.error.message });
      }
      r = await rpc("admin", "api.staff_add", { p_email: email, p_name: f.name.trim() || null });
      if (!r.error) {
        setBusy("");
        setF({ name: "", email: "", pass: "" });
        q.reload();
        return setMsg({ ok: true, t: `Login created for ${email}. Share the temporary password with them — they sign in at /vault and can change it from the profile menu.` });
      }
    }
    setBusy("");
    if (r.error) return setMsg({ ok: false, t: errText(r.error) });
    setF({ name: "", email: "", pass: "" });
    q.reload();
    setMsg({ ok: true, t: `${email} is now a campaign manager. They sign in at /vault with their existing password.` });
  };

  const toggle = async (row) => {
    setBusy(row.member_id);
    const r = await rpc("admin", "api.staff_set_active", { p_member: row.member_id, p_active: !row.active });
    setBusy("");
    if (r.error) return setMsg({ ok: false, t: errText(r.error) });
    q.reload();
  };

  return (
    <>
      <PageHead title="Team" sub="Who manages which campaigns, and how much work each person has done." />

      <div className="tm-stats">
        <div className="ga-card tm-stat">
          <small>Campaign managers</small>
          <b>{managers.filter((m) => m.active).length}</b>
          <span>{managers.filter((m) => !m.active).length ? `${managers.filter((m) => !m.active).length} switched off` : "all active"}</span>
        </div>
        <div className="ga-card tm-stat">
          <small>Campaigns with a manager</small>
          <b>{managers.reduce((n, m) => n + (m.campaigns_lead || 0), 0)}</b>
          <span>as lead</span>
        </div>
        <div className="ga-card tm-stat">
          <small>Most active (30 days)</small>
          <b className="tm-stat__name">{top ? String(top.name).split(" ")[0] : "—"}</b>
          <span>{top ? `${top.actions_30d} actions` : "no actions yet"}</span>
        </div>
      </div>

      <section className="ga-card tm-card">
        <div className="tm-h">
          <div>
            <h2 className="ga-h2">🏆 Leaderboard</h2>
            <p className="ga-h2-sub">7 days / 30 days = actions: every creator stage or campaign change they made (approve, ship, review, pay…).</p>
          </div>
        </div>
        <div className="ga-table-wrap tm-wrap">
          <table className="ga-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Person</th>
                <th title="Campaigns they lead">Lead</th>
                <th title="Campaigns they help on">Helping</th>
                <th title="Their campaigns running now">Live</th>
                <th title="Their campaigns completed">Done</th>
                <th title="Campaigns they changed something in, last 30 days">Worked on</th>
                <th>7 days</th>
                <th>30 days</th>
                <th>Last active</th>
                <th>Access</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((r, i) => (
                <tr key={r.member_id} className={r.active ? "" : "is-off"}>
                  <td className="tm-rank">{i === 0 && r.actions_30d ? "🥇" : i === 1 && r.actions_30d ? "🥈" : i === 2 && r.actions_30d ? "🥉" : i + 1}</td>
                  <td>
                    <span className="tm-person">
                      <i className="ga-av">{initial(r.name)}</i>
                      <span>
                        <b>{r.name}</b>
                        <small>{r.email}</small>
                        <span className={`ga-badge tm-role ${r.kind === "super" ? "ga-badge--violet" : "ga-badge--blue"}`}>{r.kind === "super" ? "Super Admin" : "Manager"}</span>
                      </span>
                    </span>
                  </td>
                  <td>{r.campaigns_lead}</td>
                  <td>{r.campaigns_helper}</td>
                  <td>{r.campaigns_live}</td>
                  <td>{r.campaigns_done}</td>
                  <td>{r.campaigns_touched_30d}</td>
                  <td>{r.actions_7d}</td>
                  <td>
                    <b>{r.actions_30d}</b>
                  </td>
                  <td>{r.last_action_at ? ago(r.last_action_at) : "—"}</td>
                  <td>
                    {r.kind === "manager" ? (
                      <button type="button" className={`ga-btn ga-btn--sm ${r.active ? "ga-btn--ghost" : "ga-btn--soft"}`} onClick={() => toggle(r)} disabled={!!busy}>
                        {busy === r.member_id ? "…" : r.active ? "Switch off" : "Switch on"}
                      </button>
                    ) : (
                      <span className="tm-muted">Full access</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className="tm-empty">{q.loading ? "Loading…" : q.error ? errText(q.error) : "No one yet."}</p>}
        </div>
      </section>

      <section className="ga-card tm-card">
        <h2 className="ga-h2">➕ Add a campaign manager</h2>
        <p className="ga-h2-sub tm-lead">
          A manager signs in at <b>/vault</b> and sees the same panel — but only the campaigns you assign to them (Campaigns → Manager → Assign). They can run
          everything inside those campaigns, including payments. They can’t see Settings, Team, users or other campaigns, and can’t delete anything.
        </p>
        <div className="tm-form">
          <div>
            <label className="ga-label" htmlFor="tm-name">Name</label>
            <input id="tm-name" className="ga-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Manvi" />
          </div>
          <div>
            <label className="ga-label" htmlFor="tm-email">Login email</label>
            <input id="tm-email" type="email" className="ga-input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="name@geekcreativeagency.com" />
          </div>
          <div>
            <label className="ga-label" htmlFor="tm-pass">Temporary password</label>
            <input id="tm-pass" type="password" autoComplete="new-password" className="ga-input" value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} placeholder="Only if they have no login yet" />
          </div>
          <button type="button" className="ga-btn ga-btn--primary tm-add" onClick={add} disabled={!!busy || !okEmail(f.email)}>
            {busy === "add" ? "Adding…" : "Add manager"}
          </button>
        </div>
        <p className="ga-hint">If the email already has a login, leave the password empty — they keep their own password.</p>
        {msg && <p className={`tm-msg ${msg.ok ? "is-ok" : "is-err"}`}>{msg.t}</p>}
      </section>

      <style>{`
        .tm-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-bottom: 20px; }
        .tm-stat { padding: 20px 22px; display: flex; flex-direction: column; gap: 6px; }
        .tm-stat small { font-size: 12px; font-weight: 700; color: var(--ad-muted); }
        .tm-stat b { font-family: var(--ad-head); font-size: 28px; font-weight: 800; letter-spacing: -0.8px; color: var(--ad-ink); line-height: 1.1; }
        .tm-stat span { font-size: 12.5px; color: var(--ad-muted); }
        .tm-card { padding: 24px; margin-bottom: 20px; }
        .tm-h { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
        .tm-wrap { margin-top: 4px; }
        .tm-rank { font-size: 15px; font-weight: 800; color: var(--ad-muted); width: 44px; }
        .tm-person { display: flex; align-items: center; gap: 12px; }
        .tm-person b { display: block; font-size: 13.5px; }
        .tm-person small { display: block; margin-top: 2px; font-size: 12px; color: var(--ad-muted); }
        .tm-role { margin-top: 6px; height: 20px; font-size: 10.5px; }
        tr.is-off td { opacity: .55; }
        tr.is-off td:last-child { opacity: 1; }
        .tm-muted { font-size: 12.5px; color: var(--ad-muted); }
        .tm-empty { padding: 22px; text-align: center; color: var(--ad-muted); }
        .tm-lead { max-width: 760px; line-height: 1.55; margin-bottom: 20px; }
        .tm-form { display: grid; grid-template-columns: 1fr 1.3fr 1.2fr auto; gap: 14px; align-items: end; }
        .tm-add { height: 42px; }
        .tm-msg { margin-top: 14px; font-size: 13px; font-weight: 700; line-height: 1.5; }
        .tm-msg.is-ok { color: var(--ad-green); }
        .tm-msg.is-err { color: var(--ad-red); }
        @media (max-width: 900px) { .tm-form { grid-template-columns: 1fr 1fr; } .tm-add { grid-column: 1 / -1; } }
        @media (max-width: 640px) { .tm-stats { grid-template-columns: 1fr; } .tm-form { grid-template-columns: 1fr; } }
      `}</style>
    </>
  );
}
