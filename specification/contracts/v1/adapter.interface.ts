/** Basket V1 contract only: no network, secrets or production implementation. */
export type Capability = 'price' | 'stock' | 'promotions' | 'capture';
export type Quality = 'high' | 'medium' | 'low';
export interface CaptureContext {
  readonly retailerId: string;
  readonly selectedVariant: Readonly<Record<string, string>>;
  readonly publicAudience: boolean;
  readonly market: string;
  readonly policyVersion: string;
}
export interface PermittedDocument {
  readonly url: string;
  readonly body: string;
  readonly contentType: string;
  readonly capturedAt: string;
  readonly evidenceRef: string;
}
export interface ObservationDraft {
  readonly retailerId: string;
  readonly retailerProductKey: string;
  readonly retailerVariantKey: string | null;
  readonly selection: Readonly<Record<string, string>>;
  readonly priceMinor: number | null;
  readonly currency: string | null;
  readonly stock: 'in_stock' | 'out_of_stock' | 'preorder' | 'backorder' | 'unknown';
  readonly assertions: readonly {field: string; sourceLocation: string; rawValue: string}[];
}
export type ValidationResult =
  | { readonly accepted: true; readonly quality: Quality; readonly reasons: readonly string[] }
  | { readonly accepted: false; readonly reasons: readonly string[]; readonly needs: 'recheck' | 'variant' | 'review' };
export interface RetailerAdapter {
  readonly id: string;
  readonly revision: string;
  canHandle(url: URL): boolean;
  canonicalize(url: URL, capture: CaptureContext): {url: URL; preservedSelection: Readonly<Record<string,string>>};
  extract(document: PermittedDocument, context: CaptureContext): ObservationDraft;
  validate(draft: ObservationDraft, context: CaptureContext): ValidationResult;
  healthCheck(): {capabilities: readonly Capability[]; fixtureRevision: string; exclusions: readonly string[]};
}
// Network access, redirect execution, rights, KMS, retries, budgets, publication,
// confidence policy and rollout remain the acquisition service's responsibilities.
