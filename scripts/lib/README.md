# Parpoura/scripts/lib

Shared shell utility functions for Parpoura scripts.

## Overview

This library provides a collection of shell utility functions used across Parpoura scripts for logging, path resolution, file existence checks, JSON/YAML parsing, and error handling.

## Usage

```bash
# Source the library in your script
source "$(dirname "${BASH_SOURCE[0]}")/lib/common.sh"

# Use the functions
log_info "Starting process..."
log_debug "Debug information"
log_success "Operation completed"
log_warn "Warning: something might be off"
log_error "Operation failed"

# Get project root
ROOT=$(get_project_root)

# Check if spec exists
if spec_exists "$SPEC_FILE"; then
  log_success "Spec file found"
fi

# Assert file/directory exists
assert_file_exists "$CONFIG_FILE" || exit 1

# Parse JSON
JSON=$(json_read_file "config.json")
NAME=$(json_extract ".metadata.name" "config.json")

# Require a command
require_command "jq" "brew install jq"

# Retry a failing command
retry 3 2 some_unreliable_command
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DEBUG` | `0` | Set to `1` to enable debug logging |

## Functions

### Logging

| Function | Description |
|----------|-------------|
| `log_info` | Log informational message |
| `log_debug` | Log debug message (only when DEBUG=1) |
| `log_success` | Log success message |
| `log_warn` | Log warning message |
| `log_error` | Log error message |

All logging functions output to stderr (`>&2`).

### Path Utilities

| Function | Description |
|----------|-------------|
| `get_project_root` | Returns the git repository root or current directory |
| `resolve_path` | Resolves a path to its absolute form |
| `get_dirname` | Returns the directory containing a file |

### File Existence Utilities

| Function | Description |
|----------|-------------|
| `spec_exists` | Checks if a spec file exists at the given path |
| `dir_exists` | Checks if a directory exists |
| `file_exists` | Checks if a file exists (any type) |
| `is_readable` | Checks if a file is readable |
| `is_writable` | Checks if a file is writable |
| `is_regular_file` | Checks if a path is a regular file |
| `assert_file_exists` | Asserts a file exists, logs error and returns 1 if not |
| `assert_dir_exists` | Asserts a directory exists, logs error and returns 1 if not |

### JSON Parsing Utilities

| Function | Description |
|----------|-------------|
| `json_get` | Extract a value from JSON string by key path (e.g., `.metadata.name`) |
| `json_has_key` | Check if a JSON key exists in a string |
| `json_read_file` | Read and validate JSON from a file |
| `json_extract` | Extract a value from JSON file using jq |
| `json_pretty` | Pretty-print JSON to stdout |
| `json_validate` | Validate if a string is valid JSON |

> **Note:** Functions prefer `jq` when available, with fallbacks for basic operations.

### YAML Parsing Utilities

| Function | Description |
|----------|-------------|
| `yaml_read_file` | Read YAML from a file |
| `yaml_extract` | Extract a value from YAML file |
| `yaml_validate` | Validate if a file is valid YAML |

> **Note:** Functions prefer `yq` when available, falling back to `python3` with PyYAML.

### Error Handling Wrappers

| Function | Description |
|----------|-------------|
| `run_and_capture` | Run a command and capture its exit code |
| `run_or_die` | Run a command, log on failure |
| `require_command` | Require a command to be available, exit if not |
| `retry` | Retry a command N times with delay (usage: `retry MAX_ATTEMPTS DELAY cmd args...`) |
| `on_error` | Run a command with error callback |
| `silent_run` | Suppress output but capture exit code |

## Files

- `common.sh` - All utility functions
