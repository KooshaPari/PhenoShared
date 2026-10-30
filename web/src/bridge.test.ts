import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_DEVICE_ID,
  assertControlMethod,
  readBridgeSettings,
  selectHarness,
  type BridgeSocket,
  type BridgeState,
  type BridgeSettings,
} from "./bridge";
import { openBridgeConnection } from "./bridgeConnection";
import { assertAcpMethod, type SessionPage } from "./sessions";

type SentFrame = {
  jsonrpc: string;
  id: number | string;
  method: string;
  params: Record<string, unknown>;
};

const HOST_ID = "7f3c1a52-9d64-4b8e-a1c0-2f5e8b7d3a19";

const INITIALIZE_RESULT = {
  protocolVersion: "1",
  bridgeInstanceId: "instance-1",
  hostId: HOST_ID,
  hostName: "kooshapari-mac",
  workspaces: ["home", "repos"],
  capabilities: { filesList: "1" },
  adapters: [
    {
      harnessId: "kcode",
      displayName: "KCode",
      adapterVersion: "0.1",
      acp: { available: true, transport: "websocket" },
      capabilities: { acpProxy: "1" },
    },
    {
      harnessId: "jcode",
      displayName: "Jcode",
      adapterVersion: "0.1",
      acp: { available: false, transport: "websocket" },
      capabilities: { acpProxy: "1" },
    },
  ],
};

const HEALTH_RESULT = {
  ready: true,
  hostId: HOST_ID,
  bridgeInstanceId: "instance-1",
  remoteTls: false,
  apns: false,
  herdrTerminal: false,
};

const CONNECTION_ID = "3f8e7752-1fca-4cf1-b98a-e587c851f299";

/** Host fixture where BOTH adapters report ACP available. */
const HOST_WITH_ACP = {
  ...INITIALIZE_RESULT,
  adapters: [
    {
      harnessId: "kcode",
      displayName: "KCode",
      adapterVersion: "0.1",
      acp: { available: true, transport: "websocket" },
      capabilities: { acpProxy: "1" },
    },
    {
      harnessId: "jcode",
      displayName: "Jcode (fresh build)",
      adapterVersion: "0.1",
      acp: { available: true, transport: "websocket" },
      capabilities: { acpProxy: "1" },
    },
  ],
};

const ACP_INITIALIZE_RESULT = {
  protocolVersion: 1,
  agentInfo: { name: "jcode", title: "Jcode", version: "0.85.1-k1.1.1" },
  agentCapabilities: {
    loadSession: true,
    promptCapabilities: { audio: false, embeddedContext: true, image: true },
    sessionCapabilities: { close: {}, list: {}, resume: {} },
  },
};

const SESSION_ROWS = [
  {
    sessionId: "session_ant_1789126437631_bf8c79b80c4d3bd8",
    cwd: "/Users/kooshapari",
    title: "ant",
    updatedAt: "2026-09-12T02:05:59.556192+00:00",
  },
  {
    sessionId: "session_bird_1791965472938_5d3cadf744df6cf4",
    cwd: "/Users/kooshapari",
    title: "PhenoMLX",
    updatedAt: "2026-10-01T09:00:00.000000+00:00",
  },
];

/** Scripted ACP channel: answers `initialize` and `session/list` only. */
class FakeAcpSocket implements BridgeSocket {
  readonly sent: SentFrame[] = [];
  closed = false;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;

  constructor(
    private readonly respond: (frame: SentFrame) => unknown | "silent" = (frame) => {
      if (frame.method === "initialize") {
        return { jsonrpc: "2.0", id: frame.id, result: ACP_INITIALIZE_RESULT };
      }
      if (frame.method === "session/list") {
        return {
          jsonrpc: "2.0",
          id: frame.id,
          result: { sessions: SESSION_ROWS, nextCursor: null },
        };
      }
      return "silent";
    },
  ) {}

  open() {
    this.onopen?.({});
  }

