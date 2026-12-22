import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { createHost, reloadPlugins, dispatchVerb, statusSnapshot } from "../core.js";

const CONFIG = {
  plugins: [
    { id: "revive", enabled: true, source: "plugins/revive.js", config: {} },
    { id: "state-sync", enabled: true, source: "plugins/state-sync.js", config: {} },
  ],
};

function fixture({ config = CONFIG, sources = {}, hc, herdrExtras = {} } = {}) {
  const store = new Map();
  const herdr = {
    shared: (key) => store.get(key),
    setShared: (key, value) => store.set(key, JSON.parse(JSON.stringify(value))),
    hc: hc || (async (args) => ({ code: 0, stdout: JSON.stringify(args), stderr: "" })),
    ...herdrExtras,
  };
  const files = { "plugins.json": JSON.stringify(config) };
  for (const [name, source] of Object.entries(sources)) files[name] = source;
  const host = createHost(herdr);
  const reload = async () => {
    const status = await reloadPlugins(host, {
      configPath: "plugins.json",
    readText: async (path) => files[path] ?? (path.startsWith("plugins/") ? `// fixture ${path}\n` : null),
      importModule: async (path, source) => {
        const name = path.replace(/^.*plugins\//, "").replace(/\.js$/, "");
        if (name === "revive") return await import("../plugins/revive.js");
        if (name === "state-sync") return await import("../plugins/state-sync.js");
        throw new Error(`unexpected plugin ${name}`);
      },
    });
    return { status, store, files };
  };
  return { host, herdr, store, files, reload };
}

test("plugins load from config and register verbs", async () => {
  const { host, reload } = fixture();
  const { status } = await reload();
  assert.equal(status.ok, true);
  assert.deepEqual([...host.plugins.keys()], ["revive", "state-sync"]);
  for (const verb of ["revive.queue", "revive.replay", "state.snapshot", "state.event", "state.reconcile"]) {
    assert.equal(host.verbs.has(verb), true, verb);
  }
});

test("disabled plugin is not loaded and config errors are reported", async () => {
  const { host, reload } = fixture({ config: { plugins: [{ id: "revive", enabled: false }] } });
  const { status } = await reload();
  assert.equal(status.ok, true);
  assert.equal(host.plugins.size, 0);

  const bad = fixture({ config: { plugins: [{ id: "x" }, { id: "x" }] } });
  const badStatus = await bad.reload();
  assert.equal(badStatus.status.ok, false);
  assert.match(badStatus.status.error, /duplicate plugin id/);
});

test("state snapshot reads live spaces, panes, focus and layout", async () => {
  const live = {
    spaces: () => [{ id: "sp1", tabs: [{ id: "tb1" }] }],
    panes: () => [{ id: "pe1", tab: "tb1", terminal: "t1" }],
    focused: () => ({ space: "sp1", tab: "tb1", pane: "pe1" }),
    layout: () => ({ split: "right", children: [{ id: "pe1" }] }),
  };
  const { host, reload } = fixture({ herdrExtras: live });
  await reload();
  const result = await dispatchVerb(host, { verb: "state.snapshot", payload: {} });
  assert.deepEqual(result.snapshot.spaces, live.spaces());
  assert.deepEqual(result.snapshot.panes, live.panes());
  assert.deepEqual(result.snapshot.focused, live.focused());
  assert.deepEqual(result.snapshot.layout, live.layout());
});

test("revive queues a lost terminal and replays through hc", async () => {
  const calls = [];
  const { host, reload } = fixture({
    hc: async (args) => {
      calls.push(args);
      return { code: 0, stdout: "", stderr: "" };
    },
  });
  await reload();
  const queued = await dispatchVerb(host, {
    verb: "revive.queue",
    payload: { terminal: "t9", command: ["sh"] },
  });
  assert.deepEqual(queued, { queued: true, terminal: "t9", seq: 0 });
  const replay = await dispatchVerb(host, { verb: "revive.replay", payload: {} });
  assert.deepEqual(replay, { attempts: [{ terminal: "t9", status: "revived", code: 0 }], pending: 0 });
  assert.deepEqual(calls[0], ["run", "--bg", "--keep", "--name", "t9", "sh"]);
});

test("state sync resolves by queue order, not timestamp or seq", async () => {
  const { host, reload } = fixture();
  await reload();
  for (const event of [
    { seq: 99, kind: "pane", data: { id: "p1", label: "old", orientation: "right" } },
    { seq: 1, kind: "pane", data: { id: "p1", label: "new", orientation: "down" } },
  ]) {
    await dispatchVerb(host, { verb: "state.event", payload: event });
  }
  const result = await dispatchVerb(host, { verb: "state.reconcile", payload: {} });
  assert.deepEqual(result.merged.p1, { id: "p1", label: "new", orientation: "down" });
  assert.equal(result.events, 2);
});

test("hot reload changes generation when config or plugin source changes", async () => {
  const { host, reload, files } = fixture();
  const first = await reload();
  const second = await reload();
  assert.equal(second.status.generation, first.status.generation);
  files["plugins.json"] = JSON.stringify({ plugins: [] });
  const third = await reload();
  assert.notEqual(third.status.generation, first.status.generation);
  assert.equal(host.plugins.size, 0);
  assert.equal(statusSnapshot(host).generation, third.status.generation);
});

test("reload generation changes when a plugin source changes", async () => {
  const { host, reload, files } = fixture();
  const first = await reload();
  const second = await reload();
  assert.equal(second.status.generation, first.status.generation);
  files["plugins/revive.js"] = `${files["plugins/revive.js"] ?? "// fixture plugins/revive.js\n"}\n// changed\n`;
  const third = await reload();
  assert.notEqual(third.status.generation, first.status.generation);
  assert.equal(statusSnapshot(host).generation, third.status.generation);
});

test("shipped config matches source and plugin files", async () => {
  const root = new URL("../", import.meta.url);
  const config = JSON.parse(await readFile(new URL("plugins.json", root), "utf8"));
  assert.equal(config.plugins.length, 2);
  assert.deepEqual(config.plugins.map((p) => p.id), ["revive", "state-sync"]);
  for (const plugin of config.plugins) {
    await readFile(new URL(plugin.source, root), "utf8");
  }
});
