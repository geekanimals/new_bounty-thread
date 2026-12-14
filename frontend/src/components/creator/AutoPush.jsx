"use client";
import { useEffect } from "react";
import { pushState, enablePush, refreshPush } from "@/services/creator";

/**
 * 🔔 Alerts sabke liye default ON — koi alag "Turn on" button nahi.
 * Logged-in creator app mein kahin bhi pehla tap kare → browser ka "Allow" popup (browser bina tap ke popup nahi dikhata).
 * Pehle se allowed → subscription chupchaap taaza. Mana kiya ho → dobara tang nahi (browser khud rokta hai).
 * Kuch render nahi karta (UI mein koi badlaav nahi).
 */
export default function AutoPush() {
  useEffect(() => {
    let off = () => {};
    pushState().then((s) => {
      if (s === "on") return refreshPush();
      if (s !== "ask") return;
      const go = () => {
        off();
        enablePush();
      };
      window.addEventListener("pointerdown", go, { once: true, capture: true });
      window.addEventListener("keydown", go, { once: true, capture: true });
      off = () => {
        window.removeEventListener("pointerdown", go, { capture: true });
        window.removeEventListener("keydown", go, { capture: true });
      };
    });
    return () => off();
  }, []);
  return null;
}
