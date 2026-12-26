"use client";

/**
 * /vault/team/[id] — edit one team member: name, role, where sheets go (Google email) and the other emails they sign in
 * with. Every account with one of those emails is the same person (same campaigns, tasks, role). Switch off here = no
 * Bounty access on any of their accounts, and their CRM login is turned off too (the CRM takes it within 5 minutes).
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminShell, { staffRole } from "@/components/admin/AdminShell";
import { PageHead } from "@/components/admin/ui";
import { rpc, useRpc, errText } from "@/lib/supabase";

const okEmail = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(e || "").trim());

export default function TeamMemberPage() {
  return (
    <AdminShell>
      <Edit />
    </AdminShell>
  );
}

function Edit() {
  const { id } = useParams();
  const router = useRouter();
  const myRole = staffRole();
  const isSuper = myRole === "super";
  const res = useRpc("admin", "api.staff_get", { p_member: id }, { skip: !id });
  const p = res.data;
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    if (p && !f) setF({ name: p.name || "", role: p.kind === "executive" ? "executive" : "manager", google: p.google_email || "", others: (p.other_emails || []).join(", ") });
  }, [p, f]);
  if (res.error && !p) return <p className="te-err">{errText(res.error)}</p>;
  if (!p || !f) return <p className="te-muted">Loading…</p>;

  const list = f.others.split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
  const bad = list.find((x) => !okEmail(x)) || (f.google.trim() && !okEmail(f.google) ? f.google : null);

  const save = async () => {
    setBusy("save");
    setMsg(null);
    const r = await rpc("admin", "api.staff_update", { p_member: p.member_id, p_name: f.name.trim() || null, p_role: isSuper ? f.role : "executive", p_google: f.google.trim() || null, p_other_emails: list });
    setBusy("");
    if (r.error) return setMsg({ ok: false, t: errText(r.error) });
    setMsg({ ok: true, t: "Saved ✓ — the CRM takes the emails within 5 minutes." });
    setF(null);
    res.reload(true);
  };
  const toggle = async () => {
    setBusy("toggle");
    setMsg(null);
    const r = await rpc("admin", "api.staff_set_active", { p_member: p.member_id, p_active: !p.active });
    setBusy("");
    if (r.error) return setMsg({ ok: false, t: errText(r.error) });
    setMsg({ ok: true, t: p.active ? "Switched off ✓ — no Bounty access on any of their emails; their CRM login is turned off within 5 minutes." : "Switched on ✓ — access is back here and in the CRM within 5 minutes." });
    res.reload(true);
  };

  return (
    <>
      <Link href="/vault/team" className="te-back">← Team</Link>
      <PageHead title={`Edit · ${p.name}`} sub="Name, role, where their sheets go, and every email they sign in with. One person = one login everywhere." />
      {p.kind === "super" ? (
        <section className="ga-card te-card">
          <p className="te-muted">Super Admins are edited in the CRM (Employees). Their position there decides their access here.</p>
        </section>
      ) : (
        <>
          <section className="ga-card te-card">
            <div className="te-grid">
              <div>
                <label className="ga-label" htmlFor="te-name">Name</label>
                <input id="te-name" className="ga-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
              </div>
              <div>
                <label className="ga-label" htmlFor="te-role">Role</label>
                {isSuper ? (
                  <select id="te-role" className="ga-input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
                    <option value="manager">Manager</option>
                    <option value="executive">Executive</option>
                  </select>
                ) : (
                  <input id="te-role" className="ga-input" value="Executive" disabled />
                )}
              </div>
              <div>
                <label className="ga-label">Main login email</label>
                <input className="ga-input" value={p.email} disabled />
                <small className="te-hint">The main email is changed in the CRM (Employees).</small>
              </div>
              <div>
                <label className="ga-label" htmlFor="te-g">Sheets go to (Google email)</label>
                <input id="te-g" type="email" className="ga-input" value={f.google} onChange={(e) => setF({ ...f, google: e.target.value })} placeholder="Empty = the main email" />
              </div>
              <div className="te-wide">
                <label className="ga-label" htmlFor="te-o">Other login emails</label>
                <input id="te-o" className="ga-input" value={f.others} onChange={(e) => setF({ ...f, others: e.target.value })} placeholder="e.g. their personal Gmail — separate with commas" />
                <small className="te-hint">Same person: signing in with any of these opens the same panel here and the same account in the CRM — same campaigns, tasks and role.</small>
              </div>
            </div>
            {bad && <p className="te-err">{bad} is not a valid email</p>}
            {msg && <p className={msg.ok ? "te-ok" : "te-err"}>{msg.t}</p>}
            {p.waiting_crm && !msg && <p className="te-muted">⏳ The CRM has not taken the last change yet (it checks every 5 minutes).</p>}
            <div className="te-row">
              <button type="button" className="ga-btn ga-btn--primary" onClick={save} disabled={!!busy || !!bad}>{busy === "save" ? "Saving…" : "Save changes"}</button>
              <button type="button" className="ga-btn ga-btn--ghost" onClick={() => router.push("/vault/team")}>Cancel</button>
            </div>
          </section>

          {!p.is_me && (
            <section className="ga-card te-card">
              <h2 className="ga-h2">{p.active ? "Switch off" : "Switch on"}</h2>
              <p className="ga-h2-sub">
                {p.active
                  ? "Switching off removes their Bounty access on every email they use, takes them off their campaign sheets, and turns off their CRM login."
                  : "They are switched off. Switching on gives back Bounty access, their sheets and the CRM login."}
              </p>
              <button type="button" className={`ga-btn ${p.active ? "ga-btn--ghost te-danger" : "ga-btn--primary"}`} onClick={toggle} disabled={!!busy}>
                {busy === "toggle" ? "…" : p.active ? "Switch off everywhere" : "Switch on"}
              </button>
            </section>
          )}
        </>
      )}
      <style>{`
        .te-back { display: inline-block; margin: 0 0 14px; font-size: 14px; font-weight: 700; color: #5b5fe8; text-decoration: none; }
        .te-card { padding: 26px 28px; margin-bottom: 20px; }
        .te-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 24px; }
        .te-wide { grid-column: 1 / -1; }
        .te-hint { display: block; margin-top: 6px; font-size: 12.5px; color: var(--ad-muted, #7a8099); }
        .te-row { display: flex; gap: 10px; margin-top: 22px; flex-wrap: wrap; }
        .te-ok { margin: 16px 0 0; color: #1f7a45; font-weight: 600; font-size: 14px; }
        .te-err { margin: 16px 0 0; color: #a3262b; font-weight: 600; font-size: 14px; }
        .te-muted { color: var(--ad-muted, #7a8099); font-size: 14px; margin: 14px 0 0; }
        .te-danger { color: #a3262b; border-color: #f0c9c9; }
        .te-card .ga-h2-sub { margin: 6px 0 18px; }
        @media (max-width: 760px) { .te-grid { grid-template-columns: 1fr; } .te-card { padding: 20px; } }
      `}</style>
    </>
  );
}
