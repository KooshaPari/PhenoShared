//! Tier 0 anisotropic layout solver.
//!
//! Required floors and workspace sums are encoded as Cassowary constraints via
//! the maintained `kasuari` fork of Cassowary-rs. Axis weights scale the
//! fallible preferred-size constraints, so a heavier axis resists compression
//! more strongly. A bounded outer loop locks panes that reach their floors and
//! re-solves the elastic remainder (clamped water-filling), always finishing
//! within eight passes.

use kasuari::{Solver, Strength, Variable, WeightedRelation::EQ, WeightedRelation::GE};

use crate::rules::RuleSet;
use crate::types::{Rect, SteerOverride, WindowId, WindowNode};

/// Maximum number of clamp-and-resolve passes.
pub const MAX_CLAMP_ITERATIONS: usize = 8;
const EPSILON: f64 = 0.5;
const MIN_WEIGHT: f64 = 0.05;

/// Errors produced while solving a layout.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SolveError {
    /// The workspace cannot satisfy the required floors.
    Infeasible(String),
    /// The linear program reached an invalid internal state.
    Internal(String),
}

/// Result of a Tier 0 solve.
#[derive(Debug, Clone, PartialEq)]
pub struct SolveResult {
    /// Exact rectangles in workspace coordinates, in managed input order.
    pub geometries: Vec<(WindowId, Rect)>,
    /// Panes that reached a required floor and were locked.
    pub clamped: Vec<WindowId>,
    /// Highest-surplus pane eligible for the next split.
    pub split_pane: Option<WindowId>,
    /// Number of clamp-and-resolve passes executed.
    pub iterations: usize,
}

type WaterFillResult = (Vec<f64>, Vec<f64>, Vec<WindowId>, usize);

/// Solve a workspace of tiled, non-floating windows.
///
/// `focused` is taken from the first steer override and is never selected as
/// the split pane.
pub fn solve(
    workspace_rect: Rect,
    windows: &[WindowNode],
    rules: &RuleSet,
    steer: &[SteerOverride],
) -> Result<SolveResult, SolveError> {
    let managed: Vec<&WindowNode> = windows.iter().filter(|w| !w.floating).collect();
    if managed.is_empty() {
        return Ok(SolveResult {
            geometries: Vec::new(),
            clamped: Vec::new(),
            split_pane: None,
            iterations: 0,
        });
    }

    let focused = steer.first().map(|override_| override_.window.as_str());
    let (widths, heights, clamped, iterations) = water_fill(&workspace_rect, &managed, rules)?;
    let geometries = place_windows(&workspace_rect, &managed, &widths, &heights);
    let split_pane = choose_split_pane(&managed, &widths, &heights, rules, focused);

    Ok(SolveResult {
        geometries,
        clamped,
        split_pane,
        iterations,
    })
}

#[derive(Clone, Copy)]
struct AxisSpec {
    min: f64,
    weight: f64,
}

fn water_fill(
    workspace: &Rect,
    managed: &[&WindowNode],
    rules: &RuleSet,
) -> Result<WaterFillResult, SolveError> {
    let count = managed.len();
    let specs: Vec<(AxisSpec, AxisSpec)> = managed
        .iter()
        .map(|window| {
            let profile = rules.resolve(&window.app, &window.title);
            (
                AxisSpec {
                    min: profile.horizontal.min_size as f64,
                    weight: profile.horizontal.weight.max(MIN_WEIGHT),
                },
                AxisSpec {
                    min: profile.vertical.min_size as f64,
                    weight: profile.vertical.weight.max(MIN_WEIGHT),
                },
            )
        })
        .collect();

    verify_capacity(workspace, &specs)?;

    let total_min_w: f64 = specs.iter().map(|(h, _)| h.min).sum();
    let total_min_h: f64 = specs.iter().map(|(_, v)| v.min).sum();
    let mut locked = vec![false; count];
    let mut clamped = Vec::new();
    let mut widths = vec![0.0; count];
    let mut heights = vec![0.0; count];
    let mut iterations = 0;

    for iteration in 1..=MAX_CLAMP_ITERATIONS {
        iterations = iteration;
        let (next_widths, next_heights_y) = solve_axes(
            workspace.width as f64,
            total_min_w,
            workspace.height as f64,
            total_min_h,
            &specs,
            &locked,
        )?;
        widths = next_widths;
        heights = next_heights_y;

        let mut newly_clamped = 0;
        for (index, spec) in specs.iter().enumerate() {
            if locked[index] {
                continue;
            }
            let at_floor = (spec.0.min > 0.0 && widths[index] <= spec.0.min + EPSILON)
                || (spec.1.min > 0.0 && heights[index] <= spec.1.min + EPSILON);
            if at_floor {
                locked[index] = true;
                clamped.push(managed[index].id.clone());
                newly_clamped += 1;
            }
        }
        if newly_clamped == 0 {
            break;
        }
    }

    Ok((widths, heights, clamped, iterations))
}

