// API client for interacting with the MCP backend

import axios from 'axios';

// Create axios instance with default config
const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor for authentication
api.interceptors.request.use(
  (config) => {
    // Get token from localStorage in client-side
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('mcp_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Handle common errors
    if (error.response) {
      // Unauthorized - clear token and redirect to login
      if (error.response.status === 401) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('mcp_token');
          window.location.href = '/login';
        }
      }
      
      // Handle other status codes
      console.error('API Error:', error.response.data);
    } else if (error.request) {
      // Request made but no response received
      console.error('Network Error:', error.request);
    } else {
      // Something else happened
      console.error('Error:', error.message);
    }
    
    return Promise.reject(error);
  }
);

// API endpoints
export const agentsApi = {
  getAll: () => api.get('/agents'),
  getById: (id: string) => api.get(`/agents/${id}`),
  create: (data: any) => api.post('/agents', data),
  update: (id: string, data: any) => api.put(`/agents/${id}`, data),
  delete: (id: string) => api.delete(`/agents/${id}`),
  getStatus: (id: string) => api.get(`/agents/${id}/status`),
  setStatus: (id: string, status: string) => api.put(`/agents/${id}/status`, { status }),
};

export const threadsApi = {
  getAll: () => api.get('/threads'),
  getById: (id: string) => api.get(`/threads/${id}`),
  create: (data: any) => api.post('/threads', data),
  addMessage: (threadId: string, message: any) => api.post(`/threads/${threadId}/messages`, message),
  getMessages: (threadId: string) => api.get(`/threads/${threadId}/messages`),
};

export const projectsApi = {
  getAll: () => api.get('/projects'),
  getById: (id: string) => api.get(`/projects/${id}`),
  create: (data: any) => api.post('/projects', data),
  update: (id: string, data: any) => api.put(`/projects/${id}`, data),
  delete: (id: string) => api.delete(`/projects/${id}`),
  getTasks: (projectId: string) => api.get(`/projects/${projectId}/tasks`),
};

export const workflowsApi = {
  getAll: () => api.get('/workflows'),
  getById: (id: string) => api.get(`/workflows/${id}`),
  create: (data: any) => api.post('/workflows', data),
  update: (id: string, data: any) => api.put(`/workflows/${id}`, data),
  delete: (id: string) => api.delete(`/workflows/${id}`),
  execute: (id: string) => api.post(`/workflows/${id}/execute`),
  pause: (id: string) => api.post(`/workflows/${id}/pause`),
  resume: (id: string) => api.post(`/workflows/${id}/resume`),
  reset: (id: string) => api.post(`/workflows/${id}/reset`),
};

export const analyticsApi = {
  getPerformance: (timeRange: string) => api.get(`/analytics/performance?timeRange=${timeRange}`),
  getAgentPerformance: () => api.get('/analytics/agents'),
  getResourceUsage: () => api.get('/analytics/resources'),
};

export const settingsApi = {
  getAll: () => api.get('/settings'),
  update: (data: any) => api.put('/settings', data),
  testConnection: (type: string, config: any) => api.post(`/settings/test-connection/${type}`, config),
};

export const authApi = {
  login: (credentials: { username: string; password: string }) => 
    api.post('/auth/login', credentials),
  register: (userData: any) => api.post('/auth/register', userData),
  logout: () => api.post('/auth/logout'),
  getCurrentUser: () => api.get('/auth/me'),
};

export default api;
