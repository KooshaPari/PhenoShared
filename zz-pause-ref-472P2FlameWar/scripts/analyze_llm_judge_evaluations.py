import argparse
import json
import math
from pathlib import Path
from typing import Dict, Iterable, List, Tuple
from datetime import datetime

import numpy as np
import pandas as pd
try:
	import matplotlib.pyplot as plt
	_HAS_MPL = True
except Exception:
	_HAS_MPL = False
	plt = None  # type: ignore
try:
	import seaborn as sns  # optional
	_HAS_SNS = True
except Exception:
	_HAS_SNS = False
	sns = None  # type: ignore


CONFIG_ORDER = ["neither", "demonstrations", "rubrics", "both"]
MODE_ORDER = ["judgment", "steering"]
METRIC_ORDER = ["quality", "fairness", "effectiveness", "neutrality"]
TARGET_ORDER = ["post", "thread"]


def find_eval_files(folder: Path) -> List[Path]:
	"""
	Locate all Qwen LLM Judge evaluation JSON files in the given folder.
	"""
	if not folder.exists():
		raise FileNotFoundError(f"Folder does not exist: {folder}")
	return sorted([p for p in folder.glob("qwen_judge_scores_*.json") if p.is_file()])


def parse_file_identity(path: Path) -> Tuple[str, str]:
	"""
	Extract target ('post' or 'full_threads') and config label from filename.
	Examples:
	  - qwen_judge_scores_post_both.json           -> ('post', 'both')
	  - qwen_judge_scores_post_rubrics.json        -> ('post', 'rubrics')
	  - qwen_judge_scores_full_threads_neither.json-> ('full_threads', 'neither')
	"""
	stem = path.stem  # e.g., qwen_judge_scores_post_both
	prefix = "qwen_judge_scores_"
	if not stem.startswith(prefix):
		raise ValueError(f"Unexpected filename (missing prefix): {path.name}")
	rest = stem[len(prefix) :]  # e.g., 'post_both' or 'full_threads_both'
	parts = rest.split("_")
	if len(parts) < 2:
		raise ValueError(f"Unexpected filename format: {path.name}")
	config_raw = parts[-1]
	target_raw = "_".join(parts[:-1])  # 'post' or 'full_threads'

	# Normalize config labels
	config = config_raw.lower()
	if config in {"rubric", "rubrics"}:
		config = "rubrics"
	elif config in {"both", "neither", "demonstrations"}:
		pass
	else:
		# Keep as-is but lowercase for visibility
		config = config

	# Normalize target labels to a compact canonical set
	if target_raw == "post":
		target = "post"
	elif target_raw == "full_threads":
		target = "thread"
	else:
		target = target_raw  # fallback (should not happen with current files)

	return target, config


def _extract_mediation_row(
	record: Dict,
	target: str,
	config: str,
	mode: str,
) -> Dict:
	"""
	Flatten a single record's mediation block ('judgment' or 'steering') into a row.
	"""
	block = record.get(mode, {})
	quality = (block.get("quality") or {}).get("score", np.nan)
	fairness = (block.get("fairness") or {}).get("score", np.nan)
	effectiveness = (block.get("effectiveness") or {}).get("score", np.nan)
	neutrality = (block.get("neutrality") or {}).get("score", np.nan)
	overall = block.get("overall_score", np.nan)
	meta = block.get("metadata") or {}

	return {
		"post_id": record.get("post_id"),
		"target": target,  # 'post' or 'thread'
		"config": config,  # 'both' | 'demonstrations' | 'neither' | 'rubrics'
		"mediation_mode": mode,  # 'judgment' | 'steering'
		"quality_score": quality,
		"fairness_score": fairness,
		"effectiveness_score": effectiveness,
		"neutrality_score": neutrality,
		"overall_score": overall,
		"overall_mediation_score": record.get("overall_mediation_score", np.nan),
		"model": meta.get("model"),
		"method": meta.get("method"),
		"use_demonstrations": meta.get("use_demonstrations"),
		"use_rubrics": meta.get("use_rubrics"),
		"thread_id": meta.get("thread_id"),
	}


def load_all_records(files: Iterable[Path]) -> pd.DataFrame:
	"""
	Load all JSON files and return a long-form DataFrame with one row per
	(post/thread x mediation_mode).
	"""
	rows: List[Dict] = []
	for fp in files:
		target, config = parse_file_identity(fp)
		with fp.open("r", encoding="utf-8") as f:
			data = json.load(f)
		# Each item in data is an object with 'judgment', 'steering', etc.
		for item in data:
			rows.append(_extract_mediation_row(item, target, config, "judgment"))
			rows.append(_extract_mediation_row(item, target, config, "steering"))
	df = pd.DataFrame(rows)
	return df


def round_to_step(values: pd.Series, step: float) -> pd.Series:
	"""
	Round values to the nearest step (e.g., 0.25).
	"""
	if step <= 0:
		return values
	return (values / step).round().astype(float) * step


def compute_descriptive_stats(df: pd.DataFrame) -> pd.DataFrame:
	"""
	Compute descriptive statistics for the overall_score and sub-scores,
	grouped by (target, config, mediation_mode).
	"""
	group_cols = ["target", "config", "mediation_mode"]
	score_cols = ["overall_score", "quality_score", "fairness_score", "effectiveness_score", "neutrality_score"]
	stats = (
		df.groupby(group_cols)[score_cols]
		.describe(percentiles=[0.25, 0.5, 0.75])
		.reset_index()
	)
	return stats