fn verify_capacity(workspace: &Rect, specs: &[(AxisSpec, AxisSpec)]) -> Result<(), SolveError> {
    let min_w: f64 = specs.iter().map(|(h, _)| h.min).sum();
    let min_h: f64 = specs.iter().map(|(_, v)| v.min).sum();
    if workspace.width as f64 + EPSILON < min_w || workspace.height as f64 + EPSILON < min_h {
        return Err(SolveError::Infeasible(format!(
            "workspace {}x{} cannot hold floors {min_w:.0}x{min_h:.0}",
            workspace.width, workspace.height
        )));
    }
    Ok(())
}

/// Solve both axes in one Cassowary system. All floors and workspace sums are
/// REQUIRED. Preferred sizes are fallible constraints with strength
/// proportional to axis weight. Locked panes are REQUIRED at their floor, so
/// their footprint is removed from the elastic remainder by the LP itself.
fn solve_axes(
    total_w: f64,
    total_min_w: f64,
    total_h: f64,
    total_min_h: f64,
    specs: &[(AxisSpec, AxisSpec)],
    locked: &[bool],
) -> Result<(Vec<f64>, Vec<f64>), SolveError> {
    let count = specs.len();
    let width_vars: Vec<Variable> = (0..count).map(|_| Variable::new()).collect();
    let height_vars: Vec<Variable> = (0..count).map(|_| Variable::new()).collect();
    let elastic_share_w = (total_w - total_min_w) / count as f64;
    let elastic_share_h = (total_h - total_min_h) / count as f64;
    let mut solver = Solver::new();

    let mut required = Vec::with_capacity(count * 6 + 2);
    for index in 0..count {
        let (h_spec, v_spec) = specs[index];
        required.push(width_vars[index] |GE(Strength::REQUIRED)| h_spec.min);
        required.push(height_vars[index] |GE(Strength::REQUIRED)| v_spec.min);
        if locked[index] {
            required.push(width_vars[index] |EQ(Strength::REQUIRED)| h_spec.min);
            required.push(height_vars[index] |EQ(Strength::REQUIRED)| v_spec.min);
        }
    }
    let mut sum_w = kasuari::Expression::from_constant(0.0);
    let mut sum_h = kasuari::Expression::from_constant(0.0);
    for index in 0..count {
        sum_w += width_vars[index];
        sum_h += height_vars[index];
    }
    required.push(sum_w |EQ(Strength::REQUIRED)| total_w);
    required.push(sum_h |EQ(Strength::REQUIRED)| total_h);
    solver
        .add_constraints(required)
        .map_err(|error| SolveError::Infeasible(format!("{error:?}")))?;

    for (index, &(h_spec, v_spec)) in specs.iter().enumerate() {
        if locked[index] {
            continue;
        }
        let preferred_w = h_spec.min + elastic_share_w;
        let preferred_h = v_spec.min + elastic_share_h;
        let strength_x = Strength::new((h_spec.weight * 100.0).clamp(1.0, 1_000_000.0));
        let strength_y = Strength::new((v_spec.weight * 100.0).clamp(1.0, 1_000_000.0));
        solver
            .add_constraint(width_vars[index] |EQ(strength_x)| preferred_w)
            .map_err(|error| SolveError::Internal(format!("{error:?}")))?;
        solver
            .add_constraint(height_vars[index] |EQ(strength_y)| preferred_h)
            .map_err(|error| SolveError::Internal(format!("{error:?}")))?;
    }

    let widths: Vec<f64> = width_vars
        .iter()
        .map(|&v| solver.get_value(v).round().max(1.0))
        .collect();
    let heights: Vec<f64> = height_vars
        .iter()
        .map(|&v| solver.get_value(v).round().max(1.0))
        .collect();
    Ok((widths, heights))
}

