// ZanziStory: the comics hub at /zanzistory. Its first series is Mfalme wa Mawimbi.
// Built from zanzistory/episodes.json (issues) and zanzistory/cast.json (characters).
//
// - zanzistory.html:
//     <!--zs:episodes-->     the issue list (newest first)
//     <!--zs:hero-status-->  "Issue N out now" or "Issue 1 coming soon"
//     <!--zs:hero-cta-->     Read button for the latest issue, or Notify me
//     <!--zs:cast-->         the cast, grouped, with a character-sheet dialog
//     <!--zs:tagline-->      "Zanzibar's own weekly comic series..." (uses "schedule")
//     <!--zs:facts-->        key facts box; <!--zs:faq--> questions and answers
//     <!--zs:setting-->      real places the story visits
//     <!--zs:jsonld-->       structured data: page, series, issues, cast, FAQ
// - zanzistory/episode.html is the reader template. After the build, one static
//   page per published issue is written to dist/zanzistory/ep-N.html
//   (served at /zanzistory/ep-N), so every issue is a real, crawlable page.
// - In dev, /zanzistory/ep-N is rendered from the same template on the fly.
//
// Data keeps the word "episode" (episodes.json, ep-N URLs); readers see "Issue",
// which is what the comic itself prints.
//
// Adding an issue = put its images in public/zanzistory/ep-N/ and add an
// entry to episodes.json. Adding a character = add it to cast.json and put
// its images in public/zanzistory/cast/. No other code changes.
import { readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const SITE = 'https://zanzibiz.com';
const WA = '255651532484';
const NEW_DAYS = 7;
const SERIES = 'Mfalme wa Mawimbi';
const ISSUE = 'Issue';

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const slug = (e) => `ep-${e.number}`;
const href = (e) => `/zanzistory/${slug(e)}`;
const jsonLd = (o) => JSON.stringify(o, null, 2).replace(/</g, '\\u003c');
const wa = (text) => `https://wa.me/${WA}?text=${encodeURIComponent(text)}`;

export function loadEpisodes() {
  const file = process.env.ZS_DATA ? path.resolve(process.env.ZS_DATA) : path.join(root, 'zanzistory/episodes.json');
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const eps = (data.episodes || []).slice().sort((a, b) => a.number - b.number);
  for (const e of eps) {
    if (!Number.isInteger(e.number) || e.number < 1) throw new Error(`ZanziStory: bad episode number ${e.number}`);
    if (e.status === 'published' && !(e.pages && e.pages.length)) throw new Error(`ZanziStory: episode ${e.number} is published but has no pages`);
  }
  return eps;
}

export function loadCast() {
  const file = path.join(root, 'zanzistory/cast.json');
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, 'utf8'));
}

const published = (eps) => eps.filter((e) => e.status === 'published');

// episodes.json "schedule": { "day": "Tuesday" } names the weekly release day.
// Leave day empty and pages say "every week". A 'soon' issue can carry a
// "date" (YYYY-MM-DD); the page then shows when it is out.
export function loadSchedule() {
  const file = process.env.ZS_DATA ? path.resolve(process.env.ZS_DATA) : path.join(root, 'zanzistory/episodes.json');
  const s = JSON.parse(readFileSync(file, 'utf8')).schedule || {};
  return { day: String(s.day || '').trim() };
}
const every = (sch) => (sch.day ? `every ${sch.day}` : 'every week');
const nextSoon = (eps) => eps.find((e) => e.status !== 'published');

// Real places the story visits (rendered in "Where the story goes" and in the structured data).
export const SETTING = [
  ['Jambiani', 'Beaches and reef', 'Jambiani, Zanzibar'],
  ['Stone Town', 'Rooftops', 'Stone Town, Zanzibar'],
  ['Nungwi', 'Coral reefs', 'Nungwi, Zanzibar'],
  ['Mnemba', 'Island and atoll', 'Mnemba Atoll, Zanzibar'],
  ['Prison Island', 'Changuu', 'Changuu (Prison) Island, Zanzibar'],
  ['The deep', 'Trenches where spirits live', ''],
];

