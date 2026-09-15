"""Dashboard command implementation."""

from __future__ import annotations

import sys
import typer
from rich.console import Console

console = Console()


def register_command(app: typer.Typer) -> None:
    """Register dashboard command with main app."""
    
    @app.command()
    def dashboard(
        port: int = typer.Option(8501, help="Port for Streamlit dashboard"),
        server: bool = typer.Option(False, help="Run in server mode"),
        config: str | None = typer.Option(None, help="Path to config file"),
    ) -> None:
        """📊 Launch Streamlit dashboard."""
        console.print("📊 [bold blue]Starting Flame War Mediation Dashboard[/bold blue]")
        console.print(f"🌐 Dashboard will be available at: http://localhost:{port}")
        
        try:
            import streamlit.web.cli as stcli
            sys.argv = ["streamlit", "run", "streamlit_app.py", "--server.port", str(port)]
            if server:
                sys.argv.extend(["--server.headless", "true"])
            if config:
                sys.argv.extend(["--", f"config_file={config}"])
            
            stcli.main()
        except ImportError:
            console.print("❌ [red]Streamlit not installed. Install with: pip install streamlit[/red]")
            raise typer.Exit(1)
