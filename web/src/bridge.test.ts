import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_DEVICE_ID,
  openBridgeConnection,
  readBridgeSettings,
  type BridgeSocket,
  type BridgeState,
  type BridgeSettings,
} from "./bridge";

type SentFrame = { jsonrpc: string; id: number; method: string; params: Record<string, unknown> };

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

/** Scripted socket: answers the two read-only methods it is allowed to see. */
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

    openBridgeConnection(settings(), onState, () => socket);
    socket.open();

    await vi.waitFor(() => expect(states.at(-1)?.status).toBe("connected"));

    // Exactly two read-only calls, in order, and nothing else.
    expect(socket.sent.map((frame) => frame.method)).toEqual([
      "bridge/initialize",
      "bridge/health",
    ]);
    expect(socket.sent[0].params).toMatchObject({
      protocolVersions: ["1"],
      deviceId: DEFAULT_DEVICE_ID,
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

    openBridgeConnection(settings(), onState, () => socket);
    socket.open();
    await vi.waitFor(() => expect(states.at(-1)?.status).toBe("connected"));

    const stateChanging = /prompt|session\/(new|load|create|close)|acp\/|terminal\//i;
    expect(socket.sent).toHaveLength(2);
    for (const frame of socket.sent) {
      expect(stateChanging.test(frame.method)).toBe(false);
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
