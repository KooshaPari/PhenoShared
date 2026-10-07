/* Shopping Home drop-1.3.0-33e033104031 */
(function(){'use strict';const modules={"app":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const domain_1 = require("./domain");
const state_1 = require("./state");
const ports_1 = require("./ports");
const real_data_1 = require("./real-data");
const build_meta_1 = require("./build-meta");
const handoff_1 = require("./handoff");
const root = document.getElementById('app');
let repository = new ports_1.BrowserWorkspaceRepository();
let pendingImport = null;
let hasLegacy = false;
try {
    hasLegacy = !!localStorage.getItem(state_1.LEGACY_STORAGE_KEY);
}
catch { }
let state;
let memoryOnly = false;
let readOnlyRecovery = false;
let toastTimer = 0;
let search = '';
let savedFilter = 'active';
try {
    state = repository.load() ?? (0, state_1.initialState)();
}
catch (e) {
    state = (0, state_1.initialState)();
    memoryOnly = true;
    readOnlyRecovery = true;
    repository = new ports_1.MemoryWorkspaceRepository();
    console.warn('Basket storage fallback', e);
}
// No historic source seed may manufacture a current notification on first open.
const pages = ['home', 'saved', 'stores', 'wallet', 'updates', 'settings'];
function page() { const p = location.hash.slice(1); return pages.includes(p) ? p : 'home'; }
const path = { home: 'M3 11.5 12 4l9 7.5V21h-6v-6H9v6H3z', bag: 'M5 8h14l2 13H3L5 8zm4 0V6a3 3 0 0 1 6 0v2', heart: 'M20.8 4.6a5.4 5.4 0 0 0-7.6 0L12 5.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.8a5.4 5.4 0 0 0 0-7.6z', store: 'M3 10h18M5 10v11h14V10M2 10l3-7h14l3 7M9 21v-7h6v7', wallet: 'M3 6h18v14H3zM3 6l13-3v3m1 6h5v5h-5z', bell: 'M18 8a6 6 0 0 0-12 0c0 8-3 8-3 10h18c0-2-3-2-3-10M10 22h4', settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM9 2h6l1 4 4 1 2 5-3 3 0 4-5 3-3-3-4 0-3-5 3-3 0-4z', search: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14m5 12 6 6', plus: 'M12 5v14M5 12h14', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18m0 4v5l4 2', external: 'M14 3h7v7m0-7-11 11M10 3H3v18h18v-7', edit: 'm15 4 5 5M4 20l5-1L21 7l-5-5L4 14z', check: 'm4 12 5 5L20 6', shield: 'M12 2 3 6v7c0 5 9 9 9 9s9-4 9-9V6l-9-4m-4 10 3 3 5-6', close: 'm6 6 12 12M6 18 18 6', arrow: 'M5 12h14m-6-6 6 6-6 6', download: 'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5', refresh: 'M20 7V3l-3 3a8 8 0 1 0 2 8', tag: 'M20 13 13 20 4 11V4h7zM8 8h.01', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z' };
function icon(k, n = 19) { return `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path[k] ?? path.bag}"/></svg>`; }
function persist() { try {
    repository.save(state);
}
catch {
    memoryOnly = true;
    repository = new ports_1.MemoryWorkspaceRepository();
    repository.save(state);
} }
function apply(c, msg = 'Saved.') { state.now = new Date().toISOString(); state = (0, state_1.command)(state, c); persist(); render(); toast(msg); }
function toast(t) { const e = document.getElementById('toast'); if (!e)
    return; e.textContent = t; e.classList.add('show'); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => e.classList.remove('show'), 3500); }
function money(v, c = 'USD') { if (v === null)
    return '—'; return new Intl.NumberFormat('en-US', { style: 'currency', currency: c, maximumFractionDigits: v % 100 === 0 ? 0 : 2 }).format(v / 100); }
function age(s) { const h = Math.max(0, (Date.parse(state.now) - Date.parse(s)) / 3600000); return h < 24 ? (h < 1 ? 'just now' : `${Math.floor(h)}h ago`) : `${Math.floor(h / 24)}d ago`; }
function dt(s) { return new Intl.DateTimeFormat('en-US', { timeZone: state.settings.timezone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(s)); }
function badge(t, tone = '') { return `<span class="badge ${tone}">${(0, domain_1.escapeHTML)(t)}</span>`; }
function btn(t, a, id = '', kind = '', ico = '') { return `<button class="btn ${kind}" type="button" data-action="${a}"${id ? ` data-id="${(0, domain_1.escapeHTML)(id)}"` : ''}>${ico ? icon(ico, 16) : ''}${(0, domain_1.escapeHTML)(t)}</button>`; }
function external(label, url, kind = '') { return `<a class="btn ${kind}" href="${(0, domain_1.escapeHTML)(url)}" target="_blank" rel="noopener noreferrer">${icon('external', 15)}${(0, domain_1.escapeHTML)(label)}</a>`; }
function titleBlock(kicker, title, body, action = '') { return `<div class="title-row"><div><p class="kicker">${(0, domain_1.escapeHTML)(kicker)}</p><h1>${(0, domain_1.escapeHTML)(title)}</h1><p class="lede">${(0, domain_1.escapeHTML)(body)}</p></div>${action}</div>`; }
function currentNav() { const p = page(); const n = [['home', 'home', 'Home'], ['saved', 'heart', 'Saved'], ['stores', 'store', 'Stores'], ['wallet', 'wallet', 'Wallet'], ['updates', 'bell', 'Updates']]; return n.map(([id, ico, t]) => `<a class="nav-item ${p === id ? 'active' : ''}" href="#${id}">${icon(ico)}<span>${t}</span>${id === 'updates' && state.alerts.filter(a => a.delivery !== 'dismissed').length ? `<em>${state.alerts.filter(a => a.delivery !== 'dismissed').length}</em>` : ''}</a>`).join(''); }
function shell(content) { return `<header class="top"><a class="logo" href="#home"><span>${icon('bag', 20)}</span><b>basket.</b><small>shopping home</small></a><form id="quick-save" class="quick-save"><span>${icon('search', 16)}</span><input name="url" type="url" inputmode="url" autocomplete="url" placeholder="Paste a product link" aria-label="Paste a product link"><button aria-label="Save product link">${icon('plus', 15)}</button></form><nav class="desktop-nav">${currentNav()}</nav><a class="avatar" href="#settings" aria-label="Settings">${icon('settings', 18)}</a></header><div class="source-strip">${icon('shield', 13)}<strong>Owner preview · browser-local</strong><span>Real source references · ${real_data_1.SOURCE_REVIEW_DATE} · not scheduled monitoring</span></div><main id="main">${hasLegacy ? `<div class="truth-note warn">An older preview is stored separately. It was not loaded automatically. Settings lets you export it for review; your old bytes have not been deleted.</div>` : ''}${content}<footer><span>Shopping Home · DROP-1.3.0 owner preview · ${(0, domain_1.escapeHTML)(build_meta_1.BUILD.id)}</span><span>Broad search / Best Price / Genie remain V2</span></footer></main><nav class="bottom-nav">${currentNav()}</nav>`; }
function productImage(w) { if (w.imageUrl)
    return `<div class="product-media"><img src="${(0, domain_1.escapeHTML)(w.imageUrl)}" alt="${(0, domain_1.escapeHTML)(w.title)}" referrerpolicy="no-referrer" loading="lazy"><span class="media-fallback">${(0, domain_1.escapeHTML)(w.retailer)}</span></div>`; return `<div class="product-media image-failed"><span class="media-fallback">${(0, domain_1.escapeHTML)(w.retailer)}</span></div>`; }
function productCard(w) { const o = (0, domain_1.latest)(w) ?? w.history.filter(x => x.origin !== 'scenario').at(-1), status = (0, domain_1.watchState)(w, state.now), fresh = (0, domain_1.latest)(w) ? (0, domain_1.freshness)((0, domain_1.latest)(w)?.at ?? null, state.now, w.failures) : 'reference only', drop = w.baseline !== null && o?.price !== null && o?.price !== undefined ? w.baseline - o.price : 0; return `<article class="product-card">${productImage(w)}<div class="card-overlay">${badge(status === 'watching' ? (o?.stock === 'out_of_stock' ? 'Out of stock' : 'Watching') : (status === 'manual_only' ? 'Saved · not monitored' : status.replaceAll('_', ' ')), status === 'watching' ? 'good' : status === 'stale' ? 'warn' : '')}${drop > 0 ? badge(`↓ ${money(drop)}`, 'deal') : ''}</div><button class="heart-button" data-action="detail" data-id="${(0, domain_1.escapeHTML)(w.id)}" aria-label="Open ${(0, domain_1.escapeHTML)(w.title)}">${icon('heart', 17)}</button><div class="product-info"><p class="merchant">${(0, domain_1.escapeHTML)(w.retailer)}</p><button class="product-name" data-action="detail" data-id="${(0, domain_1.escapeHTML)(w.id)}">${(0, domain_1.escapeHTML)(w.title)}</button><p class="variant">${(0, domain_1.escapeHTML)(w.variant)}</p><div class="price"><strong>${money(o?.price ?? null, w.currency)}</strong><span>${o ? `${(0, domain_1.escapeHTML)(age(o.at))} · ${(0, domain_1.escapeHTML)(fresh)}` : 'price not verified'}</span></div><div class="rule">${icon('bell', 13)}${(0, domain_1.escapeHTML)(w.anyDrop ? 'Any verified drop' : w.target !== null ? `Target ${money(w.target, w.currency)}` : 'Saved only')}</div><div class="card-links"><button data-action="detail" data-id="${(0, domain_1.escapeHTML)(w.id)}">History</button><a href="${(0, domain_1.escapeHTML)(w.url)}" target="_blank" rel="noopener noreferrer">View source ${icon('external', 12)}</a></div></div></article>`; }
function homeAttention() { const active = state.alerts.filter(a => a.delivery !== 'dismissed').sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 3); if (!active.length)
    return `<div class="home-empty">No material changes right now. Your saved intent stays here.</div>`; return active.map(a => { const label = a.kind === 'sale' ? 'Store event' : a.kind === 'wallet' ? 'Value expiring' : a.kind === 'stock' ? 'Stock change' : 'Price change'; return `<button class="attention-row" data-action="goto-update" data-id="${(0, domain_1.escapeHTML)(a.id)}"><span class="attention-icon">${icon(a.kind === 'wallet' ? 'wallet' : a.kind === 'sale' ? 'tag' : 'bell', 16)}</span><span><b>${(0, domain_1.escapeHTML)(label)}</b><em>${(0, domain_1.escapeHTML)(a.title)}</em></span><strong>${(0, domain_1.escapeHTML)(age(a.at))}</strong></button>`; }).join(''); }
function saleIsCurrent(x) { const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Los_Angeles' }).format(new Date(state.now)); return x.starts <= day && !!x.ends && x.ends >= day && !!x.checkedAt && (Date.parse(state.now) - Date.parse(x.checkedAt + 'T00:00:00Z') <= 24 * 3600000); }
function renderHome() { const active = state.watches.filter(w => w.lifecycle === 'active').slice(0, 3), followed = state.retailers.filter(r => r.followed).slice(0, 7), total = (0, domain_1.walletTotals)(state.wallet, state.now), expiring = state.wallet.filter(w => (0, domain_1.daysToExpiry)(w.expiry, state.now, w.zone) !== null && (0, domain_1.daysToExpiry)(w.expiry, state.now, w.zone) <= 14 && w.status === 'active'); const sales = state.sales.filter(x => saleIsCurrent(x)).slice(0, 3); return `<section class="home-hero"><div><p class="kicker">YOUR SHOPPING HOME</p><h1>The whole market, without the work of shopping the whole market.</h1><p>Continue what you were already considering, catch only changes that matter, and keep your stores and owned value in one place.</p><div class="home-actions">${btn('Save a product link', 'open-capture', '', 'dark', 'plus')}<a class="btn outline" href="#saved">View saved items ${icon('arrow', 15)}</a></div></div><aside><span>SHOPPING HOME · OWNER PREVIEW</span><b>One home. Fewer tabs.</b><p>Broad cross-retailer search and decision-compressed Best Price are V2. This preview lets you evaluate the shopping home underneath them; it does not yet search the market.</p></aside></section><section class="home-section"><div class="section-heading"><h2>Continue shopping</h2><a href="#saved">See all saved</a></div>${active.length ? `<div class="product-grid home-products">${active.map(productCard).join('')}</div>` : `<div class="home-empty">Save a real product link to start a persistent shopping decision.</div>`}</section><section class="home-split"><div class="home-panel"><div class="section-heading"><h2>Worth your attention</h2><a href="#updates">All updates</a></div>${homeAttention()}</div><div class="home-panel"><div class="section-heading"><h2>Value you already own</h2><a href="#wallet">Open Wallet</a></div><div class="value-callout"><span>${money(total.stored)}</span><b>recorded dollar value</b><small>${expiring.length} ${expiring.length === 1 ? 'entry' : 'entries'} expiring within 14 days · manual records, not verified balances</small></div></div></section><section class="home-section"><div class="section-heading"><h2>Your stores</h2><a href="#stores">Manage stores</a></div>${!followed.length ? '<div class="home-empty">Choose the stores you care about. Following does not declare a loyalty membership. <a href="#stores">Explore stores →</a></div>' : ''}<div class="store-pills">${followed.map(r => `<a href="${(0, domain_1.escapeHTML)(r.homepage ?? '#')}" target="_blank" rel="noopener noreferrer"><span>${(0, domain_1.escapeHTML)(r.initials)}</span><b>${(0, domain_1.escapeHTML)(r.name)}</b></a>`).join('')}</div></section><section class="home-section"><div class="section-heading"><h2>Store events worth knowing</h2><a href="#stores">Brand Watch</a></div>${!sales.length ? '<div class="home-empty">No current source-backed store events in this preview. Open a store to check its latest offers.</div>' : ''}<div class="sale-grid home-sales">${sales.map(x => `<article class="sale-card"><p class="merchant">${(0, domain_1.escapeHTML)(state.retailers.find(r => r.id === x.retailerId)?.name ?? 'Retailer')}</p><h3>${(0, domain_1.escapeHTML)(x.title)}</h3><strong>${(0, domain_1.escapeHTML)(x.subtitle)}</strong><p>${(0, domain_1.escapeHTML)(x.terms)}</p><div class="sale-meta">Official source snapshot · checked ${(0, domain_1.escapeHTML)(x.checkedAt ?? real_data_1.SOURCE_REVIEW_DATE)}</div>${external('Inspect source', x.sourceUrl ?? x.sourceIds[0], 'text')}</article>`).join('')}</div></section><div class="truth-note">${icon('shield', 16)}<span>This Home is built only from real founder seeds, official retailer snapshots and state you add. It does not invent a universal market recommendation before V2 can support one.</span></div>`; }
function renderSaved() { let watches = state.watches.filter(w => savedFilter === 'all' ? true : savedFilter === 'attention' ? (0, domain_1.watchState)(w, state.now) !== 'watching' : savedFilter === 'completed' ? w.lifecycle !== 'active' : w.lifecycle === 'active'); if (search.trim())
    watches = watches.filter(w => (w.title + ' ' + w.retailer + ' ' + w.variant).toLowerCase().includes(search.toLowerCase())); watches = (0, domain_1.sortWatches)(watches, state.settings.sort, state.now); const totals = (0, domain_1.walletTotals)(state.wallet, state.now), below = state.watches.filter(w => { const o = (0, domain_1.latest)(w); return !!o && o.price !== null && w.baseline !== null && o.price < w.baseline; }).length; return titleBlock('SAVED', 'Things you are considering.', 'Exact items and variants, with source, price and stock context preserved across stores.', btn('Add a product link', 'open-capture', '', 'dark', 'plus')) + `<section class="summary-grid"><div><span>${state.watches.length}</span><b>Saved items</b><small>Real founder seed items + anything you add</small></div><div><span>${below}</span><b>Below saved price</b><small>Only accepted source observations count</small></div><div><span>${money(totals.stored)}</span><b>Recorded wallet value</b><small>Manual value, not verified balances</small></div></section><div class="collection-tools"><div class="tabs">${[['active', 'Active saves'], ['all', 'All items'], ['attention', 'Needs attention'], ['completed', 'Completed & archived']].map(([id, t]) => `<button data-action="filter" data-id="${id}" class="${savedFilter === id ? 'active' : ''}">${t}</button>`).join('')}</div><label class="sort-label"><span class="sr-only">Sort saved items</span><select id="saved-sort">${[['recent', 'Recently saved'], ['drop', 'Verified drop · by currency'], ['target', 'Closest target · by currency'], ['retailer', 'Retailer'], ['stale', 'Stale first']].map(([k, t]) => `<option value="${k}" ${state.settings.sort === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label><div class="list-search">${icon('search', 15)}<input id="saved-search" value="${(0, domain_1.escapeHTML)(search)}" placeholder="Search your saved items"></div></div>${watches.length ? `<section class="product-grid">${watches.map(productCard).join('')}</section>` : `<div class="empty"><h2>No items in this view.</h2><p>Paste a real product URL to keep it here. Unsupported sources remain saved without a guessed price.</p>${btn('Add a product link', 'open-capture', '', 'dark', 'plus')}</div>`}<div class="truth-note">${icon('shield', 16)}<span>Prices are source observations, not universal market lows. Read-only checking must be separately enabled and qualified; this preview does not automatically monitor these items.</span></div>`; }
function renderStores() { const sales = state.sales.filter(s => saleIsCurrent(s)).sort((a, b) => (a.ends ?? '9999').localeCompare(b.ends ?? '9999')); return titleBlock('FOLLOWING', 'Stores you care about.', 'Follow favorites and inspect dated public sale references. Automatic sale monitoring is not enabled.', btn('Refresh official sources', 'refresh-promos', '', 'dark', 'refresh')) + `<div class="truth-note compact-note">${icon('shield', 16)}<span>The nine retailer identities below are real. F7 means the seven founding retailers from the PRD; SKIMS and Schutz are seed retailers. Following never implies a partnership.</span></div><section><div class="section-heading"><h2>Your retailer circle</h2><span>${state.retailers.filter(r => r.followed).length} followed</span></div><div class="store-list">${state.retailers.map(r => `<article class="store-row"><a class="store-mark" href="${(0, domain_1.escapeHTML)(r.homepage ?? '#')}" target="_blank" rel="noopener noreferrer">${(0, domain_1.escapeHTML)(r.initials)}</a><div><h3>${(0, domain_1.escapeHTML)(r.name)}</h3><p>${r.family === 'F7' ? 'Founding retailer' : 'Seed retailer'} · ${r.member ? 'membership recorded' : 'no membership recorded'}${r.card ? ` · ${(0, domain_1.escapeHTML)(r.card)}` : ''}</p><label class="membership"><input type="checkbox" data-member="${(0, domain_1.escapeHTML)(r.id)}" ${r.member ? 'checked' : ''}> I have a membership</label></div>${btn(r.followed ? 'Following' : 'Follow', 'follow', r.id, r.followed ? 'soft' : 'outline', r.followed ? 'check' : 'plus')}</article>`).join('')}</div></section><section class="sale-section"><div class="section-heading"><h2>Recent store references</h2><span>Dated source snapshots, not guaranteed active offers</span></div>${!sales.length ? '<p class="home-empty">No sufficiently recent unexpired sale reference. Check a store directly; expired snapshots are not recycled as current offers.</p>' : ''}<div class="sale-grid">${sales.map(s => `<article class="sale-card"><div class="sale-source">${badge('Dated source snapshot')}</div><p class="merchant">${(0, domain_1.escapeHTML)(state.retailers.find(r => r.id === s.retailerId)?.name ?? 'Retailer')}</p><h3>${(0, domain_1.escapeHTML)(s.title)}</h3><strong>${(0, domain_1.escapeHTML)(s.subtitle)}</strong><p>${(0, domain_1.escapeHTML)(s.terms)}</p><div class="sale-meta">${s.starts}${s.ends ? ` → ${s.ends}` : ''} · checked ${(0, domain_1.escapeHTML)(s.checkedAt ?? real_data_1.SOURCE_REVIEW_DATE)}</div><div class="sale-actions">${external('Inspect source', s.sourceUrl ?? s.sourceIds[0], 'text')}${s.retailerId === 'bloom' ? btn('Refresh', 'refresh-source', 'bloom-friends', 'text', 'refresh') : s.retailerId === 'sephora' ? btn('Refresh', 'refresh-source', 'sephora-points', 'text', 'refresh') : btn('Refresh', 'refresh-source', 'nordstrom-clearance', 'text', 'refresh')}</div></article>`).join('')}</div></section>`; }
function walletValue(w) { return w.type === 'percent' ? `${w.percent}% off` : money(w.amount); }
function renderWallet() { const total = (0, domain_1.walletTotals)(state.wallet, state.now); return titleBlock('PERSONAL VALUE', 'Use it before you lose it.', 'Keep credits, gift cards and offers together. V1 remembers and reminds; it does not claim merchant-verified balances.', btn('Add value', 'open-wallet', '', 'dark', 'plus')) + `<section class="wallet-summary"><div><span>${money(total.stored)}</span><b>Recorded dollar value</b></div><div><span>${total.coupons}</span><b>Coupons / offers</b></div><div><span>${total.expiring}</span><b>Expiring within 14 days</b></div></section><div class="wallet-grid">${state.wallet.map(w => { const days = (0, domain_1.daysToExpiry)(w.expiry, state.now, w.zone); return `<article class="wallet-card"><div class="wallet-top"><div><p class="merchant">${(0, domain_1.escapeHTML)(w.retailer)}</p><h3>${(0, domain_1.escapeHTML)(w.title)}</h3></div>${badge(w.status, w.status === 'active' ? 'good' : '')}</div><div class="wallet-value">${(0, domain_1.escapeHTML)(walletValue(w))}</div><p>${(0, domain_1.escapeHTML)(w.terms)}</p><div class="expiry">${icon('clock', 14)}${w.expiry ? `Valid through ${(0, domain_1.escapeHTML)(w.expiry)}${days !== null ? ` · ${days} days` : ''}` : 'No expiry recorded'}</div>${w.hasDemoCode ? `<div class="private-code">Private code stored separately · hidden</div>` : ''}<div class="wallet-actions">${btn('Edit', 'edit-wallet', w.id, 'outline', 'edit')}${btn('Delete', 'delete-wallet', w.id, 'text')}${w.amount !== null && w.status === 'active' ? btn('Record use', 'use-wallet', w.id, 'text', 'tag') : ''}</div></article>`; }).join('')}</div><div class="truth-note">${icon('shield', 16)}<span>Only value you enter belongs in this Wallet. Do not enter redeemable codes, credentials or payment details in the local preview. Encrypted private-code storage and account sync are not enabled.</span></div>`; }
function updateCard(a) { const w = state.watches.find(x => x.id === a.subjectId), sale = state.sales.find(s => s.id === a.subjectId); const merchant = w?.retailer ?? state.retailers.find(r => r.id === sale?.retailerId)?.name ?? 'Basket'; return `<article class="update-card"><div class="update-icon">${icon(a.kind === 'sale' ? 'store' : a.kind === 'wallet' ? 'wallet' : 'bell')}</div><div><div class="update-meta"><span>${(0, domain_1.escapeHTML)(merchant)}</span><time>${(0, domain_1.escapeHTML)(dt(a.at))}</time></div><h3>${(0, domain_1.escapeHTML)(a.title)}</h3><p>${(0, domain_1.escapeHTML)(a.body)}</p>${a.kind === 'price' && a.price !== null ? `<strong class="update-price">${money(a.price, a.currency ?? 'USD')}</strong>` : ''}<div class="update-actions">${w ? external('Open retailer', w.url, 'text') : sale?.sourceUrl ? external('View source', sale.sourceUrl, 'text') : ''}${a.delivery !== 'dismissed' ? btn('Dismiss', 'dismiss', a.id, 'text') : ''}</div></div></article>`; }
function renderUpdates() { const rows = state.alerts.filter(a => a.delivery !== 'dismissed').sort((a, b) => Date.parse(b.at) - Date.parse(a.at)); return titleBlock('CHANGES', 'What changed.', 'Price, stock, store-sale and wallet events that have enough evidence to matter.') + `<div class="update-toolbar">${btn('Rebuild sale digest', 'digest', '', 'outline', 'refresh')}${btn('Check due wallet reminders', 'reminders', '', 'outline', 'clock')}</div>${rows.length ? `<div class="update-list">${rows.map(updateCard).join('')}</div>` : `<div class="empty"><h2>You’re caught up.</h2><p>Source-backed sale snapshots are available in Stores. Price and wallet events appear here when their rules qualify.</p></div>`}`; }
function renderSettings() { return titleBlock('ACCOUNT', 'Settings.', 'Your preferences and browser-local data.') + `<section class="settings-grid"><div class="settings-card"><h2>Shopping preferences</h2><form id="settings-form"><label>Timezone<input name="timezone" value="${(0, domain_1.escapeHTML)(state.settings.timezone)}"></label><label>Quiet hours start<input name="quietStart" type="number" min="0" max="23" value="${state.settings.quietStart}"></label><label>Quiet hours end<input name="quietEnd" type="number" min="0" max="23" value="${state.settings.quietEnd}"></label><label class="check"><input name="quietEnabled" type="checkbox" ${state.settings.quietEnabled ? 'checked' : ''}> Use quiet hours</label><p class="form-error" role="alert"></p><button class="btn dark" type="submit">Save preferences</button></form></div><div class="settings-card"><h2>Your data</h2><p>This Drop prototype stores shopper changes in this browser. It does not contain authentication, merchant credentials, card numbers or automatic checkout.</p><div class="stack">${hasLegacy ? btn('Export older preview for review', 'export-legacy', '', 'outline') : ''}${btn('Export browser data', 'export', '', 'outline', 'download')}${btn('Import an export', 'import', '', 'outline')}${btn('Reset public reference workspace', 'reset', '', 'danger')}</div><input id="import-file" class="sr-only" type="file" accept="application/json"></div><div class="settings-card"><h2>Source mode</h2><dl><dt>Seed data</dt><dd>Founder PRD + official retailer snapshots</dd><dt>Live refresh</dt><dd>Read-only endpoints are disabled by default and require source review, deployment limits and owner configuration. A returned page is not exact-variant qualification.</dd><dt>Price monitoring</dt><dd>Not scheduled in this Drop prototype</dd><dt>Email delivery</dt><dd>Not connected</dd></dl>${memoryOnly ? `<p class="warn-text">Browser storage is unavailable here. Export before closing.</p>` : ''}</div></section>`; }
function render() { state.now = new Date().toISOString(); const p = page(); const content = p === 'home' ? renderHome() : p === 'saved' ? renderSaved() : p === 'stores' ? renderStores() : p === 'wallet' ? renderWallet() : p === 'updates' ? renderUpdates() : renderSettings(); root.innerHTML = shell(content); }
let modalReturnFocus = null;
function modal(title, body) { if (!document.querySelector('.modal'))
    modalReturnFocus = document.activeElement; const r = document.getElementById('dialog-root'); r.innerHTML = `<div class="modal-backdrop" data-action="close"><section class="modal" role="dialog" aria-modal="true" aria-label="${(0, domain_1.escapeHTML)(title)}"><header><h2>${(0, domain_1.escapeHTML)(title)}</h2><button data-action="close" aria-label="Close">${icon('close')}</button></header><div class="modal-body">${body}</div></section></div>`; window.setTimeout(() => document.querySelector('.modal input,.modal button,.modal select')?.focus(), 0); }
function closeModal() { document.getElementById('dialog-root').innerHTML = ''; modalReturnFocus?.focus(); }
function formEnd(label) { return `<p class="form-error" role="alert"></p><div class="form-actions">${btn('Cancel', 'close', '', 'outline')}<button class="btn dark" type="submit">${(0, domain_1.escapeHTML)(label)}</button></div>`; }
function captureDialog(url = '', title = '', variant = '') { modal('Save a product link', `<p class="modal-lede">Save the exact product you are considering. On a configured deployment the resolver may suggest a title; it never certifies the selected size or price. Enter a title when checking is unavailable.</p><form id="capture-form"><label>Product URL<input name="url" type="url" required value="${(0, domain_1.escapeHTML)(url)}" placeholder="https://retailer.com/product"></label><label>Title <span>used only if live resolution cannot identify it</span><input name="title" value="${(0, domain_1.escapeHTML)(title)}" placeholder="Product name"></label><label>Exact variant <span>confirm size / color before alerts</span><input name="variant" value="${(0, domain_1.escapeHTML)(variant)}" placeholder="Black · US 8"></label><label>Target price (optional)<input name="target" inputmode="decimal" placeholder="120.00"></label>${formEnd('Resolve & save')}</form>`); }
function editWatch(w) { modal(w.title, `<form id="edit-watch" data-id="${(0, domain_1.escapeHTML)(w.id)}"><label>Title<input name="title" value="${(0, domain_1.escapeHTML)(w.title)}"></label><label>Exact variant<input name="variant" value="${(0, domain_1.escapeHTML)(w.variant)}"></label><label>Target price<input name="target" inputmode="decimal" value="${w.target === null ? '' : (w.target / 100).toFixed(2)}"></label><label class="check"><input name="anyDrop" type="checkbox" ${w.anyDrop ? 'checked' : ''}> Alert on any verified drop</label><label class="check"><input name="restock" type="checkbox" ${w.restock ? 'checked' : ''}> Alert when verified stock returns</label><label>Status<select name="lifecycle">${['active', 'paused', 'archived', 'bought', 'not_interested'].map(x => `<option value="${x}" ${w.lifecycle === x ? 'selected' : ''}>${x.replaceAll('_', ' ')}</option>`).join('')}</select></label><label>Note<textarea name="note">${(0, domain_1.escapeHTML)(w.note)}</textarea></label>${formEnd('Save changes')}</form>`); }
function watchDetail(w) { const o = (0, domain_1.latest)(w), history = [...w.history].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)); modal(w.title, `<div class="detail-grid">${productImage(w)}<div><p class="merchant">${(0, domain_1.escapeHTML)(w.retailer)}</p><h2>${(0, domain_1.escapeHTML)(w.title)}</h2><p>${(0, domain_1.escapeHTML)(w.variant)}</p><div class="detail-price">${money(o?.price ?? null, w.currency)}</div>${o ? `<p class="source-line">${badge(o.origin === 'source' ? 'Official source' : o.origin === 'founder_prd' ? 'Founder baseline' : 'Local input', o.origin === 'source' ? 'good' : '')} ${(0, domain_1.escapeHTML)(age(o.at))} · ${(0, domain_1.escapeHTML)(o.confidence)} confidence</p>` : ''}<div class="detail-actions">${w.liveSourceId ? btn('Refresh official source', 'refresh-source', w.liveSourceId, 'dark', 'refresh') : ''}${external('Open retailer', w.url, 'outline')}${btn('Edit', 'edit-watch', w.id, 'text', 'edit')}${btn('Delete local item', 'delete-watch', w.id, 'text')}</div></div></div><div class="source-box"><strong>What this source establishes</strong><p>${(0, domain_1.escapeHTML)(w.sourceNote ?? 'No source note recorded.')}</p>${w.imageSource ? `<small>Product image: ${(0, domain_1.escapeHTML)(w.imageSource)}</small>` : ''}</div><h3 class="modal-section">Price & stock history</h3><div class="timeline">${history.map(h => `<div><span class="dot ${h.accepted ? 'accepted' : 'rejected'}"></span><div><strong>${money(h.price, h.currency)} · ${(0, domain_1.escapeHTML)(h.stock.replaceAll('_', ' '))}</strong><p>${(0, domain_1.escapeHTML)(dt(h.at))} · ${(0, domain_1.escapeHTML)(h.method)} · ${(0, domain_1.escapeHTML)(h.confidence)} · ${(0, domain_1.escapeHTML)(h.origin.replaceAll('_', ' '))}</p><small>${(0, domain_1.escapeHTML)(h.reason)}</small></div></div>`).join('')}</div>`); }
function walletDialog(w) { modal(w ? 'Edit value' : 'Add value', `<form id="wallet-form" data-id="${(0, domain_1.escapeHTML)(w?.id ?? '')}"><label>Retailer<input name="retailer" value="${(0, domain_1.escapeHTML)(w?.retailer ?? '')}" required></label><label>Label<input name="title" value="${(0, domain_1.escapeHTML)(w?.title ?? '')}" required></label><label>Type<select name="type">${['credit', 'percent', 'dollar_off', 'gift_card', 'portal_credit', 'loyalty'].map(x => `<option value="${x}" ${w?.type === x ? 'selected' : ''}>${x.replaceAll('_', ' ')}</option>`).join('')}</select></label><label>Value<input name="value" inputmode="decimal" value="${w?.type === 'percent' ? String(w.percent ?? '') : w?.amount !== null && w?.amount !== undefined ? (w.amount / 100).toFixed(2) : ''}" required></label><label>Valid through<input name="expiry" type="date" value="${(0, domain_1.escapeHTML)(w?.expiry ?? '')}"></label><label>Terms / exclusions<textarea name="terms">${(0, domain_1.escapeHTML)(w?.terms ?? '')}</textarea></label><label>Status<select name="status">${['active', 'used', 'archived'].map(k => `<option value="${k}" ${w?.status === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label><label>Expiry timezone<input name="zone" value="${(0, domain_1.escapeHTML)(w?.zone ?? state.settings.timezone)}"></label><label>Reminder days before expiry<input name="windows" value="${(0, domain_1.escapeHTML)((w?.windows ?? [14, 7, 3, 1]).join(','))}"></label><label class="check"><input name="muted" type="checkbox" ${w?.muted ? 'checked' : ''}>Mute reminder previews</label>${formEnd('Save value')}</form>`); }
function useWallet(w) { modal('Record value used', `<p class="modal-lede">This changes your manual record only. Basket does not verify the merchant balance.</p><form id="wallet-use" data-id="${(0, domain_1.escapeHTML)(w.id)}"><label>Amount used<input name="amount" inputmode="decimal" required placeholder="10.00"></label>${formEnd('Record use')}</form>`); }
async function liveSource(id) { modal('Refreshing official source', `<div class="loading">${icon('refresh')} Contacting the retailer source…</div>`); try {
    const r = await fetch(`/api/source?id=${encodeURIComponent(id)}`, { headers: { accept: 'application/json' } });
    const j = await r.json();
    if (!r.ok || !j.data)
        throw new Error(j.message || j.error || `HTTP ${r.status}`);
    const x = j.data;
    modal('Official source result', `<div class="live-result">${badge('Live source call', 'good')}<dl><dt>Retailer</dt><dd>${(0, domain_1.escapeHTML)(j.retailer)}</dd><dt>Fetched</dt><dd>${(0, domain_1.escapeHTML)(j.observedAt)}</dd><dt>Final URL</dt><dd><a href="${(0, domain_1.escapeHTML)(j.finalUrl)}" target="_blank" rel="noopener noreferrer">${(0, domain_1.escapeHTML)(j.finalUrl)}</a></dd><dt>Evidence hash</dt><dd><code>${(0, domain_1.escapeHTML)(j.evidenceHash)}</code></dd>${x.scope === 'product_level_candidate' ? `<dt>Product</dt><dd>${(0, domain_1.escapeHTML)(x.name ?? 'not extracted')}</dd><dt>Price</dt><dd>${x.price !== null ? (0, domain_1.escapeHTML)(`${x.price} ${x.currency ?? ''}`) : 'not extracted'}</dd><dt>Availability</dt><dd>${(0, domain_1.escapeHTML)(x.availability ?? 'unknown')}</dd><dt>Method</dt><dd>${(0, domain_1.escapeHTML)(x.method)}</dd>` : `<dt>Expected event</dt><dd>${(0, domain_1.escapeHTML)(x.title)}</dd><dt>Source checks</dt><dd>${x.matches.map((m) => `${m.found ? '✓' : '✕'} ${(0, domain_1.escapeHTML)(m.text)}`).join('<br>')}</dd>`}</dl><div class="truth-note">${icon('shield', 15)}<span>${(0, domain_1.escapeHTML)('Source response only. Exact variant, price, region and stock still require qualification; no monitoring or alerts have been activated.')}</span></div></div>`);
}
catch (e) {
    modal('Source refresh unavailable', `<div class="truth-note warn">${icon('shield', 15)}<span>${(0, domain_1.escapeHTML)(e instanceof Error ? e.message : 'The official source could not be refreshed.')}</span></div><p class="modal-lede">The stored source snapshot remains dated; Basket does not promote it to “fresh” after a failed call.</p>`);
} }
async function resolveAndSave(form) {
    const fd = new FormData(form), url = String(fd.get('url') || '').trim(), manualTitle = String(fd.get('title') || '').trim(), variant = String(fd.get('variant') || '').trim(), target = String(fd.get('target') || '').trim();
    const err = form.querySelector('.form-error');
    err.textContent = '';
    state.now = new Date().toISOString();
    let resolved = null;
    try {
        const r = await fetch('/api/resolve', { method: 'POST', headers: { accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) });
        const j = await r.json();
        if (r.ok && j.product)
            resolved = j;
    }
    catch { /* static/local file path: fall through */ }
    const title = resolved?.product?.name || manualTitle;
    if (!title)
        throw new domain_1.ContractError('Live resolution is unavailable here. Enter a title so the link can still be saved.');
    const action = { type: 'capture', url: resolved?.finalUrl || url, originalURL: url, title, variant: variant || 'Not confirmed', target, note: resolved ? `Resolved live on ${resolved.observedAt}. Exact variant still requires confirmation.` : 'Saved without live resolution.' };
    state = (0, state_1.command)(state, action);
    persist();
    closeModal();
    render();
    toast(resolved ? 'Product source resolved and saved. Confirm the exact variant before alerts.' : 'Link saved. Tracking is not yet verified.');
}
function download(name, obj) { const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }), u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); }
function resetState() { state = (0, state_1.initialState)(); state.now = new Date().toISOString(); persist(); closeModal(); render(); toast('Restored source-backed seeds.'); }
document.addEventListener('click', e => { const target = e.target; const el = target.closest('[data-action]'); if (!el)
    return; const a = el.dataset.action, id = el.dataset.id ?? ''; if (a === 'close' && el.classList.contains('modal-backdrop') && target !== el)
    return; try {
    if (a === 'close')
        closeModal();
    else if (a === 'open-capture')
        captureDialog();
    else if (a === 'detail') {
        const w = state.watches.find(x => x.id === id);
        if (w)
            watchDetail(w);
    }
    else if (a === 'edit-watch') {
        const w = state.watches.find(x => x.id === id);
        if (w)
            editWatch(w);
    }
    else if (a === 'filter') {
        savedFilter = id;
        render();
    }
    else if (a === 'goto-update') {
        location.hash = '#updates';
    }
    else if (a === 'follow')
        apply({ type: 'retailer.toggle', id, field: 'followed' }, 'Following updated.');
    else if (a === 'open-wallet')
        walletDialog();
    else if (a === 'edit-wallet') {
        const w = state.wallet.find(x => x.id === id);
        if (w)
            walletDialog(w);
    }
    else if (a === 'use-wallet') {
        const w = state.wallet.find(x => x.id === id);
        if (w)
            useWallet(w);
    }
    else if (a === 'delete-watch' || a === 'delete-wallet') {
        modal('Delete local record?', `<p class="modal-lede">This removes this record and its local events from this browser. It does not delete a merchant account or a remote service record.</p><div class="form-actions">${btn('Cancel', 'close', '', 'outline')}${btn('Delete local record', a === 'delete-watch' ? 'confirm-delete-watch' : 'confirm-delete-wallet', id, 'danger')}</div>`);
    }
    else if (a === 'confirm-delete-watch' || a === 'confirm-delete-wallet') {
        apply({ type: a === 'confirm-delete-watch' ? 'watch.delete' : 'wallet.delete', id }, 'Local record deleted.');
        closeModal();
    }
    else if (a === 'dismiss')
        apply({ type: 'alert.dismiss', id }, 'Update dismissed.');
    else if (a === 'digest')
        apply({ type: 'digest' }, 'Sale digest rebuilt from qualified snapshots.');
    else if (a === 'reminders')
        apply({ type: 'reminders' }, 'Due reminder previews evaluated.');
    else if (a === 'refresh-source')
        void liveSource(id);
    else if (a === 'refresh-promos')
        void Promise.all(['bloom-friends', 'sephora-points', 'nordstrom-clearance'].map(x => fetch(`/api/source?id=${x}`).then(r => r.ok ? 1 : 0).catch(() => 0))).then(rows => toast(`${rows.reduce((a, b) => a + b, 0)}/3 official sources answered. Open a sale card source for details.`));
    else if (a === 'export-legacy') {
        const raw = localStorage.getItem(state_1.LEGACY_STORAGE_KEY);
        if (raw)
            download('shopping-home-legacy-unreviewed.json', { format: 'basket-demo-export', workspace: JSON.parse(raw), warning: 'Unreviewed legacy values may have been seeded for a different person.' });
    }
    else if (a === 'confirm-import') {
        state = (0, state_1.importForPreview)(pendingImport);
        pendingImport = null;
        persist();
        closeModal();
        render();
        toast('Imported as local unverified references. No monitoring enabled.');
    }
    else if (a === 'export')
        download('basket-v1-browser-data.json', (0, state_1.exportEnvelope)(state));
    else if (a === 'import')
        document.getElementById('import-file')?.click();
    else if (a === 'reset')
        modal('Reset public reference workspace?', `<p class="modal-lede">This replaces browser edits with the founder/official-source seed set. Export first if you want to keep your changes.</p><div class="form-actions">${btn('Cancel', 'close', '', 'outline')}${btn('Reset', 'confirm-reset', '', 'danger')}</div>`);
    else if (a === 'confirm-reset')
        resetState();
}
catch (err) {
    toast(err instanceof Error ? err.message : 'Action failed.');
} });
document.addEventListener('submit', e => { const f = e.target; if (!f.id)
    return; e.preventDefault(); try {
    if (f.id === 'quick-save') {
        const url = String(new FormData(f).get('url') || '');
        captureDialog(url);
        return;
    }
    if (f.id === 'capture-form') {
        void resolveAndSave(f).catch(err => { const el = f.querySelector('.form-error'); if (el)
            el.textContent = err instanceof Error ? err.message : 'Could not save.'; });
        return;
    }
    const fd = new FormData(f), id = f.dataset.id ?? '', get = (k) => String(fd.get(k) ?? '');
    let c;
    if (f.id === 'edit-watch')
        c = { type: 'watch.patch', id, patch: { title: get('title'), variant: get('variant'), target: (0, domain_1.parseMoney)(get('target'), true), note: get('note'), lifecycle: get('lifecycle'), anyDrop: fd.has('anyDrop'), restock: fd.has('restock') } };
    else if (f.id === 'wallet-form') {
        const type = get('type');
        c = { type: 'wallet.save', id: id || undefined, patch: { retailer: get('retailer'), title: get('title'), type, amount: type === 'percent' ? null : (0, domain_1.parseMoney)(get('value')), percent: type === 'percent' ? Number(get('value')) : null, expiry: get('expiry') || null, terms: get('terms'), zone: get('zone'), status: get('status'), muted: fd.has('muted'), windows: get('windows').split(',').map(x => Number(x.trim())), hasDemoCode: false } };
    }
    else if (f.id === 'wallet-use')
        c = { type: 'wallet.use', id, amount: (0, domain_1.parseMoney)(get('amount')) };
    else if (f.id === 'settings-form')
        c = { type: 'settings', patch: { timezone: get('timezone'), quietStart: Number(get('quietStart')), quietEnd: Number(get('quietEnd')), quietEnabled: fd.has('quietEnabled') } };
    else
        return;
    state.now = new Date().toISOString();
    const next = (0, state_1.command)(state, c);
    state = next;
    persist();
    closeModal();
    render();
    toast('Saved.');
}
catch (err) {
    const el = f.querySelector('.form-error');
    if (el)
        el.textContent = err instanceof Error ? err.message : 'Invalid input.';
} });
document.addEventListener('change', async (e) => { const el = e.target; if (el.id === 'saved-sort')
    apply({ type: 'settings', patch: { sort: el.value } }, 'Sort updated.');
else if (el.dataset.member)
    apply({ type: 'retailer.toggle', id: el.dataset.member, field: 'member' }, 'Membership metadata updated.');
else if (el.id === 'import-file') {
    const file = el.files?.[0];
    if (!file)
        return;
    try {
        if (file.size > 2 * 1024 * 1024)
            throw new domain_1.ContractError('Export is too large for this preview (2 MiB limit).');
        pendingImport = JSON.parse(await file.text());
        const preview = (0, state_1.importForPreview)(pendingImport);
        modal('Review imported data', `<p class="modal-lede">${preview.watches.length} saved items, ${preview.wallet.length} manual Wallet entries and ${preview.retailers.filter(r => r.member).length} declared memberships. Confirm these belong to you. Older preview defaults may belong to the founder, not you. Imported observations stay unverified; old notifications are dismissed and monitoring remains off. This replaces your current local workspace; export it first to keep a copy.</p><div class="form-actions">${btn('Cancel', 'close', '', 'outline')}${btn('I reviewed these records · import', 'confirm-import', '', 'dark')}</div>`);
    }
    catch (err) {
        toast(err instanceof Error ? err.message : 'Import failed.');
    }
} });
document.addEventListener('input', e => { const el = e.target; if (el.id === 'saved-search') {
    search = el.value;
    const pos = el.selectionStart;
    render();
    const n = document.getElementById('saved-search');
    n?.focus();
    if (pos !== null)
        try {
            n?.setSelectionRange(pos, pos);
        }
        catch { }
} });
window.addEventListener('hashchange', () => { closeModal(); render(); window.scrollTo(0, 0); });
window.addEventListener('storage', e => { if (e.key === state_1.STORAGE_KEY && e.newValue) {
    try {
        const next = new ports_1.BrowserWorkspaceRepository().load();
        if (next && next.revision > state.revision) {
            state = next;
            render();
        }
    }
    catch { }
} });
render();
if (!readOnlyRecovery)
    persist();
function consumeHandoff() { if (!location.hash.startsWith('#capture='))
    return; let payload; try {
    payload = (0, handoff_1.parseHandoff)(location.hash);
}
catch (e) {
    history.replaceState(null, '', location.pathname + location.search + '#home');
    toast(e instanceof Error ? e.message : 'Capture rejected.');
    return;
} history.replaceState(null, '', location.pathname + location.search + '#home'); if (payload)
    captureDialog(payload.url, payload.title, payload.variant); }
consumeHandoff();
window.addEventListener('hashchange', consumeHandoff);
document.addEventListener('error', e => { const img = e.target; if (img instanceof HTMLImageElement) {
    img.parentElement?.classList.add('image-failed');
    img.remove();
} }, true);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !document.querySelector('.modal-backdrop'))
    render(); });
