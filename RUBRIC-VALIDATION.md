# Read-only rubric validation

Run `python3 cluster4_validate_rubric.py <corpus-root>` against a local audit corpus.
The command emits aggregate counts and SHA-256 fingerprints, never source titles,
criterion identifiers, evidence paths, chat text, or exception details.

Exit codes: 0 = checks pass, 1 = acceptance checks fail, 2 = unreadable/invalid input.
Run synthetic qualification controls with
`python3 -m unittest -v test_cluster4_validate_rubric.py`.

Checks cover ID uniqueness, declared row/domain counts, fields and constraints in
the supplied criterion schema, evidence ID multiplicity, filesystem containment,
file versus directory anchors, fallback markers, summary consistency, and source
hash stability. The schema evaluator supports only the constructs in the corpus
schema (required, properties, type, enum, pattern, minLength, minimum, maximum,
additionalProperties=false); it is not a general JSON Schema implementation.

A path within the corpus is required for this acceptance gate. Outside paths need
separate provenance approval; rejection does not prove those paths are missing.
An existing file is an evidence candidate, not proof that it supports a criterion.
Directory and fallback anchors remain discovery references. No URL is fetched,
no application is executed, and no source artifact is changed.

The precursor is inspected under the normalized schema for comparison. Its schema
failures are diagnostic and do not independently determine normalized acceptance.
Declared input counts and matching titles establish compatible lineage, not an
independent proof of the historical deduplication algorithm or semantic equivalence.
