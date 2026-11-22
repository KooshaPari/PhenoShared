package domain

import (
	"reflect"
	"testing"
)

func TestPriorityAfterRotatesToRequested(t *testing.T) {
	order := []string{"ocgo", "minimax", "haiku", "luna"}
	got := PriorityAfter(order, "minimax")
	want := []string{"minimax", "haiku", "luna", "ocgo"}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("PriorityAfter = %v, want %v", got, want)
	}
	// The default chain is what the proxy ships with.
	if !reflect.DeepEqual(PriorityAfter(DefaultPriority, "ocgo"), DefaultPriority) {
		t.Errorf("starting at the head must preserve the chain, got %v", got)
	}
}

func TestPriorityAfterKeepsRequestedFirstEvenIfUnknown(t *testing.T) {
	order := []string{"ocgo", "minimax", "haiku", "luna"}
	got := PriorityAfter(order, "custom")
	want := []string{"custom", "ocgo", "minimax", "haiku", "luna"}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("PriorityAfter = %v, want %v", got, want)
	}
}

func TestPriorityAfterCleansDuplicatesAndBlanks(t *testing.T) {
	order := []string{" ocgo", "", "minimax", "ocgo", "haiku", " "}
	got := PriorityAfter(order, "")
	want := []string{"ocgo", "minimax", "haiku"}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("PriorityAfter = %v, want %v", got, want)
	}
}

func TestPriorityAfterEmptyRequestedKeepsOrder(t *testing.T) {
	got := PriorityAfter([]string{"a", "b"}, "")
	if !reflect.DeepEqual(got, []string{"a", "b"}) {
		t.Errorf("empty requested should keep order, got %v", got)
	}
}

func TestPriorityAfterZeroValue(t *testing.T) {
	if got := PriorityAfter(nil, ""); len(got) != 0 {
		t.Errorf("nil order should yield nil, got %v", got)
	}
	if got := PriorityAfter(nil, "ocgo"); !reflect.DeepEqual(got, []string{"ocgo"}) {
		t.Errorf("nil order with requested = %v, want [ocgo]", got)
	}
}

func TestFreeModelIDs(t *testing.T) {
	got := FreeModelIDs([]string{
		"beam-free", "gpt-6-astra", "iceman-contributor-free",
		"beam-free", "hy4-flash-free", "", "-free", "free",
	})
	want := []string{"beam-free", "iceman-contributor-free", "hy4-flash-free"}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("FreeModelIDs = %v, want %v", got, want)
	}
}

func TestFreeModelIDsNoData(t *testing.T) {
	if got := FreeModelIDs(nil); got != nil {
		t.Errorf("no models should yield no free models, got %v", got)
	}
	if got := FreeModelIDs([]string{"gpt-6-astra", "claude-haiku-5-5"}); len(got) != 0 {
		t.Errorf("paid models should not match, got %v", got)
	}
}

func TestSplitList(t *testing.T) {
	got := SplitList(" beam-free, ,iceman-contributor-free ,beam-free")
	want := []string{"beam-free", "iceman-contributor-free"}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("SplitList = %v, want %v", got, want)
	}
	if got := SplitList(""); len(got) != 0 {
		t.Errorf("empty list = %v, want empty", got)
	}
}
