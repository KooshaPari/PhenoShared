# E01 — Source I06 attribution correction

Affected baseline: Basket Venture, Product and System Specification Rev1.1; I06, RC25, Section 23 and statements derived from the supposed project-file-limit screenshot.

**Original claim withdrawn:** the owner supplied a screenshot showing Basket near a 100-file project limit.

**Actual supplied content:** the screenshot explained a traceability chain from human intent, through formal specifications/requirements and grounding, to tests/verifiers and implementation, with a rubric for understanding technical and user-facing progress. It did not establish a file limit or inventory.

**Disposition:** remove the claimed screenshot evidence from the authority chain. The three-document package may remain as an optional distribution choice, not a requirement inferred from that image. No prior file or private project inventory was deleted or modified.

**Implemented response:** `src/trace.ts` records the original intent separately from the implementation interpretation, maps 39 original PRD requirement IDs to source pages, links selected code symbols and fixed verifiers, shows a content-addressed application revision and explicitly separates partial prototype behavior from live qualification. An `I06` correction is visible in Traceability.

**Remaining extent:** this is a focused implementation of traceability for the V1 prototype. It is not a replacement of the complete venture requirement graph, a semantic proof of all source intent, or a signed founder decision. Original PDF and archive bytes remain unchanged. Apply E01 when reading or regenerating those documents.
