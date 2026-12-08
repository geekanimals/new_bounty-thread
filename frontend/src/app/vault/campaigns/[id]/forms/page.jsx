"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import WorkspaceHead from "@/components/admin/WorkspaceHead";
import { Panel, Note, BoxState, useToast, copyText, ago } from "@/components/admin/campaign2/kit";
import { useRpc, rpc, errText } from "@/lib/supabase";
import FormBuilder from "@/components/admin/forms/FormBuilder";
import FormResponses from "@/components/admin/forms/FormResponses";
import FormFill from "@/components/forms/FormFill";
import { newField, formLink, uid } from "@/components/forms/fieldTypes";

/*
 * 📝 Forms — Google Form jaisa, har campaign ke andar.
 * Admin yahan form banata hai → chhota link (/f/<code>) creators ko bhejta hai → jawab yahin (Summary / Table / CSV / Add to campaign).
 * Data: api.admin_forms · admin_form_get · admin_form_save (har badlav 1 sec baad apne aap save) · admin_form_copy · admin_form_delete · admin_form_responses
 * URL: ?f=<form id>&tab=questions|responses|settings
 */

const TEMPLATES = {
  blank: () => ({ title: "Untitled form", description: "", fields: [newField("radio")] }),
  creator: () => ({
    title: "Creator details",
    description: "Please share a few details so we can get you started with this campaign.",
    fields: [
      { ...newField("short"), title: "Full name", required: true },
      { ...newField("instagram"), title: "Instagram username", required: true },
      { ...newField("phone"), title: "WhatsApp number", required: true },
      { ...newField("email"), title: "Email" },
      { ...newField("short"), title: "City", required: true },
      { ...newField("dropdown"), title: "Followers", required: true, options: ["Under 5K", "5K – 10K", "10K – 50K", "50K – 100K", "100K – 500K", "500K+"] },
      { ...newField("checkbox"), title: "Your content categories", options: ["Fashion", "Beauty", "Food", "Travel", "Lifestyle", "Tech", "Fitness", "Home & decor", "Parenting"], other: true },
      { ...newField("paragraph"), title: "Full delivery address", description: "Where should we send the product?" },
    ],
  }),
};

export default function FormsPage() {
  const { id } = useParams();
  const sp = useSearchParams();
  const router = useRouter();
  const fid = sp.get("f") || "";
  const tab = sp.get("tab") || "questions";
  const [toast, say] = useToast();
  const go = useCallback((q) => router.replace(`/vault/campaigns/${id}/forms${q ? "?" + new URLSearchParams(q) : ""}`, { scroll: false }), [router, id]);

  return (
    <AdminShell>
      <WorkspaceHead id={id} />
      {fid ? <Editor key={fid} campaignId={id} fid={fid} tab={tab} go={go} say={say} /> : <List campaignId={id} go={go} say={say} />}
      {toast}
    </AdminShell>
  );
}

