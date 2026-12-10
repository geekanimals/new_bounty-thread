/*
 * Dream Life — photos (campaign card jaisi, tile ke left mein).
 * Apni theme ki photos public/creator se; baaki free Unsplash photos (browser mein seedha load — har ID check ki hui).
 */
const U = (id) => `https://unsplash.com/photos/${id}/download?w=480`;
const L = (n) => `/creator/${n}.jpg`;

export const PH = {
  // jagah
  Goa: U("IijeyJbmrec"),
  Manali: U("GoEOvCm5t3M"),
  Kashmir: U("Vshi5GAoWNQ"),
  Kerala: U("7vEV2-uFnhg"),
  Ladakh: U("d3Fakn-iRzM"),
  Rajasthan: U("ZgbzOZW9U3o"),
  Dubai: U("lMo2HjtoUpM"),
  Thailand: U("Yh8JsfaZLjQ"),
  Bali: U("vVkayXvZnwQ"),
  Japan: U("L4g8AJikgGg"),
  Europe: U("WSfJ4AqOwzI"),
  beach: U("ka14QMQlS1U"),
  mountains: U("xQT9j2Wpu0c"),
  backwaters: U("zBOmBd4lgl0"),
  // cheezein / kaam
  tripod: U("Afmj6XG2yVg"),
  editing: U("jhLKriqv3DE"),
  editing2: U("U4-_lvnjkd8"),
  mic: U("zVLCusXQSzs"),
  mic2: U("n30_i7mx62o"),
  family: U("WG7njld__04"),
  dance: U("0S4drpmfx9M"),
  scooter: U("SGRBSqNt14Y"),
  dslr: U("WxTL50b8ifA"),
  dslr2: U("McztPB7Uqx8"),
  room: U("_X8ScnC9vnY"),
  room2: U("IAARv_Yr5Vc"),
  jar: U("XrgB6EKyQNc"),
  jar2: U("JzpEZODZskY"),
  gold: U("aldDZePniqg"),
  gold2: U("jVPAwMAcNjM"),
  // apni theme
  home: L("cat-home"),
  travel: L("cat-travel"),
  food: L("cat-food"),
  fitness: L("cat-fitness"),
  fashion: L("cat-fashion"),
  beauty: L("cat-beauty"),
  tech: L("cat-tech"),
  education: L("cat-education"),
  lifestyle: L("cat-lifestyle"),
  parenting: L("cat-parenting"),
  pets: L("cat-pets"),
  brands: L("brand-nykaa"),
};

/** sawaal / detail ke har option ki photo: OPT["key:value"] */
const OPT = {
  "day_where:home": PH.home, "day_where:mountains": PH.Manali, "day_where:beach": PH.beach, "day_where:city": PH.Dubai, "day_where:abroad": PH.Europe,
  "day_doing:creating": PH.tripod, "day_doing:travelling": PH.travel, "day_doing:family": PH.family, "day_doing:own_thing": PH.fashion, "day_doing:learning": PH.education,
  "joy:create": PH.tripod, "joy:travel": PH.travel, "joy:help": PH.parenting, "joy:learn": PH.education, "joy:earn": PH.jar2, "joy:family": PH.family, "joy:fitness": PH.fitness, "joy:style": PH.fashion,
  "blocker:money": PH.jar, "blocker:time": PH.room2, "blocker:skills": PH.editing, "blocker:equipment": PH.dslr, "blocker:brands": PH.brands, "blocker:confidence": PH.mic2,
  "no_limits:big_trip": PH.Thailand, "no_limits:studio": PH.mic, "no_limits:full_time": PH.tripod, "no_limits:own_brand": PH.fashion, "no_limits:gift_family": PH.family, "no_limits:give_back": PH.parenting,
  // detail: skill
  "skill:Video editing": PH.editing, "skill:Photography": PH.dslr, "skill:Talking to camera": PH.tripod, "skill:Reel hooks & scripts": PH.editing2, "skill:Makeup & styling": PH.beauty, "skill:Speaking English": PH.mic, "skill:Dance": PH.dance, "skill:Cooking content": PH.food,
  // detail: things / gift
  "item:New phone": PH.tech, "item:Camera": PH.dslr2, "item:Ring light & mic": PH.mic, "item:Laptop": PH.editing2, "item:Bike / scooty": PH.scooter, "item:Something for home": PH.room,
  "item:A trip": PH.Kerala, "item:Jewellery": PH.gold, "item:Phone / TV": PH.tech, "item:A surprise party": PH.family,
  // detail: own brand
  "product:Clothing": PH.fashion, "product:Skincare & beauty": PH.beauty, "product:Food & snacks": PH.food, "product:Jewellery & accessories": PH.gold2, "product:Handmade & art": PH.home, "product:Fitness products": PH.fitness,
  // detail: studio
  "vibe:minimal": PH.room2, "vibe:cosy": PH.home, "vibe:colourful": PH.lifestyle, "vibe:plants": PH.room,
  // detail: give back
  "cause:Animals": PH.pets, "cause:Education": PH.education, "cause:Environment": PH.backwaters, "cause:Women": PH.beauty, "cause:Elders": PH.family, "cause:Mental health": PH.lifestyle,
};

/** option ki photo (na mile to null → sirf emoji) */
export const optImg = (key, v) => (key === "place" ? PH[v] : OPT[key + ":" + v]) || null;

// sapne ke naam se photo (Dream Board card) — pehle jagah / cheez, phir category
const RULES = [
  [/\bgoa\b/i, PH.Goa], [/manali|himachal|shimla/i, PH.Manali], [/kashmir|srinagar/i, PH.Kashmir], [/kerala|munnar|alleppey/i, PH.Kerala],
  [/ladakh|\bleh\b|spiti/i, PH.Ladakh], [/rajasthan|jaipur|udaipur|jodhpur/i, PH.Rajasthan], [/dubai/i, PH.Dubai], [/thailand|phuket|bangkok/i, PH.Thailand],
  [/bali/i, PH.Bali], [/japan|tokyo/i, PH.Japan], [/europe|paris|london|swiss|italy/i, PH.Europe],
  [/edit/i, PH.editing], [/photo/i, PH.dslr], [/camera/i, PH.dslr2], [/talking|speak|english|podcast/i, PH.mic], [/hook|script/i, PH.editing2],
  [/makeup|styling|beauty|skincare/i, PH.beauty], [/dance/i, PH.dance], [/cook|food|recipe/i, PH.food],
  [/phone|tv\b/i, PH.tech], [/laptop/i, PH.editing2], [/ring light|\bmic\b/i, PH.mic], [/bike|scooty|scooter/i, PH.scooter],
  [/jewel/i, PH.gold], [/studio/i, PH.room], [/home|room|decor/i, PH.room2], [/mom|dad|parents|family|sibling|grand/i, PH.family],
  [/brand/i, PH.fashion], [/animal|pet/i, PH.pets], [/earn|₹|money|save/i, PH.jar], [/trip|travel/i, PH.travel],
];
const CAT = { travel: PH.travel, skill: PH.education, money: PH.jar, things: PH.tech, lifestyle: PH.home };
export const dreamImg = (d) => {
  const s = String((d && d.title) || "");
  const hit = RULES.find(([rx]) => rx.test(s));
  return (hit && hit[1]) || CAT[d && d.category] || PH.lifestyle;
};
