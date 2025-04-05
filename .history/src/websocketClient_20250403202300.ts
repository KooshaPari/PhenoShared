import { WebSocket } from 'ws';

/**
 * WebSocket client for connecting to the central MCP server
 */
export class WebSocketClient {
  private ws: WebSocket | null = null;
  private serverUrl: string;
  private agentId: string;
  private agentType: string;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectBaseDelay = 2000; // Start with 2 seconds
  private messageHandlers: ((message: any) => void)[] = [];
  private isConnected = false;

  constructor(options: {
    serverUrl: string;
    agentId: string;
    agentType: string;
  }) {
    this.serverUrl = options.serverUrl;
    this.agentId = options.agentId;
    this.agentType = options.agentType;
  }

  /**
   * Connect to the WebSocket server
   */
  public connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        console.error(`Connecting to WebSocket server at ${this.serverUrl}`);
        this.ws = new WebSocket(this.serverUrl);

        // Set up event handlers
        this.ws.on('open', () => {
          console.error(`Connected to WebSocket server at ${this.serverUrl}`);
          this.isConnected = true;
          this.reconnectAttempts = 0;

          // Send identification message
          this.sendIdentification();
          resolve();
        });

        this.ws.on('message', (data) => {
          this.handleMessage(data);
        });

        this.ws.on('error', (error) => {
          console.error('WebSocket client error:', error);
          if (!this.isConnected) {
            reject(error);
          }
        });

        this.ws.on('close', () => {
          console.error('Connection to WebSocket server closed');
          this.isConnected = false;
          this.reconnect();
        });
      } catch (error) {
        console.error('Failed to connect to WebSocket server:', error);
        reject(error);
      }
    });
  }

  /**
   * Send a message to the server
   */
  public send(message: any): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.error('Cannot send message: not connected to server');
      return false;
    }

    try {
      this.ws.send(JSON.stringify(message));
      return true;
    } catch (error) {
      console.error('Error sending message:', error);
      return false;
    }
  }

  /**
   * Send identification message to the server
   */
  private sendIdentification(): void {
    this.send({
      type: 'identify',
      agentId: this.agentId,
      agentType: this.agentType,
      capabilities: ['communication', 'collaboration']
    });
  }

  /**
   * Handle incoming messages
   */
  private handleMessage(data: WebSocket.Data): void {
    try {
      const message = JSON.parse(data.toString());
      console.error(`[WebSocket Client] Received: ${JSON.stringify(message)}`);

      // Handle different message types
      if (message.type === 'identified') {
        console.error(`Successfully identified with server as ${message.agentId}`);
      } else if (message.type === 'message') {
        // Handle incoming message from another agent
        console.error(`Received message from ${message.sender}: ${message.content}`);
      } else if (message.type === 'error') {
        console.error(`Server error: ${message.message}`);
      }

      // Notify all message handlers
      this.messageHandlers.forEach(handler => {
        try {
          handler(message);
        } catch (error) {
          console.error('Error in message handler:', error);
        }
      });
    } catch (error) {
      console.error('Error processing WebSocket message:', error);
    }
  }

  /**
   * Attempt to reconnect to the server with exponential backoff
   */
  private reconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error(`Maximum reconnection attempts (${this.maxReconnectAttempts}) reached. Giving up.`);
      return;
    }

    // Calculate delay with exponential backoff and some randomness
    const delay = this.reconnectBaseDelay * Math.pow(1.5, this.reconnectAttempts) + Math.random() * 1000;
    this.reconnectAttempts++;

    console.error(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts}) in ${Math.round(delay/1000)} seconds...`);

    setTimeout(() => {
      console.error(`Reconnecting to ${this.serverUrl}...`);
      this.connect().catch(error => {
        console.error('Reconnection failed:', error);
      });
    }, delay);
  }

  /**
   * Register a message handler
   */
  public onMessage(handler: (message: any) => void): void {
    this.messageHandlers.push(handler);
  }

  /**
   * Check if connected to the server
   */
  public isConnectedToServer(): boolean {
    return this.isConnected;
  }

  /**
   * Close the connection
   */
  public close(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
    }
  }
}
