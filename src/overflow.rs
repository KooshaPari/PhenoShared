//! Phase 3 overflow cascade.
//!
//! Given a workspace and its windows, decide which relief action to apply, in a
//! strict order. No UI or window movement happens here; actions are pure data
//! for the actuator to interpret in a later phase.
//!
//! 1. **Weighted split**: if a high-affinity pair is mutually far apart in the
//!    current tiled order, propose a weighted split so related windows share a
//!    region. This is the cheapest intervention.
//! 2. **Selective axis clamp**: if exactly one pane is rigid (at its
//!    readability floor) and at least one other pane is elastic, clamp the
//!    elastic panes on the axis that is under pressure. Never clamp the rigid
//!    pane. This precedes mitosis, so a workspace with one rigid pane and one
//!    elastic pane returns `ClampAxis`, not `Mitosis`.
//! 3. **Outer tab collapse**: if no axis clamp suffices and at least one window
//!    is marked `allow_outer_tab`, collapse its outer representation while
//!    preserving in-app tabs.
//! 4. **Mitosis**: only when none of the above applies, emit a balanced 5/4
//!    `MitosisPlan` via the constrained Kernighan-Lin bisection. Stoer-Wagner
//!    is explicitly rejected: its global min cut isolates one node (`8+1`).

use std::collections::HashMap;

use crate::affinity::{AffinityGraph, FocusEvent};
use crate::mitosis::{plan_mitosis, Unsatisfiable};
use crate::rules::{RuleSet, WindowProfile};
use crate::types::{MitosisPlan, WindowId, WindowNode};

/// A pair of windows to re-place together.
#[derive(Debug, Clone, PartialEq)]
pub struct WeightedSplit {
    pub a: WindowId,
    pub b: WindowId,
    pub affinity: f64,
}

/// Which axis is clamped, and which windows are eligible to absorb the change.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AxisClamp {
    pub axis: Axis,
    pub rigid: Vec<WindowId>,
    pub elastic: Vec<WindowId>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Axis {
    Horizontal,
    Vertical,
}

/// Windows whose outer tab representation may be collapsed.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct OuterTabCollapse {
    pub windows: Vec<WindowId>,
}

/// Chosen overflow action. Payloads are actuator-agnostic.
#[derive(Debug, Clone, PartialEq)]
pub enum OverflowAction {
    NoAction,
    WeightedSplit(WeightedSplit),
    ClampAxis(AxisClamp),
    CollapseOuterTabs(OuterTabCollapse),
    Mitosis(MitosisPlan),
    Unsatisfiable(Unsatisfiable),
}

/// Inputs to the overflow cascade.
#[derive(Debug, Clone)]
pub struct OverflowInput<'a> {
    pub windows: &'a [WindowNode],
    pub rules: &'a RuleSet,
    pub focus_events: &'a [FocusEvent],
    pub similarity: &'a HashMap<(WindowId, WindowId), f64>,
    /// Current tiled order; used only to detect far-apart related pairs.
    pub tiled_order: &'a [WindowId],
    pub target_workspace: Option<String>,
}

