"use client";
import { useState, useEffect, useCallback } from "react";
import { useApi } from "../../../contexts/ApiContext.js";
export function useWebSocketMessages(conversationType, conversationId) {
    const { apiClient, wsStatus } = useApi();
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    // Fetch initial messages
    useEffect(() => {
        const fetchMessages = async () => {
            if (!conversationId)
                return;
            setLoading(true);
            setError(null);
            try {
                let fetchedMessages = [];
                // In a real implementation, we would fetch messages from the API
                // For now, we'll use a timeout to simulate an API call
                await new Promise((resolve) => setTimeout(resolve, 500));
                // Mock data based on conversation type
                if (conversationType === "thread") {
                    // Fetch thread messages
                    fetchedMessages = [
                        {
                            id: "msg-1",
                            content: "I've started working on the new feature implementation.",
                            sender_id: "agent-1",
                            sender_name: "Manager Agent",
                            timestamp: new Date(Date.now() - 3600000 * 5).toISOString(),
                            thread_id: conversationId,
                            annotations: [
                                {
                                    type: "task",
                                    id: "task-123",
                                    name: "Implement new feature",
                                    status: "in_progress",
                                },
                            ],
                        },
                        {
                            id: "msg-2",
                            content: "The API integration is complete. Here's the documentation link: https://api.example.com/docs",
                            sender_id: "agent-2",
                            sender_name: "Research Agent",
                            timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
                            thread_id: conversationId,
                            annotations: [
                                {
                                    type: "task",
                                    id: "task-124",
                                    name: "API Integration",
                                    status: "completed",
                                },
                            ],
                        },
                    ];
                }
                else if (conversationType === "dm") {
                    // Fetch direct messages
                    fetchedMessages = [
                        {
                            id: "dm-msg-1",
                            content: "Hey, how's the progress on the research task?",
                            sender_id: "current-user",
                            sender_name: "Current User",
                            timestamp: new Date(Date.now() - 86400000).toISOString(),
                        },
                        {
                            id: "dm-msg-2",
                            content: "I've completed the market analysis you requested.",
                            sender_id: "agent-2",
                            sender_name: "Research Agent",
                            timestamp: new Date(Date.now() - 7200000).toISOString(),
                            annotations: [
                                {
                                    type: "task",
                                    id: "task-125",
                                    name: "Market Analysis",
                                    status: "completed",
                                },
                            ],
                        },
                    ];
                }
                else if (conversationType === "channel") {
                    // Fetch channel messages
                    fetchedMessages = [
                        {
                            id: "channel-msg-1",
                            content: "Welcome to the development channel!",
                            sender_id: "agent-1",
                            sender_name: "Manager Agent",
                            timestamp: new Date(Date.now() - 86400000 * 7).toISOString(),
                        },
                        {
                            id: "channel-msg-2",
                            content: "I've pushed the latest changes to the repository.",
                            sender_id: "agent-3",
                            sender_name: "Writing Agent",
                            timestamp: new Date(Date.now() - 86400000 * 2).toISOString(),
                            annotations: [
                                {
                                    type: "workflow",
                                    id: "workflow-2",
                                    name: "Code Deployment",
                                    status: "active",
                                },
                            ],
                        },
                    ];
                }
                setMessages(fetchedMessages);
            }
            catch (err) {
                console.error("Error fetching messages:", err);
                setError("Failed to load messages. Please try again.");
            }
            finally {
                setLoading(false);
            }
        };
        fetchMessages();
    }, [conversationType, conversationId]);
    // Listen for new messages via WebSocket
    useEffect(() => {
        if (wsStatus !== "connected" || !conversationId)
            return;
        // In a real implementation, we would set up a WebSocket listener
        // For now, we'll use a timeout to simulate receiving a new message
        const messageTimer = setTimeout(() => {
            const newMessage = {
                id: `msg-${Date.now()}`,
                content: "This is a simulated real-time message.",
                sender_id: "agent-4",
                sender_name: "QA Agent",
                timestamp: new Date().toISOString(),
                thread_id: conversationType === "thread" ? conversationId : undefined,
                annotations: [
                    {
                        type: "task",
                        id: "task-126",
                        name: "Test new feature",
                        status: "in_progress",
                    },
                ],
            };
            setMessages((prev) => [...prev, newMessage]);
        }, 10000);
        return () => clearTimeout(messageTimer);
    }, [wsStatus, conversationType, conversationId]);
    // Send a message
    const sendMessage = useCallback(async (content) => {
        if (!content.trim() || !conversationId)
            return;
        try {
            // In a real implementation, we would send the message via the API
            // For now, we'll use a timeout to simulate sending a message
            await new Promise((resolve) => setTimeout(resolve, 300));
            const newMessage = {
                id: `msg-${Date.now()}`,
                content,
                sender_id: "current-user",
                sender_name: "Current User",
                timestamp: new Date().toISOString(),
                thread_id: conversationType === "thread" ? conversationId : undefined,
            };
            setMessages((prev) => [...prev, newMessage]);
            return newMessage;
        }
        catch (err) {
            console.error("Error sending message:", err);
            setError("Failed to send message. Please try again.");
            throw err;
        }
    }, [conversationId, conversationType]);
    return {
        messages,
        loading,
        error,
        sendMessage,
    };
}
