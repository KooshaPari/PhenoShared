# Candidate progress is not a released baseline

Use this directory for append-only implementation mappings, work summaries and proposed changes. Put actual run outputs in `.agent-runs/` and include their hashes. Do not overwrite the inherited trace matrix merely to show progress.

A candidate mapping includes requirement ID, implementation path/symbol, commit or source digest, test IDs, actual receipt paths/digests, scope, known exclusions and review state. A symbol in source proves only existence. A local test proves only its stated scenario. Whole-requirement and release status change only after applicable evidence and independent review.

At a reviewed release cut, regenerate the authoritative trace/knowledge documents and lock under a documented version change. A recent JSON file written by the implementer is not that approval.
