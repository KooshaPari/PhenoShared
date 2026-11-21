// koosh.fanout status pane: poll herdr, render a sticky state table.
import { runHerdr, parseJsonLoose, unwrapResult } from "./herdr.mjs";
import { loadState } from "./fanout.mjs";

export const STATE_ORDER = ["blocked", "done", "working", "idle", "unknown"];
const COLUMNS = ["agent", "state", "workspace", "branch", "runid", "outcome"];

export function normalizeState(value) {
  const s = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (s === "done" || s === "complete" || s === "completed") return "done";
  if (s === "working" || s === "busy" || s === "running") return "working";
  if (s === "blocked" || s === "needs-approval" || s === "waiting") return "blocked";
  if (s === "idle" || s === "ready" || s === "waiting-for-input") return "idle";
  return "unknown";
}

export function statePriority(state) {
  const i = STATE_ORDER.indexOf(normalizeState(state));
  return i < 0 ? STATE_ORDER.length : i;
}

function asArray(value) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") return Object.entries(value).map(([id, v]) => ({ id, ...v }));
  return [];
}

function text(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "object") {
    return text(value.label ?? value.name ?? value.id ?? value.title ?? value.pane_id);
  }
  return null;
}

/** Flatten workspaces[].tabs[].panes[] plus any top-level agents into rows. */
export function flattenSnapshot(snapshot, fanoutState = { tasks: {} }) {
  const root = snapshot && snapshot.session && typeof snapshot.session === "object" ? snapshot.session : snapshot;
  if (!root || typeof root !== "object") return [];
  const tasks = (fanoutState && fanoutState.tasks) || {};
  const rows = [];
  const seenPanes = new Set();

  for (const ws of asArray(root.workspaces)) {
    const workspace = text(ws.label) || text(ws.name) || text(ws.id) || "-";
    const branch = text(ws.branch) || text(ws.git?.branch) || text(ws.git_branch) || "-";
    const machine = text(ws.machine) || text(ws.machine_label) || text(root.machine) || "-";
    const paneGroups = [];
    for (const tab of asArray(ws.tabs)) {
      paneGroups.push(...asArray(tab.panes));
    }
    paneGroups.push(...asArray(ws.panes));
    for (const pane of paneGroups) {
      const key = text(pane.pane_id) || text(pane.id) || `${workspace}:${rows.length}`;
      if (seenPanes.has(key)) continue;
      seenPanes.add(key);
      const agentRecord = pane.agent && typeof pane.agent === "object" ? pane.agent : {};
      const agent =
        text(agentRecord.name) || text(agentRecord.label) || text(pane.agent_name) ||
        (typeof pane.agent === "string" ? pane.agent : null) || text(pane.display_agent) || "-";
      const state = normalizeState(
        agentRecord.state ?? pane.agent_state ?? pane.state ?? pane.status ?? pane.agent_status,
      );
      const session =
        text(agentRecord.session_id) || text(agentRecord.session) || text(pane.agent_session_id) ||
        text(pane.session_id) || null;
      const runId = text(agentRecord.run_id) || text(pane.run_id) || text(agentRecord.resume_id) || null;
      rows.push(makeRow({ agent, state, machine, workspace, branch, session, runId, tasks }));
    }
  }

  for (const entry of asArray(root.agents)) {
    const paneKey = text(entry.pane_id) || text(entry.pane);
    if (paneKey && seenPanes.has(paneKey)) continue;
    const workspace = text(entry.workspace) || text(entry.workspace_label) || text(entry.workspace_id) || "-";
    const branch = text(entry.branch) || text(entry.git?.branch) || "-";
    const machine = text(entry.machine) || text(entry.machine_label) || text(root.machine) || "-";
    const agent = text(entry.name) || text(entry.label) || text(entry.agent) || "-";
    const state = normalizeState(entry.state ?? entry.status);
    const session = text(entry.session_id) || text(entry.session) || null;
    const runId = text(entry.run_id) || null;
    rows.push(makeRow({ agent, state, machine, workspace, branch, session, runId, tasks }));
  }
  return rows;
}

function makeRow({ agent, state, machine, workspace, branch, session, runId, tasks }) {
  const recorded = tasks[branch] || null;
  return {
    agent,
    state,
    machine,
    workspace,
    branch,
    session,
    runid: runId || (recorded ? recorded.id ?? "-" : "-"),
    outcome: recorded ? recorded.outcome ?? "-" : "-",
    key: `${workspace}|${branch}|${agent}`,
  };
}

/** Sticky sort: state priority first, then previous on-screen order. */
export function sortSticky(rows, previousOrder = []) {
  const previous = new Map();
  previousOrder.forEach((key, index) => previous.set(key, index));
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const pa = statePriority(a.row.state);
      const pb = statePriority(b.row.state);
      if (pa !== pb) return pa - pb;
      const oa = previous.has(a.row.key) ? previous.get(a.row.key) : Number.MAX_SAFE_INTEGER;
      const ob = previous.has(b.row.key) ? previous.get(b.row.key) : Number.MAX_SAFE_INTEGER;
      if (oa !== ob) return oa - ob;
      return a.index - b.index;
    })
    .map(({ row }) => row);
}

const COLORS = {
  blocked: "\u001b[31m",
  done: "\u001b[32m",
  working: "\u001b[33m",
  idle: "\u001b[36m",
  unknown: "\u001b[2m",
};
const RESET = "\u001b[0m";
const DIM = "\u001b[2m";

