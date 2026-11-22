// Plain-node self check. No framework, no network, no real herdr calls.
import assert from "node:assert/strict";
import { mkdtempSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { safeParseJson } from "../src/herdr.mjs";
import {
  agentStartArgv,
  paneSplitArgv,
  planTaskSteps,
  readTasksFile,
  resolveTasksPath,
  runFanout,
  statePath,
  worktreeCreateArgv,
} from "../src/fanout.mjs";

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`ok ${passed} - ${name}`);
  } catch (err) {
    console.error(`not ok ${passed + 1} - ${name}`);
    console.error(err && err.stack ? err.stack : err);
    process.exitCode = 1;
    throw err;
  }
}

// (a) envelope JSON parses
check("parses a result envelope", () => {
  const res = safeParseJson('{"result":{"pane":{"pane_id":"p1"}}}');
  assert.equal(res.ok, true);
  assert.deepEqual(res.value, { result: { pane: { pane_id: "p1" } } });
});

// (b) junk prefix line before JSON
check("tolerates a junk prefix line", () => {
  const res = safeParseJson('junk line\n{"result":{}}');
  assert.equal(res.ok, true);
  assert.deepEqual(res.value, { result: {} });
});

// (c) non-JSON input reports failure
check("reports ok:false on non-JSON", () => {
  const res = safeParseJson("not json");
  assert.equal(res.ok, false);
  assert.equal(typeof res.error, "string");
});

// (d) exact argv arrays
const task = { id: "alpha", branch: "fanout/alpha", kind: "codex", prompt: "do work" };
const ctx = {
  repo: "E:\\repo",
  worktreeRoot: "E:\\wt",
  repoName: "repo",
  worktreePath: "E:\\wt\\repo\\fanout-alpha",
};

check("worktree create argv", () => {
  assert.deepEqual(worktreeCreateArgv(task, ctx), [
    "worktree", "create", "--cwd", "E:\\repo", "--branch", "fanout/alpha", "--label", "alpha",
  ]);
  assert.deepEqual(worktreeCreateArgv(task, { ...ctx, base: "main" }), [
    "worktree", "create", "--cwd", "E:\\repo", "--branch", "fanout/alpha", "--label", "alpha", "--base", "main",
  ]);
});

check("pane split argv", () => {
  assert.deepEqual(paneSplitArgv(ctx), [
    "pane", "split", "--current", "--direction", "right", "--cwd", "E:\\wt\\repo\\fanout-alpha", "--no-focus",
  ]);
});

check("agent start argv", () => {
  assert.deepEqual(agentStartArgv(task, "p1"), [
    "agent", "start", "fanout-alpha", "--kind", "codex", "--pane", "p1",
  ]);
});

check("planTaskSteps matches the builders", () => {
  const plan = planTaskSteps(task, ctx);
  assert.deepEqual(plan.map((s) => s.step), [
    "worktree-create", "pane-split", "agent-start", "agent-wait-idle", "pane-send-text",
  ]);
  assert.deepEqual(plan[0].argv, worktreeCreateArgv(task, ctx));
  assert.deepEqual(plan[1].argv, paneSplitArgv(ctx));
  assert.deepEqual(plan[2].argv, agentStartArgv(task, "<pane-id>"));
});

// (e) dry-run writes no state file
const tmpRoot = mkdtempSync(path.join(os.tmpdir(), "fanout-selfcheck-"));
try {
  const repo = path.join(tmpRoot, "repo");
  spawnSync("git", ["init", "-q", repo], { encoding: "utf8", windowsHide: true });
  const tasksFile = path.join(tmpRoot, "tasks.json");
  writeFileSync(tasksFile, JSON.stringify([task]), "utf8");
  const env = {
    ...process.env,
    HERDR_PLUGIN_STATE_DIR: path.join(tmpRoot, "state"),
    // Preflight only inspects the drive letter; dry run never creates it.
    HERDR_WORKTREE_ROOT: path.join("E:\\koosh\\Agents\\scratch", `fanout-selfcheck-${process.pid}`),
    HERDR_BIN_PATH: path.join(tmpRoot, "no-such-herdr"),
  };

  await (async () => {
    const originalLog = console.log;
    console.log = () => {};
    try {
      const summary = await runFanout(
        { run: false, dryRun: true, tasks: tasksFile, maxParallel: 1, repo, base: null, timeoutMs: 5000 },
        env,
      );
      assert.equal(summary.planned, 1);
    } finally {
      console.log = originalLog;
    }
  })();

  check("dry-run writes no state file", () => {
    assert.equal(existsSync(statePath(env)), false);
  });
} finally {
  rmSync(tmpRoot, { recursive: true, force: true });
}

check("resolveTasksPath prefers the workspace cwd from context", () => {
  const ws = mkdtempSync(path.join(os.tmpdir(), "fanout-ws-"));
  const other = mkdtempSync(path.join(os.tmpdir(), "fanout-other-"));
  const cwd = process.cwd();
  try {
    writeFileSync(path.join(ws, "tasks.json"), "[]");
    const env = { HERDR_PLUGIN_CONTEXT_JSON: JSON.stringify({ workspace_cwd: ws }) };
    process.chdir(other);
    assert.equal(resolveTasksPath("tasks.json", env), path.join(ws, "tasks.json"));
  } finally {
    process.chdir(cwd);
    rmSync(ws, { recursive: true, force: true });
    rmSync(other, { recursive: true, force: true });
  }
});

check("resolveTasksPath reports every searched path when the file is missing", () => {
  const empty = mkdtempSync(path.join(os.tmpdir(), "fanout-none-"));
  try {
    const env = { HERDR_PLUGIN_CONTEXT_JSON: JSON.stringify({ workspace_cwd: empty }) };
    assert.throws(
      () => resolveTasksPath("absent-tasks.json", env),
      /tasks file not found: absent-tasks\.json \(searched:/,
    );
  } finally {
    rmSync(empty, { recursive: true, force: true });
  }
});

check("readTasksFile tolerates a UTF-8 BOM", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "fanout-bom-"));
  try {
    const file = path.join(dir, "tasks.json");
    writeFileSync(file, "\uFEFF" + JSON.stringify([{ id: "T-1", branch: "b", kind: "codex", prompt: "p" }]));
    const tasks = readTasksFile(file);
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].id, "T-1");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

console.log(`\nself-check: ${passed} checks passed`);
