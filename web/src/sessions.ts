/**
 * Read-only ACP session listing.
 *
 * Contract: docs/WEB-CLIENT-CONTRACT.md and docs/CLIENT-CONTRACT.md.
 *
 * A `browse` ACP connection opens a control channel to one negotiated adapter
 * without creating, loading, or taking over a session. This module then speaks
 * plain ACP JSON-RPC over that channel and can emit exactly two methods:
 * `initialize` and `session/list`. There is no prompt, cancel, session
 * creation, session load, terminal input, or file access anywhere in this file,
 * and `request()` refuses any method outside the allowlist.
 *
 * Nothing is fabricated: `session/list` is only called when the adapter's own
 * `initialize` result advertises `sessionCapabilities.list`, and a malformed
 * row fails the call instead of being silently dropped or invented.
 */

import { asString, isRecord, type BridgeSocket, type BridgeSocketFactory } from "./bridge";

/** ACP methods this module is permitted to send. Read-only by construction. */
export const ACP_READ_ONLY_METHODS = ["initialize", "session/list"] as const;

export type AcpReadOnlyMethod = (typeof ACP_READ_ONLY_METHODS)[number];

/**
 * Throws unless `method` is one of the two read-only ACP methods above.
 *
 * Exported so tests can prove the refusal directly rather than only observing
 * that a well-behaved call path did not send anything unexpected.
 */
export function assertAcpMethod(method: string): AcpReadOnlyMethod {
  if (!(ACP_READ_ONLY_METHODS as readonly string[]).includes(method)) {
    throw new Error(`refusing non read-only ACP method: ${method}`);
  }
  return method as AcpReadOnlyMethod;
}

/** ACP `initialize` params. Client-side file access is explicitly disabled. */
export const ACP_INITIALIZE_PARAMS = {
  protocolVersion: 1,
  clientCapabilities: { fs: { readTextFile: false, writeTextFile: false } },
} as const;

/** Default per-request bound. A cold adapter spawn can take several seconds. */
export const DEFAULT_ACP_TIMEOUT_MS = 60_000;

export type BridgeSession = {
  /** Opaque adapter session id, exactly as returned. */
  sessionId: string;
  cwd: string;
  title: string;
  /** Verbatim RFC 3339 timestamp from the adapter; never reformatted here. */
  updatedAt: string;
};

export type SessionPage = {
  sessions: BridgeSession[];
  /** Opaque pagination cursor, or `null` when the adapter reported none. */
  nextCursor: string | null;
};

export type SessionListSupport = {
  supported: boolean;
  reason: string;
};

export type AcpAgentInfo = {
  name: string;
  title: string | null;
  version: string | null;
};

/**
 * Parses one `session/list` row.
 *
 * Returns `null` when any identity field is absent or not a string. A partly
 * formed row is a failed payload, not a row to render with blanks.
 */
export function parseSessionRow(value: unknown): BridgeSession | null {
  if (!isRecord(value)) return null;
  const sessionId = asString(value.sessionId);
  const cwd = asString(value.cwd);
  const title = asString(value.title);
  const updatedAt = asString(value.updatedAt);
  if (sessionId === null || cwd === null || title === null || updatedAt === null) {
    return null;
  }
  return { sessionId, cwd, title, updatedAt };
}

export function parseSessionListResult(value: unknown): SessionPage | null {
  if (!isRecord(value)) return null;
  const rows = value.sessions;
  if (!Array.isArray(rows)) return null;
  const sessions: BridgeSession[] = [];
  for (const row of rows) {
    const parsed = parseSessionRow(row);
    if (!parsed) return null;
    sessions.push(parsed);
  }
  const cursor = value.nextCursor;
  if (cursor !== undefined && cursor !== null && typeof cursor !== "string") return null;
  return { sessions, nextCursor: typeof cursor === "string" && cursor !== "" ? cursor : null };
}

/**
 * Reads session-list support from an ACP `initialize` result.
 *
 * Support is only claimed when the adapter's own capability object advertises
 * `sessionCapabilities.list`; an absent or non-object value means the method
 * must not be called.
 */
export function readSessionListSupport(value: unknown): SessionListSupport {
  const capabilities = isRecord(value) ? value.agentCapabilities : null;
  const sessions = isRecord(capabilities) ? capabilities.sessionCapabilities : null;
  const list = isRecord(sessions) ? sessions.list : undefined;
  if (isRecord(list) || list === true) {
    return { supported: true, reason: "the adapter advertised sessionCapabilities.list" };
  }
  return {
    supported: false,
    reason: "the adapter did not advertise sessionCapabilities.list, so sessions were not requested",
  };
}

export function parseAgentInfo(value: unknown): AcpAgentInfo | null {
  const info = isRecord(value) ? value.agentInfo : null;
  if (!isRecord(info)) return null;
  const name = asString(info.name);
  if (!name) return null;
  return { name, title: asString(info.title), version: asString(info.version) };
}

