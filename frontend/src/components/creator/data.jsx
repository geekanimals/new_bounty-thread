/**
 * Creator panel ka STATIC UI content — sidekicks, categories, languages, dream brands ki list, skills, tracker steps, ⌘K commands.
 * Ye Supabase se nahi aata (purane app mein bhi code mein hi tha). Asli data: services/creator.
 */
const I = (n) => `/creator/${n}`;

/* ---------- Sidekicks ---------- */
export const SIDEKICKS = [
  { id: "pip", name: "Pip", trait: "Dreamer", img: I("pip.png"), bg: "#e3f1fb" },
  { id: "mochi", name: "Mochi", trait: "Spark", img: I("mochi.png"), bg: "#fde7d6" },
  { id: "sprout", name: "Sprout", trait: "Grower", img: I("sprout.png"), bg: "#e5f3d9" },
  { id: "pebble", name: "Pebble", trait: "Calm", img: I("pebble.png"), bg: "#ebe7f6" },
  { id: "rumi", name: "Rumi", trait: "Explorer", img: I("rumi.png"), bg: "#fde5d8" },
  { id: "dot", name: "Dot", trait: "Helper", img: I("dot.png"), bg: "#e4ecf8" },
];
export const getSidekick = (id) => SIDEKICKS.find((s) => s.id === id) || SIDEKICKS[4];

/* ---------- Setup choices ---------- */
export const CATEGORIES = [
  { id: "food", label: "Food", img: I("cat-food.jpg") },
  { id: "beauty", label: "Beauty", img: I("cat-beauty.jpg") },
  { id: "fashion", label: "Fashion", img: I("cat-fashion.jpg") },
  { id: "fitness", label: "Fitness", img: I("cat-fitness.jpg") },
  { id: "pets", label: "Pets", img: I("cat-pets.jpg") },
  { id: "travel", label: "Travel", img: I("cat-travel.jpg") },
  { id: "lifestyle", label: "Lifestyle", img: I("cat-lifestyle.jpg") },
  { id: "tech", label: "Tech", img: I("cat-tech.jpg") },
  { id: "gaming", label: "Gaming", img: I("cat-gaming.jpg") },
  { id: "parenting", label: "Parenting", img: I("cat-parenting.jpg") },
  { id: "home", label: "Home & Decor", img: I("cat-home.jpg") },
  { id: "education", label: "Education", img: I("cat-education.jpg") },
];
export const FORMATS = ["Reels", "Stories", "Carousels", "UGC videos"];
export const LANGUAGES = ["Hindi", "Hinglish", "English", "Bengali", "Tamil", "Telugu", "Marathi", "Gujarati", "Kannada", "Malayalam", "Punjabi", "Odia", "Assamese", "Urdu"];

export const DREAM_BRANDS = [
  { id: "nike", name: "Nike", cat: "Sports", img: I("brand-nike.jpg") },
  { id: "nykaa", name: "Nykaa", cat: "Beauty", img: I("brand-nykaa.jpg") },
  { id: "boat", name: "boAt", cat: "Audio", img: I("brand-boat.jpg") },
  { id: "beardo", name: "Beardo", cat: "Grooming", img: I("brand-beardo.jpg") },
  { id: "snuggles", name: "Snuggles", cat: "Pets", img: I("brand-snuggles.jpg") },
  { id: "circle", name: "Circle", cat: "Lifestyle", img: I("brand-circle.jpg") },
];

export const COLLAB_TYPES = [
  { id: "barter", label: "Barter", note: "Products or experiences in return for content", icon: "🎁" },
  { id: "paid", label: "Paid", note: "A cash fee for your creative work", icon: "₹" },
  { id: "hybrid", label: "Hybrid", note: "A mix of product and payment", icon: "🎁+₹" },
  { id: "discuss", label: "Open to discuss", note: "", icon: "💬" },
];

/* ---------- Skills & resources (Figma ki exact lists) ---------- */
export const SKILLS = ["Modelling", "Live / Video Creator", "Video Editor", "Photographer", "Draw / Paint / Doodle", "Performance Arts", "Content Writer", "Singer", "Dancer", "Comedy / Acting", "Illustrator", "MC / Host", "Research", "DJ / Music", "Graphic Designer / UI UX", "Sustainability", "Performing Artist", "Ethical Hacking", "Coder / Developer", "Caregiver", "Digital Marketing", "Storytelling", "Meme"];
export const RESOURCES = ["Studio", "Camera", "Car", "Bike", "Meeting or Shooting Space", "Tripod", "Speaker", "Mike", "Lights"];

