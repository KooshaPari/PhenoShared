// Package render turns domain results into text or JSON. Adapter for presentation only.
package render

import (
	"encoding/json"
	"fmt"
	"io"
	"strings"
	"time"

	"ocgo/internal/app"
	"ocgo/internal/domain"
)

const (
	full    = "█"
	empty   = "░"
	blocks  = "▏▎▍▌▋▊▉"
	resetGl = "↻"
	dark    = "▚"
	levels  = "·▁▃▅▇"
)

// Bar renders a 0-100 percentage as a 16-cell block bar with eighth-cell precision.
func Bar(percent float64) string {
	cells := 16
	if percent < 0 {
		percent = 0
	}
	if percent > 100 {
		percent = 100
	}
	blocksRunes := []rune(blocks)
	eighths := int(percent/100*float64(cells*8) + 0.5)
	fullCells := eighths / 8
	var b strings.Builder
	b.WriteString(strings.Repeat(full, fullCells))
	if rem := eighths % 8; rem > 0 {
		b.WriteString(string(blocksRunes[rem-1]))
	}
	for i := fullCells; i < cells; i++ {
		b.WriteString(empty)
	}
	return b.String()
}

// Usage renders one block per key.
func Usage(w io.Writer, keys []domain.KeyUsage, now time.Time, bars bool) {
	for i, key := range keys {
		if i > 0 {
			fmt.Fprintln(w)
		}
		heading := fmt.Sprintf("%s  %s  [%s]", key.Name, Mask(key.Value), key.Provider)
		fmt.Fprintf(w, "── %s %s\n", heading, strings.Repeat("─", max(4, 60-len(heading))))
		if key.Err != nil {
			fmt.Fprintf(w, "   error: %v\n", key.Err)
			continue
		}
		for _, kind := range domain.KindOrder {
			window, ok := key.Window(kind)
			if !ok {
				fmt.Fprintf(w, "   %-8s  ·\n", kind)
				continue
			}
			parts := []string{fmt.Sprintf("   %-8s", kind)}
			if bars {
				parts = append(parts, Bar(window.Used))
			}
			parts = append(parts, fmt.Sprintf("%5.1f%%", window.Used))
			if left := window.Remaining(now); left > 0 {
				parts = append(parts, fmt.Sprintf("%s %s", resetGl, Humanize(left)))
			} else if window.Status != "" {
				parts = append(parts, "("+window.Status+")")
			}
			fmt.Fprintln(w, strings.Join(parts, "  "))
		}
	}
}

// Burn renders the per-provider projection with one timeline row per window.
func Burn(w io.Writer, reports []app.ProviderReport, now time.Time, hours int, cells int) {
	for i, report := range reports {
		if i > 0 {
			fmt.Fprintln(w)
		}
		head := fmt.Sprintf("── %s  %d key(s)", report.Provider, report.Keys)
		fmt.Fprintf(w, "%s %s\n", head, strings.Repeat("─", max(4, 60-len(head))))
		for _, kind := range domain.KindOrder {
			window := report.Windows[kind]
			if window == nil {
				continue
			}
			parts := []string{
				fmt.Sprintf("   %-8s now %5.1f%%", kind, window.PercentNow),
				fmt.Sprintf("proj %6.1f%%", window.PercentProj),
				fmt.Sprintf("%.2f/%d plans → %.2f", window.PlansUsed, window.Keys, window.PlansProjected),
			}
			if short := window.PlansProjected - float64(window.Keys); short > 0.05 {
				parts = append(parts, fmt.Sprintf("short %.2f", short))
			}
			if left := window.ResetsAt.Sub(now).Round(time.Minute); !window.ResetsAt.IsZero() && left > 0 {
				parts = append(parts, fmt.Sprintf("%s %s", resetGl, Humanize(left)))
			}
			if kind == domain.Monthly && !window.ResetsAt.IsZero() {
				elapsed := domain.Monthly.Period() - window.ResetsAt.Sub(now)
				parts = append(parts, fmt.Sprintf("month day %d/30", clampInt(int(elapsed.Hours()/24), 0, 30)))
			}
			if window.Capped > 0 {
				parts = append(parts, fmt.Sprintf("%d capped", window.Capped))
			}
			if window.Blackout > 0 {
				parts = append(parts, fmt.Sprintf("BLACKOUT %s", Humanize(window.Blackout)))
			}
			fmt.Fprintln(w, strings.Join(parts, "  "))
		}

		fmt.Fprintf(w, "   next %dd  one row per window, left is now:\n", hours/24)
		blockedWindows := []string{}
		for _, kind := range domain.KindOrder {
			window := report.Windows[kind]
			if window == nil || len(window.Sim.Steps) == 0 {
				continue
			}
			if window.PeakUtil < 0.02 && window.Blackout == 0 {
				continue
			}
			note := fmt.Sprintf("  peak %.0f%%", window.PeakUtil*100)
			if window.Blackout > 0 {
				note = fmt.Sprintf("  blackout %s from %s", Humanize(window.Blackout),
					window.FirstDark.Format("2006-01-02 15:04Z"))
				blockedWindows = append(blockedWindows, string(kind))
			}
			fmt.Fprintf(w, "   %-8s %s%s\n", kind, Timeline(window.Sim.Steps, cells), note)
		}
		if len(blockedWindows) > 0 {
			fmt.Fprintf(w, "   verdict: blackout on %s — no key left to fall back on\n",
				strings.Join(blockedWindows, ", "))
		} else {
			fmt.Fprintln(w, "   verdict: no blackout — shading marks where you spend")
		}
	}
	fmt.Fprintln(w)
	fmt.Fprintf(w, "legend: ·<2%% ▁<25%% ▃<50%% ▅<75%% ▇<100%%  %s=all keys exhausted\n", dark)
}

