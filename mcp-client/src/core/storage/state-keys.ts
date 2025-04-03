// Keys for secrets (e.g., API keys) - likely read from environment variables
export type SecretKey =
	| "apiKey" // Generic Anthropic key
	| "clineApiKey"
	| "openRouterApiKey"
	| "awsAccessKey"
	| "awsSecretKey"
	| "awsSessionToken"
	| "openAiApiKey"
	| "geminiApiKey"
	| "openAiNativeApiKey"
	| "deepSeekApiKey"
	| "requestyApiKey"
	| "togetherApiKey"
	| "qwenApiKey"
	| "mistralApiKey"
	| "liteLlmApiKey"
	// | "authNonce" // Likely not needed for standalone client auth
	| "asksageApiKey"
	| "xaiApiKey"
	| "sambanovaApiKey";

// Keys for general configuration/state - likely read from env vars or config file
export type GlobalStateKey =
	| "apiProvider"
	| "apiModelId" // Generic model ID if provider doesn't have specific one
	| "awsRegion"
	| "awsUseCrossRegionInference"
	| "awsBedrockUsePromptCache"
	| "awsBedrockEndpoint"
	| "awsProfile"
	| "awsUseProfile"
	| "vertexProjectId"
	| "vertexRegion"
	// | "lastShownAnnouncementId" // Irrelevant
	| "customInstructions"
	| "taskHistory" // Needs specific implementation (file, memory, db?)
	| "openAiBaseUrl"
	| "openAiModelId"
	| "openAiModelInfo" // Might not be stored directly
	| "ollamaModelId"
	| "ollamaBaseUrl"
	| "ollamaApiOptionsCtxNum"
	| "lmStudioModelId"
	| "lmStudioBaseUrl"
	| "anthropicBaseUrl"
	| "azureApiVersion"
	| "openRouterModelId"
	| "openRouterModelInfo" // Might not be stored directly
	| "openRouterProviderSorting"
	| "autoApprovalSettings"
	| "browserSettings"
	| "chatSettings"
	// | "vsCodeLmModelSelector" // Irrelevant
	// | "userInfo" // Needs specific implementation
	// | "previousModeApiProvider" // Plan/Act mode likely simplified/removed
	// | "previousModeModelId" // Plan/Act mode likely simplified/removed
	// | "previousModeThinkingBudgetTokens" // Plan/Act mode likely simplified/removed
	// | "previousModeVsCodeLmModelSelector" // Irrelevant
	// | "previousModeModelInfo" // Plan/Act mode likely simplified/removed
	| "liteLlmBaseUrl"
	| "liteLlmModelId"
	| "qwenApiLine"
	| "requestyModelId"
	| "togetherModelId"
	// | "mcpMarketplaceCatalog" // Marketplace needs rework
	| "telemetrySetting" // May be removed/adapted
	| "asksageApiUrl"
	| "thinkingBudgetTokens"
	| "planActSeparateModelsSetting"; // May be removed/adapted
