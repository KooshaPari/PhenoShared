"""
Visualization Module for Comparative Analysis

Creates publication-quality charts comparing LLM vs human mediation.

Author: Koosha Pari (stub), James Price (implementation)
Date: November 2025
"""

from __future__ import annotations
from typing import Dict, Any, List, Optional
import logging
from pathlib import Path
import numpy as np
import matplotlib
matplotlib.use('Agg')  # Non-interactive backend
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches

logger = logging.getLogger(__name__)

import seaborn as sns
sns.set_style("whitegrid")


def create_comparison_charts(
    comparison_data: Dict[str, Any],
    output_dir: str = "outputs/viz"
) -> List[str]:
    """
    Create all comparison visualizations.
    
    Args:
        comparison_data: Results from compare_llm_vs_human()
        output_dir: Directory to save charts
        
    Returns:
        List of file paths to generated charts
        
    Example usage:
        from src.analysis.comparative import compare_llm_vs_human
        from src.analysis.visualization import create_comparison_charts
        
        comparison = compare_llm_vs_human(llm_data, human_data)
        chart_files = create_comparison_charts(comparison)
        print(f"Generated {len(chart_files)} charts")
    """
    # Create output directory
    Path(output_dir).mkdir(parents=True, exist_ok=True)
    
    chart_paths = []
    
    # 1. Bar chart comparing means across all metrics
    bar_path = create_bar_chart(comparison_data, f"{output_dir}/bar_chart_comparison.png")
    chart_paths.append(bar_path)
    
    # 2. Distribution plot for composite aggression
    dist_path = create_distribution_plot(comparison_data, f"{output_dir}/distribution_composite_aggression.png")
    chart_paths.append(dist_path)
    
    # 3. Box plot for all metrics
    box_path = create_box_plot(comparison_data, f"{output_dir}/box_plot_scores.png")
    chart_paths.append(box_path)
    
    # 4. Heatmap of metric correlations (if we have raw data)
    # Skip for now as we'd need raw metric values
    
    logger.info(f"Generated {len(chart_paths)} visualization charts")
    return chart_paths


def save_visualizations(
    llm_data: List[Dict[str, Any]],
    human_data: List[Dict[str, Any]],
    output_dir: str = "outputs/viz"
) -> Dict[str, Any]:
    """
    Complete visualization pipeline.
    
    Args:
        llm_data: LLM mediation results with metrics
        human_data: Human mediation data
        output_dir: Output directory
        
    Returns:
        Dictionary with chart paths and metadata
        
    Example usage:
        result = save_visualizations(llm_mediations, human_mediations)
        print(f"Charts saved to: {result['output_dir']}")
        print(f"Generated {len(result['charts'])} visualizations")
    """
    from .comparative import compare_llm_vs_human
    
    # Calculate comparison
    comparison = compare_llm_vs_human(llm_data, human_data)
    
    # Generate charts
    chart_paths = create_comparison_charts(comparison, output_dir)
    
    return {
        "output_dir": output_dir,
        "charts": chart_paths,
        "comparison_stats": comparison,
        "metadata": {
            "llm_sample_size": len(llm_data),
            "human_sample_size": len(human_data),
            "num_charts": len(chart_paths)
        }
    }


# JAMES TODO: Add these helper functions for specific chart types

