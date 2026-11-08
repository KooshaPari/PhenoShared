<!-- AI-DD-META:START -->
<!-- This repository is planned, maintained, and managed by AI Agents only. -->
<!-- Slop issues are expected and intentionally present as part of an HITL-less -->
<!-- /minimized AI-DD metaproject of learning, refining, and building brute-force -->
<!-- training for both agents and the human operator. -->
![License](https://img.shields.io/github/license/<REDACTED>/phenotype-infra?style=flat-square)
![AI-Slop](https://img.shields.io/badge/AI--DD-Slop%20Expected-orange?style=flat-square)
![AI-Only-Maintained](https://img.shields.io/badge/Planned%20%26%20Maintained%20by-AI%20Agents%20Only-red?style=flat-square)
<!-- AI-DD-META:END -->

> **Work state:** REMODELED · **Progress:** `████░░░░░░ 40%`
> Shared IaC/topology only. NanoVMS is canonical runtime (independent repo). PhenoCompose absorbed into NanoVMS. BytePort is independent consumer. · updated 2026-09-14

# phenotype-infra — Shared IaC/Topology Layer

> **Scope**: Shared infrastructure-as-code, topology definitions, and deployment configurations for the Phenotype ecosystem.
> **NOT a consolidation monorepo** for product code. Products own their own repos.

[![AI slop inside](https://sladge.net/badge.svg)](https://sladge.net) [![GitHub Downloads (all assets, all releases)](https://img.shields.io/github/downloads/<REDACTED>/phenotype-infra/total)](https://github.com/KooshaPari/phenotype-infra/releases)

## Boundary Policy (updated 2026-09-14)

This repo owns **shared IaC and topology only**. Products are independent:

| Component | Owner | Relationship |
|-----------|-------|-------------|
| **NanoVMS** | `<REDACTED>/nanovms` | Canonical runtime (independent repo) |
| **PhenoCompose** | Absorbed into NanoVMS | Bridge at `nanovms/integrations/pheno-compose/` |
| **BytePort** | `<REDACTED>/BytePort` | Independent consumer (HTTP API calls to NanoVMS) |

**Do NOT add product code here.** Products maintain their own repositories, CI/CD, and releases.

## What Remains Here

Shared IaC definitions, topology configs, and deployment manifests that serve
the broader ecosystem. Product-specific code lives in product repos.

## License

Apache-2.0
