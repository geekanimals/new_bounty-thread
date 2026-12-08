"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CHOICE, GRID, LAYOUT, FILE_ACCEPT, pagesOf, checkAnswer, cleanHandle, isEmpty, ytEmbed } from "./fieldTypes";

/**
 * Form bharne wala hissa (Google Form jaisa) — Bounty theme mein.
 * /f/<code> (asli) aur admin ka Preview, dono yahi dikhate hain.
 *   form      = { title, description, fields, settings }
 *   onSubmit  = async (answers) => void      (error throw karo to upar laal patti)
 *   onUpload  = async (field, file) => { url, name, size, type }
 *   preview   = true → Submit kuch nahi bhejta
 *   draftKey  = localStorage key (adha bhara form wapas aane par wahi rehta hai)
 */
export default function FormFill({ form, onSubmit, onUpload, preview = false, draftKey = "" }) {
  const set = form.settings || {};
  // "Collect email addresses" (Settings) → sabse upar Email sawal
  const fields = useMemo(
    () => (set.collect_email ? [{ id: "__email", type: "email", title: "Email", required: true }, ...(form.fields || [])] : form.fields || []),
    [form.fields, set.collect_email]
  );
  const pages = useMemo(() => {
    const ps = pagesOf(fields);
    if (!set.shuffle_q) return ps;
    // "Shuffle question order" — har page ke andar sawal mix (dikhane wale items apni jagah)
    return ps.map((p) => {
      const qs = p.items.filter((f) => !LAYOUT.has(f.type));
      for (let i = qs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [qs[i], qs[j]] = [qs[j], qs[i]];
      }
      let k = 0;
      return { ...p, items: p.items.map((f) => (LAYOUT.has(f.type) ? f : qs[k++])) };
    });
  }, [fields, set.shuffle_q]);
  const [hist, setHist] = useState([]); // pichhle pages (Back ke liye — section jump ke baad bhi sahi)
  const [ans, setAns] = useState({});
  const [errs, setErrs] = useState({});
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState({}); // field id → uploading count
  const [top, setTop] = useState("");
  const [done, setDone] = useState(false);
  const rootRef = useRef(null);

  // adha bhara form yaad rakho
  useEffect(() => {
    if (!draftKey || preview) return;
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) || "null");
      if (d && typeof d === "object") setAns(d);
    } catch {}
  }, [draftKey, preview]);
  useEffect(() => {
    if (!draftKey || preview || done) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify(ans));
    } catch {}
  }, [ans, draftKey, preview, done]);

  const put = (id, v) => {
    setAns((a) => ({ ...a, [id]: v }));
    setErrs((e) => (e[id] ? { ...e, [id]: "" } : e));
  };
  const scrollTop = () => rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const checkPage = (i) => {
    const bad = {};
    for (const f of pages[i]?.items || []) {
      const m = checkAnswer(f, ans[f.id]);
      if (m) bad[f.id] = m;
    }
    setErrs((e) => ({ ...e, ...bad }));
    const first = Object.keys(bad)[0];
    if (first) document.getElementById(`ff-q-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    return !first;
  };

  // "Go to section based on answer" / section ke baad kahan → agla page index ya "submit"
  const target = (i) => {
    let t = "";
    for (const f of pages[i]?.items || []) {
      const a = ans[f.id];
      if (f.goto && (f.type === "radio" || f.type === "dropdown") && typeof a === "string" && f.goto[a]) t = f.goto[a];
    }
    if (!t && pages[i]?.section?.next) t = pages[i].section.next;
    if (t === "submit") return "submit";
    if (t) {
      const j = pages.findIndex((p) => p.section && p.section.id === t);
      if (j > i) return j;
      if (j >= 0) return j;
    }
    return i + 1 < pages.length ? i + 1 : "submit";
  };
  const next = () => {
    if (!checkPage(page)) return;
    const t = target(page);
    if (t === "submit") return;
    setHist((h) => [...h, page]);
    setPage(t);
    scrollTop();
  };
  const back = () => {
    setPage(hist.length ? hist[hist.length - 1] : Math.max(page - 1, 0));
    setHist((h) => h.slice(0, -1));
    scrollTop();
  };

  const submit = async () => {
    setTop("");
    if (!checkPage(page)) return;
    if (Object.values(up).some((n) => n > 0)) return setTop("Please wait — a file is still uploading.");
    // jo pages dekhe hi nahi (section jump se chhoote) unke sawal → __skip (server unpe "required" nahi maangta)
    const seen = new Set([...hist, page]);
    const skip = [];
    pages.forEach((p, i) => {
      if (!seen.has(i)) p.items.forEach((f) => !LAYOUT.has(f.type) && skip.push(f.id));
    });
    // sirf bhare hue jawab, handle saaf
    const out = {};
    if (skip.length) out.__skip = skip;
    for (const f of fields) {
      if (LAYOUT.has(f.type) || skip.includes(f.id)) continue;
      let v = ans[f.id];
      if (isEmpty(v)) continue;
      if (typeof v === "string") v = v.trim();
      if (f.type === "instagram") v = cleanHandle(v);
      if (CHOICE.has(f.type) && f.type !== "dropdown" && f.other) {
        // "Other" chuna par likha kuch nahi → hata do
        if (f.type === "radio" && v === "__other__") v = (ans[`${f.id}__other`] || "").trim();
        if (f.type === "checkbox") v = v.map((x) => (x === "__other__" ? (ans[`${f.id}__other`] || "").trim() : x)).filter(Boolean);
        if (isEmpty(v)) continue;
      }
      out[f.id] = v;
    }
    if (preview) {
      setDone(true);
      return;
    }
    setBusy(true);
    try {
      await onSubmit(out);
      setDone(true);
      try {
        if (draftKey) localStorage.removeItem(draftKey);
      } catch {}
      scrollTop();
    } catch (e) {
      setTop(e?.message || "Couldn't send your response. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const again = () => {
    setAns({});
    setErrs({});
    setHist([]);
    setPage(0);
    setDone(false);
    scrollTop();
  };

  const clearAll = () => {
    if (!window.confirm("Clear all answers from this form?")) return;
    setAns({});
    setErrs({});
    setHist([]);
    setPage(0);
  };

  const addFiles = async (f, list) => {
    const cur = ans[f.id] || [];
    const room = Math.max(0, (Number(f.maxFiles) || 1) - cur.length);
    const files = Array.from(list || []).slice(0, room);
    if (!files.length) return;
    if (preview) {
      put(f.id, [...cur, ...files.map((x) => ({ url: "https://example.com/" + x.name, name: x.name, size: x.size, type: x.type }))]);
      return;
    }
    setUp((u) => ({ ...u, [f.id]: (u[f.id] || 0) + files.length }));
    for (const file of files) {
      try {
        if (file.size > 20 * 1024 * 1024) throw new Error(`${file.name} is bigger than 20 MB`);
        const r = await onUpload(f, file);
        setAns((a) => ({ ...a, [f.id]: [...(a[f.id] || []), r] }));
        setErrs((e) => ({ ...e, [f.id]: "" }));
      } catch (e) {
        setErrs((er) => ({ ...er, [f.id]: e?.message || "Upload failed" }));
      } finally {
        setUp((u) => ({ ...u, [f.id]: (u[f.id] || 1) - 1 }));
      }
    }
  };

  const pg = pages[page] || { items: [] };
  const last = target(page) === "submit";

  return (
    <div className="ff" ref={rootRef}>
      {set.header_image && (
        <div className="ff-banner">
          <img src={set.header_image} alt="" />
        </div>
      )}
      <header className="ff-card ff-head">
        <h1 className="ff-title">{form.title || "Untitled form"}</h1>
        {form.description && <p className="ff-desc">{form.description}</p>}
        {!done && fields.some((f) => f.required) && <p className="ff-req-note">* Indicates required question</p>}
      </header>

      {done ? (
        <section className="ff-card ff-done">
          <div className="ff-done__ic" aria-hidden="true">✓</div>
          <p className="ff-done__msg">{set.confirm || "Your response has been recorded."}</p>
          {set.allow_again !== false && (
            <button type="button" className="ff-link" onClick={again}>
              Submit another response
            </button>
          )}
          {preview && <p className="ff-hint">Preview only — nothing was saved.</p>}
        </section>
      ) : (
        <>
          {top && (
            <div className="ff-alert" role="alert">
              {top}
            </div>
          )}
          {pg.section && (
            <section className="ff-card ff-sec">
              <h2>{pg.section.title || "Untitled section"}</h2>
              {pg.section.description && <p>{pg.section.description}</p>}
            </section>
          )}
          {pg.items.map((f) =>
            LAYOUT.has(f.type) ? (
              <Block key={f.id} f={f} />
            ) : (
            <section key={f.id} id={`ff-q-${f.id}`} className={`ff-card ff-q ${errs[f.id] ? "is-err" : ""}`}>
              <p className="ff-q__t">
                {f.title || "Untitled question"}
                {f.required && <span className="ff-star"> *</span>}
              </p>
              {f.description && <p className="ff-q__d">{f.description}</p>}
              {f.image && <img className="ff-q__img" src={f.image} alt="" />}
              <Field f={f} v={ans[f.id]} other={ans[`${f.id}__other`] || ""} put={put} addFiles={addFiles} uploading={up[f.id] || 0} />
              {errs[f.id] && (
                <p className="ff-err" role="alert">
                  <span aria-hidden="true">ⓘ</span> {errs[f.id]}
                </p>
              )}
            </section>
            )
          )}
          <div className="ff-nav">
            <div className="ff-nav__btns">
              {page > 0 && (
                <button type="button" className="ff-btn ff-btn--ghost" onClick={back}>
                  Back
                </button>
              )}
              {last ? (
                <button type="button" className="ff-btn" onClick={submit} disabled={busy}>
                  {busy ? "Submitting…" : "Submit"}
                </button>
              ) : (
                <button type="button" className="ff-btn" onClick={next}>
                  Next
                </button>
              )}
            </div>
            {pages.length > 1 && set.show_progress !== false && (
              <div className="ff-prog" aria-label={`Page ${page + 1} of ${pages.length}`}>
                <span style={{ width: `${((page + 1) / pages.length) * 100}%` }} />
                <em>
                  Page {page + 1} of {pages.length}
                </em>
              </div>
            )}
            <button type="button" className="ff-link ff-clear" onClick={clearAll}>
              Clear form
            </button>
          </div>
        </>
      )}
      <style>{CSS}</style>
    </div>
  );
}

/* Title and description / Image / Video (sawal nahi) */
function Block({ f }) {
  if (f.type === "image")
    return (
      <section className="ff-card ff-block">
        {f.title && <p className="ff-q__t">{f.title}</p>}
        {f.image && <img className="ff-block__img" src={f.image} alt={f.title || ""} />}
        {f.description && <p className="ff-q__d">{f.description}</p>}
      </section>
    );
  if (f.type === "video") {
    const src = ytEmbed(f.video);
    return (
      <section className="ff-card ff-block">
        {f.title && <p className="ff-q__t">{f.title}</p>}
        {src ? (
          <div className="ff-video">
            <iframe src={src} title={f.title || "Video"} allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy" />
          </div>
        ) : f.video ? (
          <a className="ff-link" href={f.video} target="_blank" rel="noreferrer">
            Watch video ↗
          </a>
        ) : null}
        {f.description && <p className="ff-q__d">{f.description}</p>}
      </section>
    );
  }
  return (
    <section className="ff-card ff-block">
      <p className="ff-block__t">{f.title}</p>
      {f.description && <p className="ff-desc">{f.description}</p>}
    </section>
  );
}

// "Shuffle option order" — har bharne wale ke liye ek baar (page par wahi kram rahe)
const SHUF = new Map();
function order(f) {
  const o = f.options || [];
  if (!f.shuffle) return o;
  const key = f.id + "|" + o.join("\u0001");
  if (!SHUF.has(key)) {
    const a = [...o];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    SHUF.set(key, a);
  }
  return SHUF.get(key);
}

function Field({ f, v, other, put, addFiles, uploading }) {
  const t = f.type;
  const txt = (type, extra = {}) => (
    <input className="ff-in" type={type} value={v || ""} placeholder="Your answer" onChange={(e) => put(f.id, e.target.value)} {...extra} />
  );
  if (t === "short") return txt("text", { maxLength: 1000 });
  if (t === "email") return txt("email", { inputMode: "email", autoComplete: "email" });
  if (t === "phone") return txt("tel", { inputMode: "tel", autoComplete: "tel", placeholder: "e.g. 98765 43210" });
  if (t === "number") return txt("text", { inputMode: "decimal", placeholder: "Your answer" + (f.min !== "" && f.min != null && f.max !== "" && f.max != null ? ` (${f.min}–${f.max})` : "") });
  if (t === "url") return txt("url", { inputMode: "url", placeholder: "https://" });
  if (t === "date") return <input className="ff-in ff-in--short" type="date" value={v || ""} onChange={(e) => put(f.id, e.target.value)} />;
  if (t === "time") return <input className="ff-in ff-in--short" type="time" value={v || ""} onChange={(e) => put(f.id, e.target.value)} />;
  if (t === "instagram")
    return (
      <div className="ff-ig">
        <span>@</span>
        <input className="ff-in" type="text" value={v || ""} placeholder="username" autoCapitalize="none" autoCorrect="off" onChange={(e) => put(f.id, e.target.value.replace(/^@/, ""))} />
      </div>
    );
  if (t === "paragraph")
    return (
      <textarea
        className="ff-in ff-ta"
        rows={1}
        value={v || ""}
        placeholder="Your answer"
        maxLength={10000}
        onChange={(e) => {
          put(f.id, e.target.value);
          e.target.style.height = "auto";
          e.target.style.height = e.target.scrollHeight + "px";
        }}
      />
    );
  if (t === "radio" || t === "checkbox") {
    const multi = t === "checkbox";
    const opts = order(f);
    const list = multi ? v || [] : v;
    const on = (o) => (multi ? list.includes(o) : list === o);
    const toggle = (o) => {
      if (multi) put(f.id, on(o) ? list.filter((x) => x !== o) : [...list, o]);
      else put(f.id, o);
    };
    return (
      <div className="ff-opts">
        {opts.map((o, i) => (
          <label key={i} className={`ff-opt ${on(o) ? "is-on" : ""}`}>
            <input type={multi ? "checkbox" : "radio"} name={f.id} checked={on(o)} onChange={() => toggle(o)} />
            <span className={multi ? "ff-box" : "ff-dot"} aria-hidden="true" />
            <span className="ff-opt__txt">
              {o}
              {f.optImages?.[o] && <img className="ff-opt__img" src={f.optImages[o]} alt="" />}
            </span>
          </label>
        ))}
        {f.other && (
          <label className={`ff-opt ff-opt--other ${on("__other__") ? "is-on" : ""}`}>
            <input type={multi ? "checkbox" : "radio"} name={f.id} checked={on("__other__")} onChange={() => toggle("__other__")} />
            <span className={multi ? "ff-box" : "ff-dot"} aria-hidden="true" />
            <span>Other:</span>
            <input
              className="ff-in ff-in--other"
              type="text"
              value={other}
              onChange={(e) => {
                put(`${f.id}__other`, e.target.value);
                if (e.target.value && !on("__other__")) toggle("__other__");
              }}
            />
          </label>
        )}
        {!multi && !f.required && v && (
          <button type="button" className="ff-link ff-clearsel" onClick={() => put(f.id, "")}>
            Clear selection
          </button>
        )}
      </div>
    );
  }
  if (t === "dropdown")
    return (
      <select className="ff-in ff-sel" value={v || ""} onChange={(e) => put(f.id, e.target.value)}>
        <option value="">Choose</option>
        {order(f).map((o, i) => (
          <option key={i} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  if (t === "scale") {
    const min = Number(f.min ?? 1),
      max = Number(f.max ?? 5);
    const nums = [];
    for (let i = min; i <= max; i++) nums.push(i);
    return (
      <div className="ff-scale">
        {f.minLabel && <span className="ff-scale__l">{f.minLabel}</span>}
        <div className="ff-scale__row">
          {nums.map((n) => (
            <label key={n} className={`ff-scale__n ${v === n ? "is-on" : ""}`}>
              <span>{n}</span>
              <input type="radio" name={f.id} checked={v === n} onChange={() => put(f.id, n)} />
              <span className="ff-dot" aria-hidden="true" />
            </label>
          ))}
        </div>
        {f.maxLabel && <span className="ff-scale__l">{f.maxLabel}</span>}
      </div>
    );
  }
  if (t === "rating") {
    const max = Number(f.max || 5);
    return (
      <div className="ff-stars" role="radiogroup">
        {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" role="radio" aria-checked={v === n} aria-label={`${n} of ${max}`} className={`ff-star-b ${v >= n ? "is-on" : ""}`} onClick={() => put(f.id, n)}>
            ★
          </button>
        ))}
      </div>
    );
  }
  if (GRID.has(t)) {
    const multi = t === "grid_check";
    const val = v || {};
    const on = (r, c) => (multi ? (val[r] || []).includes(c) : val[r] === c);
    const tog = (r, c) => {
      const nv = { ...val };
      if (multi) {
        const cur = nv[r] || [];
        nv[r] = cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c];
        if (!nv[r].length) delete nv[r];
      } else nv[r] = c;
      put(f.id, nv);
    };
    return (
      <div className="ff-grid-wrap">
        <table className="ff-grid">
          <thead>
            <tr>
              <th />
              {(f.cols || []).map((c, i) => (
                <th key={i}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(f.rows || []).map((r, ri) => (
              <tr key={ri}>
                <th scope="row">{r}</th>
                {(f.cols || []).map((c, ci) => (
                  <td key={ci}>
                    <label className="ff-grid__c">
                      <input type={multi ? "checkbox" : "radio"} name={`${f.id}-${ri}`} checked={on(r, c)} onChange={() => tog(r, c)} aria-label={`${r}: ${c}`} />
                      <span className={multi ? "ff-box" : "ff-dot"} aria-hidden="true" />
                    </label>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (t === "file") {
    const list = v || [];
    const max = Number(f.maxFiles) || 1;
    const acc = (FILE_ACCEPT[f.accept] || FILE_ACCEPT.any).accept;
    return (
      <div className="ff-files">
        {list.map((x, i) => (
          <div key={i} className="ff-file">
            <span className="ff-file__ic" aria-hidden="true">
              {/^image\//.test(x.type) ? "🖼" : /^video\//.test(x.type) ? "🎬" : "📄"}
            </span>
            <a href={x.url} target="_blank" rel="noreferrer">
              {x.name || "file"}
            </a>
            <button type="button" aria-label="Remove file" onClick={() => put(f.id, list.filter((_, j) => j !== i))}>
              ×
            </button>
          </div>
        ))}
        {uploading > 0 && <p className="ff-hint">Uploading {uploading} file{uploading > 1 ? "s" : ""}…</p>}
        {list.length + uploading < max && (
          <label className="ff-upbtn">
            <input type="file" accept={acc || undefined} multiple={max > 1} onChange={(e) => (addFiles(f, e.target.files), (e.target.value = ""))} />⇪ Add file
          </label>
        )}
        <p className="ff-hint">
          {max > 1 ? `Up to ${max} files` : "1 file"} · {(FILE_ACCEPT[f.accept] || FILE_ACCEPT.any).label} · max 20 MB each
        </p>
      </div>
    );
  }
  return null;
}

const CSS = `
.ff { --ff-ink:#14231a; --ff-text:#3e4b52; --ff-muted:#7a6a4a; --ff-line:#e2d3b0; --ff-card:#fffaf0; --ff-green:#123524; --ff-gold:#e8b04a; --ff-red:#b8401f;
  max-width: 680px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; font-family: var(--bx-jak, system-ui, sans-serif); color: var(--ff-text); scroll-margin-top: 12px; }
.ff-banner { border-radius: 14px; overflow: hidden; aspect-ratio: 4 / 1; background: #f3e6c8; }
.ff-banner img { width: 100%; height: 100%; object-fit: cover; display: block; }
.ff-card { background: var(--ff-card); border: 1px solid var(--ff-line); border-radius: 14px; padding: 22px 24px; box-shadow: 0 4px 16px rgba(20,35,26,.05); }
.ff-head { border-top: 9px solid var(--ff-green); }
.ff-title { margin: 0; font-family: var(--bx-serif, Georgia, serif); font-size: 30px; font-weight: 600; line-height: 1.2; color: var(--ff-ink); word-break: break-word; }
.ff-desc { margin: 10px 0 0; font-size: 14.5px; line-height: 1.6; white-space: pre-wrap; word-break: break-word; }
.ff-req-note { margin: 14px 0 0; padding-top: 12px; border-top: 1px solid var(--ff-line); font-size: 13px; color: var(--ff-red); }
.ff-sec { background: var(--ff-green); border-color: var(--ff-green); color: #fbf3e2; }
.ff-sec h2 { margin: 0; font-family: var(--bx-serif, Georgia, serif); font-size: 21px; font-weight: 600; }
.ff-sec p { margin: 8px 0 0; font-size: 14px; line-height: 1.55; white-space: pre-wrap; opacity: .9; }
.ff-q.is-err { border-color: var(--ff-red); box-shadow: 0 0 0 1px var(--ff-red); }
.ff-q__t { margin: 0; font-size: 16px; font-weight: 700; line-height: 1.45; color: var(--ff-ink); white-space: pre-wrap; word-break: break-word; }
.ff-star { color: var(--ff-red); }
.ff-q__d { margin: 4px 0 0; font-size: 13.5px; line-height: 1.5; color: var(--ff-muted); white-space: pre-wrap; }
.ff-q__img { display: block; max-width: 100%; max-height: 320px; margin-top: 12px; border-radius: 10px; }
.ff-q > .ff-in, .ff-q > .ff-ig, .ff-q > .ff-opts, .ff-q > .ff-scale, .ff-q > .ff-stars, .ff-q > .ff-grid-wrap, .ff-q > .ff-files, .ff-q > select { margin-top: 16px; }
.ff-in { width: 100%; max-width: 100%; box-sizing: border-box; border: 0; border-bottom: 1.5px solid var(--ff-line); background: transparent; padding: 8px 2px; font: inherit; font-size: 15px; color: var(--ff-ink); outline: none; border-radius: 0; transition: border-color .15s; }
.ff-in:focus { border-bottom: 2px solid var(--ff-green); }
.ff-in--short { max-width: 220px; }
.ff-ta { resize: none; overflow: hidden; min-height: 40px; }
.ff-sel { max-width: 320px; border: 1.5px solid var(--ff-line); border-radius: 8px; padding: 10px 12px; background: #fff; }
.ff-ig { display: flex; align-items: center; gap: 4px; max-width: 360px; }
.ff-ig > span { font-weight: 700; color: var(--ff-muted); }
.ff-opts { display: flex; flex-direction: column; gap: 4px; }
.ff-opt { position: relative; display: flex; align-items: center; gap: 12px; min-height: 40px; padding: 4px 6px; border-radius: 8px; cursor: pointer; font-size: 15px; color: var(--ff-ink); }
.ff-opt:hover { background: rgba(18,53,36,.05); }
.ff-opt input[type=radio], .ff-opt input[type=checkbox], .ff-scale__n input, .ff-grid__c input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.ff-dot, .ff-box { flex: 0 0 20px; width: 20px; height: 20px; border: 2px solid #8a7b5c; border-radius: 50%; display: inline-grid; place-items: center; box-sizing: border-box; transition: .15s; }
.ff-box { border-radius: 4px; }
.is-on > .ff-dot, input:checked + .ff-dot { border-color: var(--ff-green); }
.is-on > .ff-dot::after, input:checked + .ff-dot::after { content: ""; width: 10px; height: 10px; border-radius: 50%; background: var(--ff-green); }
.is-on > .ff-box, input:checked + .ff-box { background: var(--ff-green); border-color: var(--ff-green); }
.is-on > .ff-box::after, input:checked + .ff-box::after { content: "✓"; color: #fff; font-size: 13px; font-weight: 800; line-height: 1; }
input:focus-visible + .ff-dot, input:focus-visible + .ff-box { box-shadow: 0 0 0 3px rgba(232,176,74,.5); }
.ff-opt--other { flex-wrap: wrap; }
.ff-in--other { flex: 1; min-width: 140px; padding: 4px 2px; }
.ff-clearsel { align-self: flex-end; }
.ff-scale { display: flex; align-items: flex-end; gap: 12px; flex-wrap: wrap; }
.ff-scale__l { font-size: 13.5px; color: var(--ff-muted); padding-bottom: 6px; }
.ff-scale__row { display: flex; gap: 4px; flex-wrap: wrap; }
.ff-scale__n { position: relative; display: flex; flex-direction: column; align-items: center; gap: 8px; min-width: 38px; padding: 6px 4px; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 700; color: var(--ff-ink); }
.ff-scale__n:hover { background: rgba(18,53,36,.05); }
.ff-stars { display: flex; gap: 4px; flex-wrap: wrap; }
.ff-star-b { border: 0; background: none; font-size: 34px; line-height: 1; color: #d9ccae; cursor: pointer; padding: 2px; transition: transform .1s, color .1s; }
.ff-star-b.is-on { color: var(--ff-gold); }
.ff-star-b:hover { transform: scale(1.12); }
.ff-grid-wrap { overflow-x: auto; }
.ff-grid { border-collapse: collapse; min-width: 100%; font-size: 13.5px; }
.ff-grid th { font-weight: 600; color: var(--ff-muted); padding: 8px 10px; text-align: center; white-space: nowrap; }
.ff-grid tbody th { text-align: left; color: var(--ff-ink); white-space: normal; min-width: 110px; }
.ff-grid tbody tr:nth-child(odd) { background: rgba(18,53,36,.04); }
.ff-grid td { text-align: center; padding: 8px; }
.ff-grid__c { position: relative; display: inline-grid; place-items: center; cursor: pointer; padding: 4px; }
.ff-files { display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
.ff-file { display: flex; align-items: center; gap: 10px; max-width: 100%; padding: 8px 12px; border: 1px solid var(--ff-line); border-radius: 10px; background: #fff; }
.ff-file a { color: var(--ff-green); font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 240px; }
.ff-file button { border: 0; background: none; font-size: 18px; color: var(--ff-muted); cursor: pointer; }
.ff-upbtn { display: inline-flex; align-items: center; gap: 6px; height: 38px; padding: 0 16px; border: 1.5px solid var(--ff-green); border-radius: 8px; color: var(--ff-green); font-weight: 700; font-size: 14px; cursor: pointer; }
.ff-upbtn input { display: none; }
.ff-hint { margin: 0; font-size: 12.5px; color: var(--ff-muted); }
.ff-err { margin: 12px 0 0; font-size: 13px; color: var(--ff-red); }
.ff-alert { padding: 12px 16px; border-radius: 10px; background: #fde7df; color: var(--ff-red); font-size: 14px; font-weight: 600; }
.ff-nav { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; padding: 4px 0 24px; }
.ff-nav__btns { display: flex; gap: 10px; }
.ff-btn { height: 42px; padding: 0 26px; border: 0; border-radius: 10px; background: var(--ff-green); color: #fbf3e2; font: inherit; font-size: 15px; font-weight: 800; cursor: pointer; }
.ff-btn:hover { filter: brightness(1.15); }
.ff-btn:disabled { opacity: .6; cursor: wait; }
.ff-btn--ghost { background: transparent; color: var(--ff-green); border: 1.5px solid var(--ff-green); }
.ff-prog { flex: 1; min-width: 140px; display: flex; align-items: center; gap: 10px; }
.ff-prog span { display: block; height: 8px; border-radius: 99px; background: var(--ff-gold); max-width: 160px; }
.ff-prog em { font-style: normal; font-size: 12.5px; color: var(--ff-muted); white-space: nowrap; }
.ff-link { border: 0; background: none; padding: 0; color: var(--ff-green); font: inherit; font-size: 14px; font-weight: 700; text-decoration: underline; cursor: pointer; }
.ff-clear { margin-left: auto; }
.ff-done { text-align: center; padding: 36px 24px; }
.ff-block__t { margin: 0; font-family: var(--bx-serif, Georgia, serif); font-size: 20px; font-weight: 600; color: var(--ff-ink); white-space: pre-wrap; }
.ff-block__img { display: block; max-width: 100%; margin: 12px auto 0; border-radius: 10px; }
.ff-video { position: relative; margin-top: 12px; aspect-ratio: 16 / 9; border-radius: 10px; overflow: hidden; background: #000; }
.ff-video iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
.ff-opt__txt { display: flex; flex-direction: column; gap: 8px; }
.ff-opt__img { max-width: 240px; max-height: 180px; border-radius: 8px; object-fit: cover; }
.ff-done__ic { width: 56px; height: 56px; margin: 0 auto 14px; border-radius: 50%; background: var(--ff-green); color: #fbf3e2; display: grid; place-items: center; font-size: 28px; font-weight: 800; }
.ff-done__msg { margin: 0 0 14px; font-size: 16px; line-height: 1.55; color: var(--ff-ink); white-space: pre-wrap; }
@media (max-width: 640px) {
  .ff { gap: 10px; }
  .ff-card { padding: 18px 16px; border-radius: 12px; }
  .ff-title { font-size: 24px; }
  .ff-scale { flex-direction: column; align-items: stretch; gap: 4px; }
  .ff-scale__row { justify-content: space-between; flex-wrap: nowrap; overflow-x: auto; }
  .ff-scale__n { min-width: 30px; }
  .ff-btn { padding: 0 22px; }
}
`;
