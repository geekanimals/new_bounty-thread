"use client";

/**
 * Creator ke campaigns — purane operations.js / bounty-welcome.js / bounty-creator.js jaise hi:
 *  - Discover:      api.list_open_campaigns   (login + Instagram/WhatsApp connected)
 *                   public.explore_campaigns  (guest, ya jab Instagram abhi connect nahi — sirf dekhna)
 *  - My campaigns:  api.get_my_campaigns + api.my_campaign_flows + api.my_track_links
 *  - Photo:         public.campaign_covers (Super Admin ki upload ki photo)
 *  - Har step ka action: respond / sign / address / received / video / post / feedback
 * Koi naya RPC nahi — sab wahi jo purana app call karta tha, wahi args ke saath. Actions → { data, error }.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { uploadMedia } from "@/lib/media";
import { useRpc, cacheGet, cacheSet, useBeforePaint } from "@/lib/supabase";
import { gaEvent, gaOnOk } from "@/lib/ga";
import { DOOR, sb, call, api, apiCreator, myUserId, K, ls } from "./core";
import { useCreator } from "./auth";
import { shotSha, shotDupMessage, rememberShot } from "@/lib/proofShot";
import { myIgRow, getIgAccounts } from "./instagram";

/* =====================================================================
 * Lists
 * ===================================================================== */
let _covers = null;
let _coversP = null;
/** Super Admin ki upload ki campaign photos (campaign_covers) — ek baar load, map { campaign_id: url } */
export function useCovers() {
  const [cv, setCv] = useState(_covers || {});
  useEffect(() => {
    if (_covers) return;
    if (!_coversP)
      _coversP = call("campaign_covers").then((r) => {
        _covers = r && !r.error && r.data && typeof r.data === "object" ? r.data : {};
        return _covers;
      });
    let alive = true;
    _coversP.then((x) => alive && setCv(x));
    return () => {
      alive = false;
    };
  }, []);
  return cv;
}

/** Instagram + WhatsApp gate (purane creatorProfileGate / my_join_status) — { loading, needs, locked }.
 *  needs khali = sab connected. Network error par lock nahi (fail open, purane jaisa). */
export function useJoinGate() {
  const c = useCreator();
  return { loading: !c.ready, needs: c.joinNeeds || [], locked: !!c.locked };
}

/**
 * Open campaigns — { list, loading, error, reload }.
 * publicList = guest / locked → explore_campaigns (purane bxMemberExplore jaisa), warna api.list_open_campaigns.
 */
export function useOpenCampaigns({ publicList = false, skip = false } = {}) {
  // 9 Dec 2026 (speed): pichli baar ki list phone par yaad — page turant khule, naya data peeche se (logout par saaf)
  const ck = `${DOOR}|${publicList ? "explore_campaigns" : "list_open_campaigns"}`;
  const [st, setSt] = useState({ loading: !skip, list: [], error: null });
  // cache skip ke waqt bhi dikhao (login check chal raha ho tab bhi page turant) — naya data skip hatne par
  useBeforePaint(() => {
    const c = cacheGet(ck);
    if (Array.isArray(c)) setSt((s) => (s.list.length ? s : { loading: false, list: c, error: null }));
  }, [ck]);
  const load = useCallback(async () => {
    if (skip) return;
    const c = cacheGet(ck);
    setSt((s) => (Array.isArray(c) ? { loading: false, list: s.list.length ? s.list : c, error: null } : { ...s, loading: true }));
    const r = publicList ? await call("explore_campaigns") : await api("list_open_campaigns");
    if (!r.error && r.data) cacheSet(ck, r.data);
    setSt((s) => (r.error && s.list.length ? { ...s, loading: false } : { loading: false, list: (!r.error && r.data) || [], error: r.error }));
  }, [publicList, skip, ck]);
  useEffect(() => {
    load();
  }, [load]);
  return { ...st, reload: load };
}

