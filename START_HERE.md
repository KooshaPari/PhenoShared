# Shopping Home — current complete agent kit

**Distribution: SH-KIT-2026.10.05.2** · Same **SPEC-1.3.0 / DROP-1.3.0 / BC-1.0.0** · Additive **AH-1.0.0 execution addendum / AG-1.0.0 iteration harness**.

## For the owner

This is the full project handoff, not a finished shopping-monitoring service. The product is your Shopping Home: reduce the work of checking the wider retail market, without substituting false confidence or more browsing. Basket is the working brand.

Give your agent this entire kit and `operations/AGENT_START_PROMPT.md`. Give a technical reviewer the integrated specification, execution addendum and generated evidence. Your job is to decide desired behavior and provide shopping-grade feedback, not diagnose security, queues or parsing.

Only `deliverables/Shopping_Home_DROP-1.3.0.zip` is a website upload. Do not upload the complete kit, project controls or private documents to a public host. The Drop is unchanged: browser-local preview, dated real-source references, no real accounts, background monitoring, email, private-code storage, universal comparison or purchasing. Live source endpoints remain disabled by default. No external accounts or approvals were created by this update.

The next milestone is a **supervised founder alpha**: actual Apple-device capture, an authenticated persistent watch, two qualified exact-variant source paths, and a correct real notification while the browser is closed. Test the search-fatigue thesis separately with real named merchant offers; a perfect wishlist alone would not prove it.

## For implementation agents

Read `AGENTS.md` first. Then run:

```sh
python3 tools/agent_check.py doctor
python3 tools/agent_check.py run --tier fast
python3 tools/agent_check.py plan --packet P01
```

The wrappers do not install dependencies or access merchants. They compile and test in a temporary copy, preserving the shipped Drop and historical evidence. Missing tools, unimplemented service drivers and failed gates are explicit nonzero results.

## Reading and file map

| Need | Authoritative current entry |
|---|---|
| Overall venture/system | `Shopping_Home_SPEC-1.3.0.pdf` and `specification/docs/specification.md` |
| This agent-iteration update | `Shopping_Home_Agent_Execution_Addendum_AH-1.0.0.pdf` and `docs/AGENT_EXECUTION_ADDENDUM.md` |
| Full 228-row trace | `agent/traceability_matrix.csv` or `.json` |
| Ready tests and known gaps | `agent/test_catalog.json`, `agent/alpha_scenarios.json`, `agent/contract_decisions.json` |
| P01–P12 and parallel D01 | `agent/work_packets.json` and `agent/packets/` |
| Fast/current evidence | New `.agent-runs/<unique-run>/result.json`; packaged audit under `evidence/agent-handoff/` |
| Existing release grader | `grader/run.py`; see protected profile rules, not a local test shortcut |
| Three active knowledge files | `knowledge/current/`; original generated views are retained as inherited material |
| Exact version lineage | `release/current.json`, `docs/VERSION_ADDENDUM.md`, `history/parent_manifest.json` |

**Two contract issues are intentionally visible:** notes and manual titles have inconsistent write/response length limits. They need a reviewed round-trip decision. The old locked OpenAPI is not silently rewritten. Ordinary short-input work may continue; affected boundary claims remain blocked.

All current result counts describe bounded evidence. A finite test matrix is not every possible test, a complete security audit or proof of product-market fit. Project grading remains separate from shopper UI.
