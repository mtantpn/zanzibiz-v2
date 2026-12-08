// Travel guide topics, shared by the server-rendered pages
// (netlify/functions/travel-hub.mts, guides-index.mts) and the page scripts
// (travel-guide.html, blog.html), so both always group guides the same way.
//
// The database "category" values (tips, accommodation, transportation…) are
// too broad: "tips" alone held 14 of 32 guides. Topics are worked out from the
// slug first, then the category, so new guides land somewhere sensible
// without a database change. Setting a guide's category to a topic key
// (plan, stay, do, around, living) always wins.

export const TOPICS = [
  {
    key: "plan",
    slug: "plan-your-trip",
    label: "Plan your trip",
    short: "Plan",
    title: "Plan your Zanzibar trip: visas, seasons, flights and tips",
    intro: "Entry rules, the best time to go, flights, mobile data, money and staying safe: what to sort out before you travel to Zanzibar.",
    extra: [["Flights to Zanzibar", "/travel-guide/flights-to-zanzibar"]],
  },
  {
    key: "stay",
    slug: "where-to-stay",
    label: "Where to stay",
    short: "Stay",
    title: "Where to stay in Zanzibar: areas, hotels and resorts",
    intro: "Nungwi, Kendwa, Paje, Stone Town and the quieter east coast compared, plus resorts and boutique hotels worth knowing.",
    extra: [["Where to stay: areas compared", "/travel-guide/where-to-stay"], ["Hotels and resorts", "/travel-guide/hotels"]],
  },
  {
    key: "do",
    slug: "things-to-do",
    label: "Things to do and culture",
    short: "Do",
    title: "Things to do in Zanzibar: tours, beaches, culture and nightlife",
    intro: "Beach days, island tours, the Full Moon party, Taarab music and the local customs that make a visit go smoothly.",
    extra: [["Tours and day trips", "/travel-guide/tours"]],
  },
  {
    key: "around",
    slug: "getting-around",
    label: "Getting around",
    short: "Transport",
    title: "Getting around Zanzibar: transfers, ferries, scooters and taxis",
    intro: "Airport transfers, the Dar es Salaam ferry, dala-dalas, taxis, scooters and bikes: how to move around Unguja.",
    extra: [["Airport transfers", "/travel-guide/airport-transfers"]],
  },
  {
    key: "living",
    slug: "living-in-zanzibar",
    label: "Living in Zanzibar",
    short: "Living",
    title: "Living in Zanzibar: work permits, renting, banking and schools",
    intro: "For expats, remote workers and new business owners: permits, renting a house, banks, schools, healthcare and day-to-day costs.",
    extra: [],
  },
];

const KEYS = new Set(TOPICS.map((t) => t.key));
const LIVING = /work-permit|renting-a-house|bank|school|education|opening-a-business|registering|utilities|cost-of-living|connected-socially|food-shopping|healthcare/;
const STAY = /nungwi|-vs-|resort|hotel|where-to-stay/;

/** The topic key for a guide row ({ slug, category }). */
export function topicOf(p) {
  const slug = String(p?.slug || "").toLowerCase();
  const cat = String(p?.category || "").toLowerCase();
  if (KEYS.has(cat)) return cat;
  if (LIVING.test(slug)) return "living";
  if (cat === "transportation") return "around";
  if (cat === "accommodation" || STAY.test(slug)) return "stay";
  if (["activities", "beaches", "culture", "food"].includes(cat)) return "do";
  return "plan";
}

export const topicByKey = (key) => TOPICS.find((t) => t.key === key);
export const topicBySlug = (slug) => TOPICS.find((t) => t.slug === slug);
export const topicUrl = (t) => `/travel-guide/topics/${t.slug}`;
