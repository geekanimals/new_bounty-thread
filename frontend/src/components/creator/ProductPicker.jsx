"use client";

import { safeLink } from "@/services/creator";
import { Check } from "@/components/ui/Icons";

/** "Select your products" ke cards — har product: naam, value, link, kitne bache; 0 = Out of stock (chun nahi sakte) */
export default function ProductPicker({ list, sel, locked, onToggle }) {
  const toggle = onToggle;
  return (
    <>
      <div className="pp-grid">
        {list.map((x) => {
          const on = sel.includes(x.id);
          const out = !x.picked && x.left <= 0;
          const link = x.link ? safeLink(x.link) : null;
          return (
            <div key={x.id} className={`pp-card ${on ? "is-on" : ""} ${out ? "is-out" : ""} ${locked ? "is-locked" : ""}`}>
              <button type="button" className="pp-pick" disabled={locked || out} aria-pressed={on} onClick={() => toggle(x)}>
                <span className="pp-tick">{on ? <Check size={12} /> : null}</span>
                <span className="pp-name">{x.name}</span>
                {x.value ? <span className="pp-val">Worth ₹{Number(x.value).toLocaleString("en-IN")}</span> : null}
                <span className={`pp-left ${x.left <= 0 ? "is-zero" : x.left <= 3 ? "is-low" : ""}`}>{out ? "Out of stock" : x.picked && x.left <= 0 ? "Yours" : `${x.left} left`}</span>
              </button>
              {link && (
                <a className="pp-link" href={link} target="_blank" rel="noopener noreferrer">
                  View product ↗
                </a>
              )}
            </div>
          );
        })}
      </div>
      <style>{`
        .pp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr)); gap: 10px; margin: 4px 0 16px; }
        .pp-card { display: grid; border-radius: 14px; border: 1.5px solid var(--bx-line); background: #fffaf0; overflow: hidden; }
        .pp-card.is-on { border-color: var(--bx-teal); background: #effaf8; box-shadow: 0 0 0 3px rgba(46,156,148,.15); }
        .pp-card.is-out { opacity: .55; background: #f4efe4; }
        .pp-pick { display: grid; grid-template-columns: 22px 1fr; gap: 4px 10px; align-items: start; padding: 14px; border: 0; background: none; text-align: left; font: inherit; cursor: pointer; }
        .pp-pick:disabled { cursor: not-allowed; }
        .pp-card.is-locked .pp-pick { cursor: default; }
        .pp-tick { grid-row: span 3; width: 20px; height: 20px; border-radius: 50%; border: 2px solid #d3c19a; display: grid; place-items: center; background: #fff; color: #fff; }
        .pp-card.is-on .pp-tick { border-color: var(--bx-teal); background: var(--bx-teal); }
        .pp-name { font-size: 14.5px; font-weight: 800; color: #14231a; overflow-wrap: anywhere; }
        .pp-val { font-size: 12px; color: var(--bx-muted); }
        .pp-left { justify-self: start; margin-top: 4px; padding: 2px 9px; border-radius: 999px; background: var(--bx-ok-bg); color: var(--bx-ok); font-size: 11.5px; font-weight: 800; }
        .pp-left.is-low { background: #fbe7b5; color: #8a5a00; }
        .pp-left.is-zero { background: #f8dcd2; color: var(--bx-red); }
        .pp-link { padding: 9px 14px; border-top: 1px solid var(--bx-line); font-size: 12.5px; font-weight: 700; color: #2e9c94; }
      `}</style>
    </>
  );
}
