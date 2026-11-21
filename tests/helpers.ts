/** Shared test doubles: an in-memory Wire and small socket servers. */
import { createServer, type Server, type Socket } from "node:net";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Wire } from "../src/rpc/transport.ts";
import type { TransportDescriptor } from "../src/rpc/socket.ts";

/** A Wire the test drives by hand. Records everything the client writes. */
export class MockWire implements Wire {
  readonly descriptor: TransportDescriptor = {
    kind: "stdio",
    target: "mock",
    source: "test:mock",
    args: ["mock"],
  };

  sent: any[] = [];
  closed = false;

  #lineHandlers: ((line: string) => void)[] = [];
  #errorHandlers: ((error: Error) => void)[] = [];
  #closeHandlers: ((error?: Error) => void)[] = [];

  write(line: string): void {
    this.sent.push(JSON.parse(line));
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.#closeHandlers.forEach((handler) => handler());
  }

  onLine(handler: (line: string) => void): void {
    this.#lineHandlers.push(handler);
  }

  onError(handler: (error: Error) => void): void {
    this.#errorHandlers.push(handler);
  }

  onClose(handler: (error?: Error) => void): void {
    this.#closeHandlers.push(handler);
  }

  /** Push one server-to-client message. */
  emit(message: unknown): void {
    const line = typeof message === "string" ? message : JSON.stringify(message);
    this.#lineHandlers.forEach((handler) => handler(line));
  }

  emitError(error: Error): void {
    this.#errorHandlers.forEach((handler) => handler(error));
  }
}

export interface FakeServer {
  path: string;
  close(): Promise<void>;
}

/**
 * Listen on a real socket path (AF_UNIX). Bun on Windows can create these in a
 * temp dir; Node cannot, which is exactly why the resolver treats named pipes
 * and unix paths as two kinds of the same thing.
 */
export async function startSocketServer(
  respond: (request: any) => unknown,
): Promise<FakeServer> {
  const dir = mkdtempSync(join(tmpdir(), "hx-test-"));
  const path = join(dir, "core.sock");
  return serveAt(path, respond);
}

/**
 * Listen on a real Windows named pipe. Proves the resolver and client treat
 * `\\.\pipe\...` as a first-class transport, not a unix path with a funny name.
 */
export async function startPipeServer(
  respond: (request: any) => unknown,
  name = `hx-test-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
): Promise<FakeServer> {
  return serveAt(`\\\\.\\pipe\\${name}`, respond);
}

async function serveAt(path: string, respond: (request: any) => unknown): Promise<FakeServer> {
  const server: Server = createServer((socket: Socket) => {
    let buffer = "";
    socket.setEncoding("utf8");
    socket.on("error", () => {
      /* the probe hangs up on purpose sometimes */
    });
    socket.on("data", (chunk: string) => {
      buffer += chunk;
      let index = buffer.indexOf("\n");
      while (index !== -1) {
        const line = buffer.slice(0, index).trim();
        buffer = buffer.slice(index + 1);
        index = buffer.indexOf("\n");
        if (!line) continue;
        let request: any;
        try {
          request = JSON.parse(line);
        } catch {
          continue;
        }
        const response = respond(request);
        if (response !== undefined) socket.write(`${JSON.stringify(response)}\n`);
      }
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(path, () => resolve());
  });
  return {
    path,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}

/** A server that never answers: used to prove probe timeouts. */
export async function startSilentServer(): Promise<FakeServer> {
  return startSocketServer(() => undefined);
}

/** hc-shaped `server.status` reply. */
export function hcStatusReply(id: unknown, overrides: Record<string, unknown> = {}) {
  return {
    jsonrpc: "2.0",
    id,
    result: {
      core: { id: "core-test-id", name: "test-core" },
      version: "0.1.21",
      pid: 4242,
      uptime_ms: 1000,
      holders: [],
      live: 0,
      finished: 0,
      ...overrides,
    },
  };
}

/** A responder that answers only `server.status`, in hc's shape. */
export function hcResponder(request: any): unknown {
  if (request?.method === "server.status") return hcStatusReply(request.id);
  if (request?.method === "hello") {
    return {
      jsonrpc: "2.0",
      id: request.id,
      result: {
        generation: 1,
        version: "0.1.21",
        core: { id: "core-test-id", name: "test-core" },
        framed: false,
        methods: ["hello", "server.status"],
        features: [],
      },
    };
  }
  return {
    jsonrpc: "2.0",
    id: request?.id,
    error: { code: -32601, message: "method not found", data: { kind: "unknown_method" } },
  };
}
