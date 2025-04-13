import { EventEmitter } from "events";
import { io, Socket } from "socket.io-client";

// Message types from MCP server
export enum MessageType {
	AGENT_STATUS = "agent_status",
	AGENT_MESSAGE = "agent_message",
	THREAD_UPDATE = "thread_update",
	PROJECT_UPDATE = "project_update",
	WORKFLOW_UPDATE = "workflow_update",
	SYSTEM_NOTIFICATION = "system_notification",
	CLIENT_REGISTER = "client_register",
	CLIENT_DEREGISTER = "client_deregister",
	CLIENT_HEARTBEAT = "client_heartbeat",
	TASK_REQUEST = "task_request",
	TASK_RESPONSE = "task_response",
	QUERY_REQUEST = "query_request",
	QUERY_RESPONSE = "query_response",
	DISPATCH_TASK = "dispatch_task",
	// Jarvis agent events
	JARVIS_MESSAGE = "message",
	JARVIS_TOOL_CALL = "tool_call",
	JARVIS_TOOL_RESULT = "tool_result",
	JARVIS_THINKING = "thinking",
	JARVIS_ERROR = "error",
	JARVIS_STREAM_START = "stream_start",
	JARVIS_STREAM_TOKEN = "stream_token",
	JARVIS_STREAM_END = "stream_end",
}

// WebSocket message interface
export interface WebSocketMessage {
	type: MessageType;
	payload: any;
	timestamp: string;
}

// Connection status
export enum ConnectionStatus {
	DISCONNECTED = "disconnected",
	CONNECTING = "connecting",
	CONNECTED = "connected",
	ERROR = "error",
	RECONNECTING = "reconnecting",
}

// Agent event interface
export interface AgentEvent {
	type: string;
	agentId: string;
	data: Record<string, unknown>;
	timestamp: Date;
}

class WebSocketService extends EventEmitter {
	private socket: Socket | null = null;
	private status: ConnectionStatus = ConnectionStatus.DISCONNECTED;
	private url: string = "";
	private reconnectAttempts: number = 0;
	private maxReconnectAttempts: number = 5;
	private reconnectTimeout: NodeJS.Timeout | null = null;
	private heartbeatInterval: NodeJS.Timeout | null = null;
	private lastHeartbeatResponse: number = Date.now();
	private readonly HEARTBEAT_INTERVAL = 30000; // 30 seconds
	private readonly HEARTBEAT_TIMEOUT = 45000; // 45 seconds
	private readonly MAX_BACKOFF_DELAY = 32000;

	constructor() {
		super();
	}

	private cleanup(): void {
		if (this.reconnectTimeout) {
			clearTimeout(this.reconnectTimeout);
			this.reconnectTimeout = null;
		}
		if (this.heartbeatInterval) {
			clearInterval(this.heartbeatInterval);
			this.heartbeatInterval = null;
		}
		if (this.socket) {
			this.socket.onclose = null; // Prevent reconnect on intentional close
			this.socket.close();
			this.socket = null;
		}
		this.status = ConnectionStatus.DISCONNECTED;
		this.reconnectAttempts = 0;
	}

