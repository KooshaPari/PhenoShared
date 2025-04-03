// import * as vscode from "vscode"; // Removed VSCode dependency
import { DEFAULT_CHAT_SETTINGS } from "../../shared/ChatSettings"; // Adjusted path
import { DEFAULT_BROWSER_SETTINGS } from "../../shared/BrowserSettings"; // Adjusted path
import { DEFAULT_AUTO_APPROVAL_SETTINGS } from "../../shared/AutoApprovalSettings"; // Adjusted path
/*
    Storage Adaptation Notes:
    - VS Code's globalState and secrets API are replaced.
    - Configuration (API keys, model IDs, settings) should be loaded from environment variables or a config file (e.g., config.json, .env).
    - Task history might be stored in memory, a local file (like db.json), or a database, depending on requirements.
    */
// --- Placeholder Functions (Need Implementation) ---
// These functions need to be implemented based on the chosen storage/config method.
// For now, they return default or undefined values.
async function getConfigValue(key, defaultValue) {
    // TODO: Implement reading from environment variables or config file
    // Example using environment variables:
    // const envVar = process.env[`CLINE_CLIENT_${key.toUpperCase()}`];
    // return envVar !== undefined ? envVar : defaultValue;
    console.warn(`[getConfigValue STUB] Reading key: ${key}. Returning default: ${defaultValue}`);
    return defaultValue;
}
async function setConfigValue(key, value) {
    // TODO: Implement writing to a config file if needed (env vars are read-only at runtime)
    console.warn(`[setConfigValue STUB] Setting key: ${key} - This might require writing to a config file.`);
}
async function getSecretValue(key) {
    // TODO: Implement reading secrets securely (e.g., from environment variables, dedicated secrets manager)
    // Example using environment variables:
    // return process.env[`CLINE_SECRET_${key.toUpperCase()}`];
    console.warn(`[getSecretValue STUB] Reading secret key: ${key}. Returning undefined.`);
    return undefined;
}
async function setSecretValue(key, value) {
    // TODO: Implement storing secrets securely if needed (usually set via environment)
    console.warn(`[setSecretValue STUB] Setting secret key: ${key} - Secrets should typically be set via environment variables.`);
}
// --- Adapted State Functions ---
export async function updateGlobalState(key, value) {
    // TODO: Adapt based on chosen storage method (e.g., update config file, update in-memory state)
    await setConfigValue(key, value);
}
export async function getGlobalState(key, defaultValue) {
    // TODO: Adapt based on chosen storage method
    return await getConfigValue(key, defaultValue);
}
export async function storeSecret(key, value) {
    await setSecretValue(key, value);
}
export async function getSecret(key) {
    return await getSecretValue(key);
}
// Workspace state is likely irrelevant for a standalone client
// export async function updateWorkspaceState(key: string, value: any) { /* ... */ }
// export async function getWorkspaceState(key: string) { /* ... */ }
export async function getAllExtensionState() {
    // TODO: Adapt this function to load all config/state from the chosen source (env vars, config file)
    const [
    // apiProvider, // Read directly from config/env
    // apiModelId, // Read directly from config/env
    apiKey, openRouterApiKey, clineApiKey, awsAccessKey, awsSecretKey, awsSessionToken, 
    // awsRegion, // Read directly from config/env
    // awsUseCrossRegionInference, // Read directly from config/env
    // awsBedrockUsePromptCache, // Read directly from config/env
    // awsBedrockEndpoint, // Read directly from config/env
    // awsProfile, // Read directly from config/env
    // awsUseProfile, // Read directly from config/env
    // vertexProjectId, // Read directly from config/env
    // vertexRegion, // Read directly from config/env
    // openAiBaseUrl, // Read directly from config/env
    openAiApiKey, 
    // openAiModelId, // Read directly from config/env
    // openAiModelInfo, // This might not be stored directly
    // ollamaModelId, // Read directly from config/env
    // ollamaBaseUrl, // Read directly from config/env
    // ollamaApiOptionsCtxNum, // Read directly from config/env
    // lmStudioModelId, // Read directly from config/env
    // lmStudioBaseUrl, // Read directly from config/env
    // anthropicBaseUrl, // Read directly from config/env
    geminiApiKey, openAiNativeApiKey, deepSeekApiKey, requestyApiKey, 
    // requestyModelId, // Read directly from config/env
    togetherApiKey, 
    // togetherModelId, // Read directly from config/env
    qwenApiKey, mistralApiKey, 
    // azureApiVersion, // Read directly from config/env
    // openRouterModelId, // Read directly from config/env
    // openRouterModelInfo, // This might not be stored directly
    // openRouterProviderSorting, // Read directly from config/env
    // lastShownAnnouncementId, // Likely irrelevant
    // customInstructions, // Read directly from config/env or file
    // taskHistory, // Needs separate loading mechanism
    // autoApprovalSettings, // Read directly from config/env
    // browserSettings, // Read directly from config/env
    // chatSettings, // Read directly from config/env
    // vsCodeLmModelSelector, // Irrelevant
    // liteLlmBaseUrl, // Read directly from config/env
    // liteLlmModelId, // Read directly from config/env
    // userInfo, // Needs separate handling
    // previousModeApiProvider, // Plan/Act mode likely simplified/removed
    // previousModeModelId, // Plan/Act mode likely simplified/removed
    // previousModeModelInfo, // Plan/Act mode likely simplified/removed
    // previousModeVsCodeLmModelSelector, // Irrelevant
    // previousModeThinkingBudgetTokens, // Plan/Act mode likely simplified/removed
    // qwenApiLine, // Read directly from config/env
    liteLlmApiKey, 
    // telemetrySetting, // Read directly from config/env
    asksageApiKey, 
    // asksageApiUrl, // Read directly from config/env
    xaiApiKey, 
    // thinkingBudgetTokens, // Read directly from config/env
    sambanovaApiKey,
    // planActSeparateModelsSettingRaw, // Plan/Act mode likely simplified/removed
    ] = await Promise.all([
        // getGlobalState("apiProvider") as Promise<ApiProvider | undefined>,
        // getGlobalState("apiModelId") as Promise<string | undefined>,
        getSecret("apiKey"),
        getSecret("openRouterApiKey"),
        getSecret("clineApiKey"),
        getSecret("awsAccessKey"),
        getSecret("awsSecretKey"),
        getSecret("awsSessionToken"),
        // getGlobalState("awsRegion"),
        // getGlobalState("awsUseCrossRegionInference"),
        // getGlobalState("awsBedrockUsePromptCache"),
        // getGlobalState("awsBedrockEndpoint"),
        // getGlobalState("awsProfile"),
        // getGlobalState("awsUseProfile"),
        // getGlobalState("vertexProjectId"),
        // getGlobalState("vertexRegion"),
        // getGlobalState("openAiBaseUrl"),
        getSecret("openAiApiKey"),
        // getGlobalState("openAiModelId"),
        // getGlobalState("openAiModelInfo"),
        // getGlobalState("ollamaModelId"),
        // getGlobalState("ollamaBaseUrl"),
        // getGlobalState("ollamaApiOptionsCtxNum"),
        // getGlobalState("lmStudioModelId"),
        // getGlobalState("lmStudioBaseUrl"),
        // getGlobalState("anthropicBaseUrl"),
        getSecret("geminiApiKey"),
        getSecret("openAiNativeApiKey"),
        getSecret("deepSeekApiKey"),
        getSecret("requestyApiKey"),
        // getGlobalState("requestyModelId"),
        getSecret("togetherApiKey"),
        // getGlobalState("togetherModelId"),
        getSecret("qwenApiKey"),
        getSecret("mistralApiKey"),
        // getGlobalState("azureApiVersion"),
        // getGlobalState("openRouterModelId"),
        // getGlobalState("openRouterModelInfo"),
        // getGlobalState("openRouterProviderSorting"),
        // getGlobalState("lastShownAnnouncementId"),
        // getGlobalState("customInstructions"),
        // getGlobalState("taskHistory"),
        // getGlobalState("autoApprovalSettings"),
        // getGlobalState("browserSettings"),
        // getGlobalState("chatSettings"),
        // getGlobalState("vsCodeLmModelSelector"),
        // getGlobalState("liteLlmBaseUrl"),
        // getGlobalState("liteLlmModelId"),
        // getGlobalState("userInfo"),
        // getGlobalState("previousModeApiProvider"),
        // getGlobalState("previousModeModelId"),
        // getGlobalState("previousModeModelInfo"),
        // getGlobalState("previousModeVsCodeLmModelSelector"),
        // getGlobalState("previousModeThinkingBudgetTokens"),
        // getGlobalState("qwenApiLine"),
        getSecret("liteLlmApiKey"),
        // getGlobalState("telemetrySetting"),
        getSecret("asksageApiKey"),
        // getGlobalState("asksageApiUrl"),
        getSecret("xaiApiKey"),
        // getGlobalState("thinkingBudgetTokens"),
        getSecret("sambanovaApiKey"),
        // getGlobalState("planActSeparateModelsSetting"),
    ]);
    // Read remaining config values
    const apiProvider = await getConfigValue("apiProvider", "gemini"); // Default to gemini
    const apiModelId = await getConfigValue("apiModelId");
    const awsRegion = await getConfigValue("awsRegion");
    const awsUseCrossRegionInference = await getConfigValue("awsUseCrossRegionInference");
    const awsBedrockUsePromptCache = await getConfigValue("awsBedrockUsePromptCache");
    const awsBedrockEndpoint = await getConfigValue("awsBedrockEndpoint");
    const awsProfile = await getConfigValue("awsProfile");
    const awsUseProfile = await getConfigValue("awsUseProfile");
    const vertexProjectId = await getConfigValue("vertexProjectId");
    const vertexRegion = await getConfigValue("vertexRegion");
    const openAiBaseUrl = await getConfigValue("openAiBaseUrl");
    const openAiModelId = await getConfigValue("openAiModelId");
    const openAiModelInfo = await getConfigValue("openAiModelInfo"); // Might need adjustment
    const ollamaModelId = await getConfigValue("ollamaModelId");
    const ollamaBaseUrl = await getConfigValue("ollamaBaseUrl");
    const ollamaApiOptionsCtxNum = await getConfigValue("ollamaApiOptionsCtxNum");
    const lmStudioModelId = await getConfigValue("lmStudioModelId");
    const lmStudioBaseUrl = await getConfigValue("lmStudioBaseUrl");
    const anthropicBaseUrl = await getConfigValue("anthropicBaseUrl");
    const requestyModelId = await getConfigValue("requestyModelId");
    const togetherModelId = await getConfigValue("togetherModelId");
    const azureApiVersion = await getConfigValue("azureApiVersion");
    const openRouterModelId = await getConfigValue("openRouterModelId");
    const openRouterModelInfo = await getConfigValue("openRouterModelInfo"); // Might need adjustment
    const openRouterProviderSorting = await getConfigValue("openRouterProviderSorting");
    const customInstructions = await getConfigValue("customInstructions");
    const autoApprovalSettings = await getConfigValue("autoApprovalSettings", DEFAULT_AUTO_APPROVAL_SETTINGS);
    const browserSettings = await getConfigValue("browserSettings", DEFAULT_BROWSER_SETTINGS);
    const chatSettings = await getConfigValue("chatSettings", DEFAULT_CHAT_SETTINGS);
    const liteLlmBaseUrl = await getConfigValue("liteLlmBaseUrl");
    const liteLlmModelId = await getConfigValue("liteLlmModelId");
    const qwenApiLine = await getConfigValue("qwenApiLine");
    const asksageApiUrl = await getConfigValue("asksageApiUrl");
    const thinkingBudgetTokens = await getConfigValue("thinkingBudgetTokens");
    const telemetrySetting = await getConfigValue("telemetrySetting", "unset");
    const planActSeparateModelsSetting = await getConfigValue("planActSeparateModelsSetting", false); // Default to false for standalone
    // Items needing separate handling:
    // const taskHistory = await getTaskHistory(); // Needs implementation
    // const userInfo = await getUserInfo(); // Needs implementation
    // const lastShownAnnouncementId = ... // Irrelevant
    // const vsCodeLmModelSelector = ... // Irrelevant
    // Previous mode settings are irrelevant
    return {
        apiConfiguration: {
            apiProvider,
            apiModelId,
            apiKey,
            openRouterApiKey,
            clineApiKey,
            awsAccessKey,
            awsSecretKey,
            awsSessionToken,
            awsRegion,
            awsUseCrossRegionInference,
            awsBedrockUsePromptCache,
            awsBedrockEndpoint,
            awsProfile,
            awsUseProfile,
            vertexProjectId,
            vertexRegion,
            openAiBaseUrl,
            openAiApiKey,
            openAiModelId,
            openAiModelInfo,
            ollamaModelId,
            ollamaBaseUrl,
            ollamaApiOptionsCtxNum,
            lmStudioModelId,
            lmStudioBaseUrl,
            anthropicBaseUrl,
            geminiApiKey,
            openAiNativeApiKey,
            deepSeekApiKey,
            requestyApiKey,
            requestyModelId,
            togetherApiKey,
            togetherModelId,
            qwenApiKey,
            qwenApiLine,
            mistralApiKey,
            azureApiVersion,
            openRouterModelId,
            openRouterModelInfo,
            openRouterProviderSorting,
            // vsCodeLmModelSelector, // Removed
            // o3MiniReasoningEffort, // This was read from vscode config, need alternative
            thinkingBudgetTokens,
            liteLlmBaseUrl,
            liteLlmModelId,
            liteLlmApiKey,
            asksageApiKey,
            asksageApiUrl,
            xaiApiKey,
            sambanovaApiKey,
        },
        // lastShownAnnouncementId, // Removed
        customInstructions,
        // taskHistory, // Removed (handled separately)
        autoApprovalSettings,
        browserSettings,
        chatSettings,
        // userInfo, // Removed (handled separately)
        // previousMode settings removed
        // mcpMarketplaceEnabled, // Read from config if needed
        telemetrySetting,
        planActSeparateModelsSetting,
    };
}
export async function updateApiConfiguration(apiConfiguration) {
    // TODO: Adapt this to write to the chosen config storage (e.g., config file)
    // This function might be less useful if config is primarily read-only from env vars.
    const { apiProvider, apiModelId, apiKey, openRouterApiKey, awsAccessKey, awsSecretKey, awsSessionToken, awsRegion, awsUseCrossRegionInference, awsBedrockUsePromptCache, awsBedrockEndpoint, awsProfile, awsUseProfile, vertexProjectId, vertexRegion, openAiBaseUrl, openAiApiKey, openAiModelId, openAiModelInfo, ollamaModelId, ollamaBaseUrl, ollamaApiOptionsCtxNum, lmStudioModelId, lmStudioBaseUrl, anthropicBaseUrl, geminiApiKey, openAiNativeApiKey, deepSeekApiKey, requestyApiKey, requestyModelId, togetherApiKey, togetherModelId, qwenApiKey, mistralApiKey, azureApiVersion, openRouterModelId, openRouterModelInfo, openRouterProviderSorting, liteLlmBaseUrl, liteLlmModelId, liteLlmApiKey, qwenApiLine, asksageApiKey, asksageApiUrl, xaiApiKey, thinkingBudgetTokens, clineApiKey, sambanovaApiKey } = apiConfiguration;
    await setConfigValue("apiProvider", apiProvider);
    await setConfigValue("apiModelId", apiModelId);
    await setSecretValue("apiKey", apiKey);
    await setSecretValue("openRouterApiKey", openRouterApiKey);
    await setSecretValue("awsAccessKey", awsAccessKey);
    await setSecretValue("awsSecretKey", awsSecretKey);
    await setSecretValue("awsSessionToken", awsSessionToken);
    await setConfigValue("awsRegion", awsRegion);
    await setConfigValue("awsUseCrossRegionInference", awsUseCrossRegionInference);
    await setConfigValue("awsBedrockUsePromptCache", awsBedrockUsePromptCache);
    await setConfigValue("awsBedrockEndpoint", awsBedrockEndpoint);
    await setConfigValue("awsProfile", awsProfile);
    await setConfigValue("awsUseProfile", awsUseProfile);
    await setConfigValue("vertexProjectId", vertexProjectId);
    await setConfigValue("vertexRegion", vertexRegion);
    await setConfigValue("openAiBaseUrl", openAiBaseUrl);
    await setSecretValue("openAiApiKey", openAiApiKey);
    await setConfigValue("openAiModelId", openAiModelId);
    await setConfigValue("openAiModelInfo", openAiModelInfo);
    await setConfigValue("ollamaModelId", ollamaModelId);
    await setConfigValue("ollamaBaseUrl", ollamaBaseUrl);
    await setConfigValue("ollamaApiOptionsCtxNum", ollamaApiOptionsCtxNum);
    await setConfigValue("lmStudioModelId", lmStudioModelId);
    await setConfigValue("lmStudioBaseUrl", lmStudioBaseUrl);
    await setConfigValue("anthropicBaseUrl", anthropicBaseUrl);
    await setSecretValue("geminiApiKey", geminiApiKey);
    await setSecretValue("openAiNativeApiKey", openAiNativeApiKey);
    await setSecretValue("deepSeekApiKey", deepSeekApiKey);
    await setSecretValue("requestyApiKey", requestyApiKey);
    await setConfigValue("requestyModelId", requestyModelId);
    await setSecretValue("togetherApiKey", togetherApiKey);
    await setConfigValue("togetherModelId", togetherModelId);
    await setSecretValue("qwenApiKey", qwenApiKey);
    await setSecretValue("mistralApiKey", mistralApiKey);
    await setConfigValue("azureApiVersion", azureApiVersion);
    await setConfigValue("openRouterModelId", openRouterModelId);
    await setConfigValue("openRouterModelInfo", openRouterModelInfo);
    await setConfigValue("openRouterProviderSorting", openRouterProviderSorting);
    await setConfigValue("liteLlmBaseUrl", liteLlmBaseUrl);
    await setConfigValue("liteLlmModelId", liteLlmModelId);
    await setSecretValue("liteLlmApiKey", liteLlmApiKey);
    await setConfigValue("qwenApiLine", qwenApiLine);
    await setSecretValue("asksageApiKey", asksageApiKey);
    await setConfigValue("asksageApiUrl", asksageApiUrl);
    await setSecretValue("xaiApiKey", xaiApiKey);
    await setConfigValue("thinkingBudgetTokens", thinkingBudgetTokens);
    await setSecretValue("clineApiKey", clineApiKey);
    await setSecretValue("sambanovaApiKey", sambanovaApiKey);
}
export async function resetExtensionState() {
    // TODO: Implement resetting config/state based on chosen method
    console.warn("[resetExtensionState STUB] Resetting state needs implementation.");
    // Example: Clear relevant environment variables or delete config file
}
