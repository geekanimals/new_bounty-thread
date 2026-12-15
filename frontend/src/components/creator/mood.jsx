"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";

/**
 * 🐼 Sidekick ka mood — creator jitna grow kare, sidekick utna khush.
 * Score 0–100 = profile % + Instagram + dream + roz app kholna + campaign (apply/chal raha) + time par kaam (late = minus).
 * Mood: sad (<35) · okay (<60) · happy (<85) · super (85+, ya 3 din mein campaign complete / payment aaya).
 * Har sidekick ke 4 chehre: /creator/moods/<id>-<mood>.png · body ki chaal: .skm--<mood> (CSS neeche).
 * BountyShell ek baar hisaab karke setMood() karta hai; baaki jagah useMood() / moodSrc().
 */
let current = null;
const KEY = "bty_mood"; // aakhri mood is phone par — page khulte hi sahi chehra (data ~1 sec baad aata hai)

export function setMood(m) {
  current = m;
  if (typeof window === "undefined") return;
  try {
    if (m && m.mood) localStorage.setItem(KEY, m.mood);
  } catch {
    /* ok */
  }
  window.dispatchEvent(new CustomEvent("bounty-mood", { detail: m }));
}

const readCached = () => {
  try {
    const v = localStorage.getItem(KEY);
    return /^(sad|okay|happy|super)$/.test(v || "") ? v : null;
  } catch {
    return null;
  }
};
const subCached = (cb) => {
  window.addEventListener("bounty-mood", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("bounty-mood", cb);
    window.removeEventListener("storage", cb);
  };
};
/** pichla mood (server par null → hydration safe) */
export function useCachedMood() {
  return useSyncExternalStore(subCached, readCached, () => null);
}
/** abhi ka mood naam: taaza data, warna is phone ka aakhri */
export function useMoodName() {
  const m = useMood();
  const cached = useCachedMood();
  return (m && m.mood) || cached;
}

export function useMood() {
  const [m, setM] = useState(() => current);
  useEffect(() => {
    const on = (e) => setM(e.detail);
    window.addEventListener("bounty-mood", on);
    return () => window.removeEventListener("bounty-mood", on);
  }, []);
  return m;
}

const IDS = /\/creator\/(pip|mochi|sprout|pebble|rumi|dot)\.png$/;
/** sidekick ki image → us mood wala chehra (mood pata na ho to wahi purani) */
export function moodSrc(img, mood) {
  const m = String(img || "").match(IDS);
  return m && mood ? `/creator/moods/${m[1]}-${mood}.png` : img;
}
export const moodCls = (mood) => (mood ? `skm skm--${mood}` : "skm");

export const MOOD_INFO = {
  sad: { label: "Sad", emoji: "😢" },
  okay: { label: "Okay", emoji: "🙂" },
  happy: { label: "Happy", emoji: "😄" },
  super: { label: "Super happy", emoji: "🤩" },
};

const LINES = {
  sad: "I feel a little low… shall we finish one step together today?",
  okay: "We're getting there! One more step and brands will notice us.",
  happy: "Look at us grow! Keep going and your dream gets closer ✨",
  super: "We're on fire! Brands love what you're building 🎉",
};

/** pct = profile %, hasIg, s = api.my_mood_signals() */
export function computeMood({ pct, hasIg, s }) {
  if (!s) return null;
  const dreamOn = !!s.dream_on;
  const profW = dreamOn ? 35 : 45;
  const overdue = Number(s.overdue) || 0;
  const days = Math.min(Math.max(Number(s.open_days) || 1, 1), 4);
  const parts = [
    { k: "profile", label: "Finish your profile", pts: (profW * Math.min(Math.max(Number(pct) || 0, 0), 100)) / 100, max: profW, href: "/creator/profile/finish" },
    { k: "ig", label: "Connect Instagram", pts: hasIg ? 10 : 0, max: 10, href: "/creator/onboarding/meta" },
    ...(dreamOn ? [{ k: "dream", label: "Set your dream", pts: s.dream_set ? 10 : 0, max: 10, href: "/creator/dreams" }] : []),
    { k: "streak", label: "Open Bounty every day", pts: (15 * days) / 4, max: 15, href: "/creator/discover" },
    { k: "apply", label: "Apply to a campaign", pts: s.active || s.applied_14d ? 15 : 0, max: 15, href: "/creator/discover" },
    { k: "ontime", label: "Finish your late tasks", pts: Math.max(0, 15 - 8 * overdue), max: 15, href: "/creator/my-campaigns" },
  ];
  let score = parts.reduce((a, p) => a + p.pts, 0) - 10 * Math.max(0, overdue - 1);
  score = Math.round(Math.min(100, Math.max(0, score)));
  let mood = score < 35 ? "sad" : score < 60 ? "okay" : score < 85 ? "happy" : "super";
  if (s.win && !overdue) mood = "super";
  if (s.new && mood === "sad") mood = "okay"; // naye creator ko pehle din udaas nahi
  const todo = parts
    .filter((p) => p.max - p.pts >= 1)
    .sort((a, b) => b.max - b.pts - (a.max - a.pts))
    .map((p) => ({ ...p, gain: Math.round(p.max - p.pts) }));
  return { mood, score, todo, line: LINES[mood] };
}

