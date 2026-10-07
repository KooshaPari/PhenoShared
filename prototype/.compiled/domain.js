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
