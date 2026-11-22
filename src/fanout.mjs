// koosh.fanout - N tasks -> N worktrees -> N agents.
// Zero dependencies. Every herdr call is an argv array.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { formatArgv, herdrJson, herdrJsonLoose, runHerdr, safeParseJson, unwrapResult } from "./herdr.mjs";
const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const ALLOWED_KINDS = [
  "pi", "claude", "codex", "gemini", "cursor", "devin", "agy", "cline", "omp",
  "mastracode", "opencode", "copilot", "kimi", "kiro", "droid", "amp", "grok",
  "hermes", "kilo", "qodercli", "qwen", "letta", "maki", "muse",
];

export const DEFAULT_WAIT_MS = 120_000;

export function parseArgs(argv) {
  const opts = {
    run: false,
    dryRun: false,
    tasks: "tasks.json",
    maxParallel: 4,
    repo: null,
    base: null,
    timeoutMs: 30_000,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case "--run": opts.run = true; break;
      case "--dry-run": opts.dryRun = true; break;
      case "--tasks": opts.tasks = requireValue(argv, ++i, arg); break;
      case "--max-parallel": {
        const raw = requireValue(argv, ++i, arg);
        const n = Number(raw);
        if (!Number.isInteger(n) || n < 1) throw new Error(`--max-parallel must be a positive integer, got ${raw}`);
        opts.maxParallel = n;
        break;
      }
      case "--repo": opts.repo = requireValue(argv, ++i, arg); break;
      case "--base": opts.base = requireValue(argv, ++i, arg); break;
      case "--timeout": {
        const n = Number(requireValue(argv, ++i, arg));
        if (!Number.isFinite(n) || n <= 0) throw new Error("--timeout must be a positive number of milliseconds");
        opts.timeoutMs = n;
        break;
      }
      case "--help":
      case "-h":
        opts.help = true;
        break;
      default:
        throw new Error(`unknown argument: ${arg}`);
    }
  }
  if (!opts.run && !opts.dryRun && !opts.help) {
    throw new Error("choose --run or --dry-run (use --tasks <file>)");
  }
  if (opts.run && opts.dryRun) throw new Error("--run and --dry-run are mutually exclusive");
  return opts;
}

function requireValue(argv, index, flag) {
  const value = argv[index];
  if (value === undefined || value.startsWith("--")) throw new Error(`${flag} needs a value`);
  return value;
}

export function validateKind(kind) {
  if (typeof kind !== "string" || !kind) throw new Error("task.kind must be a non-empty string");
  if (kind === "jcode") {
    throw new Error("kind 'jcode' is not supported by `herdr agent start`; use `herdr pane run <pane> \"jcode --resume <id>\"` instead");
  }
  if (!ALLOWED_KINDS.includes(kind)) {
    throw new Error(`unsupported agent kind '${kind}' (allowed: ${ALLOWED_KINDS.join(" ")})`);
  }
  return kind;
}

const BRANCH_RE = /^[A-Za-z0-9][A-Za-z0-9._\/-]*$/;

export function validateTasks(raw) {
  if (!Array.isArray(raw)) throw new Error("tasks file must be a JSON array");
  if (raw.length === 0) throw new Error("tasks file is empty");
  const seenIds = new Set();
  const seenBranches = new Set();
  return raw.map((task, index) => {
    const where = `task[${index}]`;
    if (!task || typeof task !== "object" || Array.isArray(task)) throw new Error(`${where} must be an object`);
    const id = task.id;
    if (typeof id !== "string" || !id.trim()) throw new Error(`${where}.id must be a non-empty string`);
    if (seenIds.has(id)) throw new Error(`${where}.id duplicated: ${id}`);
    seenIds.add(id);
    const branch = task.branch;
    if (typeof branch !== "string" || !BRANCH_RE.test(branch)) {
      throw new Error(`${where}.branch must match ${BRANCH_RE} (got ${JSON.stringify(branch)})`);
    }
    if (seenBranches.has(branch)) throw new Error(`${where}.branch duplicated: ${branch}`);
    seenBranches.add(branch);
    validateKind(task.kind);
    if (typeof task.prompt !== "string" || !task.prompt.trim()) throw new Error(`${where}.prompt must be a non-empty string`);
    return { id, branch, kind: task.kind, prompt: task.prompt };
  });
}

