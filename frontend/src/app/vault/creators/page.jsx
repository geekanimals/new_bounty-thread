"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/AdminShell";
import { PageHead } from "@/components/admin/ui";
import { useRpc } from "@/lib/supabase";
import { CreatorStats, CreatorActivity } from "@/components/admin/creator/CreatorTop";
import { useCreatorsList, creatorCounts, rowOf, matchQ, csv, CSV_COLS, errText, CARD_FILTERS, CARD_SORTS, filterOptions, agoTxt } from "@/components/admin/creator/live";

const PER = 24;
const kN = (n) => (n == null || n === "" ? "—" : Number(n) >= 1e6 ? (Number(n) / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : Number(n) >= 1e3 ? (Number(n) / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(Math.round(Number(n))));
const dShort = (t) => (t ? new Date(t).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" }) : "—");
/* Table ke columns — def = default mein dikhe (jaise pehle the); baaki "Columns" se tick karke. m = Instagram metrics */
const COLS = [
  { k: "followers", l: "Followers", def: true, v: (c) => <b>{c.followers}</b> },
  { k: "eng", l: "Engagement", def: true, v: (c) => c.eng },
  { k: "reel", l: "Per reel", def: true, v: (c) => c.reel },
  { k: "applied", l: "Applied / ✓", def: true, v: (c) => c.applied },
  { k: "city", l: "City · category", def: true, v: (c) => (<>{c.city}<span className="cl-handle">{c.category}</span></>) },
  { k: "profile", l: "Profile", def: true, v: (c) => <span className={`ga-badge ${c.complete ? "ga-badge--violet" : "ga-badge--orange"}`}>{c.complete ? "Complete" : c.score}</span> },
  { k: "active", l: "Active", def: true, v: (c) => <span className="cl-handle">{agoTxt(c.raw.last_seen)}</span> },
  { k: "avg_likes", l: "Avg likes", m: true, v: (c, m) => kN(m.avg_likes) },
  { k: "avg_comments", l: "Avg comments", m: true, v: (c, m) => kN(m.avg_comments) },
  { k: "avg_views", l: "Avg views (reels)", m: true, v: (c, m) => kN(m.avg_views) },
  { k: "avg_reach", l: "Avg reach", m: true, v: (c, m) => kN(m.avg_reach) },
  { k: "following", l: "Following", m: true, v: (c, m) => kN(m.following) },
  { k: "posts", l: "Posts", m: true, v: (c, m) => kN(m.posts ?? c.raw.media_count) },
  { k: "last_post", l: "Last post", m: true, v: (c, m) => dShort(m.last_post) },
  { k: "ig_synced", l: "Instagram synced", v: (c) => dShort(c.raw.ig_synced_at) },
  { k: "whatsapp", l: "WhatsApp", v: (c) => c.raw.whatsapp || "—" },
  { k: "email", l: "Email", v: (c) => c.raw.email || "—" },
  { k: "gender", l: "Gender", v: (c) => c.raw.gender || "—" },
  { k: "age", l: "Age", v: (c) => c.raw.age || "—" },
  { k: "languages", l: "Languages", v: (c) => (Array.isArray(c.raw.languages) ? c.raw.languages.join(", ") : c.raw.languages) || "—" },
  { k: "cats", l: "All categories", v: (c) => (c.raw.categories || []).join(", ") || "—" },
  { k: "barter", l: "Open to barter", v: (c) => (c.raw.accepts_barter ? "Yes" : "—") },
  { k: "pets", l: "Pets", v: (c) => (c.raw.has_pet ? (Array.isArray(c.raw.pet_types) && c.raw.pet_types.length ? c.raw.pet_types.join(", ") : "Yes") : "—") },
  { k: "joined", l: "Joined on", v: (c) => dShort(c.raw.joined_at) },
  { k: "via", l: "Joined via", v: (c) => c.raw.joined_via || "—" },
  { k: "signin", l: "Last sign-in", v: (c) => dShort(c.raw.last_sign_in_at) },
];
const DEF_COLS = COLS.filter((x) => x.def).map((x) => x.k);

/* Creators (list) — admin_creators + admin_ig_accounts + admin_creator_facts (purane app jaisa, har 30 sec) */
export default function AdminCreators() {
  const { all, loading, error, reload } = useCreatorsList();
  const N = creatorCounts(all);
  const [q, setQ] = useState("");
  const [ig, setIg] = useState("All");
  const [cat, setCat] = useState("All categories");
  const [sort, setSort] = useState("Newest first");
  const [f, setF] = useState({});
  const [more, setMore] = useState(false);
  const [page, setPage] = useState(0);
  const [toast, setToast] = useState("");
  // kaun se columns dikhen (tick) — browser mein yaad rehta hai
  const [cols, setCols] = useState(DEF_COLS);
  const [colOpen, setColOpen] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const v = JSON.parse(localStorage.getItem("geek_acr_cols") || "null");
        if (Array.isArray(v) && v.length) setCols(v.filter((k) => COLS.some((x) => x.k === k)));
      } catch {
        /* ignore */
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const setColsSave = (v) => {
    setCols(v);
    try {
      localStorage.setItem("geek_acr_cols", JSON.stringify(v));
    } catch {
      /* ignore */
    }
  };
  const vis = COLS.filter((x) => cols.includes(x.k));
  const needM = vis.some((x) => x.m);
  const met = useRpc("admin", "api.admin_creator_metrics", {}, { skip: !needM, refreshMs: 600000 });
  const MET = met.data || {};

  // "Save view" se rakha filter wapas
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem("geek_acr_view_list") || "null");
      if (v) {
        setQ(v.q || "");
        setIg(v.ig || "All");
        setCat(v.cat || "All categories");
        if (v.sort && CARD_SORTS[v.sort]) setSort(v.sort);
        if (v.f && typeof v.f === "object") setF(v.f);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const flash = (t) => {
    setToast(t);
    setTimeout(() => setToast(""), 2200);
  };

  // purana "Save view" (ig / cat) bhi chalta rahe — ab woh filters ka hissa hai
  const fx = useMemo(() => {
    const o = { ...f };
    if (ig !== "All" && !o.Instagram) o.Instagram = ig;
    if (cat !== "All categories" && !o.Category) o.Category = cat;
    return o;
  }, [f, ig, cat]);
  const onN = Object.values(fx).filter((v) => v && v !== "Any").length;
  const list = useMemo(() => {
    const t = q.trim();
    return all
      .filter((c) => matchQ(c, t))
      .filter((c) => CARD_FILTERS.every(([k, , test]) => !fx[k] || fx[k] === "Any" || test(c, fx[k])))
      .sort(CARD_SORTS[sort] || CARD_SORTS["Newest first"]);
  }, [all, q, fx, sort]);
  const setFilter = (k, v) => {
    if (k === "Instagram") setIg("All");
    if (k === "Category") setCat("All categories");
    setF((o) => ({ ...o, [k]: v }));
    setPage(0);
  };
  // Load more: page = kitni baar "Load more" dabaya (filter / search badalte hi 0)
  const shown = list.slice(0, (page + 1) * PER).map(rowOf);
  const moreN = Math.min(PER, list.length - shown.length);
  const total = list.length;

  return (
    <AdminShell>
      <PageHead title="Creators" sub="A trusted creator directory: verified Instagram signals, fit and campaign history.">
        <button type="button" className="ga-btn cl-csv" onClick={() => (csv(list, CSV_COLS, "creators.csv"), flash(`CSV downloaded — ${list.length} creators`))}>
          ⬇️ CSV
        </button>
        <Link href="/vault/creator-upload" className="ga-btn ga-btn--primary">
          ⇧ Add / import
        </Link>
      </PageHead>

      <CreatorStats N={N} />
      <CreatorActivity />

      <section className="ga-card cl-card">
        <div className="cl-top">
          <h2 className="ga-h2">Creator directory</h2>
          <div className="cl-view">
            <span className="ga-tab is-on">☰ List</span>
            <Link href="/vault/creators/cards" className="ga-tab">
              ▦ Cards
            </Link>
          </div>
        </div>

        <div className="cl-filters">
          <input
            className="ga-input cl-search"
            placeholder="Search name, @handle, phone, email, city, category…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
            aria-label="Search creators"
          />
          <select className="ga-input cl-sel" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            {Object.keys(CARD_SORTS).map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
          <button type="button" className={`cl-save ${more ? "is-on" : ""}`} onClick={() => setMore(!more)}>
            ⚙️ Filters{onN ? ` (${onN})` : ""} {more ? "▴" : "▾"}
          </button>
          <button
            type="button"
            className="cl-save"
            onClick={() => {
              try {
                localStorage.setItem("geek_acr_view_list", JSON.stringify({ q, ig: "All", cat: "All categories", sort, f: fx }));
              } catch {
                /* ignore */
              }
              flash("View saved");
            }}
          >
            Save view
          </button>
          <div className="cl-colwrap">
            <button type="button" className={`cl-save ${colOpen ? "is-on" : ""}`} onClick={() => setColOpen(!colOpen)} aria-expanded={colOpen}>
              ☷ Columns ({vis.length}) {colOpen ? "▴" : "▾"}
            </button>
            {colOpen && (
              <div className="cl-cols" role="dialog" aria-label="Choose columns">
                <p>
                  Tick what to show in the table
                  <button type="button" onClick={() => setColsSave(DEF_COLS)}>
                    Reset
                  </button>
                </p>
                <div className="cl-cols__g">
                  {COLS.map((x) => (
                    <label key={x.k} className={cols.includes(x.k) ? "is-on" : ""}>
                      <input type="checkbox" checked={cols.includes(x.k)} onChange={(e) => setColsSave(e.target.checked ? COLS.filter((y) => y.k === x.k || cols.includes(y.k)).map((y) => y.k) : cols.filter((k) => k !== x.k))} />
                      {x.l}
                      {x.m ? <small>Instagram</small> : null}
                    </label>
                  ))}
                </div>
                {needM && met.loading && !met.data && <p className="cl-cols__n">Loading Instagram numbers…</p>}
              </div>
            )}
          </div>
        </div>

        {(more || onN > 0) && (
          <div className="cl-fx">
            {more &&
              CARD_FILTERS.map(([label, opts]) => (
                <label key={label} className={`cl-f ${fx[label] && fx[label] !== "Any" ? "is-on" : ""}`}>
                  <span>{label}</span>
                  <select value={fx[label] || "Any"} onChange={(e) => setFilter(label, e.target.value)}>
                    {(opts || filterOptions(all, label)).map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                </label>
              ))}
            <p className="cl-fxfoot">
              <b>{list.length.toLocaleString("en-IN")}</b> of {all.length.toLocaleString("en-IN")} creators match
              {onN > 0 && (
                <button
                  type="button"
                  className="cl-save"
                  onClick={() => {
                    setF({});
                    setIg("All");
                    setCat("All categories");
                    setPage(0);
                  }}
                >
                  ✕ Clear {onN} filter{onN > 1 ? "s" : ""}
                </button>
              )}
            </p>
          </div>
        )}

        <div className="cl-table">
          <table className="ga-table">
            <thead>
              <tr>
                <th>Creator</th>
                {vis.map((x) => (
                  <th key={x.k}>{x.l}</th>
                ))}
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/vault/creators/${c.id}/profile`} className="cl-name">
                      {c.name}
                    </Link>
                    <span className={`cl-handle ${c.ig ? "cl-ig" : ""}`}>
                      {c.handle}
                      {c.igCount > 1 ? ` · ${c.igCount} accounts` : ""}
                    </span>
                    <Contact c={c.raw} />
                  </td>
                  {vis.map((x) => (
                    <td key={x.k}>{x.v(c, MET[c.id] || {})}</td>
                  ))}
                  <td>
                    <Link href={`/vault/creators/${c.id}/profile`} className="cl-link">
                      View 360° →
                    </Link>
                  </td>
                </tr>
              ))}
              {!shown.length && (
                <tr>
                  <td colSpan={vis.length + 2} className="cl-empty">
                    {error ? (
                      <>
                        {errText(error)}{" "}
                        <button type="button" className="cl-retry" onClick={() => reload()}>
                          Retry
                        </button>
                      </>
                    ) : loading ? (
                      "Loading creators…"
                    ) : all.length ? (
                      "No creators match these filters."
                    ) : (
                      "No creators yet."
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile: table ki jagah cards */}
        <div className="cl-mob">
          {shown.map((c) => (
            <Link key={c.id} href={`/vault/creators/${c.id}/profile`} className="cl-m">
              <div className="cl-m__top">
                <span>
                  <strong>{c.name}</strong>
                  <small>
                    {c.handle} · {c.followers}
                  </small>
                </span>
                <em>View 360° →</em>
              </div>
              <p>
                {c.city} · {c.category}
              </p>
              <div className="cl-m__b">
                <span className={`ga-badge ${c.ig ? "ga-badge--green" : ""}`}>{c.ig ? "Connected" : "Not connected"}</span>
                <span className={`ga-badge ${c.complete ? "ga-badge--violet" : "ga-badge--orange"}`}>{c.complete ? "Complete" : "Incomplete"}</span>
              </div>
            </Link>
          ))}
          {!shown.length && <p className="cl-empty">{error ? errText(error) : loading ? "Loading creators…" : all.length ? "No creators match these filters." : "No creators yet."}</p>}
        </div>

        <div className="cl-foot">
          <p>
            Showing {shown.length} of {total}
          </p>
          {moreN > 0 && (
            <div>
              <button type="button" className="cl-more" onClick={() => setPage(page + 1)}>
                Load more ({moreN}) ↓
              </button>
            </div>
          )}
        </div>
      </section>

      {toast && <div className="ga-toast">✓ {toast}</div>}

      <style>{`
        .cl-save.is-on { text-decoration: underline; }
        .cl-colwrap { position: relative; }
        .cl-cols { position: absolute; right: 0; top: calc(100% + 6px); z-index: 30; width: min(520px, 86vw); padding: 14px; border-radius: 14px; background: #fff; border: 1px solid var(--ad-line, #e6e8f0); box-shadow: 0 18px 40px -18px rgba(29, 35, 64, .35); }
        .cl-cols p { display: flex; justify-content: space-between; align-items: center; margin: 0 0 10px; font-size: 12.5px; font-weight: 700; color: #4b4f66; }
        .cl-cols p button { border: 0; background: none; font: inherit; font-size: 12.5px; font-weight: 800; color: var(--ad-primary, #5a4bf2); cursor: pointer; }
        .cl-cols__g { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 12px; max-height: 340px; overflow: auto; }
        .cl-cols__g label { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 9px; font-size: 13px; color: #1d2340; cursor: pointer; }
        .cl-cols__g label:hover { background: #f6f5ff; }
        .cl-cols__g label.is-on { font-weight: 700; }
        .cl-cols__g small { margin-left: auto; font-size: 10.5px; font-weight: 700; color: #b06ab3; }
        .cl-cols__n { margin: 8px 0 0 !important; font-size: 12px !important; color: var(--ad-muted) !important; }
        .cl-table td { white-space: nowrap; }
        .cl-fx { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px; padding: 14px; border-radius: 14px; border: 1px dashed var(--ad-line-2, #dfe3ee); }
        .cl-f { display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 700; color: var(--ad-muted); }
        .cl-f select { height: 36px; min-width: 130px; padding: 0 8px; border-radius: 10px; border: 1px solid var(--ad-line); background: #fff; font-size: 12.5px; color: var(--ad-text); }
        .cl-f.is-on select { border-color: #6657e9; color: #4b3fb5; font-weight: 700; }
        .cl-fxfoot { flex-basis: 100%; display: flex; align-items: center; gap: 10px; font-size: 12.5px; color: var(--ad-muted); }
        .cl-ct { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; font-size: 11px; }
        .cl-ct a { color: #5b6478; }
        .cl-ct a:hover { color: #6657e9; }
        .cl-retry { border: 0; background: none; font-weight: 800; color: #6657e9; }
        .cl-csv { background: transparent; color: #6657e9; padding: 0 8px; }
        .cl-card { padding: 22px 22px 26px; }
        .cl-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .cl-view { display: flex; gap: 8px; }
        .cl-view .ga-tab:not(.is-on) { color: #67718a; }
        .cl-filters { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 34px; }
        .cl-search { width: 270px; height: 44px; }
        .cl-sel { width: auto; field-sizing: content; min-width: 0; height: 44px; padding: 0 12px; color: var(--ad-text); appearance: none; cursor: pointer; }
        .cl-save { border: 0; background: none; padding: 0 8px; font-size: 14px; font-weight: 800; color: #6657e9; }
        .cl-table { margin-top: 22px; overflow-x: auto; }
        .cl-table .ga-table th { background: transparent; padding: 12px 11px; }
        .cl-table .ga-table td { padding: 14px 11px; height: 67.5px; }
        .cl-name { display: block; font-weight: 800; color: var(--ad-ink); }
        .cl-name:hover { color: var(--ad-primary); }
        .cl-ig { color: #16a34a; }
        .cl-handle { display: block; margin-top: 4px; font-size: 11px; font-weight: 500; color: #9aa1b3; }
        .cl-link { font-weight: 800; color: #6151ea; }
        .cl-empty { padding: 26px 11px; text-align: center; color: var(--ad-muted); }
        .cl-mob { display: none; }
        .cl-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 20px; }
        .cl-foot p { font-size: 12px; color: var(--ad-muted); }
        .cl-foot div { display: flex; gap: 14px; margin-right: 10px; }
        .cl-foot button { border: 0; background: none; padding: 4px; font-size: 14px; font-weight: 800; color: #6657e9; }
        .cl-foot button:disabled { cursor: default; }

        @media (max-width: 640px) {
          .cl-card { padding: 18px 16px 20px; }
          .cl-filters { margin-top: 18px; }
          .cl-search { width: 100%; }
          .cl-sel { flex: 1 1 calc(50% - 5px); min-width: 0; padding-right: 12px; }
          .cl-save { padding: 4px 0; }
          .cl-table { display: none; }
          .cl-mob { display: grid; gap: 10px; margin-top: 16px; }
          .cl-m { display: block; padding: 14px; border-radius: 14px; border: 1px solid var(--ad-line); }
          .cl-m__top { display: flex; justify-content: space-between; gap: 10px; }
          .cl-m__top strong { display: block; font-size: 14px; font-weight: 800; }
          .cl-m__top small { display: block; margin-top: 3px; font-size: 11.5px; color: #9aa1b3; }
          .cl-m__top em { font-style: normal; font-size: 12.5px; font-weight: 800; color: #6151ea; white-space: nowrap; }
          .cl-m p { margin-top: 8px; font-size: 12.5px; color: var(--ad-muted); }
          .cl-m__b { display: flex; gap: 6px; margin-top: 10px; }
          .cl-foot div { margin-right: 0; }
        }
      `}</style>
    </AdminShell>
  );
}

/* WhatsApp + email har creator par (purane app jaisa) — tap = open, profile nahi */
function Contact({ c }) {
  if (!c) return null;
  const wa = c.whatsapp || c.phone || "";
  const em = c.email && !/@creators\.bountythreads\.app$/i.test(c.email) ? c.email : "";
  if (!wa && !em) return null;
  return (
    <span className="cl-ct">
      {wa && (
        <a href={`https://wa.me/${String(wa).replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">
          📱 {wa}
        </a>
      )}
      {em && <a href={`mailto:${em}`}>✉️ {em}</a>}
    </span>
  );
}
