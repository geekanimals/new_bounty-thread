"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Logo from "@/components/creator/Logo";
import { useSession, signOut as creatorSignOut, useCreatorGate, gateRoute, fmtFollowers, needsMe, profileProgress, STAGE_SHORT, hrefOf, iconOf, when, useMyCampaigns, useOpenCampaigns, groupOf, noteOf, engagement, useMyCampaignRows, useNotifications, markAllRead, setAvailability, getConsent, saveConsent, askSidekick, sidekickApply, sidekickNext, isHi, sidekickChats, sidekickChatGet, sidekickChatSave, sidekickChatDelete, apiCreator } from "@/services/creator";
import { computeMood, setMood, moodSrc, moodCls, MoodStyle, useCachedMood } from "@/components/creator/mood";
import { useRumiTip } from "@/components/creator/rumiBus";
import { getSidekick } from "@/components/creator/data";
import BootLoader from "@/components/creator/BootLoader";
import AutoPush from "@/components/creator/AutoPush";
import {
  Home, Megaphone, BarChart, User, Bell, Close, ArrowRight, Settings, LogOut,
  Compass, Layers, Chat, Instagram, ChevronRight, Send, FileText, Wallet, Heart, Star,
} from "@/components/ui/Icons";

const NAV = [
  { group: "Today", items: [{ label: "Home", href: "/creator/home", icon: "🏠" }] },
  {
    group: "Campaigns",
    items: [
      { label: "Discover", href: "/creator/discover", icon: "🧭" },
      { label: "My campaigns", href: "/creator/my-campaigns", icon: "◈" },
      { label: "Payments", href: "/creator/payments", icon: "🪙" },
    ],
  },
  {
    group: "Create & grow",
    items: [
      { label: "Media kit", href: "/creator/media-kit", icon: "🗂" },
      { label: "Post to Instagram", href: "/creator/instagram", icon: "📲" },
      { label: "Analytics", href: "/creator/analytics", icon: "📊" },
      { label: "My Dreams", href: "/creator/dreams", icon: "⭐" },
    ],
  },
  {
    group: "My account",
    items: [
      { label: "Profile", href: "/creator/profile", icon: "👤" },
      { label: "Messages", href: "/creator/messages", icon: "✉️", dot: true },
      { label: "Settings", href: "/creator/settings", icon: "⚙︎" },
    ],
  },
];

/* Figma jaisa "layers" icon (stack) */
const LayersIc = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4l9 4.5-9 4.5-9-4.5z" />
    <path d="M3 13l9 4.5 9-4.5" />
  </svg>
);
/* ⌘K command bar — Figma ka order */
const COMMANDS = [
  { label: "Home", href: "/creator/home", icon: Home },
  { label: "Media kit", href: "/creator/media-kit", icon: LayersIc },
  { label: "Post to Instagram", href: "/creator/instagram", icon: Instagram },
  { label: "Profile", href: "/creator/profile", icon: User },
  { label: "Instagram", href: "/creator/messages/instagram", icon: Instagram },
  { label: "Inbox", href: "/creator/messages", icon: Chat },
  { label: "Discover", href: "/creator/discover", icon: Compass },
  { label: "My campaigns", href: "/creator/my-campaigns", icon: FileText },
  { label: "Payments", href: "/creator/payments", icon: Wallet },
  { label: "Analytics", href: "/creator/analytics", icon: BarChart },
  { label: "Dream brands", href: "/creator/profile/dream-brands", icon: Heart },
  { label: "Settings", href: "/creator/settings", icon: Settings },
];

/* Mobile menu (☰) — Figma jaisa */
const DRAWER = [
  { group: "Today", items: [{ label: "Home", href: "/creator/home", icon: "🏠" }, { label: "Inbox", href: "/creator/messages", icon: "✉️" }] },
  NAV[1],
  { group: "Create & grow", items: [...NAV[2].items, { label: "Dream brand board", href: "/creator/profile/dream-brands", icon: "💙" }] },
];

/* ---------- Connect Instagram sheet (Apply se, locked mode) ---------- */
export function ConnectInstagramSheet({ open, onClose }) {
  const router = useRouter();
  const [ss] = useSession();
  const sk = getSidekick(ss.sidekick);
  if (!open) return null;
  return (
    <div className="bx-overlay" onClick={onClose}>
      <div className="bx-modal cis" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Connect Instagram to apply">
        <div className="bx-modal__head">
          <h2>Connect Instagram to apply</h2>
          <button type="button" className="bx-modal__x" onClick={onClose} aria-label="Close">
            <Close size={14} />
          </button>
        </div>
        <div className="bx-modal__body">
          <img src={sk.img} alt="" className="cis-img" />
          <p className="cis-txt">Brands check your real reach before selecting. Connect once — we build your media kit while you wait.</p>
          <ul className="cis-list">
            <li>🔒 You log in on Instagram&apos;s own page — we never see your password</li>
            <li>✓ We never post anything unless you tap Publish yourself</li>
            <li>✓ We only read followers, reach and posts — to show brands your real numbers</li>
            <li>✓ Disconnect anytime from Settings</li>
          </ul>
          <button type="button" className="bx-btn bx-btn--dark bx-btn--lg bx-btn--block" onClick={() => router.push("/creator/onboarding/meta?next=apply")}>
            <Instagram size={16} /> Connect with Instagram
          </button>
          <button type="button" className="cis-later" onClick={onClose}>
            Not now
          </button>
        </div>
      </div>
      <style>{`
        .cis-img { width: 96px; margin: 0 auto 8px; }
        .cis-txt { margin: 0 0 12px; text-align: center; font-size: 14px; color: var(--bx-text); line-height: 1.5; }
        .cis-list { list-style: none; margin: 0 0 16px; padding: 12px 14px; border-radius: 12px; background: #fffaf0; display: grid; gap: 6px; font-size: 13px; }
        .cis-later { display: block; margin: 12px auto 0; border: 0; background: none; font-size: 13px; font-weight: 700; text-decoration: underline; }
      `}</style>
    </div>
  );
}

const Mic = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0014 0M12 18v3" />
  </svg>
);
const Sun = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

/**
 * Bounty creator app ka frame — login ke baad ke saare pages isme (Figma "④ Creator app").
 *  - Desktop (1024px+): left sidebar 260px (poori height) + upar search bar + avatar
 *  - Tablet (768–1023px): chhota sidebar, sirf icons
 *  - Mobile (<768px): header upar fixed + bottom nav neeche fixed, beech ka page scroll
 * tone="forest" → mobile par dark jungle background (Home, Discover jaisa Figma)
 */
