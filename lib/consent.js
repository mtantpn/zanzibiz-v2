// Cookie and tracking consent for zanzibiz.com.
//
// Nothing that counts visits runs until the visitor says yes. The choice is
// kept in this browser (localStorage "zb_consent") for 12 months, then we ask
// again. "Cookie settings" links (any [data-cookie-settings] element, or a link
// to #cookie-settings) reopen the choices. A link is also added next to
// "Privacy" in every page footer.
//
// Categories:
//   necessary  always on: sign-in session, language, install prompt, the
//              Cloudflare security check on sign-up/sign-in, this choice.
//   stats      off until accepted: first-party visit counts (lib/track.js),
//              contact-tap counts, ZanziStory reading stats and Google
//              Analytics 4 (lib/ga.js), and the Travelpayouts Drive partner
//              script (partner booking links). Pages carry that script as
//              <script type="text/plain" data-zb-consent="stats"> (added by
//              vite.config.js); it is only run here, after consent.

const KEY = 'zb_consent';
const VERSION = 3; // 2: Google Analytics added (2 Dec 2026). 3: Travelpayouts Drive partner links added (19 Dec 2026). A new version asks everyone again.
const MAX_AGE = 365 * 24 * 3600 * 1000;

let state = read();
const waiting = [];

function read() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!s || s.v !== VERSION || !s.at || Date.now() - Date.parse(s.at) > MAX_AGE) return null;
    return s;
  } catch {
    return null;
  }
}

function save(stats) {
  state = { v: VERSION, stats: Boolean(stats), at: new Date().toISOString() };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: choice lasts this page only */ }
  if (!state.stats) {
    try { sessionStorage.removeItem('zb_sid'); } catch { /* ignore */ }
  }
  if (state.stats) waiting.splice(0).forEach((fn) => { try { fn(); } catch { /* ignore */ } });
  document.dispatchEvent(new CustomEvent('zb:consent', { detail: state }));
}

/** True only after the visitor accepted visit statistics. */
export function statsAllowed() {
  return Boolean(state && state.stats);
}

/** Run fn now if statistics are allowed, otherwise as soon as they are. */
export function whenStatsAllowed(fn) {
  if (statsAllowed()) fn();
  else waiting.push(fn);
}

// Run inert third-party scripts (<script type="text/plain" data-zb-consent="stats">)
// once consent is given. Each runs at most once per page.
function runConsentScripts() {
  document.querySelectorAll('script[type="text/plain"][data-zb-consent="stats"]').forEach((old) => {
    if (old.dataset.zbRan) return;
    old.dataset.zbRan = '1';
    const s = document.createElement('script');
    for (const { name, value } of Array.from(old.attributes)) {
      if (name !== 'type' && name !== 'data-zb-consent' && name !== 'data-zb-ran') s.setAttribute(name, value);
    }
    s.text = old.text;
    old.after(s);
  });
}
if (typeof document !== 'undefined') whenStatsAllowed(runConsentScripts);

// ---------------------------------------------------------------- UI

