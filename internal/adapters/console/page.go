package console

import "strings"

// page is the whole front end: one document, no external scripts, fonts or styles. A strict
// CSP in the handler keeps it that way, and nothing here renders a credential — the API never
// sends one.
func page(version string) string {
	return strings.Replace(pageHTML, "{{VERSION}}", version, 1)
}

const pageHTML = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ocgo console</title>
<style>
  :root {
    color-scheme: dark;
    --bg: #12141a; --panel: #1a1d25; --line: #2a2e39; --text: #e6e8ee;
    --dim: #8b93a5; --ok: #4ec9a5; --warn: #d9a441; --bad: #e2665c; --accent: #6aa9ff;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 1.5rem 1.25rem 3rem; background: var(--bg); color: var(--text);
    font: 13px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }
  header { display: flex; align-items: baseline; gap: .75rem; flex-wrap: wrap; }
  h1 { font-size: 15px; font-weight: 600; margin: 0; letter-spacing: .02em; }
  h2 { font-size: 12px; font-weight: 600; margin: 2rem 0 .5rem; color: var(--dim);
       text-transform: uppercase; letter-spacing: .08em; }
  .muted { color: var(--dim); }
  .spacer { flex: 1; }
  button {
    font: inherit; color: var(--text); background: var(--panel); border: 1px solid var(--line);
    border-radius: 4px; padding: .25rem .6rem; cursor: pointer;
  }
  button:hover { border-color: var(--accent); }
  button:disabled { opacity: .5; cursor: default; }
  .cards { display: flex; gap: .75rem; flex-wrap: wrap; margin-top: 1rem; }
  .card { background: var(--panel); border: 1px solid var(--line); border-radius: 6px;
          padding: .55rem .75rem; min-width: 9rem; }
  .card .label { color: var(--dim); font-size: 11px; text-transform: uppercase;
                 letter-spacing: .07em; }
  .card .value { font-size: 20px; margin-top: .1rem; }
  table { width: 100%; border-collapse: collapse; margin-top: .25rem; }
  th { text-align: left; font-weight: 500; color: var(--dim); font-size: 11px;
       text-transform: uppercase; letter-spacing: .07em; padding: .3rem .5rem;
       border-bottom: 1px solid var(--line); }
  td { padding: .4rem .5rem; border-bottom: 1px solid var(--line); vertical-align: top; }
  tr:last-child td { border-bottom: 0; }
  .status { display: inline-block; padding: 0 .35rem; border-radius: 3px; font-size: 11px; }
  .status.ready { color: var(--ok); border: 1px solid var(--ok); }
  .status.cooling { color: var(--warn); border: 1px solid var(--warn); }
  .status.error { color: var(--bad); border: 1px solid var(--bad); }
  .windows { display: flex; gap: 1rem; flex-wrap: wrap; }
  .window { min-width: 8.5rem; }
  .window .top { display: flex; justify-content: space-between; gap: .5rem; font-size: 11px; }
  .bar { height: 6px; background: #232734; border-radius: 3px; margin: .2rem 0; overflow: hidden; }
  .bar > span { display: block; height: 100%; background: var(--accent); }
  .bar.warn > span { background: var(--warn); }
  .bar.bad > span { background: var(--bad); }
  .note { color: var(--dim); font-size: 11px; }
  .err { color: var(--bad); font-size: 11px; word-break: break-word; }
  #banner { display: none; margin-top: 1rem; padding: .5rem .75rem; border-radius: 4px;
            border: 1px solid var(--bad); color: var(--bad); }
</style>

<header>
  <h1>ocgo</h1>
  <span class="muted">local console v{{VERSION}}</span>
  <span class="spacer"></span>
  <span class="muted" id="stamp">loading…</span>
  <button id="reload" title="re-read the env file and resync the pool">Reload keys</button>
</header>

<div id="banner"></div>

<div class="cards" id="cards"></div>

<h2>Keys</h2>
<table>
  <thead>
    <tr><th>provider</th><th>key</th><th>state</th><th>windows (used → projected at reset)</th></tr>
  </thead>
  <tbody id="keys"><tr><td colspan="4" class="muted">loading…</td></tr></tbody>
</table>

<h2>Capacity</h2>
<table>
  <thead>
    <tr><th>provider</th><th>requests</th><th>req/h</th><th>headroom left</th></tr>
  </thead>
  <tbody id="capacity"><tr><td colspan="4" class="muted">loading…</td></tr></tbody>
</table>

<p class="note" id="foot"></p>

<script>
const esc = (value) => String(value).replace(/[&<>"']/g, (ch) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
));
const num = (value, digits = 1) =>
  (typeof value === "number" && Number.isFinite(value) ? value.toFixed(digits) : "?");

