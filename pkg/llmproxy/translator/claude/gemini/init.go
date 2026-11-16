package gemini

import (
	. "github.com/KooshaPari/CLIProxyAPI/v7/pkg/llmproxy/constant"
	"github.com/KooshaPari/CLIProxyAPI/v7/pkg/llmproxy/interfaces"
	"github.com/KooshaPari/CLIProxyAPI/v7/pkg/llmproxy/translator/translator"
)

func init() {
	translator.Register(
		Gemini,
		Claude,
		ConvertGeminiRequestToClaude,
		interfaces.TranslateResponse{
			Stream:     ConvertClaudeResponseToGemini,
			NonStream:  ConvertClaudeResponseToGeminiNonStream,
			TokenCount: GeminiTokenCount,
		},
	)
}