def extract_descriptive_counts(desc_stats: pd.DataFrame) -> pd.DataFrame:
	"""
	Extract only the 'count' entries from the describe() output, resulting in:
	[target, config, mediation_mode, overall_count, quality_count, fairness_count, effectiveness_count, neutrality_count]
	"""
	if desc_stats.empty:
		return pd.DataFrame(columns=["target", "config", "mediation_mode", "overall_count", "quality_count", "fairness_count", "effectiveness_count", "neutrality_count"])
	# Flatten columns to reliably pick "<metric> count"
	flat = desc_stats.copy()
	flat.columns = [" ".join(col).strip() if isinstance(col, tuple) else col for col in flat.columns.values]
	col_map = {
		"overall_score count": "overall_count",
		"quality_score count": "quality_count",
		"fairness_score count": "fairness_count",
		"effectiveness_score count": "effectiveness_count",
		"neutrality_score count": "neutrality_count",
	}
	present_cols = [c for c in col_map.keys() if c in flat.columns]
	out = flat[["target", "config", "mediation_mode"] + present_cols].copy()
	out = out.rename(columns=col_map)
	# Ensure consistent dtypes and ordering
	for c in col_map.values():
		if c in out.columns:
			out[c] = out[c].fillna(0).astype(int)
	# Sort by configured orders where possible
	if "config" in out.columns:
		out["config"] = pd.Categorical(out["config"], categories=CONFIG_ORDER, ordered=True)
	if "mediation_mode" in out.columns:
		out["mediation_mode"] = pd.Categorical(out["mediation_mode"], categories=MODE_ORDER, ordered=True)
	out = out.sort_values(["target", "config", "mediation_mode"]).reset_index(drop=True)
	return out


def melt_descriptive_counts(desc_counts: pd.DataFrame) -> pd.DataFrame:
	"""
	Long-form descriptive counts with one row per (target, config, mediation_mode, metric).
	Only includes the four sub-score metrics.
	"""
	if desc_counts.empty:
		return pd.DataFrame(columns=["target", "config", "mediation_mode", "metric", "count"])
	cols_map = {
		"quality_count": "quality",
		"fairness_count": "fairness",
		"effectiveness_count": "effectiveness",
		"neutrality_count": "neutrality",
	}
	use_cols = ["target", "config", "mediation_mode"] + list(cols_map.keys())
	sub = desc_counts[use_cols].copy()
	long_df = sub.melt(
		id_vars=["target", "config", "mediation_mode"],
		value_vars=list(cols_map.keys()),
		var_name="metric_raw",
		value_name="count",
	)
	long_df["metric"] = long_df["metric_raw"].map(cols_map)
	long_df = long_df.drop(columns=["metric_raw"])
	# Enforce orders
	long_df["config"] = pd.Categorical(long_df["config"], categories=CONFIG_ORDER, ordered=True)
	long_df["mediation_mode"] = pd.Categorical(long_df["mediation_mode"], categories=MODE_ORDER, ordered=True)
	long_df["metric"] = pd.Categorical(long_df["metric"], categories=METRIC_ORDER, ordered=True)
	return long_df.sort_values(["target", "mediation_mode", "metric", "config"]).reset_index(drop=True)


def compute_score_counts(df: pd.DataFrame, step: float) -> pd.DataFrame:
	"""
	Compute counts for rounded overall_score per (target, config, mediation_mode).
	"""
	tmp = df.copy()
	tmp["overall_score_rounded"] = round_to_step(tmp["overall_score"], step)
	counts = (
		tmp.groupby(["target", "config", "mediation_mode", "overall_score_rounded"])
		.size()
		.reset_index(name="count")
		.sort_values(["target", "config", "mediation_mode", "overall_score_rounded"])
	)
	return counts


def pivot_means(df: pd.DataFrame) -> pd.DataFrame:
	"""
	Return mean overall_score by (target, config) across mediation modes as columns.
	"""
	pivot = (
		df.pivot_table(
			index=["target", "config"],
			columns="mediation_mode",
			values="overall_score",
			aggfunc="mean",
		)
		.reset_index()
	)
	# Ensure predictable column order if both modes exist
	cols = ["target", "config"] + [c for c in ["judgment", "steering"] if c in pivot.columns]
	return pivot[cols]


def compute_deltas_vs_baseline(means: pd.DataFrame, baseline: str = "neither") -> pd.DataFrame:
	"""
	Compute differences (delta) in means for each config against the baseline config,
	grouped within each target. Expects 'target' and 'config' columns plus mediation
	mode columns (e.g., 'judgment', 'steering').
	"""
	if "config" not in means.columns or "target" not in means.columns:
		return means
	mode_cols = [c for c in means.columns if c not in {"target", "config"}]
	out_frames: List[pd.DataFrame] = []
	for target, g in means.groupby("target", as_index=False):
		if baseline not in set(g["config"]):
			# No baseline to compare against; keep original relative for this target
			continue
		base_row = g[g["config"] == baseline].iloc[0]
		delta = g.copy()
		for c in mode_cols:
			delta[c] = delta[c] - base_row[c]
		delta["config"] = delta["config"].astype(str) + " (Delta vs baseline)"
		out_frames.append(delta)
	if not out_frames:
		return pd.DataFrame(columns=means.columns)
	return pd.concat(out_frames, ignore_index=True)


