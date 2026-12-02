// First-party visit counter for the admin dashboard.
// One row per page load in page_views: the path, where the visitor came from
// (site name only), and a random id that lives only for this browser tab.
// No cookies, no IP address, nothing shared with anyone else.
// Runs only after the visitor accepts "Visit statistics" (lib/consent.js).
import { supabase } from './supabase.js';
import { statsAllowed, whenStatsAllowed } from './consent.js';

const BOT = /bot|crawl|spider|slurp|preview|lighthouse|headless|facebookexternalhit|whatsapp/i;

export function sessionId() {
  try {
    let id = sessionStorage.getItem('zb_sid');
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now());
      sessionStorage.setItem('zb_sid', id);
    }
    return id;
  } catch {
    return null;
  }
}

function source() {
  if (!document.referrer) return null;
  try {
    const host = new URL(document.referrer).hostname.replace(/^www\./, '');
    if (host === location.hostname.replace(/^www\./, '')) return null;
    return host.slice(0, 120);
  } catch {
    return null;
  }
}

// Only real visitors on the live site are counted.
export function countable() {
  if (navigator.webdriver || BOT.test(navigator.userAgent)) return false;
  return /(^|\.)zanzibiz\.com$/.test(location.hostname);
}

export function trackPageView() {
  if (!countable()) return; // live site only
  if (location.pathname.startsWith('/admin')) return;
  whenStatsAllowed(sendPageView);
}

function sendPageView() {
  const sid = sessionId();
  if (!sid) return;
  supabase.from('page_views').insert({
    session_id: sid,
    page_url: location.pathname.slice(0, 300),
    referrer: source(),
  }).then(() => {}, () => {});
}

// Count a WhatsApp / call / email / website tap on a business page.
export function trackContact(listingId) {
  if (!listingId || !statsAllowed()) return;
  supabase.rpc('increment_contact_count', { listing_uuid: listingId }).then(() => {}, () => {});
}
