//! Weighted window affinity graph for balanced workspace mitosis.
//!
//! Edge weights combine three signals with fixed, documented relative weights:
//!
//! * Focus co-transition frequency (`FOCUS_WEIGHT = 1.0`): how often one window
//!   becomes focused immediately after another. A hot A<->B transition makes
//!   the pair likely to belong together in one workspace.
//! * Parent process / spawn lineage (`PARENT_WEIGHT = 0.75`): two windows that
//!   share a `parent_pid` are likely one application family (e.g. a browser and
//!   its popups) and should stay together. This is robust when focus telemetry
//!   is sparse, so it is weighted below a directly observed strong focus pair
//!   but above raw semantic similarity.
//! * Semantic similarity (`SEMANTIC_WEIGHT = 0.5`): precomputed cosine
//!   similarity in `[-1, 1]` supplied by the caller. Phase 3 deliberately does
//!   **not** compute embeddings: no ONNX dependency is added until Phase 5.
//!
//! The graph is undirected. `weight(u, v)` returns the accumulated weight,
//! or `0.0` for unknown/distinct windows. Focus transitions are symmetric:
//! A->B and B->A both contribute to the same edge.

use std::collections::HashMap;

use crate::types::{WindowId, WindowNode, WorkspaceId};

/// Relative contribution of each affinity signal.
pub const FOCUS_WEIGHT: f64 = 1.0;
pub const PARENT_WEIGHT: f64 = 0.75;
pub const SEMANTIC_WEIGHT: f64 = 0.5;

/// A focus transition: `from` was focused immediately before `to`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FocusEvent {
    pub from: WindowId,
    pub to: WindowId,
}

impl FocusEvent {
    pub fn new(from: impl Into<WindowId>, to: impl Into<WindowId>) -> Self {
        Self {
            from: from.into(),
            to: to.into(),
        }
    }
}

type Pair = (WindowId, WindowId);

fn ordered_pair(a: &str, b: &str) -> Pair {
    if a <= b {
        (a.to_owned(), b.to_owned())
    } else {
        (b.to_owned(), a.to_owned())
    }
}

/// Undirected weighted affinity graph over windows on one workspace.
#[derive(Debug, Clone)]
pub struct AffinityGraph {
    workspace: WorkspaceId,
    nodes: Vec<WindowId>,
    parent_pid: HashMap<WindowId, Option<u32>>,
    weights: HashMap<Pair, f64>,
}

impl AffinityGraph {
    /// Build the graph for `workspace` from its windows, a synthetic or real
    /// focus event stream, and an optional precomputed cosine-similarity map.
    ///
    /// Only windows whose `workspace` equals `workspace` are included. Pairs in
    /// `similarity` that do not name two included windows are ignored. Similar
    /// values below zero contribute nothing (negative affinity means "keep
    /// apart", which is handled as a lack of attraction in this phase).
    pub fn build(
        windows: &[WindowNode],
        focus_events: &[FocusEvent],
        workspace: &WorkspaceId,
        similarity: &HashMap<Pair, f64>,
    ) -> Self {
        let members: Vec<&WindowNode> = windows
            .iter()
            .filter(|window| &window.workspace == workspace)
            .collect();
        let nodes: Vec<WindowId> = members.iter().map(|w| w.id.clone()).collect();
        let parent_pid: HashMap<WindowId, Option<u32>> = members
            .iter()
            .map(|w| (w.id.clone(), parse_parent_pid(&w.title)))
            .collect();
        let mut weights: HashMap<Pair, f64> = HashMap::new();

        // Focus co-transition frequency. Each occurrence adds FOCUS_WEIGHT to
        // the undirected edge; repeated transitions accumulate.
        for event in focus_events {
            if event.from == event.to {
                continue;
            }
            if !parent_pid.contains_key(&event.from) || !parent_pid.contains_key(&event.to) {
                continue;
            }
            let pair = ordered_pair(&event.from, &event.to);
            *weights.entry(pair).or_insert(0.0) += FOCUS_WEIGHT;
        }

        // Parent process / spawn lineage. `WindowNode` carries no explicit pid,
        // so the actuator encodes a spawn lineage tag in the title as
        // `parent_pid:<u32>`; applications without that tag are unrelated.
        for (i, a) in nodes.iter().enumerate() {
            for b in nodes.iter().skip(i + 1) {
                let (Some(Some(a_pid)), Some(Some(b_pid))) =
                    (parent_pid.get(a), parent_pid.get(b))
                else {
                    continue;
                };
                if a_pid == b_pid {
                    let pair = ordered_pair(a, b);
                    *weights.entry(pair).or_insert(0.0) += PARENT_WEIGHT;
                }
            }
        }

        // Precomputed cosine similarity. The caller owns extraction; Phase 5
        // will replace the supplied map with ONNX embeddings.
        for (pair, cosine) in similarity {
            if cosine <= &0.0 {
                continue;
            }
            if !parent_pid.contains_key(&pair.0) || !parent_pid.contains_key(&pair.1) {
                continue;
            }
            if pair.0 == pair.1 {
                continue;
            }
            let canonical = ordered_pair(&pair.0, &pair.1);
            *weights.entry(canonical).or_insert(0.0) += SEMANTIC_WEIGHT * cosine;
        }

        Self {
            workspace: workspace.clone(),
            nodes,
            parent_pid,
            weights,
        }
    }