fn place_windows(
    workspace: &Rect,
    managed: &[&WindowNode],
    widths: &[f64],
    heights: &[f64],
) -> Vec<(WindowId, Rect)> {
    let columns = column_count(managed.len());
    let column_widths = split_sizes(columns, workspace.width);
    let row_heights = split_sizes(managed.len().div_ceil(columns), workspace.height);
    let mut offsets_x = Vec::with_capacity(columns);
    let mut x = 0;
    for width in &column_widths {
        offsets_x.push(x);
        x += width;
    }
    let mut offsets_y = Vec::with_capacity(row_heights.len());
    let mut y = 0;
    for height in &row_heights {
        offsets_y.push(y);
        y += height;
    }

    managed
        .iter()
        .enumerate()
        .map(|(index, window)| {
            let column = index % columns;
            let row = index / columns;
            (
                window.id.clone(),
                Rect {
                    x: workspace.x + offsets_x[column],
                    y: workspace.y + offsets_y[row],
                    width: widths[index] as i32,
                    height: heights[index] as i32,
                },
            )
        })
        .collect()
}

fn column_count(count: usize) -> usize {
    match count {
        0 => 0,
        1 => 1,
        2..=4 => 2,
        5..=6 => 3,
        _ => 3.max(count.div_ceil(3)),
    }
}

fn split_sizes(count: usize, total: i32) -> Vec<i32> {
    if count == 0 {
        return Vec::new();
    }
    let count_i32 = count as i32;
    let base = total / count_i32;
    let remainder = total % count_i32;
    (0..count)
        .map(|index| base + i32::from((index as i32) < remainder))
        .collect()
}

