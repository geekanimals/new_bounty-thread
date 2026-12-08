"use client";

import { useMemo, useState } from "react";
import { rpc, errText } from "@/lib/supabase";
import { downloadFile, sheetPhone, when } from "@/components/admin/campaign2/kit";
import { CHOICE, GRID, questions, answerText, isEmpty } from "@/components/forms/fieldTypes";

/**
 * Jawab (Google Form ka "Responses" tab): Summary (har sawal ka chart) · Individual (ek ek) · Table.
 * CSV download · response hatao · "Add to campaign" (Bounty account ho to invite_creator, warna Instagram handle se invite_external —
 * wahi jo campaign ke Find tab se hota hai; creator ko notification jaata hai).
 */
export default function FormResponses({ form, list, loading, error, reload, campaignId, onToggleAccepting, say }) {
  const [view, setView] = useState("summary");
  const [idx, setIdx] = useState(0);
  const [sel, setSel] = useState(() => new Set());
  const [busy, setBusy] = useState(false);
  const qs = useMemo(() => (form.settings?.collect_email ? [{ id: "__email", type: "email", title: "Email" }, ...questions(form.fields)] : questions(form.fields)), [form.fields, form.settings?.collect_email]);
  const rows = list || [];

  const csv = () => {
    const head = ["Timestamp", "Bounty account", ...qs.map((q) => q.title || "Untitled question")];
    const body = rows.map((r) => [
      new Date(r.submitted_at).toLocaleString("en-IN"),
      r.creator_name || "",
      ...qs.map((q) => (q.type === "phone" ? sheetPhone(r.answers?.[q.id]) : answerText(q, r.answers?.[q.id]))),
    ]);
    downloadFile(`${(form.title || "form").replace(/[^\w-]+/g, "-").slice(0, 40)}-responses.csv`, [head, ...body]);
  };

  const invite = async (items) => {
    const ok = items.filter((r) => r.user_id || r.handle);
    const skip = items.length - ok.length;
    if (!ok.length) return say("These responses have no Bounty account or Instagram username to invite.");
    if (!window.confirm(`Invite ${ok.length} creator${ok.length > 1 ? "s" : ""} to this campaign? They get a notification.${skip ? `\n${skip} without an Instagram username will be skipped.` : ""}`)) return;
    setBusy(true);
    let done = 0,
      already = 0,
      fail = 0,
      lastErr = "";
    for (const r of ok) {
      const { data, error } = r.user_id
        ? await rpc("admin", "api.invite_creator", { p_campaign: campaignId, p_member: r.user_id, p_note: null })
        : await rpc("admin", "api.invite_external", { p_campaign: campaignId, p_handle: r.handle, p_note: null, p_platform: "instagram" });
      if (error) {
        fail++;
        lastErr = errText(error);
      } else if (data && data.already) already++;
      else done++;
    }
    setBusy(false);
    setSel(new Set());
    say([done && `${done} invited`, already && `${already} already in the campaign`, skip && `${skip} skipped (no username)`, fail && `${fail} failed — ${lastErr}`].filter(Boolean).join(" · ") || "Done");
  };

  const delOne = async (r) => {
    if (!window.confirm("Delete this response? This can't be undone.")) return;
    const { error } = await rpc("admin", "api.admin_form_response_delete", { p_response: r.response_id });
    if (error) return say(errText(error));
    say("Response deleted");
    setIdx((i) => Math.max(0, Math.min(i, rows.length - 2)));
    reload();
  };

  const cur = rows[Math.min(idx, rows.length - 1)];

  return (
    <div className="fr">
      <section className="fr-card fr-top">
        <div className="fr-top__row">
          <h2 className="fr-count">
            {loading && !rows.length ? "Loading…" : `${rows.length} response${rows.length === 1 ? "" : "s"}`}
          </h2>
          <div className="fr-top__act">
            <button type="button" className="ga-btn ga-btn--ghost ga-btn--sm" onClick={reload}>
              ↻ Refresh
            </button>
            <button type="button" className="ga-btn ga-btn--ghost ga-btn--sm" onClick={csv} disabled={!rows.length}>
              ⬇ Download CSV
            </button>
          </div>
        </div>
        <div className="fr-tabs" role="tablist">
          {[
            ["summary", "Summary"],
            ["question", "Question"],
            ["individual", "Individual"],
            ["table", "Table"],
          ].map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={view === k} className={view === k ? "is-on" : ""} onClick={() => setView(k)}>
              {l}
            </button>
          ))}
        </div>
        <label className="fr-acc">
          <span>{form.accepting ? "Accepting responses" : "Not accepting responses"}</span>
          <input type="checkbox" checked={!!form.accepting} onChange={(e) => onToggleAccepting(e.target.checked)} />
          <span className="fb-switch" aria-hidden="true" />
        </label>
      </section>

      {error && (
        <section className="fr-card fr-err">
          {error} <button type="button" onClick={reload}>Retry</button>
        </section>
      )}

      {!loading && !rows.length && !error && (
        <section className="fr-card fr-empty">
          <p>Waiting for responses</p>
          <span>Share the form link with creators — answers show up here.</span>
        </section>
      )}

      {rows.length > 0 && view === "summary" && qs.map((q) => <Summary key={q.id} q={q} rows={rows} />)}

      {rows.length > 0 && view === "question" && <ByQuestion qs={qs} rows={rows} />}

      {rows.length > 0 && view === "individual" && cur && (
        <>
          <section className="fr-card fr-pager">
            <button type="button" className="fb-ic" disabled={idx <= 0} onClick={() => setIdx(idx - 1)} aria-label="Previous">
              ‹
            </button>
            <span>
              {Math.min(idx, rows.length - 1) + 1} of {rows.length}
            </span>
            <button type="button" className="fb-ic" disabled={idx >= rows.length - 1} onClick={() => setIdx(idx + 1)} aria-label="Next">
              ›
            </button>
            <span className="fr-when">{when(cur.submitted_at)}</span>
            {cur.creator_name && <span className="fr-who">👤 {cur.creator_name}</span>}
            <span className="fr-sp" />
            <button type="button" className="ga-btn ga-btn--soft ga-btn--sm" disabled={busy} onClick={() => invite([cur])}>
              ＋ Add to campaign
            </button>
            <button type="button" className="fb-ic" title="Delete response" onClick={() => delOne(cur)}>
              🗑
            </button>
          </section>
          {qs.map((q) => (
            <section key={q.id} className="fr-card">
              <p className="fr-q">
                {q.title || "Untitled question"}
                {q.required && <span className="fb-star"> *</span>}
              </p>
              <Answer q={q} v={cur.answers?.[q.id]} />
            </section>
          ))}
        </>
      )}

      {rows.length > 0 && view === "table" && (
        <section className="fr-card fr-tablecard">
          <div className="fr-bulk">
            <span>{sel.size ? `${sel.size} selected` : "Select responses to invite them together"}</span>
            <button type="button" className="ga-btn ga-btn--primary ga-btn--sm" disabled={!sel.size || busy} onClick={() => invite(rows.filter((r) => sel.has(r.response_id)))}>
              {busy ? "Inviting…" : "＋ Add selected to campaign"}
            </button>
          </div>
          <div className="fr-tablewrap">
            <table className="fr-table">
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Select all"
                      checked={sel.size === rows.length}
                      onChange={(e) => setSel(e.target.checked ? new Set(rows.map((r) => r.response_id)) : new Set())}
                    />
                  </th>
                  <th>Timestamp</th>
                  <th>Bounty account</th>
                  {qs.map((q) => (
                    <th key={q.id}>{q.title || "Untitled question"}</th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.response_id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label="Select response"
                        checked={sel.has(r.response_id)}
                        onChange={(e) => {
                          const n = new Set(sel);
                          e.target.checked ? n.add(r.response_id) : n.delete(r.response_id);
                          setSel(n);
                        }}
                      />
                    </td>
                    <td className="fr-nowrap">{new Date(r.submitted_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</td>
                    <td>{r.creator_name || <span className="fr-dim">—</span>}</td>
                    {qs.map((q) => (
                      <td key={q.id}>
                        <Answer q={q} v={r.answers?.[q.id]} compact />
                      </td>
                    ))}
                    <td className="fr-nowrap">
                      <button type="button" className="fr-tbtn" disabled={busy} onClick={() => invite([r])}>
                        Add to campaign
                      </button>
                      <button type="button" className="fr-tbtn fr-tbtn--del" onClick={() => delOne(r)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <style>{CSS}</style>
    </div>
  );
}

function Answer({ q, v, compact }) {
  if (isEmpty(v)) return <span className="fr-dim">{compact ? "—" : "No answer"}</span>;
  if (q.type === "file")
    return (
      <div className="fr-files">
        {v.map((x, i) => (
          <a key={i} href={x.url} target="_blank" rel="noreferrer">
            📎 {x.name || "file"}
          </a>
        ))}
      </div>
    );
  if (q.type === "instagram")
    return (
      <a href={`https://instagram.com/${v}`} target="_blank" rel="noreferrer">
        @{v}
      </a>
    );
  if (q.type === "url")
    return (
      <a href={v} target="_blank" rel="noreferrer" className="fr-url">
        {v}
      </a>
    );
  if (q.type === "rating") return <span className="fr-stars">{"★".repeat(v)}<span className="fr-dim">{"★".repeat(Math.max(0, (q.max || 5) - v))}</span></span>;
  return <span className={compact ? "fr-clip" : "fr-ans"}>{answerText(q, v)}</span>;
}

/* Summary — Google jaisa: choice → bars, scale/rating → bars, text → list, grid → table */
function Summary({ q, rows }) {
  const vals = rows.map((r) => r.answers?.[q.id]).filter((v) => !isEmpty(v));
  const head = (
    <>
      <p className="fr-q">{q.title || "Untitled question"}</p>
      <p className="fr-n">
        {vals.length} response{vals.length === 1 ? "" : "s"}
      </p>
    </>
  );
  if (CHOICE.has(q.type) || q.type === "scale" || q.type === "rating") {
    const counts = new Map();
    let keys = [];
    if (q.type === "scale") for (let i = Number(q.min ?? 1); i <= Number(q.max ?? 5); i++) keys.push(i);
    else if (q.type === "rating") for (let i = 1; i <= Number(q.max || 5); i++) keys.push(i);
    else keys = [...(q.options || [])];
    keys.forEach((k) => counts.set(k, 0));
    vals.forEach((v) => (Array.isArray(v) ? v : [v]).forEach((x) => counts.set(x, (counts.get(x) || 0) + 1)));
    const all = [...counts.entries()];
    const max = Math.max(1, ...all.map(([, n]) => n));
    const avg = q.type === "scale" || q.type === "rating" ? (vals.reduce((s, v) => s + Number(v), 0) / (vals.length || 1)).toFixed(1) : null;
    return (
      <section className="fr-card">
        {head}
        {avg && vals.length > 0 && <p className="fr-avg">Average: {avg}</p>}
        <div className={`fr-bars ${q.type === "scale" || q.type === "rating" ? "fr-bars--col" : ""}`}>
          {all.map(([k, n]) => (
            <div key={String(k)} className="fr-bar">
              <span className="fr-bar__k" title={String(k)}>
                {q.type === "rating" ? `${k}★` : String(k)}
                {!keys.includes(k) && <em> (other)</em>}
              </span>
              <span className="fr-bar__track">
                <span className="fr-bar__fill" style={{ "--w": `${(n / max) * 100}%` }} />
              </span>
              <span className="fr-bar__n">
                {n} <em>({vals.length ? Math.round((n / vals.length) * 100) : 0}%)</em>
              </span>
            </div>
          ))}
        </div>
      </section>
    );
  }
  if (GRID.has(q.type)) {
    return (
      <section className="fr-card">
        {head}
        <div className="fr-tablewrap">
          <table className="fr-table fr-table--grid">
            <thead>
              <tr>
                <th />
                {(q.cols || []).map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(q.rows || []).map((r) => (
                <tr key={r}>
                  <th scope="row">{r}</th>
                  {(q.cols || []).map((c) => (
                    <td key={c}>{vals.filter((v) => (Array.isArray(v[r]) ? v[r].includes(c) : v[r] === c)).length}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }
  // text / date / file …: jawab ki list (same jawab ek saath ginti ke saath)
  const groups = new Map();
  vals.forEach((v) => {
    const t = answerText(q, v);
    groups.set(t, (groups.get(t) || 0) + 1);
  });
  const items = [...groups.entries()].slice(0, 60);
  return (
    <section className="fr-card">
      {head}
      <div className="fr-list">
        {q.type === "file"
          ? vals.flat().slice(0, 60).map((x, i) => (
              <a key={i} href={x.url} target="_blank" rel="noreferrer" className="fr-li">
                📎 {x.name || "file"}
              </a>
            ))
          : items.map(([t, n]) => (
              <p key={t} className="fr-li">
                {t}
                {n > 1 && <em> ×{n}</em>}
              </p>
            ))}
        {groups.size > 60 && <p className="fr-dim">…and {groups.size - 60} more (see Table)</p>}
      </div>
    </section>
  );
}

function ByQuestion({ qs, rows }) {
  const [i, setI] = useState(0);
  const q = qs[Math.min(i, qs.length - 1)];
  if (!q) return null;
  return (
    <>
      <section className="fr-card fr-pager">
        <select className="fb-sel fr-qsel" value={i} onChange={(e) => setI(Number(e.target.value))}>
          {qs.map((x, j) => (
            <option key={x.id} value={j}>
              {x.title || "Untitled question"}
            </option>
          ))}
        </select>
        <button type="button" className="fb-ic" disabled={i <= 0} onClick={() => setI(i - 1)} aria-label="Previous question">
          ‹
        </button>
        <span>
          {i + 1} of {qs.length}
        </span>
        <button type="button" className="fb-ic" disabled={i >= qs.length - 1} onClick={() => setI(i + 1)} aria-label="Next question">
          ›
        </button>
      </section>
      <section className="fr-card">
        <p className="fr-q">{q.title || "Untitled question"}</p>
        <div className="fr-list">
          {rows.map((r) => (
            <div key={r.response_id} className="fr-li fr-li--row">
              <Answer q={q} v={r.answers?.[q.id]} />
              <span className="fr-dim fr-li__who">{r.creator_name || (r.handle ? `@${r.handle}` : "")}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

const CSS = `
.fr { width: 100%; max-width: 770px; min-width: 0; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
.fr > * { min-width: 0; max-width: 100%; box-sizing: border-box; }
.fr-card { background: #fff; border: 1px solid var(--ad-line); border-radius: 12px; padding: 20px 24px; }
.fr-top { padding-bottom: 0; }
.fr-top__row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.fr-count { margin: 0; font-family: var(--ad-head); font-size: 24px; font-weight: 800; color: var(--ad-ink); }
.fr-top__act { display: flex; gap: 8px; }
.fr-tabs { display: flex; gap: 6px; margin-top: 14px; border-bottom: 1px solid var(--ad-line); overflow-x: auto; }
.fr-tabs button { border: 0; background: none; padding: 10px 14px; font: inherit; font-size: 14px; font-weight: 700; color: var(--ad-muted); border-bottom: 3px solid transparent; cursor: pointer; white-space: nowrap; }
.fr-tabs button.is-on { color: var(--ad-primary); border-bottom-color: var(--ad-primary); }
.fr-acc { position: relative; display: flex; align-items: center; justify-content: flex-end; gap: 12px; padding: 14px 0; font-size: 14px; font-weight: 600; color: var(--ad-text); cursor: pointer; }
.fr-acc input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.fr-acc input:checked + .fb-switch { background: #c5bdfb; }
.fr-acc input:checked + .fb-switch::after { left: 18px; background: var(--ad-primary); }
.fr-acc .fb-switch { width: 36px; height: 14px; border-radius: 99px; background: #c6cad6; position: relative; }
.fr-acc .fb-switch::after { content: ""; position: absolute; top: -3px; left: -2px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.35); transition: .15s; }
.fr-err { color: var(--ad-red); font-weight: 600; }
.fr-err button { margin-left: 8px; border: 0; background: none; color: var(--ad-primary); font-weight: 700; cursor: pointer; }
.fr-empty { text-align: center; padding: 40px 20px; }
.fr-empty p { margin: 0 0 6px; font-size: 16px; font-weight: 700; color: var(--ad-ink); }
.fr-empty span { font-size: 13.5px; color: var(--ad-muted); }
.fr-q { margin: 0; font-size: 15.5px; font-weight: 700; color: var(--ad-ink); white-space: pre-wrap; }
.fr-n { margin: 4px 0 14px; font-size: 12.5px; color: var(--ad-muted); }
.fr-avg { margin: -6px 0 12px; font-size: 13px; font-weight: 700; color: var(--ad-primary-ink); }
.fr-bars { display: flex; flex-direction: column; gap: 10px; }
.fr-bar { display: grid; grid-template-columns: minmax(80px, 30%) 1fr 90px; align-items: center; gap: 12px; font-size: 13.5px; }
.fr-bar__k { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ad-text); }
.fr-bar__k em { font-style: normal; color: var(--ad-faint); }
.fr-bar__track { height: 22px; background: var(--ad-soft); border-radius: 6px; overflow: hidden; }
.fr-bar__fill { display: block; height: 100%; width: var(--w); background: var(--ad-grad); border-radius: 6px; transition: width .4s; }
.fr-bar__n { font-weight: 700; color: var(--ad-ink); }
.fr-bar__n em { font-style: normal; font-weight: 500; color: var(--ad-muted); }
.fr-list { display: flex; flex-direction: column; gap: 6px; max-height: 420px; overflow-y: auto; }
.fr-li { margin: 0; padding: 9px 12px; background: var(--ad-soft-2); border-radius: 8px; font-size: 13.5px; color: var(--ad-text); white-space: pre-wrap; word-break: break-word; }
.fr-li em { font-style: normal; font-weight: 700; color: var(--ad-primary-ink); }
.fr-li--row { display: flex; justify-content: space-between; gap: 10px; }
.fr-li__who { flex-shrink: 0; font-size: 12px; }
.fr-pager { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 10px 16px; font-size: 14px; color: var(--ad-text); }
.fr-pager .fb-ic { width: 34px; height: 34px; border: 0; border-radius: 50%; background: none; font-size: 22px; color: var(--ad-muted); cursor: pointer; }
.fr-pager .fb-ic:disabled { opacity: .35; cursor: default; }
.fr-pager .fb-ic:hover:not(:disabled) { background: var(--ad-soft); }
.fr-when, .fr-who { font-size: 12.5px; color: var(--ad-muted); }
.fr-sp { flex: 1; }
.fr-qsel { flex: 1; min-width: 180px; max-width: 420px; height: 36px; padding: 0 10px; border: 1px solid var(--ad-line-2); border-radius: 6px; background: #fff; font: inherit; }
.fr-ans { display: block; margin-top: 10px; padding-bottom: 6px; border-bottom: 1px dotted var(--ad-line-2); font-size: 14px; color: var(--ad-ink); white-space: pre-wrap; word-break: break-word; }
.fr-dim { color: var(--ad-faint); }
.fr-files { display: flex; flex-direction: column; gap: 4px; margin-top: 8px; }
.fr-files a, .fr-card a { color: var(--ad-primary-ink); font-weight: 600; word-break: break-all; }
.fr-stars { color: #f0b94a; font-size: 16px; letter-spacing: 1px; }
.fr-tablecard { padding: 0; overflow: hidden; }
.fr-bulk { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 12px 16px; border-bottom: 1px solid var(--ad-line); font-size: 13px; color: var(--ad-muted); }
.fr-tablewrap { overflow-x: auto; }
.fr-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.fr-table th { position: sticky; top: 0; background: var(--ad-soft-2); text-align: left; padding: 10px 12px; font-weight: 700; color: var(--ad-muted); white-space: nowrap; max-width: 260px; overflow: hidden; text-overflow: ellipsis; border-bottom: 1px solid var(--ad-line); }
.fr-table td { padding: 10px 12px; border-bottom: 1px solid var(--ad-line); vertical-align: top; color: var(--ad-text); max-width: 280px; }
.fr-table--grid td, .fr-table--grid th { text-align: center; }
.fr-table--grid tbody th { text-align: left; position: static; background: none; }
.fr-clip { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; word-break: break-word; }
.fr-nowrap { white-space: nowrap; }
.fr-url { display: inline-block; max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; vertical-align: bottom; }
.fr-tbtn { border: 0; background: none; padding: 4px 6px; font: inherit; font-size: 12.5px; font-weight: 700; color: var(--ad-primary-ink); cursor: pointer; }
.fr-tbtn--del { color: var(--ad-red); }
.fr-tbtn:disabled { opacity: .5; }
@media (max-width: 640px) {
  .fr-card { padding: 16px 14px; }
  .fr-bar { grid-template-columns: 1fr 70px; }
  .fr-bar__track { grid-column: 1 / -1; grid-row: 2; }
}
`;
