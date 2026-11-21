import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  classifyTarget,
  describeTransport,
  isHcStatusResponse,
  resolveTransport,
  resolveSocket,
} from "../src/rpc/socket.ts";
import { connectTransport } from "../src/rpc/transport.ts";
import {
  hcResponder,
  hcStatusReply,
  startPipeServer,
  startSilentServer,
  startSocketServer,
  type FakeServer,
} from "./helpers.ts";

const servers: FakeServer[] = [];

afterEach(async () => {
  while (servers.length > 0) {
    const server = servers.pop()!;
    await server.close();
  }
});

async function fakeHc(): Promise<FakeServer> {
  const server = await startSocketServer(hcResponder);
  servers.push(server);
  return server;
}

describe("socket resolver", () => {
  test("picks a fake socket created in a temp dir", async () => {
    const server = await fakeHc();

    const resolved = await resolveSocket({
      env: {},
      searchDirs: [dirname(server.path)],
      hcBinary: null,
      includePipes: false,
      probeTimeoutMs: 2000,
    });

    expect(resolved.descriptor).not.toBeNull();
    expect(resolved.descriptor!.kind).toBe("unix-socket");
    expect(resolved.descriptor!.target).toBe(server.path);
    expect(resolved.descriptor!.source.startsWith("scan:")).toBe(true);
    expect(resolved.attempts).toHaveLength(1);
    expect(resolved.attempts[0]!.ok).toBe(true);
    expect((resolved.status as any).core.name).toBe("test-core");
  });

  test("rejects a non-hc responder on HERDR_SOCKET_PATH", async () => {
    // Stands in for the old TUI's %APPDATA%\herdr\herdr.sock: it may accept a
    // connection, but it is not an hc core, so its answer must be refused.
    const impostor = await startSocketServer((request) => ({
      jsonrpc: "2.0",
      id: request.id,
      result: { hello: "i am the old herdr tui" },
    }));
    servers.push(impostor);

    const resolved = await resolveSocket({
      env: { HERDR_SOCKET_PATH: impostor.path },
      searchDirs: [],
      hcBinary: null,
      includePipes: false,
      probeTimeoutMs: 2000,
    });

    expect(resolved.attempts).toHaveLength(1);
    expect(resolved.attempts[0]!.candidate.source).toBe("env:HERDR_SOCKET_PATH");
    expect(resolved.attempts[0]!.ok).toBe(false);
    expect(resolved.attempts[0]!.reason).toContain("not an hc core");
    expect(resolved.descriptor).toBeNull();
  });

  test("HERDR_SOCKET_PATH is a last resort, after the state dirs", async () => {
    const impostor = await startSocketServer((request) => ({
      jsonrpc: "2.0",
      id: request.id,
      result: { hello: "old tui" },
    }));
    servers.push(impostor);
    const real = await fakeHc();

    const resolved = await resolveTransport({
      env: { HERDR_SOCKET_PATH: impostor.path },
      searchDirs: [dirname(real.path)],
      hcBinary: null,
      includePipes: false,
      probeTimeoutMs: 2000,
    });

    // The real core from the state dir wins before the deprecated path is even
    // tried, so its failure never shows up as an attempt.
    expect(resolved.attempts).toHaveLength(1);
    expect(resolved.attempts[0]!.candidate.source.startsWith("scan:")).toBe(true);
    expect(resolved.descriptor!.target).toBe(real.path);
  });

  test("accepts HERDR_SOCKET_PATH when a real core answers there", async () => {
    const real = await fakeHc();
    const resolved = await resolveTransport({
      env: { HERDR_SOCKET_PATH: real.path },
      searchDirs: [],
      hcBinary: null,
      includePipes: false,
      probeTimeoutMs: 2000,
    });
    expect(resolved.descriptor!.source).toBe("env:HERDR_SOCKET_PATH");
  });

  test("tries HC_SOCKET before HC_SOCKET_PATH", async () => {
    const first = await fakeHc();
    const second = await fakeHc();
    const resolved = await resolveTransport({
      env: { HC_SOCKET_PATH: second.path, HC_SOCKET: first.path },
      searchDirs: [],
      hcBinary: null,
      includePipes: false,
      probeTimeoutMs: 2000,
    });
    expect(resolved.descriptor!.target).toBe(first.path);
    expect(resolved.descriptor!.source).toBe("env:HC_SOCKET");
    expect(resolved.attempts).toHaveLength(1);
  });

  test.skipIf(process.platform !== "win32")("resolves a real Windows named pipe", async () => {
    const pipe = await startPipeServer(hcResponder);
    servers.push(pipe);
    const resolved = await resolveTransport({
      env: { HERDR_CORE_SOCKET: pipe.path },
      searchDirs: [],
      hcBinary: null,
      includePipes: false,
      probeTimeoutMs: 2000,
    });
    expect(resolved.descriptor!.kind).toBe("named-pipe");
    expect(resolved.descriptor!.target).toBe(pipe.path);
    expect((resolved.status as any).core.name).toBe("test-core");
  });

  test("a responder that never answers is rejected on timeout", async () => {
    const silent = await startSilentServer();
    servers.push(silent);

    const resolved = await resolveSocket({
      env: { HERDR_CORE_SOCKET: silent.path },
      searchDirs: [],
      hcBinary: null,
      includePipes: false,
      probeTimeoutMs: 250,
    });

    expect(resolved.descriptor).toBeNull();
    expect(resolved.attempts[0]!.ok).toBe(false);
    expect(resolved.attempts[0]!.reason).toContain("no JSON-RPC reply");
    expect(resolved.degradedReason).toContain("failed the hc probe");
  });

  test("offline mode short-circuits every candidate", async () => {
    const rv = await fakeHc();
    const resolved = await resolveSocket({
      env: { HERDR_CORE_SOCKET: rv.path },
      searchDirs: [dirname(rv.path)],
      offline: true,
    });
    expect(resolved.descriptor).toBeNull();
    expect(resolved.attempts).toHaveLength(0);
    expect(resolved.degradedReason).toContain("offline");
  });
});

