import { EventEmitter } from "events";
import webSocketService, {
	MessageType,
	AgentEvent,
	ConnectionStatus,
} from "./websocket";
import { toast } from "@/components/ui/use-toast";

// Jarvis message types
export type JarvisMessageType =
	| "text"
	| "code"
	| "image"
	| "chart"
	| "file"
	| "system"
	| "tool_call"
	| "tool_result";

// Queued message interface
interface QueuedMessage {
	messageId: string;
	message: string;
	conversationId: string;
	attempts: number;
	lastAttempt: number;
}

// Jarvis message interface
export interface JarvisMessage {
	id: string;
	content: string;
	role: "user" | "assistant" | "system";
	timestamp: Date;
	type: JarvisMessageType;
	metadata?: {
		language?: string;
		title?: string;
		chartData?: any;
		fileType?: string;
		fileName?: string;
		toolName?: string;
		toolArgs?: any;
		toolResult?: any;
	};
}

// Queued message interface for retry logic
export interface QueuedMessage {
	messageId: string;
	message: string;
	conversationId: string;
	attempts: number;
	lastAttempt: number;
}

// Model interface
export interface JarvisModel {
	id: string;
	name: string;
	provider: string;
	context_length?: number;
	is_available?: boolean;
}

// Jarvis service configuration
export interface JarvisServiceConfig {
	webSocketUrl: string;
	apiBaseUrl: string;
	reconnectAttempts: number;
	reconnectInterval: number;
	modelId?: string;
	modelPollingInterval?: number;
}

// Default configuration
const DEFAULT_CONFIG: JarvisServiceConfig = {
	webSocketUrl: "ws://localhost:8083",
	apiBaseUrl: "http://localhost:3001/api",
	reconnectAttempts: 5,
	reconnectInterval: 3000,
	modelPollingInterval: 60000, // Poll for models every minute
};

class JarvisService extends EventEmitter {
	private webSocket = webSocketService;
	private config: JarvisServiceConfig;
	private sessionId: string | null = null;
	private messageQueue: QueuedMessage[] = [];
	private isProcessing: boolean = false;
	private queueProcessor: NodeJS.Timeout | null = null;
	private modelPollingInterval: NodeJS.Timeout | null = null;
	private streamingMessageId: string | null = null;
	private streamedContent: string = "";
	private modelId: string = "claude-3-sonnet-20240229";
	private availableModels: JarvisModel[] = [];
	private readonly QUEUE_PROCESS_INTERVAL = 2000;
	private readonly MAX_RETRY_ATTEMPTS = 5;
	private readonly EVENT_HANDLERS: { [key: string]: Function } = {};

	constructor(config: Partial<JarvisServiceConfig> = {}) {
		super();

		// Load configuration from localStorage if available
		let savedConfig: Partial<JarvisServiceConfig> = {};

		if (typeof window !== "undefined") {
			const webSocketUrl = localStorage.getItem("jarvis_websocket_url");
			const apiBaseUrl = localStorage.getItem("jarvis_api_base_url");
			const modelId = localStorage.getItem("jarvis_model_id");

			if (webSocketUrl) {
				savedConfig.webSocketUrl = webSocketUrl;
			}

			if (apiBaseUrl) {
				savedConfig.apiBaseUrl = apiBaseUrl;
			}

			if (modelId) {
				savedConfig.modelId = modelId;
				this.modelId = modelId;
			}
		}

		// Apply configuration priority: default < saved < provided
		this.config = { ...DEFAULT_CONFIG, ...savedConfig, ...config };

		if (config.modelId) {
			this.modelId = config.modelId;
		}

		// WebSocket service is already initialized as a singleton

		// Store event handler references for cleanup
		this.EVENT_HANDLERS.status_change =
			this.handleConnectionStatusChange.bind(this);
		this.EVENT_HANDLERS.jarvis_message = this.handleJarvisMessage.bind(this);
		this.EVENT_HANDLERS.jarvis_tool_call = this.handleJarvisToolCall.bind(this);
		this.EVENT_HANDLERS.jarvis_tool_result =
			this.handleJarvisToolResult.bind(this);
		this.EVENT_HANDLERS.jarvis_thinking = this.handleJarvisThinking.bind(this);
		this.EVENT_HANDLERS.jarvis_error = this.handleJarvisError.bind(this);
		this.EVENT_HANDLERS.jarvis_stream_start =
			this.handleJarvisStreamStart.bind(this);
		this.EVENT_HANDLERS.jarvis_stream_token =
			this.handleJarvisStreamToken.bind(this);
		this.EVENT_HANDLERS.jarvis_stream_end =
			this.handleJarvisStreamEnd.bind(this);

		// Attach event listeners with stored references
		this.webSocket.on("status_change", this.EVENT_HANDLERS.status_change);
		this.webSocket.on(
			MessageType.JARVIS_MESSAGE,
			this.EVENT_HANDLERS.jarvis_message
		);
		this.webSocket.on(
			MessageType.JARVIS_TOOL_CALL,
			this.EVENT_HANDLERS.jarvis_tool_call
		);
		this.webSocket.on(
			MessageType.JARVIS_TOOL_RESULT,
			this.EVENT_HANDLERS.jarvis_tool_result
		);
		this.webSocket.on(
			MessageType.JARVIS_THINKING,
			this.EVENT_HANDLERS.jarvis_thinking
		);
		this.webSocket.on(
			MessageType.JARVIS_ERROR,
			this.EVENT_HANDLERS.jarvis_error
		);
		this.webSocket.on(
			MessageType.JARVIS_STREAM_START,
			this.EVENT_HANDLERS.jarvis_stream_start
		);
		this.webSocket.on(
			MessageType.JARVIS_STREAM_TOKEN,
			this.EVENT_HANDLERS.jarvis_stream_token
		);
		this.webSocket.on(
			MessageType.JARVIS_STREAM_END,
			this.EVENT_HANDLERS.jarvis_stream_end
		);

		this.startQueueProcessor();
		this.startModelPolling();
		this.fetchAvailableModels();
	}

