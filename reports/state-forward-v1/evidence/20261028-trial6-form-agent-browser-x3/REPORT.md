# Public benchmark results

No fabricated values. DOM-only TodoMVC success is separate from the requested localStorage requirement. Candidate execution modes differ.

| Candidate | Task | Attempts | Strict verified | UI verified | Failed / unmet / blocked | Median wall s | Qualified RAM p95 / peak MiB |
|---|---|---:|---:|---:|---|---:|---|
| agent-browser | form | 3 | 3/3 | 3/3 | 0/0/0 | 56.93 | 308.6 / 430.2 |
| agent-browser | todos | 0 | 0/0 | 0/0 | 0/0/0 | — | unqualified |
| agent-browser | login | 0 | 0/0 | 0/0 | 0/0/0 | — | unqualified |
| agent-browser | dynamic | 0 | 0/0 | 0/0 | 0/0/0 | — | unqualified |
| agent-browser | file_iframe | 0 | 0/0 | 0/0 | 0/0/0 | — | unqualified |

Fault scenarios and recovery are in fault-results.json; they are excluded from baseline completion denominators. RAM p95 is the maximum run p95; peak uses memory.peak where available. Shared model service and controller-verifier overhead are excluded, not zero. No CAPTCHA benchmark or production ranking follows from this suite.
