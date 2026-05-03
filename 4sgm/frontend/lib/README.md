# QuadSGM Frontend Library

AI client, session management, and observability utilities for the 4SGM (Four Sided Goods Management) frontend.

## Structure

```
lib/
├── index.ts              # Barrel exports
├── ai-client.ts         # Vercel AI SDK v6 client configuration
├── session-api.ts       # Session management API
├── use-advanced-chat.ts # Advanced chat React hook
└── langfuse.ts          # Langfuse observability integration
```

## Key Exports

### AI Client (`ai-client.ts`)

Multi-provider LLM support using Vercel AI SDK v6:

```typescript
import { anthropic, openai, getOptimalModel, chatConfig } from '@/lib';

// Get optimal model based on task complexity
const model = getOptimalModel({
  useAdvancedFeatures: true,
  queryComplexity: 'complex',
});

// Configure chat with tools
chatConfig.tools; // Tool definitions for Claude
```

**Supported Models:**
- Claude 3.5 Sonnet (primary)
- Claude 3 Opus
- GPT-4 Omni
- GPT-4 Turbo

**Tool Handlers:**
- `searchKnowledgeBase()` - Search knowledge base
- `getShippingInfo()` - Get shipping rates
- `getReturnPolicy()` - Get return policy
- `getBulkPricing()` - Get wholesale pricing
- `checkInventory()` - Check inventory
- `escalateToHuman()` - Escalate to support

### Advanced Chat Hook (`use-advanced-chat.ts`)

Full-featured chat interface with streaming and tool calling:

```typescript
import { useAdvancedChat, type Message } from '@/lib';

const {
  messages,     // Message[]
  input,        // Current input
  isLoading,    // boolean
  error,        // string | null
  toolCalls,    // ToolCall[]
  sendMessage,  // (msg, attachments?) => Promise<void>
  cancel,       // () => void
  clear,        // () => void
  retry,        // () => void
} = useAdvancedChat({
  apiEndpoint: '/api/chat',
  enableMultiModal: true,
  enableReranking: true,
  onStatusChange: (status) => console.log(status),
});
```

**Features:**
- Streaming responses
- Multi-step tool calling
- Structured outputs (Zod schemas)
- Multi-modal support (file attachments)
- Citation tracking
- Error recovery with retry

### Session API (`session-api.ts`)

Session snapshot management:

```typescript
import { createSession, fetchSessionSnapshot, postSessionAction } from '@/lib';

// Create new session
const session = await createSession({ userTier: 'wholesale' });

// Fetch session insights
const snapshot = await fetchSessionSnapshot(sessionId);

// Post action
const updated = await postSessionAction(sessionId, {
  type: 'add_item',
  payload: { sku: 'ABC123', quantity: 10 },
});
```

### Langfuse Observability (`langfuse.ts`)

Browser-side tracing for observability:

```typescript
import {
  initLangfuse,
  createTrace,
  trackChatMessage,
  trackError,
  setupErrorTracking,
} from '@/lib';

// Initialize (optional)
const config = initLangfuse(); // Returns null if disabled

// Create custom trace
const { traceId, endTrace } = createTrace('feature_name', {
  userId: 'user_123',
  sessionId: 'session_456',
});
// ... do work ...
endTrace();

// Track chat messages
trackChatMessage(sessionId, userId, message, 'user');

// Setup global error tracking
setupErrorTracking();
```

**Tracing Functions:**
- `initLangfuse()` - Initialize SDK
- `createTrace()` - Create custom trace
- `trackChatMessage()` - Track message flow
- `trackApiCall()` - Track API calls
- `trackError()` - Track errors
- `trackPageView()` - Track navigation
- `setupErrorTracking()` - Global error handler

## Phase Features

| Phase | Feature | Status |
|-------|---------|--------|
| 2 | Streaming responses | ✅ |
| 3 | Basic tool calling | ✅ |
| 4 | Citation tracking | ✅ |
| 5 | Multi-step tools | ✅ |
| 5 | Multi-modal support | ✅ |
| 5 | Reranking | ✅ |
| 5 | Caching | ✅ |
| 6 | Structured outputs | ✅ |
| 7 | Wholesale pricing | ✅ |
| 7 | Inventory checks | ✅ |

## Environment Variables

```env
NEXT_PUBLIC_ANTHROPIC_API_KEY=sk-ant-...
NEXT_PUBLIC_ANTHROPIC_BASE_URL=https://api.anthropic.com
NEXT_PUBLIC_OPENROUTER_API_KEY=sk-or-...
NEXT_PUBLIC_OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
NEXT_PUBLIC_LANGFUSE_PUBLIC_KEY=pk-lf-...
NEXT_PUBLIC_LANGFUSE_HOST=https://cloud.langfuse.com
NEXT_PUBLIC_LANGFUSE_ENABLED=false
```

## Usage Example

```typescript
import {
  useAdvancedChat,
  createTrace,
  initLangfuse,
} from '@/lib';

// Initialize observability
initLangfuse();
setupErrorTracking();

// Chat component
function ChatSupport() {
  const { messages, sendMessage, isLoading } = useAdvancedChat({
    apiEndpoint: '/api/chat',
    enableMultiModal: true,
  });

  return (
    <div>
      {messages.map((msg) => (
        <div key={msg.id} className={msg.role}>
          {msg.content}
        </div>
      ))}
      <button onClick={() => sendMessage('Help me!')}>
        Send
      </button>
    </div>
  );
}
```