const TEXT = {
  en: {
    title: 'Cookies on ZanziBiz',
    body: 'We keep a few small things in your browser that the site needs to work, like keeping you signed in. With your OK we also count visits, using our own counter and Google Analytics, so we can see which pages help people, and our travel partner Travelpayouts tracks bookings made through our partner links. No advertising, and we never sell your data.',
    accept: 'Accept all',
    reject: 'Reject',
    manage: 'Manage',
    save: 'Save my choices',
    necessary: 'Necessary',
    necessaryHint: 'Sign-in, language, the security check on sign-up, and remembering this choice. Always on.',
    stats: 'Visit statistics and partner links',
    statsHint: 'Counts page visits and taps on business contact buttons, with our own counter and with Google Analytics (which sets _ga cookies). Also lets Travelpayouts turn travel links into partner links and record bookings made through them, so we earn a small commission. No advertising, nothing sold.',
    always: 'Always on',
    policy: 'Privacy policy',
    settings: 'Cookie settings',
  },
  sw: {
    title: 'Vidakuzi kwenye ZanziBiz',
    body: 'Tunahifadhi vitu vichache kwenye kivinjari chako ambavyo tovuti inavihitaji kufanya kazi, kama kukuweka umeingia. Ukikubali, pia tunahesabu matembeleo, kwa kihesabu chetu na Google Analytics, ili tujue kurasa zipi zinasaidia watu, na mshirika wetu wa usafiri Travelpayouts hufuatilia nafasi zinazohifadhiwa kupitia viungo vyetu vya washirika. Hakuna matangazo, na hatuuzi data yako kamwe.',
    accept: 'Kubali zote',
    reject: 'Kataa',
    manage: 'Chagua',
    save: 'Hifadhi chaguo zangu',
    necessary: 'Muhimu',
    necessaryHint: 'Kuingia, lugha, ukaguzi wa usalama wakati wa kujisajili, na kukumbuka chaguo hili. Daima vimewashwa.',
    stats: 'Takwimu za matembeleo na viungo vya washirika',
    statsHint: 'Huhesabu kurasa zilizotembelewa na kubonyezwa kwa vitufe vya mawasiliano ya biashara, kwa kihesabu chetu na Google Analytics (inayoweka vidakuzi vya _ga). Pia huruhusu Travelpayouts kugeuza viungo vya usafiri kuwa viungo vya washirika na kurekodi nafasi zinazohifadhiwa kupitia hivyo, ili tupate kamisheni ndogo. Hakuna matangazo, hatuuzi data.',
    always: 'Daima',
    policy: 'Sera ya faragha',
    settings: 'Mipangilio ya vidakuzi',
  },
};

function lang() {
  try { return localStorage.getItem('zanzibiz_language') === 'sw' ? 'sw' : 'en'; } catch { return 'en'; }
}

const CSS = `
.zbc{position:fixed;z-index:2147483000;left:16px;right:16px;bottom:16px;max-width:440px;background:#FFFFFF;color:#15191C;border:1px solid #E6E0D3;border-radius:14px;box-shadow:0 12px 40px rgba(21,25,28,.18);font-family:Figtree,system-ui,-apple-system,Segoe UI,sans-serif;overflow:hidden}
.zbc[hidden]{display:none}
.zbc-flag{display:flex;height:5px}.zbc-flag i{display:block}
.zbc-in{padding:18px 20px 18px}
.zbc h2{margin:0 0 6px;font:800 18px/1.25 'Bricolage Grotesque',Figtree,system-ui,sans-serif;letter-spacing:-.01em}
.zbc p{margin:0;font-size:14px;line-height:1.55;color:#3A4148}
.zbc a{color:#0A66B2;text-decoration:underline;text-underline-offset:2px}
.zbc-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.zbc button{font:700 14px/1 Figtree,system-ui,sans-serif;border-radius:8px;padding:11px 16px;cursor:pointer;border:1.5px solid #15191C;min-height:42px}
.zbc .zbc-yes{background:#FCD116;border-color:#FCD116;color:#15191C}
.zbc .zbc-no{background:#FFFFFF;color:#15191C}
.zbc .zbc-more{background:transparent;border-color:transparent;color:#0A66B2;padding-left:6px;padding-right:6px;text-decoration:underline;text-underline-offset:3px}
.zbc button:focus-visible,.zbc input:focus-visible+span{outline:3px solid #0A66B2;outline-offset:2px}
.zbc-opts{margin-top:14px;border-top:1px solid #EFEAE0}
.zbc-opt{display:flex;gap:14px;align-items:flex-start;justify-content:space-between;padding:12px 0;border-bottom:1px solid #EFEAE0}
.zbc-opt b{display:block;font-size:14px;margin-bottom:2px}
.zbc-opt small{display:block;font-size:12.5px;line-height:1.5;color:#5B6670}
.zbc-tag{flex:none;font-size:12px;font-weight:700;color:#12803E;padding-top:2px}
.zbc-sw{position:relative;flex:none;width:44px;height:26px;margin-top:2px}
.zbc-sw input{position:absolute;inset:0;opacity:0;margin:0;cursor:pointer}
.zbc-sw span{position:absolute;inset:0;border-radius:99px;background:#C9C3B6;transition:background .15s}
.zbc-sw span::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .15s}
.zbc-sw input:checked+span{background:#12803E}
.zbc-sw input:checked+span::after{transform:translateX(18px)}
@media (min-width:640px){.zbc{left:24px;right:auto;bottom:24px}}
@media (prefers-reduced-motion:reduce){.zbc-sw span,.zbc-sw span::after{transition:none}}
`;

