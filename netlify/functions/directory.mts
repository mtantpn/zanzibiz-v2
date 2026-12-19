// Server-renders /directory/:category so search engines get the category's
// real title, an ItemList of its listings and plain <a href> links to every
// listing in the first HTML response. Unknown categories get a real 404.
// The page script (directory/category.html) still runs and swaps in the
// interactive grid, using the same titles and structured data.
import type { Config, Context } from "@netlify/functions";
import { db, esc, plain, rewriteHead, fillPlaceholder, template, htmlResponse, SITE, unavailableResponse, trailingSlashRedirect } from "./_lib/seo.mts";
import { areaLabel } from "./_lib/aio.mts";

interface Cat {
  label: string;
  /** Page heading in the words people search with ("… in Zanzibar" is added). */
  h1: string;
  icon: string;
  title: string;
  description: string;
  og: string;
}

// Zanzibar photos from Wikimedia Commons (credited on /directory).
const commons = (path: string) => `https://upload.wikimedia.org/wikipedia/commons/thumb/${path.replace("{w}", "1280")}`;

// Keep in step with CATEGORIES in directory/category.html.
const CATEGORIES: Record<string, Cat> = {
  accommodation: {
    h1: "Hotels, guesthouses and villas",
    label: "Accommodation",
    icon: "🏨",
    title: "Zanzibar Accommodation: Hotels & Guesthouses | ZanziBiz",
    description: "Hotels, resorts, villas, guesthouses and beach bungalows in Zanzibar.",
    og: commons("d/d6/Kendwa_Beach_%28Sunset_Kendwa_Hotel%29.JPG/{w}px-Kendwa_Beach_%28Sunset_Kendwa_Hotel%29.JPG"),
  },
  activities: {
    h1: "Tours and activities",
    label: "Tours & Activities",
    icon: "🤿",
    title: "Zanzibar Tour Operators & Activities | ZanziBiz",
    description: "Snorkelling, diving, dhow cruises, spice tours, safaris and more in Zanzibar.",
    og: commons("8/8a/Zanzibar_Dhow.jpg/{w}px-Zanzibar_Dhow.jpg"),
  },
  automotive: {
    h1: "Car hire, taxis and transfers",
    label: "Car hire & taxis",
    icon: "🚗",
    title: "Zanzibar Car Hire, Taxis & Transport | ZanziBiz",
    description: "Car hire, scooter rental, tuk-tuks, taxis and airport transfers in Zanzibar.",
    og: commons("9/91/DalaDala.jpg/{w}px-DalaDala.jpg"),
  },
  business: {
    h1: "Local services and shops",
    label: "Local Services",
    icon: "🏪",
    title: "Local Services & Businesses in Zanzibar | ZanziBiz",
    description: "Tradespeople, professionals, shops and everyday local businesses in Zanzibar.",
    og: commons("e/ee/Darajani_Market.jpg/{w}px-Darajani_Market.jpg"),
  },
  events: {
    h1: "Events and what’s on",
    label: "Events",
    icon: "🎉",
    title: "Events in Zanzibar: Festivals & What's On | ZanziBiz",
    description: "Festivals, cultural events, markets and things happening in Zanzibar.",
    og: commons("2/2c/Food_Market%2C_Stone_Town_%2810164244853%29.jpg/{w}px-Food_Market%2C_Stone_Town_%2810164244853%29.jpg"),
  },
  jobs: {
    h1: "Jobs and vacancies",
    label: "Jobs",
    icon: "💼",
    title: "Jobs in Zanzibar: Vacancies & Careers | ZanziBiz",
    description: "Job listings, vacancies and career opportunities in Zanzibar.",
    og: commons("f/f0/Darajani_market_fruit_sellers.jpg/{w}px-Darajani_market_fruit_sellers.jpg"),
  },
  "useful-info": {
    h1: "Useful info",
    label: "Useful Info",
    icon: "ℹ️",
    title: "Useful Info for Zanzibar | ZanziBiz",
    description: "Essential information, tips and resources for living and working in Zanzibar.",
    og: commons("4/4c/Dhow_Sunset%2C_Zanzibar_%2810164046475%29.jpg/{w}px-Dhow_Sunset%2C_Zanzibar_%2810164046475%29.jpg"),
  },
};

function metaDescription(c: Cat, n: number) {
  return n > 0
    ? `${c.description} Compare ${n} local listing${n !== 1 ? "s" : ""} and contact them directly.`
    : `${c.description} Browse local listings on ZanziBiz.`;
}

