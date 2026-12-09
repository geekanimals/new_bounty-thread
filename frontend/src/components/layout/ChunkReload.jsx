"use client";

import { useEffect } from "react";

/**
 * Naya deploy hote hi purane tab mein "failed to load chunk …" (Clarity JS errors) — button / page kuch nahi karta.
 * Aisa hote hi page ek baar khud reload (naya code aa jaata hai). 1 minute mein ek se zyada nahi (loop se bachne ke liye).
 */
const RE = /ChunkLoadError|Loading chunk [\w-]+ failed|failed to load chunk|Failed to fetch dynamically imported module|Importing a module script failed/i;

export default function ChunkReload() {
  useEffect(() => {
    const hit = (msg) => {
      if (!RE.test(String(msg || ""))) return;
      try {
        const last = Number(window.sessionStorage.getItem("gk_chunk_reload") || 0);
        if (Date.now() - last < 60000) return;
        window.sessionStorage.setItem("gk_chunk_reload", String(Date.now()));
      } catch {
        /* ignore */
      }
      window.location.reload();
    };
    const onErr = (e) => hit((e && (e.message || (e.error && e.error.message))) || "");
    const onRej = (e) => hit((e && e.reason && (e.reason.message || e.reason)) || "");
    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onRej);
    return () => {
      window.removeEventListener("error", onErr);
      window.removeEventListener("unhandledrejection", onRej);
    };
  }, []);
  return null;
}
