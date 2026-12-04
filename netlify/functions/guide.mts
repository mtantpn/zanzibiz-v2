// Server-renders travel guide articles at /travel-guide/:slug (old /blog/:slug
// links 301 here, see public/_redirects) with the full article
// text and Article structured data. Unknown slugs get a real 404.
import type { Config, Context } from "@netlify/functions";
import { db, esc, plain, safeHtml, rewriteHead, fillPlaceholder, template, htmlResponse, SITE, unavailableResponse } from "./_lib/seo.mts";
import { ORG_ID, isoDate, longDate } from "./_lib/aio.mts";
import { TOPICS, topicOf, topicUrl } from "../../lib/guide-topics.js";

export default async (req: Request, context: Context) => {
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
  const description = plain(p.excerpt || p.content, 155);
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
  const body = `
      <article class="text-left" data-ssr>
        <nav class="text-sm text-gray-500 mb-4"><a href="/">Home</a> › <a href="/travel-guide">Travel guide</a> › <a href="${topicUrl(topic)}">${esc(topic.label)}</a> › ${esc(p.title)}</nav>
        <h1 class="text-3xl md:text-5xl mb-3">${esc(p.title)}</h1>
        <p class="text-sm text-gray-500 mb-6">By <a class="text-[#0A66B2]" href="/about">ZanziBiz</a>${published ? ` · Published <time datetime="${published}">${esc(longDate(published))}</time>` : ""}${modified && modified !== published ? ` · Updated <time datetime="${modified}">${esc(longDate(modified))}</time>` : ""}</p>
        ${p.excerpt ? `<aside class="bg-[#FFF8E1] border-l-4 border-[#FCD116] rounded-xl p-5 mb-8" aria-label="Summary"><p class="font-semibold text-[#15191C] mb-1">In short</p><p class="text-lg text-[#15191C] m-0">${esc(p.excerpt)}</p></aside>` : ""}
        ${p.featured_image ? `<img src="${esc(p.featured_image)}" alt="${esc(p.title)}" class="w-full max-h-[460px] object-cover rounded-2xl mb-8" loading="eager" fetchpriority="high" decoding="async">` : ""}
        <div class="prose prose-lg max-w-none">${safeHtml(p.content).replace(/\n{2,}/g, "</p><p>").replace(/^(?!<)/, "<p>")}</div>
        <p class="mt-10 pt-6 border-t border-gray-200 text-xs text-gray-500">Written and published by <a class="text-[#0A66B2]" href="/about">ZanziBiz</a>, the Zanzibar business directory and travel guide.${modified ? ` Last updated <time datetime="${modified}">${esc(longDate(modified))}</time>.` : ""} Prices and schedules in Zanzibar change often; check with the operator before you book. Spotted something out of date? <a class="text-[#0A66B2]" href="/contact">Tell us</a>.</p>
        ${moreHtml}
      </article>`;
  let html = rewriteHead(page, {
    ssr: true,
    ldId: "blogPostingSchema",
    title: `${p.title} | ZanziBiz Travel Guide`,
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
