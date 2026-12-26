"use client";

/*
 * Bounty ki har galti software admin tak (api.ops_report_error → Super Admin ka "Issues" bell + /vault/issues).
 *  • ek hi galti is browser se 10 minute mein ek hi baar jaati hai (server bhi same galti ko ek alert mein ginta hai)
 *  • user ki apni galti (form mein kuch chhoota, "not allowed" waale jawab, internet band) nahi bheji jaati
 */
import { SUPABASE_URL, SUPABASE_KEY, storageKeyFor } from "@/lib/supabase";

const SENT = new Map();
const doorOf = () => {
  if (typeof window === "undefined") return "creator";
  const p = window.location.pathname;
  return p.startsWith("/vault") ? "admin" : p.startsWith("/brands") ? "brand" : "creator";
};
const tokenFor = (door) => {
  try {
    const raw = localStorage.getItem(storageKeyFor(door));
    const j = raw ? JSON.parse(raw) : null;
    return j?.access_token || null;
  } catch {
    return null;
  }
};

// a database / function answer that is the user's own mistake or a normal "no" — not an error to report
export function isExpected(err) {
  const m = String(err?.message || err || "");
  const code = String(err?.code || "");
  if (!m) return true;
  if (/failed to fetch|network|load failed|aborted|offline/i.test(m)) return true;           // their internet
  if (/jwt expired|invalid jwt|not authenticated|unauthenticated|session/i.test(m)) return true;
  if (["P0001", "22023", "42501", "P0002", "28000", "23505", "23514", "22P02"].includes(code)) return true; // checks Bounty itself raises
  return false;
}

export function reportError(source, message, details = {}) {
  try {
    if (typeof window === "undefined") return;
    const msg = String(message || "").slice(0, 800);
    if (!msg) return;
    const k = source + "|" + msg;
    const last = SENT.get(k) || 0;
    if (Date.now() - last < 600000) return;
    SENT.set(k, Date.now());
    const door = doorOf();
    const tok = tokenFor(door);
    const body = JSON.stringify({
      p_source: source,
      p_message: msg,
      p_details: { ...details, page: window.location.pathname + window.location.search, door, browser: navigator.userAgent.slice(0, 160), at: new Date().toISOString() },
    });
    fetch(`${SUPABASE_URL}/rest/v1/rpc/ops_report_error`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, ...(tok ? { Authorization: `Bearer ${tok}` } : {}) }, // public.ops_report_error (guests too)
      body,
    }).catch(() => {});
  } catch {
    /* reporting must never break the page */
  }
}
