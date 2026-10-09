# Road annotation calibration packet — internal preparation

**No images were accessed. The four observations in sample.json are invented textual workflow fixtures, not visual annotation, road expertise or accuracy evidence. No contract/client task was accepted.**

Planning context supplied to this session: 2,000 images, $300 gross, or $0.15 per image. Actual rubric, rights, tools, format, deadline, fees and revision obligations remain unverified.

## Buyer intake before work

Obtain class definitions plus examples; single/multi-label policy and defect precedence; visibility/abstention/no-defect rules; severity and geometry requirements; export schema; gold/adjudication process; agreed class-specific thresholds; rights/privacy/tool permissions; payment/sample terms, deadline and revision cap. A crack-plus-pothole image cannot be reduced to one label unless the buyer specifies precedence. Shadow/repair/blur cannot be guessed into a defect or clean-road label.

## Calibration and blind acceptance

Propose 20 calibration records and 20 distinct buyer-selected heldout records after access authorization. Group duplicate/adjacent frames across one side of the split to reduce leakage. These small samples establish only a preliminary gate, not reliable coverage of rare classes. Buyer-approved rubric and method freeze before heldout; independent authorized reviewer holds adjudicated gold. No gold feedback while running. Report class denominators, per-class precision/recall, confusion or multi-label metrics, abstentions, critical errors and export validity. Buyer sets acceptance thresholds before scoring. Failure requires stop/recalibration and a fresh heldout; old heldout cannot become both training and claimed independent proof.

## Fixture results and exceptions

| Invented textual observation | Workflow disposition |
|---|---|
| Crack-like line plus depression | Review required; two candidates, no committed labels |
| Dark area could be shadow/repair/depression | Abstain; no defect guessed |
| Motion blur obscures surface | Abstain; not no-defect |
| Limited crop with no obvious feature | Abstain; cannot infer whole-image no-defect |

Every fixture has source reference and explicit abstention/review reason. Candidate strings are hypotheses, excluded from committed labels/training exports. Real outputs require the buyer rubric and visual evidence; current fixture has rubric_version=null.

## Timing and export

Use the JSON worksheet to record pilot setup, annotation, review/rework, fees/tools/provisions and owner effort. At $0.15 gross/image, setup, defects, rework and abstentions matter. Unknown costs remain null, not zero. Project only from an authorized measured pilot, and inspect the slow-tail/review load before agreeing the full batch. No throughput or profitability conclusion is supported by this packet.

Export records retain literal IDs and rubric version, separate labeled/abstain/review status, labels, optional unresolved candidates, geometry if required, evidence references and adjudication. Validate complete unique ID coverage, allowed labels, geometry bounds and unresolved disposition before delivery. This is an intake/calibration plan, not a production labeler.

Checks performed: four unique fixture IDs; four resolvable source references; zero committed labels; four explicit unresolved reasons; candidate labels never treated as accepted labels. All ten intake areas and separate setup/review/rework timing fields are present. No copyrighted images, buyer data, external submission, payment or account action.