	private cleanupEventListeners(): void {
		Object.entries(this.EVENT_HANDLERS).forEach(([event, handler]) => {
			this.webSocket.removeListener(event, handler);
		});
	}

	private cleanupMessageQueue(): void {
		const now = Date.now();
		this.messageQueue = this.messageQueue.filter((msg) => {
			const age = now - msg.lastAttempt;
			return age < 300000 && msg.attempts < this.MAX_RETRY_ATTEMPTS;
		});
	}

	public destroy(): void {
		// Clear intervals
		if (this.queueProcessor) {
			clearInterval(this.queueProcessor);
			this.queueProcessor = null;
		}
		if (this.modelPollingInterval) {
			clearInterval(this.modelPollingInterval);
			this.modelPollingInterval = null;
		}

		// Clean up event listeners
		this.cleanupEventListeners();

		// Clear message queue
		this.messageQueue = [];
		this.streamedContent = "";
		this.streamingMessageId = null;

		// Disconnect WebSocket
		this.webSocket.disconnect();
	}

	private handleJarvisStreamEnd(): void {
		// ... existing code ...

		// Clear streaming state
		this.streamedContent = "";
		this.streamingMessageId = null;
	}

	private startQueueProcessor(): void {
		if (this.queueProcessor) {
			clearInterval(this.queueProcessor);
		}

		this.queueProcessor = setInterval(() => {
			this.cleanupMessageQueue();
			this.processMessageQueue();
		}, this.QUEUE_PROCESS_INTERVAL);
	}

	// Process the message queue
	private async processMessageQueue(): Promise<void> {
		// Skip if already processing or queue is empty
		if (this.isProcessing || this.messageQueue.length === 0) {
			return;
		}

		// Set processing flag
		this.isProcessing = true;

		try {
			// Sort queue: prioritize new messages over retries with the same attempt count
			// For messages with the same attempt count, use FIFO ordering
			this.messageQueue.sort((a, b) => {
				if (a.attempts !== b.attempts) {
					return a.attempts - b.attempts;
				}
				return a.lastAttempt - b.lastAttempt;
			});

			// Process the next message
			const nextMessage = this.messageQueue[0];

			// Check if websocket connection is active
			if (!this.webSocket.isConnected()) {
				// If we've had too many attempts, drop this message
				if (nextMessage.attempts >= this.MAX_RETRY_ATTEMPTS) {
					console.warn(
						`Dropping message after ${nextMessage.attempts} failed attempts:`,
						nextMessage
					);
					this.messageQueue.shift();
					toast({
						title: "Message Failed",
						description: "Unable to send message after multiple attempts",
						variant: "destructive",
					});
				} else {
					// Otherwise increment attempts and try later
					nextMessage.attempts++;
					nextMessage.lastAttempt = Date.now();

					// Trigger reconnection after multiple failed attempts
					if (nextMessage.attempts > 2) {
						console.log(
							"Attempting to reconnect WebSocket before retrying message"
						);
						this.webSocket.connect(this.config.webSocketUrl);
					}
				}

				this.isProcessing = false;
				return;
			}

			// Try to send the message
			const success = await this.attemptSendMessage(
				nextMessage.message,
				nextMessage.conversationId
			);

			if (success) {
				// Remove from queue if successful
				this.messageQueue.shift();
			} else {
				// Update attempt count and timestamp if failed
				nextMessage.attempts++;
				nextMessage.lastAttempt = Date.now();

				// Drop message if max attempts reached
				if (nextMessage.attempts >= this.MAX_RETRY_ATTEMPTS) {
					console.warn(
						`Dropping message after ${nextMessage.attempts} failed attempts:`,
						nextMessage
					);
					this.messageQueue.shift();
					toast({
						title: "Message Failed",
						description: "Unable to send message after multiple attempts",
						variant: "destructive",
					});
				}
			}
		} catch (error) {
			console.error("Error processing message queue:", error);
		} finally {
			// Clear processing flag
			this.isProcessing = false;
		}
	}

