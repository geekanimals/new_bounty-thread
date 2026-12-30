"use client";

/**
 * Creator login + ek hi creator store + flow gates. Bilkul purane app jaisa
 * (login.js + app.js creatorProfileGate / creatorHasInstagram / claimCreatorInvites + bounty-welcome.js):
 *
 *  1. WhatsApp OTP: wa-otp-start → wa-otp-verify → auth.verifyOtp(token_hash, magiclink)   (sirf "creator" door)
 *  2. Login ke baad: campaign invite claim (claim_my_invites) → Instagram hai? (social_accounts)
 *     - nahi hai aur "baad mein" nahi chuna → sidekick (pehli baar) → Instagram step
 *  3. App khulta hai. Profile setup (content → dream brands → terms → [IG nahi to details]) ek baar,
 *     agar categories / formats khaali hain.
 *  4. Locked mode = my_join_status.needs (Instagram / WhatsApp connect baaki) — campaigns band, baaki dikhta hai.
 *
 * Koi naya backend nahi — sirf purane RPC / edge functions.
 */
import { useEffect, useState } from "react";
import { DOOR, sb, call, api, fn, K, ls } from "./core";
import { buildReq } from "./helpers";
import { clearRpcCache } from "@/lib/supabase";
import { gaAuth } from "@/lib/ga";

/* ---------- Store (har component mein ek hi creator state) ---------- */
const EMPTY = {
  ready: false, // pehli load poori hui?
  loggedIn: false,
  user: null, // supabase auth user
  member: null, // { id, email, name, role, status, whatsapp_e164 }
  meta: {}, // auth user_metadata (bx_manual, bx_prefs, bx_terms_ack)
  igAccounts: [], // social_accounts (instagram) rows, naya pehle
  hasIg: false,
  igLater: false,
  kidSeen: false,
  onbDone: false,
  profile: null, // api.get_my_profile
  req: null, // { items, total, done, complete, missing, pct } — ek hi % har jagah
  joinNeeds: [], // ["Connect Instagram (media kit)", "Connect WhatsApp"]
  locked: false, // __profileGate
  prefs: { kid: "pip", name: "", avatar: false },
  inviteGo: null, // claim_my_invites ka jawab (campaign invite se aaye)
  error: null,
};
let state = { ...EMPTY };
const subs = new Set();
const emit = () => subs.forEach((f) => f(state));
/** Store mein patch (sirf services/creator/* ke liye) */
export const patchCreator = (patch) => {
  state = { ...state, ...patch };
  emit();
};
/** Abhi ka creator state (React ke bahar) */
export const getCreator = () => state;

/** React: const c = useCreator()  → upar wala state (pehli baar khud load karta hai) */
export function useCreator() {
  const [s, setS] = useState(state);
  useEffect(() => {
    subs.add(setS);
    setS(state);
    if (!state.ready) loadCreator();
    return () => subs.delete(setS);
  }, []);
  return s;
}

/* ---------- Sidekick prefs ---------- */
const KIDS = ["pip", "mochi", "sprout", "pebble", "rumi", "dot"];
const OLD_KIDS = { flick: "mochi", nimbus: "pip" };
/** prefs saaf karo — purane naam (flick/nimbus) naye mein, galat kid → pip */
export const fixPrefs = (p) => {
  const o = { kid: "pip", name: "", avatar: false, ...(p || {}) };
  if (OLD_KIDS[o.kid]) o.kid = OLD_KIDS[o.kid];
  if (!KIDS.includes(o.kid)) o.kid = "pip";
  return o;
};
/** Is browser ka aakhri chuna sidekick (login check se pehle loader ke liye) — sirf effect mein bulao */
export function lastKid() {
  try {
    const j = JSON.parse(ls.get(K.prefsLast) || "null");
    return fixPrefs(j).kid;
  } catch {
    return "pip";
  }
}
const isWaEmail = (e) => /@creators\.bountythreads\.app$/i.test(String(e || ""));

/* ---------- Load ---------- */
/** social_accounts (instagram) rows — read hiccup par null (creator ko lock mat karo, purana rule) */
async function loadIg(memberId) {
  if (!memberId) return [];
  try {
    const r = await sb()
      .from("social_accounts")
      .select("id,username,name,followers_count,media_count,recent_media,profile_picture_url,account_type,biography,website,edits,updated_at")
      .eq("platform", "instagram")
      .eq("member_id", memberId)
      .order("updated_at", { ascending: false });
    if (r.error) return null;
    return r.data || [];
  } catch {
    return null;
  }
}

