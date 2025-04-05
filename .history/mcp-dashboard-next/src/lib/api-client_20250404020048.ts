/**
 * API Client for connecting to the MCP Server
 */

// Default API configuration
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3002';
const WS_BASE_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8083';

// API Client class
export class ApiClient {
  private baseUrl: string;
  private wsUrl: string;
  private token: string | null = null;
  
  constructor(baseUrl = API_BASE_URL, wsUrl = WS_BASE_URL) {
    this.baseUrl = baseUrl;
    this.wsUrl = wsUrl;
  }
  
  // Set authentication token
  setToken(token: string) {
    this.token = token;
  }
  
  // Clear authentication token
  clearToken() {
    this.token = null;
  }
  
  // Get authentication headers
  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };
    
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    
    return headers;
  }
  
  // Generic fetch method
  private async fetchJson<T>(
    endpoint: string, 
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const response = await fetch(url, {
      ...options,
      headers: this.getHeaders(),
    });
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || `API error: ${response.status}`);
    }
    
    return response.json();
  }
  
  // GET request
  async get<T>(endpoint: string): Promise<T> {
    return this.fetchJson<T>(endpoint);
  }
  
  // POST request
  async post<T>(endpoint: string, data: any): Promise<T> {
    return this.fetchJson<T>(endpoint, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }
  
  // PUT request
  async put<T>(endpoint: string, data: any): Promise<T> {
    return this.fetchJson<T>(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }
  
  // DELETE request
  async delete<T>(endpoint: string): Promise<T> {
    return this.fetchJson<T>(endpoint, {
      method: 'DELETE',
    });
  }
  
  // Connect to WebSocket
  connectWebSocket(onMessage: (data: any) => void, onError?: (error: Event) => void): WebSocket {
    const ws = new WebSocket(this.wsUrl);
    
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        onMessage(data);
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    };
    
    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      if (onError) {
        onError(error);
      }
    };
    
    return ws;
  }
  
  // API Methods
  
  // Agents
  async getAgents() {
    return this.get<any[]>('/api/agents');
  }
  
  async getAgentById(id: string) {
    return this.get<any>(`/api/agents/${id}`);
  }
  
  // Threads
  async getThreads() {
    return this.get<any[]>('/api/threads');
  }
  
  async getThreadById(id: string) {
    return this.get<any>(`/api/threads/${id}`);
  }
  
  // Projects
  async getProjects() {
    return this.get<any[]>('/api/projects');
  }
  
  async getProjectById(id: string) {
    return this.get<any>(`/api/projects/${id}`);
  }
  
  // Workflows
  async getWorkflows() {
    return this.get<any[]>('/api/workflows');
  }
  
  async getWorkflowById(id: string) {
    return this.get<any>(`/api/workflows/${id}`);
  }
  
  // Clients
  async getClients() {
    return this.get<any[]>('/api/clients');
  }
  
  async getClientById(id: string) {
    return this.get<any>(`/api/clients/${id}`);
  }
  
  async launchClient(type: string, options: any = {}) {
    return this.post<any>('/api/clients/launch', { type, ...options });
  }
  
  // Authentication
  async login(username: string, password: string) {
    const response = await this.post<{token: string}>('/api/auth/login', { username, password });
    this.setToken(response.token);
    return response;
  }
  
  async logout() {
    this.clearToken();
    return { success: true };
  }
}

// Create and export a singleton instance
export const apiClient = new ApiClient();

// Export default for convenience
export default apiClient;
