"use client";

/**
 * Supabase — naya frontend, purana backend (koi table / function nahi badla).
 *
 * Bilkul purane auth.js ki tarah:
 *  - Har "door" (creator · brand · admin · agency) ka login ALAG rehta hai — ek browser mein
 *    creator, brand aur Super Admin teeno ek saath login reh sakte hain.
 *  - Storage keys wahi hain jo purane app mein the.
 *  - Login beech mein expire ho jaye to ek baar refresh karke dobara try, warna "login expired".
 *
 * Keys: .env.local mein NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_KEY.
 * Sirf publishable (browser-safe) key yahan aati hai — secret / service_role key KABHI nahi.
 */
import { reportError, isExpected } from "@/lib/opsReport";
import { createClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://edibibytqfrrxfztukpm.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_publishable_3tB8b43BqyJSO6_5HIVbTw_d5QOZqDf";

/* purane auth.js: creator = base key, baaki doors = base + "-<door>" */
const KEY_BASE = (() => {
  try {
    return "sb-" + new URL(SUPABASE_URL).hostname.split(".")[0] + "-auth-token";
  } catch {
    return "sb-auth-token";
  }
})();
export const DOORS = ["creator", "brand", "admin", "owner"];
export const storageKeyFor = (door) => (door === "creator" ? KEY_BASE : `${KEY_BASE}-${door}`);

const lapsed = (e) =>
  !!e && (/permission denied for schema api|jwt expired|invalid jwt|not authenticated/i.test(String(e.message || "")) || ["PGRST301", "PGRST303"].includes(e.code));

const clients = {};

/** Ek door ka Supabase client (browser mein ek hi baar banta hai) */
export function sbFor(door = "creator") {
  if (!DOORS.includes(door)) door = "creator";
  if (clients[door]) return clients[door];
  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: storageKeyFor(door), detectSessionInUrl: false },
  });

  // login chupke se expire ho gaya → ek baar refresh + retry (purane guardSession jaisa)
  const retrying = (call) =>
    async function (...args) {
      let r = await call(...args);
      if (r && lapsed(r.error)) {
        const { data } = await sb.auth.refreshSession().catch(() => ({ data: {} }));
        if (data && data.session) r = await call(...args);
        else {
          r = { data: null, error: { message: "Your login expired — please sign in again.", code: "SESSION_EXPIRED" } };
          try {
            window.dispatchEvent(new CustomEvent("geek-session-expired", { detail: { door } }));
          } catch {
            /* ignore */
          }
        }
      }
      return r;
    };
  const rawRpc = sb.rpc.bind(sb);
  sb.rpc = retrying((fn, a, o) => rawRpc(fn, a, o));
  const rawSchema = sb.schema.bind(sb);
  sb.schema = (name) => {
    const c = rawSchema(name);
    const raw = c.rpc.bind(c);
    c.rpc = retrying((fn, a, o) => raw(fn, a, o));
    return c;
  };
  clients[door] = sb;
  return sb;
}

/**
 * RPC call. Purane app mein do tarah ki calls thi:
 *   sb.rpc("x")                → public schema   → rpc(door, "x", args)
 *   sb.schema("api").rpc("x")  → api schema      → rpc(door, "api.x", args)
 * Hamesha { data, error } lautata hai (throw nahi karta).
 */
// Ek hi waqt par wahi "padhne wali" call (get_/list_/my_ …) do jagah se aaye → ek hi request, jawab dono ko.
// (Clarity/speed check 15 Dec: creator home par 20 mein se 5 calls do-do baar ja rahi thi, har ek ~450 ms.)
// Likhne wali calls (apply / save / set …) kabhi nahi milayi jaati.
const READ_RPC = /^(api\.)?(get_|list_|my_|campaign_covers$|explore_campaigns$)/;
const INFLIGHT = new Map();
export function rpc(door, fn, args = {}) {
  if (!READ_RPC.test(fn)) return rpcOnce(door, fn, args);
  let key;
  try {
    key = door + "|" + fn + "|" + JSON.stringify(args || {});
  } catch {
    return rpcOnce(door, fn, args);
  }
  const hit = INFLIGHT.get(key);
  if (hit) return hit;
  const p = rpcOnce(door, fn, args).finally(() => INFLIGHT.delete(key));
  INFLIGHT.set(key, p);
  return p;
}
async function rpcOnce(door, fn, args = {}) {
  const sb = sbFor(door);
  const [schema, name] = fn.includes(".") ? fn.split(".") : [null, fn];
  let res;
  try {
    res = schema ? await sb.schema(schema).rpc(name, args) : await sb.rpc(name, args);
  } catch (e) {
    res = { data: null, error: { message: e?.message || String(e) } };
  }
  // an unexpected database error → software admin (Issues). Never the reporter itself.
  if (res?.error && name !== "ops_report_error" && !isExpected(res.error)) {
    reportError("rpc:" + fn, res.error.message, { door, code: res.error.code || null, hint: res.error.hint || null, detail: res.error.details || null });
  }
  return res;
}

