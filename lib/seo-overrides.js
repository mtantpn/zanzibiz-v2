// Search-result titles and descriptions for guides that Google already shows
// often (Search Console, Dec 2026) but that few people click. The page heading
// (h1) and the article itself stay as written; only the <title>, meta
// description and social previews change.
//
// Keyed by guide slug. An old slug (before a rename) also works, so an entry
// keeps applying if migration 055 later cleans the address.
// Keep titles under ~60 characters and descriptions under ~155, and only claim
// what the article actually says.

export const GUIDE_SEO = {
  // 298 impressions a month for "zanzibar travel guide" at position 7, no clicks.
  "7-days-in-zanzibar-the-perfect-itinerary-without-rushing-around-the-island": {
    title: "Zanzibar Itinerary: 7 Days Without Rushing | Travel Guide",
    description:
      "A relaxed 7-day Zanzibar itinerary, day by day: Stone Town, the spice farms, Nungwi or Kendwa, Mnemba, Jozani Forest and Paje, plus budget tips.",
  },
  // "cost of living in zanzibar": 153 impressions at position 8.5, no clicks.
  "cost-of-living-budgeting-in-zanzibar": {
    title: "Cost of Living in Zanzibar: Rent, Food & Prices (TZS/USD)",
    description:
      "Real Zanzibar prices: 1-bed rent from 1,000,000 TZS ($400) a month, meals, groceries, taxis, internet, school fees and clinic costs, in TZS and USD.",
  },
  // "british school of zanzibar fees structure", "schools in zanzibar".
  "education-options-and-international-schools-in-zanzibar": {
    title: "International Schools in Zanzibar: Fees & Options",
    description:
      "Zanzibar international schools compared, with fees: ISZ, British School of Zanzibar, KINS, SEC, ZACA, Feza and more, plus enrolment tips for parents.",
  },
  // "zanzibar to dar es salaam ferry", "zanzibar ferries" (position 11-26).
  "ferry-services-traveling-between-zanzibar-and-dar-es-salaam": {
    title: "Dar es Salaam to Zanzibar Ferry: Prices, Tickets & Tips",
    description:
      "Azam Marine and ZanFast ferries between Dar es Salaam and Zanzibar: fares from $35, crossing times, check-in, what to bring and arriving in Stone Town.",
  },
  // "nungwi", "nungwi beach" (position 30-45).
  "nungwi-zanzibar-the-ultimate-guide-to-zanzibar-s-most-famous-beach-paradise": {
    title: "Nungwi Beach, Zanzibar: Things to Do, Eat & Stay",
    description:
      "Nungwi, Zanzibar's famous northern beach: the best beaches, things to do, where to eat, nightlife, where to stay and the best time to visit.",
  },
  // "zanzibar tourist safety", "dangers in zanzibar" (position 75-90).
  "staying-safe-secure-in-zanzibar-a-practical-guide-for-visitors-and-expats": {
    title: "Is Zanzibar Safe? Safety Tips for Tourists and Expats",
    description:
      "Is Zanzibar safe? Practical advice on road and beach safety, petty crime, scams, health precautions, travel advisories and emergency contacts.",
  },
  // "starting a business in zanzibar" (position 11-15).
  "opening-a-business-in-zanzibar-a-friendly-guide": {
    title: "Starting a Business in Zanzibar: A Friendly Guide",
  },
};

/** The override for a guide, if any (also matches a slug ending in a timestamp). */
export function guideSeo(slug) {
  const s = String(slug || "");
  return GUIDE_SEO[s] || GUIDE_SEO[s.replace(/-[0-9]{10,}$/, "")] || null;
}
