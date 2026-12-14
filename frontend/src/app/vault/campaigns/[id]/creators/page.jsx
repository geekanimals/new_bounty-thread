"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminShell from "@/components/admin/AdminShell";
import WorkspaceHead from "@/components/admin/WorkspaceHead";
import { rpc, useRpc, errText, invoke } from "@/lib/supabase";
import { MonthlyBoard } from "@/components/shared/Monthly";
import ProductStock from "@/components/shared/ProductStock";
import { useCampaign, useToast } from "@/components/admin/campaign/live";
import { CreatorRow, CreatorHead, buildRows, runAction, useAsk, sendWhatsApp, rejectAsk, rejectionReasons, matchState, autoReject, askUnapprove, unapproveLabel, canUnapprove } from "@/components/admin/campaign/journey";
import Backouts from "@/components/admin/campaign/Backouts";
import DeliveryIssues from "@/components/admin/campaign/DeliveryIssues";
import { autoOverdue } from "@/components/admin/campaign/VideoOverdue";
import { downloadFile, loadScript, XLSX_SRC, sheetPhone, igLinks, igUrl } from "@/components/admin/campaign2/kit";
import { downloadSheetRows, tickedKey } from "@/components/admin/campaign2/UploadStart";
import WaPanel from "@/components/admin/campaign/WaPanel";

/* Journey boxes — tap karo to list filter hoti hai (count asli rows se) */
const BOXES = [
  { t: "all", l: "Total", s: "everyone · rejected not counted", f: (c) => !c.failed },
  { t: "reach", l: "Invited", s: "not registered", f: (c) => !c.failed && (!c.registered) },
  { t: "reach", l: "Registered", s: "on Geek OS", f: (c) => !c.failed && (c.registered) },
  { t: "reach", l: "No Instagram", s: "signed up, not linked", f: (c) => !c.failed && (c.registered && !c.ig) },
  { t: "reach", l: "Instagram", s: "media kit connected", f: (c) => !c.failed && (c.ig) },
  // Apply game: Applied = sirf jo sab bhar chuke + brief se match (ya match abhi load nahi hua).
  // Steps bhar rahe creators "On hold" mein, sab bhar ke bhi match nahi → "Not a match" (Applied mein nahi ginte)
  { t: "screen", l: "Ready to send", s: "complete + matches the brief", f: (c) => !c.failed && (c.applied && c.registered && !c.failed && c.x?.stage !== "sent_to_brand") && c.mk !== "missing" && c.mk !== "no" },
  { t: "screen", l: "On hold", s: "still filling profile", f: (c) => !c.failed && c.applied && c.x?.stage !== "sent_to_brand" && c.mk === "missing" },
  { t: "bad", l: "Not a match", s: "filled everything, doesn't fit", f: (c) => !c.failed && c.applied && c.x?.stage !== "sent_to_brand" && c.mk === "no" },
  { t: "screen", l: "Sent to brand", s: "waiting for the brand", f: (c) => !c.failed && (c.x?.stage === "sent_to_brand") },
  { t: "bad", l: "Rejected", s: "not a fit / brand passed", f: (c) => c.failed },
  { t: "screen", l: "Approved", s: "brand said yes", f: (c) => !c.failed && (c.approved) },
  { t: "ship", l: "Contract signed", f: (c) => !c.failed && ((c.sheet ?? c.step) >= 5) },
  { t: "ship", l: "Address confirmed", s: "brief sent", f: (c) => !c.failed && ((c.sheet ?? c.step) >= 6) },
  { t: "ship", l: "Courier sent", f: (c) => !c.failed && ((c.sheet ?? c.step) >= 7) },
  { t: "ship", l: "Courier delivered", f: (c) => !c.failed && ((c.sheet ?? c.step) >= 9) },
  { t: "content", l: "Video submitted", f: (c) => !c.failed && ((c.sheet ?? c.step) >= 11) },
  { t: "content", l: "No video yet", s: "got product", f: (c) => !c.failed && ((c.sheet ?? c.step) >= 9 && (c.sheet ?? c.step) < 11) },
  { t: "content", l: "Client approved", f: (c) => !c.failed && ((c.sheet ?? c.step) >= 11 && (c.kind === "i" ? ["client_approved", "posted"].includes(c.i?.status) : ["content_approved", "published", "completed"].includes(c.x?.stage))) },
  { t: "good", l: "Posted", s: "every post up", f: (c) => !c.failed && (c.posted) },
];
/* Box ke andar chhoti line: is step se kitne aage badhe / kitne yahin atke (is box − agla box).
 * [box, agla box, aage wale ke shabd, atke wale ke shabd, kiski baari] */
const FLOW = [
  ["Approved", "Contract signed", "signed", "stuck at contract", "creator"],
  ["Contract signed", "Address confirmed", "address done", "stuck at address", "creator"],
  ["Address confirmed", "Courier sent", "shipped", "not shipped yet", "us"],
  ["Courier sent", "Courier delivered", "delivered", "in transit", "courier"],
  ["Courier delivered", "Video submitted", "sent a video", "no video yet", "creator"],
  ["Visit booked", "Visited", "visited", "not visited yet", "creator"],
  ["Visited", "Video submitted", "sent a video", "no video yet", "creator"],
  ["Video submitted", "Client approved", "client approved", "waiting for client", "client"],
  ["Client approved", "Posted", "posted", "not posted yet", "creator"],
];
/* Creators list ke upar wali journey patti — har creator ABHI kis step par atka hai (ek hi jagah gina jaata hai).
 * [box label, patti par naam, kiski baari] — sabse aage wala step pehle check hota hai */
const STUCK = [
  ["Posted", "Posted", "done"],
  ["Client approved", "Client OK — not posted", "creator"],
  ["Video submitted", "Video — client review", "client"],
  ["Courier delivered", "Delivered — no video", "creator"],
  ["Visited", "Visited — no video", "creator"],
  ["Courier sent", "Shipped — in transit", "courier"],
  ["Visit booked", "Visit booked", "creator"],
  ["Address confirmed", "Address — not shipped", "us"],
  ["Contract signed", "Contract — no address", "creator"],
  ["Approved", "Approved — not signed", "creator"],
  ["Sent to brand", "Sent to brand", "client"],
  ["Ready to send", "Applied — send to brand", "us"],
  ["On hold", "Matching — filling profile", "creator"],
  ["Registered", "Joined — not applied", "creator"],
  ["Invited", "Invited — not joined", "creator"],
];
/* Simple patti: [naam, kaun se "atke" buckets isme aate hain] — type mein jo step nahi, wo chhup jaata hai */
/* creator ka asli message? (system entries / button tap / "ok" / form-link bot nahi) — backend wa_is_query jaisa */
const REAL_SKIP = new Set(["", "ok", "okay", "okk", "okie", "k", "done", "sure", "yes", "yess", "no", "thanks", "thank you", "thankyou", "ty", "not interested", "interested", "filled", "available", "noted", "fine", "haan", "ha", "ji", "hmm", "yes interested", "details"]);
const isRealMsg = (t) => {
  const s = String(t || "").trim();
  if (!s || /^\[[a-z_ ]+\]/i.test(s) || /^Reacted\b/.test(s) || /(forms\.gle|docs\.google\.com\/forms)/i.test(s)) return false;
  return !REAL_SKIP.has(s.replace(/[^a-zA-Z ]/g, "").trim().toLowerCase());
};
/* Snapto ki live chat → reply pending? creator ke asli message jo hamari team ke aakhri typed reply ke BAAD aaye */
function pendingFrom(list) {
  const msgs = Array.isArray(list) ? list : [];
  const lastTeam = msgs.filter((m) => m.dir === "out" && !m.bot && m.kind !== "template").reduce((a, m) => (String(m.at) > a ? String(m.at) : a), "");
  const waiting = msgs.filter((m) => m.dir === "in" && String(m.at) > lastTeam && isRealMsg(m.text));
  return waiting.length ? { n: waiting.length, text: waiting[waiting.length - 1].text, at: waiting[waiting.length - 1].at } : null;
}

/* Excel / CSV — har step par sirf kaam ke columns (box ya patti ka naam → group). Jo group nahi, wahan sab columns */
const DL_GROUP = {
  Invited: "invited", Registered: "invited", "No Instagram": "invited", Instagram: "invited",
  Applied: "screen", Matching: "screen", "Sent to brand": "screen", Rejected: "screen", "Ready to send": "screen", "On hold": "screen", "Not a match": "screen",
  Approved: "approved", "Contract signed": "approved",
  "Address confirmed": "address",
  Shipped: "shipped", "Courier sent": "shipped",
  Delivered: "delivered", "Courier delivered": "delivered", "No video yet": "delivered", "Video overdue": "delivered",
  "Video submitted": "video", "Client approved": "video",
  Posted: "posted",
  "Visit booked": "visit", Visited: "visit", "Missed visit": "visit",
  "Backout / return": "backout", Backout: "backout",
  "Delivery issue": "issue",
};
const DL_COLS = {
  invited: ["Name", "Instagram", "WhatsApp", "Email", "City", "Followers", "Joined Geek OS", "Invited on", "Next"],
  screen: ["Name", "Instagram", "WhatsApp", "Email", "City", "Followers", "Step", "Brief match", "What doesn't match / missing", "*criteria"],
  approved: ["Name", "Instagram", "WhatsApp", "Email", "City", "Product", "Contract signed on", "Next"],
  address: ["Name", "Instagram", "Product", "Parcel name", "Parcel phone", "Address line 1", "Address line 2", "Landmark", "Address city", "State", "PIN code", "Full address", "Delivery note", "Courier", "Tracking no.", "Tracking link"],
  shipped: ["Name", "Instagram", "WhatsApp", "Product", "Parcel name", "Parcel phone", "Full address", "PIN code", "Courier", "Tracking no.", "Tracking link", "Shipped on"],
  delivered: ["Name", "Instagram", "WhatsApp", "Product", "Courier", "Tracking no.", "Delivered on", "Video overdue", "Next"],
  video: ["Name", "Instagram", "WhatsApp", "Product", "Video link(s)", "Video sent on", "Next"],
  posted: ["Name", "Instagram", "WhatsApp", "Followers", "Post link(s)", "Posted on", "Video link(s)", "UPI / bank", "Rating (avg)"],
  visit: ["Name", "Instagram", "WhatsApp", "City", "Visit date", "Slot", "Visited on", "Video link(s)", "Next"],
  backout: ["Name", "Instagram", "WhatsApp", "Product", "Backout / return", "Backout", "Courier", "Tracking no.", "Step"],
  issue: ["Name", "Instagram", "WhatsApp", "Product", "Delivery issue", "Courier", "Tracking no.", "Tracking link", "Parcel phone", "Full address"],
};
const STEP_IC = { Invited: "✉️", Applied: "📝", Matching: "🔍", "Sent to brand": "📤", Approved: "✅", Rejected: "✖️", "Contract signed": "✍️", "Address confirmed": "📍", "Visit booked": "📅", Shipped: "🚚", Visited: "🏁", Delivered: "📦", "Video submitted": "🎬", "Client approved": "👍", Posted: "🌟" };
const SIMPLE = [
  ["Invited", ["Invited", "Registered"]],
  ["Applied", ["Ready to send"]],
  ["Matching", ["On hold"]],
  ["Sent to brand", ["Sent to brand"]],
  ["Approved", ["Approved"]],
  ["Rejected", ["Rejected", "Not a match"]],
  ["Contract signed", ["Contract signed"]],
  ["Address confirmed", ["Address confirmed"]],
  ["Visit booked", ["Visit booked"]],
  ["Shipped", ["Courier sent"]],
  ["Visited", ["Visited"]],
  ["Delivered", ["Courier delivered"]],
  ["Video submitted", ["Video submitted"]],
  ["Client approved", ["Client approved"]],
  ["Posted", ["Posted"]],
];
const WHO_TXT = { us: "our side", creator: "creator's turn", courier: "with the courier", client: "client's turn" };

