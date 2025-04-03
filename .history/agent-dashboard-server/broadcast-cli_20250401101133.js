#!/usr/bin/env node

// Simple CLI client to send a broadcast message via the team-communications server

import { McpClient } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { parseArgs } from 'node:util';

// --- Configuration ---
// This needs to match how the main team-communications server is started
const TEAM_COMMS_SERVER_COMMAND = 'node';
const TEAM_COMMS_SERVER_SCRIPT = '/Users/kooshapari/temp-PRODVERCEL/mcp_official-2/build/index.js';

// --- Argument Parsing ---
const options = {
  sender: { type: 'string' },
  recipients: { type: 'string' }, // Comma-separated list
  content: { type: 'string' },
  urgent: { type: 'boolean', default: false },
};

let args;
try {
    const { values } = parseArgs({ options, strict: true });
    args = values;
    if (!args.sender || !args.recipients || !args.content) {
        throw new Error('Missing required arguments: --sender, --recipients, --content');
    }
} catch (err) {
    console.error("Argument parsing error:", err.message);
    console.error("Usage: node broadcast-cli.js --sender <sender_id> --recipients <id1,id2,...> --content \"<message>\" [--urgent]");
    process.exit(1);
}

const recipientIds = args.recipients.split(',').map(id => id.trim()).filter(id => id);

if (recipientIds.length === 0) {
     console.error("Error: No valid recipient IDs provided.");
     process.exit(1);
}

// --- MCP Client Logic ---
async function sendBroadcast() {
    const transport = new StdioClientTransport({
        command: TEAM_COMMS_SERVER_COMMAND,
        args: [TEAM_COMMS_SERVER_SCRIPT],
        // You might need to set cwd if the server expects a specific working directory
        // cwd: '/path/to/team-communications/server' 
    });

    const client = new McpClient(transport);

    try {
        console.log(`Connecting to team-communications server via stdio...`);
        await client.connect();
        console.log(`Connected. Calling broadcast_message...`);

        const result = await client.callTool(CallToolRequestSchema, {
            serverName: 'team-communications', // Target the correct server
            toolName: 'broadcast_message',
            arguments: {
                sender_id: args.sender,
                recipient_ids: recipientIds,
                content: args.content,
                urgent: args.urgent,
            }
        });

        console.log("Broadcast successful:", JSON.stringify(result));
        await client.close();
        process.exit(0); // Success

    } catch (error) {
        console.error("Error during broadcast:", error);
        await client.close();
        process.exit(1); // Failure
    }
}

sendBroadcast();