function banner(text) {
  const node = document.getElementById("banner");
  node.textContent = text || "";
  node.style.display = text ? "block" : "none";
}

function cards(status) {
  const families = Object.entries(status.families || {})
    .map(([name, counts]) => esc(name) + " " + counts.ready + "/" + (counts.ready + counts.cooling))
    .join("  ");
  const items = [
    ["keys", status.keys.total],
    ["ready", status.keys.ready],
    ["cooling", status.keys.cooling],
    ["families", families || "none"],
    ["pool", status.pool.hosted ? "hosted here" : "separate (ocgo serve)"],
  ];
  document.getElementById("cards").innerHTML = items.map(([label, value]) =>
    '<div class="card"><div class="label">' + esc(label) + '</div>' +
    '<div class="value">' + esc(value) + '</div></div>').join("");
}

function windowCell(item) {
  const used = Math.max(0, Math.min(100, item.usedPercent || 0));
  const tone = used >= 90 ? "bad" : used >= 70 ? "warn" : "";
  const resets = item.resetsAt
    ? "resets in " + num(item.remainingSeconds / 3600) + "h"
    : "no reset time";
  const tail = item.hoursToZero != null ? "empty in " + num(item.hoursToZero) + "h" : resets;
  return '<div class="window"><div class="top"><span>' + esc(item.kind) + '</span>' +
    '<span>' + num(used) + '%</span></div>' +
    '<div class="bar ' + tone + '"><span style="width:' + used + '%"></span></div>' +
    '<div class="note">proj ' + num(item.projectedPercent, 0) + '% · ' + esc(tail) + '</div></div>';
}

function keys(view) {
  const body = document.getElementById("keys");
  if (!view.keys.length) {
    body.innerHTML = '<tr><td colspan="4" class="muted">no keys found in the env file</td></tr>';
    return;
  }
  body.innerHTML = view.keys.map((key) => {
    const windows = key.windows.length
      ? '<div class="windows">' + key.windows.map(windowCell).join("") + '</div>'
      : '<span class="note">' + esc(key.error || "no windows reported") + '</span>';
    return "<tr><td>" + esc(key.provider) + "</td><td>" + esc(key.name) + "</td><td>" +
      '<span class="status ' + esc(key.status) + '">' + esc(key.status) + "</span></td><td>" +
      windows + "</td></tr>";
  }).join("");
}

function capacity(view) {
  const body = document.getElementById("capacity");
  if (!view.providers.length) {
    body.innerHTML = '<tr><td colspan="4" class="muted">no measured demand yet</td></tr>';
    return;
  }
  body.innerHTML = view.providers.map((item) => {
    const head = item.windows.map((window) =>
      esc(window.kind) + " " + num(window.headroomPercent, 0) + "% (" +
      num(window.requestsSupported, 0) + " req)").join("  ·  ");
    return "<tr><td>" + esc(item.provider) + "</td><td>" + num(item.requests, 0) +
      "</td><td>" + num(item.requestsPerHour, 2) + "</td><td>" + head + "</td></tr>";
  }).join("");
}

async function fetchJSON(path, options) {
  const response = await fetch(path, Object.assign({ credentials: "same-origin" }, options));
  if (!response.ok) {
    let detail = response.status + " " + response.statusText;
    try {
      const body = await response.json();
      if (body && body.error) detail = typeof body.error === "string" ? body.error : JSON.stringify(body.error);
    } catch (ignored) {}
    throw new Error(detail);
  }
  return response.json();
}

async function refresh() {
  try {
    const [status, keyList] = await Promise.all([fetchJSON("/api/status"), fetchJSON("/api/keys")]);
    cards(status);
    keys(keyList);
    document.getElementById("stamp").textContent =
      "updated " + new Date(status.generatedAt).toLocaleTimeString();
    document.getElementById("foot").textContent =
      "env " + (status.envFile || "?") + " · values are never rendered · this page talks only to 127.0.0.1";
    banner(status.ok ? "" : "the provider API did not answer; showing the last known state");
  } catch (error) {
    banner("refresh failed: " + error.message);
  }
  try {
    capacity(await fetchJSON("/api/capacity"));
  } catch (error) {
    document.getElementById("capacity").innerHTML =
      '<tr><td colspan="4" class="muted">capacity unavailable: ' + esc(error.message) + "</td></tr>";
  }
}

document.getElementById("reload").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await fetchJSON("/api/reload", { method: "POST" });
    await refresh();
  } catch (error) {
    banner("reload failed: " + error.message);
  } finally {
    button.disabled = false;
  }
});

refresh();
setInterval(refresh, 15000);
</script>
</html>
`
