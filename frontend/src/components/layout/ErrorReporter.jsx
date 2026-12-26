"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/opsReport";

// page par koi bhi JavaScript galti → software admin (Issues). Browser / extension ka shor nahi bhejte.
const NOISE = /ResizeObserver loop|Script error\.?$|chrome-extension:|moz-extension:|safari-extension:|ChunkLoadError|Loading chunk|Loading CSS chunk|NEXT_REDIRECT|NEXT_NOT_FOUND|AbortError|cancelled|The operation was aborted/i;

export default function ErrorReporter() {
  useEffect(() => {
    const onErr = (e) => {
      const msg = e?.error?.message || e?.message || "";
      const where = e?.filename || "";
      if (!msg || NOISE.test(msg) || NOISE.test(where)) return;
      reportError("page", msg, { file: where.slice(0, 200), line: e?.lineno || null, stack: String(e?.error?.stack || "").slice(0, 1500) });
    };
    const onRej = (e) => {
      const r = e?.reason;
      const msg = (r && (r.message || (typeof r === "string" ? r : ""))) || "";
      if (!msg || NOISE.test(msg) || /failed to fetch|network|load failed/i.test(msg)) return;
      reportError("page", msg, { kind: "promise", stack: String(r?.stack || "").slice(0, 1500) });
    };
    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onRej);
    return () => {
      window.removeEventListener("error", onErr);
      window.removeEventListener("unhandledrejection", onRej);
    };
  }, []);
  return null;
}
