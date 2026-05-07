"""Database migration management CLI.

Usage:
    python -m venture.migrations upgrade
    python -m venture.migrations downgrade --revision -1
    python -m venture.migrations revision --message "description"
"""

import os
import sys
from pathlib import Path

# Ensure the project root is in the path
project_root = Path(__file__).parent.parent
sys.path.insert(0, str(project_root))


def get_alembic_config() -> str:
    """Get the alembic.ini path."""
    return str(project_root / "alembic.ini")


def run_migration_command() -> None:
    """Run alembic commands."""
    from alembic.config import CommandLine
    from alembic.config import Config as AlembicConfig

    alembic_cfg = AlembicConfig(get_alembic_config())

    # Set the script location
    alembic_cfg.set_main_option("script_location", str(project_root / "alembic"))

    # Database URL from environment
    db_url = os.environ.get("DATABASE_URL")
    if db_url:
        if db_url.startswith("postgresql://"):
            db_url = db_url.replace("postgresql://", "postgresql+asyncpg://", 1)
        alembic_cfg.set_main_option("sqlalchemy.url", db_url)

    cli = CommandLine()
    sys.exit(cli.main(alembic_cfg, argv=sys.argv[1:]))


if __name__ == "__main__":
    run_migration_command()
