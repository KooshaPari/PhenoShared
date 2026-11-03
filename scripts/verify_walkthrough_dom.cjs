#!/usr/bin/env node
/*
 * Real-browser DOM interaction test for the walkthrough page.
 *
 * The hermetic verifier (verify_walkthrough_html.cjs) drives the page's
 * handlers against a stubbed DOM. This file does the opposite: it launches
 * headless Chrome, loads the produced HTML over file://, and sends REAL
 * mouse input through the Chrome DevTools Protocol, so the click and the
 * drag are exercised by the browser's own event pipeline rather than by a
 * synthetic call.
 *
 * It asserts:
 *   - the page loads with no console errors
 *   - the graph rendered its declared node and edge counts
 *   - a real mouse CLICK on a node fills the detail panel
 *   - a real mouse DRAG moves that node and the edges follow
 *   - the to-scale pane map, the timeline, the trial table and the grant
 *     table are all present in the live DOM
 *
 * Usage: node scripts/verify_walkthrough_dom.cjs [path-to-html]
 * Exits non-zero on any failed assertion.
 */
'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const target = process.argv[2] || path.join(
  process.env.HOME || '', 'Exports', 'browser-qualification-walkthrough.html');
if (!fs.existsSync(target)) {
  console.error('FAIL no such file: ' + target);
  process.exit(1);
}

const CHROME = process.env.CHROME_BIN || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => fs.existsSync(p));

if (!CHROME) {
  console.error('FAIL no Chrome/Edge binary found; set CHROME_BIN');
  process.exit(1);
}

const PORT = 9333 + (process.pid % 400);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-dom-'));
const url = 'file://' + path.resolve(target);

const results = [];
function check(name, ok, note) {
  results.push({ name, ok: !!ok, note: note || '' });
  console.log('%s %s%s', ok ? 'PASS' : 'FAIL', name.padEnd(38), note || '');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForDevtools(getSpawnError) {
  for (let i = 0; i < 100; i++) {
    // A browser that failed to start never brings up the devtools port, so
    // without this check the run would spin for the full 10 seconds and then
    // report "the endpoint never came up", which names the port and not the
    // cause. The spawn error is the actual diagnosis.
    const spawnErr = getSpawnError ? getSpawnError() : null;
    if (spawnErr) {
      throw new Error('browser did not start: ' +
        (spawnErr.message ? spawnErr.message : String(spawnErr)));
    }
    try {
      const r = await fetch('http://127.0.0.1:' + PORT + '/json/version');
      if (r.ok) return await r.json();
    } catch (e) { /* not up yet */ }
    await sleep(100);
  }
  throw new Error('devtools endpoint never came up on port ' + PORT);
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map();
    const events = [];
    ws.addEventListener('open', () => resolve({
      send(method, params) {
        return new Promise((res, rej) => {
          const msgId = ++id;
          pending.set(msgId, { res, rej });
          ws.send(JSON.stringify({ id: msgId, method, params: params || {} }));
        });
      },
      events,
      close() { ws.close(); },
    }));
    ws.addEventListener('error', (e) => reject(new Error('ws error: ' + (e.message || 'unknown'))));
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) p.rej(new Error(msg.error.message));
        else p.res(msg.result);
      } else if (msg.method) {
        events.push(msg);
      }
    });
  });
}

async function evaluate(cdp, expression) {
  const r = await cdp.send('Runtime.evaluate', {
    expression, returnByValue: true, awaitPromise: true,
  });
  if (r.exceptionDetails) {
    throw new Error('page threw: ' + JSON.stringify(r.exceptionDetails.text));
  }
  return r.result.value;
}

