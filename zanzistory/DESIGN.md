# ZanziStory design direction

These rules cover `/zanzistory` (the series home of *Mfalme wa Mawimbi*) and the issue reader (`zanzistory/episode.html`). They are scoped to those pages through `body.zs` and `zanzistory/zanzistory.css`. The shared site nav and the footer stay as they are.

## Idea
The page should feel like a printed comic magazine: a cover, then a who's who, then the story, then back matter. The art does the work. The page only adds the frame around it: night-sea backgrounds, black gutters, thin paper rules, and caption boxes in the same aged-paper style the issue uses.

## Palette (tokens in zanzistory.css)
| Token | Hex | Use |
|---|---|---|
| `--zs-ink` | #0A0E14 | page background |
| `--zs-ink-2` / `-3` | #111823 / #1A2432 | panels, raised areas |
| `--zs-line` | paper at 22% | rules and borders on dark |
| `--zs-foam` / `--zs-mist` | #ECEFF1 / #9AA8B5 | text / secondary text |
| `--zs-paper` / `-2` / `-ink` | #E9DCC0 / #D9C7A2 / #1B160F | caption boxes, big headings, sponsor page |
| `--zs-glow` | #4CC9F0 | cowrie light: links, active tab, kickers. Use small. |
| `--zs-coral`, `--zs-violet`, `--zs-gold` | #EE7F86, #8C7BFF, #D6A84A | reserved for character accents; not used as page chrome |
| Brand | yellow #FCD116, green #12803E | Read button (yellow), WhatsApp (green) only |

## Type
- **Anton** (`--zs-sfx`): display lettering for the logotype, section headings, names, "The end…". Uppercase, with a hard 3–4px black offset shadow on dark.
- **Barlow Condensed** (`--zs-letter`), italic 600/700 uppercase: comic lettering in caption boxes, balloons, tabs, labels. Matches the issue's caption boxes.
- **Figtree** (site body font): all reading text, buttons.
- Bangers is not used: it reads as cartoon, and this art is mythic.

## Components
- **Caption box** `.zs-cap`: paper gradient, 1.5px dark ink border, 3px black offset. Holds kickers, names and titles, and narration.
- **Panel** `.zs-panel`: art on top, 1.5px paper rule, caption box overlapping the art's bottom edge, one line of text. Panels sit in a black gutter block (`.zs-panels`) and flex to fill each row, like a comic page.
- **Lead panel** `.zs-panel--lead`: a splash for the hero and the villain, with a speech balloon holding the character's line from their sheet. The villain's splash is mirrored.
- **Balloon placement**: a balloon never covers a face, a head or a story object (Amani's cowrie pendant). `top` (default) sits top-right over open sky; `low` (cast.json `"balloon": "low"`) sits beside the chin with its tail up to the mouth, for art that has no room above the head.
- **Speech balloon** `.zs-balloon`: only on lead panels. White, black outline, condensed lettering.
- **Character sheet dialog**: native `<dialog>`, with the full sheet image beside the text. Arrow keys move between characters, and `#cast-<slug>` deep-links to one.
- **Reader**: printed pages stacked with gutters (no webtoon strip). On phones the issue header is one compact block so the cover is the first full thing the reader sees. Each page has a folio ("Cover", "Page 2" … "n / 22") printed in the gutter under it, never on the art. The cast-of-characters panel comes after the cover; people without a cast card get a face cropped from the issue's own pages (episodes.json `face`). Tap a page for a full-screen view with Zoom (2x) and page arrows; the zoom icon only shows on hover or keyboard focus. Then "The end…", the next-issue card, sharing, places, the text version, the sponsor and the credits. The bottom bar never shows dead buttons: a missing previous issue is blank, a missing next one reads "#2 soon".
- **Halftone** `.zs-halftone`: a faint printed-dot texture in one corner of the masthead and the reader header. Use it nowhere else.

## Do
- Let the art be the colour. Keep the page chrome to ink, paper and one cyan.
- Use names exactly as the sheets print them. Write Swahili titles with `lang="sw"`.
- Give portraits a 3:4 ratio with width, height, alt text and `loading="lazy"`. Keep each under 80 KB (the two splash portraits under 110 KB), and full sheets under 250 KB.
- Crop portraits clean: no sheet titles, rules, labels, caption boxes or slivers of the next figure. Retouch only flat background, never the figure.
- Keep 16px side gutters on phones, and test at 360px wide.

## Don't
- Don't use rounded "app" cards, gradients on buttons, emoji or sticker shapes.
- Don't add starburst "POW" effects or more than one balloon per panel.
- Don't light up the page in cyan or violet. The glow belongs to the art.
- Don't invent plot. Copy comes from the sheets, the concept, or the published issues.
- Never write the banned trade-directory phrase from the brand rules.
