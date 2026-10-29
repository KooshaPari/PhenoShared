/**
 * Read-only host-bridge client.
 *
 * Contract: docs/WEB-CLIENT-CONTRACT.md.
 *
 * This module speaks JSON-RPC 2.0 over the host bridge's authenticated
 * WebSocket (`/control/v1`). It is deliberately tiny and deliberately
 * read-only: the only two methods it can ever emit are `bridge/initialize` and
 * `bridge/health`. There is no prompt submission, session creation, session
 * takeover, terminal input, file read/write, or ACP proxy call anywhere in this
 * file, and `send()` refuses any method outside the allowlist.
 *
 * Nothing is fabricated. If the endpoint is not configured the client does not
 * connect at all. If the handshake fails, times out, or returns a payload that
 * does not match the negotiated identity, the state is `failed` with a reason;
 * it is never converted into a successful empty result.
 */

/** Methods this client is permitted to send. Read-only by construction. */
const READ_ONLY_METHODS = ["bridge/initialize", "bridge/health"] as const;

export type ReadOnlyMethod = (typeof READ_ONLY_METHODS)[number];

export const DEFAULT_DEVICE_ID = "dev-local";
export const DEFAULT_TIMEOUT_MS = 5_000;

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

export type BridgeState =
  | { status: "not-configured" }
  | { status: "connecting"; endpoint: string }
  | { status: "connected"; endpoint: string; host: BridgeHost; health: BridgeHealth }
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
  /** Drops the socket. Never sends anything. */
  dispose(): void;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | null {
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

type Pending = {
  method: ReadOnlyMethod;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
};

function describeRpcError(payload: Record<string, unknown>): string {
  const error = payload.error;
  if (!isRecord(error)) return "bridge returned an invalid JSON-RPC error";
  const message = asString(error.message) ?? "unknown bridge error";
  const code = typeof error.code === "number" ? error.code : null;
  return code === null ? message : `${message} (code ${code})`;
}

/**
 * Opens the bridge socket and negotiates host identity and health.
 *
 * @param settings endpoint + token + device id (see `readBridgeSettings`)
 * @param onState called for each state transition, starting with a
 *   non-connected state. Never called after `dispose()`.
 * @param createSocket injectable socket factory (tests)
 */
export function openBridgeConnection(
  settings: BridgeSettings,
  onState: (state: BridgeState) => void,
  createSocket: BridgeSocketFactory = (url) => new WebSocket(url) as unknown as BridgeSocket,
): BridgeConnection {
  if (!settings.url) {
    const state: BridgeState = { status: "not-configured" };
    onState(state);
    return { state, dispose() {} };
  }

  const endpoint = settings.url;
  let state: BridgeState = { status: "connecting", endpoint };
  let socket: BridgeSocket | null = null;
  let settled = false;
  let disposed = false;
  let nextId = 1;
  const pending = new Map<number, Pending>();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const publish = (next: BridgeState) => {
    if (disposed) return;
    state = next;
    onState(next);
  };

  const stopTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const teardown = () => {
    stopTimer();
    if (socket) {
      const current = socket;
      socket = null;
      current.onopen = null;
      current.onmessage = null;
      current.onerror = null;
      current.onclose = null;
      try {
        current.close();
      } catch {
        // A close on an already-closed socket is not interesting.
      }
    }
    for (const entry of pending.values()) {
      entry.reject(new Error("bridge connection closed"));
    }
    pending.clear();
  };

  const fail = (reason: string) => {
    if (settled) return;
    settled = true;
    teardown();
    publish({ status: "failed", endpoint, reason });
  };

  const send = (method: ReadOnlyMethod, params: Record<string, unknown>) => {
    if (!READ_ONLY_METHODS.includes(method)) {
      // Unreachable by typing; this guard keeps the read-only property honest
      // even if a caller widens the type at runtime.
      throw new Error(`refusing non read-only bridge method: ${method}`);
    }
    if (!socket) throw new Error("bridge socket is not open");
    const id = nextId++;
    const response = new Promise<unknown>((resolve, reject) => {
      pending.set(id, { method, resolve, reject });
    });
    socket.send(JSON.stringify({ jsonrpc: "2.0", id, method, params }));
    return response;
  };

  const onResponse = (payload: unknown) => {
    if (!isRecord(payload)) {
      fail("bridge sent a malformed JSON-RPC payload");
      return;
    }
    const id = typeof payload.id === "number" ? payload.id : null;
    if (id === null) return;
    const entry = pending.get(id);
    if (!entry) return;
    pending.delete(id);
    if (payload.error !== undefined) {
      entry.reject(new Error(describeRpcError(payload)));
    } else {
      entry.resolve(payload.result);
    }
  };

  const negotiate = async (current: BridgeSocket) => {
    let opened = false;
    await new Promise<void>((resolve, reject) => {
      current.onopen = () => {
        opened = true;
        resolve();
      };
      current.onerror = () => {
        if (!opened) reject(new Error("the bridge endpoint refused the connection"));
        else fail("the bridge connection reported an error");
      };
    });
    if (settled) return;

    const initializeResult = await send("bridge/initialize", {
      protocolVersions: ["1"],
      deviceId: settings.deviceId,
      // The bridge only consumes this when the transport did not already
      // authenticate the socket; over a header-authenticated transport it is
      // ignored. Browsers cannot set upgrade headers, so the local dev server
      // proxies the header instead (see vite.config.ts).
      ...(settings.token ? { authToken: settings.token } : {}),
    });
    const host = parseInitializeResult(initializeResult);
    if (!host) {
      fail("bridge initialize returned an unexpected payload");
      return;
    }
    if (host.protocolVersion !== "1") {
      fail(`bridge negotiated unsupported protocol version ${host.protocolVersion}`);
      return;
    }

    const healthResult = await send("bridge/health", {});
    const health = parseHealthResult(healthResult);
    if (!health) {
      fail("bridge health returned an unexpected payload");
      return;
    }
    if (health.hostId !== host.hostId) {
      // Host identity must not be repaired by guessing.
      fail("bridge reported conflicting host identity between initialize and health");
      return;
    }

    if (settled || disposed) return;
    settled = true;
    stopTimer();
    publish({ status: "connected", endpoint, host, health });
    // Stay connected while the page is open; the bridge holds the socket.
  };

  publish(state);

  try {
    socket = createSocket(endpoint);
  } catch (error) {
    fail(error instanceof Error ? error.message : "could not open the bridge socket");
    return { get state() { return state; }, dispose() {} };
  }

  const active = socket;
  active.onmessage = (event) => {
    let payload: unknown;
    try {
      payload = typeof event.data === "string" ? JSON.parse(event.data) : null;
    } catch {
      fail("bridge sent a payload that is not JSON");
      return;
    }
    onResponse(payload);
  };
  active.onclose = () => {
    if (!settled) fail("the bridge connection closed before negotiation completed");
  };

  timer = setTimeout(() => {
    fail(`the bridge did not answer within ${settings.timeoutMs}ms`);
  }, settings.timeoutMs);

  negotiate(active).catch((error: unknown) => {
    fail(error instanceof Error ? error.message : "bridge negotiation failed");
  });

  return {
    get state() {
      return state;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopTimer();
      for (const entry of pending.values()) {
        entry.reject(new Error("bridge connection disposed"));
      }
      pending.clear();
      const current = socket;
      socket = null;
      if (!current) return;
      current.onmessage = null;
      current.onclose = null;
      current.onerror = null;
      const close = () => {
        try {
          current.close();
        } catch {
          // Already closed.
        }
      };
      if (current.readyState === undefined || current.readyState >= 1) {
        close();
        return;
      }
      // The handshake is still in flight (a React StrictMode re-mount does this
      // on every dev page). Close it once it settles so the browser does not
      // log an aborted connection.
      const handshake = current.onopen;
      current.onopen = (event) => {
        handshake?.call(current, event);
        close();
      };
      current.onerror = close;
    },
  };
}
