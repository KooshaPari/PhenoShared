"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { api } from "@/lib/api"
import { toast } from "@/components/ui/use-toast"

// Types
export interface User {
  id: string
  name: string
  email: string
  role: "admin" | "user" | "viewer"
  status: "active" | "inactive" | "pending"
  avatar?: string
  createdAt: string
  updatedAt: string
  lastLoginAt?: string
  settings?: UserSettings
}

export interface UserSettings {
  theme: "light" | "dark" | "system"
  notifications: {
    email: boolean
    push: boolean
    inApp: boolean
  }
  language: string
  timezone: string
  dashboardLayout?: Record<string, any>
}

export interface PasswordUpdateData {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

export interface NotificationSettings {
  email: boolean
  push: boolean
  inApp: boolean
  digestFrequency: "never" | "daily" | "weekly"
  categories: {
    system: boolean
    agents: boolean
    workflows: boolean
    security: boolean
  }
}

export interface LoginCredentials {
  email: string
  password: string
  rememberMe?: boolean
}

export interface RegisterData {
  name: string
  email: string
  password: string
  confirmPassword: string
}

export interface AuthResponse {
  user: User
  token: string
  refreshToken: string
  expiresAt: number
}

export interface ResetPasswordData {
  token: string
  password: string
  confirmPassword: string
}

// Auth Context Type
interface AuthContextType {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (credentials: LoginCredentials) => Promise<void>
  register: (data: RegisterData) => Promise<void>
  logout: () => Promise<void>
  updateProfile: (data: Partial<User>) => Promise<void>
  updatePassword: (data: PasswordUpdateData) => Promise<void>
  forgotPassword: (email: string) => Promise<void>
  resetPassword: (data: ResetPasswordData) => Promise<void>
  refreshAuth: () => Promise<void>
}

// Create Auth Context
const AuthContext = createContext<AuthContextType | undefined>(undefined)

// Auth Provider Component
export function AuthProvider({ children }: { children: React.ReactNode }) {
  // State variables
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false)
  const router = useRouter()

  // Initialize auth state
  useEffect(() => {
    const initAuth = async () => {
      try {
        const token = localStorage.getItem("auth_token")

        if (token) {
          await refreshAuth()
        } else {
          setIsLoading(false)
        }
      } catch (error) {
        console.error("Auth initialization error:", error)
        setIsLoading(false)
      }
    }

    initAuth()
  }, [])

  // Set up token refresh interval
  useEffect(() => {
    if (isAuthenticated) {
      const refreshInterval = setInterval(
        () => {
          refreshAuth()
        },
        15 * 60 * 1000,
      ) // Refresh every 15 minutes

      return () => clearInterval(refreshInterval)
    }
  }, [isAuthenticated])

  // Login function
  const login = async (credentials: LoginCredentials) => {
    setIsLoading(true)

    try {
      const response = await api.auth.login(credentials)

      localStorage.setItem("auth_token", response.token)
      localStorage.setItem("refresh_token", response.refreshToken)

      if (credentials.rememberMe) {
        localStorage.setItem("remember_me", "true")
      }

      setUser(response.user)
      setIsAuthenticated(true)

      toast({
        title: "Login Successful",
        description: `Welcome back, ${response.user.name}!`,
      })

      router.push("/")
    } catch (error) {
      console.error("Login error:", error)
      toast({
        title: "Login Failed",
        description: error instanceof Error ? error.message : "An error occurred during login",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  // Register function
  const register = async (data: RegisterData) => {
    setIsLoading(true)

    try {
      const response = await api.auth.register(data)

      localStorage.setItem("auth_token", response.token)
      localStorage.setItem("refresh_token", response.refreshToken)

      setUser(response.user)
      setIsAuthenticated(true)

      toast({
        title: "Registration Successful",
        description: `Welcome, ${response.user.name}!`,
      })

      router.push("/")
    } catch (error) {
      console.error("Registration error:", error)
      toast({
        title: "Registration Failed",
        description: error instanceof Error ? error.message : "An error occurred during registration",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  // Logout function
  const logout = async () => {
    setIsLoading(true)

    try {
      await api.auth.logout()
    } catch (error) {
      console.error("Logout error:", error)
    } finally {
      localStorage.removeItem("auth_token")
      localStorage.removeItem("refresh_token")
      localStorage.removeItem("remember_me")

      setUser(null)
      setIsAuthenticated(false)
      setIsLoading(false)

      router.push("/login")
    }
  }

  // Update profile function
  const updateProfile = async (data: Partial<User>) => {
    setIsLoading(true)

    try {
      const updatedUser = await api.user.updateProfile(data)

      setUser(updatedUser)

      toast({
        title: "Profile Updated",
        description: "Your profile has been updated successfully",
      })
    } catch (error) {
      console.error("Profile update error:", error)
      toast({
        title: "Profile Update Failed",
        description: error instanceof Error ? error.message : "An error occurred while updating your profile",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  // Update password function
  const updatePassword = async (data: PasswordUpdateData) => {
    setIsLoading(true)

    try {
      await api.user.updatePassword(data)

      toast({
        title: "Password Updated",
        description: "Your password has been updated successfully",
      })
    } catch (error) {
      console.error("Password update error:", error)
      toast({
        title: "Password Update Failed",
        description: error instanceof Error ? error.message : "An error occurred while updating your password",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  // Forgot password function
  const forgotPassword = async (email: string) => {
    setIsLoading(true)

    try {
      await api.auth.forgotPassword(email)

      toast({
        title: "Password Reset Email Sent",
        description: "Check your email for instructions to reset your password",
      })
    } catch (error) {
      console.error("Forgot password error:", error)
      toast({
        title: "Password Reset Failed",
        description:
          error instanceof Error ? error.message : "An error occurred while sending the password reset email",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  // Reset password function
  const resetPassword = async (data: ResetPasswordData) => {
    setIsLoading(true)

    try {
      await api.auth.resetPassword(data)

      toast({
        title: "Password Reset Successful",
        description: "Your password has been reset successfully. You can now log in with your new password.",
      })

      router.push("/login")
    } catch (error) {
      console.error("Reset password error:", error)
      toast({
        title: "Password Reset Failed",
        description: error instanceof Error ? error.message : "An error occurred while resetting your password",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  // Refresh auth function
  const refreshAuth = async () => {
    try {
      const response = await api.auth.refreshToken()

      localStorage.setItem("auth_token", response.token)
      localStorage.setItem("refresh_token", response.refreshToken)

      setUser(response.user)
      setIsAuthenticated(true)
    } catch (error) {
      console.error("Auth refresh error:", error)

      // Clear auth data on refresh failure
      localStorage.removeItem("auth_token")
      localStorage.removeItem("refresh_token")

      setUser(null)
      setIsAuthenticated(false)
      setIsLoading(false)

      // Only redirect to login if not already there
      if (window.location.pathname !== "/login") {
        router.push("/login")
      }
    } finally {
      setIsLoading(false)
    }
  }

  // Context value
  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated,
    login,
    register,
    logout,
    updateProfile,
    updatePassword,
    forgotPassword,
    resetPassword,
    refreshAuth,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// Auth Hook
export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)

  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }

  return context
}
