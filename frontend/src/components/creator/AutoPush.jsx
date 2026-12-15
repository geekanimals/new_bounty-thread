"use client";
import { useEffect } from "react";
import { pushState, enablePush, refreshPush, apiCreator } from "@/services/creator";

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
      window.__geekInstall = e;
      window.dispatchEvent(new Event("geek-install-ready"));
    };
    window.addEventListener("beforeinstallprompt", onBip);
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
        apiCreator("push_opened", { p_id: Number(pn) });
        u.searchParams.delete("pn");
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
    pushState().then((s) => {
      if (s === "on") return refreshPush();
      if (s === "granted") return enablePush(); // Allow pehle se — popup nahi aata, seedha subscribe
      if (s !== "ask") return;
      const go = () => {
        off();
        enablePush();
      };
      window.addEventListener("pointerdown", go, { once: true, capture: true });
      window.addEventListener("keydown", go, { once: true, capture: true });
      off = () => {
        window.removeEventListener("pointerdown", go, { capture: true });
        window.removeEventListener("keydown", go, { capture: true });
      };
    });
    return () => {
      off();
      window.removeEventListener("beforeinstallprompt", onBip);
    };
  }, []);
  return null;
}
