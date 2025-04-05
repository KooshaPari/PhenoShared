# Knowledge Management Strategies for Large Context Windows

Leveraging large context windows (e.g., 2M tokens) requires effective strategies for managing the vast amount of information that can be loaded. This document outlines patterns for efficient knowledge retrieval and application within such contexts.

## Core Principles

1.  **Structured Context:** Don't just dump information. Organize the context logically using clear headings, separators, and file identifiers to help the model navigate and locate relevant information.
2.  **Prioritization:** Load the most critical information first (e.g., core logic, interfaces, task description) followed by supporting details.
3.  **Summarization and Abstraction:** Use the model itself or pre-processing steps to summarize large code sections or documents before loading them, especially if the full detail isn't immediately necessary.
4.  **Persistent Knowledge:** Utilize tools like `memorymesh` to store key findings, summaries, decisions, and architectural details persistently, reducing the need to reload or re-derive the same information repeatedly.