function visibleLength(s) {
  return String(s).replace(/\u001b\[[0-9;]*m/g, "").length;
}

function pad(s, width) {
  const value = String(s);
  return value + " ".repeat(Math.max(0, width - visibleLength(value)));
}

export function renderTable(rows, { color = true, columns = COLUMNS, maxColumn = 34 } = {}) {
  const table = rows.map((row) =>
    columns.map((col) => {
      let value = row[col] ?? "-";
      value = String(value).replace(/\r?\n/g, " ");
      if (value.length > maxColumn) value = value.slice(0, maxColumn - 1) + "…";
      return value;
    }),
  );
  const widths = columns.map((col, i) =>
    Math.max(col.length, ...table.map((cells) => cells[i].length)),
  );
  const header = columns.map((col, i) => pad(col, widths[i])).join("  ");
  const lines = [header, widths.map((w) => "-".repeat(w)).join("  ")];
  table.forEach((cells, rowIndex) => {
    const state = normalizeState(rows[rowIndex].state);
    const cellsOut = cells.map((cell, i) => {
      if (!color) return pad(cell, widths[i]);
      if (columns[i] === "state") return pad(`${COLORS[state] || ""}${cell}${RESET}`, widths[i]);
      if (state === "unknown") return pad(`${DIM}${cell}${RESET}`, widths[i]);
      return pad(cell, widths[i]);
    });
    lines.push(cellsOut.join("  "));
  });
  return lines.join("\n");
}

export function countByState(rows) {
  const counts = Object.fromEntries(STATE_ORDER.map((s) => [s, 0]));
  for (const row of rows) counts[normalizeState(row.state)] = (counts[normalizeState(row.state)] || 0) + 1;
  return counts;
}

export function renderFooter(rows) {
  const counts = countByState(rows);
  const missing = rows.filter((row) => !row.session).length;
  const parts = STATE_ORDER.map((s) => `${s} ${counts[s]}`).join(" · ");
  return `${parts} · no session ${missing} · q quits`;
}

/** `herdr api snapshot`, falling back to `herdr agent list`. */
export async function fetchSnapshot({ env = process.env, timeoutMs = 5_000 } = {}) {
  let lastError = null;
  try {
    const { stdout } = await runHerdr(["api", "snapshot"], { env, timeoutMs });
    return { source: "api snapshot", data: unwrapResult(parseJsonLoose(stdout)) };
  } catch (err) {
    lastError = err;
  }
  try {
    const { stdout } = await runHerdr(["agent", "list", "--json"], { env, timeoutMs });
    return { source: "agent list --json", data: unwrapResult(parseJsonLoose(stdout)) };
  } catch {
    // fall through to text
  }
  try {
    const { stdout } = await runHerdr(["agent", "list"], { env, timeoutMs });
    return { source: "agent list", data: parseAgentListText(stdout) };
  } catch (err) {
    throw lastError || err;
  }
}

export function parseAgentListText(text) {
  const rows = [];
  for (const line of String(text).split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^(agent|name|state)\b/i.test(trimmed)) continue;
    const cells = trimmed.split(/\s{2,}|\t+/).filter(Boolean);
    if (cells.length < 2) continue;
    rows.push({
      agent: cells[0],
      state: cells[1],
      workspace: cells[2] || "-",
      branch: cells[3] || "-",
      run_id: cells[4] || null,
      session_id: cells[5] || null,
    });
  }
  return { agents: rows };
}

export function buildView(snapshot, fanoutState, previousOrder = [], options = {}) {
  const rows = sortSticky(flattenSnapshot(snapshot, fanoutState), previousOrder);
  const lines = [renderTable(rows, options), "", renderFooter(rows)];
  return { rows, text: lines.join("\n"), order: rows.map((r) => r.key) };
}

const USAGE = "usage: node src/status.mjs [--once] [--interval SECONDS]";

export function parseArgs(argv) {
  const opts = { once: false, intervalSeconds: 3 };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--once") opts.once = true;
    else if (arg === "--interval") {
      const value = Number(argv[++i]);
      if (!Number.isFinite(value) || value <= 0) throw new Error("--interval needs positive seconds");
      opts.intervalSeconds = value;
    } else if (arg === "--help" || arg === "-h") opts.help = true;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return opts;
}

export async function main(argv = process.argv.slice(2), env = process.env) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    console.error(`status: ${err.message}`);
    console.error(USAGE);
    return 2;
  }
  if (opts.help) {
    console.log(USAGE);
    return 0;
  }
  let previousOrder = [];
  let stopped = false;
  const stop = () => { stopped = true; };
  const interactive = !opts.once && process.stdin.isTTY;

  if (interactive) {
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (key) => {
      if (key === "q" || key === "Q" || key === "\u001b" || key === "\u0003") {
        stop();
        process.exit(0);
      }
    });
  }

  const renderOnce = async () => {
    let text;
    try {
      const { data } = await fetchSnapshot({ env });
      const view = buildView(data, loadState(env), previousOrder);
      previousOrder = view.order;
      text = view.text;
    } catch (err) {
      text = `fanout status: ${err.message}\n\nretrying…  q quits`;
    }
    if (interactive) {
      process.stdout.write("\u001b[2J\u001b[H" + text + "\n");
    } else {
      console.log(text);
    }
  };

  await renderOnce();
  if (opts.once || !interactive) return 0;

  while (!stopped) {
    await new Promise((resolve) => setTimeout(resolve, opts.intervalSeconds * 1000));
    if (stopped) break;
    await renderOnce();
  }
  return 0;
}

if (process.argv[1] && import.meta.url === (await import("node:url")).pathToFileURL(process.argv[1]).href) {
  main().then((code) => process.exit(code));
}
