// Turns a guide's stored text into structured HTML for the article page.
//
// Most guides were typed (or pasted) as plain text: paragraphs separated by
// blank lines, section titles on a line of their own ("Ferries and flights"),
// and lists as "- item" or "• item" lines. Rendered as-is they become one long
// run of <p>s with no headings, which reads badly and tells search engines
// nothing about the page's sections. This adds the structure the writer meant,
// without changing a word of the text:
//   - a short line on its own, with no closing full stop  -> <h2>
//   - a paragraph that is only bold text                  -> <h2>
//   - "Essentials:" followed by "- item" lines            -> <h2> + <ul>
//   - lines starting with -, •, * or 1. / 1)              -> <ul> / <ol>
//   - single line breaks inside a paragraph               -> <br>
// Guides already written in HTML (<p>, <h2>, <ul>…) are left as they are,
// except that their <h2>s get ids for the "On this page" list.

const BLOCK_HTML = /<\s*(p|h[1-6]|ul|ol|li|table|div|blockquote|figure)\b/i;
const BULLET = /^\s*(?:[-•*▪●]\s*|\d{1,2}[.)]\s+)/;
const ORDERED = /^\s*\d{1,2}[.)]\s+/;

const strip = (s: string) => s.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

export const slugId = (s: string) =>
  strip(s).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").replace(/-+/g, "-").slice(0, 60) || "section";

function looksLikeHeading(raw: string): string | null {
  const t = raw.trim();
  // Only bold, e.g. "<strong>A Little History: How It All Began</strong>"
  const bold = t.match(/^<(strong|b)>([\s\S]{2,120})<\/\1>$/i);
  if (bold) return strip(bold[2]).replace(/:$/, "");
  if (/[<>]/.test(t) || t.includes("\n")) return null;
  const text = strip(t);
  if (!text || text.length > 90 || /^tags?:/i.test(text)) return null;
  if (/[.!?,;"”'’…]$/.test(text)) return null; // a sentence, not a title
  if (text.split(" ").length > 14) return null;
  if (!/^[A-Z0-9"“‘'(]/.test(text)) return null;
  return text.replace(/:$/, "");
}

function list(lines: string[]): string {
  const ordered = lines.every((l) => ORDERED.test(l));
  const items = lines.map((l) => `<li>${l.replace(BULLET, "").trim()}</li>`).join("");
  return ordered ? `<ol>${items}</ol>` : `<ul>${items}</ul>`;
}

export interface Formatted {
  html: string;
  headings: { id: string; text: string }[];
  paragraphs: number;
}

/** content: the guide text, already passed through safeHtml(). */
export function formatGuide(content: string): Formatted {
  const headings: { id: string; text: string }[] = [];
  const used = new Set<string>();
  const heading = (text: string) => {
    let id = slugId(text);
    for (let n = 2; used.has(id); n++) id = `${slugId(text)}-${n}`;
    used.add(id);
    headings.push({ id, text });
    return `<h2 id="${id}">${text.replace(/</g, "&lt;")}</h2>`;
  };

  // Already HTML: keep it, but give its h2s ids for the "On this page" list.
  if (BLOCK_HTML.test(content)) {
    const html = content.replace(/<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/gi, (m, attrs = "", inner) => {
      if (/\bid=/.test(attrs)) return m;
      const text = strip(inner);
      if (!text) return m;
      const h = heading(text);
      return h.replace(/>[^<]*<\/h2>$/, `>${inner}</h2>`).replace("<h2 ", `<h2${attrs} `);
    });
    return { html, headings, paragraphs: (html.match(/<p\b/gi) || []).length };
  }

  const out: string[] = [];
  let paragraphs = 0;
  const blocks = content.replace(/\r\n?/g, "\n").split(/\n[ \t ]*\n/).map((b) => b.trim()).filter(Boolean);
  blocks.forEach((block, i) => {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    // "Essentials:" + list lines, or a title line + list lines
    if (lines.length > 1 && lines.slice(1).every((l) => BULLET.test(l)) && !BULLET.test(lines[0])) {
      const h = i > 0 ? looksLikeHeading(lines[0]) : null;
      out.push(h ? heading(h) : `<p>${lines[0]}</p>`);
      out.push(list(lines.slice(1)));
      return;
    }
    if (lines.length > 1 && lines.every((l) => BULLET.test(l))) {
      out.push(list(lines));
      return;
    }
    const h = i > 0 && lines.length === 1 ? looksLikeHeading(lines[0]) : null;
    if (h) {
      out.push(heading(h));
      return;
    }
    // Text with list lines inside it: paragraphs and lists in turn.
    const bulletish = (l: string) => /^\s*[-•*▪●]\s*/.test(l);
    let run: string[] = [];
    let runIsList = false;
    const flush = () => {
      if (!run.length) return;
      if (runIsList) out.push(list(run));
      else { paragraphs++; out.push(`<p>${run.join("<br>")}</p>`); }
      run = [];
    };
    for (const l of lines) {
      const b = bulletish(l);
      if (run.length && b !== runIsList) flush();
      runIsList = b;
      run.push(l);
    }
    flush();
  });
  return { html: out.join("\n"), headings, paragraphs };
}

/** "On this page" list, for guides with three or more sections. */
export function tocHtml(headings: { id: string; text: string }[]): string {
  if (headings.length < 3) return "";
  return `<nav class="mb-8 rounded-xl border border-[#E6E0D3] bg-[#FBF8F1] p-5" aria-labelledby="toc-heading">
          <p id="toc-heading" class="font-semibold text-[#15191C] mb-2">On this page</p>
          <ol class="list-decimal pl-5 space-y-1 text-[15px]">${headings
            .map((h) => `<li><a class="text-[#0A66B2]" href="#${h.id}">${h.text.replace(/</g, "&lt;")}</a></li>`)
            .join("")}</ol>
        </nav>`;
}
