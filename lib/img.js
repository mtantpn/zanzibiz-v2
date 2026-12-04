// Photos from Supabase Storage, Pexels and Wikimedia go through Netlify's image
// CDN: resized to the width the page needs, converted to WebP/AVIF, and cached
// at the edge. Some listing photos are uploaded at 1 MB+; a card needs ~40 KB.
// Allowed sources are listed under [images] remote_images in netlify.toml.
// In local dev (vite) there is no /.netlify/images, so the original URL is used.
const REMOTE = /^https:\/\/(jaoyujiwqzzrdhmzntlj\.supabase\.co\/storage\/|images\.pexels\.com\/|upload\.wikimedia\.org\/)/;

export function cdnImg(url, width, quality = 72) {
  if (!url || !import.meta.env.PROD || !REMOTE.test(url)) return url;
  return `/.netlify/images?url=${encodeURIComponent(url)}&w=${width}&q=${quality}`;
}
