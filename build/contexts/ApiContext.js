"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import React, { createContext, useContext, useState, useEffect, } from "react";
// Create a simple API client
const createApiClient = () => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3002";
    // Use port 8080 to match the WebSocket client configuration
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8080";
    return {
        async get(endpoint) {
            try {
                const response = await fetch(`${baseUrl}${endpoint}`);
                if (!response.ok)
                    throw new Error(`API error: ${response.status}`);
                return response.json();
            }
            catch (error) {
                console.error("API GET error:", error);
                throw error;
            }
        },
        async post(endpoint, data) {
            try {
                const response = await fetch(`${baseUrl}${endpoint}`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(data),
                });
                if (!response.ok)
                    throw new Error(`API error: ${response.status}`);
                return response.json();
            }
            catch (error) {
                console.error("API POST error:", error);
                throw error;
            }
        },
        async put(endpoint, data) {
            try {
                const response = await fetch(`${baseUrl}${endpoint}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(data),
                });
                if (!response.ok)
                    throw new Error(`API error: ${response.status}`);
                return response.json();
            }
            catch (error) {
                console.error("API PUT error:", error);
                throw error;
            }
        },
        async delete(endpoint) {
            try {
                const response = await fetch(`${baseUrl}${endpoint}`, {
                    method: "DELETE",
                });
                if (!response.ok)
                    throw new Error(`API error: ${response.status}`);
                return response.json();
            }
            catch (error) {
                console.error("API DELETE error:", error);
                throw error;
            }
        },
        connectWebSocket(onMessage, onError) {
            // Check if WebSocket is supported
            if (typeof WebSocket === "undefined") {
                console.error("WebSocket is not supported in this environment");
                throw new Error("WebSocket not supported");
            }
            // Create WebSocket with error handling
            let ws;
            try {
                ws = new WebSocket(wsUrl);
            }
            catch (error) {
                console.error("Failed to create WebSocket connection:", error);
                throw error;
            }
            // Set up message handler with proper error handling
            ws.onmessage = (event) => {
                try {
                    if (event.data) {
                        const data = JSON.parse(event.data);
                        onMessage(data);
                    }
                }
                catch (error) {
                    console.error("Error parsing WebSocket message:", error);
                }
            };
            // Set up error handler
            ws.onerror = (error) => {
                console.error("WebSocket error:", error);
                if (onError) {
                    onError(error);
                }
            };
            // Set up open handler
            ws.onopen = () => {
                console.log("WebSocket connection established");
            };
            // Set up close handler
            ws.onclose = () => {
                console.log("WebSocket connection closed");
            };
            return ws;
        },
    };
};
// Create the default API client
const defaultApiClient = createApiClient();
// Create the context with a default value
const ApiContext = createContext({
    apiClient: defaultApiClient,
    wsStatus: "disconnected",
    isConnected: false,
    connectionError: null,
    reconnect: () => { },
});
// Provider component
export const ApiProvider = ({ children, apiClient = defaultApiClient, }) => {
    const [wsStatus, setWsStatus] = useState("disconnected");
    const [isConnected, setIsConnected] = useState(false);
    const [connectionError, setConnectionError] = useState(null);
    const [ws, setWs] = useState(null);
    // Function to connect to the API
    const connect = async () => {
        try {
            // Test connection with a simple API call
            await apiClient.get("/health");
            setIsConnected(true);
            setConnectionError(null);
        }
        catch (error) {
            setIsConnected(false);
            setConnectionError("Failed to connect to API");
            console.error("API connection error:", error);
        }
    };
    // Function to connect to WebSocket
    const connectWebSocket = () => {
        // Don't try to reconnect if already connecting or connected
        if (wsStatus === "connecting" || wsStatus === "connected") {
            return;
        }
        try {
            setWsStatus("connecting");
            // Close existing connection if any
            if (ws) {
                try {
                    ws.close();
                }
                catch (e) {
                    // Ignore errors when closing
                }
            }
            const newWs = apiClient.connectWebSocket(
            // onMessage handler
            (data) => {
                console.log("WebSocket message received:", data);
                // Handle different message types here
                // Send heartbeat response if needed
                if (data.type === "heartbeat" &&
                    newWs.readyState === WebSocket.OPEN) {
                    try {
                        newWs.send(JSON.stringify({ type: "heartbeat_response" }));
                    }
                    catch (e) {
                        console.error("Error sending heartbeat response:", e);
                    }
                }
            }, 
            // onError handler
            (error) => {
                console.error("WebSocket error:", error);
                setWsStatus("error");
                setConnectionError("WebSocket connection error");
            });
            newWs.onopen = () => {
                setWsStatus("connected");
                setConnectionError(null);
                console.log("WebSocket connected");
            };
            newWs.onclose = (event) => {
                setWsStatus("disconnected");
                console.log(`WebSocket disconnected: Code ${event.code}`);
                // Attempt to reconnect after a delay, with increasing backoff
                const reconnectDelay = 5000;
                console.log(`Will attempt to reconnect in ${reconnectDelay / 1000} seconds`);
                setTimeout(() => {
                    // Use a local variable instead of state to avoid the TypeScript error
                    connectWebSocket();
                }, reconnectDelay);
            };
            setWs(newWs);
        }
        catch (error) {
            console.error("WebSocket connection error:", error);
            setWsStatus("error");
            setConnectionError("Failed to establish WebSocket connection");
            // Try to reconnect after a delay
            setTimeout(() => {
                connectWebSocket();
            }, 5000);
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
    // Context value - memoized to prevent unnecessary re-renders
    const value = React.useMemo(() => ({
        apiClient,
        wsStatus,
        isConnected,
        connectionError,
        reconnect,
    }), [apiClient, wsStatus, isConnected, connectionError]);
    return _jsx(ApiContext.Provider, { value: value, children: children });
};
// Custom hook to use the API context
export const useApi = () => useContext(ApiContext);
export default ApiContext;
