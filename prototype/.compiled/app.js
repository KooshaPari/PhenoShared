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
