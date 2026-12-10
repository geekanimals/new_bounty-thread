/*
 * Dream Life — Sprout ke suggestions (bina AI, sirf rules).
 * Jawab (answers) + creator ka asli Bounty data (ctx) → 2–3 sapne, har ek ke target aur milestones.
 * Sapna pehle wali intel.ci_creator_dream mein save hota hai: category travel|skill|money|things|lifestyle,
 * title ≤80, note ≤500, steps [{t, done}] ≤12.
 *
 * ctx = { followers, done (poore campaigns), applied (kabhi apply kiya), hasKit (Instagram/media kit), name }
 */
const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
const dateIn = (months) => {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
};
// followers ke hisaab se ek realistic mahine ki collab kamai ka target
const incomeTarget = (f) => (f >= 100000 ? 75000 : f >= 20000 ? 30000 : f >= 5000 ? 15000 : 5000);

function build(kind, a, ctx) {
  const months = Number(a.horizon) || 6;
  const hrs = Number(a.time_week) || 5;
  const by = dateIn(months);
  const pace = `About ${hrs} hrs a week · ${months === 12 ? "1 year" : months + " months"}`;
  const where = a.day_where;
  switch (kind) {
    case "travel": {
      // "big trip" + jagah chuni ho to wahi jagah; jagah na ho tab abroad
      const abroad = where === "abroad" || (a.no_limits === "big_trip" && !where);
      const place = abroad ? "abroad" : where === "mountains" ? "to the mountains" : where === "beach" ? "to the beach" : where === "city" ? "to a new city" : "somewhere new";
      const amt = abroad ? 60000 : where === "city" ? 12000 : 18000;
      return {
        category: "travel",
        title: abroad ? "My first trip abroad" : `A trip ${place}`,
        target_amount: amt,
        target_date: by,
        why: "You picture yourself waking up somewhere new — let's make it a real trip.",
        note: pace,
        steps: [
          { t: "Pick the place and the month", done: false },
          { t: `Set the budget — ${inr(amt)}`, done: false },
          { t: "Do 2 travel / hotel collabs on Bounty", done: false },
          { t: `Save ${inr(amt / months)} a month from collabs`, done: false },
          { t: "Plan the content you'll shoot there", done: false },
        ],
      };
    }
    case "money": {
      const amt = incomeTarget(ctx.followers || 0);
      return {
        category: "money",
        title: `Earn ${inr(amt)} a month from collabs`,
        target_amount: amt,
        target_date: by,
        why: a.no_limits === "full_time" ? "You want creating to be your full-time work." : "Earning well matters to you — let's give it a clear number.",
        note: pace,
        steps: [
          { t: "Connect Instagram & check my media kit", done: !!ctx.hasKit },
          { t: "Apply to 3 paid campaigns", done: false },
          { t: "Finish my first campaign on Bounty", done: (ctx.done || 0) > 0 },
          { t: "Do 3 campaigns in one month", done: false },
          { t: `Reach ${inr(amt)} in a single month`, done: false },
        ],
      };
    }
    case "things":
      return a.no_limits === "gift_family"
        ? {
            category: "things",
            title: "A special gift for my family",
            target_amount: 25000,
            target_date: by,
            why: "Family means a lot to you — this one is for them.",
            note: pace,
            steps: [
              { t: "Decide the gift", done: false },
              { t: "Set the budget — ₹25,000", done: false },
              { t: "Keep my collab earnings aside for it", done: false },
              { t: "Give it on a day that matters", done: false },
            ],
          }
        : {
            category: "things",
            title: "Set up my creator kit",
            target_amount: 25000,
            target_date: by,
            why: "Your gear is holding you back — let's fix that step by step.",
            note: pace,
            steps: [
              { t: "List what I need (light, mic, tripod…)", done: false },
              { t: "Do 2 tech / gadget barter collabs", done: false },
              { t: "Save ₹25,000 from collabs", done: false },
              { t: "Shoot my first video with the new kit", done: false },
            ],
          };
    case "skill":
      return {
        category: "skill",
        title: a.blocker && a.blocker.includes("confidence") ? "Talk to camera with confidence" : "Make reels people stop for",
        target_date: dateIn(Math.min(months, 3)),
        why: a.blocker && a.blocker.includes("confidence") ? "Confidence came up — small practice makes a big difference." : "Better content = more brands find you.",
        note: pace,
        steps: [
          { t: "Learn 3 strong reel hooks", done: false },
          { t: "Post 1 reel a week for 4 weeks", done: false },
          { t: "Learn basic editing (cuts, captions, music)", done: false },
          { t: "Compare my reach before and after", done: false },
        ],
      };
    case "own_brand":
      return {
        category: "lifestyle",
        title: "Start my own small brand",
        target_date: dateIn(Math.max(months, 6)),
        why: "You want to build something of your own.",
        note: pace,
        steps: [
          { t: "Pick one product idea", done: false },
          { t: "Ask my followers what they'd buy", done: false },
          { t: "Learn from 2 brand collabs how brands work", done: false },
          { t: "Launch a small first batch", done: false },
        ],
      };
    case "studio":
      return {
        category: "lifestyle",
        title: "My own studio corner",
        target_amount: 30000,
        target_date: by,
        why: "A space that's yours to create in.",
        note: pace,
        steps: [
          { t: "Choose the corner and the look", done: false },
          { t: "Do 2 home-decor / tech collabs", done: false },
          { t: "Save ₹30,000 from collabs", done: false },
          { t: "Shoot my first video there", done: false },
        ],
      };
    case "give_back":
      return {
        category: "lifestyle",
        title: "Use my content to help my community",
        target_date: by,
        why: "Helping people makes you happiest.",
        note: pace,
        steps: [
          { t: "Pick one cause close to me", done: false },
          { t: "Make 3 posts about it", done: false },
          { t: "Join or start one real activity", done: false },
          { t: "Share what changed", done: false },
        ],
      };
    default:
      return null;
  }
}

