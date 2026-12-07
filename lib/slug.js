// Clean, unique web addresses for listings and guides:
// "Coral Bay Tours" -> "coral-bay-tours", or "coral-bay-tours-2" if taken.
// (Until 7 Dec 2026 a timestamp was added to every address, e.g.
// "coral-bay-tours-1776695089031", which reads badly in search results.)

export function slugify(text, max = 80) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '') || 'listing';
}

/** First free slug in `table` for this title: base, base-2, base-3, … */
export async function uniqueSlug(supabase, table, title) {
  const base = slugify(title);
  try {
    const { data, error } = await supabase.from(table).select('slug').like('slug', `${base}%`).limit(1000);
    if (error) throw error;
    const taken = new Set((data || []).map((r) => r.slug));
    if (!taken.has(base)) return base;
    for (let n = 2; n < 1000; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
  } catch {
    /* fall through: a timestamped address is still unique */
  }
  return `${base}-${Date.now()}`;
}