/** Profile (get_my_profile) — naye creator ka profile nahi hai to bootstrap (purane profile.js jaisa) */
async function loadProfileData() {
  let p = await api("get_my_profile");
  const fresh = p.error && /no creator identity/i.test(String(p.error.message || ""));
  if (fresh || (!p.error && !p.data)) {
    const b = await api("bootstrap_my_profile", { p_correlation: "ui-bootstrap" });
    if (!b.error) p = await api("get_my_profile");
  }
  return p.error ? null : p.data || null;
}

/** Profile + checklist + join gate dobara (save ke baad) */
export async function reloadProfile() {
  if (!state.loggedIn) return state;
  const [rq, js, mp, ig] = await Promise.all([api("get_profile_requirements"), api("my_join_status"), loadProfileData(), loadIg(state.member?.id)]);
  const igRows = ig === null ? state.igAccounts : ig;
  const hasIg = ig === null ? true : igRows.length > 0;
  const joinNeeds = !js.error && js.data ? js.data.needs || [] : [];
  patchCreator({
    profile: mp || state.profile,
    igAccounts: igRows,
    hasIg,
    req: buildReq(rq.error ? null : rq.data, mp, hasIg, state.meta) || state.req,
    joinNeeds,
    locked: joinNeeds.length > 0,
  });
  return state;
}

// 9 Dec 2026 (speed): pichli baar ka creator state is phone par (sirf usi user ka, 1 din tak) — app turant khule,
// naya state peeche se. "stale" ke waqt gateRoute koi redirect nahi karta (galat page par na bheje). Logout par saaf.
const SNAP_KEY = "bx_creator_snap";
function saveSnap(st) {
  try {
    if (!st.loggedIn || !st.user) return;
    const { error, inviteGo, ...keep } = st; // eslint-disable-line no-unused-vars
    ls.set(SNAP_KEY, JSON.stringify({ t: Date.now(), uid: st.user.id, s: keep }));
  } catch {
    /* ignore */
  }
}
function readSnap(uid) {
  try {
    const j = JSON.parse(ls.get(SNAP_KEY) || "null");
    if (!j || j.uid !== uid || Date.now() - j.t > 86400000) return null;
    return j.s;
  } catch {
    return null;
  }
}

let loading = null;
/** 📱 WhatsApp link mein ?lt=<token> → login page par creator ka number pehle se bhara (wa-phone-hint).
 *  Login NAHI hota — OTP hamesha chahiye. Token URL se turant hata ke sessionStorage mein (login page padhta hai). */
let hintTaken = false;
function captureHintFromUrl() {
  if (hintTaken || typeof window === "undefined") return;
  hintTaken = true;
  try {
    const u = new URL(window.location.href);
    const lt = u.searchParams.get("lt");
    if (!lt) return;
    u.searchParams.delete("lt");
    window.history.replaceState(window.history.state, "", u.pathname + (u.search || "") + u.hash);
    if (/^[0-9a-f]{64}$/.test(lt)) window.sessionStorage.setItem("bty_hint", lt);
  } catch {
    /* ok */
  }
}
/** login page: link wala number (10 digit) ya null. Ek baar use → hata do */
export async function phoneFromLink() {
  let t = null;
  try {
    t = window.sessionStorage.getItem("bty_hint");
    window.sessionStorage.removeItem("bty_hint");
  } catch {
    return null;
  }
  if (!t) return null;
  const r = await fn("wa-phone-hint", { token: t });
  const p = r.data && r.data.phone;
  return /^[6-9]\d{9}$/.test(String(p || "")) ? String(p) : null;
}

