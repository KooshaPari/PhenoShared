package responses

import (
	. "github.com/KooshaPari/CLIProxyAPI/v7/pkg/llmproxy/constant"
	"github.com/KooshaPari/CLIProxyAPI/v7/pkg/llmproxy/interfaces"
	"github.com/KooshaPari/CLIProxyAPI/v7/pkg/llmproxy/translator/translator"
)

func init() {
	translator.Register(
		OpenaiResponse,
		OpenAI,
		ConvertOpenAIResponsesRequestToOpenAIChatCompletions,
		interfaces.TranslateResponse{
			Stream:    ConvertOpenAIChatCompletionsResponseToOpenAIResponses,
			NonStream: ConvertOpenAIChatCompletionsResponseToOpenAIResponsesNonStream,
		},
	)
}
