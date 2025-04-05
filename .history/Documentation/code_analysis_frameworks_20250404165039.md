# Code Analysis Frameworks for Large Context Windows

This document outlines frameworks for analyzing code across large codebases, specifically designed to leverage the capabilities of large context window models like Gemini 2.0 Flash (2M tokens).

## Framework 1: Context-Rich Dependency Analysis

**Objective:** Understand the intricate dependencies within a large codebase.

**Steps:**

1.  **Initial Scoping:** Use `list_files` recursively on key directories (e.g., `src/`, `lib/`) to get a high-level overview of the project structure.
2.  **Identify Core Modules:** Based on file/directory names and initial understanding, identify potential core modules or components.
3.  **Targeted Definition Listing:** Use `list_code_definition_names` on specific files or directories identified in step 2 to map out key functions, classes, and methods.
4.  **Deep Dive with `read_file`:** Load the content of identified core files into the context window using `read_file`. Leverage the large context window to load multiple related files simultaneously.
5.  **Dependency Mapping Prompt:** Prompt the model to analyze the loaded code and identify dependencies:
    *   "Analyze the provided code from files [file1.ts, file2.js, ...]. Map the dependencies between functions and classes within these files. Identify any external library dependencies."
    *   "Trace the call graph starting from function `X` in `file1.ts`. Identify all functions/methods called directly or indirectly within the provided context."
6.  **Cross-File Analysis with `search_files`:** Use `search_files` with regex patterns to find usages of specific functions, classes, or variables across the entire codebase (or relevant subdirectories).
    *   Example Regex: `(ClassName\.methodName|functionName)\(` to find call sites.
7.  **Iterative Refinement:** Based on the analysis, load additional relevant files into the context and repeat steps 5 and 6 to build a comprehensive dependency graph. Utilize `memorymesh` to store discovered relationships for persistent knowledge.

**Leveraging Large Context:**

*   Load multiple related files (e.g., a module and its primary consumers) simultaneously for holistic analysis.
*   Analyze complex call chains that span several files without losing context.
*   Provide the model with broader code sections when asking for dependency analysis, leading to more accurate results.

## Framework 2: Pattern Identification and Refactoring Opportunities

**Objective:** Identify recurring code patterns, anti-patterns, and potential refactoring opportunities across the codebase.

**Steps:**

1.  **Broad Code Scan:** Use `search_files` with regex patterns targeting known anti-patterns or specific code structures (e.g., deeply nested loops, large functions, specific library usage).
    *   Example Regex for large functions (heuristic): `function\s+\w+\([^)]*\)\s*\{[\s\S]{1000,}\}` (adjust line count as needed).
2.  **Contextual Review:** Load files containing potential issues identified in step 1 into the context window using `read_file`. Load multiple instances of a suspected pattern together.
3.  **Pattern Analysis Prompt:** Prompt the model to analyze the loaded code for patterns and suggest improvements:
    *   "Analyze the code snippets from [fileA.py, fileB.py]. Identify recurring patterns or duplicated logic. Suggest ways to refactor this into a reusable function/class."
