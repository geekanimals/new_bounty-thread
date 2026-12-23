"use client";

/**
 * Google se login — seedha Google se (Supabase ke page se ho kar nahi).
 * Pehle signInWithOAuth Google ko Supabase ka address deta tha, isliye Google "continue to edibibytqfrrxfztukpm.supabase.co"
 * dikhata tha. Ab Google wapas hamari hi site (bounty.geekcreativeagency.com) par aata hai id_token ke saath, aur
 * Supabase usi token se login karta hai (signInWithIdToken) — wahi Google account, wahi Supabase user.
 * Google client: project "Bounty Sheets Sync" → "Bounty campaign sheets" (redirect URIs: <site>/brands, <site>/vault).
 */
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "422884527498-smep4d3phleh77t4irfgvrj88fik8qtl.apps.googleusercontent.com";
const KEY = "geek_gid";

const rand = () => {
  const a = new Uint8Array(24);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
};
const sha256hex = async (s) => {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
};

/** Google par bhejo; wapas `path` (jaise "/brands") par #id_token=… ke saath aata hai */
export async function googleIdStart(path) {
  const nonce = rand(), state = rand();
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ nonce, state, path, at: Date.now() }));
  } catch {
    throw new Error("Allow site storage to sign in with Google.");
  }
  const p = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: window.location.origin + path,
    response_type: "id_token",
    scope: "openid email profile",
    nonce: await sha256hex(nonce), // Google ko hash, Supabase ko asli nonce
    state,
    prompt: "select_account",
  });
  window.location.assign("https://accounts.google.com/o/oauth2/v2/auth?" + p.toString());
}

/** URL mein Google ki wapsi hai? */
export const hasGoogleIdReturn = () => {
  if (typeof window === "undefined") return false;
  const h = new URLSearchParams(String(window.location.hash || "").replace(/^#/, ""));
  return !!(h.get("id_token") || (h.get("error") && h.get("state")));
};

/** Wapsi → Supabase login. null = wapsi nahi, { error } ya { data } (signInWithIdToken ka jawab) */
export async function googleIdFinish(sb) {
  if (!hasGoogleIdReturn()) return null;
  const h = new URLSearchParams(String(window.location.hash || "").replace(/^#/, ""));
  window.history.replaceState(window.history.state, "", window.location.pathname);
  let saved = null;
  try {
    saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  if (h.get("error")) return { error: { message: h.get("error") === "access_denied" ? "Google sign-in was cancelled." : "Google sign-in failed — try again." } };
  if (!saved || saved.state !== h.get("state") || Date.now() - (saved.at || 0) > 15 * 60 * 1000)
    return { error: { message: "Google sign-in expired — try again." } };
  return sb.auth.signInWithIdToken({ provider: "google", token: h.get("id_token"), nonce: saved.nonce });
}