// Timeline compresses simulation steps into a fixed-width glyph row.
func Timeline(steps []domain.SimStep, cells int) string {
	if len(steps) == 0 {
		return ""
	}
	levelsRunes := []rune(levels)
	stride := len(steps) / cells
	if stride < 1 {
		stride = 1
	}
	var b strings.Builder
	written := 0
	for i := 0; i < len(steps) && written < cells; i += stride {
		step := steps[i]
		switch {
		case step.Blocked:
			b.WriteString(dark)
		case step.Util() < 0.02:
			b.WriteString(string(levelsRunes[0]))
		default:
			idx := 1 + int(step.Util()*float64(len(levelsRunes)-1))
			if idx >= len(levelsRunes) {
				idx = len(levelsRunes) - 1
			}
			b.WriteString(string(levelsRunes[idx]))
		}
		written++
	}
	return b.String()
}

// Capacity renders the measured demand and the headroom it buys. detail adds the per-request
// token mix, per-model rows, concurrency, and calendar projections.
func Capacity(w io.Writer, stats domain.DemandStats, rows []app.Capacity, detail bool) {
	fmt.Fprintln(w, "── measured demand")
	fmt.Fprintf(w, "   sessions %d | requests %d | span %s\n",
		stats.Sessions, stats.Requests, Humanize(stats.Span))
	fmt.Fprintf(w, "   %.2f req/h/chat | %.2f chats/h | peak concurrency %d\n",
		stats.ReqPerHourPerChat, stats.ChatsPerHour, stats.MaxConcurrency)
	if detail {
		writeMix(w, "   per request, all models", stats.Mix)
		for _, model := range stats.Models {
			writeMix(w, "   per request, "+model.Model, model.TokenMix)
		}
		c := stats.Concurrency
		fmt.Fprintf(w, "   concurrency: %d busy hour(s) | avg %.2f active chats/h | peak %d\n",
			c.BusyHours, c.AvgActive, c.PeakActive)
		fmt.Fprintf(w, "   requests/h = %.2f active × %.2f req/chat-h = %.2f (measured %.2f)\n",
			c.AvgActive, c.ReqPerChatHour, c.ReqPerHour, c.MeasuredReqHour)
	}
	for _, row := range rows {
		fmt.Fprintf(w, "\n── %s capacity (%d requests measured)\n", row.Provider, row.Requests)
		for _, kind := range domain.KindOrder {
			requests, ok := row.RequestsSupported[kind]
			if !ok {
				continue
			}
			fmt.Fprintf(w, "   %-8s %.4f%%/req → %8.0f more requests (%s of demand)\n",
				kind, row.PercentPerRequest[kind], requests,
				Humanize(time.Duration(row.HoursSupported[kind]*float64(time.Hour))))
		}
		if detail {
			for _, kind := range domain.KindOrder {
				proj, ok := row.Projection[kind]
				if !ok {
					continue
				}
				writeProjection(w, kind, proj, row.PctPerHour[kind])
			}
		}
	}
}

