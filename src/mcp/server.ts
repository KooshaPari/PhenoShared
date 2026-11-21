#!/usr/bin/env bun
/**
 * hx-mcp - stdio MCP server over the hc (herdr-core) JSON-RPC API.
 *
 * Every tool is a thin, typed wrapper around one hc method. The process is
 * long-lived, so one client is kept open and re-opened after a transport
 * failure. Anything a model needs to see goes to stdout as MCP content;
 * diagnostics go to stderr only.
 *
 * Register in ~/.jcode/mcp.json:
 *   "hx-mcp": { "command": "bun", "args": [".../src/mcp/server.ts"] }
 */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type CallToolResult,
  type Tool,
} from "@modelcontextprotocol/sdk/types.js";
import {
  HcClient,
  HcRpcError,
  HcTimeoutError,
  HcUnavailableError,
} from "../rpc/client.ts";
import { resolveSelf } from "../rpc/self.ts";
import type { MethodParams, RunResult } from "../rpc/schema.ts";

const SERVER_NAME = "hx-mcp";
const SERVER_VERSION = "0.1.0";
const DEFAULT_CALL_TIMEOUT_MS = 30_000;

type JsonObject = Record<string, unknown>;

const terminalArg = {
  type: "string",
  description:
    "Terminal address: t7, a name, or machine/t7. Required for get/read/send/keys/kill; " +
    "fleet_wait and fleet_label(self) default to HC_TERMINAL_ID.",
} as const;

const labelsArg = {
  type: "object",
  additionalProperties: { type: "string" },
  description: "Label map, key=value. For fleet_label, an empty value removes a key.",
} as const;

export const TOOLS: Tool[] = [
  {
    name: "fleet_list",
    description: "List hc terminals. Finished terminals are hidden unless all=true.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        all: { type: "boolean", description: "Include finished terminals." },
        labels: labelsArg,
      },
    },
  },
  {
    name: "fleet_get",
    description: "Get one terminal: state, foreground program, labels, exit code.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: { terminal: terminalArg },
      required: ["terminal"],
    },
  },
  {
    name: "fleet_read",
    description: "Read the current screen plus N lines of scrollback from a terminal.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        terminal: terminalArg,
        lines: { type: "integer", minimum: 0, description: "Scrollback lines above the screen." },
      },
      required: ["terminal"],
    },
  },
  {
    name: "fleet_send",
    description: "Paste text into a terminal and submit it with Enter. Optionally wait for the turn.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        terminal: terminalArg,
        text: { type: "string", description: "Pasted, then submitted with Enter." },
        wait: { type: "boolean", description: "Wait for the turn this send started." },
        force: { type: "boolean", description: "Type even if the program is blocked." },
        timeout: { type: "number", description: "Seconds before a wait checks in." },
      },
      required: ["terminal", "text"],
    },
  },
  {
    name: "fleet_keys",
    description: "Send named keys to a terminal: enter, esc, tab, up, ctrl+c, alt+x, f5, a.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        terminal: terminalArg,
        keys: { type: "array", items: { type: "string" }, minItems: 1 },
      },
      required: ["terminal", "keys"],
    },
  },
  {
    name: "fleet_wait",
    description: "Wait until a terminal stops working. Omit terminal to wait on self.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        terminal: terminalArg,
        timeout: { type: "number", description: "Seconds before checking in." },
        output: { type: "string", description: "For programs: end when this text appears." },
        children: { type: "string", enum: ["all", "any"] },
      },
    },
  },
  {
    name: "fleet_kill",
    description: "Kill the program in a terminal and return its final record.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: { terminal: terminalArg },
      required: ["terminal"],
    },
  },
  {
    name: "fleet_label",
    description: "Set or remove terminal labels. Use self=true to label this agent's terminal.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        terminal: terminalArg,
        self: { type: "boolean", description: "Apply to HC_TERMINAL_ID instead of terminal." },
        labels: labelsArg,
      },
      required: ["labels"],
    },
  },
  {
    name: "fleet_spawn",
    description: "Start a terminal: argv or a shell line, optional name, labels, cwd and wait.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        argv: { type: "array", items: { type: "string" } },
        line: { type: "string", description: "A shell line instead of argv." },
        cwd: { type: "string" },
        name: { type: "string", description: "1-32 of a-z 0-9 - _ ." },
        labels: labelsArg,
        wait: { type: "boolean", description: "Wait until it stops working." },
        timeout: { type: "number", description: "Seconds before a wait checks in." },
      },
    },
  },
  {
    name: "self_info",
    description: "This process's hc identity: HC_TERMINAL_ID, session id, harness, stale HERDR_* warnings.",
    inputSchema: { type: "object", additionalProperties: false, properties: {} },
  },
  {
    name: "hc_rpc",
    description: "Raw hc JSON-RPC call, for methods without a typed tool. Returns the result verbatim.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        method: { type: "string" },
        params: { type: "object", additionalProperties: true },
        timeout_seconds: { type: "number" },
      },
      required: ["method"],
    },
  },
];

