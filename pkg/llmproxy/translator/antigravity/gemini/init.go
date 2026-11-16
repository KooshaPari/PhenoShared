package gemini

import (
	. "github.com/KooshaPari/CLIProxyAPI/v7/pkg/llmproxy/constant"
	"github.com/KooshaPari/CLIProxyAPI/v7/pkg/llmproxy/interfaces"
	"github.com/KooshaPari/CLIProxyAPI/v7/pkg/llmproxy/translator/translator"
)

func init() {
	translator.Register(
		Gemini,
		Antigravity,
		ConvertGeminiRequestToAntigravity,
		interfaces.TranslateResponse{
			Stream:     ConvertAntigravityResponseToGemini,
			NonStream:  ConvertAntigravityResponseToGeminiNonStream,
			TokenCount: GeminiTokenCount,
		},
	)
}