export default function BountyShell({ children, tone = "paper" }) {
  const pathname = usePathname() || "";
  const router = useRouter();
  const [session, update] = useSession();
  // Guard: login + Instagram step + ek baar profile setup (purana bootOS) — warna sahi step par
  const gateC = useCreatorGate("app", router, pathname);
  const [panel, setPanel] = useState(null); // notif | avatar | cmd | rumi | menu
  const [cmdQ, setCmdQ] = useState("");
  const [cmdI, setCmdI] = useState(0);
  const [read, setRead] = useState(false);
  const [tip, setTip] = useState(false); // generic tip (pehli baar)
  const [tipHidden, setTipHidden] = useState(false); // is page par × dabaya
  const pageTip = useRumiTip(); // page ki baat — yahi sidekick (footer / sidebar) bolega
  const [chat, setChat] = useState(() => {
    try {
      return JSON.parse(window.sessionStorage.getItem("bounty_sidekick_chat") || "[]");
    } catch {
      return [];
    }
  });
  const [ask, setAsk] = useState("");
  const [thinking, setThinking] = useState(false);
  // chat history (account par): chatId = abhi wali chat; hist = "Chats" list khuli ho to
  const chatId = useRef(null);
  const saveQ = useRef(Promise.resolve());
  const [hist, setHist] = useState(null);
  const [histBusy, setHistBusy] = useState(false);
  const [curId, setCurId] = useState(null);
  const [recent, setRecent] = useState([]);
  // Sprout har baar nayi chat se khulta hai; purani chats neeche "Recent chats" / Chats se tap karke
  const openRumi = () => {
    setChat([]);
    chatId.current = null;
    setCurId(null);
    setHist(null);
    try {
      window.sessionStorage.removeItem("bounty_sidekick_chat");
      window.sessionStorage.removeItem("bounty_sidekick_chat_id");
    } catch {
      /* ignore */
    }
    setPanel("rumi");
    loadRecent();
  };
  // pending save khatam hone ke baad list lao (abhi wali chat bhi dikhe)
  const loadRecent = () =>
    saveQ.current
      .then(() => sidekickChats())
      .then((l) => setRecent(Array.isArray(l) ? l : []))
      .catch(() => {});
  const [skNext, setSkNext] = useState(null);
  const [confirmApply, setConfirmApply] = useState(null); // card id
  const chatEnd = useRef(null);
  const [cookieOpen, setCookieOpen] = useState(false);
  const notifRef = useRef(null);
  const cmdInput = useRef(null);

  const sk = getSidekick(session.sidekick);
  // Locked mode = Instagram / WhatsApp connect baaki (purana __profileGate)
  const locked = session.locked || !session.ig;
  // "Your next move" — purane app jaisa: lock → Instagram; creator ki baari wala campaign → wahi; warna profile %
  const mine = useMyCampaignRows({ skip: !gateC.loggedIn || locked });
  const turn = locked ? null : needsMe(Array.isArray(mine.data) ? mine.data : [])[0];
  const prog = profileProgress(gateC.req ? { items: gateC.req.items } : null, gateC.profile, gateC.hasIg);
  const pct = prog ? prog.pct : session.profilePct;
  // 🐼 sidekick ka mood (creator jitna grow kare utna khush) — signals ek baar, phir har page par same chehra + chaal
  const [moodSig, setMoodSig] = useState(null);
  useEffect(() => {
    if (!gateC.loggedIn) return;
    apiCreator("my_mood_signals").then((r) => {
      if (!r.error && r.data) setMoodSig(r.data);
    });
  }, [gateC.loggedIn]);
  const moodNow = useMemo(() => computeMood({ pct, hasIg: !!gateC.hasIg, s: moodSig }), [pct, gateC.hasIg, moodSig]);
  useEffect(() => {
    if (moodNow) setMood(moodNow);
  }, [moodNow]);
  const cachedMood = useCachedMood();
  const skMood = moodNow ? moodNow.mood : cachedMood;
  const skImg = moodSrc(sk.img, skMood);
  // Lock ki wajah: Instagram nahi → media kit; sirf WhatsApp baaki → contact par link (purana __profileGate)
  const needWaOnly = locked && session.ig && (session.joinNeeds || []).some((n) => /whatsapp/i.test(n));
  const nextMove = needWaOnly
    ? { title: "Unlock campaigns · Link WhatsApp", short: "Link WhatsApp", sub: "· unlock campaigns", href: "/creator/profile/contact" }
    : locked
    ? { title: "Unlock campaigns · Connect Instagram", short: "Connect Instagram", sub: "· unlock campaigns", href: "/creator/media-kit" }
    : turn
      ? (() => {
          const t = `${turn.brand ? turn.brand + " · " : ""}${STAGE_SHORT[turn.stage] || turn.campaign || "Campaign"}`;
          return { title: t, short: t, sub: "· action needed", href: `/creator/my-campaigns/${turn.participation_id || turn.campaign_id}` };
        })()
      : prog && prog.complete
        ? { title: "Find your next campaign", short: "Discover campaigns", sub: "· profile complete", href: "/creator/discover" }
        : { title: `Finish your profile · ${pct}% complete`, short: "Finish your profile", sub: `· ${pct}% complete`, href: "/creator/profile/finish" };

  const isActive = (href) => pathname === href || pathname.startsWith(href + "/");

  // Dashboard ka Instagram (active account) + availability (purane profile.js jaisa)
  const igRow = (gateC.igAccounts || [])[0] || null;
  const igSynced = igRow?.updated_at ? new Date(igRow.updated_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
  const igMedia = Array.isArray(igRow?.recent_media) ? igRow.recent_media : [];
  const igEngV = engagement(igRow);
  const igEng = igEngV == null ? "—" : igEngV.toFixed(1) + "%";
  const [avail, setAvailState] = useState(null);
  const setAvail = async (k) => {
    setAvailState(k);
    try {
      await setAvailability(k, { reload: false });
    } catch {
      setAvailState(null);
    }
  };

  // Bahar click / Escape par panel band; ⌘K se command bar
  useEffect(() => {
    const onDown = (e) => {
      if (panel === "notif" && notifRef.current && !notifRef.current.contains(e.target)) setPanel(null);
    };
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPanel("cmd");
      }
      if (e.key === "Escape") setPanel(null);
    };
    const onCookie = () => setCookieOpen(true);
    const onRumi = () => openRumi();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("bounty-cookie", onCookie);
    window.addEventListener("bounty-rumi", onRumi);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("bounty-cookie", onCookie);
      window.removeEventListener("bounty-rumi", onRumi);
    };
  }, [panel]);

  useEffect(() => {
    setPanel(null);
    setTipHidden(false);
  }, [pathname]);

  // sidekick ki baat turant nahi — creator is screen par thodi der (8 sec) ruke tab hi (har naye page par phir se ginti)
  const [dwellPath, setDwellPath] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDwellPath(pathname), 8000);
    return () => clearTimeout(t);
  }, [pathname]);

  // Pehli baar setup ke baad cookie popup + mobile tip
  useEffect(() => {
    let seen = false;
    try {
      seen = window.sessionStorage.getItem("bounty_tip") === "1";
    } catch {
      seen = true;
    }
    if (!seen) setTip(true);
  }, [session.setupDone]);

  // Cookie choice: har account se ek baar (purana ensureConsent) — device par nahi to server (my_consent) se, warna popup
  useEffect(() => {
    if (!gateC.loggedIn || !session.setupDone || session.cookie) return;
    let off = false;
    (async () => {
      const v = await getConsent();
      if (off) return;
      if (v) update({ cookie: v });
      else setCookieOpen(true);
    })();
    return () => {
      off = true;
    };
  }, [gateC.loggedIn, session.setupDone, session.cookie]);

  useEffect(() => {
    if (panel === "cmd") {
      setCmdQ("");
      setCmdI(0);
      setTimeout(() => cmdInput.current?.focus(), 20);
    }
    document.body.style.overflow = panel === "menu" || panel === "cmd" ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [panel]);

  const cmds = useMemo(() => COMMANDS.filter((c) => c.label.toLowerCase().includes(cmdQ.toLowerCase())), [cmdQ]);
  // 🔔 alerts — purane bell jaisa: get_my_notifications har 20 sec
  const signedIn = !!gateC?.loggedIn;
  const notes = useNotifications({ skip: !signedIn, refreshMs: 20000 });
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), [notes.data]);
  const alertList = (Array.isArray(notes.data) ? notes.data : []).map((n) => ({
    id: n.notification_id,
    unread: !n.read,
    href: hrefOf(n) || "/creator/messages",
    icon: iconOf(n),
    title: n.title || "Update",
    text: n.body || "",
    time: when(n.created_at, now),
  }));
  const alerts = read ? alertList.map((a) => ({ ...a, unread: false })) : alertList;
  const unread = alerts.filter((a) => a.unread).length;
  const onMarkAll = async () => {
    setRead(true);
    await markAllRead();
    notes.reload();
  };

  // Avatar dashboard ke numbers (asli campaigns)
  const open = useOpenCampaigns({ skip: !signedIn || panel !== "avatar" });
  const myAll = useMyCampaigns({ skip: !signedIn || locked || panel !== "avatar", live: false });
  const dash = {
    open: open.list.length,
    paid: open.list.filter((c) => (c.campaign_type || c.comp_type) !== "barter").length,
    barter: open.list.filter((c) => !["paid", "cash"].includes(c.campaign_type || c.comp_type)).length,
    waiting: locked ? 0 : myAll.list.filter((m) => groupOf(m) === "waiting").length,
    running: locked ? 0 : myAll.list.filter((m) => groupOf(m) === "running").length,
    done: locked ? 0 : myAll.list.filter((m) => groupOf(m) === "done").length,
  };
  const runningList = locked ? [] : myAll.list.filter((m) => groupOf(m) === "running").map((m) => ({ id: m.participation_id, note: `${m.campaign || m.name || "Campaign"} — ${noteOf(m)}` }));

  const signOut = async () => {
    await creatorSignOut();
    router.replace("/creator/login");
  };
  // jo tip ek baar × kiya, wo is device par dobara nahi aata (Clarity: × sabse zyada tap hota tha)
  const tipText = pageTip ? String(pageTip.text || "") : needWaOnly ? "wa" : locked ? "ig" : "profile";
  const tipGone = (txt) => {
    try {
      return (JSON.parse(window.localStorage.getItem("bounty_tips_closed") || "[]") || []).includes(String(txt).slice(0, 120));
    } catch {
      return false;
    }
  };
  const closeTip = () => {
    setTip(false);
    setTipHidden(true);
    try {
      window.sessionStorage.setItem("bounty_tip", "1");
      const list = JSON.parse(window.localStorage.getItem("bounty_tips_closed") || "[]") || [];
      const k = tipText.slice(0, 120);
      if (!list.includes(k)) window.localStorage.setItem("bounty_tips_closed", JSON.stringify([...list, k].slice(-60)));
    } catch {
      /* ignore */
    }
  };
  // Choice device par + server log (purana Tracker.consentChanged → log_activity kind "consent") — Super Admin har device par dekhta hai
  const setCookie = (v) => {
    update({ cookie: v });
    setCookieOpen(false);
    saveConsent(v);
  };
  // Sidekick chat — askSidekick (creator ka asli data + backend campaign helper)
  const pushChat = (items) =>
    setChat((c) => {
      const n = [...c, ...items].slice(-40);
      try {
        window.sessionStorage.setItem("bounty_sidekick_chat", JSON.stringify(n));
      } catch {
        /* ignore */
      }
      saveChat(n);
      return n;
    });
  // ek ke baad ek save (pehli save se id aati hai, agli usi chat mein jaati hai)
  const saveChat = (msgs) => {
    saveQ.current = saveQ.current.then(async () => {
      if (!chatId.current) {
        try {
          chatId.current = window.sessionStorage.getItem("bounty_sidekick_chat_id") || null;
        } catch {
          /* ignore */
        }
      }
      const id = await sidekickChatSave(chatId.current, msgs).catch(() => null);
      if (id) {
        chatId.current = id;
        setCurId(id);
        try {
          window.sessionStorage.setItem("bounty_sidekick_chat_id", id);
        } catch {
          /* ignore */
        }
      }
    });
  };
  const openHistory = async () => {
    setHist([]);
    setHistBusy(true);
    setHist(await sidekickChats());
    setHistBusy(false);
  };
  const openChat = async (id) => {
    setHistBusy(true);
    const c = await sidekickChatGet(id);
    setHistBusy(false);
    if (!c) return;
    const msgs = Array.isArray(c.messages) ? c.messages : [];
    chatId.current = c.id;
    setCurId(c.id);
    setChat(msgs);
    setHist(null);
    try {
      window.sessionStorage.setItem("bounty_sidekick_chat", JSON.stringify(msgs));
      window.sessionStorage.setItem("bounty_sidekick_chat_id", c.id);
    } catch {
      /* ignore */
    }
    setTimeout(() => toEnd(false), 60);
  };
  const dropChat = async (id) => {
    if (!window.confirm("Delete this chat? This can't be undone.")) return;
    if (await sidekickChatDelete(id)) {
      setHist((h) => (h || []).filter((x) => x.id !== id));
      if (chatId.current === id) clearChat();
    }
  };
  const sendAsk = async (q) => {
    const text = (q ?? ask).trim();
    if (!text || thinking) return;
    const history = chat;
    pushChat([{ me: true, text }]);
    setAsk("");
    setThinking(true);
    const ans = await askSidekick(text, { history, name: sk.name });
    setThinking(false);
    pushChat([{ me: false, text: ans.text, links: ans.links || [], cards: ans.cards || [], options: ans.options || [], suggest: ans.suggest || [], hi: isHi(text) }]);
  };
  const doApply = async (card, hi) => {
    setConfirmApply(null);
    setThinking(true);
    const r = await sidekickApply(card, hi);
    setThinking(false);
    pushChat([{ me: false, text: r.text, links: r.href ? [{ label: r.ok ? "My campaigns" : "Open campaign", href: r.href }] : [], applied: r.ok ? card.id : null }]);
  };
  // "New chat" — purani chat account mein save rehti hai (Chats se khol sakte hain)
  const clearChat = () => {
    setChat([]);
    chatId.current = null;
    setCurId(null);
    setHist(null);
    loadRecent();
    try {
      window.sessionStorage.removeItem("bounty_sidekick_chat_id");
      window.sessionStorage.removeItem("bounty_sidekick_chat");
    } catch {
      /* ignore */
    }
  };
  useEffect(() => {
    if (panel !== "rumi") return;
    let alive = true;
    sidekickNext().then((n) => alive && setSkNext(n));
    return () => {
      alive = false;
    };
  }, [panel]);
  // Sprout khulte hi seedha aakhri message par (bina animation) — sheet slide hone ke baad bhi dobara; naye message par smooth
  const toEnd = (smooth) => {
    const end = chatEnd.current;
    const box = end && end.closest(".bs-sheet__body");
    if (box) box.scrollTo({ top: box.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    else end?.scrollIntoView({ block: "end", behavior: smooth ? "smooth" : "auto" });
  };
  useEffect(() => {
    if (panel !== "rumi") return;
    const r = requestAnimationFrame(() => toEnd(false));
    const t1 = setTimeout(() => toEnd(false), 120);
    const t2 = setTimeout(() => toEnd(false), 400);
    return () => {
      cancelAnimationFrame(r);
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel]);
  useEffect(() => {
    if (panel === "rumi") toEnd(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat, thinking]);
  const appliedIds = new Set(chat.filter((m) => m.applied).map((m) => m.applied));
  const md = (t) =>
    String(t || "")
      .split("\n")
      .map((ln, i) => (
        <span key={i} className="bs-chat__ln">
          {ln.split(/(\*\*[^*]+\*\*)/g).map((p, j) => (/^\*\*[^*]+\*\*$/.test(p) ? <b key={j}>{p.slice(2, -2)}</b> : p))}
        </span>
      ));

  const navItem = (it) => (
    <Link key={it.href} href={it.href} className={`bs-nav__item ${isActive(it.href) ? "is-active" : ""}`} title={it.label}>
      <span className="bs-nav__ic">{it.icon}</span>
      <span className="bs-nav__txt">{it.label}</span>
      {it.dot && unread > 0 && <i className="bs-nav__dot" />}
    </Link>
  );

  const avatarImg = session.useSidekickPic ? (
    <img src={sk.img} alt="" style={{ background: sk.bg }} />
  ) : session.avatar ? (
    <img src={session.avatar} alt="" referrerPolicy="no-referrer" />
  ) : (
    <span className="bs-avatar__c">{(session.name || "C")[0].toUpperCase()}</span>
  );

  // Login / gate check chal raha hai ya doosre step par bhej rahe hain — page mat dikhao
  if (!gateC.ready || !gateC.loggedIn || gateRoute(gateC, "app", pathname)) {
    return (
      <BootLoader kid={gateC.loggedIn ? gateC.prefs?.kid : ""} />
    );
  }

  return (
    <div className={`bs bs--${tone} ${dwellPath === pathname && !tipHidden && (pageTip || tip) && !tipGone(tipText) ? "bs--tip" : ""}`}>
      {/* 🔔 alerts: pehle tap par browser ka Allow (default ON) */}
      <AutoPush />
      {/* ---------- Desktop sidebar ---------- */}
      <aside className="bs-side" aria-label="Creator menu">
        <div className="bs-side__top">
          <Link href="/creator/home" className="bs-logo" aria-label="Bounty home">
            <Logo size={19} />
          </Link>
          <Link href={nextMove.href} className="bs-next" title="Your next move">
            <span className="bs-next__ic">🎯</span>
            <span className="bs-next__txt">
              <strong>Your next move</strong>
              <small>{nextMove.title}</small>
            </span>
          </Link>
          <nav className="bs-nav">
            {NAV.map((g) => (
              <div key={g.group} className="bs-nav__group">
                <p className="bs-nav__label">{g.group}</p>
                {g.items.map(navItem)}
              </div>
            ))}
          </nav>
        </div>
        <div className="bs-side__bottom">
          <button type="button" className="bs-rumi bs-rumi--side" onClick={() => openRumi()} title={`Ask ${sk.name}`}>
            <img src={skImg} alt="" className={moodCls(skMood)} />
            <span>
              <strong>Ask {sk.name}</strong>
              <small>Help with anything</small>
            </span>
          </button>
          <Link href="/creator/profile" className="bs-me" title={locked ? "My profile" : session.handle}>
            {locked ? <img src={sk.img} alt="" className="bs-me__sk" /> : avatarImg}
            <span>{locked ? "My profile" : session.handle || "My profile"}</span>
          </Link>
        </div>
      </aside>

      {/* ---------- Main ---------- */}
      <div className="bs-main">
        <header className="bs-top">
          <button type="button" className="bs-burger" onClick={() => setPanel("menu")} aria-label="Open menu">
            ☰
          </button>
          <Link href="/creator/home" className="bs-mlogo" aria-label="Bounty home">
            <Logo size={19.5} />
          </Link>
          <button type="button" className="bs-search" onClick={() => setPanel("cmd")}>
            <span aria-hidden="true">🔍</span> Search or run a command…
          </button>
          <div className="bs-top__right">
            <div className="bs-pop" ref={notifRef}>
              <button
                type="button"
                className={`bs-bell ${panel === "notif" ? "is-on" : ""}`}
                onClick={() => setPanel(panel === "notif" ? null : "notif")}
                aria-label="Notifications"
                aria-expanded={panel === "notif"}
              >
                <Bell size={16} />
                {unread > 0 && <i />}
              </button>
              {panel === "notif" && (
                <div className="bs-alerts" role="dialog" aria-label="Alerts">
                  <div className="bs-alerts__head">
                    <strong>Alerts</strong>
                    <button type="button" onClick={onMarkAll}>
                      Mark all read
                    </button>
                    <Link href="/creator/messages" className="bs-alerts__all">
                      View all alerts →
                    </Link>
                  </div>
                  {alerts.length === 0 ? (
                    <p className="bs-alerts__empty">No alerts yet. When something needs you, it&apos;ll show here.</p>
                  ) : (
                    <ul>
                      {alerts.slice(0, 5).map((a) => (
                        <li key={a.id} className={a.unread ? "is-unread" : ""}>
                          <Link href={a.href}>
                            <span className="bs-alerts__ic">{a.icon}</span>
                            <span className="bs-alerts__body">
                              <strong>{a.title}</strong>
                              <small>{a.text}</small>
                            </span>
                            <span className="bs-alerts__time">{a.time}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              className={`bs-avatar ${panel === "avatar" ? "is-on" : ""}`}
              onClick={() => setPanel(panel === "avatar" ? null : "avatar")}
              aria-label="Your dashboard"
              aria-expanded={panel === "avatar"}
            >
              {avatarImg}
            </button>
          </div>
        </header>

        <main className="bs-content">{children}</main>

        {/* ---------- Avatar → dashboard panel (Figma "Avatar menu") ---------- */}
        {panel === "avatar" && (
          <div className="bs-dash" role="dialog" aria-label="Your dashboard">
            <div className="bs-dash__in">
              <div className="bs-dash__row">
                <section className="bs-dcard bs-dcard--of">
                  <div className="bs-dof">
                    {avatarImg}
                    <span className="bs-dof__txt">
                      <small>Dashboard of</small>
                      <strong>{session.handle || session.name || "Creator"}</strong>
                    </span>
                    <Link href="/creator/onboarding/meta" className="bs-dof__add">
                      + Add account
                    </Link>
                  </div>
                </section>
                <section className="bs-dcard">
                  <h3>Your availability</h3>
                  <p className="bs-dcard__sub">Brands see this before inviting you</p>
                  <div className="bs-avail">
                    {[
                      ["available", "🟢 Available"],
                      ["limited", "🟡 Limited"],
                      ["unavailable", "🔴 Unavailable"],
                    ].map(([k, l]) => (
                      <button key={k} type="button" className={(avail || session.available) === k ? "is-on" : ""} onClick={() => setAvail(k)}>
                        {l}
                      </button>
                    ))}
                  </div>
                </section>
              </div>

              <section className="bs-dcard bs-dprof">
                <div className="bs-dprof__txt">
                  <h3>📝 Your profile is {session.profilePct}% complete</h3>
                  <p className="bs-dcard__sub">Optional — complete profiles get picked by brands first{session.req?.missing?.[0] ? ` · next: ${session.req.missing[0]}` : ""}</p>
                  <span className="bs-dprof__bar">
                    <i style={{ width: `${session.profilePct}%` }} />
                  </span>
                </div>
                <Link href="/creator/profile/finish" className="bs-dprof__btn">
                  Complete profile →
                </Link>
              </section>

              <p className="bs-dhead">
                <b>📸 Instagram</b> {igRow ? `@${igRow.username} · synced ${igSynced}` : "Not connected"}
              </p>
              <div className="bs-dtiles">
                {[
                  [igRow ? fmtFollowers(igRow.followers_count) : "—", "Followers"],
                  [igRow ? fmtFollowers(igRow.media_count) : "—", "Posts"],
                  [igRow?.avg_reach ? fmtFollowers(igRow.avg_reach) : "—", "Avg reach / post"],
                  [igEng, "Engagement"],
                  ["0", "Live stories"],
                ].map(([v, l]) => (
                  <div key={l} className="bs-dtile">
                    <strong>{v}</strong>
                    <small>{l}</small>
                  </div>
                ))}
              </div>

              <p className="bs-dhead">
                <b>📣 Campaigns</b>
              </p>
              <div className="bs-dtiles">
                {[
                  [dash.open, "Open for you", "/creator/discover"],
                  [dash.paid, "💰 Paid", "/creator/discover"],
                  [dash.barter, "🎁 Barter", "/creator/discover"],
                  [dash.waiting, "Applied / waiting", "/creator/my-campaigns"],
                  [dash.running, "Running now", "/creator/my-campaigns"],
                  [dash.done, "Completed", "/creator/my-campaigns"],
                ].map(([v, l, h]) => (
                  <Link key={l} href={h} className="bs-dtile">
                    <strong>{v}</strong>
                    <small>{l}</small>
                  </Link>
                ))}
              </div>

              <div className="bs-dash__row bs-dash__row--b">
                <section className="bs-dcard">
                  <h3 className="bs-dcard__serif">
                    🔔 Latest alerts <em>· also on WhatsApp &amp; email</em>
                  </h3>
                  {alerts.length === 0 ? (
                    <p className="bs-dcard__empty">No alerts yet.</p>
                  ) : (
                    <ul className="bs-dlist">
                      {alerts.slice(0, 3).map((a) => (
                        <li key={a.id}>
                          <Link href={a.href}>
                            {a.icon} {a.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
                <section className="bs-dcard">
                  <h3 className="bs-dcard__serif">🟢 Running campaigns</h3>
                  {runningList.length === 0 ? (
                    <p className="bs-dcard__empty">Nothing running yet — apply from Campaigns.</p>
                  ) : (
                    <ul className="bs-dlist">
                      {runningList.map((m) => (
                        <li key={m.id}>
                          <Link href={`/creator/my-campaigns/${m.id}`}>{m.note}</Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              <div className="bs-dlinks">
                <Link href="/creator/settings">
                  <Settings size={14} /> Settings &amp; privacy
                </Link>
                <button type="button" onClick={() => setCookieOpen(true)}>
                  🍪 Cookie settings
                </button>
                <button type="button" className="bs-dlinks__out" onClick={signOut}>
                  <LogOut size={14} /> Sign out
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Desktop: sidekick screen ke right-bottom kone mein — wahi bolta hai, click par sheet */}
        {panel !== "rumi" && (
          <button type="button" className="bs-float" onClick={() => openRumi()} aria-label={`Ask ${sk.name}`} title={`Ask ${sk.name}`}>
            <img src={skImg} alt="" className={moodCls(skMood)} />
            <span>Ask {sk.name}</span>
          </button>
        )}

        {/* Sidekick ki baat — mobile par footer wale Rumi se, desktop par sidebar wale Rumi se (page par alag Rumi nahi) */}
        {dwellPath === pathname && !tipHidden && (pageTip || tip) && !tipGone(tipText) && (
          <div className={`bs-tip ${pathname.startsWith("/creator/messages") ? "bs-tip--msg" : ""}`} role="status">
            {/* Clarity: log tip ki line par tap kar rahe the (kuch nahi hota tha) — ab tap = kaam wala page / sidekick se baat */}
            <p
              className="bs-tip__go"
              role="button"
              tabIndex={0}
              onClick={() => (pageTip ? openRumi() : router.push(needWaOnly ? "/creator/profile/contact" : locked ? "/creator/media-kit" : "/creator/profile/finish"))}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.click()}
            >
              {pageTip ? (
                <>
                  <b>{sk.name}:</b> {pageTip.text}
                </>
              ) : (
                <>
                  <b>Tip:</b>
                  {needWaOnly ? "link WhatsApp — campaign updates come there, and it unlocks applying." : locked ? "connect Instagram — brands check real reach when you apply." : "finish your profile — brands pick complete profiles first."}
                </>
              )}
            </p>
            <button type="button" onClick={closeTip} aria-label="Close tip">
              ×
            </button>
          </div>
        )}

        {/* ---------- Mobile bottom nav ---------- */}
        <nav className="bs-bnav" aria-label="Main">
          <Link href="/creator/home" className={isActive("/creator/home") ? "is-active" : ""}>
            <span>
              <Home size={18} />
            </span>
            Home
          </Link>
          <Link href="/creator/discover" className={isActive("/creator/discover") || isActive("/creator/my-campaigns") ? "is-active" : ""}>
            <span>
              <Megaphone size={18} />
            </span>
            Campaigns
          </Link>
          <button type="button" className={`bs-bnav__rumi ${panel === "rumi" ? "is-active" : ""}`} onClick={() => (panel === "rumi" ? setPanel(null) : openRumi())}>
            <img src={skImg} alt="" className={moodCls(skMood)} />
            {sk.name}
          </button>
          <Link href="/creator/dreams" className={isActive("/creator/dreams") ? "is-active" : ""}>
            <span>
              <Star size={18} />
            </span>
            Dreams
          </Link>
          <Link href="/creator/profile" className={isActive("/creator/profile") || isActive("/creator/settings") ? "is-active" : ""}>
            <span>
              <User size={18} />
            </span>
            Profile
          </Link>
        </nav>
      </div>

      {/* ---------- Mobile menu drawer (☰) ---------- */}
      {panel === "menu" && (
        <div className="bs-drawer" role="dialog" aria-label="Menu">
          <div className="bs-drawer__head">
            <button type="button" onClick={() => setPanel(null)} aria-label="Close menu">
              ✕
            </button>
            <Logo size={19.5} />
            <span className="bs-drawer__av">{avatarImg}</span>
          </div>
          <button type="button" className="bs-drawer__search" onClick={() => setPanel("cmd")}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            Search or run a command… <kbd>⌘K</kbd>
          </button>
          <Link href={nextMove.href} className="bs-drawer__next">
            <strong>
              <span>🎯</span> Your next move
            </strong>
            <small>
              <i /> {nextMove.short}
            </small>
            <em>{nextMove.sub}</em>
          </Link>
          {DRAWER.map((g) => (
            <div key={g.group} className="bs-drawer__group">
              <p>{g.group}</p>
              {g.items.map((it) => (
                <Link key={it.href} href={it.href} className={isActive(it.href) ? "is-active" : ""}>
                  <span>{it.icon}</span> {it.label}
                </Link>
              ))}
            </div>
          ))}
          <button type="button" className="bs-rumi bs-rumi--drawer" onClick={() => openRumi()}>
            <img src={skImg} alt="" className={moodCls(skMood)} />
            <span>
              <strong>Ask {sk.name}</strong>
              <small>Help with anything</small>
            </span>
          </button>
          <button type="button" className="bs-drawer__out" onClick={signOut}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
      )}

      {/* ---------- Command bar (⌘K) ---------- */}
      {panel === "cmd" && (
        <div className="bs-cmdwrap" onClick={() => setPanel(null)}>
          <div className="bs-cmd" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Command bar">
            <input
              ref={cmdInput}
              value={cmdQ}
              onChange={(e) => {
                setCmdQ(e.target.value);
                setCmdI(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setCmdI((i) => Math.min(i + 1, cmds.length - 1));
                }
                if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setCmdI((i) => Math.max(i - 1, 0));
                }
                if (e.key === "Enter" && cmds[cmdI]) router.push(cmds[cmdI].href);
              }}
              placeholder="Jump to a module or run a command…"
              aria-label="Search"
            />
            <ul>
              {cmds.map((c, i) => {
                const Ic = c.icon;
                return (
                  <li key={c.href}>
                    <Link href={c.href} className={i === cmdI ? "is-on" : ""} onMouseEnter={() => setCmdI(i)}>
                      <Ic size={20} stroke={1.7} /> {c.label} <span>↵</span>
                    </Link>
                  </li>
                );
              })}
              {!cmds.length && <li className="bs-cmd__none">Nothing found for “{cmdQ}”</li>}
            </ul>
          </div>
        </div>
      )}

      {/* ---------- Sidekick sheet (Rumi) ---------- */}
      {panel === "rumi" && (
        <div className="bs-sheetwrap" onClick={() => setPanel(null)}>
          <aside className="bs-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`${sk.name} · Your sidekick`}>
            <i className="bs-sheet__grab" />
            <div className="bs-sheet__head">
              <img src={skImg} alt="" className={moodCls(skMood)} />
              <span>
                <strong>{sk.name} · Your sidekick</strong>
                <small>
                  <i /> Here to help
                </small>
              </span>
              <Link href="/creator/settings" className="bs-sheet__btn" aria-label="Sidekick settings">
                <Sun />
              </Link>
              <button type="button" className="bs-sheet__btn" onClick={() => setPanel(null)} aria-label="Close">
                <Close size={18} />
              </button>
            </div>
            <div className="bs-sheet__bar">
              <button type="button" className={`bs-sheet__pill ${hist ? "is-on" : ""}`} onClick={() => (hist ? setHist(null) : openHistory())}>
                🕘 {hist ? "Back to chat" : "Chats"}
              </button>
              <button type="button" className="bs-sheet__pill" onClick={clearChat}>
                ＋ New chat
              </button>
            </div>
            {hist && (
              <div className="bs-hist">
                <div className="bs-hist__top">
                  <strong>Your chats</strong>
                  <small>Saved on your account</small>
                </div>
                {histBusy && !hist.length ? (
                  <p className="bs-hist__none">Loading…</p>
                ) : hist.length ? (
                  <ul>
                    {hist.map((c) => (
                      <li key={c.id} className={curId === c.id ? "is-on" : ""}>
                        <button type="button" className="bs-hist__open" onClick={() => openChat(c.id)}>
                          <b>{c.title || "New chat"}</b>
                          <small>
                            {when(c.updated_at, now || Date.parse(c.updated_at))} · {c.n} message{c.n === 1 ? "" : "s"}
                          </small>
                        </button>
                        <button type="button" className="bs-hist__del" onClick={() => dropChat(c.id)} aria-label="Delete chat">
                          <Close size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="bs-hist__none">No saved chats yet — ask {sk.name} something and it&apos;s saved here.</p>
                )}
              </div>
            )}
            <div className="bs-sheet__body" hidden={!!hist}>
              <p className="bs-sheet__hey">Hey {session.first || "there"}! What can we tackle today?</p>
              <div className="bs-sheet__quick">
                {[
                  [Bell, "What needs my attention?"],
                  [FileText, "Help with my brief"],
                  [Megaphone, "Find campaigns for me"],
                  [LayersIc, "Improve my media kit"],
                ].map(([Ic, q]) => (
                  <button key={q} type="button" onClick={() => sendAsk(q)}>
                    <Ic size={17} stroke={1.8} /> <span>{q}</span> <ChevronRight size={14} />
                  </button>
                ))}
              </div>
              {skNext && (
                <div className="bs-sheet__next">
                  <small>✦ Next up</small>
                  <strong>{skNext.title}</strong>
                  <p>{skNext.sub}</p>
                  <Link href={skNext.href}>{skNext.label} ›</Link>
                </div>
              )}
              {chat.length === 0 && recent.length > 0 && (
                <div className="bs-recent">
                  <p>
                    <small>Recent chats</small>
                    {recent.length > 3 && (
                      <button type="button" onClick={openHistory}>
                        See all {recent.length} ›
                      </button>
                    )}
                  </p>
                  {recent.slice(0, 3).map((c) => (
                    <button key={c.id} type="button" className="bs-recent__c" onClick={() => openChat(c.id)}>
                      <b>{c.title || "Chat"}</b>
                      <small>{when(c.updated_at, now || Date.parse(c.updated_at))}</small>
                    </button>
                  ))}
                </div>
              )}
              {chat.length > 0 && (
                <div className="bs-chat">
                  {chat.map((m, i) =>
                    m.me ? (
                      <p key={i} className="is-me">
                        {m.text}
                      </p>
                    ) : (
                      <div key={i} className="bs-chat__bot">
                        {m.text && <p>{md(m.text)}</p>}
                        {(m.cards || []).map((cd) => (
                          <div key={cd.id} className="bs-chat__card">
                            <strong>{cd.title}</strong>
                            <small>
                              {[cd.brand, cd.reward, cd.deliver].filter(Boolean).join(" · ")}
                              {cd.till ? ` · till ${cd.till}` : ""}
                            </small>
                            {cd.notEligible && <em>Not eligible{cd.why ? ` — ${cd.why}` : ""}</em>}
                            <div className="bs-chat__cardbtns">
                              <Link href={`/creator/discover/${cd.id}`}>View</Link>
                              {appliedIds.has(cd.id) || cd.myStage ? (
                                <span className="is-done">Applied ✓</span>
                              ) : cd.closed || cd.notEligible ? null : confirmApply === cd.id ? (
                                <>
                                  <button type="button" className="is-go" disabled={thinking} onClick={() => doApply(cd, m.hi)}>
                                    Yes, apply
                                  </button>
                                  <button type="button" onClick={() => setConfirmApply(null)}>
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button type="button" className="is-go" onClick={() => setConfirmApply(cd.id)}>
                                  Apply
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                        {(m.links || []).length > 0 && (
                          <div className="bs-chat__links">
                            {m.links.map((l) => (
                              <Link key={l.href + l.label} href={l.href}>
                                {l.label} <ArrowRight size={11} />
                              </Link>
                            ))}
                          </div>
                        )}
                        {/* WhatsApp jaisa menu — sirf aakhri jawab ke options tap hote hain */}
                        {i === chat.length - 1 && (m.options || []).length > 0 && (
                          <div className={`bs-chat__opts ${(m.options || []).some((o) => o.d) ? "is-list" : ""}`}>
                            {m.options.map((o) => (
                              <button key={o.t} type="button" disabled={thinking} onClick={() => sendAsk(o.t)}>
                                <span>
                                  <b>{o.t}</b>
                                  {o.d && <small>{o.d}</small>}
                                </span>
                                <i aria-hidden="true">›</i>
                              </button>
                            ))}
                          </div>
                        )}
                        {i === chat.length - 1 && (m.suggest || []).length > 0 && (
                          <div className="bs-chat__sug">
                            {m.suggest.map((sg) => (
                              <button key={sg} type="button" onClick={() => sendAsk(sg)}>
                                {sg}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  )}
                </div>
              )}
              {thinking && (
                <div className="bs-chat">
                  <p className="bs-chat__typing">
                    <i />
                    <i />
                    <i />
                  </p>
                </div>
              )}
              <div ref={chatEnd} />
            </div>
            <form
              className="bs-sheet__ask"
              onSubmit={(e) => {
                e.preventDefault();
                sendAsk();
              }}
            >
              <input value={ask} onChange={(e) => setAsk(e.target.value)} placeholder={`Ask ${sk.name} anything…`} aria-label={`Ask ${sk.name}`} />
              <span className="bs-sheet__mic" aria-hidden="true">
                <Mic />
              </span>
              <button type="submit" aria-label="Send" disabled={!ask.trim() || thinking}>
                <Send size={15} />
              </button>
            </form>
          </aside>
        </div>
      )}

      {/* ---------- Cookie popup ---------- */}
      {cookieOpen && (
        <div className="bs-cookie" role="dialog" aria-label="Cookie settings">
          <div className="bs-cookie__txt">
            <strong>Cookies &amp; activity on Geek Influencer OS</strong>
            <p>
              <b>Essential</b>(always on): keeps you signed in, and a security log of sign-ins and key actions (IP address, approximate city, device) to protect your account. <b>Analytics</b>(your choice): which pages you use and time spent, so our team can improve the app and support you — measured with our own activity log, <b>Google Analytics</b>and <b>Microsoft Clarity</b>heatmaps/replays (typed details, chats and payments are hidden; no ads, no selling). We never sell your data. See our{" "}
              <a href="/privacy">Privacy Policy</a>.
            </p>
          </div>
          <div className="bs-cookie__btns">
            <button type="button" className="bs-cookie__ess" onClick={() => setCookie("essential")}>
              Essential only
            </button>
            <button type="button" className="bs-cookie__all" onClick={() => setCookie("all")}>
              Accept all
            </button>
          </div>
        </div>
      )}

      <MoodStyle />
      <style>{`
        .bs { min-height: 100vh; }

        /* ---------- Sidebar (Figma: 260px, forest image) ---------- */
        .bs-side {
          position: fixed; left: 0; top: 0; bottom: 0; z-index: 40; width: 260px;
          display: flex; flex-direction: column; justify-content: space-between;
          padding: 18px 18px 16px; color: #fbf3e2; overflow-y: auto; scrollbar-width: none;
          background:
            linear-gradient(180deg, #0f2e22 0%, rgba(15,46,34,.9) 24%, rgba(15,46,34,.25) 42%, rgba(15,46,34,0) 58%, rgba(10,34,25,.55) 80%, #0c271c 100%),
            url("/creator/forest-gate.jpg") 58% 72% / auto 115% no-repeat, #0f2e22;
        }
        .bs-side::-webkit-scrollbar { display: none; }
        .bs-logo { display: inline-flex; padding: 9px 0 0; margin-left: -2px; }
        .bs-logo .bl-word { letter-spacing: 1.1px; }
        .bs-next {
          display: flex; gap: 8px; margin-top: 44px; padding: 11px 12px 11px 14px; border-radius: 14px;
          border: 1.5px solid rgba(232,176,74,.85); background: rgba(10,34,25,.45);
        }
        .bs-next:hover { background: rgba(10,34,25,.75); }
        .bs-next__ic { width: 18px; flex-shrink: 0; font-size: 17px; line-height: 18px; }
        .bs-next__txt strong { display: block; font-family: var(--bx-serif); font-size: 15px; font-weight: 600; line-height: 18px; color: #fbf3e2; }
        .bs-next__txt small { display: block; margin-top: 0; font-family: var(--bx-serif); font-style: italic; font-size: 12px; line-height: 14px; color: #d9cdb2; }
        .bs-nav { margin-top: 0; }
        .bs-nav__label { margin: 21px 10px 5px; font-size: 10.5px; line-height: 14px; font-weight: 700; letter-spacing: 1.3px; text-transform: uppercase; color: #f6d98b; }
        .bs-nav__group { display: grid; gap: 4px; }
        .bs-nav__group:first-child .bs-nav__label { margin-top: 19px; }
        .bs-nav__item {
          position: relative; display: flex; align-items: center; gap: 15px; height: 38px; padding: 0 14px;
          border-radius: 10px; border: 1px solid transparent; font-size: 14.5px; font-weight: 500; color: #fbf3e2;
        }
        .bs-nav__item:hover { background: rgba(255,255,255,.06); }
        .bs-nav__item.is-active { background: rgba(232,176,74,.16); border-color: rgba(232,176,74,.8); font-weight: 700; }
        .bs-nav__ic { width: 16px; text-align: center; font-size: 16px; line-height: 16px; color: #c9bc98; }
        .bs-nav__item.is-active .bs-nav__ic { color: #f0cf7a; }
        .bs-nav__dot { position: absolute; left: 26px; top: 9px; width: 7px; height: 7px; border-radius: 50%; background: var(--bx-red-2); }
        .bs-side__bottom { display: grid; gap: 8px; margin-top: 20px; }
        .bs-rumi {
          display: flex; align-items: center; gap: 9px; width: 100%; height: 64px; padding: 0 8px; border-radius: 14px;
          border: 1.5px solid rgba(232,176,74,.85); background: rgba(10,34,25,.75); color: #fbf3e2; text-align: left;
        }
        .bs-rumi:hover { background: rgba(10,34,25,.95); }
        .bs-rumi img { width: 52px; height: 52px; object-fit: contain; }
        .bs-rumi strong { display: block; font-family: var(--bx-serif); font-size: 16px; line-height: 20px; font-weight: 600; }
        .bs-rumi small { display: block; font-family: var(--bx-serif); font-style: italic; font-size: 12px; line-height: 15px; color: #d9cdb2; }
        .bs-me { display: flex; align-items: center; gap: 10px; height: 54px; padding: 0 11px; border-radius: 14px; border: 1px solid rgba(232,176,74,.45); background: rgba(10,34,25,.75); font-size: 13.5px; font-weight: 900; color: #fbf3e2; }
        .bs-me img, .bs-me .bs-avatar__c { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; flex-shrink: 0; border: 1.5px solid rgba(232,176,74,.8); }
        .bs-me span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .bs-me .bs-me__sk { object-fit: contain; background: radial-gradient(circle, #fbe9c6, #e8c98c); padding: 2px; }

        /* ---------- Main + top bar ---------- */
        .bs-main { margin-left: 260px; min-height: 100vh; display: flex; flex-direction: column; }
        .bs-top {
          position: sticky; top: 0; z-index: 30; height: 66px;
          background: #f5e9cf; border-bottom: 1px solid #e3d2ac;
        }
        .bs-burger, .bs-mlogo { display: none; }
        .bs-search {
          position: absolute; top: 14px; left: calc(50% - 313px); display: flex; align-items: center; gap: 4px; width: 520px; height: 38px; padding: 0 14px;
          border-radius: 999px; border: 1px solid #d9c49a; background: #fffaef; color: #8a7a5a; font-size: 14px; font-weight: 400; text-align: left;
        }
        .bs-search span { font-size: 13px; }
        .bs-top__right { position: absolute; right: 26px; top: 11px; display: flex; align-items: center; gap: 12px; }
        .bs-pop { position: relative; }
        .bs-bell { position: relative; width: 38px; height: 38px; border-radius: 50%; border: 1px solid #d9c49a; background: #fffaef; display: grid; place-items: center; color: #14231a; }
        .bs-bell.is-on { border-color: var(--bx-gold); }
        .bs-bell i { position: absolute; top: 8px; right: 9px; width: 8px; height: 8px; border-radius: 50%; background: var(--bx-red-2); border: 1.5px solid #fffaef; }
        .bs-avatar { width: 44px; height: 44px; padding: 0; border-radius: 50%; border: 2px solid #c79a3c; background: #fffaf0; overflow: hidden; }
        .bs-avatar.is-on { box-shadow: 0 0 0 3px rgba(232,176,74,.35); }
        .bs-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .bs-avatar__c { display: grid; place-items: center; width: 100%; height: 100%; border-radius: 50%; background: var(--bx-gold); font-family: var(--bx-serif); font-weight: 700; font-size: 18px; color: var(--bx-ink); }

        /* Notifications */
        .bs-alerts {
          position: absolute; right: -12px; top: calc(100% + 17px); z-index: 50; width: 390px; padding: 18px 18px 20px;
          background: #fff4dd; border: 1px solid #e3cfa3; border-radius: 18px;
          box-shadow: 0 24px 50px -24px rgba(40,25,5,.55); animation: bxPop .18s ease;
        }
        .bs-alerts__head { display: flex; align-items: center; gap: 12px; }
        .bs-alerts__head strong { flex: 1; font-family: var(--bx-serif); font-size: 22px; line-height: 27px; font-weight: 600; color: #14231a; }
        .bs-alerts__head button { border: 0; background: none; padding: 0; font-size: 13px; font-weight: 700; color: #2a9d8f; }
        .bs-alerts__all { display: inline-flex; align-items: center; height: 30px; padding: 0 12px; border-radius: 999px; background: #f1e3c3; font-size: 12px; font-weight: 700; color: #14231a; }
        .bs-alerts__empty { margin: 30px 0 4px; text-align: center; font-family: var(--bx-serif); font-style: italic; font-size: 14px; line-height: 17px; color: #6f6250; }
        .bs-alerts ul { list-style: none; margin: 14px 0 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; }
        .bs-alerts li a { display: flex; align-items: center; gap: 10px; padding: 9px; border-radius: 12px; }
        .bs-alerts li a:hover { background: #f3e6c8; }
        .bs-alerts li.is-unread a { background: #f6e6c2; }
        .bs-alerts__ic { width: 32px; height: 32px; flex-shrink: 0; border-radius: 10px; background: #fffaf0; display: grid; place-items: center; font-size: 15px; }
        .bs-alerts__body { flex: 1; min-width: 0; }
        .bs-alerts__body strong { display: block; font-size: 13px; font-weight: 700; }
        .bs-alerts__body small { display: block; font-size: 11.5px; color: var(--bx-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .bs-alerts__time { font-size: 11px; color: var(--bx-muted); white-space: nowrap; }

        .bs-content { width: 100%; max-width: 1400px; padding: 28px 34px 56px 22px; flex: 1; }

        /* Avatar → dashboard panel */
        .bs-dash {
          position: fixed; left: 260px; right: 0; top: 66px; bottom: 0; z-index: 28; overflow-y: auto;
          background: url("/creator/parchment.jpg") center / cover fixed, var(--bx-paper); animation: bxFade .15s ease;
        }
        .bs-dash__in { max-width: 1400px; padding: 26px 34px 40px 22px; }
        .bs-dash__row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        .bs-dcard { padding: 14px 16px; border-radius: 16px; background: rgba(28,58,40,.88); border: 1px solid rgba(232,176,74,.45); color: #fbf3e2; }
        .bs-dcard h3 { font-size: 16px; line-height: 21px; font-weight: 700; }
        .bs-dcard__serif { font-family: var(--bx-serif); font-size: 15px !important; font-weight: 600 !important; display: flex; justify-content: space-between; gap: 10px; }
        .bs-dcard__serif em { font-style: normal; font-family: var(--bx-serif); font-weight: 400; font-size: 12px; color: #d9cdb2; }
        .bs-dcard__sub { margin: 1px 0 0; font-size: 12px; line-height: 16px; color: #d9cdb2; }
        .bs-dcard__empty { margin: 14px 0 4px; font-size: 13px; line-height: 1.45; color: #e3d8bd; }
        .bs-dcard--of { display: flex; align-items: center; padding: 12px 14px; }
        .bs-dof { flex: 1; display: flex; align-items: center; gap: 10px; min-height: 56px; padding: 6px 14px 6px 10px; border-radius: 999px; background: #fbf0db; }
        .bs-dof img, .bs-dof .bs-avatar__c { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; }
        .bs-dof__txt { flex: 1; min-width: 0; }
        .bs-dof__txt small { display: block; font-size: 11px; line-height: 12.7px; letter-spacing: .4px; text-transform: uppercase; color: #6b5a3a; }
        .bs-dof__txt strong { display: block; font-size: 14px; line-height: 16.1px; font-weight: 700; color: #14231a; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .bs-dof__add { flex-shrink: 0; display: inline-flex; align-items: center; height: 40px; padding: 0 18px; border-radius: 999px; border: 1px solid #c9b38a; background: #fffaef; font-family: var(--bx-jak); font-size: 14px; font-weight: 700; color: #14231a; }
        .bs-avail { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
        .bs-avail button { height: 34px; padding: 0 13px; border-radius: 999px; border: 0; background: #f6ead2; font-size: 13px; font-weight: 700; color: #14231a; }
        .bs-avail button.is-on { box-shadow: 0 0 0 2px #e8b04a; }
        .bs-dprof { display: flex; align-items: center; gap: 16px; margin-top: 14px; padding: 18px; }
        .bs-dprof__txt { flex: 1; min-width: 0; }
        .bs-dprof__bar { display: block; height: 8px; margin-top: 12px; border-radius: 6px; background: rgba(255,255,255,.12); overflow: hidden; }
        .bs-dprof__bar i { display: block; height: 100%; border-radius: inherit; background: #2f9b5a; }
        .bs-dprof__btn { flex-shrink: 0; display: inline-flex; align-items: center; height: 38px; padding: 0 18px; border-radius: 999px; background: #123524; font-family: var(--bx-jak); font-size: 14px; font-weight: 700; color: #fbf3e2; }
        .bs-dhead { margin: 18px 0 10px; font-family: var(--bx-serif); font-size: 13px; color: #8a7a5a; }
        .bs-dhead b { font-size: 15px; font-weight: 600; color: #14231a; margin-right: 2px; }
        .bs-dtiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(148px, 150px)); gap: 13px; }
        .bs-dtile { display: block; padding: 14px 15px 12px; border-radius: 14px; background: #fbf0db; border: 1px solid #e6d3ab; }
        .bs-dtile strong { display: block; font-family: var(--bx-serif); font-size: 26px; line-height: 32px; font-weight: 700; color: #14231a; }
        .bs-dtile small { display: block; margin-top: 4px; font-size: 12px; font-weight: 600; color: #7a6a4a; }
        .bs-dash__row--b { margin-top: 18px; grid-template-columns: 1.5fr 1fr; }
        .bs-dlist { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 8px; font-size: 13px; }
        .bs-dlist a { color: #e9dfc7; }
        .bs-dlist a:hover { color: #fff; text-decoration: underline; }
        .bs-dlinks { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
        .bs-dlinks a, .bs-dlinks button { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 14px; border-radius: 999px; border: 1px solid #d9c49a; background: #fffaef; font-size: 13px; font-weight: 700; color: #14231a; }
        .bs-dlinks__out { color: var(--bx-red) !important; }

        .bs-bnav { display: none; }
        /* Page ke apne Rumi bubble chhupa — shell ka sidekick hi bolta hai */
        .bs .rt-page { display: none !important; }
        /* Desktop: sidebar wala Ask card hata — sidekick right corner mein */
        .bs-rumi--side { display: none !important; }
        .bs-float {
          position: fixed; right: 26px; bottom: 22px; z-index: 46; display: flex; flex-direction: column; align-items: center; gap: 2px;
          border: 0; background: none; padding: 0; cursor: pointer;
        }
        .bs-float img { width: 92px; height: 92px; object-fit: contain; filter: drop-shadow(0 10px 14px rgba(40,25,5,.45)); }
        .bs-float span {
          padding: 3px 10px; border-radius: 999px; background: #123524; border: 1px solid rgba(232,176,74,.7);
          color: #fbf3e2; font-family: var(--bx-serif); font-size: 12.5px; font-weight: 600; white-space: nowrap;
        }
        .bs-float:hover img { transform: scale(1.06); }
        /* Desktop: bubble right wale sidekick se nikalta hai */
        .bs-tip {
          position: fixed; right: 132px; bottom: 74px; z-index: 45; display: flex; align-items: flex-start; gap: 8px; max-width: 300px;
          padding: 11px 12px 11px 16px; border-radius: 16px; background: #fff8e6; border: 1.5px solid #e8b04a;
          box-shadow: 0 14px 30px -16px rgba(0,0,0,.6); animation: bxPop .2s ease;
        }
        .bs-tip::before { content: ""; position: absolute; right: -8px; bottom: 18px; width: 13px; height: 13px; background: #fff8e6; border-right: 1.5px solid #e8b04a; border-top: 1.5px solid #e8b04a; transform: rotate(45deg); }
        /* Messages par neeche send button hai — bubble upar header ke paas (sidekick bhi upar) */
        @media (min-width: 768px) {
          .bs-tip--msg { bottom: auto; top: 86px; right: 24px; }
          .bs-tip--msg::before { display: none; }
        }
        .bs-tip p { flex: 1; margin: 0; font-family: var(--bx-serif); font-style: italic; font-size: 13.5px; line-height: 18.2px; color: #14231a; }
        .bs-tip__go { cursor: pointer; }
        .bs-tip b { margin-right: 3px; font-style: normal; font-weight: 700; color: #b8452f; }
        .bs-tip button { border: 0; background: none; color: #8a7a5a; padding: 0 2px; font-family: var(--bx-jak); font-size: 20px; line-height: 18px; }

        /* Command bar */
        .bs-cmdwrap { position: fixed; inset: 0; z-index: 100; background: rgba(60,58,40,.38); backdrop-filter: blur(2px); animation: bxFade .15s ease; }
        .bs-cmd { position: absolute; left: calc(50% - 280px); top: 108px; width: 560px; border-radius: 16px; background: #fbf3e2; border: 1px solid #e8b04a; overflow: hidden; box-shadow: 0 30px 80px -30px rgba(0,0,0,.55); animation: bxPop .18s ease; }
        .bs-cmd input { width: 100%; height: 58px; padding: 0 20px; border: 0; border-bottom: 1px solid #e8d6b0; background: none; outline: none; font-size: 16px; color: #14231a; }
        .bs-cmd input::placeholder { color: #757575; }
        .bs-cmd ul { list-style: none; margin: 0; padding: 0; max-height: 362px; overflow-y: auto; }
        .bs-cmd li a { display: flex; align-items: center; gap: 13px; height: 52.5px; padding: 0 22px; font-size: 14px; font-weight: 600; color: #14231a; }
        .bs-cmd li a span { margin-left: auto; font-size: 11px; color: #6b5a3a; }
        .bs-cmd li a.is-on { background: #f6e6c4; }
        .bs-cmd__none { padding: 16px; text-align: center; font-size: 13px; color: var(--bx-muted); }

        /* Sidekick sheet (desktop: right panel) */
        .bs-sheetwrap { position: fixed; inset: 0; z-index: 90; }
        .bs-sheet {
          position: absolute; right: 0; top: 0; bottom: 0; width: 410px; display: flex; flex-direction: column;
          background: #143a29; color: #fbf3e2; box-shadow: -20px 0 40px -20px rgba(0,0,0,.4); animation: bsIn .22s ease;
        }
        @keyframes bsIn { from { transform: translateX(30px); opacity: 0; } to { transform: none; opacity: 1; } }
        .bs-sheet__grab { display: none; }
        .bs-sheet__head { display: flex; align-items: center; gap: 10px; padding: 12px 18px 0 24px; }
        .bs-sheet__head img { width: 62px; height: 52px; object-fit: contain; padding-right: 10px; border-right: 1px solid rgba(232,176,74,.45); box-sizing: content-box; }
        .bs-sheet__head span { flex: 1; min-width: 0; }
        .bs-sheet__head strong { display: block; font-family: var(--bx-serif); font-size: 16px; line-height: 20px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .bs-sheet__head small { display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: #d9cdb2; }
        .bs-sheet__head small i { width: 7px; height: 7px; border-radius: 50%; background: #3ddc84; }
        .bs-sheet__btn { width: 36px; height: 36px; border-radius: 50%; border: 0; background: none; display: grid; place-items: center; color: #fbf3e2; }
        .bs-sheet__btn:hover { background: rgba(255,255,255,.08); }
        .bs-sheet__bar { display: flex; gap: 8px; padding: 10px 18px 2px 24px; }
        .bs-hist__top small { font-size: 11.5px; color: #d9cdb2; }
        .bs-sheet__pill { height: 30px; padding: 0 11px; border-radius: 999px; border: 1px solid rgba(232,176,74,.55); background: none; color: #fbf3e2; font-size: 12px; font-weight: 700; white-space: nowrap; cursor: pointer; }
        .bs-sheet__pill:hover, .bs-sheet__pill.is-on { background: #e8b04a; border-color: #e8b04a; color: #143a29; }
        .bs-recent { margin-top: 14px; display: grid; gap: 6px; }
        .bs-recent p { display: flex; align-items: center; justify-content: space-between; margin: 0 0 2px; }
        .bs-recent p small { font-size: 11px; font-weight: 700; letter-spacing: .6px; text-transform: uppercase; color: #e8b04a; }
        .bs-recent p button { border: 0; background: none; color: #d9cdb2; font-size: 12px; text-decoration: underline; cursor: pointer; }
        .bs-recent__c { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,.1); background: rgba(255,255,255,.06); color: #fbf3e2; text-align: left; cursor: pointer; }
        .bs-recent__c:hover { border-color: #e8b04a; }
        .bs-recent__c b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; }
        .bs-recent__c small { flex: 0 0 auto; font-size: 11.5px; color: #d9cdb2; }
        .bs-hist { flex: 1; overflow-y: auto; padding: 16px 18px; }
        .bs-hist__top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
        .bs-hist__top strong { font-family: var(--bx-serif); font-size: 16px; font-weight: 600; }
        .bs-hist__top button { padding: 7px 12px; border-radius: 999px; border: 0; background: #e8b04a; color: #143a29; font-size: 12.5px; font-weight: 700; cursor: pointer; }
        .bs-hist ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
        .bs-hist li { display: flex; align-items: center; gap: 4px; border-radius: 12px; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.08); }
        .bs-hist li.is-on { border-color: #e8b04a; }
        .bs-hist__open { flex: 1; min-width: 0; display: grid; gap: 2px; padding: 11px 12px; border: 0; background: none; color: #fbf3e2; text-align: left; cursor: pointer; }
        .bs-hist__open b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13.5px; }
        .bs-hist__open small { font-size: 11.5px; color: #d9cdb2; }
        .bs-hist__del { flex: 0 0 34px; height: 34px; margin-right: 6px; border-radius: 50%; border: 0; background: none; color: #d9cdb2; display: grid; place-items: center; cursor: pointer; }
        .bs-hist__del:hover { background: rgba(224,83,61,.25); color: #fff; }
        .bs-hist__none { margin: 18px 0; font-size: 13px; color: #d9cdb2; text-align: center; }
        .bs-sheet__body { flex: 1; overflow-y: auto; padding: 18px 15px 16px 25px; }
        .bs-sheet__hey { margin: 0 auto 13px; width: fit-content; padding: 9px 26px; border-radius: 999px; background: #f7e8c8; color: #2a1e14; font-family: var(--bx-serif); font-size: 14.5px; line-height: 18px; text-align: center; }
        .bs-sheet__quick { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
        .bs-sheet__quick button { display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 7px 12px 7px 14px; border: 1px solid #e3cfa3; border-radius: 12px; background: #f7e8c8; color: #2a1e14; font-size: 12.5px; line-height: 15.6px; font-weight: 700; text-align: left; }
        .bs-sheet__quick button span { flex: 1; }
        .bs-sheet__quick button svg:last-child { flex-shrink: 0; }
        .bs-sheet__next { margin-top: 13px; padding: 14px 15px 14px; border-radius: 16px; background: #f7e8c8; border: 1px solid #e3cfa3; color: #2a1e14; }
        .bs-sheet__next small { font-size: 11px; font-weight: 700; letter-spacing: .7px; text-transform: uppercase; color: #8a5e12; }
        .bs-sheet__next strong { display: block; margin-top: 4px; font-family: var(--bx-serif); font-size: 17px; line-height: 21px; font-weight: 600; }
        .bs-sheet__next p { margin: 2px 0 12px; font-size: 12.5px; color: #5a4a3a; }
        .bs-sheet__next a { display: inline-flex; align-items: center; height: 32px; padding: 0 18px; border-radius: 999px; background: #123524; color: #fbf3e2; font-size: 13px; font-weight: 700; }
        .bs-chat { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; }
        .bs-chat p { margin: 0; max-width: 88%; padding: 9px 12px; border-radius: 14px; background: rgba(255,255,255,.1); font-size: 13px; line-height: 1.45; }
        .bs-chat p.is-me { align-self: flex-end; background: var(--bx-gold); color: var(--bx-ink); font-weight: 600; }
        .bs-chat__bot { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; max-width: 92%; }
        .bs-chat__bot > p { max-width: 100%; }
        .bs-chat__ln { display: block; }
        .bs-chat__clear { align-self: center; border: 0; background: none; color: #d9cdb2; font-size: 11px; text-decoration: underline; cursor: pointer; }
        .bs-chat__card { width: 100%; padding: 10px 12px; border-radius: 14px; background: rgba(255,255,255,.14); display: flex; flex-direction: column; gap: 3px; }
        .bs-chat__card strong { font-size: 13.5px; }
        .bs-chat__card small { font-size: 11.5px; color: #e6dcc6; line-height: 1.35; }
        .bs-chat__card em { font-size: 11.5px; color: #f3b4a2; font-style: normal; }
        .bs-chat__cardbtns { display: flex; gap: 8px; margin-top: 6px; align-items: center; flex-wrap: wrap; }
        .bs-chat__cardbtns a, .bs-chat__cardbtns button { margin: 0 !important; height: 30px; padding: 0 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,.35); background: none; color: #fbf3e2 !important; font-size: 12px; font-weight: 700; text-decoration: none !important; display: inline-flex; align-items: center; cursor: pointer; }
        .bs-chat__cardbtns .is-go { background: var(--bx-gold); border-color: var(--bx-gold); color: var(--bx-ink) !important; }
        .bs-chat__cardbtns .is-done { font-size: 12px; font-weight: 700; color: #b9e3c6; }
        .bs-chat__links { display: flex; flex-wrap: wrap; gap: 4px 10px; }
        .bs-chat__links a { margin-left: 0 !important; }
        .bs-chat__sug { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
        .bs-chat__opts { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 2px; max-width: 92%; }
        .bs-chat__opts button { display: inline-flex; align-items: center; gap: 8px; padding: 7px 12px; border-radius: 999px; border: 1px solid rgba(232,176,74,.7); background: rgba(232,176,74,.12); color: #fbf3e2; font-family: var(--bx-jak); font-size: 12.5px; text-align: left; cursor: pointer; }
        .bs-chat__opts button:disabled { opacity: .5; }
        .bs-chat__opts b { font-weight: 700; }
        .bs-chat__opts i { font-style: normal; color: #f6d98b; }
        .bs-chat__opts.is-list { flex-direction: column; flex-wrap: nowrap; gap: 0; overflow: hidden; border-radius: 14px; border: 1px solid rgba(232,176,74,.45); background: rgba(10,34,25,.35); }
        .bs-chat__opts.is-list button { width: 100%; justify-content: space-between; padding: 10px 12px; border: 0; border-bottom: 1px solid rgba(251,243,226,.1); border-radius: 0; background: none; }
        .bs-chat__opts.is-list button:last-child { border-bottom: 0; }
        .bs-chat__opts.is-list span { display: grid; gap: 2px; min-width: 0; }
        .bs-chat__opts.is-list small { font-size: 11.5px; color: rgba(251,243,226,.7); }
        .bs-chat__sug button { border: 1px solid rgba(232,176,74,.6); background: none; color: #f6d98b; border-radius: 999px; padding: 5px 11px; font-size: 12px; cursor: pointer; }
        .bs-chat__typing { display: inline-flex !important; gap: 4px; }
        .bs-chat__typing i { width: 6px; height: 6px; border-radius: 50%; background: #e6dcc6; animation: bsdot 1s infinite ease-in-out; }
        .bs-chat__typing i:nth-child(2) { animation-delay: .15s; }
        .bs-chat__typing i:nth-child(3) { animation-delay: .3s; }
        @keyframes bsdot { 0%, 80%, 100% { opacity: .3; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-3px); } }
        .bs-chat a { display: inline-flex; align-items: center; gap: 3px; margin-left: 6px; font-weight: 700; color: var(--bx-gold-2); text-decoration: underline; }
        .bs-sheet__ask { display: flex; align-items: center; gap: 8px; margin: 0 14px 14px 25px; height: 44px; padding: 0 5px 0 16px; border-radius: 999px; background: #f7e8c8; color: #2a1e14; }
        .bs-sheet__ask input { flex: 1; min-width: 0; height: 34px; border: 0; outline: none; background: none; font-family: var(--bx-serif); font-style: italic; font-size: 13.5px; color: #2a1e14; }
        .bs-sheet__ask input::placeholder { color: #6a5a4a; }
        .bs-sheet__mic { display: grid; place-items: center; color: #2a1e14; }
        .bs-sheet__ask button { width: 32px; height: 32px; border-radius: 50%; border: 0; background: #123524; color: #fbf3e2; display: grid; place-items: center; }
        .bs-sheet__ask button:disabled { opacity: .8; }

        /* Cookie (desktop: bottom bar) */
        .bs-cookie {
          position: fixed; left: 260px; right: 0; bottom: 0; z-index: 110; display: flex; align-items: center; gap: 40px;
          min-height: 140px; padding: 18px 34px 18px 22px; background: #fbf0dc; border-top: 1px solid #e3cfa3;
          box-shadow: 0 -16px 40px -24px rgba(0,0,0,.35); animation: bxFade .2s ease;
        }
        .bs-cookie__txt { flex: 1; max-width: 620px; }
        .bs-cookie__txt strong { display: block; font-size: 14px; line-height: 18px; font-weight: 700; color: #14231a; }
        .bs-cookie__txt p { margin: 2px 0 0; font-size: 13px; line-height: 17.5px; color: #6b5a3a; }
        .bs-cookie__txt b { font-size: 14px; font-weight: 700; }
        .bs-cookie__txt a { font-weight: 600; color: #103b2a; }
        .bs-cookie__btns { display: flex; gap: 11px; flex-shrink: 0; margin-left: auto; margin-right: 170px; }
        .bs-cookie__ess, .bs-cookie__all { height: 40px; padding: 0 16px; border-radius: 12px; font-size: 13px; font-weight: 700; }
        .bs-cookie__ess { border: 1px solid #e3cfa3; background: #fbf0dc; color: #14231a; }
        .bs-cookie__all { border: 0; background: #123524; color: #fff; }

        /* Drawer (mobile) */
        .bs-drawer {
          position: fixed; inset: 0; z-index: 95; overflow-y: auto; padding: 0 16px 24px; color: #fbf3e2;
          background: linear-gradient(180deg, rgba(10,34,25,.9) 0%, rgba(10,34,25,.55) 45%, rgba(10,34,25,.75) 75%, rgba(10,34,25,.95) 100%), url("/creator/forest-gate.jpg") center 60% / cover, #0f2e22;
          animation: bxFade .18s ease;
        }
        .bs-drawer__head { position: relative; display: flex; align-items: center; justify-content: center; height: 64px; }
        .bs-drawer__head button { position: absolute; left: 10px; border: 0; background: none; color: #fbf3e2; font-size: 22px; line-height: 29px; padding: 0; }
        .bs-drawer__av { position: absolute; right: -6px; width: 44px; height: 44px; border-radius: 50%; border: 2px solid #c79a3c; overflow: hidden; }
        .bs-drawer__av img { width: 100%; height: 100%; object-fit: cover; }
        .bs-drawer__search { display: flex; align-items: center; gap: 10px; width: 100%; height: 42px; margin-top: 10px; padding: 0 14px 0 18px; border-radius: 14px; border: 1px solid rgba(232,176,74,.6); background: rgba(10,34,25,.65); color: #d9cdb2; font-family: Inter, var(--bx-sans); font-size: 13px; font-weight: 500; }
        .bs-drawer__search kbd { margin-left: auto; font-family: var(--bx-sans); font-size: 10.5px; font-weight: 600; padding: 3px 6px; border-radius: 6px; background: rgba(255,255,255,.14); color: #d9cdb2; }
        .bs-drawer__next { display: block; margin-top: 14px; padding: 12px 18px 14px; border-radius: 16px; border: 1.5px solid rgba(232,176,74,.85); background: rgba(10,34,25,.6); }
        .bs-drawer__next strong { display: flex; align-items: center; gap: 8px; font-family: var(--bx-serif); font-size: 18px; line-height: 22px; font-weight: 600; }
        .bs-drawer__next small { display: flex; align-items: center; gap: 8px; margin-top: 6px; font-size: 13.5px; font-weight: 700; }
        .bs-drawer__next small i { width: 8px; height: 8px; border-radius: 50%; background: var(--bx-red-2); }
        .bs-drawer__next em { display: block; padding-left: 16px; font-style: normal; font-size: 13px; color: #d9cdb2; }
        .bs-drawer__group p { margin: 22px 10px 10px; font-size: 10.5px; font-weight: 700; letter-spacing: 1.3px; text-transform: uppercase; color: #f6d98b; }
        .bs-drawer__group a { display: flex; align-items: center; gap: 15px; height: 44px; margin-bottom: 4px; padding: 0 14px; border-radius: 12px; font-size: 14.5px; font-weight: 500; background: rgba(255,255,255,.04); }
        .bs-drawer__group a span { width: 16px; font-size: 16px; color: #c9bc98; }
        .bs-drawer__group a.is-active { background: rgba(255,255,255,.09); font-weight: 700; }
        .bs-rumi--drawer { margin-top: 22px; height: 64px; padding: 0 12px; }
        .bs-drawer__out { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; height: 44px; margin-top: 10px; border-radius: 12px; border: 1px solid rgba(255,255,255,.18); background: none; color: #ffb4a0; font-weight: 700; }

        /* ---------- Tablet ---------- */
        @media (max-width: 1180px) { .bs-search { left: 22px; width: min(520px, calc(100% - 160px)); } }
        @media (max-width: 1023px) {
          .bs-side { width: 76px; padding: 14px 10px; align-items: center; }
          .bs-side__top, .bs-side__bottom { width: 100%; display: flex; flex-direction: column; align-items: center; }
          .bs-logo { transform: scale(.62); transform-origin: center; margin: -4px -30px; }
          .bs-next { justify-content: center; padding: 9px; margin-top: 14px; }
          .bs-next__txt, .bs-nav__label, .bs-nav__txt, .bs-rumi span, .bs-me span:last-child { display: none; }
          .bs-nav { width: 100%; }
          .bs-nav__group { padding-top: 8px; margin-top: 8px; border-top: 1px solid rgba(255,255,255,.08); }
          .bs-nav__item { justify-content: center; padding: 0; height: 42px; }
          .bs-nav__ic { font-size: 17px; width: auto; }
          .bs-nav__dot { left: auto; right: 14px; }
          .bs-rumi, .bs-me { justify-content: center; padding: 6px; height: auto; }
          .bs-main { margin-left: 76px; }
          .bs-dash, .bs-cookie { left: 76px; }
          .bs-content, .bs-dash__in { padding-left: 20px; padding-right: 20px; }
          .bs-search { left: 20px; }
          .bs-top__right { right: 20px; }
          .bs-cookie__btns { margin-right: 0; }
          .bs-cmd { left: calc(50% - 280px); }
        }

        /* ---------- Mobile: header + footer fixed ---------- */
        @media (max-width: 767px) {
          .bs-side { display: none; }
          .bs-main { margin-left: 0; }
          .bs--forest { background: linear-gradient(180deg, rgba(10,34,25,.35), rgba(10,34,25,.55)), url("/creator/forest-gate.jpg") center 30% / cover fixed, #0f2e22; }
          .bs-top {
            position: fixed; left: 0; right: 0; top: 0; height: 64px;
            background: linear-gradient(180deg, rgba(10,34,25,.15), rgba(10,34,25,.35)), url("/creator/forest-gate.jpg") 45% 44% / 120% auto, #0f2e22;
            border-bottom: 1px solid rgba(232,176,74,.25);
          }
          .bs-burger { display: grid; place-items: center; position: absolute; left: 14px; top: 13px; width: 38px; height: 38px; border: 0; background: none; color: #fbf3e2; font-size: 20px; }
          .bs-mlogo { display: inline-flex; position: absolute; left: 50%; top: 22px; transform: translateX(-50%); }
          .bs-mlogo .bl-word { letter-spacing: 1.2px; }
          .bs-search { display: none; }
          .bs-bell { width: 34px; height: 34px; border-color: rgba(232,176,74,.55); background: rgba(10,34,25,.45); color: #fbf3e2; }
          .bs-bell i { top: 6px; right: 7px; border-color: #10301f; }
          .bs-top__right { gap: 8px; }
          .bs-top__right { right: 10px; top: 10px; }
          .bs-content { padding: 78px 16px 104px; }
          /* Clarity: Pip ki tip page ke neeche wale card / button ko dhak leti thi — tip ho to neeche itni jagah ki sab upar scroll ho jaye */
          .bs--tip .bs-content { padding-bottom: 230px; }
          .bs-alerts { position: fixed; left: 18px; right: 18px; top: 68px; width: auto; padding: 16px 18px 18px; }
          .bs-alerts__head { gap: 10px; }
          .bs-alerts__empty { margin-top: 24px; padding: 0 20px; }
          .bs-dash { left: 0; top: 64px; bottom: 78px; background: transparent; }
          .bs--paper .bs-dash { background: url("/creator/parchment.jpg") center / cover fixed, var(--bx-paper); }
          .bs--forest .bs-dash { background: linear-gradient(180deg, rgba(10,34,25,.45), rgba(10,34,25,.65)), url("/creator/forest-gate.jpg") center 30% / cover fixed, #0f2e22; }
          .bs-dash__in { padding: 16px 16px 120px; }
          .bs-dash__row { grid-template-columns: 1fr; }
          .bs-dcard--of { padding: 12px; }
          .bs-dof { flex-wrap: wrap; border-radius: 18px; padding: 10px 10px 10px 14px; row-gap: 6px; }
          .bs-dof__add { margin-left: auto; }
          .bs-dprof { flex-direction: column; align-items: flex-start; }
          .bs-dhead { color: #6f6250; }
          .bs--forest .bs-dhead { color: #c9bc98; }
          .bs--forest .bs-dhead b { color: #f4e8ce; }
          .bs-dtiles { grid-template-columns: 1fr 1fr; gap: 13px; }
          .bs-dtile { padding: 14px 16px; }
          .bs-avail { gap: 6px; flex-wrap: nowrap; }
          .bs-avail button { padding: 0 11px; white-space: nowrap; }

          .bs-bnav {
            position: fixed; left: 0; right: 0; bottom: 0; z-index: 35; display: grid; grid-template-columns: repeat(5, 1fr); align-items: end;
            height: 78px; padding: 0 0 calc(15px + env(safe-area-inset-bottom)); background: #10301f; border-top: 1px solid rgba(232,176,74,.3);
          }
          .bs-bnav a, .bs-bnav button { display: flex; flex-direction: column; align-items: center; gap: 6px; border: 0; background: none; font-size: 13px; line-height: 17px; font-weight: 400; color: #f3e6c8; }
          .bs-bnav a span { width: 48px; height: 34px; border-radius: 10px; display: grid; place-items: center; border: 1.5px solid transparent; color: #f3e6c8; }
          .bs-bnav a.is-active span { border-color: rgba(232,176,74,.85); background: rgba(232,176,74,.12); }
          .bs-bnav__rumi img { width: 66px; height: 66px; margin-top: -40px; margin-bottom: -4px; padding: 3px; border-radius: 50%; object-fit: contain; background: radial-gradient(circle, #2c5c42 0%, #163d2b 75%); border: 3px solid #e8b04a; box-shadow: 0 0 0 2px #10301f, 0 6px 14px -4px rgba(0,0,0,.6); }
          .bs-bnav__rumi.is-active { color: #f6d98b !important; font-weight: 700 !important; }

          .bs-tip {
            position: fixed; left: 46px; right: 46px; bottom: 120px; z-index: 34; display: flex; align-items: center; gap: 10px;
            padding: 12px 14px 12px 16px; border-radius: 14px; background: #fff8e6; border: 1.5px solid #e8b04a;
            box-shadow: 0 14px 30px -16px rgba(0,0,0,.6); animation: bxPop .2s ease;
          }
          .bs-tip { max-width: none; align-items: center; }
          .bs-float { display: none; }
          .bs-tip::before { left: 50%; right: auto; bottom: -8px; margin-left: -6px; border: 0; border-right: 1.5px solid #e8b04a; border-bottom: 1.5px solid #e8b04a; }
          .bs-tip p { flex: 1; margin: 0; font-family: var(--bx-serif); font-style: italic; font-size: 13.5px; line-height: 18.2px; color: #14231a; }
          .bs-tip b { margin-right: 3px; font-style: normal; font-weight: 700; color: #b8452f; }
          .bs-tip button { align-self: flex-start; border: 0; background: none; color: #8a7a5a; padding: 0 2px; font-family: var(--bx-jak); font-size: 20px; line-height: 20px; }

          .bs-cmdwrap { background: rgba(10,25,18,.45); }
          .bs-cmd { left: 0; right: 0; top: 100px; width: auto; border-radius: 16px; }
          .bs-cmd li a { padding: 0 20px; }

          .bs-sheetwrap { bottom: 0; z-index: 120; background: rgba(10,25,18,.45); }
          .bs-sheet {
            left: 0; right: 0; top: auto; bottom: 0; width: auto; height: 100dvh; max-height: 100dvh;
            padding-top: env(safe-area-inset-top); padding-bottom: env(safe-area-inset-bottom);
            border-radius: 0; border: 0; animation: bsUp .22s ease;
          }
          .bs-sheet__head { align-items: center !important; }
          .bs-sheet__head strong { font-size: 15px; }
          .bs-sheet__bar { padding: 8px 12px 0; }
          .bs-hist { padding: 14px 12px; }
          @keyframes bsUp { from { transform: translateY(30px); opacity: 0; } to { transform: none; opacity: 1; } }
          .bs-sheet__grab { display: block; width: 46px; height: 4px; margin: 8px auto 0; border-radius: 4px; background: rgba(251,243,226,.5); }
          .bs-sheet__head { padding: 6px 10px 0 14px; align-items: flex-start; }
          .bs-sheet__head img { width: 58px; height: 50px; border-right: 0; padding-right: 0; }
          .bs-sheet__body { padding: 14px 12px 12px; }
          .bs-sheet__hey { font-size: 14px; padding: 9px 18px; }
          .bs-sheet__quick button { font-size: 12px; line-height: 15px; padding: 7px 10px 7px 12px; }
          .bs-sheet__ask { margin: 0 12px 14px; }
          .bs-sheet__ask input { font-size: 16px; }

          .bs-cookie {
            left: 0; bottom: 0; z-index: 110; flex-direction: column; align-items: stretch; gap: 12px;
            min-height: 0; padding: 16px 18px calc(22px + env(safe-area-inset-bottom)); border-radius: 0;
          }
          .bs-cookie__btns { margin: 0; gap: 10px; }
          .bs-cookie__btns > * { flex: 1; height: 40px; }
        }
      `}</style>
    </div>
  );
}
