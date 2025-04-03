import { exec } from 'child_process';
import { writeFileSync } from 'fs';
import path from 'path';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Configuration for ws-mcp
const WS_MCP_PORT = process.env.WS_MCP_PORT || 8080;
const SERVER_CONFIGS = [
  {
    name: 'communication-server',
    command: 'node',
    args: ['dist/servers/communication.js'],
    path: '/communication'
  },
  {
    name: 'knowledge-server',
    command: 'node',
    args: ['dist/servers/knowledge.js'],
    path: '/knowledge'
  },
  {
    name: 'orchestration-server',
    command: 'node',
    args: ['dist/servers/orchestration.js'],
    path: '/orchestration'
  }
];

// Create ws-mcp configuration file
const config = {
  servers: SERVER_CONFIGS,
  port: parseInt(WS_MCP_PORT as string),
  websocket: {
    perMessageDeflate: true,
    maxPayload: 5 * 1024 * 1024 // 5MB
  }
};

// Write configuration to file
const configPath = path.join(process.cwd(), 'ws-mcp-config.json');
writeFileSync(configPath, JSON.stringify(config, null, 2));
console.log(`WebSocket MCP configuration written to ${configPath}`);

// Start ws-mcp server
const startWsMcp = () => {
  console.log(`Starting ws-mcp server on port ${WS_MCP_PORT}...`);
  
  const wsMcp = exec(`npx ws-mcp -c ${configPath}`, (error, stdout, stderr) => {
    if (error) {
      console.error(`Error starting ws-mcp: ${error.message}`);
      return;
    }
    if (stderr) {
      console.error(`ws-mcp stderr: ${stderr}`);
    }
  });

  wsMcp.stdout?.on('data', (data) => {
    console.log(`ws-mcp: ${data}`);
  });

  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log('Shutting down ws-mcp server...');
    wsMcp.kill();
    process.exit(0);
  });
};

// Execute
startWsMcp();
