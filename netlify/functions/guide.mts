// Server-renders travel guide articles at /travel-guide/:slug (old /blog/:slug
// links 301 here, see public/_redirects) with the full article
// text and Article structured data. Unknown slugs get a real 404.
import type { Config, Context } from "@netlify/functions";
import { db, esc, plain, safeHtml, rewriteHead, fillPlaceholder, template, htmlResponse, SITE, unavailableResponse, trailingSlashRedirect } from "./_lib/seo.mts";
import { ORG_ID, isoDate, longDate } from "./_lib/aio.mts";
import { TOPICS, topicOf, topicUrl } from "../../lib/guide-topics.js";
import { PARTNERS, partnersFor } from "../../lib/partners.js";
import { formatGuide, tocHtml } from "./_lib/guide-format.mts";
import { areaLabel } from "./_lib/aio.mts";
import { guideSeo } from "../../lib/seo-overrides.js";

// A partner (affiliate) box. Clearly labelled, rel="sponsored", and counted by
// lib/partner-clicks.js through the data-affiliate-* attributes.
function partnerBox(id: string, placement: string): string {
  const x = (PARTNERS as any)[id];
  if (!x) return "";
  return `<aside class="not-prose my-8 rounded-2xl border border-[#E6E0D3] bg-[#FBF8F1] p-5 md:p-6" aria-label="Partner offer: ${esc(x.label)}">
          <p class="text-xs font-semibold uppercase tracking-wider text-[#5B6368] mb-1">${esc(x.label)} · Partner link</p>
          <p class="text-lg font-semibold text-[#15191C] mb-1">${esc(x.title)}</p>
          <p class="text-[15px] text-[#3A4248] mb-4">${esc(x.text)}</p>
          <a class="inline-block rounded-full bg-[#0A66B2] px-5 py-2.5 font-semibold text-white" href="${esc(x.url)}" target="_blank" rel="sponsored noopener noreferrer" data-affiliate-partner="${esc(id)}" data-affiliate-stage="${esc(placement)}">${esc(x.cta)} with ${esc(x.name)}</a>
          <p class="mt-3 text-xs text-[#5B6368]">We may earn a small commission, at no cost to you. <a class="underline" href="/affiliate">How this works</a></p>
        </aside>`;
}

// Which directory category a guide's readers are most likely to need next.
const TOPIC_CATEGORY: Record<string, [string, string]> = {
  around: ["automotive", "Car hire, taxis and transfers"],
  do: ["activities", "Tours and activities"],
  stay: ["accommodation", "Places to stay"],
  plan: ["activities", "Tours and activities"],
  living: ["business", "Local services"],
};

// <title>: the guide's title plus the site name, when it fits in the ~60
// characters search results show; otherwise the title alone.
export function pageTitle(t: string): string {
  const withSite = `${t} | ZanziBiz`;
  return withSite.length <= 60 ? withSite : t;
}

