# HarnessDesk Docket adapter

`records.json` is the canonical authoring input. Do not independently edit generated views or Master Kit record roles. This adapter is not an AgilePlus/Tracera registrar or product evaluator.

Dependencies: Python3, reportlab, jsonschema; Poppler for document rendering. Pin the actual upstream reference sources recorded in the docket before running validation.

```sh
python3 tools/assessment/lock_docket.py --records docs/state-forward-docket/2026-10-17/records.json --master /path/to/agent-lab-dossiers-v1.1 --sfd /path/to/state-forward-docket-v1
python3 tools/assessment/render_docket.py
python3 /path/to/agent-lab-dossiers-v1.1/core-v1.0/tools/pep.py summarize docs/state-forward-docket/2026-10-17
python3 /path/to/state-forward-docket-v1/tools/sfd.py validate docs/state-forward-docket/2026-10-17/snapshot.json
pdftoppm -png output/pdf/harnessdesk-state-forward-docket-20261017.pdf tmp/pdfs/page
```

The generated manifest pins all selected inputs, schema bytes, generator versions and output hashes; it excludes its own bytes and later publication receipts. PDF/temporary renders stay local. Record remote publication separately to avoid a self-referencing commit hash. Deterministic semantic input identity does not imply bit-identical PDF metadata timestamps.
