import { useState, useEffect } from 'react';
import io from 'socket.io-client';
import type { Socket as SocketType } from 'socket.io-client';

// Define types for our dashboard data
interface Agent {
  id: string;
  name: string;
  type: string;
  status: string;
  current_task?: string;
  progress_metric?: number;
  last_heartbeat?: string;
  error_info?: string;
}

interface Thread {
  id: string;
  title: string;
  status: string;
  participants: string[];
  created_at: string;
  updated_at: string;
  message_count: number;
}

interface Project {
  id: string;
  name: string;
  description: string;
  status: string;
  created_at: string;
  updated_at: string;
  team_members: string[];
}

interface Workflow {
  id: string;
  name: string;
  status: string;
  steps: {
    id: string;
    name: string;
    status: string;
    agent_id?: string;
  }[];
}

interface Connection {
  source: string;
  target: string;
  strength: number;
  lastActive: number;
}

interface DashboardData {
  agents: Agent[];
  threads: Thread[];
  projects: Project[];
  workflows: Workflow[];
  connections: Connection[];
}

// Default empty data
const defaultData: DashboardData = {
  agents: [],
  threads: [],
  projects: [],
  workflows: [],
  connections: []
};

export function useDashboardData(serverUrl: string = 'http://localhost:3000') {
  const [data, setData] = useState<DashboardData>(defaultData);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);
  const [socket, setSocket] = useState<SocketType | null>(null);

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
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Unknown error occurred'));
        setIsLoading(false);
      }
    };

    fetchData();

    // Connect to WebSocket for real-time updates
    const newSocket = io(serverUrl);
    setSocket(newSocket);

    // Listen for dashboard updates
    newSocket.on('dashboard-update', (updatedData: Partial<DashboardData>) => {
      setData(prevData => ({
        ...prevData,
        ...updatedData
      }));
    });

    // Listen for agent updates
    newSocket.on('agent-update', (agent: Agent) => {
      setData(prevData => ({
        ...prevData,
        agents: prevData.agents.map(a => 
          a.id === agent.id ? { ...a, ...agent } : a
        )
      }));
    });

    // Listen for new agents
    newSocket.on('agent-connected', (agent: Agent) => {
      setData(prevData => ({
        ...prevData,
        agents: [...prevData.agents.filter(a => a.id !== agent.id), agent]
      }));
    });

    // Listen for agent disconnections
    newSocket.on('agent-disconnected', (agentId: string) => {
      setData(prevData => ({
        ...prevData,
        agents: prevData.agents.map(a => 
          a.id === agentId ? { ...a, status: 'offline' } : a
        )
      }));
    });

    // Listen for new threads
    newSocket.on('thread-created', (thread: Thread) => {
      setData(prevData => ({
        ...prevData,
        threads: [...prevData.threads.filter(t => t.id !== thread.id), thread]
      }));
    });

    // Listen for thread updates
    newSocket.on('thread-updated', (thread: Thread) => {
      setData(prevData => ({
        ...prevData,
        threads: prevData.threads.map(t => 
          t.id === thread.id ? { ...t, ...thread } : t
        )
      }));
    });

    // Listen for new connections
    newSocket.on('connection-activity', (connection: Connection) => {
      setData(prevData => {
        // Update existing connection or add new one
        const existingConnectionIndex = prevData.connections.findIndex(
          c => c.source === connection.source && c.target === connection.target
        );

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
        } else {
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
  const sendCommand = (agentId: string, command: string, payload: any) => {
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
