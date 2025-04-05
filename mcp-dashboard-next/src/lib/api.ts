// API client for interacting with the MCP backend

import axios from "axios";

// Mock data for development when API is not available
import { mockData } from "./mockData";

// Flag to use mock data (set to true for development without backend)
const USE_MOCK_DATA = true;

// Create axios instance with default config
const api = axios.create({
	baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api",
	timeout: 10000,
	headers: {
		"Content-Type": "application/json",
	},
});

// Add request interceptor for authentication
api.interceptors.request.use(
	(config) => {
		// Get token from localStorage in client-side
		if (typeof window !== "undefined") {
			const token = localStorage.getItem("mcp_token");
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
				if (typeof window !== "undefined") {
					localStorage.removeItem("mcp_token");
					window.location.href = "/login";
				}
			}

			// Handle other status codes
			console.error("API Error:", error.response.data);
		} else if (error.request) {
			// Request made but no response received
			console.error("Network Error:", error.request);

			// If we're using mock data, don't propagate the error
			if (USE_MOCK_DATA) {
				console.info("Using mock data instead");
				// Return a mock response based on the request URL
				return Promise.resolve({ data: getMockDataForRequest(error.config) });
			}
		} else {
			// Something else happened
			console.error("Error:", error.message);
		}

		return Promise.reject(error);
	}
);

// Helper function to get mock data based on the request
function getMockDataForRequest(config: any) {
	const url = config.url;

	// Extract the endpoint from the URL
	const endpoint = url.split("/").pop();

	// Return appropriate mock data based on the endpoint
	if (url.includes("/agents")) {
		return mockData.agents;
	} else if (url.includes("/threads")) {
		return mockData.threads;
	} else if (url.includes("/projects")) {
		return mockData.projects;
	} else if (url.includes("/workflows")) {
		return mockData.workflows;
	} else if (url.includes("/analytics/performance")) {
		return mockData.performance;
	} else if (url.includes("/analytics/agents")) {
		return mockData.agentPerformance;
	} else if (url.includes("/analytics/resources")) {
		return mockData.resourceUsage;
	} else if (url.includes("/settings")) {
		return mockData.settings;
	} else if (url.includes("/auth/me")) {
		return mockData.currentUser;
	}

	// Default fallback
	return {};
}

// Wrapper function to handle mock data
const withMockFallback = (apiCall: () => Promise<any>, mockResponse: any) => {
	if (USE_MOCK_DATA) {
		console.info("Using mock data");
		return Promise.resolve({ data: mockResponse });
	}
	return apiCall();
};

// API endpoints with mock data fallbacks
export const agentsApi = {
	getAll: () => withMockFallback(api.get.bind(api, "/agents"), mockData.agents),
	getById: (id: string) =>
		withMockFallback(
			api.get.bind(api, `/agents/${id}`),
			mockData.agents.find((a) => a.id === id) || {}
		),
	create: (data: Record<string, unknown>) =>
		withMockFallback(api.post.bind(api, "/agents", data), {
			...data,
			id: `agent-${Date.now()}`,
		}),
	update: (id: string, data: Record<string, unknown>) =>
		withMockFallback(api.put.bind(api, `/agents/${id}`, data), { ...data, id }),
	delete: (id: string) =>
		withMockFallback(api.delete.bind(api, `/agents/${id}`), { success: true }),
	getStatus: (id: string) =>
		withMockFallback(api.get.bind(api, `/agents/${id}/status`), {
			status: mockData.agents.find((a) => a.id === id)?.status || "unknown",
		}),
	setStatus: (id: string, status: string) =>
		withMockFallback(api.put.bind(api, `/agents/${id}/status`, { status }), {
			id,
			status,
		}),
};

export const threadsApi = {
	getAll: () =>
		withMockFallback(api.get.bind(api, "/threads"), mockData.threads),
	getById: (id: string) =>
		withMockFallback(
			api.get.bind(api, `/threads/${id}`),
			mockData.threads.find((t) => t.id === id) || {}
		),
	create: (data: Record<string, unknown>) =>
		withMockFallback(api.post.bind(api, "/threads", data), {
			...data,
			id: `thread-${Date.now()}`,
		}),
	addMessage: (threadId: string, message: Record<string, unknown>) =>
		withMockFallback(
			api.post.bind(api, `/threads/${threadId}/messages`, message),
			{ threadId, message, id: `msg-${Date.now()}` }
		),
	getMessages: (threadId: string) =>
		withMockFallback(api.get.bind(api, `/threads/${threadId}/messages`), []),
};

