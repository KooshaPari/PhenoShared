import { Anthropic } from "@anthropic-ai/sdk";
import { ClineApiReqInfo, ClineMessage } from "../../shared/ExtensionMessage.js"; // Added .js
import { ApiHandler } from "../../api/index.js"; // Added .js
// import { OpenAiHandler } from "../../api/providers/openai"; // Removed unused import

export class ContextManager {
	getNewContextMessagesAndMetadata(
		apiConversationHistory: Anthropic.Messages.MessageParam[],
		clineMessages: ClineMessage[], // This might be less relevant if state is managed differently
		api: ApiHandler,
		conversationHistoryDeletedRange: [number, number] | undefined,
		previousApiReqIndex: number,
	) {
		let updatedConversationHistoryDeletedRange = false;

		// If the previous API request's total token usage is close to the context window, truncate the conversation history to free up space for the new request
		if (previousApiReqIndex >= 0) {
			const previousRequest = clineMessages[previousApiReqIndex]; // Need clineMessages for this logic
			if (previousRequest && previousRequest.text) {
				const { tokensIn, tokensOut, cacheWrites, cacheReads }: ClineApiReqInfo = JSON.parse(previousRequest.text);
				const totalTokens = (tokensIn || 0) + (tokensOut || 0) + (cacheWrites || 0) + (cacheReads || 0);
				const contextWindow = api.getModel().info.contextWindow || 128_000;
				// Removed OpenAI specific logic for context window adjustment
				let maxAllowedSize: number;
				// Corrected switch statement structure
				switch (contextWindow) {
					// case 64_000: // Removed deepseek specific case
					// 	maxAllowedSize = contextWindow - 27_000;
					// 	break; // Keep break if case is uncommented
					case 128_000: // most models
						maxAllowedSize = contextWindow - 30_000;
						break;
					case 200_000: // claude models
						maxAllowedSize = contextWindow - 40_000;
						break;
					default:
						maxAllowedSize = Math.max(contextWindow - 40_000, contextWindow * 0.8);
						break; // Added missing break for default case
				}

				if (totalTokens >= maxAllowedSize) {
					const keep = totalTokens / 2 > maxAllowedSize ? "quarter" : "half";
					conversationHistoryDeletedRange = this.getNextTruncationRange(
						apiConversationHistory,
						conversationHistoryDeletedRange,
						keep,
					);
					updatedConversationHistoryDeletedRange = true;
				}
			}
		}

		const truncatedConversationHistory = this.getTruncatedMessages(apiConversationHistory, conversationHistoryDeletedRange);

		return {
			conversationHistoryDeletedRange: conversationHistoryDeletedRange,
			updatedConversationHistoryDeletedRange: updatedConversationHistoryDeletedRange,
			truncatedConversationHistory: truncatedConversationHistory,
		};
	}

	public getNextTruncationRange(
		apiMessages: Anthropic.Messages.MessageParam[],
		currentDeletedRange: [number, number] | undefined, // Corrected tuple syntax
		keep: "half" | "quarter"
	): [number, number] { // Corrected tuple syntax
		const rangeStartIndex = 1; // Always keep the first message (initial task)
		const startOfRest = currentDeletedRange ? currentDeletedRange[1] + 1 : 1;

        // Ensure startOfRest is within bounds
        if (startOfRest >= apiMessages.length) {
            return [rangeStartIndex, rangeStartIndex]; // Nothing left to remove beyond the first message
        }

		let messagesToRemove: number;
        const remainingMessages = apiMessages.length - startOfRest;

        if (remainingMessages <= 0) {
             return [rangeStartIndex, rangeStartIndex]; // Cannot remove more
        }

		if (keep === "half") {
			messagesToRemove = Math.floor(remainingMessages / 4) * 2; // Keep even number
		} else { // keep === "quarter"
			messagesToRemove = Math.floor((remainingMessages * 3) / 4 / 2) * 2;
		}

        // Ensure we remove at least 2 messages (one user/assistant pair) if possible
        messagesToRemove = Math.max(messagesToRemove, 2);
        // Ensure we don't try to remove more messages than available
        messagesToRemove = Math.min(messagesToRemove, remainingMessages);
        // Ensure messagesToRemove is even
        if (messagesToRemove % 2 !== 0) {
            messagesToRemove = Math.max(0, messagesToRemove - 1);
        }

        if (messagesToRemove === 0 && remainingMessages >= 2) {
            messagesToRemove = 2; // Force remove at least one pair if possible
        } else if (messagesToRemove === 0) {
             return [rangeStartIndex, rangeStartIndex]; // Cannot remove a pair
        }


		let rangeEndIndex = startOfRest + messagesToRemove - 1;

        // Ensure rangeEndIndex is valid
        rangeEndIndex = Math.min(rangeEndIndex, apiMessages.length - 1);

		// Adjust rangeEndIndex to ensure the last removed message is a user message
        // This assumes Anthropic format (user, assistant, user, assistant...)
        if (rangeEndIndex >= rangeStartIndex && apiMessages[rangeEndIndex]?.role !== "user") {
             rangeEndIndex = Math.max(rangeStartIndex, rangeEndIndex - 1); // Go back one, but not before start
        }
        // Ensure start is less than or equal to end
        if (rangeStartIndex > rangeEndIndex) {
             return [rangeStartIndex, rangeStartIndex]; // Effectively removes nothing new
        }

		return [rangeStartIndex, rangeEndIndex];
	}

	public getTruncatedMessages(
		messages: Anthropic.Messages.MessageParam[],
		deletedRange: [number, number] | undefined // Corrected tuple syntax
	): Anthropic.Messages.MessageParam[] {
		if (!deletedRange || deletedRange[0] > deletedRange[1]) { // Add check for invalid range
			return messages;
		}

		const [start, end] = deletedRange;
        // Ensure indices are within bounds before slicing
        const safeStart = Math.max(0, start);
        const safeEnd = Math.min(messages.length -1 , end);

        if (safeStart > safeEnd || safeStart >= messages.length) {
            return messages; // Invalid range or nothing to remove
        }

		// Slice indices are exclusive for the end, so add 1
		return [...messages.slice(0, safeStart), ...messages.slice(safeEnd + 1)];
	}
}
