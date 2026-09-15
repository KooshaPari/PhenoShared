"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState } from "react"
import { io, type Socket } from "socket.io-client"
import { useAuth } from "@/contexts/auth-context"
import { toast } from "@/components/ui/use-toast"

// Socket Context Type
interface SocketContextType {
  socket: Socket | null
  isConnected: boolean
  lastPing: number | null
  reconnect: () => void
  emit: <T>(event: string, data?: any) => Promise<T>
  subscribe: (event: string, callback: (data: any) => void) => () => void
}

// Create Socket Context
const SocketContext = createContext<SocketContextType | undefined>(undefined)

// Socket Provider Component
export function SocketProvider({ children }: { children: React.ReactNode }) {
  // State variables
  const [socket, setSocket] = useState<Socket | null>(null)
  const [isConnected, setIsConnected] = useState<boolean>(false)
  const [lastPing, setLastPing] = useState<number | null>(null)
  const { isAuthenticated, user } = useAuth()

  // Initialize socket connection
  useEffect(() => {
    if (isAuthenticated && user) {
      const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || "https://api.mcp-platform.com"

      const newSocket = io(SOCKET_URL, {
        auth: {
          token: localStorage.getItem("auth_token"),
        },
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
        timeout: 10000,
      })

      setSocket(newSocket)

      // Socket event handlers
      newSocket.on("connect", () => {
        setIsConnected(true)
        console.log("Socket connected")
      })

      newSocket.on("disconnect", (reason) => {
        setIsConnected(false)
        console.log(`Socket disconnected: ${reason}`)

        if (reason === "io server disconnect") {
          // Server disconnected the client, need to reconnect manually
          reconnect()
        }
      })

      newSocket.on("connect_error", (error) => {
        console.error("Socket connection error:", error)
        setIsConnected(false)

        toast({
          title: "Connection Error",
          description: "Unable to connect to the server. Retrying...",
          variant: "destructive",
        })
      })

      newSocket.on("ping", () => {
        setLastPing(Date.now())
      })

      // Clean up on unmount
      return () => {
        newSocket.disconnect()
        setSocket(null)
        setIsConnected(false)
      }
    }
  }, [isAuthenticated, user])

  // Reconnect function
  const reconnect = () => {
    if (socket) {
      socket.connect()
    }
  }

  // Emit function with Promise wrapper
  const emit = <T,>(event: string, data?: any): Promise<T> => {
    return new Promise((resolve, reject) => {
      if (!socket || !isConnected) {
        reject(new Error("Socket not connected"))
        return
      }

      socket.emit(event, data, (response: { error?: string; data?: T }) => {
        if (response.error) {
          reject(new Error(response.error))
        } else {
          resolve(response.data as T)
        }
      })
    })
  }

  // Subscribe function
  const subscribe = (event: string, callback: (data: any) => void) => {
    if (!socket) {
      console.error("Cannot subscribe, socket not initialized")
      return () => {}
    }

    socket.on(event, callback)

    // Return unsubscribe function
    return () => {
      socket.off(event, callback)
    }
  }

  // Context value
  const value: SocketContextType = {
    socket,
    isConnected,
    lastPing,
    reconnect,
    emit,
    subscribe,
  }

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
}

// Socket Hook
export function useSocket(): SocketContextType {
  const context = useContext(SocketContext)

  if (context === undefined) {
    throw new Error("useSocket must be used within a SocketProvider")
  }

  return context
}
