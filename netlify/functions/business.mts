// Server-renders /business/:slug so search engines and AI crawlers get the
// listing's real title, description, contact details and structured data in
// the first HTML response, and unknown slugs get a real 404.
import type { Config, Context } from "@netlify/functions";
import { db, esc, plain, rewriteHead, fillPlaceholder, template, htmlResponse, SITE, unavailableResponse, trailingSlashRedirect } from "./_lib/seo.mts";
import { topicOf, topicByKey, topicUrl } from "../../lib/guide-topics.js";
import { listingFacts, listingSummary, factsHtml, listingFaqs, faqHtml, openingHoursSpec, longDate, areaLabel, ORG_ID } from "./_lib/aio.mts";

const LABELS: Record<string, string> = {
  business: "Local Services",
  activities: "Tours & Activities",
  accommodation: "Accommodation",
  automotive: "Car hire & taxis",
  jobs: "Jobs",
  events: "Events",
  "useful-info": "Useful Info",
};

const SCHEMA_TYPE: Record<string, string> = {
  accommodation: "LodgingBusiness",
  // Tour operators sell trips; they are not places to visit.
  activities: "TravelAgency",
  // Mostly car hire, transfers and taxis.
  automotive: "AutoRental",
};

// <title>: as much of "Name – Category in Area | ZanziBiz" as fits in the
// ~60 characters search results show, dropping the least useful part first.
function listingTitle(name: string, cat: string, area: string): string {
  const options = [`${name} – ${cat} in ${area} | ZanziBiz`, `${name} – ${cat} in ${area}`, `${name}, ${area} | ZanziBiz`, `${name} | ZanziBiz`];
  return options.find((t) => t.length <= 60) || name;
}

