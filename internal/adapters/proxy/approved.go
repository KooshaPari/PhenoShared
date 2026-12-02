package proxy

import "strings"

// ApprovedModels is the operator policy for the ocgo pool: only these ids are served. Every
// other model is answered "Model access is disabled" (403) by the provider, so forwarding it
// would only burn keys.
var ApprovedModels = []string{"hy4-flash", "iceman-contributor-free"}

// IsApproved reports whether model is on the operator allow-list (case-insensitive).
func IsApproved(model string) bool {
	model = strings.ToLower(strings.TrimSpace(model))
	for _, approved := range ApprovedModels {
		if model == approved {
			return true
		}
	}
	return false
}

// approvedOnly keeps the approved ids from list, preserving order.
func approvedOnly(list []string) []string {
	out := make([]string, 0, len(list))
	for _, model := range list {
		if IsApproved(model) {
			out = append(out, model)
		}
	}
	return out
}

// tierOf is the quota tier a model draws from: the `-free` ids share one monthly bucket and
// paid ids share another, so a usage limit on one tier says nothing about the other.
func tierOf(model string) string {
	if strings.HasSuffix(strings.ToLower(model), "-free") {
		return "free"
	}
	return "paid"
}

// notApprovedMessage names the allow-list so the client can correct itself without a provider
// round trip.
func notApprovedMessage(model string) string {
	return "model " + model + " is not approved on this pool; approved models: " +
		strings.Join(ApprovedModels, ", ")
}
