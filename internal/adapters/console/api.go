package console

import (
	"context"
	"encoding/json"
	"math"
	"net/http"
	"sort"
	"time"

	"ocgo/internal/domain"
)

// The JSON shapes here are the console's own contract: they are built from the domain model
// rather than serialising it, so a credential (KeyUsage.Value) and an error object can never
// reach the wire by accident.

type keyCounts struct {
	Ready   int `json:"ready"`
	Cooling int `json:"cooling"`
}

type keyTotals struct {
	Total   int `json:"total"`
	Ready   int `json:"ready"`
	Cooling int `json:"cooling"`
}

type nowView struct {
	OK          bool                 `json:"ok"`
	Version     string               `json:"version"`
	GeneratedAt time.Time            `json:"generatedAt"`
	EnvFile     string               `json:"envFile,omitempty"`
	Keys        keyTotals            `json:"keys"`
	Families    map[string]keyCounts `json:"families"`
	NoReady     []string             `json:"familiesWithoutReadyKey,omitempty"`
	Pool        poolView             `json:"pool"`
}

type poolView struct {
	Hosted bool `json:"hosted"`
}

type windowView struct {
	Kind             domain.WindowKind `json:"kind"`
	UsedPercent      float64           `json:"usedPercent"`
	Status           string            `json:"status,omitempty"`
	ResetsAt         *time.Time        `json:"resetsAt,omitempty"`
	RemainingSeconds float64           `json:"remainingSeconds"`
	ProjectedPercent float64           `json:"projectedPercent"`
	HoursToZero      *float64          `json:"hoursToZero,omitempty"`
}

type keyView struct {
	Name     string       `json:"name"`
	Provider string       `json:"provider"`
	Status   string       `json:"status"`
	Models   []string     `json:"models,omitempty"`
	Error    string       `json:"error,omitempty"`
	Windows  []windowView `json:"windows"`
}

type keysView struct {
	GeneratedAt time.Time `json:"generatedAt"`
	Keys        []keyView `json:"keys"`
}

type capacityWindow struct {
	Kind              domain.WindowKind `json:"kind"`
	PercentPerRequest float64           `json:"percentPerRequest"`
	RequestsSupported float64           `json:"requestsSupported"`
	HoursSupported    float64           `json:"hoursSupported"`
	HeadroomPercent   float64           `json:"headroomPercent"`
}

type capacityProvider struct {
	Provider        string           `json:"provider"`
	Requests        int              `json:"requests"`
	RequestsPerHour float64          `json:"requestsPerHour"`
	Windows         []capacityWindow `json:"windows"`
}

type capacityView struct {
	GeneratedAt time.Time          `json:"generatedAt"`
	Providers   []capacityProvider `json:"providers"`
}

// status is the small, always-cheap summary: who is ready, who is cooling, what is dark.
func (c *Console) status(r *http.Request) nowView {
	ctx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
	defer cancel()

	view := nowView{
		OK:          true,
		Version:     c.opts.Version,
		GeneratedAt: c.opts.Now().UTC(),
		EnvFile:     c.opts.EnvPath,
		Families:    map[string]keyCounts{},
		Pool:        poolView{Hosted: c.opts.PoolStatus != nil},
	}
	usages, err := c.opts.App.Usage(ctx, "all")
	if err != nil {
		view.OK = false
		return view
	}
	families := map[string]keyCounts{}
	for _, usage := range usages {
		view.Keys.Total++
		counts := families[usage.Provider]
		if keyReady(usage) {
			view.Keys.Ready++
			counts.Ready++
		} else {
			view.Keys.Cooling++
			counts.Cooling++
		}
		families[usage.Provider] = counts
	}
	view.Families = families
	for name, counts := range families {
		if counts.Ready == 0 {
			view.NoReady = append(view.NoReady, name)
		}
	}
	sort.Strings(view.NoReady)
	return view
}

// keys is the per-key detail the page draws its window bars from.
func (c *Console) keys(r *http.Request) keysView {
	ctx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
	defer cancel()

	out := keysView{GeneratedAt: c.opts.Now().UTC(), Keys: []keyView{}}
	usages, err := c.opts.App.Usage(ctx, "all")
	if err != nil {
		return out
	}
	now := c.opts.Now()
	for _, usage := range usages {
		view := keyView{
			Name:     usage.Name,
			Provider: usage.Provider,
			Status:   "ready",
			Models:   usage.Models,
			Windows:  []windowView{},
		}
		if usage.Err != nil {
			view.Status = "error"
			view.Error = usage.Err.Error()
		} else if len(usage.Windows) == 0 {
			view.Status = "cooling"
		}
		for _, kind := range domain.KindOrder {
			window, ok := usage.Windows[kind]
			if !ok {
				continue
			}
			view.Windows = append(view.Windows, buildWindow(window, now))
		}
		out.Keys = append(out.Keys, view)
	}
	sort.Slice(out.Keys, func(i, j int) bool {
		if out.Keys[i].Provider != out.Keys[j].Provider {
			return out.Keys[i].Provider < out.Keys[j].Provider
		}
		return out.Keys[i].Name < out.Keys[j].Name
	})
	return out
}

// capacity is the measured-demand view: what the headroom still buys at the observed rate.
func (c *Console) capacity(r *http.Request) capacityView {
	ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
	defer cancel()

	out := capacityView{GeneratedAt: c.opts.Now().UTC(), Providers: []capacityProvider{}}
	for _, name := range []string{"ocgo", "minimax"} {
		measured, err := c.opts.App.MeasureCapacity(ctx, name)
		if err != nil {
			continue
		}
		for _, item := range measured {
			provider := capacityProvider{
				Provider:        item.Provider,
				Requests:        item.Requests,
				RequestsPerHour: round2(item.RequestsPerHour),
			}
			for _, kind := range domain.KindOrder {
				provider.Windows = append(provider.Windows, capacityWindow{
					Kind:              kind,
					PercentPerRequest: round4(item.PercentPerRequest[kind]),
					RequestsSupported: round2(item.RequestsSupported[kind]),
					HoursSupported:    round2(item.HoursSupported[kind]),
					HeadroomPercent:   round2(item.Headroom[kind]),
				})
			}
			out.Providers = append(out.Providers, provider)
		}
	}
	return out
}

func buildWindow(window domain.Window, now time.Time) windowView {
	view := windowView{
		Kind:             window.Kind,
		UsedPercent:      round2(window.Used),
		Status:           window.Status,
		RemainingSeconds: round2(window.Remaining(now).Seconds()),
		ProjectedPercent: round2(window.Projected(now)),
	}
	if !window.ResetsAt.IsZero() {
		resets := window.ResetsAt.UTC()
		view.ResetsAt = &resets
	}
	if hours, ok := window.HoursToZero(now); ok {
		rounded := round2(hours)
		view.HoursToZero = &rounded
	}
	return view
}

// keyReady mirrors the tray's rule: a key with no usable windows is not ready.
func keyReady(usage domain.KeyUsage) bool {
	return usage.Err == nil && len(usage.Windows) > 0
}

func (c *Console) writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	encoder := json.NewEncoder(w)
	encoder.SetIndent("", "  ")
	if err := encoder.Encode(value); err != nil {
		c.opts.Logf("console: encode: %v", err)
	}
}

func round2(value float64) float64 { return math.Round(value*100) / 100 }

func round4(value float64) float64 { return math.Round(value*10000) / 10000 }