function card(l: any) {
  const imgs: string[] = Array.isArray(l.images) ? l.images.filter(Boolean) : [];
  const initials = String(l.title || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w: string) => w[0]).join("").toUpperCase();
  const href = `/business/${esc(encodeURIComponent(l.slug || l.id))}`;
  const featured = l.status === "boosted" || l.status === "featured";
  let wa = String(l.whatsapp || l.phone || "").replace(/\D/g, "");
  if (wa.startsWith("0")) wa = "255" + wa.slice(1);
  const tel = String(l.phone || "").replace(/[^\d+]/g, "");
  const area = areaLabel(l.location) || "Zanzibar";
  const tick = l.business_profiles?.verified
    ? `<svg class="zb-card-tick" viewBox="0 0 24 24" role="img" aria-label="Verified"><circle cx="12" cy="12" r="10" fill="#0A66B2"/><path d="M7.5 12.5l3 3 6-6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    : "";
  return `
            <article class="zb-card">
                <div class="zb-card-photo">
                    ${imgs[0] ? `<img class="zb-card-blur" src="${esc(imgs[0])}" alt="" aria-hidden="true" width="600" height="400" loading="lazy" decoding="async"><img class="zb-card-img" src="${esc(imgs[0])}" alt="${esc(l.title)}" width="600" height="400" loading="lazy" decoding="async">` : `<span class="zb-card-initials" aria-hidden="true">${esc(initials)}</span>`}
                    ${featured ? `<span class="zb-card-pill">Featured</span>` : ""}
                    ${imgs.length > 1 ? `<span class="zb-card-count">${imgs.length} photos</span>` : ""}
                    <button type="button" data-fav="${esc(l.id)}" class="zb-card-save" aria-label="Save ${esc(l.title)}" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg></button>
                </div>
                <div class="zb-card-body">
                    <div class="zb-card-meta"><span>${esc(area)}</span></div>
                    <h3 class="zb-card-title"><a href="${href}">${esc(l.title)}</a>${tick}</h3>
                    ${l.description ? `<p class="zb-card-desc">${esc(plain(l.description, 140))}</p>` : ""}
                    <div class="zb-card-actions">
                        ${wa ? `<a class="zb-btn-wa" href="https://wa.me/${wa}" rel="nofollow noopener">WhatsApp</a>` : `<a class="zb-btn-view" href="${href}">View details</a>`}
                        ${tel ? `<a class="zb-btn-call" href="tel:${esc(tel)}" aria-label="Call ${esc(l.title)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/></svg></a>` : ""}
                    </div>
                </div>
            </article>`;
}

// Fill the elements the page script would otherwise fill after loading.
function setText(html: string, id: string, text: string) {
  const re = new RegExp(`(<([a-z0-9]+)\\b[^>]*\\bid="${id}"[^>]*>)[\\s\\S]*?(</\\2>)`, "i");
  return html.replace(re, (_m, open, _tag, close) => `${open}${esc(text)}${close}`);
}

export default async (req: Request, context: Context) => {
  const trailing = trailingSlashRedirect(req);
  if (trailing) return trailing;
  const raw = decodeURIComponent(context.params.category || "");
  const key = raw.toLowerCase();
  // /directory/Accommodation -> /directory/accommodation
  if (key !== raw && CATEGORIES[key]) {
    return new Response(null, { status: 301, headers: { location: `/directory/${key}` } });
  }
  const page = await template(req, "/directory/category.html");
  const cat = CATEGORIES[key];
  const canonical = `${SITE}/directory/${encodeURIComponent(key)}`;
  if (!cat) {
    return htmlResponse(
      rewriteHead(page, {
        ldId: "pageSchema",
        title: "Category not found | ZanziBiz",
        description: "This directory category is not on ZanziBiz. Browse all categories.",
        canonical,
        noindex: true,
      }),
      404,
    );
  }

  let rows: any[] = [];
  try {
    rows = await db(
      `listings?select=id,title,slug,description,location,images,status,phone,whatsapp,business_profiles(verified)` +
        `&category=eq.${encodeURIComponent(key)}&status=in.(active,boosted,featured)` +
        `&order=status.desc,created_at.desc&limit=60`,
    );
  } catch (err) {
    console.error("directory render:", err);
    return unavailableResponse(page); // temporary: crawlers retry, visitors still get the client-side page
  }

  const n = rows.length;
  const description = metaDescription(cat, n);
  const heading = `${cat.h1} in Zanzibar`;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
          { "@type": "ListItem", position: 2, name: "Directory", item: `${SITE}/directory` },
          { "@type": "ListItem", position: 3, name: cat.label, item: canonical },
        ],
      },
      {
        "@type": "CollectionPage",
        "@id": canonical,
        url: canonical,
        name: heading,
        description,
        isPartOf: { "@id": `${SITE}/#website` },
        mainEntity: {
          "@type": "ItemList",
          name: heading,
          numberOfItems: n,
          itemListElement: rows.map((l, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${SITE}/business/${encodeURIComponent(l.slug || l.id)}`,
            name: l.title,
          })),
        },
      },
    ],
  };

  const body = n
    ? rows.map(card).join("")
    : `
            <div class="col-span-full text-center py-16">
                <h2 class="font-heading text-xl font-bold text-[#15191C] mb-2">No listings yet</h2>
                <p class="text-gray-500 text-sm mb-5">Be the first to list your business in this category.</p>
                <a href="/auth/signup.html" class="inline-block bg-[#FCD116] text-[#15191C] px-5 py-2.5 rounded-xl font-semibold text-sm">List your business</a>
            </div>`;

  let html = rewriteHead(page, {
    ssr: true,
    ldId: "pageSchema",
    // An empty category is a thin page: keep it out of the index (links are
    // still followed) until it has a listing. The sitemap leaves it out too.
    noindex: n === 0,
    title: cat.title,
    description,
    canonical,
    image: cat.og,
    jsonLd: [ld],
  });
  html = fillPlaceholder(html, body);
  html = html.replace(/(<h1\b[^>]*\bid="pageHeading"[^>]*>)[\s\S]*?(<\/h1>)/i, (_m, open, close) => `${open}<em>${esc(cat.h1)}</em> in Zanzibar${close}`);
  html = setText(html, "breadcrumbCategory", cat.label);
  html = setText(html, "pageSubheading", `${n} listing${n !== 1 ? "s" : ""} — ${cat.description}`);
  return htmlResponse(html);
};

export const config: Config = {
  path: "/directory/:category",
  // The page template itself (fetched above) and any other static file there.
  excludedPath: ["/directory/*.html"],
};
