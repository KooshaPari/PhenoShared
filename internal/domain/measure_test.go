package domain

import (
	"math"
	"testing"
	"time"
)

func intp(v int) *int { return &v }

func TestPerRequestAveragesSkipAbsentFields(t *testing.T) {
	var sums MixSums
	sums.Requests = 2
	// Request one records every field; request two is from a store with no cache fields.
	sums.Input.Add(intp(100))
	sums.Output.Add(intp(40))
	sums.CacheRead.Add(intp(300))
	sums.CacheWrite.Add(intp(50))
	sums.Input.Add(intp(200))
	sums.Output.Add(intp(60))
	sums.CacheRead.Add(nil) // store did not record cache read
	sums.CacheWrite.Add(nil)

	mix := sums.Mix()
	if mix.Requests != 2 {
		t.Fatalf("requests = %d, want 2", mix.Requests)
	}
	if !mix.Uncached.Available || !closeEnough(mix.Uncached.Avg, 150) {
		t.Errorf("uncached = %+v, want avg 150 over both requests", mix.Uncached)
	}
	if !mix.Output.Available || !closeEnough(mix.Output.Avg, 50) {
		t.Errorf("output = %+v, want avg 50", mix.Output)
	}
	// Cache read was recorded once, so its average is over one request, not two.
	if !mix.CacheRead.Available || !closeEnough(mix.CacheRead.Avg, 300) {
		t.Errorf("cache read = %+v, want avg 300 over the one recording", mix.CacheRead)
	}
	if !mix.CacheWrite.Available || !closeEnough(mix.CacheWrite.Avg, 50) {
		t.Errorf("cache write = %+v, want avg 50 over the one recording", mix.CacheWrite)
	}
}

func TestPerRequestAveragesUnavailableWhenNeverRecorded(t *testing.T) {
	var sums MixSums
	sums.Requests = 3
	sums.CacheWrite.Add(nil)
	sums.CacheWrite.Add(nil)
	sums.CacheWrite.Add(nil)
	mix := sums.Mix()
	if mix.CacheWrite.Available {
		t.Errorf("cache write should be unavailable when no request recorded it, got %+v", mix.CacheWrite)
	}
	if mix.CacheWrite.Avg != 0 {
		t.Errorf("unavailable field must not carry a number, got %v", mix.CacheWrite.Avg)
	}
}

func TestPerRequestZeroRequestGuard(t *testing.T) {
	var sums MixSums
	mix := sums.Mix()
	if mix.Requests != 0 {
		t.Fatalf("requests = %d, want 0", mix.Requests)
	}
	for name, field := range map[string]MixField{
		"uncached": mix.Uncached, "output": mix.Output,
		"cache_read": mix.CacheRead, "cache_write": mix.CacheWrite,
	} {
		if field.Available || math.IsNaN(field.Avg) || math.IsInf(field.Avg, 0) {
			t.Errorf("%s with zero requests = %+v, want unavailable and finite", name, field)
		}
	}
}

func TestFieldSumAvgZeroSeenIsUnavailable(t *testing.T) {
	if got := (FieldSum{}).Avg(); got.Available || got.Avg != 0 {
		t.Errorf("empty sum avg = %+v, want unavailable zero", got)
	}
}

func TestConcurrencyPerHour(t *testing.T) {
	base := at("2026-11-21T10:00:00Z")
	spans := []ChatSpan{
		// A: 10:20 to 11:40, touches hours 10 and 11.
		{Name: "a", Start: base.Add(20 * time.Minute), End: base.Add(100 * time.Minute)},
		// B: 11:10 to 11:30, hour 11 only.
		{Name: "b", Start: base.Add(70 * time.Minute), End: base.Add(90 * time.Minute)},
	}
	requests := map[time.Time]int{
		base:                4, // 10:00 hour
		base.Add(time.Hour): 6, // 11:00 hour
	}
	now := base.Add(90 * time.Minute)
	buckets := ConcurrencyByHour(spans, requests, now)
	if len(buckets) != 2 {
		t.Fatalf("buckets = %d, want 2 (10:00 and 11:00)", len(buckets))
	}
	if buckets[0].ActiveChats != 1 || buckets[1].ActiveChats != 2 {
		t.Errorf("active = %d,%d want 1,2", buckets[0].ActiveChats, buckets[1].ActiveChats)
	}

	// Requests per chat-hour: 10 requests over 2.5 chat-hours of activity.
	c := Summarize(buckets, 4.0)
	if c.BusyHours != 2 {
		t.Errorf("busy hours = %d, want 2", c.BusyHours)
	}
	if !closeEnough(c.AvgActive, 1.5) {
		t.Errorf("avg active = %v, want 1.5", c.AvgActive)
	}
	if c.PeakActive != 2 {
		t.Errorf("peak = %d, want 2", c.PeakActive)
	}
	// requests/h = chats active × requests per chat-hour.
	if !closeEnough(c.ReqPerHour, 1.5*4.0) {
		t.Errorf("req/h = %v, want %v", c.ReqPerHour, 1.5*4.0)
	}
	if !closeEnough(c.MeasuredReqHour, 5) {
		t.Errorf("measured req/h = %v, want 5 (10 requests over 2 busy hours)", c.MeasuredReqHour)
	}
}

