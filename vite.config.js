import { defineConfig } from 'vite';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import { readFileSync } from 'node:fs';
import zanzistory from './scripts/vite-zanzistory.mjs';

// One top menu for every public page. A page asks for it with
// <!--zb:nav active="directory|guide|webstart|about" lang-->
// (lang adds the English/Kiswahili switch, used where the page has translations).
function siteNav() {
  const read = (f) => readFileSync(new URL(`./partials/${f}`, import.meta.url), 'utf8');
  return {
    name: 'zb-site-nav',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        // Travelpayouts Drive goes first in <head> on every page with the public menu
        // (not sign-in or admin pages), once, and only runs after cookie consent.
        if (html.includes('<!--zb:nav') && !html.includes('emrldtp.com')) {
          html = html.replace(/<head>/i, (h) => `${h}\n${read('travelpayouts-drive.html').trim()}`);
        }
        return html.replace(/<!--zb:nav([^>]*?)-->/g, (_, args) => {
          const active = (args.match(/active="([a-z]+)"/) || [])[1] || '';
          const lang = /\blang\b/.test(args);
          let out = read('site-nav.html')
            .replace('{{active}}', active)
            .replace('{{lang}}', lang ? read('site-nav-lang.html').trim() : '')
            .replace('{{mlang}}', lang ? read('site-nav-mlang.html').trim() : '');
          if (active) out = out.replace(new RegExp(`data-nav="${active}"`, 'g'), `data-nav="${active}" aria-current="page"`);
          return out;
        }).replace(/<!--zb:acct([^>]*?)-->/g, (_, args) => {
          const get = (k, d) => (args.match(new RegExp(`${k}="([A-Za-z]+)"`)) || [])[1] || d;
          const active = get('active', '');
          return read('account-bar.html')
            .replace('{{active}}', active)
            .replace('{{initialId}}', get('initial', 'userMenuInitial'))
            .replace('{{nameId}}', get('name', 'userMenuName'))
            .replaceAll('{{dashHidden}}', /\bbusiness\b/.test(args) ? '' : 'hidden');
        });
      },
    },
  };
}

// Homepage only: put its CSS straight into the HTML instead of 3 separate
// stylesheet requests that block the first paint (PageSpeed "render-blocking
// requests"). Other pages keep cached /assets/*.css files.
const INLINE_CSS_PAGES = new Set(['index.html']);
function inlineHomeCss() {
  return {
    name: 'zb-inline-home-css',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      for (const page of INLINE_CSS_PAGES) {
        const html = bundle[page];
        if (!html || html.type !== 'asset') continue;
        let src = String(html.source);
        src = src.replace(/<link rel="stylesheet"(?: crossorigin)? href="\/(assets\/[^"]+\.css)">/g, (tag, file) => {
          const css = bundle[file];
          return css && css.type === 'asset' ? `<style>${String(css.source)}</style>` : tag;
        });
        html.source = src;
      }
    },
  };
}

export default defineConfig({
  root: '.',
  plugins: [siteNav(), zanzistory(), inlineHomeCss()],
  css: {
    postcss: {
      plugins: [
        tailwindcss(),
        autoprefixer(),
      ],
    },
  },
  build: {
    outDir: 'dist',
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        pure_funcs: ['console.log']
      },
      format: {
        comments: false
      }
    },
    rollupOptions: {
      input: {
        main: 'index.html',
        login: 'auth/login.html',
        signup: 'auth/signup.html',
        forgotPassword: 'auth/forgot-password.html',
        resetPassword: 'auth/reset-password.html',
        businessDashboard: 'business/dashboard.html',
        businessTopup: 'business/topup.html',
        adminDashboard: 'admin/dashboard.html',
        adminPayments: 'admin/payments.html',
        userProfile: 'user/profile.html',
        userSettings: 'user/settings.html',
        userLiked: 'user/liked.html',
        offline: 'public/offline.html',
        blog: 'blog.html',
        blogPost: 'blog-post.html',
        webstart: 'webstart.html',
        zanzistory: 'zanzistory.html',
        zanzistoryEpisode: 'zanzistory/episode.html',
        travelGuide: 'travel-guide.html',
        travelGuideFlights: 'travel-guide/flights-to-zanzibar.html',
        travelGuideWhereToStay: 'travel-guide/where-to-stay.html',
        travelGuideHotels: 'travel-guide/hotels.html',
        travelGuideTours: 'travel-guide/tours.html',
        travelGuideTransfers: 'travel-guide/airport-transfers.html',
        about: 'about.html',
        contact: 'contact.html',
        privacy: 'privacy.html',
        terms: 'terms.html',
        affiliate: 'affiliate.html',
        listingRules: 'listing-rules.html',
        businessListing: 'business/listing.html',
        directoryIndex: 'directory/index.html',
        directoryCategory: 'directory/category.html',
        notFound: '404.html',
      },
      output: {
        manualChunks: {
          'vendor': ['@supabase/supabase-js']
        }
      }
    },
    assetsInlineLimit: 0,
    copyPublicDir: true,
    cssMinify: true,
    reportCompressedSize: true
  },
  publicDir: 'public',
  server: {
    port: 3000,
    open: false
  }
});
