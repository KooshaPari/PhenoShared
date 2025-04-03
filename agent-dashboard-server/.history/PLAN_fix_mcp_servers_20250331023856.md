# Plan to Fix MCP Server Startup Errors

This plan outlines the steps to address the errors encountered during MCP server startup in the Roovet configuration.

## Phase 1: Configuration & Dependencies

1.  **Update Roovet MCP Settings (`../../../Library/Application Support/Code/User/globalStorage/rooveterinaryinc.roo-cline/settings/mcp_settings.json`):**
    *   Add the provided API keys/URLs to the `env` section for the respective servers:
        *   `agentql-mcp`: `AGENTQL_API_KEY: ZSK4J0m9ISeNRz94nNhAlmzh23Fvnx-6R6rUbcayBfHgKb54u-cRCg`
        *   `mcp-server`: `MAKE_API_KEY: d036488f-ab8a-4889-bd5e-d03da5cd7ec8`
        *   `mcp-ragdocs`: `QDRANT_URL: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhY2Nlc3MiOiJtIn0.Es5tv6MlPYLBKKfW6HubhsiLPY7jBosFiTJ4LQJOk-E`
        *   `linear-mcp-server`: `LINEAR_API_KEY: REDACTED`
        *   *(Note: `server-google-maps` and `server-everart` keys were not provided, so those servers will likely still fail).*
    *   Remove the server configuration blocks entirely for `llm-context`, `mcp-server-multiverse`, and `mcpxcodebuild`.
    *   Ensure all other `autoApprove` lists remain populated as per the previous successful update (before the comment removal).
    *   Write the corrected, comment-free JSON back to the file.
2.  **Install Missing Python Dependency:**
    *   Run the command `uv pip install pandas` to install the required library for `excel-mcp-server`.
3.  **Install Missing Global NPM Packages:**
    *   Run `npm install -g playwright-server`.
    *   Run `npm install -g @joshuarileydev/mac-apps-launcher-mcp-server`.

## Phase 2: Re-evaluation

1.  After completing Phase 1, the MCP servers should be restarted.
2.  Analyze any remaining errors. This will likely include servers still missing environment variables (`server-google-maps`, `server-everart`), servers with unclear invocation methods (`cognee`, `simulator-mcp-server`), configuration issues (`dev_kit`), runtime errors (`mcp-simple-timeserver`, `mcp-server-sqlite`), or environment-specific issues (`xcode-mcp-server`).