/* ---------------- Saare forms ---------------- */
function List({ campaignId, go, say }) {
  const { data, loading, error, reload } = useRpc("admin", "api.admin_forms", { p_campaign: campaignId }, { skip: !campaignId || campaignId === "sample" });
  const [busy, setBusy] = useState("");
  const rows = data || [];

  const create = async (kind) => {
    setBusy(kind);
    const { data: d, error: e } = await rpc("admin", "api.admin_form_save", { p_campaign: campaignId, p_payload: TEMPLATES[kind]() });
    setBusy("");
    if (e) return say(errText(e));
    go({ f: d.form_id });
  };
  const copyForm = async (f) => {
    const { data: d, error: e } = await rpc("admin", "api.admin_form_copy", { p_form: f.form_id });
    if (e) return say(errText(e));
    say("Copy made (not accepting responses yet)");
    reload();
    return d;
  };
  const delForm = async (f) => {
    if (!window.confirm(`Delete "${f.title}"${f.responses ? ` and its ${f.responses} response${f.responses > 1 ? "s" : ""}` : ""}? This can't be undone.`)) return;
    const { error: e } = await rpc("admin", "api.admin_form_delete", { p_form: f.form_id });
    if (e) return say(errText(e));
    say("Form deleted");
    reload();
  };

  return (
    <>
      <Panel title="Start a new form" sub="Build it like a Google Form, send the short link to creators, and see every answer here.">
        <div className="fm-new">
          <button type="button" className="fm-tpl" onClick={() => create("blank")} disabled={!!busy}>
            <span className="fm-tpl__pic fm-tpl__pic--blank">＋</span>
            <b>{busy === "blank" ? "Creating…" : "Blank form"}</b>
          </button>
          <button type="button" className="fm-tpl" onClick={() => create("creator")} disabled={!!busy}>
            <span className="fm-tpl__pic">
              <i />
              <i />
              <i />
            </span>
            <b>{busy === "creator" ? "Creating…" : "Creator details"}</b>
          </button>
        </div>
      </Panel>

      <Panel title="Forms in this campaign" sub={rows.length ? `${rows.length} form${rows.length > 1 ? "s" : ""}` : ""}>
        {(loading && !rows.length) || error ? (
          <BoxState loading={loading} error={error && errText(error)} onRetry={reload} />
        ) : !rows.length ? (
          <p className="fm-none">No forms yet — start one above.</p>
        ) : (
          <div className="fm-list">
            {rows.map((f) => (
              <div key={f.form_id} className="fm-row">
                <button type="button" className="fm-row__main" onClick={() => go({ f: f.form_id })}>
                  <span className="fm-row__ic" aria-hidden="true">
                    📝
                  </span>
                  <span className="fm-row__txt">
                    <b>{f.title}</b>
                    <em>
                      {f.questions} question{f.questions === 1 ? "" : "s"} · {f.responses} response{f.responses === 1 ? "" : "s"}
                      {f.last_response ? ` · last ${ago(f.last_response)}` : ""}
                    </em>
                  </span>
                  <span className={`fm-chip ${f.accepting ? "is-on" : ""}`}>{f.accepting ? "Accepting" : "Closed"}</span>
                </button>
                <div className="fm-row__act">
                  <button type="button" className="ga-btn ga-btn--ghost ga-btn--sm" onClick={async () => say((await copyText(formLink(f.code))) ? "Link copied" : formLink(f.code))}>
                    🔗 Copy link
                  </button>
                  <button type="button" className="ga-btn ga-btn--soft ga-btn--sm" onClick={() => go({ f: f.form_id, tab: "responses" })}>
                    Responses ({f.responses})
                  </button>
                  <button type="button" className="fb-ic" title="Make a copy" onClick={() => copyForm(f)}>
                    ⧉
                  </button>
                  <button type="button" className="fb-ic" title="Delete" onClick={() => delForm(f)}>
                    🗑
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
      <style>{LIST_CSS}</style>
    </>
  );
}

/* ---------------- Ek form: Questions / Responses / Settings ---------------- */
function Editor({ campaignId, fid, tab, go, say }) {
  const [form, setForm] = useState(null);
  const [err, setErr] = useState("");
  const [save, setSave] = useState("saved"); // saved | dirty | saving | error
  const [resp, setResp] = useState({ list: null, loading: false, error: "" });
  const [share, setShare] = useState(false);
  const [preview, setPreview] = useState(false);
  const timer = useRef(null);
  const latest = useRef(null);
  const ver = useRef(0);

  const load = useCallback(async () => {
    setErr("");
    const { data, error } = await rpc("admin", "api.admin_form_get", { p_form: fid });
    if (error || !data) return setErr(error ? errText(error) : "Form not found");
    setForm(data);
  }, [fid]);
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const loadResp = useCallback(async () => {
    setResp((r) => ({ ...r, loading: true, error: "" }));
    const { data, error } = await rpc("admin", "api.admin_form_responses", { p_form: fid });
    setResp({ list: data || [], loading: false, error: error ? errText(error) : "" });
  }, [fid]);
  useEffect(() => {
    if (tab === "responses") Promise.resolve().then(loadResp);
  }, [tab, loadResp]);

  const doSave = useCallback(async () => {
    timer.current = null;
    const f = latest.current;
    if (!f) return;
    const v = ver.current;
    setSave("saving");
    const { error } = await rpc("admin", "api.admin_form_save", {
      p_campaign: campaignId,
      p_payload: { form_id: f.form_id, title: f.title, description: f.description || "", fields: f.fields || [], settings: f.settings || {}, accepting: !!f.accepting },
    });
    if (error) {
      setSave("error");
      say("Couldn't save: " + errText(error));
      return;
    }
    if (v === ver.current) setSave("saved");
  }, [campaignId, say]);

  const change = (next) => {
    setForm(next);
    latest.current = next;
    ver.current += 1;
    setSave("dirty");
    clearTimeout(timer.current);
    timer.current = setTimeout(doSave, 900);
  };
  // band karne se pehle bacha hua save
  useEffect(() => {
    const warn = (e) => {
      if (save === "dirty" || save === "saving") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [save]);
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
        doSave();
      }
    },
    [doSave]
  );

  if (err)
    return (
      <Panel>
        <Note tone="red" icon="⚠️">
          {err}
        </Note>
        <button type="button" className="ga-btn ga-btn--ghost" onClick={() => go(null)}>
          ← All forms
        </button>
      </Panel>
    );
  if (!form) return <p className="fm-loading">Loading form…</p>;

  const link = formLink(form.code);
  const setSet = (p) => change({ ...form, settings: { ...(form.settings || {}), ...p } });

  return (
    <div className="fm-ed">
      <div className="fm-bar">
        <button type="button" className="fm-back" onClick={() => go(null)}>
          ← All forms
        </button>
        <span className="fm-bar__t">{form.title || "Untitled form"}</span>
        <span className={`fm-save fm-save--${save}`}>{{ saved: "✓ All changes saved", dirty: "Unsaved changes…", saving: "Saving…", error: "⚠ Not saved" }[save]}</span>
        <span className="fm-sp" />
        <button type="button" className="ga-btn ga-btn--ghost ga-btn--sm" onClick={() => setPreview(true)}>
          👁 Preview
        </button>
        <button type="button" className="ga-btn ga-btn--primary ga-btn--sm" onClick={() => setShare(true)}>
          Send
        </button>
      </div>
      <nav className="fm-tabs" role="tablist">
        {[
          ["questions", "Questions"],
          ["responses", `Responses${form.responses ? ` (${resp.list ? resp.list.length : form.responses})` : ""}`],
          ["settings", "Settings"],
        ].map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "is-on" : ""} onClick={() => go({ f: fid, ...(k === "questions" ? {} : { tab: k }) })}>
            {l}
          </button>
        ))}
      </nav>

      {!form.accepting && tab !== "settings" && (
        <div className="fm-closed">
          This form is not accepting responses — creators who open the link see a &quot;closed&quot; message.{" "}
          <button type="button" onClick={() => change({ ...form, accepting: true })}>
            Turn on
          </button>
        </div>
      )}

      {tab === "questions" && <FormBuilder form={form} onChange={change} say={say} />}

      {tab === "responses" && (
        <FormResponses
          form={form}
          list={resp.list}
          loading={resp.loading}
          error={resp.error}
          reload={loadResp}
          campaignId={campaignId}
          onToggleAccepting={(v) => change({ ...form, accepting: v })}
          say={say}
        />
      )}

      {tab === "settings" && (
        <div className="fm-set">
          <section className="fm-card">
            <h3>Responses</h3>
            <Toggle label="Accepting responses" sub="Turn off to close the form. The link then shows a closed message." on={!!form.accepting} set={(v) => change({ ...form, accepting: v })} />
            {!form.accepting && (
              <label className="fm-field">
                <span>Message when closed</span>
                <textarea rows={2} value={form.settings?.closed_msg || ""} placeholder="This form is no longer accepting responses." maxLength={500} onChange={(e) => setSet({ closed_msg: e.target.value })} />
              </label>
            )}
            <Toggle label="Collect email addresses" sub="Adds a required Email question at the top of the form." on={!!form.settings?.collect_email} set={(v) => setSet({ collect_email: v })} />
            <Toggle label="Limit to 1 response per creator" sub="Only for creators logged in to Bounty — others can still fill it more than once." on={!!form.settings?.one_per_user} set={(v) => setSet({ one_per_user: v })} />
          </section>
          <section className="fm-card">
            <h3>Presentation</h3>
            <Toggle label="Show progress bar" sub="On forms with sections — shows Page 1 of 3." on={form.settings?.show_progress !== false} set={(v) => setSet({ show_progress: v })} />
            <Toggle label="Shuffle question order" sub="Questions inside each section appear in a different order for each person." on={!!form.settings?.shuffle_q} set={(v) => setSet({ shuffle_q: v })} />
          </section>
          <section className="fm-card">
            <h3>After submitting</h3>
            <label className="fm-field">
              <span>Confirmation message</span>
              <textarea rows={2} value={form.settings?.confirm || ""} placeholder="Your response has been recorded." maxLength={1000} onChange={(e) => setSet({ confirm: e.target.value })} />
            </label>
            <Toggle label='Show "Submit another response" link' on={form.settings?.allow_again !== false} set={(v) => setSet({ allow_again: v })} />
          </section>
          <section className="fm-card">
            <h3>Form link</h3>
            <div className="fm-link">
              <input readOnly value={link} onFocus={(e) => e.target.select()} />
              <button type="button" className="ga-btn ga-btn--soft ga-btn--sm" onClick={async () => say((await copyText(link)) ? "Link copied" : link)}>
                Copy
              </button>
            </div>
          </section>
          <section className="fm-card fm-card--danger">
            <h3>Delete form</h3>
            <p>Deletes the form and all {form.responses || 0} responses. The link stops working.</p>
            <button
              type="button"
              className="ga-btn ga-btn--danger ga-btn--sm"
              onClick={async () => {
                if (!window.confirm(`Delete "${form.title}" and all its responses? This can't be undone.`)) return;
                clearTimeout(timer.current);
                timer.current = null;
                const { error } = await rpc("admin", "api.admin_form_delete", { p_form: fid });
                if (error) return say(errText(error));
                say("Form deleted");
                go(null);
              }}
            >
              Delete form
            </button>
          </section>
        </div>
      )}

      {share && (
        <div className="fm-modal" role="dialog" aria-modal="true" aria-label="Send form" onClick={(e) => e.target === e.currentTarget && setShare(false)}>
          <div className="fm-modal__box">
            <div className="fm-modal__head">
              <h3>Send form</h3>
              <button type="button" className="fb-ic" aria-label="Close" onClick={() => setShare(false)}>
                ×
              </button>
            </div>
            <p className="fm-modal__sub">Anyone with this link can fill the form — no login needed.</p>
            <div className="fm-link">
              <input readOnly value={link} onFocus={(e) => e.target.select()} autoFocus />
              <button type="button" className="ga-btn ga-btn--primary ga-btn--sm" onClick={async () => say((await copyText(link)) ? "Link copied" : link)}>
                Copy
              </button>
            </div>
            <div className="fm-share">
              <a className="ga-btn ga-btn--ghost ga-btn--sm" href={`https://wa.me/?text=${encodeURIComponent(`${form.title}\n${link}`)}`} target="_blank" rel="noreferrer">
                Share on WhatsApp
              </a>
              <a className="ga-btn ga-btn--ghost ga-btn--sm" href={link} target="_blank" rel="noreferrer">
                Open form ↗
              </a>
            </div>
            {!form.accepting && (
              <Note tone="amber" icon="⏸">
                This form is closed right now — turn on &quot;Accepting responses&quot; before sending.
              </Note>
            )}
          </div>
        </div>
      )}

      {preview && (
        <div className="fm-pre" role="dialog" aria-modal="true" aria-label="Form preview">
          <div className="fm-pre__bar">
            <b>Preview</b>
            <span>This is how creators see it. Nothing you submit here is saved.</span>
            <button type="button" className="ga-btn ga-btn--ghost ga-btn--sm" onClick={() => setPreview(false)}>
              Close preview
            </button>
          </div>
          <div className="fm-pre__body">
            <FormFill key={uid()} form={form} preview onSubmit={async () => {}} onUpload={async () => ({})} />
          </div>
        </div>
      )}
      <style>{ED_CSS}</style>
    </div>
  );
}

function Toggle({ label, sub, on, set }) {
  return (
    <label className="fm-tog">
      <span className="fm-tog__txt">
        <b>{label}</b>
        {sub && <em>{sub}</em>}
      </span>
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />
      <span className="fb-switch" aria-hidden="true" />
    </label>
  );
}

const LIST_CSS = `
.fm-new { display: flex; gap: 16px; flex-wrap: wrap; }
.fm-tpl { width: 170px; display: flex; flex-direction: column; gap: 10px; align-items: flex-start; padding: 0; border: 0; background: none; cursor: pointer; font: inherit; text-align: left; }
.fm-tpl b { font-size: 13.5px; color: var(--ad-ink); }
.fm-tpl__pic { width: 170px; height: 128px; border: 1px solid var(--ad-line-2); border-radius: 10px; background: #fff; display: flex; flex-direction: column; justify-content: center; gap: 10px; padding: 0 22px; box-sizing: border-box; transition: border-color .15s; }
.fm-tpl:hover .fm-tpl__pic { border-color: var(--ad-primary); }
.fm-tpl__pic--blank { align-items: center; font-size: 46px; color: var(--ad-primary); font-weight: 300; }
.fm-tpl__pic i { display: block; height: 10px; border-radius: 4px; background: var(--ad-lilac-2); }
.fm-tpl__pic i:first-child { width: 70%; background: var(--ad-primary); opacity: .7; }
.fm-tpl:disabled { opacity: .6; cursor: wait; }
.fm-list { display: flex; flex-direction: column; }
.fm-none { margin: 0; padding: 18px 0 6px; font-size: 14px; color: var(--ad-muted); }
.fm-row { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-top: 1px solid var(--ad-line); flex-wrap: wrap; }
.fm-row:first-child { border-top: 0; }
.fm-row__main { flex: 1; min-width: 240px; display: flex; align-items: center; gap: 14px; border: 0; background: none; padding: 6px; border-radius: 10px; cursor: pointer; text-align: left; font: inherit; }
.fm-row__main:hover { background: var(--ad-soft-2); }
.fm-row__ic { width: 40px; height: 40px; border-radius: 10px; background: var(--ad-lilac); display: grid; place-items: center; font-size: 19px; flex-shrink: 0; }
.fm-row__txt { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
.fm-row__txt b { font-size: 14.5px; color: var(--ad-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fm-row__txt em { font-style: normal; font-size: 12.5px; color: var(--ad-muted); }
.fm-chip { flex-shrink: 0; padding: 4px 10px; border-radius: 99px; font-size: 11.5px; font-weight: 800; background: var(--ad-soft); color: var(--ad-muted); }
.fm-chip.is-on { background: var(--ad-green-bg); color: var(--ad-green); }
.fm-row__act { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.fb-ic { width: 36px; height: 36px; border: 0; border-radius: 50%; background: none; font-size: 16px; color: var(--ad-muted); cursor: pointer; }
.fb-ic:hover { background: var(--ad-soft); }
`;

const ED_CSS = `
.fm-loading { padding: 40px; text-align: center; color: var(--ad-muted); }
.fm-ed { display: flex; flex-direction: column; gap: 12px; min-width: 0; max-width: 100%; }
.fm-ed > * { min-width: 0; }
.fm-bar { position: relative; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 10px 14px; background: rgba(255,255,255,.96); backdrop-filter: blur(6px); border: 1px solid var(--ad-line); border-radius: 12px; }
.fm-back { border: 0; background: none; font: inherit; font-size: 13.5px; font-weight: 700; color: var(--ad-primary-ink); cursor: pointer; }
.fm-bar__t { font-family: var(--ad-head); font-size: 16px; font-weight: 800; color: var(--ad-ink); max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fm-save { font-size: 12px; color: var(--ad-muted); }
.fm-save--error { color: var(--ad-red); font-weight: 700; }
.fm-save--saved { color: var(--ad-green); }
.fm-sp { flex: 1; }
.fm-tabs { display: flex; justify-content: center; gap: 8px; border-bottom: 1px solid var(--ad-line); }
.fm-tabs button { border: 0; background: none; padding: 10px 16px; font: inherit; font-size: 14px; font-weight: 700; color: var(--ad-muted); border-bottom: 3px solid transparent; cursor: pointer; }
.fm-tabs button.is-on { color: var(--ad-primary); border-bottom-color: var(--ad-primary); }
.fm-closed { max-width: 770px; width: 100%; margin: 0 auto; box-sizing: border-box; padding: 10px 14px; border-radius: 10px; background: var(--ad-orange-bg); color: var(--ad-orange); font-size: 13.5px; font-weight: 600; }
.fm-closed button { border: 0; background: none; font: inherit; font-weight: 800; color: var(--ad-primary-ink); text-decoration: underline; cursor: pointer; }
.fm-set { max-width: 770px; width: 100%; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
.fm-card { background: #fff; border: 1px solid var(--ad-line); border-radius: 12px; padding: 20px 24px; }
.fm-card h3 { margin: 0 0 6px; font-family: var(--ad-head); font-size: 16px; font-weight: 800; color: var(--ad-ink); }
.fm-card p { margin: 0 0 12px; font-size: 13.5px; color: var(--ad-muted); }
.fm-card--danger h3 { color: var(--ad-red); }
.fm-tog { position: relative; display: flex; align-items: center; gap: 14px; padding: 14px 0; border-bottom: 1px solid var(--ad-line); cursor: pointer; }
.fm-tog:last-child { border-bottom: 0; }
.fm-tog__txt { flex: 1; display: flex; flex-direction: column; gap: 3px; }
.fm-tog__txt b { font-size: 14px; color: var(--ad-ink); }
.fm-tog__txt em { font-style: normal; font-size: 12.5px; color: var(--ad-muted); }
.fm-tog input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.fm-tog .fb-switch, .fm-ed .fr-acc .fb-switch { width: 36px; height: 14px; border-radius: 99px; background: #c6cad6; position: relative; flex-shrink: 0; }
.fm-tog .fb-switch::after { content: ""; position: absolute; top: -3px; left: -2px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.35); transition: .15s; }
.fm-tog input:checked + .fb-switch { background: #c5bdfb; }
.fm-tog input:checked + .fb-switch::after { left: 18px; background: var(--ad-primary); }
.fm-tog input:focus-visible + .fb-switch { outline: 2px solid var(--ad-primary); outline-offset: 3px; }
.fm-field { display: flex; flex-direction: column; gap: 6px; padding: 12px 0; }
.fm-field span { font-size: 13px; font-weight: 700; color: var(--ad-text); }
.fm-field textarea { border: 1px solid var(--ad-line-2); border-radius: 8px; padding: 10px 12px; font: inherit; font-size: 14px; resize: vertical; }
.fm-link { display: flex; gap: 8px; }
.fm-link input { flex: 1; min-width: 0; height: 38px; padding: 0 12px; border: 1px solid var(--ad-line-2); border-radius: 8px; font: inherit; font-size: 14px; color: var(--ad-ink); background: var(--ad-soft-2); }
.fm-modal { position: fixed; inset: 0; z-index: 100; background: rgba(20,28,50,.45); display: grid; place-items: center; padding: 16px; }
.fm-modal__box { width: 100%; max-width: 520px; background: #fff; border-radius: 14px; padding: 20px 22px; box-shadow: 0 20px 60px rgba(0,0,0,.25); display: flex; flex-direction: column; gap: 14px; }
.fm-modal__head { display: flex; align-items: center; justify-content: space-between; }
.fm-modal__head h3 { margin: 0; font-family: var(--ad-head); font-size: 19px; font-weight: 800; color: var(--ad-ink); }
.fm-modal__sub { margin: -6px 0 0; font-size: 13px; color: var(--ad-muted); }
.fm-share { display: flex; gap: 8px; flex-wrap: wrap; }
.fm-pre { position: fixed; inset: 0; z-index: 100; background: #f3ead6; overflow-y: auto; }
.fm-pre__bar { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 10px 16px; background: #fff; border-bottom: 1px solid var(--ad-line); font-size: 13px; color: var(--ad-muted); }
.fm-pre__bar b { color: var(--ad-ink); font-size: 14px; }
.fm-pre__bar button { margin-left: auto; }
.fm-pre__body { padding: 24px 14px 40px; }
@media (max-width: 640px) {
  .fm-bar__t { max-width: 160px; }
  .fm-tabs { justify-content: flex-start; overflow-x: auto; }
  .fm-card { padding: 16px 14px; }
}
`;
