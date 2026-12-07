import { createClient } from '@supabase/supabase-js';
import { supabase, getCurrentUser } from '../lib/supabase.js';
import { requireAuth } from '../lib/auth-guard.js';
import { mountCaptcha } from '../lib/captcha.js';
import { uniqueSlug } from '../lib/slug.js';

// ---------------------------------------------------------------- helpers
// Everything shown here comes from users and businesses, so escape it.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (id) => document.getElementById(id);
const setText = (id, v) => { const el = $(id); if (el) el.textContent = v; };
const fmt = (n) => Number(n || 0).toLocaleString('en-GB');
const TZ = 'Africa/Dar_es_Salaam';
const dayLabel = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: TZ });
const dateTime = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ });
const ago = (d) => {
    const s = (Date.now() - new Date(d).getTime()) / 1000;
    if (s < 3600) return Math.max(1, Math.round(s / 60)) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    if (s < 86400 * 14) return Math.round(s / 86400) + ' d ago';
    return dayLabel(d);
};
const LIVE = ['active', 'boosted', 'featured'];
const STATUS_LABEL = { active: 'Live', boosted: 'Boosted', featured: 'Featured', inactive: 'Hidden', pending: 'Pending' };
const STATUS_CHIP = { active: 'chip-green', boosted: 'chip-yellow', featured: 'chip-yellow', inactive: 'chip-red', pending: 'chip' };
const statusChip = (s) => `<span class="chip ${STATUS_CHIP[s] || ''}">${esc(STATUS_LABEL[s] || s)}</span>`;
const firstImage = (l) => (Array.isArray(l.images) && l.images[0]) || '';
const listingUrl = (l) => '/business/' + encodeURIComponent(l.slug || l.id);
const hasContact = (l) => Boolean((l.phone && l.phone.trim()) || (l.whatsapp && l.whatsapp.trim()));
const CATS = ['business', 'activities', 'jobs', 'automotive', 'accommodation', 'events', 'useful-info'];
const catLabel = (c) => ({ 'useful-info': 'Useful info' }[c] || (c ? c.charAt(0).toUpperCase() + c.slice(1) : 'None'));
const C = { ink: '#15191C', blue: '#0A66B2', green: '#12803E', yellow: '#FCD116', line: '#E6E0D3', muted: '#5B6368' };

let allUsers = [];
let myId = null;
const selectedUsers = new Set();
let allListings = [];
let allBusinesses = [];
let charts = {};
let modFilter = 'new';

if (window.Chart) {
    Chart.defaults.font.family = "'Figtree', system-ui, sans-serif";
    Chart.defaults.font.size = 13;
    Chart.defaults.color = C.muted;
    Chart.defaults.borderColor = C.line;
}

// ------------------------------------------------------------------- boot
async function checkAdminAccess() {
    const result = await requireAuth('admin');
    if (!result) return;
    setText('adminName', result.profile.full_name || 'Admin');
    myId = result.user.id;
    initDashboard();
}

async function initDashboard() {
    updateCurrentTime();
    setInterval(updateCurrentTime, 30000);

    await Promise.all([loadUsers(), loadAllListings(), loadBusinesses()]);
    loadOverviewStats();
    loadTraffic();
    loadEnhancedAnalytics();
    loadTopPerformingListings();
    loadCategoryChart();
    loadRecentActivity();
    loadHealth();
    loadModeration();
    loadReports();
    loadTokenLog();
    loadBlogPosts();
    loadZanziStory();

    setInterval(loadActiveUsers, 30000);
    const fromHash = location.hash.replace('#', '');
    if (fromHash && $(fromHash + '-tab')) switchTab(fromHash);
}

function updateCurrentTime() {
    setText('currentTime', new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: TZ }));
}

// --------------------------------------------------------------- overview
function loadOverviewStats() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const week = new Date(Date.now() - 7 * 86400000);
    setText('totalUsers', fmt(allUsers.length));
    setText('todayUsers', fmt(allUsers.filter(u => new Date(u.created_at) >= today).length));
    setText('weekUsers', fmt(allUsers.filter(u => new Date(u.created_at) >= week).length));
    setText('totalBusinesses', fmt(allBusinesses.length));
    setText('verifiedBusinesses', fmt(allBusinesses.filter(b => b.verified).length));
    setText('totalListings', fmt(allListings.length));
    setText('liveListings', fmt(allListings.filter(l => LIVE.includes(l.status)).length));
    setText('todayListings', fmt(allListings.filter(l => new Date(l.created_at) >= today).length));
    setText('totalLeads', fmt(allListings.reduce((s, l) => s + (l.contact_count || 0), 0)));
    setText('totalListingViews', fmt(allListings.reduce((s, l) => s + (l.view_count || 0), 0)));
}

async function loadActiveUsers() {
    const { data } = await supabase.rpc('admin_traffic_summary', { p_days: 1 });
    if (data) setText('activeUsers', fmt(data.online_now));
}

// Visitors: one call feeds the overview KPIs, both charts and the visitors tab.
window.loadTrafficChart = async function () { await loadTraffic(); };
async function loadTraffic() {
    const days = parseInt($('trafficPeriod')?.value || '30', 10);
    const { data, error } = await supabase.rpc('admin_traffic_summary', { p_days: Math.max(days, 30) });
    if (error || !data) {
        const note = $('trackingNote');
        note.textContent = 'Visitor numbers are not available yet. The database update for this dashboard still needs to be run.';
        note.hidden = false;
        ['activeUsers', 'todayVisitorsKpi', 'todayTraffic', 'uniqueVisitors', 'periodVisitors', 'pagesPerVisit'].forEach(id => setText(id, '–'));
        drawGrowthFallback();
        return;
    }
    setText('activeUsers', fmt(data.online_now));
    setText('todayVisitorsKpi', fmt(data.today_visitors));
    setText('todayViewsKpi', fmt(data.today_views));
    setText('todayTraffic', fmt(data.today_views));
    setText('uniqueVisitors', fmt(data.today_visitors));

    const daily = data.daily || [];
    const period = daily.slice(-days);
    const pViews = period.reduce((s, d) => s + d.views, 0);
    const pVisitors = period.reduce((s, d) => s + d.visitors, 0);
    setText('periodViews', fmt(pViews));
    setText('periodVisitors', fmt(pVisitors));
    setText('pagesPerVisit', pVisitors ? (pViews / pVisitors).toFixed(1) : '–');

    const note = $('trackingNote');
    if (!data.first_recorded) {
        note.textContent = 'Visitor counting is switched on. Numbers appear here as soon as people visit zanzibiz.com.';
        note.hidden = false;
    } else if ((Date.now() - new Date(data.first_recorded)) < 30 * 86400000) {
        note.textContent = 'Visitor counting started on ' + dayLabel(data.first_recorded) + ', so there is no history before that day.';
        note.hidden = false;
    } else note.hidden = true;

    drawLine('traffic', 'trafficChart', period.map(d => dayLabel(d.day)), [
        { label: 'Visitors', data: period.map(d => d.visitors), color: C.blue, fill: true },
        { label: 'Pages viewed', data: period.map(d => d.views), color: C.ink },
    ]);
    const last30 = daily.slice(-30);
    drawLine('growth', 'growthChart', last30.map(d => dayLabel(d.day)), [
        { label: 'Sign-ups', data: last30.map(d => d.signups), color: C.blue, fill: true },
        { label: 'New listings', data: last30.map(d => d.listings), color: C.green },
    ], 1);

    renderBars('topPages', (data.top_pages || []).map(p => ({ label: p.page, value: p.views, href: p.page })), 'No visits recorded yet');
    renderBars('topSources', (data.top_sources || []).map(s => ({ label: s.source, value: s.visits })), 'No visits recorded yet');
}

// Before the database update: draw sign-ups and listings from the loaded rows.
function drawGrowthFallback() {
    const labels = [], su = [], nl = [];
    for (let i = 29; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000);
        const key = d.toISOString().slice(0, 10);
        labels.push(dayLabel(d));
        su.push(allUsers.filter(u => (u.created_at || '').slice(0, 10) === key).length);
        nl.push(allListings.filter(l => (l.created_at || '').slice(0, 10) === key).length);
    }
    drawLine('growth', 'growthChart', labels, [
        { label: 'Sign-ups', data: su, color: C.blue, fill: true },
        { label: 'New listings', data: nl, color: C.green },
    ], 1);
}

function drawLine(key, canvasId, labels, series, step) {
    const ctx = $(canvasId);
    if (!ctx || !window.Chart) return;
    charts[key]?.destroy();
    charts[key] = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: series.map(s => ({
                label: s.label, data: s.data, borderColor: s.color, borderWidth: 2,
                backgroundColor: s.fill ? s.color + '1A' : 'transparent', fill: Boolean(s.fill),
                tension: 0.3, pointRadius: 0, pointHoverRadius: 4,
            })),
        },
        options: {
            responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
            plugins: { legend: { position: 'top', align: 'end', labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true } } },
            scales: {
                x: { grid: { display: false }, ticks: { maxTicksLimit: 8 } },
                y: { beginAtZero: true, ticks: step ? { stepSize: step, precision: 0 } : { precision: 0 } },
            },
        },
    });
}

function renderBars(id, rows, emptyText) {
    const el = $(id);
    if (!rows.length) { el.innerHTML = `<li class="empty">${esc(emptyText)}</li>`; return; }
    const max = Math.max(...rows.map(r => r.value));
    el.innerHTML = rows.map(r => `
        <li>
            <span class="t-main" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${r.href ? `<a href="${esc(r.href)}" target="_blank" rel="noopener" style="color:inherit">${esc(r.label)}</a>` : esc(r.label)}</span>
            <span class="num">${fmt(r.value)}</span>
            <span class="bar"><i style="width:${Math.max(2, Math.round(r.value / max * 100))}%"></i></span>
        </li>`).join('');
}

function loadCategoryChart() {
    const counts = {};
    allListings.forEach(l => { counts[l.category || 'none'] = (counts[l.category || 'none'] || 0) + 1; });
    const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const ctx = $('categoryChart');
    if (!ctx || !window.Chart) return;
    charts.category?.destroy();
    charts.category = new Chart(ctx, {
        type: 'bar',
        data: { labels: rows.map(r => catLabel(r[0])), datasets: [{ data: rows.map(r => r[1]), backgroundColor: C.blue, borderRadius: 4, maxBarThickness: 22 }] },
        options: {
            indexAxis: 'y', responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } },
        },
    });
}