def compute_overall_mediation_means(df: pd.DataFrame) -> pd.DataFrame:
	"""
	Compute mean overall_mediation_score per (target, config).
	Note: overall_mediation_score is duplicated across 'judgment' and 'steering' rows;
	we take the mean per post_id/target/config first to avoid double counting.
	"""
	dedup = (
		df[["post_id", "target", "config", "overall_mediation_score"]]
		.drop_duplicates()
		.dropna(subset=["overall_mediation_score"])
	)
	return (
		dedup.groupby(["target", "config"])["overall_mediation_score"]
		.mean()
		.reset_index()
		.sort_values(["target", "config"])
	)

def compute_metric_counts_across_dataset(df: pd.DataFrame) -> pd.DataFrame:
	"""
	Per-metric counts aggregated across configurations, by (target, mediation_mode, metric, score).
	Metrics include the four sub-scores (quality, fairness, effectiveness, neutrality).
	"""
	if df.empty:
		return pd.DataFrame(columns=["target", "mediation_mode", "metric", "score", "count"])
	metric_cols = ["quality_score", "fairness_score", "effectiveness_score", "neutrality_score"]
	use_cols = ["target", "mediation_mode"] + metric_cols
	sub = df[use_cols].copy()
	melted = sub.melt(
		id_vars=["target", "mediation_mode"],
		value_vars=metric_cols,
		var_name="metric",
		value_name="score",
	)
	# Friendly metric labels
	melted["metric"] = melted["metric"].map(
		{
			"quality_score": "quality",
			"fairness_score": "fairness",
			"effectiveness_score": "effectiveness",
			"neutrality_score": "neutrality",
		}
	)
	out = (
		melted.groupby(["target", "mediation_mode", "metric", "score"])
		.size()
		.reset_index(name="count")
		.sort_values(["target", "mediation_mode", "metric", "score"])
	)
	return out

def compute_overall_counts_across_dataset(df: pd.DataFrame, step: float) -> pd.DataFrame:
	"""
	Aggregated counts for rounded overall_score by (target, mediation_mode),
	across all configurations.
	"""
	if df.empty:
		return pd.DataFrame(columns=["target", "mediation_mode", "overall_score_rounded", "count"])
	tmp = df.copy()
	tmp["overall_score_rounded"] = round_to_step(tmp["overall_score"], step)
	out = (
		tmp.groupby(["target", "mediation_mode", "overall_score_rounded"])
		.size()
		.reset_index(name="count")
		.sort_values(["target", "mediation_mode", "overall_score_rounded"])
	)
	return out


def _ensure_plotting() -> None:
	if not _HAS_MPL:
		raise RuntimeError(
			"matplotlib is required to generate plots. Install with: pip install matplotlib seaborn"
		)


def _order_configs(configs: Iterable[str]) -> List[str]:
	order_map = {name: i for i, name in enumerate(CONFIG_ORDER)}
	return sorted(list(configs), key=lambda c: order_map.get(str(c), len(CONFIG_ORDER)))


def _get_muted_palette(n: int) -> List:
	"""
	Colorblind-friendly, slightly more vibrant palette.
	Uses seaborn 'colorblind' when available; otherwise uses a colorblind-safe fallback list.
	"""
	if _HAS_SNS:
		return sns.color_palette("colorblind", n)
	# Fallback colorblind-friendly palette (Okabe-Ito)
	base = ["#0072B2", "#E69F00", "#009E73", "#D55E00", "#CC79A7", "#56B4E9", "#F0E442", "#999999"]
	if n <= len(base):
		return base[:n]
	# Repeat if more colors are needed
	reps = (n + len(base) - 1) // len(base)
	return (base * reps)[:n]


def _get_mode_palette() -> Dict[str, any]:
	colors = _get_muted_palette(len(MODE_ORDER))
	return dict(zip(MODE_ORDER, colors))

def _get_config_palette() -> Dict[str, any]:
	colors = _get_muted_palette(len(CONFIG_ORDER))
	return dict(zip(CONFIG_ORDER, colors))

def _get_target_palette() -> Dict[str, any]:
	colors = _get_muted_palette(len(TARGET_ORDER))
	return dict(zip(TARGET_ORDER, colors))