/* ------------------------------------------------------------------ client */

let cached: Promise<HcClient> | null = null;

async function openClient(): Promise<HcClient> {
  const client = await HcClient.connect({ connectTimeoutMs: 5000 });
  client.wire.onClose(() => {
    // Drop the cache so the next call resolves a fresh transport.
    cached = null;
  });
  return client;
}

async function getClient(): Promise<HcClient> {
  if (!cached) {
    cached = openClient().catch((error: unknown) => {
      cached = null;
      throw error;
    });
  }
  const client = await cached;
  if (client.closed) {
    cached = null;
    return getClient();
  }
  return client;
}

async function call<T = unknown>(method: string, params: unknown, timeoutMs = DEFAULT_CALL_TIMEOUT_MS): Promise<T> {
  const client = await getClient();
  try {
    return await client.call<T>(method, params, { timeoutMs });
  } catch (error) {
    if (error instanceof HcUnavailableError) {
      cached = null;
      const fresh = await getClient();
      return fresh.call<T>(method, params, { timeoutMs });
    }
    throw error;
  }
}

/* ------------------------------------------------------------------- tools */

function asObject(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonObject) : {};
}

function requireString(args: JsonObject, key: string): string {
  const value = args[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${key} is required and must be a non-empty string`);
  }
  return value;
}

function optionalString(args: JsonObject, key: string): string | undefined {
  const value = args[key];
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

function optionalNumber(args: JsonObject, key: string): number | undefined {
  const value = args[key];
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function labels(args: JsonObject): Record<string, string> {
  const value = args.labels;
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === "string") out[key] = entry;
  }
  return out;
}

function selfTerminal(): string {
  const info = resolveSelf();
  if (!info.hcTerminalId) {
    throw new Error("HC_TERMINAL_ID is not set; pass terminal explicitly");
  }
  return info.hcTerminalId;
}

async function dispatch(name: string, rawArgs: unknown): Promise<unknown> {
  const args = asObject(rawArgs);
  switch (name) {
    case "fleet_list":
      return call("terminal.list", {
        all: args.all === true,
        labels: labels(args),
      });

    case "fleet_get":
      return call("terminal.get", { terminal: requireString(args, "terminal") });

    case "fleet_read":
      return call("terminal.read", {
        terminal: requireString(args, "terminal"),
        lines: optionalNumber(args, "lines") ?? 0,
      });

    case "fleet_send":
      return call("terminal.send", {
        terminal: requireString(args, "terminal"),
        text: requireString(args, "text"),
        wait: args.wait === true,
        force: args.force === true,
        ...(optionalNumber(args, "timeout") !== undefined
          ? { timeout: optionalNumber(args, "timeout") }
          : {}),
      });

    case "fleet_keys": {
      const keys = Array.isArray(args.keys)
        ? args.keys.filter((key): key is string => typeof key === "string" && key !== "")
        : [];
      if (keys.length === 0) throw new Error("keys must be a non-empty array of key names");
      return call("terminal.keys", { terminal: requireString(args, "terminal"), keys });
    }

    case "fleet_wait": {
      const terminal = optionalString(args, "terminal") ?? selfTerminal();
      const children = optionalString(args, "children");
      return call(
        "terminal.wait",
        {
          terminal,
          ...(children === "all" || children === "any" ? { children } : {}),
          ...(optionalString(args, "output") !== undefined ? { output: optionalString(args, "output") } : {}),
          ...(optionalNumber(args, "timeout") !== undefined ? { timeout: optionalNumber(args, "timeout") } : {}),
        },
        Math.max(DEFAULT_CALL_TIMEOUT_MS, ((optionalNumber(args, "timeout") ?? 180) + 15) * 1000),
      );
    }

    case "fleet_kill":
      return call("terminal.kill", { terminal: requireString(args, "terminal") });

    case "fleet_label": {
      const target = args.self === true ? selfTerminal() : requireString(args, "terminal");
      const set = labels(args);
      if (Object.keys(set).length === 0) throw new Error("labels must contain at least one key");
      return call("terminal.label", { terminal: target, labels: set });
    }

    case "fleet_spawn": {
      const params: MethodParams["terminal.run"] = {};
      if (Array.isArray(args.argv)) {
        params.argv = args.argv.filter((item): item is string => typeof item === "string");
      }
      if (optionalString(args, "line") !== undefined) params.line = optionalString(args, "line");
      if (optionalString(args, "cwd") !== undefined) params.cwd = optionalString(args, "cwd");
      if (optionalString(args, "name") !== undefined) params.name = optionalString(args, "name");
      const spawnLabels = labels(args);
      if (Object.keys(spawnLabels).length > 0) params.labels = spawnLabels;
      params.wait = args.wait === true;
      if (optionalNumber(args, "timeout") !== undefined) params.timeout = optionalNumber(args, "timeout");
      const caller = resolveSelf().hcTerminalId;
      if (caller) params.caller = caller;
      const result = await call<RunResult>(
        "terminal.run",
        params,
        Math.max(DEFAULT_CALL_TIMEOUT_MS, ((optionalNumber(args, "timeout") ?? 180) + 15) * 1000),
      );
      return result;
    }

    case "self_info":
      return resolveSelf();

    case "hc_rpc": {
      const method = requireString(args, "method");
      const timeout = optionalNumber(args, "timeout_seconds");
      return call(method, asObject(args.params), timeout !== undefined ? timeout * 1000 : DEFAULT_CALL_TIMEOUT_MS);
    }

    default:
      throw new Error(`unknown tool: ${name}`);
  }
}

function errorText(error: unknown): string {
  if (error instanceof HcRpcError) {
    const hint = error.hint ? ` (${error.hint})` : "";
    return `hc rpc error [${error.kind}] ${error.message}${hint}`;
  }
  if (error instanceof HcTimeoutError) return error.message;
  if (error instanceof HcUnavailableError) {
    const attempts = error.attempts.map((attempt) => `  ${attempt.candidate.kind} ${attempt.candidate.target}: ${attempt.reason ?? "failed"}`);
    return [error.message, ...attempts].join("\n");
  }
  return error instanceof Error ? error.message : String(error);
}

/* -------------------------------------------------------------------- main */

export function createServer(): Server {
  const server = new Server(
    { name: SERVER_NAME, version: SERVER_VERSION },
    {
      capabilities: { tools: {} },
      instructions:
        "Wraps the hc (herdr-core) terminal API. fleet_* tools address terminals by id, name or machine/id; " +
        "self_info reports this process's HC_TERMINAL_ID and session id; hc_rpc reaches any other method.",
    },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

  server.setRequestHandler(CallToolRequestSchema, async (request): Promise<CallToolResult> => {
    const { name, arguments: rawArgs } = request.params;
    try {
      const result = await dispatch(name, rawArgs);
      return {
        content: [{ type: "text", text: JSON.stringify(result ?? null, null, 2) }],
      };
    } catch (error) {
      process.stderr.write(`hx-mcp ${name}: ${errorText(error)}\n`);
      return {
        isError: true,
        content: [{ type: "text", text: errorText(error) }],
      };
    }
  });

  return server;
}

async function main(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write(`hx-mcp ${SERVER_VERSION} ready (tools: ${TOOLS.length})\n`);
}

const isEntrypoint = (() => {
  const entry = process.argv[1] ?? "";
  return /server\.(ts|js)$/.test(entry.replace(/\\/g, "/"));
})();

if (isEntrypoint) {
  main().catch((error: unknown) => {
    process.stderr.write(`hx-mcp fatal: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  });
}
