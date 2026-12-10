/*
 * Dream Life — har sapne ke liye abhi khuli campaigns (asli list_open_campaigns se) + ek line "kyun".
 * Sirf rules, koi AI nahi. Paise wala sapna → paid; trip → travel / stay / us jagah ki; skill → jahan wahi skill practise ho;
 * cheez → us category ka barter / paid; dream brand sabse upar. Interests (khana, fitness, style…) ke liye alag picksForJoy.
 */
import { kindOf } from "@/services/creator";

const inr = (n) => "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const hay = (c) =>
  [c.name, c.brand, c.category, c.product, c.objective, c.brief, c.deliverables_text, typeof c.video_brief === "string" ? c.video_brief : JSON.stringify(c.video_brief || ""), (c.cities || []).join(" ")]
    .join(" ")
    .toLowerCase();
/** campaign ki fee (paid / barter+paid) — number ya null */
export const feeNum = (c) => {
  const f = c && c.fee;
  if (!f) return null;
  return Number(f.amount) || Number(f.max) || Number(f.min) || null;
};
const isPaid = (c) => ["paid", "barter_paid"].includes(kindOf(c)) || (kindOf(c) === "visit" && c.visit && c.visit.mode !== "experience");
const isVisit = (c) => kindOf(c) === "visit";
const RX = {
  travel: /travel|hotel|resort|stay|homestay|trip|tour|co-?living|hostel|villa|airline|luggage/,
  tech: /tech|gadget|audio|phone|mobile|camera|electr|laptop|earbud|headphone|speaker|smartwatch/,
  home: /home|decor|furnish|interior|kitchen|living|vaaree|bedding|cushion/,
  beauty: /beauty|skin|make ?up|cosmetic|serum|lipstick|hair/,
  food: /food|cafe|café|restaurant|snack|drink|bever|chai|tea|coffee|pizza|bakery|kitchen|dine|dining/,
  fitness: /fitness|fit ?zone|\bgym\b|yoga|\bsports?wear|workout|protein|zumba/,
  style: /fashion|apparel|cloth|wear|style|wedding|jewel|footwear|saree|ethnic/,
  pets: /pet|dog|cat\b|puppy/,
  pro: /professional|cinematic|transition|high[- ]quality|aesthetic|edit|polished|b-?roll/,
  talk: /on-?camera|face|talk|intro|voice ?over|speak|explain/,
};

/**
 * Sapne ke liye campaigns → [{ c, score, why }] (best pehle). Band (applications closed) wali nahi, jab tak applied na ho.
 * opts: { brands: [naam], target }
 */
export function campaignsFor(d, rows = [], opts = {}) {
  const t = String((d && d.title) || "").toLowerCase();
  const cat = d && d.category;
  const brands = (opts.brands || []).map(norm);
  const out = [];
  for (const c of rows) {
    if (!c || (c.applications_closed && !c.my_stage)) continue;
    const h = hay(c);
    const fee = feeNum(c);
    let s = 0;
    const why = [];
    const add = (n, w) => {
      s += n;
      if (w && why.length < 2) why.push(w);
    };
    const dreamBrand = brands.length && brands.includes(norm(c.brand));

    if (cat === "money" || /earn|₹|income|full-time/.test(t)) {
      if (isPaid(c)) add(40, fee ? `Paid ${inr(fee)} — straight towards your goal of ${inr(d.target_amount || 0)} a month` : "A paid collab — it counts towards your monthly goal");
      else if (c.product_value) add(8, `Free products worth ${inr(c.product_value)} — money you don't have to spend`);
    } else if (cat === "travel" || /trip|travel/.test(t)) {
      const place = (/trip to ([a-z ]+?)(?: with| solo|$)/.exec(t) || [])[1];
      if (place && h.includes(place.trim())) add(35, `It's linked to ${place.trim().replace(/\b\w/g, (x) => x.toUpperCase())} — your dream place!`);
      if (RX.travel.test(h)) add(30, "A travel / stay collab — this is how hotel and trip collabs start");
      if (isVisit(c)) add(12, "Go there, enjoy it for free and shoot a reel — great travel-content practice");
      if (isPaid(c)) add(10, fee ? `Paid ${inr(fee)} — add it to your trip fund` : "Paid — add it to your trip fund");
    } else if (cat === "skill") {
      const reel = /reel|video/.test(h);
      if (/edit|photo|camera|hook|script/.test(t) && reel) {
        add(15, `It needs a polished reel — apply and practise ${/edit/.test(t) ? "video editing" : /photo/.test(t) ? "photography" : /hook|script/.test(t) ? "writing hooks" : "it"} on a real brand brief`);
        if (RX.pro.test(h)) add(10, "The brief asks for a professional-looking video — the perfect challenge");
      }
      if (/talk|camera|english|speak/.test(t) && RX.talk.test(h)) add(25, "The brief asks you to talk on camera — real practice that a brand pays attention to");
      if (/english/.test(t) && reel) add(8, "Script your reel in English — practice that pays");
      if (/makeup|styling|beauty/.test(t) && RX.beauty.test(h)) add(30, "A beauty brief — practise your looks on camera");
      if (/cook|food/.test(t) && RX.food.test(h)) add(30, "Real food content — cook or eat on camera for a brand");
      if (/dance/.test(t) && (RX.style.test(h) || /lifestyle/.test(h))) add(12, "A fun brief for a dance or transition reel");
    } else if (cat === "things" || cat === "lifestyle") {
      if (/phone|camera|laptop|mic|light/.test(t) && RX.tech.test(h)) add(30, "A tech collab — a step towards getting your gear free");
      if (/home|studio|room|decor/.test(t) && RX.home.test(h)) add(30, "A home-décor collab — it fits your space");
      if (/jewel/.test(t) && RX.style.test(h)) add(25, "A style collab — closer to the gift you want");
      if (isPaid(c)) add(18, fee ? `Paid ${inr(fee)} — add it to what you're saving for this` : "Paid — add it to what you're saving for this");
      else if (c.product_value) add(6, `Products worth ${inr(c.product_value)} for free`);
    }
    // dream brand sirf tab upar jab campaign is sapne se bhi judi ho (warna pet brand trip ke neeche aa jaata)
    if (dreamBrand && s > 0) {
      s += 30;
      why.unshift(`${c.brand} is one of your dream brands ⭐`);
    }
    if (s >= 10) out.push({ c, score: s, why: why[0] || "" });
  }
  return out.sort((x, y) => y.score - x.score);
}

