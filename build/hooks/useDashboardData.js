import { useState, useEffect } from 'react';
import io from 'socket.io-client';
// Default empty data
const defaultData = {
    agents: [],
    threads: [],
    projects: [],
    workflows: [],
    connections: []
};
export function useDashboardData(serverUrl = 'http://localhost:3000') {
    const [data, setData] = useState(defaultData);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [socket, setSocket] = useState(null);
    // Connect to WebSocket and fetch initial data
    useEffect(() => {
        // Initial data fetch
        const fetchData = async () => {
            try {
                const response = await fetch(`${serverUrl}/api/dashboard-data`);
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                const result = await response.json();
                setData(result);
                setIsLoading(false);
            }
            catch (err) {
                setError(err instanceof Error ? err : new Error('Unknown error occurred'));
                setIsLoading(false);
            }
        };
        fetchData();
        // Connect to WebSocket for real-time updates
        const newSocket = io(serverUrl);
        setSocket(newSocket);
        // Listen for dashboard updates
        newSocket.on('dashboard-update', (updatedData) => {
            setData(prevData => ({
                ...prevData,
                ...updatedData
            }));
        });
        // Listen for agent updates
        newSocket.on('agent-update', (agent) => {
            setData(prevData => ({
                ...prevData,
                agents: prevData.agents.map(a => a.id === agent.id ? { ...a, ...agent } : a)
            }));
        });
        // Listen for new agents
        newSocket.on('agent-connected', (agent) => {
            setData(prevData => ({
                ...prevData,
                agents: [...prevData.agents.filter(a => a.id !== agent.id), agent]
            }));
        });
        // Listen for agent disconnections
        newSocket.on('agent-disconnected', (agentId) => {
            setData(prevData => ({
                ...prevData,
                agents: prevData.agents.map(a => a.id === agentId ? { ...a, status: 'offline' } : a)
            }));
        });
        // Listen for new threads
        newSocket.on('thread-created', (thread) => {
            setData(prevData => ({
                ...prevData,
                threads: [...prevData.threads.filter(t => t.id !== thread.id), thread]
            }));
        });
        // Listen for thread updates
        newSocket.on('thread-updated', (thread) => {
            setData(prevData => ({
                ...prevData,
                threads: prevData.threads.map(t => t.id === thread.id ? { ...t, ...thread } : t)
            }));
        });
        // Listen for new connections
        newSocket.on('connection-activity', (connection) => {
            setData(prevData => {
                // Update existing connection or add new one
                const existingConnectionIndex = prevData.connections.findIndex(c => c.source === connection.source && c.target === connection.target);
                if (existingConnectionIndex >= 0) {
                    const updatedConnections = [...prevData.connections];
                    updatedConnections[existingConnectionIndex] = {
                        ...updatedConnections[existingConnectionIndex],
                        strength: connection.strength,
                        lastActive: connection.lastActive
                    };
                    return {
                        ...prevData,
                        connections: updatedConnections
                    };
                }
                else {
                    return {
                        ...prevData,
                        connections: [...prevData.connections, connection]
                    };
                }
            });
        });
        // Clean up on unmount
        return () => {
            if (newSocket) {
                newSocket.disconnect();
            }
        };
    }, [serverUrl]);
    // Function to send a command to an agent
    const sendCommand = (agentId, command, payload) => {
        if (socket) {
            socket.emit('agent-command', { agentId, command, payload });
        }
    };
    return {
        data,
        isLoading,
        error,
        sendCommand
    };
}
export default useDashboardData;
