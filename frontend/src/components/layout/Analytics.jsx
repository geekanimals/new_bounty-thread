"use client";

/**
 * 📊 Google Analytics 4 (G-Z5QVGWQ0XJ) + Microsoft Clarity (zc1mp7ioqh) — "Geek Influencer OS (Bounty and Threads)"
 * (geekbountyandthreads@gmail.com). Har page ka page_view (route badalte hi), kaun sa area (site / creator / brand / team),
 * login user ki id (UUID — naam / email / phone kabhi nahi) aur Clarity ke heatmaps + recordings.
 *
 * Cookie choice (purane ga.js jaisa, Consent Mode v2):
 *  - "All cookies" (geek_cookie_choice / geekos_consent = "all") → poora analytics + Clarity
 *  - warna Google ko sirf cookieless, anonymous pings; Clarity bhi bina cookie (har page alag session, par heatmap / recording milti hai)
 *  - /vault (Geek team ka panel) — bilkul track nahi hota (creators / brands ka data saaf rahe)
 * Sirf live site (*.geekcreativeagency.com) par chalta hai; localhost par test ke liye localStorage "geek_analytics_test" = "1".
 * Chat, payments, address aur bank wale hisse Clarity recording mein dhaake (masked) rehte hain.
 */
import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export const GA_ID = "G-Z5QVGWQ0XJ";
export const CLARITY_ID = "zc1mp7ioqh";

// URL ke ye query params kabhi Google / Clarity ko nahi jaate (login token, invite, OTP, Instagram code …)
const SECRET_QS = /^(cinv|token|code|state|otp|access_token|refresh_token|token_hash|key|sig|signature|t|p|u|email|phone)$/i;
// Clarity recording mein dhaake hue hisse
const MASK =
  "[data-private],.wa-chat,.wa-msg,.wa-bub,.wa-thread,.wa-compose,.cr-chat,.fd,.py-det,.py-neg,.ga-form,.ga-list,.ag-terms,.ct-row,.pf-card input,.bx-input";
const MASK_ROUTES = [/\/payments(\/|$)/, /\/messages(\/|$)/, /\/inbox(\/|$)/, /\/address(\/|$)/, /\/settings(\/|$)/];

