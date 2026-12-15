/**
 * 📊 Business events → Google Analytics 4 + Microsoft Clarity (dono ek saath).
 * Sirf live site par chalta hai (Analytics.jsx gtag banata hai); /vault (team panel) ka kuch nahi jata.
 * Params mein kabhi naam / email / phone nahi — sirf ids aur chhote labels.
 */
export function gaEvent(name, params = {}) {
  if (typeof window === "undefined") return;
  try {
    if ((window.location.pathname || "").startsWith("/vault")) return;
    const clean = {};
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v === undefined || v === null || v === "") return;
      clean[k] = typeof v === "string" ? v.slice(0, 100) : v;
    });
    if (typeof window.gtag === "function") window.gtag("event", name, clean);
    if (typeof window.clarity === "function") window.clarity("event", name);
  } catch {
    /* analytics kabhi app ko na tode */
  }
}

/** Supabase call { data, error } ke baad — sirf kamyaab hone par event */
export function gaOnOk(promise, name, params) {
  return Promise.resolve(promise).then((r) => {
    if (r && !r.error) gaEvent(name, params);
    return r;
  });
}

/** naya account (abhi bana) → sign_up, warna login */
export function gaAuth(user, method, door = "creator") {
  const t = user && user.created_at ? new Date(user.created_at).getTime() : 0;
  const fresh = t && Date.now() - t < 5 * 60 * 1000;
  gaEvent(fresh ? "sign_up" : "login", { method, door });
}

/** Clarity custom tag — recordings / heatmaps ko isse filter kar sakte hain (jaise push=on, app=installed) */
export function clarityTag(key, value) {
  if (typeof window === "undefined") return;
  try {
    if ((window.location.pathname || "").startsWith("/vault")) return;
    if (typeof window.clarity === "function") window.clarity("set", key, String(value).slice(0, 50));
    if (typeof window.gtag === "function") window.gtag("set", "user_properties", { [key]: String(value).slice(0, 36) });
  } catch {
    /* ok */
  }
}