/// `Surplus_i = max((w - min_w)/k_x, (h - min_h)/k_y)`. Ties prefer the
/// earlier pane. The focused pane is filtered out before comparison.
fn choose_split_pane(
    managed: &[&WindowNode],
    widths: &[f64],
    heights: &[f64],
    rules: &RuleSet,
    focused: Option<&str>,
) -> Option<WindowId> {
    managed
        .iter()
        .enumerate()
        .filter(|(_, window)| focused != Some(window.id.as_str()))
        .map(|(index, window)| {
            let profile = rules.resolve(&window.app, &window.title);
            let kx = profile.horizontal.weight.max(MIN_WEIGHT);
            let ky = profile.vertical.weight.max(MIN_WEIGHT);
            let surplus_x = (widths[index] - profile.horizontal.min_size as f64).max(0.0) / kx;
            let surplus_y = (heights[index] - profile.vertical.min_size as f64).max(0.0) / ky;
            (index, window.id.clone(), surplus_x.max(surplus_y))
        })
        .max_by(|a, b| {
            a.2.total_cmp(&b.2)
                .then_with(|| b.0.cmp(&a.0))
        })
        .map(|(_, id, _)| id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::rules::AppRule;
    use crate::types::AxisProfile;

    fn workspace(width: i32, height: i32) -> Rect {
        Rect { x: 0, y: 0, width, height }
    }

    fn window(id: &str, app: &str, min_w: u32, min_h: u32, weight_x: f64, weight_y: f64) -> WindowNode {
        WindowNode {
            id: id.into(),
            title: id.into(),
            app: app.into(),
            rect: workspace(100, 100),
            workspace: "ws-1".into(),
            monitor: "monitor-1".into(),
            floating: false,
            horizontal: AxisProfile::new(min_w, weight_x),
            vertical: AxisProfile::new(min_h, weight_y),
        }
    }

    fn rules_for(pairs: &[(&str, u32, u32, f64, f64)]) -> RuleSet {
        RuleSet {
            rules: pairs
                .iter()
                .map(|(app, min_w, min_h, weight_x, weight_y)| AppRule {
                    app: (*app).into(),
                    title_regex: None,
                    min_w: *min_w,
                    min_h: *min_h,
                    weight_x: *weight_x,
                    weight_y: *weight_y,
                    allow_outer_tab: false,
                    default_float: false,
                })
                .collect(),
            ..RuleSet::defaults()
        }
    }

    fn rect_for(result: &SolveResult, id: &str) -> Rect {
        result
            .geometries
            .iter()
            .find(|(window_id, _)| window_id == id)
            .map(|(_, rect)| rect.clone())
            .unwrap_or_else(|| panic!("missing geometry for {id}"))
    }

    #[test]
    fn floors_are_never_violated_under_pressure() {
        let windows = vec![
            window("a", "term", 300, 200, 1.0, 4.0),
            window("b", "ide", 300, 200, 4.0, 1.0),
        ];
        let rules = rules_for(&[("term", 300, 200, 1.0, 4.0), ("ide", 300, 200, 4.0, 1.0)]);
        let result = solve(workspace(600, 400), &windows, &rules, &[]).expect("solve");
        for (_, rect) in &result.geometries {
            assert!(rect.width >= 300, "width floor violated: {rect:?}");
            assert!(rect.height >= 200, "height floor violated: {rect:?}");
        }
        assert!(!result.clamped.is_empty());
    }

    #[test]
    fn rigid_height_terminal_survives_and_neighbour_absorbs_compression() {
        let windows = vec![
            window("terminal", "term", 320, 360, 0.5, 8.0),
            window("neighbour", "ide", 320, 200, 2.0, 0.5),
        ];
        let rules = rules_for(&[("term", 320, 360, 0.5, 8.0), ("ide", 320, 200, 2.0, 0.5)]);
        let result = solve(workspace(1280, 720), &windows, &rules, &[]).expect("solve");
        let terminal = rect_for(&result, "terminal");
        let neighbour = rect_for(&result, "neighbour");
        assert!(terminal.height >= 360, "terminal height was compressed");
        assert!(neighbour.height < terminal.height, "neighbour did not absorb height compression");
    }

    #[test]
    fn highest_surplus_pane_is_chosen_not_focused_pane() {
        let windows = vec![
            window("focused", "small", 600, 400, 1.0, 1.0),
            window("roomy", "roomy", 320, 200, 1.0, 1.0),
            window("tight", "tight", 900, 600, 1.0, 1.0),
        ];
        let rules = rules_for(&[
            ("small", 600, 400, 1.0, 1.0),
            ("roomy", 320, 200, 1.0, 1.0),
            ("tight", 900, 600, 1.0, 1.0),
        ]);
        let steer = vec![SteerOverride {
            window: "focused".into(),
            width_share: None,
            height_share: None,
            ttl_ms: 1_000,
        }];
        let result = solve(workspace(2400, 1800), &windows, &rules, &steer).expect("solve");
        assert_eq!(result.split_pane.as_deref(), Some("roomy"));
    }

    #[test]
    fn nine_window_stress_has_no_monotonic_shrink_toward_one_corner() {
        let rules = rules_for(&[("term", 240, 160, 1.0, 2.0), ("ide", 240, 160, 2.0, 1.0)]);
        let windows: Vec<WindowNode> = (0..9)
            .map(|index| {
                window(
                    &format!("w{index}"),
                    if index % 2 == 0 { "term" } else { "ide" },
                    240,
                    160,
                    if index % 2 == 0 { 1.0 } else { 2.0 },
                    if index % 2 == 0 { 2.0 } else { 1.0 },
                )
            })
            .collect();
        let result = solve(workspace(2560, 1600), &windows, &rules, &[]).expect("solve");
        let last_row: Vec<&Rect> = result.geometries.iter().skip(6).map(|(_, rect)| rect).collect();
        assert!(last_row.iter().any(|rect| rect.width >= 240));
        assert!(last_row.iter().any(|rect| rect.height >= 160));
        assert!(result.geometries[0].1.width >= 240);
        assert!(result.geometries[8].1.width >= 240);
    }

    #[test]
    fn clamped_loop_terminates_within_iteration_bound() {
        let windows = vec![
            window("a", "term", 300, 240, 1.0, 4.0),
            window("b", "ide", 300, 240, 4.0, 1.0),
        ];
        let rules = rules_for(&[("term", 300, 240, 1.0, 4.0), ("ide", 300, 240, 4.0, 1.0)]);
        let result = solve(workspace(900, 660), &windows, &rules, &[]).expect("solve");
        assert!(result.iterations > 0);
        assert!(result.iterations <= MAX_CLAMP_ITERATIONS);
    }

    #[test]
    fn latency_smoke_solves_1000_nine_window_layouts_with_p99_under_5ms() {
        let rules = rules_for(&[("term", 240, 160, 1.0, 2.0), ("ide", 240, 160, 2.0, 1.0)]);
        let windows: Vec<WindowNode> = (0..9)
            .map(|index| {
                window(
                    &format!("w{index}"),
                    if index % 2 == 0 { "term" } else { "ide" },
                    240,
                    160,
                    if index % 2 == 0 { 1.0 } else { 2.0 },
                    if index % 2 == 0 { 2.0 } else { 1.0 },
                )
            })
            .collect();
        let rect = workspace(2560, 1600);
        let mut samples = Vec::with_capacity(1_000);
        for _ in 0..1_000 {
            let started = std::time::Instant::now();
            solve(rect.clone(), &windows, &rules, &[]).expect("solve");
            samples.push(started.elapsed().as_secs_f64() * 1_000.0);
        }
        samples.sort_by(f64::total_cmp);
        let p99 = samples[989];
        eprintln!("p99 solve latency over 1000 nine-window solves: {p99:.3} ms");
        assert!(p99 < 5.0, "p99 {p99:.3} ms exceeded 5 ms budget");
    }
}