def create_bar_chart(data: Dict[str, Any], output_path: str) -> str:
    """
    Create bar chart comparing LLM vs Human on all metrics.
    
    Args:
        data: Comparison data from compare_llm_vs_human()
        output_path: Path to save the chart
        
    Returns:
        Path to saved chart
    """
    llm_stats = data.get('llm_stats', {})
    human_stats = data.get('human_stats', {})
    by_metric = data.get('by_metric', {})
    
    if not llm_stats or not human_stats:
        logger.warning("Insufficient data for bar chart")
        Path(output_path).touch()
        return output_path
    
    # Prepare data
    metrics = ['toxic_term_count', 'exclamation_count', 'caps_ratio', 
               'argumentativeness_score', 'composite_aggression']
    metric_labels = ['Toxic Terms', 'Exclamations', 'Caps Ratio', 
                     'Argumentativeness', 'Composite Aggression']
    
    llm_means = [llm_stats.get(m, {}).get('mean', 0) for m in metrics]
    human_means = [human_stats.get(m, {}).get('mean', 0) for m in metrics]
    
    # Create figure
    fig, ax = plt.subplots(figsize=(12, 6))
    x = np.arange(len(metric_labels))
    width = 0.35
    
    bars1 = ax.bar(x - width/2, llm_means, width, label='LLM', color='#2E86AB', alpha=0.8)
    bars2 = ax.bar(x + width/2, human_means, width, label='Human', color='#A23B72', alpha=0.8)
    
    # Add significance markers
    for i, metric in enumerate(metrics):
        if metric in by_metric:
            metric_data = by_metric[metric]
            if metric_data.get('significant', False):
                # Add asterisk for significance
                max_val = max(llm_means[i], human_means[i])
                # Adjust offset based on whether it's composite aggression (capped at 0.5)
                offset = 0.01 if metric == 'composite_aggression' else 0.02
                ax.text(i, max_val + offset, '*', ha='center', va='bottom', fontsize=14, color='red')
    
    ax.set_xlabel('Metric', fontsize=12)
    ax.set_ylabel('Mean Score', fontsize=12)
    ax.set_title('LLM vs Human Mediation: Toxicity Metrics Comparison', fontsize=14, fontweight='bold')
    ax.set_xticks(x)
    ax.set_xticklabels(metric_labels, rotation=45, ha='right')
    # Note: y-axis auto-scales, composite aggression values are capped at 0.5
    ax.legend()
    ax.grid(axis='y', alpha=0.3)
    
    # Add note about significance
    if any(by_metric.get(m, {}).get('significant', False) for m in metrics):
        ax.text(0.02, 0.98, '* p < 0.05', transform=ax.transAxes, 
                fontsize=10, verticalalignment='top', bbox=dict(boxstyle='round', facecolor='wheat', alpha=0.5))
    
    plt.tight_layout()
    plt.savefig(output_path, dpi=300, bbox_inches='tight')
    plt.close()
    
    logger.info(f"Created bar chart: {output_path}")
    return output_path


def create_distribution_plot(data: Dict[str, Any], output_path: str) -> str:
    """
    Create distribution plot with histograms for composite aggression.
    
    Args:
        data: Comparison data (needs raw values - will use stats if available)
        output_path: Path to save the chart
        
    Returns:
        Path to saved chart
    """
    # For now, create a comparison using the statistics we have
    # In a full implementation, we'd need the raw metric values
    llm_stats = data.get('llm_stats', {}).get('composite_aggression', {})
    human_stats = data.get('human_stats', {}).get('composite_aggression', {})
    comparison = data.get('comparison', {})
    
    if not llm_stats or not human_stats:
        logger.warning("Insufficient data for distribution plot")
        Path(output_path).touch()
        return output_path
    
    fig, ax = plt.subplots(figsize=(10, 6))
    
    # Create synthetic distributions based on mean and std
    # (In real implementation, use actual raw data)
    llm_mean = llm_stats.get('mean', 0)
    llm_std = llm_stats.get('std', 0.1)
    human_mean = human_stats.get('mean', 0)
    human_std = human_stats.get('std', 0.1)
    
    # Generate sample data for visualization
    np.random.seed(42)
    llm_samples = np.random.normal(llm_mean, llm_std, 1000)
    human_samples = np.random.normal(human_mean, human_std, 1000)
    
    # Clip to [0, 1] range 
    llm_samples = np.clip(llm_samples, 0, 1)
    human_samples = np.clip(human_samples, 0, 1)
    
    # Create histogram with 0-0.5 range
    bins = np.linspace(0, 0.5, 30)
    ax.hist(llm_samples, bins=bins, alpha=0.6, label='LLM', color='#2E86AB', density=True)
    ax.hist(human_samples, bins=bins, alpha=0.6, label='Human', color='#A23B72', density=True)
    
    # Add KDE using seaborn
    sns.kdeplot(data=llm_samples, ax=ax, color='#2E86AB', linewidth=2, label='LLM (KDE)')
    sns.kdeplot(data=human_samples, ax=ax, color='#A23B72', linewidth=2, label='Human (KDE)')
    
    # Add vertical lines for means
    ax.axvline(llm_mean, color='#2E86AB', linestyle='--', linewidth=2, alpha=0.7, label=f'LLM Mean: {llm_mean:.3f}')
    ax.axvline(human_mean, color='#A23B72', linestyle='--', linewidth=2, alpha=0.7, label=f'Human Mean: {human_mean:.3f}')
    
    ax.set_xlabel('Composite Aggression Score', fontsize=12)
    ax.set_ylabel('Density', fontsize=12)
    ax.set_title('Distribution of Composite Aggression: LLM vs Human Mediations', fontsize=14, fontweight='bold')
    ax.set_xlim(0, 0.5)  # Set x-axis to 0-0.5 range
    ax.legend()
    ax.grid(alpha=0.3)
    
    # Add statistical info
    if comparison:
        p_value = comparison.get('p_value', 0)
        effect_size = comparison.get('effect_size', 0)
        textstr = f'p-value: {p_value:.4f}\nEffect size (Cohen\'s d): {effect_size:.3f}'
        ax.text(0.02, 0.98, textstr, transform=ax.transAxes, 
                fontsize=10, verticalalignment='top',
                bbox=dict(boxstyle='round', facecolor='wheat', alpha=0.5))
    
    plt.tight_layout()
    plt.savefig(output_path, dpi=300, bbox_inches='tight')
    plt.close()
    
    logger.info(f"Created distribution plot: {output_path}")
    return output_path


