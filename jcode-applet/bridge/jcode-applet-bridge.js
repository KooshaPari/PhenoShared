#!/usr/bin/env node
// jcode-applet-bridge: loopback HTTP front door for a path-only Jcode daemon.
//
// Why this exists: Herdr mods can dial TCP only (connect/fetch/WebSocket), and
// Jcode's daemon speaks a path-based local socket. This proxy bridges the two
// without the mod ever spawning a process or holding a credential.
//
// It is started by the operator, never by the mod. It exits loudly rather than
// silently degrading, because an unfindable proxy is worse than no proxy.
//
// Usage:
//   node jcode-applet-bridge.js [--port 47821] [--socket <path>]
//
// Environment: JCODE_APPLET_PORT (port), JCODE_APPLET_SOCKET (socket path).

const crypto = require("crypto");
const http = require("http");
const net = require("net");
const fs = require("fs");
const os = require("os");
const path = require("path");

const LOOPBACK = "127.0.0.1";
const PROBE_TIMEOUT_MS = 400; // must stay well under the mod's 5s refresh and the 1s contract

function arg(name, fallback) {
  const i = process.argv.indexOf("--" + name);
  if (i !== -1 && process.argv[i + 1]) return process.argv[i + 1];
  return fallback;
}

// Port 8791 was measured occupied by another local service on this host
// (HTTP 401 "invalid pool client key"), so the default avoids it.
const port = Number(
  arg("port", process.env.JCODE_APPLET_PORT || "47821")
);
const socketArg = arg("socket", process.env.JCODE_APPLET_SOCKET || "");

function serversJsonPath() {
  const home = os.homedir();
  return path.join(home, ".jcode", "servers.json");
}

// Resolve the daemon socket at start. Never hardcode the Temp path: it moves.
function resolveSocket() {
  if (socketArg) return { socket: socketArg, source: "--socket/env" };
  try {
    const raw = fs.readFileSync(serversJsonPath(), "utf8");
    const parsed = JSON.parse(raw);
    const found = findSocket(parsed);
    if (found) return { socket: found, source: "servers.json" };
  } catch (e) {
    // Fall through to the documented default.
  }
  const fallback = path.join(os.tmpdir(), "jcode-koosh", "jcode.sock");
  return { socket: fallback, source: "default" };
}

function findSocket(node) {
  if (!node || typeof node !== "object") return null;
  if (typeof node.socket === "string" && node.socket) return node.socket;
  for (const v of Object.values(node)) {
    const r = findSocket(v);
    if (r) return r;
  }
  return null;
}

const { socket, source } = resolveSocket();

// Derive the Windows pipe name exactly as jcode does.
// Source of truth: crates/jcode-transport/src/windows.rs path_to_pipe_name.
//   stem = file_stem, [A-Za-z0-9_-] only, max 32, fallback "jcode"
//   normalized = path with \ replaced by /, ascii-lowercased
//   name = \\.\pipe\<stem>-<sha256(normalized)[0..16]>
// Verified against the crate's own test vector:
//   C:\a\b\jcode.sock -> \\.\pipe\jcode-52dfdb00b2f35a71
function derivePipeName(p) {
  const parts = String(p).split(/[\\/]/);
  const base = parts[parts.length - 1] || "";
  let stem = base.replace(/\.[^.]*$/, "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32);
  if (!stem) stem = "jcode";
  const normalized = String(p).split("\\").join("/").toLowerCase();
  const hash = crypto.createHash("sha256").update(normalized, "utf8").digest("hex");
  return "\\\\.\\pipe\\" + stem + "-" + hash.slice(0, 16);
}

function candidateEndpoints(sockPath) {
  // One exact derivation first; the raw path is kept only for non-Windows hosts
  // where the daemon really does bind a filesystem socket.
  return [
    { kind: "pipe", target: derivePipeName(sockPath), label: "derived pipe name" },
    { kind: "unix", target: sockPath, label: "AF_UNIX path" },
  ];
}

const candidates = candidateEndpoints(socket);

function probeEndpoint(ep) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (ok, detail) => {
      if (settled) return;
      settled = true;
      resolve({ ok, detail });
    };
    let conn;
    try {
      conn = net.connect(
        ep.kind === "pipe" ? ep.target : { path: ep.target },
        () => {
          conn.destroy();
          done(true, "connected");
        }
      );
    } catch (e) {
      return done(false, e.code || e.message);
    }
    conn.on("error", (e) => done(false, e.code || e.message));
    const timer = setTimeout(() => {
      conn.destroy();
      done(false, "timeout");
    }, PROBE_TIMEOUT_MS);
    conn.on("close", () => clearTimeout(timer));
  });
}

async function upstreamState() {
  for (const ep of candidates) {
    const r = await probeEndpoint(ep);
    if (r.ok) return { up: true, endpoint: ep.label, target: ep.target };
  }
  return { up: false, tried: candidates.map((c) => c.label) };
}

function jcodeVersion() {
  // Cheap and local: report whether the binary is on PATH, without spawning it.
  const dirs = (process.env.PATH || "").split(path.delimiter);
  for (const d of dirs) {
    if (!d) continue;
    try {
      if (fs.existsSync(path.join(d, "jcode.exe"))) return path.join(d, "jcode.exe");
    } catch {}
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  const url = req.url || "/";
  if (!url.startsWith("/health")) {
    res.writeHead(404, { "content-type": "application/json" });
    return res.end(JSON.stringify({ error: "not found", routes: ["/health"] }));
  }
  const up = await upstreamState();
  if (up.up) {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(
      JSON.stringify({
        status: "ok",
        upstream: up.endpoint,
        jcode: jcodeVersion(),
      })
    );
  }
  res.writeHead(503, { "content-type": "application/json" });
  res.end(
    JSON.stringify({
      status: "degraded",
      reason: "upstream down",
      socket,
      socket_source: source,
      tried: up.tried,
      start: "start the jcode daemon, then re-check",
    })
  );
});

server.on("error", (e) => {
  if (e.code === "EADDRINUSE") {
    console.error(
      `jcode-applet-bridge: port ${port} on ${LOOPBACK} is already in use. ` +
        `Refusing to pick a different port silently. ` +
        `Stop the other process or set JCODE_APPLET_PORT to a free port.`
    );
  } else {
    console.error(`jcode-applet-bridge: ${e.code || e.message}`);
  }
  process.exit(1);
});

server.listen(port, LOOPBACK, () => {
  console.log(
    `jcode-applet-bridge listening on http://${LOOPBACK}:${port}/health ` +
      `(socket ${socket} via ${source})`
  );
});
