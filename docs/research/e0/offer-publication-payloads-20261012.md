# Two service publication payloads — 2026-10-12 UTC / 2026-10-11 Los Angeles

Reviewable listing copy, adapted from PR287's concrete-service-offer-pack-20261009.md. No account was created, draft saved in a platform, service published, client contacted, or fee incurred. Account state remains uninspected. Prices remain pilot hypotheses. Neither fixture establishes unseen-input accuracy or delivery throughput.

## Route decision from current official guidance

| Route | Requirements and cost relevant to these pilots | Decision |
|---|---|---|
| Contra | Services support a name, cover, description, role/tool tags, examples and one-time pricing. Unpublished saving is available. Discoverability onboarding separately lists four work pieces, cover, rate, social link and wallet verification. Free-plan transactions below $500 carry a $15 platform fee; processing/payout charges differ. | Prepare catalog service; do not assume a published service equals discoverability or verified payment access. |
| PeoplePerHour | Offers must be self-contained, fixed-price, distinct services, delivered within five days after requirements. AI-led delivery must be disclosed; no contact details or external-details redirects in the offer. Initial buyer billing below £250 incurs 20% freelancer commission excluding VAT. | Prepare extraction offer with four-day delivery candidate and an internal capacity gate. |
| Fiverr | Desktop seller onboarding; package delivery, price and revision count; description up to 1,200 characters; owned gallery image; tax, email, phone and personal/business verification before publishing. Earnings are 80% of purchase price. AI policy says assistance must support the freelancer's own skill and effort. | Owner-supervised fallback, not a validated owner-free execution route. Do not create an autonomous-agent listing while treating AI permission as permission to replace the freelancer. |

