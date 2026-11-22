package domain

import "time"

// FieldSum accumulates one token field across requests. Seen counts only the requests
// whose store actually recorded the field, so an absent field never reads as zero.
type FieldSum struct {
	Total float64
	Seen  int
}

// Add records one request's value. A nil value means the store did not record the field.
func (s *FieldSum) Add(v *int) {
	if v == nil {
		return
	}
	s.Total += float64(*v)
	s.Seen++
}

// MixSums holds the raw per-field totals for a group of requests.
type MixSums struct {
	Requests   int
	Input      FieldSum // uncached input (the store's input_tokens)
	Output     FieldSum
	CacheRead  FieldSum
	CacheWrite FieldSum
}

// MixField is one per-request average. Available is false when no request recorded the field,
// so the caller can print "unavailable" instead of a misleading zero.
type MixField struct {
	Avg       float64
	Available bool
}

// TokenMix is the average per-request token mix.
type TokenMix struct {
	Requests   int
	Uncached   MixField
	Output     MixField
	CacheRead  MixField
	CacheWrite MixField
}

// Avg converts a sum into a per-request average over the requests that recorded it.
// Zero requests (or zero recordings) yields an unavailable field, never a division by zero.
func (s FieldSum) Avg() MixField {
	if s.Seen <= 0 {
		return MixField{}
	}
	return MixField{Avg: s.Total / float64(s.Seen), Available: true}
}

// Mix turns raw sums into per-request averages.
func (m MixSums) Mix() TokenMix {
	if m.Requests <= 0 {
		return TokenMix{}
	}
	return TokenMix{
		Requests:   m.Requests,
		Uncached:   m.Input.Avg(),
		Output:     m.Output.Avg(),
		CacheRead:  m.CacheRead.Avg(),
		CacheWrite: m.CacheWrite.Avg(),
	}
}

// ModelMix is the per-request token mix for one model.
type ModelMix struct {
	Model string
	TokenMix
}

// HourBucket is one clock hour: requests served and chats in flight.
type HourBucket struct {
	At          time.Time
	Requests    int
	ActiveChats int
}

// Concurrency summarises chats in flight per hour and the requests they generate.
type Concurrency struct {
	BusyHours       int     // hours with at least one active chat
	AvgActive       float64 // mean active chats across busy hours
	PeakActive      int
	ReqPerChatHour  float64
	ReqPerHour      float64 // derived: AvgActive * ReqPerChatHour
	MeasuredReqHour float64 // measured: requests / busy hours, for cross-checking
}

// ConcurrencyByHour builds one bucket per clock hour from the earliest chat start up to
// now. A chat is active in an hour when its span overlaps that hour. requests is keyed by
// the UTC hour start.
func ConcurrencyByHour(spans []ChatSpan, requests map[time.Time]int, now time.Time) []HourBucket {
	if len(spans) == 0 {
		return nil
	}
	first := spans[0].Start
	for _, s := range spans[1:] {
		if s.Start.Before(first) {
			first = s.Start
		}
	}
	from := first.UTC().Truncate(time.Hour)
	to := now.UTC().Truncate(time.Hour)
	var out []HourBucket
	for h := from; !h.After(to); h = h.Add(time.Hour) {
		bucket := HourBucket{At: h, Requests: requests[h]}
		end := h.Add(time.Hour)
		for _, s := range spans {
			if s.Start.Before(end) && !s.End.Before(h) {
				bucket.ActiveChats++
			}
		}
		out = append(out, bucket)
	}
	return out
}

// Summarize reduces hourly buckets to concurrency figures. Zero busy hours yields zeros.
func Summarize(buckets []HourBucket, reqPerChatHour float64) Concurrency {
	c := Concurrency{ReqPerChatHour: reqPerChatHour}
	var active, requests int
	for _, b := range buckets {
		if b.ActiveChats <= 0 {
			continue
		}
		c.BusyHours++
		active += b.ActiveChats
		requests += b.Requests
		if b.ActiveChats > c.PeakActive {
			c.PeakActive = b.ActiveChats
		}
	}
	if c.BusyHours == 0 {
		return c
	}
	c.AvgActive = float64(active) / float64(c.BusyHours)
	c.ReqPerHour = c.AvgActive * reqPerChatHour
	c.MeasuredReqHour = float64(requests) / float64(c.BusyHours)
	return c
}

// RequestsBetween counts requests in buckets whose hour starts in [from, to).
func RequestsBetween(buckets []HourBucket, from, to time.Time) int {
	n := 0
	for _, b := range buckets {
		if !b.At.Before(from) && b.At.Before(to) {
			n += b.Requests
		}
	}
	return n
}

// RecentRequestRate is requests per hour over the last `lookback` hours before now.
func RecentRequestRate(buckets []HourBucket, now time.Time, lookback time.Duration) float64 {
	if lookback <= 0 {
		return 0
	}
	n := RequestsBetween(buckets, now.Add(-lookback), now.Add(time.Nanosecond))
	return float64(n) / lookback.Hours()
}
