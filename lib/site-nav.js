// Shared top menu behaviour: mobile panel, and the signed-in account menu.
// Markup lives in partials/site-nav.html and is built into each page by vite.config.js.
import { supabase, signOut } from './supabase.js';
import { initPhotoFit } from './photo-fit.js';
import { initFavorites } from './favorites.js';
import { initLiveInfoWidget, getRates } from './live-info-widget.js';
import { trackPageView } from './track.js';
import './ga.js';

trackPageView();

const nav = document.getElementById('zbNav');
const burger = document.getElementById('zbNavBurger');
const panel = document.getElementById('zbNavPanel');

function setPanel(open) {
    if (!panel || !burger) return;
    panel.hidden = !open;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}
burger?.addEventListener('click', () => setPanel(panel.hidden));
panel?.addEventListener('click', (e) => { if (e.target.closest('a')) setPanel(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setPanel(false); closeAcct(); } });
window.matchMedia('(min-width: 1024px)').addEventListener?.('change', (m) => { if (m.matches) setPanel(false); });

function el(tag, attrs = {}, text) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text != null) n.textContent = text;
    return n;
}

function accountLinks(type) {
    const links = [];
    if (type === 'admin') links.push(['/admin/dashboard.html', 'Admin dashboard']);
    if (type === 'business') links.push(['/business/dashboard.html', 'My business dashboard']);
    links.push(['/user/profile.html', 'My profile'], ['/user/liked.html', 'Saved listings'], ['/user/settings.html', 'Settings']);
    return links;
}

async function doSignOut() {
    try { await signOut(); } finally { window.location.href = '/'; }
}

let acctMenu = null;
function closeAcct() {
    if (!acctMenu) return;
    acctMenu.classList.add('hidden');
    acctMenu.previousElementSibling?.setAttribute('aria-expanded', 'false');
}

function renderSignedIn(firstName, type, photo) {
    const initial = (firstName.charAt(0) || '?').toUpperCase();

    // Desktop: avatar button with a dropdown
    const auth = document.getElementById('zbNavAuth');
    if (auth) {
        const wrap = el('div', { class: 'zb-nav-acct' });
        const btn = el('button', { type: 'button', class: 'zb-nav-acctbtn', 'aria-haspopup': 'true', 'aria-expanded': 'false' });
        btn.append(el('span', { class: 'zb-nav-avatar', 'aria-hidden': 'true' }, initial), el('span', { class: 'zb-nav-acctname' }, firstName));
        const menu = el('div', { class: 'zb-nav-menu hidden', role: 'menu' });
        for (const [href, label] of accountLinks(type)) menu.append(el('a', { href, role: 'menuitem' }, label));
        menu.append(el('hr'));
        const out = el('button', { type: 'button', class: 'zb-nav-out', role: 'menuitem' }, 'Log out');
        out.addEventListener('click', doSignOut);
        menu.append(out);
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const open = menu.classList.toggle('hidden') === false;
            btn.setAttribute('aria-expanded', String(open));
        });
        document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) closeAcct(); });
        wrap.append(btn, menu);
        acctMenu = menu;
        auth.replaceChildren(wrap);
    }

    // Mobile panel
    const pa = document.getElementById('zbNavPanelAuth');
    if (pa) {
        const row = el('div', { class: 'zb-nav-acctrow' });
        row.append(el('span', { class: 'zb-nav-avatar', 'aria-hidden': 'true' }, initial), el('span', {}, firstName));
        const items = [row];
        for (const [href, label] of accountLinks(type)) items.push(el('a', { href, class: 'zb-nav-plink' }, label));
        const out = el('button', { type: 'button', class: 'zb-nav-plink zb-nav-out' }, 'Log out');
        out.addEventListener('click', doSignOut);
        items.push(out);
        pa.replaceChildren(...items);
    }

    if (photo) {
        document.querySelectorAll('.zb-nav-avatar').forEach((a) => {
            a.style.backgroundImage = `url("${photo.replace(/"/g, '%22')}")`;
            a.classList.add('has-photo');
        });
    }
}

async function checkAuth() {
    try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;
        const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, user_type, profile_picture')
            .eq('id', session.user.id)
            .maybeSingle();
        const fullName = (profile?.full_name || session.user.email?.split('@')[0] || 'Account').trim();
        renderSignedIn(fullName.split(/\s+/)[0], profile?.user_type || 'user', profile?.profile_picture || '');
    } catch (_) {
        // Keep the guest links if the session check fails.
    }
}

// Stone Town time, weather and the currency converter
function setupConverter() {
    const btn = document.getElementById('zbFxBtn');
    const box = document.getElementById('zbFx');
    const amt = document.getElementById('zbFxAmt');
    const cur = document.getElementById('zbFxCur');
    const res = document.getElementById('zbFxRes');
    const tzs = document.getElementById('zbFxTzs');
    if (!btn || !box) return;
    const fmt = (n, d = 0) => n.toLocaleString('en-US', { maximumFractionDigits: d });
    const rate = () => getRates()?.[cur.value] || null;
    const fromForeign = () => {
        const r = rate(); const v = parseFloat(amt.value);
        if (!r || !(v >= 0)) { res.textContent = '…'; return; }
        res.textContent = fmt(v * r);
        tzs.value = Math.round(v * r);
    };
    const fromTzs = () => {
        const r = rate(); const v = parseFloat(tzs.value);
        if (!r || !(v >= 0)) return;
        amt.value = (v / r).toFixed(2);
        res.textContent = fmt(v);
    };
    amt.addEventListener('input', fromForeign);
    cur.addEventListener('change', fromForeign);
    tzs.addEventListener('input', fromTzs);
    const close = () => { box.classList.add('hidden'); btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = box.classList.toggle('hidden') === false;
        btn.setAttribute('aria-expanded', String(open));
        if (open) { fromForeign(); amt.focus(); }
    });
    box.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', close);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}

if (nav) {
    checkAuth();
    initLiveInfoWidget();
    initPhotoFit();
    initFavorites();
    setupConverter();
}
