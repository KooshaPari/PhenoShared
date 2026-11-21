/** Public surface of the hc plumbing for other harness packages. */
export * from "./schema.ts";

export {
  HcClient,
  HcProtocolError,
  HcRpcError,
  HcTimeoutError,
  HcUnavailableError,
  asEventNotification,
} from "./client.ts";
export type {
  CallOptions,
  NotificationHandler,
  SubscribeOptions,
  Unsubscribe,
} from "./client.ts";

export {
  classifyTarget,
  defaultSearchDirs,
  describeTransport,
  deterministicPipes,
  findHcBinary,
  hcVersion,
  isHcStatusResponse,
  resolveTransport,
  resolveSocket,
  statusProbe,
} from "./socket.ts";
export type {
  Attempt,
  Probe,
  ProbeOutcome,
  ResolveOptions,
  ResolveResult,
  TransportDescriptor,
  TransportKind,
} from "./socket.ts";

export { connectTransport } from "./transport.ts";
export type { ConnectOptions, Wire } from "./transport.ts";

export {
  STALE_HERDR_KEYS,
  SESSION_ENV_KEYS,
  hasSessionState,
  herdrStaleKeys,
  isSelfAddressable,
  resolveSelf,
  sessionStatePath,
} from "./self.ts";
export type { HarnessName, SelfInfo } from "./self.ts";
