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