	public connect(url: string = "ws://localhost:8083"): void {
		// Check if we have a saved URL in localStorage
		const savedUrl =
			typeof window !== "undefined"
				? localStorage.getItem("jarvis_websocket_url")
				: null;

		// Use saved URL if available
		if (savedUrl) {
			url = savedUrl;
		}

		if (
			this.status === ConnectionStatus.CONNECTED ||
			this.status === ConnectionStatus.CONNECTING
		) {
			return;
		}

		this.cleanup(); // Clean up any existing connection
		this.url = url;
		this.status = ConnectionStatus.CONNECTING;
		this.emit("status_change", this.status);

		try {
			this.socket = io(url, {
				reconnection: false,
				timeout: 10000,
				transports: ["websocket"],
			});

			// Connection events
			this.socket.on("connect", this.handleConnect.bind(this));
			this.socket.on("disconnect", this.handleDisconnect.bind(this));
			this.socket.on("connect_error", this.handleError.bind(this));

			// Message events
			this.socket.on("message", this.handleMessage.bind(this));

			// Jarvis agent events
			this.socket.on("agent-event", this.handleAgentEvent.bind(this));

			// Specific Jarvis event types
			this.socket.on(
				MessageType.JARVIS_MESSAGE,
				this.handleJarvisMessage.bind(this)
			);
			this.socket.on(
				MessageType.JARVIS_TOOL_CALL,
				this.handleJarvisToolCall.bind(this)
			);
			this.socket.on(
				MessageType.JARVIS_TOOL_RESULT,
				this.handleJarvisToolResult.bind(this)
			);
			this.socket.on(
				MessageType.JARVIS_THINKING,
				this.handleJarvisThinking.bind(this)
			);
			this.socket.on(
				MessageType.JARVIS_ERROR,
				this.handleJarvisError.bind(this)
			);
			this.socket.on(
				MessageType.JARVIS_STREAM_START,
				this.handleJarvisStreamStart.bind(this)
			);
			this.socket.on(
				MessageType.JARVIS_STREAM_TOKEN,
				this.handleJarvisStreamToken.bind(this)
			);
			this.socket.on(
				MessageType.JARVIS_STREAM_END,
				this.handleJarvisStreamEnd.bind(this)
			);

			// Listen for pong (response to our ping)
			this.socket.on("pong", () => {
				this.lastHeartbeatResponse = Date.now();
				console.debug("Received heartbeat pong");
			});
		} catch (error) {
			console.error("Failed to create WebSocket:", error);
			this.handleConnectionError();
		}
	}

	// Disconnect from WebSocket server
	disconnect(): void {
		this.cleanup();
		this.emit("status_change", this.status);
	}

	// Send message to WebSocket server
	sendMessage(type: MessageType, payload: any): void {
		if (!this.socket || this.status !== ConnectionStatus.CONNECTED) {
			console.warn("Cannot send message - WebSocket not connected");
			return;
		}

		const message: WebSocketMessage = {
			type,
			payload,
			timestamp: new Date().toISOString(),
		};

		this.socket.emit("message", message);
	}

	// Get current connection status
	getStatus(): ConnectionStatus {
		return this.status;
	}

	// Handle WebSocket connection
	private handleConnect(): void {
		console.log("WebSocket connected");
		this.status = ConnectionStatus.CONNECTED;
		this.reconnectAttempts = 0;
		this.lastHeartbeatResponse = Date.now();
		this.setupHeartbeat();
		this.emit("status_change", this.status);

		// Register client
		this.sendMessage(MessageType.CLIENT_REGISTER, {
			id: this.socket?.id,
			type: "frontend",
			capabilities: ["chat", "jarvis"],
		});
	}

	// Handle WebSocket disconnection
	private handleDisconnect(reason: string): void {
		console.log(`WebSocket disconnected: ${reason}`);
		this.status = ConnectionStatus.DISCONNECTED;
		this.emit("status_change", this.status);
		this.scheduleReconnect();
	}

	// Handle WebSocket error
	private handleError(error: Error): void {
		console.error("WebSocket error:", error);
		this.status = ConnectionStatus.ERROR;
		this.emit("status_change", this.status);
		this.scheduleReconnect();
	}

	// Schedule reconnection with exponential backoff
	private scheduleReconnect(): void {
		if (this.reconnectTimeout) {
			clearTimeout(this.reconnectTimeout);
		}

		if (this.reconnectAttempts < this.maxReconnectAttempts) {
			this.reconnectAttempts++;
			// Use exponential backoff with jitter for more resilient reconnection
			const baseDelay =
				this.MAX_BACKOFF_DELAY * Math.pow(1.5, this.reconnectAttempts - 1);
			const jitter = Math.random() * 0.3 * baseDelay; // Add up to 30% jitter
			const delay = Math.min(baseDelay + jitter, this.MAX_BACKOFF_DELAY); // Cap at 32 seconds

			console.log(
				`Scheduling reconnect attempt ${this.reconnectAttempts}/${
					this.maxReconnectAttempts
				} in ${Math.round(delay)}ms`
			);

			this.reconnectTimeout = setTimeout(() => {
				console.log(
					`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})`
				);
				this.status = ConnectionStatus.CONNECTING;
				this.emit("status_change", this.status);
				this.connect(this.url);
			}, delay);
		} else {
			console.error(
				`Max reconnect attempts (${this.maxReconnectAttempts}) reached. Please try refreshing the page.`
			);
			// Even after max attempts, we'll try one more time after a longer delay
			const finalRetryDelay = 60000; // 1 minute
			console.log(`Scheduling final reconnect attempt in ${finalRetryDelay}ms`);

			this.reconnectTimeout = setTimeout(() => {
				console.log("Making final reconnect attempt");
				this.reconnectAttempts = 0; // Reset attempts
				this.status = ConnectionStatus.CONNECTING;
				this.emit("status_change", this.status);
				this.connect(this.url);
			}, finalRetryDelay);
		}
	}