/** jawab → 2–3 suggestions (alag-alag sapne), sabse zaroori pehle */
export function suggestDreams(a, ctx = {}) {
  const want = [];
  const add = (k) => !want.includes(k) && want.push(k);
  const nl = a.no_limits;
  // 1) "paisa/time na ho to" — sabse saaf sapna
  if (nl === "big_trip") add("travel");
  if (nl === "studio") add("studio");
  if (nl === "full_time") add("money");
  if (nl === "own_brand") add("own_brand");
  if (nl === "gift_family") add("things");
  if (nl === "give_back") add("give_back");
  // 2) perfect din + khushi
  if (["mountains", "beach", "abroad", "city"].includes(a.day_where) || a.day_doing === "travelling" || (a.joy || []).includes("travel")) add("travel");
  if ((a.joy || []).includes("earn") || a.day_doing === "own_thing") add("money");
  if ((a.joy || []).includes("help")) add("give_back");
  // 3) jo rok raha hai
  const b = a.blocker || [];
  if (b.includes("money") || b.includes("brands")) add("money");
  if (b.includes("equipment")) add("things");
  if (b.includes("skills") || b.includes("confidence") || (a.joy || []).includes("learn")) add("skill");
  // kam se kam 2
  ["money", "skill", "travel"].forEach((k) => want.length < 2 && add(k));

  const out = [];
  const cats = new Set();
  for (const k of want) {
    const d = build(k, a, ctx);
    if (!d) continue;
    // ek hi category ke do sapne nahi (lifestyle ke alag prakar chalenge)
    if (d.category !== "lifestyle" && cats.has(d.category)) continue;
    cats.add(d.category);
    out.push({ ...d, key: k });
    if (out.length === 3) break;
  }
  return out;
}

/** Sprout ki "soch raha hoon" lines — jawab se */
export function thinkingLines(a, labelOf) {
  const L = [];
  if (a.day_where) L.push(`You see yourself waking up ${labelOf("day_where", a.day_where).toLowerCase().replace(/^my /, "in your ")}…`);
  if ((a.joy || []).length) L.push(`You're happiest with ${a.joy.map((j) => labelOf("joy", j).toLowerCase()).join(", ")}…`);
  if ((a.blocker || []).length) L.push(`What's in your way right now: ${a.blocker.map((x) => labelOf("blocker", x).toLowerCase()).join(" and ")} — we'll plan around it.`);
  L.push("Matching this with your Bounty journey so far…");
  return L;
}