/* Har campaign type ke apne boxes: Paid mein courier nahi · Physical visit mein Visit booked → Visited */
const SHIP_L = ["Address confirmed", "Courier sent", "Courier delivered"];
function boxesFor(kind, V) {
  if (kind !== "paid" && kind !== "visit") return BOXES;
  const vOf = (c) => (V && ((c.pid && V.p[c.pid]) || (c.iid && V.i[c.iid]))) || null;
  const out = [];
  BOXES.forEach((b) => {
    if (SHIP_L.includes(b.l)) {
      if (kind === "visit" && b.l === "Address confirmed") {
        out.push({ t: "ship", l: "Visit booked", s: "date + slot set", f: (c) => !c.failed && !!(vOf(c) && vOf(c).visit_on) });
        out.push({ t: "ship", l: "Visited", s: "came to the place", f: (c) => !c.failed && !!(vOf(c) && vOf(c).visited_at) });
        out.push({ t: "bad", l: "Missed visit", s: "needs a new date", f: (c) => !c.failed && !!(vOf(c) && vOf(c).missed_at) });
      }
      return;
    }
    if (b.l === "No video yet")
      out.push(kind === "visit" ? { ...b, s: "visited, no video", f: (c) => !c.failed && !!(vOf(c) && vOf(c).visited_at) && (c.sheet ?? c.step) < 11 } : { ...b, s: "brief sent" });
    else out.push(b);
  });
  return out;
}

