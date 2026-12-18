"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * Purane app ke links ka router.
 * WhatsApp / email / short links mein purane URL jaate the: /app.html?door=…&go=…, ?cinv=…, ?apply=…,
 * aur Instagram / Facebook / Razorpay se wapsi (?code=…&state=…). next.config.mjs /app.html ko yahan bhejta hai
 * (URL wahi rehta hai) — ye page dekh ke sahi naye page par bhej deta hai. Koi link nahi tootega.
 */

// purane door names → naya panel
const DOOR = { superadmin: "admin", admin: "admin", agency: "owner", owner: "owner", brand: "brand", brands: "brand", creator: "creator", creators: "creator" };

// ?go=<page> — purane page naam → naye route (door ke hisaab se)
const GO = {
  creator: {
    dashboard: "/creator/home", home: "/creator/home", mycampaigns: "/creator/my-campaigns", campaigns: "/creator/my-campaigns", approvals: "/creator/my-campaigns",
    campaignops: "/creator/my-campaigns", opencampaigns: "/creator/discover", marketplace: "/creator/discover", mediakit: "/creator/media-kit",
    profile: "/creator/profile", onboarding: "/creator/profile", alerts: "/creator/home", messages: "/creator/messages", payments: "/creator/payments", settings: "/creator/settings",
  },
  brand: {
    dashboard: "/brands/dashboard", approvals: "/brands/approvals", campaigns: "/brands/campaigns", reports: "/brands/reports", billing: "/brands/billing",
    discover: "/brands/discovery", saved: "/brands/saved", creators: "/brands/saved", settings: "/brands/settings", alerts: "/brands/notifications", facebook: "/brands/facebook", instagram: "/brands/instagram",
  },
  admin: {
    overview: "/vault/overview", dashboard: "/vault/overview", alerts: "/vault/overview", approvals: "/vault/action-queue", signups: "/vault/action-queue/signups",
    applications: "/vault/applications", campaigns: "/vault/campaigns", campaignops: "/vault/campaigns", logistics: "/vault/logistics", creators: "/vault/creators",
    discover: "/vault/discovery", discovery: "/vault/discovery", brands: "/vault/brands", upload: "/vault/creator-upload", inbox: "/vault/inbox",
    messaging: "/vault/messaging", reports: "/vault/reports", activity: "/vault/activity", users: "/vault/users", settings: "/vault/settings", links: "/vault/settings/link-shortener",
  },
};
const HOME = { creator: "/creator", brand: "/brands", admin: "/vault", owner: "/" };

const noSub = () => () => {};
const isIgReturn = () => {
  try {
    return /^instagram:/.test(new URLSearchParams(window.location.search).get("state") || "");
  } catch {
    return false;
  }
};

export default function LegacyRouter() {
  // Instagram se wapsi? (state "instagram:…") → connecting jaisi screen dikhe
  const igBack = useSyncExternalStore(noSub, isIgReturn, () => false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const roundTrip = ["code", "state", "error", "error_description", "error_reason"].some((k) => q.has(k));
    let door = DOOR[(q.get("door") || "").toLowerCase()];
    // Instagram / Facebook / payment se wapsi → wahi door jisne shuru kiya tha
    if (!door && roundTrip) {
      try {
        door = sessionStorage.getItem("geek_tab_door") || "";
      } catch {
        /* ignore */
      }
    }
    if (!["creator", "brand", "admin", "owner"].includes(door)) door = "creator";

    const keep = new URLSearchParams();
    let to = HOME[door];

    const go = q.get("go");
    if (go) {
      if (/^admin:/.test(go)) {
        door = "admin";
        to = GO.admin[go.split(":")[1]] || "/vault/overview";
      } else to = GO[door]?.[go] || HOME[door];
    }
    // campaign invite (WhatsApp / email): creator signup + campaign
    if (q.get("cinv")) {
      try {
        localStorage.setItem("geek_cinv", q.get("cinv"));
      } catch {
        /* ignore */
      }
      to = "/creator";
      keep.set("cinv", q.get("cinv"));
    }
    // public explore page se "Apply"
    if (q.get("apply")) to = `/creator/discover/${encodeURIComponent(q.get("apply"))}`;
    // Razorpay billing se wapsi
    if (q.get("rzpbill")) {
      to = "/brands/billing";
      keep.set("rzpbill", q.get("rzpbill"));
    }
    // OAuth wapsi: code/state as-is aage
    if (roundTrip) ["code", "state", "error", "error_description", "error_reason"].forEach((k) => q.has(k) && keep.set(k, q.get(k)));
    ["t", "invite", "from", "lt"].forEach((k) => q.has(k) && keep.set(k, q.get(k))); // lt = WhatsApp ek-tap login

    // 9 Dec 2026 speed: creator ka Instagram connect wapsi → seedha connecting loader (beech ka /creator page-load hata)
    if (door === "creator" && /^instagram:/.test(q.get("state") || "")) to = "/creator/onboarding/connecting";
    const qs = keep.toString();
    window.location.replace(to + (qs ? `?${qs}` : "") + window.location.hash);
  }, []);

  if (igBack) return <IgBack />;
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#fcfdef", color: "#6b6d5c", fontSize: 15 }}>
      Opening Geek…
    </main>
  );
}

/** Instagram se wapsi par pehli screen — connecting loader jaisi (dark green), "Opening Geek…" ki jagah */
function IgBack() {
  return (
    <main className="lg-ig" role="status" aria-live="polite">
      <span className="lg-ig__logo" aria-hidden="true" />
      <span className="lg-ig__spin" aria-hidden="true" />
      <p>Connecting your Instagram…</p>
      <small>Instagram said yes ✓ Saving it to your Bounty profile</small>
      <style>{`
        .lg-ig { min-height: 100vh; min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 24px; text-align: center; background: radial-gradient(circle at 50% 35%, #1d4a35 0%, #0f2e22 70%); color: #fbf3e2; font-family: var(--bx-jak, system-ui); }
        .lg-ig__logo { width: 58px; height: 58px; border-radius: 17px; position: relative; background: radial-gradient(circle at 30% 107%, #fdf497 0%, #fd5949 45%, #d6249f 60%, #285aeb 90%); box-shadow: 0 12px 26px -12px rgba(214,36,159,.8); }
        .lg-ig__logo::after { content: ""; position: absolute; inset: 15px; border: 3px solid #fff; border-radius: 50%; }
        .lg-ig__spin { width: 30px; height: 30px; margin-top: 14px; border-radius: 50%; border: 3px solid rgba(251,243,226,.2); border-top-color: #e8b04a; animation: lgSpin .8s linear infinite; }
        @keyframes lgSpin { to { transform: rotate(360deg); } }
        .lg-ig p { margin: 8px 0 0; font-size: 19px; font-weight: 800; }
        .lg-ig small { font-size: 13px; color: rgba(251,243,226,.75); }
      `}</style>
    </main>
  );
}
