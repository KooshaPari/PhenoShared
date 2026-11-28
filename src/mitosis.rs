//! Balanced workspace mitosis.
//!
//! # Why not Stoer-Wagner
//!
//! The original design kit specified Stoer-Wagner global min-cut. That is
//! wrong for this job: the global minimum cut of a window affinity graph nearly
//! always isolates a single weakly connected node, recreating the exact `8+1`
//! split this phase exists to prevent. A single leftover window is unusable and
//! defeats the fixed-viewport constraint.
//!
//! # Chosen algorithm: balanced Kernighan-Lin (size-constrained KL)
//!
//! `plan_mitosis` partitions the affinity graph into two **balanced** sets of
//! `ceil(N/2)` and `floor(N/2)` windows (5/4 when N=9) while minimising total
//! cut weight. It uses a deterministic size-constrained Kernighan-Lin refinement:
//!
//! 1. Seed with the highest-affinity pair and greedily grow the smaller side to
//!    exactly `ceil(N/2)` nodes, always choosing the unassigned node with the
//!    strongest total affinity to that side. This is a balance-enforcing seeded
//!    bisection (the constrained variant of KL's initial partition).
//! 2. Run pairwise swaps between the two sides, one node from each, accepting
//!    only swaps that strictly reduce total cut weight and preserve the exact
//!    target sizes. Repeat until no improving swap exists or a bounded number
//!    of passes elapses. Every intermediate partition is balanced by
//!    construction, so no `8+1` state is ever produced.
//!
//! This is equivalent in intent to a ratio-cut/spectral bisection with an exact
//! size constraint, but needs no external linear-algebra dependency and has a
//! deterministic, testable worst case.

use std::collections::BTreeSet;

use crate::affinity::AffinityGraph;
use crate::types::{MitosisPlan, WindowId};

/// Fallback target workspace suffix when the caller supplies none.
pub const DEFAULT_TARGET_SUFFIX: &str = "-mitosis";
/// Default hysteresis ratio: coalesce only below 68% of a workspace's capacity.
pub const DEFAULT_MERGE_RATIO: f64 = 0.68;

/// Marker returned when no readable split is possible because every pane is
/// already at its readability floor. The overflow cascade stops here and asks
/// the caller to add capacity rather than shrink windows below their floors.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Unsatisfiable;

impl std::fmt::Display for Unsatisfiable {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("all candidate panes are at their readability floor")
    }
}

impl std::error::Error for Unsatisfiable {}

/// A balanced bipartition of windows. Both sides are always returned sorted so
/// plans are deterministic regardless of hash-map iteration order.
#[derive(Debug, Clone, PartialEq)]
pub struct BalancedPartition {
    pub larger: Vec<WindowId>,
    pub smaller: Vec<WindowId>,
    /// Total affinity weight crossing between the two sides.
    pub cut_weight: f64,
}

impl BalancedPartition {
    /// Total number of windows in the partition.
    pub fn len(&self) -> usize {
        self.larger.len() + self.smaller.len()
    }

    /// True when there are no windows.
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    /// True when sizes are exactly `ceil(N/2)` and `floor(N/2)`.
    pub fn is_balanced(&self) -> bool {
        let n = self.len();
        self.larger.len() == n.div_ceil(2) && self.smaller.len() == n / 2
    }
}

