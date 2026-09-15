"""Scripts command implementation."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path
from typing import List

import typer
from rich.console import Console
from rich.table import Table

console = Console()


def register_command(app: typer.Typer) -> None:
    """Register scripts command with main app."""
    
    @app.command()
    def run(
        script: str = typer.Argument(..., help="Script name to run"),
        args: List[str] = typer.Argument(None, help="Arguments to pass to script"),
        script_dir: str = typer.Option("scripts", help="Directory containing scripts"),
    ) -> None:
        """🏃 Run any script from scripts directory."""
        script_path = Path(script_dir) / f"{script}.py"
        
        if not script_path.exists():
            console.print(f"❌ [red]Script not found: {script_path}[/red]")
            console.print("Available scripts:")
            _list_scripts(script_dir)
            raise typer.Exit(1)
        
        console.print(f"🏃 [bold blue]Running script:[/bold blue] {script}")
        console.print(f"📁 Path: {script_path}")
        
        try:
            cmd = [sys.executable, str(script_path)] + (args or [])
            result = subprocess.run(cmd, cwd=Path.cwd())
            sys.exit(result.returncode)
        except Exception as e:
            console.print(f"❌ [red]Error running script: {e}[/red]")
            raise typer.Exit(1)

    @app.command()
    def scripts(
        script_dir: str = typer.Option("scripts", help="Directory containing scripts"),
    ) -> None:
        """📜 List all available scripts."""
        console.print("📜 [bold blue]Available Scripts[/bold blue]")
        _list_scripts(script_dir)


def _list_scripts(script_dir: str) -> None:
    """Helper to list available scripts."""
    scripts_path = Path(script_dir)
    if not scripts_path.exists():
        console.print(f"❌ [red]Scripts directory not found: {scripts_path}[/red]")
        return
    
    table = Table(title="Available Scripts", show_header=True, header_style="bold magenta")
    table.add_column("Script", style="cyan", no_wrap=True)
    table.add_column("Description", style="green")
    table.add_column("Category", style="yellow")
    
    # Known script descriptions
    script_info = {
        "console_detect": "Interactive detection console",
        "evaluate_mediations": "Evaluate mediation strategies", 
        "calibrate_detector": "Calibrate detection thresholds",
        "benchmark_hf_scan": "Benchmark HuggingFace scanning",
        "export_llm_labels": "Export LLM-generated labels",
        "generate_hf_weak_labels": "Generate weak labels for HF dataset",
        "annotate_emotions": "Annotate emotions in text",
        "apply_calibration": "Apply calibration weights",
        "create_emotion_annotated_examples": "Create emotion annotation examples",
        "export_hf_sample": "Export HF dataset samples",
    }
    
    categories = {
        "console_detect": "Detection",
        "evaluate_mediations": "Evaluation", 
        "calibrate_detector": "Calibration",
        "benchmark_hf_scan": "Benchmarking",
        "export_llm_labels": "Export",
        "generate_hf_weak_labels": "Data Generation",
        "annotate_emotions": "Analysis",
        "apply_calibration": "Calibration",
        "create_emotion_annotated_examples": "Data Generation",
        "export_hf_sample": "Export",
    }
    
    for script_file in sorted(scripts_path.glob("*.py")):
        script_name = script_file.stem
        description = script_info.get(script_name, "Custom script")
        category = categories.get(script_name, "Other")
        
        table.add_row(script_name, description, category)
    
    console.print(table)
