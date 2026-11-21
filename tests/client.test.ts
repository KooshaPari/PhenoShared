import { describe, expect, test } from "bun:test";
import { HcClient, HcRpcError, HcTimeoutError, asEventNotification } from "../src/rpc/client.ts";
import { MockWire } from "./helpers.ts";

describe("client request/response", () => {
  test("resolves the matching id", async () => {
    const wire = new MockWire();
    const client = HcClient.fromWire(wire);

    const pending = client.call("server.status", {});
    expect(wire.sent[0]).toMatchObject({ jsonrpc: "2.0", id: 1, method: "server.status" });
    wire.emit({ jsonrpc: "2.0", id: 1, result: { core: { id: "c", name: "n" }, version: "0.1.21" } });

    await expect(pending).resolves.toMatchObject({ version: "0.1.21" });
  });

  test("an id mismatch never resolves the pending call", async () => {
    const wire = new MockWire();
    const client = HcClient.fromWire(wire);

    const pending = client.call("server.status", {}, { timeoutMs: 120 });
    // A stale or hostile reply for a request this client never sent.
    wire.emit({ jsonrpc: "2.0", id: 999, result: { core: { id: "wrong", name: "wrong" }, version: "9" } });

    await expect(pending).rejects.toBeInstanceOf(HcTimeoutError);
    expect(client.mismatchedResponses).toBe(1);
  });

  test("surfaces hc's stable error kind", async () => {
    const wire = new MockWire();
    const client = HcClient.fromWire(wire);

    const pending = client.call("terminal.get", { terminal: "nope" });
    wire.emit({
      jsonrpc: "2.0",
      id: 1,
      error: {
        code: -32000,
        message: 'no terminal "nope"',
        data: { kind: "not_found", hint: "see `hc ls --all`" },
      },
    });

    const error = await pending.catch((value: unknown) => value);
    expect(error).toBeInstanceOf(HcRpcError);
    expect((error as HcRpcError).kind).toBe("not_found");
    expect((error as HcRpcError).code).toBe(-32000);
    expect((error as HcRpcError).hint).toContain("hc ls");
  });

  test("missing data.kind becomes kind=unknown", async () => {
    const wire = new MockWire();
    const client = HcClient.fromWire(wire);

    const pending = client.call("server.status", {});
    wire.emit({ jsonrpc: "2.0", id: 1, error: { code: -32603, message: "boom" } });

    const error = (await pending.catch((value: unknown) => value)) as HcRpcError;
    expect(error.kind).toBe("unknown");
  });

  test("times out an unanswered call and keeps the client usable", async () => {
    const wire = new MockWire();
    const client = HcClient.fromWire(wire);

    const pending = client.call("server.status", {}, { timeoutMs: 60 });
    await expect(pending).rejects.toBeInstanceOf(HcTimeoutError);

    // The id counter moved on; a later call still resolves normally.
    const second = client.call("server.status", {}, { timeoutMs: 500 }) as Promise<unknown>;
    wire.emit({ jsonrpc: "2.0", id: 2, result: { ok: true } });
    await expect(second).resolves.toEqual({ ok: true });
  });

  test("a notification interleaved with a response neither blocks nor resolves", async () => {
    const wire = new MockWire();
    const client = HcClient.fromWire(wire);
    const seen: unknown[] = [];
    await client.subscribe("event", (params) => seen.push(params), { ensure: false });

    const pending = client.call("terminal.read", { terminal: "t1" });
    wire.emit({
      jsonrpc: "2.0",
      method: "event",
      params: { seq: 41, terminal: "t1", type: "title", data: { title: "hello" } },
    });
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ seq: 41, type: "title" });

    wire.emit({ jsonrpc: "2.0", id: 1, result: { text: "screen", complete: true, how: "screen" } });
    await expect(pending).resolves.toMatchObject({ text: "screen" });
    expect(client.mismatchedResponses).toBe(0);
  });

  test("subscribe(ensure) sends events.subscribe once", async () => {
    const wire = new MockWire();
    const client = HcClient.fromWire(wire);

    const first = client.subscribe("event", () => {}, {});
    const second = client.subscribe("event", () => {}, {});
    wire.emit({ jsonrpc: "2.0", id: 1, result: { seq: 5, terminals: [] } });
    await first;
    await second;

    const subscribes = wire.sent.filter((message) => message.method === "events.subscribe");
    expect(subscribes).toHaveLength(1);
  });

  test("onNotification sees every notification, resolved or not", async () => {
    const wire = new MockWire();
    const client = HcClient.fromWire(wire);
    const seen: { method: string; params: unknown }[] = [];
    const off = client.onNotification((params, notification) => {
      seen.push({ method: (notification as { method: string }).method, params });
    });

    const pending = client.call("server.status", {}) as Promise<unknown>;
    wire.emit({ jsonrpc: "2.0", method: "event", params: { seq: 7, type: "state" } });
    wire.emit({ jsonrpc: "2.0", method: "notice", params: { text: "hi" } });
    expect(seen.map((entry) => entry.method)).toEqual(["event", "notice"]);
    expect(pending).toBeInstanceOf(Promise);

    wire.emit({ jsonrpc: "2.0", id: 1, result: { ok: true } });
    await expect(pending).resolves.toEqual({ ok: true });
    expect(seen).toHaveLength(2);

    off();
    wire.emit({ jsonrpc: "2.0", method: "event", params: { seq: 8, type: "state" } });
    expect(seen).toHaveLength(2);
  });

  test("a transport close rejects every pending call", async () => {
    const wire = new MockWire();
    const client = HcClient.fromWire(wire);

    const pending = client.call("terminal.wait", { terminal: "t1" });
    wire.close();
    await expect(pending).rejects.toThrow("transport closed");
  });

  test("asEventNotification narrows the real notification shape", () => {
    const event = {
      jsonrpc: "2.0",
      method: "event",
      params: { seq: 1, terminal: "t1", type: "title", data: { title: "x" } },
    };
    expect(asEventNotification(event)?.params.type).toBe("title");
    expect(asEventNotification({ method: "other", params: {} })).toBeNull();
  });
});