/** Poora creator load (session → member → invites → Instagram → profile gate). force = dobara */
export function loadCreator({ force = false } = {}) {
  if (loading && !force) return loading;
  loading = (async () => {
    try {
      captureHintFromUrl();
      const {
        data: { session },
      } = await sb().auth.getSession();
      if (!session) {
        state = { ...EMPTY, ready: true };
        emit();
        return state;
      }
      const user = session.user;
      if (!state.ready) {
        const snap = readSnap(user.id);
        if (snap) {
          state = { ...EMPTY, ...snap, ready: true, stale: true };
          emit();
        }
      }
      // 9 Dec 2026 (speed): member row + invites + Instagram + requirements + join status + profile — sab EK SAATH
      // (pehle member → invites → baaki, teen round-trip ek ke baad ek)
      const restP = Promise.all([claimInvites(), loadIg(user.id), api("get_profile_requirements"), api("my_join_status"), loadProfileData()]);
      restP.catch(() => {});
      const { data: m } = await sb().from("members").select("*").eq("id", user.id).maybeSingle();
      // member row nahi mili → admin ne user delete kiya ho sakta hai: server se login check karo.
      // Login hi nahi bacha (user delete) → is phone ka saara purana data hatao, logout → WhatsApp login se naya shuru
      if (!m) {
        const g = await sb().auth.getUser();
        if (g.error && (g.error.status === 401 || g.error.status === 403 || /not.*exist|not.*found|jwt|session/i.test(g.error.message || ""))) {
          forgetDevice(user.id);
          await signOut();
          return state;
        }
      }
      const md = user.user_metadata || {};
      const member = m
        ? { id: user.id, email: m.email || user.email, name: m.name || md.full_name || "", role: m.role || "creator", status: m.status || "active", whatsapp_e164: m.whatsapp_e164 || null, org_id: m.org_id || null }
        : { id: user.id, email: user.email, name: md.full_name || "", role: md.role || "creator", status: "active", whatsapp_e164: null };
      // sidekick prefs: login ke metadata → is device ki copy
      let prefs = md.bx_prefs;
      if (!prefs) {
        try {
          prefs = JSON.parse(ls.get(K.prefs(user.id)) || ls.get(K.prefsLast) || "null");
        } catch {
          prefs = null;
        }
      }
      patchCreator({ loggedIn: true, user, member, meta: md, prefs: fixPrefs(prefs) });
      // agli baar loader (login check se pehle) isi sidekick ko dikhaye
      ls.set(K.prefsLast, JSON.stringify(fixPrefs(prefs)));

      const [inviteGo, ig, rq, js, mp] = await restP;
      const igRows = ig || [];
      const hasIg = ig === null ? true : igRows.length > 0;
      const joinNeeds = !js.error && js.data ? js.data.needs || [] : []; // network error → khula rakho
      state = {
        ...state,
        ready: true,
        igAccounts: igRows,
        hasIg,
        igLater: ls.get(K.igLater(user.id)) === "1",
        kidSeen: !!ls.get(K.kidSeen(user.id)),
        onbDone: !!ls.get(K.onbDone(user.id)),
        profile: mp,
        req: buildReq(rq.error ? null : rq.data, mp, hasIg, md),
        joinNeeds,
        locked: joinNeeds.length > 0,
        inviteGo: inviteGo || state.inviteGo,
        error: null,
        stale: false,
      };
      emit();
      saveSnap(state);
      waOptin();
      return state;
    } catch (e) {
      state = { ...state, ready: true, stale: false, error: e?.message || String(e) };
      emit();
      return state;
    } finally {
      loading = null;
    }
  })();
  return loading;
}

/* ---------- Login (WhatsApp OTP — purane login.js) ---------- */
/** 10 digit (India) → +91XXXXXXXXXX */
export const e164 = (phone10) => "+91" + String(phone10 || "").replace(/\D/g, "").slice(-10);

/** WhatsApp par login code bhejo (wa-otp-start). phone = 10 digit. Error par throw */
export async function sendOtp(phone10) {
  const r = await fn("wa-otp-start", { phone: e164(phone10) });
  if (r.error) throw new Error(r.error.message);
  return true;
}

/** Code check (wa-otp-verify) → session (verifyOtp magiclink). alerts = "campaign alerts on WhatsApp" tick */
export async function verifyOtp(phone10, code, { alerts = false } = {}) {
  const r = await fn("wa-otp-verify", { phone: e164(phone10), code, link: false, door: "creator", name: "", org: "" });
  if (r.error) throw new Error(r.error.message);
  const th = r.data && r.data.token_hash;
  if (!th) throw new Error("Couldn't verify — please try again.");
  const v = await sb().auth.verifyOtp({ token_hash: th, type: "magiclink" });
  if (v.error) throw new Error(v.error.message);
  if (alerts) ls.set(K.waAlerts, "1");
  track("login", { method: "whatsapp_otp", door: "creator" });
  gaAuth(v.data && v.data.user, "whatsapp_otp", "creator");
  return loadCreator({ force: true });
}

/** Security log (purana track.js: public.log_activity({ p_events })) — fail chupchaap */
export function track(event, detail = {}, kind = "security") {
  call("log_activity", { p_events: [{ kind, event, detail, page: typeof window !== "undefined" ? window.location.pathname : "" }] }).catch?.(() => {});
}