/** Edge function call — error mein function ka apna message (purane fnError jaisa) */
export async function invoke(door, name, body = {}) {
  const sb = sbFor(door);
  try {
    const { data, error } = await sb.functions.invoke(name, { body });
    if (error) {
      const message = await fnError(error);
      const status = error?.context?.status || 0;
      if (status >= 500 || (!status && !isExpected({ message }))) reportError("function:" + name, message, { door, status: status || null });
      return { data: null, error: { message } };
    }
    if (data && data.error) return { data, error: { message: String(data.error) } };
    return { data, error: null };
  } catch (e) {
    return { data: null, error: { message: e?.message || String(e) } };
  }
}
async function fnError(error) {
  try {
    const b = await error.context.json();
    const m = b && (b.error || b.message);
    const d = b && b.detail;
    const dm = typeof d === "string" ? d : d && (d.error_user_msg || d.message || (d.error && d.error.message));
    if (typeof m === "string") return dm && typeof dm === "string" && dm !== m ? `${m} — ${dm}` : m;
  } catch {
    /* ignore */
  }
  return (error && error.message) || String(error);
}

/** Supabase ka error → seedhi English line */
export function errText(e) {
  if (!e) return "";
  const m = String(e.message || e);
  if (/failed to fetch|network/i.test(m)) return "No internet connection — please try again.";
  // Database ki technical lines user ko seedhi na dikhen
  if (/invalid input syntax for type uuid/i.test(m)) return "This link isn't valid — we couldn't find that item.";
  if (/jwt expired|invalid jwt|not authenticated/i.test(m)) return "Your session has ended — please sign in again.";
  if (/permission denied|row-level security/i.test(m)) return "You don't have access to this.";
  if (/function .* does not exist|could not find the function/i.test(m)) return "This feature isn't available right now.";
  return m;
}

/* useRpc ka memory cache (sirf is browser tab mein, refresh par khali) — door|fn|args → data */
const RPC_CACHE = new Map();
/*
 * Pichla data browser mein bhi yaad (localStorage, 3 din) — page reload / naya tab khulte hi purana data turant dikhe,
 * backend se naya aate hi badal jaaye. Logout par us door ka sab mit jaata hai.
 */
const PKEY = "gkc:";
const PMAX = 1500000; // ~1.5 MB se bada jawab yaad nahi rakhte
const PTTL = 3 * 864e5;
function pGet(ck) {
  try {
    const raw = localStorage.getItem(PKEY + ck);
    if (!raw) return undefined;
    const o = JSON.parse(raw);
    if (!o || Date.now() - o.t > PTTL) return void localStorage.removeItem(PKEY + ck);
    return o.d;
  } catch {
    return undefined;
  }
}
function pClear(prefix) {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PKEY + (prefix || ""))) localStorage.removeItem(k);
    }
  } catch {
    /* ignore */
  }
}
function pSet(ck, d) {
  let raw;
  try {
    raw = JSON.stringify({ t: Date.now(), d });
  } catch {
    return;
  }
  if (raw.length > PMAX) return;
  try {
    localStorage.setItem(PKEY + ck, raw);
  } catch {
    // jagah bhar gayi — apna purana cache hata ke ek baar aur
    pClear();
    try {
      localStorage.setItem(PKEY + ck, raw);
    } catch {
      /* ignore */
    }
  }
}
/** cache se padho (memory → browser) */
export function cacheGet(ck) {
  if (RPC_CACHE.has(ck)) return RPC_CACHE.get(ck);
  if (typeof window === "undefined") return undefined;
  const d = pGet(ck);
  if (d !== undefined) RPC_CACHE.set(ck, d);
  return d;
}
/** cache mein rakho (memory + browser) — ck "door|naam|…" se shuru ho */
export function cacheSet(ck, d) {
  RPC_CACHE.set(ck, d);
  if (typeof window !== "undefined") pSet(ck, d);
}
/** Is door ka cache saaf (logout par — doosre user ko pichla data na dikhe) */
export function clearRpcCache(door) {
  for (const k of [...RPC_CACHE.keys()]) if (!door || k.startsWith(door + "|")) RPC_CACHE.delete(k);
  if (typeof window !== "undefined") pClear(door ? door + "|" : "");
}
/* paint se pehle chalta hai (browser mein) — server par kuch nahi */
export const useBeforePaint = typeof window === "undefined" ? () => {} : useLayoutEffect;