/** Sirf get_my_campaigns ki rows (flows/links ke bina) — { data, loading, error, reload } */
export const useMyCampaignRows = ({ skip = false } = {}) => useRpc(DOOR, "api.get_my_campaigns", {}, { skip });

/**
 * My campaigns poore — get_my_campaigns + har participation ka flow (paid? product chahiye?) + mera link/code
 * (purane loadMyCampaigns jaisa) — { list, loading, error, reload }.
 * live = har 20 sec chupke se refresh (sirf tab visible ho aur koi input focus mein na ho).
 */
export function useMyCampaigns({ skip = false, live = true } = {}) {
  const CK = `${DOOR}|my_campaigns_full`;
  const [st, setSt] = useState({ loading: !skip, list: [], error: null });
  const sig = useRef("");
  // pichli baar ki list turant (phir peeche se naya)
  useBeforePaint(() => {
    if (skip) return;
    const c = cacheGet(CK);
    if (Array.isArray(c)) setSt((s) => (s.list.length ? s : { loading: false, list: c, error: null }));
  }, [skip]);
  const load = useCallback(
    async (silent = false) => {
      if (skip) return;
      if (!silent && !Array.isArray(cacheGet(CK))) setSt((s) => ({ ...s, loading: true }));
      // teeno ek saath (pehle ek ke baad ek)
      const [r, fl, tk] = await Promise.all([apiCreator("get_my_campaigns"), apiCreator("my_campaign_flows"), apiCreator("my_track_links")]);
      if (r.error) {
        if (!silent) setSt((s) => (s.list.length ? { ...s, loading: false } : { loading: false, list: [], error: r.error }));
        return;
      }
      const flows = (!fl.error && fl.data) || {};
      const tks = {};
      ((!tk.error && tk.data) || []).forEach((t) => (tks[t.participation_id] = t));
      // Physical visit: kab aana hai (date + slot) · visited
      const vs = Object.values(flows).some((f) => f && f.kind === "visit") ? await apiCreator("my_visits") : null;
      const visits = (vs && !vs.error && vs.data) || {};
      const list = (r.data || []).map((c) => ({ ...c, _flow: flows[c.participation_id] || null, _trk: tks[c.participation_id] || null, _visit: visits[c.participation_id] || null }));
      const s = JSON.stringify(list);
      cacheSet(CK, list);
      if (silent && s === sig.current) return;
      sig.current = s;
      setSt({ loading: false, list, error: null });
    },
    [skip]
  );
  useEffect(() => {
    load();
    if (!live) return;
    const t = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const a = document.activeElement;
      if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
      load(true);
    }, 20000);
    return () => clearInterval(t);
  }, [load, live]);
  return { ...st, reload: load };
}

/** Saari campaigns ek baar (Download my data / media kit work) → { data, error } */
export const getMyCampaigns = () => api("get_my_campaigns");

/* =====================================================================
 * Apply (purane applyToCampaign / myApplyProfiles)
 * ===================================================================== */
/** Apply karne wale profiles: connected Instagram + baaki IG accounts + managed profiles → [{ handle, followers, label }] */
export async function myApplyProfiles() {
  const out = [];
  // teeno ek saath (pehle ek ke baad ek — Apply par 2 sec "One moment…")
  const [row, ig, m] = await Promise.all([
    myUserId()
      .then((u) => myIgRow(u))
      .catch(() => null),
    getIgAccounts().catch(() => null),
    apiCreator("get_my_managed_profiles").catch(() => null),
  ]);
  if (row && row.username) out.push({ handle: String(row.username).toLowerCase(), followers: row.followers_count, label: "Connected Instagram" });
  ((ig && !ig.error && ig.data) || []).forEach((a) => {
    if (a.username && !out.some((o) => o.handle === a.username)) out.push({ handle: a.username, followers: a.followers_count, label: a.active ? "Instagram · active" : "Instagram" });
  });
  ((m && !m.error && m.data) || []).forEach((x) => {
    if (!out.some((o) => o.handle === x.handle)) out.push({ handle: x.handle, followers: x.followers, label: x.category || "Managed profile" });
  });
  return out;
}

