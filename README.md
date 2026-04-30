# QuadSGM

Structured governance framework for Phenotype providing standards, metrics, and automation for code quality, documentation, and policy enforcement across the ecosystem.

## Overview

QuadSGM (Quad Structured Governance Model) is a comprehensive project template and automation framework that establishes consistent standards for Python projects in the Phenotype ecosystem. It includes task runners, documentation scaffolding, CI/CD integration, and policy validation to ensure all projects meet governance requirements.

## Technology Stack

- **Language**: Python 3.10+
- **Package Manager**: uv
- **Task Runner**: Task
- **Documentation**: VitePress, Markdown
- **CI/CD**: GitHub Actions
- **Quality Gates**: Ruff, Mypy, Vale
- **Build**: Hatch

## Key Features

- Standardized Python project layout
- Automated quality checks (lint, format, type, docs)
- Task-driven development workflow
- Governance policy validation
- Test coverage tracking
- Documentation generation
- Automated CI/CD workflows
- Specs and tracker integration
- Dependency management

## Quick Start

```bash
# Clone repository
git clone https://github.com/KooshaPari/QuadSGM.git
cd QuadSGM

# Create virtual environment
python -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install -e ".[dev]"

# Run quality checks
task quality

# Run tests
task test

# Build documentation
task docs:build

# Run all governance validation
task validate
```

## Project Structure

```
QuadSGM/
├── quadsgm/                    # Core package
│   ├── framework/              # Governance framework
│   │   ├── quality.py          # Quality gates
│   │   ├── specs.py            # Specification validation
│   │   └── policy.py           # Policy enforcement
│   ├── cli/                    # CLI tools
│   │   ├── validate.py         # Validation commands
│   │   ├── init.py             # Project initialization
│   │   └── sync.py             # Sync governance
│   └── __init__.py
├── docs/                       # Documentation
│   ├── governance/             # Governance docs
│   ├── guides/                 # Implementation guides
│   ├── reference/              # API reference
│   └── vitepress.config.ts     # VitePress config
├── scripts/                    # Helper scripts
│   ├── setup.py                # Setup utilities
│   └── validate.py             # Validation utilities
├── tests/                      # Test suite
│   ├── unit/                   # Unit tests
│   └── integration/            # Integration tests
├── Taskfile.yml                # Task definitions
├── pyproject.toml              # Package metadata
└── uv.lock                     # Dependency lock
```

## Related Phenotype Projects

- **[AgilePlus](../AgilePlus)** — Specification and tracking
- **[phenotype-shared](../phenotype-shared)** — Shared libraries
- **[thegent](../thegent)** — Execution framework

## Governance & Documentation

- **CLAUDE.md** — Development standards
- **docs/governance/** — Governance policies
- **docs/guides/** — How-to documentation
- **License**: MIT

## Governance & AgilePlus

**All work tracked in AgilePlus**: `/repos/AgilePlus`  
**Development Contract**: Review `CLAUDE.md` for agent operating standards and CI completeness policies.

**Quality Gates**:
```bash
task quality              # Lint, format, type check
task quality:full         # Full validation with format check
task test                 # Run test suite
task validate             # Governance & policy validation
```

## Integration with Phenotype Ecosystem

QuadSGM serves as the governance reference implementation for Python projects across Phenotype-org. Other repositories adopt its patterns for consistency.

**Use QuadSGM as a template for**:
- Task-driven development workflows
- Standardized documentation organization
- Automated policy validation
- CI/CD pipeline patterns

## Related Projects

- **[AgilePlus](../AgilePlus)** — Specification & tracking hub
- **[phenotype-shared](../phenotype-shared)** — Shared Rust utilities
- **[thegent](../thegent)** — Execution framework

## License

MIT

**Status**: Active (reference implementation)  
**Maintained by**: Phenotype Org  
**Last Updated**: 2026-04-24
