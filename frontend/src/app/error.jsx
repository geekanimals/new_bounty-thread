"use client";

import { useEffect } from "react";
import Link from "next/link";
import { reportError } from "@/lib/opsReport";

// koi page crash ho jaye → user ko saaf message + "Try again"; galti software admin ke paas (Issues)
export default function PageError({ error, reset }) {
  useEffect(() => {
    reportError("page-crash", error?.message || "Page crashed", { digest: error?.digest || null, stack: String(error?.stack || "").slice(0, 1500) });
  }, [error]);
  return (
    <main className="pe-wrap">
      <div className="pe-card">
        <p className="pe-icon">⚠️</p>
        <h1>This page couldn&apos;t load</h1>
        <p>Something went wrong on our side. Our team has been told automatically.</p>
        <div className="pe-btns">
          <button type="button" onClick={() => reset()}>Try again</button>
          <Link href="/">Go home</Link>
        </div>
      </div>
      <style>{`
        .pe-wrap { min-height: 60vh; display: grid; place-items: center; padding: 40px 20px; }
        .pe-card { max-width: 440px; text-align: center; }
        .pe-icon { font-size: 34px; margin: 0 0 8px; }
        .pe-card h1 { margin: 0 0 8px; font-size: 22px; }
        .pe-card p { margin: 0; color: #67718a; font-size: 14px; line-height: 1.5; }
        .pe-btns { display: flex; gap: 10px; justify-content: center; margin-top: 20px; }
        .pe-btns button, .pe-btns a { height: 42px; padding: 0 18px; border-radius: 11px; font-weight: 700; font-size: 14px; display: inline-flex; align-items: center; cursor: pointer; text-decoration: none; }
        .pe-btns button { border: 0; background: #1f2933; color: #fff; }
        .pe-btns a { border: 1px solid #e2e4ee; color: #1f2933; background: #fff; }
      `}</style>
    </main>
  );
}
