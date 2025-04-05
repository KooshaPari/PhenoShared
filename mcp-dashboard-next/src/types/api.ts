/**
 * API Types for MCP Dashboard
 */

// Agent Types
export interface Agent {
  id: string;
  name: string;
  type: string;
  status: "online" | "offline" | "busy";
  capabilities: string[];
  description?: string;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
  last_active?: string;
  metadata?: Record<string, any>;
}

// Thread Types
export interface Thread {
  id: string;
  title: string;
  description?: string;
  status: "active" | "archived" | "completed";
  created_at: string;
  updated_at: string;
  created_by: string;
  participants: string[];
  message_count: number;
  last_message_at?: string;
  metadata?: Record<string, any>;
}

// Message Types
export interface Message {
  id: string;
  thread_id: string;
  content: string;
  sender_id: string;
  sender_name: string;
  timestamp: string;
  parent_id?: string;
  annotations?: Annotation[];
  metadata?: Record<string, any>;
}

export interface Annotation {
  type: "task" | "workflow" | "project" | "agent";
  id: string;
  name: string;
  status?: string;
}

// Project Types
export interface Project {
  id: string;
  name: string;
  description?: string;
  status: "planning" | "in_progress" | "completed" | "on_hold";
  created_at: string;
  updated_at: string;
  created_by: string;
  team_members: string[];
  tasks_count: {
    total: number;
    completed: number;
  };
  deadline?: string;
  metadata?: Record<string, any>;
}

// Workflow Types
export interface Workflow {
  id: string;
  name: string;
  description?: string;
  status: "active" | "inactive" | "completed";
  created_at: string;
  updated_at: string;
  created_by: string;
  steps: WorkflowStep[];
  current_step?: number;
  metadata?: Record<string, any>;
}

export interface WorkflowStep {
  id: string;
  name: string;
  description?: string;
  status: "pending" | "in_progress" | "completed" | "failed";
  assigned_to?: string;
  dependencies?: string[];
  created_at: string;
  updated_at: string;
  completed_at?: string;
}

// Client Types
export interface Client {
  id: string;
  name: string;
  description?: string;
  contact_info: {
    email?: string;
    phone?: string;
    address?: string;
  };
  created_at: string;
  updated_at: string;
  projects: string[];
  metadata?: Record<string, any>;
}

// Dashboard Types
export interface DashboardStats {
  agents: {
    total: number;
    online: number;
    busy: number;
  };
  projects: {
    total: number;
    in_progress: number;
    completed: number;
  };
  tasks: {
    total: number;
    completed: number;
    overdue: number;
  };
  messages: {
    total: number;
    today: number;
  };
}

// System Status Types
export interface SystemStatus {
  status: "operational" | "degraded" | "maintenance" | "outage";
  components: {
    api: "operational" | "degraded" | "maintenance" | "outage";
    websocket: "operational" | "degraded" | "maintenance" | "outage";
    database: "operational" | "degraded" | "maintenance" | "outage";
  };
  uptime: number; // in seconds
  last_updated: string;
}
