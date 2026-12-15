"use client";
import { useEffect, useState } from "react";
import { gaEvent } from "@/lib/ga";

/**
 * 📲 "Add Bounty to your home screen" — PWA install card (creator home). Har phone par:
 * - Android Chrome / Edge / Samsung (install event mila) → "Install" button = browser ka asli install popup
 * - Android, event nahi mila → steps: ⋮ menu → "Add to Home screen" / "Install app"
 * - iPhone Safari → Share ⬆️ → "Add to Home Screen" (iPhone par alerts bhi isi se aate hain)
 * - iPhone Chrome → Share ⬆️ (upar) → "Add to Home Screen"
 * - Instagram / Facebook / WhatsApp ke andar khula (in-app browser) → wahan install nahi hota: "open in Chrome / Safari"
 * App se khula (installed) → kuch nahi. ✕ → 3 din nahi dikhega. Desktop par nahi.
 */
const KEY = "geek_install_later";
const ua = () => navigator.userAgent || "";
const isAndroid = () => /android/i.test(ua());
// iPad (iPadOS 13+) khud ko Mac batata hai — touch se pehchano, par Android kabhi iPhone nahi
const isIos = () => !isAndroid() && (/iphone|ipad|ipod/i.test(ua()) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
const inApp = () => /instagram|fban|fbav|fb_iab|line\/|micromessenger|snapchat|twitter|; wv\)/i.test(ua());
const standalone = () => window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;

function pickMode() {
  if (window.__geekInstall) return "prompt";
  if (inApp()) return isIos() ? "inapp-ios" : "inapp-android";
  if (isIos()) return /crios|fxios|edgios/i.test(ua()) ? "ios-chrome" : "ios";
  if (isAndroid()) return "android";
  return "";
}

export default function PushAsk() {
  const [mode, setMode] = useState("");

  useEffect(() => {
    let later = false;
    try {
      later = Number(localStorage.getItem(KEY) || 0) > Date.now();
    } catch {
      /* ok */
    }
    if (standalone() || later) return;
    const ready = () => {
      const m = pickMode();
      setMode(m);
      if (m) gaEvent("pwa_install_card_shown", { mode: m }); // Analytics + Clarity: kis phone par kaunsa card dikha
    };
    // Android ka install event thoda der se aata hai — tab tak steps, aate hi button
    ready();
    window.addEventListener("geek-install-ready", ready);
    const installed = () => {
      setMode("done"); // "pwa_installed" event AutoPush bhejta hai (har page par)
    };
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
    gaEvent("pwa_install_card_closed", { mode });
    setMode("");
  };
  const install = async () => {
    const e = window.__geekInstall;
    if (!e) return;
    gaEvent("pwa_install_click", { mode });
    e.prompt();
    const r = await e.userChoice.catch(() => null);
    gaEvent(r && r.outcome === "accepted" ? "pwa_install_accepted" : "pwa_install_dismissed");
    window.__geekInstall = null;
    setMode(r && r.outcome === "accepted" ? "done" : pickMode());
  };

  const STEPS = {
    android: <>Tap <b>⋮</b> (top right) → <b>Add to Home screen</b> or <b>Install app</b> 📲</>,
    ios: <>Tap <b>Share ⬆️</b> (bottom) → <b>Add to Home Screen</b>. Open it from there to get brand alerts 🔔</>,
    "ios-chrome": <>Tap <b>Share ⬆️</b> (top right) → <b>Add to Home Screen</b>. Open it from there to get brand alerts 🔔</>,
    "inapp-android": <>You&apos;re inside another app. Tap <b>⋮</b> → <b>Open in Chrome</b>, then add Bounty to your home screen 📲</>,
    "inapp-ios": <>You&apos;re inside another app. Tap <b>⋯</b> → <b>Open in Safari</b>, then Share ⬆️ → Add to Home Screen 📲</>,
    prompt: <>Free · 1 tap · brand alerts, new campaigns and daily growth tips 🚀</>,
  };

  return (
    <div className="hh-card pa">
      <img src="/icon-192.png" alt="" className="pa-ic" />
      <span className="pa-mid">
        {mode === "done" ? (
          <>
            <strong>🎉 Bounty is on your home screen</strong>
            <small>Open it from there — campaigns, alerts and tips in one tap.</small>
          </>
        ) : (
          <>
            <strong>📲 Add Bounty to your home screen</strong>
            <small>{STEPS[mode]}</small>
          </>
        )}
      </span>
      {mode === "prompt" && (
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
        .pa-mid b { font-weight: 700; }
        .pa-btn { flex-shrink: 0; height: 36px; padding: 0 18px; border-radius: 999px; border: 0; background: #123524; color: #fbf3e2; font-weight: 700; font-size: 13.5px; cursor: pointer; }
        .pa-x { flex-shrink: 0; align-self: flex-start; width: 28px; height: 28px; border: 0; border-radius: 50%; background: transparent; color: inherit; opacity: .55; cursor: pointer; font-size: 13px; }
        .pa-x:hover { opacity: 1; }
        @media (max-width: 767px) {
          .pa-btn { background: #e8b04a; color: #123524; height: 32px; padding: 0 14px; font-size: 13px; }
        }
      `}</style>
    </div>
  );
}
