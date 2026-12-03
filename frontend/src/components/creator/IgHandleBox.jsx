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
      <button type="button" className="bx-btn bx-btn--dark bx-btn--lg bx-btn--block ihb-ig" onClick={onConnect}>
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
        /* Campaign page ke dark (bhoore) apply box mein dikhta hai — har rang yahin pakka, parent se kuch inherit nahi */
        .ihb { text-align: left; color: #fbf3e2; }
        .ihb p.ihb-h { margin: 0; font-size: 17px; font-weight: 800; color: #fbf3e2; }
        .ihb p.ihb-sub { margin: 4px 0 14px; font-size: 14px; color: rgba(251,243,226,.85); }
        .ihb p.ihb-or { margin: 12px 0 4px; text-align: center; font-size: 13px; font-weight: 600; color: rgba(251,243,226,.75); }
        .ihb .ihb-l { display: block; margin: 12px 0 6px; font-size: 12px; font-weight: 800; letter-spacing: .6px; text-transform: uppercase; color: #fbf3e2; }
        .ihb .bx-input { height: 48px; background: #fffdf6; border: 1px solid #e2d0a8; color: #14231a; -webkit-text-fill-color: #14231a; caret-color: #c0702a; font-size: 16px; font-weight: 600; }
        .ihb .bx-input::placeholder { color: #9a8f78; -webkit-text-fill-color: #9a8f78; font-weight: 500; opacity: 1; }
        .ihb .bx-input:focus { border-color: #e8b04a; box-shadow: 0 0 0 3px rgba(232,176,74,.35); }
        .ihb .bx-input:-webkit-autofill { -webkit-box-shadow: 0 0 0 40px #fffdf6 inset; -webkit-text-fill-color: #14231a; }
        .ihb .bx-input.is-err { border-color: #ff8b6b; box-shadow: 0 0 0 3px rgba(255,139,107,.3); }
        .ihb p.bx-err { margin: 6px 0 0; font-size: 12.5px; font-weight: 600; color: #ffb4a3; }
        .ihb .bx-btn.ihb-ig { background: #fffdf6; color: #0b2530; border: 0; }
        .ihb .bx-btn.ihb-ig:hover { background: #fff; }
        .ihb-cta { margin-top: 16px; }
      `}</style>
    </form>
  );
}
