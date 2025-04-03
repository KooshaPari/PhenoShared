import { Anthropic } from "@anthropic-ai/sdk";
// import * as diff from "diff"; // Diff view removed
import * as path from "path";
import { ClineIgnoreController, LOCK_TEXT_SYMBOL } from "../ignore/ClineIgnoreController"; // Adjusted path

export const formatResponse = {
	toolDenied: () => `The user denied this operation.`,

	toolError: (error?: string) => `The tool execution failed with the following error:\n<error>\n${error}\n</error>`,

	clineIgnoreError: (path: string) =>
		`Access to ${path} is blocked by the .clineignore file settings. You must try to continue in the task without using this file, or ask the user to update the .clineignore file.`,

	noToolsUsed: () =>
		`[ERROR] You did not use a tool in your previous response! Please retry with a tool use.

${toolUseInstructionsReminder}

# Next Steps

If you have completed the user's task, use the attempt_completion tool.
If you require additional information from the user, use the ask_followup_question tool.
Otherwise, if you have not completed the task and do not need additional information, then proceed with the next step of the task.
(This is an automated message, so do not respond to it conversationally.)`,

	tooManyMistakes: (feedback?: string) =>
		`You seem to be having trouble proceeding. The user has provided the following feedback to help guide you:\n<feedback>\n${feedback}\n</feedback>`,

	missingToolParameterError: (paramName: string) =>
		`Missing value for required parameter '${paramName}'. Please retry with complete response.\n\n${toolUseInstructionsReminder}`,

	invalidMcpToolArgumentError: (serverName: string, toolName: string) =>
		`Invalid JSON argument used with ${serverName} for ${toolName}. Please retry with a properly formatted JSON argument.`,

	toolResult: (text: string, images?: string[]): string | Array<Anthropic.TextBlockParam | Anthropic.ImageBlockParam> => {
		if (images && images.length > 0) {
			const textBlock: Anthropic.TextBlockParam = { type: "text", text };
			const imageBlocks: Anthropic.ImageBlockParam[] = formatImagesIntoBlocks(images);
			// Placing images after text leads to better results
			return [textBlock, ...imageBlocks];
		} else {
			return text;
		}
	},

	imageBlocks: (images?: string[]): Anthropic.ImageBlockParam[] => {
		return formatImagesIntoBlocks(images);
	},

	formatFilesList: (
		absolutePath: string,
		files: string[],
		didHitLimit: boolean,
		clineIgnoreController?: ClineIgnoreController,
	): string => {
		const sorted = files
			.map((file) => {
				// convert absolute path to relative path
				const relativePath = path.relative(absolutePath, file).replace(/\\/g, "/"); // Ensure forward slashes
				return file.endsWith("/") ? relativePath + "/" : relativePath;
			})
			.sort((a, b) => {
				const aParts = a.split("/");
				const bParts = b.split("/");
				for (let i = 0; i < Math.min(aParts.length, bParts.length); i++) {
					if (aParts[i] !== bParts[i]) {
						if (i + 1 === aParts.length && i + 1 < bParts.length) return -1;
						if (i + 1 === bParts.length && i + 1 < aParts.length) return 1;
						return aParts[i].localeCompare(bParts[i], undefined, { numeric: true, sensitivity: "base" });
					}
				}
				return aParts.length - bParts.length;
			});

		const clineIgnoreParsed = clineIgnoreController
			? sorted.map((filePath) => {
					const absoluteFilePath = path.resolve(absolutePath, filePath);
					const isIgnored = !clineIgnoreController.validateAccess(absoluteFilePath);
					if (isIgnored) {
						return LOCK_TEXT_SYMBOL + " " + filePath;
					}
					return filePath;
				})
			: sorted;

		if (didHitLimit) {
			return `${clineIgnoreParsed.join("\n")}\n\n(File list truncated. Use list_files on specific subdirectories if you need to explore further.)`;
		} else if (clineIgnoreParsed.length === 0 || (clineIgnoreParsed.length === 1 && clineIgnoreParsed[0] === "")) {
			return "No files found.";
		} else {
			return clineIgnoreParsed.join("\n");
		}
	},

    // Removed createPrettyPatch as diff view is removed

	taskResumption: (
		mode: "plan" | "act",
		agoText: string,
		cwd: string,
		wasRecent: boolean | 0 | undefined,
		responseText?: string,
	) => {
        // Simplified message for standalone client
		return `[TASK RESUMPTION] This task was interrupted ${agoText}. The current working directory is '${cwd.replace(/\\/g, "/")}'. Please reassess the task context and proceed.${
			responseText
				? `\n\nNew instructions for task continuation:\n<user_message>\n${responseText}\n</user_message>`
				: ""
		}`;
	},

	planModeInstructions: () => {
        // Standalone client likely won't use plan mode in the same way
		return `(PLAN MODE is not directly applicable in this client. Operate in ACT MODE.)`;
	},

    // Removed fileEditWithUserChanges and fileEditWithoutUserChanges as diff view is removed
    fileEditResult: (relPath: string, finalContent: string | undefined, newProblemsMessage?: string) =>
        `The content was successfully saved to ${relPath.replace(/\\/g, "/")}.\n\n` +
        `Here is the full, updated content of the file that was saved:\n\n` +
		`<final_file_content path="${relPath.replace(/\\/g, "/")}">\n${finalContent}\n</final_file_content>\n\n` +
		`IMPORTANT: For any future changes to this file, use the final_file_content shown above as your reference.\n\n` +
		`${newProblemsMessage || ""}`,


	diffError: (relPath: string, originalContent: string | undefined) =>
        // Simplified error message as diff view is removed
		`The SEARCH block content did not match the file content for ${relPath.replace(/\\/g, "/")}. The file was not modified.\n\n` +
        `Original content (if available):\n<file_content path="${relPath.replace(/\\/g, "/")}">\n${originalContent || "(Could not retrieve original content)"}\n</file_content>\n\n` +
		`Please try the operation again with corrected SEARCH blocks or consider using write_to_file if necessary.`,

	toolAlreadyUsed: (toolName: string) =>
		`Tool [${toolName}] was not executed because a tool has already been used in this message. Only one tool may be used per message. You must assess the first tool's result before proceeding to use the next tool.`,

	clineIgnoreInstructions: (content: string) =>
		`# .clineignore\n\n(The following is provided by a root-level .clineignore file where the user has specified files and directories that should not be accessed. Attempting to access ignored files will result in an error.)\n\n${content}\n.clineignore`, // Removed lock symbol reference

	clineRulesDirectoryInstructions: (cwd: string, content: string) =>
		`# .clinerules/\n\nThe following is provided by a root-level .clinerules/ directory where the user has specified instructions for this working directory (${cwd.replace(/\\/g, "/")})\n\n${content}`,

	clineRulesFileInstructions: (cwd: string, content: string) =>
		`# .clinerules\n\nThe following is provided by a root-level .clinerules file where the user has specified instructions for this working directory (${cwd.replace(/\\/g, "/")})\n\n${content}`,
};

