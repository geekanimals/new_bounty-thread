"use client";

/**
 * 👥 Campaign team — kaun manager kis campaign ko chala raha hai + kisne kya kiya.
 *  - ManagerCell     : campaigns list mein "Manager" column (Super Admin: Assign)
 *  - CampaignTeamCard: campaign overview mein lead/helpers + "Who did what"
 *  - AssignDialog    : Super Admin manager chunta hai (Lead / Helper / hatao)
 * Backend: api.campaign_managers, api.campaign_manager_set, api.campaign_team_activity
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { rpc, useRpc, errText } from "@/lib/supabase";
import { useAdmin, staffRole } from "@/components/admin/AdminShell";

const initial = (n) => (String(n || "?").trim()[0] || "?").toUpperCase();
const words = (s) => {
  const t = String(s || "").replace(/_/g, " ").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
};
export function ago(at) {
  if (!at) return "";
  const s = Math.max(0, (Date.now() - new Date(at).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/* Campaigns list — Manager column */
export function ManagerCell({ campaignId, campaignName, managers, onChange }) {
  const me = useAdmin();
  const [open, setOpen] = useState(false);
  const list = Array.isArray(managers) ? managers : [];
  const lead = list.find((m) => m.kind === "lead") || list[0];
  return (
    <span className="ct-cell">
      {lead ? (
        <span className="ct-who" title={list.map((m) => `${m.name}${m.kind === "lead" ? " (lead)" : ""}`).join(", ")}>
          <i className="ct-av">{initial(lead.name)}</i>
          <span className="ct-who__n">{String(lead.name).split(" ")[0]}</span>
          {list.length > 1 && <em>+{list.length - 1}</em>}
        </span>
      ) : (
        <span className="ct-none">Unassigned</span>
      )}
      {staffRole(me) !== "executive" && (
        <button type="button" className="ct-link" onClick={() => setOpen(true)}>
          {lead ? "Change" : "Assign"}
        </button>
      )}
      {open && <AssignDialog campaignId={campaignId} campaignName={campaignName} onClose={() => setOpen(false)} onChange={onChange} />}
    </span>
  );
}