	// Attempt to send a message with retry logic
	private async attemptSendMessage(
		message: string,
		conversationId: string
	): Promise<boolean> {
		try {
			return await this.retryApiCall(
				async () => {
					console.log(
						`Sending message to conversation ${conversationId}: ${message}`
					);
					return await this.webSocket.sendMessage(MessageType.TASK_REQUEST, {
						sessionId: conversationId,
						type: "jarvis_message",
						content: message,
						modelId: this.modelId,
						timestamp: new Date().toISOString(),
					});
				},
				2,
				1000
			);
		} catch (e) {
			console.error("Failed to send message after retries:", e);
			return false;
		}
	}

	// Set the model to use for Jarvis
	setModel(modelId: string): void {
		this.modelId = modelId;
		localStorage.setItem("jarvis_model_id", modelId);

		// Emit model change event
		this.emit("model_change", modelId);
	}

	// Get current model ID
	getModel(): string {
		return this.modelId;
	}

	// Get available models
	getAvailableModels(): JarvisModel[] {
		return this.availableModels;
	}

	// Start model polling
	private startModelPolling(): void {
		// Clear any existing polling
		if (this.modelPollingInterval) {
			clearInterval(this.modelPollingInterval);
		}

		// Start a new polling interval
		this.modelPollingInterval = setInterval(() => {
			this.fetchAvailableModels();
		}, this.config.modelPollingInterval || 60000);
	}

	// Fetch available models from the server
	private async fetchAvailableModels(): Promise<void> {
		try {
			// If not connected, don't try to fetch
			if (this.webSocket.getStatus() !== ConnectionStatus.CONNECTED) {
				return;
			}

			const response = await fetch(`${this.config.apiBaseUrl}/models`, {
				method: "GET",
				headers: {
					"Content-Type": "application/json",
				},
			});

			if (!response.ok) {
				// If we can't fetch from the API, use default models
				this.setDefaultModels();
				return;
			}

			const data = await response.json();
			if (Array.isArray(data.models)) {
				this.availableModels = data.models;
				this.emit("models_updated", this.availableModels);
			} else {
				// If response format is unexpected, use default models
				this.setDefaultModels();
			}
		} catch (error) {
			console.error("Failed to fetch available models:", error);
			// Use default models on error
			this.setDefaultModels();
		}
	}

	// Set default models when API is unavailable
	private setDefaultModels(): void {
		this.availableModels = [
			{
				id: "gpt-4o",
				name: "GPT-4o",
				provider: "openai",
				context_length: 128000,
				is_available: true,
			},
			{
				id: "claude-3-opus-20240229",
				name: "Claude 3 Opus",
				provider: "anthropic",
				context_length: 200000,
				is_available: true,
			},
			{
				id: "claude-3-sonnet-20240229",
				name: "Claude 3 Sonnet",
				provider: "anthropic",
				context_length: 180000,
				is_available: true,
			},
			{
				id: "claude-3-haiku-20240307",
				name: "Claude 3 Haiku",
				provider: "anthropic",
				context_length: 150000,
				is_available: true,
			},
			{
				id: "llama-3-70b-instruct",
				name: "Llama 3 70B",
				provider: "openrouter",
				context_length: 8192,
				is_available: true,
			},
			{
				id: "gemini-1.5-pro",
				name: "Gemini 1.5 Pro",
				provider: "google",
				context_length: 1000000,
				is_available: true,
			},
		];
		this.emit("models_updated", this.availableModels);
	}