/** Meri eligibility (api.my_campaign_eligibility) → eligibility | fallback | null */
export async function checkEligibility(campaignId, fallback) {
  const er = await apiCreator("my_campaign_eligibility", { p_campaign: campaignId });
  return (!er.error && er.data) || fallback || null;
}
/**
 * Apply: apply_to_campaign_v2 (purana backend ho to apply_to_campaign). "not eligible" aaye to eligibility dobara.
 * → { ok } | { notEligible: eligibility } | { error: message }
 */
export async function applyTo(campaignId, profile) {
  let r = await apiCreator("apply_to_campaign_v2", { p_campaign: campaignId, p_profile: profile ?? null });
  if (r.error && /apply_to_campaign_v2|could not find the function/i.test(r.error.message || "")) r = await apiCreator("apply_to_campaign", { p_campaign: campaignId });
  if (r.error) {
    const msg = r.error.message || String(r.error);
    // bina Instagram (connect / likha handle) + naam ke naya apply nahi → campaign page par handle box
    if (/NEED_INSTAGRAM/.test(msg)) return { needIg: true };
    if (/not eligible/i.test(msg)) {
      const e2 = await checkEligibility(campaignId);
      if (e2 && e2.eligible === false) return { notEligible: e2 };
    }
    return { error: msg };
  }
  gaEvent("campaign_apply", { campaign_id: campaignId });
  return { ok: true };
}

/** Guest ne Apply dabaya → login ke baad wahi campaign khule (purana localStorage "geek_apply") */
// "id|time" — 30 min baad purana (warna hafton baad bhi koi aur campaign khul jaata tha)
export const rememberApply = (id) => ls.set(K.apply, `${String(id)}|${Date.now()}`);
/** Yaad rakha campaign lo (aur bhool jao) → id | null */
export function takeApply() {
  const raw = ls.get(K.apply);
  if (raw) ls.del(K.apply);
  const [id, t] = String(raw || "").split("|");
  return id && t && Date.now() - Number(t) < 30 * 60 * 1000 ? id : null;
}

/* =====================================================================
 * Campaign steps (har participation ke actions) → { data, error }
 * ===================================================================== */
/** Invite: accept / pass (api.respond_to_campaign) */
export const respondToInvite = (participation, accept, reason) =>
  gaOnOk(api("respond_to_campaign", { p_participation: participation, p_accept: accept, p_reason: accept ? null : reason }), accept ? "invite_accept" : "invite_decline", { participation_id: participation });
/** Agreement padho (api.get_my_contract) */
export const getContract = (participation) => api("get_my_contract", { p_participation: participation });
/** Agreement sign (api.sign_contract_v2) */
export const signContract = (participation, { name, termsAck }) =>
  gaOnOk(api("sign_contract_v2", { p_participation: participation, p_signature_name: name, p_asci_ack: true, p_terms_ack: termsAck }), "contract_signed", { participation_id: participation });
/** Naya / edit address is campaign ke liye (api.upsert_address, correlation ui-campaign) */
export const saveCampaignAddress = (payload) => api("upsert_address", { p_payload: payload, p_correlation: "ui-campaign" });
/** Campaign ka delivery address pakka (api.confirm_campaign_address) */
export const confirmAddress = (participation, addressId) =>
  gaOnOk(api("confirm_campaign_address", { p_participation: participation, p_address_id: addressId }), "address_confirmed", { participation_id: participation });