window.addEventListener('online', () => toast('Online. Live monitoring is not automatically enabled.'));
window.addEventListener('offline', () => toast('Offline. Your local saves remain here; prices cannot be refreshed.'));
if ('serviceWorker' in navigator && location.protocol === 'https:')
    navigator.serviceWorker.register('./sw.js').catch(() => { });
document.addEventListener('keydown', event => { const dialog = document.querySelector('.modal'); if (!dialog)
    return; if (event.key === 'Escape') {
    event.preventDefault();
    closeModal();
    return;
} if (event.key === 'Tab') {
    const nodes = [...dialog.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled])')].filter(x => x.offsetParent !== null);
    const first = nodes[0], last = nodes.at(-1);
    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
    }
    else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
    }
} });

},
"build-meta":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BUILD = void 0;
// Generated. Source hash excludes this evidence projection.
exports.BUILD = { "id": "drop-1.3.0-33e033104031", "builtAt": "2026-10-05T22:41:36.528Z", "sourceHash": "33e0331040314fb315e050944d84c7ac975604f8a971c575e4dbdeba4cf534e8", "unitSummary": { "passed": 72, "failed": 0, "total": 72, "sourceHash": "33e0331040314fb315e050944d84c7ac975604f8a971c575e4dbdeba4cf534e8" }, "browserSummary": { "passed": 23, "failed": 0, "total": 23, "sourceHash": "33e0331040314fb315e050944d84c7ac975604f8a971c575e4dbdeba4cf534e8" } };

},
"domain":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PROTOTYPE_PROFILE = exports.DAYS = exports.HOURS = exports.ContractError = void 0;
exports.minor = minor;
exports.parseMoney = parseMoney;
exports.validInstant = validInstant;
exports.validZone = validZone;
exports.localDate = localDate;
exports.dateKey = dateKey;
exports.shiftDate = shiftDate;
exports.zonedInstant = zonedInstant;
exports.daysToExpiry = daysToExpiry;
exports.freshness = freshness;
exports.normalizeURL = normalizeURL;
exports.localIdentity = localIdentity;
exports.latest = latest;
exports.watchState = watchState;
exports.qualifies = qualifies;
exports.evaluate = evaluate;
exports.reminderSchedule = reminderSchedule;
exports.updateWallet = updateWallet;
exports.quietNow = quietNow;
exports.safeSum = safeSum;
exports.walletTotals = walletTotals;
exports.confirmedSavings = confirmedSavings;
exports.escapeHTML = escapeHTML;
exports.sortWatches = sortWatches;
class ContractError extends Error {
    constructor(message) { super(message); this.name = 'ContractError'; }
}
exports.ContractError = ContractError;
exports.HOURS = 3_600_000;
exports.DAYS = 24 * exports.HOURS;
exports.PROTOTYPE_PROFILE = Object.freeze({ id: 'BASKET-V1-SOURCE-0.2', release: 'V1', data: 'source-backed-seeds+optional-live-refresh', storage: 'browser-local', inference: false, networkAcquisition: 'same-origin-source-api-when-deployed', emailDelivery: false, checkout: false, authentication: false });
function minor(value) {
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
        throw new ContractError('Use a nonnegative, safe integer amount in cents.');
    return value;
}
function parseMoney(value, optional = false) {
    const s = value.trim();
    if (s === '' && optional)
        return null;
    if (!/^\d+(?:\.\d{1,2})?$/.test(s))
        throw new ContractError('Enter a dollar amount with at most two decimal places.');
    const [d, c = ''] = s.split('.');
    return minor(Number(d) * 100 + Number(c.padEnd(2, '0')));
}
function validInstant(s) {
    if (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(s) || !Number.isFinite(Date.parse(s)))
        throw new ContractError('A timezone-aware timestamp is required.');
    return Date.parse(s);
}
function validZone(zone) {
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: zone }).format();
    }
    catch {
        throw new ContractError('Choose a valid named timezone.');
    }
    return zone;
}
function localDate(instant, zone) {
    validInstant(instant);
    validZone(zone);
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(instant));
    const g = (key) => p.find(x => x.type === key).value;
    return `${g('year')}-${g('month')}-${g('day')}`;
}
function dateKey(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(Date.parse(`${s}T00:00:00Z`)) || new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) !== s)
        throw new ContractError('Enter a valid calendar date.');
    return s;
}
function shiftDate(s, days) {
    dateKey(s);
    if (!Number.isInteger(days) || Math.abs(days) > 36_500)
        throw new ContractError('Invalid day offset.');
    return new Date(Date.parse(s + 'T00:00:00Z') + days * exports.DAYS).toISOString().slice(0, 10);
}
/** Calendar-date conversion with Intl; dates used by reminders are local 09:00, outside DST transition hours. */
function zonedInstant(day, zone, hour = 9) {
    dateKey(day);
    validZone(zone);
    if (!Number.isInteger(hour) || hour < 0 || hour > 23)
        throw new ContractError('Invalid hour.');
    const target = Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);
    let guess = target;
    for (let i = 0; i < 5; i++) {
        const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(guess));
        const g = (k) => parts.find(x => x.type === k).value;
        const asUTC = Date.parse(`${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}:${g('second')}Z`);
        const delta = target - asUTC;
        guess += delta;
        if (delta === 0)
            return new Date(guess).toISOString();
    }
    throw new ContractError('This local time could not be resolved; use an explicit valid time.');
}
function daysToExpiry(expiry, now, zone) {
    if (!expiry)
        return null;
    dateKey(expiry);
    return Math.round((Date.parse(expiry + 'T00:00:00Z') - Date.parse(localDate(now, zone) + 'T00:00:00Z')) / exports.DAYS);
}
function freshness(last, now, failures) {
    validInstant(now);
    if (!Number.isInteger(failures) || failures < 0)
        throw new ContractError('Invalid failed-check count.');
    if (!last)
        return 'unknown';
    const age = validInstant(now) - validInstant(last);
    if (age < 0)
        return 'unknown';
    if (failures >= 2 || age > 72 * exports.HOURS)
        return 'stale';
    return age <= 24 * exports.HOURS ? 'fresh' : 'recent';
}
/** This is a client-side input guard, not a network-level SSRF defense. It never fetches. */
function normalizeURL(raw) {
    if (raw.length > 4096)
        throw new ContractError('The URL is too long.');
    let u;
    try {
        u = new URL(raw.trim());
    }
    catch {
        throw new ContractError('Paste a complete https:// product URL.');
    }
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password)
        throw new ContractError('Only public web URLs without embedded credentials are accepted.');
    const h = u.hostname.toLowerCase().replace(/\.$/, '');
    if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || !h.includes('.') || h.includes(':') || /^\d+(?:\.\d+){3}$/.test(h))
        throw new ContractError('Local and numeric network addresses are not accepted.');
    if (u.port && u.port !== '443' && u.port !== '80')
        throw new ContractError('Nonstandard ports are not accepted in this prototype.');
    const original = u.href;
    u.protocol = 'https:';
    u.port = '';
    u.hostname = h;
    const tracking = ['gclid', 'fbclid', 'msclkid', 'mc_cid', 'mc_eid'];
    for (const k of [...u.searchParams.keys()])
        if (k.toLowerCase().startsWith('utm_') || tracking.includes(k.toLowerCase()))
            u.searchParams.delete(k);
    u.searchParams.sort();
    // Unknown parameters and fragments can encode variant identity; they are deliberately preserved.
    return { original, canonical: u.href, domain: h.replace(/^www\./, ''), creator: /^(?:[^.]+\.)?(?:shopmy\.us|ltk\.app|shopltk\.com)$/.test(h) };
}
function localIdentity(retailer, product, variant) {
    if (![retailer, product, variant].every(s => typeof s === 'string' && s.trim()))
        throw new ContractError('Retailer, product and variant identity are required.');
    return JSON.stringify([retailer, product, variant]);
}
function latest(w) { return w.history.filter(o => o.accepted && o.variantKey === w.variantKey).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0] ?? null; }
function watchState(w, now) {
    if (w.lifecycle !== 'active')
        return w.lifecycle;
    if (w.tracking !== 'confirmed')
        return w.tracking;
    return freshness(latest(w)?.at ?? null, now, w.failures) === 'stale' ? 'stale' : 'watching';
}
function qualifies(input) {
    const bad = (reason) => ({ accepted: false, confidence: 'low', reason });
    if (input.price === null)
        return bad('Price is missing.');
    minor(input.price);
    if (!/^[A-Z]{3}$/.test(input.currency))
        return bad('Currency is missing or invalid.');
    if (!input.variantConfirmed || !input.contextMatches)
        return bad('Exact variant is not confirmed.');
    if (input.conflict)
        return bad('Source fields disagree.');
    if (input.previousCurrency && input.previousCurrency !== input.currency)
        return bad('Currency changed; recheck required.');
    if (input.previousPrice !== null) {
        minor(input.previousPrice);
        if ((input.previousPrice === 0 && input.price !== 0) || (input.previousPrice > 0 && Math.abs(input.price - input.previousPrice) > input.previousPrice * 0.7))
            return bad('Price moved more than 70%; review required.');
    }
    if (!['feed', 'structured_page', 'adapter', 'browser', 'manual'].includes(input.method))
        return bad('Unknown acquisition method.');
    return { accepted: true, confidence: ['feed', 'structured_page'].includes(input.method) ? 'high' : 'medium', reason: 'Passed Basket V1 observation validation for the supplied source context.' };
}
function evaluate(w, observation, now) {
    if (observation.price !== null)
        minor(observation.price);
    validInstant(observation.at);
    validInstant(now);
    if (!['in_stock', 'out_of_stock', 'preorder', 'backorder', 'unknown'].includes(observation.stock))
        throw new ContractError('Invalid stock state.');
    if (!observation.accepted || observation.confidence === 'low' || observation.price === null || w.lifecycle !== 'active' || w.tracking !== 'confirmed' || w.currency !== observation.currency || w.variantKey !== observation.variantKey || freshness(observation.at, now, 0) !== 'fresh' || (w.lastEvaluatedAt && Date.parse(observation.at) <= Date.parse(w.lastEvaluatedAt)))
        return { watch: w, event: null };
    const price = observation.price, reasons = [];
    if (w.floor !== null && w.anyDrop && price < w.floor)
        reasons.push('any_drop');
    if (w.target !== null && w.lastEvaluatedPrice !== null && w.lastEvaluatedPrice > w.target && price <= w.target)
        reasons.push('target');
    if (w.restock && w.lastEvaluatedStock === 'out_of_stock' && observation.stock === 'in_stock')
        reasons.push('restock');
    const watch = { ...w, lastEvaluatedAt: observation.at, lastEvaluatedPrice: price, lastEvaluatedStock: observation.stock, floor: w.floor === null ? price : w.floor };
    if (!reasons.length)
        return { watch, event: null };
    watch.floor = Math.min(price, w.floor ?? price);
    return { watch, event: { id: `event:${w.id}:${w.ruleVersion}:${observation.id}:${reasons.slice().sort().join('+')}`, kind: reasons.every(r => r === 'restock') ? 'stock' : 'price', subjectId: w.id, title: w.title, variant: w.variant, currency: observation.currency, stock: observation.stock, confidence: observation.confidence, observedAt: observation.at, body: reasons.includes('restock') ? 'Your selected variant returned to stock in the scenario.' : 'A new qualified price meets your saved rule.', at: now, reasons, evidenceIds: [observation.id], baseline: w.floor, price, ruleVersion: w.ruleVersion, delivery: 'preview', outcome: 'none', confirmedPrice: null } };
}
function reminderSchedule(item, now) {
    validInstant(now);
    validZone(item.zone);
    if (!Number.isInteger(item.scheduleRevision) || item.scheduleRevision < 1)
        throw new ContractError('Invalid reminder revision.');
    if (item.windows.some(n => !Number.isInteger(n) || n < 0 || n > 365) || new Set(item.windows).size !== item.windows.length)
        throw new ContractError('Use unique reminder windows between 0 and 365 days.');
    if (!item.expiry || item.status !== 'active' || item.muted)
        return [];
    const expiry = zonedInstant(shiftDate(item.expiry, 1), item.zone, 0);
    if (Date.parse(now) >= Date.parse(expiry))
        return [];
    const future = [], past = [];
    for (const window of [...item.windows].sort((a, b) => b - a)) {
        const at = zonedInstant(shiftDate(item.expiry, -window), item.zone, 9);
        if (Date.parse(at) >= Date.parse(expiry))
            continue;
        const row = { key: `${item.id}:${item.scheduleRevision}:${window}:preview`, window, at, catchUp: false, revision: item.scheduleRevision, itemId: item.id };
        (Date.parse(at) < Date.parse(now) ? past : future).push(row);
    }
    if (past.length) {
        const last = past.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
        future.unshift({ ...last, at: now, catchUp: true });
    }
    return future;
}
function updateWallet(item, patch) {
    const after = { ...item, ...patch, id: item.id, revision: item.revision + 1 };
    if (after.amount !== null)
        minor(after.amount);
    if (after.percent !== null && (!Number.isFinite(after.percent) || after.percent <= 0 || after.percent > 100))
        throw new ContractError('Percentage must be greater than zero and at most 100.');
    if (after.type === 'percent' ? (after.percent === null || after.amount !== null) : (after.amount === null || after.percent !== null))
        throw new ContractError('Choose either a monetary amount or a percentage for this value type.');
    if (after.expiry)
        dateKey(after.expiry);
    validZone(after.zone);
    if (!Array.isArray(after.windows) || after.windows.length > 16 || after.windows.some(n => !Number.isInteger(n) || n < 0 || n > 365) || new Set(after.windows).size !== after.windows.length)
        throw new ContractError('Use unique reminder days from 0 to 365, with at most 16 windows.');
    const changed = item.expiry !== after.expiry || item.zone !== after.zone || JSON.stringify(item.windows) !== JSON.stringify(after.windows);
    after.scheduleRevision = item.scheduleRevision + (changed ? 1 : 0);
    after.deliveredWindows = [...item.deliveredWindows];
    return after;
}
function quietNow(now, zone, enabled, start, end) {
    if (!enabled || start === end)
        return false;
    const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(new Date(now)));
    return start > end ? (hour >= start || hour < end) : (hour >= start && hour < end);
}
function safeSum(values) { return values.reduce((a, b) => minor(a + minor(b)), 0); }
function walletTotals(items, now) {
    const active = items.filter(i => i.status === 'active' && (daysToExpiry(i.expiry, now, i.zone) ?? 0) >= 0);
    // Coupons, percentage offers and unknown loyalty units are not pooled as owned dollars.
    const balances = active.filter(i => ['gift_card', 'credit', 'portal_credit'].includes(i.type));
    return { stored: safeSum(balances.map(i => i.amount ?? 0)), coupons: active.filter(i => ['percent', 'dollar_off'].includes(i.type)).length, expiring: active.filter(i => { const n = daysToExpiry(i.expiry, now, i.zone); return n !== null && n >= 0 && n <= 14; }).length };
}
function confirmedSavings(alerts) {
    // One current purchase assertion per watch. Later feedback replaces the previous assertion;
    // individual historical alert records remain inspectable, but cannot double-count an item.
    const byWatch = new Map();
    for (const a of alerts.filter(x => (x.kind === 'price' || x.kind === 'stock') && x.outcomeAt)) {
        const prev = byWatch.get(a.subjectId);
        if (!prev || Date.parse(a.outcomeAt) > Date.parse(prev.outcomeAt))
            byWatch.set(a.subjectId, a);
    }
    // Older exports predate outcomeAt; their latest event is a deterministic legacy fallback.
    for (const a of [...alerts].sort((x, y) => Date.parse(y.at) - Date.parse(x.at)))
        if (!byWatch.has(a.subjectId) && a.outcome === 'bought')
            byWatch.set(a.subjectId, a);
    return safeSum([...byWatch.values()].filter(a => a.outcome === 'bought' && a.confirmedPrice !== null && a.baseline !== null).map(a => Math.max(0, a.baseline - a.confirmedPrice)));
}
function escapeHTML(v) { return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
/** Sorting is a view; missing prices never manufacture savings and currencies are not converted. */
function sortWatches(watches, sort, now) {
    const key = (w) => { const p = latest(w)?.price; if (sort === 'drop')
        return p !== null && p !== undefined && w.baseline !== null ? w.baseline - p : null; if (sort === 'target')
        return p !== null && p !== undefined && w.target !== null ? Math.max(0, p - w.target) : null; return null; };
    return [...watches].sort((a, b) => {
        if (sort === 'retailer')
            return a.retailer.localeCompare(b.retailer) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
        if (sort === 'stale') {
            const rank = { stale: 0, unknown: 1, recent: 2, fresh: 3 };
            const x = freshness(latest(a)?.at ?? null, now, a.failures), y = freshness(latest(b)?.at ?? null, now, b.failures);
            return rank[x] - rank[y] || a.id.localeCompare(b.id);
        }
        if (sort === 'drop' || sort === 'target') {
            const x = key(a), y = key(b);
            if (x === null && y !== null)
                return 1;
            if (y === null && x !== null)
                return -1;
            if (x !== null && y !== null)
                return a.currency.localeCompare(b.currency) || (sort === 'drop' ? y - x : x - y) || a.id.localeCompare(b.id);
        }
        return Date.parse(b.addedAt) - Date.parse(a.addedAt) || a.id.localeCompare(b.id);
    });
}

},
"handoff":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseHandoff = parseHandoff;
function parseHandoff(hash) {
    if (!hash.startsWith('#capture='))
        return null;
    if (hash.length > 7000)
        throw new Error('Capture exceeds the input budget.');
    let x;
    try {
        x = JSON.parse(decodeURIComponent(hash.slice(9)));
    }
    catch {
        throw new Error('Invalid capture payload.');
    }
    if (!x || typeof x !== 'object' || Array.isArray(x))
        throw new Error('Invalid capture.');
    const p = x;
    if (Object.keys(p).some(k => !['version', 'url', 'title', 'variant', 'source'].includes(k)) || p.version !== 1 || p.source !== 'extension' || typeof p.url !== 'string' || p.url.length > 4096 || typeof p.title !== 'string' || p.title.length > 160 || typeof p.variant !== 'string' || p.variant.length > 200)
        throw new Error('Unsupported capture fields.');
    const u = new URL(p.url);
    if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443') || ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) || u.hostname.endsWith('.local'))
        throw new Error('Unsupported capture destination.');
    return p;
}

},
"ports":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PreviewOnlySink = exports.DisabledLiveSource = exports.MemoryWorkspaceRepository = exports.BrowserWorkspaceRepository = void 0;
const domain_1 = require("./domain");
const state_1 = require("./state");
class BrowserWorkspaceRepository {
    load() { const raw = localStorage.getItem(state_1.STORAGE_KEY); return raw === null ? null : (0, state_1.validateState)(JSON.parse(raw)); }
    save(s) { localStorage.setItem(state_1.STORAGE_KEY, JSON.stringify(s)); }
    clear() { localStorage.removeItem(state_1.STORAGE_KEY); }
}
exports.BrowserWorkspaceRepository = BrowserWorkspaceRepository;
class MemoryWorkspaceRepository {
    state = null;
    load() { return this.state ? structuredClone(this.state) : null; }
    save(s) { this.state = structuredClone(s); }
    clear() { this.state = null; }
}
exports.MemoryWorkspaceRepository = MemoryWorkspaceRepository;
class DisabledLiveSource {
    kind = 'live';
    qualified = false;
    async acquire(_url) { throw new domain_1.ContractError('Live acquisition is disabled in this deployment profile.'); }
}
exports.DisabledLiveSource = DisabledLiveSource;
class PreviewOnlySink {
    mode = 'preview';
    async send() { throw new domain_1.ContractError('This prototype renders previews; it never sends email.'); }
}
exports.PreviewOnlySink = PreviewOnlySink;

},
"real-data":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SALE_SEEDS = exports.PRODUCT_SEEDS = exports.RETAIL_SOURCES = exports.SOURCE_REVIEW_DATE = void 0;
/**
 * Source-backed prototype seed data.
 *
 * Nothing in this file is invented merchant inventory. Values are either:
 *  - founder-supplied Basket V1.2 baseline facts dated 2026-10-04, or
 *  - official retailer-page facts reviewed on 2026-10-05.
 *
 * Runtime /api/source and /api/resolve endpoints re-fetch supported official pages
 * only after explicit enabled/reviewed-host configuration; deployment alone does not enable them. A failed refresh must never mutate a
 * last-known source observation into a fresh one.
 */