	// Handle incoming WebSocket messages
	private handleMessage(message: WebSocketMessage): void {
		this.emit("message", message);

		// Also emit specific event types
		if (message.type) {
			this.emit(message.type, message.payload);
		}
	}

	// Handle Jarvis agent events
	private handleAgentEvent(event: AgentEvent): void {
		this.emit("agent_event", event);
	}

	// Handle specific Jarvis event types
	private handleJarvisMessage(event: AgentEvent): void {
		this.emit("jarvis_message", event);
	}

	private handleJarvisToolCall(event: AgentEvent): void {
		this.emit("jarvis_tool_call", event);
	}

	private handleJarvisToolResult(event: AgentEvent): void {
		this.emit("jarvis_tool_result", event);
	}

	private handleJarvisThinking(event: AgentEvent): void {
		this.emit("jarvis_thinking", event);
	}

	private handleJarvisError(event: AgentEvent): void {
		this.emit("jarvis_error", event);
	}

	private handleJarvisStreamStart(event: AgentEvent): void {
		this.emit("jarvis_stream_start", event);
	}

	private handleJarvisStreamToken(event: AgentEvent): void {
		this.emit("jarvis_stream_token", event);
	}

	private handleJarvisStreamEnd(event: AgentEvent): void {
		this.emit("jarvis_stream_end", event);
	}

	private setupHeartbeat() {
		// Clear any existing heartbeat
		if (this.heartbeatInterval) {
			clearInterval(this.heartbeatInterval);
		}

		// Set up heartbeat to detect zombie connections
		this.heartbeatInterval = setInterval(() => {
			if (this.socket && this.status === ConnectionStatus.CONNECTED) {
				// Check if we've received a heartbeat response recently
				const timeSinceLastHeartbeat = Date.now() - this.lastHeartbeatResponse;
				if (timeSinceLastHeartbeat > this.HEARTBEAT_TIMEOUT) {
					console.warn(
						`Heartbeat timeout (${timeSinceLastHeartbeat}ms) - forcing reconnection`
					);
					this.forceReconnect();
					return;
				}

				// Send a ping to the server
				try {
					this.socket.ping();
					console.debug("Sent heartbeat ping");
				} catch (err) {
					console.error("Failed to send heartbeat:", err);
					this.forceReconnect();
				}
			}
		}, this.HEARTBEAT_INTERVAL);
	}

	private forceReconnect() {
		console.log("Force reconnecting due to heartbeat failure");
		if (this.socket) {
			try {
				this.socket.close();
			} catch (e) {
				console.error("Error closing socket during force reconnect:", e);
			}
		}
		this.status = ConnectionStatus.RECONNECTING;
		this.connect(this.url);
	}

	// Update isConnected to be more reliable
	public isConnected(): boolean {
		// Check both our tracked status and the socket's state to be sure
		return (
			this.status === ConnectionStatus.CONNECTED &&
			!!this.socket?.connected &&
			Date.now() - this.lastHeartbeatResponse < this.HEARTBEAT_TIMEOUT
		);
	}

	private handleConnectionError(): void {
		this.status = ConnectionStatus.DISCONNECTED;
		this.emit("status_change", this.status);

		if (this.reconnectAttempts >= this.maxReconnectAttempts) {
			console.error("Max reconnection attempts reached");
			this.cleanup();
			return;
		}

		const backoffDelay = Math.min(
			1000 * Math.pow(2, this.reconnectAttempts),
			this.MAX_BACKOFF_DELAY
		);
		this.reconnectAttempts++;

		if (this.reconnectTimeout) {
			clearTimeout(this.reconnectTimeout);
		}
		this.reconnectTimeout = setTimeout(() => {
			this.connect(this.url);
		}, backoffDelay);
	}
}

// Create singleton instance
const webSocketService = new WebSocketService();

export default webSocketService;