def _save_counts_barplots(counts: pd.DataFrame, out_dir: Path, dpi: int) -> List[Path]:
	"""
	Save bar charts of rounded overall score counts per config, split by mediation_mode.
	One figure per mediation_mode (and per target if both present).
	"""
	paths: List[Path] = []
	if counts.empty:
		return paths
	for target in sorted(counts["target"].unique()):
		ct = counts[counts["target"] == target]
		for mode in sorted(ct["mediation_mode"].unique()):
			sub = ct[ct["mediation_mode"] == mode]
			if sub.empty:
				continue
			pivot = sub.pivot_table(
				index="overall_score_rounded",
				columns="config",
				values="count",
				aggfunc="sum",
			).fillna(0).sort_index()
			# Enforce consistent config order
			ordered_cols = [c for c in CONFIG_ORDER if c in pivot.columns] + [c for c in pivot.columns if c not in CONFIG_ORDER]
			pivot = pivot[ordered_cols]
			fig, ax = plt.subplots(figsize=(10, 6))
			x = np.arange(len(pivot.index))
			configs = list(pivot.columns)
			n_groups = len(configs)
			bar_width = 0.8 / max(n_groups, 1)
			# Consistent, muted colors per config
			cfg_palette = _get_config_palette()
			for i, cfg in enumerate(configs):
				color = cfg_palette.get(str(cfg))
				ax.bar(x + i * bar_width, pivot[cfg].values, width=bar_width, label=str(cfg), color=color)
			ax.set_title(f"Score Counts (rounded) - target={target}, mediation={mode}")
			ax.set_xlabel("overall_score (rounded)")
			ax.set_ylabel("count")
			ax.set_xticks(x + bar_width * (n_groups - 1) / 2)
			ax.set_xticklabels([str(v) for v in pivot.index], rotation=0)
			ax.legend()
			ax.grid(axis="y", linestyle="--", alpha=0.4)
			plt.tight_layout()
			out_path = out_dir / f"counts_{target}_{mode}.png"
			fig.savefig(out_path, dpi=dpi)
			plt.close(fig)
			paths.append(out_path)
	return paths


def _save_df_as_table_image(df: pd.DataFrame, out_path: Path, title: str = "", fontsize: int = 9, cell_scale_y: float = 1.2) -> Path:
	"""
	Render a DataFrame as a matplotlib table and save as an image.
	"""
	# Size the figure based on table shape
	n_rows, n_cols = df.shape
	fig_w = max(8, min(22, 2 + 1.1 * n_cols))
	fig_h = max(3, min(30, 1.2 + 0.5 * n_rows))
	fig, ax = plt.subplots(figsize=(fig_w, fig_h))
	ax.axis("off")
	if title:
		ax.set_title(title, fontsize=fontsize + 2, pad=12)
	the_table = ax.table(
		cellText=df.values,
		colLabels=list(df.columns),
		loc="center",
		cellLoc="center",
	)
	the_table.auto_set_font_size(False)
	the_table.set_fontsize(fontsize)
	the_table.scale(1.0, cell_scale_y)
	plt.tight_layout()
	fig.savefig(out_path, dpi=150)
	plt.close(fig)
	return out_path


def _save_descriptive_counts_tables(desc_counts: pd.DataFrame, out_dir: Path) -> List[Path]:
	"""
	Save descriptive counts as table images: one per target and a combined table.
	"""
	paths: List[Path] = []
	if desc_counts.empty:
		return paths
	# Combined
	combined_cols = ["target", "config", "mediation_mode", "overall_count", "quality_count", "fairness_count", "effectiveness_count", "neutrality_count"]
	combined = desc_counts[combined_cols].copy()
	paths.append(_save_df_as_table_image(combined, out_dir / "desc_counts_table_all.png", title="Descriptive Counts (All Targets)"))
	# Per target
	for target in combined["target"].astype(str).unique():
		sub = combined[combined["target"].astype(str) == target].copy()
		sub = sub.drop(columns=["target"])
		paths.append(_save_df_as_table_image(sub, out_dir / f"desc_counts_table_{target}.png", title=f"Descriptive Counts (target={target})"))
	return paths


def _save_desc_counts_barplots(desc_counts_long: pd.DataFrame, out_dir: Path, dpi: int) -> List[Path]:
	"""
	Bar charts of descriptive counts per metric and mediation, colored by config.
	One figure per target and mediation_mode.
	"""
	paths: List[Path] = []
	if desc_counts_long.empty:
		return paths
	cfg_palette = _get_config_palette()
	for target in sorted(desc_counts_long["target"].astype(str).unique()):
		tdf = desc_counts_long[desc_counts_long["target"].astype(str) == target]
		for mode in [m for m in MODE_ORDER if m in set(tdf["mediation_mode"])]:
			mdf = tdf[tdf["mediation_mode"] == mode]
			if mdf.empty:
				continue
			# Pivot to metrics as x, configs as columns
			pivot = mdf.pivot_table(
				index="metric", columns="config", values="count", aggfunc="sum"
			).reindex(METRIC_ORDER).fillna(0)
			# Enforce config column order
			ordered_cols = [c for c in CONFIG_ORDER if c in pivot.columns] + [c for c in pivot.columns if c not in CONFIG_ORDER]
			pivot = pivot[ordered_cols]
			fig, ax = plt.subplots(figsize=(10, 6))
			x = np.arange(len(pivot.index))
			configs = list(pivot.columns)
			n_groups = len(configs)
			bar_width = 0.8 / max(n_groups, 1)
			for i, cfg in enumerate(configs):
				ax.bar(
					x + i * bar_width,
					pivot[cfg].values,
					width=bar_width,
					label=str(cfg),
					color=cfg_palette.get(str(cfg)),
					edgecolor="#333333",
					linewidth=0.9,
				)
			ax.set_title(f"Descriptive Counts by Metric - target={target}, mediation={mode}")
			ax.set_xlabel("metric")
			ax.set_ylabel("count")
			ax.set_xticks(x + bar_width * (n_groups - 1) / 2)
			ax.set_xticklabels([str(m) for m in pivot.index], rotation=0)
			ax.legend()
			ax.grid(axis="y", linestyle="--", alpha=0.4)
			plt.tight_layout()
			out_path = out_dir / f"desc_counts_bars_{target}_{mode}.png"
			fig.savefig(out_path, dpi=dpi)
			plt.close(fig)
			paths.append(out_path)
	return paths


