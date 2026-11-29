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
        'primary':          '#15191C',
        'primary-light':    '#0A66B2',
        'primary-dark':     '#0B0E10',
        'secondary':        '#15191C',
        'secondary-light':  '#2E3A3F',
        'secondary-dark':   '#111618',
        'accent':           '#0A66B2',
        'accent-light':     '#E6F0FA',
        'accent-dark':      '#08528F',
        'brand-orange':     '#FCD116',
        'brand-teal':       '#0A66B2',
        'brand-blue':       '#0A66B2',
        'brand-green':      '#12803E',
        'brand-gray':       '#15191C',
        'warm-white':       '#FFFFFF',
        'ivory':            '#FFFFFF',
        'sand':             '#FBF8F1',
        'navy':             '#15191C',
        'gold':             '#FCD116',
        'coral':            '#D93025',
        'success':          '#12803E',
        'warning':          '#B45309',
        'error':            '#D93025',
        'info':             '#0A66B2',
        'ink':              '#15191C',
        'zyellow':          '#FCD116',
        'zyellow-dark':     '#E8BE00',
        'link':             '#0A66B2',
        'wa':               '#12803E',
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
        'display': ['Bricolage Grotesque', 'system-ui', 'sans-serif'],
        'body':    ['Figtree', 'system-ui', 'sans-serif'],
        'sans':    ['Figtree', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'card':       '0 4px 12px rgba(0, 0, 0, 0.08)',
        'card-hover': '0 8px 24px rgba(0, 0, 0, 0.12)',
      },
    },
  },
  plugins: [],
};