/// Run the overflow cascade, returning the first applicable action.
pub fn decide_overflow(input: &OverflowInput<'_>) -> OverflowAction {
    if input.windows.len() < 2 {
        return OverflowAction::NoAction;
    }

    let workspace = input.windows[0].workspace.clone();
    let graph = AffinityGraph::build(
        input.windows,
        input.focus_events,
        &workspace,
        input.similarity,
    );

    // Step 1: weighted split for a high-affinity pair that is far apart in the
    // tiled order. A pair is "far" when at least two other windows sit between
    // them; adjacent related windows need no intervention.
    if let Some(split) = weighted_split_candidate(input, &graph) {
        return OverflowAction::WeightedSplit(split);
    }

    // Step 2: selective axis clamp. Rigid panes are those whose resolved floor
    // is greater than zero; elastic panes have a zero floor and can absorb
    // compression. If there is at least one rigid pane and at least one elastic
    // pane, clamp the elastic side before considering mitosis.
    let profiles: Vec<(&WindowNode, WindowProfile)> = input
        .windows
        .iter()
        .map(|w| (w, input.rules.resolve(&w.app, &w.title)))
        .collect();
    let rigid: Vec<WindowId> = profiles
        .iter()
        .filter(|(_, p)| p.horizontal.min_size > 0 && p.vertical.min_size > 0)
        .map(|(w, _)| w.id.clone())
        .collect();
    let elastic: Vec<WindowId> = profiles
        .iter()
        .filter(|(_, p)| p.horizontal.min_size == 0 || p.vertical.min_size == 0)
        .map(|(w, _)| w.id.clone())
        .collect();
    if !rigid.is_empty() && !elastic.is_empty() {
        let any_vertical_only = profiles.iter().any(|(_, p)| p.vertical.min_size == 0);
        return OverflowAction::ClampAxis(AxisClamp {
            axis: if any_vertical_only {
                Axis::Vertical
            } else {
                Axis::Horizontal
            },
            rigid,
            elastic,
        });
    }

    // Step 3: outer tab collapse for windows the rule set marks as eligible.
    let collapsible: Vec<WindowId> = profiles
        .iter()
        .filter(|(_, p)| p.allow_outer_tab)
        .map(|(w, _)| w.id.clone())
        .collect();
    if !collapsible.is_empty() {
        return OverflowAction::CollapseOuterTabs(OuterTabCollapse {
            windows: collapsible,
        });
    }

    // Step 4: mitosis. All panes are rigid (no clamp possible) and no outer
    // tabs can be collapsed, so split the workspace into balanced halves.
    match plan_mitosis(&graph, input.windows.len(), input.target_workspace.clone()) {
        Ok(plan) => OverflowAction::Mitosis(plan),
        Err(err) => OverflowAction::Unsatisfiable(err),
    }
}