function fmtDate(d) {
  if (!d) return '';
  const t = new Date(d + 'T12:00:00Z');
  return t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
function fmtLong(d) {
  if (!d) return '';
  return new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
const isNew = (d) => d && (Date.now() - new Date(d + 'T00:00:00Z').getTime()) / 864e5 < NEW_DAYS;
const readMins = (e) => Math.max(1, Math.round(e.pages.length * 0.4));

const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const WA_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.5-4A8 8 0 1 1 9 19z"/></svg>';

// Issue list on /zanzistory: each issue as a cover on the shelf.
export function renderList(eps) {
  if (!eps.length) return '<p class="zs-sub">The first issue is being drawn.</p>';
  // Published issues newest first, then the ones still coming, in order.
  const pub = published(eps).reverse();
  const order = [...pub, ...eps.filter((e) => e.status !== 'published')];
  const items = order.map((e, i) => {
    const no = `<span class="zs-ep-no">${ISSUE} #${e.number}</span>`;
    const title = e.title
      ? `<h3 class="zs-ep-title">${esc(e.title)}</h3>`
      : `<h3 class="zs-ep-title zs-ep-title--tba">Title to be announced</h3>`;
    const sum = e.summary ? `<p class="zs-ep-sum">${esc(e.summary)}</p>` : '';
    if (e.status === 'published') {
      const badge = isNew(e.date) ? '<span class="zs-badge">New</span>' : '';
      return `<li${i === 0 ? ' class="zs-ep-latest"' : ''}><a class="zs-ep" href="${href(e)}">
                <div class="zs-ep-cover"><img src="${esc(e.cover || e.pages[0].src)}" alt="" width="300" height="400" loading="lazy" decoding="async"></div>
                <div class="zs-ep-body">${no}${title}
                    <p class="zs-ep-info">${badge}<span>${esc(fmtDate(e.date))}</span><span>${e.pages.length} pages</span><span>${readMins(e)} min read</span></p>
                    ${sum}
                    <span class="zs-btn zs-btn--y">Read ${ISSUE} #${e.number}</span>
                </div>
            </a></li>`;
    }
    return `<li class="zs-ep zs-ep--soon">
                <div class="zs-ep-cover zs-ep-cover--soon" aria-hidden="true"><span>#${e.number}</span></div>
                <div class="zs-ep-body">${no}${title}
                    <p class="zs-ep-info"><span class="zs-badge zs-badge--ghost">${e.date ? `Out ${esc(fmtDate(e.date))}` : 'Coming soon'}</span></p>
                    ${sum}
                    <a class="zs-btn zs-btn--line" href="${wa(`Hi ZanziBiz! Tell me when ${SERIES} ${ISSUE} ${e.number} is out.`)}" target="_blank" rel="noopener">Notify me</a>
                </div>
            </li>`;
  });
  return `<ol class="zs-eps">\n            ${items.join('\n            ')}\n        </ol>`;
}

// Hero status line and main button: the latest published issue, else the next one coming.
export function renderHero(eps) {
  const pub = published(eps);
  const latest = pub[pub.length - 1];
  const soon = nextSoon(eps);
  if (latest) {
    return {
      status: `<span class="zs-badge">${ISSUE} #${latest.number} out now</span><span>${esc(latest.title)}</span>${soon && soon.date ? `<span>${ISSUE} #${soon.number} out ${esc(fmtDate(soon.date))}</span>` : ''}`,
      cta: `<a class="zs-btn zs-btn--y" href="${href(latest)}">Read ${ISSUE} #${latest.number}</a>`,
    };
  }
  const next = eps[0];
  const n = next ? next.number : 1;
  return {
    status: `<span class="zs-badge zs-badge--ghost">${ISSUE} #${n} · ${next && next.date ? `Out ${esc(fmtDate(next.date))}` : 'Coming soon'}</span>${next && next.title ? `<span>${esc(next.title)}</span>` : ''}`,
    cta: `<a class="zs-btn zs-btn--y" href="${wa(`Hi ZanziBiz! Tell me when ${SERIES} ${ISSUE} ${n} is out.`)}" target="_blank" rel="noopener">Notify me</a>`,
  };
}

// The tagline under the logo: what ZanziStory is, in one line.
export function renderTagline(sch) {
  return `Zanzibar's own weekly comic series. A new issue ${every(sch)}, free to read on your phone.`;
}

export function renderSetting() {
  return SETTING.map(([n, d]) => `<li><b>${esc(n)}</b><span>${esc(d)}</span></li>`).join('\n                    ');
}

// Facts and questions. One source for the visible FAQ and the FAQPage data,
// so the two always say the same thing.
function faqItems(eps, sch) {
  const pub = published(eps);
  const first = pub[0];
  const soon = nextSoon(eps);
  const started = first && first.date ? ` ${ISSUE} 1 came out on ${fmtLong(first.date)}.` : '';
  const nextLine = soon && soon.date ? ` ${ISSUE} ${soon.number} is out on ${fmtLong(soon.date)}.` : '';
  return [
    ['Is there a comic series set in Zanzibar?',
      `Yes. ZanziStory is Zanzibar's own weekly comic series, free to read on zanzibiz.com. Its first story, ${SERIES} (The King of the Waves), is set on the island and in its seas: Jambiani, Stone Town, Nungwi, Mnemba Atoll and Prison Island.`],
    ['How often does a new issue come out?',
      `A new issue comes out ${every(sch)}.${started}${nextLine} Follow ZanziStory on WhatsApp to get each issue the day it's out.`],
    [`What is ${SERIES} about?`,
      `Amani Juma, a marine biologist and freediver from a fishing village near Jambiani, finds a glowing cowrie shell on an old coral reef. The ocean chooses him as ${SERIES}, the King of the Waves, a guardian spirit from his grandfather's stories, just as Kivuli wa Bahari, the Shadow of the Sea, rises from a trench of sunken ships.`],
    [`What does "${SERIES}" mean?`,
      `It is Swahili for "King of the Waves". The characters carry Swahili names and titles too: Kivuli wa Bahari is the Shadow of the Sea, Mzee Bahari is the old Keeper of Tides, and Mchawi wa Mawimbi is the Witch of the Tides.`],
    ['Is it free? Do I need an app?',
      `It is free, with no app and no sign-up. Each issue opens in your phone's browser and reads top to bottom like a printed comic, page by page. Issues also come with a text version.`],
    ['What language is it in?',
      `English, with Swahili names, titles and words from Zanzibar's coast.`],
    ['Can my business appear in the comic?',
      `Yes. The story runs through real places in Zanzibar. A dive centre, café, hotel or boat tour can be drawn into an upcoming issue, with a credit at the end that links to its ZanziBiz listing. Ask on WhatsApp.`],
  ];
}

export function renderFaq(eps, sch) {
  return faqItems(eps, sch).map(([q, a], i) =>
    `<details class="zs-faq-item"${i === 0 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n            ');
}

// Key facts box: short, quotable lines for readers, search engines and AI answers.
export function renderFacts(eps, sch) {
  const first = published(eps)[0];
  const rows = [
    ['What', `Zanzibar's own weekly comic series`],
    ['How often', `A new issue ${every(sch)}`],
    ['Started', first && first.date ? fmtLong(first.date) : 'Coming soon'],
    ['Set in', 'Zanzibar: Jambiani, Stone Town, Nungwi, Mnemba, Prison Island and the deep sea around them'],
    ['Zanzibar roots', 'Swahili names and titles, sea spirits, coral reefs, dhows and fishing-village life'],
    ['Language', 'English, with Swahili names and words'],
    ['Price', 'Free, in your browser, no app'],
    ['Published by', 'ZanziBiz, Zanzibar'],
  ];
  return rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('\n                    ');
}

// Structured data for /zanzistory: the page, the series with its issues and
// characters, the FAQ and breadcrumbs.
export function renderHubJsonLd(eps, sch, cast) {
  const pub = published(eps);
  const first = pub[0];
  const latest = pub[pub.length - 1];
  const hub = `${SITE}/zanzistory`;
  const zanzibar = { '@type': 'Place', name: 'Zanzibar', address: { '@type': 'PostalAddress', addressRegion: 'Zanzibar', addressCountry: 'TZ' } };
  const graph = [
    {
      '@type': 'CollectionPage',
      '@id': `${hub}#page`,
      url: hub,
      name: `${SERIES}, The King of the Waves: Zanzibar's own weekly comic series`,
      description: `ZanziStory, Zanzibar's own weekly comic series. The cast, every issue of ${SERIES}, and how local businesses can appear in the story.`,
      inLanguage: 'en',
      isPartOf: { '@id': `${SITE}/#website` },
      publisher: { '@id': `${SITE}/#organization` },
      primaryImageOfPage: `${SITE}/zanzistory/cover.webp`,
      mainEntity: { '@id': `${hub}#series` },
      breadcrumb: { '@id': `${hub}#breadcrumb` },
      ...(latest && latest.date ? { dateModified: latest.date } : {}),
    },
    {
      '@type': 'ComicSeries',
      '@id': `${hub}#series`,
      name: SERIES,
      alternateName: ['The King of the Waves', 'ZanziStory'],
      url: hub,
      image: `${SITE}/zanzistory/cover.webp`,
      description: `Zanzibar's own weekly comic series, free to read online, with a new issue ${every(sch)}. Amani Juma, a freediver from Jambiani, is chosen by a glowing cowrie shell to become ${SERIES}, the guardian of the island's seas, as Kivuli wa Bahari, the Shadow of the Sea, rises from the deep.`,
      genre: ['Fantasy', 'Action', 'Mythology', 'Ocean adventure'],
      keywords: 'Zanzibar comic, weekly comic, Swahili comic characters, Zanzibar sea legends, Jambiani, Stone Town, Tanzania comics',
      inLanguage: 'en',
      isAccessibleForFree: true,
      ...(first && first.date ? { startDate: first.date } : {}),
      contentLocation: [zanzibar, ...SETTING.filter((x) => x[2]).map(([n, , full]) => ({ '@type': 'Place', name: full, containedInPlace: { '@type': 'Place', name: 'Zanzibar' } }))],
      character: ((cast && cast.characters) || []).map((c) => ({ '@type': 'Person', name: c.name, ...(c.title ? { description: c.title } : {}) })),
      hasPart: pub.map((e) => ({
        '@type': 'ComicIssue',
        '@id': `${SITE}${href(e)}#issue`,
        url: `${SITE}${href(e)}`,
        issueNumber: e.number,
        name: e.title,
        ...(e.date ? { datePublished: e.date } : {}),
      })),
      publisher: { '@id': `${SITE}/#organization` },
    },
    {
      '@type': 'FAQPage',
      '@id': `${hub}#faq`,
      mainEntity: faqItems(eps, sch).map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${hub}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'ZanziBiz', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'ZanziStory', item: hub },
      ],
    },
  ];
  return jsonLd({ '@context': 'https://schema.org', '@graph': graph });
}

