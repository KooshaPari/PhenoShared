import { Anthropic } from "@anthropic-ai/sdk";
import cloneDeep from "clone-deep";
import fs from "fs/promises";
import getFolderSize from "get-folder-size";
import { setTimeout as setTimeoutPromise } from "node:timers/promises";
import os from "os";
import pTimeout from "p-timeout";
import pWaitFor from "p-wait-for";
import * as path from "path";
import { serializeError } from "serialize-error";
// import * as vscode from "vscode"; // Removed VSCode dependency
import { ApiHandler, buildApiHandler } from "../../api"; // Adjusted path
// import { AnthropicHandler } from "../../api/providers/anthropic"; // Removed unused import
// import { ClineHandler } from "../../api/providers/cline"; // Removed unused import
// import { OpenRouterHandler } from "../../api/providers/openrouter"; // Removed unused import
import { ApiStream } from "../../api/transform/stream"; // Adjusted path
import { GlobalFileNames } from "../storage/disk"; // Adjusted path
// import CheckpointTracker from "../../integrations/checkpoints/CheckpointTracker"; // Removed CheckpointTracker
// import { DIFF_VIEW_URI_SCHEME, DiffViewProvider } from "../../integrations/editor/DiffViewProvider"; // Removed DiffViewProvider
import { formatContentBlockToMarkdown } from "../../integrations/misc/export-markdown"; // Adjusted path
import { extractTextFromFile } from "../../integrations/misc/extract-text"; // TODO: Replace with MCP read_file tool
// import { showSystemNotification } from "../../integrations/notifications"; // Removed notifications
// import { TerminalManager } from "../../integrations/terminal/TerminalManager"; // Removed TerminalManager
// import { BrowserSession } from "../../services/browser/BrowserSession"; // Removed BrowserSession
// import { UrlContentFetcher } from "../../services/browser/UrlContentFetcher"; // Removed UrlContentFetcher
// import { listFiles } from "../../services/glob/list-files"; // Replaced with MCP tool
// import { regexSearchFiles } from "../../services/ripgrep"; // Replaced with MCP tool
// import { telemetryService } from "../../services/telemetry/TelemetryService"; // Removed telemetry
// import { parseSourceCodeForDefinitionsTopLevel } from "../../services/tree-sitter"; // Replaced with MCP tool
import { ApiConfiguration } from "../../shared/api"; // Adjusted path
import {
	findLast,
	findLastIndex,
	parsePartialArrayString,
} from "../../shared/array"; // Adjusted path
import { AutoApprovalSettings } from "../../shared/AutoApprovalSettings"; // Adjusted path
import { BrowserSettings } from "../../shared/BrowserSettings"; // Adjusted path
import { ChatSettings } from "../../shared/ChatSettings"; // Adjusted path
import { combineApiRequests } from "../../shared/combineApiRequests"; // Adjusted path
import {
	combineCommandSequences,
	COMMAND_REQ_APP_STRING,
} from "../../shared/combineCommandSequences"; // Adjusted path
import {
	BrowserAction,
	BrowserActionResult,
	browserActions,
	ClineApiReqCancelReason,
	ClineApiReqInfo,
	ClineAsk,
	ClineAskQuestion,
	ClineAskUseMcpServer,
	ClineMessage,
	ClinePlanModeResponse,
	ClineSay,
	ClineSayBrowserAction,
	ClineSayTool,
	COMPLETION_RESULT_CHANGES_FLAG,
} from "../../shared/ExtensionMessage"; // Adjusted path
import { getApiMetrics } from "../../shared/getApiMetrics"; // Adjusted path
import { HistoryItem } from "../../shared/HistoryItem"; // Adjusted path
import {
	DEFAULT_LANGUAGE_SETTINGS,
	getLanguageKey,
	LanguageDisplay,
} from "../../shared/Languages"; // Adjusted path
import {
	ClineAskResponse,
	ClineCheckpointRestore,
} from "../../shared/WebviewMessage"; // TODO: Remove or Adapt
import { calculateApiCostAnthropic } from "../../utils/cost"; // Adjusted path
import { fileExistsAtPath, isDirectory } from "../../utils/fs"; // Already Copied
import { arePathsEqual, getReadablePath } from "../../utils/path"; // Already Copied
import { fixModelHtmlEscaping, removeInvalidChars } from "../../utils/string"; // Adjusted path
import {
	AssistantMessageContent,
	parseAssistantMessage,
	ToolParamName,
	ToolUseName,
} from ".././assistant-message"; // Adjusted path
import { constructNewFileContent } from ".././assistant-message/diff"; // Adjusted path
import { ContextManager } from ".././context-management/ContextManager"; // Adjusted path
import { ClineIgnoreController } from ".././ignore/ClineIgnoreController"; // Adjusted path
import { parseMentions } from ".././mentions"; // Adjusted path
import { formatResponse } from ".././prompts/responses"; // Adjusted path
import { SYSTEM_PROMPT } from ".././prompts/system"; // Adjusted path - Removed addUserInstructions import
import {
	checkIsAnthropicContextWindowError,
	checkIsOpenRouterContextWindowError,
} from "../context-management/context-error-handling"; // Adjusted path
// Removed Controller import
import {
	ensureTaskDirectoryExists,
	getSavedApiConversationHistory,
	getSavedClineMessages,
	saveApiConversationHistory,
	saveClineMessages,
} from "../storage/disk"; // Adjusted path