	// Get model by ID
	getModelById(modelId: string): JarvisModel | undefined {
		return this.availableModels.find((model) => model.id === modelId);
	}

	// Connect to Jarvis
	connect(): void {
		this.webSocket.connect(this.config.webSocketUrl);
	}

	// Disconnect from Jarvis
	disconnect(): void {
		this.webSocket.disconnect();
		this.sessionId = null;

		// Clear queue processor
		if (this.queueProcessor) {
			clearInterval(this.queueProcessor);
			this.queueProcessor = null;
		}
	}

	// Get connection status
	getConnectionStatus(): ConnectionStatus {
		return this.webSocket.getStatus();
	}

	// Utility method to retry API calls
	private async retryApiCall<T>(
		apiCall: () => Promise<T>,
		maxRetries: number = 3,
		initialDelay: number = 1000
	): Promise<T> {
		let retries = 0;
		let delay = initialDelay;

		while (true) {
			try {
				return await apiCall();
			} catch (error) {
				if (retries >= maxRetries) {
					console.error(`Failed after ${retries} retries:`, error);
					throw error;
				}

				retries++;
				console.log(`Retry ${retries}/${maxRetries} after ${delay}ms...`);

				// Wait before retrying
				await new Promise((resolve) => setTimeout(resolve, delay));

				// Exponential backoff with jitter
				delay = Math.min(delay * 1.5 + Math.random() * 300, 10000);
			}
		}
	}

	// Start a new conversation with Jarvis
	async startConversation(): Promise<string> {
		return this.retryApiCall(async () => {
			try {
				const response = await fetch(
					`${this.config.apiBaseUrl}/jarvis/conversation`,
					{
						method: "POST",
						headers: {
							"Content-Type": "application/json",
						},
						body: JSON.stringify({
							userAgent: navigator.userAgent,
							timestamp: new Date().toISOString(),
							modelId: this.modelId,
						}),
					}
				);

				if (!response.ok) {
					throw new Error(
						`Failed to start conversation: ${response.statusText}`
					);
				}

				const data = await response.json();
				this.sessionId = data.sessionId;

				return this.sessionId;
			} catch (error) {
				console.error("Failed to start Jarvis conversation:", error);
				toast({
					title: "Connection Error",
					description: "Failed to start conversation with Jarvis",
					variant: "destructive",
				});
				throw error;
			}
		});
	}

	// Send a message to Jarvis
	public async sendMessage(
		message: string,
		conversationId?: string
	): Promise<boolean> {
		// If no conversation ID is provided, use the current session ID or create a new one
		if (!conversationId) {
			if (!this.sessionId) {
				try {
					await this.startConversation();
				} catch (error) {
					console.error("Failed to start conversation:", error);
					return false;
				}
			}
			conversationId = this.sessionId!;
		}
		// Add message to the queue
		const queuedMessage: QueuedMessage = {
			messageId: Date.now().toString(),
			message,
			conversationId,
			attempts: 0,
			lastAttempt: Date.now(),
		};

		this.messageQueue.push(queuedMessage);

		// Trigger immediate processing if not already processing
		if (!this.isProcessing) {
			this.processMessageQueue();
		}

		return true;
	}

	// Handle WebSocket connection status changes
	private handleConnectionStatusChange(status: ConnectionStatus): void {
		this.emit("connection_status", status);

		if (status === ConnectionStatus.CONNECTED) {
			toast({
				title: "Connected",
				description: "Connected to Jarvis",
			});

			// Process queue immediately on reconnection
			if (this.messageQueue.length > 0 && !this.isProcessing) {
				setTimeout(() => this.processMessageQueue(), 500);
			}
		} else if (
			status === ConnectionStatus.DISCONNECTED ||
			status === ConnectionStatus.ERROR
		) {
			toast({
				title: "Disconnected",
				description: "Lost connection to Jarvis",
				variant: "destructive",
			});
		}
	}

	// Handle Jarvis message
	private handleJarvisMessage(event: AgentEvent): void {
		const { data } = event;

		const message: JarvisMessage = {
			id: Date.now().toString(),
			content: data.content as string,
			role: "assistant",
			timestamp: new Date(),
			type: "text",
		};

		this.emit("assistant_message", message);
	}

