# Q5 + Q10: independent merchant-acquisition qualification

This is the requested five-curated-plus-ten-random engineering prototype/pilot, not the V1 product release or an MVP. Section 19, the cohort registry and V30 control its interpretation. Older C1/C2 configuration labels are retained only in historical trace records; they do not change the V1 allowlist.

## Cohort boundaries

F7 is the seven founder-selected retailer set. FS2 is the separate SKIMS/Schutz seed-product qualification. Neither is the unseen ten. Q5 contains five deliberately heterogeneous acquisition archetypes; its members may overlap previously studied stores, and that overlap must be disclosed. Q10 excludes Q5 and all F7, FS2 or other stores exposed to development, adapter repair or evaluation-label inspection. A new hostname for the same reviewed storefront is not a new unseen merchant.

Maintain an independent exposure register before drawing Q10. For every candidate, record a reviewed `storefront_group`, explicit `development_seen` true/false and an `exposure_evidence` reference identifying the reviewer, review date and exposure-register revision. F7/FS2 records and known aliases must be checked even if their eventual production qualification is still pending. Mark ambiguous exposure as requiring review rather than treating a blank field as unseen. The sampler refuses missing exposure fields; it checks the submitted assertions, not whether those assertions are true.

## Before running

Fill `frame.template.csv` with real candidates. Distinguish storefront and seller scope. A marketplace candidate declares whether it samples the operator, named sellers or both; it is not silently counted as several independent stores. Use one row per reviewed storefront group, consolidating domain aliases. The script rejects duplicate hostnames and group IDs; additional corporate/platform relationships remain explicit strata and evaluation limitations, not automatic assumptions of independence.

Preregister population eligibility against the service market and legal-retail boundary. Keep eligibility separate from exposure. Do not remove a candidate because it looks difficult to crawl, lacks an affiliate relationship, is blocked or fails a later test. Source permissions and access outcomes are recorded separately. Choose five curated archetypes: marketplace, large direct retailer, specialist, hosted-commerce/DTC, and weakly structured/custom independent store.

Freeze the candidate frame, exposure register, strata, reviewed alias mapping and seed before the first held-out attempt. An evaluator outside the adapter-authoring process retains expected outputs. Persist the normalized and raw frame hashes with the run's code, adapter and policy revisions.

```bash
python pilot/sample_merchants.py frame.csv \
  --curated C01,C02,C03,C04,C05 --seed 20261004 \
  --output pilot/frozen-sample.json
```

The seed is an example, not an already selected merchant cohort. The stratified round-robin draw is intentionally not a population-proportional survey. Report strata, inclusion rules, exposure exclusions and actual sample sizes. A helper run using synthetic `.invalid` domains verifies the sampler only.

## Acquisition and source observations

For each selected store record policy/access status, generic strategy, up to 40 available page cases, exact variant/seller/context, expected fields, extracted output, errors, runtime, browser/HTTP use, retained bytes, human intervention and repair cost. Keep unavailable stores and inaccessible pages visible in the all-sample results; separately report performance conditional on supported accessible cases. Do not call an HTTP response a successful exact-variant extraction.

Q-IDENTITY is a separate overlapping-product benchmark with positive pairs, hard negatives and cluster tests. The random merchant frame need not contain overlapping products. Q-AI separately tests an authorized external client. Neither benchmark enables cross-retailer matching, search or Genie in V1. The V1 founder workflows and ten-shopper beta have their own release and operating checks; their denominators are not pooled with Q10.

## After the first pass

Commit first-pass outputs before revealing expected answers to repair agents. Later generic improvements and bespoke adapters get separate runs and labels. A repaired store cannot retroactively become first-pass generic success. Record changes to labels with independent rationale. A new replacement or later unseen frame is a new experiment; prior failures remain part of the record.

## Deliverable and limitation

Deliver per-store/per-field outcomes, coverage denominators, source capabilities, cost and human effort, identity and AI benchmark links where separately run, required corrections and the exact qualification envelope. No live candidate frame was supplied and no real merchants were drawn or tested by this package. Q10 exposure claims require an independently maintained register before use.
