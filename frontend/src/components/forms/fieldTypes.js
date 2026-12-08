/*
 * Campaign Forms — sawal ke types (Google Form jaise) + chhote helpers.
 * Builder (admin), bharne wala page (/f/<code>) aur jawab (table / CSV / summary) — teeno yahi use karte hain.
 * Backend bhi yahi types maanta hai (intel.ci_form_clean_fields / public.form_submit).
 */

export const TYPES = [
  { k: "short", label: "Short answer", icon: "─", group: 1 },
  { k: "paragraph", label: "Paragraph", icon: "≡", group: 1 },
  { k: "radio", label: "Multiple choice", icon: "◉", group: 2 },
  { k: "checkbox", label: "Checkboxes", icon: "☑", group: 2 },
  { k: "dropdown", label: "Dropdown", icon: "▾", group: 2 },
  { k: "file", label: "File upload", icon: "⇪", group: 3 },
  { k: "scale", label: "Linear scale", icon: "⋯", group: 4 },
  { k: "rating", label: "Rating", icon: "★", group: 4 },
  { k: "grid_radio", label: "Multiple choice grid", icon: "▦", group: 4 },
  { k: "grid_check", label: "Checkbox grid", icon: "▩", group: 4 },
  { k: "date", label: "Date", icon: "📅", group: 5 },
  { k: "time", label: "Time", icon: "🕒", group: 5 },
  { k: "email", label: "Email", icon: "@", group: 6 },
  { k: "phone", label: "Phone number", icon: "☎", group: 6 },
  { k: "instagram", label: "Instagram username", icon: "◎", group: 6 },
  { k: "number", label: "Number", icon: "#", group: 6 },
  { k: "url", label: "Link (URL)", icon: "🔗", group: 6 },
];
// sawal nahi — sirf dikhane wale items (Google Form: Title and description / Image / Video)
export const LAYOUT = new Set(["text_block", "image", "video", "section"]);
export const TYPE = Object.fromEntries(TYPES.map((t) => [t.k, t]));
export const CHOICE = new Set(["radio", "checkbox", "dropdown"]);
export const GRID = new Set(["grid_radio", "grid_check"]);

export const uid = () => Math.random().toString(36).slice(2, 10);

export function newField(type = "radio") {
  const f = { id: uid(), type, title: "", description: "", required: false };
  if (CHOICE.has(type)) f.options = ["Option 1"];
  if (type === "scale") Object.assign(f, { min: 1, max: 5, minLabel: "", maxLabel: "" });
  if (type === "rating") f.max = 5;
  if (GRID.has(type)) Object.assign(f, { rows: ["Row 1"], cols: ["Column 1"] });
  if (type === "file") Object.assign(f, { maxFiles: 1, accept: "any" });
  return f;
}
export const newSection = () => ({ id: uid(), type: "section", title: "Untitled section", description: "" });
export const newBlock = (type) => ({ id: uid(), type, title: "", description: "", ...(type === "image" ? { image: "" } : type === "video" ? { video: "" } : {}) });

/** YouTube link → embed link (warna "") */
export function ytEmbed(u) {
  const m = String(u || "").match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : "";
}

/* Response validation (Google jaisa) — short / paragraph: length · number · contains · email · url · regex; checkbox: kitne chunne hain */
export const VALID_KINDS = {
  text: [
    ["length_max", "Maximum character count"],
    ["length_min", "Minimum character count"],
    ["contains", "Contains"],
    ["not_contains", "Doesn't contain"],
    ["email", "Is email"],
    ["url", "Is URL"],
    ["number_between", "Number between"],
    ["number_gt", "Number greater than"],
    ["number_lt", "Number less than"],
    ["regex", "Matches pattern (regex)"],
  ],
  checkbox: [
    ["atleast", "Select at least"],
    ["atmost", "Select at most"],
    ["exactly", "Select exactly"],
  ],
};
export function checkValidation(f, v) {
  const r = f.validation;
  if (!r || !r.kind || isEmpty(v)) return "";
  const msg = (d) => r.msg || d;
  if (f.type === "checkbox") {
    const n = Array.isArray(v) ? v.length : 0,
      k = Number(r.n) || 0;
    if (r.kind === "atleast" && n < k) return msg(`Select at least ${k}`);
    if (r.kind === "atmost" && n > k) return msg(`Select at most ${k}`);
    if (r.kind === "exactly" && n !== k) return msg(`Select exactly ${k}`);
    return "";
  }
  const s = String(v).trim();
  const num = Number(s);
  switch (r.kind) {
    case "length_max":
      return s.length > Number(r.n) ? msg(`Must be at most ${r.n} characters`) : "";
    case "length_min":
      return s.length < Number(r.n) ? msg(`Must be at least ${r.n} characters`) : "";
    case "contains":
      return r.text && !s.toLowerCase().includes(String(r.text).toLowerCase()) ? msg(`Must contain "${r.text}"`) : "";
    case "not_contains":
      return r.text && s.toLowerCase().includes(String(r.text).toLowerCase()) ? msg(`Must not contain "${r.text}"`) : "";
    case "email":
      return /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(s) ? "" : msg("Enter a valid email");
    case "url":
      return /^https?:\/\/\S+$/i.test(s) ? "" : msg("Enter a valid link (https://…)");
    case "number_between":
      return !/^-?\d+(\.\d+)?$/.test(s) || num < Number(r.n) || num > Number(r.n2) ? msg(`Enter a number between ${r.n} and ${r.n2}`) : "";
    case "number_gt":
      return !/^-?\d+(\.\d+)?$/.test(s) || num <= Number(r.n) ? msg(`Enter a number greater than ${r.n}`) : "";
    case "number_lt":
      return !/^-?\d+(\.\d+)?$/.test(s) || num >= Number(r.n) ? msg(`Enter a number less than ${r.n}`) : "";
    case "regex":
      try {
        return r.text && !new RegExp(r.text).test(s) ? msg("Please match the requested format") : "";
      } catch {
        return "";
      }
    default:
      return "";
  }
}

