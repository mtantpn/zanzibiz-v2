// Google Analytics 4 for zanzibiz.com, only with the visitor's consent.
//
// Nothing is loaded from Google and no _ga cookie is set until the visitor
// accepts "Visit statistics" in the cookie popup (lib/consent.js). This is
// Google's "basic" Consent Mode. Advertising storage, ad personalisation and
// Google signals stay off, always. If the visitor later turns statistics off,
// GA stops and its cookies are removed.
//
// Live site only (not previews or localhost), never on /admin, never for bots.
//
// Pages send extra events with gaEvent(name, params):
//   contact_click            { method: whatsapp|call|email|website, category, business }
//   sign_up                  { method: 'email', account_type }
//   business_listing_created { category }
//   search                   { search_term, area }
//   guide_read               { guide }
//   zanzistory_read          { episode }
//   affiliate_click          { partner, placement, page_path } (lib/partner-clicks.js)
import { statsAllowed, whenStatsAllowed } from './consent.js';
import { countable } from './track.js';

export const GA_ID = 'G-VG23SGJ38L';

let started = false;

function enabled() {
  return countable() && !location.pathname.startsWith('/admin');
}

function pageType(p = location.pathname) {
  if (p === '/' || p === '/index.html') return 'home';
  if (p.startsWith('/business/listing') || /^\/business\/(?!dashboard|topup)[^/]+/.test(p)) return 'business';
  if (p.startsWith('/business/')) return 'business_account';
  if (p.startsWith('/directory')) return 'directory';
  if (p.startsWith('/travel-guide') || p.startsWith('/blog')) return 'guide';
  if (p.startsWith('/zanzistory')) return 'zanzistory';
  if (p.startsWith('/user/')) return 'account';
  if (p.startsWith('/auth/')) return 'auth';
  if (p.startsWith('/webstart')) return 'webstart';
  return 'info';
}

function gtag() { window.dataLayer.push(arguments); } // eslint-disable-line prefer-rest-params

function start() {
  if (started || !enabled()) return;
  started = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = gtag;
  gtag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  gtag('set', 'ads_data_redaction', true);
  gtag('set', { allow_google_signals: false, allow_ad_personalization_signals: false });
  gtag('js', new Date());
  gtag('config', GA_ID, { page_type: pageType() });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
}

function clearGaCookies() {
  const host = location.hostname.replace(/^www\./, '');
  document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => /^_ga/.test(n)).forEach((n) => {
    [host, `.${host}`, ''].forEach((d) => {
      document.cookie = `${n}=; Max-Age=0; path=/${d ? `; domain=${d}` : ''}`;
    });
  });
}

/** Send a GA4 event. Does nothing without consent or off the live site. */
export function gaEvent(name, params = {}) {
  if (!enabled() || !statsAllowed()) return;
  start();
  try { window.gtag('event', name, params); } catch { /* never break the page for stats */ }
}

if (typeof window !== 'undefined' && enabled()) {
  whenStatsAllowed(start);
  document.addEventListener('zb:consent', (e) => {
    if (e.detail && e.detail.stats) {
      // Accepted (again): first start is handled by whenStatsAllowed above.
      window[`ga-disable-${GA_ID}`] = false;
      if (started) {
        try { window.gtag('consent', 'update', { analytics_storage: 'granted' }); } catch { /* ignore */ }
      } else start();
      return;
    }
    if (started) {
      try { window.gtag('consent', 'update', { analytics_storage: 'denied' }); } catch { /* ignore */ }
    }
    window[`ga-disable-${GA_ID}`] = true;
    clearGaCookies();
  });
}