    /// Workspace this graph was built for.
    pub fn workspace(&self) -> &WorkspaceId {
        &self.workspace
    }

    /// Windows in the graph, in input order, filtered to the workspace.
    pub fn nodes(&self) -> &[WindowId] {
        &self.nodes
    }

    /// Accumulated affinity weight between two windows (symmetric).
    pub fn weight(&self, u: &str, v: &str) -> f64 {
        if u == v {
            return 0.0;
        }
        self.weights
            .get(&ordered_pair(u, v))
            .copied()
            .unwrap_or(0.0)
    }

    /// Parent pid tag, if present, for a node in the graph.
    pub fn parent_pid(&self, id: &str) -> Option<u32> {
        self.parent_pid.get(id).copied().flatten()
    }
}

/// Extract the spawn-lineage tag from a window title.
///
/// The actuator-side convention is a `parent_pid:<u32>` token; brackets are
/// tolerated (`[parent_pid:1234]`) because several WMs decorate titles.
fn parse_parent_pid(title: &str) -> Option<u32> {
    let start = title.find("parent_pid:")? + "parent_pid:".len();
    let digits: String = title[start..]
        .chars()
        .take_while(|ch| ch.is_ascii_digit())
        .collect();
    if digits.is_empty() {
        None
    } else {
        digits.parse().ok()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::types::{AxisProfile, Rect};

    fn window(id: &str, workspace: &str, title: &str) -> WindowNode {
        WindowNode {
            id: id.into(),
            title: title.into(),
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
            horizontal: AxisProfile::new(10, 1.0),
            vertical: AxisProfile::new(10, 1.0),
        }
    }

    #[test]
    fn focus_transitions_accumulate_symmetrically() {
        let windows = vec![
            window("a", "ws", "a"),
            window("b", "ws", "b"),
            window("c", "ws", "c"),
        ];
        let events = vec![
            FocusEvent::new("a", "b"),
            FocusEvent::new("b", "a"),
            FocusEvent::new("b", "c"),
            FocusEvent::new("c", "b"),
            FocusEvent::new("outside", "a"),
        ];
        let graph = AffinityGraph::build(&windows, &events, &"ws".into(), &HashMap::new());
        assert_eq!(graph.weight("a", "b"), 2.0 * FOCUS_WEIGHT);
        assert_eq!(graph.weight("b", "a"), graph.weight("a", "b"));
        assert_eq!(graph.weight("b", "c"), 2.0 * FOCUS_WEIGHT);
        assert_eq!(graph.weight("a", "c"), 0.0);
        assert_eq!(graph.nodes().len(), 3);
        assert_eq!(graph.workspace(), "ws");
    }

    #[test]
    fn shared_parent_pid_raises_weight_above_unrelated_peers() {
        let windows = vec![
            window("a", "ws", "[parent_pid:100] a"),
            window("b", "ws", "[parent_pid:100] b"),
            window("c", "ws", "unrelated c"),
            window("d", "ws", "unrelated d"),
        ];
        let events = vec![FocusEvent::new("a", "b"), FocusEvent::new("c", "d")];
        let graph = AffinityGraph::build(&windows, &events, &"ws".into(), &HashMap::new());
        assert_eq!(graph.weight("a", "b"), FOCUS_WEIGHT + PARENT_WEIGHT);
        assert_eq!(graph.weight("c", "d"), FOCUS_WEIGHT);
        assert!(graph.weight("a", "b") > graph.weight("c", "d"));
        assert_eq!(graph.parent_pid("a"), Some(100));
        assert_eq!(graph.parent_pid("c"), None);
    }

    #[test]
    fn precomputed_similarity_is_weighted_without_embeddings() {
        let windows = vec![window("a", "ws", "a"), window("b", "ws", "b")];
        let mut similarity = HashMap::new();
        similarity.insert(("a".to_owned(), "b".to_owned()), 0.8);
        similarity.insert(("b".to_owned(), "a".to_owned()), 0.2);
        similarity.insert(("a".to_owned(), "missing".to_owned()), 1.0);
        let graph = AffinityGraph::build(&windows, &[], &"ws".into(), &similarity);
        assert!((graph.weight("a", "b") - SEMANTIC_WEIGHT).abs() < 1e-9);
        assert_eq!(graph.weight("a", "a"), 0.0);
    }
}