// TODO: Replace cwd logic
const cwd = process.cwd(); // Placeholder: Use current working directory of the client process

type ToolResponse =
	| string
	| Array<Anthropic.TextBlockParam | Anthropic.ImageBlockParam>;
type UserContent = Array<Anthropic.ContentBlockParam>;

// TODO: Define interfaces for dependencies instead of importing Controller/WebviewProvider
interface MessageSender {
	postMessageToClient(message: any): Promise<void>; // Replace postMessageToWebview
}

interface StateManager {
	// Define methods needed for state management (e.g., getting API config, history)
	getApiConfiguration(): Promise<ApiConfiguration>;
	getAutoApprovalSettings(): Promise<AutoApprovalSettings>;
	getBrowserSettings(): Promise<BrowserSettings>;
	getChatSettings(): Promise<ChatSettings>;
	getCustomInstructions(): Promise<string | undefined>;
	updateTaskHistory(item: HistoryItem): Promise<HistoryItem[]>;
	getTaskHistory(): Promise<HistoryItem[]>;
	getStoragePath(): string; // For saving task data
}

// TODO: Import adapted McpHub
import { McpHub } from "../../mcp/McpHub";

export class Task {
	readonly taskId: string;
	readonly apiProvider?: string;
	api: ApiHandler;
	contextManager: ContextManager;
	private didEditFile: boolean = false; // Still relevant for knowing if FS changed
	customInstructions?: string;
	autoApprovalSettings: AutoApprovalSettings;
	browserSettings: BrowserSettings; // Keep for system prompt, but remove usage
	chatSettings: ChatSettings;
	apiConversationHistory: Anthropic.MessageParam[] = [];
	clineMessages: ClineMessage[] = []; // This might be replaced by direct MCP communication
	private clineIgnoreController: ClineIgnoreController;
	private askResponse?: ClineAskResponse; // TODO: Replace with MCP message handling
	private askResponseText?: string; // TODO: Replace with MCP message handling
	private askResponseImages?: string[]; // TODO: Replace with MCP message handling
	private lastMessageTs?: number; // TODO: Replace with MCP message handling
	private consecutiveAutoApprovedRequestsCount: number = 0;
	private consecutiveMistakeCount: number = 0;
	// Removed controllerRef
	private messageSender: MessageSender; // TODO: Use this for sending messages/asks
	private stateManager: StateManager; // TODO: Use this for state access
	private mcpHub: McpHub; // TODO: Use this for outgoing tool calls
	private storagePath: string; // Path for saving task data

	private abort: boolean = false;
	didFinishAbortingStream = false;
	abandoned = false;
	// Removed VS Code specific properties (diffViewProvider, checkpointTracker)
	checkpointTrackerErrorMessage?: string; // Keep for now, might remove checkpoints - TODO: Remove this?
	conversationHistoryDeletedRange?: [number, number];
	isInitialized = false;
	isAwaitingPlanResponse = false; // May not be needed depending on MCP interaction model
	didRespondToPlanAskBySwitchingMode = false; // May not be needed

	// streaming
	isWaitingForFirstChunk = false;
	isStreaming = false;
	private currentStreamingContentIndex = 0;
	private assistantMessageContent: AssistantMessageContent[] = [];
	private presentAssistantMessageLocked = false;
	private presentAssistantMessageHasPendingUpdates = false;
	private userMessageContent: (
		| Anthropic.TextBlockParam
		| Anthropic.ImageBlockParam
	)[] = [];
	private userMessageContentReady = false;
	private didRejectTool = false;
	private didAlreadyUseTool = false;
	private didCompleteReadingStream = false;
	private didAutomaticallyRetryFailedApiRequest = false;

	constructor(
		// controller: Controller, // TODO: Remove
		messageSender: MessageSender, // TODO: Add
		stateManager: StateManager, // TODO: Add
		mcpHub: McpHub, // TODO: Add
		apiConfiguration: ApiConfiguration,
		autoApprovalSettings: AutoApprovalSettings,
		browserSettings: BrowserSettings,
		chatSettings: ChatSettings,
		customInstructions?: string,
		task?: string,
		images?: string[],
		historyItem?: HistoryItem
	) {
		this.messageSender = messageSender;
		this.stateManager = stateManager;
		this.mcpHub = mcpHub;
		this.storagePath = stateManager.getStoragePath(); // Get storage path

		this.clineIgnoreController = new ClineIgnoreController(cwd); // TODO: Adapt cwd
		this.clineIgnoreController.initialize().catch((error: any) => {
			// Added type annotation
			console.error("Failed to initialize ClineIgnoreController:", error);
		});
		// Removed controllerRef assignment
		this.apiProvider = apiConfiguration.apiProvider;
		// Removed VS Code specific initializations
		this.contextManager = new ContextManager(); // Adjusted path
		this.customInstructions = customInstructions;
		this.autoApprovalSettings = autoApprovalSettings;
		this.browserSettings = browserSettings;
		this.chatSettings = chatSettings;

		// Initialize taskId first
		if (historyItem) {
			this.taskId = historyItem.id;
			this.conversationHistoryDeletedRange =
				historyItem.conversationHistoryDeletedRange;
		} else if (task || images) {
			this.taskId = Date.now().toString();
		} else {
			throw new Error("Either historyItem or task/images must be provided");
		}

		// Now that taskId is initialized, we can build the API handler
		this.api = buildApiHandler({
			// TODO: Adapt/Copy
			...apiConfiguration,
			taskId: this.taskId,
		});

		// Continue with task initialization
		if (historyItem) {
			this.resumeTaskFromHistory();
		} else if (task || images) {
			this.startTask(task, images);
		}

		// TODO: Remove telemetry or adapt
		// if (historyItem) {
		// 	telemetryService.captureTaskRestarted(this.taskId, this.apiProvider)
		// } else {
		// 	telemetryService.captureTaskCreated(this.taskId, this.apiProvider)
		// }
	}

