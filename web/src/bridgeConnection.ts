/**
 * Live host-bridge connection.
 *
 * Contract: docs/WEB-CLIENT-CONTRACT.md.
 *
 * Owns one authenticated control socket, negotiates host identity and health,
 * and then opens a single `browse` ACP channel (see `sessions.ts`) to resolve
 * the first page of sessions. Method allowlists live in `bridge.ts` and
 * `sessions.ts`; this module only dispatches through those guards, so it can
 * never emit a write-shaped method.
 */

import {
  DEFAULT_HARNESS_ID,
  DEFAULT_SESSION_TIMEOUT_MS,
  asString,
  assertControlMethod,
  isRecord,
  parseHealthResult,
  parseInitializeResult,
  selectHarness,
  type BridgeConnection,
  type BridgeHealth,
  type BridgeHost,
  type BridgeSocket,
  type BridgeSocketFactory,
  type BridgeSettings,
  type BridgeState,
  type ControlMethod,
  type OpenBridgeOptions,
} from "./bridge";
import {
  discoverSessions,
  forgetConnectionId,
  newConnectionId,
  resolveConnectionId,
  type SessionBrowser,
} from "./sessions";

function describeRpcError(payload: Record<string, unknown>): string {
  const error = payload.error;
  if (!isRecord(error)) return "bridge returned an invalid JSON-RPC error";
  const message = asString(error.message) ?? "unknown bridge error";
  const code = typeof error.code === "number" ? error.code : null;
  return code === null ? message : `${message} (code ${code})`;
}

/**
 * Opens the bridge socket, negotiates host identity and health, then opens one
 * browse ACP connection and resolves the first page of sessions.
 *
 * @param settings endpoint + token + device id (see `readBridgeSettings`)
 * @param onState called for each state transition, starting with a
 *   non-connected state. Never called after `dispose()`.
 * @param createSocket injectable socket factory (tests)
 * @param options harness preference, ACP socket factory, connection id
 */
type Pending = {
  method: ControlMethod;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
};

export function openBridgeConnection(
  settings: BridgeSettings,
  onState: (state: BridgeState) => void,
  createSocket: BridgeSocketFactory = (url) => new WebSocket(url) as unknown as BridgeSocket,
  options: OpenBridgeOptions = {},
): BridgeConnection {
  if (!settings.url) {
    const state: BridgeState = { status: "not-configured" };
    onState(state);
    return {
      state,
      listSessions: () => Promise.reject(new Error("the host bridge is not connected")),
      dispose() {},
    };
  }

  const endpoint = settings.url;
  let state: BridgeState = { status: "connecting", endpoint };
  let socket: BridgeSocket | null = null;
  let settled = false;
  let disposed = false;
  let nextId = 1;
  const pending = new Map<number, Pending>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let browser: SessionBrowser | null = null;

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

  const send = (method: ControlMethod, params: Record<string, unknown>) => {
    // Unreachable by typing; this guard keeps the read-only property honest
    // even if a caller widens the type at runtime.
    assertControlMethod(method);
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
    publish({ status: "connected", endpoint, host, health, sessions: { status: "loading" } });
    await loadSessions(host, health);
  };

  /**
   * Opens the browse ACP connection and lists the first page.
   *
   * Failures are reported as an `unavailable` session sub-state carrying the
   * real error text; they never become an empty list and never tear down the
   * already-negotiated host connection.
   */
  const loadSessions = async (host: BridgeHost, health: BridgeHealth) => {
    const report = (reason: string) => {
      if (disposed) return;
      publish({
        status: "connected",
        endpoint,
        host,
        health,
        sessions: { status: "unavailable", reason },
      });
    };
    const harnessId = selectHarness(host.adapters, options.harnessId ?? DEFAULT_HARNESS_ID);
    if (!harnessId) {
      report("the host advertised no adapter with ACP available, so sessions could not be listed");
      return;
    }

    const started = options.connectionId ?? resolveConnectionId();
    let connectionId = started;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const discovered = await discoverSessions({
          controlUrl: endpoint,
          harnessId,
          connectionId,
          requestOpen: (params) => send("acp/open", params),
          createSocket: options.createAcpSocket,
          timeoutMs: options.sessionTimeoutMs ?? DEFAULT_SESSION_TIMEOUT_MS,
        });
        if (disposed) {
          discovered.browser.dispose();
          return;
        }
        browser = discovered.browser;
        if (!discovered.page) {
          report(discovered.browser.support.reason);
          return;
        }
        publish({
          status: "connected",
          endpoint,
          host,
          health,
          sessions: {
            status: "ready",
            sessions: discovered.page.sessions,
            nextCursor: discovered.page.nextCursor,
            harnessId,
            adapter: discovered.browser.agent,
          },
        });
        return;
      } catch (error) {
        const reason = error instanceof Error ? error.message : "session listing failed";
        // A persisted connection id stops matching when the host's adapter
        // definition changes. Forget it once and retry rather than dead-ending.
        if (attempt === 0 && connectionId === started && /connection identity mismatch/i.test(reason)) {
          forgetConnectionId();
          connectionId = newConnectionId();
          continue;
        }
        report(reason);
        return;
      }
    }
  };

  publish(state);

  try {
    socket = createSocket(endpoint);
  } catch (error) {
    fail(error instanceof Error ? error.message : "could not open the bridge socket");
    return {
      get state() {
        return state;
      },
      listSessions: () => Promise.reject(new Error("the host bridge is not connected")),
      dispose() {},
    };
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
    listSessions(cursor?: string) {
      if (!browser) {
        return Promise.reject(new Error("no adapter session list is open on this connection"));
      }
      return browser.list(cursor);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopTimer();
      if (browser) {
        browser.dispose();
        browser = null;
      }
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