function loadRecentActivity() {
    const items = [
        ...allUsers.slice(0, 15).map(u => ({ at: u.created_at, html: `<span class="chip chip-blue">Sign-up</span> <span><b>${esc(u.full_name || u.email)}</b> <span class="t-sub">${esc(u.user_type)}</span></span>` })),
        ...allListings.slice(0, 15).map(l => ({ at: l.created_at, html: `<span class="chip chip-green">Listing</span> <a href="${listingUrl(l)}" target="_blank" rel="noopener" class="t-main" style="color:inherit">${esc(l.title)}</a>` })),
    ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 12);
    $('recentActivity').innerHTML = items.length
        ? items.map(i => `<li>${i.html}<span class="when">${ago(i.at)}</span></li>`).join('')
        : '<li class="empty">No recent activity</li>';
}

function loadHealth() {
    const live = allListings.filter(l => LIVE.includes(l.status));
    const noPhoto = live.filter(l => !firstImage(l)).length;
    const noContact = live.filter(l => !hasContact(l)).length;
    const noDesc = live.filter(l => !l.description || l.description.trim().length < 40).length;
    const hidden = allListings.filter(l => !LIVE.includes(l.status)).length;
    const bizWithListings = new Set(allListings.map(l => l.business_id).filter(Boolean));
    const emptyBiz = allBusinesses.filter(b => !bizWithListings.has(b.id)).length;
    const banned = allUsers.filter(u => u.is_banned).length;
    const rows = [
        ['Live listings without a photo', noPhoto, 'nophoto'],
        ['Live listings without phone or WhatsApp', noContact, 'nocontact'],
        ['Live listings with a very short description', noDesc, null],
        ['Hidden or pending listings', hidden, 'hidden'],
        ['Business accounts with no listing yet', emptyBiz, null],
        ['Banned users', banned, null],
    ];
    $('healthList').innerHTML = rows.map(([label, n, mod]) => `
        <li><span>${esc(label)}</span><span style="display:flex;align-items:center;gap:10px"><b>${fmt(n)}</b>${mod && n ? `<button type="button" class="btn btn-line btn-sm" data-goto="moderation" data-mod-pick="${mod}">View</button>` : ''}</span></li>`).join('');
}

// ------------------------------------------------------------------ users
async function loadUsers() {
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(5000);
    if (error) console.error(error);
    allUsers = data || [];
    renderUsers();
}

function renderUsers() {
    const q = ($('userSearch')?.value || '').trim().toLowerCase();
    const type = $('userTypeFilter')?.value || '';
    const rows = allUsers.filter(u => {
        if (type === 'banned' ? !u.is_banned : (type && u.user_type !== type)) return false;
        if (!q) return true;
        return [u.full_name, u.email, u.id, u.phone].some(v => (v || '').toLowerCase().includes(q));
    });
    setText('usersCount', `${fmt(rows.length)} of ${fmt(allUsers.length)} accounts`);
    const tbody = $('usersTableBody');
    const shown = rows.slice(0, 300);
    visibleDeletable = shown.filter(canDelete).map(u => u.id);
    updateSelectionBar();
    if (!rows.length) { tbody.innerHTML = '<tr><td colspan="6" class="empty">No users match</td></tr>'; return; }
    tbody.innerHTML = shown.map(u => `
        <tr${selectedUsers.has(u.id) ? ' class="is-selected"' : ''}>
            <td class="sel">${canDelete(u)
                ? `<input type="checkbox" data-select-user="${esc(u.id)}" aria-label="Select ${esc(u.email)}" ${selectedUsers.has(u.id) ? 'checked' : ''}>`
                : ''}</td>
            <td><div class="t-main">${esc(u.full_name || '(no name)')}</div><div class="t-sub">${esc(u.email)}</div></td>
            <td>
                <select class="field" style="padding:5px 8px" aria-label="Account type for ${esc(u.email)}" data-user-type="${esc(u.id)}" data-old="${esc(u.user_type)}">
                    <option value="user" ${u.user_type === 'user' ? 'selected' : ''}>User</option>
                    <option value="business" ${u.user_type === 'business' ? 'selected' : ''}>Business</option>
                    <option value="admin" ${u.user_type === 'admin' ? 'selected' : ''}>Admin</option>
                </select>
            </td>
            <td class="hide-sm t-sub">${dayLabel(u.created_at)} ${new Date(u.created_at).getFullYear()}</td>
            <td>${u.is_banned ? '<span class="chip chip-red">Banned</span>' : '<span class="chip chip-green">Active</span>'}</td>
            <td><div class="row-actions">
                <button type="button" class="btn btn-line btn-sm" onclick="viewUserProfile('${esc(u.id)}')">Profile</button>
                ${u.is_banned
                    ? `<button type="button" class="btn btn-ok btn-sm" onclick="unbanUser('${esc(u.id)}')">Unban</button>`
                    : `<button type="button" class="btn btn-danger btn-sm" onclick="banUser('${esc(u.id)}')">Ban</button>`}
                ${canDelete(u) ? `<button type="button" class="btn btn-danger btn-sm" data-delete-user="${esc(u.id)}">Delete</button>` : ''}
            </div></td>
        </tr>`).join('') + (rows.length > 300 ? `<tr><td colspan="6" class="empty">Showing the first 300. Search to narrow it down.</td></tr>` : '');
}
window.searchUsers = renderUsers;

// ------------------------------------------------------------ delete users
// Admin accounts and your own account cannot be deleted (the database
// refuses them too, see migration 056).
let visibleDeletable = [];
const canDelete = (u) => u.user_type !== 'admin' && u.id !== myId;

function updateSelectionBar() {
    // Drop selections for accounts that no longer exist.
    const ids = new Set(allUsers.map(u => u.id));
    [...selectedUsers].forEach(id => { if (!ids.has(id)) selectedUsers.delete(id); });
    const n = selectedUsers.size;
    const bar = $('userBulkBar');
    if (bar) bar.hidden = n === 0;
    setText('userBulkCount', `${fmt(n)} selected`);
    const all = $('userSelectAll');
    if (all) {
        const picked = visibleDeletable.filter(id => selectedUsers.has(id)).length;
        all.checked = picked > 0 && picked === visibleDeletable.length;
        all.indeterminate = picked > 0 && picked < visibleDeletable.length;
        all.disabled = visibleDeletable.length === 0;
    }
}

document.addEventListener('change', (e) => {
    const box = e.target.closest('[data-select-user]');
    if (box) {
        box.checked ? selectedUsers.add(box.dataset.selectUser) : selectedUsers.delete(box.dataset.selectUser);
        box.closest('tr')?.classList.toggle('is-selected', box.checked);
        updateSelectionBar();
    }
    if (e.target.id === 'userSelectAll') {
        visibleDeletable.forEach(id => e.target.checked ? selectedUsers.add(id) : selectedUsers.delete(id));
        renderUsers();
    }
});
document.addEventListener('click', (e) => {
    const one = e.target.closest('[data-delete-user]');
    if (one) openDeleteUsers([one.dataset.deleteUser]);
    if (e.target.closest('#userBulkDelete')) openDeleteUsers([...selectedUsers]);
    if (e.target.closest('#userBulkClear')) { selectedUsers.clear(); renderUsers(); }
});

let pendingDelete = [];
function openDeleteUsers(ids) {
    const users = ids.map(id => allUsers.find(u => u.id === id)).filter(u => u && canDelete(u));
    if (!users.length) return;
    pendingDelete = users.map(u => u.id);
    const n = users.length;
    const dlg = $('deleteUsersDialog');
    setText('deleteUsersTitle', n === 1 ? 'Delete this account?' : `Delete ${fmt(n)} accounts?`);
    $('deleteUsersList').innerHTML = users.slice(0, 8).map(u =>
        `<li><b>${esc(u.full_name || '(no name)')}</b> <span class="t-sub">${esc(u.email)} · ${esc(u.user_type)}</span></li>`).join('') +
        (n > 8 ? `<li class="t-sub">and ${fmt(n - 8)} more</li>` : '');
    const biz = users.filter(u => u.user_type === 'business').length;
    $('deleteUsersBizNote').hidden = biz === 0;
    setText('deleteUsersBizNote', n === 1
        ? 'This is a business account. Its business profile and listings will be removed from the site too.'
        : `${fmt(biz)} of these ${biz === 1 ? 'is a business account' : 'are business accounts'}. Their business profiles and listings will be removed from the site too.`);
    $('deleteUsersConfirm').value = '';
    $('deleteUsersGo').disabled = true;
    setText('deleteUsersGo', n === 1 ? 'Delete account' : `Delete ${fmt(n)} accounts`);
    $('deleteUsersError').hidden = true;
    dlg.showModal();
    $('deleteUsersConfirm').focus();
}
window.openDeleteUsers = openDeleteUsers;

$('deleteUsersConfirm')?.addEventListener('input', (e) => {
    $('deleteUsersGo').disabled = e.target.value.trim().toUpperCase() !== 'DELETE';
});
$('deleteUsersCancel')?.addEventListener('click', () => $('deleteUsersDialog').close());
$('deleteUsersForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if ($('deleteUsersConfirm').value.trim().toUpperCase() !== 'DELETE' || !pendingDelete.length) return;
    const go = $('deleteUsersGo');
    go.disabled = true;
    go.textContent = 'Deleting…';
    const { data, error } = await supabase.rpc('admin_delete_users', { target_ids: pendingDelete });
    if (error) {
        const err = $('deleteUsersError');
        err.textContent = 'Nothing was deleted: ' + error.message;
        err.hidden = false;
        go.textContent = 'Try again';
        go.disabled = false;
        return;
    }
    pendingDelete.forEach(id => selectedUsers.delete(id));
    pendingDelete = [];
    $('deleteUsersDialog').close();
    const failed = (data && data.failed) || [];
    const done = (data && data.deleted) || 0;
    toast(failed.length
        ? `Deleted ${fmt(done)}. ${fmt(failed.length)} not deleted: ${failed.slice(0, 3).map(f => `${f.email || f.id} (${f.reason})`).join('; ')}`
        : `Deleted ${fmt(done)} ${done === 1 ? 'account' : 'accounts'}.`, failed.length ? 'warn' : 'ok');
    await Promise.all([loadUsers(), loadBusinesses(), loadAllListings()]);
    loadOverviewStats(); loadHealth();
});

