import webSocketService, { MessageType } from './websocket';

// Define types for Jarvis API
export interface JarvisAgent {
  id: string;
  modelConfig: {
    provider: "openai" | "anthropic" | "google" | "openrouter" | "vertexai";
    model: string;
    temperature?: number;
    maxTokens?: number;
  };
  systemPrompt: string;
  createdAt: string;
  lastUsedAt: string;
  status?: string;
}

export interface JarvisMessage {
  id: string;
  content: string;
  role: "user" | "assistant" | "system" | "tool";
  timestamp: Date;
  type: "text" | "code" | "image" | "chart" | "file" | "system";
  metadata?: {
    language?: string;
    title?: string;
    chartData?: any;
    fileType?: string;
    fileName?: string;
    toolCall?: {
      id: string;
      name: string;
      arguments: any;
    };
    toolResult?: {
      toolCallId: string;
      result: any;
    };
  };
}

export interface JarvisToolCall {
  id: string;
  name: string;
  arguments: any;
}

export interface JarvisToolResult {
  toolCallId: string;
  result: any;
}

export interface JarvisStreamToken {
  token: string;
}

// Jarvis API class
class JarvisAPI {
  private currentAgentId: string | null = null;
  private availableModels: string[] = [
    "gpt-4o",
    "claude-3-opus-20240229",
    "claude-3-sonnet-20240229",
    "claude-3-haiku-20240307",
    "llama-3-70b-instruct"
  ];
  private modelProviders: Record<string, string> = {
    "gpt-4o": "openai",
    "claude-3-opus-20240229": "anthropic",
    "claude-3-sonnet-20240229": "anthropic",
    "claude-3-haiku-20240307": "anthropic",
    "llama-3-70b-instruct": "openrouter"
  };

  constructor() {
    // Initialize event listeners for Jarvis events
    this.setupEventListeners();
  }

  // Set up event listeners for Jarvis events
  private setupEventListeners(): void {
    webSocketService.on('jarvis_message', this.handleJarvisMessage.bind(this));
    webSocketService.on('jarvis_tool_call', this.handleJarvisToolCall.bind(this));
    webSocketService.on('jarvis_tool_result', this.handleJarvisToolResult.bind(this));
    webSocketService.on('jarvis_stream_start', this.handleJarvisStreamStart.bind(this));
    webSocketService.on('jarvis_stream_token', this.handleJarvisStreamToken.bind(this));
    webSocketService.on('jarvis_stream_end', this.handleJarvisStreamEnd.bind(this));
    webSocketService.on('jarvis_error', this.handleJarvisError.bind(this));
  }

  // Get or create a Jarvis agent
  async getOrCreateAgent(options?: {
    model?: string;
    temperature?: number;
    systemPrompt?: string;
  }): Promise<string> {
    // If we already have an agent ID, return it
    if (this.currentAgentId) {
      return this.currentAgentId;
    }

    // Default options
    const defaultOptions = {
      model: "gpt-4o",
      temperature: 0.7,
      systemPrompt: "You are Jarvis, an AI assistant that helps users with their tasks. You are helpful, creative, and able to understand and respond to a wide range of requests."
    };

    // Merge default options with provided options
    const mergedOptions = { ...defaultOptions, ...options };
    
    // Get provider from model
    const provider = this.modelProviders[mergedOptions.model] || "openai";

    // Create a new agent
    try {
      // Send request to create agent
      const createAgentPayload = {
        provider,
        model: mergedOptions.model,
        temperature: mergedOptions.temperature,
        systemPrompt: mergedOptions.systemPrompt
      };

      // Use a custom event to create the agent and wait for response
      return new Promise((resolve, reject) => {
        const requestId = Date.now().toString();
        
        // Set up one-time listener for the response
        const responseHandler = (event: any) => {
          if (event.requestId === requestId) {
            webSocketService.removeListener('agent_created', responseHandler);
            
            if (event.error) {
              reject(new Error(event.error));
            } else {
              this.currentAgentId = event.agentId;
              resolve(event.agentId);
            }
          }
        };
        
        webSocketService.on('agent_created', responseHandler);
        
        // Send the create agent request
        webSocketService.sendMessage(MessageType.TASK_REQUEST, {
          type: 'create_agent',
          requestId,
          payload: createAgentPayload
        });
        
        // Set a timeout in case we don't get a response
        setTimeout(() => {
          webSocketService.removeListener('agent_created', responseHandler);
          reject(new Error('Timeout waiting for agent creation'));
        }, 10000);
      });
    } catch (error) {
      console.error('Error creating Jarvis agent:', error);
      throw error;
    }
  }

  // Send a message to Jarvis
  async sendMessage(message: string, options: { stream?: boolean } = {}): Promise<void> {
    try {
      // Get or create an agent
      const agentId = await this.getOrCreateAgent();
      
      // Send the message
      webSocketService.sendMessage(MessageType.TASK_REQUEST, {
        type: 'send_message',
        agentId,
        message,
        options
      });
    } catch (error) {
      console.error('Error sending message to Jarvis:', error);
      throw error;
    }
  }

  // Get available models
  getAvailableModels(): string[] {
    return this.availableModels;
  }

  // Set the current model
  async setModel(model: string): Promise<void> {
    // Check if model is valid
    if (!this.availableModels.includes(model)) {
      throw new Error(`Invalid model: ${model}`);
    }

    // If we have an existing agent, we need to create a new one with the new model
    if (this.currentAgentId) {
      this.currentAgentId = null;
      await this.getOrCreateAgent({ model });
    }
  }

  // Handle Jarvis message event
  private handleJarvisMessage(event: any): void {
    // Forward the event to any listeners
    webSocketService.emit('jarvis_message_received', {
      type: 'text',
      content: event.data.content,
      role: 'assistant',
      id: Date.now().toString(),
      timestamp: new Date()
    });
  }

  // Handle Jarvis tool call event
  private handleJarvisToolCall(event: any): void {
    webSocketService.emit('jarvis_tool_call_received', {
      id: event.data.tool_call_id,
      name: event.data.tool,
      arguments: event.data.args
    });
  }

  // Handle Jarvis tool result event
  private handleJarvisToolResult(event: any): void {
    webSocketService.emit('jarvis_tool_result_received', {
      toolCallId: event.data.tool_call_id,
      result: event.data.result
    });
  }

  // Handle Jarvis stream start event
  private handleJarvisStreamStart(event: any): void {
    webSocketService.emit('jarvis_stream_start_received', event.data);
  }

  // Handle Jarvis stream token event
  private handleJarvisStreamToken(event: any): void {
    webSocketService.emit('jarvis_stream_token_received', {
      token: event.data.token
    });
  }

  // Handle Jarvis stream end event
  private handleJarvisStreamEnd(event: any): void {
    webSocketService.emit('jarvis_stream_end_received', event.data);
  }

  // Handle Jarvis error event
  private handleJarvisError(event: any): void {
    webSocketService.emit('jarvis_error_received', {
      error: event.data.error
    });
  }
}

// Create singleton instance
const jarvisAPI = new JarvisAPI();

export default jarvisAPI;
