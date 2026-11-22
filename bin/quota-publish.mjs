#!/usr/bin/env node
// quota-publish.mjs - hc-era quota sidecar.
//
// Reads local usage counters (the same collector the Agent usage app mod uses, so there is exactly one
// source of truth), then publishes the result into a herdr-core document named "quota". Any app mod or
// `hc` client can read it with doc.get, and nothing leaves the machine.
//
// Usage:
//   node quota-publish.mjs            publish once
//   node quota-publish.mjs --watch    publish every --interval seconds (default 300)
//   node quota-publish.mjs --print    print the summary, do not publish
//
// Exit codes: 0 ok, 2 publish conflict/JSON-RPC error, 1 collector or transport failure.
import { spawnSync } from "node:child_process";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const DOC = process.env.HC_QUOTA_DOC || "quota";
const ROOT = process.env.APPDATA ? path.join(process.env.APPDATA, "herdr-app") : path.join(os.homedir(), ".config", "herdr-app");
const COLLECTOR = process.env.HC_QUOTA_COLLECTOR || path.join(ROOT, "mods", "herdr-agent-usage", "collect.py");

function pythonCandidates() {
  return process.env.HC_QUOTA_PYTHON ? [process.env.HC_QUOTA_PYTHON] : ["python", "C:\\Python314\\python.exe", "python3"];
}

function runCollector() {
  let lastErr = "no python candidate ran";
  for (const exe of pythonCandidates()) {
    const res = spawnSync(exe, [COLLECTOR], { encoding: "utf8", windowsHide: true, timeout: 120000 });
    if (res.status === 0 && res.stdout && res.stdout.trim().startsWith("{")) return JSON.parse(res.stdout);
    lastErr = res.error ? res.error.message : `exit ${res.status}: ${(res.stderr || "").slice(0, 200)}`;
  }
  throw new Error(`collector failed: ${lastErr}`);
}

function summarize(raw) {
  const now = Math.floor(Date.now() / 1000);
  const out = { generated_at: raw.generated_at ?? now, providers: {} };
  for (const [id, p] of Object.entries(raw)) {
    if (!p || typeof p !== "object" || !("installed" in p)) continue;
    const windows = [];
    // codex reports a single `limits` object; other providers may report a list or map of windows.
    const source = p.limits ?? p.windows ?? null;
    const entries = Array.isArray(source)
      ? source.map((w, i) => [w?.label ?? `window${i + 1}`, w])
      : source && typeof source === "object"
        ? Object.entries(source)
        : [];
    for (const [key, w] of entries) {
      if (!w || typeof w !== "object") continue;
      const percent = w.used ?? w.percent ?? w.usage_percent ?? null;
      const resetsIn = w.resets_at ? Math.max(0, Math.round((w.resets_at - now) / 60)) : (w.resets_in ?? null);
      windows.push({
        name: w.label ?? key,
        percent,
        resets_in_minutes: resetsIn,
        window_minutes: w.window_minutes ?? null,
      });
    }
    out.providers[id] = {
      installed: p.installed,
      signed_in: p.signed_in ?? null,
      plan: p.plan ?? null,
      auth_mode: p.auth_mode ?? null,
      last_active: p.last_active ?? null,
      windows,
      today: p.totals?.today ?? null,
    };
  }
  return out;
}

function rpc(method, params) {
  const client = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "lib", "hc-rpc.mjs");
  const res = spawnSync(process.execPath, [client, method, JSON.stringify(params)], {
    encoding: "utf8",
    windowsHide: true,
    timeout: 15000,
  });
  if (res.status !== 0) throw new Error(`${method} failed: ${(res.stdout || res.stderr || "").trim().slice(0, 300)}`);
  return JSON.parse(res.stdout);
}

function publish(summary) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const cur = rpc("doc.get", { name: DOC });
    const version = Number(cur?.version ?? 0);
    try {
      const res = rpc("doc.set", { name: DOC, value: JSON.stringify(summary), version });
      return res.version;
    } catch (err) {
      if (!/version|conflict/i.test(err.message) || attempt === 2) throw err;
    }
  }
  throw new Error("could not publish after 3 attempts");
}

const args = process.argv.slice(2);
const watch = args.includes("--watch");
const printOnly = args.includes("--print");
const interval = Number((args.find((a) => a.startsWith("--interval=")) || "").split("=")[1] || 300);

function once() {
  const summary = summarize(runCollector());
  if (printOnly) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }
  const version = publish(summary);
  const providers = Object.keys(summary.providers);
  const windows = providers.flatMap((p) => summary.providers[p].windows.map((w) => `${p}:${w.name}=${w.percent}%`));
  console.log(`${new Date().toISOString()} published doc "${DOC}" v${version} providers=${providers.join(",")} windows=${windows.join(" ") || "none"}`);
}

if (watch) {
  for (;;) {
    try { once(); } catch (err) { console.error(`${new Date().toISOString()} ${err.message}`); }
    await new Promise((r) => setTimeout(r, interval * 1000));
  }
} else {
  try { once(); } catch (err) { console.error(err.message); process.exit(err.message.includes("publish") ? 2 : 1); }
}