/* Super Admin: manager chuno */
export function AssignDialog({ campaignId, campaignName, onClose, onChange }) {
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const load = async () => {
    const r = await rpc("admin", "api.campaign_managers", { p_campaign: campaignId });
    if (r.error) setMsg({ ok: false, t: errText(r.error) });
    else setD(r.data);
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId]);
  const set = async (member, kind) => {
    setBusy(member);
    setMsg(null);
    const r = await rpc("admin", "api.campaign_manager_set", { p_campaign: campaignId, p_member: member, p_kind: kind });
    setBusy("");
    if (r.error) return setMsg({ ok: false, t: errText(r.error) });
    setD(r.data);
    onChange && onChange();
  };
  const cur = (id) => ((d?.managers || []).find((m) => m.member_id === id) || {}).kind || "";
  const staff = d?.staff || [];
  return createPortal(
    <div className="ga-overlay" onClick={() => !busy && onClose()}>
      <div className="ga-modal ct-dlg" role="dialog" aria-modal="true" aria-label="Campaign managers" onClick={(e) => e.stopPropagation()}>
        <div className="ct-dlg__h">
          <div>
            <h2 className="ga-h2">Campaign managers</h2>
            {campaignName && <p className="ga-h2-sub">{campaignName}</p>}
          </div>
          <button type="button" className="ct-x" onClick={onClose} disabled={!!busy} aria-label="Close">
            ✕
          </button>
        </div>
        <p className="ct-dlg__info">The lead runs the campaign and gets its tasks; helpers work on it too. Executives see only the campaigns they are put on. Managers see every live campaign.</p>
        {!d && !msg && <p className="ct-muted">Loading…</p>}
        {d && !staff.length && (
          <p className="ct-muted">
            No one in the team yet. Add people in <a href="/vault/team">Team</a> first.
          </p>
        )}
        <ul className="ct-pick">
          {staff.map((s) => {
            const k = cur(s.member_id);
            return (
              <li key={s.member_id}>
                <span className="ct-who">
                  <i className="ct-av">{initial(s.name)}</i>
                  <b>{s.name}</b>
                  <em className="ct-role">{s.role === "executive" ? "Executive" : "Manager"}</em>
                </span>
                <span className="ct-seg" role="group" aria-label={`${s.name} role`}>
                  {[
                    ["lead", "Lead"],
                    ["helper", "Helper"],
                    ["", "Not on it"],
                  ].map(([v, l]) => (
                    <button key={v || "none"} type="button" className={k === v ? "is-on" : ""} disabled={!!busy || k === v} onClick={() => set(s.member_id, v || null)}>
                      {l}
                    </button>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
        {msg && <p className={`ct-msg ${msg.ok ? "is-ok" : "is-err"}`}>{msg.t}</p>}
        <div className="ct-dlg__f">
          <button type="button" className="ga-btn ga-btn--primary" onClick={onClose} disabled={!!busy}>
            Done
          </button>
        </div>
      </div>
      <CtStyle />
    </div>,
    document.querySelector(".ad") || document.body // .ad ke andar — admin colours / buttons wahi rahein
  );
}

/* Campaign overview — team + who did what */
export function CampaignTeamCard({ campaignId, campaignName }) {
  const me = useAdmin();
  const skip = !campaignId || campaignId === "sample";
  const team = useRpc("admin", "api.campaign_managers", { p_campaign: campaignId }, { skip });
  const act = useRpc("admin", "api.campaign_team_activity", { p_campaign: campaignId, p_limit: 50 }, { skip, refreshMs: 60000 });
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const managers = team.data?.managers || [];
  const items = Array.isArray(act.data) ? act.data : [];
  const shown = all ? items : items.slice(0, 6);
  return (
    <section className="ga-card ct-card">
      <div className="ct-card__h">
        <h2 className="ga-h2">👥 Campaign team</h2>
        {staffRole(me) !== "executive" && (
          <button type="button" className="ga-btn ga-btn--ghost ga-btn--sm" onClick={() => setOpen(true)}>
            {managers.length ? "Change" : "Assign manager"}
          </button>
        )}
      </div>
      {managers.length ? (
        <ul className="ct-team">
          {managers.map((m) => (
            <li key={m.member_id}>
              <i className="ct-av ct-av--lg">{initial(m.name)}</i>
              <span>
                <b>{m.name}</b>
                <small>
                  {m.kind === "lead" ? "Lead" : "Helper"} · {m.role === "executive" ? "Executive" : "Manager"}
                </small>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="ct-muted ct-gap">{team.loading ? "Loading…" : "No manager on this campaign yet."}</p>
      )}
      <h3 className="ct-sub">Who did what</h3>
      {items.length ? (
        <ul className="ct-act">
          {shown.map((x, i) => (
            <li key={i}>
              <i className="ct-av">{initial(x.who)}</i>
              <span className="ct-act__t">
                <b>{x.who}</b>{" "}
                {x.entity === "participation" ? (
                  <>
                    moved <b>{x.creator || "a creator"}</b> {x.from ? `from ${words(x.from)} ` : ""}to <b>{words(x.to)}</b>
                  </>
                ) : (
                  <>
                    changed the {words(x.entity).toLowerCase() || "campaign"} {x.from ? `from ${words(x.from)} ` : ""}to <b>{words(x.to)}</b>
                  </>
                )}
                {x.reason ? <span className="ct-reason"> — {x.reason}</span> : null}
                <small>
                  {x.kind === "super" ? "Super Admin" : "Manager"} · {ago(x.at)}
                </small>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="ct-muted">{act.loading ? "Loading…" : act.error ? errText(act.error) : "No team actions yet."}</p>
      )}
      {items.length > 6 && (
        <button type="button" className="ct-link ct-more" onClick={() => setAll(!all)}>
          {all ? "Show less" : `Show all ${items.length}`}
        </button>
      )}
      {open && (
        <AssignDialog
          campaignId={campaignId}
          campaignName={campaignName}
          onClose={() => setOpen(false)}
          onChange={() => {
            team.reload();
            act.reload();
          }}
        />
      )}
      <CtStyle />
    </section>
  );
}

export function CtStyle() {
  return (
    <style>{`
      .ct-cell { display: flex; align-items: center; gap: 10px; white-space: nowrap; }
      .ct-who { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; color: var(--ad-ink); }
      .ct-who em { font-style: normal; font-size: 11px; font-weight: 800; color: var(--ad-muted); background: var(--ad-soft); border-radius: 8px; padding: 1px 6px; }
      .ct-av { flex-shrink: 0; width: 26px; height: 26px; border-radius: 8px; display: inline-grid; place-items: center; background: var(--ad-lilac); color: var(--ad-primary); font-size: 11.5px; font-weight: 800; font-style: normal; }
      .ct-av--lg { width: 36px; height: 36px; border-radius: 11px; font-size: 13px; }
      .ct-role { font-style: normal; font-size: 11px; font-weight: 700; color: var(--ad-muted); background: var(--ad-soft); border-radius: 7px; padding: 2px 7px; }
      .ct-none { font-size: 12.5px; color: var(--ad-faint); }
      .ct-link { border: 0; background: none; padding: 0; font-size: 12.5px; font-weight: 800; color: var(--ad-primary); }
      .ct-link:hover { text-decoration: underline; }
      .ct-muted { font-size: 13px; color: var(--ad-muted); line-height: 1.5; }
      .ct-muted a { color: var(--ad-primary); font-weight: 800; }
      .ct-gap { margin: 14px 0 4px; }
      .ct-msg { margin-top: 14px; font-size: 13px; font-weight: 700; }
      .ct-msg.is-ok { color: var(--ad-green); }
      .ct-msg.is-err { color: var(--ad-red); }

      .ct-dlg { padding: 24px 26px 22px; width: min(540px, 100%); }
      .ct-dlg__h { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
      .ct-x { border: 0; background: none; font-size: 16px; color: var(--ad-muted); padding: 4px 6px; }
      .ct-dlg__info { margin: 12px 0 16px; font-size: 13px; line-height: 1.5; color: var(--ad-muted); }
      .ct-pick { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
      .ct-pick li { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 12px 14px; border: 1px solid var(--ad-line); border-radius: 12px; }
      .ct-seg { display: inline-flex; gap: 4px; padding: 3px; border-radius: 10px; background: var(--ad-soft); }
      .ct-seg button { height: 30px; padding: 0 12px; border: 0; border-radius: 8px; background: transparent; font-size: 12.5px; font-weight: 800; color: var(--ad-muted-2); }
      .ct-seg button.is-on { background: #fff; color: var(--ad-primary-ink); box-shadow: 0 1px 3px rgba(20,33,59,.12); }
      .ct-seg button:disabled { cursor: default; }
      .ct-dlg__f { display: flex; justify-content: flex-end; margin-top: 20px; }

      .ct-card { padding: 22px; margin-top: 18px; }
      .ct-card__h { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
      .ct-team { list-style: none; margin: 16px 0 4px; padding: 0; display: flex; flex-wrap: wrap; gap: 12px; }
      .ct-team li { display: flex; align-items: center; gap: 10px; padding: 10px 14px 10px 10px; border: 1px solid var(--ad-line); border-radius: 12px; }
      .ct-team b { display: block; font-size: 13.5px; }
      .ct-team small { font-size: 12px; color: var(--ad-muted); }
      .ct-sub { margin: 22px 0 12px; padding-top: 18px; border-top: 1px solid var(--ad-line); font-size: 13px; font-weight: 800; color: var(--ad-ink); }
      .ct-act { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; }
      .ct-act li { display: flex; gap: 10px; align-items: flex-start; }
      .ct-act__t { font-size: 13px; line-height: 1.45; color: var(--ad-text); }
      .ct-act__t small { display: block; margin-top: 2px; font-size: 11.5px; color: var(--ad-muted); }
      .ct-reason { color: var(--ad-muted); }
      .ct-more { margin-top: 14px; }
    `}</style>
  );
}