/** "Send me matching campaign alerts on WhatsApp" → contact opt-in (purana waOptin) */
async function waOptin() {
  if (ls.get(K.waAlerts) !== "1" || !state.loggedIn) return;
  const r = await api("save_profile_section", { p_section: "contact", p_patch: { whatsapp_optin: true }, p_correlation: "ui-signin" });
  if (!r.error) ls.set(K.waAlerts, "done");
}

/** Logout — sirf is door ka, sirf is browser mein. UI ko bhi khabar ("bounty-session" event) */
/** Is device par us user ka bacha hua data (onboarding flags, sidekick, Instagram state) hatao */
export function forgetDevice(id) {
  [K.igLater(id), K.kidSeen(id), K.onbDone(id), K.obCommercial(id), K.prefs(id), K.prefsLast, K.igConnected, K.afterIg, K.oauthState, K.waAlerts].forEach((k) => ls.del(k));
}

export async function signOut() {
  // pehle UI ka state turant "logged out" — taaki koi guard purane login par aage na bheje
  state = { ...EMPTY, ready: true };
  emit();
  clearRpcCache(DOOR);
  ls.del(SNAP_KEY);
  try {
    await sb().auth.signOut({ scope: "local" });
  } catch {
    /* ignore */
  }
  try {
    window.dispatchEvent(new Event("bounty-session"));
  } catch {
    /* SSR */
  }
}

/* ---------- Campaign invite (?cinv=) — purane login.js / claimCreatorInvites ---------- */
/** URL / localStorage ka invite token rakh lo (login se pehle bhi) */
export function captureInvite() {
  try {
    const q = new URLSearchParams(window.location.search);
    const t = q.get("cinv");
    if (t && /^[0-9a-f-]{36}$/i.test(t)) ls.set(K.cinv, t);
    const a = q.get("apply");
    if (a && /^[0-9a-f-]{36}$/i.test(a)) ls.set(K.apply, `${a}|${Date.now()}`);
  } catch {
    /* ignore */
  }
  return ls.get(K.cinv);
}
/** Login se pehle banner ke liye: kis brand ne kis campaign mein bulaya (invite_preview) */
export async function invitePreview() {
  const t = captureInvite();
  if (!t) return null;
  const { data } = await call("invite_preview", { p_token: t });
  return data || null;
}
/** Login ke baad invite claim (claim_my_invites) — token use hote hi hata do */
export async function claimInvites() {
  const tok = ls.get(K.cinv);
  const { data, error } = await api("claim_my_invites", { p_token: tok || null });
  if (error) return null;
  if (tok) ls.del(K.cinv);
  return tok || (data && (data.joined || data.waiting)) ? data || {} : null;
}

/* ---------- Flow flags (is device par) ---------- */
export function setIgLater() {
  ls.set(K.igLater(state.member?.id), "1");
  patchCreator({ igLater: true });
}
export function setKidSeen(v = "seen") {
  ls.set(K.kidSeen(state.member?.id), v);
  patchCreator({ kidSeen: true });
}
export function markOnbDone() {
  ls.set(K.onbDone(state.member?.id), "1");
  ls.set(K.obCommercial(state.member?.id), "1");
  patchCreator({ onbDone: true });
}
/** Profile setup (content / brands / terms) dikhana hai? — purana bxMaybeOnboard */
export function needsOnboarding(c = state) {
  if (!c.loggedIn || c.onbDone) return false;
  const pro = (c.profile && c.profile.professional) || {};
  if ((pro.categories || []).length || (pro.content_formats || []).length) return false;
  return !!c.profile; // profile load nahi hua to zabardasti mat karo
}
/** IG nahi hai aur manual details (handle/city) bhi nahi → setup ka aakhri step "details" */
export function needsManualDetails(c = state) {
  const md = (c.meta && c.meta.bx_manual) || {};
  const noIg = !c.hasIg || (c.joinNeeds || []).some((x) => /instagram/i.test(x));
  return noIg && !(md.ig_handle || md.at);
}

/* ---------- Gates ---------- */
/** Instagram step dikhana hai? Bulk upload wale creators (team ne chuna) ke liye Instagram zaroori nahi —
 *  backend (my_join_status) "Connect Instagram" nahi maangta to step skip, seedha app / campaign. */
export function needsIgStep(c = state) {
  if (c.hasIg || c.igLater) return false;
  return (c.joinNeeds || []).some((x) => /instagram/i.test(x));
}
/**
 * Is page par rehna hai ya kahin aur jaana hai? (null = theek hai)
 *  mode "guest"  — welcome / login / verify: login hai to aage bhejo
 *  mode "member" — onboarding steps: login zaroori
 *  mode "app"    — app pages: login + Instagram step (ya "baad mein") + ek baar profile setup
 */
