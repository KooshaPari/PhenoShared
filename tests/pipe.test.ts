import { afterEach, describe, expect, test } from "bun:test";
import { createServer, type Server } from "node:net";
import { resolveTransport } from "../src/rpc/socket.ts";

/**
 * A named-pipe listener that answers exactly one JSON-RPC request with a fixed
 * raw response, then closes. Used to prove the resolver accepts a real hc
 * shape and rejects impostors on the same transport.
 */
function pipeServer(pipePath: string, response: string): Promise<Server> {
  return new Promise((resolve, reject) => {
    const server = createServer((socket) => {
      let buffer = "";
      socket.setEncoding("utf8");
      socket.on("data", (chunk: string) => {
        buffer += chunk;
        if (!buffer.includes("\n")) return;
        socket.write(response);
        socket.end();
      });
    });
    server.once("error", reject);
    server.listen(pipePath, () => resolve(server));
  });
}

const open: Server[] = [];
afterEach(async () => {
  while (open.length > 0) {
    const server = open.pop();
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

function pipeName(tag: string): string {
  return `\\\\.\\pipe\\hx-test-${tag}-${process.pid}-${Math.random().toString(16).slice(2)}`;
}

const STATUS_RESULT = {
  core: { id: "core-test", name: "herdr-core" },
  finished: 0,
  holders: [],
  live: 0,
  pid: 4242,
  uptime_ms: 1000,
  version: "0.1.21",
};

describe("named pipe transport", () => {
  test("accepts a core that answers server.status with hc's shape", async () => {
    const pipe = pipeName("accept");
    const server = await pipeServer(pipe, `${JSON.stringify({ jsonrpc: "2.0", id: 1, result: STATUS_RESULT })}\n`);
    open.push(server);

    const resolved = await resolveTransport({
      env: { HC_TERMINAL_SOCKET: pipe },
      searchDirs: [],
      hcBinary: null,
      includePipes: false,
      probeTimeoutMs: 3000,
    });

    expect(resolved.descriptor?.kind).toBe("named-pipe");
    expect(resolved.descriptor?.target).toBe(pipe);
    expect(resolved.descriptor?.source).toBe("env:HC_TERMINAL_SOCKET");
    expect((resolved.status as { version?: string }).version).toBe("0.1.21");
  });

  test("rejects a responder that is JSON-RPC but not hc", async () => {
    const pipe = pipeName("reject-shape");
    const server = await pipeServer(pipe, `${JSON.stringify({ jsonrpc: "2.0", id: 1, result: { ok: true } })}\n`);
    open.push(server);

    const resolved = await resolveTransport({
      env: { HC_TERMINAL_SOCKET: pipe },
      searchDirs: [],
      hcBinary: null,
      includePipes: false,
      probeTimeoutMs: 3000,
    });

    expect(resolved.descriptor).toBeNull();
    expect(resolved.attempts).toHaveLength(1);
    expect(resolved.attempts[0]?.reason).toContain("not an hc core");
  });

  test("rejects a responder that is not JSON", async () => {
    const pipe = pipeName("reject-json");
    const server = await pipeServer(pipe, "HTTP/1.1 400 Bad Request\r\n\r\n");
    open.push(server);

    const resolved = await resolveTransport({
      env: { HC_TERMINAL_SOCKET: pipe },
      searchDirs: [],
      hcBinary: null,
      includePipes: false,
      probeTimeoutMs: 3000,
    });

    expect(resolved.descriptor).toBeNull();
    expect(resolved.attempts[0]?.reason).toContain("not JSON-RPC");
  });

  test("HC_TERMINAL_SOCKET outranks HC_SOCKET", async () => {
    const primary = pipeName("primary");
    const fallback = pipeName("fallback");
    open.push(await pipeServer(primary, `${JSON.stringify({ jsonrpc: "2.0", id: 1, result: STATUS_RESULT })}\n`));
    // No listener at fallback: if order were wrong, the probe would fail there.
    const resolved = await resolveTransport({
      env: { HC_TERMINAL_SOCKET: primary, HC_SOCKET: fallback },
      searchDirs: [],
      hcBinary: null,
      includePipes: false,
      probeTimeoutMs: 1500,
    });

    expect(resolved.descriptor?.target).toBe(primary);
    expect(resolved.descriptor?.source).toBe("env:HC_TERMINAL_SOCKET");
  });

  test("HERDR_SOCKET_PATH is never used, even when a core answers there", async () => {
    const pipe = pipeName("herdr-stale");
    open.push(await pipeServer(pipe, `${JSON.stringify({ jsonrpc: "2.0", id: 1, result: STATUS_RESULT })}\n`));

    const resolved = await resolveTransport({
      env: { HERDR_SOCKET_PATH: pipe },
      searchDirs: [],
      hcBinary: null,
      includePipes: false,
      probeTimeoutMs: 1000,
    });

    expect(resolved.descriptor).toBeNull();
    expect(resolved.attempts).toHaveLength(0);
  });
});