function toast(msg, kind = 'ok') {
    let el = $('admToast');
    if (!el) { el = document.createElement('div'); el.id = 'admToast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.className = 'adm-toast ' + kind;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => { el.hidden = true; }, kind === 'ok' ? 4000 : 10000);
}

// ------------------------------------------------------------- businesses
async function loadBusinesses() {
    const { data } = await supabase.from('business_profiles').select('id, user_id, business_name, token_balance, verified, created_at').order('business_name');
    allBusinesses = data || [];
    const select = $('businessSelect');
    select.innerHTML = '<option value="">Choose a business…</option>' +
        allBusinesses.map(b => `<option value="${esc(b.id)}">${esc(b.business_name || '(no name)')} · ${fmt(b.token_balance)} tokens</option>`).join('');
}

// --------------------------------------------------------------- listings
async function loadAllListings() {
    const { data, error } = await supabase
        .from('listings')
        .select('id, slug, title, category, status, images, phone, whatsapp, description, view_count, contact_count, created_at, updated_at, business_id, listed_by_name, business_profiles(business_name)')
        .order('created_at', { ascending: false })
        .limit(5000);
    if (error) console.error(error);
    allListings = data || [];
    const sel = $('categoryFilter');
    if (sel && sel.options.length === 1) {
        const present = [...new Set([...CATS, ...allListings.map(l => l.category).filter(Boolean)])];
        present.forEach(c => sel.insertAdjacentHTML('beforeend', `<option value="${esc(c)}">${esc(catLabel(c))}</option>`));
    }
    renderListings();
}
window.loadListings = async function () { await loadAllListings(); refreshDerived(); };

function listingCell(l) {
    const img = firstImage(l);
    return `<div style="display:flex;gap:10px;align-items:center;min-width:220px">
        ${img ? `<img src="${esc(img)}" alt="" class="thumb" loading="lazy">` : '<span class="thumb" aria-hidden="true"></span>'}
        <div style="min-width:0"><a href="${listingUrl(l)}" target="_blank" rel="noopener" class="t-main" style="color:inherit">${esc(l.title)}</a>
        <div class="t-sub">${esc(l.business_profiles?.business_name || l.listed_by_name || 'No business linked')}</div></div></div>`;
}

function listingActions(l) {
    const live = LIVE.includes(l.status);
    return `<div class="row-actions">
        <button type="button" class="btn btn-line btn-sm" onclick="editListing('${esc(l.id)}')">Edit</button>
        ${live
            ? `<button type="button" class="btn btn-line btn-sm" onclick="setListingStatus('${esc(l.id)}','inactive')">Hide</button>`
            : `<button type="button" class="btn btn-ok btn-sm" onclick="setListingStatus('${esc(l.id)}','active')">Make live</button>`}
        <button type="button" class="btn btn-danger btn-sm" onclick="deleteListing('${esc(l.id)}')">Delete</button>
    </div>`;
}

function renderListings() {
    const q = ($('listingSearch')?.value || '').trim().toLowerCase();
    const cat = $('categoryFilter')?.value || '';
    const st = $('statusFilter')?.value || '';
    const rows = allListings.filter(l => (!cat || l.category === cat) && (!st || l.status === st) &&
        (!q || [l.title, l.listed_by_name, l.business_profiles?.business_name, l.slug].some(v => (v || '').toLowerCase().includes(q))));
    setText('listingsCount', `${fmt(rows.length)} of ${fmt(allListings.length)} listings`);
    const tbody = $('listingsGrid');
    if (!rows.length) { tbody.innerHTML = '<tr><td colspan="6" class="empty">No listings match</td></tr>'; return; }
    tbody.innerHTML = rows.map(l => `
        <tr>
            <td>${listingCell(l)}</td>
            <td class="hide-sm">${esc(catLabel(l.category))}</td>
            <td>${statusChip(l.status)}</td>
            <td class="num hide-sm">${fmt(l.view_count)}</td>
            <td class="num hide-sm">${fmt(l.contact_count)}</td>
            <td>${listingActions(l)}</td>
        </tr>`).join('');
}

window.setListingStatus = async function (id, status) {
    const l = allListings.find(x => x.id === id);
    if (status === 'inactive' && !confirm(`Hide "${l?.title || 'this listing'}"? It disappears from the site until you make it live again.`)) return;
    const { error } = await supabase.from('listings').update({ status }).eq('id', id);
    if (error) { alert('Could not change the listing: ' + error.message); return; }
    if (l) l.status = status;
    refreshDerived();
};

function refreshDerived() {
    renderListings();
    loadOverviewStats();
    loadHealth();
    loadModeration();
    loadCategoryChart();
    loadTopPerformingListings();
}

// -------------------------------------------------------------- moderation
function modRows(kind) {
    const weekAgo = Date.now() - 7 * 86400000;
    const live = allListings.filter(l => LIVE.includes(l.status));
    if (kind === 'new') return allListings.filter(l => new Date(l.created_at) >= weekAgo);
    if (kind === 'nophoto') return live.filter(l => !firstImage(l));
    if (kind === 'nocontact') return live.filter(l => !hasContact(l));
    return allListings.filter(l => !LIVE.includes(l.status));
}

// Open "Report this listing" submissions (table from migration 049).
let openReports = [];
const REPORT_REASONS = { wrong_details: 'Wrong details', closed: 'Closed', not_my_business: 'Owner did not list it', copyright: 'Uses their photos or content', scam: 'Looks fake or a scam', not_allowed: 'Breaks listing rules', other: 'Other' };
async function loadReports() {
    const { data, error } = await supabase.from('listing_reports')
        .select('id, listing_id, reason, details, reporter_email, created_at')
        .eq('status', 'open').order('created_at', { ascending: false }).limit(200);
    openReports = error ? [] : (data || []);
    if (openReports.length && modFilter === 'new') modFilter = 'reports';
    loadModeration();
}
window.resolveReport = async function (id) {
    const { error } = await supabase.from('listing_reports').update({ status: 'resolved', resolved_at: new Date().toISOString() }).eq('id', id);
    if (error) { alert('Could not mark it done: ' + error.message); return; }
    openReports = openReports.filter(r => r.id !== id);
    loadModeration();
};

function loadModeration() {
    const counts = { new: modRows('new').length, nophoto: modRows('nophoto').length, nocontact: modRows('nocontact').length, hidden: modRows('hidden').length };
    setText('modReports', `(${openReports.length})`);
    setText('modNew', `(${counts.new})`); setText('modNoPhoto', `(${counts.nophoto})`);
    setText('modNoContact', `(${counts.nocontact})`); setText('modHidden', `(${counts.hidden})`);
    const badge = $('modBadge');
    const attention = openReports.length || counts.new;
    badge.textContent = attention; badge.hidden = !attention;
    document.querySelectorAll('[data-mod]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mod === modFilter)));
    const tbody = $('moderationQueue');
    if (modFilter === 'reports') {
        if (!openReports.length) { tbody.innerHTML = '<tr><td colspan="4" class="empty">No open reports.</td></tr>'; return; }
        tbody.innerHTML = openReports.map(r => {
            const l = allListings.find(x => x.id === r.listing_id);
            return `
        <tr>
            <td>${l ? listingCell(l) : '<span class="t-sub">Listing deleted</span>'}
                <div style="margin-top:6px"><b>${esc(REPORT_REASONS[r.reason] || r.reason)}</b>${r.details ? `: ${esc(r.details)}` : ''}</div>
                ${r.reporter_email ? `<div class="t-sub">From <a href="mailto:${esc(r.reporter_email)}">${esc(r.reporter_email)}</a></div>` : ''}</td>
            <td class="hide-sm t-sub">${ago(r.created_at)}</td>
            <td>${l ? statusChip(l.status) : ''}</td>
            <td>${l ? listingActions(l) : ''}<button type="button" class="btn btn-line btn-sm" style="margin-top:6px" onclick="resolveReport('${esc(r.id)}')">Mark done</button></td>
        </tr>`; }).join('');
        return;
    }
    const rows = modRows(modFilter);
    if (!rows.length) { tbody.innerHTML = '<tr><td colspan="4" class="empty">Nothing here. All good.</td></tr>'; return; }
    tbody.innerHTML = rows.map(l => `
        <tr>
            <td>${listingCell(l)}${!hasContact(l) ? '<div class="t-sub" style="color:#B42318;margin-top:4px">No phone or WhatsApp</div>' : ''}</td>
            <td class="hide-sm t-sub">${ago(l.created_at)}</td>
            <td>${statusChip(l.status)}</td>
            <td>${listingActions(l)}</td>
        </tr>`).join('');
}

// ------------------------------------------------------------- zanzistory
// Comic section stats: page_views on /zanzistory* plus zanzistory_events
// (time spent, pages reached, clicks), via admin_zanzistory_summary (054).
const ZS_CLICK = {
    read: 'Read an issue', follow: 'Follow on WhatsApp', share: 'Share on WhatsApp', notify: 'Notify me (next issue)',
    sponsor: 'Business in the story', character: 'Character sheet opened', zoom: 'Page zoomed', transcript: 'Text version opened', place: 'Place / business link',
};
const zsPageName = (p) => p === '/zanzistory' ? 'Series page (/zanzistory)' : p.replace('/zanzistory/ep-', 'Issue #') + ` (${p})`;
const duration = (s) => {
    if (s == null || isNaN(s)) return '–';
    s = Math.round(s);
    return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
};
let zsData = null;

async function loadZanziStory() {
    const days = parseInt($('zsPeriod')?.value || '30', 10);
    const { data, error } = await supabase.rpc('admin_zanzistory_summary', { p_days: days });
    const note = $('zsNote');
    if (error || !data) {
        note.textContent = 'ZanziStory stats are not available yet. The database update 054 (ZanziStory stats) still needs to be run in Supabase.';
        note.hidden = false;
        $('zsPages').innerHTML = '<p class="empty">Waiting for the database update.</p>';
        return;
    }
    zsData = data;
    if (!data.first_recorded) {
        note.textContent = 'Reading time, clicks and pages reached are recorded from now on. Visitor numbers below already include earlier visits.';
        note.hidden = false;
    } else if (Date.now() - new Date(data.first_recorded) < days * 86400000) {
        note.textContent = 'Reading time and clicks have been recorded since ' + dayLabel(data.first_recorded) + '.';
        note.hidden = false;
    } else note.hidden = true;

    setText('zsVisitors', fmt(data.visitors));
    setText('zsViews', fmt(data.views));
    setText('zsShare', String(data.share_of_site ?? 0));
    setText('zsToday', fmt(data.today_visitors));
    setText('zsOnline', fmt(data.online_now));

    const pages = data.pages || [];
    const issues = pages.filter(p => p.path.startsWith('/zanzistory/ep-'));
    const withTime = issues.filter(p => p.avg_seconds);
    const visitsTimed = withTime.reduce((s, p) => s + p.visitors, 0);
    setText('zsReadTime', visitsTimed ? duration(withTime.reduce((s, p) => s + p.avg_seconds * p.visitors, 0) / visitsTimed) : '–');
    setText('zsReadMedian', withTime.length ? duration(withTime[0].median_seconds) : '–');

    const daily = data.daily || [];
    drawLine('zs', 'zsChart', daily.map(d => dayLabel(d.day)), [
        { label: 'Readers', data: daily.map(d => d.visitors), color: C.blue, fill: true },
        { label: 'Pages viewed', data: daily.map(d => d.views), color: C.ink },
    ]);

    $('zsPages').innerHTML = pages.length ? `<table class="tbl"><thead><tr><th>Page</th><th class="num">Readers</th><th class="num">Views</th><th class="num">Avg time</th><th class="num">Median time</th><th class="num">Scrolled</th></tr></thead><tbody>
        ${pages.map(p => `<tr><td><a href="${esc(p.path)}" target="_blank" rel="noopener" style="color:inherit">${esc(zsPageName(p.path))}</a></td><td class="num">${fmt(p.visitors)}</td><td class="num">${fmt(p.views)}</td><td class="num">${duration(p.avg_seconds)}</td><td class="num">${duration(p.median_seconds)}</td><td class="num">${p.avg_scroll == null ? '–' : p.avg_scroll + '%'}</td></tr>`).join('')}
    </tbody></table>` : '<p class="empty">No ZanziStory visits in this period yet.</p>';

    // issue picker for the reach chart: every issue that has reach data
    const sel = $('zsIssue');
    const paths = [...new Set((data.reach || []).map(r => r.path))].sort();
    const keep = sel.value;
    sel.innerHTML = paths.length ? paths.map(p => `<option value="${esc(p)}">${esc(p.replace('/zanzistory/ep-', 'Issue #'))}</option>`).join('') : '<option value="">No readers yet</option>';
    if (paths.includes(keep)) sel.value = keep;
    drawReach();

    renderBars('zsClicks', (data.clicks || []).map(c => ({ label: ZS_CLICK[c.event] || c.event, value: c.clicks })), 'No clicks recorded yet');
    renderBars('zsCharacters', (data.characters || []).map(c => ({ label: c.name, value: c.opens })), 'No characters opened yet');
    renderBars('zsSources', (data.sources || []).map(s => ({ label: s.source, value: s.visits })), 'No visits recorded yet');
    renderBars('zsZooms', (data.zoomed_pages || []).map(z => ({ label: z.page.replace('/zanzistory/ep-', 'Issue #').replace(' p', ', page '), value: z.zooms })), 'No zooms recorded yet');
}

// Readers reaching each page: a visit that got to page 10 also counts for pages 1–9.
function drawReach() {
    if (!zsData) return;
    const ctx = $('zsReachChart');
    const path = $('zsIssue').value;
    const rows = (zsData.reach || []).filter(r => r.path === path);
    const total = (zsData.issue_pages || {})[path];
    const last = Math.max(total || 0, ...rows.map(r => r.page));
    const reached = [];
    for (let n = 1; n <= last; n++) reached.push(rows.filter(r => r.page >= n).reduce((s, r) => s + r.visits, 0));
    const started = reached[0] || 0;
    // finish rate across all issues: visits that reached that issue's last recorded page
    const byIssue = {};
    (zsData.reach || []).forEach(r => { (byIssue[r.path] ||= []).push(r); });
    let tot = 0, fin = 0;
    Object.entries(byIssue).forEach(([p, rs]) => { const m = (zsData.issue_pages || {})[p] || Math.max(...rs.map(r => r.page)); rs.forEach(r => { tot += r.visits; if (r.page >= m) fin += r.visits; }); });
    setText('zsFinish', tot ? Math.round(fin / tot * 100) + '%' : '–');
    if (!ctx || !window.Chart) return;
    charts.zsReach?.destroy();
    charts.zsReach = new Chart(ctx, {
        type: 'bar',
        data: { labels: reached.map((_, i) => i === 0 ? 'Cover' : 'p' + (i + 1)),
            datasets: [{ label: 'Visits that reached this page', data: reached, backgroundColor: C.blue, borderRadius: 3 }] },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `${fmt(c.raw)} visits (${started ? Math.round(c.raw / started * 100) : 0}%)` } } },
            scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 } } },
        },
    });
}

