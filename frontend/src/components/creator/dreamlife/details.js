/*
 * Dream Life — har chune sapne ki detail (travel: kahan / kiske saath / kya karna; skill: kaunsi / level …).
 * DETAILS[key] = { title, fields: [{ k, kind: tiles|chips|multi, q, options, max?, text? }] }
 * applyDetail(dream, det, a) → sapna usi detail se: naam, budget, milestones.
 */
const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
const BUDGET = [
  { v: "10000", t: "₹10,000" },
  { v: "25000", t: "₹25,000" },
  { v: "50000", t: "₹50,000" },
  { v: "100000", t: "₹1,00,000+" },
];

export const DETAILS = {
  travel: {
    title: "Ooh, a trip! 🧳 Tell me more.",
    fields: [
      {
        k: "place",
        kind: "tiles",
        q: "Where are we going?",
        text: "Somewhere else? Type it",
        options: [
          { v: "Goa", icon: "🏖️", r: "Goa! Beaches, sunsets and endless reels. 🌅" },
          { v: "Manali", icon: "🏔️", r: "Manali — snow, cafés and mountain views. ❄️" },
          { v: "Kashmir", icon: "🌷", r: "Kashmir — heaven on earth, for real. 🌷" },
          { v: "Kerala", icon: "🌴", r: "Kerala — backwaters and calm. 🌴" },
          { v: "Ladakh", icon: "🏍️", r: "Ladakh! A road trip of a lifetime. 🏍️" },
          { v: "Rajasthan", icon: "🏜️", r: "Rajasthan — forts, colours, royal vibes. 🏰" },
          { v: "Dubai", icon: "🌇", r: "Dubai — big, shiny and so much content. 🌇" },
          { v: "Thailand", icon: "🐘", r: "Thailand — islands and street food! 🍜" },
          { v: "Bali", icon: "🌺", r: "Bali — villas, temples and sunsets. 🌺" },
          { v: "Japan", icon: "🗾", r: "Japan! Cherry blossoms and neon nights. 🌸" },
          { v: "Europe", icon: "🏰", r: "Europe — a whole continent of stories. 🏰" },
        ],
      },
      {
        k: "when",
        kind: "chips",
        q: "When would you love to go?",
        options: [
          { v: "q1", t: "❄️ Jan – Mar" },
          { v: "q2", t: "☀️ Apr – Jun" },
          { v: "q3", t: "🌧️ Jul – Sep" },
          { v: "q4", t: "🪔 Oct – Dec" },
        ],
      },
      {
        k: "style",
        kind: "chips",
        q: "What kind of trip?",
        options: [
          { v: "budget", t: "🎒 Budget" },
          { v: "comfort", t: "🙂 Comfortable" },
          { v: "luxury", t: "✨ Luxury" },
        ],
      },
      {
        k: "with",
        kind: "chips",
        q: "Who's coming along?",
        options: [
          { v: "solo", t: "🎒 Just me" },
          { v: "friends", t: "👯 Friends" },
          { v: "family", t: "👨‍👩‍👧 Family" },
          { v: "partner", t: "💑 Partner" },
        ],
      },
      {
        k: "do",
        kind: "multi",
        max: 3,
        q: "What would you love to do there?",
        options: [
          { v: "food", t: "🍜 Try the food" },
          { v: "adventure", t: "🪂 Adventure" },
          { v: "nature", t: "🌿 Nature" },
          { v: "shopping", t: "🛍️ Shopping" },
          { v: "content", t: "🎥 Shoot content" },
          { v: "relax", t: "🧘 Just relax" },
        ],
      },
    ],
  },
  skill: {
    title: "Love that you want to grow 🌱 Which skill?",
    fields: [
      {
        k: "skill",
        kind: "tiles",
        q: "Which skill would change your game?",
        text: "Another skill? Type it",
        options: [
          { v: "Video editing", icon: "✂️", r: "Editing is a superpower — great pick. ✂️" },
          { v: "Photography", icon: "📷", r: "Photography — every frame a story. 📷" },
          { v: "Talking to camera", icon: "🎤", r: "Camera confidence changes everything. 🎤" },
          { v: "Reel hooks & scripts", icon: "✍️", r: "Hooks = views. Smart choice. ✍️" },
          { v: "Makeup & styling", icon: "💄", r: "Glow-up skills unlocked! 💄" },
          { v: "Speaking English", icon: "🗣️", r: "A new language opens new doors. 🗣️" },
          { v: "Dance", icon: "💃", r: "Dance! The most fun way to grow. 💃" },
          { v: "Cooking content", icon: "🍳", r: "Food content is always hungry for more. 🍳" },
        ],
      },
      {
        k: "level",
        kind: "chips",
        q: "Where are you right now?",
        options: [
          { v: "zero", t: "🌱 Starting from zero" },
          { v: "some", t: "🌿 I know a little" },
          { v: "master", t: "🌳 I want to master it" },
        ],
      },
      {
        k: "how",
        kind: "multi",
        max: 2,
        q: "How do you like to learn?",
        options: [
          { v: "videos", t: "📱 Short videos" },
          { v: "practice", t: "🔁 Practise daily" },
          { v: "mentor", t: "🧑‍🏫 From a mentor" },
          { v: "course", t: "🎓 An online course" },
        ],
      },
    ],
  },
  money: {
    title: "Let's put a number on it 💸",
    fields: [
      {
        k: "amount",
        kind: "chips",
        q: "How much a month from collabs would feel amazing?",
        options: [
          { v: "5000", t: "₹5,000" },
          { v: "15000", t: "₹15,000" },
          { v: "30000", t: "₹30,000" },
          { v: "50000", t: "₹50,000" },
          { v: "100000", t: "₹1,00,000" },
        ],
      },
      {
        k: "now",
        kind: "chips",
        q: "And how much do you earn from collabs right now?",
        options: [
          { v: "0", t: "₹0 so far" },
          { v: "2500", t: "Under ₹5,000" },
          { v: "10000", t: "₹5,000 – ₹15,000" },
          { v: "20000", t: "₹15,000+" },
        ],
      },
      {
        k: "for",
        kind: "multi",
        max: 3,
        q: "And what would that money change for you?",
        options: [
          { v: "save", t: "🏦 Save for my future" },
          { v: "family", t: "❤️ Help my family" },
          { v: "rent", t: "🏠 Pay rent / EMI" },
          { v: "quit", t: "🚪 Quit my job" },
          { v: "travel", t: "✈️ Travel more" },
          { v: "gear", t: "📷 Better gear" },
        ],
      },
    ],
  },
  things: {
    title: "Something you've been eyeing? 👀",
    fields: [
      {
        k: "item",
        kind: "tiles",
        q: "What do you want to get?",
        text: "Something else? Type it",
        options: [
          { v: "New phone", icon: "📱", r: "A new phone — better reels incoming! 📱" },
          { v: "Camera", icon: "📷", r: "A camera! Next-level shots. 📷" },
          { v: "Ring light & mic", icon: "💡", r: "Light + sound = pro content. 💡" },
          { v: "Laptop", icon: "💻", r: "A laptop — editing on the big screen. 💻" },
          { v: "Bike / scooty", icon: "🛵", r: "Wheels = freedom! 🛵" },
          { v: "Something for home", icon: "🛋️", r: "Making home cosier — love it. 🛋️" },
        ],
      },
      { k: "model", kind: "text", q: "Which one exactly? (optional)", ph: "e.g. iPhone 15, Sony ZV-E10, Activa 6G", max: 60 },
      { k: "budget", kind: "chips", q: "Roughly how much does it cost?", options: BUDGET },
    ],
  },
  gift: {
    title: "Aww 🥹 A gift for your family!",
    fields: [
      {
        k: "who",
        kind: "chips",
        q: "Who is it for?",
        options: [
          { v: "Mom", t: "👩 Mom" },
          { v: "Dad", t: "👨 Dad" },
          { v: "My parents", t: "👩‍❤️‍👨 Both parents" },
          { v: "My sibling", t: "🧒 Sibling" },
          { v: "My grandparents", t: "👵 Grandparents" },
        ],
      },
      {
        k: "item",
        kind: "tiles",
        q: "What are you thinking of gifting?",
        text: "Your own idea? Type it",
        options: [
          { v: "A trip", icon: "✈️", r: "A trip together — the best memories. ✈️" },
          { v: "Jewellery", icon: "💍", r: "Something they'll treasure forever. 💍" },
          { v: "Phone / TV", icon: "📺", r: "A tech upgrade for them — so sweet. 📺" },
          { v: "Something for home", icon: "🛋️", r: "Making their home special. 🛋️" },
          { v: "A surprise party", icon: "🎉", r: "A surprise party! They'll never forget it. 🎉" },
        ],
      },
      { k: "model", kind: "text", q: "Anything specific in mind? (optional)", ph: "e.g. gold earrings, a Goa trip, a 55-inch TV", max: 60 },
      {
        k: "occasion",
        kind: "chips",
        q: "For which occasion?",
        options: [
          { v: "birthday", t: "🎂 Their birthday" },
          { v: "anniversary", t: "💞 Anniversary" },
          { v: "festival", t: "🪔 Diwali / a festival" },
          { v: "surprise", t: "🎁 Just because" },
        ],
      },
      { k: "budget", kind: "chips", q: "Roughly how much?", options: BUDGET },
    ],
  },
  own_brand: {
    title: "Your own brand! 🛍️ Let's dream it up.",
    fields: [
      {
        k: "product",
        kind: "tiles",
        q: "What would you sell?",
        text: "Another idea? Type it",
        options: [
          { v: "Clothing", icon: "👕", r: "A clothing line — your style, worn by many. 👕" },
          { v: "Skincare & beauty", icon: "🧴", r: "Beauty brand — glowing idea! 🧴" },
          { v: "Food & snacks", icon: "🍪", r: "Snacks! Everyone loves a good bite. 🍪" },
          { v: "Jewellery & accessories", icon: "💍", r: "Accessories — small things, big style. 💍" },
          { v: "Handmade & art", icon: "🎨", r: "Handmade — every piece has a soul. 🎨" },
          { v: "Fitness products", icon: "🏋️", r: "Fitness brand — strong idea! 🏋️" },
        ],
      },
      {
        k: "for",
        kind: "chips",
        q: "Who is it for?",
        options: [
          { v: "women", t: "Women" },
          { v: "men", t: "Men" },
          { v: "kids", t: "Kids" },
          { v: "everyone", t: "Everyone" },
          { v: "pets", t: "Pets 🐾" },
        ],
      },
    ],
  },
  studio: {
    title: "Let's design your creator corner 🎙️",
    fields: [
      {
        k: "vibe",
        kind: "tiles",
        q: "What vibe do you want?",
        options: [
          { v: "minimal", icon: "🤍", t: "Minimal & clean", r: "Clean and calm — classy choice. 🤍" },
          { v: "cosy", icon: "🕯️", t: "Cosy & warm", r: "Warm and cosy — so inviting. 🕯️" },
          { v: "colourful", icon: "🌈", t: "Colourful & fun", r: "Colour pop! Your energy on screen. 🌈" },
          { v: "plants", icon: "🪴", t: "Plants & aesthetic", r: "Plants make everything prettier. 🪴" },
        ],
      },
      {
        k: "wish",
        kind: "multi",
        max: 4,
        q: "What's on your wishlist?",
        options: [
          { v: "light", t: "💡 Ring light" },
          { v: "mic", t: "🎙️ Mic" },
          { v: "backdrop", t: "🖼️ Backdrop" },
          { v: "tripod", t: "📐 Tripod" },
          { v: "neon", t: "✨ Neon sign" },
          { v: "shelves", t: "🗄️ Shelves for props" },
        ],
      },
      { k: "budget", kind: "chips", q: "Budget?", options: BUDGET },
    ],
  },
  give_back: {
    title: "That's beautiful 🌱 Tell me more.",
    fields: [
      {
        k: "cause",
        kind: "tiles",
        q: "Which cause is close to your heart?",
        text: "Another cause? Type it",
        options: [
          { v: "Animals", icon: "🐶", r: "Animals need voices like yours. 🐶" },
          { v: "Education", icon: "📚", r: "Education changes lives forever. 📚" },
          { v: "Environment", icon: "🌍", r: "For the planet — love it. 🌍" },
          { v: "Women", icon: "💪", r: "Empowering women — so powerful. 💪" },
          { v: "Elders", icon: "👵", r: "Caring for elders — a big heart. 👵" },
          { v: "Mental health", icon: "🧠", r: "Mental health matters so much. 🧠" },
        ],
      },
      {
        k: "how",
        kind: "multi",
        max: 2,
        q: "How would you like to help?",
        options: [
          { v: "content", t: "🎥 Awareness content" },
          { v: "money", t: "💰 Raise money" },
          { v: "volunteer", t: "🙌 Volunteer" },
          { v: "ngo", t: "🤝 Partner with an NGO" },
        ],
      },
    ],
  },
};

