// Travel partners (affiliate links via Travelpayouts), in one place.
//
// Used by the server-rendered guide pages (netlify/functions/guide.mts and
// guides-hub.mts) to pick which partner boxes to show, and in what order.
//
// PUSHING A PARTNER FORWARD ("boost")
// Add an entry to BOOSTS with the partner id and a date range. While it runs,
// that partner goes to the top of the "Book your trip" list on the travel
// guide, and gets the first box in every guide article where it is relevant
// (and in every "plan your trip" guide even if it is not). Dates are
// YYYY-MM-DD, inclusive, UK time. Example:
//   { partner: "yesim", from: "2027-06-01", to: "2027-08-31", note: "peak arrivals" },
//
// Every partner link carries rel="sponsored" and a "Partner link" label, as
// the affiliate disclosure (/affiliate) and Google require. Clicks are counted
// by lib/partner-clicks.js (only with the visitor's consent).

export const PARTNERS = {
  kiwi: {
    name: "Kiwi.com",
    url: "https://tp.media/r?marker=730720&trs=531424&p=4114&u=https%3A%2F%2Fwww.kiwi.com%2Fen%2Fsearch%2Fresults%2Fanywhere%2Fzanzibar-tz%2Fanytime%2Fanytime",
    label: "Flights to Zanzibar",
    title: "Compare flights to Zanzibar (ZNZ)",
    text: "Search fares from your nearest airport, including routes with one stop through Doha, Dubai, Istanbul or Addis Ababa.",
    cta: "Search flights",
    short: "Compare fares to ZNZ",
    topics: ["plan"],
    match: /flight|traveling-to|travelling|tui|july|entry|visa|month/,
  },
  yesim: {
    name: "Yesim",
    url: "https://yesim.tpk.ro/SqZML6lh",
    label: "eSIM and mobile data",
    title: "Have mobile data the moment you land",
    text: "A travel eSIM sets up before you fly, so maps, WhatsApp and taxi apps work at Zanzibar Airport. No SIM swap or queue.",
    cta: "Get a Zanzibar eSIM",
    short: "Data on landing",
    topics: ["plan", "living"],
    match: /connected|sim|internet|packing|entry|traveling-to|tui|nungwi/,
  },
  ekta: {
    name: "EKTA",
    url: "https://ektatraveling.tpk.ro/KYBNuSEy",
    label: "Travel insurance",
    title: "Get travel insurance before you go",
    text: "Zanzibar asks visitors for travel insurance. Cover medical care, delays and cancellations for your trip.",
    cta: "Get a quote",
    short: "Medical and trip cover",
    topics: ["plan"],
    match: /insurance|entry|visa|health|safety|safe|scooter|cycling|full-moon|healthcare/,
  },
  kiwitaxi: {
    name: "Kiwitaxi",
    url: "https://kiwitaxi.tpk.ro/q6fWMq56",
    label: "Airport transfer",
    title: "Book a fixed-price airport transfer",
    text: "A driver waits at Zanzibar Airport with your name, at a price agreed before you fly. Handy for late arrivals and the east coast.",
    cta: "Book a transfer",
    short: "Fixed price from ZNZ",
    topics: ["around", "stay"],
    match: /getting-around|transfer|airport|ferry|nungwi|kendwa|paje|-vs-|resort|hotel/,
  },
  gettransfer: {
    name: "GetTransfer",
    url: "https://gettransfer.tpk.ro/SWd0VRqG",
    label: "Private driver",
    title: "Hire a private driver for the day",
    text: "Compare offers from local drivers for day trips, transfers between beaches, or a ride back to the airport.",
    cta: "Compare drivers",
    short: "Day trips and transfers",
    topics: ["around"],
    match: /getting-around|scooter|cycling|driver|ferry/,
  },
  klook: {
    name: "Klook",
    url: "https://klook.tpk.ro/ywsBH4U8",
    label: "Tours and trips",
    title: "Book Zanzibar tours and day trips",
    text: "Spice farms, Prison Island, Mnemba snorkelling, Jozani Forest and Safari Blue, with free cancellation on many trips.",
    cta: "Browse tours",
    short: "Day trips and activities",
    topics: ["do", "stay"],
    match: /activit|beach|full-moon|taarab|culture|nungwi|kendwa|july|tour/,
  },
};

// Boosts: see the note at the top. Past entries can stay; they just stop applying.
export const BOOSTS = [
  // { partner: "yesim", from: "2027-06-01", to: "2027-08-31", note: "peak arrivals" },
];

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });

/** Partner ids boosted today, first-listed first. */
export function boosted(date = today()) {
  return BOOSTS.filter((b) => PARTNERS[b.partner] && b.from <= date && date <= b.to).map((b) => b.partner);
}

/** All partner ids, boosted ones first (for the "Book your trip" list). */
export function partnerOrder(date = today()) {
  const up = boosted(date);
  return [...new Set([...up, ...Object.keys(PARTNERS)])];
}

/**
 * Up to `max` partner ids for one guide ({ slug }, topic key): partners whose
 * keywords match the guide's slug first, then partners for its topic. A boosted
 * partner goes first if it fits the guide at all (or the guide is a planning one).
 */
export function partnersFor(post, topicKey, max = 2, date = today()) {
  const slug = String(post?.slug || "").toLowerCase();
  const score = (id) => (PARTNERS[id].match.test(slug) ? 2 : 0) + (PARTNERS[id].topics.includes(topicKey) ? 1 : 0);
  const fits = Object.keys(PARTNERS).filter((id) => score(id) > 0).sort((a, b) => score(b) - score(a));
  const up = boosted(date).filter((id) => fits.includes(id) || topicKey === "plan");
  return [...new Set([...up, ...fits])].slice(0, max);
}
