# Troubleshooting Guide for MCP Cross-Agent Server

This guide addresses common issues you might encounter when setting up and running the MCP Cross-Agent server.

## Build Issues

### TypeScript Module Not Found Error

**Issue**: Error message like `Cannot find module '../lib/tsc.js'` when running `npm run build`

**Solutions**:

1. **Use npx to run TypeScript compiler**:
   ```bash
   npx tsc
   ```

2. **Install TypeScript globally**:
   ```bash
   npm install -g typescript
   ```

3. **Reinstall project dependencies**:
   ```bash
   rm -rf node_modules
   npm install
   ```

4. **Check TypeScript version compatibility**:
   ```bash
   npx tsc --version
   ```
   Make sure it's version 5.0.0 or higher.

### Permission Issues with build/index.js

**Issue**: Error about permissions when trying to run the built server

**Solution**:
```bash
chmod +x build/index.js
```

## Runtime Issues

### Connection Issues

**Issue**: Claude Desktop or Roocode CLI can't connect to the MCP server

**Solutions**:

1. **Check environment variables**:
   Make sure `AGENT_ID` and `AGENT_TYPE` are correctly set in your configuration.

2. **Verify server is running**:
   The server should output log messages to stderr when it starts successfully.

3. **Check transport configuration**:
   Make sure you're using the correct transport (stdio or SSE) for your setup.

### Message Delivery Issues

**Issue**: Messages aren't being delivered between agents

**Solutions**:

1. **Verify agent IDs**:
   Make sure you're using the correct agent IDs when sending messages.

2. **Check channel membership**:
   Agents need to be members of the same channel to communicate.

3. **Inspect server logs**:
   Look for error messages in the server output.

## Installation Issues

### NPX Command Not Found

**Issue**: `npx` command not found when trying to run the server

**Solution**:
```bash
npm install -g npx
```

### Package Not Found

**Issue**: `mcp-cross-agent` package not found when using npx

**Solution**:
If you're working with a local copy rather than a published npm package:
```bash
cd /path/to/mcp-cross-agent
npm link
```

Then in your project:
```bash
npm link mcp-cross-agent
```

## Claude Desktop Integration Issues

### Server Not Starting

**Issue**: Claude Desktop can't start the MCP server

**Solutions**:

1. **Check Claude Desktop logs**:
   Look for error messages related to MCP server startup.

2. **Verify config.json**:
   Make sure your Claude Desktop configuration file has the correct format.

3. **Try running the server manually**:
   ```bash
   AGENT_ID=claude-desktop-1 AGENT_TYPE=claude npx mcp-cross-agent
   ```

### Prompt Triggers Not Working

**Issue**: Claude Desktop isn't being notified of new messages

**Solution**:
Make sure urgent messages are being sent with the `urgent: true` parameter.

## Need More Help?

If you're still experiencing issues, please:

1. Collect all error messages and logs
2. Note your environment details (OS, Node.js version, npm version)
3. Contact support with this information
