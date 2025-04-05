# Code Analysis Frameworks for Large Context Windows

This document outlines frameworks for analyzing code across large codebases, specifically designed to leverage the capabilities of large context window models like Gemini 2.0 Flash (2M tokens).

## Framework 1: Context-Rich Dependency Analysis

**Objective:** Understand the intricate dependencies within a large codebase.

**Steps:**

1.  **Initial Scoping:** Use `list_files` recursively on key directories (e.g., `src/`, `lib/`) to get a high-level overview of the project structure.
2.  **Identify Core Modules:** Based on file/directory names and initial understanding, identify potential core modules or components.
3.  **Targeted Definition Listing:** Use `list_code_definition_names` on specific files or directories identified in step 2 to map out key functions, classes, and methods.
