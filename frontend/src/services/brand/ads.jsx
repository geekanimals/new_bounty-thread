"use client";

/**
 * Ads (Meta) — brand ka apna Facebook + Instagram ads, ek "Ads" menu se.
 * Server: edge function "brand-ads" (Meta Marketing API) + api.brand_ads_me / brand_ads_member_set / brand_ads_activity.
 * Draft (naya ad) localStorage mein — har step apna page, Back dabao to pichla step.
 */
import { useCallback, useEffect, useState } from "react";
import { uploadMedia } from "@/lib/media";
import { fn, api, DOOR } from "./core";
import { startFacebookLink } from "./account";

/** brand-ads call → { data, error, off, noAccess, noSetup, reconnect, notLinked } */
export async function adsCall(body) {
  const r = await fn("brand-ads", body);
  const d = r.data || {};
  const err = r.error || (d.error ? { message: d.error } : null);
  return { data: err ? null : d, error: err, off: !!d.off, noAccess: !!d.no_access, noSetup: !!d.no_setup, reconnect: !!d.reconnect, notLinked: !!d.not_linked };
}

/** My Ads status (switched on? my access, setup, team for owners) */
export function useAdsMe() {
  const [st, setSt] = useState({ data: null, loading: true, error: null });
  const load = useCallback(async () => {
    const r = await api("brand_ads_me");
    setSt({ data: r.error ? null : r.data, loading: false, error: r.error || null });
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  return { ...st, reload: load };
}

/** Generic brand-ads read hook */
export function useAds(body, { skip = false } = {}) {
  const key = JSON.stringify(body);
  const [st, setSt] = useState({ data: null, loading: !skip, error: null, flags: {} });
  const load = useCallback(
    async (silent = false) => {
      if (skip) return;
      if (!silent) setSt((s) => ({ ...s, loading: true }));
      const r = await adsCall(JSON.parse(key));
      setSt({ data: r.data, loading: false, error: r.error, flags: r });
    },
    [key, skip]
  );
  useEffect(() => {
    load();
  }, [load]);
  return { ...st, reload: load };
}

export const adsTeamSet = (member, on) => api("brand_ads_member_set", { p_member: member, p_on: on });
export const useAdsActivity = () => {
  const [st, setSt] = useState({ list: [], loading: true, error: null });
  useEffect(() => {
    api("brand_ads_activity", { p_limit: 200 }).then((r) => setSt({ list: (!r.error && r.data) || [], loading: false, error: r.error || null }));
  }, []);
  return st;
};

/** Connect Facebook for Ads → Meta login, wapas Ads setup par */
export const adsConnectFacebook = () => startFacebookLink("ads");

/** Image / video upload: file → R2 → Meta (image hash / video id) */
export async function adsUpload(file, kind) {
  let url;
  try {
    const up = await uploadMedia(DOOR, "campaign-files", file, { scope: "ads", compress: kind !== "video", fallback: { bucket: "campaign-files", path: `ads/${Date.now()}-${(file.name || "file").replace(/[^a-zA-Z0-9._-]/g, "")}` } });
    url = up.url;
  } catch (e) {
    return { data: null, error: { message: e.message || "Upload failed" } };
  }
  if (!url) return { data: null, error: { message: "Upload failed — try again" } };
  const r = await adsCall({ action: "upload", url, kind, name: file.name });
  return r.error ? r : { data: { ...r.data, preview: url }, error: null };
}
/** Link se video (jaise creator ka Google Drive video) → Meta. Drive link ko direct download link banao. */
export function driveDirect(link) {
  const m = String(link || "").match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([A-Za-z0-9_-]{10,})/);
  return m ? `https://drive.google.com/uc?export=download&id=${m[1]}` : link;
}

/* ---------- Draft: naya ad (har step ka data) ---------- */
const DK = "geek_ads_draft";
export const EMPTY_DRAFT = {
  ad_type: "normal", // normal · ugc (creator's video, brand's Page) · partnership (creator's handle — coming soon)
  ugc: null, // { name, handle, campaign } — the creator whose video a UGC ad uses
  name: "",
  objective: "OUTCOME_TRAFFIC",
  budget_type: "daily",
  budget: "500",
  start: "",
  end: "",
  bid_strategy: "LOWEST_COST_WITHOUT_CAP",
  bid_amount: "",
  advantage: false,
  aud: {
    locations: [{ key: "IN", name: "India", type: "country" }],
    exclude: [],
    age_min: 18,
    age_max: 65,
    gender: "all",
    languages: [],
    interests: [],
    behaviors: [],
    demographics: [],
    narrow: [],
    exclude_interests: [],
    audiences: [],
    exclude_audiences: [],
  },
  placements: { mode: "auto", publisher_platforms: ["facebook", "instagram"], facebook_positions: [], instagram_positions: [], device_platforms: [] },
  creative: { format: "image", primary_text: "", headline: "", description: "", link: "", display_link: "", cta: "LEARN_MORE", image_hash: "", image_preview: "", video_id: "", video_preview: "", thumbnail: "", cards: [] },
  status: "PAUSED",
};
export function readDraft() {
  try {
    const d = JSON.parse(window.localStorage.getItem(DK) || "null");
    return d ? { ...EMPTY_DRAFT, ...d, aud: { ...EMPTY_DRAFT.aud, ...(d.aud || {}) }, placements: { ...EMPTY_DRAFT.placements, ...(d.placements || {}) }, creative: { ...EMPTY_DRAFT.creative, ...(d.creative || {}) } } : { ...EMPTY_DRAFT };
  } catch {
    return { ...EMPTY_DRAFT };
  }
}
export function saveDraft(d) {
  try {
    window.localStorage.setItem(DK, JSON.stringify(d));
  } catch {
    /* ignore */
  }
}
export const clearDraft = () => saveDraft(EMPTY_DRAFT);
export function useDraft() {
  const [d, setD] = useState(null);
  useEffect(() => setD(readDraft()), []);
  const set = useCallback((patch) => {
    setD((cur) => {
      const next = typeof patch === "function" ? patch(cur) : { ...cur, ...patch };
      saveDraft(next);
      return next;
    });
  }, []);
  return [d, set];
}

/** Draft audience → Meta targeting spec */
export function targetingOf(a) {
  const geo = (list) => {
    const g = {};
    (list || []).forEach((l) => {
      if (l.type === "country") (g.countries = g.countries || []).push(l.key);
      else if (l.type === "region") (g.regions = g.regions || []).push({ key: l.key });
      else if (l.type === "city") (g.cities = g.cities || []).push({ key: l.key, ...(l.radius ? { radius: Number(l.radius), distance_unit: "kilometer" } : {}) });
      else if (l.type === "zip") (g.zips = g.zips || []).push({ key: l.key });
      else if (l.type === "geo_market") (g.geo_markets = g.geo_markets || []).push({ key: l.key });
    });
    return g;
  };
  const t = { geo_locations: { ...geo(a.locations), location_types: ["home", "recent"] }, age_min: Number(a.age_min) || 18, age_max: Number(a.age_max) || 65 };
  const ex = geo(a.exclude);
  if (Object.keys(ex).length) t.excluded_geo_locations = ex;
  if (a.gender === "men") t.genders = [1];
  if (a.gender === "women") t.genders = [2];
  if ((a.languages || []).length) t.locales = a.languages.map((l) => Number(l.key || l.id));
  const spec = {};
  if ((a.interests || []).length) spec.interests = a.interests.map((x) => ({ id: x.id, name: x.name }));
  if ((a.behaviors || []).length) spec.behaviors = a.behaviors.map((x) => ({ id: x.id, name: x.name }));
  (a.demographics || []).forEach((x) => (spec[x.type] = spec[x.type] || []).push({ id: x.id, name: x.name }));
  const flex = Object.keys(spec).length ? [spec] : [];
  if ((a.narrow || []).length) flex.push({ interests: a.narrow.map((x) => ({ id: x.id, name: x.name })) });
  if (flex.length) t.flexible_spec = flex;
  if ((a.exclude_interests || []).length) t.exclusions = { interests: a.exclude_interests.map((x) => ({ id: x.id, name: x.name })) };
  if ((a.audiences || []).length) t.custom_audiences = a.audiences.map((x) => ({ id: x.id }));
  if ((a.exclude_audiences || []).length) t.excluded_custom_audiences = a.exclude_audiences.map((x) => ({ id: x.id }));
  return t;
}

/** Ad types on Step 1. partnership stays "Coming soon" till brand-ads caps says partnership_ready. */
export const AD_TYPES = [
  { k: "normal", label: "Normal ad", text: "Your own image, video or carousel, run from your Page." },
  { k: "ugc", label: "UGC ad", text: "Use a creator's video from your campaigns as your ad, run from your Page." },
  { k: "partnership", label: "Partnership ad", text: "Runs with the creator's handle as “Paid partnership”, using their live post.", soon: true },
];
export const AD_TYPE_LABEL = Object.fromEntries(AD_TYPES.map((t) => [t.k, t.label]));

export const OBJECTIVES = [
  { k: "OUTCOME_TRAFFIC", label: "Traffic", text: "Send people to your website, shop or a page." },
  { k: "OUTCOME_AWARENESS", label: "Awareness", text: "Show your ad to as many people as possible." },
  { k: "OUTCOME_ENGAGEMENT", label: "Engagement", text: "More likes, comments, shares and video views." },
  { k: "OUTCOME_LEADS", label: "Leads", text: "Get sign-ups / enquiries on your website (needs your Pixel).", pixel: true },
  { k: "OUTCOME_SALES", label: "Sales", text: "Get purchases on your website (needs your Pixel).", pixel: true },
];
export const OBJ_LABEL = Object.fromEntries(OBJECTIVES.map((o) => [o.k, o.label]));
export const CTA_LIST = [
  ["LEARN_MORE", "Learn more"],
  ["SHOP_NOW", "Shop now"],
  ["BUY_NOW", "Buy now"],
  ["ORDER_NOW", "Order now"],
  ["SIGN_UP", "Sign up"],
  ["APPLY_NOW", "Apply now"],
  ["GET_OFFER", "Get offer"],
  ["BOOK_TRAVEL", "Book now"],
  ["CONTACT_US", "Contact us"],
  ["SUBSCRIBE", "Subscribe"],
  ["DOWNLOAD", "Download"],
  ["WATCH_MORE", "Watch more"],
  ["GET_QUOTE", "Get quote"],
];
export const FB_POSITIONS = [
  ["feed", "Facebook Feed"],
  ["story", "Facebook Stories"],
  ["facebook_reels", "Facebook Reels"],
  ["video_feeds", "Facebook video feeds"],
  ["marketplace", "Marketplace"],
  ["search", "Facebook search results"],
  ["right_hand_column", "Right column (desktop)"],
];
export const IG_POSITIONS = [
  ["stream", "Instagram Feed"],
  ["story", "Instagram Stories"],
  ["reels", "Instagram Reels"],
  ["explore", "Explore"],
  ["explore_home", "Explore home"],
  ["profile_feed", "Profile feed"],
];
export const ADS_ACTION_LABEL = {
  ads_turned_on: "Ads switched on by Geek",
  ads_turned_off: "Ads switched off by Geek",
  setup_saved: "Ads setup saved",
  disconnected: "Facebook disconnected",
  access_given: "Ads access given",
  access_removed: "Ads access removed",
  campaign_created: "Campaign created",
  paused: "Paused",
  turned_on: "Turned on",
  budget_changed: "Budget changed",
  renamed: "Renamed",
  duplicated: "Duplicated",
  deleted: "Deleted",
  audience_created: "Audience created",
  audience_deleted: "Audience deleted",
  video_uploaded: "Video uploaded",
};
export const adMoney = (v, cur = "INR") =>
  v == null || isNaN(v) ? "—" : new Intl.NumberFormat("en-IN", { style: "currency", currency: cur || "INR", maximumFractionDigits: Number(v) < 100 ? 2 : 0 }).format(Number(v));
export const adNum = (v) => (v == null || isNaN(v) ? "—" : new Intl.NumberFormat("en-IN", { notation: Number(v) >= 100000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(Number(v)));
export const adPct = (v) => (v == null || isNaN(v) ? "—" : `${Number(v).toFixed(2)}%`);
export const resultOf = (r, objective) => {
  const x = (r && r.results) || {};
  if (objective === "OUTCOME_SALES") return [x.purchases, "purchases"];
  if (objective === "OUTCOME_LEADS") return [x.leads, "leads"];
  if (objective === "OUTCOME_ENGAGEMENT") return [x.engagement, "engagements"];
  if (objective === "OUTCOME_AWARENESS") return [r && r.reach, "people reached"];
  return [x.link_clicks || (r && r.link_clicks), "link clicks"];
};
