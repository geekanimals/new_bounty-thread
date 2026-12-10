/*
 * Dream Life — "pehle socho": Sprout ke 6 sawaal (tiles, ek screen par ek).
 * key = save_dream_answers ki key. single = ek tap; multi = max tak chuno.
 */
export const QUESTIONS = [
  {
    key: "day_where",
    kind: "single",
    title: "Picture a perfect day, one year from now.",
    sub: "Where do you wake up?",
    options: [
      { v: "home", icon: "🏡", t: "My own home & setup" },
      { v: "mountains", icon: "🏔️", t: "In the mountains" },
      { v: "beach", icon: "🏖️", t: "By the beach" },
      { v: "city", icon: "🌆", t: "In a new city" },
      { v: "abroad", icon: "✈️", t: "Somewhere abroad" },
    ],
  },
  {
    key: "day_doing",
    kind: "single",
    title: "And what are you doing that day?",
    sub: "Pick the one that feels most like you.",
    options: [
      { v: "creating", icon: "🎬", t: "Shooting content I love" },
      { v: "travelling", icon: "🧳", t: "Exploring a new place" },
      { v: "family", icon: "👨‍👩‍👧", t: "Time with family" },
      { v: "own_thing", icon: "🚀", t: "Running my own thing" },
      { v: "learning", icon: "📚", t: "Learning something new" },
    ],
  },
  {
    key: "joy",
    kind: "multi",
    max: 3,
    title: "What makes you happiest?",
    sub: "Pick up to 3.",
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
    title: "What's holding you back right now?",
    sub: "Be honest — pick up to 2. This stays with you.",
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
    title: "If money and time were no problem…",
    sub: "…what would you do first?",
    options: [
      { v: "big_trip", icon: "🌍", t: "Take a big trip" },
      { v: "studio", icon: "🎙️", t: "Build my own studio" },
      { v: "full_time", icon: "📈", t: "Become a full-time creator" },
      { v: "own_brand", icon: "🛍️", t: "Start my own brand" },
      { v: "gift_family", icon: "🎁", t: "Gift something big to my family" },
      { v: "give_back", icon: "🌱", t: "Help my community" },
    ],
  },
  {
    key: "brands",
    kind: "brands",
    max: 3,
    title: "Which brand would make you say “I actually did it”?",
    sub: "Pick up to 3 — we'll add them to your dream brands.",
  },
  {
    key: "plan",
    kind: "plan",
    title: "Last one — how much can you give it?",
    sub: "So the plan is realistic for you.",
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
/** jawab ka label (Sprout ke "soch raha hoon" lines ke liye) */
export const labelOf = (key, v) => (ALL[key + ":" + v] || {}).t || "";
