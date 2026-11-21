package domain

import (
	"testing"
	"time"
)

func at(s string) time.Time {
	t, err := time.Parse(time.RFC3339, s)
	if err != nil {
		panic(err)
	}
	return t
}

func TestPaceAndProjection(t *testing.T) {
	now := at("2026-11-21T00:00:00Z")
	// Half a 5h window elapsed, 40% used: pace = 0.08 %/min = 4.8 %/h, and the window
	// lands at 40 + 4.8*2.5 = 52%.
	w := Window{Kind: FiveHour, Used: 40, ResetsAt: now.Add(150 * time.Minute)}

	pace, ok := w.Pace(now)
	if !ok {
		t.Fatal("pace should be known")
	}
	if got, want := pace, 40.0/2.5; !closeEnough(got, want) {
		t.Errorf("pace = %v, want %v", got, want)
	}
	if got, want := w.Projected(now), 40.0+pace*2.5; !closeEnough(got, want) {
		t.Errorf("projected = %v, want %v", got, want)
	}
	if hours, ok := w.HoursToZero(now); !ok || !closeEnough(hours, 60/pace) {
		t.Errorf("hoursToZero = %v ok=%v", hours, ok)
	}
}

func TestProjectionIsUnclampedSoOvershootReads(t *testing.T) {
	now := at("2026-11-21T00:00:00Z")
	// Two days into a 30-day cycle with 50% burned: the dashboard-style figure is far above
	// 100% (this is the "989% = 9.89 limits" arithmetic), and must not be clamped.
	w := Window{Kind: Monthly, Used: 50, ResetsAt: now.Add(672 * time.Hour)}
	if got := w.Projected(now); got <= 100 {
		t.Fatalf("projected = %v, want > 100 (unclamped overshoot)", got)
	}
}

func TestCappedWindowHasNoPace(t *testing.T) {
	now := at("2026-11-21T00:00:00Z")
	w := Window{Kind: Weekly, Used: 100, ResetsAt: now.Add(48 * time.Hour)}
	if _, ok := w.Pace(now); ok {
		t.Error("a capped window must not report a pace: the truth is 'demand >= supply'")
	}
	if got := w.Projected(now); got != 100 {
		t.Errorf("capped projected = %v, want 100", got)
	}
	if hours, ok := w.HoursToZero(now); !ok || hours != 0 {
		t.Errorf("capped hoursToZero = %v ok=%v, want 0/true", hours, ok)
	}
}

func TestSimulateBlocksOnlyWhenEveryKeyIsExhausted(t *testing.T) {
	now := at("2026-11-21T00:00:00Z")
	keys := []KeyUsage{
		{Name: "a", Windows: map[WindowKind]Window{
			Weekly: {Kind: Weekly, Used: 10, ResetsAt: now.Add(100 * time.Hour)}}},
		{Name: "b", Windows: map[WindowKind]Window{
			Weekly: {Kind: Weekly, Used: 90, ResetsAt: now.Add(100 * time.Hour)}}},
	}

	// Heavy demand: both keys drain, so the pool is only blocked once the last one empties.
	sim := Simulate(keys, Weekly, Plan{
		Now: now, Horizon: 100 * time.Hour, Step: time.Hour, DemandPerHr: 2,
	})
	if len(sim.Steps) == 0 {
		t.Fatal("no steps")
	}
	// Kickoff must not be blocked: there is headroom left.
	if sim.Steps[0].Blocked {
		t.Error("blocked at kickoff with headroom remaining")
	}
	if sim.Blackout == 0 {
		t.Error("expected a blackout once both keys drain")
	}
	// A single exhausted key is not a blackout; with key b at 90% and tiny demand, a is spare.
	light := Simulate(keys, Weekly, Plan{
		Now: now, Horizon: 200 * time.Hour, Step: time.Hour, DemandPerHr: 0.1,
	})
	if light.Blackout != 0 {
		t.Errorf("light demand should never black out, got %v", light.Blackout)
	}
}

func TestCanonicalStartsEmptyAndResetsAreInjections(t *testing.T) {
	now := at("2026-11-21T00:00:00Z")
	start := MonthStart(now)
	keys := []KeyUsage{
		{Name: "a", Windows: map[WindowKind]Window{
			Monthly: {Kind: Monthly, Used: 80, ResetsAt: now.Add(240 * time.Hour)}}},
	}

	sim := Simulate(keys, Monthly, Plan{
		Now: now, Horizon: 800 * time.Hour, Step: time.Hour,
		DemandPerHr: 0.2, Canonical: true, Start: start,
	})
	if len(sim.Steps) == 0 {
		t.Fatal("no steps")
	}
	// Canonical means day 1 is zero, even though the key reports 80% today.
	if got := sim.Steps[0].Used; got != 0 {
		t.Errorf("canonical kickoff used = %v, want 0", got)
	}
	// Replaying the reset must show up as an injection.
	injected := 0
	for _, step := range sim.Steps {
		injected += step.Injected
	}
	if injected == 0 {
		t.Error("expected the window reset to be replayed as an injection")
	}
	// Steps before "now" are reconstructed, not forecast.
	if !sim.Steps[0].Observed {
		t.Error("steps before now should be marked observed")
	}
}

func TestInjectionsAreOrderedAndInsideWindow(t *testing.T) {
	now := at("2026-11-21T12:00:00Z")
	keys := []KeyUsage{
		{Name: "a", Windows: map[WindowKind]Window{
			Weekly: {Kind: Weekly, Used: 10, ResetsAt: now.Add(24 * time.Hour)}}},
		{Name: "b", Windows: map[WindowKind]Window{
			Weekly: {Kind: Weekly, Used: 10, ResetsAt: now.Add(72 * time.Hour)}}},
	}
	start, end := now, now.Add(3*168*time.Hour)
	list := Injections(keys, Weekly, start, end)
	if len(list) < 6 {
		t.Fatalf("expected several injections across three weeks, got %d", len(list))
	}
	for i, injection := range list {
		if injection.At.Before(start) || injection.At.After(end) {
			t.Errorf("injection %d outside window: %v", i, injection.At)
		}
		if i > 0 && injection.At.Before(list[i-1].At) {
			t.Errorf("injections not sorted at %d", i)
		}
	}
}

func TestMonthStartIgnoresClockTime(t *testing.T) {
	got := MonthStart(at("2026-11-21T13:37:41Z"))
	want := at("2026-11-01T00:00:00Z")
	if !got.Equal(want) {
		t.Errorf("MonthStart = %v, want %v", got, want)
	}
	if next := NextMonthStart(got); !next.Equal(at("2026-12-01T00:00:00Z")) {
		t.Errorf("NextMonthStart = %v", next)
	}
}

func closeEnough(got, want float64) bool {
	diff := got - want
	if diff < 0 {
		diff = -diff
	}
	return diff < 1e-9
}