/** Joins the control origin with the opaque ACP endpoint the bridge returned. */
export function resolveAcpEndpoint(controlUrl: string, endpoint: unknown): string | null {
  const path = asString(endpoint);
  if (!path) return null;
  let control: URL;
  try {
    control = new URL(controlUrl);
  } catch {
    return null;
  }
  if (/^wss?:\/\//i.test(path)) {
    // An absolute endpoint is only accepted on the already-trusted origin; the
    // page must not be redirected to a different host by a bridge response.
    let absolute: URL;
    try {
      absolute = new URL(path);
    } catch {
      return null;
    }
    return absolute.origin === control.origin ? absolute.toString() : null;
  }
  if (!path.startsWith("/")) return null;
  const target = new URL(control.toString());
  target.pathname = path;
  target.search = "";
  target.hash = "";
  return target.toString();
}

export type SessionBrowser = {
  readonly endpoint: string;
  readonly support: SessionListSupport;
  readonly agent: AcpAgentInfo | null;
  /** Fetches one page. Rejects rather than returning an invented empty page. */
  list(cursor?: string): Promise<SessionPage>;
  dispose(): void;
};

export type OpenSessionBrowserOptions = {
  /** Absolute ws/wss URL for the ACP channel (`/acp/<uuid>`). */
  endpoint: string;
  timeoutMs?: number;
  createSocket?: BridgeSocketFactory;
};

type Pending = {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
};

/**
 * Opens the ACP channel and runs `initialize`.
 *
 * Resolves only after the adapter's real `initialize` result has been parsed,
 * so `support` reflects that adapter's own advertised capabilities.
 */
export async function openSessionBrowser(
  options: OpenSessionBrowserOptions,
): Promise<SessionBrowser> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_ACP_TIMEOUT_MS;
  const createSocket =
    options.createSocket ?? ((url: string) => new WebSocket(url) as unknown as BridgeSocket);

  let socket: BridgeSocket;
  try {
    socket = createSocket(options.endpoint);
  } catch (error) {
    throw new Error(
      error instanceof Error ? error.message : "could not open the ACP connection",
    );
  }

  const pending = new Map<string, Pending>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  // Responses replayed from a reused connection carry earlier request ids; a
  // per-open prefix keeps them from ever matching a request made here.
  const prefix = `web-${randomToken()}-`;
  let nextId = 1;
  let closed = false;
  let disposed = false;

  const failAll = (message: string) => {
    closed = true;
    for (const timer of timers.values()) clearTimeout(timer);
    timers.clear();
    for (const entry of pending.values()) entry.reject(new Error(message));
    pending.clear();
  };

  const replaceHandlers = () => {
    socket.onmessage = (event) => {
      let payload: unknown;
      try {
        payload = typeof event.data === "string" ? JSON.parse(event.data) : null;
      } catch {
        failAll("the ACP connection sent a payload that is not JSON");
        return;
      }
      if (!isRecord(payload)) return;
      const id = payload.id === undefined || payload.id === null ? null : String(payload.id);
      if (id === null) return; // Notification or agent request: not ours to answer.
      const entry = pending.get(id);
      if (!entry) return; // Replayed or unknown response; ignore.
      pending.delete(id);
      const timer = timers.get(id);
      if (timer !== undefined) {
        clearTimeout(timer);
        timers.delete(id);
      }
      if (payload.error !== undefined) {
        entry.reject(new Error(describeRpcError(payload.error)));
      } else {
        entry.resolve(payload.result);
      }
    };
    socket.onclose = () => failAll("the ACP connection closed");
    socket.onerror = () => failAll("the ACP connection reported an error");
  };

  const teardown = () => {
    socket.onmessage = null;
    socket.onclose = null;
    socket.onerror = null;
    try {
      socket.close();
    } catch {
      // Already closed.
    }
  };

  const request = (method: AcpReadOnlyMethod, params: Record<string, unknown>) => {
    assertAcpMethod(method);
    if (closed || disposed) {
      return Promise.reject(new Error("the ACP connection is not open"));
    }
    const id = prefix + nextId++;
    return new Promise<unknown>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (!pending.delete(id)) return;
        timers.delete(id);
        reject(new Error(`the adapter did not answer ${method} within ${timeoutMs}ms`));
      }, timeoutMs);
      timers.set(id, timer);
      pending.set(id, { resolve, reject });
      try {
        socket.send(JSON.stringify({ jsonrpc: "2.0", id, method, params }));
      } catch (error) {
        pending.delete(id);
        timers.delete(id);
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error("could not send to the ACP connection"));
      }
    });
  };

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(openTimeoutMessage(timeoutMs))), timeoutMs);
      socket.onopen = () => {
        clearTimeout(timer);
        resolve();
      };
      socket.onerror = () => {
        clearTimeout(timer);
        reject(new Error("the ACP endpoint refused the connection"));
      };
    });
    replaceHandlers();

    const initialized = await request("initialize", { ...ACP_INITIALIZE_PARAMS });
    const support = readSessionListSupport(initialized);
    const agent = parseAgentInfo(initialized);

    return {
      endpoint: options.endpoint,
      support,
      agent,
      async list(cursor?: string) {
        if (!support.supported) throw new Error(support.reason);
        const params: Record<string, unknown> = {};
        if (cursor) params.cursor = cursor;
        const page = parseSessionListResult(await request("session/list", params));
        if (!page) throw new Error("session/list returned an unexpected payload");
        return page;
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        failAll("the ACP connection was disposed");
        teardown();
      },
    };
  } catch (error) {
    failAll("the ACP initialization failed");
    teardown();
    throw error instanceof Error ? error : new Error("the ACP initialization failed");
  }
}

