// Package domain holds the pure model: budget windows, pacing, canonical-clock projection.
// No I/O, no HTTP, no file access — adapters supply the data, this package decides.
package domain

import (
	"sort"
	"time"
)

// WindowKind is one budget window of a subscription plan.
type WindowKind string

const (
	FiveHour WindowKind = "5h"
	Weekly   WindowKind = "Weekly"
	Monthly  WindowKind = "Monthly"
)

// KindOrder is the canonical display and iteration order.
var KindOrder = []WindowKind{FiveHour, Weekly, Monthly}

// Period is the nominal length of a window. Monthly is the calendar month, approximated
// as 720h the way the provider dashboards do.
func (k WindowKind) Period() time.Duration {
	switch k {
	case FiveHour:
		return 5 * time.Hour
	case Weekly:
		return 168 * time.Hour
	default:
		return 720 * time.Hour
	}
}

func min(a, b float64) float64 {
	if a < b {
		return a
	}
	return b
}

// Window is one key's state for one window.
type Window struct {
	Kind     WindowKind
	Used     float64 // percent used, 0-100
	ResetsAt time.Time
	Status   string
}

// Remaining is the time until this window refills.
func (w Window) Remaining(now time.Time) time.Duration {
	if w.ResetsAt.IsZero() {
		return 0
	}
	if d := w.ResetsAt.Sub(now); d > 0 {
		return d
	}
	return 0
}

// Elapsed is how far into the window we are, from the nominal period.
func (w Window) Elapsed(now time.Time) time.Duration {
	e := w.Kind.Period() - w.Remaining(now)
	if e < 0 {
		return 0
	}
	return e
}

// Pace is the current burn rate in percent per hour. Capped windows report ok=false:
// their true demand is at least the capacity, so any pace would be an understatement.
func (w Window) Pace(now time.Time) (float64, bool) {
	if w.Used >= 99.5 {
		return 0, false
	}
	elapsed := w.Elapsed(now)
	if elapsed < 3*time.Minute {
		return 0, false
	}
	return w.Used / elapsed.Hours(), true
}

// Projected is where the window lands at its reset if the pace holds. Deliberately
// unclamped, so an overshoot reads like a dashboard percentage (407% = 4.07 limits).
func (w Window) Projected(now time.Time) float64 {
	if w.Used >= 99.5 {
		return 100
	}
	pace, ok := w.Pace(now)
	if !ok {
		return w.Used
	}
	return w.Used + pace*w.Remaining(now).Hours()
}

// HoursToZero is how long until this window is exhausted at the current pace.
func (w Window) HoursToZero(now time.Time) (float64, bool) {
	if w.Used >= 99.5 {
		return 0, true
	}
	pace, ok := w.Pace(now)
	if !ok || pace <= 0 {
		return 0, false
	}
	return (100 - w.Used) / pace, true
}

// KeyUsage is one API key with whatever windows its provider reports.
type KeyUsage struct {
	Name     string
	Provider string
	Value    string `json:"-"` // raw credential; never serialised
	Windows  map[WindowKind]Window
	Models   []string
	Err      error
}

func (k KeyUsage) Window(kind WindowKind) (Window, bool) {
	w, ok := k.Windows[kind]
	return w, ok
}

// DemandStats is measured demand from the local session stores.
type DemandStats struct {
	Sessions          int
	Requests          int
	Mix               TokenMix       // per-request averages across all stores
	Models            []ModelMix     // per-request averages per model
	Coverage          map[string]int // field -> requests that recorded it
	Buckets           []HourBucket   // one per clock hour, chats in flight and requests
	Concurrency       Concurrency    // average and peak active chats, requests per chat-hour
	ReqPerHourPerChat float64
	ChatsPerHour      float64
	MaxConcurrency    int
	HourShare         [24]float64 // fraction of requests per hour of day
	Span              time.Duration
	Since             time.Time
}

// ChatSpan is one session's activity interval, used for concurrency.
type ChatSpan struct {
	Name  string
	Start time.Time
	End   time.Time
	Turns int
}

// Injection is an allotment refill: a window resetting for one key, or the month boundary
// where every plan refills at once.
type Injection struct {
	At   time.Time
	Key  string
	Kind WindowKind
}

// SimStep is one hour of the canonical-clock simulation.
type SimStep struct {
	At       time.Time
	Used     float64 // aggregate percent points consumed across keys
	Capacity float64 // keys * 100
	Blocked  bool    // every key exhausted in this window
	Injected int
	Observed bool // before now: reconstructed, not forecast
}