export default async (req: Request, context: Context) => {
  const trailing = trailingSlashRedirect(req);
  if (trailing) return trailing;
  const slug = decodeURIComponent(context.params.slug || "");
  const page = await template(req, "/blog-post.html");
  let rows: any[] = [];
  try {
    rows = await db(
      `blog_posts?select=id,title,slug,category,excerpt,content,featured_image,tags,created_at,updated_at` +
        `&slug=eq.${encodeURIComponent(slug)}&status=eq.published&limit=1`,
    );
  } catch (err) {
    console.error("guide render:", err);
    return unavailableResponse(page); // temporary: crawlers retry, visitors still get the client-side page
  }
  const p = rows[0];
  if (!p) {
    // Renamed guide (migration 055): send the old address on to the new one.
    const moved = await db<any[]>(`old_slugs?select=new_slug&kind=eq.guide&old_slug=eq.${encodeURIComponent(slug)}&limit=1`).catch(() => []);
    if (moved[0]?.new_slug) {
      return new Response(null, { status: 301, headers: { location: `/travel-guide/${encodeURIComponent(moved[0].new_slug)}` } });
    }
    return htmlResponse(
      rewriteHead(page, {
        ldId: "blogPostingSchema",
        title: "Guide not found | ZanziBiz",
        description: "This guide is no longer on ZanziBiz.",
        canonical: `${SITE}/travel-guide/${encodeURIComponent(slug)}`,
        noindex: true,
      }),
      404,
    );
  }
  const url = `${SITE}/travel-guide/${p.slug}`;
  const published = isoDate(p.created_at);
  const modified = isoDate(p.updated_at) || published;
  // Meta description: a hand-written one for guides Google shows often (see
  // lib/seo-overrides.js), else the summary if it says enough, else the
  // summary followed by the opening text, so it fills the ~155 characters
  // search results show.
  const seo = guideSeo(p.slug);
  const excerpt = plain(p.excerpt, 1000);
  const description =
    seo?.description ||
    (excerpt.length >= 120 ? plain(excerpt, 155) : plain(`${excerpt ? excerpt + " " : ""}${plain(p.content, 400)}`, 155));
  const article = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: p.title,
    description,
    image: p.featured_image ? [p.featured_image] : undefined,
    datePublished: p.created_at,
    dateModified: p.updated_at || p.created_at,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    author: { "@type": "Organization", "@id": ORG_ID, name: "ZanziBiz", url: SITE },
    publisher: { "@type": "Organization", "@id": ORG_ID, name: "ZanziBiz", url: SITE, logo: { "@type": "ImageObject", url: `${SITE}/brand/icon-512.png` } },
    articleSection: p.category || undefined,
    inLanguage: "en",
    isAccessibleForFree: true,
    keywords: Array.isArray(p.tags) ? p.tags.join(", ") : undefined,
  };
  const topic = TOPICS.find((t) => t.key === topicOf(p))!;
  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: "Travel guide", item: `${SITE}/travel-guide` },
      { "@type": "ListItem", position: 3, name: topic.label, item: `${SITE}${topicUrl(topic)}` },
      { "@type": "ListItem", position: 4, name: p.title, item: url },
    ],
  };
  // Plain links to related guides (same topic first), so readers and
  // crawlers move between guides without going back to the hub.
  const more: any[] = await db<any[]>(
    `blog_posts?select=title,slug,category&status=eq.published&slug=neq.${encodeURIComponent(p.slug)}` +
      `&order=updated_at.desc&limit=24`,
  ).catch(() => []);
  // Same-category guides first, then the most recent others, six in all.
  more.sort((a, b) => Number(topicOf(b) === topic.key) - Number(topicOf(a) === topic.key));
  const moreHtml = more.length
    ? `<nav class="mt-10" aria-labelledby="more-guides">
          <h2 id="more-guides" class="text-xl font-semibold mb-3">More Zanzibar guides</h2>
          <ul class="space-y-2">${more
            .slice(0, 6)
            .map((g) => `<li><a class="text-[#0A66B2] font-medium" href="/travel-guide/${esc(encodeURIComponent(g.slug))}">${esc(g.title)}</a></li>`)
            .join("")}</ul>
          <p class="mt-3"><a class="text-[#0A66B2] font-semibold" href="${topicUrl(topic)}">More in ${esc(topic.label)}</a> · <a class="text-[#0A66B2] font-semibold" href="/travel-guide/all">All travel guides</a></p>
        </nav>`
    : "";
  const [cat, catLabel] = TOPIC_CATEGORY[topic.key] || TOPIC_CATEGORY.plan;
  const local: any[] = await db<any[]>(
    `listings?select=title,slug,location&category=eq.${cat}&status=in.(active,boosted,featured)&slug=not.is.null` +
      `&order=status.desc,updated_at.desc&limit=4`,
  ).catch(() => []);
  const localHtml = local.length
    ? `<section class="mt-10 rounded-2xl border border-[#E6E0D3] p-5 md:p-6" aria-labelledby="local-heading">
          <h2 id="local-heading" class="text-xl font-semibold mb-1">Book locally: ${esc(catLabel.toLowerCase())} on ZanziBiz</h2>
          <p class="text-sm text-gray-600 mb-3">Zanzibar businesses you can message directly on WhatsApp, with no booking fees.</p>
          <ul class="grid sm:grid-cols-2 gap-2">${local
            .map((r) => {
              const a = areaLabel(r.location);
              return `<li><a class="text-[#0A66B2] font-medium" href="/business/${esc(encodeURIComponent(r.slug))}">${esc(r.title)}</a>${a ? ` <span class="text-gray-500 text-sm">· ${esc(a)}</span>` : ""}</li>`;
            })
            .join("")}</ul>
          <p class="mt-3"><a class="text-[#0A66B2] font-semibold" href="/directory/${cat}">See all ${esc(catLabel.toLowerCase())}</a></p>
        </section>`
    : "";

  // Text with real headings and lists, an "On this page" list, and up to two
  // partner boxes: one after the opening paragraphs, one at the end.
  const doc = formatGuide(safeHtml(p.content));
  const picks = partnersFor(p, topic.key, 2);
  let content = doc.html;
  if (picks[0]) {
    // After the second paragraph, or before the second heading, whichever comes first.
    const at = (() => {
      const re = /<\/p>|<h2\b/g;
      let m: RegExpExecArray | null, paras = 0, heads = 0;
      while ((m = re.exec(content))) {
        if (m[0] === "</p>") { if (++paras === 2) return m.index + 4; }
        else if (++heads === 2) return m.index;
      }
      return -1;
    })();
    const box = partnerBox(picks[0], "guide-inline");
    content = at > 0 ? content.slice(0, at) + box + content.slice(at) : content + box;
  }
  const endBox = picks[1] ? partnerBox(picks[1], "guide-end") : "";
  const body = `
      <article class="text-left" data-ssr>
        <nav class="text-sm text-gray-500 mb-4"><a href="/">Home</a> › <a href="/travel-guide">Travel guide</a> › <a href="${topicUrl(topic)}">${esc(topic.label)}</a> › ${esc(p.title)}</nav>
        <h1 class="text-3xl md:text-5xl mb-3">${esc(p.title)}</h1>
        <p class="text-sm text-gray-500 mb-6">By <a class="text-[#0A66B2]" href="/about">ZanziBiz</a>${published ? ` · Published <time datetime="${published}">${esc(longDate(published))}</time>` : ""}${modified && modified !== published ? ` · Updated <time datetime="${modified}">${esc(longDate(modified))}</time>` : ""}</p>
        ${p.excerpt ? `<aside class="bg-[#FFF8E1] border-l-4 border-[#FCD116] rounded-xl p-5 mb-8" aria-label="Summary"><p class="font-semibold text-[#15191C] mb-1">In short</p><p class="text-lg text-[#15191C] m-0">${esc(p.excerpt)}</p></aside>` : ""}
        ${p.featured_image ? `<img src="${esc(p.featured_image)}" alt="${esc(p.title)}" width="1200" height="675" class="w-full h-auto max-h-[460px] object-cover rounded-2xl mb-8" loading="eager" fetchpriority="high" decoding="async">` : ""}
        ${tocHtml(doc.headings)}
        <div class="prose prose-lg max-w-none zb-guide-body">${content}</div>
        ${endBox}
        ${localHtml}
        <p class="mt-10 pt-6 border-t border-gray-200 text-xs text-gray-500">Written and published by <a class="text-[#0A66B2]" href="/about">ZanziBiz</a>, the Zanzibar business directory and travel guide.${modified ? ` Last updated <time datetime="${modified}">${esc(longDate(modified))}</time>.` : ""} Prices and schedules in Zanzibar change often; check with the operator before you book. Spotted something out of date? <a class="text-[#0A66B2]" href="/contact">Tell us</a>.</p>
        ${moreHtml}
      </article>`;
  let html = rewriteHead(page, {
    ssr: true,
    ldId: "blogPostingSchema",
    title: seo?.title || pageTitle(p.title),
    description,
    canonical: url,
    image: p.featured_image,
    type: "article",
    jsonLd: [article, crumbs],
  });
  html = fillPlaceholder(html, body);
  // The server article has the page's h1; the client view's title (unused
  // when the page is server-rendered) must not be a second one.
  html = html.replace(/<h1 id="postTitle"([^>]*)><\/h1>/, '<div id="postTitle"$1></div>');
  // The client-side "Guide not found" panel is hidden, but crawlers still read
  // its text; a found article does not need it.
  html = html.replace(/<div id="postNotFound"[\s\S]*?<\/a>\s*<\/div>/, '<div id="postNotFound" class="hidden"></div>');
  return htmlResponse(html);
};

export const config: Config = {
  path: "/travel-guide/:slug",
  excludedPath: [
    "/travel-guide/*.html",
    "/travel-guide/all",
    "/travel-guide/flights-to-zanzibar",
    "/travel-guide/where-to-stay",
    "/travel-guide/hotels",
    "/travel-guide/tours",
    "/travel-guide/airport-transfers",
  ],
};
