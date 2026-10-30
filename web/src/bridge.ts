/**
 * Read-only host-bridge client.
 *
 * Contract: docs/WEB-CLIENT-CONTRACT.md.
 *
 * This module speaks JSON-RPC 2.0 over the host bridge's authenticated
 * WebSocket (`/control/v1`). It is deliberately tiny and deliberately
 * read-only: the only methods it can ever emit over that socket are
 * `bridge/initialize`, `bridge/health`, and `acp/open` in `browse` mode. There
 * is no prompt submission, session creation, session takeover, terminal input,
 * or file read/write anywhere in this file, and `send()` refuses any method
 * outside the allowlist.
 *
 * Once a host is negotiated the client opens one browse ACP connection (see
 * `sessions.ts`, which can only send `initialize` and `session/list`) and
 * resolves the first page of sessions. A bridge that cannot list sessions
 * reports that as an unsupported/failed sub-state; it never becomes an empty
 * success.
 *
 * Nothing is fabricated. If the endpoint is not configured the client does not
 * connect at all. If the handshake fails, times out, or returns a payload that
 * does not match the negotiated identity, the state is `failed` with a reason;
 * it is never converted into a successful empty result.
 */

import type { AcpAgentInfo, BridgeSession, SessionPage } from "./sessions";

/** Control-channel methods this client is permitted to send. */
export const CONTROL_METHODS = ["bridge/initialize", "bridge/health", "acp/open"] as const;

export type ControlMethod = (typeof CONTROL_METHODS)[number];

/**
 * Throws unless `method` is one of the three read-only control methods above.
 * Exported so tests can prove the refusal directly.
 */
export function assertControlMethod(method: string): ControlMethod {
  if (!(CONTROL_METHODS as readonly string[]).includes(method)) {
    throw new Error(`refusing non read-only bridge method: ${method}`);
  }
  return method as ControlMethod;
}

export const DEFAULT_DEVICE_ID = "dev-local";
export const DEFAULT_TIMEOUT_MS = 5_000;
/** Bound for the ACP phase; a cold adapter spawn can take several seconds. */
export const DEFAULT_SESSION_TIMEOUT_MS = 60_000;
export const DEFAULT_HARNESS_ID = "jcode";

export type BridgeAdapter = {
  harnessId: string;
  displayName: string;
  acpAvailable: boolean;
  acpTransport: string | null;
  adapterVersion: string | null;
  /** Raw negotiated capability map. Absent keys mean "not advertised". */
  capabilities: Record<string, string>;
};

export type BridgeHost = {
  protocolVersion: string;
  hostId: string;
  hostName: string;
  bridgeInstanceId: string | null;
  workspaces: string[];
  adapters: BridgeAdapter[];
  capabilities: Record<string, string>;
};

export type BridgeHealth = {
  ready: boolean;
  hostId: string;
  remoteTls: boolean;
  apns: boolean;
  herdrTerminal: boolean;
};

/**
 * State of the read-only session listing that follows bridge negotiation.
 *
 * `unavailable` is a real, reported condition: either the adapter does not
 * advertise `session/list` or the request failed. None of these states is ever
 * rendered as "no sessions" without the adapter having actually returned an
 * empty page.
 */
export type SessionsState =
  | { status: "loading" }
  | { status: "unavailable"; reason: string }
  | {
      status: "ready";
      sessions: BridgeSession[];
      nextCursor: string | null;
      harnessId: string;
      adapter: AcpAgentInfo | null;
    };

export type BridgeState =
  | { status: "not-configured" }
  | { status: "connecting"; endpoint: string }
  | {
      status: "connected";
      endpoint: string;
      host: BridgeHost;
      health: BridgeHealth;
      sessions: SessionsState;
    }
  | { status: "failed"; endpoint: string; reason: string };

export type BridgeSettings = {
  url: string;
  token: string;
  deviceId: string;
  timeoutMs: number;
};

type EnvLike = Record<string, string | boolean | undefined>;