// ------------------------------------------------------------------- tabs
const TITLES = { overview: 'Overview', analytics: 'Visitors', zanzistory: 'ZanziStory', users: 'Users', listings: 'Listings', tokens: 'Tokens', moderation: 'Check listings', blog: 'Travel guides' };
function switchTab(tab) {
    if (!$(`${tab}-tab`)) return;
    document.querySelectorAll('.tab-content').forEach(el => el.classList.toggle('active', el.id === `${tab}-tab`));
    document.querySelectorAll('.adm-nav [data-tab]').forEach(el => {
        const on = el.dataset.tab === tab;
        el.classList.toggle('is-active', on);
        if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
    });
    setText('pageTitle', TITLES[tab] || 'Admin');
    history.replaceState(null, '', '#' + tab);
    if (tab === 'analytics') charts.traffic?.resize();
    if (tab === 'zanzistory') { charts.zs?.resize(); charts.zsReach?.resize(); }
    window.scrollTo({ top: 0 });
}
window.switchTab = switchTab;

document.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-tab]');
    if (nav) { switchTab(nav.dataset.tab); return; }
    const go = e.target.closest('[data-goto]');
    if (go) {
        if (go.dataset.modPick) modFilter = go.dataset.modPick;
        loadModeration();
        switchTab(go.dataset.goto);
        return;
    }
    const mod = e.target.closest('[data-mod]');
    if (mod) { modFilter = mod.dataset.mod; loadModeration(); }
});
document.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-user-type]');
    if (sel) changeUserType(sel.dataset.userType, sel.value, sel.dataset.old);
    if (e.target.id === 'trafficPeriod') loadTraffic();
    if (e.target.id === 'zsPeriod') loadZanziStory();
    if (e.target.id === 'zsIssue') drawReach();
    if (e.target.id === 'userTypeFilter') renderUsers();
    if (e.target.id === 'categoryFilter' || e.target.id === 'statusFilter') renderListings();
});
document.addEventListener('input', (e) => {
    if (e.target.id === 'userSearch') renderUsers();
    if (e.target.id === 'listingSearch') renderListings();
});

// ----------------------------------------------------------- global search
const searchBox = $('globalSearch');
const results = $('searchResults');
searchBox?.addEventListener('input', () => {
    const q = searchBox.value.trim().toLowerCase();
    if (q.length < 2) { results.hidden = true; return; }
    const has = (...v) => v.some(x => (x || '').toLowerCase().includes(q));
    const users = allUsers.filter(u => has(u.full_name, u.email, u.phone)).slice(0, 5);
    const biz = allBusinesses.filter(b => has(b.business_name)).slice(0, 5);
    const lst = allListings.filter(l => has(l.title, l.listed_by_name, l.slug)).slice(0, 5);
    const group = (title, items) => items.length ? `<h5>${title}</h5>${items.join('')}` : '';
    const html = group('Users', users.map(u => `<button type="button" data-open-user="${esc(u.id)}">${esc(u.full_name || u.email)}<small>${esc(u.email)} · ${esc(u.user_type)}</small></button>`)) +
        group('Businesses', biz.map(b => `<button type="button" data-open-user="${esc(b.user_id)}">${esc(b.business_name)}<small>${fmt(b.token_balance)} tokens${b.verified ? ' · verified' : ''}</small></button>`)) +
        group('Listings', lst.map(l => `<button type="button" data-open-listing="${esc(l.id)}">${esc(l.title)}<small>${esc(STATUS_LABEL[l.status] || l.status)} · ${esc(catLabel(l.category))}</small></button>`));
    results.innerHTML = html || '<p class="empty">No matches</p>';
    results.hidden = false;
});
results?.addEventListener('click', (e) => {
    const u = e.target.closest('[data-open-user]');
    const l = e.target.closest('[data-open-listing]');
    if (u) viewUserProfile(u.dataset.openUser);
    if (l) editListing(l.dataset.openListing);
    if (u || l) { results.hidden = true; searchBox.value = ''; }
});
document.addEventListener('click', (e) => { if (results && !e.target.closest('.adm-search')) results.hidden = true; });
searchBox?.addEventListener('keydown', (e) => { if (e.key === 'Escape') { results.hidden = true; searchBox.blur(); } });

// --------------------------------------------------------- user actions
async function changeUserType(userId, newType, oldType) {
    if (newType === oldType) return;
    if (!confirm(`Change this account from "${oldType}" to "${newType}"?`)) { renderUsers(); return; }
    const { error } = await supabase.rpc('change_user_type', { target_user_id: userId, new_user_type: newType });
    if (error) { alert('Could not change the account type: ' + error.message); renderUsers(); return; }
    await Promise.all([loadUsers(), loadBusinesses()]);
    loadOverviewStats();
}
window.changeUserType = changeUserType;

window.banUser = async function (userId) {
    const reason = prompt('Why are you banning this user? (kept in the ban record)');
    if (!reason) return;
    const { error } = await supabase.rpc('ban_user', { target_user_id: userId, ban_reason: reason, is_permanent: true });
    if (error) { alert('Could not ban the user: ' + error.message); return; }
    await loadUsers(); loadHealth();
};

window.unbanUser = async function (userId) {
    const { error } = await supabase.rpc('unban_user', { target_user_id: userId });
    if (error) { alert('Could not unban the user: ' + error.message); return; }
    await loadUsers(); loadHealth();
};

window.deleteListing = async function (listingId) {
    const l = allListings.find(x => x.id === listingId);
    if (!confirm(`Delete "${l?.title || 'this listing'}" for good? This cannot be undone. To take it off the site for now, use Hide instead.`)) return;
    const { error } = await supabase.rpc('admin_delete_listing', { target_listing_id: listingId, deletion_reason: 'Deleted by admin' });
    if (error) { alert('Could not delete the listing: ' + error.message); return; }
    allListings = allListings.filter(x => x.id !== listingId);
    refreshDerived();
};

