# AGENTS.md — atoms.tech

## Project Overview

- **Name**: atoms.tech (Atoms Technical Platform)
- **Description**: Accessibility-first compliance and testing platform for technical documentation and software interfaces
- **Location**: `/Users/kooshapari/CodeProjects/Phenotype/repos/atoms.tech`
- **Language Stack**: Rust, WebAssembly, Node.js 20+
- **Published**: Private (Phenotype org)

## Quick Start

```bash
# Navigate to project
cd /Users/kooshapari/CodeProjects/Phenotype/repos/atoms.tech

# Install Rust dependencies
cargo build

# Install Node dependencies
npm install

# Run compliance scanner
./comply-v1.6.0-linux-amd64 --help

# Start web interface
npm run dev
```

## Architecture

### Compliance System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     Interface Layer                              │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐   │
│  │   Web UI        │  │   CLI Tool      │  │   API Server    │   │
│  │   (React)       │  │   (Rust)        │  │   (REST/GraphQL)│   │
│  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘   │
└───────────┼───────────────────┼───────────────────┼──────────────┘
            │                   │                   │
            └───────────────────┼───────────────────┘
                                │
┌───────────────────────────────▼───────────────────────────────┐
│                     Core Engine                                  │
│  ┌──────────────────────────────────────────────────────────┐ │
│  │              Compliance Scanner (Rust/WASM)               │ │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  │ │
│  │  │ Parser   │  │ Analyzer │  │ Rules    │  │ Reporter │  │ │
│  │  │ Engine   │  │ Engine   │  │ Engine   │  │ Engine   │  │ │
│  │  └──────────┘  └──────────┘  └──────────┘  └──────────┘  │ │
│  └──────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
            │                   │                   │
┌───────────▼───────────────────▼───────────────────▼───────────┐
│                     Rules & Standards                            │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐│
│  │   WCAG 2.1      │  │   Section 508   │  │   Custom Rules  ││
│  │   Rules         │  │   Rules         │  │   (YAML/JSON)   ││
│  └─────────────────┘  └─────────────────┘  └─────────────────┘│
└─────────────────────────────────────────────────────────────────┘
```

### Accessibility Testing Pipeline

```
┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
│  Input   │───▶│  Parse   │───▶│  Analyze │───▶│  Score   │───▶│  Report  │
│  Source  │    │  DOM/AST │    │  Rules   │    │  Results │    │  Output  │
└──────────┘    └──────────┘    └──────────┘    └──────────┘    └──────────┘
     │               │               │               │               │
     ▼               ▼               ▼               ▼               ▼
 HTML/Markdown   Tokenizer      Rule Engine    Weighted       JSON/PDF/
   React/Vue     Tree Walk      WCAG Checks    Scoring        HTML/SARIF
```

### Rule Engine Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│                        Rule Engine Core                             │
├────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │                     Rule Registry                             │  │
│  │                                                              │  │
│  │   ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌────────┐ │  │
│  │   │ WCAG 1.1 │   │ WCAG 2.1 │   │ WCAG 2.2 │   │ Custom │ │  │
│  │   │ Text     │   │ Keyboard │   │ Focus    │   │ Rules  │ │  │
│  │   │ Alt      │   │ Access   │   │ Visible  │   │        │ │  │
│  │   └──────────┘   └──────────┘   └──────────┘   └────────┘ │  │
│  │                                                              │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                              │                                      │
│                              ▼                                      │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │                    Rule Executor                                │  │
│  │                                                              │  │
│  │   Input ──▶ Match ──▶ Check ──▶ Score ──▶ Violation/Success │  │
│  │                                                              │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                     │
└────────────────────────────────────────────────────────────────────┘
```

## Quality Standards

### Rust Code Quality

- **Formatter**: `rustfmt`
- **Linter**: `clippy` (all warnings as errors)
- **Type Safety**: Full type coverage
- **Tests**: `cargo test` with coverage >80%
- **Documentation**: `cargo doc` with examples

### Web Interface Quality

- **Framework**: React 18+ with TypeScript
- **Bundler**: Vite for fast builds
- **Testing**: Vitest + React Testing Library
- **Styling**: Tailwind CSS with accessibility focus
- **Linting**: ESLint with a11y plugin

### Compliance Testing

```bash
# Run compliance checker
./comply-v1.6.0-linux-amd64 scan ./docs

# Check specific rules
./comply-v1.6.0-linux-amd64 scan --rules wcag21 ./site

# Generate report
./comply-v1.6.0-linux-amd64 scan --format sarif ./src
```

## Git Workflow

### Branch Naming

Format: `<type>/<area>/<description>`

Types: `feat`, `fix`, `a11y`, `rule`, `docs`

Examples:
- `feat/engine/add-wcag22-rules`
- `fix/scanner/handle-dynamic-content`
- `a11y/ui/keyboard-navigation`

