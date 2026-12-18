"use client";
import { useEffect } from "react";
import { pushState, enablePush, refreshPush, apiCreator } from "@/services/creator";
import { gaEvent, clarityTag } from "@/lib/ga";

const ASK_KEY = "bty_push_ask_after"; // Allow popup band kiya → 3 din baad hi dobara (Chrome 3 baar band karne par site block kar deta hai)
const SEEN_KEY = "bty_seen_at";
const isApp = () => window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
const lsGet = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const lsSet = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ok */
  }
};

/**
 * 🔔 Alerts sabke liye default ON + 📲 app (PWA) ki chhoti cheezein. Kuch render nahi karta (UI same).
 * - Pehla tap → browser ka "Allow" popup (browser bina tap ke popup nahi dikhata). Allowed → subscription taaza.
 * - Push se app khula (?pn=<id>) → "opened" gina jata hai (report ke liye), URL se pn hata dete hain.
 * - Android "Install app" event pakad ke rakhte hain (window.__geekInstall) — Install card use karta hai.
 * - App icon ka badge: jitne kaam pending (unread action alerts).
 */
export default function AutoPush() {
  useEffect(() => {
    // install prompt (Android Chrome) — jaldi aata hai, isliye yahin pakdo
    const onBip = (e) => {
      e.preventDefault();
      if (!window.__geekInstall) gaEvent("pwa_install_available");
      window.__geekInstall = e;
      window.dispatchEvent(new Event("geek-install-ready"));
    };
    window.addEventListener("beforeinstallprompt", onBip);
    const onInstalled = () => {
      gaEvent("pwa_installed");
      clarityTag("app", "installed");
    };
    window.addEventListener("appinstalled", onInstalled);

    // 📈 app khula: installed app (home screen) ya browser — Analytics/Clarity + hamari report (6 ghante mein ek baar)
    const app = isApp();
    clarityTag("app", app ? "installed" : "browser");
    try {
      if (app && !sessionStorage.getItem("bty_app_open")) {
        sessionStorage.setItem("bty_app_open", "1");
        gaEvent("pwa_open", { from: "home_screen" });
      }
    } catch {
      /* ok */
    }
    const seenKey = SEEN_KEY + (app ? "_app" : "");
    if (Date.now() - Number(lsGet(seenKey) || 0) > 6 * 36e5) {
      lsSet(seenKey, String(Date.now()));
      apiCreator("app_seen", { p_app: app });
    }
    // service worker hamesha register (Android "Install app" + offline page isi se chalte hain) — sirf /creator/ par
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/creator/" }).catch(() => {});
      // pehle (14 Dec) poori site "/" par laga tha → hatao, warna ek phone par 2 baar notification
      navigator.serviceWorker.getRegistrations().then((rs) =>
        rs
          .filter((r) => r.scope === window.location.origin + "/")
          .forEach(async (r) => {
            try {
              const sub = await r.pushManager.getSubscription();
              if (sub) {
                await apiCreator("web_push_unsubscribe", { p_endpoint: sub.endpoint });
                await sub.unsubscribe();
              }
            } catch {
              /* ok */
            }
            r.unregister();
          })
      );
    }

    // push se khula?
    try {
      const u = new URL(window.location.href);
      const pn = u.searchParams.get("pn");
      if (pn && /^\d+$/.test(pn)) {
        const pk = (u.searchParams.get("pk") || "step").replace(/[^a-z_]/g, "").slice(0, 20);
        apiCreator("push_opened", { p_id: Number(pn) });
        gaEvent("push_open", { kind: pk });
        clarityTag("from_push", pk);
        u.searchParams.delete("pn");
        u.searchParams.delete("pk");
        window.history.replaceState(window.history.state, "", u.pathname + (u.search || "") + u.hash);
      }
    } catch {
      /* ok */
    }

    // icon badge = pending kaam
    if (navigator.setAppBadge) {
      // wahi call jo bell icon karta hai (p_only_unread: false) — ek hi request mein dono ka kaam
      apiCreator("get_my_notifications", { p_only_unread: false }).then((r) => {
        const n = (Array.isArray(r.data) ? r.data : []).filter((x) => x.kind === "action_required" && !x.read_at && !x.acted && !x.acted_at).length;
        (n > 0 ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
      });
    }

    let off = () => {};
    const done = (r) => {
      const result = r && r.ok ? "granted" : (r && r.error) === "denied" ? "denied" : (r && r.error) === "dismissed" ? "dismissed" : "error";
      gaEvent("push_permission", { result });
      clarityTag("push", result === "granted" ? "on" : result);
      // popup band kiya (na Allow, na Block) → 3 din tak dobara mat poochho
      if (result === "dismissed") lsSet(ASK_KEY, String(Date.now() + 3 * 864e5));
    };
    pushState().then((s) => {
      clarityTag("push", s === "on" ? "on" : s);
      if (s === "on") return refreshPush();
      if (s === "granted") return enablePush(); // Allow pehle se — popup nahi aata, seedha subscribe
      if (s !== "ask") return;
      if (Number(lsGet(ASK_KEY) || 0) > Date.now()) return; // abhi-abhi mana kiya tha
      // 17 Dec 2026 (Clarity: popup on the first random tap → almost nobody allowed): ask only when the creator taps a
      // main action (Apply / Submit / Continue / Save …) — the moment they care about their next step. UI same.
      const MAIN = ".bx-btn--dark, .bx-btn--sky, .bx-btn--lg, .as-cta, .cb-quote__cta, .hh-card, [data-push-ask], button[type='submit']"; // .hh-card = Home ke kaam wale cards
      const go = (e) => {
        const t = e && e.target && e.target.closest ? e.target.closest("button, a") : null;
        if (e && e.type === "pointerdown" && !(t && t.matches(MAIN))) return; // scroll / random tap → wait for a real action
        off();
        gaEvent("push_permission_asked");
        enablePush().then(done);
      };
      window.addEventListener("pointerdown", go, { capture: true });
      off = () => {
        window.removeEventListener("pointerdown", go, { capture: true });
      };
    });
    return () => {
      off();
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}