// ------------------------------------------------------------------ tokens
$('grantTokensForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const businessId = $('businessSelect').value;
    const amount = parseInt($('tokenAmount').value, 10);
    const reason = $('tokenReason').value.trim() || 'Admin grant';
    if (!businessId || !amount || amount < 1) { alert('Choose a business and enter how many tokens to give.'); return; }
    const biz = allBusinesses.find(b => b.id === businessId);
    if (!confirm(`Give ${amount} tokens to ${biz?.business_name || 'this business'}?`)) return;
    const { data: newBalance, error } = await supabase.rpc('grant_tokens_to_business', { target_business_id: businessId, token_amount: amount, grant_reason: reason });
    if (error) { alert('Could not give tokens: ' + error.message); return; }
    alert(`Done. ${biz?.business_name || 'The business'} now has ${fmt(newBalance)} tokens.`);
    e.target.reset();
    await loadBusinesses();
    loadTokenLog();
});

async function loadTokenLog() {
    const el = $('tokenTransactions');
    const { data, error } = await supabase.from('token_ledger').select('business_id, delta_tokens, reason, created_at').order('created_at', { ascending: false }).limit(30);
    if (error) { el.innerHTML = `<li class="empty">Could not load the token log</li>`; return; }
    if (!data?.length) { el.innerHTML = '<li class="empty">No token changes yet</li>'; return; }
    const name = (id) => allBusinesses.find(b => b.id === id)?.business_name || 'Unknown business';
    el.innerHTML = data.map(t => `
        <li><span class="chip ${t.delta_tokens >= 0 ? 'chip-green' : 'chip-red'}">${t.delta_tokens >= 0 ? '+' : ''}${fmt(t.delta_tokens)}</span>
        <span><b>${esc(name(t.business_id))}</b> <span class="t-sub">${esc(t.reason || '')}</span></span>
        <span class="when">${ago(t.created_at)}</span></li>`).join('');
}

// ------------------------------------------------------------ create user
window.openCreateUserModal = function () { $('createUserModal').classList.remove('hidden'); $('newUserName').focus(); };
window.closeCreateUserModal = function () {
    $('createUserModal').classList.add('hidden');
    $('createUserForm').reset();
    $('businessFields').classList.add('hidden');
};
window.toggleBusinessFields = function () {
    $('businessFields').classList.toggle('hidden', $('newUserType').value !== 'business');
};

// Creates the account through normal sign-up on a separate client, so the
// admin stays signed in. The person then gets a link to set their own password.
const signupClient = createClient(import.meta.env.VITE_SUPABASE_URL || '', import.meta.env.VITE_SUPABASE_ANON_KEY || '', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'zb-admin-signup' },
});
const newUserCaptcha = mountCaptcha(document.getElementById('newUserCaptcha'));
const randomPassword = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join('') + 'Aa1!';

$('createUserForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Adding…';
    try {
        const email = $('newUserEmail').value.trim();
        const fullName = $('newUserName').value.trim();
        const userType = $('newUserType').value;
        const businessName = $('newBusinessName').value.trim();
        const extraTokens = parseInt($('newUserTokens').value, 10) || 0;

        const captchaToken = await newUserCaptcha.token();
        const { data, error } = await signupClient.auth.signUp({
            email,
            password: randomPassword(),
            options: {
                captchaToken,
                data: { full_name: fullName, user_type: userType === 'business' ? 'business' : 'user', business_name: businessName || fullName },
                emailRedirectTo: location.origin + '/auth/login.html',
            },
        });
        if (error) throw error;
        const newId = data.user?.id;
        if (!newId || (data.user.identities && data.user.identities.length === 0)) throw new Error('An account with this email already exists.');

        // With email confirmation on, the confirmation email already lets them in;
        // the reset email (needs a fresh security-check token) lets them set a password.
        newUserCaptcha.reset();
        const resetToken = await newUserCaptcha.token().catch(() => undefined);
        await signupClient.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/auth/reset-password.html', captchaToken: resetToken });

        if (userType === 'admin') {
            const { error: e2 } = await supabase.rpc('change_user_type', { target_user_id: newId, new_user_type: 'admin' });
            if (e2) throw new Error('Account created, but making it an admin failed: ' + e2.message);
        }
        if (userType === 'business' && extraTokens > 0) {
            const { data: bp } = await supabase.from('business_profiles').select('id').eq('user_id', newId).maybeSingle();
            if (bp) await supabase.rpc('grant_tokens_to_business', { target_business_id: bp.id, token_amount: extraTokens, grant_reason: 'Starting tokens from admin' });
        }

        alert(`Added ${fullName}. They will get an email to confirm the account and one to set a password.`);
        closeCreateUserModal();
        await Promise.all([loadUsers(), loadBusinesses()]);
        loadOverviewStats(); loadRecentActivity();
    } catch (err) {
        alert('Could not add the user: ' + err.message);
    } finally {
        btn.disabled = false; btn.textContent = label; newUserCaptcha.reset();
    }
});

// ------------------------------------------------------- money and leads
async function loadEnhancedAnalytics() {
    const { data: rev, error } = await supabase.rpc('get_revenue_analytics', { p_days: 30 });
    if (error || !rev || rev.paid_tzs === undefined) { setText('totalRevenue', '–'); setText('avgPurchase', 'Available after the database update'); return; }
    setText('totalRevenue', 'TZS ' + fmt(rev.paid_tzs));
    setText('avgPurchase', rev.paid_count
        ? `${fmt(rev.paid_count)} payments · ${fmt(rev.tokens_sold)} tokens sold`
        : 'No paid top-ups. M-Pesa payments are switched off.');
}

function loadTopPerformingListings() {
    const rows = [...allListings].filter(l => (l.view_count || 0) + (l.contact_count || 0) > 0)
        .sort((a, b) => (b.contact_count || 0) - (a.contact_count || 0) || (b.view_count || 0) - (a.view_count || 0)).slice(0, 10);
    const el = $('topListings');
    if (!rows.length) { el.innerHTML = '<p class="empty">No views or leads yet. Business page views are counted since 30 Nov 2026.</p>'; return; }
    el.innerHTML = `<table class="tbl"><thead><tr><th>Listing</th><th class="num">Views</th><th class="num">Leads</th></tr></thead><tbody>
        ${rows.map(l => `<tr><td>${listingCell(l)}</td><td class="num">${fmt(l.view_count)}</td><td class="num">${fmt(l.contact_count)}</td></tr>`).join('')}
    </tbody></table>`;
}

// ----------------------------------------------------------------- export
window.exportData = async function (type) {
    let rows, filename;
    if (type === 'users') {
        rows = allUsers.map(u => ({ id: u.id, name: u.full_name, email: u.email, phone: u.phone, type: u.user_type, banned: u.is_banned, joined: u.created_at }));
        filename = 'zanzibiz-users.csv';
    } else if (type === 'businesses') {
        rows = allBusinesses.map(b => ({ id: b.id, name: b.business_name, tokens: b.token_balance, verified: b.verified, created: b.created_at }));
        filename = 'zanzibiz-businesses.csv';
    } else {
        rows = allListings.map(l => ({ id: l.id, title: l.title, business: l.business_profiles?.business_name || l.listed_by_name, category: l.category, status: l.status, phone: l.phone, whatsapp: l.whatsapp, views: l.view_count, leads: l.contact_count, url: 'https://zanzibiz.com' + listingUrl(l), created: l.created_at }));
        filename = 'zanzibiz-listings.csv';
    }
    if (!rows.length) { alert('Nothing to export'); return; }
    downloadCSV(convertToCSV(rows), filename);
};

function convertToCSV(data) {
    const headers = Object.keys(data[0]);
    const cell = (v) => {
        let s = v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v));
        if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheet formulas
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return [headers.join(','), ...data.map(r => headers.map(h => cell(r[h])).join(','))].join('\n');
}

function downloadCSV(csv, filename) {
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: filename, hidden: true });
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
}

// Blog Management Functions
let currentEditingPostId = null;
let uploadedFeaturedImage = null;
let uploadedAdditionalImages = [];

async function uploadImageToStorage(file, path) {
    try {
        const fileExt = file.name.split('.').pop();
        const fileName = `${path}-${Date.now()}.${fileExt}`;
        const filePath = `${fileName}`;

        const { data, error } = await supabase.storage
            .from('blog-images')
            .upload(filePath, file, {
                cacheControl: '3600',
                upsert: false
            });

        if (error) throw error;

        const { data: { publicUrl } } = supabase.storage
            .from('blog-images')
            .getPublicUrl(filePath);

        return publicUrl;
    } catch (error) {
        console.error('Error uploading image:', error);
        throw error;
    }
}

async function loadBlogPosts() {
    const statusFilter = document.getElementById('blogStatusFilter').value;

    try {
        let query = supabase
            .from('blog_posts')
            .select('*')
            .order('created_at', { ascending: false });

        if (statusFilter !== 'all') {
            query = query.eq('status', statusFilter);
        }

        const { data: posts, error } = await query;

        if (error) throw error;

        _blogCache = posts || [];
        displayBlogPosts(_blogCache);
    } catch (error) {
        console.error('Error loading blog posts:', error);
        alert('Error loading guides: ' + error.message);
    }
}

function displayBlogPosts(posts) {
    const container = document.getElementById('blogPostsList');
    const q = (document.getElementById('blogSearchInput')?.value || '').trim().toLowerCase();
    const rows = q ? posts.filter(p => [p.title, p.excerpt, p.category].some(v => (v || '').toLowerCase().includes(q))) : posts;
    if (rows.length === 0) {
        container.innerHTML = '<p class="empty">No guides found</p>';
        return;
    }
    container.innerHTML = rows.map(post => `
        <article style="display:flex;gap:14px;align-items:flex-start;justify-content:space-between;border:1px solid var(--line);border-radius:10px;padding:14px 16px">
            <div style="min-width:0">
                <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:4px">
                    <h4 style="margin:0;font-size:17px">${esc(post.title)}</h4>
                    <span class="chip ${post.status === 'published' ? 'chip-green' : 'chip-yellow'}">${post.status === 'published' ? 'Published' : 'Draft'}</span>
                    ${post.category ? `<span class="chip">${esc(post.category)}</span>` : ''}
                </div>
                <p class="t-sub" style="margin:0 0 6px">${esc(post.excerpt || 'No summary')}</p>
                <p class="t-sub" style="margin:0">${fmt(post.view_count)} views${post.tags && post.tags.length ? ' · ' + esc(post.tags.slice(0, 3).join(', ')) : ''}</p>
            </div>
            <div class="row-actions" style="flex-shrink:0">
                <a class="btn btn-line btn-sm" href="/travel-guide/${encodeURIComponent(post.slug || '')}" target="_blank" rel="noopener">View</a>
                <button type="button" class="btn btn-line btn-sm" onclick="editBlogPost('${esc(post.id)}')">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" data-del-post="${esc(post.id)}" data-title="${esc(post.title)}">Delete</button>
            </div>
        </article>`).join('');
}
let _blogCache = [];
document.addEventListener('click', (e) => {
    const d = e.target.closest('[data-del-post]');
    if (d) deleteBlogPost(d.dataset.delPost, d.dataset.title);
});
document.getElementById('blogSearchInput')?.addEventListener('input', () => displayBlogPosts(_blogCache));