/** Kaam wala page (WhatsApp template ka link): campaign ke steps (agreement, address, draft, post…),
 *  profile finish, Instagram connect. Yahan login ke baad seedha pahunchao — onboarding / Instagram step
 *  ke screens beech mein nahi. Wo baad mein (drip messages 02 / 04 se). */
// insights/<campaign> = WhatsApp insights link → upload page straight after login (onboarding / Instagram later)
const ACTION_RE = /^\/creator\/(my-campaigns\/[^/?#]+|insights\/[^/?#]+|profile|onboarding\/meta)(\/|\?|#|$)/;
export const isActionPath = (p) => ACTION_RE.test(String(p || "")) && !String(p).includes("//");

export function gateRoute(c, mode, pathname = "") {
  if (!c.ready) return null;
  if (c.stale) return null; // purane (phone par yaad) state se redirect nahi — naya aane do
  if (mode === "guest") return c.loggedIn ? afterLoginRoute(c) : null;
  if (!c.loggedIn) return "/creator/login";
  if (mode === "member") return null;
  if (isActionPath(pathname)) return null;
  const sm = /^\/creator\/discover\/([0-9a-f-]{36})/i.exec(String(pathname || ""));
  if (sm && isStayOn(sm[1])) return null;
  if (needsIgStep(c)) return c.kidSeen ? "/creator/onboarding/instagram" : "/creator/onboarding";
  if (needsOnboarding(c) && !/^\/creator\/media-kit/.test(pathname)) return "/creator/onboarding/content";
  return null;
}
/* ---- Share / ad link se aaya creator: login ke turant baad wahi campaign + apply, baaki steps wahin ---- */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Guest ne Apply dabaya tha → campaign id (abhi apply hona baaki) | null */
export function pendingApply() {
  // "id|time" — sirf 30 min tak (purana / bina time wala = bhool jao, warna koi aur campaign zabardasti khulta)
  const [id, t] = String(ls.get(K.apply) || "").split("|");
  if (id && UUID_RE.test(id) && t && Date.now() - Number(t) < 30 * 60 * 1000) return id;
  if (id) ls.del(K.apply);
  return null;
}
export function clearPendingApply() {
  ls.del(K.apply);
}
/** Is tab mein ye campaign page kholna hai (onboarding / Instagram screens beech mein nahi) */
export function markStayOn(id) {
  try {
    window.sessionStorage.setItem("bx_stay_" + id, "1");
  } catch {
    /* ignore */
  }
}
export function isStayOn(id) {
  try {
    return !!window.sessionStorage.getItem("bx_stay_" + id);
  } catch {
    return false;
  }
}
/** Ad / share link ka source (?src= / utm_*) — pehli baar wala yaad rakho, 30 din */
const SRC_KEY = "geek_src";
export function captureSource() {
  try {
    const q = new URLSearchParams(window.location.search);
    const v = {};
    ["src", "utm_source", "utm_medium", "utm_campaign", "utm_content"].forEach((k) => {
      const x = (q.get(k) || "").trim().slice(0, 80);
      if (x) v[k] = x;
    });
    if (q.get("fbclid")) v.fbclid = true;
    if (!Object.keys(v).length) {
      const ref = document.referrer || "";
      if (/instagram\.com|facebook\.com|fb\.com|threads\.net/i.test(ref)) v.referrer = ref.replace(/^https?:\/\//, "").split("/")[0];
    }
    if (!Object.keys(v).length) return;
    const old = JSON.parse(ls.get(SRC_KEY) || "null");
    if (old && old.at && Date.now() - old.at < 30 * 86400000) return;
    ls.set(SRC_KEY, JSON.stringify({ ...v, landing: window.location.pathname, at: Date.now() }));
  } catch {
    /* ignore */
  }
}
/** Apply ho gaya → source database mein (api.note_my_source); fail ho to chup */
export async function noteSource(campaignId) {
  let v = null;
  try {
    v = JSON.parse(ls.get(SRC_KEY) || "null");
  } catch {
    v = null;
  }
  try {
    await api("note_my_source", { p_campaign: campaignId, p_src: v || { src: "direct" } });
  } catch {
    /* ignore */
  }
}

/** Login ke turant baad kahan (purana bootOS) */
/** Link wala page yaad rakho (login ke baad wahi khulega) — sirf /creator/... ke andar, 1 din tak */
export function rememberAfterLogin(path) {
  const p = String(path || "");
  if (!/^\/creator\/[a-z]/.test(p) || /^\/creator\/(login|verify)\b/.test(p) || p.includes("//")) return;
  ls.set(K.afterLogin, JSON.stringify({ p, t: Date.now() }));
}
function takeAfterLogin() {
  let v = null;
  try {
    v = JSON.parse(ls.get(K.afterLogin) || "null");
  } catch {
    v = null;
  }
  if (!v || !v.p || Date.now() - (v.t || 0) > 86400000 || !/^\/creator\/[a-z]/.test(v.p) || v.p.includes("//") || (v.u && Date.now() - v.u > 15000)) {
    ls.del(K.afterLogin);
    return null;
  }
  return v.p;
}
/** Kaam wala page de diya — 15 sec tak wahi lautao (verify page + gate dono ek saath redirect karte hain) */
function holdAfterLogin(p) {
  let v = null;
  try {
    v = JSON.parse(ls.get(K.afterLogin) || "null");
  } catch {
    v = null;
  }
  ls.set(K.afterLogin, JSON.stringify({ p, t: (v && v.t) || Date.now(), u: (v && v.u) || Date.now() }));
}

export function afterLoginRoute(c = state) {
  const wanted = takeAfterLogin();
  // WhatsApp link wala kaam (agreement sign, address confirm / edit, profile, Instagram connect…) →
  // login ke turant baad seedha wahi page. Naya ho ya purana creator — onboarding baad mein.
  if (wanted && isActionPath(wanted)) {
    holdAfterLogin(wanted);
    return wanted;
  }
  // 8 Dec 2026: guest ne Apply dabaya tha (explore / share / ad link) → login ke TURANT baad wahi campaign,
  // wahan apne aap apply; jo kami hai (Instagram, profile ke bache sawal) wahin ApplySteps mein bharwate hain.
  // (Pehle yahan poori onboarding / profile complete beech mein aati thi — creator bhatak jaata tha.)
  const pend = pendingApply();
  if (pend) {
    markStayOn(pend);
    return `/creator/discover/${pend}`;
  }
  if (needsIgStep(c)) return c.kidSeen ? "/creator/onboarding/instagram" : "/creator/onboarding";
  if (needsOnboarding(c)) return "/creator/onboarding/content";
  // WhatsApp link wala page (agreement, address, profile…) — onboarding ke baad seedha wahi
  if (wanted) {
    ls.del(K.afterLogin);
    return wanted;
  }
  // campaign invite se aaye: pehle profile (locked ho to), warna My campaigns
  if (c.inviteGo) return c.locked ? "/creator/profile" : "/creator/my-campaigns";
  const apply = pendingApply();
  if (apply) {
    // id rehne do — campaign page usse pehchaan kar apne aap apply karta hai (phir wahi hata deta hai)
    markStayOn(apply);
    // Instagram connect na ho to bhi seedha campaign par — apply ho jaata hai, baaki steps wahin (ApplySteps)
    return `/creator/discover/${apply}`;
  }
  return "/creator/home";
}

/** React hook: guard chalao (redirect). Return: creator state */
export function useCreatorGate(mode, router, pathname) {
  const c = useCreator();
  useEffect(() => {
    if (!mode) return;
    const to = gateRoute(c, mode, pathname);
    // login nahi hai → jis page ka link khola tha use yaad rakho
    if (to === "/creator/login" && mode !== "guest" && typeof window !== "undefined") {
      rememberAfterLogin(window.location.pathname + window.location.search);
    }
    if (to && to !== pathname) router.replace(to);
  }, [c, mode, router, pathname]);
  return c;
}

/* ---------- Display ---------- */
/** Creator ka naam: display_name → first+last → Instagram name → member name (wa_ wala nahi) */
export function displayName(c = state) {
  const pro = (c.profile && c.profile.professional) || {};
  const per = (c.profile && c.profile.personal) || {};
  const ig = c.igAccounts[0] || {};
  const nm = c.member && !/^wa_\d+@/.test(c.member.name || "") ? c.member.name : "";
  return pro.display_name || [per.first_name, per.last_name].filter(Boolean).join(" ") || ig.name || nm || "";
}
/** Backup email (WhatsApp wala placeholder email nahi) */
export const backupEmailOf = (c = state) => {
  const ct = (c.profile && c.profile.contact) || {};
  return ct.email && !isWaEmail(ct.email) ? ct.email : "";
};
