// Bot check for sign-up, sign-in and password reset (Cloudflare Turnstile).
//
// The widget only appears once VITE_TURNSTILE_SITE_KEY is set in Netlify.
// Supabase checks the token only after CAPTCHA protection is switched on in
// Supabase (Authentication > Attack Protection) with the matching secret key.
// Order: set the site key and deploy first, then switch it on in Supabase,
// otherwise sign-ins fail.
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';

let scriptPromise = null;
function loadScript() {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => resolve(window.turnstile);
    s.onerror = () => reject(new Error('Could not load the security check. Check your connection and reload the page.'));
    document.head.appendChild(s);
  });
  return scriptPromise;
}

// Renders the check into `container` (an element). Returns an object with
// token() -> Promise<string|undefined> and reset().
export function mountCaptcha(container) {
  if (!SITE_KEY || !container) {
    return { token: async () => undefined, reset() {}, enabled: false };
  }
  let current = '';
  let waiters = [];
  let widgetId = null;
  container.classList.add('zb-captcha');

  loadScript().then((ts) => {
    widgetId = ts.render(container, {
      sitekey: SITE_KEY,
      theme: 'light',
      size: 'flexible',
      callback: (t) => { current = t; waiters.forEach((w) => w(t)); waiters = []; },
      'expired-callback': () => { current = ''; },
      'error-callback': () => { current = ''; },
    });
  }).catch((e) => { container.textContent = e.message; });

  return {
    enabled: true,
    token() {
      if (current) return Promise.resolve(current);
      return new Promise((resolve, reject) => {
        waiters.push(resolve);
        setTimeout(() => reject(new Error('Please complete the security check above, then try again.')), 15000);
      });
    },
    reset() {
      current = '';
      if (widgetId !== null && window.turnstile) window.turnstile.reset(widgetId);
    },
  };
}
