// Authentication utilities

import { authApi } from './api';

// Token storage keys
const TOKEN_KEY = 'mcp_token';
const USER_KEY = 'mcp_user';

// User interface
export interface User {
  id: string;
  username: string;
  email: string;
  role: string;
  createdAt: string;
}

// Authentication service
export const AuthService = {
  // Login user
  login: async (username: string, password: string): Promise<User> => {
    try {
      const response = await authApi.login({ username, password });
      const { token, user } = response.data;
      
      // Store token and user in localStorage
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      
      return user;
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  },
  
  // Register user
  register: async (userData: any): Promise<User> => {
    try {
      const response = await authApi.register(userData);
      const { token, user } = response.data;
      
      // Store token and user in localStorage
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      
      return user;
    } catch (error) {
      console.error('Registration error:', error);
      throw error;
    }
  },
  
  // Logout user
  logout: async (): Promise<void> => {
    try {
      // Call logout API
      await authApi.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Clear localStorage
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
  },
  
  // Get current user
  getCurrentUser: (): User | null => {
    if (typeof window === 'undefined') {
      return null;
    }
    
    const userJson = localStorage.getItem(USER_KEY);
    if (!userJson) {
      return null;
    }
    
    try {
      return JSON.parse(userJson);
    } catch (error) {
      console.error('Error parsing user JSON:', error);
      return null;
    }
  },
  
  // Get token
  getToken: (): string | null => {
    if (typeof window === 'undefined') {
      return null;
    }
    
    return localStorage.getItem(TOKEN_KEY);
  },
  
  // Check if user is authenticated
  isAuthenticated: (): boolean => {
    return !!AuthService.getToken();
  },
  
  // Refresh user data
  refreshUserData: async (): Promise<User | null> => {
    try {
      const response = await authApi.getCurrentUser();
      const user = response.data;
      
      // Update user in localStorage
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      
      return user;
    } catch (error) {
      console.error('Error refreshing user data:', error);
      return null;
    }
  },
};

export default AuthService;