window.openCreatePostModal = function() {
    currentEditingPostId = null;
    uploadedFeaturedImage = null;
    uploadedAdditionalImages = [];
    document.getElementById('blogModalTitle').textContent = 'Create New Guide';
    document.getElementById('saveButtonText').textContent = 'Create Guide';
    document.getElementById('blogPostForm').reset();
    document.getElementById('postId').value = '';
    document.getElementById('featuredImagePreview').classList.add('hidden');
    document.getElementById('additionalImagesPreview').innerHTML = '';
    document.getElementById('usefulLinksContainer').innerHTML = `
        <div class="useful-link-item grid grid-cols-2 gap-3">
            <input type="text" class="link-text w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-teal focus:border-transparent" placeholder="Link text (e.g., Chamber of Commerce)">
            <input type="text" class="link-url w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-teal focus:border-transparent" placeholder="https://example.com">
        </div>
    `;
    document.getElementById('blogPostModal').classList.remove('hidden');
};

window.closeBlogPostModal = function() {
    document.getElementById('blogPostModal').classList.add('hidden');
    currentEditingPostId = null;
    uploadedFeaturedImage = null;
    uploadedAdditionalImages = [];
    document.getElementById('contentImagesContainer').innerHTML = '';
};

// Content Images Management
let contentImagesCounter = 0;

window.addContentImage = function() {
    const container = document.getElementById('contentImagesContainer');
    const imageId = `contentImage_${contentImagesCounter++}`;

    const imageDiv = document.createElement('div');
    imageDiv.className = 'content-image-item p-4 border border-gray-200 rounded-lg';
    imageDiv.setAttribute('data-image-id', imageId);

    imageDiv.innerHTML = `
        <div class="space-y-3">
            <div>
                <label class="block text-xs font-medium text-gray-600 mb-1">Image *</label>
                <input type="file" class="content-image-file w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" accept="image/*" onchange="previewContentImage(this, '${imageId}')">
                <input type="hidden" class="content-image-url">
            </div>
            <div class="content-image-preview hidden">
                <img src="" alt="Preview" class="w-full max-w-md h-48 object-cover rounded-lg">
            </div>
            <div>
                <label class="block text-xs font-medium text-gray-600 mb-1">Link (Optional)</label>
                <input type="url" class="content-image-link w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" placeholder="https://example.com">
                <p class="text-xs text-gray-500 mt-1">Leave empty if image should not be clickable</p>
            </div>
            <button type="button" onclick="removeContentImage('${imageId}')" class="text-red-600 hover:text-red-800 text-sm font-medium">
                Remove Image
            </button>
        </div>
    `;

    container.appendChild(imageDiv);
};

window.previewContentImage = function(input, imageId) {
    const imageDiv = document.querySelector(`[data-image-id="${imageId}"]`);
    if (!imageDiv) return;

    const preview = imageDiv.querySelector('.content-image-preview');
    const img = preview.querySelector('img');

    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
            img.src = e.target.result;
            preview.classList.remove('hidden');
        };
        reader.readAsDataURL(input.files[0]);
    }
};

window.removeContentImage = function(imageId) {
    const imageDiv = document.querySelector(`[data-image-id="${imageId}"]`);
    if (imageDiv) {
        imageDiv.remove();
    }
};

window.editBlogPost = async function(postId) {
    try {
        const { data: post, error } = await supabase
            .from('blog_posts')
            .select('*')
            .eq('id', postId)
            .single();

        if (error) throw error;

        currentEditingPostId = postId;
        document.getElementById('blogModalTitle').textContent = 'Edit Guide';
        document.getElementById('saveButtonText').textContent = 'Update Guide';
        document.getElementById('postId').value = postId;
        document.getElementById('postTitle').value = post.title;
        document.getElementById('postCategory').value = post.category || '';
        document.getElementById('postExcerpt').value = post.excerpt || '';
        document.getElementById('postContent').value = post.content;
        document.getElementById('postFeaturedImage').value = post.featured_image || '';
        document.getElementById('postTags').value = post.tags ? post.tags.join(', ') : '';

        if (post.featured_image) {
            const preview = document.getElementById('featuredImagePreview');
            const img = preview.querySelector('img');
            img.src = post.featured_image;
            preview.classList.remove('hidden');
        }

        if (post.images && post.images.length > 0) {
            const previewContainer = document.getElementById('additionalImagesPreview');
            previewContainer.innerHTML = post.images.map((url, index) => `
                <div class="relative">
                    <img src="${url}" alt="Preview" class="w-full h-32 object-cover rounded-lg shadow-sm">
                </div>
            `).join('');
        }

        const usefulLinksContainer = document.getElementById('usefulLinksContainer');
        if (post.useful_links && post.useful_links.length > 0) {
            usefulLinksContainer.innerHTML = post.useful_links.map((link, index) => `
                <div class="useful-link-item grid grid-cols-2 gap-3">
                    <input type="text" class="link-text w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-teal focus:border-transparent" placeholder="Link text" value="${link.text}">
                    <div class="flex gap-2">
                        <input type="text" class="link-url flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-teal focus:border-transparent" placeholder="https://example.com" value="${link.url}">
                        ${index > 0 ? `<button type="button" onclick="this.parentElement.parentElement.remove()" class="px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg">
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                            </svg>
                        </button>` : ''}
                    </div>
                </div>
            `).join('');
        } else {
            usefulLinksContainer.innerHTML = `
                <div class="useful-link-item grid grid-cols-2 gap-3">
                    <input type="text" class="link-text w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-teal focus:border-transparent" placeholder="Link text (e.g., Chamber of Commerce)">
                    <input type="text" class="link-url w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-teal focus:border-transparent" placeholder="https://example.com">
                </div>
            `;
        }

        // Load content images
        const contentImagesContainer = document.getElementById('contentImagesContainer');
        contentImagesContainer.innerHTML = '';
        if (post.content_images && post.content_images.length > 0) {
            post.content_images.forEach((contentImage, index) => {
                const imageId = `contentImage_${contentImagesCounter++}`;
                const imageDiv = document.createElement('div');
                imageDiv.className = 'content-image-item p-4 border border-gray-200 rounded-lg';
                imageDiv.setAttribute('data-image-id', imageId);

                imageDiv.innerHTML = `
                    <div class="space-y-3">
                        <div>
                            <label class="block text-xs font-medium text-gray-600 mb-1">Image *</label>
                            <input type="file" class="content-image-file w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" accept="image/*" onchange="previewContentImage(this, '${imageId}')">
                            <input type="hidden" class="content-image-url" value="${contentImage.image_url}">
                        </div>
                        <div class="content-image-preview">
                            <img src="${contentImage.image_url}" alt="Preview" class="w-full max-w-md h-48 object-cover rounded-lg">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-600 mb-1">Link (Optional)</label>
                            <input type="url" class="content-image-link w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" placeholder="https://example.com" value="${contentImage.link_url || ''}">
                            <p class="text-xs text-gray-500 mt-1">Leave empty if image should not be clickable</p>
                        </div>
                        <button type="button" onclick="removeContentImage('${imageId}')" class="text-red-600 hover:text-red-800 text-sm font-medium">
                            Remove Image
                        </button>
                    </div>
                `;

                contentImagesContainer.appendChild(imageDiv);
            });
        }

        if (post.status === 'published') {
            document.getElementById('statusPublished').checked = true;
        } else {
            document.getElementById('statusDraft').checked = true;
        }

        document.getElementById('blogPostModal').classList.remove('hidden');
    } catch (error) {
        console.error('Error loading post:', error);
        alert('Error loading guide: ' + error.message);
    }
};

window.deleteBlogPost = async function(postId, title) {
    if (!confirm(`Are you sure you want to delete "${title}"? This cannot be undone.`)) {
        return;
    }

    try {
        const { error } = await supabase
            .from('blog_posts')
            .delete()
            .eq('id', postId);

        if (error) throw error;

        alert('Guide deleted');
        loadBlogPosts();
    } catch (error) {
        console.error('Error deleting post:', error);
        alert('Error deleting guide: ' + error.message);
    }
};

window.addUsefulLink = function() {
    const container = document.getElementById('usefulLinksContainer');
    const linkItem = document.createElement('div');
    linkItem.className = 'useful-link-item grid grid-cols-2 gap-3';
    linkItem.innerHTML = `
        <input type="text" class="link-text w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-teal focus:border-transparent" placeholder="Link text">
        <div class="flex gap-2">
            <input type="text" class="link-url flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-teal focus:border-transparent" placeholder="https://example.com">
            <button type="button" onclick="this.parentElement.parentElement.remove()" class="px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                </svg>
            </button>
        </div>
    `;
    container.appendChild(linkItem);
};

window.removeFeaturedImage = function() {
    uploadedFeaturedImage = null;
    document.getElementById('postFeaturedImageFile').value = '';
    document.getElementById('postFeaturedImage').value = '';
    document.getElementById('featuredImagePreview').classList.add('hidden');
};

window.removeAdditionalImagePreview = function(button) {
    button.closest('.relative').remove();
};

window.clearAllAdditionalImages = function() {
    document.getElementById('additionalImagesFiles').value = '';
    document.getElementById('additionalImagesPreview').innerHTML = '';
    uploadedAdditionalImages = [];
};

document.getElementById('postFeaturedImageFile')?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) {
        removeFeaturedImage();
        return;
    }

    const preview = document.getElementById('featuredImagePreview');
    const img = preview.querySelector('img');

    const reader = new FileReader();
    reader.onload = (e) => {
        img.src = e.target.result;
        preview.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
});

document.getElementById('additionalImagesFiles')?.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files);

    const previewContainer = document.getElementById('additionalImagesPreview');
    previewContainer.innerHTML = '';

    if (files.length === 0) return;

    files.forEach((file, index) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const div = document.createElement('div');
            div.className = 'relative';
            div.innerHTML = `
                <img src="${e.target.result}" alt="Preview" class="w-full h-32 object-cover rounded-lg shadow-sm">
                <button type="button" onclick="removeAdditionalImagePreview(this)" class="absolute top-1 right-1 bg-red-600 text-white rounded-full p-1 hover:bg-red-700">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                    </svg>
                </button>
            `;
            previewContainer.appendChild(div);
        };
        reader.readAsDataURL(file);
    });
});

