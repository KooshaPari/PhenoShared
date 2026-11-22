#!/usr/bin/env node
// hc-rpc.mjs - one JSON-RPC call against herdr-core over `hc connect`.
//
// Why: hc documents (doc.get / doc.set) are API-only, with no CLI verb, so any sidecar that wants to
// publish state for the app to read needs a tiny client. This is that client.
//
// Usage: node hc-rpc.mjs <method> '<params-json>'
// Exit:  0 on a result, 2 on a JSON-RPC error, 1 on transport/timeout.
import { spawn } from "node:child_process";

const [, , method, paramsArg] = process.argv;
if (!method) {
  console.error("usage: node hc-rpc.mjs <method> '<params-json>'");
  process.exit(1);
}
let params = {};
try {
  params = paramsArg ? JSON.parse(paramsArg) : {};
} catch (err) {
  console.error(`bad params json: ${err.message}`);
  process.exit(1);
}

const bin = process.env.HC_BIN || "hc";
const child = spawn(bin, ["connect"], { stdio: ["pipe", "pipe", "inherit"], windowsHide: true });

let buffer = "";
let done = false;
const finish = (code, payload) => {
  if (done) return;
  done = true;
  if (payload !== undefined) console.log(JSON.stringify(payload));
  try { child.kill(); } catch {}
  process.exit(code);
};

child.stdout.on("data", (chunk) => {
  buffer += chunk.toString("utf8");
  let idx;
  while ((idx = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, idx).trim();
    buffer = buffer.slice(idx + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { continue; }
    if (msg.id !== 1) continue; // notifications (events/heartbeat) are ignored
    if (msg.error) return finish(2, msg);
    return finish(0, msg.result);
  }
});

child.on("error", (err) => {
  console.error(`cannot run ${bin}: ${err.message}`);
  finish(1);
});

child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) + "\n");

setTimeout(() => {
  console.error(`timeout waiting for ${method}`);
  finish(1);
}, Number(process.env.HC_RPC_TIMEOUT_MS || 8000)).unref();