/** Parse `worktrees.directory` from a TOML config body (top-level or [worktrees]). */
export function worktreeRootFromConfig(configText) {
  if (typeof configText !== "string") return null;
  let section = "";
  for (const rawLine of configText.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const header = line.match(/^\[([^\]]+)\]$/);
    if (header) {
      section = header[1].trim();
      continue;
    }
    const kv = line.match(/^([A-Za-z0-9_.-]+)\s*=\s*(.+)$/);
    if (!kv) continue;
    const key = kv[1];
    if (key !== "directory" && key !== "worktrees.directory" && !(section === "worktrees" && key === "directory")) continue;
    if (key === "directory" && section !== "worktrees" && section !== "") continue;
    const value = kv[2].trim().replace(/^["']|["']$/g, "");
    if (value) return value;
  }
  return null;
}

export function defaultConfigPath(env = process.env) {
  if (env.HERDR_CONFIG_PATH) return env.HERDR_CONFIG_PATH;
  const appData = env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");
  return path.join(appData, "herdr", "config.toml");
}

export function resolveWorktreeRoot({ env = process.env, configText = null, home = os.homedir() } = {}) {
  let root = env.HERDR_WORKTREE_ROOT || worktreeRootFromConfig(configText || "");
  if (!root) {
    const cfgPath = defaultConfigPath(env);
    try {
      if (existsSync(cfgPath)) root = worktreeRootFromConfig(readFileSync(cfgPath, "utf8"));
    } catch {
      // unreadable config falls through to the default
    }
  }
  if (!root) root = path.join(home, ".herdr", "worktrees");
  if (root === "~") root = home;
  else if (root.startsWith("~/") || root.startsWith("~\\")) root = path.join(home, root.slice(2));
  return path.resolve(root);
}

export function driveOf(p) {
  const m = /^([A-Za-z]):/.exec(String(p));
  return m ? m[1].toUpperCase() : null;
}

/** Refuse worktree roots on C: (the host policy keeps bulky work off the system drive). */
export function assertWorktreeRootOnData(root) {
  const drive = driveOf(root);
  if (drive === "C") {
    throw new Error(`worktree root ${root} is on C:; set worktrees.directory (or HERDR_WORKTREE_ROOT) to a data drive such as E:`);
  }
  return root;
}

export function slugifyBranch(branch) {
  return String(branch).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function agentNameFor(task) {
  const base = String(task.id).toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return `fanout-${(base || "task").slice(0, 24)}`;
}

/** Exact argv for `herdr worktree create` for one task. */
export function worktreeCreateArgv(task, ctx) {
  const argv = ["worktree", "create", "--cwd", ctx.repo, "--branch", task.branch, "--label", task.id];
  if (ctx.base) argv.push("--base", ctx.base);
  return argv;
}

/** Exact argv for `herdr pane split` creating the task pane. */
export function paneSplitArgv(ctx) {
  return ["pane", "split", "--current", "--direction", "right", "--cwd", ctx.worktreePath, "--no-focus"];
}

/** Exact argv for `herdr agent start` inside the task pane. */
export function agentStartArgv(task, paneId) {
  return ["agent", "start", agentNameFor(task), "--kind", task.kind, "--pane", paneId];
}

/** The exact argv sequence for one task. Pane id comes from the split step. */
export function planTaskSteps(task, ctx) {
  const wt = ctx.worktreePath || path.join(ctx.worktreeRoot, ctx.repoName, slugifyBranch(task.branch));
  const agent = agentNameFor(task);
  const create = worktreeCreateArgv(task, ctx);
  const split = paneSplitArgv({ ...ctx, worktreePath: wt });
  const start = agentStartArgv(task, "<pane-id>");
  return [
    { step: "worktree-create", argv: create, cwd: wt },
    { step: "pane-split", argv: split, cwd: wt },
    { step: "agent-start", argv: start, cwd: wt },
    { step: "agent-wait-idle", argv: ["agent", "wait", agent, "--until", "idle", "--timeout", String(DEFAULT_WAIT_MS)], cwd: wt },
    { step: "pane-send-text", argv: ["pane", "send-text", "<pane-id>", task.prompt], cwd: wt },
  ];
}

export function pickWorktreePath(result) {
  if (!result || typeof result !== "object") return null;
  return (
    result.worktree?.path ??
    result.worktree?.worktree_path ??
    result.path ??
    result.worktree_path ??
    result.worktree?.directory ??
    null
  );
}

export function pickPaneId(result) {
  if (!result || typeof result !== "object") return null;
  return (
    result.pane?.pane_id ??
    result.pane_id ??
    result.pane?.id ??
    result.id ??
    null
  );
}

/**
 * Extract a pane id from `pane split` output: JSON envelope first, then a bare
 * id echoed on a single line.
 */
export function paneIdFromOutput(stdout) {
  const parsed = safeParseJson(stdout);
  if (parsed.ok) {
    try {
      const id = pickPaneId(unwrapResult(parsed.value));
      if (id) return String(id);
    } catch {
      // an error envelope falls through to the text scan
    }
  }
  const first = String(stdout ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean);
  if (first && /^[A-Za-z0-9._:-]{1,64}$/.test(first)) return first;
  return null;
}

export function stateDir(env = process.env) {
  return env.HERDR_PLUGIN_STATE_DIR || path.join(PLUGIN_ROOT, ".state");
}

export function statePath(env = process.env) {
  return path.join(stateDir(env), "state.json");
}

export function loadState(env = process.env) {
  const file = statePath(env);
  if (!existsSync(file)) return { version: 1, tasks: {} };
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8"));
    if (!parsed || typeof parsed !== "object" || typeof parsed.tasks !== "object" || parsed.tasks === null) {
      return { version: 1, tasks: {} };
    }
    return { version: 1, tasks: parsed.tasks };
  } catch {
    return { version: 1, tasks: {} };
  }
}

export function saveState(state, env = process.env) {
  const file = statePath(env);
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  writeFileSync(tmp, JSON.stringify(state, null, 2) + "\n", "utf8");
  renameSync(tmp, file);
}

export function runGit(args, cwd) {
  const res = spawnSync("git", args, { cwd, encoding: "utf8", windowsHide: true });
  return { code: res.status ?? 1, stdout: res.stdout || "", stderr: res.stderr || "", error: res.error };
}

export function repoFromContext(env = process.env) {
  if (env.HERDR_PLUGIN_CONTEXT_JSON) {
    try {
      const ctx = JSON.parse(env.HERDR_PLUGIN_CONTEXT_JSON);
      const candidate =
        ctx.cwd ?? ctx.path ?? ctx.workspace_cwd ?? ctx.workspace?.cwd ?? ctx.workspace?.path ?? null;
      if (typeof candidate === "string" && candidate.trim()) return candidate;
    } catch {
      // ignore malformed context
    }
  }
  return null;
}

export function preflight({ repo, tasks, env = process.env }) {
  const absRepo = path.resolve(repo);
  const inside = runGit(["rev-parse", "--show-toplevel"], absRepo);
  if (inside.code !== 0) throw new Error(`not a git repository: ${absRepo}`);
  const status = runGit(["status", "--porcelain"], absRepo);
  if (status.code !== 0) throw new Error(`git status failed in ${absRepo}: ${status.stderr.trim()}`);
  if (status.stdout.trim()) {
    throw new Error(`repo ${absRepo} has uncommitted changes; commit or stash them first:\n${status.stdout.trim()}`);
  }
  for (const task of tasks) {
    const exists = runGit(["show-ref", "--verify", "--quiet", `refs/heads/${task.branch}`], absRepo);
    if (exists.code === 0) throw new Error(`branch already exists locally: ${task.branch} (task ${task.id})`);
  }
  const root = assertWorktreeRootOnData(resolveWorktreeRoot({ env }));
  return { repo: absRepo, worktreeRoot: root, repoName: path.basename(absRepo) };
}

function logTask(task, message) {
  console.log(`[${task.id}] ${message}`);
}

async function runOne(task, ctx, state, env) {
  const { repo, worktreeRoot, repoName, base, timeoutMs, dryRun } = ctx;
  const existing = state.tasks[task.branch] || {};
  if (existing.outcome === "started" || existing.outcome === "done") {
    logTask(task, `skip: branch ${task.branch} already recorded (${existing.outcome})`);
    return { status: "skipped" };
  }
  const plan = planTaskSteps(task, { repo, worktreeRoot, repoName, base, worktreePath: existing.worktreePath });
  if (dryRun) {
    for (const step of plan) console.log(`  ${step.step}: herdr ${formatArgv(step.argv)}`);
    return { status: "planned" };
  }

  const record = {
    ...existing,
    id: task.id,
    branch: task.branch,
    kind: task.kind,
    outcome: "pending",
    updatedAt: new Date().toISOString(),
  };
  const commit = () => {
    record.updatedAt = new Date().toISOString();
    state.tasks[task.branch] = record;
    saveState(state, env);
  };

  try {
    let worktreePath = record.worktreePath;
    if (!worktreePath) {
      logTask(task, `worktree create ${task.branch}`);
      const created = await herdrJsonLoose(plan[0].argv, { timeoutMs, env });
      worktreePath =
        pickWorktreePath(created) || path.join(worktreeRoot, repoName, slugifyBranch(task.branch));
      record.worktreePath = worktreePath;
      record.outcome = "worktree-created";
      commit();
    } else {
      logTask(task, `reuse worktree ${worktreePath}`);
    }

    let paneId = record.paneId;
    if (!paneId) {
      logTask(task, "pane split");
      const splitRes = await runHerdr(plan[1].argv, { timeoutMs, env });
      paneId = paneIdFromOutput(splitRes.stdout);
      if (!paneId) throw new Error("pane split returned no pane id");
      record.paneId = paneId;
      record.outcome = "pane-created";
      commit();
    }

    const agentName = agentNameFor(task);
    if (!record.agentStarted) {
      logTask(task, `agent start ${agentName} (${task.kind})`);
      await herdrJsonLoose(["agent", "start", agentName, "--kind", task.kind, "--pane", paneId], { timeoutMs, env });
      record.agent = agentName;
      record.agentStarted = true;
      record.outcome = "agent-started";
      commit();
    }

    try {
      logTask(task, "wait for agent idle");
      await herdrJsonLoose(
        ["agent", "wait", agentName, "--until", "idle", "--timeout", String(DEFAULT_WAIT_MS)],
        { timeoutMs: Math.max(timeoutMs, DEFAULT_WAIT_MS + 10_000), env },
      );
    } catch (err) {
      logTask(task, `warning: agent wait failed (${err.message}); sending the prompt anyway`);
      record.waitWarning = err.message;
    }

    logTask(task, "send prompt");
    // send-text prints nothing on success; the exit code is the signal.
    await runHerdr(["pane", "send-text", paneId, task.prompt], { timeoutMs, env });
    record.outcome = "started";
    record.startedAt = new Date().toISOString();
    commit();
    logTask(task, "started");
    return { status: "started" };
  } catch (err) {
    record.outcome = "failed";
    record.error = err.message;
    commit();
    logTask(task, `FAILED: ${err.message}`);
    return { status: "failed", error: err.message };
  }
}

export function resolveTasksPath(tasksOpt, env = process.env) {
  if (path.isAbsolute(tasksOpt)) return tasksOpt;
  const candidates = [];
  const wsCwd = repoFromContext(env);
  if (wsCwd) candidates.push(path.resolve(wsCwd, tasksOpt));
  candidates.push(path.resolve(process.cwd(), tasksOpt));
  if (env.HERDR_PLUGIN_ROOT) candidates.push(path.resolve(env.HERDR_PLUGIN_ROOT, tasksOpt));
  candidates.push(path.resolve(tasksOpt));
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  const err = new Error(`tasks file not found: ${tasksOpt} (searched: ${candidates.join("; ")})`);
  err.searched = candidates;
  throw err;
}

export function readTasksFile(file) {
  const raw = readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  return validateTasks(JSON.parse(raw));
}

export async function runFanout(opts, env = process.env) {
  const tasksPath = resolveTasksPath(opts.tasks, env);
  const tasks = readTasksFile(tasksPath);

  const repo = opts.repo || repoFromContext(env) || process.cwd();
  const ctxBase = preflight({ repo, tasks, env });
  const ctx = { ...ctxBase, base: opts.base, timeoutMs: opts.timeoutMs, dryRun: opts.dryRun };

  console.log(`fanout: ${tasks.length} task(s), repo ${ctx.repo}`);
  console.log(`fanout: worktrees ${ctx.worktreeRoot}, parallelism ${opts.maxParallel}${opts.dryRun ? ", DRY RUN" : ""}`);
  if (!opts.dryRun) console.log(`fanout: state ${statePath(env)}`);

  const state = opts.dryRun ? { version: 1, tasks: {} } : loadState(env);
  const results = [];
  let next = 0;
  const workers = Array.from({ length: Math.min(opts.maxParallel, tasks.length) }, async () => {
    while (next < tasks.length) {
      const task = tasks[next++];
      results.push(await runOne(task, ctx, state, env));
    }
  });
  await Promise.all(workers);

  const count = (s) => results.filter((r) => r.status === s).length;
  const started = count("started");
  const skipped = count("skipped");
  const failed = count("failed");
  const planned = count("planned");
  console.log(`fanout: ${started} started, ${skipped} skipped, ${failed} failed${planned ? `, ${planned} planned` : ""}`);

  if (!opts.dryRun) {
    try {
      await runHerdr(
        ["notification", "show", `fanout: ${started}/${tasks.length} started`, "--body", `${failed} failed, ${skipped} skipped`, "--position", "top-right", "--sound", failed ? "request" : "done"],
        { timeoutMs: 5_000, env },
      );
    } catch {
      // notification is best-effort
    }
  }
  return { total: tasks.length, started, skipped, failed, planned, results };
}

function usage() {
  console.log("usage: node src/fanout.mjs (--run|--dry-run) --tasks tasks.json [--repo PATH] [--max-parallel 4] [--base REF]");
}

async function main(argv = process.argv.slice(2), env = process.env) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    console.error(`fanout: ${err.message}`);
    usage();
    return 2;
  }
  if (opts.help) {
    usage();
    return 0;
  }
  try {
    const summary = await runFanout(opts, env);
    return summary.failed > 0 ? 1 : 0;
  } catch (err) {
    console.error(`fanout: ${err.message}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((code) => process.exit(code));
}
