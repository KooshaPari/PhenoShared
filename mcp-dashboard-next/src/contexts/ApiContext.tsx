"use client";

import React, {
	createContext,
	useContext,
	useState,
	useEffect,
	useCallback,
	ReactNode,
} from "react";
import { ApiClient, apiClient as defaultApiClient } from "@/lib/api-client";

// Define the context type
interface ApiContextType {
	apiClient: ApiClient;
	isConnected: boolean;
	connectionError: string | null;
	wsStatus: "disconnected" | "connecting" | "connected" | "error";
	reconnect: () => void;
}

// Create the context with a default value
const ApiContext = createContext<ApiContextType>({
	apiClient: defaultApiClient,
	isConnected: false,
	connectionError: null,
	wsStatus: "disconnected",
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
	apiClient = defaultApiClient,
}) => {
	const [isConnected, setIsConnected] = useState(false);
	const [connectionError, setConnectionError] = useState<string | null>(null);
	const [wsStatus, setWsStatus] = useState<
		"disconnected" | "connecting" | "connected" | "error"
	>("disconnected");
	const [ws, setWs] = useState<WebSocket | null>(null);

	// Function to connect to the API
	const connect = async () => {
		try {
			// Test connection with a simple API call
			await apiClient.get("/health"); // Corrected path
			setIsConnected(true);
			setConnectionError(null);
		} catch (error) {
			setIsConnected(false);
			setConnectionError(
				error instanceof Error ? error.message : "Failed to connect to API"
			);
			console.error("API connection error:", error);
		}
	};

	// Maximum number of reconnection attempts
	const MAX_RECONNECT_ATTEMPTS = 5;
	// Reconnection delay in milliseconds (starts at 1s, increases with backoff)
	const INITIAL_RECONNECT_DELAY = 1000;
	// Reference to track reconnection attempts
	const [reconnectAttempts, setReconnectAttempts] = useState(0);
	// Reference to track reconnection timer
	const [reconnectTimer, setReconnectTimer] = useState<NodeJS.Timeout | null>(
		null
	);

	// Function to connect to WebSocket with enhanced reliability
	const connectWebSocket = () => {
		// Don't try to reconnect if already connecting
		if (wsStatus === "connecting") {
			return;
		}

		try {
			// Clear any existing reconnect timer
			if (reconnectTimer) {
				clearTimeout(reconnectTimer);
				setReconnectTimer(null);
			}

			setWsStatus("connecting");

			// Close existing connection if any
			if (ws && ws.readyState !== WebSocket.CLOSED) {
				try {
					ws.close();
				} catch (e) {
					// Ignore errors when closing
					console.warn("Error closing existing WebSocket:", e);
				}
			}

			const newWs = apiClient.connectWebSocket(
				// onMessage handler with improved error handling
				(data) => {
					console.log("WebSocket message received:", data);

					// Handle heartbeat messages
					if (
						typeof data === "object" &&
						data !== null &&
						"type" in data &&
						data.type === "heartbeat" &&
						newWs.readyState === WebSocket.OPEN
					) {
						try {
							newWs.send(JSON.stringify({ type: "heartbeat_response" }));
						} catch (e) {
							console.error("Error sending heartbeat response:", e);
						}
					}
				},
				// onError handler with better error reporting
				(error) => {
					console.error("WebSocket error:", error);
					setWsStatus("error");
					setConnectionError("WebSocket connection error");
				}
			);

			newWs.onopen = () => {
				setWsStatus("connected");
				setConnectionError(null);
				console.log("WebSocket connected successfully");

				// Reset reconnection attempts on successful connection
				setReconnectAttempts(0);
			};

			newWs.onclose = (event) => {
				setWsStatus("disconnected");
				console.log(`WebSocket disconnected: Code ${event.code}`);

				// Implement exponential backoff for reconnection
				const nextAttempt = reconnectAttempts + 1;
				setReconnectAttempts(nextAttempt);

				// Calculate delay with exponential backoff (1s, 2s, 4s, 8s, etc.)
				const delay = Math.min(
					INITIAL_RECONNECT_DELAY * Math.pow(2, nextAttempt - 1),
					30000 // Cap at 30 seconds
				);

				console.log(
					`Reconnection attempt ${nextAttempt}/${MAX_RECONNECT_ATTEMPTS} in ${
						delay / 1000
					}s`
				);

				// Only attempt to reconnect if we haven't exceeded the maximum attempts
				if (nextAttempt <= MAX_RECONNECT_ATTEMPTS) {
					const timer = setTimeout(() => {
						connectWebSocket();
					}, delay);
					setReconnectTimer(timer);
				} else {
					console.error("Maximum reconnection attempts reached");
					setConnectionError("Failed to reconnect after multiple attempts");
				}
			};

			setWs(newWs);
		} catch (error) {
			console.error("WebSocket connection error:", error);
			setWsStatus("error");
			setConnectionError(
				error instanceof Error
					? error.message
					: "Failed to establish WebSocket connection"
			);

			// Attempt to reconnect after a delay
			const timer = setTimeout(() => {
				connectWebSocket();
			}, INITIAL_RECONNECT_DELAY);
			setReconnectTimer(timer);
		}
	};

	// Function to reconnect with improved error handling - wrapped in useCallback to prevent unnecessary re-renders
	const reconnect = useCallback(() => {
		// Reset reconnection attempts
		setReconnectAttempts(0);

		// Clear any existing reconnect timer
		if (reconnectTimer) {
			clearTimeout(reconnectTimer);
			setReconnectTimer(null);
		}

		// Try to connect to the API
		connect();

		// Close existing WebSocket connection if any
		if (ws) {
			try {
				ws.close();
			} catch (e) {
				console.warn("Error closing WebSocket during reconnect:", e);
			}
		}

		// Establish a new WebSocket connection
		connectWebSocket();
	}, [
		ws,
		reconnectTimer,
		connect,
		connectWebSocket,
		setReconnectAttempts,
		setReconnectTimer,
	]);

	// Connect on mount with improved cleanup
	useEffect(() => {
		// Initial connection
		connect();
		connectWebSocket();

		// Setup ping interval to keep connection alive
		const pingInterval = setInterval(() => {
			if (ws && ws.readyState === WebSocket.OPEN) {
				try {
					ws.send(JSON.stringify({ type: "ping" }));
				} catch (e) {
					console.warn("Error sending ping:", e);
				}
			}
		}, 30000); // Send ping every 30 seconds

		// Comprehensive cleanup on unmount
		return () => {
			// Clear intervals and timers
			clearInterval(pingInterval);
			if (reconnectTimer) {
				clearTimeout(reconnectTimer);
			}

			// Close WebSocket connection
			if (ws) {
				try {
					ws.close();
				} catch (e) {
					console.warn("Error closing WebSocket during cleanup:", e);
				}
			}
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []); // Empty dependency array is intentional - we only want to run this once on mount

	// Context value - memoized to prevent unnecessary re-renders
	const value = React.useMemo(
		() => ({
			apiClient,
			isConnected,
			connectionError,
			wsStatus,
			reconnect,
		}),
		[apiClient, isConnected, connectionError, wsStatus, reconnect]
	);

	return <ApiContext.Provider value={value}>{children}</ApiContext.Provider>;
};

// Custom hook to use the API context
export const useApi = () => useContext(ApiContext);

export default ApiContext;
