# Catalog operations native-layout demonstration

This six-slide fictional quarterly review demonstrates a reusable PowerPoint layout system. It is not client work and makes no actual performance claim.

## Reusable layouts

1. Editorial cover: dark navy background and large title.
2. Section opener: section label, heading and context.
3. Executive summary: primary metric and explanatory narrative.
4. Evidence chart: native editable stacked chart plus interpretation.
5. Comparison table: native editable evidence table plus conclusion.
6. Recommendation: decision context and two editable content columns.

The custom layouts link to a custom native slide master. The deck uses theme colors and Nimbus Sans, a modern sans-serif verified in the supplied runtime. All slides include a fictional disclosure and editable page numbers. Text, native chart series and table cells remain editable.

## Demonstration arithmetic

Four batches contain 200 reviewed records each. Missing-source, specification-mismatch and duplicate exceptions sum to 36, 30, 24 and 18, totaling 108. Passing records equal 200 minus those totals: 164, 170, 176 and 182. Across all batches, 692 of 800 records pass (86.5%). The exception count drops 50% from the first batch to the fourth. All numbers are deliberately invented demonstration data.

## Verification and limitations

The finalizer checks six slides, native chart ownership on slide 4, native table ownership on slide 5, theme/font policy, package integrity and reimport. After reimporting the final PPTX, a fresh slide reused each of the six custom layouts, instantiated its native placeholders and accepted a new title. The six-slide reuse copy exported successfully. `reuse-verification.json` records the checks.

Each final slide was rendered after reimport and visually inspected. `preview.webp` shows the entire deck. Individual `slide-*.png` files support full-size inspection.

Desktop PowerPoint was unavailable. The New Slide / Reset interface and edits in actual Office remain untested. This is a PPTX with reusable native layouts, not a POTX. Artifact Tool's default master and standard layouts remain in addition to the six custom layouts. The chart uses an embedded literal-data workbook, preserving invented demonstration values rather than external source formulas. Font availability on a buyer's machine still needs confirmation.
