"use client"

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import webSocketService, { ConnectionStatus } from '@/lib/websocket'
import jarvisAPI, { JarvisMessage, JarvisToolCall, JarvisToolResult } from '@/lib/jarvis-api'
import { useToast } from '@/components/ui/use-toast'

// Define the context type
interface JarvisContextType {
  messages: JarvisMessage[]
  isConnected: boolean
  isLoading: boolean
  isStreaming: boolean
  streamedText: string
  currentModel: string
  availableModels: string[]
  sendMessage: (message: string) => Promise<void>
  setModel: (model: string) => Promise<void>
  clearMessages: () => void
}

// Create the context with a default value
const JarvisContext = createContext<JarvisContextType | undefined>(undefined)

// Provider component
export function JarvisProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<JarvisMessage[]>([
    {
      id: "1",
      content: "Hello! I'm Jarvis, your AI assistant. How can I help you today?",
      role: "assistant",
      timestamp: new Date(Date.now() - 60000),
      type: "text",
    },
  ])
  const [isConnected, setIsConnected] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamedText, setStreamedText] = useState("")
  const [currentModel, setCurrentModel] = useState("gpt-4o")
  const { toast } = useToast()

  // Connect to WebSocket on component mount
  useEffect(() => {
    // Connect to WebSocket server
    webSocketService.connect()

    // Set up event listeners
    const handleStatusChange = (status: ConnectionStatus) => {
      setIsConnected(status === ConnectionStatus.CONNECTED)
      
      if (status === ConnectionStatus.CONNECTED) {
        toast({
          title: "Connected to Jarvis",
          description: "You are now connected to the Jarvis AI assistant.",
        })
      } else if (status === ConnectionStatus.DISCONNECTED || status === ConnectionStatus.ERROR) {
        toast({
          title: "Disconnected from Jarvis",
          description: "Connection to Jarvis has been lost. Attempting to reconnect...",
          variant: "destructive",
        })
      }
    }

    // Handle Jarvis message received
    const handleJarvisMessage = (message: JarvisMessage) => {
      setMessages((prev) => [...prev, message])
      setIsLoading(false)
    }

    // Handle Jarvis tool call
    const handleJarvisToolCall = (toolCall: JarvisToolCall) => {
      const toolCallMessage: JarvisMessage = {
        id: Date.now().toString(),
        content: `Calling tool: ${toolCall.name}`,
        role: "assistant",
        timestamp: new Date(),
        type: "system",
        metadata: {
          toolCall
        }
      }
      setMessages((prev) => [...prev, toolCallMessage])
    }

    // Handle Jarvis tool result
    const handleJarvisToolResult = (toolResult: JarvisToolResult) => {
      const toolResultMessage: JarvisMessage = {
        id: Date.now().toString(),
        content: `Tool result: ${JSON.stringify(toolResult.result)}`,
        role: "tool",
        timestamp: new Date(),
        type: "system",
        metadata: {
          toolResult
        }
      }
      setMessages((prev) => [...prev, toolResultMessage])
    }

    // Handle Jarvis stream start
    const handleJarvisStreamStart = () => {
      setIsStreaming(true)
      setStreamedText("")
    }

    // Handle Jarvis stream token
    const handleJarvisStreamToken = (data: { token: string }) => {
      setStreamedText((prev) => prev + data.token)
    }

    // Handle Jarvis stream end
    const handleJarvisStreamEnd = () => {
      // Add the complete streamed message
      const streamedMessage: JarvisMessage = {
        id: Date.now().toString(),
        content: streamedText,
        role: "assistant",
        timestamp: new Date(),
        type: "text",
      }
      setMessages((prev) => [...prev, streamedMessage])
      setIsStreaming(false)
      setStreamedText("")
      setIsLoading(false)
    }

    // Handle Jarvis error
    const handleJarvisError = (data: { error: string }) => {
      toast({
        title: "Error",
        description: data.error,
        variant: "destructive",
      })
      setIsLoading(false)
      setIsStreaming(false)
    }

    // Register event listeners
    webSocketService.on('status_change', handleStatusChange)
    webSocketService.on('jarvis_message_received', handleJarvisMessage)
    webSocketService.on('jarvis_tool_call_received', handleJarvisToolCall)
    webSocketService.on('jarvis_tool_result_received', handleJarvisToolResult)
    webSocketService.on('jarvis_stream_start_received', handleJarvisStreamStart)
    webSocketService.on('jarvis_stream_token_received', handleJarvisStreamToken)
    webSocketService.on('jarvis_stream_end_received', handleJarvisStreamEnd)
    webSocketService.on('jarvis_error_received', handleJarvisError)

    // Clean up event listeners on unmount
    return () => {
      webSocketService.removeListener('status_change', handleStatusChange)
      webSocketService.removeListener('jarvis_message_received', handleJarvisMessage)
      webSocketService.removeListener('jarvis_tool_call_received', handleJarvisToolCall)
      webSocketService.removeListener('jarvis_tool_result_received', handleJarvisToolResult)
      webSocketService.removeListener('jarvis_stream_start_received', handleJarvisStreamStart)
      webSocketService.removeListener('jarvis_stream_token_received', handleJarvisStreamToken)
      webSocketService.removeListener('jarvis_stream_end_received', handleJarvisStreamEnd)
      webSocketService.removeListener('jarvis_error_received', handleJarvisError)
      webSocketService.disconnect()
    }
  }, [toast])

  // Send a message to Jarvis
  const sendMessage = async (message: string) => {
    if (!message.trim()) return

    // Add user message
    const userMessage: JarvisMessage = {
      id: Date.now().toString(),
      content: message,
      role: "user",
      timestamp: new Date(),
      type: "text",
    }

    setMessages((prev) => [...prev, userMessage])
    setIsLoading(true)

    try {
      // Send message to Jarvis
      await jarvisAPI.sendMessage(message, { stream: true })
    } catch (error) {
      console.error('Error sending message:', error)
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive",
      })
      setIsLoading(false)
    }
  }

  // Set the current model
  const setModelAsync = async (model: string) => {
    try {
      await jarvisAPI.setModel(model)
      setCurrentModel(model)
      toast({
        title: "Model Changed",
        description: `Now using ${model}`,
      })
    } catch (error) {
      console.error('Error setting model:', error)
      toast({
        title: "Error",
        description: "Failed to change model. Please try again.",
        variant: "destructive",
      })
    }
  }

  // Clear all messages
  const clearMessages = () => {
    setMessages([
      {
        id: Date.now().toString(),
        content: "Hello! I'm Jarvis, your AI assistant. How can I help you today?",
        role: "assistant",
        timestamp: new Date(),
        type: "text",
      },
    ])
  }

  // Context value
  const value: JarvisContextType = {
    messages,
    isConnected,
    isLoading,
    isStreaming,
    streamedText,
    currentModel,
    availableModels: jarvisAPI.getAvailableModels(),
    sendMessage,
    setModel: setModelAsync,
    clearMessages,
  }

  return <JarvisContext.Provider value={value}>{children}</JarvisContext.Provider>
}

// Custom hook to use the Jarvis context
export function useJarvis() {
  const context = useContext(JarvisContext)
  if (context === undefined) {
    throw new Error('useJarvis must be used within a JarvisProvider')
  }
  return context
}
