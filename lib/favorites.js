// Save-to-favourites hearts, shared by every page that shows listings.
// Any button with data-fav="<listing id>" becomes a heart that saves or unsaves
// the listing for the signed-in user. Buttons rendered later (paging, filters,
// popups) are picked up automatically, and every heart for the same listing
// stays in step.
import { supabase } from './supabase.js';

let userId = null;
let saved = new Set();
let ready = null;
const pending = new Set();

function paint(btn) {
    const on = saved.has(btn.dataset.fav);
    btn.classList.toggle('is-saved', on);
    btn.setAttribute('aria-pressed', String(on));
    const svg = btn.querySelector('svg');
    if (svg) svg.setAttribute('fill', on ? 'currentColor' : 'none');
    const label = btn.querySelector('[data-fav-label]');
    if (label) label.textContent = on ? 'Saved' : 'Save';
    const al = btn.getAttribute('aria-label');
    if (al) btn.setAttribute('aria-label', al.replace(/^(Save|Remove) /, on ? 'Remove ' : 'Save ').replace(/ from saved$/, '') + (on ? ' from saved' : ''));
}

function paintAll(root = document) {
    root.querySelectorAll('[data-fav]').forEach(paint);
}

async function load() {
    const { data: { session } } = await supabase.auth.getSession();
    userId = session?.user?.id || null;
    if (!userId) { saved = new Set(); paintAll(); return; }
    const { data } = await supabase.from('favorites').select('listing_id').eq('user_id', userId);
    saved = new Set((data || []).map((f) => f.listing_id));
    paintAll();
}

async function toggle(id, btn) {
    await ready;
    if (!userId) {
        const back = encodeURIComponent(location.pathname + location.search);
        location.href = `/auth/login.html?redirect=${back}`;
        return;
    }
    if (pending.has(id)) return; // one request per listing at a time, whichever heart was clicked
    pending.add(id);
    const was = saved.has(id);
    // Show the change at once, then confirm with the database.
    was ? saved.delete(id) : saved.add(id);
    document.querySelectorAll(`[data-fav="${CSS.escape(id)}"]`).forEach(paint);
    btn.disabled = true;
    try {
        const q = was
            ? supabase.from('favorites').delete().eq('user_id', userId).eq('listing_id', id)
            : supabase.from('favorites').upsert({ user_id: userId, listing_id: id }, { onConflict: 'user_id,listing_id', ignoreDuplicates: true });
        const { error } = await q;
        if (error) throw error;
    } catch (err) {
        console.error('favourite failed', err);
        was ? saved.add(id) : saved.delete(id);
        document.querySelectorAll(`[data-fav="${CSS.escape(id)}"]`).forEach(paint);
        alert('Sorry, that could not be saved. Please try again.');
    } finally {
        pending.delete(id);
        btn.disabled = false;
    }
}

export function initFavorites() {
    if (ready) return ready;
    ready = load().catch(() => {});
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-fav]');
        if (!btn || !btn.dataset.fav) return;
        e.preventDefault();
        e.stopPropagation();
        toggle(btn.dataset.fav, btn);
    }, true);
    new MutationObserver((muts) => {
        for (const m of muts) for (const n of m.addedNodes) {
            if (n.nodeType !== 1) continue;
            if (n.matches?.('[data-fav]')) paint(n);
            n.querySelectorAll?.('[data-fav]').forEach(paint);
        }
    }).observe(document.body, { childList: true, subtree: true });
    window.zbFavRefresh = () => paintAll();
    // Reload only when the signed-in user changes, not on token refresh,
    // so a save in progress is never overwritten.
    supabase.auth.onAuthStateChange((_event, session) => {
        const id = session?.user?.id || null;
        if (id !== userId && pending.size === 0) ready = load().catch(() => {});
    });
    return ready;
}