export default async (req: Request, context: Context) => {
  const trailing = trailingSlashRedirect(req);
  if (trailing) return trailing;
  const slug = decodeURIComponent(context.params.slug || "");
  const page = await template(req, "/business/listing.html");
  const SELECT =
    `listings?select=id,title,slug,description,category,subcategory,location,address,phone,email,website,whatsapp,what3words,images,features,business_hours,price,status,created_at,updated_at,business_profiles(business_name,verified)`;
  const LIVE = `&status=in.(active,boosted,featured)&limit=1`;
  let rows: any[] = [];
  try {
    rows = await db(`${SELECT}&slug=eq.${encodeURIComponent(slug)}${LIVE}`);
    // Older listings without a slug are linked by id: find them, and send
    // ids of listings that do have a slug to the slug URL.
    // Renamed listings (migration 055 removed the long number from old
    // addresses): send the old address on to the new one.
    if (!rows.length) {
      const moved = await db<any[]>(`old_slugs?select=new_slug&kind=eq.listing&old_slug=eq.${encodeURIComponent(slug)}&limit=1`).catch(() => []);
      if (moved[0]?.new_slug) {
        return new Response(null, { status: 301, headers: { location: `/business/${encodeURIComponent(moved[0].new_slug)}` } });
      }
    }
    if (!rows.length && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug)) {
      rows = await db(`${SELECT}&id=eq.${slug}${LIVE}`);
      if (rows[0]?.slug) {
        return new Response(null, { status: 301, headers: { location: `/business/${encodeURIComponent(rows[0].slug)}` } });
      }
    }
  } catch (err) {
    console.error("business render:", err);
    return unavailableResponse(page); // temporary: crawlers retry, visitors still get the client-side page
  }
  const l = rows[0];
  if (!l) {
    return htmlResponse(
      rewriteHead(page, {
        ldId: "structured-data",
        title: "Listing not found | ZanziBiz",
        description: "This listing is no longer on ZanziBiz.",
        canonical: `${SITE}/business/${encodeURIComponent(slug)}`,
        noindex: true,
      }),
      404,
    );
  }

  const cat = LABELS[l.category] || l.category || "Business";
  const facts = listingFacts(l, cat);
  // "stone-town" -> "Stone Town"; "other" or empty -> "Zanzibar"
  const area = facts.area || "Zanzibar";
  const url = `${SITE}/business/${encodeURIComponent(l.slug || l.id)}`;
  const images: string[] = Array.isArray(l.images) ? l.images.filter(Boolean) : [];
  // Meta description: the owner's text if it says enough, else a summary
  // built from the listing's own facts (see listingSummary in _lib/aio.mts).
  // Short owner text (under ~120 characters) is followed by the summary, so
  // the description fills the ~155 characters search results show.
  const own = plain(l.description, 1000);
  const description =
    own.length >= 120
      ? plain(own, 155)
      : own.length >= 40
        ? plain(`${own.replace(/[.!\s]*$/, ".")} ${cat} in ${area}, Zanzibar. Contact them directly through ZanziBiz.`, 155)
        : plain(listingSummary(facts, l.description), 155) || `${l.title}: ${cat} in ${area}, Zanzibar.`;
  let wa = String(l.whatsapp || l.phone || "").replace(/\D/g, "");
  if (wa.startsWith("0")) wa = "255" + wa.slice(1); // local numbers: 07xx… -> 2557xx…

  const ld: any = {
    "@context": "https://schema.org",
    "@type": SCHEMA_TYPE[l.category] || "LocalBusiness",
    "@id": url,
    name: l.title,
    url,
    description: plain(l.description, 500) || undefined,
    image: images.length ? images.slice(0, 5) : undefined,
    telephone: l.phone || undefined,
    email: l.email || undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: l.address || undefined,
      addressLocality: area,
      addressRegion: "Zanzibar",
      addressCountry: "TZ",
    },
    sameAs: l.website ? [/^https?:\/\//i.test(l.website) ? l.website : `https://${l.website}`] : undefined,
    openingHoursSpecification: openingHoursSpec(facts.hours),
    amenityFeature: facts.features.length
      ? facts.features.map((name) => ({ "@type": "LocationFeatureSpecification", name, value: true }))
      : undefined,
    // This page is ZanziBiz's directory entry for the business.
    subjectOf: { "@type": "WebPage", "@id": `${url}#page`, url, publisher: { "@id": ORG_ID } },
  };
  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: cat, item: `${SITE}/directory/${l.category}` },
      { "@type": "ListItem", position: 3, name: l.title, item: url },
    ],
  };

  // Plain links to other listings in the same category, so crawlers that do
  // not run JavaScript can move between listings (not only via the sitemap).
  const related: any[] = await db<any[]>(
    `listings?select=title,slug,location&category=eq.${encodeURIComponent(l.category)}` +
      `&status=in.(active,boosted,featured)&slug=not.is.null&slug=neq.${encodeURIComponent(l.slug || "")}` +
      `&order=status.desc,updated_at.desc&limit=6`,
  ).catch(() => []);
  const relatedHtml = related.length
    ? `<nav class="mt-10" aria-labelledby="related-heading">
          <h2 id="related-heading" class="text-xl font-semibold mb-3">More ${esc(cat)} in Zanzibar</h2>
          <ul class="grid sm:grid-cols-2 gap-2">${related
            .map((r) => {
              const a = areaLabel(r.location);
              return `<li><a class="text-[#0A66B2] font-medium" href="/business/${esc(encodeURIComponent(r.slug))}">${esc(r.title)}</a>${a ? ` <span class="text-gray-500 text-sm">· ${esc(a)}</span>` : ""}</li>`;
            })
            .join("")}</ul>
          <p class="mt-3"><a class="text-[#0A66B2] font-semibold" href="/directory/${esc(l.category)}">See all ${esc(cat)} listings</a></p>
        </nav>`
    : "";

  // "Plan your visit": travel guides on the topic closest to this listing.
  const TOPIC_OF_CATEGORY: Record<string, string> = { accommodation: "stay", activities: "do", automotive: "around", events: "do", business: "living", jobs: "living" };
  const tkey = TOPIC_OF_CATEGORY[l.category] || "plan";
  const topic = topicByKey(tkey);
  const guides = (await db<any[]>(
    "blog_posts?select=title,slug,category&status=eq.published&slug=not.is.null&order=updated_at.desc&limit=200",
  ).catch(() => [])).filter((g) => topicOf(g) === tkey).slice(0, 4);
  const guidesHtml = guides.length && topic
    ? `<nav class="mt-10" aria-labelledby="guides-heading">
          <h2 id="guides-heading" class="text-xl font-semibold mb-3">Plan your visit: Zanzibar guides</h2>
          <ul class="space-y-2">${guides
            .map((g) => `<li><a class="text-[#0A66B2] font-medium" href="/travel-guide/${esc(encodeURIComponent(g.slug))}">${esc(g.title)}</a></li>`)
            .join("")}</ul>
          <p class="mt-3"><a class="text-[#0A66B2] font-semibold" href="${topicUrl(topic)}">More on ${esc(topic.label.toLowerCase())}</a></p>
        </nav>`
    : "";

  const summary = listingSummary(facts, l.description);
  const faqs = listingFaqs(facts);
  const body = `
      <article class="text-left" data-ssr>
        <nav class="text-sm text-gray-500 mb-4"><a href="/">Home</a> › <a href="/directory/${esc(l.category)}">${esc(cat)}</a> › ${esc(l.title)}</nav>
        ${images[0] ? `<img src="${esc(images[0])}" alt="${esc(l.title)}" class="w-full max-h-[420px] object-contain bg-[#F3F4F6] rounded-2xl mb-2" loading="eager" fetchpriority="high" decoding="async">` : ""}
        ${images.length > 1 ? `<div class="flex gap-2 overflow-x-auto mb-6">${images.slice(1).map((src, i) => `<img src="${esc(src)}" alt="${esc(l.title)} photo ${i + 2}" class="flex-shrink-0 w-24 h-24 object-cover rounded-lg" loading="lazy" decoding="async">`).join("")}</div>` : images[0] ? `<div class="mb-4"></div>` : ""}
        <h1 class="text-3xl md:text-4xl mb-2">${esc(l.title)}</h1>
        <p class="text-gray-600 mb-4">${esc(cat)} · ${esc(area)}${facts.verified ? " · Verified" : ""}${l.status === "boosted" || l.status === "featured" ? ` · <span class="inline-block text-xs font-bold uppercase tracking-wider bg-[#FCD116] text-[#15191C] px-2 py-0.5 rounded">Featured (paid)</span>` : ""}</p>
        <p class="text-lg text-[#15191C] mb-6" data-summary="listing">${esc(summary)}</p>
        <div class="flex flex-wrap gap-3 mb-6">
          ${wa ? `<a class="px-5 py-3 rounded-full bg-[#12803E] text-white font-semibold" href="https://wa.me/${wa}">WhatsApp</a>` : ""}
          ${l.phone ? `<a class="px-5 py-3 rounded-full border border-gray-300 font-semibold" href="tel:${esc(l.phone)}">Call ${esc(l.phone)}</a>` : ""}
          ${l.website ? `<a class="px-5 py-3 rounded-full border border-gray-300 font-semibold" href="${esc(/^https?:\/\//i.test(l.website) ? l.website : `https://${l.website}`)}" rel="nofollow noopener">Website</a>` : ""}
        </div>
        ${l.description ? `<h2 class="text-xl font-semibold mb-2">About ${esc(l.title)}</h2>
        <div class="prose max-w-none mb-8">${esc(l.description).replace(/\n/g, "<br>")}</div>` : ""}
        <div data-ssr-extra>
        <section class="mb-8" aria-labelledby="facts-heading">
          <h2 id="facts-heading" class="text-xl font-semibold mb-3">Key facts</h2>
          ${factsHtml(facts)}
        </section>
        ${faqHtml(faqs, `Questions about ${l.title}`)}
        ${relatedHtml}
        ${guidesHtml}
        <p class="mt-8 text-xs text-gray-500">Details on this page are supplied by the business${facts.verified ? " and the profile has been verified by the ZanziBiz team" : ""}${facts.updated ? `; last updated ${esc(longDate(facts.updated))}` : ""}. Check prices and hours with the business before you travel. Source: <a class="text-[#0A66B2]" href="${esc(url)}">ZanziBiz, the Zanzibar business directory</a>. <a class="text-[#0A66B2]" href="/about#listings">How listings work</a>.</p>
        </div>
      </article>`;

  let html = rewriteHead(page, {
    ssr: true,
    ldId: "structured-data",
    title: listingTitle(l.title, cat, area),
    description,
    canonical: url,
    image: images[0],
    type: "business.business",
    // Jobs and events are not businesses: until they carry the fields
    // JobPosting / Event need (dates, employer), they get breadcrumbs only.
    jsonLd: l.category === "jobs" || l.category === "events" ? [crumbs] : [ld, crumbs],
  });
  html = fillPlaceholder(html, body);
  // One h1 per page: the interactive view's empty title becomes a div until
  // the page script swaps the server article out and promotes it again.
  html = html.replace(/<h1 id="listing-title"([^>]*)><\/h1>/, '<div id="listing-title" data-h1$1></div>');
  return htmlResponse(html);
};

export const config: Config = {
  path: "/business/:slug",
  // The page templates, and the private pages if someone drops ".html".
  excludedPath: ["/business/*.html", "/business/dashboard", "/business/topup"],
};