// Util is the fraction of total capacity consumed at this step.
func (s SimStep) Util() float64 {
	if s.Capacity <= 0 {
		return 0
	}
	return s.Used / s.Capacity
}

// Sim is a forward simulation for one window kind.
type Sim struct {
	Kind      WindowKind
	Steps     []SimStep
	Blackout  time.Duration
	FirstDark time.Time
	PeakUtil  float64
}

// Plan describes how a simulation is run.
type Plan struct {
	Now         time.Time
	Horizon     time.Duration
	Step        time.Duration
	DemandPerHr float64 // aggregate percent points per hour across the pool
	Canonical   bool    // start at day 1 with zero usage (injections restore supply)
	Start       time.Time
}

// Simulate runs one window kind forward, replaying resets as injections.
func Simulate(keys []KeyUsage, kind WindowKind, p Plan) Sim {
	type tracked struct {
		name   string
		used   float64
		resets time.Time
	}
	var pool []tracked
	for _, k := range keys {
		if k.Err != nil {
			continue
		}
		if w, ok := k.Window(kind); ok {
			used := w.Used
			if p.Canonical {
				used = 0 // day 1 starts empty: the allotment arrives as an injection
			}
			pool = append(pool, tracked{name: k.Name, used: used, resets: w.ResetsAt})
		}
	}
	sim := Sim{Kind: kind}
	if len(pool) == 0 {
		return sim
	}

	start := p.Now
	if p.Canonical && !p.Start.IsZero() {
		start = p.Start
	}
	steps := int(p.Horizon / p.Step)
	capacity := 100 * float64(len(pool))
	for i := 0; i <= steps; i++ {
		at := start.Add(time.Duration(i) * p.Step)
		injected := 0
		for idx := range pool {
			r := &pool[idx]
			if !r.resets.IsZero() && !at.Before(r.resets) {
				r.used = 0
				r.resets = r.resets.Add(kind.Period())
				injected++
			}
		}

		// Record the state as it is at `at`, *before* this interval's demand accrues. That
		// keeps a canonical kickoff at exactly zero rather than one hour of usage.
		var used float64
		var headroom float64
		blocked := true
		for _, r := range pool {
			used += min(100, r.used)
			if h := 100 - r.used; h > 0 {
				headroom += h
			}
			if r.used < 99.5 {
				blocked = false
			}
		}
		util := used / capacity
		step := SimStep{
			At:       at,
			Used:     used,
			Capacity: capacity,
			Blocked:  blocked && headroom <= 0,
			Injected: injected,
			Observed: at.Before(p.Now),
		}
		if step.Blocked {
			if sim.FirstDark.IsZero() {
				sim.FirstDark = at
			}
			sim.Blackout += p.Step
		}
		if util > sim.PeakUtil {
			sim.PeakUtil = util
		}
		sim.Steps = append(sim.Steps, step)

		// Demand for the coming interval is spread over whatever headroom is left, so the
		// pool drains evenly.
		demand := p.DemandPerHr * p.Step.Hours()
		if headroom > 0 && demand > 0 {
			absorbed := min(demand, headroom)
			for idx := range pool {
				h := 100 - pool[idx].used
				if h <= 0 {
					continue
				}
				pool[idx].used += absorbed * (h / headroom)
			}
		}
	}
	return sim
}

// MonthStart is the canonical day-1 anchor for a moment.
func MonthStart(t time.Time) time.Time {
	return time.Date(t.Year(), t.Month(), 1, 0, 0, 0, 0, t.Location())
}

// NextMonthStart is the first injection boundary after t.
func NextMonthStart(t time.Time) time.Time {
	return time.Date(t.Year(), t.Month(), 1, 0, 0, 0, 0, t.Location()).AddDate(0, 1, 0)
}

// Injections lists the refills the simulation will replay inside [start, end].
func Injections(keys []KeyUsage, kind WindowKind, start, end time.Time) []Injection {
	var out []Injection
	for _, k := range keys {
		if k.Err != nil {
			continue
		}
		w, ok := k.Window(kind)
		if !ok || w.ResetsAt.IsZero() {
			continue
		}
		at := w.ResetsAt
		for at.Before(start) {
			at = at.Add(kind.Period())
		}
		for !at.After(end) {
			out = append(out, Injection{At: at, Key: k.Name, Kind: kind})
			at = at.Add(kind.Period())
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].At.Before(out[j].At) })
	return out
}