export const projectsApi = {
	getAll: () =>
		withMockFallback(api.get.bind(api, "/projects"), mockData.projects),
	getById: (id: string) =>
		withMockFallback(
			api.get.bind(api, `/projects/${id}`),
			mockData.projects.find((p) => p.id === id) || {}
		),
	create: (data: Record<string, unknown>) =>
		withMockFallback(api.post.bind(api, "/projects", data), {
			...data,
			id: `project-${Date.now()}`,
		}),
	update: (id: string, data: Record<string, unknown>) =>
		withMockFallback(api.put.bind(api, `/projects/${id}`, data), {
			...data,
			id,
		}),
	delete: (id: string) =>
		withMockFallback(api.delete.bind(api, `/projects/${id}`), {
			success: true,
		}),
	getTasks: (projectId: string) =>
		withMockFallback(api.get.bind(api, `/projects/${projectId}/tasks`), []),
};

export const workflowsApi = {
	getAll: () =>
		withMockFallback(api.get.bind(api, "/workflows"), mockData.workflows),
	getById: (id: string) =>
		withMockFallback(
			api.get.bind(api, `/workflows/${id}`),
			mockData.workflows.find((w) => w.id === id) || {}
		),
	create: (data: Record<string, unknown>) =>
		withMockFallback(api.post.bind(api, "/workflows", data), {
			...data,
			id: `workflow-${Date.now()}`,
		}),
	update: (id: string, data: Record<string, unknown>) =>
		withMockFallback(api.put.bind(api, `/workflows/${id}`, data), {
			...data,
			id,
		}),
	delete: (id: string) =>
		withMockFallback(api.delete.bind(api, `/workflows/${id}`), {
			success: true,
		}),
	execute: (id: string) =>
		withMockFallback(api.post.bind(api, `/workflows/${id}/execute`), {
			id,
			status: "running",
		}),
	pause: (id: string) =>
		withMockFallback(api.post.bind(api, `/workflows/${id}/pause`), {
			id,
			status: "paused",
		}),
	resume: (id: string) =>
		withMockFallback(api.post.bind(api, `/workflows/${id}/resume`), {
			id,
			status: "running",
		}),
	reset: (id: string) =>
		withMockFallback(api.post.bind(api, `/workflows/${id}/reset`), {
			id,
			status: "pending",
		}),
};

export const analyticsApi = {
	getPerformance: (timeRange: string) =>
		withMockFallback(
			api.get.bind(api, `/analytics/performance?timeRange=${timeRange}`),
			mockData.performance
		),
	getAgentPerformance: () =>
		withMockFallback(
			api.get.bind(api, "/analytics/agents"),
			mockData.agentPerformance
		),
	getResourceUsage: () =>
		withMockFallback(
			api.get.bind(api, "/analytics/resources"),
			mockData.resourceUsage
		),
};

export const settingsApi = {
	getAll: () =>
		withMockFallback(api.get.bind(api, "/settings"), mockData.settings),
	update: (data: Record<string, unknown>) =>
		withMockFallback(api.put.bind(api, "/settings", data), {
			...mockData.settings,
			...data,
		}),
	testConnection: (type: string, config: Record<string, unknown>) =>
		withMockFallback(
			api.post.bind(api, `/settings/test-connection/${type}`, config),
			{ success: true, message: `Successfully connected to ${type}` }
		),
};

export const authApi = {
	login: (credentials: { username: string; password: string }) =>
		withMockFallback(api.post.bind(api, "/auth/login", credentials), {
			token: "mock-token",
			user: mockData.currentUser,
		}),
	register: (userData: Record<string, unknown>) =>
		withMockFallback(api.post.bind(api, "/auth/register", userData), {
			token: "mock-token",
			user: { ...mockData.currentUser, ...userData },
		}),
	logout: () =>
		withMockFallback(api.post.bind(api, "/auth/logout"), { success: true }),
	getCurrentUser: () =>
		withMockFallback(api.get.bind(api, "/auth/me"), mockData.currentUser),
};

export default api;
