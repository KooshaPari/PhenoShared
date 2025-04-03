// import * as vscode from "vscode"; // TODO: Remove VSCode dependency
import * as path from "path";
// import { openFile } from "../../integrations/misc/open-file"; // TODO: Replace with MCP tool? Or remove?
// import { UrlContentFetcher } from "../../services/browser/UrlContentFetcher"; // TODO: Replace with MCP fetch tool
import { mentionRegexGlobal } from "../../shared/context-mentions"; // TODO: Adapt/Copy
import fs from "fs/promises";
// import { extractTextFromFile } from "../../integrations/misc/extract-text"; // TODO: Replace with MCP read_file tool
// import { isBinaryFile } from "isbinaryfile"; // TODO: Replace with check within read_file tool or remove
// import { diagnosticsToProblemsString } from "../../integrations/diagnostics"; // TODO: Remove VSCode diagnostics
// import { getLatestTerminalOutput } from "../../integrations/terminal/get-latest-output"; // TODO: Replace with MCP command tool
// import { getCommitInfo } from "../../utils/git"; // TODO: Replace with MCP git tool
// import { getWorkingState } from "../../utils/git"; // TODO: Replace with MCP git tool
import { McpHub } from "../../mcp/McpHub"; // Adjusted path

// This function is likely not needed in a standalone client
// export function openMention(mention?: string): void {
// 	if (!mention) {
// 		return;
// 	}
// 	// ... VSCode specific logic ...
// }

// TODO: Refactor parseMentions to use McpHub for fetching content
export async function parseMentions(text: string, cwd: string, mcpHub: McpHub): Promise<string> {
	const mentions: Set<string> = new Set();
	let parsedText = text.replace(mentionRegexGlobal, (match, mention) => {
		mentions.add(mention);
		if (mention.startsWith("http")) {
			return `'${mention}' (see below for site content)`;
		} else if (mention.startsWith("/")) {
			const mentionPath = mention.slice(1); // Remove the leading '/'
			return mentionPath.endsWith("/")
				? `'${mentionPath}' (see below for folder content)`
				: `'${mentionPath}' (see below for file content)`;
		} else if (mention === "problems") {
			return `Workspace Problems (diagnostics not available in standalone client)`;
		} else if (mention === "terminal") {
			return `Terminal Output (use execute_command tool)`;
		} else if (mention === "git-changes") {
			return `Working directory changes (use git tool)`;
		} else if (/^[a-f0-9]{7,40}$/.test(mention)) {
			return `Git commit '${mention}' (use git tool)`;
		}
		return match;
	});

	const uniqueMentions = Array.from(new Set(mentions));

	for (const mention of uniqueMentions) {
		if (mention.startsWith("http")) {
			let result: string;
			try {
				// Use MCP fetch tool
                const fetchResult = await mcpHub.callTool('fetch', 'fetch', { url: mention });
                result = fetchResult.content.map(c => c.type === 'text' ? c.text : '').join('\n') || "(No content fetched)";
			} catch (error) {
                const errorMessage = error instanceof Error ? error.message : String(error);
				console.error(`Error fetching URL ${mention} via MCP:`, errorMessage);
				result = `Error fetching content: ${errorMessage}`;
			}
			parsedText += `\n\n<url_content url="${mention}">\n${result}\n</url_content>`;
		} else if (mention.startsWith("/")) {
			const mentionPath = mention.slice(1);
			try {
                // Use MCP filesystem tools
                const absPath = path.resolve(cwd, mentionPath);
                // TODO: Need a way to check if path is directory via MCP tool
                // For now, assume file if no trailing slash, dir if trailing slash
                if (mention.endsWith("/")) {
                    const listResult = await mcpHub.callTool('server-filesystem', 'list_directory', { path: absPath });
                    const content = listResult.content.map(c => c.type === 'text' ? c.text : '').join('\n') || "(Empty directory)";
				    parsedText += `\n\n<folder_content path="${mentionPath}">\n${content}\n</folder_content>`;
                } else {
                    const readResult = await mcpHub.callTool('server-filesystem', 'read_file', { path: absPath });
                    const content = readResult.content.map(c => c.type === 'text' ? c.text : '').join('\n') || "(Empty file)";
				    parsedText += `\n\n<file_content path="${mentionPath}">\n${content}\n</file_content>`;
                }
			} catch (error) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                console.error(`Error accessing path ${mentionPath} via MCP:`, errorMessage);
				if (mention.endsWith("/")) {
					parsedText += `\n\n<folder_content path="${mentionPath}">\nError fetching content: ${errorMessage}\n</folder_content>`;
				} else {
					parsedText += `\n\n<file_content path="${mentionPath}">\nError fetching content: ${errorMessage}\n</file_content>`;
				}
			}
		} else if (mention === "problems") {
			parsedText += `\n\n<workspace_diagnostics>\n(Diagnostics not available in standalone client)\n</workspace_diagnostics>`;
		} else if (mention === "terminal") {
			parsedText += `\n\n<terminal_output>\n(Use execute_command tool to interact with terminal)\n</terminal_output>`;
		} else if (mention === "git-changes") {
            try {
                const gitResult = await mcpHub.callTool('git', 'git_diff_unstaged', { repo_path: cwd });
                const workingState = gitResult.content.map(c => c.type === 'text' ? c.text : '').join('\n') || "(No unstaged changes)";
				parsedText += `\n\n<git_working_state>\n${workingState}\n</git_working_state>`;
            } catch (error) {
                 const errorMessage = error instanceof Error ? error.message : String(error);
                 console.error(`Error getting git status via MCP:`, errorMessage);
				 parsedText += `\n\n<git_working_state>\nError fetching working state: ${errorMessage}\n</git_working_state>`;
            }
		} else if (/^[a-f0-9]{7,40}$/.test(mention)) {
             try {
                const gitResult = await mcpHub.callTool('git', 'git_show', { repo_path: cwd, revision: mention });
                const commitInfo = gitResult.content.map(c => c.type === 'text' ? c.text : '').join('\n') || "(Could not retrieve commit info)";
				parsedText += `\n\n<git_commit hash="${mention}">\n${commitInfo}\n</git_commit>`;
            } catch (error) {
                 const errorMessage = error instanceof Error ? error.message : String(error);
                 console.error(`Error getting git commit info via MCP:`, errorMessage);
				 parsedText += `\n\n<git_commit hash="${mention}">\nError fetching commit info: ${errorMessage}\n</git_commit>`;
            }
		}
	}

	// No browser to close in standalone client
	// if (urlMention) {
	// 	try {
	// 		await urlContentFetcher.closeBrowser();
	// 	} catch (error) {
	// 		console.error(`Error closing browser: ${error.message}`);
	// 	}
	// }

	return parsedText;
}

// Removed getFileOrFolderContent and getWorkspaceProblems as they rely on VSCode APIs
