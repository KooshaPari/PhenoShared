import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { join } from "node:path";

/**
 * MCP schema smoke test: start the real stdio server as a child process and
 * speak newline-delimited JSON-RPC to it, exactly as a harness would.
 */
const SERVER = join(import.meta.dir, "..", "src", "mcp", "server.ts");
const EXPECTED_TOOLS = [
  "fleet_list",
  "fleet_get",
  "fleet_read",
  "fleet_send",
  "fleet_keys",
  "fleet_wait",
  "fleet_kill",
  "fleet_label",
  "fleet_spawn",
  "self_info",
  "hc_rpc",
];

interface Pending {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
}

class McpChild {
  readonly child: ChildProcessWithoutNullStreams;
  #buffer = "";
  #nextId = 1;
  #pending = new Map<number, Pending>();
  #stderr = "";

  constructor() {
    this.child = spawn(process.execPath, [SERVER], {
      stdio: ["pipe", "pipe", "pipe"],
      env: {
        ...process.env,
        HC_TERMINAL_ID: "t1y",
        HC_SCOPE: "0-selftest",
        JCODE_HOOK_SESSION_ID: "session_mcp_selftest",
        HERDR_SOCKET_PATH: "C:\\stale\\herdr.sock",
      } as NodeJS.ProcessEnv,
      windowsHide: true,
    });
    this.child.stdout.setEncoding("utf8");
    this.child.stderr.setEncoding("utf8");
    this.child.stdout.on("data", (chunk: string) => this.#onData(chunk));
    this.child.stderr.on("data", (chunk: string) => {
      this.#stderr += chunk;
    });
    this.child.on("exit", (code) => {
      for (const pending of this.#pending.values()) {
        pending.reject(new Error(`server exited (${code}): ${this.#stderr.slice(-500)}`));
      }
      this.#pending.clear();
    });
  }

  #onData(chunk: string): void {
    this.#buffer += chunk;
    let index = this.#buffer.indexOf("\n");
    while (index !== -1) {
      const line = this.#buffer.slice(0, index).trim();
      this.#buffer = this.#buffer.slice(index + 1);
      if (line) this.#dispatch(line);
      index = this.#buffer.indexOf("\n");
    }
  }

  #dispatch(line: string): void {
    let message: { id?: number; result?: unknown; error?: unknown };
    try {
      message = JSON.parse(line);
    } catch {
      return;
    }
    if (typeof message.id !== "number") return;
    const pending = this.#pending.get(message.id);
    if (!pending) return;
    this.#pending.delete(message.id);
    if (message.error) pending.reject(new Error(JSON.stringify(message.error)));
    else pending.resolve(message.result);
  }

  request(method: string, params: unknown = {}): Promise<unknown> {
    const id = this.#nextId++;
    const line = JSON.stringify({ jsonrpc: "2.0", id, method, params });
    return new Promise((resolve, reject) => {
      // The first request pays a cold `bun <server>` start on Windows; 15 s
      // was tight enough to fail on a busy host. Calls themselves are local.
      const timer = setTimeout(() => {
        this.#pending.delete(id);
        reject(new Error(`${method} timed out; stderr: ${this.#stderr.slice(-500)}`));
      }, 45_000);
      this.#pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      this.child.stdin.write(`${line}\n`);
    });
  }

  notify(method: string, params: unknown = {}): void {
    this.child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method, params })}\n`);
  }

  close(): void {
    this.child.stdin.end();
    this.child.kill();
  }
}

let mcp: McpChild;

beforeAll(async () => {
  mcp = new McpChild();
  const initialized = (await mcp.request("initialize", {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: "bun-test", version: "1.0.0" },
  })) as { serverInfo?: { name?: string }; capabilities?: { tools?: unknown } };
  expect(initialized.serverInfo?.name).toBe("hx-mcp");
  expect(initialized.capabilities?.tools).toBeDefined();
  mcp.notify("notifications/initialized");
}, 30_000);

afterAll(() => {
  mcp?.close();
}, 10_000);

describe("hx-mcp schema", () => {
  test("lists the eleven fleet tools with object schemas", async () => {
    const result = (await mcp.request("tools/list")) as {
      tools: { name: string; description?: string; inputSchema: { type?: string; properties?: object } }[];
    };

    expect(result.tools.map((tool) => tool.name).sort()).toEqual([...EXPECTED_TOOLS].sort());
    for (const tool of result.tools) {
      expect(tool.inputSchema.type).toBe("object");
      expect(tool.description && tool.description.length > 10).toBe(true);
    }
  });

  test("self_info resolves HC_TERMINAL_ID and flags stale HERDR_*", async () => {
    const result = (await mcp.request("tools/call", {
      name: "self_info",
      arguments: {},
    })) as { content: { type: string; text: string }[]; isError?: boolean };

    expect(result.isError).toBeUndefined();
    const info = JSON.parse(result.content[0]!.text);
    expect(info.hcTerminalId).toBe("t1y");
    expect(info.hcScope).toBe("0-selftest");
    expect(info.sessionId).toBe("session_mcp_selftest");
    expect(info.staleHerdr).toContain("HERDR_SOCKET_PATH");
  });

  test("unknown tools return an error result, not a crash", async () => {
    const result = (await mcp.request("tools/call", {
      name: "not_a_tool",
      arguments: {},
    })) as { content: { text: string }[]; isError?: boolean };

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain("unknown tool");
  });

  test("fleet_get rejects a missing terminal argument", async () => {
    const result = (await mcp.request("tools/call", {
      name: "fleet_get",
      arguments: {},
    })) as { content: { text: string }[]; isError?: boolean };

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain("terminal is required");
  });
});