func TestConcurrencyNoDataCase(t *testing.T) {
	now := at("2026-11-21T10:00:00Z")
	if got := ConcurrencyByHour(nil, nil, now); got != nil {
		t.Errorf("no spans should yield no buckets, got %d", len(got))
	}
	c := Summarize(nil, 0)
	if c != (Concurrency{}) {
		t.Errorf("no data should yield a zero Concurrency, got %+v", c)
	}
	// Buckets exist but nothing is active: still zero, no division.
	idle := []HourBucket{{At: now, Requests: 0, ActiveChats: 0}}
	if c := Summarize(idle, 3); c.BusyHours != 0 || c.ReqPerHour != 0 || c.AvgActive != 0 {
		t.Errorf("idle hours should be zero, got %+v", c)
	}
}

func TestRecentRequestRate(t *testing.T) {
	now := at("2026-11-21T12:00:00Z")
	buckets := []HourBucket{
		{At: now.Add(-3 * time.Hour), Requests: 100}, // outside a 2h lookback
		{At: now.Add(-1 * time.Hour), Requests: 6},
		{At: now, Requests: 4},
	}
	if got := RecentRequestRate(buckets, now, 2*time.Hour); !closeEnough(got, 5) {
		t.Errorf("rate over 2h = %v, want 5 requests/h", got)
	}
	if got := RecentRequestRate(buckets, now, 0); got != 0 {
		t.Errorf("zero lookback should give 0, got %v", got)
	}
	if got := RecentRequestRate(nil, now, time.Hour); got != 0 {
		t.Errorf("no buckets should give 0, got %v", got)
	}
}

func TestLinearProjectionToExhaustion(t *testing.T) {
	now := at("2026-11-21T00:00:00Z")
	resets := now.Add(4 * time.Hour) // the 5h window refills 4h from now
	// 50 points of headroom at 10 points per hour: exhausts in 5h, which is after the 4h
	// reset, so no exhaustion inside the window.
	p := ProjectWindow(FiveHour, now, 50, 10, resets)
	if !p.Available {
		t.Fatal("projection should be available with a positive rate")
	}
	if !p.ExhaustAt.IsZero() {
		t.Errorf("exhaust at %v, want none before the 4h reset", p.ExhaustAt)
	}

	// 50 points at 25 per hour: exhausts in 2h, before the reset at 4h, so a drought runs
	// from exhaustion to the refill.
	p = ProjectWindow(FiveHour, now, 50, 25, resets)
	if want := now.Add(2 * time.Hour); !p.ExhaustAt.Equal(want) {
		t.Errorf("exhaust at %v, want %v", p.ExhaustAt, want)
	}
	if !p.DroughtFrom.Equal(now.Add(2*time.Hour)) || !p.DroughtTo.Equal(resets) {
		t.Errorf("drought %v to %v, want 2h to 4h", p.DroughtFrom, p.DroughtTo)
	}
	// Hourly samples cover the 5h window, one per hour, and cap at 100 at exhaustion.
	if len(p.Hourly) == 0 {
		t.Fatal("expected hourly samples for the 5h window")
	}
	if got := p.Hourly[len(p.Hourly)-1].Percent; got != 100 {
		t.Errorf("last hourly sample = %v, want 100 (capped)", got)
	}
}

func TestLinearProjectionDailySamples(t *testing.T) {
	now := at("2026-11-21T00:00:00Z")
	resets := now.Add(720 * time.Hour)
	p := ProjectWindow(Monthly, now, 80, 0.5, resets)
	if !p.Available {
		t.Fatal("projection should be available")
	}
	if len(p.Daily) < 29 {
		t.Errorf("daily samples = %d, want about one per day across the month", len(p.Daily))
	}
	if len(p.Hourly) != 0 {
		t.Errorf("hourly samples should be only for the 5h window, got %d", len(p.Hourly))
	}
	// Rate 0.5/h over 24h adds 12 points to the 20 already used.
	if !closeEnough(p.Daily[1].Percent, 20+12) {
		t.Errorf("day 1 percent = %v, want 32", p.Daily[1].Percent)
	}
}

func TestLinearProjectionNoDataCase(t *testing.T) {
	now := at("2026-11-21T00:00:00Z")
	resets := now.Add(time.Hour)

	// No measured rate: the projection must say unavailable, not invent an exhaustion date.
	p := ProjectWindow(Weekly, now, 60, 0, resets)
	if p.Available {
		t.Error("zero rate must not be reported as available")
	}
	if !p.ExhaustAt.IsZero() || !p.DroughtFrom.IsZero() {
		t.Errorf("no-data projection must carry no dates, got exhaust=%v drought=%v", p.ExhaustAt, p.DroughtFrom)
	}
	if len(p.Daily) != 0 || len(p.Hourly) != 0 {
		t.Errorf("no-data projection must carry no samples")
	}

	// Exhausted pool with a positive rate: drought starts now and runs to the refill.
	p = ProjectWindow(FiveHour, now, 0, 5, now.Add(3*time.Hour))
	if !p.ExhaustAt.Equal(now) {
		t.Errorf("exhausted pool should exhaust now, got %v", p.ExhaustAt)
	}
	if !p.DroughtFrom.Equal(now) || !p.DroughtTo.Equal(now.Add(3*time.Hour)) {
		t.Errorf("drought %v to %v, want now to refill", p.DroughtFrom, p.DroughtTo)
	}
}
