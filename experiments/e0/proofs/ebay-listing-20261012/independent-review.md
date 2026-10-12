# Independent semantic review — fictional listing proof

Reviewed 2026-10-12. Read frozen `facts.json` before inspecting `drafts.json` or the validator. This is a local, fictional demonstration, not a review of actual products, photos, seller authority, or live eBay listings.

## Verdict

**Pass for faithful local draft transformation; not ready for publication.** All ten source items have exactly one matching output. No invented condition, functionality, completeness, dimensions, brand, price, shipping, or photography claim was found. No factual correction to the current drafts is required.

| Item | Title length | Independent semantic check |
| --- | ---: | --- |
| F01 | 31 | Ceramic, blue, brand and rim chip preserved; capacity stays unknown. |
| F02 | 18 | Cotton, white, both measurements and cuff stain preserved; absent brand not recast as “unbranded.” |
| F03 | 24 | Lamp condition and electrical testing remain explicitly unknown; no “works” claim. |
| F04 | 26 | Outer measurement retained as outer, not silently converted to image-opening size; back scratches retained. |
| F05 | 32 | Canvas, supplied dimensions and “New without tags” copied without claiming tags or packaging. |
| F06 | 36 | Unchecked piece count and unverified completeness disclosed; no complete-set claim. |
| F07 | 32 | Stainless steel is supplied material; silver is supplied color, not a precious-metal assertion. Scratches retained. |
| F08 | 16 | Height is not presented as diameter; unknown condition remains unknown. |
| F09 | 35 | Red describes cover; creasing disclosed; author and ISBN stay unknown. |
| F10 | 18 | Knitted does not become a wool/cotton claim; loose thread and unknown composition preserved. |

All titles are between 16 and 36 characters and within the requested 80-character ceiling. Twelve null values across brand/dimensions/condition are retained as null in structured specifics and “not supplied” in descriptions. Seventeen supplied exception notes are preserved. Price, category, condition ID and shipping remain null; photos are empty; every item requires review and the packet is `LOCAL_REVIEW_ONLY`.

## Additional real-world gaps found independently

These are not contradictions in the drafts, but show why exact reproduction of source notes is not sufficient to establish listing readiness:

- **F07:** Number of spoons is absent. A buyer cannot establish set quantity from this draft; collect it rather than guessing.
- **F09:** Actual book title is absent, in addition to author and ISBN. “Demo Press” is only a supplied `brand` value; it must not automatically become a publisher assertion in a real category-specific listing.
- **F02:** Chest 48 cm does not specify measurement convention (flat width versus circumference). Preserve the raw value and clarify before deriving garment size. Gender, fit and labeled size are also absent.
- **F03:** No electrical functionality claim is supported. Seller confirmation/testing and applicable category-specific requirements need separate resolution before listing.
- **All items:** No prices, images, shipping policies, category mapping or category-specific required aspects have been verified. A generic `specifics` dictionary is not an accepted marketplace API payload.

The existing validator intentionally tests exact fixture transformation; it cannot discover all missing commercial facts, inspect images or prove market-platform acceptance. These gaps should remain a separate readiness checklist rather than be inserted into the frozen supplied facts as if originally supplied.

## Executed checks

- `python -m unittest discover -s ebay-proof -v`: **9 tests passed**, including eight rejection cases.
- `python ebay-proof/validate.py`: **6 grouped acceptance checks passed, 10 items, zero reported errors**.
- Separately counted title lengths, null source fields and supplied exception notes, and manually compared descriptions against source values.
- Frozen facts SHA-256: `e21464727a59e1e5b2b1abf20242c3d1df58a8affc378a444c96074b0489cc35`.

The tests do not measure unseen-input accuracy, photograph interpretation, delivery speed, conversion, income or feasibility of a particular buyer contract. The parent session reports the previously considered buyer now has three hires and zero persons-to-hire despite `can_apply=true`; this review did not independently recheck that account state. Treat this proof as reusable capability evidence, not evidence that the buyer is qualified or still hiring.

No external publication, proposal submission, spending or account changes were performed for this review.
