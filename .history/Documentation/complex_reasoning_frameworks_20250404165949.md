# Frameworks for Complex Reasoning in Large Context Windows

Large context windows (e.g., 2M tokens) enable models to perform more complex reasoning tasks by holding vast amounts of related information simultaneously. However, guiding the model effectively through multi-step reasoning processes is crucial. This document outlines frameworks for structuring prompts and interactions to facilitate complex reasoning.

## Core Principles

1.  **Decomposition:** Break down complex problems into smaller, manageable sub-problems or reasoning steps.
2.  **Explicit Steps:** Clearly instruct the model on the sequence of steps to follow for analysis or problem-solving.
3.  **Information Synthesis:** Guide the model to explicitly synthesize information from different parts of the context to draw conclusions or make decisions.
4.  **Hypothesis Generation and Testing:** Encourage the model to generate hypotheses based on the context and then verify them against other information within the same context.
5.  **Chain-of-Thought (CoT) / Step-by-Step Reasoning:** Explicitly ask the model to "think step-by-step" or outline its reasoning process, making its internal state more transparent and allowing for easier debugging or correction.

## Framework Examples

### 1. Sequential Step-by-Step Analysis

*   **Goal:** Guide the model through a predefined sequence of analytical steps.
*   **Strategy:** Provide the full context and then explicitly list the steps the model should take in order. Each step should build upon the previous one.
*   **Prompt Template:**

```
**Task:** Analyze the performance impact of adding a new caching layer (`src/cache/redis_cache.py`) on the product recommendation engine (`src/recommendations/engine.py`).

**Context:** [Load `redis_cache.py`, `engine.py`, relevant data models, configuration files, and potentially some sample usage code or test cases]

**Reasoning Steps:**

1.  **Identify Integration Points:** Analyze `engine.py` to find where the caching layer (`redis_cache.py`) would be integrated (e.g., before database calls, after computation).
2.  **Analyze Cache Logic:** Examine `redis_cache.py`. What data structures does it use? What are the cache key strategies? What are the potential cache hit/miss scenarios?
3.  **Estimate Performance Gains (Cache Hits):** Based on the integration points and cache logic, estimate the potential time saved during cache hits (e.g., avoiding database queries or complex computations identified in `engine.py`).
4.  **Estimate Performance Overhead (Cache Misses):** Estimate the overhead introduced by the cache layer during cache misses (e.g., cache lookup time, data serialization/deserialization).
5.  **Analyze Potential Issues:** Consider potential issues like cache invalidation, data staleness, memory usage of the cache, and increased complexity based on the provided code.
6.  **Synthesize Findings:** Summarize the overall expected performance impact (latency reduction, throughput changes) and list key trade-offs or potential risks.

Please perform this analysis step-by-step, clearly labeling the output for each step.
```

### 2. Hypothesis-Driven Debugging

*   **Goal:** Diagnose a bug or unexpected behavior using a structured hypothesis testing approach.
*   **Strategy:** Provide code context, bug description, and relevant logs. Ask the model to generate potential hypotheses, then devise ways to test them against the provided context.
*   **Prompt Template:**

```
**Bug Description:** Users are reporting intermittent '500 Internal Server Error' when updating their profile information. The error seems to occur most often during peak hours.

**Context:** [Load `user_profile_controller.py`, `user_service.py`, `database_connector.py`, relevant deployment configuration (e.g., number of replicas), and error log snippets showing the 500 errors and surrounding logs]

**Reasoning Framework:**

1.  **Initial Analysis:** Briefly analyze the error logs and the code flow for profile updates (`user_profile_controller.py`, `user_service.py`).
2.  **Generate Hypotheses:** Based on the initial analysis and the intermittent/peak-hour nature of the bug, list 3-5 plausible hypotheses for the root cause (e.g., database connection pool exhaustion, race condition in `user_service.py`, downstream service timeout, resource limits in deployment).
3.  **Test Hypotheses against Context:** For each hypothesis, explain how you would test it *using only the information provided in the context*.
    *   Example (for DB pool exhaustion): "Check `database_connector.py` for pool size settings. Correlate error timestamps in logs with potential peak load indicators (if any). Look for specific database connection errors in the logs."
    *   Example (for race condition): "Examine `user_service.py` for shared state modifications without proper locking mechanisms during the profile update process."
4.  **Evaluate Hypotheses:** Based on the tests in step 3, evaluate the likelihood of each hypothesis. Which one(s) are most strongly supported by the context?
5.  **Suggest Next Steps:** Recommend specific code sections to investigate further or additional logging/monitoring to add to confirm the most likely hypothesis.

Follow this framework step-by-step in your response.
```

### 3. Comparative Analysis

*   **Goal:** Compare and contrast different implementations, libraries, or architectural approaches found within the context.
*   **Strategy:** Load the code for the different approaches into the context. Provide clear criteria for comparison.
*   **Prompt Template:**

```
**Task:** Compare the two different approaches used for handling asynchronous tasks found in the codebase:
    A) The custom `AsyncTaskProcessor` class in `src/utils/async_processor.py`.
    B) The usage of the 'Celery' library in `src/workers/celery_tasks.py`.