function generateSlug(title) {
    return title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

document.getElementById('blogPostForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    document.querySelectorAll('[id$="Error"]').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('input, select, textarea').forEach(el => {
        el.classList.remove('border-red-500');
    });

    const title = document.getElementById('postTitle').value.trim();
    const category = document.getElementById('postCategory').value;
    const excerpt = document.getElementById('postExcerpt').value.trim();
    const content = document.getElementById('postContent').value.trim();

    let hasError = false;

    if (!title) {
        document.getElementById('postTitleError').classList.remove('hidden');
        document.getElementById('postTitle').classList.add('border-red-500');
        document.getElementById('postTitle').focus();
        hasError = true;
    }

    if (!category) {
        document.getElementById('postCategoryError').classList.remove('hidden');
        document.getElementById('postCategory').classList.add('border-red-500');
        if (!hasError) {
            document.getElementById('postCategory').focus();
            hasError = true;
        }
    }

    if (!excerpt) {
        document.getElementById('postExcerptError').classList.remove('hidden');
        document.getElementById('postExcerpt').classList.add('border-red-500');
        if (!hasError) {
            document.getElementById('postExcerpt').focus();
            hasError = true;
        }
    }

    if (!content) {
        document.getElementById('postContentError').classList.remove('hidden');
        document.getElementById('postContent').classList.add('border-red-500');
        if (!hasError) {
            document.getElementById('postContent').focus();
            hasError = true;
        }
    }

    if (hasError) {
        alert('Please fill in all required fields (marked with *)');
        return;
    }

    const submitButton = document.querySelector('#blogPostForm button[type="submit"]');
    const originalText = submitButton.querySelector('span').textContent;
    submitButton.disabled = true;
    submitButton.querySelector('span').textContent = 'Uploading...';

    try {
        const tagsInput = document.getElementById('postTags').value;
        const status = document.querySelector('input[name="status"]:checked').value;

        const tags = tagsInput
            .split(',')
            .map(tag => tag.trim())
            .filter(tag => tag.length > 0);

        let featuredImageUrl = document.getElementById('postFeaturedImage').value || null;
        const featuredImageFile = document.getElementById('postFeaturedImageFile').files[0];

        if (featuredImageFile) {
            submitButton.querySelector('span').textContent = 'Uploading featured image...';
            featuredImageUrl = await uploadImageToStorage(featuredImageFile, 'featured');
        }

        const additionalImagesFiles = document.getElementById('additionalImagesFiles').files;
        const additionalImagesUrls = [];

        if (additionalImagesFiles.length > 0) {
            submitButton.querySelector('span').textContent = `Uploading images (0/${additionalImagesFiles.length})...`;
            for (let i = 0; i < additionalImagesFiles.length; i++) {
                submitButton.querySelector('span').textContent = `Uploading images (${i + 1}/${additionalImagesFiles.length})...`;
                const url = await uploadImageToStorage(additionalImagesFiles[i], `additional-${i}`);
                additionalImagesUrls.push(url);
            }
        }

        const usefulLinks = [];
        const linkItems = document.querySelectorAll('.useful-link-item');
        linkItems.forEach(item => {
            const text = item.querySelector('.link-text').value.trim();
            const url = item.querySelector('.link-url').value.trim();
            if (text && url) {
                usefulLinks.push({ text, url });
            }
        });

        // Handle content images
        const contentImages = [];
        const contentImageItems = document.querySelectorAll('.content-image-item');

        if (contentImageItems.length > 0) {
            submitButton.querySelector('span').textContent = 'Uploading content images...';

            for (let i = 0; i < contentImageItems.length; i++) {
                const item = contentImageItems[i];
                const fileInput = item.querySelector('.content-image-file');
                const urlInput = item.querySelector('.content-image-url');
                const linkInput = item.querySelector('.content-image-link');

                let imageUrl = urlInput.value || null;

                // Upload new image if file is selected
                if (fileInput.files && fileInput.files[0]) {
                    submitButton.querySelector('span').textContent = `Uploading content images (${i + 1}/${contentImageItems.length})...`;
                    imageUrl = await uploadImageToStorage(fileInput.files[0], `content-${i}`);
                }

                // Only add if we have an image URL
                if (imageUrl) {
                    const linkUrl = linkInput.value.trim() || null;
                    contentImages.push({
                        image_url: imageUrl,
                        link_url: linkUrl
                    });
                }
            }
        }

        submitButton.querySelector('span').textContent = 'Saving...';

        const postId = document.getElementById('postId').value;

        const postData = {
            title,
            category,
            excerpt,
            content,
            featured_image: featuredImageUrl,
            images: additionalImagesUrls,
            tags,
            useful_links: usefulLinks,
            content_images: contentImages,
            status,
            updated_at: new Date().toISOString()
        };

        if (postId) {
            const { error } = await supabase
                .from('blog_posts')
                .update(postData)
                .eq('id', postId);

            if (error) throw error;
            alert('Guide updated ');
        } else {
            postData.slug = await uniqueSlug(supabase, 'blog_posts', title);
            const user = await getCurrentUser();
            postData.created_by = user.id;

            const { error } = await supabase
                .from('blog_posts')
                .insert([postData]);

            if (error) throw error;
            alert('Guide created ');
        }

        closeBlogPostModal();
        loadBlogPosts();
    } catch (error) {
        console.error('Error saving post:', error);
        alert('Error saving guide: ' + error.message);
    } finally {
        submitButton.disabled = false;
        submitButton.querySelector('span').textContent = originalText;
    }
});

document.getElementById('blogSearchInput')?.addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    const posts = document.querySelectorAll('#blogPostsList > div');

    posts.forEach(post => {
        const text = post.textContent.toLowerCase();
        if (text.includes(searchTerm)) {
            post.style.display = 'block';
        } else {
            post.style.display = 'none';
        }
    });
});

// Logout
window.logout = async function() {
    await supabase.auth.signOut({ scope: 'local' });
    window.location.href = '../auth/login.html';
};

// =====================
// Edit Listing
// =====================

let editListingCurrentImages = [];

window.editListing = async function(listingId) {
    try {
        const { data: listing, error } = await supabase
            .from('listings')
            .select('*')
            .eq('id', listingId)
            .single();

        if (error) throw error;

        editListingCurrentImages = listing.images || [];

        document.getElementById('editListingId').value = listing.id;
        document.getElementById('editListingByName').value = listing.listed_by_name || '';
        document.getElementById('editListingTitle').value = listing.title || '';
        document.getElementById('editListingDescription').value = listing.description || '';
        document.getElementById('editListingCategory').value = listing.category || '';
        document.getElementById('editListingSubcategory').value = listing.subcategory || '';
        document.getElementById('editListingLocation').value = listing.location || '';
        document.getElementById('editListingAddress').value = listing.address || '';
        document.getElementById('editListingPrice').value = listing.price || '';
        document.getElementById('editListingStatus').value = listing.status || 'active';
        document.getElementById('editListingPhone').value = listing.phone || '';
        document.getElementById('editListingEmail').value = listing.email || '';
        document.getElementById('editListingWebsite').value = listing.website || '';
        document.getElementById('editListingWhatsapp').value = listing.whatsapp || '';

        renderEditListingCurrentImages();

        document.getElementById('editListingNewImages').value = '';
        document.getElementById('editListingNewImagesPreview').innerHTML = '';
        document.getElementById('editListingModal').classList.remove('hidden');
    } catch (error) {
        alert('Error loading listing: ' + error.message);
    }
};

function renderEditListingCurrentImages() {
    const container = document.getElementById('editListingCurrentImages');
    if (editListingCurrentImages.length === 0) {
        container.innerHTML = '<p class="text-sm text-gray-400 col-span-3">No images</p>';
        return;
    }
    container.innerHTML = editListingCurrentImages.map((url, index) => `
        <div class="relative">
            <img src="${url}" alt="Image ${index + 1}" class="w-full h-28 object-cover rounded-lg shadow-sm">
            <button type="button" onclick="removeEditListingImage(${index})" class="absolute top-1 right-1 bg-red-600 text-white rounded-full p-1 hover:bg-red-700">
                <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                </svg>
            </button>
        </div>
    `).join('');
}

window.removeEditListingImage = function(index) {
    editListingCurrentImages.splice(index, 1);
    renderEditListingCurrentImages();
};

window.closeEditListingModal = function() {
    document.getElementById('editListingModal').classList.add('hidden');
    editListingCurrentImages = [];
};

document.getElementById('editListingNewImages')?.addEventListener('change', (e) => {
    const files = Array.from(e.target.files);
    const preview = document.getElementById('editListingNewImagesPreview');
    preview.innerHTML = '';
    files.forEach(file => {
        const reader = new FileReader();
        reader.onload = (ev) => {
            const div = document.createElement('div');
            div.className = 'relative';
            div.innerHTML = `<img src="${ev.target.result}" alt="New" class="w-full h-28 object-cover rounded-lg shadow-sm">`;
            preview.appendChild(div);
        };
        reader.readAsDataURL(file);
    });
});

document.getElementById('editListingForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving...';

    try {
        const listingId = document.getElementById('editListingId').value;
        const newImageFiles = document.getElementById('editListingNewImages').files;
        const finalImages = [...editListingCurrentImages];

        if (newImageFiles.length > 0) {
            submitBtn.textContent = 'Uploading images...';
            for (let i = 0; i < newImageFiles.length; i++) {
                const file = newImageFiles[i];
                const ext = file.name.split('.').pop();
                const path = `listing-${listingId}-${Date.now()}-${i}.${ext}`;
                const { error: uploadError } = await supabase.storage
                    .from('listing-images')
                    .upload(path, file, { cacheControl: '3600', upsert: false });

                if (uploadError) throw uploadError;

                const { data: { publicUrl } } = supabase.storage
                    .from('listing-images')
                    .getPublicUrl(path);

                finalImages.push(publicUrl);
            }
        }

        submitBtn.textContent = 'Saving...';

        const updateData = {
            title: document.getElementById('editListingTitle').value.trim(),
            listed_by_name: document.getElementById('editListingByName').value.trim() || null,
            description: document.getElementById('editListingDescription').value.trim(),
            category: document.getElementById('editListingCategory').value,
            subcategory: document.getElementById('editListingSubcategory').value.trim() || null,
            location: document.getElementById('editListingLocation').value.trim(),
            address: document.getElementById('editListingAddress').value.trim() || null,
            price: document.getElementById('editListingPrice').value ? parseFloat(document.getElementById('editListingPrice').value) : null,
            status: document.getElementById('editListingStatus').value,
            phone: document.getElementById('editListingPhone').value.trim() || null,
            email: document.getElementById('editListingEmail').value.trim() || null,
            website: document.getElementById('editListingWebsite').value.trim() || null,
            whatsapp: document.getElementById('editListingWhatsapp').value.trim() || null,
            images: finalImages,
            updated_at: new Date().toISOString()
        };

        const { error } = await supabase
            .from('listings')
            .update(updateData)
            .eq('id', listingId);

        if (error) throw error;

        alert('Listing updated ');
        closeEditListingModal();
        await loadListings();
    } catch (error) {
        alert('Error saving listing: ' + error.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
    }
});

