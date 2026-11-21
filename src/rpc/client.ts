/**
 * JSON-RPC 2.0 client for hc (herdr-core).
 *
 * Wire format is one JSON message per line, with stable ids and per-call
 * timeouts. Errors keep hc's `data.kind` verbatim so callers can branch on
 * `not_found`, `name_taken`, `invalid_params`, and friends instead of parsing
 * prose. Notifications (`method` + no `id`) are dispatched separately and never
 * resolve a pending call.
 */
import {
  describeTransport,
  resolveSocket,
  type ResolveOptions,
  type ResolveResult,
  type TransportDescriptor,
} from "./socket.ts";
import { connectTransport, type Wire } from "./transport.ts";
import type {
  EventNotification,
  HelloResult,
  JsonRpcError,
  JsonRpcResponse,
  MethodName,
  MethodParams,
  MethodResults,
  SubscribeResult,
} from "./schema.ts";

export class HcRpcError extends Error {
  readonly code: number;
  /** hc's stable error identity from `error.data.kind`. */
  readonly kind: string;
  readonly hint?: string;
  readonly data?: unknown;
  readonly method: string;

  constructor(method: string, error: JsonRpcError) {
    super(error.message || `${method} failed`);
    this.name = "HcRpcError";
    this.method = method;
    this.code = error.code;
    this.data = error.data;
    const data = (error.data ?? {}) as { kind?: unknown; hint?: unknown };
    this.kind = typeof data.kind === "string" ? data.kind : "unknown";
    if (typeof data.hint === "string") this.hint = data.hint;
  }
}

export class HcTimeoutError extends Error {
  readonly method: string;
  readonly timeoutMs: number;

  constructor(method: string, timeoutMs: number) {
    super(`${method} timed out after ${timeoutMs}ms`);
    this.name = "HcTimeoutError";
    this.method = method;
    this.timeoutMs = timeoutMs;
  }
}

export class HcUnavailableError extends Error {
  readonly attempts: ResolveResult["attempts"];
  readonly degradedReason?: string;

  constructor(message: string, resolved?: ResolveResult) {
    super(message);
    this.name = "HcUnavailableError";
    this.attempts = resolved?.attempts ?? [];
    this.degradedReason = resolved?.degradedReason;
  }
}

export class HcProtocolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HcProtocolError";
  }
}