const liveHost = () => {
  if (typeof window === "undefined") return false;
  if (/(^|\.)geekcreativeagency\.com$/i.test(window.location.hostname)) return true;
  try {
    return window.localStorage.getItem("geek_analytics_test") === "1";
  } catch {
    return false;
  }
};
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
/** GA report ke liye har page ka alag, saaf naam (ids hata ke) — jaise "creator/discover/:id" */
const pageName = (path) => (path.replace(UUID, ":id").replace(/\/+$/, "").replace(/^\//, "") || "home");
const isTeam = (path) => path.startsWith("/vault");
const areaOf = (path) => (path.startsWith("/vault") ? "team" : path.startsWith("/creator") ? "creator" : path.startsWith("/brands") ? "brand" : "site");
const consentOf = (path) => {
  if (path.startsWith("/vault")) return "all";
  try {
    const a = window.localStorage.getItem("geekos_consent");
    const b = window.localStorage.getItem("geek_cookie_choice");
    return a === "all" || b === "all" ? "all" : "essential";
  } catch {
    return "essential";
  }
};
/** login user ki id (Supabase session — creator / brand / team alag key) — sirf UUID */
const userOf = (area) => {
  try {
    const keys = Object.keys(window.localStorage).filter((k) => /^sb-.*-auth-token(-admin|-brand)?$/.test(k));
    const pref = area === "team" ? /-admin$/ : area === "brand" ? /-brand$/ : /-auth-token$/;
    const k = keys.find((x) => pref.test(x)) || null;
    const id = k && JSON.parse(window.localStorage.getItem(k) || "{}")?.user?.id;
    return /^[0-9a-f-]{36}$/i.test(String(id || "")) ? id : null;
  } catch {
    return null;
  }
};
const cleanUrl = () => {
  const u = new URL(window.location.href);
  [...u.searchParams.keys()].forEach((k) => SECRET_QS.test(k) && u.searchParams.set(k, "x"));
  u.hash = "";
  return u.toString();
};

export default function Analytics() {
  const pathname = usePathname() || "/";
  const search = useSearchParams();
  const on = useRef(null); // live host? (ek baar)
  const clarityOn = useRef(false);
  const lastSent = useRef("");

  // Clarity hamesha: "All cookies" par cookie ke saath, warna cookieless (consentv2 denied → Clarity cookie nahi rakhta)
  const loadClarity = (granted) => {
    if (clarityOn.current || !window) {
      if (window && window.clarity) window.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: granted ? "granted" : "denied" });
      return;
    }
    clarityOn.current = true;
    (function (c, l, a, r, i) {
      c[a] =
        c[a] ||
        function () {
          (c[a].q = c[a].q || []).push(arguments);
        };
      const t = l.createElement(r);
      t.async = 1;
      t.src = "https://www.clarity.ms/tag/" + i;
      const y = l.getElementsByTagName(r)[0];
      y.parentNode.insertBefore(t, y);
    })(window, document, "clarity", "script", CLARITY_ID);
    window.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: granted ? "granted" : "denied" });
  };
  const mask = () => {
    try {
      const all = MASK_ROUTES.some((re) => re.test(window.location.pathname));
      document.querySelectorAll(all ? "main, body > div" : MASK).forEach((el) => {
        if (!el.hasAttribute("data-clarity-mask")) el.setAttribute("data-clarity-mask", "true");
      });
    } catch {
      /* ignore */
    }
  };

  // pehli baar: consent default + gtag config (page_view hum khud bhejte hain — har route par ek)
  useEffect(() => {
    if (on.current === null) on.current = liveHost() && !isTeam(pathname);
    if (!on.current) return;
    window.dataLayer = window.dataLayer || [];
    const first = !window.__geekGa; // dev (StrictMode) mein effect do baar chalta hai — gtag setup sirf ek baar
    window.__geekGa = true;
    if (!window.gtag)
      window.gtag = function () {
        window.dataLayer.push(arguments);
      };
    const st = consentOf(pathname) === "all" ? "granted" : "denied";
    if (first) {
      // pehla page_view gtag config khud bhejta hai (Google tag ise rokne nahi deta) — isliye area / user pehle set, URL saaf;
      // aage ke har route change par page_view hum bhejte hain (GA stream mein "history events" band hai — double nahi)
      const area = areaOf(pathname);
      const uid = userOf(area);
      window.gtag("consent", "default", { analytics_storage: st, ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
      window.gtag("js", new Date());
      window.gtag("set", "user_properties", { app_area: area, logged_in: uid ? "yes" : "no" });
      window.gtag("set", { user_id: uid || null });
      window.gtag("config", GA_ID, { page_location: cleanUrl(), page_title: pageName(pathname), app_area: area, allow_google_signals: false, allow_ad_personalization_signals: false });
      lastSent.current = pathname + "?" + (search ? search.toString() : "");
    }
    if (!document.getElementById("ga4-js")) {
      const sc = document.createElement("script");
      sc.id = "ga4-js";
      sc.async = true;
      sc.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
      document.head.appendChild(sc);
    }
    loadClarity(st === "granted");
    if (first && window.clarity) {
      try {
        const area = areaOf(pathname);
        const uid = userOf(area);
        if (uid) window.clarity("identify", uid, undefined, pathname);
        window.clarity("set", "app_area", area);
        window.clarity("set", "logged_in", uid ? "yes" : "no");
      } catch {
        /* ignore */
      }
    }
    // cookie choice badli (CookieBanner / creator panel ka consent box)
    const onConsent = (e) => {
      const g = e && e.detail === "all" ? "granted" : "denied";
      window.gtag("consent", "update", { analytics_storage: g });
      loadClarity(g === "granted");
    };
    window.addEventListener("geek:consent", onConsent);
    let mo = null;
    try {
      mo = new MutationObserver(() => {
        clearTimeout(mask._t);
        mask._t = setTimeout(mask, 150);
      });
      mo.observe(document.documentElement, { childList: true, subtree: true });
    } catch {
      /* ignore */
    }
    return () => {
      window.removeEventListener("geek:consent", onConsent);
      if (mo) mo.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // har route / query badalne par ek page_view (title aane ke baad)
  const qs = search ? search.toString() : "";
  useEffect(() => {
    if (!on.current || isTeam(pathname)) return;
    const key = pathname + "?" + qs;
    if (lastSent.current === key) return;
    const area = areaOf(pathname);
    const t = setTimeout(() => {
      if (lastSent.current === key) return;
      lastSent.current = key; // timeout chalne par hi — StrictMode ka cleanup page_view na kha jaye
      const uid = userOf(area);
      window.gtag("set", "user_properties", { app_area: area, logged_in: uid ? "yes" : "no" });
      window.gtag("set", { user_id: uid || null });
      window.gtag("event", "page_view", { page_location: cleanUrl(), page_path: pathname, page_title: pageName(pathname), app_area: area });
      // campaign ka page khula → funnel ka pehla kadam
      const cm = pathname.match(/^\/creator\/(discover|explore)\/([0-9a-f-]{36})/i);
      if (cm) window.gtag("event", "campaign_view", { campaign_id: cm[2], app_area: area });
      loadClarity(consentOf(pathname) === "all");
      if (window.clarity) {
        try {
          if (uid) window.clarity("identify", uid, undefined, pathname);
          window.clarity("set", "app_area", area);
          window.clarity("set", "logged_in", uid ? "yes" : "no");
        } catch {
          /* ignore */
        }
      }
      mask();
    }, 400);
    return () => clearTimeout(t);
  }, [pathname, qs]);

  return null;
}
