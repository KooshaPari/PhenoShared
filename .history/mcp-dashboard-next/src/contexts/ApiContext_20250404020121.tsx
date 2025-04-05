"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { ApiClient, apiClient as defaultApiClient } from '@/lib/api-client';

// Define the context type
interface ApiContextType {
  apiClient: ApiClient;
  isConnected: boolean;
  connectionError: string | null;
  wsStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
  reconnect: () => void;
}

// Create the context with a default value
const ApiContext = createContext<ApiContextType>({
  apiClient: defaultApiClient,
  isConnected: false,
  connectionError: null,
  wsStatus: 'disconnected',
  reconnect: () => {},
});

// Provider props
interface ApiProviderProps {
  children: ReactNode;
  apiClient?: ApiClient;
}

// Provider component
export const ApiProvider: React.FC<ApiProviderProps> = ({ 
  children, 
  apiClient = defaultApiClient 
}) => {
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [wsStatus, setWsStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');
  const [ws, setWs] = useState<WebSocket | null>(null);

  // Function to connect to the API
  const connect = async () => {
    try {
      // Test connection with a simple API call
      await apiClient.get('/api/health');
      setIsConnected(true);
      setConnectionError(null);
    } catch (error) {
      setIsConnected(false);
      setConnectionError(error instanceof Error ? error.message : 'Failed to connect to API');
      console.error('API connection error:', error);
    }
  };

  // Function to connect to WebSocket
  const connectWebSocket = () => {
    try {
      setWsStatus('connecting');
      
      const newWs = apiClient.connectWebSocket(
        // onMessage handler
        (data) => {
          console.log('WebSocket message received:', data);
          // Handle different message types here
        },
        // onError handler
        (error) => {
          console.error('WebSocket error:', error);
          setWsStatus('error');
        }
      );
      
      newWs.onopen = () => {
        setWsStatus('connected');
        console.log('WebSocket connected');
      };
      
      newWs.onclose = () => {
        setWsStatus('disconnected');
        console.log('WebSocket disconnected');
        
        // Attempt to reconnect after a delay
        setTimeout(() => {
          if (wsStatus !== 'connected') {
            connectWebSocket();
          }
        }, 5000);
      };
      
      setWs(newWs);
    } catch (error) {
      console.error('WebSocket connection error:', error);
      setWsStatus('error');
    }
  };

  // Function to reconnect
  const reconnect = () => {
    connect();
    
    if (ws) {
      ws.close();
    }
    connectWebSocket();
  };

  // Connect on mount
  useEffect(() => {
    connect();
    connectWebSocket();
    
    // Cleanup on unmount
    return () => {
      if (ws) {
        ws.close();
      }
    };
  }, []);

  // Context value
  const value = {
    apiClient,
    isConnected,
    connectionError,
    wsStatus,
    reconnect,
  };

  return (
    <ApiContext.Provider value={value}>
      {children}
    </ApiContext.Provider>
  );
};

// Custom hook to use the API context
export const useApi = () => useContext(ApiContext);

export default ApiContext;