// writeMix prints one per-request mix line. Absent fields print "n/a", never zero.
func writeMix(w io.Writer, label string, mix domain.TokenMix) {
	if mix.Requests == 0 {
		fmt.Fprintf(w, "%s: no requests (no per-request averages)\n", label)
		return
	}
	if !hasCounts(mix) {
		fmt.Fprintf(w, "%s (%d req): token counts unavailable in store\n", label, mix.Requests)
		return
	}
	fmt.Fprintf(w, "%s (%d req): uncached %s | cache write %s | cache read %s | output %s tok\n",
		label, mix.Requests, avgField(mix.Uncached), avgField(mix.CacheWrite),
		avgField(mix.CacheRead), avgField(mix.Output))
}

func avgField(f domain.MixField) string {
	if !f.Available {
		return "n/a"
	}
	return fmt.Sprintf("%.0f", f.Avg)
}

// hasCounts reports whether any field of a mix was recorded by the store at all.
func hasCounts(mix domain.TokenMix) bool {
	return mix.Uncached.Available || mix.Output.Available ||
		mix.CacheRead.Available || mix.CacheWrite.Available
}

// writeProjection prints the calendar projection for one window: exhaustion, drought, and the
// per-hour (5h) or per-day samples.
func writeProjection(w io.Writer, kind domain.WindowKind, p domain.WindowProjection, pctPerHour float64) {
	if !p.Available {
		fmt.Fprintf(w, "   %-8s projection unavailable (no measured rate)\n", kind)
		return
	}
	fmt.Fprintf(w, "   %-8s headroom %.1f%% | rate %.3f%%/h | ", kind, p.HeadroomPct, pctPerHour)
	if p.ExhaustAt.IsZero() {
		fmt.Fprintln(w, "exhaustion: none before reset")
	} else {
		fmt.Fprintf(w, "exhausts %s\n", p.ExhaustAt.Format("2006-01-02 15:04Z"))
	}
	if !p.DroughtFrom.IsZero() {
		fmt.Fprintf(w, "            drought %s → %s\n",
			p.DroughtFrom.Format("2006-01-02 15:04Z"), p.DroughtTo.Format("2006-01-02 15:04Z"))
	}
	if len(p.Hourly) > 0 {
		for _, s := range p.Hourly {
			fmt.Fprintf(w, "            +%02dh %s  %5.1f%%\n", int(s.At.Sub(p.Hourly[0].At).Hours()),
				s.At.Format("15:04Z"), s.Percent)
		}
	}
	for _, s := range p.Daily {
		fmt.Fprintf(w, "            %s  %5.1f%%\n", s.At.Format("2006-01-02"), s.Percent)
	}
}

// JSON writes any payload as indented JSON.
func JSON(w io.Writer, payload any) error {
	encoder := json.NewEncoder(w)
	encoder.SetIndent("", "  ")
	return encoder.Encode(payload)
}

// Mask hides the secret part of a key: first 10 and last 4 characters only.
func Mask(key string) string {
	if len(key) <= 14 {
		return key[:min(4, len(key))] + "…"
	}
	return key[:10] + "…" + key[len(key)-4:]
}

// Humanize formats a duration the way the CLI reads it: 2d3h, 4h06m, 13m.
func Humanize(d time.Duration) string {
	if d <= 0 {
		return "now"
	}
	days := int(d.Hours()) / 24
	hours := int(d.Hours()) % 24
	minutes := int(d.Minutes()) % 60
	switch {
	case days > 0:
		return fmt.Sprintf("%dd%dh", days, hours)
	case hours > 0:
		return fmt.Sprintf("%dh%02dm", hours, minutes)
	default:
		return fmt.Sprintf("%dm", minutes)
	}
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}

func max(a, b int) int {
	if a > b {
		return a
	}
	return b
}

func clampInt(value, low, high int) int {
	if value < low {
		return low
	}
	if value > high {
		return high
	}
	return value
}
