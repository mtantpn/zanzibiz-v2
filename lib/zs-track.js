// ZanziStory reader stats for the admin dashboard (table zanzistory_events).
// Same privacy rules as lib/track.js: the random per-tab id from there,
// no cookies, no IP address, no user id. Live site only.
//
// Records:
//  - leave:     time actually spent on the page (visible tab, recent activity),
//               how far down the page people scrolled and, in an issue, the
//               furthest comic page they reached. Sent each time the tab is
//               hidden; the dashboard keeps the largest value per visit.
//  - clicks:    read, follow, share, notify, sponsor, character, zoom,
//               transcript, place.
import { sessionId, countable } from './track.js';
import { whenStatsAllowed } from './consent.js';
import { gaEvent } from './ga.js';

const URL_ = import.meta.env.VITE_SUPABASE_URL || '';
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const PATH = location.pathname.replace(/(\.html)?\/?$/, '') || '/zanzistory';
const on = Boolean(URL_ && KEY) && countable() && PATH.startsWith('/zanzistory');
let sid = null; // set once the visitor accepts visit statistics

function send(row) {
  if (!sid) return;
  try {
    fetch(`${URL_}/rest/v1/zanzistory_events`, {
      method: 'POST',
      keepalive: true, // still delivered when the tab closes
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ session_id: sid, path: PATH, ...row }),
    }).catch(() => {});
  } catch { /* never break the page for stats */ }
}
const click = (event, detail) => send({ event, detail: detail ? String(detail).slice(0, 120) : null });

if (on) whenStatsAllowed(() => { sid = sessionId(); if (sid) start(); });

function start() {
  // ---- time spent: count seconds while the tab is visible and the reader
  // did something (scroll, tap, key) in the last 60 seconds.
  let seconds = 0, lastActive = Date.now(), maxScroll = 0, maxPage = 0;
  const active = () => { lastActive = Date.now(); };
  ['scroll', 'pointerdown', 'keydown', 'touchstart', 'wheel'].forEach((t) => addEventListener(t, active, { passive: true }));
  setInterval(() => {
    if (document.visibilityState === 'visible' && Date.now() - lastActive < 60000 && seconds < 7200) seconds++;
  }, 1000);

  const scrolled = () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    const pct = h > 0 ? Math.round((scrollY / h) * 100) : 100;
    if (pct > maxScroll) maxScroll = Math.min(100, pct);
  };
  addEventListener('scroll', scrolled, { passive: true });

  // ---- furthest comic page reached (issue reader)
  const pages = [...document.querySelectorAll('.zs-page')];
  if (pages.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const n = pages.indexOf(e.target) + 1;
        if (n > maxPage) maxPage = n;
      });
    }, { threshold: 0.5 });
    pages.forEach((p) => io.observe(p));
  }

  let sent = '';
  const leave = () => {
    scrolled();
    const key = `${seconds}|${maxScroll}|${maxPage}`;
    if (key === sent || seconds === 0) return; // nothing new since the last report
    sent = key;
    send({ event: 'leave', seconds, scroll_pct: maxScroll, max_page: maxPage, detail: pages.length ? String(pages.length) : null });
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') leave(); });
  addEventListener('pagehide', leave);

  // ---- clicks
  document.addEventListener('click', (e) => {
    const t = e.target;
    const a = t.closest('a[href]');
    if (a) {
      const href = a.getAttribute('href');
      if (/wa\.me\/\?/.test(href)) return click('share');
      if (/wa\.me\/\d/.test(href)) {
        const text = decodeURIComponent((href.split('text=')[1] || '')).toLowerCase();
        if (text.includes('business')) return click('sponsor');
        if (/tell me when|when it's out|issue \d/.test(text)) return click('notify');
        return click('follow');
      }
      if (/^\/zanzistory\/ep-\d+/.test(href)) { gaEvent('zanzistory_read', { episode: href.replace(/[#?].*$/, '') }); return click('read', href.replace(/[#?].*$/, '')); }
      if (/^\/(business|directory)\//.test(href)) return click('place', href);
      return;
    }
    const sheet = t.closest('.zs-char-open');
    if (sheet) {
      const panel = sheet.closest('.zs-panel');
      const name = panel && panel.querySelector('.zs-bio .zs-dlg-name');
      return click('character', (name && name.textContent.trim()) || (panel && panel.id.replace(/^cast-/, '')));
    }
    if (t.closest('#zsDlgPrev, #zsDlgNext')) {
      // the dialog has just switched character; its name is in the dialog body
      return setTimeout(() => { const n = document.getElementById('zsDlgName'); if (n) click('character', n.textContent.trim()); }, 0);
    }
    const page = t.closest('.zs-page');
    if (page) return click('zoom', pages.indexOf(page) + 1);
  }, true);

  const tr = document.querySelector('.zs-transcript');
  if (tr) tr.addEventListener('toggle', () => { if (tr.open) click('transcript'); });
}
