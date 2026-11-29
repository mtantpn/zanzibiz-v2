/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './*.html',
    './auth/**/*.html',
    './admin/**/*.html',
    './business/**/*.html',
    './user/**/*.html',
    './public/**/*.html',
    './lib/**/*.js',
    './admin/**/*.js',
    './directory/**/*.html',
    './travel-guide/**/*.html',
    './src/**/*.{js,css}',
    // Server-rendered page bodies (business, guide) use Tailwind classes too
    './netlify/functions/**/*.mts',
  ],
  theme: {
    extend: {
      colors: {
        // ── Main site palette (index, business, auth, user, blog) ──────────
        'primary':          '#0B3C49',
        'primary-light':    '#0E6E6E',
        'primary-dark':     '#072A33',
        'secondary':        '#0B3C49',
        'secondary-light':  '#2E3A3F',
        'secondary-dark':   '#111618',
        'accent':           '#0E6E6E',
        'accent-light':     '#D8F1EE',
        'accent-dark':      '#0A5656',
        'brand-orange':     '#F2694B',
        'brand-teal':       '#0E6E6E',
        'brand-blue':       '#0E6E6E',
        'brand-green':      '#1A7F45',
        'brand-gray':       '#0B3C49',
        'warm-white':       '#FFFFFF',
        'ivory':            '#FFFFFF',
        'sand':             '#FAF7F2',
        'navy':             '#0B3C49',
        'gold':             '#F2694B',
        'coral':            '#D93025',
        'success':          '#1A7F45',
        'warning':          '#B45309',
        'error':            '#D93025',
        'info':             '#0E6E6E',
        'ink':              '#1D2A2E',
        'zyellow':          '#F2694B',
        'zyellow-dark':     '#E0553A',
        'link':             '#0E6E6E',
        'wa':               '#1A7F45',
        // ── Admin dashboard palette ────────────────────────────────────────
        'admin-green':      '#22C55E',
        'admin-orange':     '#FB923C',
        'admin-blue':       '#5B9BD5',
        'admin-teal':       '#0891B2',
        'admin-gray':       '#4A4A4A',
        'admin-white':      '#FDFEFE',
        // payments.html uses these keys directly as brand-*
        // so we also alias them as brand-* for admin pages only via a
        // separate set so the class names still resolve
        // (admin/dashboard uses brand-green:#22C55E, payments uses different values)
        // Both sets are included; Tailwind generates all, pages use the right ones.
      },
      fontFamily: {
        'display': ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        'body':    ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        'sans':    ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'card':       '0 4px 12px rgba(0, 0, 0, 0.08)',
        'card-hover': '0 8px 24px rgba(0, 0, 0, 0.12)',
      },
    },
  },
  plugins: [],
};