### Commit Messages

Format: `<type>(<scope>): <description>`

Examples:
- `feat(engine): implement color contrast analyzer`
- `fix(parser): handle malformed HTML gracefully`
- `a11y(ui): add skip navigation link`

## File Structure

```
atoms.tech/
├── src/                       # Rust source
│   ├── lib.rs
│   ├── scanner.rs
│   ├── parser/
│   ├── analyzer/
│   ├── rules/
│   └── reporter/
├── web/                       # Web interface
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   └── utils/
│   ├── public/
│   └── package.json
├── rules/                     # Rule definitions
│   ├── wcag21/
│   ├── section508/
│   └── custom/
├── tests/                     # Test fixtures
│   ├── fixtures/
│   └── snapshots/
├── docs/                      # Documentation
├── comply-v1.6.0-linux-amd64  # Binary release
├── Cargo.toml
├── Cargo.lock
└── AGENTS.md                  # This file
```

## CLI Commands

```bash
# Rust development
cargo build --release
cargo test
cargo clippy --all-targets --all-features
cargo fmt

# Web development
cd web/
npm install
npm run dev
npm run build
npm run test

# Compliance scanning
./comply scan ./docs
./comply scan --format json ./site > results.json
./comply scan --fail-on error ./src

# Rule management
./comply rules list
./comply rules show wcag21.text-alt
./comply rules validate ./custom-rules.yaml
```

## Configuration

### comply.yaml

```yaml
scanner:
  parallel: true
  max_workers: 4
  timeout: 30s
  
rules:
  include:
    - wcag21
    - section508
  exclude:
    - wcag21.bypass-blocks  # Custom skip implemented
  severity_threshold: warning
  
output:
  format: html
  template: default
  
paths:
  include:
    - "./src/**/*.{html,vue,tsx}"
    - "./docs/**/*.md"
  exclude:
    - "**/node_modules/**"
    - "**/.git/**"
    - "**/dist/**"
```

## Accessibility Standards

### Supported Standards

| Standard | Version | Rules | Status |
|----------|---------|-------|--------|
| WCAG | 2.1 Level A/AA | 50+ | ✅ Active |
| WCAG | 2.2 | 60+ | 🔄 In Progress |
| Section 508 | 2017 Refresh | 45 | ✅ Active |
| EN 301 549 | v3.2.1 | 55 | 📋 Planned |

### Rule Categories

- **Perceivable**: Text alternatives, captions, color, resize
- **Operable**: Keyboard, timing, seizures, navigation
- **Understandable**: Readable, predictable, input assistance
- **Robust**: Compatible, name/role/value

## Troubleshooting

### Scanner performance issues

```bash
# Profile scan time
./comply scan --profile ./docs

# Reduce workers
./comply scan --workers 2 ./large-site

# Scan single file
./comply scan ./src/components/Button.tsx
```

### False positives

```bash
# Disable specific rule
./comply scan --disable wcag21.color-contrast ./site

# Add inline ignore
<!-- atoms-tech-disable wcag21.text-alt -->
<img src="decorative.jpg">
<!-- atoms-tech-enable -->
```

### Web UI not loading

```bash
# Check Node version (requires 18+)
node --version

# Clear cache
rm -rf web/node_modules web/.vite
npm install

# Check port availability
lsof -i :5173
```

## Integration Examples

### CI/CD Pipeline

```yaml
# .github/workflows/a11y.yml
name: Accessibility Check
on: [push, pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Run Atoms.Tech Scanner
        run: |
          ./comply-v1.6.0-linux-amd64 scan \
            --fail-on error \
            --format sarif \
            ./src
```

### Pre-commit Hook

```yaml
# .pre-commit-config.yaml
repos:
  - repo: local
    hooks:
      - id: atoms-tech
        name: Atoms.Tech Accessibility
        entry: ./comply-v1.6.0-linux-amd64 scan
        language: system
        files: '\.(html|vue|tsx|md)$'
```

## Resources

- [WCAG 2.1 Specification](https://www.w3.org/WAI/WCAG21/quickref/)
- [Section 508 Standards](https://www.access-board.gov/ict/)
- [Rust Documentation](https://doc.rust-lang.org/)
- [Phenotype Registry](https://github.com/KooshaPari/phenotype-registry)

## Agent Notes

**Critical Implementation Details:**
- WASM bindings must handle async operations carefully
- Color contrast requires accurate color space conversion
- Dynamic content needs mutation observers
- Rules must be deterministic and reproducible

**Known Gotchas:**
- Shadow DOM requires special handling
- CSS-in-JS makes style extraction difficult
- Third-party iframes can't be scanned
- Single-page apps need route change detection

**Testing Strategy:**
- Unit tests for each rule
- Integration tests with real websites
- Snapshot testing for output formats
- Benchmark tests for performance
