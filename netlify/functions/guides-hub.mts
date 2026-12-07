// Server-renders the travel guide index pages so search engines and AI
// assistants (which mostly do not run JavaScript) get every guide as a plain
// <a href> link, with excerpt and date, in the first HTML response:
//   /travel-guide                 hub: featured + latest guides, every guide by topic
//   /travel-guide/all             archive: every guide as a card
//   /travel-guide/topics/:topic   one topic page per topic (see lib/guide-topics.js)
// The page scripts only add search and filtering on top.
import type { Config, Context } from "@netlify/functions";
import { db, esc, plain, rewriteHead, fillPlaceholder, template, htmlResponse, SITE, unavailableResponse } from "./_lib/seo.mts";
import { ORG_ID, isoDate, longDate } from "./_lib/aio.mts";
import { TOPICS, topicOf, topicBySlug, topicUrl } from "../../lib/guide-topics.js";
import { PARTNERS, partnerOrder } from "../../lib/partners.js";

// "Book your trip" rows, boosted partners first (see lib/partners.js).
// Kiwi has its own row above these (our flights guide), so it is skipped here.
function partnerRows() {
  return partnerOrder()
    .filter((id) => id !== "kiwi")
    .map((id) => {
      const x = (PARTNERS as any)[id];
      return `<a class="tg-book-row" href="${esc(x.url)}" target="_blank" rel="sponsored noopener noreferrer" data-affiliate-partner="${esc(id)}" data-affiliate-stage="sidebar">
                        <span><b>${esc(x.label)}</b><small>via ${esc(x.name)}</small></span><span class="tg-book-btn">${esc(x.cta.split(" ")[0])}</span>
                    </a>`;
    })
    .join("\n                    ");
}

interface Post {
  title: string;
  slug: string;
  category: string | null;
  excerpt: string | null;
  content: string | null;
  featured_image: string | null;
  created_at: string;
  updated_at: string | null;
}

const HUB_IMAGE =
  "https://images.pexels.com/photos/3601425/pexels-photo-3601425.jpeg?auto=compress&cs=tinysrgb&w=1200&h=630&fit=crop";

const href = (p: Post) => `/travel-guide/${encodeURIComponent(p.slug)}`;
const minutes = (p: Post) => Math.max(2, Math.round(plain(p.content, 1e6).split(" ").length / 220));
const updated = (p: Post) => isoDate(p.updated_at) || isoDate(p.created_at);
const summary = (p: Post, max = 150) => plain(p.excerpt || p.content, max);

function dateLine(p: Post) {
  const d = updated(p);
  return `${d ? `Updated <time datetime="${d}">${esc(longDate(d))}</time> · ` : ""}${minutes(p)} min read`;
}

function img(p: Post, cls: string, eager = false) {
  return p.featured_image
    ? `<img class="${cls}" src="${esc(p.featured_image)}" alt="" width="800" height="450" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`
    : `<span class="${cls} tg-noimg" aria-hidden="true"></span>`;
}

const topicLabel = (p: Post) => TOPICS.find((t) => t.key === topicOf(p))!;

/* ── Hub (/travel-guide) ── */

function hubLatest(posts: Post[]) {
  const [f, ...rest] = posts;
  if (!f) return "";
  const t = topicLabel(f);
  const cards = rest.slice(0, 4).map((p) => {
    const pt = topicLabel(p);
    return `
                <article class="tg-card">
                    <a class="tg-card-img" href="${href(p)}" tabindex="-1" aria-hidden="true">${img(p, "tg-img")}</a>
                    <a class="tg-kicker" href="${topicUrl(pt)}">${esc(pt.label)}</a>
                    <h3><a href="${href(p)}">${esc(p.title)}</a></h3>
                    <p>${esc(summary(p, 110))}</p>
                    <p class="tg-meta">${dateLine(p)}</p>
                </article>`;
  });
  return `
            <article class="tg-feat">
                <a class="tg-feat-img" href="${href(f)}" tabindex="-1" aria-hidden="true">${img(f, "tg-img", true)}</a>
                <div class="tg-feat-text">
                    <a class="tg-kicker" href="${topicUrl(t)}">${esc(t.label)}</a>
                    <h2><a href="${href(f)}">${esc(f.title)}</a></h2>
                    <p>${esc(summary(f, 220))}</p>
                    <p class="tg-meta">By <a href="/about">ZanziBiz</a> · ${dateLine(f)}</p>
                </div>
            </article>
            <h2 class="tg-sub">Latest guides</h2>
            <div class="tg-cards">${cards.join("")}
            </div>`;
}

