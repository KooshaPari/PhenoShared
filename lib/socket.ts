"use client"

// This is a mock implementation of a WebSocket client
// In a real application, you would use a library like Socket.IO client

import { useEffect, useState } from "react"

type SocketMessage = {
  type: string
  data: any
}

type SocketOptions = {
  url: string
  onOpen?: () => void
  onMessage?: (message: SocketMessage) => void
  onClose?: () => void
  onError?: (error: Event) => void
}

export class SocketClient {
  private socket: WebSocket | null = null
  private url: string
  private onOpen?: () => void
  private onMessage?: (message: SocketMessage) => void
  private onClose?: () => void
  private onError?: (error: Event) => void
  private reconnectAttempts = 0
  private maxReconnectAttempts = 5
  private reconnectTimeout: NodeJS.Timeout | null = null

  constructor(options: SocketOptions) {
    this.url = options.url
    this.onOpen = options.onOpen
    this.onMessage = options.onMessage
    this.onClose = options.onClose
    this.onError = options.onError
  }

  connect() {
    try {
      this.socket = new WebSocket(this.url)

      this.socket.onopen = () => {
        this.reconnectAttempts = 0
        if (this.onOpen) this.onOpen()
      }

      this.socket.onmessage = (event) => {
        if (this.onMessage) {
          try {
            const message = JSON.parse(event.data) as SocketMessage
            this.onMessage(message)
          } catch (error) {
            console.error("Failed to parse WebSocket message:", error)
          }
        }
      }

      this.socket.onclose = () => {
        if (this.onClose) this.onClose()
        this.reconnect()
      }

      this.socket.onerror = (error) => {
        if (this.onError) this.onError(error)
        this.socket?.close()
      }
    } catch (error) {
      console.error("WebSocket connection error:", error)
      this.reconnect()
    }
  }

  private reconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++
      const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000)

      this.reconnectTimeout = setTimeout(() => {
        console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`)
        this.connect()
      }, delay)
    }
  }

  send(type: string, data: any) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ type, data }))
    } else {
      console.error("WebSocket is not connected")
    }
  }

  disconnect() {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout)
    }

    if (this.socket) {
      this.socket.close()
      this.socket = null
    }
  }
}

// Mock implementation for development
export function useMockSocket() {
  const [isConnected, setIsConnected] = useState(false)
  const [messages, setMessages] = useState<SocketMessage[]>([])

  useEffect(() => {
    // Simulate connection after a delay
    const timeout = setTimeout(() => {
      setIsConnected(true)
      console.log("Mock WebSocket connected")
    }, 1000)

    return () => clearTimeout(timeout)
  }, [])

  const sendMessage = (type: string, data: any) => {
    console.log("Mock WebSocket sending message:", { type, data })

    // Simulate receiving a response
    setTimeout(() => {
      const newMessage = {
        type: `${type}_response`,
        data: { ...data, timestamp: new Date().toISOString() },
      }
      setMessages((prev) => [...prev, newMessage])
    }, 500)
  }

  return {
    isConnected,
    messages,
    sendMessage,
  }
}
