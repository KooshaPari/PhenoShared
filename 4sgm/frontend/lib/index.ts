// Barrel export for QuadSGM/4sgm/frontend/lib
export {
  initLangfuse,
  createTrace,
  trackChatMessage,
  trackApiCall,
  trackError,
  trackPageView,
  setupErrorTracking,
  setDebugMode,
  getLangfuseConfig,
} from './langfuse';
export type { LangfuseConfig } from './langfuse';
export {
  anthropic,
  openai,
  modelConfig,
  getOptimalModel,
  chatConfig,
  supportedModels,
  toolHandlers,
  SearchResultsSchema,
  ShippingInfoSchema,
  ReturnPolicySchema,
  EscalationSchema,
} from './ai-client';
export type {
  SearchKnowledgeBaseResult,
  ShippingInfoResult,
  ReturnPolicyResult,
  EscalationResult,
  BulkPricingResult,
  InventoryResult,
} from './ai-client';
export { useAdvancedChat } from './use-advanced-chat';
export type {
  Message,
  ToolCall,
  ToolResult,
  ToolCallResult,
  SSEMetadataEvent,
  SSETokenEvent,
  SSECitationsEvent,
  SSEToolCallEvent,
  SSECompleteEvent,
  SSEErrorEvent,
  SSEEvent,
  UseAdvancedChatOptions,
  UseAdvancedChatReturn,
} from './use-advanced-chat';
export { createSession, fetchSessionSnapshot, postSessionAction } from './session-api';
