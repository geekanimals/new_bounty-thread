"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import FormFill from "@/components/forms/FormFill";
import { SUPABASE_URL, SUPABASE_KEY } from "@/lib/supabasePublic";
import { storageKeyFor } from "@/lib/supabase";

/**
 * /f/<code> — Campaign Form ka chhota link (admin ne campaign ke Forms tab se banaya).
 * Login zaroori nahi. Creator pehle se logged in ho to uska token saath jaata hai (jawab uske profile se judta hai).
 * Data: public.form_view / public.form_submit · file → form-upload edge function (R2).
 */

// creator logged in hai? (token sirf saath bhejne ke liye — expire ho gaya to bina token)
function creatorToken() {
  try {
    const raw = localStorage.getItem(storageKeyFor("creator"));
    const s = raw && JSON.parse(raw);
    const tok = s?.access_token || s?.currentSession?.access_token;
    const exp = s?.expires_at || s?.currentSession?.expires_at || 0;
    return tok && exp * 1000 > Date.now() + 30000 ? tok : "";
  } catch {
    return "";
  }
}

async function call(fn, args) {
  const tok = creatorToken();
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${tok || SUPABASE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const txt = await r.text();
  let d = null;
  try {
    d = txt ? JSON.parse(txt) : null;
  } catch {}
  if (!r.ok) throw new Error((d && d.message) || "Something went wrong. Please try again.");
  return d;
}

export default function FormPage() {
  const { code = "" } = useParams();
  const [st, setSt] = useState({ phase: "load" });

  useEffect(() => {
    if (!code || code === "sample") {
      Promise.resolve().then(() => setSt({ phase: "none" }));
      return;
    }
    call("form_view", { p_code: String(code) })
      .then((f) => {
        if (!f) return setSt({ phase: "none" });
        document.title = f.title || "Form";
        setSt({ phase: !f.accepting ? "closed" : f.already ? "already" : "ok", f });
      })
      .catch(() => setSt({ phase: "fail" }));
  }, [code]);

  const upload = async (field, file) => {
    const q = new URLSearchParams({ code: String(code), field: field.id, name: file.name || "file" });
    const r = await fetch(`${SUPABASE_URL}/functions/v1/form-upload?${q}`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": file.type || "application/octet-stream" },
      body: file,
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.ok) throw new Error(d.error || "Upload failed");
    return { url: d.url, name: d.name, size: d.size, type: d.type };
  };

  return (
    <main className="fp">
      <div className="fp-wrap">
        {st.phase === "load" && <p className="fp-msg">Loading form…</p>}
        {(st.phase === "none" || st.phase === "fail") && (
          <div className="fp-box">
            <h1>{st.phase === "none" ? "Form not found" : "Couldn't open this form"}</h1>
            <p>{st.phase === "none" ? "This link may be wrong or the form was deleted. Please check with the person who sent it." : "Please check your internet and try again."}</p>
            {st.phase === "fail" && (
              <button type="button" onClick={() => window.location.reload()}>
                Try again
              </button>
            )}
          </div>
        )}
        {st.phase === "closed" && (
          <div className="fp-box">
            <h1>{st.f.title}</h1>
            <p>{st.f.settings?.closed_msg || "This form is no longer accepting responses. Try contacting the owner of the form if you think this is a mistake."}</p>
          </div>
        )}
        {st.phase === "already" && (
          <div className="fp-box">
            <h1>{st.f.title}</h1>
            <p>You&apos;ve already filled this form — thank you! Only one response is allowed per creator.</p>
          </div>
        )}
        {st.phase === "ok" && <FormFill form={st.f} draftKey={`gk_form_${code}`} onSubmit={(a) => call("form_submit", { p_code: String(code), p_answers: a })} onUpload={upload} />}
        <p className="fp-foot">
          Made with <b>Bounty</b> by Geek Creative Agency · Never submit passwords here.
        </p>
      </div>
      <style>{`
        body { background: #f3ead6; }
        .fp { min-height: 100vh; padding: 28px 14px 40px; background: radial-gradient(circle at 20% 0%, #fbf3e2 0, #f3ead6 60%); }
        .fp-wrap { max-width: 680px; margin: 0 auto; }
        .fp-msg { text-align: center; color: #7a6a4a; font-family: var(--bx-jak); padding: 60px 0; }
        .fp-box { background: #fffaf0; border: 1px solid #e2d3b0; border-top: 9px solid #123524; border-radius: 14px; padding: 26px 24px; font-family: var(--bx-jak); color: #3e4b52; }
        .fp-box h1 { margin: 0 0 10px; font-family: var(--bx-serif); font-size: 26px; font-weight: 600; color: #14231a; }
        .fp-box p { margin: 0; font-size: 14.5px; line-height: 1.6; }
        .fp-box button { margin-top: 16px; height: 40px; padding: 0 20px; border: 0; border-radius: 10px; background: #123524; color: #fbf3e2; font-weight: 800; cursor: pointer; }
        .fp-foot { margin: 18px 0 0; text-align: center; font-family: var(--bx-jak); font-size: 12px; color: #9a8a68; }
      `}</style>
    </main>
  );
}
