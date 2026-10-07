# Review requests, not silent oracle edits

Create one request per changed meaning. Include ID, category, original source/requirement, minimal failing counterexample, current behavior, proposed behavior, alternatives, affected contracts/tests/UI/data, migration, rollback, reviewer role and decision state. Default state is PROPOSED. An agent must not supply another person's approval.

Use `agent/contract_decisions.json` for the two known inherited length mismatches. Preserve failed evidence. When approved, issue the correct independently versioned specification/interface/oracle baseline before changing implementation. Do not recalculate a lock solely because the old lock fails.
