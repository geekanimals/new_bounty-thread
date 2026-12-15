"use client";
import { apiCreator } from "./core";

/**
 * 🔔 Web push (sirf zaroori alerts: campaign step / pending kaam). Phone ya browser mein app jaisa notification.
 * Android Chrome: seedha. iPhone: sirf jab site "Add to Home Screen" se khuli ho (iOS 16.4+).
 */
const b64ToU8 = (s) => {
  const t = (s + "===".slice((s.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const r = atob(t);
  return Uint8Array.from(r, (c) => c.charCodeAt(0));
};
const isIos = () => typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent || "");
const standalone = () => typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true);

const OFF_KEY = "bty_push_off"; // creator ne Settings se is phone ke alerts band kiye (Allow browser mein rehta hai)
const isPaused = () => {
  try {
    return localStorage.getItem(OFF_KEY) === "1";
  } catch {
    return false;
  }
};

/** "on" | "granted" (Allow hai, subscription nahi) | "paused" (Allow hai, creator ne khud band kiya) | "off" (browser mein Block) | "ask" (abhi pucha nahi) | "ios-home" (iPhone: pehle Home Screen) | "no" (browser support nahi) */
export async function pushState() {
  if (typeof window === "undefined") return "no";
  if (isIos() && !standalone()) return "ios-home";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "no";
  if (Notification.permission === "denied") return "off";
  if (Notification.permission === "default") return "ask";
  if (isPaused()) return "paused";
  try {
    const reg = await navigator.serviceWorker.getRegistration("/creator/");
    const sub = reg && (await reg.pushManager.getSubscription());
    // pehle se Allow hai par is phone/browser ki subscription nahi (naya service worker / reinstall) → bina tap ke
    return sub ? "on" : "granted";
  } catch {
    return "granted";
  }
}

/** permission maango + subscribe + server par save. → { ok } | { error }
 *  Ek waqt mein ek hi (do jagah se ek saath bulaya to wahi promise) — warna ek phone ki 2 subscriptions = 2 notification */
let _enabling = null;
export function enablePush() {
  if (!_enabling) _enabling = doEnablePush().finally(() => setTimeout(() => (_enabling = null), 3000));
  return _enabling;
}
async function doEnablePush() {
  try {
    try {
      localStorage.removeItem(OFF_KEY);
    } catch {
      /* ok */
    }
    const key = await apiCreator("web_push_public_key");
    if (key.error || !key.data) return { error: "Alerts are not ready yet. Please try again later." };
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return { error: perm === "denied" ? "denied" : "dismissed" };
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/creator/" });
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(String(key.data)) });
    const j = sub.toJSON();
    const r = await apiCreator("web_push_subscribe", { p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth, p_ua: navigator.userAgent });
    if (r.error || r.data === false) return { error: "Could not turn on alerts. Please try again." };
    return { ok: true };
  } catch (e) {
    return { error: String((e && e.message) || e) };
  }
}

/** pehle se "on" ho to subscription server par taaza rakho (naya phone login / key badli) — chupchaap */
export async function refreshPush() {
  try {
    if ((await pushState()) !== "on") return;
    const reg = await navigator.serviceWorker.getRegistration("/creator/");
    const sub = reg && (await reg.pushManager.getSubscription());
    if (!sub) return;
    const j = sub.toJSON();
    await apiCreator("web_push_subscribe", { p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth, p_ua: navigator.userAgent });
  } catch {
    /* chupchaap */
  }
}

/** Settings → is phone ke alerts band (creator ki marzi). Browser ka Allow rehta hai, bas subscription hata dete hain;
 *  dobara ON = ek tap, popup nahi. */
export async function disablePush() {
  try {
    localStorage.setItem(OFF_KEY, "1");
  } catch {
    /* ok */
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration("/creator/");
    const sub = reg && (await reg.pushManager.getSubscription());
    if (sub) {
      await apiCreator("web_push_unsubscribe", { p_endpoint: sub.endpoint });
      await sub.unsubscribe();
    }
    return { ok: true };
  } catch (e) {
    return { error: String((e && e.message) || e) };
  }
}
