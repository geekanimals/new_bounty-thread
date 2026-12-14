"use client";
import { useEffect, useState } from "react";

/**
 * 📲 "Get the Geek OS app" — PWA install card (creator home).
 * Android / desktop Chrome: Install button (browser ka asli install popup).
 * iPhone: 2 steps — Share → Add to Home Screen (iPhone par alerts bhi isi se aate hain).
 * App se khula ho (installed) → kuch nahi dikhta. ✕ → 3 din nahi dikhega.
 */
const KEY = "geek_install_later";
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent || "");
const standalone = () => window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;

export default function PushAsk() {
  const [mode, setMode] = useState(""); // "" | "android" | "ios" | "done"

  useEffect(() => {
    let later = false;
    try {
      later = Number(localStorage.getItem(KEY) || 0) > Date.now();
    } catch {
      /* ok */
    }
    if (standalone() || later) return;
    const ready = () => setMode(window.__geekInstall ? "android" : isIos() ? "ios" : "");
    ready();
    window.addEventListener("geek-install-ready", ready);
    const installed = () => setMode("done");
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("geek-install-ready", ready);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  if (!mode) return null;
  const hide = () => {
    try {
      localStorage.setItem(KEY, String(Date.now() + 3 * 864e5));
    } catch {
      /* ok */
    }
    setMode("");
  };
  const install = async () => {
    const e = window.__geekInstall;
    if (!e) return;
    e.prompt();
    const r = await e.userChoice.catch(() => null);
    window.__geekInstall = null;
    setMode(r && r.outcome === "accepted" ? "done" : "");
  };

  return (
    <div className="hh-card pa">
      <img src="/icon-192.png" alt="" className="pa-ic" />
      <span className="pa-mid">
        {mode === "done" ? (
          <>
            <strong>🎉 Geek OS is on your phone</strong>
            <small>Open it from your home screen — campaigns, alerts and tips in one tap.</small>
          </>
        ) : mode === "ios" ? (
          <>
            <strong>📲 Get the Geek OS app</strong>
            <small>
              Tap <b>Share ⬆️</b> → <b>Add to Home Screen</b>. Open it from there to get brand alerts 🔔
            </small>
          </>
        ) : (
          <>
            <strong>📲 Get the Geek OS app</strong>
            <small>Free · 1 tap · brand alerts, new campaigns and daily growth tips 🚀</small>
          </>
        )}
      </span>
      {mode === "android" && (
        <button type="button" className="pa-btn" onClick={install}>
          Install
        </button>
      )}
      {mode !== "done" && (
        <button type="button" className="pa-x" aria-label="Not now" onClick={hide}>
          ✕
        </button>
      )}
      <style>{`
        .hh-card.pa { display: flex; align-items: center; gap: 12px; margin: 12px 0; }
        .pa-ic { width: 44px; height: 44px; border-radius: 12px; flex-shrink: 0; }
        .pa-mid { flex: 1; min-width: 0; }
        .pa-btn { flex-shrink: 0; height: 36px; padding: 0 18px; border-radius: 999px; border: 0; background: #123524; color: #fbf3e2; font-weight: 700; font-size: 13.5px; cursor: pointer; }
        .pa-x { flex-shrink: 0; width: 28px; height: 28px; border: 0; border-radius: 50%; background: transparent; color: inherit; opacity: .55; cursor: pointer; font-size: 13px; }
        .pa-x:hover { opacity: 1; }
        @media (max-width: 767px) {
          .pa-btn { background: #e8b04a; color: #123524; height: 32px; padding: 0 14px; font-size: 13px; }
        }
      `}</style>
    </div>
  );
}
