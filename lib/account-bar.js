// Account bar shared by the signed-in pages (profile, liked, settings, business dashboard, tokens).
import { supabase } from './supabase.js';
import './consent.js';
import './ga.js';

const bar = document.getElementById('userMenu');
if (bar) {
    const active = bar.dataset.active;
    bar.querySelectorAll('[data-acct]').forEach((a) => {
        if (a.dataset.acct === active) a.setAttribute('aria-current', 'page');
    });
    bar.querySelectorAll('.zb-acct-logout').forEach((b) => b.addEventListener('click', async () => {
        b.disabled = true;
        try { await supabase.auth.signOut({ scope: 'local' }); } finally { window.location.href = '/'; }
    }));
    // Keep the initial in step with the name the page fills in.
    const name = bar.querySelector('.zb-acct-id b');
    const initial = bar.querySelector('.zb-acct-av span');
    if (name && initial) {
        new MutationObserver(() => {
            const t = (name.textContent || '').trim();
            if (t && initial.textContent === 'U') initial.textContent = t.charAt(0).toUpperCase();
        }).observe(name, { childList: true, characterData: true, subtree: true });
    }
    // Business users get the Dashboard and Tokens tabs.
    (async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;
            const { data } = await supabase.from('profiles').select('user_type, profile_picture, full_name').eq('id', user.id).maybeSingle();
            if (name && (name.textContent || '').trim() === 'My account') {
                const first = (data?.full_name || user.email?.split('@')[0] || '').trim().split(/\s+/)[0];
                if (first) name.textContent = first;
            }
            if (data?.profile_picture) {
                const av = bar.querySelector('.zb-acct-av');
                const img = new Image();
                img.onload = () => { av.style.backgroundImage = `url("${img.src}")`; av.classList.add('has-photo'); };
                img.src = data.profile_picture;
            }
            if (data?.user_type === 'business') {
                bar.querySelectorAll('#businessDashboardLink, .zb-acct-biz').forEach((el) => el.classList.remove('hidden'));
                const { data: bp } = await supabase.from('business_profiles').select('token_balance').eq('user_id', user.id).maybeSingle();
                const tb = document.getElementById('tokenBalance');
                if (tb && bp) tb.textContent = bp.token_balance ?? 0;
                document.getElementById('tokenDisplay')?.classList.remove('hidden');
            }
        } catch { /* the page still works without the extra tabs */ }
    })();
}
