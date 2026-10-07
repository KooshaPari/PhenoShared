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
