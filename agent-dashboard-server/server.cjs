#!/usr/bin/env node

// Simple CommonJS version of the server, without MCP SDK dependence
const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');

// --- Configuration ---
const TEAM_COMMS_DB_PATH = '/Users/kooshapari/temp-PRODVERCEL/mcp_official-2/db.json';
const WEB_SERVER_PORT = process.env.PORT || 3000; 

// A stripped down version that avoids the SDK imports
class AgentDashboardServer {
    constructor() {
        // Initialize Express App
        this.expressApp = express();
        this.setupExpressRoutes();
    }

    // Load the DB file directly with fs instead of using lowdb
    async readDb() {
        try {
            const data = fs.readFileSync(TEAM_COMMS_DB_PATH, 'utf8');
            return JSON.parse(data) || { agents: [], messages: [], threads: [] };
        } catch (error) {
            console.error(`Error reading database file: ${error.message}`);
            return { agents: [], messages: [], threads: [] };
        }
    }

    // --- Express Route Handlers ---
    setupExpressRoutes() {
        this.expressApp.use(express.json()); 
        this.expressApp.use(express.static(path.join(__dirname, 'public'))); 

        // API endpoint to get dashboard data
        this.expressApp.get('/api/dashboard-data', async (req, res) => {
            try {
                const data = await this.readDb();
                const agents = data.agents || [];
                const threadsData = {};
                
                const allMessages = (data.messages || []).sort((a, b) => 
                    b.timestamp.localeCompare(a.timestamp));

                for (const thread of data.threads || []) {
                    const threadMessages = allMessages
                        .filter(m => m.thread_id === thread.id)
                        .slice(0, 20) // Max 20 messages per thread
                        .map(m => ({ 
                            id: m.id, 
                            sender_id: m.sender_id, 
                            content: m.content, 
                            timestamp: m.timestamp, 
                            urgent: m.urgent 
                        }));
                    
                    threadsData[thread.id] = { 
                        title: thread.title, 
                        participants: thread.participants, 
                        created_at: thread.created_at, 
                        messages: threadMessages.reverse() 
                    };
                }

                res.json({
                    agents: agents.map(a => ({ 
                        id: a.id, 
                        name: a.name, 
                        role: a.role, 
                        status: a.status, 
                        current_task: a.current_task, 
                        last_seen: a.last_seen 
                    })),
                    threads: threadsData
                });
            } catch (error) {
                console.error("Error in /api/dashboard-data:", error);
                res.status(500).json({ error: error.message || 'Internal Server Error' });
            }
        });

        // API endpoint for broadcast message preparation
        this.expressApp.post('/api/broadcast', (req, res) => {
            try {
                const { sender_id, recipient_ids, content, urgent = false } = req.body;
                
                if (!sender_id || !recipient_ids || !content) {
                    return res.status(400).json({ 
                        error: 'Missing required parameters (sender_id, recipient_ids, content)' 
                    });
                }
                
                // Log the broadcast
                console.log("Broadcast command prepared:", JSON.stringify({
                    sender_id,
                    recipient_ids,
                    content,
                    urgent
                }, null, 2));
                
                res.json({ 
                    success: true, 
                    message: "Broadcast prepared (server needs to execute it)." 
                });
            } catch (error) {
                console.error("Error in /api/broadcast:", error);
                res.status(500).json({ error: error.message || 'Internal Server Error' });
            }
        });

        // Serve the dashboard HTML
        this.expressApp.get('/', (req, res) => {
            res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
        });
    }

    // Start the server
    run() {
        this.httpServer = this.expressApp.listen(WEB_SERVER_PORT, () => {
            console.log(`Agent Dashboard web interface running at http://localhost:${WEB_SERVER_PORT}`);
        });

        // Handle graceful shutdown
        process.on('SIGINT', () => {
            console.log("Shutting down server...");
            this.httpServer.close(() => {
                console.log("HTTP server closed.");
                process.exit(0);
            });
            setTimeout(() => process.exit(1), 2000);
        });
    }
}

// Create and run the server
const server = new AgentDashboardServer();
server.run();
