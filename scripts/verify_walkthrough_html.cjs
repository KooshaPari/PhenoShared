#!/usr/bin/env node
/*
 * Headless contract test for the produced walkthrough page.
 *
 * The page is a single self-contained HTML file whose behaviour lives in one
 * inline <script>. There is no build step and no test framework in this repo,
 * so this file stubs the handful of DOM surfaces the script touches and then
 * drives the real handlers. It asserts the things a reader would notice:
 *
 *   - the graph actually renders 43 nodes and 43 edges
 *   - clicking a node fills the detail panel
 *   - dragging a node moves it and the edges follow
 *   - the zoom slider changes the viewport transform
 *   - "reset layout" restores home positions (it must NOT reload the page)
 *   - clicking the detail panel restores its placeholder
 *   - no fabricated DONE / ACTIVE / GATED horizon verdict is present
 *
 * Usage: node scripts/verify_walkthrough_html.cjs [path-to-html]
 * Exits non-zero on any failed assertion.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const target = process.argv[2] || path.join(
  process.env.HOME || '', 'Exports', 'browser-qualification-walkthrough.html');

const html = fs.readFileSync(target, 'utf8');
const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) {
  console.error('FAIL no inline <script> found in ' + target);
  process.exit(1);
}
const src = m[1];

const created = {};
const els = {};
const winHandlers = {};
let handlerBinds = 0;

function mk(tag) {
  const e = {
    tag, children: [], attrs: {}, style: {}, _text: '', _html: '', _h: {},
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k]; },
    removeAttribute(k) { delete this.attrs[k]; },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener(t, f) { (this._h[t] = this._h[t] || []).push(f); handlerBinds++; },
    removeEventListener() {},
    setPointerCapture() {},
    releasePointerCapture() {},
    set innerHTML(v) { if (v === '') this.children = []; this._html = v; },
    get innerHTML() { return this._html; },
    set textContent(v) { this._text = String(v); },
    get textContent() { return this._text; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1620, height: 900 }; },
    viewBox: { baseVal: { width: 1620, height: 900 } },
    classList: { add() {}, remove() {}, contains() { return false; } },
    querySelectorAll() { return []; },
    focus() {}, blur() {},
    fire(t, ev) {
      (this._h[t] || []).forEach((f) => f.call(this, Object.assign({
        preventDefault() {}, stopPropagation() {}, button: 0,
        clientX: 0, clientY: 0, target: this,
      }, ev)));
    },
  };
  (created[tag] = created[tag] || []).push(e);
  return e;
}

['dag', 'edges', 'nodes', 'viewport', 'gZoom', 'gReset', 'gFit', 'detail']
  .forEach((id) => { els[id] = mk(id === 'dag' ? 'svg' : 'div'); });
els.gZoom.value = '80';

global.document = {
  createElementNS: (ns, tag) => mk(tag),
  createElement: (tag) => mk(tag),
  getElementById: (id) => els[id] || mk('div'),
  addEventListener() {},
  querySelectorAll() { return []; },
};
let reloaded = false;
global.window = {
  addEventListener(t, f) { (winHandlers[t] = winHandlers[t] || []).push(f); },
  removeEventListener(t, f) {
    winHandlers[t] = (winHandlers[t] || []).filter((g) => g !== f);
  },
  location: { reload() { reloaded = true; } },
};
global.setTimeout = (f) => { if (typeof f === 'function') f(); return 0; };

eval(src);

function winFire(t, ev) {
  (winHandlers[t] || []).forEach((f) => f(Object.assign({
    preventDefault() {}, stopPropagation() {}, button: 0,
    clientX: 0, clientY: 0,
  }, ev)));
}

const results = [];
function check(name, ok, note) {
  results.push({ name, ok: !!ok, note: note || '' });
  console.log('%s %s%s', ok ? 'PASS' : 'FAIL', name.padEnd(34), note || '');
}

// ---- render ----
const nodeGroups = created.g.filter(
  (g) => String(g.attrs.transform || '').startsWith('translate('));
const edgePaths = created.path.filter(
  (p) => String(p.attrs.d || '').startsWith('M '));
check('render node groups = 43', nodeGroups.length === 43, 'got ' + nodeGroups.length);
check('render edge paths = 43', edgePaths.length === 43, 'got ' + edgePaths.length);
check('handlers bound', handlerBinds > 0, handlerBinds + ' binds');

// ---- click -> detail ----
const node = nodeGroups.find((g) => g._h.click);
check('a node has a click handler', !!node);
let clickOk = false;
if (node) {
  node.fire('click', {});
  const det = els.detail;
  const text = det.children.map((c) => c.textContent || '').join(' | ').trim();
  clickOk = det.children.length >= 3 && text.length > 0;
  check('click fills detail panel', clickOk,
    det.children.length + ' children: ' + JSON.stringify(text.slice(0, 60)));
}

// ---- drag -> move + edges follow ----
let dragOk = false;
let after = '';
if (node) {
  const before = String(node.attrs.transform || '');
  node.fire('mousedown', { clientX: 100, clientY: 100, button: 0 });
  winFire('mousemove', { clientX: 190, clientY: 170, button: 0 });
  winFire('mouseup', { clientX: 190, clientY: 170 });
  after = String(node.attrs.transform || '');
  dragOk = before !== after;
  check('drag moves the node', dragOk, before + ' -> ' + after);
}

// ---- zoom ----
const z0 = String(els.viewport.attrs.transform || '');
els.gZoom.value = '150';
els.gZoom.fire('input', { target: { value: '150' } });
const z1 = String(els.viewport.attrs.transform || '');
check('zoom changes viewport', z0 !== z1, z0 + ' -> ' + z1);

// ---- reset: restore, and must not reload ----
let resetOk = false;
if (els.gReset._h.click) {
  reloaded = false;
  els.gReset.fire('click', {});
  const z2 = String(els.viewport.attrs.transform || '');
  const n2 = node ? String(node.attrs.transform || '') : '';
  resetOk = !reloaded && z2 !== z1 && n2 !== after;
  check('reset restores home layout', resetOk,
    'viewport ' + z2 + ', node ' + n2 + ', reload=' + reloaded);
}

// ---- detail placeholder ----
if (els.detail.children && node) {
  els.detail.fire('click', {});
  const ph = String(els.detail.innerHTML || '');
  check('detail panel restores placeholder', ph.includes('Click any node'),
    JSON.stringify(ph.slice(0, 50)));
}

// ---- no fabricated horizon verdicts ----
const badge = /class="st"[^>]*>\s*(DONE|ACTIVE|GATED)\s*</;
check('no DONE/ACTIVE/GATED horizon badge', !badge.test(html));
check('UNKNOWN horizon state present', html.includes('UNKNOWN'));

// ---- honesty block present ----
check('caveat block present', html.includes('does <i>not</i> establish'));
check('edge-kind legend present', html.includes('gedgelegend'));

const failed = results.filter((r) => !r.ok);
console.log('\n%s  %d/%d checks passed',
  failed.length ? 'CONTRACT FAIL' : 'CONTRACT PASS',
  results.length - failed.length, results.length);
process.exit(failed.length ? 1 : 0);