/** Is campaign ke products (stock ke saath) + maine kya chuna (api.my_products) */
export const getMyProducts = (participation) => api("my_products", { p_participation: participation });
/** Products chuno / badlo (api.pick_products) — stock khatam ho to error aata hai */
export const pickProducts = (participation, ids) => api("pick_products", { p_participation: participation, p_products: ids });
/* 💰 Fee ki baat-cheet (Paid / Barter + Paid, "creator quotes" campaign) */
/** poori baat-cheet: { mode, min, max, status: none|open|creator_agreed|final, amount, last_side, offers[] } */
export const getFeeThread = (participation) => api("fee_thread", { p_participation: participation });
/** apni fee maango / counter-offer */
export const feeMyOffer = (participation, amount, note) => api("fee_my_offer", { p_participation: participation, p_amount: amount, p_note: note || null });
/** team ka offer maan liya */
export const feeMyAccept = (participation) => api("fee_my_accept", { p_participation: participation });
/** Package mil gaya (api.creator_mark_received) */
export const markReceived = (participation) => gaOnOk(api("creator_mark_received", { p_participation: participation }), "product_received", { participation_id: participation });
/** Draft video bhejo (api.submit_campaign_video) */
export const submitVideo = (participation, url, note) =>
  gaOnOk(api("submit_campaign_video", { p_participation: participation, p_url: url, p_note: note || null }), "video_submitted", { participation_id: participation });
/** Post ka link (api.record_campaign_post) — payload { media_type, permalink, caption } */
export const recordPost = (participation, payload) =>
  gaOnOk(api("record_campaign_post", { p_participation: participation, p_payload: payload }), "post_link_added", { participation_id: participation, media_type: payload && payload.media_type });

