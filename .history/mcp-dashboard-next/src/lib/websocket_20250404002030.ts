// WebSocket client for real-time communication with the MCP backend

import { useEffect, useState, useRef, useCallback } from 'react';

// WebSocket connection states
export enum ConnectionState {
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  DISCONNECTED = 'disconnected',
  RECONNECTING = 'reconnecting',
}

// WebSocket message types
export enum MessageType {
  AGENT_STATUS = 'agent_status',
  AGENT_MESSAGE = 'agent_message',
  THREAD_UPDATE = 'thread_update',
  PROJECT_UPDATE = 'project_update',
  WORKFLOW_UPDATE = 'workflow_update',
  SYSTEM_NOTIFICATION = 'system_notification',
}

// WebSocket message interface
export interface WebSocketMessage {
  type: MessageType;
  payload: unknown;
  timestamp: string;
}

// WebSocket client options
interface WebSocketOptions {
  url?: string;
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
  heartbeatInterval?: number;
  onOpen?: () => void;
  onClose?: () => void;
  onError?: (error: Event) => void;
  onMessage?: (message: WebSocketMessage) => void;
}

// Default options
const defaultOptions: WebSocketOptions = {
  url: process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8080',
  reconnectInterval: 3000,
  maxReconnectAttempts: 5,
  heartbeatInterval: 30000,
};

// WebSocket hook for React components
export const useWebSocket = (options: WebSocketOptions = {}) => {
  const mergedOptions = { ...defaultOptions, ...options };
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  
  const wsRef = useRef<WebSocket | null>(null);
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null);
  
  // Connect to WebSocket
  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    
    try {
      setConnectionState(ConnectionState.CONNECTING);
      
      // Create new WebSocket connection
      const ws = new WebSocket(mergedOptions.url!);
      
      // Connection opened
      ws.onopen = () => {
        console.log('WebSocket connection established');
        setConnectionState(ConnectionState.CONNECTED);
        setReconnectAttempts(0);
        
        // Start heartbeat
        if (heartbeatIntervalRef.current) {
          clearInterval(heartbeatIntervalRef.current);
        }
        
        heartbeatIntervalRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'heartbeat' }));
          }
        }, mergedOptions.heartbeatInterval);
        
        // Call onOpen callback
        if (mergedOptions.onOpen) {
          mergedOptions.onOpen();
        }
      };
      
      // Connection closed
      ws.onclose = () => {
        console.log('WebSocket connection closed');
        setConnectionState(ConnectionState.DISCONNECTED);
        
        // Stop heartbeat
        if (heartbeatIntervalRef.current) {
          clearInterval(heartbeatIntervalRef.current);
        }
        
        // Call onClose callback
        if (mergedOptions.onClose) {
          mergedOptions.onClose();
        }
        
        // Attempt to reconnect
        if (reconnectAttempts < mergedOptions.maxReconnectAttempts!) {
          setConnectionState(ConnectionState.RECONNECTING);
          setTimeout(() => {
            setReconnectAttempts(prev => prev + 1);
            connect();
          }, mergedOptions.reconnectInterval);
        }
      };
      
      // Connection error
      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        
        // Call onError callback
        if (mergedOptions.onError) {
          mergedOptions.onError(error);
        }
      };
      
      // Message received
      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as WebSocketMessage;
          setLastMessage(message);
          
          // Call onMessage callback
          if (mergedOptions.onMessage) {
            mergedOptions.onMessage(message);
          }
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };
      
      wsRef.current = ws;
    } catch (error) {
      console.error('Error creating WebSocket connection:', error);
      setConnectionState(ConnectionState.DISCONNECTED);
    }
  }, [
    mergedOptions.url,
    mergedOptions.heartbeatInterval,
    mergedOptions.maxReconnectAttempts,
    mergedOptions.onClose,
    mergedOptions.onError,
    mergedOptions.onMessage,
    mergedOptions.onOpen,
    mergedOptions.reconnectInterval,
    reconnectAttempts,
  ]);
  
  // Disconnect from WebSocket
  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    
    // Stop heartbeat
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
    }
    
    setConnectionState(ConnectionState.DISCONNECTED);
  }, []);
  
  // Send message to WebSocket
  const sendMessage = useCallback((type: string, payload: any) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type,
        payload,
        timestamp: new Date().toISOString(),
      }));
      return true;
    }
    return false;
  }, []);
  
  // Connect on mount, disconnect on unmount
  useEffect(() => {
    connect();
    
    return () => {
      disconnect();
    };
  }, [connect, disconnect]);
  
  return {
    connectionState,
    lastMessage,
    reconnectAttempts,
    connect,
    disconnect,
    sendMessage,
  };
};