describe("transport shapes", () => {
  test("classifies pipes and unix paths", () => {
    expect(classifyTarget("\\\\.\\pipe\\herdr-core-koosh-default.sock")).toBe("named-pipe");
    expect(classifyTarget("C:\\Users\\u\\AppData\\Local\\herdr-core\\default\\core.sock")).toBe("unix-socket");
    expect(classifyTarget("/home/u/.herdr-core/core.sock.af_unix")).toBe("unix-socket");
  });

  test("describes a null transport as degraded", () => {
    expect(describeTransport(null)).toBe("none (degraded)");
    expect(
      describeTransport({ kind: "named-pipe", target: "\\\\.\\pipe\\x", source: "env:HC_SOCKET" }),
    ).toContain("named-pipe");
  });

  test("recognises only hc-shaped status replies", () => {
    expect(isHcStatusResponse(hcStatusReply(1))).toBe(true);
    expect(isHcStatusResponse({ result: { hello: "nope" } })).toBe(false);
    expect(isHcStatusResponse({ error: { code: -1 } })).toBe(false);
  });

  test("stdio fallback speaks the protocol over a child process", async () => {
    const dir = mkdtempSync(join(tmpdir(), "hx-stdio-"));
    const script = join(dir, "fake-hc.ts");
    writeFileSync(
      script,
      `let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index = buffer.indexOf("\\n");
  while (index !== -1) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    index = buffer.indexOf("\\n");
    if (!line.trim()) continue;
    const request = JSON.parse(line);
    process.stdout.write(JSON.stringify({
      jsonrpc: "2.0",
      id: request.id,
      result: { core: { id: "stdio-core", name: "stdio" }, version: "0.1.21", holders: [], live: 0, finished: 0, pid: 1, uptime_ms: 0 },
    }) + "\\n");
  }
});
`,
      "utf8",
    );

    const wire = await connectTransport({
      kind: "stdio",
      target: process.execPath,
      source: "test:stdio",
      args: [script],
    });
    try {
      const reply = await new Promise<string>((resolve) => {
        wire.onLine(resolve);
        wire.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "server.status", params: {} }));
      });
      expect(JSON.parse(reply).result.core.name).toBe("stdio");
    } finally {
      wire.close();
    }
  });
});