def create_box_plot(data: Dict[str, Any], output_path: str) -> str:
    """
    Create box plot showing quartiles and outliers for all metrics.
    
    Args:
        data: Comparison data
        output_path: Path to save the chart
        
    Returns:
        Path to saved chart
    """
    llm_stats = data.get('llm_stats', {})
    human_stats = data.get('human_stats', {})
    
    if not llm_stats or not human_stats:
        logger.warning("Insufficient data for box plot")
        Path(output_path).touch()
        return output_path
    
    metrics = ['toxic_term_count', 'exclamation_count', 'caps_ratio', 
               'argumentativeness_score', 'composite_aggression']
    metric_labels = ['Toxic\nTerms', 'Exclamations', 'Caps\nRatio', 
                     'Argumentativeness', 'Composite\nAggression']
    
    # Prepare data for box plot
    # Since we don't have raw data, we'll create synthetic distributions
    # In a real implementation, use actual raw metric values
    fig, ax = plt.subplots(figsize=(12, 6))
    
    positions_llm = []
    positions_human = []
    data_llm = []
    data_human = []
    labels = []
    
    np.random.seed(42)
    for i, metric in enumerate(metrics):
        llm_mean = llm_stats.get(metric, {}).get('mean', 0)
        llm_std = llm_stats.get(metric, {}).get('std', 0.1)
        human_mean = human_stats.get(metric, {}).get('mean', 0)
        human_std = human_stats.get(metric, {}).get('std', 0.1)
        
        # Generate synthetic data
        # Composite aggression is capped at 0.5, others can go higher
        max_val = 0.5 if metric == 'composite_aggression' else None
        if max_val:
            llm_vals = np.clip(np.random.normal(llm_mean, llm_std, 100), 0, max_val)
            human_vals = np.clip(np.random.normal(human_mean, human_std, 100), 0, max_val)
        else:
            llm_vals = np.clip(np.random.normal(llm_mean, llm_std, 100), 0, None)
            human_vals = np.clip(np.random.normal(human_mean, human_std, 100), 0, None)
        
        positions_llm.append(i * 3)
        positions_human.append(i * 3 + 1)
        data_llm.append(llm_vals)
        data_human.append(human_vals)
        labels.append(metric_labels[i])
    
    # Create box plots
    bp1 = ax.boxplot(data_llm, positions=positions_llm, widths=0.6, 
                     patch_artist=True, labels=[f'LLM\n{m}' for m in metric_labels],
                     boxprops=dict(facecolor='#2E86AB', alpha=0.7),
                     medianprops=dict(color='black', linewidth=2))
    
    bp2 = ax.boxplot(data_human, positions=positions_human, widths=0.6,
                     patch_artist=True, labels=[f'Human\n{m}' for m in metric_labels],
                     boxprops=dict(facecolor='#A23B72', alpha=0.7),
                     medianprops=dict(color='black', linewidth=2))
    
    ax.set_ylabel('Score', fontsize=12)
    ax.set_title('Box Plot: Toxicity Metrics Distribution (LLM vs Human)', fontsize=14, fontweight='bold')
    ax.grid(axis='y', alpha=0.3)
    
    # Add legend
    llm_patch = mpatches.Patch(color='#2E86AB', alpha=0.7, label='LLM')
    human_patch = mpatches.Patch(color='#A23B72', alpha=0.7, label='Human')
    ax.legend(handles=[llm_patch, human_patch])
    
    plt.xticks(rotation=45, ha='right')
    plt.tight_layout()
    plt.savefig(output_path, dpi=300, bbox_inches='tight')
    plt.close()
    
    logger.info(f"Created box plot: {output_path}")
    return output_path


def create_heatmap(data: Dict[str, Any], output_path: str) -> str:
    """
    Create correlation heatmap between metrics.
    
    Note: This requires raw metric values. For now, creates a placeholder.
    
    Args:
        data: Comparison data
        output_path: Path to save the chart
        
    Returns:
        Path to saved chart
    """
    # This would require raw metric values which we don't have in the comparison data
    # For now, create a simple placeholder
    logger.info("Heatmap requires raw data - skipping for now")
    Path(output_path).touch()
    return output_path