  send(data: string) {
    const frame = JSON.parse(data) as SentFrame;
    this.sent.push(frame);
    const reply = this.respond(frame);
    if (reply === "silent") return;
    this.onmessage?.({ data: JSON.stringify(reply) });
  }

  close() {
    this.closed = true;
  }
}

/** Scripted socket: answers the read-only methods it is allowed to see. */
class FakeSocket implements BridgeSocket {
  readonly sent: SentFrame[] = [];
  closed = false;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;

  constructor(
    private readonly respond: (frame: SentFrame) => unknown | "silent" = (frame) => {
      if (frame.method === "bridge/initialize") {
        return { jsonrpc: "2.0", id: frame.id, result: INITIALIZE_RESULT };
      }
      if (frame.method === "bridge/health") {
        return { jsonrpc: "2.0", id: frame.id, result: HEALTH_RESULT };
      }
      if (frame.method === "acp/open") {
        return {
          jsonrpc: "2.0",
          id: frame.id,
          result: { connectionId: frame.params.connectionId, endpoint: `/acp/${frame.params.connectionId}` },
        };
      }
      return "silent";
    },
  ) {}

  open() {
    this.onopen?.({});
  }

  send(data: string) {
    const frame = JSON.parse(data) as SentFrame;
    this.sent.push(frame);
    const reply = this.respond(frame);
    if (reply === "silent") return;
    this.onmessage?.({ data: JSON.stringify(reply) });
  }

  close() {
    this.closed = true;
  }

  fail() {
    this.onclose?.({});
  }
}

const settings = (overrides: Partial<BridgeSettings> = {}): BridgeSettings => ({
  url: "ws://127.0.0.1:5173/control/v1",
  token: "a".repeat(64),
  deviceId: DEFAULT_DEVICE_ID,
  timeoutMs: 5_000,
  ...overrides,
});

function collect() {
  const states: BridgeState[] = [];
  return { states, onState: (state: BridgeState) => states.push(state) };
}

type Harness = {
  control: FakeSocket;
  acp: FakeAcpSocket;
  states: BridgeState[];
  listSessions: (cursor?: string) => Promise<SessionPage>;
  connection: ReturnType<typeof openBridgeConnection>;
};

/**
 * Wires a control socket and an ACP socket into one connection and opens both,
 * so tests can drive the whole read path.
 */
function openHarness(
  options: {
    host?: unknown;
    acpRespond?: (frame: SentFrame) => unknown | "silent";
    harnessId?: string;
  } = {},
): Harness {
  const control = new FakeSocket((frame) => {
    if (frame.method === "bridge/initialize") {
      return { jsonrpc: "2.0", id: frame.id, result: options.host ?? HOST_WITH_ACP };
    }
    if (frame.method === "bridge/health") {
      return { jsonrpc: "2.0", id: frame.id, result: HEALTH_RESULT };
    }
    if (frame.method === "acp/open") {
      return {
        jsonrpc: "2.0",
        id: frame.id,
        result: {
          connectionId: frame.params.connectionId,
          endpoint: `/acp/${frame.params.connectionId}`,
        },
      };
    }
    return "silent";
  });
  const acp = new FakeAcpSocket(options.acpRespond);
  const { states, onState } = collect();
  const connection = openBridgeConnection(settings(), onState, () => control, {
    harnessId: options.harnessId,
    createAcpSocket: () => {
      // The real browser socket opens asynchronously; do the same here so the
      // client has installed its handlers before `open` fires.
      setTimeout(() => acp.open(), 0);
      return acp;
    },
    connectionId: CONNECTION_ID,
    sessionTimeoutMs: 5_000,
  });
  control.open();
  return { control, acp, states, connection, listSessions: (cursor) => connection.listSessions(cursor) };
}

async function settled(harness: Harness, status: "ready" | "unavailable") {
  await vi.waitFor(() => {
    const state = harness.states.at(-1);
    if (state?.status !== "connected") throw new Error("not connected yet");
    if (state.sessions.status !== status) throw new Error(`sessions are ${state.sessions.status}`);
  });
}