function readString(env: EnvLike, key: string): string {
  const value = env[key];
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Reads the bridge endpoint and token from Vite env vars.
 *
 * An absent or blank `VITE_BRIDGE_URL` means "not configured" and the caller
 * must not attempt a connection.
 */
export function readBridgeSettings(env: EnvLike): BridgeSettings {
  return {
    url: readString(env, "VITE_BRIDGE_URL"),
    token: readString(env, "VITE_BRIDGE_TOKEN"),
    deviceId: readString(env, "VITE_BRIDGE_DEVICE_ID") || DEFAULT_DEVICE_ID,
    timeoutMs: DEFAULT_TIMEOUT_MS,
  };
}

/**
 * Preferred adapter for session browsing (`VITE_BRIDGE_HARNESS_ID`).
 *
 * Empty means "use the negotiated default": the adapter named `jcode` when the
 * host advertises one, otherwise the first adapter that reports ACP available.
 */
export function readHarnessPreference(env: EnvLike): string {
  return readString(env, "VITE_BRIDGE_HARNESS_ID");
}

/**
 * Chooses which negotiated adapter to browse, without inventing availability.
 * Returns `null` when the host advertised no adapter with ACP available.
 */
export function selectHarness(adapters: BridgeAdapter[], preferred: string): string | null {
  const available = adapters.filter((adapter) => adapter.acpAvailable);
  if (available.length === 0) return null;
  const wanted = preferred || DEFAULT_HARNESS_ID;
  const exact = available.find((adapter) => adapter.harnessId === wanted);
  return exact ? exact.harnessId : available[0].harnessId;
}

/** Minimal structural WebSocket surface, so tests can inject a fake socket. */
export type BridgeSocket = {
  /** Present on browser WebSockets; `1` is OPEN. Absent on test doubles. */
  readonly readyState?: number;
  send(data: string): void;
  close(): void;
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  onclose: ((event: unknown) => void) | null;
};

export type BridgeSocketFactory = (url: string) => BridgeSocket;

export type BridgeConnection = {
  readonly state: BridgeState;
  /**
   * Fetches the next page of sessions using the adapter's own opaque cursor.
   * Rejects with the adapter's real error text when the listing is unavailable.
   */
  listSessions(cursor?: string): Promise<SessionPage>;
  /** Drops the socket. Never sends anything. */
  dispose(): void;
};

export type OpenBridgeOptions = {
  /** Adapter to browse (`VITE_BRIDGE_HARNESS_ID`); defaults to `jcode`. */
  harnessId?: string;
  /** Injectable ACP socket factory (tests). */
  createAcpSocket?: BridgeSocketFactory;
  /** Logical ACP connection id. Defaults to the persisted browser id. */
  connectionId?: string;
  /** Bound for the ACP phase, in milliseconds. */
  sessionTimeoutMs?: number;
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asStringMap(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  const out: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    const text = asString(entry);
    if (text !== null) out[key] = text;
  }
  return out;
}

export function parseAdapters(value: unknown): BridgeAdapter[] | null {
  if (!Array.isArray(value)) return null;
  const adapters: BridgeAdapter[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) return null;
    const harnessId = asString(entry.harnessId);
    const displayName = asString(entry.displayName);
    if (!harnessId || !displayName) return null;
    const acp = isRecord(entry.acp) ? entry.acp : {};
    adapters.push({
      harnessId,
      displayName,
      // Only true when the peer actually advertised `available: true`.
      acpAvailable: acp.available === true,
      acpTransport: asString(acp.transport),
      adapterVersion: asString(entry.adapterVersion),
      capabilities: asStringMap(entry.capabilities),
    });
  }
  return adapters;
}

export function parseInitializeResult(value: unknown): BridgeHost | null {
  if (!isRecord(value)) return null;
  const hostId = asString(value.hostId);
  const hostName = asString(value.hostName);
  const protocolVersion = asString(value.protocolVersion);
  if (!hostId || !hostName || !protocolVersion) return null;
  const adapters = parseAdapters(value.adapters);
  if (!adapters) return null;
  const workspaces = Array.isArray(value.workspaces)
    ? value.workspaces.filter((item): item is string => typeof item === "string")
    : [];
  return {
    protocolVersion,
    hostId,
    hostName,
    bridgeInstanceId: asString(value.bridgeInstanceId),
    workspaces,
    adapters,
    capabilities: asStringMap(value.capabilities),
  };
}

export function parseHealthResult(value: unknown): BridgeHealth | null {
  if (!isRecord(value)) return null;
  const hostId = asString(value.hostId);
  if (!hostId) return null;
  return {
    ready: value.ready === true,
    hostId,
    remoteTls: value.remoteTls === true,
    apns: value.apns === true,
    herdrTerminal: value.herdrTerminal === true,
  };
}