	// Handle Jarvis tool call
	private handleJarvisToolCall(event: AgentEvent): void {
		const { data } = event;

		const message: JarvisMessage = {
			id: Date.now().toString(),
			content: `Running tool: ${data.toolName}`,
			role: "assistant",
			timestamp: new Date(),
			type: "tool_call",
			metadata: {
				toolName: data.toolName as string,
				toolArgs: data.toolArgs,
			},
		};

		this.emit("tool_call", message);
	}

	// Handle Jarvis tool result
	private handleJarvisToolResult(event: AgentEvent): void {
		const { data } = event;

		const message: JarvisMessage = {
			id: Date.now().toString(),
			content: `Tool result: ${data.toolName}`,
			role: "system",
			timestamp: new Date(),
			type: "tool_result",
			metadata: {
				toolName: data.toolName as string,
				toolResult: data.toolResult,
			},
		};

		this.emit("tool_result", message);
	}

	// Handle Jarvis thinking
	private handleJarvisThinking(event: AgentEvent): void {
		const { data } = event;

		const message: JarvisMessage = {
			id: Date.now().toString(),
			content: (data.content as string) || "Thinking...",
			role: "assistant",
			timestamp: new Date(),
			type: "system",
		};

		this.emit("thinking", message);
	}

	// Handle Jarvis error
	private handleJarvisError(event: AgentEvent): void {
		const { data } = event;

		const message: JarvisMessage = {
			id: Date.now().toString(),
			content: (data.error as string) || "An error occurred",
			role: "system",
			timestamp: new Date(),
			type: "system",
		};

		this.emit("error", message);

		toast({
			title: "Jarvis Error",
			description: (data.error as string) || "An unexpected error occurred",
			variant: "destructive",
		});
	}

	// Handle Jarvis stream start
	private handleJarvisStreamStart(event: AgentEvent): void {
		const { data } = event;

		this.streamingMessageId = Date.now().toString();
		this.streamedContent = "";

		const message: JarvisMessage = {
			id: this.streamingMessageId,
			content: "",
			role: "assistant",
			timestamp: new Date(),
			type: (data.contentType as JarvisMessageType) || "text",
			metadata: data.metadata || {},
		};

		this.emit("stream_start", message);
	}

	// Handle Jarvis stream token
	private handleJarvisStreamToken(event: AgentEvent): void {
		if (!this.streamingMessageId) {
			return;
		}

		const { data } = event;
		this.streamedContent += data.token as string;

		this.emit("stream_token", {
			id: this.streamingMessageId,
			token: data.token,
			content: this.streamedContent,
		});
	}

	// Upload a file to Jarvis
	async uploadFile(file: File): Promise<string> {
		return this.retryApiCall(async () => {
			try {
				const formData = new FormData();
				formData.append("file", file);
				formData.append("sessionId", this.sessionId || "");

				const response = await fetch(
					`${this.config.apiBaseUrl}/jarvis/upload`,
					{
						method: "POST",
						body: formData,
					}
				);

				if (!response.ok) {
					throw new Error(`File upload failed: ${response.statusText}`);
				}

				const data = await response.json();
				return data.fileId;
			} catch (error) {
				console.error("File upload failed:", error);
				toast({
					title: "Upload Failed",
					description: "Failed to upload file to Jarvis",
					variant: "destructive",
				});
				throw error;
			}
		});
	}

	// Clear the current conversation
	async clearConversation(): Promise<void> {
		try {
			// Reset session ID to force a new conversation
			this.sessionId = null;

			// Emit a custom event to notify components
			this.emit("conversation_cleared");

			// Start a new conversation
			await this.startConversation();

			return;
		} catch (error) {
			console.error("Failed to clear conversation:", error);
			toast({
				title: "Error",
				description: "Failed to clear conversation",
				variant: "destructive",
			});
			throw error;
		}
	}

	// Reconnect to the WebSocket server
	reconnect(): void {
		// Get saved URLs from localStorage if available
		const savedWebSocketUrl = localStorage.getItem("jarvis_websocket_url");
		const savedApiBaseUrl = localStorage.getItem("jarvis_api_base_url");

		if (savedWebSocketUrl) {
			this.config.webSocketUrl = savedWebSocketUrl;
		}

		if (savedApiBaseUrl) {
			this.config.apiBaseUrl = savedApiBaseUrl;
		}

		// Disconnect first
		this.disconnect();

		// Then reconnect
		this.connect();

		// Restart queue processor
		this.startQueueProcessor();
	}
}

// Create a singleton instance
const jarvisService = new JarvisService();

export default jarvisService;
