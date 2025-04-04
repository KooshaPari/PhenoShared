"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import WebSocketClient, { ConnectionState, MessageType, WebSocketMessage } from '@/lib/websocket';
import { agentsApi, threadsApi, projectsApi, workflowsApi } from '@/lib/api';

// Define the shape of our context
interface AppContextType {
  // Agents
  agents: any[];
  selectedAgent: string | null;
  setSelectedAgent: (agentId: string | null) => void;
  loadAgents: () => Promise<void>;
  
  // Threads
  threads: any[];
  selectedThread: string | null;
  setSelectedThread: (threadId: string | null) => void;
  loadThreads: () => Promise<void>;
  
  // Projects
  projects: any[];
  selectedProject: string | null;
  setSelectedProject: (projectId: string | null) => void;
  loadProjects: () => Promise<void>;
  
  // Workflows
  workflows: any[];
  selectedWorkflow: string | null;
  setSelectedWorkflow: (workflowId: string | null) => void;
  loadWorkflows: () => Promise<void>;
  
  // Activity
  activityEvents: any[];
  addActivityEvent: (event: any) => void;
  
  // WebSocket
  wsConnectionState: ConnectionState;
  connectWebSocket: () => void;
  disconnectWebSocket: () => void;
  
  // Loading states
  isLoading: boolean;
  error: Error | null;
}

// Create the context
const AppContext = createContext<AppContextType | undefined>(undefined);

// Provider component
export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // State for agents
  const [agents, setAgents] = useState<any[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  
  // State for threads
  const [threads, setThreads] = useState<any[]>([]);
  const [selectedThread, setSelectedThread] = useState<string | null>(null);
  
  // State for projects
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  
  // State for workflows
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [selectedWorkflow, setSelectedWorkflow] = useState<string | null>(null);
  
  // State for activity feed
  const [activityEvents, setActivityEvents] = useState<any[]>([]);
  
  // State for loading and errors
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);
  
  // State for WebSocket connection
  const [wsConnectionState, setWsConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  
  // Initialize WebSocket client
  const wsClient = WebSocketClient.getInstance({
    onOpen: () => console.log('WebSocket connected'),
    onClose: () => console.log('WebSocket disconnected'),
    onError: (error) => console.error('WebSocket error:', error),
    onMessage: handleWebSocketMessage,
  });
  
  // Handle WebSocket messages
  function handleWebSocketMessage(message: WebSocketMessage) {
    console.log('WebSocket message received:', message);
    
    switch (message.type) {
      case MessageType.AGENT_STATUS:
        // Update agent status
        setAgents(prevAgents => 
          prevAgents.map(agent => 
            agent.id === message.payload.agentId 
              ? { ...agent, status: message.payload.status } 
              : agent
          )
        );
        
        // Add to activity feed
        addActivityEvent({
          id: `activity-${Date.now()}`,
          timestamp: message.timestamp,
          type: 'status',
          source: message.payload.agentId,
          content: `Agent status changed to ${message.payload.status}`,
        });
        break;
        
      case MessageType.AGENT_MESSAGE:
        // Add to activity feed
        addActivityEvent({
          id: `activity-${Date.now()}`,
          timestamp: message.timestamp,
          type: 'message',
          source: message.payload.senderId,
          target: message.payload.recipientId,
          content: message.payload.content,
        });
        break;
        
      case MessageType.THREAD_UPDATE:
        // Refresh threads
        loadThreads();
        
        // Add to activity feed
        addActivityEvent({
          id: `activity-${Date.now()}`,
          timestamp: message.timestamp,
          type: 'system',
          source: 'System',
          content: `Thread ${message.payload.threadId} updated`,
        });
        break;
        
      case MessageType.PROJECT_UPDATE:
        // Refresh projects
        loadProjects();
        
        // Add to activity feed
        addActivityEvent({
          id: `activity-${Date.now()}`,
          timestamp: message.timestamp,
          type: 'system',
          source: 'System',
          content: `Project ${message.payload.projectId} updated`,
        });
        break;
        
      case MessageType.WORKFLOW_UPDATE:
        // Refresh workflows
        loadWorkflows();
        
        // Add to activity feed
        addActivityEvent({
          id: `activity-${Date.now()}`,
          timestamp: message.timestamp,
          type: 'system',
          source: 'System',
          content: `Workflow ${message.payload.workflowId} updated`,
        });
        break;
        
      case MessageType.SYSTEM_NOTIFICATION:
        // Add to activity feed
        addActivityEvent({
          id: `activity-${Date.now()}`,
          timestamp: message.timestamp,
          type: message.payload.level || 'system',
          source: 'System',
          content: message.payload.message,
        });
        break;
        
      default:
        console.log('Unknown message type:', message.type);
    }
  }
  
  // Connect to WebSocket
  const connectWebSocket = () => {
    wsClient.addConnectionStateListener(setWsConnectionState);
    wsClient.connect();
  };
  
  // Disconnect from WebSocket
  const disconnectWebSocket = () => {
    wsClient.removeConnectionStateListener(setWsConnectionState);
    wsClient.disconnect();
  };
  
  // Load agents from API
  const loadAgents = async () => {
    try {
      setIsLoading(true);
      const response = await agentsApi.getAll();
      setAgents(response.data);
      setError(null);
    } catch (err) {
      setError(err as Error);
      console.error('Error loading agents:', err);
    } finally {
      setIsLoading(false);
    }
  };
  
  // Load threads from API
  const loadThreads = async () => {
    try {
      setIsLoading(true);
      const response = await threadsApi.getAll();
      setThreads(response.data);
      setError(null);
    } catch (err) {
      setError(err as Error);
      console.error('Error loading threads:', err);
    } finally {
      setIsLoading(false);
    }
  };
  
  // Load projects from API
  const loadProjects = async () => {
    try {
      setIsLoading(true);
      const response = await projectsApi.getAll();
      setProjects(response.data);
      setError(null);
    } catch (err) {
      setError(err as Error);
      console.error('Error loading projects:', err);
    } finally {
      setIsLoading(false);
    }
  };
  
  // Load workflows from API
  const loadWorkflows = async () => {
    try {
      setIsLoading(true);
      const response = await workflowsApi.getAll();
      setWorkflows(response.data);
      setError(null);
    } catch (err) {
      setError(err as Error);
      console.error('Error loading workflows:', err);
    } finally {
      setIsLoading(false);
    }
  };
  
  // Add activity event
  const addActivityEvent = (event: any) => {
    setActivityEvents(prev => [event, ...prev].slice(0, 100)); // Keep only the latest 100 events
  };
  
  // Load initial data and connect to WebSocket on mount
  useEffect(() => {
    // Load data
    loadAgents();
    loadThreads();
    loadProjects();
    loadWorkflows();
    
    // Connect to WebSocket
    connectWebSocket();
    
    // Cleanup on unmount
    return () => {
      disconnectWebSocket();
    };
  }, []);
  
  // Context value
  const value: AppContextType = {
    agents,
    selectedAgent,
    setSelectedAgent,
    loadAgents,
    
    threads,
    selectedThread,
    setSelectedThread,
    loadThreads,
    
    projects,
    selectedProject,
    setSelectedProject,
    loadProjects,
    
    workflows,
    selectedWorkflow,
    setSelectedWorkflow,
    loadWorkflows,
    
    activityEvents,
    addActivityEvent,
    
    wsConnectionState,
    connectWebSocket,
    disconnectWebSocket,
    
    isLoading,
    error,
  };
  
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

// Custom hook to use the context
export const useAppContext = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};

export default AppContext;
