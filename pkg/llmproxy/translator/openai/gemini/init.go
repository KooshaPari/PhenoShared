package gemini

import (
	. "github.com/KooshaPari/CLIProxyAPI/v7/pkg/llmproxy/constant"
	"github.com/KooshaPari/CLIProxyAPI/v7/pkg/llmproxy/interfaces"
	"github.com/KooshaPari/CLIProxyAPI/v7/pkg/llmproxy/translator/translator"
)

func init() {
	translator.Register(
		Gemini,
		OpenAI,
		ConvertGeminiRequestToOpenAI,
		interfaces.TranslateResponse{
			Stream:     ConvertOpenAIResponseToGemini,
			NonStream:  ConvertOpenAIResponseToGeminiNonStream,
			TokenCount: GeminiTokenCount,
		},
	)
}
