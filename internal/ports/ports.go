// Package ports declares what the application needs from the outside world. Adapters
// implement these, so the domain never imports HTTP, files or the session stores.
package ports

import (
	"context"
	"time"

	"ocgo/internal/domain"
)

// KeyRef is one discovered API key and the provider it belongs to.
type KeyRef struct {
	Name     string
	Value    string
	Provider string
}

// KeySource discovers keys, usually from an env file that may change between calls.
type KeySource interface {
	Discover(ctx context.Context) ([]KeyRef, error)
}

// UsageSource fetches one key's plan usage. Providers differ; each adapter normalises into
// domain.KeyUsage so the application stays provider-agnostic.
type UsageSource interface {
	Usage(ctx context.Context, key KeyRef) (domain.KeyUsage, error)
}

// DemandSource measures real traffic from local session stores.
type DemandSource interface {
	Stats(ctx context.Context, since time.Time) (domain.DemandStats, []domain.ChatSpan, error)
}
