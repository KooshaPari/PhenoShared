package responses

import (
	. "github.com/KooshaPari/CLIProxyAPI/v7/pkg/llmproxy/constant"
	"github.com/KooshaPari/CLIProxyAPI/v7/pkg/llmproxy/interfaces"
	"github.com/KooshaPari/CLIProxyAPI/v7/pkg/llmproxy/translator/translator"
)

func init() {
	translator.Register(
		OpenaiResponse,
		Antigravity,
		ConvertOpenAIResponsesRequestToAntigravity,
		interfaces.TranslateResponse{
			Stream:    ConvertAntigravityResponseToOpenAIResponses,
			NonStream: ConvertAntigravityResponseToOpenAIResponsesNonStream,
		},
	)
}
