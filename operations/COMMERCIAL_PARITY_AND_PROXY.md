# Route augmentation and selective proxy — commercial operating contract

## What the platform may add

A route is a seller offer plus variant/quantity, geography, shipping/delivery, returns, warranty/service terms, eligible benefits and a defined purchase path. The service can recommend an existing route without taking funds. It can later augment a route with a separately contracted rebate or protection benefit. Only still later may it take a defined agent/reseller/merchant-of-record role. These are distinct businesses and different release gates.

E0 is neutral referral. E0A is an augmented merchant route. E1 prepares a cart. E2 submits an exactly approved purchase. E3 uses a bounded standing mandate. E4 is a specific approved proxy/resale route. A virtual card, affiliate link, legal label or browser click does not determine who is legally the seller or who must refund the consumer; actual contracts and funds flow do.

## Parity is a vector, not a price sticker

Compare delivered cash due, delivery deadline and confidence, return eligibility and shipping cost, refund timing, warranty coverage/provider, authorized-reseller status, purchase protection, user memberships and noncash benefits. An added reimbursement cannot make a late product arrive earlier. A platform's promise to pay for a defect does not recreate the manufacturer's warranty or authorized-dealer eligibility. “Equivalent” requires every hard user protection constraint to be met and material residual differences disclosed.

The baseline route and augmented route use the same identity/quantity/destination. A price-gap subsidy reduces actual cost only under its verified terms and settlement timing. A contingent later rebate is not a lower charge at checkout. A purchased gift-card balance is consumed value, not newly earned savings. Existing member benefits may not survive platform-account ordering. The recommendation must preserve a non-affiliate winner and required portal/coupon route; no hidden attribution overwrite is allowed.

## Underwriting and protection gates

The internal term Route Protection does not avoid regulation. Whether a product is insurance, a service contract, warranty, promotional guarantee or other consumer obligation depends on its substance, parties and jurisdiction. California's protection-plan guidance illustrates that consumer-product service contracts can have registration and oversight requirements. Qualified counsel and the actual licensed/registered partner determine the applicable role before a plan is offered. Do not independently create a pooled “insurance reserve” and assume a new name makes it lawful. [S57, S58]

A protection record must specify covered event, exclusions, eligible route, duration, customer evidence, claim deadline, adjudication authority, payout cap/timing, appeals, complaints, fraud controls, recourse, provider solvency/backup, and the exact customer terms accepted. Support and refund capacity must exist before launch. The UX cannot promise a return guarantee without a way to receive a claim, obtain evidence, resolve it, pay the result and handle a dispute.

## Economics and solvency

For each proposed augmentation calculate net expected commission or merchant funding after reversals; immediate subsidy; payout frequency/severity with credible data; correlated-event stress (major shipment disruption or product recall); partner premium/fees; claims handling and support; fraud; financing timing; refunds/chargebacks; tax/accounting and fixed operating costs. No plausible-looking loss rate from a chat example becomes the reserve basis.

Model at least baseline, reversal-heavy and correlated-loss cases. Store settlement lag and reserve cash separately from accounting contribution. A positive expected margin does not ensure cash is available when claims are due. Limit aggregate exposure by merchant, product family, shipping region and benefit type. Stop offering new guarantees when funding/provider limits are reached; continue honoring already issued obligations through the contracted process.

## Execution and post-purchase state

`DRAFT → QUALIFIED_ROUTE → QUOTED → APPROVED → RESERVED → SUBMITTING → CONFIRMED`. An uncertain external result moves to `OUTCOME_UNKNOWN`, retains spend reservation and blocks repeat submission. Reconcile merchant order and payment evidence; only then choose a new authorized action. Cancellation is a separate merchant request; a refused return is not a rollback of a database row.

Claims use `RECEIVED → EVIDENCE_NEEDED → ELIGIBILITY_REVIEW → APPROVED/DENIED → PAYOUT_PENDING → PAID/FAILED → APPEALED/CLOSED`. Every transition has a deadline, accountable party and receipt. Price adjustments, affiliate reversals, rewards, payment refunds and claim payouts remain separate ledgers. The user must never be bounced between a bot, merchant and provider without an owner and case record.

For an E4 route, review shipping representations and delay/refund obligations before accepting an order; FTC guidance requires a reasonable basis for shipping promises and a proper delay/cancellation/refund process. Do not assume “we only proxy” removes the obligation. International tax, resale restrictions, warranty transfer, sanctions/restricted goods, payment licensing and geographic consumer-law duties are release-specific legal dependencies. [S59]

## Hard default

E0A and E2–E4 are disabled in this kit. No coupons are auto-applied, no user payment is taken, no return/warranty protection is sold, no claim reserve is asserted funded and no merchant account is used to purchase. The architecture retains these capabilities with concrete interfaces and gates so they do not become a surprise future redesign.