/** har sapne ke aakhir mein: "apne shabdon mein" (optional) */
export const OWN = { k: "own", kind: "text", q: "In your own words — why does this dream matter to you? (optional)", ph: "e.g. I promised my mom we'd see the snow together", max: 200 };
export const withOwn = (def) => (def ? { ...def, fields: [...def.fields, OWN] } : def);

/** chune options ke saaf naam (emoji ke bina) — note mein code-word nahi */
const labels = (dk, k, vals) => {
  const f = ((DETAILS[dk] || {}).fields || []).find((x) => x.k === k);
  return (Array.isArray(vals) ? vals : [vals])
    .map((v) => {
      const o = f && f.options.find((x) => x.v === v);
      return o ? String(o.t || o.v).replace(/^[^A-Za-z₹]+/, "") : v;
    })
    .join(", ");
};

/** sapne ki detail-screen kaunsi (gift wala "things" alag) */
export const detailKeyOf = (d, a) => (d.key === "things" && a.no_limits === "gift_family" ? "gift" : d.key);

/** detail ka reaction (tiles ka r) */
export const detailReaction = (dk, det) => {
  const def = DETAILS[dk];
  const f = def && def.fields[0];
  const v = det && det[f && f.k];
  const o = f && (f.options || []).find((x) => x.v === v);
  if (o && o.r) return o.r;
  if (dk === "money" && v) return `${inr(Number(v))} a month — a goal worth chasing! 💸`;
  const label = o ? String(o.t || o.v).replace(/^[^A-Za-z0-9₹]+/, "") : v;
  return label ? `${label} — love that! ✨` : "";
};