// to avoid circular dependency
const formatImagesIntoBlocks = (images?: string[]): Anthropic.ImageBlockParam[] => {
	return images
		? images.map((dataUrl) => {
				// data:image/png;base64,base64string
				const [rest, base64] = dataUrl.split(",");
				const mimeType = rest?.split(":")?.[1]?.split(";")?.[0]; // Add safe navigation
                if (!mimeType || !base64) {
                    console.warn("Skipping invalid data URL for image block:", dataUrl.substring(0, 50) + "...");
                    return null; // Skip invalid data URLs
                }
				return {
					type: "image",
					source: {
						type: "base64",
						media_type: mimeType, // Remove explicit type assertion
						data: base64,
					},
				} as Anthropic.ImageBlockParam;
			}).filter(block => block !== null) as Anthropic.ImageBlockParam[] // Filter out nulls
		: [];
};

const toolUseInstructionsReminder = `# Reminder: Instructions for Tool Use

Tool uses are formatted using XML-style tags. The tool name is enclosed in opening and closing tags, and each parameter is similarly enclosed within its own set of tags. Here's the structure:

<tool_name>
<parameter1_name>value1</parameter1_name>
<parameter2_name>value2</parameter2_name>
...
</tool_name>

For example:

<attempt_completion>
<result>
I have completed the task...
</result>
</attempt_completion>

Always adhere to this format for all tool uses to ensure proper parsing and execution.`;