let box = null;

function build() {
  const t = TEXT[lang()];
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  box = document.createElement('section');
  box.className = 'zbc';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'false');
  box.setAttribute('aria-labelledby', 'zbcTitle');
  box.hidden = true;
  box.innerHTML = `
    <div class="zbc-flag" aria-hidden="true"><i style="flex:34;background:#12803E"></i><i style="flex:4;background:#FCD116"></i><i style="flex:20;background:#15191C"></i><i style="flex:4;background:#FCD116"></i><i style="flex:38;background:#0A66B2"></i></div>
    <div class="zbc-in">
      <h2 id="zbcTitle"></h2>
      <p><span data-t="body"></span> <a href="/privacy#cookies" data-t="policy"></a></p>
      <div class="zbc-opts" hidden>
        <div class="zbc-opt"><div><b data-t="necessary"></b><small data-t="necessaryHint"></small></div><span class="zbc-tag" data-t="always"></span></div>
        <div class="zbc-opt"><div><b id="zbcStatsL" data-t="stats"></b><small data-t="statsHint"></small></div>
          <label class="zbc-sw"><input type="checkbox" id="zbcStats" aria-labelledby="zbcStatsL"><span></span></label></div>
      </div>
      <div class="zbc-row">
        <button type="button" class="zbc-yes" data-a="accept" data-t="accept"></button>
        <button type="button" class="zbc-no" data-a="reject" data-t="reject"></button>
        <button type="button" class="zbc-more" data-a="manage" data-t="manage" aria-expanded="false"></button>
      </div>
    </div>`;
  box.querySelector('#zbcTitle').textContent = t.title;
  box.querySelectorAll('[data-t]').forEach((n) => { n.textContent = t[n.dataset.t]; });

  const opts = box.querySelector('.zbc-opts');
  const more = box.querySelector('[data-a="manage"]');
  const toggle = box.querySelector('#zbcStats');

  box.addEventListener('click', (e) => {
    const a = e.target.closest('button[data-a]');
    if (!a) return;
    if (a.dataset.a === 'accept') { save(true); close(); }
    else if (a.dataset.a === 'reject') { save(false); close(); }
    else if (a.dataset.a === 'manage') {
      if (opts.hidden) {
        opts.hidden = false;
        toggle.checked = statsAllowed();
        more.textContent = t.save;
        more.setAttribute('aria-expanded', 'true');
        more.dataset.a = 'save';
        toggle.focus();
      }
    } else if (a.dataset.a === 'save') { save(toggle.checked); close(); }
  });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state) close(); });

  document.body.appendChild(box);
}

function open(showOptions) {
  if (!document.body) return;
  if (!box) build();
  const t = TEXT[lang()];
  const opts = box.querySelector('.zbc-opts');
  const more = box.querySelector('.zbc-more');
  opts.hidden = !showOptions;
  more.dataset.a = showOptions ? 'save' : 'manage';
  more.textContent = showOptions ? t.save : t.manage;
  more.setAttribute('aria-expanded', String(Boolean(showOptions)));
  box.querySelector('#zbcStats').checked = statsAllowed();
  box.hidden = false;
  if (showOptions) box.querySelector('#zbcStats').focus();
}

function close() {
  if (box) box.hidden = true;
}

/** Reopen the choices (used by "Cookie settings" links). */
export function openCookieSettings() {
  open(true);
}

function addFooterLinks() {
  const t = TEXT[lang()];
  document.querySelectorAll('footer a[href="/privacy"], footer a[href="/privacy.html"]').forEach((a) => {
    const li = a.closest('li');
    const link = document.createElement('a');
    link.href = '#cookie-settings';
    link.className = a.className;
    link.setAttribute('data-cookie-settings', '');
    link.textContent = t.settings;
    if (li) {
      const nli = document.createElement('li');
      nli.appendChild(link);
      li.after(nli);
    } else {
      a.after(document.createTextNode(' · '), link);
    }
  });
}

function init() {
  addFooterLinks();
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-cookie-settings], a[href="#cookie-settings"]');
    if (!a) return;
    e.preventDefault();
    openCookieSettings();
  });
  if (location.hash === '#cookie-settings') openCookieSettings();
  else if (!state) open(false);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
}
