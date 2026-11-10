# Synthetic extraction review

This is a fictional, deliberately authored fixture, not customer work or a timed extraction benchmark. It demonstrates a proposed deliverable shape and exception policy. Input and output were constructed together. Their agreement cannot establish accuracy on independently supplied documents.

## Deliverables and scope

`source.md` has ten explicit pages, four record occurrences per page, and six data fields: record ID, item, date, amount, quantity, unit. Source-row labels are provenance metadata. `extracted.csv` retains all 40 occurrences with separate page and row columns. It preserves printed text without date, currency, unit or locale normalization. `exceptions.csv` points each of 13 deliberate issues to its exact field and source occurrence.

## Reviewed decisions

| Source occurrence | Decision |
|---|---|
| P01-R03 | 03/04/2026 has two plausible month/day interpretations; neither is selected. |
| P02-R02 | Dollar sign alone does not identify the currency; no USD assumption. |
| P03-R01 | Box size is unspecified; no each-unit conversion. |
| P03-R04 | Exact copy of P03-R03 is retained as a separate occurrence. Deduplication needs an agreed rule. |
| P04-R03 | Missing quantity stays empty, rather than becoming zero or inferred quantity. |
| P05-R02 | Original and handwritten amounts conflict. Handwriting is not sufficient authority to choose the correction. |
| P06-R01 | Formula-looking item name is literal text; no execution. |
| P06-R04 | Invalid date is retained and flagged. No guess at intended day or month. |
| P07-R03 | EUR is explicit; number punctuation still requires a locale rule. |
| P08-R02 | Quantity punctuation could encode decimal or grouping; no numeric conversion. |
| P09-R01 | kg and lb conflict; no unit selection or conversion. |
| P09-R04 | Identifier 00001 is reused with different contents; uniqueness is not assumed. |
| P10-R03 | Explicit negative credit is preserved. No conversion into a positive charge. |

## Verification performed

A separate Markdown-row parser compared output to source by source-row label: 40 occurrence matches, 240 raw-field matches, and all 13 exception values matched their named source fields. All page labels matched row prefixes. There are 40 occurrences and 38 distinct record IDs. Targeted checks confirmed leading zeros, blank quantity, literal formula-looking text and the exact duplicate survive serialization.

These checks establish internal consistency of this fixture only. They do not establish OCR quality, throughput, general extraction accuracy, buyer acceptance, profitability or production readiness. No timing or dollar-per-hour claim is made.

## CSV handling

Open CSVs with a text-preserving importer. Spreadsheet auto-conversion can strip leading zeros, reinterpret dates or evaluate formula-looking strings. The raw CSV intentionally retains exact source text; it is not a spreadsheet-safe viewing derivative. Quoting alone does not prevent formula interpretation. A separate display/export policy must be agreed before supplying a workbook or a neutralized CSV; any neutralization must be disclosed rather than silently altering raw evidence.

## Real paid calibration gate

Before accepting larger work, obtain a buyer-supplied non-sensitive sample and explicit permission for the proposed tools. Agree field definitions, date/currency/number locale, duplicate policy, correction precedence, output format, error tolerance and acceptance criteria. Measure end-to-end effort, including scoping, acquisition, review and revisions. Have an independent reviewer inspect a sample with known ground truth, log disagreements and obtain buyer acceptance. Exceptions remain unresolved until the source or buyer supplies authority; they are not extraction failures to conceal.
