// Package app orchestrates the use cases: usage report, burn-down projection, capacity.
package app

import (
	"context"
	"fmt"
	"sort"
	"time"

	"ocgo/internal/domain"
	"ocgo/internal/ports"
)

// App wires ports together. Every method takes its dependencies from the app, so the same
// core serves the CLI today and the proxy/API later.
type App struct {
	Keys    ports.KeySource
	Sources map[string]ports.UsageSource
	Demand  ports.DemandSource
	Now     func() time.Time
}

func New(keys ports.KeySource, sources map[string]ports.UsageSource, demand ports.DemandSource) *App {
	return &App{Keys: keys, Sources: sources, Demand: demand, Now: func() time.Time { return time.Now().UTC() }}
}

func (a *App) now() time.Time {
	if a.Now != nil {
		return a.Now()
	}
	return time.Now().UTC()
}

// Usage collects every key's windows, filtered by provider ("" or "all" = every family).
func (a *App) Usage(ctx context.Context, provider string) ([]domain.KeyUsage, error) {
	keys, err := a.Keys.Discover(ctx)
	if err != nil {
		return nil, err
	}
	var out []domain.KeyUsage
	for _, key := range keys {
		if provider != "" && provider != "all" && key.Provider != provider {
			continue
		}
		source, ok := a.Sources[key.Provider]
		if !ok {
			out = append(out, domain.KeyUsage{Name: key.Name, Provider: key.Provider,
				Err: fmt.Errorf("no usage source for provider %q", key.Provider)})
			continue
		}
		usage, err := source.Usage(ctx, key)
		if err != nil {
			usage = domain.KeyUsage{Name: key.Name, Provider: key.Provider, Err: err}
		}
		usage.Value = key.Value
		out = append(out, usage)
	}
	return out, nil
}

// WindowReport aggregates one window kind across a provider's keys.
type WindowReport struct {
	Keys           int
	PercentNow     float64
	PercentProj    float64
	PlansUsed      float64
	PlansProjected float64
	Capped         int
	ResetsAt       time.Time
	Blackout       time.Duration
	FirstDark      time.Time
	PeakUtil       float64
	Sim            domain.Sim
}

// ProviderReport is one provider's burn-down picture.
type ProviderReport struct {
	Provider   string
	Keys       int
	Windows    map[domain.WindowKind]*WindowReport
	Injections int
}

// BurnOptions controls the projection.
type BurnOptions struct {
	Provider       string
	Horizon        time.Duration
	Step           time.Duration
	Canonical      bool
	CanonicalKinds map[domain.WindowKind]bool // which cycles the canonical clock applies to
	DemandPerHour  float64                    // aggregate percent points/hour; 0 = estimate
}