	// TODO: Remove getContext and replace usages
	// private getContext(): vscode.ExtensionContext {
	// 	const context = this.controllerRef.deref()?.context
	// 	if (!context) {
	// 		throw new Error("Unable to access extension context")
	// 	}
	// 	return context
	// }

	// Storing task to disk for history

	private async addToApiConversationHistory(message: Anthropic.MessageParam) {
		this.apiConversationHistory.push(message);
		await saveApiConversationHistory(
			this.storagePath,
			this.taskId,
			this.apiConversationHistory
		); // TODO: Adapt saveApiConversationHistory
	}

	private async overwriteApiConversationHistory(
		newHistory: Anthropic.MessageParam[]
	) {
		this.apiConversationHistory = newHistory;
		await saveApiConversationHistory(
			this.storagePath,
			this.taskId,
			this.apiConversationHistory
		); // TODO: Adapt saveApiConversationHistory
	}

	private async addToClineMessages(message: ClineMessage) {
		message.conversationHistoryIndex = this.apiConversationHistory.length - 1;
		message.conversationHistoryDeletedRange =
			this.conversationHistoryDeletedRange;
		this.clineMessages.push(message);
		await this.saveClineMessagesAndUpdateHistory();
	}

	private async overwriteClineMessages(newMessages: ClineMessage[]) {
		this.clineMessages = newMessages;
		await this.saveClineMessagesAndUpdateHistory();
	}

	private async saveClineMessagesAndUpdateHistory() {
		try {
			await saveClineMessages(
				this.storagePath,
				this.taskId,
				this.clineMessages
			); // TODO: Adapt saveClineMessages

			const apiMetrics = getApiMetrics(
				combineApiRequests(combineCommandSequences(this.clineMessages.slice(1)))
			);
			const taskMessage = this.clineMessages[0];
			const lastRelevantMessage =
				this.clineMessages[
					findLastIndex(
						this.clineMessages,
						(
							m: ClineMessage // Added type annotation
						) => !(m.ask === "resume_task" || m.ask === "resume_completed_task")
					)
				];
			const taskDir = await ensureTaskDirectoryExists(
				this.storagePath,
				this.taskId
			); // TODO: Adapt ensureTaskDirectoryExists
			let taskDirSize = 0;
			try {
				taskDirSize = await getFolderSize.loose(taskDir);
			} catch (error: any) {
				// Added type annotation
				console.error("Failed to get task directory size:", taskDir, error);
			}
			// TODO: Replace updateTaskHistory with state manager method or remove if history is managed externally
			// await this.controllerRef.deref()?.updateTaskHistory({
			await this.stateManager.updateTaskHistory({
				id: this.taskId,
				ts: lastRelevantMessage.ts,
				task: taskMessage.text ?? "",
				tokensIn: apiMetrics.totalTokensIn,
				tokensOut: apiMetrics.totalTokensOut,
				cacheWrites: apiMetrics.totalCacheWrites,
				cacheReads: apiMetrics.totalCacheReads,
				totalCost: apiMetrics.totalCost,
				size: taskDirSize,
				// shadowGitConfigWorkTree: await this.checkpointTracker?.getShadowGitConfigWorkTree(), // TODO: Remove checkpoints
				conversationHistoryDeletedRange: this.conversationHistoryDeletedRange,
			});
		} catch (error: any) {
			// Added type annotation
			console.error("Failed to save cline messages:", error);
		}
	}

	// TODO: Remove or adapt checkpoint logic
	// async restoreCheckpoint(
	// 	messageTs: number,
	// 	restoreType: ClineCheckpointRestore
	// ) {
	// 	console.warn(
	// 		"restoreCheckpoint called, but checkpoints are not implemented in standalone client."
	// 	);
	// 	// Placeholder: Notify client that action is not supported
	// 	await this.messageSender.postMessageToClient({ type: "relinquishControl" });
	// }

	// async presentMultifileDiff(
	// 	messageTs: number,
	// 	seeNewChangesSinceLastTaskCompletion: boolean
	// ) {
	// 	console.warn(
	// 		"presentMultifileDiff called, but diff view is not implemented in standalone client."
	// 	);
	// 	// Placeholder: Notify client that action is not supported
	// 	await this.messageSender.postMessageToClient({ type: "relinquishControl" });
	// }

	// async doesLatestTaskCompletionHaveNewChanges() {
	// 	console.warn(
	// 		"doesLatestTaskCompletionHaveNewChanges called, but checkpoints are not implemented."
	// 	);
	// 	return false;
	// }

	// Communicate with client (replaces webview communication)

	// TODO: Reimplement ask/say using this.messageSender and a request/response mechanism over MCP
	async ask(
		type: ClineAsk,
		text?: string,
		partial?: boolean
	): Promise<{
		response: ClineAskResponse;
		text?: string;
		images?: string[];
	}> {
		console.log(`[ASK STUB] Type: ${type}, Text: ${text}, Partial: ${partial}`);
		// This needs a proper implementation using the main MCP client connection
		// to send the 'ask' request and wait for a response message.
		// For now, simulate an automatic 'yes' response after a short delay.
		await setTimeoutPromise(100); // Simulate delay
		return { response: "yesButtonClicked" }; // Simulate auto-approval
	}