/* ---------- My Skills → "Learn & level up" (har skill ke 3 chhote, kaam ke tips) ---------- */
export const SKILL_TIPS = {
  "Modelling": ["Practise 5 go-to poses in front of a mirror and use them in every shoot.", "Keep your face towards the light — a window works better than a ring light.", "Look at the brand's own posts and match their mood and colours."],
  "Live / Video Creator": ["Hook the viewer in the first 2 seconds — start with the result, not the intro.", "Shoot vertical (9:16) and keep the product in frame for at least 3 seconds.", "Add captions — most people watch reels without sound."],
  "Video Editor": ["Cut every pause — fast cuts keep people watching till the end.", "Sync cuts to the beat of the trending audio you use.", "Export at 1080×1920 so Instagram doesn't blur your video."],
  "Photographer": ["Shoot in daylight near a window for soft, natural light.", "Use the rule of thirds — keep the product off-centre.", "Take 20+ shots and post only the best 1–3."],
  "Content Writer": ["Write the first line of your caption like a headline.", "Keep captions short; put details in the comments if needed.", "End with a question so people comment."],
  "Storytelling": ["Every reel needs a problem, a turn and a result — even in 15 seconds.", "Talk about how the product fits your real day, not its features.", "Show, don't tell — let the visuals carry the story."],
  "Comedy / Acting": ["Relatable beats random — build jokes around everyday moments.", "Keep the punchline in the last 3 seconds.", "Work the product into the joke instead of adding it at the end."],
  "Dancer": ["Learn trending choreography early — the first week gets the most reach.", "Film full-body with steady framing (use a tripod).", "Wear or show the product clearly at least once."],
  "Singer": ["Use a quiet room and a mic — clean audio matters more than video quality.", "Covers of trending songs get found faster.", "Keep it under 30 seconds for reels."],
  "Graphic Designer / UI UX": ["Use the brand's exact colours and fonts in your designs.", "Keep text big and short — people read on small screens.", "Show before / after or process clips; they get saved more."],
  "Digital Marketing": ["Check your Instagram insights weekly — post when your followers are online.", "Track which reels bring followers, not just views.", "Reply to every comment in the first hour."],
  "Meme": ["Use formats that are trending this week.", "Make the brand the punchline in a friendly way.", "Keep text readable without zooming."],
};
export const SKILL_TIPS_DEFAULT = ["Post one piece of work every week to show brands you're consistent.", "Save examples of work you love and study why they work.", "Ask a friend for honest feedback before you post."];

/* ---------- Campaigns ---------- */
export const TYPE_LABEL = { barter: "Barter", paid: "Paid", hybrid: "Hybrid" };
export const TYPE_ICON = { barter: "🎁 Barter", paid: "💰 Paid", hybrid: "🎁 Barter + 💰 Paid" };

/* Apply karne ke baad ka safar (campaign brief ki journey line) */
export const APPLY_JOURNEY = ["Apply", "Get selected", "Receive kit", "Create", "Your analytics"];
/* Har campaign type ki apni journey — [icon, label] */
export function journeyFor(kind, visit) {
  const paidVisit = !(visit && visit.mode === "experience");
  if (kind === "visit")
    return [["✎", "Apply"], ["✓", "Get selected"], ["📍", "Visit the place"], ["🎬", "Create"], paidVisit ? ["💰", "Get paid"] : ["📊", "Your analytics"]];
  if (kind === "paid") return [["✎", "Apply"], ["✓", "Get selected"], ["✍️", "Sign agreement"], ["🎬", "Create"], ["💰", "Get paid"]];
  if (kind === "barter_paid") return [["✎", "Apply"], ["✓", "Get selected"], ["📦", "Receive kit"], ["🎬", "Create"], ["💰", "Get paid"]];
  return [["✎", "Apply"], ["✓", "Get selected"], ["📦", "Receive kit"], ["🎬", "Create"], ["📊", "Your analytics"]];
}
/* Video deadline kab se shuru hoti hai */
export const deadlineFrom = (kind) => (kind === "visit" ? "your visit" : kind === "paid" ? "the brief" : "delivery");

/* ---------- My campaigns (after Apply) ---------- */
export const STEPS = [
  { key: "applied", label: "Applied" },
  { key: "selected", label: "Selected" },
  { key: "agreement", label: "Agreement" },
  { key: "products", label: "Products" },
  { key: "visit", label: "Visit" },
  { key: "address", label: "Address" },
  { key: "package", label: "Package" },
  { key: "draft", label: "Draft" },
  { key: "post", label: "Post" },
  { key: "verified", label: "Verified" },
  { key: "paid", label: "Paid" },
];

/* Har campaign type ke apne steps: Barter / Barter + Paid → Address + Package · Paid → seedha video · Physical visit → Visit */
export function stepsFor(m) {
  const f = (m && m._flow) || {};
  const visit = f.kind === "visit";
  const ship = f.needs_product !== false;
  const paid = !!f.paid;
  const pick = !!f.pick_on && ship && !visit; // Barter / Barter + Paid with a product list
  const gift = !!f.gift_only; // PR package with no content: done once the package arrives
  return STEPS.filter((x) =>
    x.key === "visit" ? visit : x.key === "products" ? pick : x.key === "address" || x.key === "package" ? ship && !visit : ["draft", "post", "verified"].includes(x.key) ? !gift : true
  ).map((x) => (x.key === "paid" && !paid ? { ...x, label: "Done" } : x));
}

/* Command bar (⌘K) */
export const COMMANDS = [
  { label: "Home", href: "/creator/home", icon: "home" },
  { label: "Discover", href: "/creator/discover", icon: "compass" },
  { label: "My campaigns", href: "/creator/my-campaigns", icon: "target" },
  { label: "Payments", href: "/creator/payments", icon: "wallet" },
  { label: "Media kit", href: "/creator/media-kit", icon: "layers" },
  { label: "Analytics", href: "/creator/analytics", icon: "chart" },
  { label: "Inbox", href: "/creator/messages", icon: "chat" },
  { label: "Instagram DMs", href: "/creator/messages/instagram", icon: "insta" },
  { label: "Profile", href: "/creator/profile", icon: "user" },
  { label: "Dream brands", href: "/creator/profile/dream-brands", icon: "heart" },
  { label: "Settings", href: "/creator/settings", icon: "settings" },
];
