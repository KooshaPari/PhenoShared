"""Configuration command implementation."""

from __future__ import annotations

import typer
from rich.console import Console
from rich.table import Table

console = Console()


def register_command(app: typer.Typer) -> None:
    """Register config command with main app."""
    
    @app.command()
    def config(
        show: bool = typer.Option(False, help="Show current configuration"),
        validate: bool = typer.Option(False, help="Validate configuration"),
        set_config: str | None = typer.Option(None, help="Set config key=value"),
        env_file: str = typer.Option("config/.env", help="Environment file path"),
    ) -> None:
        """⚙️  Manage configuration."""
        
        if show:
            _show_config()
        elif set_config:
            _set_config(set_config)
        elif validate:
            _validate_config()
        else:
            console.print("📋 [bold blue]Configuration Options[/bold blue]")
            console.print("  --show     Show current configuration")
            console.print("  --validate Validate configuration")
            console.print("  --set      Set configuration key=value")


def _show_config() -> None:
    """Display current configuration."""
    try:
        from src.config.settings import settings
        table = Table(title="Current Configuration", show_header=True, header_style="bold magenta")
        table.add_column("Setting", style="cyan", no_wrap=True)
        table.add_column("Value", style="green")
        table.add_column("Source", style="yellow")
        
        config_dict = settings.model_dump()
        for key, value in config_dict.items():
            if not key.startswith("_"):
                source = "config/.env" if hasattr(settings, key) else "default"
                table.add_row(key, str(value), source)
        
        console.print(table)
    except ImportError:
        console.print("❌ [red]Settings module not available[/red]")


def _set_config(key_value: str) -> None:
    """Set configuration key=value."""
    if "=" not in key_value:
        console.print("❌ [red]Invalid format. Use: key=value[/red]")
        raise typer.Exit(1)
    
    key, value = key_value.split("=", 1)
    console.print(f"⚙️  Setting [cyan]{key}[/cyan] = [green]{value}[/green]")
    
    # TODO: Implement config setting logic
    console.print("💡 [yellow]Config setting not yet implemented. Edit config/.env manually[/yellow]")


def _validate_config() -> None:
    """Validate current configuration."""
    console.print("✅ [bold blue]Validating Configuration[/bold blue]")
    
    try:
        from src.config.settings import settings
        
        issues = []
        
        # Check essential settings
        if not settings.llm_provider:
            issues.append("LLM provider not specified")
        
        from src.config.secrets_settings import SecretsSettings

        secrets = SecretsSettings()
        if settings.llm_provider == "groq" and not secrets.groq_api_key:
            issues.append("Groq API key not configured")
        
        # Check paths
        from pathlib import Path
        if not Path(settings.data_dir).exists():
            issues.append(f"Data directory does not exist: {settings.data_dir}")
        
        if issues:
            console.print("❌ [red]Configuration Issues Found:[/red]")
            for issue in issues:
                console.print(f"  • {issue}")
        else:
            console.print("✅ [green]Configuration is valid![/green]")
    except ImportError:
        console.print("❌ [red]Settings module not available for validation[/red]")