	// async handleWebviewAskResponse( // Removed as obsolete
	// 	askResponse: ClineAskResponse,
	// 	text?: string,
	// 	images?: string[]
	// ) {
	// 	// This method is now obsolete as responses will come via MCP messages.
	// 	console.warn(
	// 		"handleWebviewAskResponse called - should be handled by MCP message listener."
	// 	);
	// }

	async say(
		type: ClineSay,
		text?: string,
		images?: string[],
		partial?: boolean
	): Promise<undefined> {
		console.log(`[SAY STUB] Type: ${type}, Text: ${text}, Partial: ${partial}`);
		// This needs a proper implementation using the main MCP client connection
		// to send the 'say' message.
		// For now, just log it.
		// We might need to map ClineSay types to specific MCP message types or structures.
		await this.messageSender.postMessageToClient({
			// Example structure
			type: "agent_say",
			sayType: type,
			text: text,
			images: images, // Need to handle image data transmission
			partial: partial,
			taskId: this.taskId,
			timestamp: Date.now(),
		});
		return;
	}

	async sayAndCreateMissingParamError(
		toolName: ToolUseName,
		paramName: string,
		relPath?: string
	) {
		const errorText = `Cline tried to use ${toolName}${
			relPath ? ` for '${relPath.toPosix()}'` : ""
		} without value for required parameter '${paramName}'. Retrying...`;
		await this.say("error", errorText);
		return formatResponse.toolError(
			formatResponse.missingToolParameterError(paramName)
		); // TODO: Adapt formatResponse
	}

	async removeLastPartialMessageIfExistsWithType(
		type: "ask" | "say",
		askOrSay: ClineAsk | ClineSay
	) {
		// This logic might change depending on how partial messages are handled over MCP
		const lastMessage = this.clineMessages.at(-1);
		if (
			lastMessage?.partial &&
			lastMessage.type === type &&
			(lastMessage.ask === askOrSay || lastMessage.say === askOrSay)
		) {
			this.clineMessages.pop();
			await this.saveClineMessagesAndUpdateHistory();
			// TODO: Notify client about message removal? Or handle implicitly?
			// await this.messageSender.postMessageToClient({ type: "state", state: await this.getStateToPost() });
		}
	}

	// Task lifecycle

	private async startTask(task?: string, images?: string[]): Promise<void> {
		this.clineMessages = [];
		this.apiConversationHistory = [];

		// TODO: Send initial state to client?
		// await this.messageSender.postMessageToClient({ type: "state", state: await this.getStateToPost() });

		await this.say("text", task, images); // Sends initial task message

		this.isInitialized = true;

		let imageBlocks: Anthropic.ImageBlockParam[] =
			formatResponse.imageBlocks(images); // TODO: Adapt formatResponse
		await this.initiateTaskLoop([
			{
				type: "text",
				text: `<task>\n${task}\n</task>`,
			},
			...imageBlocks,
		]);
	}

	private async resumeTaskFromHistory() {
		// TODO: Adapt storage functions
		const modifiedClineMessages = await getSavedClineMessages(
			this.storagePath,
			this.taskId
		);

		const lastRelevantMessageIndex = findLastIndex(
			modifiedClineMessages,
			(m: ClineMessage) =>
				!(m.ask === "resume_task" || m.ask === "resume_completed_task") // Added type annotation
		);
		if (lastRelevantMessageIndex !== -1) {
			modifiedClineMessages.splice(lastRelevantMessageIndex + 1);
		}

		const lastApiReqStartedIndex = findLastIndex(
			modifiedClineMessages,
			(m) => m.type === "say" && m.say === "api_req_started"
		);
		if (lastApiReqStartedIndex !== -1) {
			const lastApiReqStarted = modifiedClineMessages[lastApiReqStartedIndex];
			const { cost, cancelReason }: ClineApiReqInfo = JSON.parse(
				lastApiReqStarted.text || "{}"
			);
			if (cost === undefined && cancelReason === undefined) {
				modifiedClineMessages.splice(lastApiReqStartedIndex, 1);
			}
		}

		await this.overwriteClineMessages(modifiedClineMessages);
		this.clineMessages = await getSavedClineMessages(
			this.storagePath,
			this.taskId
		);
		this.apiConversationHistory = await getSavedApiConversationHistory(
			this.storagePath,
			this.taskId
		);

		const lastClineMessage = this.clineMessages
			.slice()
			.reverse()
			.find(
				(m: ClineMessage) =>
					!(m.ask === "resume_task" || m.ask === "resume_completed_task") // Added type annotation
			);

		let askType: ClineAsk =
			lastClineMessage?.ask === "completion_result"
				? "resume_completed_task"
				: "resume_task";

		this.isInitialized = true;

		const { response, text, images } = await this.ask(askType); // Sends resume prompt

		let responseText: string | undefined;
		let responseImages: string[] | undefined;
		if (response === "messageResponse") {
			// Assuming this response type means user provided input
			await this.say("user_feedback", text, images);
			responseText = text;
			responseImages = images;
		}

		const existingApiConversationHistory = [...this.apiConversationHistory]; // Use current history

		let modifiedOldUserContent: UserContent = [];
		let modifiedApiConversationHistory: Anthropic.Messages.MessageParam[] = [];
		if (existingApiConversationHistory.length > 0) {
			const lastMessage =
				existingApiConversationHistory[
					existingApiConversationHistory.length - 1
				];
			if (lastMessage.role === "assistant") {
				modifiedApiConversationHistory = [...existingApiConversationHistory];
			} else if (lastMessage.role === "user") {
				const existingUserContent: UserContent = Array.isArray(
					lastMessage.content
				)
					? lastMessage.content
					: [{ type: "text", text: lastMessage.content }];
				modifiedApiConversationHistory = existingApiConversationHistory.slice(
					0,
					-1
				);
				modifiedOldUserContent = [...existingUserContent];
			} else {
				console.error(
					"Unexpected: Last message is not a user or assistant message"
				);
				modifiedApiConversationHistory = [...existingApiConversationHistory]; // Recover gracefully
			}
		} else {
			console.error(
				"Unexpected: No existing API conversation history on resume"
			);
			// Cannot proceed without history, maybe signal error?
			return;
		}

		let newUserContent: UserContent = [...modifiedOldUserContent];

		const agoText = (() => {
			/* ... time calculation ... */ return "some time ago";
		})(); // Simplified
		const wasRecent =
			lastClineMessage?.ts && Date.now() - lastClineMessage.ts < 30_000;

		newUserContent.push({
			type: "text",
			text: formatResponse.taskResumption(
				// TODO: Adapt formatResponse
				this.chatSettings?.mode === "plan" ? "plan" : "act",
				agoText,
				cwd, // TODO: Adapt cwd
				wasRecent,
				responseText
			),
		});

		if (responseImages && responseImages.length > 0) {
			newUserContent.push(...formatResponse.imageBlocks(responseImages)); // TODO: Adapt formatResponse
		}

		await this.overwriteApiConversationHistory(modifiedApiConversationHistory);
		await this.initiateTaskLoop(newUserContent);
	}