// Burn builds the projection: current state, extrapolation, and a forward simulation that
// replays injections (window resets) so blackout windows show up.
func (a *App) Burn(ctx context.Context, opts BurnOptions) ([]ProviderReport, error) {
	usages, err := a.Usage(ctx, opts.Provider)
	if err != nil {
		return nil, err
	}
	now := a.now()
	if opts.Step <= 0 {
		opts.Step = time.Hour
	}
	if opts.Horizon <= 0 {
		opts.Horizon = 30 * 24 * time.Hour
	}

	byProvider := map[string][]domain.KeyUsage{}
	for _, usage := range usages {
		byProvider[usage.Provider] = append(byProvider[usage.Provider], usage)
	}

	names := make([]string, 0, len(byProvider))
	for name := range byProvider {
		names = append(names, name)
	}
	sort.Strings(names)

	var reports []ProviderReport
	for _, name := range names {
		keys := byProvider[name]
		report := ProviderReport{Provider: name, Keys: len(keys),
			Windows: map[domain.WindowKind]*WindowReport{}}
		for _, kind := range domain.KindOrder {
			var windows []domain.Window
			for _, key := range keys {
				if key.Err != nil {
					continue
				}
				if w, ok := key.Window(kind); ok {
					windows = append(windows, w)
				}
			}
			if len(windows) == 0 {
				continue
			}
			wr := &WindowReport{Keys: len(windows)}
			var used, projected float64
			for _, w := range windows {
				used += w.Used
				projected += w.Projected(now)
				if w.Used >= 99.5 {
					wr.Capped++
				}
				if !w.ResetsAt.IsZero() && (wr.ResetsAt.IsZero() || w.ResetsAt.Before(wr.ResetsAt)) {
					wr.ResetsAt = w.ResetsAt
				}
			}
			wr.PercentNow = used / float64(len(windows))
			wr.PercentProj = projected / float64(len(windows))
			wr.PlansUsed = used / 100
			wr.PlansProjected = projected / 100

			demand := opts.DemandPerHour
			canonical := opts.Canonical && opts.CanonicalKinds[kind]
			if demand <= 0 {
				demand = poolDemand(windows, now, canonical)
			}
			start := now
			if canonical {
				start = cycleStart(kind, now)
			}
			sim := domain.Simulate(keys, kind, domain.Plan{
				Now: now, Horizon: opts.Horizon, Step: opts.Step,
				DemandPerHr: demand, Canonical: canonical, Start: start,
			})
			wr.Sim = sim
			wr.Blackout = sim.Blackout
			wr.FirstDark = sim.FirstDark
			wr.PeakUtil = sim.PeakUtil
			report.Windows[kind] = wr

			end := now.Add(opts.Horizon)
			report.Injections += len(domain.Injections(keys, kind, start, end))
		}
		reports = append(reports, report)
	}
	return reports, nil
}

// cycleStart anchors the canonical clock for a window: the month boundary for the monthly
// subscription cycle, the week boundary (Monday 00:00) for the weekly one.
func cycleStart(kind domain.WindowKind, now time.Time) time.Time {
	switch kind {
	case domain.Weekly:
		day := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
		offset := (int(day.Weekday()) + 6) % 7 // Monday = 0
		return day.AddDate(0, 0, -offset)
	case domain.Monthly:
		return domain.MonthStart(now)
	default:
		return now
	}
}

// poolDemand estimates demand in percent points per hour across the provider's keys.
//
// For a live forecast it sums the per-key paces, which is what the pool is actually serving.
// For the canonical clock it takes the median pace instead: a key that just started its window
// reports a tiny elapsed time and therefore an enormous instantaneous pace, and summing those
// would project a blackout within days. The median is the robust central estimate; callers can
// override it with an explicit demand figure.
func poolDemand(windows []domain.Window, now time.Time, canonical bool) float64 {
	var paces []float64
	var total float64
	for _, w := range windows {
		if pace, ok := w.Pace(now); ok && pace > 0 {
			paces = append(paces, pace)
			total += pace
		}
	}
	if len(paces) == 0 {
		return 0
	}
	if !canonical {
		return total
	}
	sort.Float64s(paces)
	mid := len(paces) / 2
	if len(paces)%2 == 1 {
		return paces[mid]
	}
	return (paces[mid-1] + paces[mid]) / 2
}

// Capacity converts plan headroom into the number of requests it can still serve, using
// measured demand (% per request = percent consumed in the window / requests served in it).
type Capacity struct {
	Provider          string
	Requests          int
	PercentPerRequest map[domain.WindowKind]float64
	RequestsSupported map[domain.WindowKind]float64
	HoursSupported    map[domain.WindowKind]float64
	Headroom          map[domain.WindowKind]float64
	RequestsPerHour   float64
	PctPerHour        map[domain.WindowKind]float64
	Projection        map[domain.WindowKind]domain.WindowProjection
}

