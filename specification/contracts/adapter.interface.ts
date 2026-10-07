/** SH-SPEC-001: proposed adapter boundary; not an installed merchant integration.
 * Adapters describe/extract. The supervisor owns network access, budgets and policy.
 */
export type Audience =
  | { kind: "public" }
  | { kind: "user"; principalId: string }
  | { kind: "workspace"; workspaceId: string };
export type AcquisitionMethod = "feed" | "api" | "http" | "browser" | "user_capture";
export interface SourceContext {
  sourceId: string;
  storefrontId: string;
  sellerId?: string;
  region: string;
  language: string;
  audience: Audience;
  policy: { id: string; version: number; allowedFields: readonly string[] };
  selectedVariant: Readonly<Record<string, string | number | boolean>>;
}
export interface Capability {
  operation: "discover" | "observe" | "promotion_read" | "cart_prepare";
  method: AcquisitionMethod;
  supportedCategories: readonly string[];
  authentication: "none" | "user_session" | "provider_credential";
  limits: { maximumSeconds: number; maximumBytes: number };
}
export interface RequestPlan {
  method: AcquisitionMethod;
  destinationUrl: string;
  credentialCapabilityRef?: string; // Never raw credentials or cookies.
  expectedContentTypes: readonly string[];
  context: SourceContext;
  continuation?: string;
}
export interface FetchReceipt {
  operationId: string;
  sourceEventKey: string;
  observedAt: string;
  receivedAt: string;
  status: "received" | "blocked" | "failed" | "partial";
  sanitizedArtifactRef?: string;
  contentHash?: string;
  finalUrl?: string;
  byteCount: number;
  failureCode?: string;
}
export interface ExtractedField<T = unknown> {
  value: T | null;
  certainty: "observed" | "inferred" | "unknown" | "conflicting";
  evidenceLocator?: string;
  originalValue?: string;
}
export interface Extraction {
  listingKey: string;
  fields: Readonly<Record<string, ExtractedField>>;
  discoveredUrls: readonly string[];
  conflicts: readonly { field: string; reason: string }[];
  context: SourceContext;
}
export interface MerchantAdapter {
  readonly name: string;
  readonly version: string;
  describeCapabilities(context: SourceContext): readonly Capability[];
  planDiscovery(context: SourceContext, continuation?: string): RequestPlan;
  planObservation(context: SourceContext, listingUrl: string): RequestPlan;
  extract(receipt: FetchReceipt, permittedContent: Uint8Array): Extraction;
  classifyFailure(receipt: FetchReceipt): {
    reason: string;
    retrySafe: boolean;
    backoffSeconds?: number;
    requiresHumanOrPolicyReview: boolean;
  };
}
// No eval(), arbitrary browser-agent loop, source-policy mutation, payment method,
// or private workspace database handle belongs in this interface.