	private async initiateTaskLoop(userContent: UserContent): Promise<void> {
		let nextUserContent = userContent;
		let includeFileDetails = true; // Only include full file list on the first turn
		while (!this.abort) {
			const didEndLoop = await this.recursivelyMakeClineRequests(
				nextUserContent,
				includeFileDetails
			);
			includeFileDetails = false;

			if (didEndLoop) {
				console.log("Task loop ended.");
				break;
			} else {
				nextUserContent = [
					{ type: "text", text: formatResponse.noToolsUsed() },
				]; // TODO: Adapt formatResponse
				this.consecutiveMistakeCount++;
			}
		}
	}

	async abortTask() {
		this.abort = true;
		console.log("Aborting task...");
		// TODO: Add cleanup logic if needed (e.g., close browser via MCP tool if open)
		// this.terminalManager.disposeAll() // Removed
		// this.urlContentFetcher.closeBrowser() // Removed
		// this.browserSession.closeBrowser() // Removed
		this.clineIgnoreController.dispose();
		// await this.diffViewProvider.revertChanges() // Removed
		this.didFinishAbortingStream = true; // Signal completion
	}

	// Checkpoints - TODO: Remove or replace with standard git via MCP command tool

	// Tools - TODO: Replace implementations with MCP calls via this.mcpHub

	async executeCommandTool(command: string): Promise<[boolean, ToolResponse]> {
		console.log(`[EXECUTE COMMAND STUB] Command: ${command}`);
		// Placeholder: Simulate command execution via MCP
		try {
			const result = await this.mcpHub.callTool(
				"mcp-server-commands",
				"run_command",
				{ command }
			);
			const output = result.content
				.map((c: any) => (c.type === "text" ? c.text : "")) // Added type annotation
				.join("\n");
			return [false, `Command executed.\nOutput:\n${output || "(No output)"}`];
		} catch (error: any) {
			// Added type annotation
			console.error("Error calling run_command tool:", error);
			return [
				false,
				formatResponse.toolError(
					`Failed to execute command: ${
						error instanceof Error ? error.message : String(error)
					}`
				),
			];
		}
	}

	shouldAutoApproveTool(toolName: ToolUseName): boolean {
		// TODO: Get settings from stateManager
		// For now, default to false
		return false;
	}

	private formatErrorWithStatusCode(error: any): string {
		// Keep 'any' here as error structure varies
		// ... (keep existing logic) ...
		const statusCode =
			error.status ||
			error.statusCode ||
			(error.response && error.response.status);
		const message =
			error.message ?? JSON.stringify(serializeError(error), null, 2);
		return statusCode && !message.includes(statusCode.toString())
			? `${statusCode} - ${message}`
			: message;
	}