// Singleton WebSocket client for non-React code
class WebSocketClient {
  private static instance: WebSocketClient;
  private ws: WebSocket | null = null;
  private options: WebSocketOptions;
  private reconnectAttempts = 0;
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private messageListeners: ((message: WebSocketMessage) => void)[] = [];
  private connectionStateListeners: ((state: ConnectionState) => void)[] = [];
  private connectionState: ConnectionState = ConnectionState.DISCONNECTED;
  
  private constructor(options: WebSocketOptions = {}) {
    this.options = { ...defaultOptions, ...options };
  }
  
  public static getInstance(options: WebSocketOptions = {}): WebSocketClient {
    if (!WebSocketClient.instance) {
      WebSocketClient.instance = new WebSocketClient(options);
    }
    return WebSocketClient.instance;
  }
  
  public connect(): void {
    if (this.ws?.readyState === WebSocket.OPEN) return;
    
    try {
      this.setConnectionState(ConnectionState.CONNECTING);
      
      // Create new WebSocket connection
      this.ws = new WebSocket(this.options.url!);
      
      // Connection opened
      this.ws.onopen = () => {
        console.log('WebSocket connection established');
        this.setConnectionState(ConnectionState.CONNECTED);
        this.reconnectAttempts = 0;
        
        // Start heartbeat
        if (this.heartbeatInterval) {
          clearInterval(this.heartbeatInterval);
        }
        
        this.heartbeatInterval = setInterval(() => {
          if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: 'heartbeat' }));
          }
        }, this.options.heartbeatInterval);
        
        // Call onOpen callback
        if (this.options.onOpen) {
          this.options.onOpen();
        }
      };
      
      // Connection closed
      this.ws.onclose = () => {
        console.log('WebSocket connection closed');
        this.setConnectionState(ConnectionState.DISCONNECTED);
        
        // Stop heartbeat
        if (this.heartbeatInterval) {
          clearInterval(this.heartbeatInterval);
        }
        
        // Call onClose callback
        if (this.options.onClose) {
          this.options.onClose();
        }
        
        // Attempt to reconnect
        if (this.reconnectAttempts < this.options.maxReconnectAttempts!) {
          this.setConnectionState(ConnectionState.RECONNECTING);
          setTimeout(() => {
            this.reconnectAttempts++;
            this.connect();
          }, this.options.reconnectInterval);
        }
      };
      
      // Connection error
      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        
        // Call onError callback
        if (this.options.onError) {
          this.options.onError(error);
        }
      };
      
      // Message received
      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as WebSocketMessage;
          
          // Notify all listeners
          this.messageListeners.forEach(listener => {
            listener(message);
          });
          
          // Call onMessage callback
          if (this.options.onMessage) {
            this.options.onMessage(message);
          }
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };
    } catch (error) {
      console.error('Error creating WebSocket connection:', error);
      this.setConnectionState(ConnectionState.DISCONNECTED);
    }
  }
  
  public disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    
    // Stop heartbeat
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }
    
    this.setConnectionState(ConnectionState.DISCONNECTED);
  }
  
  public sendMessage(type: string, payload: any): boolean {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type,
        payload,
        timestamp: new Date().toISOString(),
      }));
      return true;
    }
    return false;
  }
  
  public addMessageListener(listener: (message: WebSocketMessage) => void): void {
    this.messageListeners.push(listener);
  }
  
  public removeMessageListener(listener: (message: WebSocketMessage) => void): void {
    this.messageListeners = this.messageListeners.filter(l => l !== listener);
  }
  
  public addConnectionStateListener(listener: (state: ConnectionState) => void): void {
    this.connectionStateListeners.push(listener);
  }
  
  public removeConnectionStateListener(listener: (state: ConnectionState) => void): void {
    this.connectionStateListeners = this.connectionStateListeners.filter(l => l !== listener);
  }
  
  public getConnectionState(): ConnectionState {
    return this.connectionState;
  }
  
  private setConnectionState(state: ConnectionState): void {
    this.connectionState = state;
    
    // Notify all listeners
    this.connectionStateListeners.forEach(listener => {
      listener(state);
    });
  }
}

export default WebSocketClient;