// jagah ke hisaab se ek seedha andaaza (safar + rehna + khana, 1 insaan) — sirf shuruaati target, creator badal sakta hai
const PLACE_COST = { Goa: 15000, Manali: 18000, Kashmir: 25000, Kerala: 20000, Ladakh: 30000, Rajasthan: 15000, Dubai: 60000, Thailand: 50000, Bali: 70000, Japan: 150000, Europe: 200000 };
const WITH_TXT = { friends: " with friends", family: " with family", partner: " with my partner", solo: " solo" };
const WITH_X = { friends: 1, family: 2, partner: 1.8, solo: 1 };
const STYLE_X = { budget: 0.7, comfort: 1, luxury: 2 };
const WHEN_TXT = { q1: "Jan – Mar", q2: "Apr – Jun", q3: "Jul – Sep", q4: "Oct – Dec" };
const STYLE_TXT = { budget: "budget", comfort: "comfortable", luxury: "luxury" };
const OCC_TXT = { birthday: "on their birthday", anniversary: "on their anniversary", festival: "this Diwali / festival", surprise: "as a surprise" };
/** us quarter ka agla mauka (beech wale mahine ki 15 tareekh; 30 din se kam bache to agle saal) */
const dateForQuarter = (q) => {
  const m = { q1: 1, q2: 4, q3: 7, q4: 10 }[q];
  if (m == null) return "";
  const now = new Date();
  let y = now.getFullYear();
  const at = (yy) => new Date(yy, m, 15);
  if (at(y) - now < 30 * 864e5) y += 1;
  return `${y}-${String(m + 1).padStart(2, "0")}-15`;
};
const SKILL_STEPS = {
  "Video editing": ["Pick one free editor (CapCut / VN)", "Learn cuts, captions and music sync", "Edit 4 reels — one a week", "Try one transition trend"],
  Photography: ["Learn light: shoot near a window", "Practise the rule of thirds for a week", "Shoot 20 photos of one theme", "Edit and post a carousel"],
  "Talking to camera": ["Record a 30-second intro (just for you)", "Talk to camera 2 minutes a day for a week", "Post your first talking reel", "Do a Q&A story"],
  "Reel hooks & scripts": ["Save 10 reels with great first lines", "Write 5 hooks for your niche", "Script 3 reels: hook → value → ending", "Compare which hook got more views"],
  "Makeup & styling": ["Learn one everyday look", "Practise 3 times this week", "Film a before / after reel", "Try one trending look"],
  "Speaking English": ["10 minutes a day: talk out loud", "Learn 5 new words a day", "Record a 1-minute English reel", "Do one English Q&A story"],
  Dance: ["Pick one trending song", "Learn the steps slowly, then at speed", "Film it in good light", "Post and try the next trend"],
  "Cooking content": ["Pick your signature dish", "Shoot top-down + close-ups", "Edit a 30-second recipe reel", "Post one recipe a week"],
};