type Pending = {
  method: string;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

export type NotificationHandler = (params: unknown, notification: unknown) => void;
export type Unsubscribe = () => void;

export interface CallOptions {
  timeoutMs?: number;
}

export interface SubscribeOptions {
  /** Also send `events.subscribe` on the core (default true). */
  ensure?: boolean;
  eventsParams?: MethodParams["events.subscribe"];
}

const DEFAULT_CALL_TIMEOUT_MS = 30_000;

export class HcClient {
  readonly wire: Wire;
  #nextId = 1;
  #pending = new Map<number, Pending>();
  #handlers = new Map<string, Set<NotificationHandler>>();
  #wildcard = new Set<NotificationHandler>();
  #eventsSubscribed: Promise<SubscribeResult> | null = null;
  #closed = false;

  /** Responses whose id matched no pending call (stale or hostile). */
  mismatchedResponses = 0;
  /** Lines that were not JSON-RPC responses or notifications. */
  protocolViolations = 0;

  constructor(wire: Wire) {
    this.wire = wire;
    wire.onLine((line) => this.#handleLine(line));
    wire.onError(() => {
      // Error handlers per call get the timeout; a transport error is fatal.
      this.#failAll(new HcUnavailableError(`transport failed: ${describeTransport(wire.descriptor)}`));
    });
    wire.onClose((error) => {
      if (error) this.#failAll(new HcUnavailableError(`transport closed: ${error.message}`));
      else this.#failAll(new HcUnavailableError("transport closed"));
    });
  }

  static fromWire(wire: Wire): HcClient {
    return new HcClient(wire);
  }

  /**
   * Discover the socket, open a transport, and complete the `hello` handshake.
   * Throws `HcUnavailableError` when nothing answers as an hc core.
   */
  static async connect(
    options: ResolveOptions & { handshake?: boolean; connectTimeoutMs?: number; resolved?: ResolveResult } = {},
  ): Promise<HcClient> {
    const resolved = options.resolved ?? (await resolveSocket(options));
    if (!resolved.descriptor) {
      throw new HcUnavailableError(
        `no hc transport available: ${resolved.degradedReason ?? "unknown reason"}`,
        resolved,
      );
    }
    const wire = await connectTransport(resolved.descriptor, {
      timeoutMs: options.connectTimeoutMs ?? 4000,
    });
    const client = new HcClient(wire);
    if (options.handshake !== false) {
      try {
        await client.hello();
      } catch (error) {
        client.close();
        throw error;
      }
    }
    return client;
  }

  get descriptor(): TransportDescriptor {
    return this.wire.descriptor;
  }

  get closed(): boolean {
    return this.#closed;
  }

  /** Typed `call` for methods known to the bundled schema. */
  call<M extends MethodName>(
    method: M,
    params?: MethodParams[M],
    options?: CallOptions,
  ): Promise<MethodResults[M]>;
  /** Untyped escape hatch, for methods newer than the bundled schema. */
  call<T = unknown>(method: string, params?: unknown, options?: CallOptions): Promise<T>;
  call<T = unknown>(method: string, params?: unknown, options: CallOptions = {}): Promise<T> {
    if (this.#closed) {
      return Promise.reject(new HcUnavailableError("client is closed"));
    }
    const timeoutMs = options.timeoutMs ?? DEFAULT_CALL_TIMEOUT_MS;
    const id = this.#nextId++;
    const message = { jsonrpc: "2.0" as const, id, method, params: params ?? {} };

    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#pending.delete(id);
        reject(new HcTimeoutError(method, timeoutMs));
      }, timeoutMs);
      this.#pending.set(id, {
        method,
        resolve: resolve as (value: unknown) => void,
        reject,
        timer,
      });
      try {
        this.wire.write(JSON.stringify(message));
      } catch (error) {
        clearTimeout(timer);
        this.#pending.delete(id);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  /** Handshake: protocol generation, core identity, methods, features. */
  hello(params: MethodParams["hello"] = {}): Promise<HelloResult> {
    return this.call("hello", params);
  }

  /**
   * Register a notification handler. With `ensure` (the default) the first
   * subscription also sends `events.subscribe` once.
   */
  async subscribe(
    method: string,
    handler: NotificationHandler,
    options: SubscribeOptions = {},
  ): Promise<Unsubscribe> {
    let set = this.#handlers.get(method);
    if (!set) {
      set = new Set();
      this.#handlers.set(method, set);
    }
    set.add(handler);

    if (options.ensure !== false) {
      this.#eventsSubscribed ??= this.call("events.subscribe", options.eventsParams ?? {});
      try {
        await this.#eventsSubscribed;
      } catch (error) {
        this.#eventsSubscribed = null;
        set.delete(handler);
        throw error;
      }
    }

    return () => {
      const current = this.#handlers.get(method);
      current?.delete(handler);
      if (current && current.size === 0) this.#handlers.delete(method);
    };
  }

  /** Register a handler for every notification, whatever its method. */
  subscribeAll(handler: NotificationHandler): Unsubscribe {
    this.#wildcard.add(handler);
    return () => {
      this.#wildcard.delete(handler);
    };
  }

  /**
   * Register a handler for every server notification (no `id`), whatever its
   * method. Notifications never resolve a pending call.
   */
  onNotification(handler: NotificationHandler): Unsubscribe {
    return this.subscribeAll(handler);
  }

  close(): void {
    if (this.#closed) return;
    this.#closed = true;
    this.#failAll(new HcUnavailableError("client closed"));
    this.#handlers.clear();
    this.#wildcard.clear();
    this.wire.close();
  }

  #failAll(error: Error): void {
    for (const [id, pending] of this.#pending) {
      clearTimeout(pending.timer);
      this.#pending.delete(id);
      pending.reject(error);
    }
  }

  #handleLine(line: string): void {
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      this.protocolViolations += 1;
      return;
    }
    if (!message || typeof message !== "object") {
      this.protocolViolations += 1;
      return;
    }

    const candidate = message as JsonRpcResponse & { method?: unknown };
    if (candidate.id !== undefined && candidate.id !== null && ("result" in candidate || "error" in candidate)) {
      const id = typeof candidate.id === "number" ? candidate.id : Number(candidate.id);
      const pending = this.#pending.get(id);
      if (!pending) {
        // A response nobody is waiting for: never let it resolve another call.
        this.mismatchedResponses += 1;
        return;
      }
      clearTimeout(pending.timer);
      this.#pending.delete(id);
      if (candidate.error) {
        pending.reject(new HcRpcError(pending.method, candidate.error));
      } else {
        pending.resolve(candidate.result);
      }
      return;
    }

    if (typeof candidate.method === "string") {
      const params = (candidate as { params?: unknown }).params;
      const handlers = this.#handlers.get(candidate.method);
      if (handlers) {
        for (const handler of handlers) {
          try {
            handler(params, message);
          } catch {
            // A throwing handler must not take down the stream.
          }
        }
      }
      for (const handler of this.#wildcard) {
        try {
          handler(params, message);
        } catch {
          // ditto
        }
      }
      return;
    }

    this.protocolViolations += 1;
  }
}

/** Narrow a raw notification to the `events.subscribe` event shape. */
export function asEventNotification(value: unknown): EventNotification | null {
  const candidate = value as Partial<EventNotification> | null;
  if (!candidate || candidate.method !== "event" || typeof candidate.params !== "object") return null;
  return candidate as EventNotification;
}

export type { ResolveOptions, ResolveResult, TransportDescriptor, Wire };