	async *attemptApiRequest(previousApiReqIndex: number): ApiStream {
		// TODO: Adapt SYSTEM_PROMPT generation
		// await pWaitFor(() => this.mcpHub.isConnecting !== true, { timeout: 10_000 }).catch(() => {
		// 	console.error("MCP servers failed to connect in time")
		// })

		// const disableBrowserTool = false; // TODO: Get from config
		// const modelSupportsComputerUse = this.api.getModel().info.supportsComputerUse ?? false;
		// const supportsComputerUse = modelSupportsComputerUse && !disableBrowserTool;

		// let systemPrompt = await SYSTEM_PROMPT(cwd, supportsComputerUse, this.mcpHub, this.browserSettings); // TODO: Adapt SYSTEM_PROMPT

		// TODO: Adapt custom instructions, rules, ignore logic
		// ...

		// Simplified system prompt for now
		let systemPrompt = "You are a helpful AI assistant.";

		const {
			conversationHistoryDeletedRange: updatedDeletedRange, // Renamed to avoid conflict
			updatedConversationHistoryDeletedRange: didRangeUpdate, // Renamed for clarity
			truncatedConversationHistory,
		} = this.contextManager.getNewContextMessagesAndMetadata(
			// TODO: Adapt ContextManager
			this.apiConversationHistory,
			this.clineMessages,
			this.api,
			this.conversationHistoryDeletedRange,
			previousApiReqIndex
		);

		if (didRangeUpdate) {
			// Use the correct boolean flag
			this.conversationHistoryDeletedRange = updatedDeletedRange; // Use the updated range
			await this.saveClineMessagesAndUpdateHistory();
		}

		let stream = this.api.createMessage(
			systemPrompt,
			truncatedConversationHistory // Use the truncated history
		);
		const iterator = stream[Symbol.asyncIterator]();

		try {
			this.isWaitingForFirstChunk = true;
			const firstChunk = await iterator.next();
			yield firstChunk.value;
			this.isWaitingForFirstChunk = false;
		} catch (error: any) {
			// Added type annotation
			// TODO: Adapt error handling and retry logic
			console.error("API request failed on first chunk:", error);
			const errorMessage = this.formatErrorWithStatusCode(error);
			// Simulate asking user to retry - in real client, this would involve MCP messages
			const { response } = await this.ask("api_req_failed", errorMessage);
			if (response !== "yesButtonClicked") {
				throw new Error("API request failed and user did not retry");
			}
			await this.say("api_req_retried");
			yield* this.attemptApiRequest(previousApiReqIndex); // Retry
			return;
		}

		yield* iterator; // Yield remaining chunks
	}