/** Home par chhota card: sidekick ka mood + use khush karne ke 2 kaam */
export function MoodCard({ sk }) {
  const m = useMood();
  if (!m) return null;
  const info = MOOD_INFO[m.mood];
  return (
    <div className={`hh-card mdc mdc--${m.mood}`}>
      <img src={moodSrc(sk.img, m.mood)} alt="" className={`mdc__sk ${moodCls(m.mood)}`} />
      <span className="mdc__mid">
        <strong>
          {sk.name} feels {info.label.toLowerCase()} {info.emoji}
        </strong>
        <small>
          {sk.name}: {m.line}
        </small>
        <span className="mdc__bar" aria-label={`Mood ${m.score} out of 100`}>
          <i style={{ width: `${Math.max(m.score, 4)}%` }} />
        </span>
        {m.todo.length > 0 && m.mood !== "super" && (
          <span className="mdc__todo">
            {m.todo.slice(0, 2).map((t) => (
              <Link key={t.k} href={t.href}>
                {t.label} <b>+{t.gain}</b>
              </Link>
            ))}
          </span>
        )}
      </span>
      <b className="mdc__score">{m.score}</b>
    </div>
  );
}

/** Body ki chaal — BountyShell mein ek baar */
export function MoodStyle() {
  return (
    <style>{`
      .skm { transform-origin: 50% 100%; }
      .skm--sad { animation: skmSad 4.2s ease-in-out infinite; filter: saturate(.9); }
      .skm--okay { animation: skmOk 3.2s ease-in-out infinite; }
      .skm--happy { animation: skmHappy 1.8s ease-in-out infinite; }
      .skm--super { animation: skmSuper 1.4s ease-in-out infinite; }
      @keyframes skmSad { 0%, 100% { transform: translateY(2px) rotate(-2.5deg); } 50% { transform: translateY(4px) rotate(2deg) scale(1, .97); } }
      @keyframes skmOk { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.025, .975); } }
      @keyframes skmHappy { 0%, 100% { transform: translateY(0); } 35% { transform: translateY(-6px); } 55% { transform: translateY(0) scale(1.04, .96); } 70% { transform: translateY(0) scale(1); } }
      @keyframes skmSuper { 0%, 100% { transform: translateY(0) rotate(0); } 25% { transform: translateY(-10px) rotate(-6deg); } 50% { transform: translateY(0) scale(1.06, .94); } 75% { transform: translateY(-8px) rotate(6deg); } }
      @media (prefers-reduced-motion: reduce) { .skm { animation: none !important; } }

      .hh-card.mdc { display: flex; align-items: center; gap: 12px; margin: 12px 0; }
      .mdc__sk { width: 64px; height: 52px; object-fit: contain; flex-shrink: 0; }
      .mdc__mid { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
      .mdc__mid small { line-height: 1.35; }
      .mdc__bar { display: block; height: 6px; border-radius: 99px; background: rgba(18, 53, 36, .12); overflow: hidden; margin-top: 3px; }
      .mdc__bar i { display: block; height: 100%; border-radius: 99px; background: #e8b04a; transition: width .6s ease; }
      .mdc--sad .mdc__bar i { background: #c9a27a; }
      .mdc--happy .mdc__bar i, .mdc--super .mdc__bar i { background: #2f8a55; }
      .mdc__todo { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 5px; }
      .mdc__todo a { font-size: 12px; font-weight: 600; padding: 4px 10px; border-radius: 99px; background: rgba(18, 53, 36, .08); color: #123524; text-decoration: none; }
      .mdc__todo a b { color: #2f8a55; }
      .mdc__score { flex-shrink: 0; font-size: 20px; font-weight: 800; color: #123524; min-width: 34px; text-align: right; }
    `}</style>
  );
}
