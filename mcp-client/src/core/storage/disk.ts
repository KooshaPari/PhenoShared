import * as path from "path";
import fs from "fs/promises";
import { Anthropic } from "@anthropic-ai/sdk";
import { fileExistsAtPath } from "../../utils/fs"; // Adjusted path
import { ClineMessage } from "../../shared/ExtensionMessage"; // Adjusted path

export const GlobalFileNames = {
	apiConversationHistory: "api_conversation_history.json",
	uiMessages: "ui_messages.json", // This might be replaced by MCP message logs
	openRouterModels: "openrouter_models.json", // Likely handled by config/env vars
	mcpSettings: "cline_mcp_settings.json", // Path provided to McpHub
	clineRules: ".clinerules", // Path provided to Task/IgnoreController
};

// storagePath should be the root directory designated for this client's data
export async function ensureTaskDirectoryExists(storagePath: string, taskId: string): Promise<string> {
	const taskDir = path.join(storagePath, "tasks", taskId);
	await fs.mkdir(taskDir, { recursive: true });
	return taskDir;
}

export async function getSavedApiConversationHistory(
	storagePath: string,
	taskId: string,
): Promise<Anthropic.MessageParam[]> {
	const filePath = path.join(await ensureTaskDirectoryExists(storagePath, taskId), GlobalFileNames.apiConversationHistory);
	const fileExists = await fileExistsAtPath(filePath);
	if (fileExists) {
        try {
		    return JSON.parse(await fs.readFile(filePath, "utf8"));
        } catch (e) {
            console.error(`Error parsing API history for task ${taskId}:`, e);
            // Corrupted file, return empty array
            return [];
        }
	}
	return [];
}

export async function saveApiConversationHistory(
	storagePath: string,
	taskId: string,
	apiConversationHistory: Anthropic.MessageParam[],
) {
	try {
		const filePath = path.join(await ensureTaskDirectoryExists(storagePath, taskId), GlobalFileNames.apiConversationHistory);
		await fs.writeFile(filePath, JSON.stringify(apiConversationHistory));
	} catch (error) {
		console.error("Failed to save API conversation history:", error);
	}
}

// ClineMessages might be replaced by a different logging mechanism in the MCP client
export async function getSavedClineMessages(storagePath: string, taskId: string): Promise<ClineMessage[]> {
	const filePath = path.join(await ensureTaskDirectoryExists(storagePath, taskId), GlobalFileNames.uiMessages);
	if (await fileExistsAtPath(filePath)) {
        try {
		    return JSON.parse(await fs.readFile(filePath, "utf8"));
        } catch(e) {
             console.error(`Error parsing Cline messages for task ${taskId}:`, e);
             return [];
        }
	} else {
		// check old location (might remove this migration logic)
		const oldPath = path.join(await ensureTaskDirectoryExists(storagePath, taskId), "claude_messages.json");
		if (await fileExistsAtPath(oldPath)) {
            try {
			    const data = JSON.parse(await fs.readFile(oldPath, "utf8"));
			    await fs.unlink(oldPath); // remove old file
			    return data;
            } catch (e) {
                 console.error(`Error parsing old Cline messages for task ${taskId}:`, e);
                 // If old file is corrupt, remove it and return empty
                 try { await fs.unlink(oldPath); } catch {}
                 return [];
            }
		}
	}
	return [];
}

export async function saveClineMessages(storagePath: string, taskId: string, uiMessages: ClineMessage[]) {
	try {
		const taskDir = await ensureTaskDirectoryExists(storagePath, taskId);
		const filePath = path.join(taskDir, GlobalFileNames.uiMessages);
		await fs.writeFile(filePath, JSON.stringify(uiMessages));
	} catch (error) {
		console.error("Failed to save ui messages:", error);
	}
}
