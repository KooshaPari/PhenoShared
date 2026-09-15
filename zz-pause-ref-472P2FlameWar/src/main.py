#!/usr/bin/env python3
"""
Flame War Mediation System - Modern Pythonic CLI

Follows Pythonic patterns with modular command structure.
All functionality consolidated into a single, well-organized CLI.

Uses Typer for modern CLI UX with rich output and comprehensive help.
"""

from __future__ import annotations

import typer
from rich.console import Console

# Import command modules
from src.cli.commands import api, dashboard, scripts, config, system

# Initialize rich console for beautiful output
console = Console()

# Main app with rich interface
app = typer.Typer(
    name="flame",
    help="Flame War Mediation System - Modern CLI",
    no_args_is_help=True,
    rich_markup_mode="rich",
    add_completion=False,
)

# Register all command modules
api.register_command(app)
dashboard.register_command(app)
scripts.register_command(app)
config.register_command(app)
system.register_command(app)


if __name__ == "__main__":
    app()