// Cast: a "who's who" spread. Each group is a comic page of panels; each panel
// opens #zsSheet (the dialog in zanzistory.html), which copies the panel's hidden
// .zs-bio into itself.
const capBox = (c, tag = 'h4') => `<div class="zs-cap">
                        <p class="zs-cap-title">${c.swahili && c.featured ? `<span lang="sw">${esc(c.swahili)}</span> · ` : ''}${esc(c.title)}</p>
                        <${tag} class="zs-cap-name"><button type="button" class="zs-char-open" data-slug="${esc(c.slug)}" aria-haspopup="dialog">${esc(c.name)}</button></${tag}>
                    </div>`;

export function renderCast(cast) {
  if (!cast) return '';
  const groups = cast.groups.map((g, gi) => {
    const chars = cast.characters.filter((c) => c.group === g.id);
    if (!chars.length) return '';
    const cards = chars.map((c) => {
      const pic = `/zanzistory/cast/${c.slug}.webp`;
      const sheet = c.sheet || `/zanzistory/cast/sheets/${c.slug}.webp`;
      const alt = `${c.name}${c.swahili ? `, ${c.swahili}` : ''}, ${c.title}`;
      const facts = Object.entries(c.facts || {}).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
      const traits = (c.traits || []).map((t) => `<li>${esc(t)}</li>`).join('');
      const swatches = (c.palette || []).map((h) => `<span style="background:${esc(h)}"></span>`).join('');
      const bio = `<div class="zs-bio" hidden data-sheet="${esc(sheet)}" data-sheet-label="${esc(c.sheetLabel || 'Character sheet')}">
                    <p class="zs-dlg-kicker">${esc(g.name)}</p>
                    <h2 class="zs-dlg-name">${esc(c.name)}</h2>
                    <p class="zs-dlg-title">${c.swahili ? `<span lang="sw">${esc(c.swahili)}</span> · ` : ''}${esc(c.title)}</p>
                    ${c.quote ? `<blockquote class="zs-dlg-quote">${esc(c.quote)}</blockquote>` : ''}
                    <p class="zs-dlg-about">${esc(c.about)}</p>
                    <dl class="zs-dlg-facts"><div><dt>Role</dt><dd>${esc(c.role)}</dd></div>${facts}</dl>
                    ${traits ? `<ul class="zs-dlg-traits">${traits}</ul>` : ''}
                    ${swatches ? `<div class="zs-dlg-pal" aria-hidden="true">${swatches}</div>` : ''}
                </div>`;
      // balloon: "top" (default) sits top-right over open sky; "low" sits beside the head with its tail up.
      const balloon = c.featured && c.quote ? `<p class="zs-balloon zs-balloon--${esc(c.balloon || 'top')}">${esc(c.quote)}</p>` : '';
      return `<li class="zs-panel${c.featured ? ' zs-panel--lead' : ''}" id="cast-${esc(c.slug)}">
                <div class="zs-panel-art"><img src="${pic}" width="600" height="800" alt="${esc(alt)}" loading="lazy" decoding="async">${balloon}</div>
                <div class="zs-panel-txt">
                    ${capBox(c)}
                    <p class="zs-panel-line">${esc(c.featured ? c.about : c.line)}</p>
                    ${c.featured ? `<dl class="zs-panel-facts">${Object.entries(c.facts || {}).slice(0, 3).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
                    <span class="zs-panel-more" aria-hidden="true">${c.sheet ? (c.sheetLabel || 'See the page').replace(/ \(.*/, '') : 'Open the character sheet'} →</span>` : ''}
                </div>
                ${bio}
            </li>`;
    }).join('\n            ');
    return `<section class="zs-spread zs-spread--${esc(g.id)}" aria-labelledby="zsG-${esc(g.id)}">
            <header class="zs-spread-head"><span class="zs-spread-no" aria-hidden="true">${pad(gi + 1)}</span><div><h3 class="zs-spread-name" id="zsG-${esc(g.id)}">${esc(g.name)}</h3><p class="zs-spread-blurb">${esc(g.blurb)}</p></div></header>
            <ul class="zs-panels">
            ${cards}
            </ul>
        </section>`;
  });
  return groups.join('\n        ');
}

// "Cast of characters" panel at the front of an issue. episodes.json:
// "cast": ["amani", {"name": "The ancestral guardians", "title": "..."}, ...]
// A string is a cast.json slug; an object is someone without a card (no image).
export function renderIssueCast(e, cast) {
  if (!(e.cast || []).length) return '';
  const bySlug = Object.fromEntries(((cast && cast.characters) || []).map((c) => [c.slug, c]));
  const items = e.cast.map((x) => {
    const c = typeof x === 'string' ? bySlug[x] : x;
    if (!c) throw new Error(`ZanziStory: episode ${e.number} lists unknown cast slug "${x}"`);
    const faceSrc = c.slug ? `/zanzistory/cast/${c.slug}-face.webp` : c.face;
    const face = faceSrc ? `<img src="${esc(faceSrc)}" width="320" height="320" alt="" loading="lazy" decoding="async">` : '<span class="zs-ic-blank" aria-hidden="true">?</span>';
    const inner = `<span class="zs-ic-face">${face}</span><span class="zs-ic-txt"><b>${esc(c.name)}</b><span>${esc(c.issueNote || c.title || '')}</span></span>`;
    return c.slug
      ? `<li><a class="zs-ic" href="/zanzistory#cast-${esc(c.slug)}">${inner}</a></li>`
      : `<li><span class="zs-ic">${inner}</span></li>`;
  }).join('');
  return `<section class="zs-issuecast" aria-labelledby="zsIcH">
                <p class="zs-cap zs-cap--head"><span class="zs-cap-title">${ISSUE} #${e.number}</span><span class="zs-cap-name" id="zsIcH">Cast of characters</span></p>
                <ul class="zs-ic-list">${items}</ul>
            </section>`;
}

// Reader page for one issue
export function renderEpisode(tpl, eps, e, cast = loadCast()) {
  const pub = published(eps);
  const i = pub.indexOf(e);
  const prev = pub[i - 1];
  const next = pub[i + 1];
  const upcoming = eps.find((x) => x.number > e.number && x.status !== 'published');
  const url = SITE + href(e);
  const name = `${SERIES}, ${ISSUE} ${e.number}: ${e.title}`;
  const desc = e.summary || `${ISSUE} ${e.number} of ${SERIES} (The King of the Waves), Zanzibar's own weekly comic series.`;
  const ogImg = e.og || e.thumb || e.pages[0].src;
  const share = encodeURIComponent(`${SERIES}, ${ISSUE} ${e.number}: ${e.title} ${url}`);

  const after = Number.isInteger(e.castAfter) ? e.castAfter : 1;
  const issueCast = renderIssueCast(e, cast);
  const pages = e.pages.map((p, n) => {
    const dims = p.w && p.h ? ` width="${p.w}" height="${p.h}"` : '';
    const load = n < 2 ? 'fetchpriority="high"' : 'loading="lazy"';
    return `<figure class="zs-page" id="p${n + 1}"><img src="${esc(p.src)}"${dims} alt="${esc(p.alt || `${ISSUE} ${e.number}, page ${n + 1}`)}" ${load} decoding="async"><figcaption class="zs-folio" aria-hidden="true">${n === 0 ? 'Cover' : `Page ${n + 1}`}<span>${n + 1} / ${e.pages.length}</span></figcaption></figure>${n + 1 === after && issueCast ? '\n            ' + issueCast : ''}`;
  }).join('\n            ');

  const navBtn = (x, label, dir, idle = '') => x
    ? `<a class="zs-rbar-btn" href="${href(x)}" rel="${dir}">${label}</a>`
    : `<span class="zs-rbar-btn" aria-disabled="true">${idle}</span>`;

  let nextCard;
  if (next) {
    nextCard = `<a class="zs-card zs-next" href="${href(next)}">
                <div class="zs-ep-thumb"><img src="${esc(next.thumb || next.pages[0].src)}" alt="" loading="lazy" decoding="async"></div>
                <div><span class="zs-ep-no">Next: ${ISSUE} #${next.number}</span><h3 class="zs-ep-title">${esc(next.title)}</h3><span class="zs-btn zs-btn--y">Read next</span></div>
            </a>`;
  } else {
    const n = upcoming ? upcoming.number : e.number + 1;
    nextCard = `<div class="zs-card zs-next zs-next--soon">
                <div class="zs-ep-thumb zs-ep-thumb--soon" aria-hidden="true">${CLOCK}</div>
                <div><span class="zs-ep-no">Next: ${ISSUE} #${n}</span><h3 class="zs-ep-title">${esc(upcoming && upcoming.title ? upcoming.title : 'Coming soon')}</h3>
                <a class="zs-btn zs-btn--wa" href="${wa(`Hi ZanziBiz! Please send me ${SERIES} ${ISSUE} ${n} when it's out.`)}" target="_blank" rel="noopener">${WA_ICON}Get it on WhatsApp</a></div>
            </div>`;
  }

  const places = (e.places || []).length
    ? `<section class="zs-end-sec"><h2 class="zs-end-h">Places in this issue</h2><ul class="zs-places">${e.places.map((p) =>
        `<li><a href="${esc(p.href)}"><b>${esc(p.name)}</b>${p.note ? `<span>${esc(p.note)}</span>` : ''}</a></li>`).join('')}</ul></section>`
    : '';
  const transcript = e.pages.some((p) => p.text)
    ? `<details class="zs-transcript"><summary>Text version of this issue</summary><ol>${e.pages.map((p, n) =>
        `<li><b>Page ${n + 1}</b>${esc(p.text || p.alt || '(No words on this page.)')}</li>`).join('')}</ol></details>`
    : '';
  const credits = (e.credits || []).length
    ? `<p class="zs-credits">${e.credits.map(esc).join(' · ')}</p>`
    : '';

  const issueLd = {
    '@type': 'ComicIssue',
    '@id': `${url}#issue`,
    url,
    name,
    headline: e.title,
    issueNumber: e.number,
    description: desc,
    image: SITE + ogImg,
    inLanguage: e.lang || 'en',
    ...(e.date ? { datePublished: e.date } : {}),
    isAccessibleForFree: true,
    contentLocation: { '@type': 'Place', name: 'Zanzibar' },
    isPartOf: { '@type': 'ComicSeries', '@id': `${SITE}/zanzistory#series`, name: SERIES, alternateName: 'The King of the Waves', description: "Zanzibar's own weekly comic series", url: `${SITE}/zanzistory` },
    publisher: { '@id': `${SITE}/#organization` },
  };
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [issueLd, {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'ZanziBiz', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'ZanziStory', item: `${SITE}/zanzistory` },
        { '@type': 'ListItem', position: 3, name: `${ISSUE} ${e.number}: ${e.title}`, item: url },
      ],
    }],
  };

  const vals = {
    title: esc(`${name} | ZanziStory`),
    name: esc(name),
    // Meta description: search results show ~155 characters; cut at a word.
    desc: esc(desc.length > 155 ? desc.slice(0, 154).replace(/\s+\S*$/, '') + '…' : desc),
    url: esc(url),
    ogImage: esc(SITE + ogImg),
    series: esc(SERIES),
    issue: ISSUE,
    no: pad(e.number),
    nextN: String(upcoming ? upcoming.number : e.number + 1),
    n: String(e.number),
    epTitle: esc(e.title),
    date: esc(fmtDate(e.date)),
    mins: String(readMins(e)),
    pageCount: String(e.pages.length),
    share,
    jsonld: jsonLd(ld),
  };
  return tpl
    .replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vals ? vals[k] : m))
    .replace('<!--zs:pages-->', pages)
    .replace('<!--zs:prev-->', navBtn(prev, `← ${ISSUE} #${prev ? prev.number : ''}`, 'prev'))
    .replace('<!--zs:next-->', navBtn(next, `${ISSUE} #${next ? next.number : ''} →`, 'next', upcoming ? `#${upcoming.number} soon` : ''))
    .replace('<!--zs:nextcard-->', nextCard)
    .replace('<!--zs:places-->', places)
    .replace('<!--zs:transcript-->', transcript)
    .replace('<!--zs:credits-->', credits);
}

