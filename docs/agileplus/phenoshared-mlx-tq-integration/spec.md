# PhenoShared MLX integration

Status: planning spec for later ingestion. Trace lives in `RTM.csv`. Phase order lives in `03_DAG_WBS.md`. Decisions and open gates live in `00_DECISIONS.md`.

## Goals

- Make PhenoShared the system of record for the parked PhenoMLX snapshot, with root workspace membership that matches the absorb intent of commits `7a8ef302` and `a2437820`.
- Keep TurboQuant placement behind TQ-GATE while using `promote_snapshot` as the working baseline.
- Make PhenoLab `ci-full` and Portage nightly publish report real Linux conclusions, without waiting for workspace promotion.
- Run one MLX by TurboQuant eval on a live endpoint, then run PhenoLab compression and RLVR on that same runtime.
- Keep Portage a fork until POR-GATE closes, including a Harbor contract that requires the live MLX endpoint.
- Hand-enter this matrix in Tracera and adopt the five epics in AgilePlus only after those processes are listening.
- Hold optimality burn-down until portal adoption is done. Dossiers stay a proposed work program with no runtime grade.

## Requirements

### MLX

Epic MLX. Promote the non-TurboQuant parked tree under `absorption/PhenoMLX-temp` into the PhenoShared workspace, put the never-run PhenoMLX workflows on a real runner, and serve the MLX endpoint used by later epics. Rows: `RTM.csv` where `parent` is `MLX`.

### TQ

Epic TQ. Place the parked TurboQuant crates, FFI, and polyglot sources into the workspace only after TQ-GATE confirms `promote_snapshot`, and run the turboquant-ssot eval against the MLX endpoint. Rows: `RTM.csv` where `parent` is `TQ`.

### LAB

Epic LAB. Repair PhenoLab full CI on the source repo, then execute compression and RLVR on the MLX by TurboQuant runtime, with an independent known-negative control. Rows: `RTM.csv` where `parent` is `LAB`.

### POR

Epic POR. Repair Portage publish on the fork, keep Harbor dispatch honest against a live MLX endpoint, and withhold workspace moves until POR-GATE closes the upstream handoff. Rows: `RTM.csv` where `parent` is `POR`.

### SHR

Epic SHR. Edit PhenoShared root membership without dropping current members, repair cargo-machete and Nightly CVP Evidence, reconcile the absorption index with the archived PhenoMLX-temp repo, hand-enter the matrix, and adopt these epics. Optimality work for every parent stays held. Rows: `RTM.csv` where `parent` is `SHR`.
