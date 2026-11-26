// Package sessions measures real demand from the jcode/kcode session stores. Adapter for
// ports.DemandSource: it reads only timestamps and token counts, never message text.
package sessions

import (
	"context"
	"encoding/json"
	"math"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"ocgo/internal/domain"
)

// Store reads session JSON files from one or more harness home directories.
type Store struct {
	Dirs    []string
	Workers int
}

func New(dirs ...string) *Store { return &Store{Dirs: dirs, Workers: 8} }

// tokenUsage uses pointers so an absent field reads as nil (unavailable) rather than zero.
type tokenUsage struct {
	InputTokens      *int `json:"input_tokens"`
	OutputTokens     *int `json:"output_tokens"`
	CacheReadTokens  *int `json:"cache_read_input_tokens"`
	CacheWriteTokens *int `json:"cache_creation_input_tokens"`
}

type message struct {
	Role       string      `json:"role"`
	Timestamp  time.Time   `json:"timestamp"`
	TokenUsage *tokenUsage `json:"token_usage"`
}

type session struct {
	ID        string    `json:"id"`
	ShortName string    `json:"short_name"`
	Model     string    `json:"model"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
	Messages  []message `json:"messages"`
}

// chat is one parsed session reduced to what demand analysis needs.
type chat struct {
	id      string
	name    string
	model   string
	turns   int
	first   time.Time
	last    time.Time
	mix     domain.MixSums
	models  map[string]*domain.MixSums
	covered map[string]int // field -> turns that recorded it
	hours   [24]int        // requests per hour of day
	buckets map[time.Time]int
}

// Stats walks every store, aggregates turns inside the window, and returns the measured
// demand profile plus per-chat spans (used for concurrency).
//
// Sessions are de-duplicated by id because a session copied between harnesses (kcode
// importing a jcode session) appears in both stores.
func (s *Store) Stats(_ context.Context, since time.Time) (domain.DemandStats, []domain.ChatSpan, error) {
	files := s.files()
	workers := s.Workers
	if workers < 1 {
		workers = 4
	}

	results := make(chan *chat, len(files))
	var wg sync.WaitGroup
	work := make(chan string)
	for i := 0; i < workers; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for path := range work {
				if parsed := parseChat(path, since); parsed != nil {
					results <- parsed
				}
			}
		}()
	}
	go func() {
		for _, path := range files {
			work <- path
		}
		close(work)
		wg.Wait()
		close(results)
	}()

	byID := map[string]*chat{}
	for parsed := range results {
		if existing, ok := byID[parsed.id]; ok {
			if parsed.turns <= existing.turns {
				continue
			}
		}
		byID[parsed.id] = parsed
	}

	stats := domain.DemandStats{Since: since, HourShare: [24]float64{}}
	var spans []domain.ChatSpan
	var activeHours float64
	var earliest, latest time.Time
	requestsByHour := map[time.Time]int{}
	var mix domain.MixSums
	perModel := map[string]*domain.MixSums{}
	coverage := map[string]int{}
	for _, parsed := range byID {
		if parsed.turns == 0 {
			continue
		}
		stats.Sessions++
		stats.Requests += parsed.turns
		mix.Requests += parsed.mix.Requests
		mix.Input = addSum(mix.Input, parsed.mix.Input)
		mix.Output = addSum(mix.Output, parsed.mix.Output)
		mix.CacheRead = addSum(mix.CacheRead, parsed.mix.CacheRead)
		mix.CacheWrite = addSum(mix.CacheWrite, parsed.mix.CacheWrite)
		for field, n := range parsed.covered {
			coverage[field] += n
		}
		for model, sums := range parsed.models {
			agg := perModel[model]
			if agg == nil {
				agg = &domain.MixSums{}
				perModel[model] = agg
			}
			agg.Requests += sums.Requests
			agg.Input = addSum(agg.Input, sums.Input)
			agg.Output = addSum(agg.Output, sums.Output)
			agg.CacheRead = addSum(agg.CacheRead, sums.CacheRead)
			agg.CacheWrite = addSum(agg.CacheWrite, sums.CacheWrite)
		}
		for at, count := range parsed.buckets {
			requestsByHour[at] += count
		}
		for hour, count := range parsed.hours {
			stats.HourShare[hour] += float64(count)
		}
		spans = append(spans, domain.ChatSpan{Name: parsed.name, Start: parsed.first,
			End: parsed.last, Turns: parsed.turns})
		if hours := parsed.last.Sub(parsed.first).Hours(); hours > 1.0/60 {
			activeHours += hours
		} else {
			activeHours += 1.0 / 60
		}
		if earliest.IsZero() || parsed.first.Before(earliest) {
			earliest = parsed.first
		}
		if latest.IsZero() || parsed.last.After(latest) {
			latest = parsed.last
		}
	}

	stats.Mix = mix.Mix()
	stats.Models = modelMixes(perModel)
	stats.Coverage = coverage
	stats.Buckets = domain.ConcurrencyByHour(spans, requestsByHour, time.Now().UTC())
	if stats.Requests > 0 {
		for i := range stats.HourShare {
			stats.HourShare[i] /= float64(stats.Requests)
		}
	}
	if activeHours > 0 {
		stats.ReqPerHourPerChat = float64(stats.Requests) / activeHours
	}

	// Wall-clock span: the observed session span, clamped to the nominal analysis window so a
	// stray long-lived session cannot make the rate meaningless.
	nominal := time.Since(since)
	observed := time.Duration(0)
	if !earliest.IsZero() && latest.After(earliest) {
		observed = latest.Sub(earliest)
	}
	stats.Span = observed
	if stats.Span <= 0 || stats.Span > nominal*2 {
		stats.Span = nominal
	}
	if stats.Span > 0 {
		stats.ChatsPerHour = float64(stats.Sessions) / stats.Span.Hours()
	}
	stats.MaxConcurrency = maxConcurrency(spans)
	stats.Concurrency = domain.Summarize(stats.Buckets, stats.ReqPerHourPerChat)
	return stats, spans, nil
}

func addSum(a, b domain.FieldSum) domain.FieldSum {
	return domain.FieldSum{Total: a.Total + b.Total, Seen: a.Seen + b.Seen}
}

func modelMixes(perModel map[string]*domain.MixSums) []domain.ModelMix {
	out := make([]domain.ModelMix, 0, len(perModel))
	for model, sums := range perModel {
		out = append(out, domain.ModelMix{Model: model, TokenMix: sums.Mix()})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Requests > out[j].Requests })
	return out
}

func (s *Store) files() []string {
	var paths []string
	for _, dir := range s.Dirs {
		entries, err := os.ReadDir(dir)
		if err != nil {
			continue
		}
		for _, entry := range entries {
			name := entry.Name()
			if entry.IsDir() || !strings.HasSuffix(name, ".json") ||
				strings.Contains(name, ".bak") || strings.Contains(name, ".journal") {
				continue
			}
			paths = append(paths, filepath.Join(dir, name))
		}
	}
	return paths
}

func parseChat(path string, since time.Time) *chat {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil
	}
	var record session
	if err := json.Unmarshal(data, &record); err != nil {
		return nil
	}
	parsed := &chat{id: record.ID, name: record.ShortName, model: record.Model,
		models: map[string]*domain.MixSums{}, covered: map[string]int{}, buckets: map[time.Time]int{}}
	if parsed.id == "" {
		parsed.id = strings.TrimSuffix(filepath.Base(path), ".json")
	}
	for _, msg := range record.Messages {
		if msg.Timestamp.IsZero() || msg.Timestamp.Before(since) {
			continue
		}
		if msg.Role == "assistant" && msg.TokenUsage != nil {
			parsed.turns++
			parsed.hours[msg.Timestamp.UTC().Hour()]++
			parsed.buckets[msg.Timestamp.UTC().Truncate(time.Hour)]++
			usage := msg.TokenUsage
			model := parsed.model
			if model == "" {
				model = "unknown"
			}
			sums := parsed.models[model]
			if sums == nil {
				sums = &domain.MixSums{}
				parsed.models[model] = sums
			}
			for _, target := range []*domain.MixSums{&parsed.mix, sums} {
				target.Requests++
				target.Input.Add(usage.InputTokens)
				target.Output.Add(usage.OutputTokens)
				target.CacheRead.Add(usage.CacheReadTokens)
				target.CacheWrite.Add(usage.CacheWriteTokens)
			}
			for field, value := range map[string]*int{
				"input": usage.InputTokens, "output": usage.OutputTokens,
				"cache_read": usage.CacheReadTokens, "cache_write": usage.CacheWriteTokens,
			} {
				if value != nil {
					parsed.covered[field]++
				}
			}
		}
		if parsed.first.IsZero() || msg.Timestamp.Before(parsed.first) {
			parsed.first = msg.Timestamp
		}
		if parsed.last.IsZero() || msg.Timestamp.After(parsed.last) {
			parsed.last = msg.Timestamp
		}
	}
	return parsed
}

// maxConcurrency sweeps chat start/end events, which is the peak number of conversations
// that were ever in flight at the same time.
func maxConcurrency(spans []domain.ChatSpan) int {
	type event struct {
		at    time.Time
		delta int
	}
	var events []event
	for _, span := range spans {
		events = append(events, event{span.Start, +1}, event{span.End, -1})
	}
	sort.Slice(events, func(i, j int) bool {
		if events[i].at.Equal(events[j].at) {
			return events[i].delta > events[j].delta // open before close
		}
		return events[i].at.Before(events[j].at)
	})
	current, peak := 0, 0
	for _, e := range events {
		current += e.delta
		peak = int(math.Max(float64(peak), float64(current)))
	}
	return peak
}