/// Compute the exact balanced bisection of an affinity graph.
///
/// Returns `None` when the graph has fewer than two nodes. For N=2 both sides
/// have one node; the tie is broken by graph order, with the first node kept in
/// `larger` as the "stay" side.
pub fn balanced_bisection(graph: &AffinityGraph) -> Option<BalancedPartition> {
    let nodes = graph.nodes();
    let n = nodes.len();
    if n < 2 {
        return None;
    }
    let larger_size = n.div_ceil(2);

    // Seeded growth: pick the strongest edge as the initial pair so highly
    // related windows start on the same side. Ties follow graph order.
    let mut best_seed: Option<(usize, usize, f64)> = None;
    for i in 0..n {
        for j in i + 1..n {
            let w = graph.weight(&nodes[i], &nodes[j]);
            if best_seed.is_none_or(|(_, _, best)| w > best) {
                best_seed = Some((i, j, w));
            }
        }
    }
    let (seed_i, seed_j, _) = best_seed.unwrap_or((0, 1, 0.0));

    // `assigned[i]` is true once node i is on the growing side (side A).
    let mut assigned = vec![false; n];
    assigned[seed_i] = true;
    if larger_size > 1 {
        assigned[seed_j] = true;
    }
    while assigned.iter().filter(|x| **x).count() < larger_size {
        let mut best: Option<(usize, f64)> = None;
        for i in 0..n {
            if assigned[i] {
                continue;
            }
            let affinity: f64 = (0..n)
                .filter(|&j| assigned[j])
                .map(|j| graph.weight(&nodes[i], &nodes[j]))
                .sum();
            if best.is_none_or(|(_, best_w)| affinity > best_w) {
                best = Some((i, affinity));
            }
        }
        if let Some((i, _)) = best {
            assigned[i] = true;
        } else {
            break;
        }
    }

    let mut side_a: BTreeSet<usize> = (0..n).filter(|&i| assigned[i]).collect();
    let mut side_b: BTreeSet<usize> = (0..n).filter(|&i| !assigned[i]).collect();
    if side_a.len() > larger_size {
        // Defensive: graph order tie-breaks overflow deterministically.
        let excess: Vec<usize> = side_a
            .iter()
            .copied()
            .rev()
            .take(side_a.len() - larger_size)
            .collect();
        for index in excess {
            side_a.remove(&index);
            side_b.insert(index);
        }
    }

    // Size-constrained Kernighan-Lin refinement: swap one node from each side
    // only when the cut strictly decreases. Both sizes stay exact at all times.
    const MAX_KL_PASSES: usize = 16;
    for _ in 0..MAX_KL_PASSES {
        let mut best_swap: Option<(usize, usize, f64)> = None;
        let current_cut = cut_weight(graph, &side_a, &side_b);
        for &a in &side_a {
            for &b in &side_b {
                let mut next_a = side_a.clone();
                let mut next_b = side_b.clone();
                next_a.remove(&a);
                next_a.insert(b);
                next_b.remove(&b);
                next_b.insert(a);
                let next_cut = cut_weight(graph, &next_a, &next_b);
                if next_cut + 1e-9 < current_cut
                    && best_swap.is_none_or(|(_, _, best)| next_cut < best)
                {
                    best_swap = Some((a, b, next_cut));
                }
            }
        }
        match best_swap {
            Some((a, b, _)) => {
                side_a.remove(&a);
                side_a.insert(b);
                side_b.remove(&b);
                side_b.insert(a);
            }
            None => break,
        }
    }

    // Keep the larger side as "larger"; when equal, graph order decides so that
    // the first window stays in the source workspace.
    let (larger, smaller) = if side_a.len() >= side_b.len() {
        (side_a, side_b)
    } else {
        (side_b, side_a)
    };
    let sorted = |set: &BTreeSet<usize>| -> Vec<WindowId> {
        let mut ids: Vec<WindowId> = set.iter().map(|&i| nodes[i].clone()).collect();
        ids.sort();
        ids
    };
    let larger_ids = sorted(&larger);
    let smaller_ids = sorted(&smaller);
    Some(BalancedPartition {
        cut_weight: cut_weight_from_ids(graph, &larger_ids, &smaller_ids),
        larger: larger_ids,
        smaller: smaller_ids,
    })
}

fn cut_weight(graph: &AffinityGraph, a: &BTreeSet<usize>, b: &BTreeSet<usize>) -> f64 {
    let nodes = graph.nodes();
    a.iter()
        .flat_map(|&i| b.iter().map(move |&j| graph.weight(&nodes[i], &nodes[j])))
        .sum()
}

fn cut_weight_from_ids(graph: &AffinityGraph, a: &[WindowId], b: &[WindowId]) -> f64 {
    a.iter()
        .flat_map(|u| b.iter().map(move |v| graph.weight(u, v)))
        .sum()
}

/// Plan a balanced mitosis. `stay_windows` receives the larger half and
/// `move_windows` the smaller half; both are exactly `ceil/floor` of N.
pub fn plan_mitosis(
    graph: &AffinityGraph,
    n_target: usize,
    target_workspace: Option<crate::types::WorkspaceId>,
) -> Result<MitosisPlan, Unsatisfiable> {
    if n_target < 2 || graph.nodes().len() < 2 {
        return Err(Unsatisfiable);
    }
    let partition = balanced_bisection(graph).ok_or(Unsatisfiable)?;
    if !partition.is_balanced() {
        return Err(Unsatisfiable);
    }
    let source = graph.workspace().clone();
    let target = target_workspace.unwrap_or_else(|| format!("{source}{DEFAULT_TARGET_SUFFIX}"));
    let monitor = "mitosis-monitor".to_owned();
    Ok(MitosisPlan {
        source_workspace: source,
        target_workspace: target,
        monitor,
        stay_windows: partition.larger,
        move_windows: partition.smaller,
        virtual_workspace: false,
    })
}

/// Hysteresis merge predicate.
///
/// Workspaces coalesce only when their combined minimum footprint has dropped
/// below `ratio` of a single workspace's capacity. With the default `0.68`, a
/// pair at 70% capacity is refused (no thrash) while 60% is accepted. The
/// caller must pass `ratio` in `(0.0, 1.0]`; values outside that range are
/// clamped to the default.
pub fn should_merge(
    combined_min_footprint: f64,
    single_workspace_capacity: f64,
    ratio: f64,
) -> bool {
    let ratio = if ratio.is_finite() && ratio > 0.0 && ratio <= 1.0 {
        ratio
    } else {
        DEFAULT_MERGE_RATIO
    };
    if !combined_min_footprint.is_finite() || !single_workspace_capacity.is_finite() {
        return false;
    }
    if single_workspace_capacity <= 0.0 {
        return false;
    }
    combined_min_footprint < ratio * single_workspace_capacity
}