def _save_box_or_mean_plots(df: pd.DataFrame, out_dir: Path, dpi: int) -> List[Path]:
	"""
	Save either seaborn boxplots of overall_score by config (hue=mediation_mode),
	or fallback to grouped mean bar plots with std error bars if seaborn is unavailable.
	One figure per target.
	"""
	paths: List[Path] = []
	if df.empty:
		return paths
	for target in sorted(df["target"].unique()):
		sub = df[df["target"] == target]
		if sub.empty:
			continue
		if _HAS_SNS:
			fig, ax = plt.subplots(figsize=(10, 6))
			cfg_order = _order_configs(sub["config"].unique())
			mode_order = [m for m in MODE_ORDER if m in set(sub["mediation_mode"])]
			mode_palette = _get_mode_palette()
			# Apply seaborn theme with muted colors
			sns.set_theme(style="whitegrid")
			sns.boxplot(
				data=sub,
				x="config",
				y="overall_score",
				hue="mediation_mode",
				order=cfg_order,
				hue_order=mode_order,
				palette=[mode_palette[m] for m in mode_order],
				ax=ax,
			)
			ax.set_title(f"Overall Score by Config (Boxplot) - target={target}")
			ax.set_xlabel("config")
			ax.set_ylabel("overall_score")
			plt.tight_layout()
			out_path = out_dir / f"overall_boxplot_{target}.png"
			fig.savefig(out_path, dpi=dpi)
			plt.close(fig)
			paths.append(out_path)
		else:
			# Fallback: grouped mean bars with std error bars
			stats = (
				sub.groupby(["config", "mediation_mode"])["overall_score"]
				.agg(["mean", "std", "count"])
				.reset_index()
			)
			fig, ax = plt.subplots(figsize=(10, 6))
			configs = _order_configs(stats["config"].unique().tolist())
			modes = [m for m in MODE_ORDER if m in set(stats["mediation_mode"])]
			x = np.arange(len(configs))
			bar_width = 0.8 / max(len(modes), 1)
			mode_palette = _get_mode_palette()
			for i, mode in enumerate(modes):
				data = stats[stats["mediation_mode"] == mode].set_index("config")
				means = [data.loc[cfg, "mean"] if cfg in data.index else 0.0 for cfg in configs]
				stds = [data.loc[cfg, "std"] if cfg in data.index else 0.0 for cfg in configs]
				color = mode_palette.get(mode)
				ax.bar(x + i * bar_width, means, yerr=stds, width=bar_width, label=str(mode), capsize=3, color=color)
			ax.set_title(f"Overall Score Means by Config - target={target}")
			ax.set_xlabel("config")
			ax.set_ylabel("overall_score (mean ± std)")
			ax.set_xticks(x + bar_width * (len(modes) - 1) / 2)
			ax.set_xticklabels([str(c) for c in configs], rotation=0)
			ax.legend()
			ax.grid(axis="y", linestyle="--", alpha=0.4)
			plt.tight_layout()
			out_path = out_dir / f"overall_means_{target}.png"
			fig.savefig(out_path, dpi=dpi)
			plt.close(fig)
			paths.append(out_path)
	return paths


def _save_means_by_config_plot(means_by_config: pd.DataFrame, out_dir: Path, dpi: int) -> List[Path]:
	"""
	Grouped bar chart of mean overall_score per config with columns as mediation modes, split by target.
	"""
	paths: List[Path] = []
	if means_by_config.empty:
		return paths
	for target in sorted(means_by_config["target"].unique()):
		sub = means_by_config[means_by_config["target"] == target].copy()
		if sub.empty:
			continue
		# Enforce consistent config order
		sub["config"] = pd.Categorical(sub["config"], categories=CONFIG_ORDER, ordered=True)
		sub = sub.sort_values("config")
		mode_cols = [c for c in sub.columns if c not in {"target", "config"}]
		fig, ax = plt.subplots(figsize=(10, 6))
		configs = sub["config"].tolist()
		x = np.arange(len(configs))
		bar_width = 0.8 / max(len(mode_cols), 1)
		mode_palette = _get_mode_palette()
		for i, mode in enumerate([m for m in MODE_ORDER if m in mode_cols]):
			ax.bar(x + i * bar_width, sub[mode].values, width=bar_width, label=str(mode), color=mode_palette.get(mode))
		ax.set_title(f"Mean Overall Score by Config - target={target}")
		ax.set_xlabel("config")
		ax.set_ylabel("overall_score (mean)")
		ax.set_xticks(x + bar_width * (len(mode_cols) - 1) / 2)
		ax.set_xticklabels([str(c) for c in configs], rotation=0)
		ax.legend()
		ax.grid(axis="y", linestyle="--", alpha=0.4)
		plt.tight_layout()
		out_path = out_dir / f"means_by_config_{target}.png"
		fig.savefig(out_path, dpi=dpi)
		plt.close(fig)
		paths.append(out_path)
	return paths


