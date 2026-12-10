/*
 * Dream Life — "pehle socho": sidekick ke 7 sawaal (tiles, ek screen par ek).
 * Har option ka r = sidekick ka chhota reaction (agle sawaal ke upar dikhta hai) — curiosity bani rahe.
 * key = save_dream_answers ki key. single = ek tap; multi = max tak chuno.
 */
export const QUESTIONS = [
  {
    key: "day_where",
    kind: "single",
    title: "Close your eyes for a second… It's one year from now and you wake up on a perfect day.",
    sub: "Where are you?",
    options: [
      { v: "home", icon: "🏡", t: "My own home & setup", r: "Your own space, your own rules — love it. 🏡" },
      { v: "mountains", icon: "🏔️", t: "In the mountains", r: "Mountains! ❄️ Fresh air and slow mornings." },
      { v: "beach", icon: "🏖️", t: "By the beach", r: "Salt in the air, sun on your face — a beach soul! 🌊" },
      { v: "city", icon: "🌆", t: "In a new city", r: "A new city buzzing around you — adventurer energy! 🌆" },
      { v: "abroad", icon: "✈️", t: "Somewhere abroad", r: "Passport stamps! ✈️ Big dreams — I like it." },
    ],
  },
  {
    key: "day_doing",
    kind: "single",
    title: "Okay, you're there. What are you doing?",
    sub: "Pick the one that made you smile.",
    options: [
      { v: "creating", icon: "🎬", t: "Shooting content I love", r: "Making things you love — that's the creator heart. 🎬" },
      { v: "travelling", icon: "🧳", t: "Exploring a new place", r: "Exploring — every corner is a story. 🧳" },
      { v: "family", icon: "👨‍👩‍👧", t: "Time with my family", r: "Time with your people. Nothing beats that. ❤️" },
      { v: "own_thing", icon: "🚀", t: "Running my own thing", r: "Your own thing — boss mode! 🚀" },
      { v: "learning", icon: "📚", t: "Learning something new", r: "A curious mind — the best kind. 📚" },
    ],
  },
  {
    key: "joy",
    kind: "multi",
    max: 3,
    title: "What makes you lose track of time?",
    sub: "Pick up to 3 things that make you happiest.",
    r: "Noted — those are your happy places. ✨",
    options: [
      { v: "create", icon: "🎥", t: "Creating content" },
      { v: "travel", icon: "🗺️", t: "Travelling" },
      { v: "help", icon: "🤝", t: "Helping people" },
      { v: "learn", icon: "🧠", t: "Learning" },
      { v: "earn", icon: "💸", t: "Earning well" },
      { v: "family", icon: "❤️", t: "Family time" },
      { v: "fitness", icon: "💪", t: "Fitness" },
      { v: "style", icon: "✨", t: "Style & looks" },
    ],
  },
  {
    key: "blocker",
    kind: "multi",
    max: 2,
    title: "Be real with me (only I'll know 😉) — what's stopping you today?",
    sub: "Pick up to 2. We'll plan around them.",
    r: "Thanks for being honest — that's the bravest step. 💪",
    options: [
      { v: "money", icon: "💰", t: "Money" },
      { v: "time", icon: "⏰", t: "Time" },
      { v: "skills", icon: "🛠️", t: "Skills" },
      { v: "equipment", icon: "📷", t: "Phone / camera / gear" },
      { v: "brands", icon: "🏷️", t: "Brands don't find me" },
      { v: "confidence", icon: "🫣", t: "Confidence" },
    ],
  },
  {
    key: "no_limits",
    kind: "single",
    text: "no_limits_text",
    title: "Magic wand time 🪄 Money and time are no problem…",
    sub: "…what's the FIRST thing you'd do?",
    options: [
      { v: "big_trip", icon: "🌍", t: "Take a big trip", r: "A big trip! Let's make it real. 🌍" },
      { v: "studio", icon: "🎙️", t: "Build my own studio", r: "Your own studio — I can already see it. 🎙️" },
      { v: "full_time", icon: "📈", t: "Become a full-time creator", r: "Full-time creator! Let's build the path. 📈" },
      { v: "own_brand", icon: "🛍️", t: "Start my own brand", r: "Your own brand — founder vibes! 🛍️" },
      { v: "gift_family", icon: "🎁", t: "Gift something big to my family", r: "Aww 🥹 Your family is lucky to have you." },
      { v: "give_back", icon: "🌱", t: "Help my community", r: "A big heart — that's rare and beautiful. 🌱" },
    ],
  },
  {
    key: "brands",
    kind: "brands",
    max: 3,
    title: "Imagine a DM from a brand that makes you scream “I did it!” 📩",
    sub: "Which ones? Pick up to 3 — they go on your dream brand list.",
    r: "Saved — I'll keep an eye out for these. 👀",
  },
  {
    key: "plan",
    kind: "plan",
    title: "Last one, promise! How much time can you give your dream?",
    sub: "Even 2 hours a week counts.",
    time: [
      { v: "2", t: "~2 hrs a week" },
      { v: "5", t: "~5 hrs a week" },
      { v: "10", t: "10+ hrs a week" },
    ],
    horizon: [
      { v: "3", t: "3 months" },
      { v: "6", t: "6 months" },
      { v: "12", t: "1 year" },
    ],
  },
];

const ALL = Object.fromEntries(QUESTIONS.filter((q) => q.options).flatMap((q) => q.options.map((o) => [q.key + ":" + o.v, o])));
/** jawab ka label (sidekick ke "soch raha hoon" lines ke liye) */
export const labelOf = (key, v) => (ALL[key + ":" + v] || {}).t || (typeof v === "string" ? v : ""); // apna likha jawab = wahi text
/** sawaal ke jawab par sidekick ka reaction (agle sawaal ke upar) */
export const reactionOf = (q, val) => {
  if (!q) return "";
  if (q.kind === "single") {
    const o = q.options.find((x) => x.v === val);
    return o ? o.r || "" : val ? `“${val}” — I love that! ✨` : "";
  }
  if (Array.isArray(val) ? val.length : val) return q.r || "";
  return "";
};