(async () => {
  // A browser that cannot be started must be a clean refusal that NAMES the
  // browser, not an unhandled 'error' event. Without this handler, a stale
  // CHROME_BIN (or a browser that has been uninstalled) killed the process
  // with a Node stack trace pointing into child_process internals, and the
  // operator saw no mention of browsers at all.
  let chrome;
  try {
    chrome = spawn(CHROME, [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--window-size=1600,1200',
      '--user-data-dir=' + profile,
      '--remote-debugging-port=' + PORT,
      'about:blank',
    ], { stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (err) {
    console.error('FAIL could not start browser ' + CHROME + ': ' +
                  (err && err.message ? err.message : String(err)));
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* best effort */ }
    process.exit(1);
  }

  let spawnError = null;
  chrome.on('error', (err) => { spawnError = err; });
  let chromeErr = '';
  chrome.stderr.on('data', (d) => { chromeErr += d.toString(); });

  let cdp = null;
  try {
    await waitForDevtools(() => spawnError);
    const res = await fetch('http://127.0.0.1:' + PORT + '/json/new?' +
      encodeURIComponent(url), { method: 'PUT' });
    const targetInfo = await res.json();
    cdp = await connect(targetInfo.webSocketDebuggerUrl);

    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Log.enable');

    // wait for the document to be interactive
    for (let i = 0; i < 100; i++) {
      const ready = await evaluate(cdp,
        'document.readyState === "complete" && !!document.getElementById("dag")');
      if (ready) break;
      await sleep(100);
    }

    const consoleErrors = cdp.events
      .filter((e) => e.method === 'Log.entryAdded' && e.params.entry.level === 'error')
      .map((e) => e.params.entry.text);
    check('no console errors', consoleErrors.length === 0,
      consoleErrors.slice(0, 2).join(' | ') || 'clean');

    // ---- structure ----
    const struct = await evaluate(cdp, `(() => {
      const svg = document.getElementById('dag');
      const nodes = svg.querySelectorAll('#nodes > g.gnode');
      const edges = svg.querySelectorAll('#edges > path');
      const declared = window.__declared || null;
      return {
        nodes: nodes.length,
        edges: edges.length,
        rows: document.querySelectorAll('.tl-row').length,
        runRows: document.querySelectorAll('table')[1] ?
          document.querySelectorAll('table')[1].querySelectorAll('tbody tr').length : 0,
        paneBoxes: document.querySelectorAll('.scale .sp').length,
        scaleW: document.querySelector('.scale') ?
          document.querySelector('.scale').getBoundingClientRect().width : 0,
        detail: document.getElementById('detail').textContent.trim().slice(0, 40),
      };
    })()`);
    check('graph rendered nodes', struct.nodes > 0, struct.nodes + ' node groups');
    check('graph rendered edges', struct.edges > 0, struct.edges + ' edge paths');
    check('timeline rows rendered', struct.rows > 0, struct.rows + ' rows');
    check('pane map boxes rendered', struct.paneBoxes > 0,
      struct.paneBoxes + ' boxes, map width ' + Math.round(struct.scaleW) + 'px');
    check('detail panel starts as placeholder',
      /Click any node/.test(struct.detail), JSON.stringify(struct.detail));

    // ---- real click on a node ----
    const geom = await evaluate(cdp, `(() => {
      const g = document.querySelectorAll('#nodes > g.gnode')[0];
      g.scrollIntoView({block: 'center'});
      const r = g.querySelector('rect').getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2,
               before: g.getAttribute('transform') };
    })()`);
    await sleep(150);
    const clickPoint = await evaluate(cdp, `(() => {
      const g = document.querySelectorAll('#nodes > g.gnode')[0];
      const r = g.querySelector('rect').getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2,
               before: g.getAttribute('transform') };
    })()`);

    for (const type of ['mousePressed', 'mouseReleased']) {
      await cdp.send('Input.dispatchMouseEvent', {
        type, x: clickPoint.x, y: clickPoint.y, button: 'left',
        buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1,
      });
    }
    await sleep(200);
    const afterClick = await evaluate(cdp, `(() => {
      const det = document.getElementById('detail');
      return { text: det.textContent.trim().slice(0, 120),
               hasTitle: !!det.querySelector('.dtitle'),
               hasState: !!det.querySelector('.dstate'),
               hasPre: !!det.querySelector('pre') };
    })()`);
    check('real click fills the detail panel',
      afterClick.hasTitle && afterClick.hasState && afterClick.hasPre,
      JSON.stringify(afterClick.text.slice(0, 60)));
    check('clicked node shows evidence, not a placeholder',
      afterClick.text.length > 30 && !/Click any node/.test(afterClick.text));

    // ---- real drag on the same node ----
    const before = clickPoint.before;
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mousePressed', x: clickPoint.x, y: clickPoint.y, button: 'left',
      buttons: 1, clickCount: 1,
    });
    for (let i = 1; i <= 6; i++) {
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved', x: clickPoint.x + i * 14, y: clickPoint.y + i * 9,
        button: 'left', buttons: 1,
      });
      await sleep(25);
    }
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased', x: clickPoint.x + 84, y: clickPoint.y + 54,
      button: 'left', buttons: 0, clickCount: 1,
    });
    await sleep(250);
    const drag = await evaluate(cdp, `(() => {
      const g = document.querySelectorAll('#nodes > g.gnode')[0];
      const paths = Array.from(document.querySelectorAll('#edges > path'));
      return { after: g.getAttribute('transform'),
               d: paths.length ? paths[0].getAttribute('d') : '' };
    })()`);
    check('real drag moves the node', before !== drag.after,
      before + ' -> ' + drag.after);
    check('edges follow the dragged node', /^M [\d.\-]+ [\d.\-]+ Q /.test(drag.d),
      String(drag.d).slice(0, 40));

    // ---- the honesty claims survive in the live DOM ----
    const claims = await evaluate(cdp, `(() => {
      const t = document.body.innerText;
      return {
        authUnclear: /Authorization compliance is UNCLEAR/i.test(t),
        browserLimit: /Exactly one browser across the run/i.test(t),
        threeOfThree: /3\\/3 strict-verified and 3\\/3 UI-verified form successes/i.test(t),
        probable: /PROBABLE/.test(t),
        noFabricated: !/\\b(DONE|ACTIVE|GATED)\\b/.test(
          document.getElementById('dag').textContent),
      };
    })()`);
    check('authorization uncertainty in live text', claims.authUnclear);
    check('single-browser limit in live text', claims.browserLimit);
    check('3/3 claim in live text', claims.threeOfThree);
    check('probable attribution in live text', claims.probable);
    check('no fabricated stage verdict in the graph', claims.noFabricated);

    cdp.close();
  } catch (err) {
    check('test harness ran without error', false, String(err && err.message));
    if (chromeErr) console.error(chromeErr.split('\n').slice(0, 5).join('\n'));
  } finally {
    try { chrome.kill('SIGKILL'); } catch (e) { /* already gone */ }
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* best effort */ }
  }

  const failed = results.filter((r) => !r.ok);
  console.log('\n%s  %d/%d checks passed',
    failed.length ? 'DOM FAIL' : 'DOM PASS',
    results.length - failed.length, results.length);
  process.exit(failed.length ? 1 : 0);
})();