function hubTopics(posts: Post[]) {
  return TOPICS.map((t) => {
    const mine = posts.filter((p) => topicOf(p) === t.key);
    const links = [
      ...mine.map((p) => `<li><a href="${href(p)}">${esc(p.title)}</a></li>`),
      ...t.extra.map(([label, url]) => `<li><a href="${url}">${esc(label)}</a></li>`),
    ];
    return `
                <section class="tg-topic" id="topic-${t.key}" aria-labelledby="h-topic-${t.key}">
                    <h3 id="h-topic-${t.key}"><a href="${topicUrl(t)}">${esc(t.label)}</a></h3>
                    <p>${esc(t.intro)}</p>
                    <ul>${links.join("")}</ul>
                    <a class="tg-more" href="${topicUrl(t)}">More in ${esc(t.label)}</a>
                </section>`;
  }).join("");
}

/* ── Archive and topic pages (blog.html) ── */

function archiveCard(p: Post) {
  const t = topicLabel(p);
  return `
                <article class="blog-card">
                    <a href="${href(p)}" class="block aspect-video overflow-hidden" style="background:#F3EFE6;" tabindex="-1" aria-hidden="true">${img(p, "w-full h-full object-cover")}</a>
                    <div class="p-6">
                        <a href="${topicUrl(t)}" class="text-xs font-semibold" style="color:#0A66B2;">${esc(t.label)}</a>
                        <h2 class="font-display text-xl font-bold mt-1 mb-2"><a href="${href(p)}" style="color:#15191C;">${esc(p.title)}</a></h2>
                        <p class="text-sm line-clamp-3" style="color:#5B6368;">${esc(summary(p, 180))}</p>
                        <p class="text-xs mt-3" style="color:#6B7A8D;">${dateLine(p)}</p>
                    </div>
                </article>`;
}

function itemList(name: string, url: string, posts: Post[]) {
  return {
    "@type": "ItemList",
    name,
    numberOfItems: posts.length,
    itemListElement: posts.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + href(p), name: p.title })),
  };
}

const crumbs = (items: [string, string][]) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + url })),
});