def _save_deltas_plot(deltas: pd.DataFrame, out_dir: Path, dpi: int) -> List[Path]:
	"""
	Bar chart of delta vs baseline for each config by mediation mode, per target.
	"""
	paths: List[Path] = []
	if deltas.empty:
		return paths
	for target in sorted(deltas["target"].unique()):
		sub = deltas[deltas["target"] == target].copy()
		if sub.empty:
			continue
		# Optionally hide baseline row if present
		mask = ~sub["config"].str.startswith("neither (Delta vs baseline)")
		if mask.any():
			sub = sub[mask]
		# Sort configs by base name order
		def _base_cfg(name: str) -> str:
			return str(name).split(" (Delta")[0]
		sub = sub.sort_values(by="config", key=lambda s: s.map(lambda x: CONFIG_ORDER.index(_base_cfg(x)) if _base_cfg(x) in CONFIG_ORDER else len(CONFIG_ORDER)))
		mode_cols = [c for c in sub.columns if c not in {"target", "config"}]
		fig, ax = plt.subplots(figsize=(10, 6))
		configs = sub["config"].tolist()
		x = np.arange(len(configs))
		bar_width = 0.8 / max(len(mode_cols), 1)
		mode_palette = _get_mode_palette()
		for i, mode in enumerate([m for m in MODE_ORDER if m in mode_cols]):
			ax.bar(x + i * bar_width, sub[mode].values, width=bar_width, label=str(mode), color=mode_palette.get(mode))
		ax.axhline(0, color="black", linewidth=1)
		ax.set_title(f"Delta vs Baseline by Config - target={target}")
		ax.set_xlabel("config (Delta vs baseline)")
		ax.set_ylabel("overall_score (mean) delta")
		ax.set_xticks(x + bar_width * (len(mode_cols) - 1) / 2)
		ax.set_xticklabels([str(c) for c in configs], rotation=15, ha="right")
		ax.legend()
		ax.grid(axis="y", linestyle="--", alpha=0.4)
		plt.tight_layout()
		out_path = out_dir / f"deltas_vs_baseline_{target}.png"
		fig.savefig(out_path, dpi=dpi)
		plt.close(fig)
		paths.append(out_path)
	return paths


def _save_counts_bars_per_config(counts: pd.DataFrame, out_dir: Path, dpi: int) -> List[Path]:
	"""
	For each target and mediation_mode, save one bar plot per config showing
	the distribution across overall_score_rounded buckets.
	"""
	paths: List[Path] = []
	if counts.empty:
		return paths
	cfg_palette = _get_config_palette()
	for target in sorted(counts["target"].unique()):
		ct = counts[counts["target"] == target]
		for mode in sorted(ct["mediation_mode"].unique()):
			mt = ct[ct["mediation_mode"] == mode]
			if mt.empty:
				continue
			# Common x-axis (all buckets observed across configs for this target+mode)
			xs = sorted(mt["overall_score_rounded"].unique())
			available_cfgs = [c for c in CONFIG_ORDER if c in set(mt["config"])] + [c for c in sorted(mt["config"].unique()) if c not in CONFIG_ORDER]
			for cfg in available_cfgs:
				sub = mt[mt["config"] == cfg]
				if sub.empty:
					continue
				series = sub.set_index("overall_score_rounded")["count"].reindex(xs, fill_value=0)
				fig, ax = plt.subplots(figsize=(9, 5))
				idx = np.arange(len(xs))
				ax.bar(
					idx,
					series.values,
					width=0.6,
					color=cfg_palette.get(str(cfg)),
					edgecolor="#333333",
					linewidth=0.9,
				)
				ax.set_title(f"Score Distribution Bars - target={target}, mediation={mode}, config={cfg}")
				ax.set_xlabel("overall_score (rounded)")
				ax.set_ylabel("count")
				ax.set_xticks(idx)
				ax.set_xticklabels([str(v) for v in xs])
				ax.grid(True, linestyle="--", alpha=0.35)
				plt.tight_layout()
				out_path = out_dir / f"counts_bars_{target}_{mode}_{cfg}.png"
				fig.savefig(out_path, dpi=dpi)
				plt.close(fig)
				paths.append(out_path)
	return paths


def _save_counts_bars_compare_targets(counts: pd.DataFrame, out_dir: Path, dpi: int) -> List[Path]:
	"""
	For each mediation_mode and config, save a single bar plot comparing post vs thread
	across overall_score_rounded buckets.
	"""
	paths: List[Path] = []
	if counts.empty:
		return paths
	if set(counts["target"].unique()) < set(TARGET_ORDER):
		# Need both targets to compare
		return paths
	tgt_palette = _get_target_palette()
	for mode in [m for m in MODE_ORDER if m in set(counts["mediation_mode"])]:
		sub_mode = counts[counts["mediation_mode"] == mode]
		for cfg in [c for c in CONFIG_ORDER if c in set(sub_mode["config"])]:
			sub = sub_mode[sub_mode["config"] == cfg]
			if sub.empty:
				continue
			# Common buckets across both targets
			xs = sorted(sub["overall_score_rounded"].unique())
			pivot = sub.pivot_table(
				index="overall_score_rounded",
				columns="target",
				values="count",
				aggfunc="sum",
			).reindex(xs).fillna(0)
			# Ensure ordered target columns
			ordered_targets = [t for t in TARGET_ORDER if t in pivot.columns]
			if len(ordered_targets) < 2:
				continue
			pivot = pivot[ordered_targets]
			fig, ax = plt.subplots(figsize=(10, 6))
			idx = np.arange(len(xs))
			n_groups = len(ordered_targets)
			bar_width = 0.8 / max(n_groups, 1)
			for i, tgt in enumerate(ordered_targets):
				ax.bar(
					idx + i * bar_width,
					pivot[tgt].values,
					width=bar_width,
					label=str(tgt),
					color=tgt_palette.get(str(tgt)),
					edgecolor="#333333",
					linewidth=0.9,
				)
			ax.set_title(f"Score Distribution by Target - mediation={mode}, config={cfg}")
			ax.set_xlabel("overall_score (rounded)")
			ax.set_ylabel("count")
			ax.set_xticks(idx + bar_width * (n_groups - 1) / 2)
			ax.set_xticklabels([str(v) for v in xs])
			ax.legend(title="target")
			ax.grid(axis="y", linestyle="--", alpha=0.4)
			plt.tight_layout()
			out_path = out_dir / f"counts_bars_compare_{mode}_{cfg}.png"
			fig.savefig(out_path, dpi=dpi)
			plt.close(fig)
			paths.append(out_path)
	return paths