/** detail → sapna (naam, budget, milestones); note mein detail ka saar */
export function applyDetail(d, det = {}, a = {}) {
  const months = Number(a.horizon) || 6;
  const out = { ...d, steps: d.steps.map((s) => ({ ...s })) };
  const notes = [];
  switch (detailKeyOf(d, a)) {
    case "travel": {
      const place = String(det.place || "").trim();
      if (place) {
        const base = PLACE_COST[place] || d.target_amount || 20000;
        const amt = Math.round((base * (WITH_X[det.with] || 1) * (STYLE_X[det.style] || 1)) / 1000) * 1000;
        out.title = `Trip to ${place}${WITH_TXT[det.with] || ""}`.slice(0, 80);
        out.target_amount = amt;
        const td = dateForQuarter(det.when);
        if (td) out.target_date = td;
        const mLeft = td ? Math.max(1, Math.round((new Date(td + "T00:00:00") - new Date()) / (30 * 864e5))) : months;
        const doTxt = (det.do || []).length ? labels("travel", "do", det.do).toLowerCase() : "";
        if (det.when) notes.push(`When: ${WHEN_TXT[det.when]}`);
        if (det.style) notes.push(`A ${STYLE_TXT[det.style]} trip`);
        out.steps = [
          { t: det.when ? `Pick exact dates for ${place} (${WHEN_TXT[det.when]})` : `Pick dates for ${place}`, done: false },
          { t: `Set the budget — ${inr(amt)} for a ${STYLE_TXT[det.style] || "comfortable"} trip (travel, stay, food)`, done: false },
          { t: `Do 2 travel / hotel collabs — ideally in ${place}`, done: false },
          { t: `Save ${inr(amt / mLeft)} a month from collabs`, done: false },
          { t: `Plan the ${place} content: 3 reels + 1 vlog`, done: false },
        ];
        if (doTxt) notes.push(`There: ${doTxt}`);
        out.why = `A trip to ${place}${WITH_TXT[det.with] || ""}${doTxt ? " — " + doTxt : ""}. Let's make it happen! ✈️`.replace(" solo", " on my own");
      }
      break;
    }
    case "skill": {
      const sk = String(det.skill || "").trim();
      if (sk) {
        const SK_TITLE = { "Talking to camera": "Get confident talking to camera", "Speaking English": "Speak English confidently", "Reel hooks & scripts": "Write reel hooks that stop the scroll", Dance: "Get great at dance reels", "Cooking content": "Make mouth-watering cooking reels" };
        out.title = (SK_TITLE[sk] || `Learn ${sk.toLowerCase()}`).slice(0, 80);
        const st = SKILL_STEPS[sk] || ["Find 3 good free tutorials", "Practise 20 minutes a day for 2 weeks", "Make one piece of content with it", "Ask for feedback and improve"];
        out.steps = [
          { t: det.level === "zero" ? "Start with the very basics — 15 min a day" : det.level === "master" ? "Pick one advanced technique to master" : "Fill one gap you already know you have", done: false },
          ...st.map((t) => ({ t, done: false })),
        ].slice(0, 6);
        if (det.how && det.how.length) notes.push(`Learning style: ${labels("skill", "how", det.how).toLowerCase()}`);
        out.why = det.level === "zero" ? `Starting ${sk.toLowerCase()} from zero — small daily steps. 🌱` : det.level === "master" ? `Taking ${sk.toLowerCase()} to the next level. 🚀` : `Getting better at ${sk.toLowerCase()} — one step at a time. ✨`;
      }
      break;
    }
    case "money": {
      const amt = Number(det.amount) || d.target_amount;
      out.title = `Earn ${inr(amt)} a month from collabs`;
      out.target_amount = amt;
      out.steps = out.steps.map((s) => (/^Reach /.test(s.t) ? { ...s, t: `Reach ${inr(amt)} in a single month` } : s));
      const now = det.now != null && det.now !== "" ? Number(det.now) : null;
      if (now != null) {
        const nowTxt = labels("money", "now", det.now);
        notes.push(`Earning now: ${nowTxt}`);
        // agla padaav abhi ki kamai se (₹0 → pehli kamai, warna double)
        const nextStop = now === 0 ? 5000 : Math.min(amt, Math.max(5000, Math.round((now * 2) / 1000) * 1000));
        if (nextStop < amt) out.steps = [{ t: now === 0 ? "Get your first paid collab" : `Reach ${inr(nextStop)} a month first`, done: false }, ...out.steps].slice(0, 12);
      }
      if (det.for && det.for.length) {
        out.why = `${inr(amt)} a month — so I can ${det.for.map((x) => ({ save: "save for my future", family: "help my family", rent: "pay rent / EMI", quit: "quit my job", travel: "travel more", gear: "buy better gear" })[x] || x).join(", ")}. 💸`;
      }
      break;
    }
    case "things": {
      const item = String(det.item || "").trim();
      const amt = Number(det.budget) || d.target_amount;
      if (item) {
        const tech = /phone|camera|light|mic|laptop/i.test(item);
        const model = String(det.model || "").trim();
        out.title = (model ? `Get my ${model}` : `Get my ${item.toLowerCase()}`).slice(0, 80);
        out.target_amount = amt;
        out.steps = [
          { t: model ? `Check the best price for the ${model}` : `Choose the exact ${item.toLowerCase()} I want`, done: false },
          { t: `Save ${inr(amt)} from collabs (${inr(amt / months)} a month)`, done: false },
          { t: tech ? "Look for tech / gadget barter collabs" : "Look for collabs in this category", done: false },
          { t: `Unbox it on camera 🎉`, done: false },
        ];
      } else if (amt) out.target_amount = amt;
      break;
    }
    case "gift": {
      const who = det.who || "my family";
      const model = String(det.model || "").trim();
      const item = model || String(det.item || "").trim();
      const amt = Number(det.budget) || d.target_amount;
      const occ = OCC_TXT[det.occasion];
      out.title = `${item ? item.charAt(0).toUpperCase() + item.slice(1) : "A special gift"} for ${who.replace(/^My /, "my ")}`.slice(0, 80);
      out.target_amount = amt;
      if (occ) notes.push(`Giving it ${occ}`);
      out.steps = [
        { t: `Decide the exact gift${item ? ` (${item.toLowerCase()})` : ""}`, done: false },
        { t: `Save ${inr(amt)} from collabs`, done: false },
        { t: occ ? `Plan to give it ${occ}` : "Pick a day that matters (birthday / anniversary)", done: false },
        { t: "Give it — and capture their reaction ❤️", done: false },
      ];
      break;
    }
    case "own_brand": {
      const p = String(det.product || "").trim();
      if (p) out.title = `Start my own ${p.toLowerCase()} brand`.slice(0, 80);
      if (det.for) notes.push(`For: ${labels("own_brand", "for", det.for).toLowerCase()}`);
      break;
    }
    case "studio": {
      const vibe = { minimal: "minimal", cosy: "cosy", colourful: "colourful", plants: "plant-filled" }[det.vibe];
      if (vibe) out.title = `My ${vibe} studio corner`;
      if (det.budget) out.target_amount = Number(det.budget);
      if (det.wish && det.wish.length) out.steps = [{ t: `Get: ${labels("studio", "wish", det.wish).toLowerCase()}`, done: false }, ...out.steps.slice(1)];
      break;
    }
    case "give_back": {
      const c = String(det.cause || "").trim();
      if (c) out.title = `Use my content to help ${c.toLowerCase()}`.slice(0, 80);
      if (det.how && det.how.length) notes.push(`How: ${labels("give_back", "how", det.how).toLowerCase()}`);
      break;
    }
    default:
  }
  // why abhi bhi suggestion wali generic line ho to detail ke reaction se personal karo
  if (out.why === d.why) {
    const dk = detailKeyOf(d, a);
    const f = ((DETAILS[dk] || {}).fields || []).find((x) => x.kind === "tiles");
    const o = f && f.options.find((x) => x.v === det[f.k]);
    if (o && o.r) out.why = o.r;
  }
  const own = String(det.own || "").trim();
  if (own) out.why = `“${own.slice(0, 200)}”`;
  out.note = [d.note, ...notes].filter(Boolean).join(" · ");
  return out;
}
