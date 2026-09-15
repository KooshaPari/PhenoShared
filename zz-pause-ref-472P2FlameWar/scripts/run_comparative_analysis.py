#!/usr/bin/env python3
"""
Script to run comparative analysis between LLM and human mediations.

Usage:
    python scripts/run_comparative_analysis.py [--csv-path PATH] [--max-threads N] [--output-dir DIR]

Example:
    python scripts/run_comparative_analysis.py --csv-path data/Comp_Analysis_Data/reddit.csv --max-threads 50
"""

import argparse
import logging
import sys
from pathlib import Path

# Add project root to path
project_root = Path(__file__).parent.parent
sys.path.insert(0, str(project_root))

from src.analysis.comparative import (
    load_human_mediation_data,
    csv_row_to_thread,
    generate_llm_mediations,
    compare_llm_vs_human,
    run_full_comparative_analysis
)
from src.analysis.visualization import save_visualizations

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


def main():
    parser = argparse.ArgumentParser(
        description='Run comparative analysis: LLM vs Human mediations'
    )
    parser.add_argument(
        '--csv-path',
        type=str,
        default='data/Comp_Analysis_Data/reddit.csv',
        help='Path to CSV file with human mediation data'
    )
    parser.add_argument(
        '--max-threads',
        type=int,
        default=None,
        help='Maximum number of threads to process (default: all)'
    )
    parser.add_argument(
        '--output-dir',
        type=str,
        default='data/Comp_Analysis_Results',
        help='Output directory for results and visualizations'
    )
    parser.add_argument(
        '--skip-llm-generation',
        action='store_true',
        help='Skip LLM mediation generation (use if already generated)'
    )
    
    args = parser.parse_args()
    
    csv_path = Path(args.csv_path)
    if not csv_path.exists():
        logger.error(f"CSV file not found: {csv_path}")
        sys.exit(1)
    
    base_output_dir = Path(args.output_dir)
    base_output_dir.mkdir(parents=True, exist_ok=True)
    
    # Create unique subfolder with timestamp
    from datetime import datetime
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    output_dir = base_output_dir / f"comparative_analysis_{timestamp}"
    output_dir.mkdir(parents=True, exist_ok=True)
    
    logger.info("Comparative Analysis: LLM vs Human Mediations")
    logger.info(f"CSV path: {csv_path}")
    logger.info(f"Max threads: {args.max_threads or 'all'}")
    logger.info(f"Base output directory: {base_output_dir}")
    logger.info(f"Output directory: {output_dir}")
    logger.info("")
    
    # Run full analysis
    try:
        if args.skip_llm_generation:
            logger.info("Skipping LLM generation - loading existing data")
            # Load human data
            human_data = load_human_mediation_data(str(csv_path))
            human_data = [row for row in human_data if row.get('response') and len(row.get('response', [])) > 0]
            
            # TODO: Load existing LLM mediations if available
            logger.warning("LLM mediations not loaded - please generate them first")
            return
        else:
            result = run_full_comparative_analysis(
                csv_path=str(csv_path),
                max_threads=args.max_threads,
                output_dir=str(output_dir)
            )
            result['metadata']['output_directory'] = str(output_dir)
            
            logger.info("")
            logger.info("Analysis complete!")
            logger.info(f"  Posts processed: {result['metadata']['num_posts']}")
            logger.info(f"  Human mediations: {result['metadata']['num_human_mediations']}")
            logger.info(f"  LLM mediations: {result['metadata']['num_llm_mediations']}")
            
            # Print comparison summary
            comparison = result['comparison']
            if comparison.get('comparison'):
                comp = comparison['comparison']
                logger.info("")
                logger.info("Statistical Comparison (Composite Aggression):")
                logger.info(f"  LLM mean: {comparison['llm_stats']['composite_aggression']['mean']:.4f}")
                logger.info(f"  Human mean: {comparison['human_stats']['composite_aggression']['mean']:.4f}")
                logger.info(f"  p-value: {comp.get('p_value', 0):.4f}")
                logger.info(f"  Effect size (Cohen's d): {comp.get('effect_size', 0):.3f}")
                logger.info(f"  Significant: {comp.get('significant', False)}")
            
            # Generate visualizations - extract llm_mediations and human_data from posts
            logger.info("")
            logger.info("Generating visualizations...")
            # Extract in format expected by compare_llm_vs_human
            llm_mediations_for_viz = [
                {'metrics': post['llm_mediation']['metrics']}
                for post in result['posts'] 
                if 'llm_mediation' in post and 'metrics' in post['llm_mediation']
            ]
            human_data_for_viz = [
                {'response': post['human_mediation']['response']}
                for post in result['posts']
                if 'human_mediation' in post
            ]
            viz_result = save_visualizations(
                llm_mediations_for_viz,
                human_data_for_viz,
                output_dir=str(output_dir / 'visualizations')
            )
            
            logger.info(f"Generated {len(viz_result['charts'])} charts:")
            for chart in viz_result['charts']:
                logger.info(f"  - {chart}")
            
            logger.info("")
            logger.info(f"Results saved to: {output_dir}")
            
    except KeyboardInterrupt:
        logger.info("\nAnalysis interrupted by user")
        # The analysis function should have handled the interrupt and completed with partial results
        # Check if we have results to save
        logger.info("Attempting to save partial results if available...")
        # Don't exit immediately - let the function complete with what it has
        pass
    except Exception as e:
        logger.error(f"Error during analysis: {e}", exc_info=True)
        sys.exit(1)


if __name__ == '__main__':
    main()

