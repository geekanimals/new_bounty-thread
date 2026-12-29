"use client";

import { useEffect, useRef, useState } from "react";
import { adsCall, adNum } from "@/services/brand/ads";
import { Search } from "@/components/ui/Icons";

/** Meta targeting search (interests / locations / languages / behaviours / demographics) → tags */
export function SearchAdd({ kind, value = [], onChange, placeholder, exclude = false, locationRadius = false }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState({ list: [], loading: false, error: "" });
  const [open, setOpen] = useState(false);
  const t = useRef(null);
  const browse = ["behaviors", "demographics"].includes(kind);
  useEffect(() => {
    if (!open) return;
    if (!browse && q.trim().length < 2) return setRes({ list: [], loading: false, error: "" });
    clearTimeout(t.current);
    t.current = setTimeout(async () => {
      setRes((s) => ({ ...s, loading: true }));
      const r = await adsCall({ action: "search", kind, q: q.trim() });
      setRes({ list: (r.data && r.data.results) || [], loading: false, error: r.error ? r.error.message : "" });
    }, 350);
    return () => clearTimeout(t.current);
  }, [q, kind, open, browse]);
  const has = (x) => value.some((v) => String(v.key || v.id) === String(x.key || x.id));
  const add = (x) => {
    if (has(x)) return;
    const item = kind === "locations" ? { key: x.key || x.id, name: [x.name, x.region, x.country].filter(Boolean).join(", "), type: x.type } : { id: x.id, key: x.key, name: x.name, type: x.type };
    onChange([...value, item]);
    setQ("");
  };
  const sub = (x) =>
    kind === "locations" ? String(x.type || "").replace("geo_market", "DMA") : x.size ? `${adNum(x.size)}+ people` : (x.path || []).slice(0, -1).join(" › ");
  return (
    <div className="sa">
      <label className="sa-box">
        <Search size={14} />
        <input className="sa-in" value={q} placeholder={placeholder} onChange={(e) => setQ(e.target.value)} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 200)} />
      </label>
      {open && (res.loading || res.list.length > 0 || res.error) && (
        <div className="mta-sugg">
          {res.loading && <button type="button" disabled>Searching…</button>}
          {res.error && <button type="button" disabled>{res.error}</button>}
          {!res.loading &&
            res.list.map((x) => (
              <button key={`${x.key || x.id}-${x.type}`} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => add(x)} disabled={has(x)}>
                <span>{x.name}{x.region && kind === "locations" ? `, ${x.region}` : ""}{x.country && kind === "locations" ? `, ${x.country}` : ""}</span>
                <small>{has(x) ? "added" : sub(x)}</small>
              </button>
            ))}
        </div>
      )}
      {value.length > 0 && (
        <div className="mta-tags">
          {value.map((v, i) => (
            <span key={`${v.key || v.id}-${i}`} className={`mta-tag ${exclude ? "mta-tag--ex" : ""}`}>
              {v.name}
              {locationRadius && v.type === "city" && (
                <select className="sa-rad" value={v.radius || ""} onChange={(e) => onChange(value.map((y, j) => (j === i ? { ...y, radius: e.target.value } : y)))} title="Radius around the city">
                  <option value="">city only</option>
                  {[10, 17, 25, 40, 50, 80].map((k) => (
                    <option key={k} value={k}>+{k} km</option>
                  ))}
                </select>
              )}
              <button type="button" aria-label={`Remove ${v.name}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>×</button>
            </span>
          ))}
        </div>
      )}
      <style>{`
        .sa-box { display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 12px; border: 1px solid var(--br-border-2); border-radius: 12px; background: #fff; color: var(--br-faint); }
        .sa-box:focus-within { border-color: var(--br-primary); box-shadow: 0 0 0 3px rgba(103,87,245,.1); }
        .sa-in { flex: 1; border: 0; outline: none; font: inherit; font-size: 13.5px; background: none; color: var(--br-ink); }
        .sa-rad { border: 0; background: rgba(255,255,255,.7); border-radius: 8px; font-size: 11.5px; padding: 2px 4px; }
      `}</style>
    </div>
  );
}
