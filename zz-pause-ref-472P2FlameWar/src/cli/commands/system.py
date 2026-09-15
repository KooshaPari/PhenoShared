"""System command implementation."""

from __future__ import annotations

import sys
from typing import Optional, TYPE_CHECKING

if TYPE_CHECKING:
    from src.config.settings import ConfigSettings

import typer
from rich.console import Console
from rich.table import Table
from rich.tree import Tree

console = Console()


def register_command(app: typer.Typer) -> None:
    """Register system commands with main app."""
    
    @app.command()
    def status() -> None:
        """📈 Show system status and information."""
        console.print("📈 [bold blue]Flame War Mediation System Status[/bold blue]")
        
        # System info
        sys_info = Table(title="System Information", show_header=True)
        sys_info.add_column("Property", style="cyan")
        sys_info.add_column("Value", style="green")
        
        try:
            from src.version import __version__
            sys_info.add_row("Version", __version__)
        except ImportError:
            sys_info.add_row("Version", "Unknown")
        
        sys_info.add_row("Python", f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}")
        
        try:
            from src.config.settings import settings as runtime_settings
        except ImportError:
            runtime_settings: Optional["ConfigSettings"] = None

        if runtime_settings is not None:
            sys_info.add_row("LLM Provider", runtime_settings.llm_provider)
            sys_info.add_row("Environment", "Development" if runtime_settings.debug_enabled else "Production")
        else:
            sys_info.add_row("LLM Provider", "Unknown")
            sys_info.add_row("Environment", "Unknown")
        
        console.print(sys_info)
        
        # Service status
        services = Table(title="Service Status", show_header=True)
        services.add_column("Service", style="cyan")
        services.add_column("Status", style="green")
        services.add_column("Access Method", style="yellow")

        try:
            from src.config.secrets_settings import SecretsSettings

            secrets = SecretsSettings()
            api_status = "✅ Ready" if secrets.groq_api_key else "❌ Not Configured"
        except ImportError:
            api_status = "❌ Unknown"
        services.add_row("API", api_status, "flame api")

        services.add_row("Dashboard", "✅ Ready", "flame dashboard")
        services.add_row("CLI", "✅ Ready", "flame --help")
        console.print(services)

        # Config snapshot
        cfg_table = Table(title="Configuration Snapshot")
        cfg_table.add_column("Key", style="cyan")
        cfg_table.add_column("Value", style="green")
        if runtime_settings is not None:
            cfg_table.add_row("LLM provider", runtime_settings.llm_provider)
            cfg_table.add_row("Groq model", runtime_settings.groq_model)
            cfg_table.add_row("Mediator mode", runtime_settings.mediator_mode)
            cfg_table.add_row("HF dataset", getattr(runtime_settings, 'hf_dataset_name', 'n/a'))
        else:
            cfg_table.add_row("LLM provider", "Unknown")
            cfg_table.add_row("Groq model", "Unknown")
            cfg_table.add_row("Mediator mode", "Unknown")
            cfg_table.add_row("HF dataset", "n/a")
        console.print(cfg_table)

    @app.command()
    def version() -> None:
        """🏷️  Show version information."""
        try:
            from src.version import __version__
            console.print(f"🔥 Flame War Mediation v{__version__}")
        except ImportError:
            console.print("🔥 Flame War Mediation v0.1.0 (development)")

    @app.command()
    def dev() -> None:
        """🛠️  Development tools and shortcuts."""
        console.print("🛠️  [bold blue]Development Tools[/bold blue]")
        
        dev_tree = Tree("🛠️  Development Commands")
        
        lint_node = dev_tree.add("🔍 Lint & Format")
        lint_node.add("flame run lint --args 'ruff check src/'")
        lint_node.add("flame run lint --args 'ruff format src/'")
        
        test_node = dev_tree.add("🧪 Testing")
        test_node.add("flame run pytest")
        test_node.add("flame run pytest --args '--cov=src'")
        
        type_node = dev_tree.add("🔧 Type Checking")
        type_node.add("flame run ty --args 'check src/'")
        type_node.add("flame run ty --args 'check src/ --fix'")
        
        console.print(dev_tree)