fn weighted_split_candidate(
    input: &OverflowInput<'_>,
    graph: &AffinityGraph,
) -> Option<WeightedSplit> {
    let order: HashMap<&str, usize> = input
        .tiled_order
        .iter()
        .enumerate()
        .map(|(i, id)| (id.as_str(), i))
        .collect();
    let nodes = graph.nodes();
    let mut best: Option<(usize, usize, f64)> = None;
    for i in 0..nodes.len() {
        for j in i + 1..nodes.len() {
            let affinity = graph.weight(&nodes[i], &nodes[j]);
            if affinity <= 0.0 {
                continue;
            }
            let distance = match (order.get(nodes[i].as_str()), order.get(nodes[j].as_str())) {
                (Some(&a), Some(&b)) => a.abs_diff(b),
                _ => continue,
            };
            if distance >= 3 && best.is_none_or(|(_, _, best_w)| affinity > best_w) {
                best = Some((i, j, affinity));
            }
        }
    }
    best.map(|(i, j, affinity)| WeightedSplit {
        a: nodes[i].clone(),
        b: nodes[j].clone(),
        affinity,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::affinity::FocusEvent;
    use crate::types::{AxisProfile, Rect};

    fn window(id: &str, app: &str, min_w: u32, min_h: u32) -> WindowNode {
        WindowNode {
            id: id.into(),
            title: id.into(),
            app: app.into(),
            rect: Rect {
                x: 0,
                y: 0,
                width: 100,
                height: 100,
            },
            workspace: "ws".into(),
            monitor: "monitor".into(),
            floating: false,
            horizontal: AxisProfile::new(min_w, 1.0),
            vertical: AxisProfile::new(min_h, 1.0),
        }
    }

    fn input<'a>(
        windows: &'a [WindowNode],
        rules: &'a RuleSet,
        events: &'a [FocusEvent],
        similarity: &'a HashMap<(WindowId, WindowId), f64>,
        order: &'a [WindowId],
    ) -> OverflowInput<'a> {
        OverflowInput {
            windows,
            rules,
            focus_events: events,
            similarity,
            tiled_order: order,
            target_workspace: None,
        }
    }

    #[test]
    fn rigid_and_elastic_panes_choose_clamp_not_mitosis() {
        // Default rules: terminal is rigid on both axes, IDE has floors too.
        // Use an explicit custom rule set where one pane is elastic.
        let rules: RuleSet = serde_json::from_str(
            r#"{
                "rules": [
                    {
                        "app": "rigid",
                        "min_w": 320,
                        "min_h": 200,
                        "weight_x": 1.0,
                        "weight_y": 1.0,
                        "allow_outer_tab": false,
                        "default_float": false
                    },
                    {
                        "app": "elastic",
                        "min_w": 0,
                        "min_h": 0,
                        "weight_x": 1.0,
                        "weight_y": 1.0,
                        "allow_outer_tab": false,
                        "default_float": false
                    }
                ]
            }"#,
        )
        .expect("rules");
        let windows = vec![
            window("rigid-1", "rigid", 320, 200),
            window("elastic-1", "elastic", 0, 0),
        ];
        let events = Vec::new();
        let similarity = HashMap::new();
        let order: Vec<WindowId> = windows.iter().map(|w| w.id.clone()).collect();
        let action = decide_overflow(&input(&windows, &rules, &events, &similarity, &order));
        match action {
            OverflowAction::ClampAxis(clamp) => {
                assert_eq!(clamp.rigid, vec!["rigid-1".to_owned()]);
                assert_eq!(clamp.elastic, vec!["elastic-1".to_owned()]);
            }
            other => panic!("expected clamp, got {other:?}"),
        }
    }

    #[test]
    fn high_affinity_pair_far_apart_gets_weighted_split_first() {
        let rules: RuleSet = serde_json::from_str(
            r#"{"rules":[{"app":"app","min_w":320,"min_h":200,"weight_x":1.0,"weight_y":1.0,"allow_outer_tab":false,"default_float":false}]}"#,
        )
        .expect("rules");
        let windows: Vec<WindowNode> = (0..5)
            .map(|i| window(&format!("w{i}"), "app", 320, 200))
            .collect();
        let events = vec![FocusEvent::new("w0", "w4")];
        let similarity = HashMap::new();
        let order: Vec<WindowId> = (0..5).map(|i| format!("w{i}")).collect();
        let action = decide_overflow(&input(&windows, &rules, &events, &similarity, &order));
        match action {
            OverflowAction::WeightedSplit(split) => {
                assert_eq!(split.a, "w0");
                assert_eq!(split.b, "w4");
                assert_eq!(split.affinity, 1.0);
            }
            other => panic!("expected weighted split, got {other:?}"),
        }
    }

    #[test]
    fn all_rigid_no_tabs_falls_through_to_balanced_mitosis() {
        let rules: RuleSet = serde_json::from_str(
            r#"{"rules":[{"app":"app","min_w":320,"min_h":200,"weight_x":1.0,"weight_y":1.0,"allow_outer_tab":false,"default_float":false}]}"#,
        )
        .expect("rules");
        let windows: Vec<WindowNode> = (0..9)
            .map(|i| window(&format!("w{i}"), "app", 320, 200))
            .collect();
        let events = Vec::new();
        let similarity = HashMap::new();
        let order: Vec<WindowId> = (0..9).map(|i| format!("w{i}")).collect();
        let action = decide_overflow(&input(&windows, &rules, &events, &similarity, &order));
        match action {
            OverflowAction::Mitosis(plan) => {
                assert_eq!(plan.stay_windows.len(), 5);
                assert_eq!(plan.move_windows.len(), 4);
            }
            other => panic!("expected mitosis, got {other:?}"),
        }
    }
}