const JOY = {
  food: { rx: RX.food, why: (c) => (isVisit(c) ? "You love food — go there, eat for free and make a reel 🍕" : "You love food — try it on camera and make a tasty reel 🍕") },
  fitness: { rx: RX.fitness, why: (c) => (isVisit(c) ? "You love fitness — work out there for free and make a reel 💪" : "You love fitness — a brief made for you 💪") },
  style: { rx: RX.style, why: () => "You love style — dress up for this one ✨" },
  travel: { rx: RX.travel, why: () => "You love travelling — a travel / stay collab 🗺️" },
  earn: { rx: null, why: (c) => (feeNum(c) ? `You want to earn well — this one pays ${inr(feeNum(c))} 💸` : "You want to earn well — this one pays 💸") },
  family: { rx: /family|kids|parent|home|wedding/, why: () => "Family time — something you can shoot with your people ❤️" },
  create: { rx: /reel|video/, why: () => "You love creating — a fresh brief to make something new 🎥" },
};
const JOY_LABEL = { food: "food", fitness: "fitness", style: "style", travel: "travel", earn: "earning", family: "family", create: "creating" };

/** "jo pasand hai" + dream brands se campaigns → [{ c, why, joy }] — ek campaign ek baar */
export function picksForJoy(joy = [], rows = [], skip = new Set(), brands = []) {
  const out = [];
  const seen = new Set(skip);
  const bn = brands.map(norm);
  for (const c of rows) {
    if (!bn.length || !bn.includes(norm(c.brand)) || (c.applications_closed && !c.my_stage)) continue;
    seen.add(String(c.campaign_id));
    out.push({ c, why: `${c.brand} is one of your dream brands ⭐`, joy: "dream brands" });
  }
  // asli shauk pehle (khana / fitness / style / travel / family), phir earn, aakhir mein "creating" (sab reel hai)
  const order = ["food", "fitness", "style", "travel", "family", "earn", "create"].filter((k) => joy.includes(k));
  for (const k of order) {
    const j = JOY[k];
    for (const c of rows) {
      const id = String(c.campaign_id);
      if (seen.has(id) || (c.applications_closed && !c.my_stage)) continue;
      const ok = k === "earn" ? isPaid(c) : j.rx.test(hay(c));
      if (!ok) continue;
      seen.add(id);
      out.push({ c, why: j.why(c), joy: JOY_LABEL[k] });
    }
  }
  return out;
}

/*
 * Paise wale sapne ka seedha rasta — asli Bounty data (64 paid collabs: average ~₹1,200; 5K se kam followers ~₹700, 5K–20K ~₹1,600).
 * 20K se upar ka data abhi kam hai, isliye wahan andaaza nahi — sirf "zyada followers = zyada fee".
 */
export const FEE_DATA = { all: 1200, small: 700, mid: 1600 };
export function earnPlan(target, followers = 0) {
  const T = Number(target) || 0;
  const fee = followers >= 5000 ? FEE_DATA.mid : FEE_DATA.small;
  const per = Math.max(1, Math.ceil(T / fee));
  const ladder = [5000, 15000, 30000, 50000, 100000].filter((x) => x < T).slice(-3);
  return {
    fee,
    per,
    tier: followers >= 20000 ? "big" : followers >= 5000 ? "mid" : "small",
    ladder: [...ladder, T].map((x) => ({ amt: x, n: Math.ceil(x / fee) })),
  };
}
