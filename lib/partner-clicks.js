// Counts taps on travel-partner (affiliate) links: any link with
// data-affiliate-partner="…" and, optionally, data-affiliate-stage="…" (where
// on the page it sits). Sent to Google Analytics as "affiliate_click", which
// only happens after the visitor accepts visit statistics (see lib/ga.js).
// GA4 report: Events > affiliate_click, broken down by partner / placement / page.
import { gaEvent } from './ga.js';

document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[data-affiliate-partner]');
  if (!a) return;
  gaEvent('affiliate_click', {
    partner: a.dataset.affiliatePartner,
    placement: a.dataset.affiliateStage || 'link',
    page_path: location.pathname,
    // Lets GA send the event before the partner page opens in a new tab.
    transport_type: 'beacon',
  });
}, true);