	async presentAssistantMessage() {
		// TODO: This entire method needs heavy refactoring.
		// - Replace `ask`/`say` with MCP client communication.
		// - Replace direct tool execution (fs, terminal, browser) with `this.mcpHub.callTool`.
		// - Remove VS Code specific logic (DiffViewProvider, notifications).

		if (this.abort) throw new Error("Cline instance aborted");
		if (this.presentAssistantMessageLocked) {
			this.presentAssistantMessageHasPendingUpdates = true;
			return;
		}
		this.presentAssistantMessageLocked = true;
		this.presentAssistantMessageHasPendingUpdates = false;

		if (
			this.currentStreamingContentIndex >= this.assistantMessageContent.length
		) {
			if (this.didCompleteReadingStream) this.userMessageContentReady = true;
			this.presentAssistantMessageLocked = false;
			return;
		}

		const block = cloneDeep(
			this.assistantMessageContent[this.currentStreamingContentIndex]
		);

		console.log(`[PRESENT STUB] Processing block type: ${block.type}`);

		let toolResultContent: ToolResponse | null = null; // To store the result of the executed tool

		try {
			// Wrap tool execution in try/catch
			if (block.type === "text") {
				if (!this.didRejectTool && !this.didAlreadyUseTool) {
					let content = block.content;
					// ... (Keep content cleaning logic) ...
					content =
						content
							?.replace(/<thinking>\s?/g, "")
							.replace(/\s?<\/thinking>/g, "") || "";
					// ... (Keep partial tag removal logic) ...
					await this.say("text", content, undefined, block.partial);
				}
			} else if (block.type === "tool_use") {
				console.log(`[PRESENT STUB] Tool use: ${block.name}`);
				if (this.didRejectTool || this.didAlreadyUseTool) {
					toolResultContent = `Skipping tool ${block.name} due to previous rejection or tool use.`;
				} else {
					// --- Simplified Tool Execution Logic ---
					let didApprove = true; // Assume auto-approval for now or simulate approval
					if (!this.shouldAutoApproveTool(block.name)) {
						// Simulate asking for approval via MCP
						const approvalResult = await this.ask(
							"tool",
							`Approve tool: ${block.name}? Params: ${JSON.stringify(
								block.params
							)}`
						);
						didApprove = approvalResult.response === "yesButtonClicked";
						if (!didApprove) {
							toolResultContent = formatResponse.toolDenied();
							this.didRejectTool = true;
						}
					}

					if (didApprove) {
						// --- Replace with MCP Calls ---
						try {
							switch (block.name) {
								case "read_file":
									if (!block.params.path) throw new Error("Missing path");
									const readResult = await this.mcpHub.callTool(
										"server-filesystem",
										"read_file",
										{ path: block.params.path }
									);
									toolResultContent =
										readResult.content
											.map((c: any) => (c.type === "text" ? c.text : "")) // Added type annotation
											.join("\n") || "(Empty file)";
									break;
								case "write_to_file":
									if (!block.params.path || !block.params.content)
										throw new Error("Missing path or content");
									await this.mcpHub.callTool(
										"server-filesystem",
										"write_file",
										{ path: block.params.path, content: block.params.content }
									);
									toolResultContent = `File ${block.params.path} written successfully.`;
									this.didEditFile = true; // Assume edit happened
									break;
								case "replace_in_file":
									if (!block.params.path || !block.params.diff)
										throw new Error("Missing path or diff");
									// NOTE: server-filesystem 'edit_file' expects different format. Need to adapt or use write_file.
									// For now, simulate success.
									console.warn(
										"replace_in_file simulation: Using write_file logic via MCP is complex, simulating success."
									);
									toolResultContent = `File ${block.params.path} changes simulated successfully.`;
									this.didEditFile = true;
									break;
								case "list_files":
									if (!block.params.path) throw new Error("Missing path");
									const listResult = await this.mcpHub.callTool(
										"server-filesystem",
										"list_directory",
										{ path: block.params.path }
									);
									// The server-filesystem tool returns a simple string list
									toolResultContent =
										listResult.content
											.map((c: any) => (c.type === "text" ? c.text : "")) // Added type annotation
											.join("\n") || "(Empty directory)";
									break;
								case "execute_command":
									if (!block.params.command) throw new Error("Missing command");
									const cmdResult = await this.mcpHub.callTool(
										"mcp-server-commands",
										"run_command",
										{ command: block.params.command }
									);
									toolResultContent =
										cmdResult.content
											.map((c: any) => (c.type === "text" ? c.text : "")) // Added type annotation
											.join("\n") || "(No command output)";
									break;
								// TODO: Add cases for other tools (search, list_code_definitions, browser, mcp calls, ask, attempt_completion)
								// These will require mapping to appropriate MCP server tools.
								case "ask_followup_question":
									if (!block.params.question)
										throw new Error("Missing question");
									const askResult = await this.ask(
										"followup",
										JSON.stringify(block.params)
									); // Use existing ask stub
									toolResultContent = formatResponse.toolResult(
										`<answer>\n${askResult.text}\n</answer>`,
										askResult.images
									);
									break;
								case "attempt_completion":
									if (!block.params.result) throw new Error("Missing result");
									await this.say(
										"completion_result",
										block.params.result,
										undefined,
										false
									);
									// Simulate asking for completion approval
									const completionResult = await this.ask(
										"completion_result",
										""
									);
									if (completionResult.response === "yesButtonClicked") {
										toolResultContent = ""; // End loop signal
									} else {
										await this.say(
											"user_feedback",
											completionResult.text,
											completionResult.images
										);
										toolResultContent = formatResponse.toolResult(
											`<user_message>\n${completionResult.text}\n</user_message>`,
											completionResult.images
										);
									}
									break;
								default:
									console.warn(`Unhandled tool: ${block.name}`);
									toolResultContent = formatResponse.toolError(
										`Tool "${block.name}" is not yet implemented in standalone client.`
									);
							}
							this.didAlreadyUseTool = true; // Mark tool as used for this turn
						} catch (error: any) {
							// Added type annotation
							console.error(`Error executing tool ${block.name}:`, error);
							toolResultContent = formatResponse.toolError(
								`Error executing tool ${block.name}: ${
									error instanceof Error ? error.message : String(error)
								}`
							);
							this.didAlreadyUseTool = true; // Also mark as used on error
						}
					}
				}
			}
		} catch (e: any) {
			// Added type annotation
			// Catch errors during the block processing itself (e.g., errors in `say` stub)
			console.error(
				"Error during presentAssistantMessage block processing:",
				e
			);
			toolResultContent = formatResponse.toolError(
				`Internal error processing assistant message: ${
					e instanceof Error ? e.message : String(e)
				}`
			);
			this.didAlreadyUseTool = true; // Prevent further processing this turn
		}

		// --- Post-processing after block handling ---
		if (toolResultContent !== null) {
			// Format and add the tool result to the user message content for the next turn
			this.userMessageContent.push({ type: "text", text: `Tool Result:` }); // Simple header
			if (typeof toolResultContent === "string") {
				this.userMessageContent.push({ type: "text", text: toolResultContent });
			} else {
				this.userMessageContent.push(...toolResultContent);
			}
		}

		this.presentAssistantMessageLocked = false;

		if (!block.partial || this.didRejectTool || this.didAlreadyUseTool) {
			if (
				this.currentStreamingContentIndex ===
				this.assistantMessageContent.length - 1
			) {
				this.userMessageContentReady = true; // Last block processed
			}
			this.currentStreamingContentIndex++;
			if (
				this.currentStreamingContentIndex < this.assistantMessageContent.length
			) {
				this.presentAssistantMessage(); // Process next block if available
			}
		}

		if (this.presentAssistantMessageHasPendingUpdates) {
			this.presentAssistantMessage(); // Handle pending updates if any
		}
	}

