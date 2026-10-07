/* Shopping Home drop-1.3.0-33e033104031 */
(function(){'use strict';const modules={"build-meta":function(module,exports,require){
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
"project":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const build_meta_1 = require("./build-meta");
const trace_1 = require("./trace");
const verification_1 = require("./verification");
const real_data_1 = require("./real-data");
const root = document.getElementById('project-app');
const esc = (s) => String(s ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
const tests = (0, verification_1.runChecks)();
let filter = 'all';
let query = '';
let selected = trace_1.TRACE[0]?.id ?? '';
const grounding = {
    SF: 'Basket V1.2 p.9 + controlled URL/redirect policy; Chrome activeTab/user-gesture boundary applies to extension capture.',
    WL: 'Basket V1.2 p.10 + V1 retailer-local identity model on p.12.',
    WA: 'Basket V1.2 p.11; private wallet codes remain private and are not embedded in the consumer build.',
    PE: 'Basket V1.2 p.13; source waterfall is feed → page structured data → adapter → isolated rendering.',
    RS: 'Basket V1.2 p.14; publisher promotion contracts and official retailer promotion pages are acquisition candidates.',
    OP: 'Basket V1.2 p.15; operator authority is project-side and separate from shopper authority.',
    BP: 'Basket V1.2 pp.6–7; explicit V2 boundary, not implemented in the V1 shopper app.',
    GE: 'Basket V1.2 p.7; explicit V2 Genie boundary, not implemented in the V1 shopper app.'
};
function status(r) { const ids = r.verificationIds; const linked = tests.filter(t => ids.includes(t.id)); if (!r.demoImplemented)
    return 'specified'; if (ids.length && linked.length === ids.length && linked.every(t => t.passed))
    return 'verified-offline'; return 'implemented'; }
function chain(r) {
    const ids = r.verificationIds;
    const linked = tests.filter(t => ids.includes(t.id));
    const pfx = r.id.split('-')[0];
    return `<section class="trace-chain">
 <div class="chain-step"><span>1 · Human intent</span><strong>${esc(trace_1.TRACE_INTENT.statement)}</strong><small>${esc(trace_1.TRACE_INTENT.source)}</small></div>
 <div class="chain-arrow">→</div>
 <div class="chain-step"><span>2 · Interpreted intent</span><strong>${esc(r.interpretation)}</strong><small>${esc(r.decisionStatus)}</small></div>
 <div class="chain-arrow">→</div>
 <div class="chain-step"><span>3 · Requirement</span><strong>${esc(r.id)} · ${esc(r.requirement)}</strong><small>${esc(r.source)}</small></div>
 <div class="chain-arrow">→</div>
 <div class="chain-step"><span>4 · Grounding</span><strong>${esc(grounding[pfx] ?? r.source)}</strong><small>Research supports the implementation boundary; it does not replace the source requirement.</small></div>
 <div class="chain-arrow">→</div>
 <div class="chain-step"><span>5 · Verifier</span><strong>${ids.length ? ids.map(esc).join(' · ') : 'No executable verifier linked yet'}</strong><small>${linked.length ? `${linked.filter(t => t.passed).length}/${linked.length} linked checks pass in this build` : 'No linked execution evidence'}</small></div>
 <div class="chain-arrow">→</div>
 <div class="chain-step"><span>6 · Logic / code</span><strong>${r.implementation.length ? r.implementation.map(x => `${esc(x.path)}#${esc(x.symbol)}`).join(' · ') : 'Not implemented'}</strong><small>${esc(r.boundary)}</small></div>
 </section>`;
}
function render() {
    const rows = trace_1.TRACE.filter(r => (filter === 'all' || status(r) === filter) && (!query || `${r.id} ${r.requirement} ${r.source}`.toLowerCase().includes(query.toLowerCase())));
    const r = trace_1.TRACE.find(x => x.id === selected) ?? rows[0] ?? trace_1.TRACE[0];
    const st = { specified: trace_1.TRACE.filter(x => status(x) === 'specified').length, implemented: trace_1.TRACE.filter(x => status(x) === 'implemented').length, verified: trace_1.TRACE.filter(x => status(x) === 'verified-offline').length };
    root.innerHTML = `<header class="project-top"><div><a href="/" class="project-brand">basket.<em>project</em></a><p>Engineering control plane · not shopper UI</p></div><div class="build-pill"><b>${esc(build_meta_1.BUILD.id)}</b><span>${esc(real_data_1.SOURCE_REVIEW_DATE)} source review</span></div></header>
<main class="project-main"><section class="project-hero"><p class="kicker">TRACEABILITY / RELEASE CONTROL</p><h1>Intent should survive the entire build.</h1><p>The project view keeps human intent, agent interpretation, requirements, external grounding, verifiers, implementation and release evidence separate. This is deliberately absent from the consumer product.</p></section>
<section class="project-metrics"><div><b>${trace_1.TRACE.length}</b><span>Source requirements traced</span></div><div><b>${st.verified}</b><span>Reference checks pass · partial</span></div><div><b>${st.implemented}</b><span>Implemented / unverified</span></div><div><b>${st.specified}</b><span>Specified only</span></div><div><b>${tests.filter(t => t.passed).length}/${tests.length}</b><span>Reference checks passing</span></div></section>
<section class="project-grid"><aside class="trace-index"><div class="trace-tools"><input id="trace-search" value="${esc(query)}" placeholder="Search requirements"><select id="trace-filter"><option value="all" ${filter === 'all' ? 'selected' : ''}>All states</option><option value="verified-offline" ${filter === 'verified-offline' ? 'selected' : ''}>Reference checks pass · partial</option><option value="implemented" ${filter === 'implemented' ? 'selected' : ''}>Implemented</option><option value="specified" ${filter === 'specified' ? 'selected' : ''}>Specified only</option></select></div>${rows.map(x => `<button class="trace-row ${r?.id === x.id ? 'active' : ''}" data-id="${esc(x.id)}"><span>${esc(x.id)}</span><b>${esc(x.requirement)}</b><em class="trace-status ${status(x)}">${esc(status(x) === 'verified-offline' ? 'reference checked · partial' : status(x).replace('-', ' '))}</em></button>`).join('') || '<p class="project-empty">No requirements match.</p>'}</aside>
<section class="trace-detail">${r ? `<div class="trace-head"><div><p class="kicker">${esc(r.release)} · ${esc(r.source)}</p><h2>${esc(r.id)}</h2></div><em class="trace-status ${status(r)}">${esc(status(r) === 'verified-offline' ? 'reference checked · partial' : status(r).replace('-', ' '))}</em></div>${chain(r)}<div class="project-note"><b>Evidence boundary</b><p>No row here is a full production requirement pass. Reference checks cover only their encoded subset; unimplemented scope remains in the stated boundary. They do not prove live retailer access, production authentication, scheduled delivery, end-user value or a public release.</p></div>` : ''}</section></section>
<section class="source-health-project"><div><h2>Source-backed prototype inventory</h2><p>Consumer seeds are named real retailers/products/promotions. Source endpoints are disabled until explicitly configured and remain live-integration-unqualified; this page records what that means, rather than displaying engineering controls to shoppers.</p></div><div class="inventory-grid"><div><b>${real_data_1.RETAIL_SOURCES.length}</b><span>Known retailer/source records</span></div><div><b>${real_data_1.PRODUCT_SEEDS.length}</b><span>Real product/offer seeds</span></div><div><b>${real_data_1.SALE_SEEDS.length}</b><span>Official promotion seeds</span></div></div></section>
<section class="correction-box"><b>Correction carried forward</b><p>${esc(trace_1.TRACE_INTENT.correction)}</p></section></main>`;
    document.querySelectorAll('.trace-row').forEach(b => b.onclick = () => { selected = b.dataset.id; render(); });
    const s = document.getElementById('trace-search');
    if (s)
        s.oninput = () => { query = s.value; render(); };
    const f = document.getElementById('trace-filter');
    if (f)
        f.onchange = () => { filter = f.value; render(); };
}
render();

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
"source-requirements.json":function(module,exports,require){
module.exports=[
    {
        "id": "SF-01",
        "requirement": "Universal save through Chrome, supported OS share or paste; focus-retailer final preview p95 at most5s; copy/paste remains available.",
        "release": "V1",
        "source": "Basket V1.2 p.9, SF-01",
        "page": 9
    },
    {
        "id": "SF-02",
        "requirement": "Resolve ShopMy/LTK to the retailer product; retain original source separately from canonical watch URL.",
        "release": "V1",
        "source": "Basket V1.2 p.9, SF-02",
        "page": 9
    },
    {
        "id": "SF-03",
        "requirement": "Resolve HTTP, wrapper, meta and JavaScript redirects in a controlled resolver with hop/time caps and explicit failure.",
        "release": "V1",
        "source": "Basket V1.2 p.9, SF-03",
        "page": 9
    },
    {
        "id": "SF-04",
        "requirement": "Strip non-identity tracking parameters, preserve variant parameters and prevent silent same-retailer duplicate saves.",
        "release": "V1",
        "source": "Basket V1.2 p.9, SF-04",
        "page": 9
    },
    {
        "id": "SF-05",
        "requirement": "Confirm consequential color/size; ambiguous variants remain Needs confirmation and cannot issue stock alerts.",
        "release": "V1",
        "source": "Basket V1.2 p.9, SF-05",
        "page": 9
    },
    {
        "id": "SF-06",
        "requirement": "Save unsupported pages manually with title/target; label Tracking not yet verified and queue adapter review.",
        "release": "V1",
        "source": "Basket V1.2 p.9, SF-06",
        "page": 9
    },
    {
        "id": "SF-07",
        "requirement": "Do not replace creator attribution during save/check; Basket attribution requires a disclosed user-initiated deal action with current benefit.",
        "release": "V1",
        "source": "Basket V1.2 p.9, SF-07",
        "page": 9
    },
    {
        "id": "WL-01",
        "requirement": "One personal Wishlist shows exact variant, retailer, latest verified price/change, stock, freshness and alert rule without opening details.",
        "release": "V1",
        "source": "Basket V1.2 p.10, WL-01",
        "page": 10
    },
    {
        "id": "WL-02",
        "requirement": "Persist sort by recent save, largest verified drop, target distance, retailer or stale status.",
        "release": "V1",
        "source": "Basket V1.2 p.10, WL-02",
        "page": 10
    },
    {
        "id": "WL-03",
        "requirement": "Edit target, sensitivity, variant, notification mode, notes and status before next evaluation.",
        "release": "V1",
        "source": "Basket V1.2 p.10, WL-03",
        "page": 10
    },
    {
        "id": "WL-04",
        "requirement": "Show a non-predictive timeline with observation price, stock, time, method and confidence on every point.",
        "release": "V1",
        "source": "Basket V1.2 p.10, WL-04",
        "page": 10
    },
    {
        "id": "WL-05",
        "requirement": "Support pause, archive, delete, bought and not-interested; deletion schedules personal-data removal.",
        "release": "V1",
        "source": "Basket V1.2 p.10, WL-05",
        "page": 10
    },
    {
        "id": "WL-06",
        "requirement": "Follow retailers independently of saved products, with sale and digest preferences.",
        "release": "V1",
        "source": "Basket V1.2 p.10, WL-06",
        "page": 10
    },
    {
        "id": "WA-01",
        "requirement": "Manually add/edit retailer, value type, amount/percent/code, expiry and terms; support credit, coupons, gift cards, portal credit and loyalty reward.",
        "release": "V1",
        "source": "Basket V1.2 p.11, WA-01",
        "page": 11
    },
    {
        "id": "WA-02",
        "requirement": "Schedule timezone-aware expiry reminders14,7,3,1days before expiry; user can change or mute.",
        "release": "V1",
        "source": "Basket V1.2 p.11, WA-02",
        "page": 11
    },
    {
        "id": "WA-03",
        "requirement": "Track active, used, expired and archived wallet status; used/expired stop reminders while permitted history remains.",
        "release": "V1",
        "source": "Basket V1.2 p.11, WA-03",
        "page": 11
    },
    {
        "id": "WA-04",
        "requirement": "Preserve minimum spend, exclusions, stackability, channel and redemption notes; unknown terms do not imply applicability.",
        "release": "V1",
        "source": "Basket V1.2 p.11, WA-04",
        "page": 11
    },
    {
        "id": "WA-05",
        "requirement": "Mask full wallet codes by default; require explicit reveal/copy and encrypt sensitive stored values.",
        "release": "V1",
        "source": "Basket V1.2 p.11, WA-05",
        "page": 11
    },
    {
        "id": "PE-01",
        "requirement": "Attempt backend checks at least daily;95% of active watches receive a scheduled attempt within26hours.",
        "release": "V1",
        "source": "Basket V1.2 p.13, PE-01",
        "page": 13
    },
    {
        "id": "PE-02",
        "requirement": "Extract exact-variant price, currency, list price and stock; reject missing currency or implausible/non-numeric prices.",
        "release": "V1",
        "source": "Basket V1.2 p.13, PE-02",
        "page": 13
    },
    {
        "id": "PE-03",
        "requirement": "Assign method and computed confidence to observations; only qualified High/Medium can trigger alerts.",
        "release": "V1",
        "source": "Basket V1.2 p.13, PE-03",
        "page": 13
    },
    {
        "id": "PE-04",
        "requirement": "Quarantine/recheck changes over70%, currency changes or conflicting sources before accepting history.",
        "release": "V1",
        "source": "Basket V1.2 p.13, PE-04",
        "page": 13
    },
    {
        "id": "PE-05",
        "requirement": "Respect source rate limits, terms and robots; enforce per-domain concurrency and kill switch.",
        "release": "V1",
        "source": "Basket V1.2 p.13, PE-05",
        "page": 13
    },
    {
        "id": "PE-06",
        "requirement": "Report attempted, successful, blocked, ambiguous and stale checks by retailer and method.",
        "release": "V1",
        "source": "Basket V1.2 p.13, PE-06",
        "page": 13
    },
    {
        "id": "RS-01",
        "requirement": "Ingest active/upcoming/expiring retailer promotions with IDs, terms, dates, region, code and destination.",
        "release": "V1",
        "source": "Basket V1.2 p.14, RS-01",
        "page": 14
    },
    {
        "id": "RS-02",
        "requirement": "Notify followed-retailer users of verified major named events even without a watched item.",
        "release": "V1",
        "source": "Basket V1.2 p.14, RS-02",
        "page": 14
    },
    {
        "id": "RS-03",
        "requirement": "Use Basket public/feed promo intelligence; require no shopper inbox connection.",
        "release": "V1",
        "source": "Basket V1.2 p.14, RS-03",
        "page": 14
    },
    {
        "id": "RS-04",
        "requirement": "Deduplicate sale events and show exclusions; ambiguous terms remain Check exclusions.",
        "release": "V1",
        "source": "Basket V1.2 p.14, RS-04",
        "page": 14
    },
    {
        "id": "OP-01",
        "requirement": "Provide retailer-level kill switch to pause checks and alerts on wrong extraction or blocked access.",
        "release": "V1",
        "source": "Basket V1.2 p.15, OP-01",
        "page": 15
    },
    {
        "id": "OP-02",
        "requirement": "Allow audited manual observation correction without rewriting earlier history.",
        "release": "V1",
        "source": "Basket V1.2 p.15, OP-02",
        "page": 15
    },
    {
        "id": "OP-03",
        "requirement": "Maintain sanitized regression fixtures for known retailer layouts and run before deploy.",
        "release": "V1",
        "source": "Basket V1.2 p.15, OP-03",
        "page": 15
    },
    {
        "id": "OP-04",
        "requirement": "Prevent alert replay through idempotency keys across retries.",
        "release": "V1",
        "source": "Basket V1.2 p.15, OP-04",
        "page": 15
    },
    {
        "id": "OP-05",
        "requirement": "Expire promotions at end time and recheck ongoing offers weekly.",
        "release": "V1",
        "source": "Basket V1.2 p.15, OP-05",
        "page": 15
    },
    {
        "id": "BP-01",
        "requirement": "Expand a saved exact variant to verified cross-retailer offers and matched-offer alerts.",
        "release": "V2",
        "source": "Basket V1.2 p.7, BP-01",
        "page": 7
    },
    {
        "id": "BP-02",
        "requirement": "Rank verified routes by price, shipping, promotions, wallet, loyalty, portals, cashback and declared card rewards with timing and confidence.",
        "release": "V2",
        "source": "Basket V1.2 p.7, BP-02",
        "page": 7
    },
    {
        "id": "BP-03",
        "requirement": "Show dismissible non-blocking checkout advice only for a meaningfully better verified route; suppress equal or uncertain recommendations.",
        "release": "V2",
        "source": "Basket V1.2 p.7, BP-03",
        "page": 7
    },
    {
        "id": "BP-04",
        "requirement": "Explain seller, variant, availability, price difference and required route plus next-best alternative.",
        "release": "V2",
        "source": "Basket V1.2 p.7, BP-04",
        "page": 7
    },
    {
        "id": "GE-01",
        "requirement": "Accept product name, description or URL; confirm variant, quantity and delivery assumptions before ranking.",
        "release": "V2",
        "source": "Basket V1.2 p.7, GE-01",
        "page": 7
    },
    {
        "id": "GE-02",
        "requirement": "Return actionable verified route, breakdown, alternatives, freshness and save/shop actions preserving matched identity and watch rule.",
        "release": "V2",
        "source": "Basket V1.2 p.7, GE-02",
        "page": 7
    }
]
;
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

},
"trace":function(module,exports,require){
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TRACE_INTENT = exports.TRACE = void 0;
const source_requirements_json_1 = __importDefault(require("./source-requirements.json"));
const verification_1 = require("./verification");
const implementation = {
    'SF-01': { symbols: ['state.ts#command', 'app.ts#captureDialog'], interpretation: 'Paste capture commits local intent first. No unknown source is promoted to a verified price.', boundary: 'Paste path is implemented. EXT-0.1.0 contains unsigned Safari/Chromium/Firefox capture resources; no real-browser signing or five-second retailer SLO qualified.' },
    'SF-02': { symbols: ['domain.ts#normalizeURL'], interpretation: 'Detect a creator hostname and preserve the source URL; hold for a direct retailer URL.', boundary: 'Network redirect resolution is not implemented in the browser demonstrator.' },
    'SF-03': { symbols: ['domain.ts#normalizeURL'], interpretation: 'Reject non-web/local/address inputs. The app can call disabled-by-default same-origin source endpoints; source code is separate from live qualification.', boundary: 'Client guard only, not a deployed SSRF-resistant resolver. See separate worker spike.' },
    'SF-04': { symbols: ['domain.ts#normalizeURL', 'state.ts#command'], interpretation: 'Deduplicate exact retailer URL + variant. Remove known campaign fields; preserve unknown selection parameters.', boundary: 'Retailer-specific variant-parameter qualification remains live work.' },
    'SF-05': { symbols: ['domain.ts#evaluate', 'state.ts#command'], interpretation: 'Unconfirmed or changed variants cannot alert; existing history is not reassigned.', boundary: 'Confirmation in fixtures is synthetic evidence, not merchant truth.' },
    'SF-06': { symbols: ['state.ts#command', 'app.ts#captureDialog'], interpretation: 'Unknown links survive as manual-only with no invented extracted price.', boundary: 'Local browser persistence only; no backend intake queue.' },
    'SF-07': { symbols: ['app.ts#watchDetail'], interpretation: 'Saving preserves original provenance. Handoff is explicit and no Basket attribution is added.', boundary: 'Affiliate program integration intentionally disabled.' },
    'WL-01': { symbols: ['app.ts#productCard'], interpretation: 'Exact variant, item-price basis, history quality and current status are presented together.', boundary: 'Dated source references are not qualified monitoring. Reference rule tests use separate synthetic fixtures.' },
    'WL-02': { symbols: ['app.ts#renderSaved', 'app.ts#persist'], interpretation: 'Local sorting, filters and density preferences survive refresh.', boundary: 'No account or cross-device synchronization.' },
    'WL-03': { symbols: ['state.ts#command', 'app.ts#editWatch'], interpretation: 'Target/variant edits version the rule; historical alerts are not reissued.', boundary: 'No live scheduler. Synthetic rule/replay inputs live only in project tests, not shopper controls.' },
    'WL-04': { symbols: ['domain.ts#latest', 'app.ts#watchDetail'], interpretation: 'A selectable timeline preserves accepted, quarantined and corrected receipts.', boundary: 'This is not a live price-history service or forecast.' },
    'WL-05': { symbols: ['state.ts#command', 'state.ts#importEnvelope', 'app.ts#renderSettings'], interpretation: 'Lifecycle actions, export and local deletion execute in this browser.', boundary: 'No remote account, backup, provider or retained business record to delete.' },
    'WL-06': { symbols: ['state.ts#command', 'app.ts#renderStores'], interpretation: 'Retailer follows and optional declared memberships are independent of watches.', boundary: 'No merchant-account connection or loyalty verification.' },
    'WA-01': { symbols: ['domain.ts#updateWallet', 'app.ts#walletDialog'], interpretation: 'Manual amount/percentage records retain original terms; new code input is disabled.', boundary: 'Manual amount/percentage metadata only; no encrypted secret store. Never enter redeemable secrets into this preview.' },
    'WA-02': { symbols: ['domain.ts#reminderSchedule', 'state.ts#runReminders'], interpretation: 'Calendar-day windows use named timezones. Schedule revision is separate from metadata revision.', boundary: 'In-app/email-preview sink only; no real email and no closed-browser scheduler.' },
    'WA-03': { symbols: ['state.ts#command', 'domain.ts#reminderSchedule'], interpretation: 'Partial use records a balance adjustment; used/expired/muted items cannot generate new reminder previews.', boundary: 'Balance remains a user assertion.' },
    'WA-04': { symbols: ['domain.ts#walletTotals', 'app.ts#renderWallet'], interpretation: 'Unknown eligibility remains unknown; coupons are not pooled with owned dollar balances.', boundary: 'V2 applicability and stacking are disabled.' },
    'WA-05': { symbols: ['app.ts#renderWallet'], interpretation: 'No private redeemable code is shipped or accepted. Masking is a presentation boundary, not encryption.', boundary: 'Encryption/KMS/authentication are NOT implemented. This is partial UX demonstration, not WA-05 production compliance.' },
    'PE-02': { symbols: ['domain.ts#qualifies', 'state.ts#observe'], interpretation: 'Type, currency, exact variant and source contradictions gate accepted observations.', boundary: 'Fixture inputs only; no live extractor is qualified.' },
    'PE-03': { symbols: ['domain.ts#freshness', 'domain.ts#evaluate'], interpretation: 'Evidence class and freshness gate episodes; unknown is not a fabricated zero.', boundary: 'Fixture confidence labels are not measured merchant reliability.' },
    'PE-04': { symbols: ['domain.ts#qualifies', 'state.ts#observe'], interpretation: 'Changes greater than 70% are quarantined; explicit review appends a correction.', boundary: 'Manual review is a local scenario action, not a production operator role.' },
    'PE-06': { symbols: ['state.ts#checkFailed', 'project.ts#render'], interpretation: 'Failed attempts, quarantines and current state are inspectable separately.', boundary: 'No real daily check service or 26-hour coverage measurement.' },
    'RS-02': { symbols: ['state.ts#digest', 'app.ts#renderStores'], interpretation: 'Only followed, verified, active major-sale fixtures enter the preview digest.', boundary: 'Taxonomy and source validation are fixture inputs, not a trained event classifier.' },
    'RS-03': { symbols: ['state.ts#digest'], interpretation: 'Brand Watch requires no inbox connection.', boundary: 'Live feed ingestion is not present.' },
    'RS-04': { symbols: ['state.ts#digest'], interpretation: 'Sale identity prevents repeated digest events; exclusions remain visible.', boundary: 'Cross-feed identity matching is not qualified.' },
    'OP-01': { symbols: ['state.ts#command', 'state.ts#observe'], interpretation: 'A per-retailer stop blocks fixture acquisition and its alerts without deleting intent.', boundary: 'No authenticated operator access or production workers.' },
    'OP-02': { symbols: ['state.ts#command', 'project.ts#render'], interpretation: 'Correction creates a new receipt linked to the old one with a review reason.', boundary: 'Synthetic manual corroboration only. Not sufficient to approve a real anomaly.' },
    'OP-04': { symbols: ['domain.ts#evaluate', 'state.ts#runReminders', 'state.ts#dispatchHeld'], interpretation: 'Logical events and reminder windows deduplicate; quiet-hour release rechecks the trigger.', boundary: 'Local atomic state replacement is not an external exactly-once email guarantee.' }
};
exports.TRACE = source_requirements_json_1.default.map(r => { const impl = implementation[r.id]; return { ...r, interpretation: impl?.interpretation ?? 'Carried from the source; no implementation claim in this prototype.', decisionStatus: 'Working implementation interpretation; not a substituted source quotation.', implementation: (impl?.symbols ?? []).map(s => { const [path, symbol] = s.split('#'); return { path: `src/${path}`, symbol }; }), boundary: impl?.boundary ?? 'Not implemented in this demonstrator. Release scope is retained, not silently dropped.', verificationIds: verification_1.CHECKS.filter(t => t.requirements.includes(r.id)).map(t => t.id), demoImplemented: !!impl }; });
exports.TRACE_INTENT = { id: 'INT-TRACE-01', source: 'Owner-supplied traceability screenshot in this conversation', statement: 'Human intent → formal specifications / requirements ↔ external research → tests / verifiers → logic / code.', interpretation: 'Keep original intent, interpretation, requirements, executable checks, implementation and build evidence separately inspectable. Passing an offline check does not prove a live user journey.', correction: 'Rev1.1 source I06 incorrectly described a project-file-limit screenshot. That attribution is withdrawn. The three-document distribution format remains optional, not an owner-supplied file-limit requirement.' };

},
"verification":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CHECKS = void 0;
exports.runChecks = runChecks;
const domain_1 = require("./domain");
const state_1 = require("./state");
// Independent fixtures: these are explicitly synthetic verification setup, never consumer seed data.
function initialState() {
    const s = (0, state_1.initialState)();
    s.retailers.forEach(r => { r.followed = true; });
    s.wallet = [(0, state_1.makeWallet)('val-credit', 'Test Store', 'Test credit', 'credit', 4000, null, '2026-11-01'), (0, state_1.makeWallet)('val-coupon', 'Test Store', 'Test coupon', 'percent', null, 25, '2026-10-31')];
    s.watches.forEach(w => { w.tracking = 'confirmed'; const o = w.history[0]; if (o) {
        o.accepted = true;
        o.confidence = 'high';
        o.stock = w.id.includes('schutz') ? 'out_of_stock' : 'in_stock';
        w.baseline = o.price;
        w.floor = o.price;
        w.lastEvaluatedAt = o.at;
        w.lastEvaluatedPrice = o.price;
        w.lastEvaluatedStock = o.stock;
    } });
    s.sales.forEach(x => { x.verified = true; });
    return s;
}
const now = state_1.INITIAL_TIME;
function w() { return (0, state_1.makeWatch)('test', 'Example', 'example', 'Test item', 'Blue · M', 12000, 'shirt', 'https://example.com/test', now); }
function ob(price = 11000, patch = {}) { return { id: 'obs-test', at: now, price, currency: 'USD', stock: 'in_stock', method: 'structured_page', confidence: 'high', accepted: true, reason: 'Fixture', variantKey: w().variantKey, origin: 'scenario', ...patch }; }
function fails(fn) { try {
    fn();
    return false;
}
catch {
    return true;
} }
function sequence(prices) {
    let state = initialState();
    state.watches = [w()];
    state.alerts = [];
    state.audit = [];
    for (const price of prices)
        state = (0, state_1.command)(state, { type: 'observe', id: 'test', input: { price, stock: 'in_stock' } });
    return { prices: state.alerts.map(a => a.price).reverse(), history: state.watches[0].history.filter(o => o.accepted).map(o => o.price) };
}
exports.CHECKS = [
    { id: 'T-WALLET-13', name: 'Invalid reminder windows fail before saving', requirements: ['WA-02'], run: () => fails(() => (0, domain_1.updateWallet)((0, state_1.makeWallet)('v', 'Store', 'Example', 'credit', 1000, null, '2026-10-31'), { windows: [-1, 7] })), expected: true },
    { id: 'T-WALLET-14', name: 'Editing a balance preserves an adjustment receipt', requirements: ['WA-01', 'WA-03'], run: () => { const s = (0, state_1.command)(initialState(), { type: 'wallet.save', id: 'val-credit', patch: { amount: 6000 } }); return s.wallet.find(w => w.id === 'val-credit').adjustments.length; }, expected: 1 },
    { id: 'T-OPS-03', name: 'Review cannot turn a currency contradiction into accepted current evidence', requirements: ['PE-02', 'OP-02'], run: () => { const s = (0, state_1.observe)(initialState(), 'w-skims-cotton-jersey-ls-soot-s', { price: 5500, stock: 'in_stock', currency: 'EUR' }); const o = s.watches.find(w => w.id === 'w-skims-cotton-jersey-ls-soot-s').history.at(-1); return fails(() => (0, state_1.command)(s, { type: 'review', id: 'w-skims-cotton-jersey-ls-soot-s', observationId: o.id, reason: 'Review must not override currency identity' })); }, expected: true },
    { id: 'T-OUTCOME-03', name: 'Multiple alert confirmations do not count the same watch twice', requirements: ['WL-05'], run: () => { let s = (0, state_1.command)(initialState(), { type: 'scenario', name: 'drops' }); const id = s.watches[0].id; const events = s.alerts.filter(a => a.subjectId === id); s = (0, state_1.command)(s, { type: 'alert.outcome', id: events[1].id, outcome: 'bought', price: 10000 }); s = (0, state_1.command)(s, { type: 'alert.outcome', id: events[0].id, outcome: 'bought', price: 10000 }); return (0, domain_1.confirmedSavings)(s.alerts); }, expected: 1000 },
    { id: 'T-MONEY-01', name: 'Decimal money is converted to integer cents', requirements: ['WA-01', 'PE-02'], run: () => (0, domain_1.parseMoney)('19.99'), expected: 1999 },
    { id: 'T-MONEY-02', name: 'Sub-cent money is rejected', requirements: ['WA-01'], run: () => fails(() => (0, domain_1.parseMoney)('19.999')), expected: true },
    { id: 'T-MONEY-03', name: 'Negative and nonfinite amounts are rejected', requirements: ['PE-02'], run: () => [-1, NaN, Infinity, 1.2].every(v => fails(() => (0, domain_1.minor)(v))), expected: true },
    { id: 'T-URL-01', name: 'Tracking is removed but the selected variant survives', requirements: ['SF-04'], run: () => (0, domain_1.normalizeURL)('https://example.com/p?utm_source=x&size=S&variant=77').canonical, expected: 'https://example.com/p?size=S&variant=77' },
    { id: 'T-URL-02', name: 'Private and executable URL input is rejected', requirements: ['SF-03'], run: () => ['javascript:alert(1)', 'http://localhost/', 'http://127.0.0.1/', 'https://user:pass@example.com/', 'http://[::1]/', 'http://2130706433/'].every(u => fails(() => (0, domain_1.normalizeURL)(u))), expected: true },
    { id: 'T-URL-03', name: 'Creator URL is identified without pretending to resolve it', requirements: ['SF-02'], run: () => (0, domain_1.normalizeURL)('https://shopmy.us/x').creator, expected: true },
    { id: 'T-ID-01', name: 'Same identifiers at different retailers stay separate', requirements: ['SF-04'], run: () => (0, domain_1.localIdentity)('a', 'same', 'S') !== (0, domain_1.localIdentity)('b', 'same', 'S'), expected: true },
    { id: 'T-CAPTURE-01', name: 'Unknown URL persists as manual-only without invented price', requirements: ['SF-01', 'SF-06'], run: () => { const s = (0, state_1.command)(initialState(), { type: 'capture', url: 'https://example.org/thing?size=M', title: 'My thing', variant: 'M', target: '50', note: '' }); return [s.watches[0].tracking, s.watches[0].history.length, s.watches[0].target]; }, expected: ['manual_only', 0, 5000] },
    { id: 'T-CAPTURE-02', name: 'Duplicate URL and variant cannot silently create another watch', requirements: ['SF-04'], run: () => { let s = initialState(); const c = { type: 'capture', url: 'https://example.org/thing', title: 'Thing', variant: 'M', target: '', note: '' }; s = (0, state_1.command)(s, c); return fails(() => (0, state_1.command)(s, c)); }, expected: true },
    { id: 'T-FRESH-01', name: '24-hour boundary stays fresh', requirements: ['PE-03'], run: () => (0, domain_1.freshness)('2026-10-04T19:00:00Z', now, 0), expected: 'fresh' },
    { id: 'T-FRESH-02', name: 'Over 72 hours is stale', requirements: ['PE-06'], run: () => (0, domain_1.freshness)('2026-10-01T18:59:59Z', now, 0), expected: 'stale' },
    { id: 'T-FRESH-03', name: 'Two failed checks make recent data stale', requirements: ['PE-06'], run: () => (0, domain_1.freshness)(now, now, 2), expected: 'stale' },
    { id: 'T-FRESH-04', name: 'Absent and future-dated observations are unknown', requirements: ['PE-03'], run: () => [(0, domain_1.freshness)(null, now, 0), (0, domain_1.freshness)('2026-10-05T19:00:01Z', now, 0)], expected: ['unknown', 'unknown'] },
    { id: 'T-OBS-01', name: 'A 70-percent change is a boundary, not automatically invalid', requirements: ['PE-04'], run: () => (0, domain_1.qualifies)({ price: 3600, currency: 'USD', variantConfirmed: true, contextMatches: true, conflict: false, method: 'structured_page', previousPrice: 12000 }).accepted, expected: true },
    { id: 'T-OBS-02', name: 'A greater-than-70-percent change is quarantined', requirements: ['PE-04'], run: () => (0, domain_1.qualifies)({ price: 3599, currency: 'USD', variantConfirmed: true, contextMatches: true, conflict: false, method: 'structured_page', previousPrice: 12000 }).accepted, expected: false },
    { id: 'T-OBS-03', name: 'Currency conflict cannot enter current state', requirements: ['PE-02', 'PE-04'], run: () => (0, domain_1.qualifies)({ price: 12000, currency: 'EUR', variantConfirmed: true, contextMatches: true, conflict: false, method: 'adapter', previousPrice: 12000, previousCurrency: 'USD' }).accepted, expected: false },
    { id: 'T-OBS-04', name: 'Missing price is not zero', requirements: ['PE-02'], run: () => (0, domain_1.qualifies)({ price: null, currency: 'USD', variantConfirmed: true, contextMatches: true, conflict: false, method: 'feed', previousPrice: 12000 }).accepted, expected: false },
    { id: 'T-DROP-01', name: '120 → 110 → 110 → 105 produces only two episodes', requirements: ['OP-04', 'PE-03'], run: () => sequence([11000, 11000, 10500]).prices, expected: [11000, 10500] },
    { id: 'T-DROP-02', name: '120 → 100 → 110 → 100 does not alert twice at 100', requirements: ['OP-04'], run: () => sequence([10000, 11000, 10000]).prices, expected: [10000] },
    { id: 'T-DROP-03', name: 'Every qualified drop, including one cent, can alert', requirements: ['PE-03'], run: () => (0, domain_1.evaluate)(w(), ob(11999), now).event?.price, expected: 11999 },
    { id: 'T-DROP-04', name: 'Low-confidence observations never alert', requirements: ['PE-03'], run: () => (0, domain_1.evaluate)(w(), ob(11000, { confidence: 'low' }), now).event, expected: null },
    { id: 'T-DROP-05', name: 'Wrong-variant observations never alert', requirements: ['SF-05'], run: () => (0, domain_1.evaluate)(w(), ob(11000, { variantKey: 'wrong' }), now).event, expected: null },
    { id: 'T-DROP-06', name: 'Paused watches do not alert', requirements: ['WL-05'], run: () => (0, domain_1.evaluate)({ ...w(), lifecycle: 'paused' }, ob(), now).event, expected: null },
    { id: 'T-DROP-07', name: 'Unknown initial price sets a baseline without an alert', requirements: ['SF-06'], run: () => { const x = { ...w(), baseline: null, floor: null, lastEvaluatedAt: null, lastEvaluatedPrice: null, lastEvaluatedStock: 'unknown' }; const r = (0, domain_1.evaluate)(x, ob(), now); return [r.watch.floor, r.event]; }, expected: [11000, null] },
    { id: 'T-DROP-08', name: 'Target and price drop coalesce into one event', requirements: ['OP-04'], run: () => (0, domain_1.evaluate)({ ...w(), target: 11500 }, ob(), now).event?.reasons, expected: ['any_drop', 'target'] },
    { id: 'T-STOCK-01', name: 'Unknown → in stock is not a restock', requirements: ['SF-05'], run: () => (0, domain_1.evaluate)({ ...w(), lastEvaluatedStock: 'unknown' }, ob(12000), now).event, expected: null },
    { id: 'T-STOCK-02', name: 'Verified out → in creates a stock event', requirements: ['SF-05'], run: () => (0, domain_1.evaluate)({ ...w(), lastEvaluatedStock: 'out_of_stock' }, ob(12000), now).event?.reasons, expected: ['restock'] },
    { id: 'T-OBS-05', name: 'Late evidence cannot roll the evaluated state backward', requirements: ['WL-04', 'PE-03'], run: () => (0, domain_1.evaluate)(w(), ob(10000, { at: '2026-10-01T18:00:00Z' }), now).event, expected: null },
    { id: 'T-OBS-06', name: 'Quarantine does not erase the last accepted price', requirements: ['PE-04', 'WL-04'], run: () => sequence([1000, 11900]).prices, expected: [11900] },
    { id: 'T-OBS-07', name: 'Repeated receipt identity is not ingested twice', requirements: ['OP-04'], run: () => { let s = initialState(); s.watches = [w()]; s.alerts = []; s = (0, state_1.observe)(s, 'test', { price: 11000, stock: 'in_stock', id: 'same' }); s = (0, state_1.observe)(s, 'test', { price: 10000, stock: 'in_stock', id: 'same' }); return [s.watches[0].history.length, s.alerts.length]; }, expected: [2, 1] },
    { id: 'T-WATCH-01', name: 'Variant edits keep history but require new confirmation', requirements: ['WL-03', 'SF-05'], run: () => { const s = (0, state_1.command)(initialState(), { type: 'watch.patch', id: 'w-skims-cotton-jersey-ls-soot-s', patch: { variant: 'Soot · M' } }); const x = s.watches.find(w => w.id === 'w-skims-cotton-jersey-ls-soot-s'); return [x.tracking, x.floor, x.ruleVersion, x.history.length]; }, expected: ['needs_confirmation', null, 2, 1] },
    { id: 'T-WATCH-02', name: 'Deleting a watch removes its local events', requirements: ['WL-05'], run: () => { const s = (0, state_1.command)(initialState(), { type: 'watch.delete', id: 'w-schutz-scarlett-black-8' }); return [s.watches.some(w => w.id === 'w-schutz-scarlett-black-8'), s.alerts.some(a => a.subjectId === 'w-schutz-scarlett-black-8')]; }, expected: [false, false] },
    { id: 'T-WALLET-01', name: 'Metadata-only edits preserve the reminder schedule revision', requirements: ['WA-01', 'WA-02'], run: () => (0, domain_1.updateWallet)((0, state_1.makeWallet)('v', 'Shop', 'Credit', 'credit', 4000, null, '2026-10-31'), { title: 'Renamed' }).scheduleRevision, expected: 1 },
    { id: 'T-WALLET-02', name: 'Expiry edits create a new schedule revision', requirements: ['WA-02'], run: () => (0, domain_1.updateWallet)((0, state_1.makeWallet)('v', 'Shop', 'Credit', 'credit', 4000, null, '2026-10-31'), { expiry: '2026-11-02' }).scheduleRevision, expected: 2 },
    { id: 'T-WALLET-03', name: 'Unknown expiry does not invent a reminder', requirements: ['WA-04', 'WA-02'], run: () => (0, domain_1.reminderSchedule)((0, state_1.makeWallet)('v', 'Shop', 'Credit', 'credit', 4000, null, null), now), expected: [] },
    { id: 'T-WALLET-04', name: 'Used and muted value cannot schedule reminders', requirements: ['WA-03'], run: () => { const v = (0, state_1.makeWallet)('v', 'Shop', 'Credit', 'credit', 4000, null, '2026-10-31'); return [(0, domain_1.reminderSchedule)({ ...v, status: 'used' }, now).length, (0, domain_1.reminderSchedule)({ ...v, muted: true }, now).length]; }, expected: [0, 0] },
    { id: 'T-WALLET-05', name: 'Late entry produces one catch-up, not four retroactive reminders', requirements: ['WA-02'], run: () => (0, domain_1.reminderSchedule)((0, state_1.makeWallet)('v', 'Shop', 'Credit', 'credit', 4000, null, '2026-10-05'), now).filter(j => j.catchUp).map(j => j.window), expected: [1] },
    { id: 'T-WALLET-06', name: 'DST changes preserve 09:00 local reminder time', requirements: ['WA-02'], run: () => [(0, domain_1.zonedInstant)('2026-10-31', 'America/Los_Angeles'), (0, domain_1.zonedInstant)('2026-11-02', 'America/Los_Angeles')], expected: ['2026-10-31T16:00:00.000Z', '2026-11-02T17:00:00.000Z'] },
    { id: 'T-WALLET-07', name: 'Invalid calendar dates are rejected', requirements: ['WA-01'], run: () => fails(() => (0, domain_1.updateWallet)((0, state_1.makeWallet)('v', 'Shop', 'Credit', 'credit', 4000, null, null), { expiry: '2026-02-30' })), expected: true },
    { id: 'T-WALLET-08', name: 'Partial redemption records a remainder, not new savings', requirements: ['WA-03'], run: () => { const s = (0, state_1.command)(initialState(), { type: 'wallet.use', id: 'val-credit', amount: 2500 }); const v = s.wallet.find(x => x.id === 'val-credit'); return [v.amount, v.status, v.adjustments.length, (0, domain_1.confirmedSavings)(s.alerts)]; }, expected: [1500, 'active', 1, 0] },
    { id: 'T-WALLET-09', name: 'Percentage coupons are excluded from pooled dollar balances', requirements: ['WA-01', 'WA-04'], run: () => (0, domain_1.walletTotals)(initialState().wallet, now).stored, expected: 4000 },
    { id: 'T-WALLET-10', name: 'Running reminders twice produces only one episode per window', requirements: ['WA-02', 'OP-04'], run: () => { let s = initialState(); s.now = '2026-10-18T19:00:00Z'; s = (0, state_1.command)(s, { type: 'reminders' }); const n = s.alerts.filter(a => a.kind === 'wallet').length; s = (0, state_1.command)(s, { type: 'reminders' }); return [n, s.alerts.filter(a => a.kind === 'wallet').length]; }, expected: [2, 2] },
    { id: 'T-WALLET-11', name: 'Renaming an entry does not resend a delivered window', requirements: ['WA-01', 'WA-02'], run: () => { let s = initialState(); s.now = '2026-10-18T19:00:00Z'; s = (0, state_1.command)(s, { type: 'reminders' }); const n = s.alerts.filter(a => a.kind === 'wallet').length; s = (0, state_1.command)(s, { type: 'wallet.save', id: 'val-credit', patch: { title: 'New title' } }); s = (0, state_1.command)(s, { type: 'reminders' }); return [n, s.alerts.filter(a => a.kind === 'wallet').length]; }, expected: [2, 2] },
    { id: 'T-WALLET-12', name: 'Valid-through expiry honors the end of the local date', requirements: ['WA-02'], run: () => [(0, domain_1.daysToExpiry)('2026-10-04', '2026-10-05T06:59:00Z', 'America/Los_Angeles'), (0, domain_1.daysToExpiry)('2026-10-04', '2026-10-05T07:00:00Z', 'America/Los_Angeles')], expected: [0, -1] },
    { id: 'T-DELIVERY-01', name: 'Quiet hours can wrap midnight', requirements: ['WA-02'], run: () => [(0, domain_1.quietNow)('2026-10-05T06:00:00Z', 'America/Los_Angeles', true, 22, 8), (0, domain_1.quietNow)(now, 'America/Los_Angeles', true, 22, 8)], expected: [true, false] },
    { id: 'T-DELIVERY-02', name: 'Delayed price alert is suppressed after evidence becomes stale', requirements: ['OP-04'], run: () => { const s = (0, state_1.command)(initialState(), { type: 'scenario', name: 'drops' }); s.alerts[0].delivery = 'held'; s.now = '2026-10-09T19:00:00Z'; return (0, state_1.dispatchHeld)(s).alerts[0].delivery; }, expected: 'dismissed' },
    { id: 'T-SALE-01', name: 'Only followed, verified major sales enter the digest', requirements: ['RS-02', 'RS-04'], run: () => (0, state_1.command)(initialState(), { type: 'digest' }).alerts.filter(a => a.kind === 'sale').length, expected: 3 },
    { id: 'T-SALE-02', name: 'Repeated sale digests do not repeat the same event', requirements: ['RS-04', 'OP-04'], run: () => (0, state_1.command)((0, state_1.command)(initialState(), { type: 'digest' }), { type: 'digest' }).alerts.filter(a => a.kind === 'sale').length, expected: 3 },
    { id: 'T-SALE-03', name: 'Unfollowing does not delete saved products', requirements: ['WL-06'], run: () => { const s = (0, state_1.command)(initialState(), { type: 'retailer.toggle', id: 'nordstrom', field: 'followed' }); return s.watches.some(w => w.retailerId === 'nordstrom'); }, expected: true },
    { id: 'T-OPS-01', name: 'Source kill switch prevents new observations and alerts', requirements: ['OP-01'], run: () => { let s = (0, state_1.command)(initialState(), { type: 'retailer.toggle', id: 'skims', field: 'killed' }); const n = s.watches[0].history.length; s = (0, state_1.command)(s, { type: 'observe', id: 'w-skims-cotton-jersey-ls-soot-s', input: { price: 10000, stock: 'in_stock' } }); return s.watches[0].history.length === n; }, expected: true },
    { id: 'T-OPS-02', name: 'Correction appends a new receipt without editing the rejected one', requirements: ['OP-02'], run: () => { let s = (0, state_1.command)(initialState(), { type: 'observe', id: 'w-skims-cotton-jersey-ls-soot-s', input: { price: 100, stock: 'in_stock' } }); const o = s.watches.find(w => w.id === 'w-skims-cotton-jersey-ls-soot-s').history.at(-1); s = (0, state_1.command)(s, { type: 'review', id: 'w-skims-cotton-jersey-ls-soot-s', observationId: o.id, reason: 'Independent synthetic fixture check' }); const hs = s.watches.find(w => w.id === 'w-skims-cotton-jersey-ls-soot-s').history; return [hs[hs.length - 2].accepted, hs.at(-1).accepted, hs.at(-1).correctionOf === o.id]; }, expected: [false, true, true] },
    { id: 'T-OUTCOME-01', name: 'Useful feedback is not counted as confirmed dollar savings', requirements: ['WL-05'], run: () => { let s = (0, state_1.command)(initialState(), { type: 'scenario', name: 'drops' }); s = (0, state_1.command)(s, { type: 'alert.outcome', id: s.alerts[0].id, outcome: 'useful' }); return (0, domain_1.confirmedSavings)(s.alerts); }, expected: 0 },
    { id: 'T-OUTCOME-02', name: 'A self-reported item price establishes separate confirmed savings', requirements: ['WL-05'], run: () => { let s = (0, state_1.command)(initialState(), { type: 'scenario', name: 'drops' }); s = (0, state_1.command)(s, { type: 'alert.outcome', id: s.alerts[0].id, outcome: 'bought', price: 10000 }); return (0, domain_1.confirmedSavings)(s.alerts); }, expected: 1000 },
    { id: 'T-STORE-01', name: 'Export and import preserve the complete local workspace', requirements: ['WL-05'], run: () => JSON.stringify((0, state_1.importEnvelope)((0, state_1.exportEnvelope)(initialState()))) === JSON.stringify(initialState()), expected: true },
    { id: 'T-STORE-02', name: 'Unsupported import version is rejected', requirements: ['WL-05'], run: () => fails(() => (0, state_1.validateState)({ ...initialState(), version: 99 })), expected: true },
    { id: 'T-XSS-01', name: 'Untrusted text is escaped before HTML presentation', requirements: ['SF-06'], run: () => (0, domain_1.escapeHTML)('<img src=x onerror="alert(1)">'), expected: '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;' },
];
function runChecks() { return exports.CHECKS.map(c => { try {
    const actual = c.run();
    return { id: c.id, name: c.name, requirements: c.requirements, actual, expected: c.expected, passed: JSON.stringify(actual) === JSON.stringify(c.expected) };
}
catch (err) {
    return { id: c.id, name: c.name, requirements: c.requirements, actual: null, expected: c.expected, passed: false, error: String(err) };
} }); }

}};const cache={};function require(id){id=id.replace(/^\.\//,'').replace(/\.js$/,'');if(cache[id])return cache[id].exports;if(!modules[id])throw new Error('Missing module '+id);const module={exports:{}};cache[id]=module;modules[id](module,module.exports,require);return module.exports;}require("project");})();