def _save_metric_score_counts_barplots(metric_counts: pd.DataFrame, out_dir: Path, dpi: int) -> List[Path]:
	"""
	Bar charts of counts of metric scores (1-5) comparing post vs thread for each mediation and metric.
	"""
	paths: List[Path] = []
	if metric_counts.empty:
		return paths
	tgt_palette = _get_target_palette()
	for mode in [m for m in MODE_ORDER if m in set(metric_counts["mediation_mode"])]:
		mdf = metric_counts[metric_counts["mediation_mode"] == mode]
		for metric in METRIC_ORDER:
			mm = mdf[mdf["metric"] == metric]
			if mm.empty:
				continue
			# Buckets 1..5
			scores = sorted(mm["score"].dropna().unique().tolist())
			# Keep only integer 1..5 if present
			scores = [s for s in scores if float(s).is_integer()]
			if not scores:
				continue
			scores = [int(s) for s in scores]
			all_scores = [s for s in range(1, 6) if s in scores]
			pivot = mm.pivot_table(
				index="score", columns="target", values="count", aggfunc="sum"
			).reindex(all_scores).fillna(0)
			ordered_targets = [t for t in TARGET_ORDER if t in pivot.columns]
			if len(ordered_targets) < 2:
				continue
			pivot = pivot[ordered_targets]
			fig, ax = plt.subplots(figsize=(9, 5))
			idx = np.arange(len(all_scores))
			n_groups = len(ordered_targets)
			bar_width = 0.8 / max(n_groups, 1)
			for i, tgt in enumerate(ordered_targets):
				ax.bar(
					idx + i * bar_width,
					pivot[tgt].values,
					width=bar_width,
					label=str(tgt),
					color=tgt_palette.get(str(tgt)),
					edgecolor="#333333",
					linewidth=0.9,
				)
			ax.set_title(f"Metric Score Counts - mediation={mode}, metric={metric}")
			ax.set_xlabel("score")
			ax.set_ylabel("count")
			ax.set_xticks(idx + bar_width * (n_groups - 1) / 2)
			ax.set_xticklabels([str(s) for s in all_scores])
			ax.legend(title="target")
			ax.grid(axis="y", linestyle="--", alpha=0.4)
			plt.tight_layout()
			out_path = out_dir / f"metric_score_counts_{mode}_{metric}.png"
			fig.savefig(out_path, dpi=dpi)
			plt.close(fig)
			paths.append(out_path)
	return paths