// MeasureCapacity calibrates percent-per-request from the current window and the observed
// request count, then reports how many requests each window's remaining headroom buys.
func (a *App) MeasureCapacity(ctx context.Context, provider string) ([]Capacity, error) {
	usages, err := a.Usage(ctx, provider)
	if err != nil {
		return nil, err
	}
	now := a.now()

	var stats domain.DemandStats
	if a.Demand != nil {
		stats, _, err = a.Demand.Stats(ctx, domain.MonthStart(now))
		if err != nil {
			return nil, err
		}
	}

	byProvider := map[string][]domain.KeyUsage{}
	for _, usage := range usages {
		byProvider[usage.Provider] = append(byProvider[usage.Provider], usage)
	}

	names := make([]string, 0, len(byProvider))
	for name := range byProvider {
		names = append(names, name)
	}
	sort.Strings(names)

	var out []Capacity
	for _, name := range names {
		keys := byProvider[name]
		cap := Capacity{Provider: name, Requests: stats.Requests,
			PercentPerRequest: map[domain.WindowKind]float64{},
			RequestsSupported: map[domain.WindowKind]float64{},
			HoursSupported:    map[domain.WindowKind]float64{},
			Headroom:          map[domain.WindowKind]float64{},
			PctPerHour:        map[domain.WindowKind]float64{},
			Projection:        map[domain.WindowKind]domain.WindowProjection{},
			RequestsPerHour:   stats.Concurrency.ReqPerHour}
		for _, kind := range domain.KindOrder {
			var consumed, headroom float64
			var keysWithKind int
			var resetsAt time.Time
			for _, key := range keys {
				if key.Err != nil {
					continue
				}
				w, ok := key.Window(kind)
				if !ok {
					continue
				}
				keysWithKind++
				consumed += w.Used
				headroom += 100 - w.Used
				if !w.ResetsAt.IsZero() && (resetsAt.IsZero() || w.ResetsAt.Before(resetsAt)) {
					resetsAt = w.ResetsAt
				}
			}
			if keysWithKind == 0 {
				continue
			}
			cap.Headroom[kind] = headroom
			// Percent-per-request calibration: the pool burned `consumed` points while the
			// sessions logged `stats.Requests` turns. Capped windows understate demand, which
			// makes the resulting figure optimistic, reported as such by the caller.
			if stats.Requests > 0 && consumed > 0 {
				cap.PercentPerRequest[kind] = consumed / float64(stats.Requests)
			}
			// Recent rate in percent points per hour: measured requests per hour over the
			// lookback, times percent per request. Linear, so it feeds the calendar projection.
			pctPerHour := 0.0
			if ppr := cap.PercentPerRequest[kind]; ppr > 0 {
				pctPerHour = domain.RecentRequestRate(stats.Buckets, now, lookbackFor(kind)) * ppr
			}
			cap.PctPerHour[kind] = pctPerHour
			cap.Projection[kind] = domain.ProjectWindow(kind, now, headroom, pctPerHour, resetsAt)
			if ppr := cap.PercentPerRequest[kind]; ppr > 0 {
				cap.RequestsSupported[kind] = headroom / ppr
				if rate := requestsPerHour(stats); rate > 0 {
					// A window can only carry its own period of demand: a 5h window refills before a
					// month's worth of requests could ever be served.
					hours := cap.RequestsSupported[kind] / rate
					if limit := kind.Period().Hours(); hours > limit {
						hours = limit
					}
					cap.HoursSupported[kind] = hours
				}
			}
		}
		out = append(out, cap)
	}
	return out, nil
}

// lookbackFor is the recent-rate window used for a projection: the last hour for the 5h
// window, and the last day for the longer ones, so a single quiet hour does not dominate.
func lookbackFor(kind domain.WindowKind) time.Duration {
	if kind == domain.FiveHour {
		return time.Hour
	}
	return 24 * time.Hour
}

func requestsPerHour(stats domain.DemandStats) float64 {
	if stats.Span <= 0 {
		return 0
	}
	return float64(stats.Requests) / stats.Span.Hours()
}
