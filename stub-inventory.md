# Parpoura Stub Inventory

> Generated 2026-05-05. Scan: TODO/FIXME/stub/placeholder/NOT IMPLEMENTED in `.rs`, `.py`, `.ts`, `.tsx`, `.go` files.
> **Total: 6 entries across 2 files.**

## Category: Placeholder Comments — API Layer (5 entries)

These are documented placeholder comments explaining where a real implementation would go. They do not block builds or cause runtime errors.

| File | Line | Content |
|------|------|---------|
| `venture/api/main.py` | 587 | `# Placeholder - would query database` |
| `venture/api/main.py` | 597 | `# Placeholder - would query database` |
| `venture/api/main.py` | 607 | `# Placeholder - would query database` |
| `venture/api/main.py` | 698 | `# Placeholder — in production this queries the ledger DB via LedgerService` |
| `venture/api/main.py` | 735 | `# Placeholder — in production this delegates to LedgerService.verify_audit_chain()` |

## Category: SQL Comment Context (1 entry)

| File | Line | Content |
|------|------|---------|
| `venture/database.py` | 164 | `# PostgreSQL SET LOCAL does not support $1 parameter placeholders` |

**Note:** This is a technical SQL comment explaining why a PostgreSQL feature cannot use parameterized queries. Not a stub.

## Assessment

No build-breaking stubs found. The `venture/api/main.py` placeholders are documented architectural stubs for future ledger DB integration. No immediate action required.
