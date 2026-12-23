"use client";

/**
 * Super Admin login — purane login.js jaisa:
 *  email + password (Supabase Auth) → phir database se pucho "kya ye platform admin hai?" (is_platform_admin).
 *  Admin nahi hai to turant logout + error. Browser kabhi decide nahi karta — database karta hai.
 */
import { sbFor, rpc, signOutDoor } from "@/lib/supabase";
import { googleIdStart, googleIdFinish } from "@/lib/googleId";

const DOOR = "admin";
const MEMO = "geek_admin_ok"; // is tab mein check ho chuka (har page par dobara network call na ho)

export async function adminSignIn(email, password) {
  const sb = sbFor(DOOR);
  const { error } = await sb.auth.signInWithPassword({ email: String(email).trim().toLowerCase(), password });
  if (error) throw new Error(error.message === "Invalid login credentials" ? "Wrong email or password." : error.message);
  const { data: isAdmin, error: e2 } = await rpc(DOOR, "is_platform_admin");
  if (e2 || isAdmin !== true) {
    await signOutDoor(DOOR);
    throw new Error(e2 ? e2.message : "This account is not a Super Admin.");
  }
  try {
    sessionStorage.setItem(MEMO, "1");
  } catch {
    /* ignore */
  }
  return true;
}

/** Login hai + admin hai? → { ok, user, name } */
export async function adminCheck() {
  const sb = sbFor(DOOR);
  const {
    data: { session },
  } = await sb.auth.getSession();
  if (!session) return { ok: false };
  let ok = false;
  try {
    ok = sessionStorage.getItem(MEMO) === "1";
  } catch {
    /* ignore */
  }
  if (!ok) {
    const { data } = await rpc(DOOR, "is_platform_admin");
    ok = data === true;
    if (ok) {
      try {
        sessionStorage.setItem(MEMO, "1");
      } catch {
        /* ignore */
      }
    }
  }
  if (!ok) return { ok: false };
  const u = session.user;
  const md = u.user_metadata || {};
  let name = md.full_name || "";
  const { data: me } = await sb.from("members").select("name,email").eq("id", u.id).maybeSingle();
  if (me?.name) name = me.name;
  // Super Admin ya Campaign Manager? (manager ko sirf uske assigned campaigns)
  const acc = await myAccess();
  if (!acc) return { ok: false };
  return { ok: true, user: u, name: name || (u.email || "").split("@")[0], email: u.email, super: acc.super, role: acc.role, campaigns: acc.campaigns };
}

/** { super, campaigns: [campaign ids, both legacy + intel] } — null agar fetch fail */
export async function myAccess() {
  const { data, error } = await rpc(DOOR, "api.my_access");
  if (error || !data) return null;
  const ids = [];
  (data.campaigns || []).forEach((c) => {
    if (c.legacy_id) ids.push(String(c.legacy_id));
    if (c.id) ids.push(String(c.id));
  });
  return { super: data.super === true, role: data.role || (data.super ? "super" : "manager"), campaigns: ids };
}

/** Apna password badlo (login wala) */
export async function adminChangePassword(pass) {
  const { error } = await sbFor(DOOR).auth.updateUser({ password: pass });
  if (error) throw new Error(error.message);
  return true;
}

export async function adminSignOut() {
  try {
    sessionStorage.removeItem(MEMO);
  } catch {
    /* ignore */
  }
  await signOutDoor(DOOR);
}

/* ---------- Google se login (wahi account: jo Gmail Team mein hai, usi ka password bhi chalta hai) ---------- */
/** Google sign-in shuru karo — wapas /vault par aata hai (#access_token=…) */
export async function adminGoogleStart() {
  // seedha Google (pehle Supabase ke page se jaata tha → Google "continue to …supabase.co" dikhata tha)
  await googleIdStart("/vault");
}

/** Google se wapsi: null = wapsi nahi hai, "" = login ho gaya, warna error message */
export async function adminGoogleFinish() {
  const sb = sbFor(DOOR);
  let data, error;
  const gi = await googleIdFinish(sb); // nayi wapsi (#id_token=…)
  if (gi) ({ data, error } = gi);
  else {
    // purani wapsi (Supabase ke page se, #access_token=…) — koi purana tab / link
    const h = new URLSearchParams(String(window.location.hash || "").replace(/^#/, ""));
    const q = new URLSearchParams(window.location.search);
    const err = h.get("error_description") || q.get("error_description");
    if (!h.get("access_token") && !err) return null;
    window.history.replaceState(window.history.state, "", window.location.pathname);
    if (err) return err.replace(/\+/g, " ");
    ({ data, error } = await sb.auth.setSession({ access_token: h.get("access_token") || "", refresh_token: h.get("refresh_token") || "" }));
  }
  if (error) return error.message;
  const { data: ok } = await rpc(DOOR, "is_platform_admin");
  if (ok !== true) {
    const email = data?.user?.email || "this Google account";
    await signOutDoor(DOOR);
    return `${email} is not in the Geek team yet — ask a Super Admin to add it in Team, then sign in again.`;
  }
  try {
    sessionStorage.setItem(MEMO, "1");
  } catch {
    /* ignore */
  }
  return "";
}
