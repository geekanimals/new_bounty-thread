"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { exitViewAs, VIEW_AS_TAB } from "@/services/brand/auth";

/** Super Admin "View as brand" se khula tab → upar patti: kis brand ki taraf se dekh rahe ho + Exit */
export default function ViewAsBar() {
  const [name, setName] = useState("");
  const [exiting, setExiting] = useState(false); // Exit ke baad: poori screen dhak do (brand logout par login page na chamke)
  const path = usePathname(); // layout ek hi baar banta hai — har page badalne par dobara dekho (view-as → dashboard)
  useEffect(() => {
    try {
      setName(window.sessionStorage.getItem(VIEW_AS_TAB) || "");
    } catch {
      /* ok */
    }
  }, [path]);
  if (exiting)
    return (
      <div className="br-viewas-out" role="status">
        👁️ Leaving the brand view…
        <style>{`.br-viewas-out { position: fixed; inset: 0; z-index: 2147483647; display: grid; place-items: center; background: #f4f5fa; color: #3b3f5c; font-size: 16px; font-weight: 600; }`}</style>
      </div>
    );
  if (!name) return null;
  const exit = async () => {
    setExiting(true); // pehle screen dhako, phir logout — layout wahi rehta hai, to ye parda login page ke upar bhi bana rahta hai
    await exitViewAs();
    window.close(); // admin ne khola tha — tab band; browser na maane to Brand CRM par wapas
    window.location.replace("/vault/brands");
  };
  return (
    <div className="br-viewas" role="status">
      <span>
        👁️ <b>Super Admin</b> — viewing as <b>{name}</b>. Everything you do here is done for this brand.
      </span>
      <button type="button" onClick={exit}>
        Exit
      </button>
      <style>{`
        .br-viewas { position: fixed; left: 50%; bottom: 20px; transform: translateX(-50%); z-index: 1000; display: flex; align-items: center; gap: 14px;
          width: max-content; max-width: calc(100vw - 32px); padding: 10px 12px 10px 18px; border-radius: 999px; background: #1f1d3d; color: #fff;
          font-size: 13.5px; line-height: 1.4; box-shadow: 0 10px 30px -10px rgba(31, 29, 61, .55); }
        @media (max-width: 640px) { .br-viewas { bottom: 84px; border-radius: 16px; font-size: 12.5px; } }
        .br-viewas b { font-weight: 700; }
        .br-viewas button { border: 0; border-radius: 8px; padding: 6px 16px; background: #fff; color: #1f1d3d; font-weight: 700; font-size: 13px; cursor: pointer; }
        .br-viewas button:hover { background: #ecebff; }
      `}</style>
    </div>
  );
}