/* Figma: Campaign workspace — Creators (journey + rows) — barter_tracker + campaign_people */
export default function WorkspaceCreators() {
  const { id } = useParams();
  const router = useRouter();
  const c = { id };
  const { c: camp } = useCampaign(id);
  const on = !!id && id !== "sample";
  const bt = useRpc("admin", "api.barter_tracker", { p_campaign: id }, { skip: !on, refreshMs: 300000 });
  const people = useRpc("admin", "api.campaign_people", { p_campaign: id }, { skip: !on, refreshMs: 300000 });
  const prog = useRpc("admin", "api.campaign_deliverable_progress", { p_campaign: id }, { skip: !on });
  // har creator ke WhatsApp / email / reminder ginti + aakhri message (purana ucStatsLoad)
  const mstats = useRpc("admin", "api.campaign_msg_stats", { p_campaign: id }, { skip: !on });
  // naye creator replies (Snapto webhook → wa_messages) — har minute taaza; chat kholte hi sab ke liye "read"
  const unread = useRpc("admin", "api.campaign_unread", { p_campaign: id }, { skip: !on, refreshMs: 60000 });
  const bmatch = useRpc("admin", "api.campaign_brief_match", { p_campaign: id }, { skip: !on, refreshMs: 300000 });
  // ⭐ har creator ki purani ratings ka average (sab campaigns) — list mein badge
  const rsum = useRpc("admin", "api.campaign_rating_summary", { p_campaign: id }, { skip: !on, refreshMs: 300000 });
  // 🚪 khula backout / product wapas aa raha — row par badge (Backouts box wahi data, cache se)
  const bos = useRpc("admin", "api.campaign_backouts", { p_campaign: id }, { skip: !on, refreshMs: 60000 });
  const boOf = useMemo(() => {
    const m = {};
    ((bos.data && bos.data.rows) || []).forEach((r) => {
      if (!["requested", "approved", "shipped"].includes(r.status) || (r.kind === "withdraw" && r.status === "approved")) return;
      if (r.participation_id) m["p-" + r.participation_id] = r;
      if (r.invite_id) m["i-" + r.invite_id] = r;
    });
    return m;
  }, [bos.data]);
  // ⚠ khule delivery issues (wrong product / courier lost …) — row badge + journey box
  const dis = useRpc("admin", "api.campaign_delivery_issues", { p_campaign: id }, { skip: !on || ["paid", "visit"].includes(camp?.campaign_type), refreshMs: 60000 });
  const diOf = useMemo(() => {
    const m = {};
    ((dis.data && dis.data.rows) || []).forEach((r) => {
      if (r.status === "resolved") return;
      if (r.participation_id) m["p-" + r.participation_id] = r;
      if (r.invite_id) m["i-" + r.invite_id] = r;
    });
    return m;
  }, [dis.data]);
  // ⏰ video overdue — team ne mark kiya (sheet / creator page) ya apne aap (delivery ke 3+ din / due date nikli)
  // 🐾 brief details + 📦 delivered date (Excel / CSV mein)
  const cex = useRpc("admin", "api.campaign_creator_extras", { p_campaign: id }, { skip: !on, refreshMs: 300000 });
  // ⬇ Excel / CSV ke liye parcel ka sab kuch: poora address + number, product, courier, tracking, contract, video, post
  const xrows = useRpc("admin", "api.campaign_export_rows", { p_campaign: id }, { skip: !on, refreshMs: 300000 });
  const vos = useRpc("admin", "api.campaign_video_overdue", { p_campaign: id }, { skip: !on, refreshMs: 60000 });
  const voOf = useMemo(() => {
    const m = {};
    (Array.isArray(vos.data) ? vos.data : []).forEach((r) => {
      if (r.participation_id) m["p-" + r.participation_id] = r;
      if (r.invite_id) m["i-" + r.invite_id] = r;
    });
    return m;
  }, [vos.data]);
  // sheet upload / profile / contact — email, city, followers jo tracker mein nahi aate
  const extras = useRpc("admin", "api.campaign_creator_extras", { p_campaign: id }, { skip: !on, refreshMs: 300000 });
  const kind = camp?.campaign_type || "barter";
  // Physical visit: har creator ki booking (date + slot) aur visited / missed
  const visits = useRpc("admin", "api.visit_list", { p_campaign: id }, { skip: !on || kind !== "visit" });
  const V = useMemo(() => {
    const m = { i: {}, p: {} };
    (Array.isArray(visits.data) ? visits.data : []).forEach((v) => {
      if (v.invite_id) m.i[v.invite_id] = v;
      if (v.participation_id) m.p[v.participation_id] = v;
    });
    return m;
  }, [visits.data]);
  // journey ke aakhir mein: 🚪 Backout / return (product received mark hone tak) + ⚠ Delivery issue (resolve hone tak)
  const BX = useMemo(() => {
    const base = [...boxesFor(kind, V)]; // copy — BOXES constant ko mutate nahi karna
    const nv = base.find((b) => b.l === "No video yet");
    const delOf = (c) => ((((cex.data || {}).rows || {})[c.kind === "p" ? "p:" + c.pid : "i:" + c.iid]) || {}).delivered_at || null;
    const late = (c) => !!nv && nv.f(c) && (!!voOf[c.id] || autoOverdue(c, delOf(c)));
    const i = base.indexOf(nv);
    if (nv) base.splice(i + 1, 0, { t: "bad", l: "Video overdue", s: "3+ days after delivery / due date passed / marked", f: late });
    return [
      ...base,
      { t: "bad", l: kind === "barter" || kind === "barter_paid" ? "Backout / return" : "Backout", s: kind === "barter" || kind === "barter_paid" ? "until the product is received back" : "asked to back out", f: (c) => !!boOf[c.id] },
      // delivery issue — sirf product wale campaign (paid mein product hi nahi)
      ...(kind === "barter" || kind === "barter_paid" ? [{ t: "bad", l: "Delivery issue", s: "damaged / wrong product, courier lost … until resolved", f: (c) => !!diOf[c.id] }] : []),
    ];
  }, [kind, V, boOf, diOf, voOf, cex.data]);
  const lateOf = (c) => {
    const b = BX.find((x) => x.l === "Video overdue");
    return b && b.f(c) ? voOf[c.id] || { auto: true } : null;
  };
  // Payment wale campaign (Paid / Barter + Paid / paid visit) — har creator ka UPI (ya bank) contact mein, copy ke saath
  const payCamp = kind === "paid" || kind === "barter_paid" || (kind === "visit" && ((camp?.contract_terms || {}).visit || {}).mode !== "experience");
  const pays = useRpc("admin", "api.campaign_payments", { p_campaign: id }, { skip: !on || !payCamp, refreshMs: 300000 });
  const staged = useRpc("admin", "api.payment_stage_list", { p_campaign: id }, { skip: !on || !payCamp, refreshMs: 300000 });
  const PAY = useMemo(() => {
    const m = { p: {}, h: {}, ph: {} };
    const pick = (upi, last4, ifsc) => (upi ? { upi } : last4 ? { bank: `A/c ••${last4}${ifsc ? " · " + ifsc : ""}` } : null);
    (Array.isArray(staged.data) ? staged.data : []).forEach((r) => {
      const v = pick(r.upi, r.account_last4, r.ifsc);
      if (!v) return;
      if (r.handle) m.h[String(r.handle).replace(/^@/, "").toLowerCase()] = v;
      const d = String(r.phone || "").replace(/\D/g, "").slice(-10);
      if (d.length === 10) m.ph[d] = v;
    });
    (Array.isArray(pays.data) ? pays.data : []).forEach((r) => {
      const p = r.payment || {};
      const v = p.method === "upi" ? pick(p.upi_id) : p.method === "bank" ? pick(null, p.account_last4, p.ifsc) : null;
      if (v && r.participation_id) m.p[r.participation_id] = v;
    });
    return m;
  }, [pays.data, staged.data]);
  const [box, setBox] = useState(0);
  // box ke andar ka chhota filter (All / aage badhe / atke) — box badalte hi apne aap "all"
  const [subSt, setSubSt] = useState({ box: 0, v: "all" });
  const sub = subSt.box === box ? subSt.v : "all";
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("Sort: furthest step");
  const [who, setWho] = useState("Everyone");
  const [size, setSize] = useState("Any size");
  const [posted, setPosted] = useState("Posted or not");
  const [fit, setFit] = useState("Brief match: all");
  // taarikh se filter: kis taarikh par (invite / join / step) + kab
  const [dBy, setDBy] = useState("Date: invited");
  const [dWhen, setDWhen] = useState("Any time");
  const [dFrom, setDFrom] = useState("");
  const [dTo, setDTo] = useState("");
  const [sel, setSel] = useState([]);
  const [busy, setBusy] = useState("");
  const [bulkN, setBulkN] = useState(null); // { done, total } — bulk approve/reject chal raha ho to
  // collapse / expand — har baar sab band aata hai (journey · filters); creators patli patti, tap = poori row
  const [fold, setFoldSt] = useState({ j: true, f: true, l: false, all: false, ver: 0 });
  const setFold = (k, v) => setFoldSt((o) => ({ ...o, [k]: v }));
  const setAllRows = (v) => setFoldSt((o) => ({ ...o, all: v, ver: o.ver + 1 }));
  useEffect(() => {
    rejectionReasons().catch(() => {}); // reject box turant khule
  }, []);
  const [toast, setToast] = useToast(3200);
  const [askEl, ask] = useAsk();

  // button tab tak "Saving…" jab tak list ka naya data (step) aa na jaaye; baaki numbers peeche se
  // pehle list (people + tracker) — baaki chhote numbers list aane ke baad, taaki ek saath 6 bhaari calls na jaayein
  const reload = () => {
    const main = Promise.all([bt.reload(true), people.reload(true)]);
    main.finally(() => {
      prog.reload(true);
      mstats.reload(true);
      extras.reload(true);
      unread.reload(true);
    });
    return main;
  };
  const all = useMemo(() => {
    const ex = extras.data || {};
    return buildRows({ tracker: bt.data, people: people.data, progress: prog.data || {}, kind: camp?.campaign_type || "barter" }).map((r) => {
      const e = r.pid && ex[r.pid];
      if (!e) return r;
      const fol = r.followersN || Number(e.followers) || 0;
      return {
        ...r,
        x: { ...r.x, email: r.x?.email || e.email, phone: r.x?.phone || e.phone },
        city: r.city && r.city !== "—" ? r.city : e.city || "—",
        followersN: fol,
        followers: r.followersN ? r.followers : e.followers != null ? Number(e.followers).toLocaleString("en-IN") + (e.followers_from === "sheet" ? " (sheet)" : "") : r.followers,
        handle: r.handle || (e.handle ? "@" + String(e.handle).replace(/^@/, "") : ""),
      };
    }).map((r) => {
      if (!payCamp) return r;
      const h = String(r.handle || "").replace(/^@/, "").toLowerCase();
      const d = String(r.phone || r.x?.phone || r.i?.phone || "").replace(/\D/g, "").slice(-10);
      return { ...r, payTo: (r.pid && PAY.p[r.pid]) || (h && PAY.h[h]) || (d.length === 10 && PAY.ph[d]) || null };
    }).map((r) => {
      // brief match (live) → mk: ok | missing (on hold) | no (not a match) — Ready to send / On hold / Not a match boxes
      const ms = r.pid && r.applied ? matchState((bmatch.data || {})[r.pid]) : null;
      if (ms) r = { ...r, mk: ms.k, missNames: ms.missNames, noNames: ms.noNames };
      // sheet se aaye (bulk): register ho gaye par profile adhoora → abhi campaign mein aaye hi nahi → On hold
      else if (r.kind === "i" && r.registered && r.applied && (r.i?.needs || []).length)
        r = { ...r, mk: "missing", missNames: [...new Set(r.i.needs.map((n) => (/instagram/i.test(n) ? "Instagram" : String(n).replace(/\s*\(.*\)$/, ""))))] };
      // row ki line seedhi: kiski baari + kya bacha / kya match nahi
      if (r.mk === "missing")
        return { ...r, turnWho: "creator", turn: `⏳ Creator’s turn · On hold — still to fill: ${(r.missNames || []).join(", ") || "profile"}`, ...(r.kind === "p" ? { act: null, action: "" } : {}) };
      if (r.mk === "no") return { ...r, turn: `⚡ Our turn · Filled everything but doesn’t fit: ${(r.noNames || []).join(", ")} — reject them`, act: null, action: "" };
      return r;
    });
  }, [bt.data, people.data, prog.data, camp, extras.data, payCamp, PAY, bmatch.data]);
  const U = useMemo(() => unread.data || {}, [unread.data]);
  // 💬 reply pending — Snapto ki asli chat se live check (sirf jinke pichhle 14 din mein asli message aaye)
  const inr = useRpc("admin", "api.campaign_inbound_recent", { p_campaign: id }, { skip: !on, refreshMs: 300000 });
  const [liveSt, setLive] = useState({ map: {}, done: 0, sig: "" });
  const liveSig = useMemo(() => Object.entries(inr.data || {}).map(([k, v]) => k + v.last).join("|"), [inr.data]);
  useEffect(() => {
    const d = inr.data || {};
    const keys = Object.keys(d);
    if (!keys.length) return undefined;
    let alive = true;
    const map = {};
    let done = 0;
    const queue = keys.slice();
    const work = async () => {
      while (alive && queue.length) {
        const k = queue.shift();
        const { data } = await invoke("admin", "snapto-chat", { phone: d[k].phone }).catch(() => ({ data: null }));
        const pd = data && Array.isArray(data.messages) ? pendingFrom(data.messages) : null;
        if (pd) map[k] = pd;
        done += 1;
        if (alive) setLive({ map: { ...map }, done, sig: liveSig });
      }
    };
    Promise.all([work(), work(), work(), work()]);
    return () => {
      alive = false;
    };
  }, [inr.data, liveSig]);
  // purana (pichhle data ka) result na dikhe
  const LIVE = useMemo(() => (liveSt.sig === liveSig ? liveSt.map : {}), [liveSt, liveSig]);
  const live = { map: LIVE, done: liveSt.sig === liveSig ? liveSt.done : 0, total: Object.keys(inr.data || {}).length };
  const counts = BX.map((b) => all.filter((c) => b.f(c, U)).length);
  // har creator ka "abhi kahan atka hai" (ek hi step) — patti isi se banti hai
  const [at, setAt] = useState("");
  const stuckOf = useMemo(() => {
    const byL = Object.fromEntries(BX.map((b) => [b.l, b]));
    const nm = byL["Not a match"];
    const chain = STUCK.filter(([l]) => byL[l]);
    return (c) => {
      if (c.failed) return "Rejected";
      if (nm && nm.f(c, U)) return "Not a match";
      const hit = chain.find(([l]) => byL[l].f(c, U));
      return hit ? hit[0] : "Invited";
    };
  }, [BX, U]);
  const stuckN = useMemo(() => {
    const m = {};
    all.forEach((c) => {
      const k = stuckOf(c);
      m[k] = (m[k] || 0) + 1;
    });
    return m;
  }, [all, stuckOf]);

  const rows = useMemo(() => {
    const fl = FLOW.find((x) => x[0] === (BX[box] || BX[0]).l && BX.some((y) => y.l === x[1]));
    const nxt = fl ? BX.find((y) => y.l === fl[1]) : null;
    let r = all
      .filter((c) => (at === "*" ? true : at === "msg" ? !!LIVE[(c.id[0] === "p" ? "p:" : "i:") + c.id.slice(2)] : at ? at.split("|").includes(stuckOf(c)) : (BX[box] || BX[0]).f(c, U)))
      .filter((c) => (at || !nxt || sub === "all" ? true : sub === "moved" ? nxt.f(c, U) : !nxt.f(c, U)))
      .filter((x) => `${x.name} ${x.handle} ${x.phone} ${x.city} ${x.x?.phone || x.i?.phone || ""}`.toLowerCase().includes(q.trim().toLowerCase()));
    if (who === "Creator’s turn") r = r.filter((x) => x.turnWho === "creator");
    if (who === "Our turn") r = r.filter((x) => x.turnWho === "you");
    if (who === "On Geek OS") r = r.filter((x) => x.registered);
    if (who === "Not yet on Geek") r = r.filter((x) => !x.registered);
    if (size === "Nano · under 10K" || size === "Under 10k") r = r.filter((x) => x.followersN < 10000);
    if (size === "Micro · 10K–50K" || size === "10k – 50k") r = r.filter((x) => x.followersN >= 10000 && x.followersN < 50000);
    if (size === "Mid · 50K–200K") r = r.filter((x) => x.followersN >= 50000 && x.followersN < 200000);
    if (size === "Macro · 200K+") r = r.filter((x) => x.followersN >= 200000);
    if (posted === "Posted") r = r.filter((x) => x.posted);
    if (posted === "Not posted") r = r.filter((x) => !x.posted);
    // screening: brief se match (api.campaign_brief_match — abhi ki eligibility se, live)
    if (fit !== "Brief match: all") {
      const k = { "✓ Matches the brief": "ok", "✗ Doesn’t match": "no", "⏳ On hold — still filling": "missing" }[fit];
      r = r.filter((x) => {
        const ms = x.mk ? { k: x.mk } : x.pid ? matchState((bmatch.data || {})[x.pid]) : null;
        return fit === "Not checked (not on Geek OS / past screening)" ? !ms : ms && ms.k === k;
      });
    }
    if (dWhen !== "Any time") {
      const key = { "Date: invited": "invited", "Date: joined": "joined", "Date: last step": "moved" }[dBy] || "invited";
      const day = 864e5;
      const today0 = new Date(new Date().toDateString()).getTime();
      const [lo, hi] =
        dWhen === "Today" ? [today0, today0 + day]
        : dWhen === "Yesterday" ? [today0 - day, today0]
        : dWhen === "Last 7 days" ? [today0 - 6 * day, today0 + day]
        : dWhen === "Last 30 days" ? [today0 - 29 * day, today0 + day]
        : [dFrom ? new Date(dFrom + "T00:00:00").getTime() : -Infinity, dTo ? new Date(dTo + "T00:00:00").getTime() + day : Infinity];
      r = r.filter((x) => {
        const v = x.dates && x.dates[key] ? new Date(x.dates[key]).getTime() : NaN;
        return !isNaN(v) && v >= lo && v < hi;
      });
    }
    r = [...r];
    const tOf = (x, k) => (x.dates && x.dates[k] ? new Date(x.dates[k]).getTime() : 0);
    if (sort === "Newest invited") r.sort((a, b) => tOf(b, "invited") - tOf(a, "invited"));
    if (sort === "Oldest invited") r.sort((a, b) => (tOf(a, "invited") || Infinity) - (tOf(b, "invited") || Infinity));
    if (sort === "Newest joined") r.sort((a, b) => tOf(b, "joined") - tOf(a, "joined"));
    if (sort === "Latest step change") r.sort((a, b) => tOf(b, "moved") - tOf(a, "moved"));
    const views = (x) => (x.x?.posts || []).reduce((t, p) => t + (+(p.stats?.views || p.stats?.plays || p.stats?.reach) || 0), 0);
    if (sort === "Sort: furthest step") r.sort((a, b) => b.step - a.step || b.sortStep - a.sortStep);
    if (sort === "Sort: earliest step") r.sort((a, b) => a.step - b.step || a.sortStep - b.sortStep);
    if (sort === "Sort: name" || sort === "Name A → Z") r.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "Sort: followers" || sort === "Followers: high → low") r.sort((a, b) => b.followersN - a.followersN);
    if (sort === "Followers: low → high") r.sort((a, b) => a.followersN - b.followersN);
    if (sort === "Most views") r.sort((a, b) => views(b) - views(a));
    return r;
  }, [all, box, sub, q, sort, who, size, posted, fit, bmatch.data, U, BX, dBy, dWhen, dFrom, dTo, at, stuckOf, LIVE]);

  // ek jagah filters: kya koi filter laga hai + sab saaf karo
  const sentIdx = BX.findIndex((b) => b.l === "Sent to brand");
  const fActive = !!q.trim() || box !== 0 || who !== "Everyone" || size !== "Any size" || posted !== "Posted or not" || fit !== "Brief match: all" || dWhen !== "Any time";
  const clearFilters = () => {
    setQ("");
    setBox(0);
    setWho("Everyone");
    setSize("Any size");
    setPosted("Posted or not");
    setFit("Brief match: all");
    setDWhen("Any time");
    setDFrom("");
    setDTo("");
  };
  // screening chips: kitne match / nahi / info missing (Applied wale)
  const fitN = useMemo(() => {
    const m = { ok: 0, no: 0, missing: 0 };
    all.forEach((x) => {
      // boxes jaisa hi (mk) — sheet wale adhoore profile bhi On hold mein ginte hain
      if (x.mk && x.applied && !x.failed && x.x?.stage !== "sent_to_brand") m[x.mk]++;
    });
    return m;
  }, [all]);

  // ⬇ list jaisi filter hai waisi hi — Excel / CSV
  const viewName = at === "*" ? "all" : at === "msg" ? "messages" : at ? (SIMPLE.find(([, ks]) => ks.join("|") === at) || [at])[0] : (BX[box] || BX[0]).l;
  const sheetRows = () => {
    const prod = kind === "barter" || kind === "barter_paid";
    const visit = kind === "visit";
    const EX = xrows.data || {};
    const dt = (v) => (v ? new Date(v).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "");
    const vOf = (x) => (x.pid && V.p[x.pid]) || (x.iid && V.i[x.iid]) || null;
    // har step se download mein sab kuch — parcel / tracking / content (jo is campaign type mein hota hai)
    const PC = [
      ...(prod
        ? [
            ["Product", (e) => e.product || ""],
            ["Parcel name", (e, x) => e.ship_name || x.name || ""],
            ["Parcel phone", (e, x) => sheetPhone(e.ship_phone || x.x?.phone || x.i?.phone || "")],
            ["Address line 1", (e) => e.line1 || ""],
            ["Address line 2", (e) => e.line2 || ""],
            ["Landmark", (e) => e.landmark || ""],
            ["Address city", (e) => e.city || ""],
            ["State", (e) => e.state || ""],
            ["PIN code", (e) => e.pin || ""],
            ["Full address", (e) => [e.line1, e.line2, e.landmark, e.city, e.state, e.pin].filter(Boolean).join(", ")],
            ["Delivery note", (e) => e.note || ""],
            ["Courier", (e) => e.courier || ""],
            ["Tracking no.", (e) => e.tracking || ""],
            ["Tracking link", (e) => e.tracking_url || ""],
            ["Shipment", (e) => ({ pending: "Waiting for courier", shipped: "Shipped", delivered: "Delivered", failed: "Delivery failed" })[e.ship_status] || e.ship_status || ""],
            ["Shipped on", (e) => dt(e.shipped_at)],
            ["Delivered on", (e, x) => dt(e.delivered_at || ((cex.data || {}).rows || {})[x.kind === "p" ? "p:" + x.pid : "i:" + x.iid]?.delivered_at)],
          ]
        : []),
      ...(visit
        ? [
            ["Visit date", (e, x) => dt(vOf(x)?.visit_on)],
            ["Slot", (e, x) => vOf(x)?.slot || ""],
            ["Visited on", (e, x) => dt(vOf(x)?.visited_at)],
          ]
        : []),
      ["Contract signed on", (e) => dt(e.signed_at)],
      ...(payCamp ? [["UPI / bank", (e, x) => (x.payTo ? x.payTo.upi || x.payTo.bank || "" : "")]] : []),
      ["Video link(s)", (e) => e.videos || ""],
      ["Video sent on", (e) => dt(e.video_at)],
      ["Post link(s)", (e) => e.posts || ""],
      ["Posted on", (e) => dt(e.posted_at)],
    ];
    PC.push(["Joined Geek OS", (e, x) => (x.registered ? "Yes" : "No")], ["Invited on", (e, x) => dt(x.dates && x.dates.invited)]);
    const head = ["Name", "Instagram", "WhatsApp", "Email", "City", "Followers", "Step", "Next", ...PC.map((c) => c[0]), "Brief match", "What doesn't match / missing", prod ? "Backout / return" : "Backout", ...(prod ? ["Delivery issue"] : []), "Video overdue", "Rating (avg)"];
    const xd = cex.data || {};
    const cr = xd.criteria || {};
    const xr = xd.rows || {};
    const xk = (x) => (x.kind === "p" ? "p:" + x.pid : "i:" + x.iid);
    const pv = (e, k) => ((e && e.pets) || []).map((p) => (p && p[k]) || "").join(", ");
    const XC = [
      ...(cr.gender ? [["Gender", (e) => (e && e.gender) || ""]] : []),
      ...(cr.age ? [["Age", (e) => (e && (e.age || e.dob)) || ""]] : []),
      ...(cr.marital ? [["Marital status", (e) => (e && e.marital) || ""]] : []),
      ...(cr.categories ? [["Categories", (e) => ((e && e.categories) || []).join(", ")]] : []),
      ...(cr.pet ? [["Pet name", (e) => pv(e, "name")], ["Pet type", (e) => pv(e, "type")], ["Pet breed", (e) => pv(e, "breed")], ["Pet age", (e) => pv(e, "age")]] : []),
    ];
    head.push(...XC.map((c) => c[0]));
    // 30 Nov 2026: bulk sheet ki saved row (extras.rows[k].sheet) — jo field profile mein khaali hai wo sheet se,
    // (sirf yahi columns — brand ko jaati hai, sheet ke extra columns NAHI)
    const SV = { name: /^(full\s*)?name|creator\s*name|influencer/i, handle: /insta|ig\b|handle|username|profile\s*link/i, phone: /phone|mobile|whats\s*app|contact\s*no|number/i, email: /e-?mail/i, city: /city|location/i, followers: /follower/i, gender: /gender|sex/i, age: /^age|dob|birth/i, marital: /marital|married/i, categories: /categor|niche|genre/i, pet: /pet|dog|cat|breed/i };
    const sOf = (x) => (xr[xk(x)] || {}).sheet || null;
    const sv = (s, k) => {
      if (!s) return "";
      const key = Object.keys(s).find((h) => SV[k].test(h));
      return key ? s[key] : "";
    };
    const or = (a, b) => (a === null || a === undefined || String(a).trim() === "" || a === "—" ? b || "" : a);
    const boTxt = (b) => (!b ? "" : `${b.status === "requested" ? "Backout asked" : b.status === "shipped" ? "Return on the way" : "Return pending"} · ${b.reason_note || b.reason_label || ""}`);
    const full = [
      head,
      ...rows.map((x) => {
        const m = x.pid ? (bmatch.data || {})[x.pid] : null;
        const ms = matchState(m);
        const di = diOf[x.id];
        const rt = (rsum.data || {})[x.id];
        const sh = sOf(x);
        const xe = xr[xk(x)] || {};
        const XF = { Gender: "gender", Age: "age", "Marital status": "marital", Categories: "categories" };
        const ex = EX[xk(x)] || {};
        return [or(x.name, sv(sh, "name")), or(x.handle, sv(sh, "handle")), sheetPhone(or(x.x?.phone || x.i?.phone, sv(sh, "phone"))), or(x.x?.email || x.x?.creator?.email || x.i?.email, sv(sh, "email")), or(x.city === "—" ? "" : x.city, sv(sh, "city")), or(x.followersN, sv(sh, "followers")), `${x.no ? `${x.no}/13 · ` : ""}${x.stepNote || ""}`, x.next || "", ...PC.map(([, fn]) => fn(ex, x)), ms ? ms.label.replace(/^\S+\s/, "") : "Not checked", ms && ms.k !== "ok" ? autoReject(m).text.replace(/^This campaign needs /, "") : "", boTxt(boOf[x.id]), ...(prod ? [di ? `${di.label}${di.note ? " — " + di.note : ""}` : ""] : []), (() => {
          const lo = lateOf(x);
          return lo ? (lo.auto ? "Yes (3+ days / due date passed)" : `Yes — marked${lo.note ? ": " + lo.note : ""}`) : "";
        })(), rt && rt.count ? `${rt.avg} (${rt.count})` : "", ...XC.map(([h, fn]) => or(String(fn(xe) ?? ""), XF[h] ? sv(sh, XF[h]) : ""))];
      }),
    ];
    // sirf is step ke kaam ke columns (jo is campaign type mein hain); "All" / baaki view = sab columns
    // address / note mein "Enter" ho to ek hi line (Excel / courier sheet mein row na toote)
    const one = (v) => (typeof v === "string" ? v.replace(/\s*[\r\n]+\s*/g, ", ").trim() : v);
    const want = DL_COLS[DL_GROUP[viewName]];
    if (!want) return full.map((r) => r.map(one));
    const idx = want.flatMap((h) => (h === "*criteria" ? XC.map((c) => head.indexOf(c[0])) : [head.indexOf(h)])).filter((k, n, a) => k >= 0 && a.indexOf(k) === n);
    return full.map((r) => idx.map((k) => one(r[k])));
  };
  const fname = (ext) => `${(camp?.name || "campaign").replace(/[^\w]+/g, "-")}-${viewName.toLowerCase().replace(/\s+/g, "-")}${fit !== "Brief match: all" ? "-" + fit.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() : ""}.${ext}`;
  // CSV: Instagram = HYPERLINK formula (Excel / Google Sheets mein click se profile khule); handle sirf a-z 0-9 . _
  const dlCsv = () => {
    if (!rows.length) return setToast("Nothing in this view");
    const aoa = sheetRows();
    const c = aoa[0].indexOf("Instagram");
    const out = aoa.map((r, i) => (i && c >= 0 && igUrl(r[c]) ? r.map((v, j) => (j === c ? `=HYPERLINK("${igUrl(v)}","@${igUrl(v).split("/")[3]}")` : v)) : r));
    downloadFile(fname("csv"), out);
    setToast(`⬇ ${rows.length} creators — CSV`);
  };
  const dlXlsx = async () => {
    if (!rows.length) return setToast("Nothing in this view");
    setBusy("xlsx");
    try {
      await loadScript(XLSX_SRC);
      const X = window.XLSX;
      const aoa = sheetRows();
      const ws = igLinks(X.utils.aoa_to_sheet(aoa), aoa);
      ws["!cols"] = aoa[0].map((h) => ({ wch: /address|link|match|missing/i.test(h) ? 40 : /name|product|step|next/i.test(h) ? 24 : 16 }));
      const wb = X.utils.book_new();
      X.utils.book_append_sheet(wb, ws, "Creators");
      X.writeFile(wb, fname("xlsx"));
      setToast(`⬇ ${rows.length} creators — Excel`);
    } catch (e) {
      setToast(e.message);
    }
    setBusy("");
  };

  // 📤 Send to brand — super admin jinhe chune wahi brand ko dikhte hain (applied → meets brief → brand's list)
  const sendable = sel.map((rid) => all.find((x) => x.id === rid)).filter((x) => x && x.kind === "p" && ["applied", "eligible"].includes(x.x?.stage));
  const sendToBrand = async () => {
    if (!sendable.length) return setToast("Tick creators who are on Applied first.");
    const notFit = sendable.filter((x) => ((matchState((bmatch.data || {})[x.pid]) || {}).no || 0) > 0).length;
    const v = await ask({
      title: `Send ${sendable.length} creator${sendable.length > 1 ? "s" : ""} to the brand?`,
      text: `They move to the brand's list — the brand sees only the creators you send (plus how many applied in total) and can approve only these.${notFit ? ` ⚠️ ${notFit} of them don't match the brief.` : ""}`,
      ok: `📤 Send ${sendable.length} to the brand`,
      fields: [],
    });
    if (!v) return;
    setBusy("brand");
    const { ok, bad } = await runBulk(sendable, async (x) => {
      if (x.x.stage === "applied") {
        const a = await rpc("admin", "api.screen_participation", { p_participation: x.pid, p_eligible: true, p_reason: null });
        if (a.error) return a.error;
      }
      return (await rpc("admin", "api.advance_participation", { p_participation: x.pid, p_to: "sent_to_brand", p_reason: "added to the brand's list" })).error;
    });
    setBusy("");
    setToast(`📤 ${ok} sent to the brand${bad.length ? ` · ${bad.length} not sent — ${bad[0]}` : ""}`);
    setSel([]);
    reload();
    bmatch.reload(true);
  };

  const allIds = rows.map((r) => r.id);
  const allOn = allIds.length > 0 && allIds.every((x) => sel.includes(x));
  const toggle = (cid) => setSel((s) => (s.includes(cid) ? s.filter((x) => x !== cid) : [...s, cid]));
  const keyOf = (rid) => (rid[0] === "p" ? "p:" : "i:") + rid.slice(2);
  const ctx = { campaignId: id, ask, say: setToast, reload, router };

  // tick kiye creators Bulk sheet ke "Only the ticked" ke liye bhi yaad rahein
  useEffect(() => {
    try {
      sessionStorage.setItem(tickedKey(id), JSON.stringify(sel));
    } catch {}
  }, [sel, id]);

  // ⚡ jinka kaam hamari taraf baaki hai (purana "N need you — do it now")
  const needN = all.filter((x) => x.turnWho === "you" && !x.failed).length;
  // kaunse filter is box par matlab ke hain — baaki chhupa do
  const curT = (BX[box] || BX[0]).t;
  const screenBox = ["all", "reach", "screen"].includes(curT) && !["Approved"].includes((BX[box] || BX[0]).l);
  const preScreen = ["all", "reach"].includes(curT) || ["Ready to send", "On hold", "Not a match"].includes((BX[box] || BX[0]).l);

  // got the product, never posted, and the campaign is over or their video is overdue (purana ccNoPost)
  const today = new Date().toISOString().slice(0, 10);
  const ended = (camp?.end_date && camp.end_date < today) || ["completed", "ended", "closed"].includes(String(camp?.status || "").toLowerCase());
  const noPost = all.filter(
    (r) =>
      r.kind === "p" &&
      !r.x.blacklisted &&
      !(r.x.posts || []).length &&
      (["content_created", "changes_requested", "content_submitted", "content_approved"].includes(r.x.stage) || (r.x.stage === "product_sent" && r.x.shipment?.status === "delivered")) &&
      (ended || (r.x.due_on && r.x.due_on < today))
  );
  const blockNoPost = async () => {
    const names = noPost.map((r) => r.handle || r.name).join(", ");
    const v = await ask({
      title: `⛔ Blocklist ${noPost.length} creator${noPost.length > 1 ? "s" : ""} who didn't post?`,
      text: `${names}. They got the product but never posted. They stay blocked until you lift it, and per the contract must re-ship the product.`,
      ok: "⛔ Blocklist them",
      danger: true,
      fields: [{ k: "reason", label: "Reason", value: "Received the product, did not post — campaign over", required: true }],
    });
    if (!v) return;
    setBusy("block");
    let ok = 0;
    const bad = [];
    for (const r of noPost) {
      const { error } = await rpc("admin", "api.blacklist_creator", { p_participation: r.pid, p_reason: v.reason.trim() });
      if (error) bad.push(`${r.handle || r.name}: ${errText(error)}`);
      else ok++;
    }
    setBusy("");
    setToast(`⛔ ${ok} creator(s) blocklisted${bad.length ? ` · ${bad.length} failed — ${bad[0]}` : ""}`);
    reload();
  };
  const dlSelected = async () => {
    setBusy("dl");
    try {
      const n = await downloadSheetRows(id, sel, camp?.campaign_type || "barter");
      setToast(n ? `⬇ ${n} creator${n !== 1 ? "s" : ""} downloaded — same columns as the bulk upload, edit and upload it again` : "None of the selected creators could be exported.");
    } catch (e) {
      setToast(errText(e));
    }
    setBusy("");
  };

  // ✗ Reject — Applied / eligible: "not a fit" (reason creator ko jaata hai) · brand ki list par: "brand passed"
  const reject = async (x) => {
    setBusy(x.id);
    await runAction(x.x.stage === "sent_to_brand" ? "bpbrandno" : "bpreject", x, { ...ctx, match: (bmatch.data || {})[x.pid], campaignName: camp?.name });
    setBusy("");
  };
  const unapprove = async (x) => {
    setBusy(x.id);
    try {
      await runAction("bpunapprove", x, ctx);
    } catch (e) {
      setToast(e?.message || String(e));
    } finally {
      setBusy("");
    }
  };
  const act = async (x, key) => {
    if (!x.act && !key) return;
    setBusy(x.id);
    try {
      await runAction(key || x.act.key, x, { ...ctx, match: (bmatch.data || {})[x.pid], campaignName: camp?.name });
    } catch (e) {
      setToast(e?.message || String(e));
    } finally {
      setBusy("");
    }
  };

  /* 💬 WhatsApp to selected — har creator ko uske ABHI ke step ka naya Utility message (Snapto drip, api.snapto_send_current_step).
     Purane geek_* templates yahan se nahi jaate. Apna likha message (24 ghante wali window) waisa hi. */
  // 💬 WhatsApp to selected — purane ccWaPanel jaisa panel (step preview + 24h window), WaPanel.jsx
  const [waOpen, setWaOpen] = useState(false);
  const waSelected = () => setWaOpen((o) => !o);

  const declinable = sel.map((rid) => all.find((x) => x.id === rid)).filter((x) => x && x.kind === "p" && ["applied", "eligible"].includes(x.x.stage));
  const declineSel = async () => {
    if (!declinable.length) return setToast("Tick creators who are on Applied first.");
    const v = await rejectAsk(ask, { title: `Reject ${declinable.length} creator${declinable.length > 1 ? "s" : ""} — why don't they fit the brief?`, count: declinable.length, campaign: camp?.name });
    if (!v) return;
    setBusy("decl");
    const { ok, bad } = await runBulk(declinable, async (x) => (await rpc("admin", "api.screen_participation", { p_participation: x.pid, p_eligible: false, p_reason: v.note || v.code })).error);
    setBusy("");
    setToast(`✓ ${ok} declined — the message went to each of them${bad.length ? ` · ${bad.length} couldn't be declined (${bad[0]})` : ""}`);
    setSel([]);
    reload();
  };

  /* bulk: 3-3 creators ek saath (server par load kam, phir bhi tez) + "12 / 40" progress */
  const runBulk = async (list, one) => {
    let ok = 0;
    const bad = [];
    let done = 0;
    setBulkN({ done: 0, total: list.length });
    const queue = [...list];
    const worker = async () => {
      while (queue.length) {
        const x = queue.shift();
        const err = await one(x);
        if (err) bad.push(`${x.handle || x.name}: ${errText(err)}`);
        else ok++;
        done++;
        setBulkN({ done, total: list.length });
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    setBulkN(null);
    return { ok, bad };
  };

  /* Sent to brand → brand ne haan / naa bola (brand ki taraf se, brand ko record dikhta hai) */
  const brandable = sel.map((rid) => all.find((x) => x.id === rid)).filter((x) => x && x.kind === "p" && x.x?.stage === "sent_to_brand");
  const brandYesSel = async () => {
    if (!brandable.length) return setToast("Tick creators who are on Sent to brand first.");
    const v = await ask({
      title: `Approve ${brandable.length} creator${brandable.length > 1 ? "s" : ""} on the brand's behalf?`,
      text: "Use this only when the brand told you yes (WhatsApp, call, email). The brand will see “Approved by Geek on your behalf”, and each creator gets their next step.",
      ok: `✅ Approve ${brandable.length} for the brand`,
      fields: [{ k: "note", label: "How did the brand say yes? (optional)" }],
    });
    if (!v) return;
    const note = String(v.note || "").trim();
    setBusy("byes");
    const { ok, bad } = await runBulk(brandable, async (x) => (await rpc("admin", "api.brand_decide_participation", { p_participation: x.pid, p_confirm: true, p_reason: `Approved by Geek on the brand's behalf${note ? " · " + note : ""}` })).error);
    setBusy("");
    setToast(`✅ ${ok} approved for the brand${bad.length ? ` · ${bad.length} not done — ${bad[0]}` : ""}`);
    setSel([]);
    reload();
  };
  const brandNoSel = async () => {
    if (!brandable.length) return setToast("Tick creators who are on Sent to brand first.");
    const v = await rejectAsk(ask, { title: `The brand passed on ${brandable.length} creator${brandable.length > 1 ? "s" : ""} — tell them why`, count: brandable.length, campaign: camp?.name });
    if (!v) return;
    setBusy("bno");
    const { ok, bad } = await runBulk(brandable, async (x) => (await rpc("admin", "api.brand_decide_participation", { p_participation: x.pid, p_confirm: false, p_reason: v.note })).error);
    setBusy("");
    setToast(`✖ ${ok} rejected for the brand — the message went to each of them${bad.length ? ` · ${bad.length} not done — ${bad[0]}` : ""}`);
    setSel([]);
    reload();
  };

  /* ↩ Un-approve — Approved (brand_confirmed / accepted) wale, galti se approve hue. Admin chunta hai kahan wapas jaayein; koi message nahi. */
  const unapprovable = sel.map((rid) => all.find((x) => x.id === rid)).filter((x) => x && x.kind === "p" && ["brand_confirmed", "accepted"].includes(x.x?.stage));
  const unapproveSel = async () => {
    if (!unapprovable.length) return setToast("Tick approved creators first.");
    const v = await askUnapprove(ask, unapprovable.length, unapprovable[0].handle || unapprovable[0].name);
    if (!v) return;
    const reason = String(v.reason || "").trim() || null;
    setBusy("unap");
    const { ok, bad } = await runBulk(unapprovable, async (x) => (await rpc("admin", "api.admin_unapprove_participation", { p_participation: x.pid, p_to: v.to, p_reason: reason })).error);
    setBusy("");
    setToast(`↩ ${ok} un-approved — back on ${unapproveLabel(v.to)}${bad.length ? ` · ${bad.length} not done — ${bad[0]}` : ""}`);
    setSel([]);
    reload();
  };

  /* ⚠ Blacklist warning — Video overdue box mein tick kiye creators: 5 messages, 3 din (din 1 + 2: subah 10 + shaam 6, din 3: subah 10).
     Sirf button dabane par shuru hota hai; video aa jaye / backout / STOP / delivery issue par ruk jaata hai (api.video_blacklist_warning). */
  const warnable = sel.map((rid) => all.find((x) => x.id === rid)).filter((x) => x && x.kind === "p" && !!lateOf(x));
  const blacklistWarnSel = async () => {
    if (!warnable.length) return setToast("Tick creators in “Video overdue” first.");
    const v = await ask({
      title: `Send the blacklist warning to ${warnable.length} creator${warnable.length > 1 ? "s" : ""}?`,
      text: "5 WhatsApp messages over 3 days — day 1 and day 2 at 10 AM and 6 PM, day 3 at 10 AM (pressed after 3 PM, it starts tomorrow). Each says the account may be blacklisted if the video isn’t submitted, with “Submit video” and “Back out” buttons. It stops by itself when the video comes in, they back out, reply STOP or a delivery issue is open. Their other video reminders stop, so they don’t get double messages.",
      ok: `⚠ Send warning to ${warnable.length}`,
    });
    if (!v) return;
    setBusy("blw");
    const { data, error } = await rpc("admin", "api.video_blacklist_warning", { p_participations: warnable.map((x) => x.pid) });
    setBusy("");
    if (error) return setToast(errText(error));
    const sk = (data && data.skipped) || [];
    const why = sk.length ? ` · ${sk.length} skipped (${sk[0].why}${sk.length > 1 ? " …" : ""})` : "";
    setToast(data && data.started ? `⚠ Warning started for ${data.started} — first message ${data.first_at}, last ${data.last_at}${why}` : `No warning started${why}`);
    setSel([]);
    reload();
  };

  /* ↻ Resend invite to not-registered (bulk_resend_invite har invite par) */
  const notReg = all.filter((x) => x.kind === "i" && !x.registered);
  const resendAll = async () => {
    if (!notReg.length) return setToast("Everyone has registered — nobody to re-invite.");
    if (!window.confirm(`Resend the invite to ${notReg.length} creator${notReg.length > 1 ? "s" : ""} who haven’t registered yet?`)) return;
    setBusy("re");
    let ok = 0;
    let last = null;
    for (const x of notReg) {
      const { error } = await rpc("admin", "api.bulk_resend_invite", { p_invite: x.iid });
      if (error) last = error;
      else ok++;
    }
    setBusy("");
    setToast(last ? `${ok} re-sent · ${errText(last)}` : `↻ Invite re-sent to ${ok} not-registered creator${ok > 1 ? "s" : ""}`);
    reload();
  };

  const loading = bt.loading || people.loading;
  const err = bt.error || people.error;
  // load fail hua aur dikhane ko kuch nahi → 0 nahi, "–" (galat lagta hai ki creators gayab ho gaye)
  const n = (i) => (loading ? "…" : err && !all.length ? "–" : counts[i]);

  return (
    <AdminShell>
      <WorkspaceHead id={id} campaign={camp} />

      {/* 📅 Monthly programme — har creator ka chal raha mahina, drafts review, mahina close */}
      {camp?.campaign_type === "monthly" && <MonthlyBoard campaignId={id} door="admin" />}
      {["barter", "barter_paid"].includes(camp?.campaign_type || "barter") && <ProductStock campaignId={id} door="admin" />}

      <section className="ga-card wcr-card">
        <div className="wcr-head wcr-head--fold" onClick={() => setFold("j", !fold.j)} role="button" aria-expanded={!fold.j}>
          <div>
            <h2 className="ga-h2">Creator journey</h2>
            <p className="wcr-sub">Every creator by the step they are on — tap a box to filter.</p>
            {/* ek list load nahi hui (DB slow) to ginti adhoori hoti hai — chupchaap galat number mat dikhao */}
            {err && all.length > 0 && (
              <p className="wcr-warn">
                ⚠ Part of the list did not load (the database was slow), so these counts may be short.{" "}
                <button type="button" className="wcr-txt" onClick={reload}>
                  Retry
                </button>
              </p>
            )}
          </div>
          <div className="wcr-head__act" onClick={(e) => e.stopPropagation()}>
            <Link href={`/vault/campaigns/${c.id}/upload`} className="wcr-link">
              📄 Bulk sheet
            </Link>
            <Link href={`/vault/campaigns/${c.id}/find`} className="ga-btn ga-btn--primary wcr-find">
              🎯 Find matching creators
            </Link>
            <button type="button" className="wcr-fold" onClick={() => setFold("j", !fold.j)} aria-expanded={!fold.j}>
              {fold.j ? "▾ Expand" : "▴ Collapse"}
            </button>
          </div>
        </div>
        {!fold.j && (
        <div className="wcr-boxes">
          {BX.map((b, i) => (
            <button key={b.l} type="button" className={`wcr-box wcr-box--${b.t || "all"} ${box === i && !at ? "is-on" : ""} ${counts[i] ? "" : "is-zero"}`} onClick={() => (setBox(i), setAt(""), setFit("Brief match: all"))} aria-pressed={box === i && !at} title={b.s ? `${b.l} — ${b.s}` : b.l}>
              <span className="wcr-box__l">
                <i aria-hidden="true" />
                {b.l}
              </span>
              <strong>{n(i)}</strong>
              {(() => {
                const f = FLOW.find((x) => x[0] === b.l && BX.some((y) => y.l === x[1]));
                if (!f || loading || !counts[i]) return null;
                const moved = Math.min(counts[i], counts[BX.findIndex((y) => y.l === f[1])] || 0);
                const stuck = counts[i] - moved;
                const pct = Math.round((100 * moved) / counts[i]);
                return (
                  <span className={`wcr-flow wcr-flow--${stuck ? f[4] : "ok"}`} title={stuck ? `${moved} ${f[2]} · ${stuck} ${f[3]} (${WHO_TXT[f[4]]})` : "Everyone moved ahead"}>
                    <span className="wcr-flow__bar" aria-hidden="true">
                      <i style={{ width: `${pct}%` }} />
                    </span>
                    <span className="wcr-flow__meta">
                      <em>
                        {pct}% {f[2]}
                      </em>
                      {stuck ? <b>{stuck} {f[3]}</b> : <b className="is-ok">all moved ✓</b>}
                    </span>
                  </span>
                );
              })()}
            </button>
          ))}
        </div>
        )}
      </section>

      <Backouts campaignId={id} foldable onChanged={() => (bos.reload(true), reload())} />
      <DeliveryIssues campaignId={id} foldable onChanged={() => dis.reload(true)} />

      {kind === "visit" && (
        <p className="wcr-visitlink">
          📍 Dates, slots and Visited / Missed are on <Link href={`/vault/campaigns/${id}/fulfilment`}>Fulfilment › Visits</Link>
        </p>
      )}

      <section className="ga-card wcr-card wcr-list">
        <h2 className="ga-h2">
          Creators · {at === "*" ? `${all.length} · All (with rejected)` : at === "msg" ? `${rows.length} · sent a message — reply` : at ? `${at.split("|").reduce((a, k) => a + (stuckN[k] || 0), 0)} · ${(SIMPLE.find(([, ks]) => ks.join("|") === at) || [at])[0]}` : box === 0 ? n(0) : `${n(box)} ${(BX[box] || BX[0]).l.toLowerCase()}`}
          {sub !== "all" && (() => {
            const fl = FLOW.find((x) => x[0] === (BX[box] || BX[0]).l);
            return fl ? <span className="wcr-hsub"> → {rows.length} {sub === "moved" ? fl[2] : fl[3]}</span> : null;
          })()}
        </h2>
        <p className="wcr-sub">Tap a creator to open every step, chat and action.</p>
        {/* ✨ simple journey — har step par abhi kitne creators atke hain; tap = sirf wahi */}
        <div className="wjr" aria-label="Creators at each step">
          <p className="wjr-h">
            <b>Creator journey</b>
            <span>how many creators are at each step right now · tap one to see them · Excel / CSV downloads exactly that step</span>
          </p>
          <button type="button" className={`wjr-pill wjr-pill--all ${at === "*" ? "is-on" : ""}`} onClick={() => (setAt(at === "*" ? "" : "*"), setBox(0), setFit("Brief match: all"))} aria-pressed={at === "*"}>
            <strong>{loading ? "…" : all.length}</strong>
            <span>All</span>
          </button>
          {SIMPLE.filter(([, ks]) => ks.some((k) => k === "Rejected" || k === "Not a match" || BX.some((b) => b.l === k))).map(([name, ks]) => {
            const cnt = ks.reduce((a, k) => a + (stuckN[k] || 0), 0);
            const key = ks.join("|");
            return (
              <button
                key={name}
                type="button"
                className={`wjr-pill ${name === "Rejected" ? "wjr-pill--bad" : name === "Posted" ? "wjr-pill--good" : ""} ${at === key ? "is-on" : ""} ${cnt ? "" : "is-zero"}`}
                onClick={() => (setAt(at === key ? "" : key), setBox(0), setFit("Brief match: all"))}
                aria-pressed={at === key}
              >
                <strong>{loading ? "…" : cnt}</strong>
                <span>
                  <i aria-hidden="true">{STEP_IC[name] || "•"}</i>
                  {name}
                </span>
              </button>
            );
          })}
        </div>
        {(() => {
          const nMsg = all.filter((c) => !!LIVE[(c.id[0] === "p" ? "p:" : "i:") + c.id.slice(2)]).length;
          const checking = live.total > 0 && live.done < live.total;
          if (!nMsg && !checking && at !== "msg") return null;
          return (
            <div className={`wmsg ${at === "msg" ? "is-on" : ""}`}>
              <span className="wmsg-ic" aria-hidden="true">💬</span>
              <span className="wmsg-t">
                <b>
                  {nMsg} creator{nMsg === 1 ? "" : "s"} waiting for your reply
                </b>
                <small>
                  {checking
                    ? `Checking their WhatsApp chats in Snapto… ${live.done} of ${live.total}`
                    : "From the live Snapto chat — they wrote to us and nobody from the team has replied yet. It clears once you reply."}
                </small>
              </span>
              <button type="button" className="wmsg-b" onClick={() => (setAt(at === "msg" ? "" : "msg"), setBox(0), setFit("Brief match: all"))}>
                {at === "msg" ? "Show everyone" : "Show them →"}
              </button>
            </div>
          );
        })()}
        <div className="wcr-folds">
          <button type="button" className={`wcr-fold ${fold.f ? "" : "is-on"}`} onClick={() => setFold("f", !fold.f)} aria-expanded={!fold.f}>
            {fold.f ? "▾ Filters, search & actions" : "▴ Hide filters, search & actions"}
          </button>
          <button type="button" className="wcr-fold" onClick={() => setFold("l", !fold.l)} aria-expanded={!fold.l}>
            {fold.l ? `▾ Show creators (${rows.length})` : "▴ Hide creators"}
          </button>
          {!fold.l && (
            <button type="button" className="wcr-fold" onClick={() => setAllRows(!fold.all)}>
              {fold.all ? "▴ Close all creators" : "▾ Open all creators"}
            </button>
          )}
        </div>

        {!fold.f && (<>
        {/* Saare filter, sort aur screening ek hi jagah */}
        <div className="wcr-fpanel">
          {(() => {
            const b0 = BX[box] || BX[0];
            const fl = FLOW.find((x) => x[0] === b0.l && BX.some((y) => y.l === x[1]));
            if (!fl || !counts[box]) return null;
            const moved = Math.min(counts[box], counts[BX.findIndex((y) => y.l === fl[1])] || 0);
            const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
            return (
              <div className="wcr-seg" role="tablist" aria-label={`${b0.l} — show`}>
                {[
                  ["all", `All ${b0.l.toLowerCase()}`, counts[box]],
                  ["moved", `✓ ${cap(fl[2])}`, moved],
                  ["stuck", `⏳ ${cap(fl[3])}`, counts[box] - moved],
                ].map(([k, l, n]) => (
                  <button key={k} type="button" role="tab" aria-selected={sub === k} className={`wcr-seg__b wcr-seg__b--${k === "stuck" ? fl[4] : k} ${sub === k ? "is-on" : ""}`} disabled={!n && k !== "all"} onClick={() => setSubSt({ box, v: k })}>
                    {l} <span>{n}</span>
                  </button>
                ))}
              </div>
            );
          })()}
          <div className="wcr-filters">
            <span className="wcr-searchwrap">
              <span className="wcr-searchic" aria-hidden="true">⌕</span>
              <input className="ga-input wcr-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, @handle, phone, city…" aria-label="Search creators" />
            </span>
            {[
              [sort, setSort, ["Sort: furthest step", "Sort: earliest step", "Newest invited", "Oldest invited", "Newest joined", "Latest step change", "Followers: high → low", "Followers: low → high", "Name A → Z", "Most views"], "Sort"],
              [who, setWho, ["Everyone", "Our turn", "Creator’s turn", "On Geek OS", "Not yet on Geek"], "Who"],
              [size, setSize, ["Any size", "Nano · under 10K", "Micro · 10K–50K", "Mid · 50K–200K", "Macro · 200K+"], "Follower size"],
              ...(preScreen ? [] : [[posted, setPosted, ["Posted or not", "Posted", "Not posted"], "Posted"]]),
              ...(screenBox ? [[fit, setFit, ["Brief match: all", "✓ Matches the brief", "✗ Doesn’t match", "⏳ On hold — still filling", "Not checked (not on Geek OS / past screening)"], "Brief match"]] : []),
              [dBy, setDBy, ["Date: invited", "Date: joined", "Date: last step"], "Which date"],
              [dWhen, setDWhen, ["Any time", "Today", "Yesterday", "Last 7 days", "Last 30 days", "Pick dates…"], "When"],
            ].map(([v, set, opts, label]) => (
              <select key={label} className={`ga-input wcr-sel ${v !== opts[0] ? "is-set" : ""}`} value={v} onChange={(e) => set(e.target.value)} aria-label={label}>
                {opts.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            ))}
            {dWhen === "Pick dates…" && (
              <span className="wcr-dates">
                <input type="date" className="ga-input" value={dFrom} onChange={(e) => setDFrom(e.target.value)} aria-label="From date" />
                <span>to</span>
                <input type="date" className="ga-input" value={dTo} onChange={(e) => setDTo(e.target.value)} aria-label="To date" />
              </span>
            )}
            {fActive && (
              <button type="button" className="wcr-txt wcr-clear" onClick={clearFilters}>
                ✕ Clear filters
              </button>
            )}
          </div>
          <div className="wcr-screen">
            {screenBox && (<>
            <span className="wcr-screen__l">Screening:</span>
            {[
              ["✓ Matches the brief", fitN.ok, "ok"],
              ["✗ Doesn’t match", fitN.no, "no"],
              ["⏳ On hold — still filling", fitN.missing, "missing"],
            ].map(([l, c, k]) => (
              <button
                key={k}
                type="button"
                className={`wcr-fit wcr-fit--${k} ${fit === l ? "is-on" : ""}`}
                onClick={() => {
                  setFit(fit === l ? "Brief match: all" : l);
                  if (fit !== l) setBox(Math.max(0, BX.findIndex((b) => b.l === ({ ok: "Ready to send", missing: "On hold", no: "Not a match" }[k] || "Ready to send"))));
                }}
              >
                {l} <span className="wcr-fit__n">{c}</span>
              </button>
            ))}
            </>)}
            {screenBox && sentIdx >= 0 && (
              <button type="button" className={`wcr-fit wcr-fit--sent ${box === sentIdx ? "is-on" : ""}`} onClick={() => setBox(box === sentIdx ? 0 : sentIdx)}>
                📤 Sent to brand <span className="wcr-fit__n">{counts[sentIdx]}</span>
              </button>
            )}
            {needN > 0 && (
              <button type="button" className={`wcr-need ${who === "Our turn" ? "is-on" : ""}`} onClick={() => setWho(who === "Our turn" ? "Everyone" : "Our turn")}>
                {who === "Our turn" ? "✕ Show everyone" : `⚡ ${needN} need${needN > 1 ? "" : "s"} you — do it now`}
              </button>
            )}
            {preScreen && <button type="button" className="wcr-fit" onClick={() => (setBox(3), setSel(all.filter((x) => !x.failed && x.registered && !x.ig).map((x) => x.id)))}>
              📸 Pick everyone without Instagram
            </button>}
            <span className="wcr-screen__sp" />
            <span className="wcr-count">Showing {rows.length}</span>
          </div>
        </div>

        <div className="wcr-bulk">
          <label className="wcr-all">
            <input type="checkbox" checked={allOn} onChange={() => setSel(allOn ? [] : allIds)} />
            <span className="wcr-allbox" aria-hidden="true" />
            Select all ({rows.length})
          </label>
          <button type="button" className="ga-btn ga-btn--ghost wcr-wa" disabled={busy === "wa"} onClick={waSelected} title="Tick creators — or open it and pick who replied in the last 24 hours">
            {busy === "wa" ? "Sending…" : `💬 WhatsApp to selected (${sel.length})`}
          </button>
          {!sel.length && <span className="wcr-tip">☑ Tick creators to approve or reject them together</span>}
          <button type="button" className="wcr-txt" disabled={!notReg.length || busy === "re"} onClick={resendAll}>
            {busy === "re" ? "Sending…" : `↻ Resend invite to not-registered (${notReg.length})`}
          </button>
          {sel.length > 0 && (
            <>
              <button type="button" className="wcr-txt" disabled={busy === "dl"} onClick={dlSelected} title="Same columns as the bulk upload — edit and upload it again">
                {busy === "dl" ? "Downloading…" : `⬇ Download selected (${sel.length})`}
              </button>
              <button type="button" className="wcr-txt" onClick={() => setSel([])}>
                Clear
              </button>
            </>
          )}
          <span className="wcr-screen__sp" />
          {noPost.length > 0 && (
            <button type="button" className="wcr-block" disabled={busy === "block"} onClick={blockNoPost} title="Got the product but never posted">
              {busy === "block" ? "Blocking…" : `⛔ Blocklist who didn't post (${noPost.length})`}
            </button>
          )}
          <button type="button" className="wcr-txt" disabled={busy === "xlsx"} onClick={dlXlsx} title="Exactly the list below, as it is filtered">
            {busy === "xlsx" ? "Preparing…" : `⬇ Excel (${rows.length})`}
          </button>
          <button type="button" className="wcr-txt" onClick={dlCsv} title="Exactly the list below, as it is filtered">
            ⬇ CSV ({rows.length})
          </button>
          <Link href={`/vault/campaigns/${c.id}/upload`} className="wcr-txt" title="Paste a Google Sheet link — new creators are added, the ones already here are skipped">
            📄 Add from a sheet link
          </Link>
        </div>
        </>)}
        {waOpen && (
          <WaPanel
            campaignId={id}
            keys={sel.map(keyOf)}
            visible={rows.map((r) => keyOf(r.id))}
            setSel={setSel}
            onClose={() => setWaOpen(false)}
            say={setToast}
            onDone={(sent) => {
              if (sent) {
                setSel([]);
                setWaOpen(false);
              }
              reload();
            }}
          />
        )}

        {sel.length > 0 && (
          <div className="wcr-act" role="region" aria-label="Selected creators">
            <div className="wcr-act__n">
              <span className="wcr-act__num">{sel.length}</span>
              <span>selected</span>
            </div>
            {bulkN ? (
              <div className="wcr-act__run">
                <span>Working on it… {bulkN.done} of {bulkN.total}</span>
                <span className="wcr-act__bar"><i style={{ width: `${Math.round((bulkN.done / Math.max(1, bulkN.total)) * 100)}%` }} /></span>
              </div>
            ) : (
              <>
                {sendable.length > 0 && (
                  <div className="wcr-act__g">
                    <span className="wcr-act__l">⏳ On hold <b>{sendable.length}</b></span>
                    <button type="button" className="wcr-act__b wcr-act__b--yes" disabled={!!busy} onClick={sendToBrand}>
                      ✓ Approve
                    </button>
                    <button type="button" className="wcr-act__b wcr-act__b--no" disabled={!!busy} onClick={declineSel}>
                      ✕ Reject
                    </button>
                  </div>
                )}
                {brandable.length > 0 && (
                  <div className="wcr-act__g">
                    <span className="wcr-act__l">📤 Sent to brand <b>{brandable.length}</b></span>
                    <button type="button" className="wcr-act__b wcr-act__b--yes" disabled={!!busy} onClick={brandYesSel}>
                      ✓ Brand approved
                    </button>
                    <button type="button" className="wcr-act__b wcr-act__b--no" disabled={!!busy} onClick={brandNoSel}>
                      ✕ Brand rejected
                    </button>
                  </div>
                )}
                {unapprovable.length > 0 && (
                  <div className="wcr-act__g">
                    <span className="wcr-act__l">✅ Approved <b>{unapprovable.length}</b></span>
                    <button type="button" className="wcr-act__b wcr-act__b--no" disabled={!!busy} onClick={unapproveSel} title="Approved by mistake? Move them back — no message goes out">
                      {busy === "unap" ? "Moving…" : "↩ Un-approve"}
                    </button>
                  </div>
                )}
                {warnable.length > 0 && (
                  <div className="wcr-act__g">
                    <span className="wcr-act__l">⏰ Video overdue <b>{warnable.length}</b></span>
                    <button type="button" className="wcr-act__b wcr-act__b--no" disabled={!!busy} onClick={blacklistWarnSel} title="5 messages over 3 days — stops when the video comes in">
                      {busy === "blw" ? "Starting…" : "⚠ Blacklist warning"}
                    </button>
                  </div>
                )}
                {!sendable.length && !brandable.length && !warnable.length && !unapprovable.length && <span className="wcr-act__hint">Pick creators on “On hold” or “Sent to brand” to approve or reject, on “Approved” to un-approve, or in “Video overdue” to send the blacklist warning.</span>}
              </>
            )}
            <button type="button" className="wcr-act__x" disabled={!!busy} onClick={() => setSel([])} aria-label="Clear selection">
              ✕
            </button>
          </div>
        )}

        {!fold.l && (
        <div className={`wcr-rows${sel.length ? " wcr-rows--pad" : ""}`}>
          {rows.length > 0 && fold.all && <CreatorHead />}
          {rows.map((x) => (
            <CreatorRow
              key={x.id}
              c={x}
              rating={(rsum.data || {})[x.id] || null}
              backout={boOf[x.id] || null}
              issue={diOf[x.id] || null}
              overdue={lateOf(x)}
              delivered={(((cex.data || {}).rows || {})[x.kind === "p" ? "p:" + x.pid : "i:" + x.iid] || {}).delivered_at || null}
              href={`/vault/campaigns/${c.id}/creators/${x.id}`}
              checked={sel.includes(x.id)}
              onCheck={() => toggle(x.id)}
              onAction={(k) => act(x, k)}
              onReject={x.kind === "p" && ["applied", "eligible", "sent_to_brand"].includes(x.x?.stage) ? () => reject(x) : null}
              onUnapprove={canUnapprove(x) ? () => unapprove(x) : null}
              busy={busy === x.id}
              onChat={() => router.push(`/vault/campaigns/${c.id}/creators/${x.id}?chat=1`)}
              stats={(mstats.data || {})[keyOf(x.id)]}
              unread={(LIVE[keyOf(x.id)] || {}).n || 0}
              unreadText={(LIVE[keyOf(x.id)] || {}).text || ""}
              match={x.pid ? (bmatch.data || {})[x.pid] : null}
              thin
              thinOpen={fold.all}
              thinVer={fold.ver}
            />
          ))}
          {!rows.length && (
            <p className="wcr-empty">
              {err && !all.length ? (
                <>
                  Couldn’t load the creators (the database was slow) — {errText(err)}{" "}
                  <button type="button" className="wcr-txt" onClick={reload}>
                    Retry
                  </button>
                </>
              ) : loading ? (
                "Loading creators…"
              ) : all.length ? (
                "No creators on this step right now."
              ) : (
                "No creators in this campaign yet — add them from Bulk sheet or Find matching creators."
              )}
            </p>
          )}
        </div>
        )}
      </section>
      {askEl}
      {toast && <div className="ga-toast">{toast}</div>}

      <style>{`
        .wjr { display: flex; flex-wrap: wrap; gap: 10px; margin: 14px 0 16px; padding: 16px 18px 18px; border-radius: 20px; background: radial-gradient(120% 140% at 0% 0%, #efeaff 0%, #ffffff 46%, #effaf5 100%); border: 1px solid #e4defb; box-shadow: 0 1px 0 #fff inset, 0 14px 30px -24px rgba(74, 58, 200, .55); }
        .wjr-h { flex-basis: 100%; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; margin: 0 0 4px; }
        .wjr-h b { font-size: 14px; letter-spacing: .2px; color: #1d2340; }
        .wjr-h span { font-size: 12px; color: #8a90a8; }
        .wjr-pill span i { margin-right: 6px; font-style: normal; font-size: 13px; }
        .wjr-pill { display: inline-flex; align-items: center; gap: 9px; height: 42px; padding: 0 16px 0 6px; border-radius: 999px; border: 1px solid #e3dffa; background: rgba(255, 255, 255, .92); box-shadow: 0 2px 6px -4px rgba(29, 35, 64, .25); font: inherit; cursor: pointer; transition: transform .12s, box-shadow .12s; }
        .wjr-pill:hover { transform: translateY(-1px); box-shadow: 0 6px 14px -10px rgba(74, 58, 200, .55); }
        .wjr-pill strong { display: grid; place-items: center; min-width: 30px; height: 30px; padding: 0 7px; border-radius: 999px; background: #f1eeff; color: #4b3fc0; font-size: 14px; font-weight: 800; font-variant-numeric: tabular-nums; }
        .wjr-pill span { font-size: 13px; font-weight: 700; color: #1d2340; white-space: nowrap; }
        .wmsg { display: flex; align-items: center; gap: 14px; margin: 0 0 16px; padding: 12px 16px; border-radius: 16px; border: 1px solid #bfeccf; background: linear-gradient(135deg, #effcf4 0%, #ffffff 100%); }
        .wmsg.is-on { border-color: #25d366; box-shadow: 0 0 0 3px rgba(37, 211, 102, .15); }
        .wmsg-ic { display: grid; place-items: center; width: 38px; height: 38px; flex-shrink: 0; border-radius: 12px; background: linear-gradient(135deg, #25d366, #128c7e); font-size: 18px; }
        .wmsg-t { display: grid; gap: 2px; flex: 1; min-width: 0; }
        .wmsg-t b { font-size: 14px; color: #14532d; }
        .wmsg-t small { font-size: 12px; color: #5f7a68; }
        .wmsg-b { flex-shrink: 0; height: 36px; padding: 0 16px; border: 0; border-radius: 999px; background: #128c7e; color: #fff; font: inherit; font-size: 13px; font-weight: 800; cursor: pointer; }
        .wmsg-b:hover { background: #0f7a6e; }
        @media (max-width: 640px) { .wmsg { flex-wrap: wrap; } .wmsg-b { width: 100%; } }
        .wjr-pill--bad strong { background: #fdebe8; color: #c0392b; }
        .wjr-pill--good strong { background: #e3f6ec; color: #1c8a52; }
        .wjr-pill.is-zero { opacity: .45; }
        .wjr-pill.is-zero:hover { transform: none; box-shadow: none; }
        .wjr-pill.is-on { border-color: transparent; background: linear-gradient(135deg, #7b6cf6, #5a4bf2); box-shadow: 0 6px 16px -8px rgba(74, 58, 200, .6); opacity: 1; }
        .wjr-pill.is-on strong { background: rgba(255, 255, 255, .22); color: #fff; }
        .wjr-pill.is-on span { color: #fff; }
        .wcr-dates { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
        .wcr-dates input { width: auto; min-width: 140px; }
        .wcr-dates span { font-size: 12.5px; color: var(--ad-muted); }
        /* Figma: select par arrow nahi */
        select.ga-input { appearance: none; -webkit-appearance: none; }
        .wcr-card { padding: 22px 22px 22px; }
        .wcr-list { margin-top: 20px; padding-bottom: 30px; }
        .wcr-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
        .wcr-screen { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-top: 12px; padding: 10px 12px; border-radius: 12px; background: var(--ad-soft-2); }
        .wcr-screen__l { font-size: 12px; font-weight: 700; color: var(--ad-muted); }
        .wcr-screen__sp { flex: 1; }
        .wcr-fit { display: inline-flex; align-items: center; gap: 7px; height: 34px; padding: 0 6px 0 13px; border-radius: 999px; border: 1px solid #e1e3f0; background: #fff; font-size: 12.5px; font-weight: 700; cursor: pointer; transition: border-color .15s, box-shadow .15s, transform .15s; }
        .wcr-fit:not(:has(.wcr-fit__n)) { padding-right: 13px; }
        .wcr-fit:hover { transform: translateY(-1px); box-shadow: 0 6px 14px -10px rgba(40,30,120,.45); }
        .wcr-fit__n { min-width: 22px; height: 22px; padding: 0 7px; border-radius: 999px; display: inline-grid; place-items: center; background: currentColor; font-size: 11.5px; font-weight: 800; }
        .wcr-fit__n { color: #fff; background: #9aa1bb; }
        .wcr-fit--ok .wcr-fit__n { background: #12a36d; } .wcr-fit--no .wcr-fit__n { background: #d6453d; } .wcr-fit--missing .wcr-fit__n { background: #c27a00; } .wcr-fit--sent .wcr-fit__n { background: #6657e9; }
        .wcr-fit--ok { color: #0b9b6c; } .wcr-fit--no { color: #d6453d; } .wcr-fit--missing { color: #b46b00; }
        .wcr-fit.is-on { border-color: currentColor; box-shadow: 0 0 0 3px rgba(103,87,245,.12); background: #fbfaff; }
        .wcr-brand { height: 38px; padding: 0 14px; font-size: 13px; }
        .wcr-chips:empty { display: none; }
        .wcr-need { height: 36px; padding: 0 14px; border-radius: 999px; border: 1px solid #f3c27a; background: #fff6e6; font-size: 13px; font-weight: 800; color: #a15c00; cursor: pointer; }
        .wcr-need.is-on { background: var(--ad-primary); border-color: var(--ad-primary); color: #fff; }
        .wcr-block { height: 36px; padding: 0 14px; border-radius: 10px; border: 0; background: #dc2626; font-size: 13px; font-weight: 800; color: #fff; cursor: pointer; }
        .wcr-block:disabled { opacity: .6; }
        .wcr-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
        .wcr-sub { margin-top: 8px; font-size: 12px; color: var(--ad-muted); }
        .wcr-head__act { display: flex; align-items: center; gap: 16px; padding-top: 2px; }
        .wcr-link { font-size: 14px; font-weight: 800; color: #6657e9; }
        .wcr-find { height: 41px; padding: 0 16px; }
        .wcr-boxes { display: grid; grid-template-columns: repeat(auto-fill, minmax(148px, 1fr)); gap: 8px; margin-top: 18px; }
        .wcr-visitlink { margin: 14px 0 0; padding: 10px 14px; border-radius: 12px; background: #f5f3ff; border: 1px solid #e3dfff; font-size: 13.5px; color: #4b4380; }
        .wcr-visitlink a { font-weight: 700; color: #5b45e0; }
        .wcr-box { position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; padding: 11px 13px 10px; border-radius: 12px; border: 1px solid var(--ad-line); background: linear-gradient(180deg, #fff 0%, #fbfbff 100%); text-align: left; box-shadow: 0 1px 2px rgba(20, 22, 60, 0.04); transition: border-color .15s, box-shadow .15s, transform .15s; }
        .wcr-box:hover { border-color: #c9c4f7; box-shadow: 0 6px 16px -10px rgba(103, 87, 245, 0.45); transform: translateY(-1px); }
        .wcr-box__l { display: flex; align-items: center; gap: 6px; max-width: 100%; font-size: 11.5px; font-weight: 700; color: var(--ad-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        /* box ke andar: kitne aage badhe (bar) + kitne atke (pill) */
        .wcr-flow { display: flex; flex-direction: column; gap: 5px; width: 100%; margin-top: 1px; }
        .wcr-flow__bar { position: relative; display: block; height: 5px; border-radius: 999px; background: #eceef7; overflow: hidden; }
        .wcr-flow__bar i { position: absolute; inset: 0 auto 0 0; border-radius: inherit; background: linear-gradient(90deg, #34c58b, #12a36d); }
        .wcr-flow__meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; }
        .wcr-flow__meta em { font-style: normal; font-size: 10.5px; font-weight: 700; color: #5d6683; white-space: nowrap; }
        .wcr-flow__meta b { display: inline-flex; align-items: center; height: 18px; padding: 0 7px; border-radius: 999px; font-size: 10px; font-weight: 800; letter-spacing: .01em; white-space: nowrap; }
        .wcr-flow--us .wcr-flow__meta b { background: #fde8e6; color: #b42318; }
        .wcr-flow--creator .wcr-flow__meta b { background: #fff1db; color: #a35a00; }
        .wcr-flow--courier .wcr-flow__meta b { background: #e3eefe; color: #1f5fc9; }
        .wcr-flow--client .wcr-flow__meta b { background: #efe7fe; color: #6d28d9; }
        .wcr-flow__meta b.is-ok { background: #def7ec; color: #0b7a52; }
        .wcr-box.is-on .wcr-flow__bar { background: rgba(255,255,255,.28); }
        .wcr-box.is-on .wcr-flow__bar i { background: #fff; }
        .wcr-box.is-on .wcr-flow__meta em { color: rgba(255,255,255,.9); }
        .wcr-box.is-on .wcr-flow__meta b { background: rgba(255,255,255,.2); color: #fff; }
        .wcr-box__l i { flex-shrink: 0; width: 7px; height: 7px; border-radius: 50%; background: #a3a8c3; }
        .wcr-box--reach .wcr-box__l i { background: #5b8def; }
        .wcr-box--screen .wcr-box__l i { background: #7c6cf2; }
        .wcr-box--ship .wcr-box__l i { background: #f59e0b; }
        .wcr-box--content .wcr-box__l i { background: #14b8a6; }
        .wcr-box--good .wcr-box__l i { background: #22a06b; }
        .wcr-box--bad .wcr-box__l i { background: #e5484d; }
        .wcr-box strong { font-family: var(--ad-head); font-size: 21px; font-weight: 800; letter-spacing: -0.6px; line-height: 1; color: var(--ad-ink); }
        .wcr-box.is-zero strong { color: #c3c6d6; }
        .wcr-box.is-zero .wcr-box__l { color: #a6aabd; }
        .wcr-box.is-on { background: var(--ad-grad); border-color: transparent; box-shadow: 0 12px 24px -14px rgba(103, 87, 245, 0.9); }
        .wcr-box.is-on strong, .wcr-box.is-on .wcr-box__l { color: #fff; }
        .wcr-box.is-on .wcr-box__l i { background: #fff; }

        .wcr-hsub { color: var(--ad-primary); }
        .wcr-seg { display: inline-flex; flex-wrap: wrap; gap: 4px; margin-bottom: 14px; padding: 4px; border-radius: 14px; background: #f0f0f8; border: 1px solid #e6e7f3; }
        .wcr-seg__b { display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 8px 0 14px; border: 0; border-radius: 10px; background: transparent; font: inherit; font-size: 13px; font-weight: 700; color: #4b5470; cursor: pointer; transition: background .15s, color .15s, box-shadow .15s; }
        .wcr-seg__b span { min-width: 24px; height: 22px; padding: 0 7px; border-radius: 999px; display: inline-grid; place-items: center; background: #e2e4f0; font-size: 11.5px; font-weight: 800; color: #4b5470; }
        .wcr-seg__b:hover:not(:disabled) { color: #1d2440; }
        .wcr-seg__b:disabled { opacity: .45; cursor: not-allowed; }
        .wcr-seg__b.is-on { background: #fff; color: #1d2440; box-shadow: 0 1px 2px rgba(20,22,60,.08), 0 6px 14px -10px rgba(40,30,120,.5); }
        .wcr-seg__b--moved.is-on span { background: #12a36d; color: #fff; }
        .wcr-seg__b--us.is-on span { background: #d6453d; color: #fff; }
        .wcr-seg__b--creator.is-on span { background: #c27a00; color: #fff; }
        .wcr-seg__b--courier.is-on span { background: #2f6fd6; color: #fff; }
        .wcr-seg__b--client.is-on span { background: #7c3aed; color: #fff; }
        .wcr-seg__b--all.is-on span { background: #6657e9; color: #fff; }
        .wcr-fpanel { margin-top: 20px; padding: 16px; border-radius: 16px; border: 1px solid #e6e7f3; background: linear-gradient(180deg, #ffffff 0%, #f8f8fe 100%); box-shadow: 0 1px 2px rgba(20,22,60,.04), 0 10px 24px -20px rgba(70,60,180,.35); }
        .wcr-fpanel .wcr-screen { margin-top: 12px; padding: 0; background: none; }
        .wcr-filters { display: flex; gap: 9px; flex-wrap: wrap; align-items: center; }
        .wcr-clear { font-size: 13px; }
        .wcr-count { font-size: 12.5px; font-weight: 700; color: var(--ad-muted); }
        .wcr-fit--sent { color: #6657e9; }
        .wcr-fpanel .wcr-need { height: 32px; font-size: 12.5px; }
        .wcr-searchwrap { position: relative; display: inline-flex; }
        .wcr-searchic { position: absolute; left: 13px; top: 50%; transform: translateY(-50%); font-size: 17px; color: #8a90ab; pointer-events: none; }
        .wcr-search { width: 280px; height: 42px; padding-left: 36px !important; border-radius: 12px !important; border-color: #e1e3f0 !important; background: #fff; transition: border-color .15s, box-shadow .15s; }
        .wcr-search:focus { border-color: #8b7ff5 !important; box-shadow: 0 0 0 3px rgba(103,87,245,.14); }
        .wcr-search::placeholder { color: #757575; }
        .wcr-sel { width: auto; height: 42px; padding: 0 32px 0 14px; border-radius: 999px !important; border-color: #e1e3f0 !important; font-size: 13.5px; font-weight: 600; color: #293652; appearance: none; cursor: pointer;
          background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%236b7390' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 13px center; transition: border-color .15s, background-color .15s; }
        .wcr-sel:hover { border-color: #c9c4f7 !important; }
        .wcr-sel.is-set { border-color: #8b7ff5 !important; background-color: #f1efff; color: #4b3fd6; }
        .wcr-txt--no { color: #d23c3c; }
        .wcr-rows--pad { padding-bottom: 96px; }
        .wcr-fold { height: 32px; padding: 0 12px; border: 1px solid #e3e5f1; border-radius: 10px; background: #fff; color: #4b4f7a; font-size: 12.5px; font-weight: 700; cursor: pointer; white-space: nowrap; }
        .wcr-fold:hover { background: #f4f4fd; border-color: #cfd2ef; }
        .wcr-fold.is-on { background: #f1f0ff; border-color: #cfcaf7; color: #4a3fd1; }
        .wcr-head--fold { cursor: pointer; }
        .wcr-head--fold > div:first-child::after { content: "▾ tap to open"; display: inline-block; margin-top: 6px; font-size: 12px; font-weight: 700; color: #6b6f99; }
        .wcr-head--fold[aria-expanded="true"] > div:first-child::after { content: "▴ tap to close"; }
        .wcr-folds { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
        .wcr-tip { font-size: 13px; font-weight: 600; color: #8a86a6; }
        .wcr-act { position: fixed; left: calc(50% + 122px); bottom: 24px; transform: translateX(-50%); z-index: 60; display: flex; flex-wrap: nowrap; align-items: center; gap: 14px; margin: 0; max-width: calc(100vw - 300px); padding: 10px 10px 10px 18px; border-radius: 18px; background: #17152b; color: #fff; box-shadow: 0 18px 44px rgba(20, 16, 60, .35); animation: wcrUp .18s ease-out; }
        @keyframes wcrUp { from { opacity: 0; transform: translate(-50%, 14px); } to { opacity: 1; transform: translate(-50%, 0); } }
        .wcr-act__n { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; white-space: nowrap; }
        .wcr-act__num { min-width: 30px; height: 30px; padding: 0 8px; border-radius: 99px; display: inline-flex; align-items: center; justify-content: center; background: #6657e9; font-size: 14px; font-weight: 800; }
        .wcr-act__g { display: flex; align-items: center; gap: 8px; padding-left: 14px; border-left: 1px solid rgba(255, 255, 255, .14); white-space: nowrap; }
        .wcr-act__l { font-size: 12px; font-weight: 600; color: rgba(255, 255, 255, .7); margin-right: 2px; }
        .wcr-act__l b { color: #fff; }
        .wcr-act__b { height: 36px; padding: 0 16px; border: 0; border-radius: 11px; font-size: 13px; font-weight: 800; cursor: pointer; transition: transform .08s, filter .15s; }
        .wcr-act__b:hover:not(:disabled) { filter: brightness(1.08); }
        .wcr-act__b:active:not(:disabled) { transform: scale(.97); }
        .wcr-act__b:disabled { opacity: .5; cursor: default; }
        .wcr-act__b--yes { background: #1fae78; color: #fff; }
        .wcr-act__b--no { background: rgba(255, 255, 255, .1); color: #ff8a8a; box-shadow: inset 0 0 0 1px rgba(255, 138, 138, .45); }
        .wcr-act__hint { font-size: 13px; color: rgba(255, 255, 255, .7); padding-left: 14px; border-left: 1px solid rgba(255, 255, 255, .14); }
        .wcr-act__run { display: flex; align-items: center; gap: 12px; padding-left: 14px; border-left: 1px solid rgba(255, 255, 255, .14); font-size: 13px; font-weight: 700; white-space: nowrap; }
        .wcr-act__bar { width: 160px; height: 6px; border-radius: 99px; background: rgba(255, 255, 255, .15); overflow: hidden; }
        .wcr-act__bar i { display: block; height: 100%; background: #1fae78; transition: width .2s; }
        .wcr-act__x { width: 32px; height: 32px; border: 0; border-radius: 10px; background: rgba(255, 255, 255, .08); color: #fff; font-size: 13px; cursor: pointer; }
        @media (max-width: 900px) { .wcr-act { left: 50%; max-width: calc(100vw - 24px); flex-wrap: wrap; } }
        .wcr-bulk { display: flex; align-items: center; gap: 12px 20px; flex-wrap: wrap; margin-top: 16px; }
        .wcr-all { position: relative; display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: var(--ad-ink); cursor: pointer; }
        .wcr-all input { position: absolute; opacity: 0; }
        .wcr-allbox { width: 18px; height: 18px; margin-right: 4px; flex-shrink: 0; display: inline-grid; place-items: center; border-radius: 5px; border: 2px solid #4b4f5c; background: #fff; }
        .wcr-all input:checked + .wcr-allbox { background: var(--ad-primary); border-color: var(--ad-primary); }
        .wcr-all input:checked + .wcr-allbox::after { content: "✓"; font-size: 12px; font-weight: 800; line-height: 1; color: #fff; }
        .wcr-all input:focus-visible + .wcr-allbox { box-shadow: 0 0 0 3px rgba(103,87,245,.25); }
        .wcr-wa { height: 41px; margin-left: -8px; padding: 0 15px; }
        .wcr-wa:disabled { opacity: 1; cursor: default; }
        .wcr-txt { padding: 0; border: 0; background: none; font-size: 14px; font-weight: 800; color: #6657e9; }
        .wcr-txt:hover:not(:disabled) { color: var(--ad-primary-2); }
        .wcr-txt:disabled { cursor: default; }
        .wcr-pick { margin: 20px 0 0 8px; }
        .wcr-rows { display: flex; flex-direction: column; gap: 10px; margin-top: 24px; }
        .wcr-warn { margin: 8px 0 0; padding: 7px 10px; border-radius: 9px; background: #fff7e6; color: #b45309; font-size: 12.5px; }
        .wcr-empty { padding: 24px; text-align: center; font-size: 13px; color: var(--ad-muted); }

        @media (max-width: 1023px) { .wcr-boxes { grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); } }
        @media (max-width: 640px) {
          .wcr-card { padding: 18px 16px; }
          .wcr-head__act { width: 100%; justify-content: space-between; }
          .wcr-boxes { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
          .wcr-box { padding: 10px 11px 9px; }
          .wcr-box strong { font-size: 19px; }
          .wcr-searchwrap { width: 100%; }
          .wcr-search { width: 100%; }
          .wcr-sel { flex: 1 1 45%; }
          .wcr-wa { margin-left: 0; width: 100%; }
        }
      `}</style>
    </AdminShell>
  );
}

