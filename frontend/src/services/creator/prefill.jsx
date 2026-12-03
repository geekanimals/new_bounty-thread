"use client";

/**
 * Bulk sheet / creator upload ka data (api.my_prefill) — creator ke forms pehle se bharne ke liye.
 * Sirf KHAALI fields mein dikhate hain; save tabhi hota hai jab creator khud Continue / Save / "This is correct" dabaye.
 */
import { useEffect, useState } from "react";
import { api, myUserId } from "./core";
import { CATEGORIES } from "@/components/creator/data";

let _cache = { uid: null, data: null };
let _inflight = null;

/** { name, email, city, state, handle, followers, gender, categories[], pets[], address{line1,city,state,postal_code} } — kuch na ho to {} */
export async function loadPrefill() {
  const uid = await myUserId();
  if (!uid) return {};
  if (_cache.uid === uid && _cache.data) return _cache.data;
  if (!_inflight) {
    _inflight = api("my_prefill")
      .then((r) => {
        const d = r && !r.error && r.data && typeof r.data === "object" ? r.data : {};
        _cache = { uid, data: d };
        return d;
      })
      .catch(() => ({}))
      .finally(() => {
        _inflight = null;
      });
  }
  return _inflight;
}

/** Hook — null jab tak load ho raha hai, phir object */
export function usePrefill() {
  const [d, setD] = useState(null);
  useEffect(() => {
    let alive = true;
    loadPrefill().then((x) => alive && setD(x || {}));
    return () => {
      alive = false;
    };
  }, []);
  return d;
}

// "BHUMI NIRMAL" / "khushi meena" → "Bhumi Nirmal"; jo pehle se mixed case hai ("Ollie,Cookie & Joey") wahi rahe
const cap = (s) => {
  const t = String(s || "").trim().replace(/\s+/g, " ");
  if (t !== t.toUpperCase() && t !== t.toLowerCase()) return t;
  return t.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
};

/** "BHUMI NIRMAL" → { first: "Bhumi", last: "Nirmal", full: "Bhumi Nirmal" } */
export function pfName(n) {
  const full = cap(n);
  const parts = full.split(" ").filter(Boolean);
  return { full, first: parts[0] || "", last: parts.slice(1).join(" ") };
}

/** instagram.com/x/?… · @x · x → "x" */
export function pfHandle(h) {
  let s = String(h || "").trim();
  const m = s.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
  if (m) s = m[1];
  s = s.replace(/^@+/, "").replace(/[/?#].*$/, "");
  return /^[A-Za-z0-9._]{2,30}$/.test(s) ? s : "";
}

/** "Lifestyle, fashion" / ["Fashion model"] → category ids (max 3) jo hamari list mein hain */
export function pfCats(list, max = 3) {
  const words = (Array.isArray(list) ? list : [list])
    .flatMap((x) => String(x || "").toLowerCase().split(/,|&|\/|\band\b|\+/))
    .map((x) => x.trim())
    .filter(Boolean);
  const out = [];
  for (const w of words) {
    const k = CATEGORIES.find((c) => w.includes(c.id) || w.includes(c.label.toLowerCase()) || (c.id === "pets" && /\bpet/.test(w)) || (c.id === "home" && /\bdecor|\bhome\b/.test(w)));
    if (k && !out.includes(k.id)) out.push(k.id);
    if (out.length >= max) break;
  }
  return out;
}

export const pfGender = (g) => (g === "male" ? "Male" : g === "female" ? "Female" : "");

const PET_KEYS = ["dog", "cat", "bird", "fish", "rabbit", "hamster", "reptile", "horse"];
/** sheet ka pehla pet → { name, type } (add-pet box ke liye) */
export function pfPet(pets) {
  const p = Array.isArray(pets) ? pets[0] : null;
  if (!p) return null;
  const t = String(p.type || "").toLowerCase().trim();
  return { name: cap(p.name).slice(0, 60), type: PET_KEYS.find((k) => t.includes(k)) || (t ? "other" : "") };
}