exports.SOURCE_REVIEW_DATE = '2026-10-05';
exports.RETAIL_SOURCES = [
    { id: 'meshki', name: 'MESHKI', initials: 'M', domains: ['meshki.us'], family: 'F7', followed: false, member: false, homepage: 'https://www.meshki.us/' },
    { id: 'alo', name: 'Alo Yoga', initials: 'A', domains: ['aloyoga.com'], family: 'F7', followed: false, member: false, homepage: 'https://www.aloyoga.com/' },
    { id: 'vuori', name: 'Vuori', initials: 'V', domains: ['vuoriclothing.com'], family: 'F7', followed: false, member: false, homepage: 'https://vuoriclothing.com/' },
    { id: 'sephora', name: 'Sephora', initials: 'S', domains: ['sephora.com'], family: 'F7', followed: false, member: false, homepage: 'https://www.sephora.com/' },
    { id: 'banana', name: 'Banana Republic', initials: 'BR', domains: ['bananarepublic.gap.com'], family: 'F7', followed: false, member: false, homepage: 'https://bananarepublic.gap.com/' },
    { id: 'bloom', name: 'Bloomingdale\'s', initials: 'B', domains: ['bloomingdales.com'], family: 'F7', followed: false, member: false, homepage: 'https://www.bloomingdales.com/' },
    { id: 'nordstrom', name: 'Nordstrom', initials: 'N', domains: ['nordstrom.com'], family: 'F7', followed: false, member: false, homepage: 'https://www.nordstrom.com/' },
    { id: 'skims', name: 'SKIMS', initials: 'SK', domains: ['skims.com'], family: 'FS2', followed: false, member: false, homepage: 'https://skims.com/' },
    { id: 'schutz', name: 'Schutz', initials: 'SC', domains: ['schutz-shoes.com'], family: 'FS2', followed: false, member: false, homepage: 'https://schutz-shoes.com/' }
];
exports.PRODUCT_SEEDS = [
    {
        id: 'skims-cotton-jersey-ls-soot-s', retailerId: 'skims', retailer: 'SKIMS',
        title: 'Cotton Jersey Long Sleeve T-Shirt', variant: 'Soot · S', price: 5800, currency: 'USD', stock: 'in_stock',
        observedAt: '2026-10-04T19:00:00.000Z',
        url: 'https://skims.com/products/cotton-jersey-long-sleeve-t-shirt-soot', sourceClass: 'founder_prd',
        sourceNote: 'Basket V1.2 founder baseline: $58, Soot, size S, in stock on Oct 4, 2026. The official US product result also lists $58 and the S size option; a generic source response does not certify selected-size inventory.',
        imageUrl: 'https://skims.imgix.net/s/files/1/0259/5448/4284/files/AP-TSH-0647-SOT-LB-SKIMS-LOUNGEWEAR_0125-FR.webp?auto=format%2Ccompress&h=1200&q=75&v=1783027687&w=900',
        imageSource: 'SKIMS product CDN', liveSourceId: 'skims-shirt', currentEvidence: 'Founder baseline; official product page URL retained.'
    },
    {
        id: 'schutz-scarlett-black-8', retailerId: 'schutz', retailer: 'Schutz',
        title: 'Scarlett Sling Mid Sandal', variant: 'Black · US 8', price: 15800, currency: 'USD', stock: 'out_of_stock',
        observedAt: '2026-10-05T16:00:00.000Z',
        url: 'https://schutz-shoes.com/products/scarlett-sling-mid-patent-leather-sandal-p24-heel-height-mid-s2211800020005', sourceClass: 'official_page',
        sourceNote: 'Official Schutz page reviewed Oct 5, 2026: $158, Black, product page reports Sold out and lists US size 8 among size options. Basket still treats exact-size availability as source context, not an inference from the option list.',
        imageUrl: 'https://schutz-shoes.com/cdn/shop/files/S2211800020005_01_4c9b3722-fb7a-4371-95dc-6037dc4c4112.jpg?v=1729790449',
        imageSource: 'Schutz product CDN', liveSourceId: 'schutz-scarlett', currentEvidence: 'Official product page reviewed 2026-10-05.'
    },
    {
        id: 'nordstrom-schutz-scarlett-black-8', retailerId: 'nordstrom', retailer: 'Nordstrom',
        title: 'Schutz Scarlett Mid Slingback Sandal', variant: 'Black · US 8', price: 15800, currency: 'USD', stock: 'in_stock',
        observedAt: '2026-10-04T19:00:00.000Z',
        url: 'https://www.nordstrom.com/s/scarlett-mid-slingback-sandal-women/8349484?color=001&fashioncolor=Black', sourceClass: 'founder_prd',
        sourceNote: 'Basket V1.2 founder baseline: Nordstrom had the Black size 8 at $158 on Oct 4, 2026. The official Nordstrom listing reviewed in current search still shows $158 and Black as a color option; exact size-8 availability requires live revalidation.',
        imageUrl: 'https://schutz-shoes.com/cdn/shop/files/S2211800020005_01_4c9b3722-fb7a-4371-95dc-6037dc4c4112.jpg?v=1729790449',
        imageSource: 'Manufacturer product image (Schutz)', liveSourceId: 'nordstrom-scarlett', currentEvidence: 'Founder variant baseline + current official listing evidence.'
    }
];
exports.SALE_SEEDS = [
    {
        id: 'bloom-friends-family-2026-10', retailerId: 'bloom', title: 'Friends & Family', subtitle: '25% off a large selection + free shipping',
        terms: 'Official Bloomingdale\'s promotion page: 25% off qualifying Friends & Family items; 20% off select Designer Fine Jewelry, Cookware and Gadgets. Free standard shipping with no minimum during the event. Exclusions apply.',
        starts: '2026-09-22', ends: '2026-10-05', region: 'US', sourceUrl: 'https://www.bloomingdales.com/shop/coupons-sales-promotions?tagid=2665447_08_03', sourceLabel: 'Bloomingdale\'s official Sales & Promotions', checkedAt: '2026-10-05'
    },
    {
        id: 'sephora-point-multiplier-2026-10', retailerId: 'sephora', title: 'Point Multiplier Event', subtitle: 'Beauty Insider multipliers through Oct 7',
        terms: 'Official Sephora event page: use public code SAYPOINTS. Insider earns 2x, VIB 3x, Rouge 4x points; Sephora Collection earns 5x for Beauty Insiders during the event. Eligibility and terms apply.',
        starts: '2026-10-01', ends: '2026-10-07', region: 'US', sourceUrl: 'https://www.sephora.com/beauty/point-multiplier-event', sourceLabel: 'Sephora official Point Multiplier Event', checkedAt: '2026-10-05'
    },
    {
        id: 'nordstrom-clearance-2026-10', retailerId: 'nordstrom', title: 'Extra 20% Off Clearance', subtitle: 'Select women\'s clearance clothing and shoes',
        terms: 'Official Nordstrom terms: extra 20% off qualifying select women\'s clearance clothing and shoes, excluding full-price and designer clearance. Offer runs Oct 1, 9pm PT through Oct 5, 11:59pm PT; terms and exclusions apply.',
        starts: '2026-10-01', ends: '2026-10-05', region: 'US', sourceUrl: 'https://www.nordstrom.com/browse/customer-service/policy/promo-terms-conditions', sourceLabel: 'Nordstrom official Promotion Terms & Conditions', checkedAt: '2026-10-05'
    }
];
// Private founder wallet values and redeemable codes are not included in deployed seeds.

},
"state":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SCHEMA_VERSION = exports.STORAGE_KEY = exports.LEGACY_STORAGE_KEY = exports.INITIAL_TIME = void 0;
exports.makeWatch = makeWatch;
exports.makeWallet = makeWallet;
exports.initialState = initialState;
exports.observe = observe;
exports.checkFailed = checkFailed;
exports.runReminders = runReminders;
exports.dispatchHeld = dispatchHeld;
exports.digest = digest;
exports.command = command;
exports.validateState = validateState;
exports.exportEnvelope = exportEnvelope;
exports.importEnvelope = importEnvelope;
exports.watchIdentity = watchIdentity;
exports.importForPreview = importForPreview;
const domain_1 = require("./domain");
const real_data_1 = require("./real-data");
exports.INITIAL_TIME = '2026-10-05T19:00:00.000Z';
exports.LEGACY_STORAGE_KEY = 'basket.demonstrator.v1';
exports.STORAGE_KEY = 'shopping-home.drop.workspace.v2';
exports.SCHEMA_VERSION = 1;
function uid(state, prefix) { return `${prefix}-${Date.parse(state.now).toString(36)}-${state.revision}-${state.audit.length}-${state.alerts.length}`; }
function audit(s, action, subjectId, detail, requirements) { s.audit.unshift({ id: uid(s, 'audit'), at: s.now, action, subjectId, detail, requirementIds: requirements }); }
function makeWatch(id, retailer, retailerId, title, variant, price, art, url, now = exports.INITIAL_TIME, stock = 'in_stock', origin = 'scenario') {
    const at = new Date(Date.parse(now) - 2 * domain_1.HOURS).toISOString(), variantKey = variant.trim().toLowerCase();
    return { id, retailer, retailerId, title, url, originalURL: url, variant, variantKey, art, note: '', addedAt: now, lifecycle: 'active', tracking: price === null ? 'manual_only' : 'confirmed', baseline: price, floor: price, target: null, currency: 'USD', anyDrop: true, restock: true, ruleVersion: 1, failures: 0, history: price === null ? [] : [{ id: `${id}-initial`, at, price, currency: 'USD', stock, method: 'structured_page', confidence: 'high', accepted: true, reason: origin === 'scenario' ? 'Scenario baseline.' : 'Source-backed baseline; see source note.', variantKey, origin }], lastEvaluatedAt: price === null ? null : at, lastEvaluatedPrice: price, lastEvaluatedStock: price === null ? 'unknown' : stock };
}
function makeWallet(id, retailer, title, type, amount, percent, expiry, terms = 'Manual value; eligibility and balance are not automatically verified in V1.') {
    return { id, retailer, title, type, amount, percent, expiry, zone: 'America/Los_Angeles', terms, status: 'active', muted: false, windows: [14, 7, 3, 1], revision: 1, scheduleRevision: 1, deliveredWindows: [], hasDemoCode: false, adjustments: [] };
}
function initialState() {
    const retailers = real_data_1.RETAIL_SOURCES.map(r => ({ id: r.id, name: r.name, initials: r.initials, followed: false, member: false, killed: false, family: r.family, liveQualification: (real_data_1.PRODUCT_SEEDS.some(p => p.retailerId === r.id) || real_data_1.SALE_SEEDS.some(x => x.retailerId === r.id) ? 'refreshable' : 'not_assessed'), domains: r.domains, homepage: r.homepage, card: undefined }));
    const watches = real_data_1.PRODUCT_SEEDS.map((p, i) => {
        const w = makeWatch(`w-${p.id}`, p.retailer, p.retailerId, p.title, p.variant, p.price, i === 0 ? 'shirt' : 'shoe', p.url, exports.INITIAL_TIME, p.stock, p.sourceClass === 'official_page' ? 'source' : 'founder_prd');
        w.imageUrl = p.imageUrl;
        w.imageSource = p.imageSource;
        w.liveSourceId = p.liveSourceId;
        w.sourceNote = p.sourceNote;
        const obs = w.history[0];
        if (obs) {
            obs.at = p.observedAt;
            obs.sourceUrl = p.url;
            obs.sourceCheckedAt = p.sourceClass === 'official_page' ? '2026-10-05' : '2026-10-04';
            obs.reason = p.sourceNote;
        }
        w.addedAt = '2026-10-04T19:00:00.000Z';
        w.lastEvaluatedAt = p.observedAt;
        w.lastEvaluatedPrice = p.price;
        w.lastEvaluatedStock = 'unknown';
        // Historical source reports are reference evidence, not a current exact-variant qualification.
        w.tracking = 'manual_only';
        w.baseline = null;
        w.floor = null;
        w.lastEvaluatedAt = null;
        w.lastEvaluatedPrice = null;
        if (obs) {
            obs.accepted = false;
            obs.confidence = 'low';
            obs.stock = 'unknown';
            obs.reason = 'Historical source report only; current exact-variant inventory and price are not qualified. ' + p.sourceNote;
        }
        return w;
    });
    const wallet = [];
    const sales = real_data_1.SALE_SEEDS.map(x => ({ id: x.id, retailerId: x.retailerId, title: x.title, subtitle: x.subtitle, terms: x.terms, starts: x.starts, ends: x.ends, region: x.region, verified: false, major: true, sourceIds: [x.sourceUrl], sourceUrl: x.sourceUrl, sourceLabel: x.sourceLabel, checkedAt: x.checkedAt }));
    const s = { version: 1, revision: 0, now: exports.INITIAL_TIME, retailers, watches, wallet, sales, alerts: [], audit: [], settings: { timezone: 'America/Los_Angeles', density: 'comfortable', sort: 'recent', quietStart: 22, quietEnd: 8, quietEnabled: true }, saleEpisodeKeys: [] };
    audit(s, 'source.seeded', 'workspace', 'Loaded dated public source references. No personal memberships, card or wallet value is assigned to the viewer. No live monitoring is scheduled.', ['G1', 'G2', 'WL-01', 'RS-01', 'WA-01']);
    return s;
}
function observe(s, id, input) {
    const state = structuredClone(s), idx = state.watches.findIndex(w => w.id === id), w = state.watches[idx];
    if (!w)
        throw new domain_1.ContractError('Watch not found.');
    const retailer = state.retailers.find(r => r.id === w.retailerId);
    if (retailer?.killed || w.lifecycle !== 'active') {
        audit(state, 'check.suppressed', id, retailer?.killed ? 'Source kill switch is active.' : 'Watch is not active.', ['OP-01', 'WL-05']);
        return state;
    }
    const prev = (0, domain_1.latest)(w), at = input.at ?? new Date(Math.max(Date.parse(state.now), Date.parse(prev?.at ?? state.now)) + 1000).toISOString();
    if (!input.at)
        state.now = at;
    (0, domain_1.validInstant)(at);
    const method = input.method ?? 'structured_page';
    const q = (0, domain_1.qualifies)({ price: input.price, currency: input.currency ?? 'USD', variantConfirmed: w.tracking === 'confirmed', contextMatches: !input.wrongVariant, conflict: !!input.conflict, method, previousPrice: prev?.price ?? null, previousCurrency: prev?.currency });
    if (Date.parse(at) > Date.parse(state.now) + 5 * 60_000) {
        q.accepted = false;
        q.confidence = 'low';
        q.reason = 'Future-dated evidence is quarantined.';
    }
    const obs = { id: input.id ?? uid(state, 'obs'), at, price: input.price, currency: input.currency ?? 'USD', stock: input.stock, method, ...q, variantKey: input.wrongVariant ? 'different-variant' : w.variantKey, origin: input.origin ?? 'scenario', sourceUrl: input.sourceUrl, sourceCheckedAt: input.sourceCheckedAt };
    if (w.history.some(o => o.id === obs.id)) {
        audit(state, 'observation.duplicate', id, 'Repeated observation ID ignored.', ['OP-04']);
        return state;
    }
    const next = { ...w, history: [...w.history, obs], failures: q.accepted && (!prev || Date.parse(at) > Date.parse(prev.at)) ? 0 : w.failures };
    const result = (0, domain_1.evaluate)(next, obs, state.now);
    state.watches[idx] = result.watch;
    if (result.event && !state.alerts.some(a => a.id === result.event.id)) {
        result.event.delivery = (0, domain_1.quietNow)(state.now, state.settings.timezone, state.settings.quietEnabled, state.settings.quietStart, state.settings.quietEnd) ? 'held' : 'preview';
        state.alerts.unshift(result.event);
    }
    audit(state, q.accepted ? 'observation.accepted' : 'observation.quarantined', id, q.reason + (result.event ? ` Event reasons: ${result.event.reasons.join(', ')}.` : ' No new alert episode.'), ['PE-02', 'PE-03', 'PE-04', 'OP-04']);
    return state;
}
function checkFailed(s, id) {
    const state = structuredClone(s), w = state.watches.find(x => x.id === id);
    if (!w)
        throw new domain_1.ContractError('Watch not found.');
    w.failures++;
    audit(state, 'check.failed', id, 'Simulated source failure; last accepted value retained.', ['PE-06']);
    return state;
}
function runReminders(s) {
    const state = structuredClone(s);
    for (const item of state.wallet) {
        for (const job of (0, domain_1.reminderSchedule)(item, state.now)) {
            if (Date.parse(job.at) > Date.parse(state.now) || item.deliveredWindows.includes(job.key))
                continue;
            item.deliveredWindows.push(job.key);
            const event = { id: `reminder:${job.key}`, kind: 'wallet', subjectId: item.id, title: item.title, body: `${item.retailer}: value is valid through ${item.expiry}. ${job.window}-day window${job.catchUp ? ' (catch-up)' : ''}.`, at: state.now, reasons: ['wallet_expiry'], evidenceIds: [`${item.id}:schedule-${item.scheduleRevision}`], baseline: null, price: null, ruleVersion: item.scheduleRevision, delivery: (0, domain_1.quietNow)(state.now, state.settings.timezone, state.settings.quietEnabled, state.settings.quietStart, state.settings.quietEnd) ? 'held' : 'preview', outcome: 'none', confirmedPrice: null, windowDays: job.window };
            if (!state.alerts.some(a => a.id === event.id))
                state.alerts.unshift(event);
            audit(state, 'reminder.preview', item.id, `Preview generated for window ${job.window}; no email sent.`, ['WA-02', 'OP-04']);
        }
    }
    return state;
}
function dispatchHeld(s) {
    const state = structuredClone(s);
    if ((0, domain_1.quietNow)(state.now, state.settings.timezone, state.settings.quietEnabled, state.settings.quietStart, state.settings.quietEnd))
        return state;
    for (const a of state.alerts.filter(x => x.delivery === 'held')) {
        let eligible = false;
        if (a.kind === 'wallet') {
            const w = state.wallet.find(x => x.id === a.subjectId);
            eligible = !!w && w.scheduleRevision === a.ruleVersion && w.status === 'active' && !w.muted && w.expiry !== null && ((0, domain_1.daysToExpiry)(w.expiry, state.now, w.zone) ?? -1) >= 0;
        }
        else if (a.kind === 'price' || a.kind === 'stock') {
            const w = state.watches.find(x => x.id === a.subjectId), o = w ? (0, domain_1.latest)(w) : null;
            eligible = !!w && w.lifecycle === 'active' && w.ruleVersion === a.ruleVersion && w.tracking === 'confirmed' && !!o && o.price !== null && a.price !== null && o.price <= a.price && (0, domain_1.freshness)(o.at, state.now, w.failures) === 'fresh' && !state.retailers.find(r => r.id === w.retailerId)?.killed && (!a.reasons.includes('restock') || o.stock === 'in_stock');
        }
        else {
            const sale = state.sales.find(x => x.id === a.subjectId);
            eligible = !!sale && sale.verified && sale.major && !!state.retailers.find(r => r.id === sale.retailerId && r.followed && !r.killed) && (!sale.ends || sale.ends >= localDateSafe(state));
        }
        a.delivery = eligible ? 'preview' : 'dismissed';
        audit(state, eligible ? 'delivery.preview' : 'delivery.suppressed', a.id, eligible ? 'Quiet hours ended; trigger revalidated for preview.' : 'Trigger no longer valid; delayed preview suppressed.', ['OP-04', 'WA-03']);
    }
    return state;
}
function localDateSafe(s) { return new Intl.DateTimeFormat('sv-SE', { timeZone: s.settings.timezone }).format(new Date(s.now)); }
function digest(s) {
    const state = structuredClone(s), day = localDateSafe(state);
    for (const sale of state.sales) {
        const r = state.retailers.find(x => x.id === sale.retailerId), key = `sale:${sale.id}:${sale.starts}`;
        if (!r?.followed || r.killed || !sale.verified || !sale.major || sale.starts > day || (sale.ends && sale.ends < day) || state.saleEpisodeKeys.includes(key))
            continue;
        state.saleEpisodeKeys.push(key);
        state.alerts.unshift({ id: key, kind: 'sale', subjectId: sale.id, title: sale.title, body: `${r.name}. ${sale.terms}`, at: state.now, reasons: ['major_sale'], evidenceIds: sale.sourceIds, baseline: null, price: null, ruleVersion: 1, delivery: 'preview', outcome: 'none', confirmedPrice: null });
        audit(state, 'sale.digest', sale.id, 'Source-backed retailer event added once; no inbox connection or email send.', ['RS-02', 'RS-03', 'RS-04']);
    }
    return state;
}
function command(s, c) {
    let state = structuredClone(s);
    if (c.type === 'observe')
        state = observe(state, c.id, c.input);
    else if (c.type === 'fail')
        state = checkFailed(state, c.id);
    else if (c.type === 'time') {
        if (!Number.isInteger(c.hours) || c.hours < 0 || c.hours > 24 * 365)
            throw new domain_1.ContractError('Advance between zero and 365 days.');
        state.now = new Date(Date.parse(state.now) + c.hours * domain_1.HOURS).toISOString();
        state = runReminders(state);
        state = dispatchHeld(state);
        audit(state, 'clock.advanced', 'workspace', `Demonstration clock advanced ${c.hours} hours. No background scheduler is running.`, ['WA-02']);
    }
    else if (c.type === 'reminders')
        state = runReminders(state);
    else if (c.type === 'dispatch')
        state = dispatchHeld(state);
    else if (c.type === 'digest')
        state = digest(state);
    else if (c.type === 'capture') {
        const ref = (0, domain_1.normalizeURL)(c.url);
        if (!c.title.trim())
            throw new domain_1.ContractError('Give this saved link a title.');
        const variant = c.variant.trim() || 'Not confirmed', variantKey = variant.toLowerCase();
        const existing = state.watches.find(w => w.url === ref.canonical && w.variantKey === variantKey);
        if (existing)
            throw new domain_1.ContractError(`Already saved: ${existing.title}. Edit the existing item instead.`);
        const retailer = state.retailers.find(r => r.domains?.some(d => ref.domain === d || ref.domain.endsWith('.' + d)) || r.id === ref.domain.split('.')[0]);
        const w = makeWatch(uid(state, 'watch'), retailer?.name ?? ref.domain, retailer?.id ?? ref.domain, c.title.trim().slice(0, 160), variant, null, 'link', ref.canonical, state.now, 'unknown');
        w.originalURL = c.originalURL ? (0, domain_1.normalizeURL)(c.originalURL).original : ref.original;
        w.note = c.note.slice(0, 1000);
        w.target = (0, domain_1.parseMoney)(c.target, true);
        w.tracking = ref.creator ? 'needs_confirmation' : 'manual_only';
        state.watches.unshift(w);
        audit(state, 'capture.saved', w.id, ref.creator ? 'Creator link retained. Network resolution unavailable; paste the direct product URL when available.' : 'Link saved locally; no live extraction or monitoring promised.', ['SF-04', 'SF-06', 'SF-07']);
    }
    else if (c.type === 'watch.patch') {
        const idx = state.watches.findIndex(w => w.id === c.id), before = state.watches[idx];
        if (!before)
            throw new domain_1.ContractError('Watch not found.');
        const allowed = {};
        for (const k of ['title', 'variant', 'target', 'note', 'lifecycle', 'anyDrop', 'restock'])
            if (c.patch[k] !== undefined)
                Object.assign(allowed, { [k]: c.patch[k] });
        if (allowed.target !== undefined && allowed.target !== null)
            (0, domain_1.minor)(allowed.target);
        const after = { ...before, ...allowed };
        if (!after.title.trim() || !after.variant.trim())
            throw new domain_1.ContractError('Title and selected variant cannot be empty.');
        if (after.variant !== before.variant) {
            after.variantKey = after.variant.trim().toLowerCase();
            after.tracking = 'needs_confirmation';
            after.baseline = null;
            after.floor = null;
            after.lastEvaluatedAt = null;
            after.lastEvaluatedPrice = null;
            after.lastEvaluatedStock = 'unknown';
        }
        if (after.variant !== before.variant || after.target !== before.target || after.anyDrop !== before.anyDrop || after.restock !== before.restock) {
            after.ruleVersion++;
            if (after.variant === before.variant) {
                after.floor = (0, domain_1.latest)(before)?.price ?? null;
                after.lastEvaluatedPrice = (0, domain_1.latest)(before)?.price ?? null;
            }
        }
        state.watches[idx] = after;
        audit(state, 'watch.updated', c.id, 'User intent updated. Variant changes require new source evidence.', ['WL-03', 'WL-05', 'SF-05']);
    }
    else if (c.type === 'watch.delete') {
        state.watches = state.watches.filter(w => w.id !== c.id);
        state.alerts = state.alerts.filter(a => a.subjectId !== c.id);
        state.audit = state.audit.filter(a => a.subjectId !== c.id);
        audit(state, 'watch.deleted', 'workspace', 'A local watch and its related local evidence were deleted.', ['WL-05']);
    }
    else if (c.type === 'wallet.save') {
        const before = c.id ? state.wallet.find(w => w.id === c.id) : undefined;
        if (c.id && !before)
            throw new domain_1.ContractError('Wallet item not found.');
        const base = before ?? makeWallet(uid(state, 'value'), '', '', c.patch.type ?? 'credit', 0, null, null);
        const after = (0, domain_1.updateWallet)(base, c.patch);
        if (!after.title.trim() || !after.retailer.trim())
            throw new domain_1.ContractError('Retailer and title are required.');
        if (before && before.amount !== after.amount)
            after.adjustments = [...before.adjustments, { at: state.now, before: before.amount, after: after.amount, reason: 'User edited the recorded balance; not merchant-verified.' }];
        if (before)
            state.wallet[state.wallet.indexOf(before)] = after;
        else
            state.wallet.unshift(after);
        audit(state, 'wallet.updated', after.id, 'Manual value saved; no balance or product-eligibility verification.', ['WA-01', 'WA-02', 'WA-04']);
    }
    else if (c.type === 'wallet.delete') {
        state.wallet = state.wallet.filter(w => w.id !== c.id);
        state.alerts = state.alerts.filter(a => a.subjectId !== c.id);
        state.audit = state.audit.filter(a => a.subjectId !== c.id);
        audit(state, 'wallet.deleted', 'workspace', 'Local value, reminders and related evidence deleted.', ['WA-03', 'WA-05']);
    }
    else if (c.type === 'wallet.use') {
        const w = state.wallet.find(w => w.id === c.id);
        if (!w)
            throw new domain_1.ContractError('Wallet entry not found.');
        (0, domain_1.minor)(c.amount);
        if (w.type === 'percent' || w.amount === null)
            throw new domain_1.ContractError('Mark this percentage offer used instead.');
        if (c.amount <= 0 || c.amount > w.amount)
            throw new domain_1.ContractError('Usage must be greater than zero and no more than the recorded balance.');
        const before = w.amount;
        w.amount -= c.amount;
        w.revision++;
        w.adjustments.push({ at: state.now, before, after: w.amount, reason: 'User-recorded partial use; not merchant-verified.' });
        if (w.amount === 0)
            w.status = 'used';
        audit(state, 'wallet.used', c.id, 'Recorded existing value consumed, not a new discount.', ['WA-03']);
    }
    else if (c.type === 'retailer.toggle') {
        const r = state.retailers.find(r => r.id === c.id);
        if (!r)
            throw new domain_1.ContractError('Retailer not found.');
        r[c.field] = !r[c.field];
        audit(state, `retailer.${c.field}`, c.id, `${c.field} is now ${r[c.field]}. Demo control only.`, [c.field === 'killed' ? 'OP-01' : 'WL-06']);
    }
    else if (c.type === 'alert.dismiss') {
        const a = state.alerts.find(a => a.id === c.id);
        if (a)
            a.delivery = 'dismissed';
    }
    else if (c.type === 'alert.outcome') {
        const a = state.alerts.find(a => a.id === c.id);
        if (!a)
            throw new domain_1.ContractError('Event not found.');
        if (c.outcome === 'bought' && a.kind !== 'price' && a.kind !== 'stock')
            throw new domain_1.ContractError('Confirm a purchase from an item event.');
        if (c.outcome === 'bought') {
            if (c.price === undefined)
                throw new domain_1.ContractError('Confirm the item price you paid.');
            (0, domain_1.minor)(c.price);
            a.confirmedPrice = c.price;
            const w = state.watches.find(w => w.id === a.subjectId);
            if (w)
                w.lifecycle = 'bought';
        }
        else
            a.confirmedPrice = null;
        state.now = new Date(Date.parse(state.now) + 1000).toISOString();
        a.outcomeAt = state.now;
        a.outcome = c.outcome;
        audit(state, 'outcome.recorded', a.subjectId, `${c.outcome}; self-reported, not an observed transaction.`, ['WL-05']);
    }
    else if (c.type === 'settings') {
        const next = { ...state.settings, ...c.patch };
        (0, domain_1.validZone)(next.timezone);
        if (![next.quietStart, next.quietEnd].every(v => Number.isInteger(v) && v >= 0 && v <= 23))
            throw new domain_1.ContractError('Quiet hours must be 0–23.');
        state.settings = next;
        audit(state, 'preferences.updated', 'workspace', 'Preferences changed; existing value entries retain their own expiry timezone.', ['WA-02', 'WL-02']);
    }
    else if (c.type === 'report') {
        if (!state.watches.some(w => w.id === c.id))
            throw new domain_1.ContractError('Watch not found.');
        audit(state, 'support.report', c.id, c.reason.slice(0, 200), ['OP-02']);
    }
    else if (c.type === 'review') {
        const w = state.watches.find(w => w.id === c.id), old = w?.history.find(o => o.id === c.observationId);
        if (!w || !old || old.accepted || old.price === null || old.variantKey !== w.variantKey || old.currency !== w.currency || w.tracking !== 'confirmed' || !c.reason.trim())
            throw new domain_1.ContractError('A same-variant quarantined record and explicit review reason are required.');
        // Synthetic review changes evidence class, never edits the original receipt.
        const o = { ...old, id: uid(state, 'correction'), at: new Date(Date.parse(state.now) + 1000).toISOString(), accepted: true, confidence: 'medium', method: 'manual', correctionOf: old.id, reason: `DEMO reviewer corroboration: ${c.reason.slice(0, 200)}` };
        state.now = o.at;
        w.history.push(o);
        w.failures = 0;
        const r = (0, domain_1.evaluate)(w, o, state.now);
        state.watches[state.watches.indexOf(w)] = r.watch;
        if (r.event) {
            r.event.delivery = (0, domain_1.quietNow)(state.now, state.settings.timezone, state.settings.quietEnabled, state.settings.quietStart, state.settings.quietEnd) ? 'held' : 'preview';
            state.alerts.unshift(r.event);
        }
        audit(state, 'observation.corrected', c.id, 'New correction appended. Original rejected receipt remains. Not a production permission or identity override.', ['OP-02']);
    }
    else if (c.type === 'scenario') {
        const id = uid(state, 'scenario'), w = makeWatch(id, 'Scenario lab', 'scenario', 'Rule lab · $120 item', 'Blue · M', 12000, 'shirt', 'https://example.invalid/basket-rule-lab', state.now, c.name === 'restock' ? 'out_of_stock' : 'in_stock', 'scenario');
        state.watches.unshift(w);
        if (c.name === 'drops')
            for (const price of [11000, 11000, 10500])
                state = observe(state, id, { price, stock: 'in_stock' });
        if (c.name === 'bounce')
            for (const price of [10000, 11000, 10000])
                state = observe(state, id, { price, stock: 'in_stock' });
        if (c.name === 'anomaly')
            for (const price of [1000, 11900])
                state = observe(state, id, { price, stock: 'in_stock' });
        if (c.name === 'restock')
            for (let i = 0; i < 2; i++)
                state = observe(state, id, { price: 12000, stock: 'in_stock' });
        audit(state, 'scenario.completed', id, `Scenario ${c.name} executed using the same core rules as the shopper UI.`, ['PE-04', 'OP-04']);
    }
    state.revision = s.revision + 1;
    return state;
}
/** Validate persisted/imported data before it can drive rule execution or rendering. */
function validateState(raw) {
    if (!raw || typeof raw !== 'object')
        throw new domain_1.ContractError('Invalid workspace file.');
    const s = raw;
    if (s.version !== 1 || !Number.isSafeInteger(s.revision) || s.revision < 0)
        throw new domain_1.ContractError('Unsupported workspace version.');
    (0, domain_1.validInstant)(s.now);
    for (const k of ['watches', 'wallet', 'alerts', 'audit', 'sales', 'retailers', 'saleEpisodeKeys'])
        if (!Array.isArray(s[k]) || s[k].length > 5000)
            throw new domain_1.ContractError('Invalid or oversized workspace collection.');
    if (!s.settings || !['comfortable', 'compact'].includes(s.settings.density) || typeof s.settings.sort !== 'string')
        throw new domain_1.ContractError('Invalid settings.');
    (0, domain_1.validZone)(s.settings.timezone);
    for (const h of [s.settings.quietStart, s.settings.quietEnd])
        if (!Number.isInteger(h) || h < 0 || h > 23)
            throw new domain_1.ContractError('Invalid quiet hours.');
    const ids = new Set();
    const str = (v, max = 4096) => { if (typeof v !== 'string' || v.length > max)
        throw new domain_1.ContractError('Invalid text field.'); };
    for (const w of s.watches) {
        str(w.id, 200);
        if (ids.has(w.id))
            throw new domain_1.ContractError('Duplicate watch ID.');
        ids.add(w.id);
        for (const k of ['retailer', 'retailerId', 'title', 'variant', 'variantKey', 'art', 'note', 'originalURL'])
            str(w[k]);
        (0, domain_1.normalizeURL)(w.url);
        for (const u of [w.url, w.originalURL, w.imageUrl])
            if (u !== undefined)
                (0, domain_1.normalizeURL)(u);
        (0, domain_1.validInstant)(w.addedAt);
        if (w.lastEvaluatedAt)
            (0, domain_1.validInstant)(w.lastEvaluatedAt);
        for (const v of [w.baseline, w.floor, w.target, w.lastEvaluatedPrice])
            if (v !== null)
                (0, domain_1.minor)(v);
        if (!/^[A-Z]{3}$/.test(w.currency) || !['active', 'paused', 'archived', 'bought', 'not_interested'].includes(w.lifecycle) || !['confirmed', 'needs_confirmation', 'manual_only'].includes(w.tracking) || !Number.isInteger(w.ruleVersion) || w.ruleVersion < 1 || !Number.isInteger(w.failures) || w.failures < 0 || !Array.isArray(w.history) || w.history.length > 5000)
            throw new domain_1.ContractError('Invalid watch.');
        if (typeof w.anyDrop !== 'boolean' || typeof w.restock !== 'boolean')
            throw new domain_1.ContractError('Invalid watch rules.');
        for (const o of w.history) {
            for (const u of [o.sourceUrl])
                if (u !== undefined)
                    (0, domain_1.normalizeURL)(u);
            str(o.id, 200);
            (0, domain_1.validInstant)(o.at);
            if (o.price !== null)
                (0, domain_1.minor)(o.price);
            str(o.reason);
            str(o.variantKey);
            if (!['high', 'medium', 'low'].includes(o.confidence) || typeof o.accepted !== 'boolean' || !['source', 'founder_prd', 'user', 'scenario'].includes(o.origin) || !['in_stock', 'out_of_stock', 'preorder', 'backorder', 'unknown'].includes(o.stock))
                throw new domain_1.ContractError('Invalid observation.');
        }
    }
    for (const item of s.wallet) {
        for (const k of ['id', 'retailer', 'title', 'terms'])
            str(item[k]);
        if (!['credit', 'percent', 'dollar_off', 'gift_card', 'portal_credit', 'loyalty'].includes(item.type) || !['active', 'used', 'archived'].includes(item.status) || !Array.isArray(item.adjustments) || !Array.isArray(item.deliveredWindows))
            throw new domain_1.ContractError('Invalid Wallet entry.');
        (0, domain_1.updateWallet)(item, {});
        (0, domain_1.reminderSchedule)(item, s.now);
    }
    for (const a of s.alerts) {
        for (const k of ['id', 'title', 'body', 'subjectId'])
            str(a[k]);
        (0, domain_1.validInstant)(a.at);
        if (a.outcomeAt)
            (0, domain_1.validInstant)(a.outcomeAt);
        for (const v of [a.price, a.baseline, a.confirmedPrice])
            if (v !== null)
                (0, domain_1.minor)(v);
        if (!Array.isArray(a.reasons) || !Array.isArray(a.evidenceIds) || !['price', 'stock', 'wallet', 'sale'].includes(a.kind) || !['preview', 'held', 'dismissed'].includes(a.delivery) || !['none', 'useful', 'not_useful', 'bought'].includes(a.outcome))
            throw new domain_1.ContractError('Invalid event.');
        a.reasons.forEach(v => str(v));
        a.evidenceIds.forEach(v => str(v));
    }
    for (const r of s.retailers) {
        if (r.homepage !== undefined)
            (0, domain_1.normalizeURL)(r.homepage);
        str(r.id);
        str(r.name);
        str(r.initials);
        for (const k of ['followed', 'member', 'killed'])
            if (typeof r[k] !== 'boolean')
                throw new domain_1.ContractError('Invalid retailer flags.');
    }
    for (const sale of s.sales) {
        for (const k of ['id', 'retailerId', 'title', 'subtitle', 'terms', 'region'])
            str(sale[k]);
        (0, domain_1.dateKey)(sale.starts);
        if (sale.ends)
            (0, domain_1.dateKey)(sale.ends);
        if (!Array.isArray(sale.sourceIds))
            throw new domain_1.ContractError('Invalid sale evidence.');
        sale.sourceIds.forEach(u => (0, domain_1.normalizeURL)(u));
        if (sale.sourceUrl)
            (0, domain_1.normalizeURL)(sale.sourceUrl);
    }
    for (const a of s.audit) {
        for (const k of ['id', 'action', 'subjectId', 'detail'])
            str(a[k]);
        (0, domain_1.validInstant)(a.at);
        if (!Array.isArray(a.requirementIds))
            throw new domain_1.ContractError('Invalid audit record.');
    }
    return structuredClone(s);
}
function exportEnvelope(s) { return { format: 'basket-demo-export', profile: domain_1.PROTOTYPE_PROFILE, exportedAt: new Date().toISOString(), warning: 'Local demonstration data; not encrypted. No real coupon secrets belong in this file.', workspace: s }; }
function importEnvelope(raw) { if (!raw || typeof raw !== 'object' || raw.format !== 'basket-demo-export')
    throw new domain_1.ContractError('Choose a Basket demonstration export.'); return validateState(raw.workspace); }