/** Story ka screenshot (R2 par) → api.record_campaign_post({ media_type: "story", screenshot_url }) — story ka proof yahi hai */
export async function recordStoryShot(participation, campaignId, file, caption = "") {
  if (!file || !/^image\//.test(file.type || "image/")) return { data: null, error: { message: "Pick a screenshot (image) of your story" } };
  const uid = await myUserId();
  if (!uid) return { data: null, error: { message: "Please log in again" } };
  // the same screenshot can't be used twice in this campaign (by you or anyone else)
  let sha = null;
  try {
    sha = await shotSha(file);
    const dup = await shotDupMessage(DOOR, campaignId, sha, null, { participation_id: participation });
    if (dup) return { data: null, error: { message: /for this creator/.test(dup) ? "You've already uploaded this screenshot." : "This screenshot is already used in this campaign — upload a screenshot of your own story." } };
  } catch (e) {
    sha = null;
  }
  const ext = ((file.name || "").match(/\.[^.]+$/) || [".jpg"])[0].toLowerCase();
  let up;
  try {
    up = await uploadMedia(DOOR, "review-proofs", file, { scope: campaignId, fallback: { bucket: "review-proofs", path: `c/${uid}/${campaignId}/story-${Date.now()}${ext}` } });
  } catch (e) {
    return { data: null, error: { message: e.message || "Upload failed — try again" } };
  }
  if (!up || !up.url) return { data: null, error: { message: "The screenshot did not upload — try again" } };
  const r = await api("record_campaign_post", { p_participation: participation, p_payload: { media_type: "story", screenshot_url: up.url, caption } });
  if (!r.error && sha) await rememberShot(DOOR, campaignId, sha, null, { participation_id: participation }, (r.data && r.data.post_id) || null, up.url);
  return r;
}
/** Campaign ke baad feedback (api.submit_campaign_feedback) */
export const submitFeedback = (participation, payload) => api("submit_campaign_feedback", { p_participation: participation, p_payload: payload });

/** Google Drive video link brand khol sakta hai? (purane geekCheckVideoLink — video-link-check function).
 *  → { ok, checked, … } — check na ho paye to { ok: true, checked: false } */
export async function checkVideoLink(url) {
  if (!/^https?:\/\/(drive|docs)\.google\.com\//i.test(String(url || "").trim())) return { ok: true, checked: false };
  try {
    // raw invoke: function {ok:false, error} bhi bhejta hai — use error mat samjho
    const { data, error } = await sb().functions.invoke("video-link-check", { body: { url: String(url).trim() } });
    if (error || !data || typeof data.ok !== "boolean") return { ok: true, checked: false };
    return data;
  } catch {
    return { ok: true, checked: false };
  }
}

/* =====================================================================
 * Review deliverables (Google / District review) — screenshot proof
 * ===================================================================== */
/** { need: {google_review, district_review}, missing: [...], proofs: [...] } */
export const getMyReviewProofs = (campaignId) => api("my_review_proofs", { p_campaign: campaignId });

/** Google / District review ka link (api.submit_review_link) — link ya screenshot, dono mein se ek kaafi */
export const submitReviewLink = (campaignId, kind, link) => api("submit_review_link", { p_campaign: campaignId, p_kind: kind, p_link: link });

/**
 * Ek campaign mein creator ke saare kaam ek jagah (api.creator_campaign_tasks) — /creator/insights/<campaign>:
 * { campaign_id, campaign, brand, participation_id, stage, ig_connected, deliverables[], posts[{auto, shots}], review_need, reviews[] }
 * null = is account par ye campaign nahi
 */
export const getCampaignTasks = (campaignId) => api("creator_campaign_tasks", { p_campaign: campaignId });

/** Screenshot storage (review-proofs/c/<uid>/<campaign>/...) mein, phir record */
export async function uploadReviewProof(campaignId, kind, file) {
  const uid = await myUserId();
  if (!uid) return { data: null, error: { message: "Please log in again" } };
  if (!file || !/^image\//.test(file.type || "image/")) return { data: null, error: { message: "Pick an image (screenshot)" } };
  const ext = ((file.name || "").match(/\.[^.]+$/) || [".jpg"])[0].toLowerCase();
  const path = `c/${uid}/${campaignId}/${kind}-${Date.now()}${ext}`;
  let up;
  try {
    up = await uploadMedia(DOOR, "review-proofs", file, { scope: campaignId, fallback: { bucket: "review-proofs", path } });
  } catch (e) {
    return { data: null, error: { message: e.message } };
  }
  return api("submit_review_proof", { p_campaign: campaignId, p_kind: kind, p_path: up.path });
}

/* ---------- Backout / return product (api.my_backout, backout_request, backout_cancel, backout_mark_shipped) ---------- */
export const myBackout = (participation) => api("my_backout", { p_participation: participation });
export const requestBackout = (participation, code, note) => api("backout_request", { p_participation: participation, p_reason_code: code, p_note: note || null });
export const cancelBackout = (id) => api("backout_cancel", { p_id: id });
export const shipBackout = (id, courier, tracking, url) => api("backout_mark_shipped", { p_id: id, p_courier: courier, p_tracking: tracking, p_url: url || null });
/** participation backout se hata (reason "Backed out — …") — "Not selected" nahi, "Left" dikhana hai */
export const isBackedOut = (m) => /^Backed out/.test(String((m && m.reason) || ""));

/* =====================================================================
 * Physical visit — creator decides (campaign ticks: place / slot / proof)
 * ===================================================================== */
/** Place / date / slot choose karo — jaane se pehle kabhi bhi badal sakte hain */
export const myVisitBook = (participation, { place, on, slot }) =>
  api("my_visit_book", { p_participation: participation, p_place: place || null, p_on: on || null, p_slot: slot || null });

/** "I've visited" + proof (place link / location / photo — jo campaign maange) */
export const myVisitDone = (participation, { link, address, photo, place }) =>
  gaOnOk(api("my_visit_done", { p_participation: participation, p_link: link || null, p_address: address || null, p_photo: photo || null, p_place: place || null }), "visit_proof_added", { participation_id: participation });

/** Visit ki photo → review-proofs/c/<uid>/<campaign>/visit-… → URL */
export async function uploadVisitPhoto(campaignId, file) {
  const uid = await myUserId();
  if (!uid) throw new Error("Please log in again");
  if (!file || !/^image\//.test(file.type || "image/")) throw new Error("Pick a photo (image)");
  const ext = ((file.name || "").match(/\.[^.]+$/) || [".jpg"])[0].toLowerCase();
  const up = await uploadMedia(DOOR, "review-proofs", file, { scope: campaignId, fallback: { bucket: "review-proofs", path: `c/${uid}/${campaignId}/visit-${Date.now()}${ext}` } });
  if (!up || !up.url) throw new Error("The photo did not upload — try again");
  return up.url;
}
