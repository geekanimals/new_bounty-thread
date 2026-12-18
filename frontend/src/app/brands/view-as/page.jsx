"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { viewAsBrand, VIEW_AS_KEY } from "@/services/brand/auth";

/**
 * /brands/view-as — Super Admin ne Brand CRM mein "View as brand" dabaya. Admin tab ek baar ka token
 * localStorage mein rakhta hai (1 minute); ye tab use leke us brand ka panel kholta hai → /brands/dashboard.
 */
export default function ViewAsBrand() {
  const router = useRouter();
  const [msg, setMsg] = useState("Opening the brand panel…");

  useEffect(() => {
    let stop = false;
    const started = Date.now();
    const tick = async () => {
      if (stop) return;
      let item = null;
      try {
        item = JSON.parse(window.localStorage.getItem(VIEW_AS_KEY) || "null");
      } catch {
        item = null;
      }
      if (item && item.th && Date.now() - Number(item.at || 0) < 60_000) {
        try {
          window.localStorage.removeItem(VIEW_AS_KEY);
        } catch {
          /* ok */
        }
        const err = await viewAsBrand(String(item.th), String(item.name || ""));
        if (err) return setMsg(err);
        return router.replace("/brands/dashboard");
      }
      if (Date.now() - started > 15_000) return setMsg("This link has expired. Go back to the Brand CRM and tap “View as brand” again.");
      setTimeout(tick, 300);
    };
    tick();
    return () => {
      stop = true;
    };
  }, [router]);

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center", fontFamily: "var(--font-jakarta), system-ui", color: "#3b3f5c" }}>
      <p style={{ fontSize: 16, fontWeight: 600 }}>👁️ {msg}</p>
    </main>
  );
}