export default async (req: Request, context: Context) => {
  const path = new URL(req.url).pathname.replace(/\/+$/, "") || "/";
  const isHub = path === "/travel-guide";
  const topicSlug = context.params?.topic ? decodeURIComponent(context.params.topic) : "";
  const topic = topicSlug ? topicBySlug(topicSlug) : undefined;
  const page = await template(req, isHub ? "/travel-guide.html" : "/blog.html");

  if (topicSlug && !topic) {
    return htmlResponse(
      rewriteHead(page, {
        title: "Topic not found | ZanziBiz",
        description: "This travel guide topic is not on ZanziBiz. Browse all guides.",
        canonical: `${SITE}/travel-guide/all`,
        noindex: true,
      }),
      404,
    );
  }

  let posts: Post[] = [];
  try {
    posts = await db<Post[]>(
      "blog_posts?select=title,slug,category,excerpt,content,featured_image,created_at,updated_at" +
        "&status=eq.published&slug=not.is.null&order=created_at.desc&limit=500",
    );
  } catch (err) {
    console.error("guides render:", err);
    return unavailableResponse(page);
  }

  if (isHub) {
    const url = `${SITE}/travel-guide`;
    const ld = {
      "@context": "https://schema.org",
      "@graph": [
        crumbs([["Home", "/"], ["Travel guide", "/travel-guide"]]),
        {
          "@type": "CollectionPage",
          "@id": url,
          url,
          name: "Zanzibar travel guide",
          description: `${posts.length} practical Zanzibar guides: where to stay, getting around, things to do, planning your trip and living in Zanzibar.`,
          isPartOf: { "@id": `${SITE}/#website` },
          publisher: { "@id": ORG_ID },
          about: { "@type": "TouristDestination", name: "Zanzibar" },
          mainEntity: itemList("Zanzibar travel guides", url, posts),
        },
      ],
    };
    let html = page.replace(/<\/head>/i, `    <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>\n</head>`);
    html = html.replace(/<html\b/i, '<html data-ssr="1"');
    html = fillPlaceholder(html, hubLatest(posts));
    html = html.replace(/<!--ssr:topics-->[\s\S]*?<!--ssr:topics-end-->/, hubTopics(posts));
    html = html.replace(/(<span id="guideCount">)[^<]*(<\/span>)/, `$1${posts.length}$2`);
    html = html.replace(/<!--ssr:partners-->[\s\S]*?<!--ssr:partners-end-->/, partnerRows());
    return htmlResponse(html);
  }

  // /travel-guide/all or a topic page
  const list = topic ? posts.filter((p) => topicOf(p) === topic.key) : posts;
  const url = SITE + (topic ? topicUrl(topic) : "/travel-guide/all");
  const name = topic ? topic.label : "All Zanzibar travel guides";
  const title = topic ? `${topic.title} | ZanziBiz` : "All Zanzibar Travel Guides and Articles | ZanziBiz";
  const description = topic
    ? `${topic.intro} ${list.length} guide${list.length === 1 ? "" : "s"}.`
    : `All ${list.length} ZanziBiz guides in one place: planning your trip, where to stay, things to do, getting around and living in Zanzibar.`;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      crumbs(topic ? [["Home", "/"], ["Travel guide", "/travel-guide"], [topic.label, topicUrl(topic)]] : [["Home", "/"], ["Travel guide", "/travel-guide"], ["All guides", "/travel-guide/all"]]),
      {
        "@type": "CollectionPage",
        "@id": url,
        url,
        name,
        description,
        isPartOf: { "@id": `${SITE}/#website` },
        publisher: { "@id": ORG_ID },
        mainEntity: itemList(name, url, list),
      },
    ],
  };
  let html = rewriteHead(page, { ssr: true, title, description, canonical: url, image: HUB_IMAGE, jsonLd: [ld] });
  // The template's own CollectionPage block describes /all; drop it.
  html = html.replace(/<script type="application\/ld\+json">\s*\{\s*"@context": "https:\/\/schema.org",\s*"@type": "CollectionPage"[\s\S]*?<\/script>\s*/, "");
  const extras = topic?.extra.length
    ? `<p class="mt-8 text-sm" style="color:#5B6368;">More on this: ${topic.extra.map(([l, u]) => `<a href="${u}" style="color:#0A66B2;font-weight:600;">${esc(l)}</a>`).join(" · ")}</p>`
    : "";
  html = fillPlaceholder(html, `<div id="postsGrid" class="grid grid-cols-1 md:grid-cols-2 gap-6">${list.map(archiveCard).join("")}</div>${extras}`);
  html = html.replace(/(<h1 id="archiveTitle"[^>]*>)[\s\S]*?(<\/h1>)/, `$1${esc(topic ? (/zanzibar/i.test(topic.label) ? topic.label : topic.label + " in Zanzibar") : "All Zanzibar travel guides")}$2`);
  if (topic) html = html.replace(/(<p id="archiveIntro"[^>]*>)[\s\S]*?(<\/p>)/, `$1${esc(topic.intro)}$2`);
  html = html.replace(/<body\b([^>]*)>/i, `<body$1 data-topic="${topic ? topic.key : "all"}">`);
  return htmlResponse(html);
};

export const config: Config = {
  path: ["/travel-guide", "/travel-guide/all", "/travel-guide/topics/:topic"],
};