// =====================
// User Profile
// =====================

window.previewUserProfilePicture = function(input) {
    if (!input.files || !input.files[0]) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        const display = document.getElementById('userProfileAvatarDisplay');
        display.innerHTML = `<img src="${e.target.result}" alt="Profile" class="w-full h-full object-cover">`;
        display.className = 'w-24 h-24 rounded-full overflow-hidden';
    };
    reader.readAsDataURL(input.files[0]);
};

window.closeUserProfileModal = function() {
    document.getElementById('userProfileModal').classList.add('hidden');
};

document.getElementById('editUserProfileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving...';

    try {
        const userId = document.getElementById('editUserId').value;
        const picFile = document.getElementById('editUserProfilePicture').files[0];
        let profilePictureUrl = null;

        if (picFile) {
            submitBtn.textContent = 'Uploading picture...';
            const ext = picFile.name.split('.').pop();
            const path = `${userId}.${ext}`;
            const { error: uploadError } = await supabase.storage
                .from('profile-pictures')
                .upload(path, picFile, { cacheControl: '3600', upsert: true });

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('profile-pictures')
                .getPublicUrl(path);

            profilePictureUrl = publicUrl;
        }

        const newUserType = document.getElementById('editUserType').value;
        const currentTypeSelect = document.querySelector(`select[onchange*="changeUserType('${userId}'"]`);
        const currentType = currentTypeSelect?.value;

        const updateData = {
            full_name: document.getElementById('editUserFullName').value.trim(),
            phone: document.getElementById('editUserPhone').value.trim() || null,
            preferred_language: document.getElementById('editUserLanguage').value,
            updated_at: new Date().toISOString()
        };

        if (profilePictureUrl) {
            updateData.profile_picture = profilePictureUrl;
        }

        submitBtn.textContent = 'Saving...';

        const { error } = await supabase
            .from('profiles')
            .update(updateData)
            .eq('id', userId);

        if (error) throw error;

        if (newUserType !== document.getElementById('editUserType').dataset.originalType) {
            try {
                await supabase.rpc('change_user_type', {
                    target_user_id: userId,
                    new_user_type: newUserType
                });
            } catch (typeError) {
                console.warn('User type change failed:', typeError.message);
            }
        }

        alert('User profile updated ');
        closeUserProfileModal();
        await loadUsers();
    } catch (error) {
        alert('Error saving user profile: ' + error.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
    }
});

window.viewUserProfile = async function(userId) {
    try {
        const { data: profile, error } = await supabase
            .from('profiles')
            .select('*, business_profiles(*)')
            .eq('id', userId)
            .maybeSingle();

        if (error) throw error;
        if (!profile) { alert('User not found'); return; }

        document.getElementById('editUserId').value = profile.id;
        document.getElementById('editUserIdDisplay').textContent = profile.id;
        document.getElementById('editUserJoinedDate').textContent = new Date(profile.created_at).toLocaleDateString();
        document.getElementById('editUserFullName').value = profile.full_name || '';
        document.getElementById('editUserEmail').value = profile.email || '';
        document.getElementById('editUserPhone').value = profile.phone || '';
        document.getElementById('editUserType').value = profile.user_type || 'user';
        document.getElementById('editUserType').dataset.originalType = profile.user_type || 'user';
        document.getElementById('editUserLanguage').value = profile.preferred_language || 'en';
        document.getElementById('editUserProfilePicture').value = '';

        const avatarDisplay = document.getElementById('userProfileAvatarDisplay');
        if (profile.profile_picture) {
            avatarDisplay.innerHTML = `<img src="${profile.profile_picture}" alt="Profile" class="w-full h-full object-cover">`;
            avatarDisplay.className = 'w-24 h-24 rounded-full overflow-hidden';
        } else {
            const initials = (profile.full_name || profile.email || 'U').charAt(0).toUpperCase();
            avatarDisplay.textContent = initials;
            avatarDisplay.className = 'w-24 h-24 rounded-full bg-brand-orange flex items-center justify-center text-white text-3xl font-bold overflow-hidden';
        }

        const statusDiv = document.getElementById('editUserStatusDisplay');
        if (profile.is_banned) {
            statusDiv.innerHTML = `
                <span class="px-3 py-1 rounded-full bg-red-100 text-red-800 text-sm font-medium">Banned</span>
                <button type="button" onclick="unbanUser('${profile.id}'); closeUserProfileModal();" class="text-green-600 hover:text-green-800 text-sm font-medium">Unban</button>
            `;
        } else {
            statusDiv.innerHTML = `
                <span class="px-3 py-1 rounded-full bg-green-100 text-green-800 text-sm font-medium">Active</span>
                <button type="button" onclick="banUser('${profile.id}'); closeUserProfileModal();" class="text-red-600 hover:text-red-800 text-sm font-medium">Ban User</button>
            `;
        }
        if (canDelete(profile)) {
            statusDiv.insertAdjacentHTML('beforeend', `<button type="button" onclick="closeUserProfileModal(); openDeleteUsers(['${esc(profile.id)}']);" class="text-red-700 hover:text-red-900 text-sm font-medium" style="margin-left:12px">Delete account</button>`);
        }

        const businessSection = document.getElementById('editUserBusinessSection');
        const bp = profile.business_profiles;
        if (bp) {
            businessSection.classList.remove('hidden');
            document.getElementById('editUserBusinessName').textContent = bp.business_name || '-';
            document.getElementById('editUserTokenBalance').textContent = bp.token_balance ?? 0;
            document.getElementById('editUserVerified').textContent = bp.verified ? 'Yes' : 'No';
            document.getElementById('editUserTotalPurchased').textContent = bp.total_tokens_purchased ?? 0;
        } else {
            businessSection.classList.add('hidden');
        }

        document.getElementById('userProfileModal').classList.remove('hidden');
    } catch (error) {
        alert('Error loading user profile: ' + error.message);
    }
};

// =====================
// Create Listing (Admin)
// =====================

window.openCreateListingModal = async function() {
    document.getElementById('createListingForm').reset();
    document.getElementById('createListingImagesPreview').innerHTML = '';

    const select = document.getElementById('createListingBusinessId');
    select.innerHTML = '<option value="">None - unregistered business</option>';

    try {
        const { data: businesses } = await supabase
            .from('business_profiles')
            .select('id, business_name')
            .order('business_name');

        (businesses || []).forEach(biz => {
            const option = document.createElement('option');
            option.value = biz.id;
            option.textContent = biz.business_name;
            select.appendChild(option);
        });
    } catch (e) {
        console.error('Error loading businesses:', e);
    }

    document.getElementById('createListingModal').classList.remove('hidden');
};

window.closeCreateListingModal = function() {
    document.getElementById('createListingModal').classList.add('hidden');
};

document.getElementById('createListingImages')?.addEventListener('change', (e) => {
    const files = Array.from(e.target.files);
    const preview = document.getElementById('createListingImagesPreview');
    preview.innerHTML = '';
    files.forEach(file => {
        const reader = new FileReader();
        reader.onload = (ev) => {
            const div = document.createElement('div');
            div.className = 'relative';
            div.innerHTML = `<img src="${ev.target.result}" alt="Preview" class="w-full h-28 object-cover rounded-lg shadow-sm">`;
            preview.appendChild(div);
        };
        reader.readAsDataURL(file);
    });
});

document.getElementById('createListingForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const title = document.getElementById('createListingTitle').value.trim();
    const category = document.getElementById('createListingCategory').value;
    const location = document.getElementById('createListingLocation').value.trim();
    const byName = document.getElementById('createListingByName').value.trim();

    if (!title || !category || !location || !byName) {
        alert('Please fill in all required fields: Business/Person Name, Title, Category, Location.');
        return;
    }

    const submitBtn = document.getElementById('createListingSubmitBtn');
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving...';

    try {
        const imageFiles = document.getElementById('createListingImages').files;
        const imageUrls = [];

        if (imageFiles.length > 0) {
            submitBtn.textContent = `Uploading images (0/${imageFiles.length})...`;
            for (let i = 0; i < imageFiles.length; i++) {
                const file = imageFiles[i];
                const ext = file.name.split('.').pop();
                const path = `admin-${Date.now()}-${i}.${ext}`;
                const { error: upErr } = await supabase.storage
                    .from('listing-images')
                    .upload(path, file, { cacheControl: '3600', upsert: false });

                if (upErr) throw upErr;

                const { data: { publicUrl } } = supabase.storage
                    .from('listing-images')
                    .getPublicUrl(path);

                imageUrls.push(publicUrl);
                submitBtn.textContent = `Uploading images (${i + 1}/${imageFiles.length})...`;
            }
        }

        submitBtn.textContent = 'Creating listing...';

        const businessId = document.getElementById('createListingBusinessId').value || null;
        const slug = await uniqueSlug(supabase, 'listings', title);

        const listingData = {
            title,
            slug,
            category,
            description: document.getElementById('createListingDescription').value.trim() || null,
            subcategory: document.getElementById('createListingSubcategory').value.trim() || null,
            location,
            address: document.getElementById('createListingAddress').value.trim() || null,
            price: document.getElementById('createListingPrice').value ? parseFloat(document.getElementById('createListingPrice').value) : null,
            status: document.getElementById('createListingStatus').value,
            phone: document.getElementById('createListingPhone').value.trim() || null,
            whatsapp: document.getElementById('createListingWhatsapp').value.trim() || null,
            email: document.getElementById('createListingEmail').value.trim() || null,
            website: document.getElementById('createListingWebsite').value.trim() || null,
            images: imageUrls,
            listed_by_name: byName,
            business_id: businessId
        };

        const { error } = await supabase.from('listings').insert([listingData]);
        if (error) throw error;

        alert('Listing created ');
        closeCreateListingModal();
        await loadListings();
    } catch (error) {
        alert('Error creating listing: ' + error.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
    }
});

// Initialize on load
checkAdminAccess();