function openTimeoutMessage(timeoutMs: number): string {
  return `the ACP endpoint did not open within ${timeoutMs}ms`;
}

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Where the logical ACP connection id is remembered between page loads. */
export const CONNECTION_ID_STORAGE_KEY = "harnessdesk.web.acpConnectionId";

type ConnectionIdStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStore(): ConnectionIdStore | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Returns the logical ACP connection id for this browser.
 *
 * The id is persisted because `acp/open` is idempotent per id and the bridge
 * caps how many connections it holds; a fresh id on every page load would leak
 * one host connection per reload.
 */
export function resolveConnectionId(store: ConnectionIdStore | null = defaultStore()): string {
  if (store) {
    try {
      const stored = store.getItem(CONNECTION_ID_STORAGE_KEY);
      if (stored && UUID_PATTERN.test(stored)) return stored;
    } catch {
      // Storage can be unavailable (private mode); fall through to a new id.
    }
  }
  const id = newConnectionId();
  try {
    store?.setItem(CONNECTION_ID_STORAGE_KEY, id);
  } catch {
    // A non-persistent id still works for this page load.
  }
  return id;
}

export function newConnectionId(): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined;
  const id = cryptoApi?.randomUUID?.();
  return id ?? fallbackUuid();
}

/** Drops the remembered connection id, e.g. after a host-side identity change. */
export function forgetConnectionId(store: ConnectionIdStore | null = defaultStore()): void {
  try {
    store?.removeItem(CONNECTION_ID_STORAGE_KEY);
  } catch {
    // Nothing to forget when storage is unavailable.
  }
}

function fallbackUuid(): string {
  const hex = (length: number) =>
    Array.from({ length }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  return `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`;
}

export type OpenedBrowseConnection = {
  connectionId: string;
  endpoint: string;
};

export function parseOpenedConnection(value: unknown): OpenedBrowseConnection | null {
  if (!isRecord(value)) return null;
  const connectionId = asString(value.connectionId);
  const endpoint = asString(value.endpoint);
  if (!connectionId || !endpoint || !UUID_PATTERN.test(connectionId)) return null;
  return { connectionId, endpoint };
}

export type DiscoveredSessions = {
  browser: SessionBrowser;
  /** First page, or `null` when the adapter did not advertise listing. */
  page: SessionPage | null;
};

export type DiscoverSessionsOptions = {
  /** The control endpoint, used to resolve the returned ACP path. */
  controlUrl: string;
  harnessId: string;
  connectionId: string;
  /** Sends control-channel `acp/open` and returns its result. */
  requestOpen: (params: Record<string, unknown>) => Promise<unknown>;
  createSocket?: BridgeSocketFactory;
  timeoutMs?: number;
};

/**
 * Opens a `browse` ACP connection for one adapter and lists the first page.
 *
 * Throws with the real reason when the open, the endpoint, or the ACP
 * handshake fails. Returning `page: null` means "the adapter does not
 * advertise listing"; it is never turned into an empty list.
 */
export async function discoverSessions(
  options: DiscoverSessionsOptions,
): Promise<DiscoveredSessions> {
  if (!UUID_PATTERN.test(options.connectionId)) {
    throw new Error("a client-generated UUID connectionId is required");
  }
  const opened = parseOpenedConnection(
    await options.requestOpen({
      harnessId: options.harnessId,
      mode: "browse",
      connectionId: options.connectionId,
    }),
  );
  if (!opened) throw new Error("acp/open returned an unexpected payload");
  const endpoint = resolveAcpEndpoint(options.controlUrl, opened.endpoint);
  if (!endpoint) throw new Error("acp/open returned an unusable endpoint");

  const browser = await openSessionBrowser({
    endpoint,
    timeoutMs: options.timeoutMs,
    createSocket: options.createSocket,
  });
  if (!browser.support.supported) return { browser, page: null };
  try {
    return { browser, page: await browser.list() };
  } catch (error) {
    browser.dispose();
    throw error;
  }
}

function describeRpcError(error: unknown): string {
  if (!isRecord(error)) return "the adapter returned an invalid JSON-RPC error";
  const message = asString(error.message) ?? "unknown adapter error";
  const code = typeof error.code === "number" ? error.code : null;
  return code === null ? message : `${message} (code ${code})`;
}

function randomToken(): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }
  if (cryptoApi && typeof cryptoApi.getRandomValues === "function") {
    const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  throw new Error("no cryptographically secure random source is available");
}