Sources: [Contra services](https://help.contra.com/en/articles/9322412-how-to-add-services-to-your-contra-profile), [Contra profile onboarding](https://help.contra.com/en/articles/9322381-onboarding-and-completing-your-profile), [Contra fees](https://help.contra.com/en/articles/9322934-fees-overview), [PPH Offers](https://support.peopleperhour.com/hc/en-us/articles/205218167-Offers-Policies), [PPH commission](https://support.peopleperhour.com/hc/en-us/articles/205218337-Freelancer-commission-fees), [Fiverr creation](https://help.fiverr.com/hc/en-us/articles/360010451397-Creating-a-Gig), [Fiverr earnings](https://help.fiverr.com/hc/en-us/articles/9234443621137-Your-earnings-page), [Fiverr AI](https://help.fiverr.com/hc/en-us/articles/37554976380177-Using-AI-on-Fiverr-Guidelines-for-freelancers-and-clients). Checked 2026-10-12 UTC. These rules describe routes; eligibility for this account has not been established.

## Payload 1 — Contra catalog audit

**Service name:** Product catalog audit for 20 supplied listings

**Price mode:** One-time, USD 75. No subscription, recurring commitment or extra service.

**Suggested role tags:** Data Analyst; Ecommerce Specialist, if present in the native picker and accurate for this bounded service. **Tool tags:** CSV; JSON, only if accepted by picker. Do not invent tool credentials to fill unavailable tags. **Industry:** Ecommerce.

### Exact description

Check a small product catalog against the facts you already trust. I will compare up to 20 product or variant records against your supplied authoritative specifications across up to eight agreed fields.

You receive a CSV discrepancy table, source references, proposed factual corrections and an exception log. Every record is accounted for, including duplicates and records missing from either input. An unresolved conflict stays flagged; I do not invent product specifications.

The service includes one correction round against the original sources and field definitions. Store publishing, SEO copywriting, image licensing, platform configuration and new factual research are outside this package.

This workflow uses AI-assisted comparison and structured checks. Sources and proposed corrections are reviewed against your supplied facts. Before work starts, we confirm that the tools and data handling are acceptable to you. Demonstrations are synthetic, not previous customer work. If you require entirely non-AI work, this service is not a fit.

Allow three business days after complete inputs and a confirmed start date. Please send a non-sensitive sample and the eight fields first so I can confirm fit and capacity before we contract.

### Buyer inputs

1. Listing export with stable product/variant identifiers; up to 20 records. Export preferred to live URLs because it preserves the reviewed version.
2. Authoritative specification file, reference version/date and a source-to-listing mapping.
3. Up to eight fields plus units, currency, variant and duplicate rules. Each variant counts as one record.
4. Required output format, handling permissions and AI-tool permission. No store credentials needed.

### Acceptance and revision wording

All contracted identifiers must appear in the coverage table. Every proposed factual change must cite a supplied source. Blank or conflicting reference facts must be marked unresolved. Original files stay unchanged. One consolidated correction round addresses deviations from this agreed rubric; new listings, source versions or fields require a separately agreed scope. Seller errors in the contracted deliverable remain seller errors and are not converted into paid extras.

### Proof and cover

Use [existing synthetic catalog audit](https://github.com/KooshaPari/zz-pause-inc-Parpoura/blob/research/e0-buyer-led-validation-20261008/docs/research/e0/catalog-audit-demonstration-20261009.md). It shows eight source rows, a duplicate masking a missing SKU, wrong units, conflicting water-resistance claims and currency uncertainty. It is smaller than the offered 20-record scope.

Cover brief: original screenshot or typeset crop showing CAT-002's 750 L / 750 mL comparison and the duplicate/missing identifier finding; heading “Product facts checked against supplied sources”; visible label “Synthetic demonstration”. No client logos, testimonials or percent-accuracy claim. Original cover source now prepared at docs/assets/e0/catalog-audit-cover.svg; render a platform-supported raster and inspect it before upload. On-platform project must be labeled as a demonstration when linked in Contra's example-project field.

### Remaining actions

**Agent-completable before publication:** time a 20-record/eight-field run with separately authored input and independent expected findings; render the owned cover; load fields into an unpublished native preview once access exists; inspect platform fee allocation and full buyer checkout price. Three-business-day copy is a proposed service promise, not a capacity claim established by this draft.

**Account-only checks/actions:** establish whether an existing Contra account is available; owner sign-in or authorized connection; verify Independent profile status, seller location and truthful required profile fields; wallet “Add account” redirects to Persona for personal/ID/payment data; configure an owner-selected USD payout method. Owner must personally complete any ID/selfie/tax step the provider demands. Current guidance calls for four work pieces for discoverability; do not fabricate projects or treat four screenshots of one fixture as four independent past engagements. Confirm the actual checklist and rate field in the account. Publish only after exact native preview and capacity are reviewable.

## Payload 2 — PeoplePerHour document extraction

**Offer title:** Extract 10 document pages into traceable structured records

**Total package price:** USD 50 if the account supports USD. Do not silently substitute £50. The displayed package total must satisfy PPH's inclusive-price rule; applicable VAT, account currency and withdrawal charges require native verification.

**Delivery candidate:** Four calendar days after complete buyer requirements in WorkStream. No rush add-on. This is within the published five-day Offer maximum, but requires a timed capacity check before publication.

### Exact description

Turn up to 10 readable, typed document pages into a structured dataset you can check against the originals. This package covers up to 40 record occurrences and up to 10 agreed fields per record, in one agreed schema. Each occurrence counts separately, including duplicates.

You receive a UTF-8 CSV or JSON file, a page-and-record reference map and an exception log. Missing, ambiguous and conflicting values are flagged. Printed values are preserved unless we agree normalization rules for dates, numbers, currencies or units. Original documents remain unchanged.

Delivery is within four days after complete requirements. One consolidated correction round against the agreed schema and original pages is included. New pages, new fields or changed source documents require a separate agreed scope. Seller errors in the contracted deliverable are corrected as seller errors.

This is an AI-assisted extraction service: AI may generate much of the first-pass output, followed by source reconciliation and exception review. Tool and data-handling permission are confirmed before work starts. Demonstrations are synthetic, not prior customer work. This offer does not fit a requirement for entirely non-AI work.

Not included: difficult scans, handwriting interpretation, bank access, medical or legal conclusions, certified accounting, identity documents, or sensitive information without an agreed handling arrangement. No percentage-accuracy or OCR guarantee is claimed.

Send one representative non-sensitive page and your field definitions before purchase if readability or record density is uncertain. The purchased output includes every in-scope occurrence and source reference; unresolved facts stay explicit rather than guessed.

### Required buyer questions

1. Attach the full source packet and confirm it has no more than 10 readable typed pages and 40 record occurrences. Supply a representative page and tell us the document language; feasibility is confirmed before purchase.
2. Provide up to 10 field definitions, expected record boundaries and either CSV or JSON as the output choice.
3. Specify date/number locale, currencies, units, duplicate handling and correction precedence. If unspecified, source text is retained and ambiguity flagged.
4. Confirm your rights to the supplied documents and permitted AI tools/data handling. Do not send credentials or identity documents.

### Acceptance rubric

Every in-scope record occurrence has a page/row locator; extracted raw values preserve what the source prints; absent values stay empty with reasons; duplicate occurrences are retained unless a rule is agreed; conflicts have cited exceptions. Counts are reconciled to the input. Numeric totals are reconciled only where units/currencies and source totals make that meaningful. If CSV cells can be interpreted as formulas, the delivery includes import guidance and an agreed separate safe viewing derivative rather than quietly altering raw evidence.

### Proof and gallery

Internal evidence: [10-page synthetic extraction review](https://github.com/KooshaPari/zz-pause-inc-Parpoura/blob/research/e0-buyer-led-validation-20261008/experiments/e0/proofs/non-swe-document-extraction-20261009/batch-calibration/review.md), with 40 records, six fields and 13 planted exceptions. Its separately parsed comparison checked 240 raw fields, but sources and outputs were authored together. This is internal consistency, not independent extraction accuracy or throughput.

Upload a distinct owned image showing one fictional source row, its structured row and matching exception. Heading: “Document records with source references”; visible label: “Synthetic demonstration”. No external URL belongs in the Offer copy and no buyer must leave PPH to discover its full scope. A compact on-platform sample should show the provenance and exception shape; do not publish the GitHub link as an external-detail redirect. Extraction gallery remains pending; do not reuse catalog cover as extraction evidence.

### Remaining actions

**Agent-completable before publication:** perform a timed extraction on separately supplied/independently authored typed pages with withheld ground truth; measure scoping, extraction, review and one correction; prepare image/sample; verify category and any moderation fields; inspect exact inclusive displayed price and fee estimate.

**Account-only checks/actions:** inspect an existing PPH account or obtain owner sign-in; establish freelancer approval, account currency, exact required identity/tax/payout checks and usable withdrawal destination. Account state and eligibility are unknown. Owner personally completes any credential/ID/selfie/tax/payment-only step required. Confirm the Offer's exact native preview and four-day capacity before publishing. No paid fast-track application, promoted listing or extra credit purchase is assumed.

## Economics and publication readiness

| Payload | Gross test price | Conservative fee allowance | Contribution before acquisition, tax and owner labor | Effort hypothesis, not benchmark |
|---|---:|---:|---:|---|
| Contra catalog | $75 | $15 platform fee reserved pending fee-payer preview; $5 variable delivery cost | $55 if seller bears the $15; payout fees can reduce this | 2–4 hours → $13.75–27.50/hour; free-plan checkout friction can hurt conversion even if buyer pays fee |
| PPH extraction | $50 | 20% commission plus $5 delivery cost; VAT/payout unknown | $35 before any fee VAT or payout charge | 1.5–3 hours → $11.67–23.33/hour before acquisition and owner labor |

These planning ranges are not earned revenue or measured capability. Contra's fee overview states transaction tiers but does not clearly assign the platform fee to buyer or seller in the opened text; keep the conservative reserve until checkout resolves it. Neither payload is ready to publish until the independent timed run, compliant gallery and actual account preview exist. Samples and fully specified drafts are concrete progress; available paid distribution and repeat purchases remain unproven.