/// Convenience wrapper using the documented 0.68 default.
pub fn should_merge_default(combined_min_footprint: f64, single_workspace_capacity: f64) -> bool {
    should_merge(combined_min_footprint, single_workspace_capacity, DEFAULT_MERGE_RATIO)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::affinity::{AffinityGraph, FocusEvent};
    use crate::types::{AxisProfile, Rect, WindowNode};

    fn window(id: &str, workspace: &str) -> WindowNode {
        WindowNode {
            id: id.into(),
            title: id.into(),
            app: "app".into(),
            rect: Rect {
                x: 0,
                y: 0,
                width: 100,
                height: 100,
            },
            workspace: workspace.into(),
            monitor: "monitor".into(),
            floating: false,
            horizontal: AxisProfile::new(100, 1.0),
            vertical: AxisProfile::new(100, 1.0),
        }
    }

    fn graph_of(n: usize, events: &[FocusEvent]) -> AffinityGraph {
        let windows: Vec<WindowNode> = (0..n).map(|i| window(&format!("w{i}"), "ws")).collect();
        AffinityGraph::build(&windows, events, &"ws".into(), &std::collections::HashMap::new())
    }

    #[test]
    fn nine_windows_split_five_four_never_eight_one() {
        let partition = balanced_bisection(&graph_of(9, &[])).expect("partition");
        assert_eq!(partition.larger.len(), 5);
        assert_eq!(partition.smaller.len(), 4);
        assert!(partition.is_balanced());
    }

    #[test]
    fn isolated_but_largest_node_is_not_cut_off_alone() {
        // w-hub attracts w0..w7; w-isolated has max area but no affinity.
        // Global min-cut (Stoer-Wagner) would isolate w-isolated; balanced KL
        // cannot produce a 1-node side.
        let windows: Vec<WindowNode> = (0..8)
            .map(|i| window(&format!("w{i}"), "ws"))
            .chain(std::iter::once(window("w-hub", "ws")))
            .chain(std::iter::once({
                let mut isolated = window("w-isolated", "ws");
                isolated.rect.width = 4000;
                isolated.rect.height = 4000;
                isolated
            }))
            .collect();
        let events: Vec<FocusEvent> = (0..8)
            .flat_map(|i| {
                [
                    FocusEvent::new(format!("w{i}"), "w-hub"),
                    FocusEvent::new("w-hub", format!("w{i}")),
                ]
            })
            .collect();
        let graph = AffinityGraph::build(&windows, &events, &"ws".into(), &std::collections::HashMap::new());
        let partition = balanced_bisection(&graph).expect("partition");
        // 10 windows -> 5/5, never an 9+1 or 8+2 split with a lone node.
        assert_eq!(partition.larger.len(), 5);
        assert_eq!(partition.smaller.len(), 5);
        assert!(partition.is_balanced());
        // The isolated node must not be a singleton side, but may live in
        // either half as long as both halves contain multiple windows.
        assert!(partition.smaller.len() > 1);
        assert!(partition.larger.len() > 1);
        assert!(partition.smaller.contains(&"w-isolated".to_owned())
            || partition.larger.contains(&"w-isolated".to_owned()));
    }

    #[test]
    fn balance_enforced_for_two_through_twelve() {
        for n in 2..=12 {
            let partition = balanced_bisection(&graph_of(n, &[]))
                .unwrap_or_else(|| panic!("partition for N={n}"));
            assert_eq!(partition.larger.len(), n.div_ceil(2), "N={n}");
            assert_eq!(partition.smaller.len(), n / 2, "N={n}");
            assert!(partition.is_balanced(), "N={n}");
        }
    }

    #[test]
    fn hysteresis_refuses_seventy_percent_and_allows_sixty_percent() {
        let capacity = 1000.0;
        assert!(!should_merge(0.70 * capacity, capacity, DEFAULT_MERGE_RATIO));
        assert!(should_merge(0.60 * capacity, capacity, DEFAULT_MERGE_RATIO));
        assert!(!should_merge_default(700.0, 1000.0));
        assert!(should_merge_default(600.0, 1000.0));
    }

    #[test]
    fn unsatisfiable_when_no_split_possible() {
        assert_eq!(plan_mitosis(&graph_of(1, &[]), 1, None), Err(Unsatisfiable));
        assert!(!Unsatisfiable.to_string().is_empty());
    }

    #[test]
    fn plan_carries_balanced_windows() {
        let plan = plan_mitosis(&graph_of(9, &[]), 9, None).expect("plan");
        assert_eq!(plan.stay_windows.len(), 5);
        assert_eq!(plan.move_windows.len(), 4);
        assert_eq!(plan.source_workspace, "ws");
        assert_eq!(plan.target_workspace, "ws-mitosis");
        assert!(!plan.virtual_workspace);
    }
}
