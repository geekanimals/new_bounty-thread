"use client";

import { useState } from "react";
import { useCreator, updateMeta, saveSection, displayName } from "@/services/creator";

/**
 * Campaign page par Apply se pehle (30 Nov 2026): Instagram zaroori — connect karo ya handle haath se likho.
 * Server (api.apply_to_campaign_v2 → NEED_INSTAGRAM) bina handle + naam ke naya apply nahi leta.
 * Likha handle onboarding "Tell us about you" jaisa hi save hota hai (bx_manual + personal + professional);
 * server us handle ka Instagram data (followers / naam) khud dhoondh kar profile mein bhar deta hai.
 */
export default function IgHandleBox({ onSaved, onConnect, onCancel }) {
  const c = useCreator();
  const md = c.meta?.bx_manual || {};
  const pro = c.profile?.professional || {};
  const [handle, setHandle] = useState(md.ig_handle || (pro.ig_handle_self ? "@" + pro.ig_handle_self : ""));
  const [name, setName] = useState(displayName(c) || "");
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    const h = handle.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/[/?#].*$/, "").replace(/^@?/, "@");
    const n = {};
    if (!/^@[a-zA-Z0-9._]{2,30}$/.test(h)) n.handle = "Enter your Instagram handle, like @yourhandle.";
    if (name.trim().length < 2) n.name = "Enter your name.";
    setErrs(n);
    if (Object.keys(n).length) return;
    setBusy(true);
    const ig = h.replace(/^@+/, "");
    const nm = name.trim();
    try {
      await updateMeta({ bx_manual: { ...md, ig_handle: "@" + ig, self_reported: true, at: new Date().toISOString() } });
      const parts = nm.split(/\s+/).filter(Boolean);
      await saveSection("personal", { first_name: parts[0], last_name: parts.slice(1).join(" ") || null }, "ui-manual");
      await saveSection("professional", { display_name: nm, ig_handle_self: ig }, "ui-manual");
    } catch (ex) {
      setErrs({ name: "Couldn't save: " + (ex.message || ex) });
      setBusy(false);
      return;
    }
    setBusy(false);
    onSaved && onSaved();
  };

  return (
    <form className="ihb" onSubmit={save} noValidate>
      <p className="ihb-h">📸 Add your Instagram to apply</p>
      <p className="ihb-sub">Brands need to see your Instagram. Connect it, or just type your handle.</p>
      <button type="button" className="bx-btn bx-btn--dark bx-btn--lg bx-btn--block" onClick={onConnect}>
        Connect Instagram
      </button>
      <p className="ihb-or">or type it</p>
      <label className="ihb-l" htmlFor="ihb-handle">
        Instagram handle
      </label>
      <input id="ihb-handle" className={`bx-input ${errs.handle ? "is-err" : ""}`} placeholder="@yourhandle" autoCapitalize="none" value={handle} onChange={(e) => (setHandle(e.target.value), setErrs({ ...errs, handle: "" }))} />
      {errs.handle && <p className="bx-err">{errs.handle}</p>}
      <label className="ihb-l" htmlFor="ihb-name">
        Full name
      </label>
      <input id="ihb-name" className={`bx-input ${errs.name ? "is-err" : ""}`} placeholder="Your name" autoComplete="name" value={name} onChange={(e) => (setName(e.target.value), setErrs({ ...errs, name: "" }))} />
      {errs.name && <p className="bx-err">{errs.name}</p>}
      <button type="submit" className="bx-btn bx-btn--sky bx-btn--lg bx-btn--block ihb-cta" disabled={busy}>
        {busy ? "Saving…" : "Save & apply →"}
      </button>
      {onCancel && (
        <p>
          <button type="button" className="cb-linkbtn" onClick={onCancel}>
            Cancel
          </button>
        </p>
      )}
      <style>{`
        .ihb { text-align: left; }
        .ihb-h { margin: 0; font-size: 17px; font-weight: 800; color: #0e2a33; }
        .ihb-sub { margin: 4px 0 14px; font-size: 14px; color: #3e4b52; }
        .ihb-or { margin: 12px 0 4px; text-align: center; font-size: 13px; font-weight: 600; color: #5b6770; }
        .ihb-l { display: block; margin: 10px 0 6px; font-size: 12px; font-weight: 800; letter-spacing: .6px; text-transform: uppercase; color: #0e2a33; }
        .ihb .bx-input.is-err { border-color: #e0392f; }
        .ihb-cta { margin-top: 14px; }
      `}</style>
    </form>
  );
}
