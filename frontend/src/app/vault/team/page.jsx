"use client";

/**
 * 👥 Team — Super Admin ke liye:
 *  - Leaderboard: kaun kitne campaigns chala raha hai, kitna kaam (actions) kiya
 *  - Campaign manager add karo (Manvi, Prachi…) — naya login yahin se banta hai, ya pehle se bana login jodo
 *  - Manager band / chalu
 * Manager ko ye page nahi dikhta (AdminShell use My campaigns par bhej deta hai).
 */
import { useState } from "react";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import AdminShell, { useAdmin, staffRole } from "@/components/admin/AdminShell";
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
  const myRole = staffRole(me);
  const isSuper = myRole === "super";
  const q = useRpc("admin", "api.staff_list", {}, { skip: myRole === "executive", refreshMs: 60000 });
  const [f, setF] = useState({ name: "", email: "", pass: "", role: "manager", google: "" });
  const [gEdit, setGEdit] = useState({ id: "", v: "" });
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const rows = Array.isArray(q.data) ? q.data : [];
  const managers = rows.filter((r) => r.kind === "manager" || r.kind === "executive");
  const ranked = [...rows].sort((a, b) => b.actions_30d - a.actions_30d || b.campaigns_lead - a.campaigns_lead);
  const top = ranked[0];

  const add = async () => {
    const email = f.email.trim().toLowerCase();
    if (!okEmail(email)) return setMsg({ ok: false, t: "Enter a valid email." });
    setBusy("add");
    setMsg(null);
    // 1) pehle se login hai? seedha manager banao
    let r = await rpc("admin", "api.staff_add", { p_email: email, p_name: f.name.trim() || null, p_role: isSuper ? f.role : "executive", p_google: f.google.trim() || null });
    if (r.error && /No login with this email/i.test(r.error.message || "")) {
      // 2) naya login banao (alag client — aapka Super Admin login nahi chhedta)
      if (f.pass && f.pass.length < 8) {
        setBusy("");
        return setMsg({ ok: false, t: "Password needs at least 8 characters — or leave it empty to sign in with Google only." });
      }
      // no password typed → a long random one nobody knows: they sign in with Google (same Gmail = same account)
      const pw = f.pass || Array.from(crypto.getRandomValues(new Uint8Array(24)), (x) => x.toString(36)).join("") + "Aa1!";
      const tmp = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "geek-staff-signup" } });
      const s = await tmp.auth.signUp({ email, password: pw, options: { data: { full_name: f.name.trim(), role: "manager", org_name: "Geek Creative Agency team" } } });
      if (s.error) {
        setBusy("");
        return setMsg({ ok: false, t: s.error.message });
      }
      r = await rpc("admin", "api.staff_add", { p_email: email, p_name: f.name.trim() || null, p_role: isSuper ? f.role : "executive", p_google: f.google.trim() || null });
      if (!r.error) {
        setBusy("");
        setF({ name: "", email: "", pass: "", role: f.role, google: "" });
        q.reload();
        return setMsg({ ok: true, t: f.pass ? `Login created for ${email}. They sign in at /vault with Google, or with this password (they can change it from the profile menu).` : `Login created for ${email}. They sign in at /vault with “Continue with Google”.` });
      }
    }
    setBusy("");
    if (r.error) return setMsg({ ok: false, t: errText(r.error) });
    setF({ name: "", email: "", pass: "", role: f.role, google: "" });
    q.reload();
    setMsg({ ok: true, t: `${email} added. They sign in at /vault with their existing password.` });
  };

  const saveGoogle = async (row) => {
    setBusy("g:" + row.member_id);
    const r = await rpc("admin", "api.staff_set_google", { p_member: row.member_id, p_google: gEdit.v.trim() || null });
    setBusy("");
    if (r.error) return setMsg({ ok: false, t: errText(r.error) });
    setGEdit({ id: "", v: "" });
    q.reload();
    setMsg({ ok: true, t: "Google email saved — their sheets are shared with it within a minute." });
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
      <PageHead
        title={isSuper ? "Team" : "My team"}
        sub={isSuper ? "Managers, Executives, who runs which campaigns and how much work each person has done." : "Your Executives: add them, put them on campaigns, see their work."}
      />

      <div className="tm-stats">
        <div className="ga-card tm-stat">
          <small>{isSuper ? "Managers & Executives" : "Executives"}</small>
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
                <th>Google email (sheets)</th>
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
                        {r.other_emails?.length > 0 && <small className="tm-also">Also signs in with {r.other_emails.join(", ")}</small>}
                        <span className={`ga-badge tm-role ${r.kind === "super" ? "ga-badge--violet" : r.kind === "executive" ? "ga-badge--orange" : "ga-badge--blue"}`}>
                          {r.kind === "super" ? "Super Admin" : r.kind === "executive" ? "Executive" : "Manager"}
                        </span>
                        {r.kind === "executive" && r.manager_name && <small className="tm-under">Team of {r.manager_name}</small>}
                      </span>
                    </span>
                  </td>
                  <td>
                    {r.kind === "super" ? (
                      <span className="tm-muted">{r.email}</span>
                    ) : gEdit.id === r.member_id ? (
                      <span className="tm-g">
                        <input className="ga-input" value={gEdit.v} onChange={(e) => setGEdit({ id: r.member_id, v: e.target.value })} placeholder="name@gmail.com" aria-label="Google email" />
                        <button type="button" className="ga-btn ga-btn--primary ga-btn--sm" onClick={() => saveGoogle(r)} disabled={!!busy}>
                          Save
                        </button>
                        <button type="button" className="ga-btn ga-btn--ghost ga-btn--sm" onClick={() => setGEdit({ id: "", v: "" })}>
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <span className="tm-g">
                        <span className={r.google_email ? "" : "tm-muted"}>{r.google_email || r.email}</span>
                        <button type="button" className="tm-link" onClick={() => setGEdit({ id: r.member_id, v: r.google_email || "" })}>
                          {r.google_email ? "Change" : "Set Google email"}
                        </button>
                      </span>
                    )}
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
                    {r.kind !== "super" && (r.email || "").toLowerCase() !== (me?.email || "").toLowerCase() && !(myRole === "manager" && r.kind === "manager") ? (
                      <span className="tm-acts">
                        <Link href={`/vault/team/${r.member_id}`} className="ga-btn ga-btn--sm ga-btn--ghost">Edit</Link>
                        <button type="button" className={`ga-btn ga-btn--sm ${r.active ? "ga-btn--ghost" : "ga-btn--soft"}`} onClick={() => toggle(r)} disabled={!!busy}>
                          {busy === r.member_id ? "…" : r.active ? "Switch off" : "Switch on"}
                        </button>
                      </span>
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
        <h2 className="ga-h2">{isSuper ? "➕ Add a Manager or Executive" : "➕ Add an Executive"}</h2>
        <p className="ga-h2-sub tm-lead">
          They sign in at <b>/vault</b> and get the same panel. A <b>Manager</b> sees every live campaign and builds her own team of Executives. An
          <b> Executive</b> sees only the campaigns she is put on (Campaigns → Manager → Assign). Both can run everything inside those campaigns, including
          payments, but can’t see Settings or other people’s data, and can’t delete anything. Their <b>Google email</b> gets every sheet of their campaigns.
        </p>
        <div className="tm-form">
          {isSuper && (
            <div>
              <label className="ga-label" htmlFor="tm-role">Role</label>
              <select id="tm-role" className="ga-input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
                <option value="manager">Manager</option>
                <option value="executive">Executive</option>
              </select>
            </div>
          )}
          <div>
            <label className="ga-label" htmlFor="tm-name">Name</label>
            <input id="tm-name" className="ga-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Manvi" />
          </div>
          <div>
            <label className="ga-label" htmlFor="tm-email">Gmail (login)</label>
            <input id="tm-email" type="email" className="ga-input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="name@gmail.com" />
          </div>
          <div>
            <label className="ga-label" htmlFor="tm-g">Sheets go to (optional)</label>
            <input id="tm-g" type="email" className="ga-input" value={f.google} onChange={(e) => setF({ ...f, google: e.target.value })} placeholder="Only if not the login Gmail" />
          </div>
          <div>
            <label className="ga-label" htmlFor="tm-pass">Password (optional)</label>
            <input id="tm-pass" type="password" autoComplete="new-password" className="ga-input" value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} placeholder="Empty = Google sign-in only" />
          </div>
          <button type="button" className="ga-btn ga-btn--primary tm-add" onClick={add} disabled={!!busy || !okEmail(f.email)}>
            {busy === "add" ? "Adding…" : isSuper ? `Add ${f.role === "executive" ? "Executive" : "Manager"}` : "Add Executive"}
          </button>
        </div>
        <p className="ga-hint">One Gmail = one login: they sign in with “Continue with Google” or that Gmail + password, and the same Gmail gets every sheet of their campaigns.</p>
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
        .tm-acts { display: inline-flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
        .tm-empty { padding: 22px; text-align: center; color: var(--ad-muted); }
        .tm-lead { max-width: 760px; line-height: 1.55; margin-bottom: 20px; }
        .tm-form { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; align-items: end; }
        .tm-g { display: inline-flex; align-items: center; gap: 8px; }
        .tm-g .ga-input { height: 32px; width: 210px; font-size: 13px; }
        .tm-link { border: 0; background: none; padding: 0; font-size: 12.5px; font-weight: 800; color: var(--ad-primary); }
        .tm-under { display: block; margin-top: 4px; font-size: 11.5px; color: var(--ad-muted); }
        .tm-also { display: block; margin-top: 2px; font-size: 12px; color: #4a4fd1; }
        .tm-add { height: 42px; }
        .tm-msg { margin-top: 14px; font-size: 13px; font-weight: 700; line-height: 1.5; }
        .tm-msg.is-ok { color: var(--ad-green); }
        .tm-msg.is-err { color: var(--ad-red); }
        @media (max-width: 900px) { .tm-form { grid-template-columns: 1fr 1fr; } }
        @media (max-width: 640px) { .tm-stats { grid-template-columns: 1fr; } .tm-form { grid-template-columns: 1fr; } }
      `}</style>
    </>
  );
}
