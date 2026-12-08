"use client";

import { useRef, useState } from "react";
import { TYPES, TYPE, CHOICE, GRID, LAYOUT, FILE_ACCEPT, VALID_KINDS, newField, newSection, newBlock, changeType, uid, ytEmbed } from "@/components/forms/fieldTypes";
import { uploadMedia } from "@/lib/media";

/**
 * Google Form jaisa builder (admin). form = { title, description, fields, settings }, onChange(nextForm).
 * Ek card "active" hota hai (click karo) — usme poora editor; baaki cards chhota preview.
 * Upar-neeche: ↑ ↓ buttons ya ⠿ pakad ke kheencho (desktop).
 */
export default function FormBuilder({ form, onChange, say }) {
  const [active, setActive] = useState("head");
  const [drag, setDrag] = useState(null);
  const fields = form.fields || [];
  const setFields = (next) => onChange({ ...form, fields: next });
  const patch = (id, p) => setFields(fields.map((f) => (f.id === id ? { ...f, ...p } : f)));

  const insertAfter = (item) => {
    const i = fields.findIndex((f) => f.id === active);
    const next = [...fields];
    next.splice(i < 0 ? fields.length : i + 1, 0, item);
    setFields(next);
    setActive(item.id);
    setTimeout(() => document.getElementById(`fb-${item.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  };
  const addQ = () => {
    const cur = fields.find((f) => f.id === active);
    insertAfter(newField(cur && cur.type !== "section" ? cur.type : "radio"));
  };
  const dup = (f) => insertAfter({ ...JSON.parse(JSON.stringify(f)), id: uid() });
  const del = (f) => {
    const i = fields.findIndex((x) => x.id === f.id);
    const next = fields.filter((x) => x.id !== f.id);
    setFields(next);
    setActive(next[Math.max(0, i - 1)]?.id || "head");
  };
  const move = (from, to) => {
    if (to < 0 || to >= fields.length || from === to) return;
    const next = [...fields];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    setFields(next);
  };

  const sections = fields.filter((f) => f.type === "section").length;
  // "Go to section" ke liye saare sections (naam + number)
  const secList = fields.filter((f) => f.type === "section").map((f, k) => ({ id: f.id, label: `Section ${k + 2} (${f.title || "Untitled section"})` }));
  const secNos = fields.reduce((a, f) => [...a, (a[a.length - 1] || 1) + (f.type === "section" ? 1 : 0)], []);

  return (
    <div className="fb">
      <div className="fb-col">
        {/* ---------- Title card ---------- */}
        <HeadCard form={form} onChange={onChange} active={active === "head"} onFocus={() => setActive("head")} say={say} sectionsLabel={sections ? `Section 1 of ${sections + 1}` : ""} />

        {fields.map((f, i) => {
          const isSec = f.type === "section";
          const secNo = secNos[i];
          return (
            <div
              key={f.id}
              id={`fb-${f.id}`}
              className={`fb-slot ${drag?.over === i ? "is-over" : ""}`}
              onDragOver={(e) => {
                if (drag == null) return;
                e.preventDefault();
                if (drag.over !== i) setDrag({ ...drag, over: i });
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (drag) move(drag.from, i);
                setDrag(null);
              }}
            >
              {isSec ? (
                <SectionCard f={f} no={secNo} total={sections + 1} secList={secList} active={active === f.id} onFocus={() => setActive(f.id)} patch={(p) => patch(f.id, p)} onDel={() => del(f)} onUp={() => move(i, i - 1)} onDown={() => move(i, i + 1)} />
              ) : LAYOUT.has(f.type) ? (
                <BlockCard f={f} active={active === f.id} onFocus={() => setActive(f.id)} patch={(p) => patch(f.id, p)} onDup={() => dup(f)} onDel={() => del(f)} onUp={i > 0 ? () => move(i, i - 1) : null} onDown={i < fields.length - 1 ? () => move(i, i + 1) : null} say={say} />
              ) : (
                <QCard
                  f={f}
                  active={active === f.id}
                  onFocus={() => setActive(f.id)}
                  patch={(p) => patch(f.id, p)}
                  setType={(t) => setFields(fields.map((x) => (x.id === f.id ? changeType(x, t) : x)))}
                  onDup={() => dup(f)}
                  onDel={() => del(f)}
                  onUp={i > 0 ? () => move(i, i - 1) : null}
                  onDown={i < fields.length - 1 ? () => move(i, i + 1) : null}
                  secList={secList}
                  dragProps={{
                    draggable: true,
                    onDragStart: (e) => {
                      e.dataTransfer.effectAllowed = "move";
                      setDrag({ from: i, over: i });
                    },
                    onDragEnd: () => setDrag(null),
                  }}
                  say={say}
                />
              )}
            </div>
          );
        })}

        {!fields.length && (
          <button type="button" className="fb-empty" onClick={addQ}>
            ＋ Add your first question
          </button>
        )}
      </div>

      {/* ---------- Floating toolbar (Google Form jaisa) ---------- */}
      <div className="fb-tools" role="toolbar" aria-label="Add to form">
        <button type="button" onClick={addQ} title="Add question" aria-label="Add question">
          <span>＋</span>
          <em>Question</em>
        </button>
        <button type="button" onClick={() => insertAfter(newBlock("text_block"))} title="Add title and description" aria-label="Add title and description">
          <span>Tt</span>
          <em>Title</em>
        </button>
        <button type="button" onClick={() => insertAfter(newBlock("image"))} title="Add image" aria-label="Add image">
          <span>🖼</span>
          <em>Image</em>
        </button>
        <button type="button" onClick={() => insertAfter(newBlock("video"))} title="Add video" aria-label="Add video">
          <span>▶</span>
          <em>Video</em>
        </button>
        <button type="button" onClick={() => insertAfter(newSection())} title="Add section" aria-label="Add section">
          <span>▭</span>
          <em>Section</em>
        </button>
      </div>
      <style>{CSS}</style>
    </div>
  );
}

function HeadCard({ form, onChange, active, onFocus, say, sectionsLabel }) {
  const set = form.settings || {};
  const [busy, setBusy] = useState(false);
  const pick = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const up = await uploadMedia("admin", "campaign-files", file, { scope: "forms", maxSide: 1600 });
      onChange({ ...form, settings: { ...set, header_image: up.url } });
    } catch (e) {
      say?.("Couldn't upload: " + (e.message || e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {set.header_image && (
        <div className="fb-banner">
          <img src={set.header_image} alt="" />
          <button type="button" onClick={() => onChange({ ...form, settings: { ...set, header_image: "" } })}>
            Remove image
          </button>
        </div>
      )}
      {sectionsLabel && <div className="fb-sectag">{sectionsLabel}</div>}
      <section className={`fb-card fb-head ${active ? "is-active" : ""}`} onClick={onFocus}>
        <input className="fb-title" value={form.title || ""} placeholder="Untitled form" maxLength={200} onChange={(e) => onChange({ ...form, title: e.target.value })} />
        <AutoText className="fb-desc" value={form.description || ""} placeholder="Form description" maxLength={4000} onChange={(v) => onChange({ ...form, description: v })} />
        {active && (
          <label className="fb-mini">
            <input type="file" accept="image/*" hidden onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ""))} />
            🖼 {busy ? "Uploading…" : set.header_image ? "Change header image" : "Add header image"}
          </label>
        )}
      </section>
    </>
  );
}

function SectionCard({ f, no, total, secList, active, onFocus, patch, onDel, onUp, onDown }) {
  return (
    <>
      <div className="fb-sectag">
        Section {no} of {total}
      </div>
      <section className={`fb-card fb-sec ${active ? "is-active" : ""}`} onClick={onFocus}>
        <input className="fb-sec__t" value={f.title || ""} placeholder="Section title" maxLength={300} onChange={(e) => patch({ title: e.target.value })} />
        <AutoText className="fb-desc" value={f.description || ""} placeholder="Description (optional)" onChange={(v) => patch({ description: v })} />
        {active && (
          <div className="fb-after">
            <span>After section {no}</span>
            <select className="fb-sel" value={f.next || ""} onChange={(e) => patch({ next: e.target.value })}>
              <option value="">Continue to next section</option>
              {secList.filter((x) => x.id !== f.id).map((x) => (
                <option key={x.id} value={x.id}>
                  Go to {x.label}
                </option>
              ))}
              <option value="submit">Submit form</option>
            </select>
          </div>
        )}
        {active && (
          <div className="fb-foot">
            <button type="button" className="fb-ic" title="Move up" onClick={onUp}>
              ↑
            </button>
            <button type="button" className="fb-ic" title="Move down" onClick={onDown}>
              ↓
            </button>
            <button type="button" className="fb-ic" title="Delete section" onClick={onDel}>
              🗑
            </button>
          </div>
        )}
      </section>
    </>
  );
}

function QCard({ f, active, onFocus, patch, setType, onDup, onDel, onUp, onDown, dragProps, say, secList }) {
  const [showDesc, setShowDesc] = useState(!!f.description);
  const [menu, setMenu] = useState(false);
  const [imgBusy, setImgBusy] = useState(false);
  const imgPick = async (file) => {
    if (!file) return;
    setImgBusy(true);
    try {
      const up = await uploadMedia("admin", "campaign-files", file, { scope: "forms", maxSide: 1400 });
      patch({ image: up.url });
    } catch (e) {
      say?.("Couldn't upload: " + (e.message || e));
    } finally {
      setImgBusy(false);
    }
  };

  if (!active)
    return (
      <section className="fb-card fb-q" onClick={onFocus} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onFocus()}>
        <span className="fb-drag" {...dragProps} title="Drag to move" aria-hidden="true">
          ⠿
        </span>
        <p className="fb-q__t">
          {f.title || <span className="fb-ph">Untitled question</span>}
          {f.required && <span className="fb-star"> *</span>}
        </p>
        {f.description && <p className="fb-q__d">{f.description}</p>}
        {f.image && <img className="fb-q__img" src={f.image} alt="" />}
        <Preview f={f} />
      </section>
    );

  return (
    <section className="fb-card fb-q is-active">
      <span className="fb-drag" {...dragProps} title="Drag to move" aria-hidden="true">
        ⠿
      </span>
      <div className="fb-q__top">
        <AutoText className="fb-q__in" value={f.title || ""} placeholder="Question" maxLength={1000} autoFocus={!f.title} onChange={(v) => patch({ title: v })} />
        <label className="fb-q__img-btn" title="Add image">
          <input type="file" accept="image/*" hidden onChange={(e) => (imgPick(e.target.files?.[0]), (e.target.value = ""))} />
          {imgBusy ? "…" : "🖼"}
        </label>
        <select className="fb-type" value={f.type} onChange={(e) => setType(e.target.value)} aria-label="Question type">
          {[1, 2, 3, 4, 5, 6].map((g) => (
            <optgroup key={g} label=" ">
              {TYPES.filter((t) => t.group === g).map((t) => (
                <option key={t.k} value={t.k}>
                  {t.icon} {t.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      {showDesc && <AutoText className="fb-q__desc" value={f.description || ""} placeholder="Description" onChange={(v) => patch({ description: v })} />}
      {f.image && (
        <div className="fb-q__imgwrap">
          <img className="fb-q__img" src={f.image} alt="" />
          <button type="button" onClick={() => patch({ image: "" })} aria-label="Remove image">
            ×
          </button>
        </div>
      )}

      <Editor f={f} patch={patch} secList={secList} say={say} />
      {f.validation && (f.type === "short" || f.type === "paragraph" || f.type === "checkbox") && <Validation f={f} patch={patch} />}

      <div className="fb-foot">
        {onUp && (
          <button type="button" className="fb-ic" title="Move up" onClick={onUp}>
            ↑
          </button>
        )}
        {onDown && (
          <button type="button" className="fb-ic" title="Move down" onClick={onDown}>
            ↓
          </button>
        )}
        <button type="button" className="fb-ic" title="Duplicate" onClick={onDup}>
          ⧉
        </button>
        <button type="button" className="fb-ic" title="Delete" onClick={onDel}>
          🗑
        </button>
        <span className="fb-sep" />
        <label className="fb-req">
          Required
          <input type="checkbox" checked={!!f.required} onChange={(e) => patch({ required: e.target.checked })} />
          <span className="fb-switch" aria-hidden="true" />
        </label>
        <div className="fb-more">
          <button type="button" className="fb-ic" title="More options" onClick={() => setMenu((m) => !m)}>
            ⋮
          </button>
          {menu && (
            <div className="fb-menu" onMouseLeave={() => setMenu(false)}>
              <button
                type="button"
                onClick={() => {
                  setShowDesc((s) => !s);
                  if (showDesc) patch({ description: "" });
                  setMenu(false);
                }}
              >
                {showDesc ? "✓ " : ""}Description
              </button>
              {(f.type === "short" || f.type === "paragraph" || f.type === "checkbox") && (
                <button
                  type="button"
                  onClick={() => {
                    patch({ validation: f.validation ? null : { kind: f.type === "checkbox" ? "atleast" : "length_max", n: f.type === "checkbox" ? 1 : 100 } });
                    setMenu(false);
                  }}
                >
                  {f.validation ? "✓ " : ""}Response validation
                </button>
              )}
              {(f.type === "radio" || f.type === "dropdown") && secList.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    patch({ goto: f.goto ? null : {} });
                    setMenu(false);
                  }}
                >
                  {f.goto ? "✓ " : ""}Go to section based on answer
                </button>
              )}
              {CHOICE.has(f.type) && (
                <button
                  type="button"
                  onClick={() => {
                    patch({ shuffle: !f.shuffle });
                    setMenu(false);
                  }}
                >
                  {f.shuffle ? "✓ " : ""}Shuffle option order
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* type ke hisaab se editor */
function Editor({ f, patch, secList, say }) {
  const t = f.type;
  if (CHOICE.has(t)) return <Options f={f} patch={patch} secList={secList} say={say} />;
  if (GRID.has(t))
    return (
      <div className="fb-grid2">
        <ListEdit title="Rows" items={f.rows || []} onChange={(rows) => patch({ rows })} mark={(i) => `${i + 1}.`} placeholder="Row" />
        <ListEdit title="Columns" items={f.cols || []} onChange={(cols) => patch({ cols })} mark={() => (t === "grid_radio" ? "○" : "☐")} placeholder="Column" />
      </div>
    );
  if (t === "scale")
    return (
      <div className="fb-scale">
        <div className="fb-row">
          <select className="fb-sel" value={f.min ?? 1} onChange={(e) => patch({ min: Number(e.target.value) })}>
            {[0, 1].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <span>to</span>
          <select className="fb-sel" value={f.max ?? 5} onChange={(e) => patch({ max: Number(e.target.value) })}>
            {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </div>
        <div className="fb-row">
          <span className="fb-n">{f.min ?? 1}</span>
          <input className="fb-line" value={f.minLabel || ""} placeholder="Label (optional)" maxLength={60} onChange={(e) => patch({ minLabel: e.target.value })} />
        </div>
        <div className="fb-row">
          <span className="fb-n">{f.max ?? 5}</span>
          <input className="fb-line" value={f.maxLabel || ""} placeholder="Label (optional)" maxLength={60} onChange={(e) => patch({ maxLabel: e.target.value })} />
        </div>
      </div>
    );
  if (t === "rating")
    return (
      <div className="fb-row">
        <span>Stars:</span>
        <select className="fb-sel" value={f.max || 5} onChange={(e) => patch({ max: Number(e.target.value) })}>
          {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <span className="fb-stars">{"★".repeat(f.max || 5)}</span>
      </div>
    );
  if (t === "file")
    return (
      <div className="fb-scale">
        <div className="fb-row">
          <span>Allowed files</span>
          <select className="fb-sel" value={f.accept || "any"} onChange={(e) => patch({ accept: e.target.value })}>
            {Object.entries(FILE_ACCEPT).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
        <div className="fb-row">
          <span>Maximum number of files</span>
          <select className="fb-sel" value={f.maxFiles || 1} onChange={(e) => patch({ maxFiles: Number(e.target.value) })}>
            {[1, 2, 3, 5, 10].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </div>
        <p className="fb-help">Max 20 MB per file. Files are saved with the response.</p>
      </div>
    );
  if (t === "number")
    return (
      <div className="fb-scale">
        <p className="fb-fake">Number answer</p>
        <div className="fb-row">
          <span>Min</span>
          <input className="fb-line fb-line--s" inputMode="decimal" value={f.min ?? ""} onChange={(e) => patch({ min: e.target.value.replace(/[^\d.-]/g, "") })} />
          <span>Max</span>
          <input className="fb-line fb-line--s" inputMode="decimal" value={f.max ?? ""} onChange={(e) => patch({ max: e.target.value.replace(/[^\d.-]/g, "") })} />
        </div>
      </div>
    );
  return <Preview f={f} />;
}

/* Options (Multiple choice / Checkboxes / Dropdown) — Google jaisa: Enter = naya option, paste kai lines = kai options */
function Options({ f, patch, secList = [], say }) {
  const refs = useRef([]);
  const [upAt, setUpAt] = useState(-1);
  const imgFor = async (o, i, file) => {
    if (!file) return;
    setUpAt(i);
    try {
      const up = await uploadMedia("admin", "campaign-files", file, { scope: "forms", maxSide: 900 });
      patch({ optImages: { ...(f.optImages || {}), [o]: up.url } });
    } catch (e) {
      say?.("Couldn't upload: " + (e.message || e));
    } finally {
      setUpAt(-1);
    }
  };
  const gotoSel = (o) =>
    f.goto ? (
      <select className="fb-sel fb-goto" value={f.goto[o] || ""} onChange={(e) => patch({ goto: { ...f.goto, [o]: e.target.value } })} aria-label="Go to section">
        <option value="">Continue to next section</option>
        {secList.map((x) => (
          <option key={x.id} value={x.id}>
            Go to {x.label}
          </option>
        ))}
        <option value="submit">Submit form</option>
      </select>
    ) : null;
  const opts = f.options || [];
  const mark = (i) => (f.type === "radio" ? "○" : f.type === "checkbox" ? "☐" : `${i + 1}.`);
  const set = (next) => patch({ options: next });
  const add = (at = opts.length, text) => {
    const next = [...opts];
    next.splice(at, 0, text ?? `Option ${opts.length + 1}`);
    set(next);
    setTimeout(() => {
      const el = refs.current[at];
      if (el) {
        el.focus();
        el.select();
      }
    }, 30);
  };
  const dupe = (o, i) => o.trim() && opts.findIndex((x, j) => j !== i && x.trim() === o.trim()) >= 0;
  return (
    <div className="fb-opts">
      {opts.map((o, i) => (
        <div key={i} className="fb-opt">
          <span className="fb-mark">{mark(i)}</span>
          <input
            ref={(el) => (refs.current[i] = el)}
            className={`fb-line ${dupe(o, i) ? "is-bad" : ""}`}
            value={o}
            maxLength={300}
            onChange={(e) => set(opts.map((x, j) => (j === i ? e.target.value : x)))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add(i + 1, "");
              }
              if (e.key === "Backspace" && !o && opts.length > 1) {
                e.preventDefault();
                set(opts.filter((_, j) => j !== i));
                setTimeout(() => refs.current[Math.max(0, i - 1)]?.focus(), 30);
              }
            }}
            onPaste={(e) => {
              const txt = e.clipboardData.getData("text");
              const lines = txt.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
              if (lines.length < 2) return;
              e.preventDefault();
              const next = [...opts];
              next.splice(i, o ? 1 : 1, ...(o ? [o, ...lines] : lines));
              set(next.slice(0, 200));
            }}
          />
          {dupe(o, i) && <span className="fb-warn">Duplicate</span>}
          {f.type !== "dropdown" && (
            <label className="fb-x fb-optimg" title="Add image to this option">
              <input type="file" accept="image/*" hidden onChange={(e) => (imgFor(o, i, e.target.files?.[0]), (e.target.value = ""))} />
              {upAt === i ? "…" : "🖼"}
            </label>
          )}
          {gotoSel(o)}
          {opts.length > 1 && (
            <button type="button" className="fb-x" aria-label="Remove option" onClick={() => set(opts.filter((_, j) => j !== i))}>
              ×
            </button>
          )}
          {f.optImages?.[o] && (
            <span className="fb-optpic">
              <img src={f.optImages[o]} alt="" />
              <button type="button" aria-label="Remove image" onClick={() => patch({ optImages: { ...f.optImages, [o]: undefined } })}>
                ×
              </button>
            </span>
          )}
        </div>
      ))}
      {f.other && (
        <div className="fb-opt">
          <span className="fb-mark">{mark(opts.length)}</span>
          <span className="fb-other">Other…</span>
          <button type="button" className="fb-x" aria-label="Remove Other" onClick={() => patch({ other: false })}>
            ×
          </button>
        </div>
      )}
      <div className="fb-opt fb-opt--add">
        <span className="fb-mark">{mark(opts.length + (f.other ? 1 : 0))}</span>
        <button type="button" className="fb-addopt" onClick={() => add()}>
          Add option
        </button>
        {f.type !== "dropdown" && !f.other && (
          <>
            <span className="fb-or">or</span>
            <button type="button" className="fb-addother" onClick={() => patch({ other: true })}>
              add &quot;Other&quot;
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function ListEdit({ title, items, onChange, mark, placeholder }) {
  return (
    <div className="fb-list">
      <p className="fb-list__t">{title}</p>
      {items.map((x, i) => (
        <div key={i} className="fb-opt">
          <span className="fb-mark">{mark(i)}</span>
          <input
            className="fb-line"
            value={x}
            maxLength={200}
            onChange={(e) => onChange(items.map((y, j) => (j === i ? e.target.value : y)))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const n = [...items];
                n.splice(i + 1, 0, "");
                onChange(n);
              }
            }}
          />
          {items.length > 1 && (
            <button type="button" className="fb-x" aria-label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))}>
              ×
            </button>
          )}
        </div>
      ))}
      <div className="fb-opt fb-opt--add">
        <span className="fb-mark">{mark(items.length)}</span>
        <button type="button" className="fb-addopt" onClick={() => onChange([...items, `${placeholder} ${items.length + 1}`])}>
          Add {placeholder.toLowerCase()}
        </button>
      </div>
    </div>
  );
}

/* Title and description / Image / Video card */
function BlockCard({ f, active, onFocus, patch, onDup, onDel, onUp, onDown, say }) {
  const [busy, setBusy] = useState(false);
  const pick = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const up = await uploadMedia("admin", "campaign-files", file, { scope: "forms", maxSide: 1600 });
      patch({ image: up.url });
    } catch (e) {
      say?.("Couldn't upload: " + (e.message || e));
    } finally {
      setBusy(false);
    }
  };
  const yt = f.type === "video" ? ytEmbed(f.video) : "";
  return (
    <section className={`fb-card fb-q ${active ? "is-active" : ""}`} onClick={onFocus}>
      <span className="fb-kind">{f.type === "image" ? "🖼 Image" : f.type === "video" ? "▶ Video" : "Tt Title and description"}</span>
      {active ? (
        <input className="fb-sec__t" value={f.title || ""} placeholder={f.type === "text_block" ? "Untitled title" : "Image / video title (optional)"} maxLength={1000} onChange={(e) => patch({ title: e.target.value })} />
      ) : (
        f.title && <p className="fb-q__t">{f.title}</p>
      )}
      {f.type === "image" &&
        (f.image ? (
          <div className="fb-q__imgwrap">
            <img className="fb-q__img" src={f.image} alt="" />
            {active && (
              <button type="button" onClick={() => patch({ image: "" })} aria-label="Remove image">
                ×
              </button>
            )}
          </div>
        ) : (
          <label className="fb-upbox">
            <input type="file" accept="image/*" hidden onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ""))} />
            {busy ? "Uploading…" : "🖼 Upload image"}
          </label>
        ))}
      {f.type === "video" && (
        <>
          {active && <input className="fb-line fb-vurl" value={f.video || ""} placeholder="Paste a YouTube link" onChange={(e) => patch({ video: e.target.value.trim() })} />}
          {yt ? (
            <div className="fb-video">
              <iframe src={yt} title="Video preview" allowFullScreen loading="lazy" />
            </div>
          ) : (
            f.video && <p className="fb-warn">Only YouTube links can play inside the form — others show as a link.</p>
          )}
        </>
      )}
      {active ? (
        <AutoText className="fb-q__desc" value={f.description || ""} placeholder={f.type === "text_block" ? "Description (optional)" : "Caption (optional)"} onChange={(v) => patch({ description: v })} />
      ) : (
        f.description && <p className="fb-q__d">{f.description}</p>
      )}
      {active && (
        <div className="fb-foot">
          {onUp && (
            <button type="button" className="fb-ic" title="Move up" onClick={onUp}>
              ↑
            </button>
          )}
          {onDown && (
            <button type="button" className="fb-ic" title="Move down" onClick={onDown}>
              ↓
            </button>
          )}
          <button type="button" className="fb-ic" title="Duplicate" onClick={onDup}>
            ⧉
          </button>
          <button type="button" className="fb-ic" title="Delete" onClick={onDel}>
            🗑
          </button>
        </div>
      )}
    </section>
  );
}

/* Response validation editor */
function Validation({ f, patch }) {
  const v = f.validation || {};
  const kinds = f.type === "checkbox" ? VALID_KINDS.checkbox : VALID_KINDS.text;
  const set = (p) => patch({ validation: { ...v, ...p } });
  const needN = ["length_max", "length_min", "number_between", "number_gt", "number_lt", "atleast", "atmost", "exactly"].includes(v.kind);
  const needText = ["contains", "not_contains", "regex"].includes(v.kind);
  return (
    <div className="fb-valid">
      <select className="fb-sel" value={v.kind || ""} onChange={(e) => set({ kind: e.target.value })}>
        {kinds.map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </select>
      {needN && <input className="fb-line fb-line--s" inputMode="decimal" placeholder="Number" value={v.n ?? ""} onChange={(e) => set({ n: e.target.value.replace(/[^\d.-]/g, "") })} />}
      {v.kind === "number_between" && (
        <>
          <span>and</span>
          <input className="fb-line fb-line--s" inputMode="decimal" placeholder="Number" value={v.n2 ?? ""} onChange={(e) => set({ n2: e.target.value.replace(/[^\d.-]/g, "") })} />
        </>
      )}
      {needText && <input className="fb-line" placeholder={v.kind === "regex" ? "Pattern, e.g. ^[0-9]{6}$" : "Text"} value={v.text || ""} onChange={(e) => set({ text: e.target.value })} />}
      <input className="fb-line" placeholder="Custom error text" value={v.msg || ""} maxLength={200} onChange={(e) => set({ msg: e.target.value })} />
      <button type="button" className="fb-x" aria-label="Remove validation" onClick={() => patch({ validation: null })}>
        ×
      </button>
    </div>
  );
}

/* band card ka chhota preview */
function Preview({ f }) {
  const t = f.type;
  const fake = {
    short: "Short answer text",
    paragraph: "Long answer text",
    email: "Email address",
    phone: "Phone number",
    instagram: "@username",
    url: "https://…",
    number: "Number",
    date: "Month, day, year  📅",
    time: "Time  🕒",
  }[t];
  if (fake) return <p className={`fb-fake ${t === "paragraph" ? "fb-fake--long" : ""}`}>{fake}</p>;
  if (CHOICE.has(t))
    return (
      <div className="fb-pv">
        {(f.options || []).slice(0, 8).map((o, i) => (
          <p key={i}>
            <span className="fb-mark">{t === "radio" ? "○" : t === "checkbox" ? "☐" : `${i + 1}.`}</span> {o}
          </p>
        ))}
        {(f.options || []).length > 8 && <p className="fb-help">+{f.options.length - 8} more</p>}
        {f.other && (
          <p>
            <span className="fb-mark">{t === "radio" ? "○" : "☐"}</span> Other…
          </p>
        )}
      </div>
    );
  if (t === "scale")
    return (
      <p className="fb-pv-scale">
        {f.minLabel} {Array.from({ length: (f.max ?? 5) - (f.min ?? 1) + 1 }, (_, i) => (f.min ?? 1) + i).join("  ○  ")} {f.maxLabel}
      </p>
    );
  if (t === "rating") return <p className="fb-stars">{"☆".repeat(f.max || 5)}</p>;
  if (GRID.has(t))
    return (
      <p className="fb-help">
        {(f.rows || []).length} rows × {(f.cols || []).length} columns
      </p>
    );
  if (t === "file") return <p className="fb-fake">⇪ Add file · {(FILE_ACCEPT[f.accept] || FILE_ACCEPT.any).label}</p>;
  return <p className="fb-help">{TYPE[t]?.label}</p>;
}

function AutoText({ value, onChange, className, ...rest }) {
  return (
    <textarea
      className={className}
      rows={1}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
        e.target.style.height = "auto";
        e.target.style.height = e.target.scrollHeight + "px";
      }}
      ref={(el) => {
        if (el) {
          el.style.height = "auto";
          el.style.height = el.scrollHeight + "px";
        }
      }}
      {...rest}
    />
  );
}

const CSS = `
.fb { position: relative; display: flex; gap: 14px; align-items: flex-start; }
.fb-col { flex: 1; min-width: 0; max-width: 770px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
.fb-card { position: relative; background: #fff; border: 1px solid var(--ad-line); border-radius: 12px; padding: 22px 24px; transition: box-shadow .15s; }
.fb-card.is-active { box-shadow: 0 6px 22px rgba(30,37,73,.10); border-left: 6px solid var(--ad-primary); padding-left: 19px; }
.fb-q:not(.is-active) { cursor: pointer; }
.fb-q:not(.is-active):hover { border-color: var(--ad-line-2); box-shadow: 0 2px 10px rgba(30,37,73,.05); }
.fb-head { border-top: 9px solid var(--ad-primary); }
.fb-banner { position: relative; border-radius: 12px; overflow: hidden; aspect-ratio: 4 / 1; background: var(--ad-soft); }
.fb-banner img { width: 100%; height: 100%; object-fit: cover; display: block; }
.fb-banner button { position: absolute; right: 10px; bottom: 10px; height: 30px; padding: 0 12px; border: 0; border-radius: 8px; background: rgba(0,0,0,.6); color: #fff; font-weight: 700; font-size: 12px; cursor: pointer; }
.fb-sectag { align-self: flex-start; margin-bottom: -12px; padding: 6px 14px; border-radius: 10px 10px 0 0; background: var(--ad-primary); color: #fff; font-size: 12.5px; font-weight: 700; }
.fb-title { width: 100%; border: 0; border-bottom: 1px solid transparent; font-family: var(--ad-head); font-size: 30px; font-weight: 800; letter-spacing: -.6px; color: var(--ad-ink); padding: 4px 0; outline: none; background: transparent; }
.fb-title:focus, .fb-sec__t:focus, .fb-q__in:focus, .fb-desc:focus, .fb-q__desc:focus { border-bottom: 2px solid var(--ad-primary); }
.fb-desc, .fb-q__desc { width: 100%; margin-top: 8px; border: 0; border-bottom: 1px solid transparent; resize: none; overflow: hidden; font: inherit; font-size: 14px; color: var(--ad-text); padding: 4px 0; outline: none; background: transparent; }
.fb-mini { display: inline-flex; margin-top: 12px; font-size: 13px; font-weight: 700; color: var(--ad-primary-ink); cursor: pointer; }
.fb-sec { border-top: 0; }
.fb-sec__t { width: 100%; border: 0; border-bottom: 1px solid transparent; font-family: var(--ad-head); font-size: 20px; font-weight: 800; color: var(--ad-ink); padding: 4px 0; outline: none; }
.fb-drag { position: absolute; top: 2px; left: 50%; transform: translateX(-50%); font-size: 14px; color: #c3c8d6; cursor: grab; letter-spacing: 2px; user-select: none; padding: 2px 10px; }
.fb-slot.is-over > .fb-card { outline: 2px dashed var(--ad-primary); outline-offset: 3px; }
.fb-q__t { margin: 0; font-size: 15.5px; font-weight: 600; color: var(--ad-ink); white-space: pre-wrap; word-break: break-word; }
.fb-q__d { margin: 4px 0 0; font-size: 13px; color: var(--ad-muted); white-space: pre-wrap; }
.fb-ph { color: var(--ad-faint); }
.fb-star { color: var(--ad-red); }
.fb-q__top { display: flex; gap: 10px; align-items: flex-start; }
.fb-q__in { flex: 1; min-width: 0; min-height: 52px; padding: 14px 12px 10px; border: 0; border-bottom: 1px solid var(--ad-line-2); background: var(--ad-soft-2); border-radius: 4px 4px 0 0; resize: none; overflow: hidden; font: inherit; font-size: 16px; color: var(--ad-ink); outline: none; }
.fb-q__img-btn { flex: 0 0 auto; width: 40px; height: 52px; display: grid; place-items: center; font-size: 18px; cursor: pointer; border-radius: 8px; }
.fb-q__img-btn:hover { background: var(--ad-soft); }
.fb-type { flex: 0 0 220px; height: 52px; padding: 0 12px; border: 1px solid var(--ad-line-2); border-radius: 6px; background: #fff; font: inherit; font-size: 14px; color: var(--ad-ink); cursor: pointer; }
.fb-q__imgwrap { position: relative; display: inline-block; margin-top: 12px; }
.fb-q__imgwrap button { position: absolute; top: 6px; right: 6px; width: 26px; height: 26px; border: 0; border-radius: 50%; background: rgba(0,0,0,.6); color: #fff; cursor: pointer; }
.fb-q__img { display: block; max-width: 100%; max-height: 260px; margin-top: 12px; border-radius: 8px; }
.fb-opts, .fb-list { display: flex; flex-direction: column; gap: 2px; margin-top: 16px; }
.fb-opt { display: flex; align-items: center; gap: 10px; min-height: 38px; }
.fb-mark { flex: 0 0 22px; color: #9aa3b6; font-size: 17px; text-align: center; }
.fb-line { flex: 1; min-width: 0; border: 0; border-bottom: 1px solid transparent; padding: 7px 2px; font: inherit; font-size: 14.5px; color: var(--ad-ink); outline: none; background: transparent; }
.fb-line:hover { border-bottom-color: var(--ad-line-2); }
.fb-line:focus { border-bottom: 2px solid var(--ad-primary); }
.fb-line.is-bad { border-bottom-color: var(--ad-red); }
.fb-line--s { flex: 0 0 90px; border-bottom-color: var(--ad-line-2); }
.fb-warn { font-size: 11.5px; color: var(--ad-red); font-weight: 700; }
.fb-x { width: 32px; height: 32px; border: 0; border-radius: 50%; background: none; font-size: 20px; color: var(--ad-muted); cursor: pointer; }
.fb-x:hover { background: var(--ad-soft); }
.fb-other { flex: 1; color: var(--ad-muted); border-bottom: 1px dotted var(--ad-line-2); padding: 7px 2px; font-size: 14.5px; }
.fb-addopt { border: 0; background: none; padding: 7px 2px; font: inherit; font-size: 14.5px; color: var(--ad-muted); cursor: text; border-bottom: 1px solid transparent; }
.fb-addopt:hover { border-bottom-color: var(--ad-line-2); }
.fb-or { font-size: 14px; color: var(--ad-ink); }
.fb-addother { border: 0; background: none; padding: 6px 8px; border-radius: 6px; font: inherit; font-size: 14px; font-weight: 700; color: var(--ad-blue); cursor: pointer; }
.fb-addother:hover { background: var(--ad-blue-bg); }
.fb-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
.fb-list__t { margin: 0 0 4px; font-size: 13px; font-weight: 800; color: var(--ad-muted); }
.fb-scale { display: flex; flex-direction: column; gap: 10px; margin-top: 16px; }
.fb-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; font-size: 14px; color: var(--ad-text); margin-top: 6px; }
.fb-sel { height: 36px; padding: 0 10px; border: 1px solid var(--ad-line-2); border-radius: 6px; background: #fff; font: inherit; font-size: 14px; }
.fb-n { flex: 0 0 22px; color: var(--ad-muted); font-weight: 700; text-align: center; }
.fb-stars { font-size: 22px; color: #f0b94a; letter-spacing: 3px; margin: 10px 0 0; }
.fb-help { margin: 8px 0 0; font-size: 12.5px; color: var(--ad-muted); }
.fb-fake { margin: 16px 0 0; max-width: 340px; padding: 8px 2px; border-bottom: 1px dotted var(--ad-line-2); font-size: 14px; color: var(--ad-faint); }
.fb-fake--long { max-width: 100%; }
.fb-pv { margin-top: 12px; }
.fb-pv p { margin: 0; padding: 5px 0; font-size: 14px; color: var(--ad-text); display: flex; gap: 10px; }
.fb-pv-scale { margin: 14px 0 0; font-size: 14px; color: var(--ad-muted); word-spacing: 2px; }
.fb-foot { display: flex; align-items: center; justify-content: flex-end; gap: 4px; margin-top: 20px; padding-top: 12px; border-top: 1px solid var(--ad-line); flex-wrap: wrap; }
.fb-ic { width: 38px; height: 38px; border: 0; border-radius: 50%; background: none; font-size: 17px; color: var(--ad-muted); cursor: pointer; }
.fb-ic:hover { background: var(--ad-soft); color: var(--ad-ink); }
.fb-sep { width: 1px; height: 28px; background: var(--ad-line-2); margin: 0 10px; }
.fb-req { position: relative; display: inline-flex; align-items: center; gap: 10px; font-size: 14px; color: var(--ad-text); cursor: pointer; padding-right: 4px; }
.fb-req input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.fb-switch { width: 36px; height: 14px; border-radius: 99px; background: #c6cad6; position: relative; transition: .15s; }
.fb-switch::after { content: ""; position: absolute; top: -3px; left: -2px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.35); transition: .15s; }
.fb-req input:checked + .fb-switch { background: #c5bdfb; }
.fb-req input:checked + .fb-switch::after { left: 18px; background: var(--ad-primary); }
.fb-req input:focus-visible + .fb-switch { outline: 2px solid var(--ad-primary); outline-offset: 3px; }
.fb-more { position: relative; }
.fb-menu { position: absolute; right: 0; bottom: 42px; z-index: 20; min-width: 220px; padding: 6px 0; background: #fff; border-radius: 8px; box-shadow: 0 8px 28px rgba(0,0,0,.18); }
.fb-menu button { display: block; width: 100%; text-align: left; border: 0; background: none; padding: 10px 16px; font: inherit; font-size: 14px; color: var(--ad-ink); cursor: pointer; }
.fb-menu button:hover { background: var(--ad-soft); }
.fb-after { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 14px; font-size: 13.5px; color: var(--ad-text); }
.fb-goto { max-width: 220px; height: 32px; font-size: 12.5px; }
.fb-optimg { display: grid; place-items: center; font-size: 15px; cursor: pointer; }
.fb-optpic { position: relative; flex-basis: 100%; margin: 2px 0 6px 32px; }
.fb-optpic img { display: block; max-width: 200px; max-height: 150px; border-radius: 8px; object-fit: cover; }
.fb-optpic button { position: absolute; top: 4px; left: 172px; width: 24px; height: 24px; border: 0; border-radius: 50%; background: rgba(0,0,0,.6); color: #fff; cursor: pointer; }
.fb-opt { flex-wrap: wrap; }
.fb-kind { display: inline-block; margin-bottom: 8px; font-size: 11.5px; font-weight: 800; letter-spacing: .4px; text-transform: uppercase; color: var(--ad-primary-ink); }
.fb-upbox { display: grid; place-items: center; height: 120px; margin-top: 12px; border: 2px dashed var(--ad-line-2); border-radius: 10px; font-weight: 700; color: var(--ad-primary-ink); cursor: pointer; }
.fb-vurl { width: 100%; margin-top: 10px; border-bottom-color: var(--ad-line-2); }
.fb-video { position: relative; margin-top: 12px; aspect-ratio: 16 / 9; border-radius: 10px; overflow: hidden; background: #000; }
.fb-video iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
.fb-valid { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 16px; padding-top: 12px; border-top: 1px dashed var(--ad-line); font-size: 13.5px; }
.fb-valid .fb-line { min-width: 120px; border-bottom-color: var(--ad-line-2); }
.fb-empty { padding: 28px; border: 2px dashed var(--ad-line-2); border-radius: 12px; background: #fff; font: inherit; font-size: 15px; font-weight: 700; color: var(--ad-primary-ink); cursor: pointer; }
.fb-tools { position: sticky; top: 90px; flex: 0 0 52px; display: flex; flex-direction: column; gap: 2px; padding: 6px; background: #fff; border: 1px solid var(--ad-line); border-radius: 10px; box-shadow: 0 4px 14px rgba(30,37,73,.08); }
.fb-tools button { width: 40px; height: 40px; border: 0; border-radius: 50%; background: none; font-size: 18px; color: var(--ad-muted); cursor: pointer; display: grid; place-items: center; }
.fb-tools button:hover { background: var(--ad-soft); color: var(--ad-primary); }
.fb-tools em { display: none; }
@media (max-width: 760px) {
  .fb { flex-direction: column; }
  .fb-col { width: 100%; }
  .fb-card { padding: 18px 14px; }
  .fb-card.is-active { padding-left: 10px; }
  .fb-title { font-size: 24px; }
  .fb-q__top { flex-wrap: wrap; }
  .fb-type { flex: 1 1 100%; height: 44px; order: 3; }
  .fb-grid2 { grid-template-columns: 1fr; gap: 8px; }
  .fb-tools { position: fixed; top: auto; bottom: 14px; left: 50%; transform: translateX(-50%); z-index: 30; flex-direction: row; gap: 6px; padding: 6px 10px; border-radius: 999px; }
  .fb-tools button { width: auto; height: 40px; padding: 0 12px; border-radius: 999px; gap: 6px; display: inline-flex; align-items: center; font-size: 15px; }
  .fb-tools em { display: inline; font-style: normal; font-size: 13px; font-weight: 700; }
  .fb-col { padding-bottom: 70px; }
  .fb-goto { order: 5; flex-basis: calc(100% - 32px); max-width: none; margin-left: 32px; }
  .fb-tools { gap: 0; padding: 4px 6px; }
  .fb-tools button { padding: 0 8px; }
  .fb-tools em { font-size: 12px; }
}
`;
