package domain

import "time"

// Sample is one projected point: hours from now, the clock time, and the projected percent
// consumed in the window at that moment (capped at 100, which is exhaustion).
type Sample struct {
	At      time.Time
	Percent float64
}

// WindowProjection is the linear-extrapolation answer for one window kind.
type WindowProjection struct {
	Kind        WindowKind
	Available   bool      // false when there is no measured rate or no headroom data
	HeadroomPct float64   // percent points still free across the pool
	PctPerHour  float64   // recent consumption rate, percent points per hour
	ExhaustAt   time.Time // zero when the pool outlasts the window
	DroughtFrom time.Time // exhaustion moment; zero when no drought is projected
	DroughtTo   time.Time // refill moment that ends the drought
	Hourly      []Sample  // hourly samples, used for the 5h window
	Daily       []Sample  // one sample per calendar day until the reset
}

// ProjectWindow extrapolates a window linearly. headroom is the free percent points across
// the pool, pctPerHour the recent rate, and resetsAt the refill moment. Nothing is clamped
// except the exhaustion ceiling. A zero rate gives Available=false; an exhausted pool with a
// positive rate reports a drought starting now.
func ProjectWindow(kind WindowKind, now time.Time, headroom, pctPerHour float64, resetsAt time.Time) WindowProjection {
	p := WindowProjection{Kind: kind, HeadroomPct: headroom, PctPerHour: pctPerHour}
	if pctPerHour <= 0 {
		// No measured recent rate: nothing to extrapolate.
		return p
	}
	p.Available = true

	usedNow := 100 - headroom
	if usedNow < 0 {
		usedNow = 0
	}
	horizon := kind.Period()
	if !resetsAt.IsZero() {
		if left := resetsAt.Sub(now); left > 0 && left < horizon {
			horizon = left
		}
	}

	if headroom <= 0 {
		// Already exhausted: the drought runs from now until the refill.
		p.ExhaustAt = now
	} else {
		hoursToZero := headroom / pctPerHour
		if time.Duration(hoursToZero*float64(time.Hour)) < horizon {
			p.ExhaustAt = now.Add(time.Duration(hoursToZero * float64(time.Hour)))
		}
	}
	if !p.ExhaustAt.IsZero() && !resetsAt.IsZero() && p.ExhaustAt.Before(resetsAt) {
		p.DroughtFrom = p.ExhaustAt
		p.DroughtTo = resetsAt
	}

	sampleAt := func(at time.Time) Sample {
		hours := at.Sub(now).Hours()
		pct := usedNow + pctPerHour*hours
		if pct > 100 {
			pct = 100
		}
		return Sample{At: at, Percent: pct}
	}
	if kind == FiveHour {
		for h := 0; h <= int(horizon.Hours()); h++ {
			p.Hourly = append(p.Hourly, sampleAt(now.Add(time.Duration(h)*time.Hour)))
		}
	}
	for d := 0; ; d++ {
		at := now.Add(time.Duration(d) * 24 * time.Hour)
		if at.Sub(now) > horizon {
			break
		}
		p.Daily = append(p.Daily, sampleAt(at))
	}
	return p
}