	async recursivelyMakeClineRequests(
		userContent: UserContent,
		includeFileDetails: boolean = false
	): Promise<boolean> {
		// ... (Keep mistake/auto-approval limit checks, adapt SYSTEM_PROMPT, context management) ...

		// TODO: Adapt SYSTEM_PROMPT call
		// const systemPrompt = await SYSTEM_PROMPT(cwd, false, this.mcpHub, this.browserSettings);
		const systemPrompt = "You are a helpful AI assistant."; // Simplified

		// TODO: Adapt context management
		const contextManagementMetadata = {
			truncatedConversationHistory: this.apiConversationHistory,
			conversationHistoryDeletedRange: this.conversationHistoryDeletedRange,
		};

		// TODO: Adapt environment details fetching using MCP tools
		// const [parsedUserContent, environmentDetails] = await this.loadContext(userContent, includeFileDetails);
		const parsedUserContent = userContent; // Placeholder
		const environmentDetails =
			"<environment_details>\n# Current Mode\nACT MODE\n</environment_details>"; // Placeholder

		userContent = parsedUserContent;
		userContent.push({ type: "text", text: environmentDetails });

		await this.addToApiConversationHistory({
			role: "user",
			content: userContent,
		});

		// TODO: Remove telemetry
		// telemetryService.captureConversationTurnEvent(this.taskId, this.apiProvider, this.api.getModel().id, "user");

		// TODO: Adapt api_req_started message sending via MCP
		// await this.say("api_req_started", JSON.stringify({ request: ... }));

		// TODO: Remove checkpoint logic
		// ...

		try {
			// ... (Keep API request logic, streaming, error handling, token counting) ...
			const stream = this.attemptApiRequest(0); // Placeholder index
			let assistantMessage = "";
			this.isStreaming = true;

			for await (const chunk of stream) {
				if (!chunk) continue;
				if (chunk.type === "text") {
					assistantMessage += chunk.text;
					this.assistantMessageContent =
						parseAssistantMessage(assistantMessage); // TODO: Adapt parseAssistantMessage
					this.presentAssistantMessage(); // Trigger processing
				}
				// TODO: Handle other chunk types (usage, reasoning)
				if (this.abort || this.didRejectTool || this.didAlreadyUseTool) break;
			}

			this.isStreaming = false;
			this.didCompleteReadingStream = true;

			// Ensure final partial messages are marked complete
			this.assistantMessageContent.forEach((b) => (b.partial = false));
			this.presentAssistantMessage(); // Process any remaining/completed blocks

			// TODO: Adapt API usage update logic
			// ...

			if (this.abort) throw new Error("Cline instance aborted");

			await pWaitFor(() => this.userMessageContentReady); // Wait for block processing

			if (assistantMessage.length > 0) {
				await this.addToApiConversationHistory({
					role: "assistant",
					content: [{ type: "text", text: assistantMessage }],
				});
				// TODO: Remove telemetry
				// telemetryService.captureConversationTurnEvent(this.taskId, this.apiProvider, this.api.getModel().id, "assistant");

				const didToolUse = this.assistantMessageContent.some(
					(b) => b.type === "tool_use"
				);
				if (!didToolUse) {
					this.userMessageContent.push({
						type: "text",
						text: formatResponse.noToolsUsed(),
					}); // TODO: Adapt formatResponse
					this.consecutiveMistakeCount++;
				}
				// Recursive call
				return await this.recursivelyMakeClineRequests(this.userMessageContent);
			} else {
				await this.say("error", "Empty API response."); // Use adapted say
				await this.addToApiConversationHistory({
					role: "assistant",
					content: [{ type: "text", text: "Failure: No response." }],
				});
				return false; // Don't loop on empty response
			}
		} catch (error: any) {
			// Added type annotation
			console.error("Error in API request loop:", error);
			await this.say(
				"error",
				`API request failed: ${
					error instanceof Error ? error.message : String(error)
				}`
			); // Use adapted say
			return true; // End loop on error
		}
	}

	async loadContext(
		userContent: UserContent,
		includeFileDetails: boolean = false
	): Promise<[UserContent, string]> {
		// TODO: Adapt parseMentions to use MCP fetch tool if needed
		const parsedUserContent = await Promise.all(
			userContent.map(async (block: Anthropic.ContentBlockParam) => {
				// Added type annotation
				if (
					block.type === "text" &&
					(block.text.includes("<feedback>") ||
						block.text.includes("<answer>") ||
						block.text.includes("<task>") ||
						block.text.includes("<user_message>"))
				) {
					// return { ...block, text: await parseMentions(block.text, cwd, this.urlContentFetcher) }; // Replace urlContentFetcher
					return { ...block, text: block.text }; // Placeholder - mention parsing needs rework
				}
				return block;
			})
		);

		// TODO: Adapt getEnvironmentDetails
		const environmentDetails = await this.getEnvironmentDetails(
			includeFileDetails
		);
		return [parsedUserContent, environmentDetails];
	}

	async getEnvironmentDetails(
		includeFileDetails: boolean = false
	): Promise<string> {
		// TODO: Reimplement using MCP tools (list_files, mcp-server-commands for time/timezone?)
		let details = "";
		details +=
			"\n\n# VSCode Visible Files\n(Not available in standalone client)";
		details += "\n\n# VSCode Open Tabs\n(Not available in standalone client)";
		details +=
			"\n\n# Actively Running Terminals\n(Not available in standalone client)";
		details += "\n\n# Inactive Terminals\n(Not available in standalone client)";

		// Get time (basic Node.js version)
		const now = new Date();
		details += `\n\n# Current Time\n${now.toLocaleString()}`; // Simpler format

		if (includeFileDetails) {
			details += `\n\n# Current Working Directory (${cwd.toPosix()}) Files\n`; // TODO: Adapt cwd
			try {
				const listResult = await this.mcpHub.callTool(
					"server-filesystem",
					"list_directory",
					{ path: cwd }
				); // Use cwd placeholder
				const fileList = listResult.content
					.map((c: any) => (c.type === "text" ? c.text : "")) // Added type annotation
					.join("\n");
				// TODO: Adapt formatFilesList or simplify output
				details += fileList || "(Could not list files)";
			} catch (error: any) {
				// Added type annotation
				details += `(Error listing files: ${
					error instanceof Error ? error.message : String(error)
				})`;
			}
		}

		details += "\n\n# Current Mode\nACT MODE"; // Assuming always ACT mode for client

		return `<environment_details>\n${details.trim()}\n</environment_details>`;
	}
}