function watchIdentity(w) { return (0, domain_1.localIdentity)(w.retailerId, w.url, w.variantKey); }
/** Consumer import never upgrades foreign data into verified market evidence or monitoring. */
function importForPreview(raw) {
    const s = importEnvelope(raw);
    s.now = new Date().toISOString();
    s.revision++;
    for (const w of s.watches) {
        w.tracking = 'manual_only';
        w.baseline = null;
        w.floor = null;
        w.lastEvaluatedAt = null;
        w.lastEvaluatedPrice = null;
        w.lastEvaluatedStock = 'unknown';
        for (const o of w.history) {
            o.accepted = false;
            o.confidence = 'low';
            o.reason = 'Imported reference; requalification required. ' + o.reason;
        }
    }
    for (const sale of s.sales)
        sale.verified = false;
    for (const a of s.alerts)
        a.delivery = 'dismissed';
    audit(s, 'workspace.import-reviewed', 'workspace', 'Explicit user import; retains manual values and history as references, disables inherited tracking and old notifications.', ['SH-OPS-MIG-001']);
    return s;
}

}};const cache={};function require(id){id=id.replace(/^\.\//,'').replace(/\.js$/,'');if(cache[id])return cache[id].exports;if(!modules[id])throw new Error('Missing module '+id);const module={exports:{}};cache[id]=module;modules[id](module,module.exports,require);return module.exports;}require("app");})();
