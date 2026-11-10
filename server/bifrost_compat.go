package server

import (
	"net/http"

	"github.com/maximhq/bifrost/core/schemas"
)

func bifrostContextFromRequest(r *http.Request) *schemas.BifrostContext {
	if r == nil {
		return schemas.NewBifrostContext(nil, schemas.NoDeadline)
	}
	return schemas.NewBifrostContext(r.Context(), schemas.NoDeadline)
}

func chatMessageContentString(content *schemas.ChatMessageContent) string {
	if content == nil || content.ContentStr == nil {
		return ""
	}
	return *content.ContentStr
}

func choiceAssistantContent(choice schemas.BifrostResponseChoice) (role, content string) {
	if choice.ChatNonStreamResponseChoice == nil || choice.ChatNonStreamResponseChoice.Message == nil {
		return "", ""
	}
	msg := choice.ChatNonStreamResponseChoice.Message
	role = string(msg.Role)
	return role, chatMessageContentString(msg.Content)
}

func choiceDeltaContent(choice schemas.BifrostResponseChoice) (role, content string) {
	if choice.ChatStreamResponseChoice == nil || choice.ChatStreamResponseChoice.Delta == nil {
		return "", ""
	}
	delta := choice.ChatStreamResponseChoice.Delta
	if delta.Role != nil {
		role = *delta.Role
	}
	if delta.Content != nil {
		content = *delta.Content
	}
	return role, content
}

func bifrostErrorMessage(err *schemas.BifrostError) string {
	if err == nil {
		return "Internal error"
	}
	if msg := err.GetErrorString(); msg != "" {
		return msg
	}
	return "Internal error"
}
