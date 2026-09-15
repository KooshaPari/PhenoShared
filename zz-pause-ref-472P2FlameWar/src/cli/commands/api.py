"""API server command implementation."""

from __future__ import annotations

import typer
from rich.console import Console

console = Console()


def register_command(app: typer.Typer) -> None:
    """Register API command with the main app."""
    
    @app.command()
    def api(
        host: str = typer.Option("0.0.0.0", help="Host to bind to"),
        port: int = typer.Option(8000, help="Port to bind to"),
        reload: bool = typer.Option(False, help="Enable auto-reload for development"),
        workers: int = typer.Option(1, help="Number of worker processes"),
    ) -> None:
        """🌐 Start FastAPI web server."""
        console.print("🚀 [bold blue]Starting Flame War Mediation API[/bold blue]")
        console.print(f"📍 Host: {host}:{port}")
        console.print(f"👥 Workers: {workers}")
        
        if reload:
            console.print("🔄 Auto-reload enabled for development")
        
        try:
            import uvicorn
            uvicorn.run(
                "src.api.main:app",
                host=host,
                port=port,
                reload=reload,
                workers=1 if reload else workers,
            )
        except ImportError:
            console.print("❌ [red]uvicorn not installed. Install with: pip install uvicorn[standard][/red]")
            raise typer.Exit(1)