describe("read-only host bridge client", () => {
  it("stays not-configured and never opens a socket when no endpoint is set", () => {
    const factory = vi.fn();
    const { states, onState } = collect();

    openBridgeConnection(settings({ url: "" }), onState, factory);

    expect(factory).not.toHaveBeenCalled();
    expect(states).toEqual([{ status: "not-configured" }]);
  });

  it("reads endpoint, token and device id from Vite env vars", () => {
    expect(readBridgeSettings({})).toEqual({
      url: "",
      token: "",
      deviceId: DEFAULT_DEVICE_ID,
      timeoutMs: 5_000,
    });
    expect(
      readBridgeSettings({
        VITE_BRIDGE_URL: " ws://127.0.0.1:5173/control/v1 ",
        VITE_BRIDGE_TOKEN: " token ",
        VITE_BRIDGE_DEVICE_ID: "dev-other",
      }),
    ).toEqual({
      url: "ws://127.0.0.1:5173/control/v1",
      token: "token",
      deviceId: "dev-other",
      timeoutMs: 5_000,
    });
    // A blank endpoint must not be treated as configured.
    expect(readBridgeSettings({ VITE_BRIDGE_URL: "   " }).url).toBe("");
  });

  it("negotiates initialize then health and exposes only negotiated facts", async () => {
    const socket = new FakeSocket();
    const { states, onState } = collect();

    openBridgeConnection(settings(), onState, () => socket, {
      createAcpSocket: () => new FakeAcpSocket(),
    });
    socket.open();

    await vi.waitFor(() => expect(states.at(-1)?.status).toBe("connected"));

    // Exactly the read-only calls, in order, and nothing else.
    expect(socket.sent.map((frame) => frame.method)).toEqual([
      "bridge/initialize",
      "bridge/health",
      "acp/open",
    ]);
    expect(socket.sent[0].params).toMatchObject({
      protocolVersions: ["1"],
      deviceId: DEFAULT_DEVICE_ID,
    });
    // The ACP channel is always opened in browse mode for a client-chosen id.
    expect(socket.sent[2].params).toEqual({
      harnessId: "kcode",
      mode: "browse",
      connectionId: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });

    const state = states.at(-1);
    if (state?.status !== "connected") throw new Error("expected a connected state");
    expect(state.host.hostName).toBe("kooshapari-mac");
    expect(state.host.hostId).toBe(HOST_ID);
    expect(state.host.workspaces).toEqual(["home", "repos"]);
    expect(state.health.ready).toBe(true);
    expect(state.health.apns).toBe(false);
    expect(state.host.adapters.map((adapter) => adapter.displayName)).toEqual([
      "KCode",
      "Jcode",
    ]);
    // Availability is reported exactly as the peer advertised it, never assumed.
    expect(state.host.adapters[0].acpAvailable).toBe(true);
    expect(state.host.adapters[1].acpAvailable).toBe(false);
  });

  it("never sends a state-changing method", async () => {
    const socket = new FakeSocket();
    const { states, onState } = collect();

    openBridgeConnection(settings(), onState, () => socket, {
      createAcpSocket: () => new FakeAcpSocket(),
    });
    socket.open();
    await vi.waitFor(() => expect(states.at(-1)?.status).toBe("connected"));

    const stateChanging = /prompt|cancel|session\/(new|load|create|close)|terminal\/|files\//i;
    for (const frame of socket.sent) {
      expect(stateChanging.test(frame.method)).toBe(false);
      expect(["bridge/initialize", "bridge/health", "acp/open"]).toContain(frame.method);
    }
    // `acp/open` may only ever ask for browse mode.
    for (const frame of socket.sent.filter((entry) => entry.method === "acp/open")) {
      expect(frame.params.mode).toBe("browse");
    }
  });

  it("reports a JSON-RPC error as a failure instead of an empty success", async () => {
    const socket = new FakeSocket((frame) => ({
      jsonrpc: "2.0",
      id: frame.id,
      error: { code: -32002, message: "unauthorized" },
    }));
    const { states, onState } = collect();

    openBridgeConnection(settings(), onState, () => socket);
    socket.open();

    await vi.waitFor(() => expect(states.at(-1)?.status).toBe("failed"));
    const state = states.at(-1);
    if (state?.status !== "failed") throw new Error("expected a failed state");
    expect(state.reason).toContain("unauthorized");
    expect(state.reason).toContain("-32002");
    expect(socket.closed).toBe(true);
  });

  it("fails on an unexpected initialize payload", async () => {
    const socket = new FakeSocket((frame) => ({
      jsonrpc: "2.0",
      id: frame.id,
      result: { hostName: "kooshapari-mac" },
    }));
    const { states, onState } = collect();

    openBridgeConnection(settings(), onState, () => socket);
    socket.open();

    await vi.waitFor(() => expect(states.at(-1)?.status).toBe("failed"));
    const state = states.at(-1);
    if (state?.status !== "failed") throw new Error("expected a failed state");
    expect(state.reason).toMatch(/unexpected payload/);
  });

  it("fails when health reports a different host identity", async () => {
    const socket = new FakeSocket((frame) => ({
      jsonrpc: "2.0",
      id: frame.id,
      result:
        frame.method === "bridge/initialize"
          ? INITIALIZE_RESULT
          : { ...HEALTH_RESULT, hostId: "a-different-host" },
    }));
    const { states, onState } = collect();

    openBridgeConnection(settings(), onState, () => socket);
    socket.open();

    await vi.waitFor(() => expect(states.at(-1)?.status).toBe("failed"));
    const state = states.at(-1);
    if (state?.status !== "failed") throw new Error("expected a failed state");
    expect(state.reason).toMatch(/conflicting host identity/);
  });

  it("fails when the socket closes before negotiation completes", async () => {
    const socket = new FakeSocket(() => "silent");
    const { states, onState } = collect();

    openBridgeConnection(settings(), onState, () => socket);
    socket.open();
    socket.fail();

    await vi.waitFor(() => expect(states.at(-1)?.status).toBe("failed"));
    const state = states.at(-1);
    if (state?.status !== "failed") throw new Error("expected a failed state");
    expect(state.reason).toMatch(/closed before negotiation/);
  });

  it("fails after the bounded timeout when the bridge never answers", async () => {
    vi.useFakeTimers();
    try {
      const socket = new FakeSocket(() => "silent");
      const { states, onState } = collect();

      openBridgeConnection(settings({ timeoutMs: 5_000 }), onState, () => socket);
      socket.open();

      vi.advanceTimersByTime(4_999);
      expect(states.at(-1)?.status).toBe("connecting");

      vi.advanceTimersByTime(1);
      const state = states.at(-1);
      if (state?.status !== "failed") throw new Error("expected a failed state");
      expect(state.reason).toMatch(/5000ms/);
      expect(socket.closed).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not publish state after dispose", async () => {
    const socket = new FakeSocket(() => "silent");
    const { states, onState } = collect();

    const connection = openBridgeConnection(settings(), onState, () => socket);
    socket.open();
    connection.dispose();
    socket.fail();

    expect(states.map((state) => state.status)).toEqual(["connecting"]);
    expect(socket.closed).toBe(true);
  });
});

describe("read-only session listing over the ACP channel", () => {
  it("lists the adapter's real sessions and keeps provenance", async () => {
    const harness = openHarness();
    await settled(harness, "ready");

    const state = harness.states.at(-1);
    if (state?.status !== "connected" || state.sessions.status !== "ready") {
      throw new Error("expected connected sessions");
    }
    expect(state.sessions.sessions).toEqual(SESSION_ROWS);
    expect(state.sessions.nextCursor).toBeNull();
    expect(state.sessions.harnessId).toBe("jcode");
    expect(state.sessions.adapter).toEqual({
      name: "jcode",
      title: "Jcode",
      version: "0.85.1-k1.1.1",
    });
    // The ACP channel only ever saw initialize then session/list.
    expect(harness.acp.sent.map((frame) => frame.method)).toEqual(["initialize", "session/list"]);
    expect(harness.acp.sent[0].params).toEqual({
      protocolVersion: 1,
      clientCapabilities: { fs: { readTextFile: false, writeTextFile: false } },
    });
    expect(harness.acp.sent[1].params).toEqual({});
    harness.connection.dispose();
  });

  it("pages with the adapter's own opaque nextCursor", async () => {
    const first = { sessions: SESSION_ROWS.slice(0, 1), nextCursor: "cursor-page-2" };
    const second = { sessions: SESSION_ROWS.slice(1), nextCursor: null };
    const harness = openHarness({
      acpRespond: (frame) => {
        if (frame.method === "initialize") {
          return { jsonrpc: "2.0", id: frame.id, result: ACP_INITIALIZE_RESULT };
        }
        if (frame.method === "session/list") {
          return {
            jsonrpc: "2.0",
            id: frame.id,
            result: frame.params.cursor === "cursor-page-2" ? second : first,
          };
        }
        return "silent";
      },
    });
    await settled(harness, "ready");

    const state = harness.states.at(-1);
    if (state?.status !== "connected" || state.sessions.status !== "ready") {
      throw new Error("expected connected sessions");
    }
    expect(state.sessions.nextCursor).toBe("cursor-page-2");

    const page = await harness.listSessions("cursor-page-2");
    expect(page.sessions).toEqual(SESSION_ROWS.slice(1));
    expect(page.nextCursor).toBeNull();
    expect(harness.acp.sent.at(-1)?.params).toEqual({ cursor: "cursor-page-2" });
    harness.connection.dispose();
  });

  it("reports an empty adapter list as zero sessions, not as an error", async () => {
    const harness = openHarness({
      acpRespond: (frame) =>
        frame.method === "initialize"
          ? { jsonrpc: "2.0", id: frame.id, result: ACP_INITIALIZE_RESULT }
          : { jsonrpc: "2.0", id: frame.id, result: { sessions: [], nextCursor: null } },
    });
    await settled(harness, "ready");

    const state = harness.states.at(-1);
    if (state?.status !== "connected" || state.sessions.status !== "ready") {
      throw new Error("expected connected sessions");
    }
    expect(state.sessions.sessions).toEqual([]);
    expect(state.sessions.nextCursor).toBeNull();
    harness.connection.dispose();
  });

  it("does not call session/list when the adapter does not advertise it", async () => {
    const harness = openHarness({
      acpRespond: (frame) => {
        if (frame.method === "initialize") {
          return {
            jsonrpc: "2.0",
            id: frame.id,
            result: { protocolVersion: 1, agentCapabilities: { loadSession: true } },
          };
        }
        return "silent";
      },
    });
    await settled(harness, "unavailable");

    const state = harness.states.at(-1);
    if (state?.status !== "connected" || state.sessions.status !== "unavailable") {
      throw new Error("expected an unavailable listing");
    }
    expect(state.sessions.reason).toMatch(/sessionCapabilities\.list/);
    expect(harness.acp.sent.map((frame) => frame.method)).toEqual(["initialize"]);
    harness.connection.dispose();
  });

  it("surfaces the adapter's real session/list error instead of an empty page", async () => {
    const harness = openHarness({
      acpRespond: (frame) =>
        frame.method === "initialize"
          ? { jsonrpc: "2.0", id: frame.id, result: ACP_INITIALIZE_RESULT }
          : {
              jsonrpc: "2.0",
              id: frame.id,
              error: { code: -32601, message: "Unsupported ACP method: session/list" },
            },
    });
    await settled(harness, "unavailable");

    const state = harness.states.at(-1);
    if (state?.status !== "connected" || state.sessions.status !== "unavailable") {
      throw new Error("expected an unavailable listing");
    }
    expect(state.sessions.reason).toContain("Unsupported ACP method: session/list");
    expect(state.sessions.reason).toContain("-32601");
    harness.connection.dispose();
  });

  it("refuses a malformed session row rather than rendering a partial one", async () => {
    const harness = openHarness({
      acpRespond: (frame) =>
        frame.method === "initialize"
          ? { jsonrpc: "2.0", id: frame.id, result: ACP_INITIALIZE_RESULT }
          : {
              jsonrpc: "2.0",
              id: frame.id,
              result: { sessions: [{ sessionId: "session_x", cwd: "/Users/kooshapari" }] },
            },
    });
    await settled(harness, "unavailable");

    const state = harness.states.at(-1);
    if (state?.status !== "connected" || state.sessions.status !== "unavailable") {
      throw new Error("expected an unavailable listing");
    }
    expect(state.sessions.reason).toMatch(/unexpected payload/);
    harness.connection.dispose();
  });

  it("reports a missing ACP adapter without inventing a session list", async () => {
    const host = {
      ...INITIALIZE_RESULT,
      adapters: [
        {
          harnessId: "jcode",
          displayName: "Jcode",
          adapterVersion: "0.1",
          acp: { available: false, transport: "websocket" },
          capabilities: { acpProxy: "1" },
        },
      ],
    };
    const control = new FakeSocket((frame) => {
      if (frame.method === "bridge/initialize") {
        return { jsonrpc: "2.0", id: frame.id, result: host };
      }
      return { jsonrpc: "2.0", id: frame.id, result: HEALTH_RESULT };
    });
    const { states, onState } = collect();
    const connection = openBridgeConnection(settings(), onState, () => control, {
      createAcpSocket: () => {
        throw new Error("the ACP channel must not be opened");
      },
    });
    control.open();
    await vi.waitFor(() => {
      const state = states.at(-1);
      if (state?.status !== "connected" || state.sessions.status !== "unavailable") {
        throw new Error("waiting for an unavailable listing");
      }
    });

    const state = states.at(-1);
    if (state?.status !== "connected" || state.sessions.status !== "unavailable") {
      throw new Error("expected an unavailable listing");
    }
    expect(state.sessions.reason).toMatch(/no adapter with ACP available/);
    expect(control.sent.map((frame) => frame.method)).toEqual([
      "bridge/initialize",
      "bridge/health",
    ]);
    connection.dispose();
  });

  it("refuses every write-shaped method on both channels", () => {
    for (const method of [
      "session/prompt",
      "session/cancel",
      "session/new",
      "session/load",
      "session/close",
      "terminal/input",
      "files/write",
      "files/read",
      "notifications/register",
      "acp/close",
    ]) {
      expect(() => assertControlMethod(method)).toThrow(/refusing non read-only/);
      expect(() => assertAcpMethod(method)).toThrow(/refusing non read-only/);
    }
    expect(assertControlMethod("acp/open")).toBe("acp/open");
    expect(assertAcpMethod("session/list")).toBe("session/list");
  });

  it("prefers jcode, falls back to the first available adapter, and never invents one", () => {
    const adapters = [
      { harnessId: "kcode", displayName: "KCode", acpAvailable: true, acpTransport: null, adapterVersion: null, capabilities: {} },
      { harnessId: "jcode", displayName: "Jcode", acpAvailable: true, acpTransport: null, adapterVersion: null, capabilities: {} },
      { harnessId: "other", displayName: "Other", acpAvailable: false, acpTransport: null, adapterVersion: null, capabilities: {} },
    ];
    expect(selectHarness(adapters, "")).toBe("jcode");
    expect(selectHarness(adapters, "other")).toBe("kcode");
    expect(selectHarness([adapters[0]], "")).toBe("kcode");
    expect(selectHarness([], "")).toBeNull();
    expect(
      selectHarness([{ ...adapters[0], acpAvailable: false }], ""),
    ).toBeNull();
  });
});
