#!/usr/bin/env node
// fanout.mjs - hc-era fanout: N tasks -> N git worktrees -> N hc terminals.
//
// The TUI-era fanout plugin drove `herdr worktree/pane/agent` verbs, which belong to the legacy app.
// This drives herdr-core only: `git worktree add` for isolation and `hc run --bg` / `hc wait` / `hc read`
// for execution, so it works headlessly and across machines (`--on <machine>`).
//
// Usage:
//   node bin/fanout.mjs --tasks tasks.json --repo <path> [--dry-run] [--max-parallel 4]
//                       [--worktree-root ~/.herdr/worktrees] [--command "<argv shell string>"] [--on mac]
//
// tasks.json: [{ "id": "T-1", "branch": "t-1-demo", "kind": "codex", "prompt": "..." }]
// `kind` is the agent binary to launch in the worktree. `--command` overrides it entirely, which is how
// the plumbing is tested without spending a model call.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const argv = process.argv.slice(2);
const opt = { dryRun: false, maxParallel: 4, worktreeRoot: path.join(os.homedir(), ".herdr", "worktrees"), on: null, command: null };
const fail = (msg) => { console.error(`fanout: ${msg}`); process.exit(1); };

for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--dry-run") opt.dryRun = true;
  else if (a === "--tasks") opt.tasks = argv[++i];
  else if (a === "--repo") opt.repo = argv[++i];
  else if (a === "--max-parallel") opt.maxParallel = Number(argv[++i]);
  else if (a === "--worktree-root") opt.worktreeRoot = argv[++i];
  else if (a === "--command") opt.command = argv[++i];
  else if (a === "--on") opt.on = argv[++i];
  else if (a === "--help" || a === "-h") { console.log("see the header of this file"); process.exit(0); }
  else fail(`unknown argument ${a}`);
}
if (!opt.tasks) fail("--tasks is required");
if (!opt.repo) fail("--repo is required");

const tasksPath = path.resolve(opt.tasks);
if (!existsSync(tasksPath)) fail(`tasks file not found: ${tasksPath}`);
const tasks = JSON.parse(readFileSync(tasksPath, "utf8").replace(/^\uFEFF/, ""));
if (!Array.isArray(tasks) || tasks.length === 0) fail("tasks file must be a non-empty JSON array");

const repo = path.resolve(opt.repo);
if (!existsSync(path.join(repo, ".git"))) fail(`not a git repo: ${repo}`);
const dirty = spawnSync("git", ["-C", repo, "status", "--porcelain"], { encoding: "utf8" });
if ((dirty.stdout || "").trim().length > 0) fail("refusing to fan out: the repo has uncommitted changes");

const repoName = path.basename(repo);
const hc = process.env.HC_BIN || "hc";
const steps = [];

function plan(task) {
  const slug = String(task.branch || task.id).replace(/[^A-Za-z0-9._-]+/g, "-");
  const worktree = path.join(opt.worktreeRoot, repoName, slug);
  const runArgs = ["run", "--bg", "--name", slug, "--cwd", worktree, "--label", `fanout=${task.id}`];
  if (opt.on) runArgs.push("--on", opt.on);
  const command = opt.command || task.kind;
  // The agent binary is launched bare; the prompt is delivered with `hc send --if idle` once it is up,
  // which is how hc models "wait until the program is ready to be talked to".
  const launch = [command];
  return { task, slug, worktree, addWorktree: ["git", ["-C", repo, "worktree", "add", "-b", task.branch, worktree]], run: [hc, [...runArgs, ...launch]] };
}

for (const t of tasks) steps.push(plan(t));

if (opt.dryRun) {
  console.log(`fanout: ${steps.length} task(s), repo ${repo}, dry run`);
  for (const s of steps) {
    console.log(`  worktree-add: ${s.addWorktree[0]} ${s.addWorktree[1].join(" ")}`);
    console.log(`  hc-run:       ${s.run[0]} ${s.run[1].map((x) => (/\s/.test(x) ? JSON.stringify(x) : x)).join(" ")}`);
  }
  console.log(`fanout: 0 started, ${steps.length} planned`);
  process.exit(0);
}

const results = [];
let index = 0;
async function worker() {
  while (index < steps.length) {
    const s = steps[index++];
    const rec = { id: s.task.id, branch: s.task.branch, worktree: s.worktree, status: "failed", terminal: null, error: null };
    try {
      mkdirSync(path.dirname(s.worktree), { recursive: true });
      const add = spawnSync(s.addWorktree[0], s.addWorktree[1], { encoding: "utf8" });
      if (add.status !== 0) throw new Error((add.stderr || add.stdout || "git worktree add failed").trim().slice(0, 300));
      const run = spawnSync(s.run[0], s.run[1], { encoding: "utf8" });
      const out = `${run.stdout || ""}${run.stderr || ""}`.trim();
      let address = null;
      for (const line of out.split("\n")) {
        try { const j = JSON.parse(line); if (j.address) address = j.address; } catch {}
      }
      if (run.status !== 0 && !address) throw new Error(out.slice(0, 300) || "hc run failed");
      rec.terminal = address;
      if (!opt.command && s.task.prompt) {
        const target = address || s.slug;
        const send = spawnSync(hc, ["send", target, s.task.prompt, "--if", "idle", "--wait", "--timeout", "90"], { encoding: "utf8" });
        if (send.status !== 0) rec.warning = `${(send.stderr || send.stdout || "prompt not delivered").trim().slice(0, 200)}`;
      }
      rec.status = "started";
    } catch (err) {
      rec.error = err.message;
    }
    results.push(rec);
    console.log(`fanout: ${rec.id} ${rec.status}${rec.terminal ? " " + rec.terminal : ""}${rec.error ? " :: " + rec.error : ""}`);
  }
}
await Promise.all(Array.from({ length: Math.min(opt.maxParallel, steps.length) }, worker));

const stateDir = process.env.HC_FANOUT_STATE || path.join(os.homedir(), ".hc-fanout");
mkdirSync(stateDir, { recursive: true });
const stamp = path.join(stateDir, `run-${Date.now()}.json`);
writeFileSync(stamp, JSON.stringify({ repo, tasks: results }, null, 2));
const started = results.filter((r) => r.status === "started").length;
console.log(`fanout: ${started} started, ${results.length - started} failed; state ${stamp}`);
process.exit(started === results.length ? 0 : 1);
