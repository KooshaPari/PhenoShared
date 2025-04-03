import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { McpError, ErrorCode } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

// Note: We cannot directly call `server.callTool` from within a tool handler.
// This implementation assumes the orchestrator (the agent calling *these* proxy tools)
// will receive the necessary parameters and then make the *actual* call to the target server.

/**
 * Register proxy tools for interacting with knowledge management servers.
 */
export function registerKnowledgeProxyTools(server: McpServer) {

    // --- server-memory Proxy Tools ---

    const kgEntitySchema = z.object({
        name: z.string().describe("The name of the entity"),
        entityType: z.string().describe("The type of the entity"),
        observations: z.array(z.string()).describe("An array of observation contents associated with the entity")
    });

    const kgRelationSchema = z.object({
        from: z.string().describe("The name of the entity where the relation starts"),
        to: z.string().describe("The name of the entity where the relation ends"),
        relationType: z.string().describe("The type of the relation")
    });

    server.tool(
        'prepare_add_kg_entity', 
        z.object({ entity: kgEntitySchema.describe("The entity object to add.") }).shape,
        async ({ entity }) => {
            const targetArgs = { entities: [entity] };
            return {
                content: [{ type: 'text', text: `Prepared command to add entity '${entity.name}' to server-memory. Execute the command in the data field.` }],
                data: { server_name: "server-memory", tool_name: "create_entities", arguments: targetArgs }
            };
        }
    );

    server.tool(
        'prepare_add_kg_relation', 
        z.object({ relation: kgRelationSchema.describe("The relation object to add.") }).shape,
        async ({ relation }) => {
            const targetArgs = { relations: [relation] };
            return {
                content: [{ type: 'text', text: `Prepared command to add relation '${relation.from} -> ${relation.relationType} -> ${relation.to}' to server-memory. Execute the command in the data field.` }],
                data: { server_name: "server-memory", tool_name: "create_relations", arguments: targetArgs }
            };
        }
    );

     server.tool(
        'prepare_query_kg', 
        z.object({ query: z.string().describe("The search query to match against entity names, types, and observation content") }).shape,
        async ({ query }) => {
            return {
                content: [{ type: 'text', text: `Prepared command to query server-memory with query: "${query}". Execute the command in the data field.` }],
                data: { server_name: "server-memory", tool_name: "search_nodes", arguments: { query } }
            };
        }
    );


    // --- graphlit-mcp-server Proxy Tools ---

    const ingestTextInputSchema = z.object({
         name: z.string().describe("Name for the content object."),
         text: z.string().describe("Text content to ingest."),
         textType: z.enum(["HTML", "MARKDOWN", "PLAIN"]).default("MARKDOWN").optional().describe("Text type (Plain, Markdown, Html). Defaults to Markdown.")
    });

    const retrieveSourcesInputSchema = z.object({
        prompt: z.string().describe("LLM user prompt for content retrieval (keywords/phrases)."),
        inLast: z.string().optional().describe("Recency filter (ISO 8601 duration)."),
        contentType: z.enum(["EMAIL", "EVENT", "FILE", "ISSUE", "MESSAGE", "PAGE", "POST", "TEXT"]).optional(),
        fileType: z.enum(["ANIMATION", "AUDIO", "CODE", "DATA", "DOCUMENT", "DRAWING", "EMAIL", "GEOMETRY", "IMAGE", "MANIFEST", "PACKAGE", "POINT_CLOUD", "SHAPE", "UNKNOWN", "VIDEO"]).optional(),
        feeds: z.array(z.string()).optional(),
        collections: z.array(z.string()).optional(),
    });

    server.tool(
        'prepare_ingest_doc_to_kb', 
        ingestTextInputSchema.shape,
        async (args) => { // Use inferred args
             return {
                content: [{ type: 'text', text: `Prepared command to ingest text "${args.name}" into graphlit. Execute the command in the data field.` }],
                data: { server_name: "graphlit-mcp-server", tool_name: "ingestText", arguments: args }
            };
        }
    );

    server.tool(
        'prepare_retrieve_from_doc_kb', 
        retrieveSourcesInputSchema.shape,
        async (args) => { // Use inferred args
             return {
                content: [{ type: 'text', text: `Prepared command to retrieve from graphlit with prompt: "${args.prompt}". Execute the command in the data field.` }],
                data: { server_name: "graphlit-mcp-server", tool_name: "retrieveSources", arguments: args }
            };
        }
    );
}