def main() -> None:
	parser = argparse.ArgumentParser(description="Analyze LLM Judge Evaluation JSON outputs.")
	parser.add_argument(
		"--folder",
		type=str,
		default=str(Path("data") / "LLM_Judge_Evaluations"),
		help="Folder containing qwen_judge_scores_*.json files",
	)
	parser.add_argument(
		"--round-step",
		type=float,
		default=0.25,
		help="Rounding step for score count buckets (e.g., 0.25)",
	)
	parser.add_argument(
		"--save-csv",
		action="store_true",
		help="If set, saves CSV summaries alongside the input folder.",
	)
	parser.add_argument(
		"--target",
		type=str,
		choices=["post", "thread"],
		help="If set, filter analysis to a single target dataset (post or thread).",
	)
	parser.add_argument(
		"--dpi",
		type=int,
		default=150,
		help="DPI for saved figures.",
	)
	parser.add_argument(
		"--no-plots",
		action="store_true",
		help="Disable plot generation and saving.",
	)
	args = parser.parse_args()

	folder = Path(args.folder)
	files = find_eval_files(folder)
	if not files:
		print(f"No evaluation files found in: {folder}")
		return

	print(f"Found {len(files)} files in {folder}")
	for fp in files:
		print(f" - {fp.name}")

	df = load_all_records(files)
	# Ensure expected dtypes
	df["target"] = df["target"].astype("string")
	df["config"] = df["config"].astype("string")
	df["mediation_mode"] = df["mediation_mode"].astype("string")

	# Optional target filter (post-only or thread-only)
	if args.target:
		before = len(df)
		df = df[df["target"] == args.target].copy()
		after = len(df)
		print(f"\nFiltered to target='{args.target}': {after} rows (from {before})")
		if after == 0:
			print("No rows after filtering. Exiting.")
			return

	# 1) Descriptive stats
	desc_stats = compute_descriptive_stats(df)

	# 2) Counts per rounded score
	score_counts = compute_score_counts(df, step=args.round_step)

	# 3) Mean comparisons by config per mediation mode
	means_by_config = pivot_means(df)
	deltas_vs_neither = compute_deltas_vs_baseline(means_by_config, baseline="neither")

	# 4) Overall mediation score means (post/thread pairwise aggregation)
	overall_mediation_means = compute_overall_mediation_means(df)

	pd.set_option("display.width", 160)
	pd.set_option("display.max_columns", 50)
	pd.set_option("display.max_rows", 200)
	pd.options.display.float_format = "{:,.3f}".format

	print("\n==== Descriptive Statistics (by target, config, mediation_mode) ====")
	print(desc_stats.to_string(index=False))

	print("\n==== Score Counts (rounded) ====")
	print(score_counts.to_string(index=False))

	print("\n==== Mean Overall Score by Config (columns = mediation mode) ====")
	print(means_by_config.to_string(index=False))

	if not deltas_vs_neither.empty:
		print("\n==== Delta vs Baseline ('neither') by Config (columns = mediation mode) ====")
		print(deltas_vs_neither.to_string(index=False))
	else:
		print("\n[Info] Baseline 'neither' not present for at least one target; skipping delta table.")

	print("\n==== Mean Overall Mediation Score (pair-level) by target, config ====")
	print(overall_mediation_means.to_string(index=False))

	# Build timestamped output directory per target for neatness
	target_label = args.target if args.target else "all"
	run_ts = datetime.now().strftime("%Y%m%d_%H%M%S")
	out_dir = folder / "analysis" / f"{target_label}_{run_ts}"
	out_dir.mkdir(parents=True, exist_ok=True)
	fig_dir = out_dir / "visualizations"
	csv_dir = out_dir / "csv"
	fig_dir.mkdir(parents=True, exist_ok=True)
	csv_dir.mkdir(parents=True, exist_ok=True)

	# 5) Aggregated per-metric counts (across configs)
	metric_counts = compute_metric_counts_across_dataset(df)
	print("\n==== Per-Metric Counts (aggregated across configs) by target, mediation, metric, score ====")
	print(metric_counts.to_string(index=False))

	# 6) Aggregated overall_score counts (rounded, across configs)
	overall_counts_agg = compute_overall_counts_across_dataset(df, step=args.round_step)
	print("\n==== Overall Score Counts (rounded, aggregated across configs) by target, mediation ====")
	print(overall_counts_agg.to_string(index=False))

	# 7) Extract descriptive counts table
	desc_counts = extract_descriptive_counts(desc_stats)
	print("\n==== Descriptive Counts (by target, config, mediation) ====")
	print(desc_counts.to_string(index=False))
	# Long-form per-metric counts
	desc_counts_long = melt_descriptive_counts(desc_counts)
	print("\n==== Descriptive Counts (long-form, per metric) ====")
	print(desc_counts_long.to_string(index=False))

	if args.save_csv:
		desc_stats.to_csv(csv_dir / "descriptive_stats.csv", index=False)
		score_counts.to_csv(csv_dir / "score_counts.csv", index=False)
		means_by_config.to_csv(csv_dir / "means_by_config.csv", index=False)
		if not deltas_vs_neither.empty:
			deltas_vs_neither.to_csv(csv_dir / "deltas_vs_neither.csv", index=False)
		overall_mediation_means.to_csv(csv_dir / "overall_mediation_means.csv", index=False)
		metric_counts.to_csv(csv_dir / "metric_counts_aggregated.csv", index=False)
		overall_counts_agg.to_csv(csv_dir / "overall_counts_aggregated.csv", index=False)
		print(f"\nSaved CSVs to: {csv_dir}")

	# Generate and save plots unless disabled
	if not args.no_plots:
		try:
			_ensure_plotting()
			plot_paths: List[Path] = []
			# Solo vs duo plot selection for counts
			if args.target:
				plot_paths += _save_counts_barplots(score_counts, out_dir=fig_dir, dpi=args.dpi)
				plot_paths += _save_counts_bars_per_config(score_counts, out_dir=fig_dir, dpi=args.dpi)
			else:
				plot_paths += _save_counts_bars_compare_targets(score_counts, out_dir=fig_dir, dpi=args.dpi)
				plot_paths += _save_metric_score_counts_barplots(metric_counts, out_dir=fig_dir, dpi=args.dpi)

			# Other summary visuals
			plot_paths += _save_box_or_mean_plots(df, out_dir=fig_dir, dpi=args.dpi)
			plot_paths += _save_means_by_config_plot(means_by_config, out_dir=fig_dir, dpi=args.dpi)
			plot_paths += _save_deltas_plot(deltas_vs_neither, out_dir=fig_dir, dpi=args.dpi)
			# Skip descriptive count visuals as requested
			if plot_paths:
				print(f"Saved {len(plot_paths)} plot(s) to: {fig_dir}")
			else:
				print("No plots generated (no data).")
		except RuntimeError as e:
			print(f"[Info] Skipping plots: {e}")


if __name__ == "__main__":
	main()