/**
 * Screen ke liye data hook:
 *   const { data, error, loading, reload } = useRpc("admin", "api.admin_campaigns", { p_status: "live" })
 * args badalte hi dobara load. `skip: true` = abhi mat chalao.
 */
export function useRpc(door, fn, args = {}, { skip = false, refreshMs = 0 } = {}) {
  const key = JSON.stringify(args);
  const ck = `${door}|${fn}|${key}`;
  // Pichli baar ka data turant dikhao (tab / page wapas khulne par "Loading…" flash nahi), phir chupchaap naya laao
  const [st, setSt] = useState(() => (!skip && RPC_CACHE.has(ck) ? { data: RPC_CACHE.get(ck), error: null, loading: false } : { data: null, error: null, loading: !skip }));
  const alive = useRef(true);
  // reload / naya tab: browser mein rakha pichla data paint se pehle hi (khali screen nahi)
  useBeforePaint(() => {
    if (skip) return;
    const d = cacheGet(ck);
    if (d !== undefined) setSt((s) => (s.data == null ? { data: d, error: null, loading: false } : s));
  }, [ck, skip]);
  const load = useCallback(
    async (quiet = false) => {
      if (skip) return;
      if (!quiet) {
        const c = cacheGet(ck);
        setSt((s) => (c !== undefined ? { data: c, error: null, loading: false } : { ...s, loading: true }));
      }
      let r = await rpc(door, fn, JSON.parse(key));
      // DB ek pal slow / timeout → 2 baar aur koshish (1.5s, 4s) — screen par 0 / khaali nahi aana chahiye
      for (const wait of [1500, 4000]) {
        if (!r.error || !alive.current || /permission|not authori|not your|denied|SESSION_EXPIRED|invalid input|does not exist/i.test(String(r.error.message || r.error.code || ""))) break;
        await new Promise((ok) => setTimeout(ok, wait));
        if (!alive.current) break;
        r = await rpc(door, fn, JSON.parse(key));
      }
      if (!r.error) cacheSet(ck, r.data);
      if (alive.current)
        setSt((s) =>
          r.error && (s.data != null || cacheGet(ck) !== undefined)
            ? // fail hua par pehle ka data hai → wahi dikhao (khaali mat karo), error sirf batane ke liye
              { data: s.data != null ? s.data : cacheGet(ck), error: r.error, loading: false, stale: true }
            : { data: r.data, error: r.error, loading: false }
        );
      return r;
    },
    [door, fn, key, ck, skip]
  );
  useEffect(() => {
    alive.current = true;
    load();
    let t;
    if (refreshMs) t = setInterval(() => document.visibilityState === "visible" && load(true), refreshMs);
    return () => {
      alive.current = false;
      if (t) clearInterval(t);
    };
  }, [load, refreshMs]);
  return { ...st, reload: load };
}

/** Logout sirf IS door ka, sirf is browser mein (purane jaisa "local") */
export async function signOutDoor(door) {
  clearRpcCache(door);
  try {
    await sbFor(door).auth.signOut({ scope: "local" });
  } catch {
    /* ignore */
  }
}
