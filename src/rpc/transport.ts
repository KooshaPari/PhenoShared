/**
 * Byte transports for the hc JSON-RPC protocol.
 *
 * hc speaks JSON-RPC 2.0, one message per line, on either:
 *   - a Windows named pipe   (\\.\pipe\herdr-core-<user>-<session>.sock)
 *   - a unix socket file     (/home/u/.local/share/herdr-core/.../core.sock)
 *   - stdin/stdout of         `hc connect` (the documented API-over-stdio mode)
 *
 * Framed mode (`hello {framed:true}`) is deliberately not implemented: every
 * path here stays on newline-delimited JSON, which is what hc returns when
 * `framed` is false (the default) and what `hc connect` always speaks.
 */
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { connect, type Socket } from "node:net";
import type { TransportDescriptor } from "./socket.ts";

/** A single line-oriented connection to hc. */
export interface Wire {
  readonly descriptor: TransportDescriptor;
  write(line: string): void;
  close(): void;
  onLine(handler: (line: string) => void): void;
  onError(handler: (error: Error) => void): void;
  onClose(handler: (error?: Error) => void): void;
}

const MAX_LINE_BYTES = 32 * 1024 * 1024;
const STDERR_TAIL_BYTES = 4096;

function lineSplitter(onLine: (line: string) => void, onOverflow: (n: number) => void) {
  let buffer = "";
  return (chunk: string) => {
    buffer += chunk;
    let index = buffer.indexOf("\n");
    while (index !== -1) {
      const line = buffer.slice(0, index).replace(/\r$/, "");
      buffer = buffer.slice(index + 1);
      if (line.trim() !== "") onLine(line);
      index = buffer.indexOf("\n");
    }
    if (buffer.length > MAX_LINE_BYTES) {
      onOverflow(buffer.length);
      buffer = "";
    }
  };
}

export class SocketWire implements Wire {
  readonly descriptor: TransportDescriptor;
  #socket: Socket;
  #line: (line: string) => void;
  #lineHandlers: ((line: string) => void)[] = [];
  #errorHandlers: ((error: Error) => void)[] = [];
  #closeHandlers: ((error?: Error) => void)[] = [];
  #closed = false;

  constructor(descriptor: TransportDescriptor, socket: Socket) {
    this.descriptor = descriptor;
    this.#socket = socket;
    socket.setEncoding("utf8");
    this.#line = lineSplitter(
      (line) => this.#lineHandlers.forEach((handler) => handler(line)),
      (bytes) => this.#fail(new Error(`single line exceeded ${bytes} bytes`)),
    );
    socket.on("data", (chunk: string) => this.#line(chunk));
    socket.on("error", (error: Error) => this.#fail(error));
    socket.on("close", () => this.#finish());
  }

  onLine(handler: (line: string) => void): void {
    this.#lineHandlers.push(handler);
  }

  onError(handler: (error: Error) => void): void {
    this.#errorHandlers.push(handler);
  }

  onClose(handler: (error?: Error) => void): void {
    this.#closeHandlers.push(handler);
  }

  write(line: string): void {
    if (this.#closed) throw new Error("transport is closed");
    this.#socket.write(`${line}\n`);
  }

  close(): void {
    if (this.#closed) return;
    this.#socket.destroy();
    this.#finish();
  }

  #fail(error: Error): void {
    this.#errorHandlers.forEach((handler) => handler(error));
    this.#finish(error);
  }

  #finish(error?: Error): void {
    if (this.#closed) return;
    this.#closed = true;
    this.#closeHandlers.forEach((handler) => handler(error));
  }
}

export class StdioWire implements Wire {
  readonly descriptor: TransportDescriptor;
  #child: ChildProcessWithoutNullStreams;
  #line: (line: string) => void;
  #errorHandlers: ((error: Error) => void)[] = [];
  #closeHandlers: ((error?: Error) => void)[] = [];
  #lineHandlers: ((line: string) => void)[] = [];
  #stderrTail = "";
  #closed = false;

  constructor(descriptor: TransportDescriptor, child: ChildProcessWithoutNullStreams) {
    this.descriptor = descriptor;
    this.#child = child;
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    this.#line = lineSplitter(
      (line) => this.#lineHandlers.forEach((handler) => handler(line)),
      (bytes) => this.#fail(new Error(`single line exceeded ${bytes} bytes`)),
    );
    child.stdout.on("data", (chunk: string) => this.#line(chunk));
    child.stderr.on("data", (chunk: string) => {
      this.#stderrTail = (this.#stderrTail + chunk).slice(-STDERR_TAIL_BYTES);
    });
    child.on("error", (error) => this.#fail(error));
    child.on("exit", (code, signal) => {
      this.#finish(
        code === 0 || code === null
          ? undefined
          : new Error(
              `hc connect exited with code ${code}${signal ? ` (${signal})` : ""}: ${this.#stderrTail.trim()}`,
            ),
      );
    });
  }

  onLine(handler: (line: string) => void): void {
    this.#lineHandlers.push(handler);
  }

  onError(handler: (error: Error) => void): void {
    this.#errorHandlers.push(handler);
  }

  onClose(handler: (error?: Error) => void): void {
    this.#closeHandlers.push(handler);
  }

  /** Last bytes the child wrote to stderr, for diagnostics. */
  stderrTail(): string {
    return this.#stderrTail;
  }

  write(line: string): void {
    if (this.#closed) throw new Error("transport is closed");
    this.#child.stdin.write(`${line}\n`);
  }

  close(): void {
    if (this.#closed) return;
    try {
      this.#child.stdin.end();
    } catch {
      // stdin may already be gone
    }
    this.#child.kill();
    this.#finish();
  }

  #fail(error: Error): void {
    this.#errorHandlers.forEach((handler) => handler(error));
    this.#finish(error);
  }

  #finish(error?: Error): void {
    if (this.#closed) return;
    this.#closed = true;
    this.#closeHandlers.forEach((handler) => handler(error));
  }
}

export interface ConnectOptions {
  /** Milliseconds to wait for the transport to come up. Default 4000. */
  timeoutMs?: number;
}

/** Open a wire for a resolved descriptor. */
export function connectTransport(
  descriptor: TransportDescriptor,
  options: ConnectOptions = {},
): Promise<Wire> {
  const timeoutMs = options.timeoutMs ?? 4000;

  if (descriptor.kind === "stdio") {
    const args = descriptor.args ?? ["connect"];
    const child = spawn(descriptor.target, args, {
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error(`hc connect did not start within ${timeoutMs}ms`));
      }, timeoutMs);
      child.once("spawn", () => {
        clearTimeout(timer);
        resolve(new StdioWire(descriptor, child));
      });
      child.once("error", (error) => {
        clearTimeout(timer);
        reject(new Error(`cannot spawn ${descriptor.target}: ${error.message}`));
      });
    });
  }

  return new Promise((resolve, reject) => {
    const socket = connect(descriptor.target);
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`connect to ${descriptor.target} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    socket.once("connect", () => {
      clearTimeout(timer);
      resolve(new SocketWire(descriptor, socket));
    });
    socket.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}
