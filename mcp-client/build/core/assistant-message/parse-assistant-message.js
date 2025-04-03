import { toolParamNames, toolUseNames } from ".";
export function parseAssistantMessage(assistantMessage) {
    const contentBlocks = [];
    let currentTextContent = undefined;
    let currentTextContentStartIndex = 0;
    let currentToolUse = undefined;
    let currentToolUseStartIndex = 0;
    let currentParamName = undefined;
    let currentParamValueStartIndex = 0;
    let accumulator = "";
    for (let i = 0; i < assistantMessage.length; i++) {
        const char = assistantMessage[i];
        accumulator += char;
        // there should not be a param without a tool use
        if (currentToolUse && currentParamName) {
            const currentParamValue = accumulator.slice(currentParamValueStartIndex);
            const paramClosingTag = `</${currentParamName}>`;
            if (currentParamValue.endsWith(paramClosingTag)) {
                // end of param value
                currentToolUse.params[currentParamName] = currentParamValue.slice(0, -paramClosingTag.length).trim();
                currentParamName = undefined;
                continue;
            }
            else {
                // partial param value is accumulating
                // Update the partial value in the current tool use object
                if (currentToolUse.params) {
                    currentToolUse.params[currentParamName] = currentParamValue.trim();
                }
                continue;
            }
        }
        // no currentParamName
        if (currentToolUse) {
            const currentToolValue = accumulator.slice(currentToolUseStartIndex);
            const toolUseClosingTag = `</${currentToolUse.name}>`;
            if (currentToolValue.endsWith(toolUseClosingTag)) {
                // end of a tool use
                currentToolUse.partial = false;
                contentBlocks.push(currentToolUse);
                currentToolUse = undefined;
                currentTextContentStartIndex = i + 1; // Reset text start index after tool
                continue;
            }
            else {
                const possibleParamOpeningTags = toolParamNames.map((name) => `<${name}>`);
                let didStartParam = false;
                for (const paramOpeningTag of possibleParamOpeningTags) {
                    if (accumulator.endsWith(paramOpeningTag)) {
                        // start of a new parameter
                        currentParamName = paramOpeningTag.slice(1, -1);
                        currentParamValueStartIndex = accumulator.length;
                        didStartParam = true;
                        break;
                    }
                }
                if (didStartParam) {
                    continue; // Move to next char to accumulate param value
                }
                // there's no current param, and not starting a new param
                // special case for write_to_file where file contents could contain the closing tag, in which case the param would have closed and we end up with the rest of the file contents here. To work around this, we get the string between the starting content tag and the LAST content tag.
                const contentParamName = "content";
                if (currentToolUse.name === "write_to_file" && accumulator.endsWith(`</${contentParamName}>`)) {
                    const toolContent = accumulator.slice(currentToolUseStartIndex);
                    const contentStartTag = `<${contentParamName}>`;
                    const contentEndTag = `</${contentParamName}>`;
                    const contentStartIndex = toolContent.indexOf(contentStartTag) + contentStartTag.length;
                    const contentEndIndex = toolContent.lastIndexOf(contentEndTag);
                    if (contentStartIndex !== -1 && contentEndIndex !== -1 && contentEndIndex > contentStartIndex) {
                        currentToolUse.params[contentParamName] = toolContent.slice(contentStartIndex, contentEndIndex).trim();
                        // Since we found the closing tag, assume this param is done for write_to_file special case
                        currentParamName = undefined;
                    }
                }
                // partial tool value is accumulating (but no param started)
                continue;
            }
        }
        // no currentToolUse
        let didStartToolUse = false;
        const possibleToolUseOpeningTags = toolUseNames.map((name) => `<${name}>`);
        for (const toolUseOpeningTag of possibleToolUseOpeningTags) {
            if (accumulator.endsWith(toolUseOpeningTag)) {
                // start of a new tool use
                currentToolUse = {
                    type: "tool_use",
                    name: toolUseOpeningTag.slice(1, -1),
                    params: {},
                    partial: true,
                };
                currentToolUseStartIndex = accumulator.length;
                // this also indicates the end of the current text content
                if (currentTextContent) {
                    currentTextContent.partial = false;
                    // remove the partially accumulated tool use tag from the end of text (<tool)
                    const textBeforeTool = accumulator.slice(currentTextContentStartIndex, i + 1 - toolUseOpeningTag.length);
                    currentTextContent.content = textBeforeTool.trim();
                    if (currentTextContent.content) { // Only push if there's actual text content
                        contentBlocks.push(currentTextContent);
                    }
                    currentTextContent = undefined;
                }
                didStartToolUse = true;
                break;
            }
        }
        if (!didStartToolUse) {
            // no tool use, so it must be text either at the beginning or between tools
            if (currentTextContent === undefined) {
                // Start new text block if we are not inside a tool
                currentTextContentStartIndex = i;
                currentTextContent = {
                    type: "text",
                    content: "", // Start empty
                    partial: true,
                };
            }
            // Update content of the current text block
            currentTextContent.content = accumulator.slice(currentTextContentStartIndex).trim();
        }
    }
    if (currentToolUse) {
        // stream did not complete tool call, add it as partial
        if (currentParamName) {
            // tool call has a parameter that was not completed
            currentToolUse.params[currentParamName] = accumulator.slice(currentParamValueStartIndex).trim();
        }
        contentBlocks.push(currentToolUse);
    }
    else if (currentTextContent) { // Use else if because only one can be active
        // stream did not complete text content, add it as partial
        // Ensure content is updated with the final accumulator value
        currentTextContent.content = accumulator.slice(currentTextContentStartIndex).trim();
        if (currentTextContent.content) { // Only push if there's content
            contentBlocks.push(currentTextContent);
        }
    }
    return contentBlocks;
}