/** type badalne par jo kaam ka hai wo rakho (title / required / options) */
export function changeType(f, type) {
  const n = newField(type);
  n.id = f.id;
  n.title = f.title;
  n.description = f.description;
  n.required = f.required;
  if (CHOICE.has(type) && f.options?.length) n.options = f.options;
  if (CHOICE.has(type) && type !== "dropdown") n.other = !!f.other;
  if (GRID.has(type) && f.rows) Object.assign(n, { rows: f.rows, cols: f.cols });
  return n;
}

export const FILE_ACCEPT = {
  any: { label: "Any file", accept: "" },
  image: { label: "Images", accept: "image/*" },
  video: { label: "Videos", accept: "video/*" },
  pdf: { label: "PDF", accept: "application/pdf" },
  doc: { label: "Documents", accept: ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt" },
};

export function isEmpty(v) {
  if (v == null) return true;
  if (typeof v === "string") return !v.trim();
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === "object") return Object.keys(v).length === 0;
  return false;
}

/** ek jawab ka text (table / CSV ke liye) */
export function answerText(f, v) {
  if (isEmpty(v)) return "";
  if (f.type === "file") return v.map((x) => x.url).join(" \n");
  if (Array.isArray(v)) return v.join(", ");
  if (GRID.has(f.type)) return (f.rows || []).filter((r) => v[r] != null).map((r) => `${r}: ${Array.isArray(v[r]) ? v[r].join(" / ") : v[r]}`).join("; ");
  if (f.type === "instagram") return "@" + v;
  return String(v);
}

export const questions = (fields) => (fields || []).filter((f) => !LAYOUT.has(f.type));

/** form ka chhota link */
export const formLink = (code) => {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://bounty.geekcreativeagency.com";
  return `${origin}/f/${code}`;
};

/** sections → pages (Google Form jaisa: har section naya page) */
export function pagesOf(fields) {
  const pages = [{ section: null, items: [] }];
  for (const f of fields || []) {
    if (f.type === "section") pages.push({ section: f, items: [] });
    else pages[pages.length - 1].items.push(f);
  }
  // pehla page khaali ho aur section se shuru ho to hata do
  if (pages.length > 1 && !pages[0].items.length) pages.shift();
  return pages;
}

/** browser par jaanch (server phir se jaanchta hai) — galti ka message ya "" */
export function checkAnswer(f, v) {
  if (LAYOUT.has(f.type)) return "";
  if (isEmpty(v)) return f.required ? "This is a required question" : "";
  if (GRID.has(f.type) && f.required && (f.rows || []).some((r) => isEmpty(v[r]))) return "This question requires one response per row";
  const s = typeof v === "string" ? v.trim() : "";
  if (f.type === "email" && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(s)) return "Enter a valid email";
  if (f.type === "phone" && !/^\d{10,15}$/.test(s.replace(/\D/g, ""))) return "Enter a valid phone number";
  if (f.type === "number") {
    if (!/^-?\d+(\.\d+)?$/.test(s)) return "Enter a number";
    if (f.min !== "" && f.min != null && Number(s) < Number(f.min)) return `Must be at least ${f.min}`;
    if (f.max !== "" && f.max != null && Number(s) > Number(f.max)) return `Must be at most ${f.max}`;
  }
  if (f.type === "url" && !/^https?:\/\/\S+$/i.test(s)) return "Enter a full link starting with https://";
  if (f.type === "instagram" && !/^[a-z0-9._]{1,30}$/i.test(cleanHandle(s))) return "Enter a valid Instagram username";
  return checkValidation(f, v);
}
export const cleanHandle = (s) =>
  String(s || "")
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@/, "")
    .toLowerCase();