export default function zanzistory() {
  let outDir = 'dist';
  return {
    name: 'zb-zanzistory',
    configResolved(c) { outDir = path.resolve(c.root, c.build.outDir); },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!html.includes('<!--zs:')) return html;
        const eps = loadEpisodes();
        const hero = renderHero(eps);
        const sch = loadSchedule();
        return html
          .replace('<!--zs:jsonld-->', () => renderHubJsonLd(eps, sch, loadCast()))
          .replace('<!--zs:tagline-->', () => esc(renderTagline(sch)))
          .replace('<!--zs:facts-->', () => renderFacts(eps, sch))
          .replace('<!--zs:faq-->', () => renderFaq(eps, sch))
          .replace('<!--zs:setting-->', () => renderSetting())
          .replace('<!--zs:episodes-->', () => renderList(eps))
          .replace('<!--zs:hero-status-->', () => hero.status)
          .replace('<!--zs:hero-cta-->', () => hero.cta)
          .replace('<!--zs:cast-->', () => renderCast(loadCast()));
      },
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const m = /^\/zanzistory\/ep-(\d+)\/?(\?.*)?$/.exec(req.url || '');
        if (!m) return next();
        const eps = loadEpisodes();
        const e = published(eps).find((x) => x.number === Number(m[1]));
        if (!e) return next();
        const tpl = readFileSync(path.join(root, 'zanzistory/episode.html'), 'utf8');
        const html = await server.transformIndexHtml(req.url, renderEpisode(tpl, eps, e));
        res.setHeader('Content-Type', 'text/html');
        res.end(html);
      });
    },
    closeBundle() {
      const tplFile = path.join(outDir, 'zanzistory/episode.html');
      if (!existsSync(tplFile)) return;
      const tpl = readFileSync(tplFile, 'utf8');
      const eps = loadEpisodes();
      for (const e of published(eps)) {
        writeFileSync(path.join(outDir, `zanzistory/${slug(e)}.html`), renderEpisode(tpl, eps, e));
      }
      rmSync(tplFile);
    },
  };
}
