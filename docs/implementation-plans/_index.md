---
version: 12
created: 2026-11-03T16:49Z
updated: 2026-12-23T10:48Z
project: orangehrm-pim-automation
type: implementation-plan-index
language: en-GB
---

# Implementation plans

| Item | Plan | Status |
|---|---|---|
| ORH-MAINT-04 | [Smoke search oracle, row-anchored actions, audit and contract hardening, and dependency alignment v1](2026-12-21_orh-maint-04-oracles-gates-deps-and-audit.md) | Implemented 2026-12-23 (approved 2026-12-21 by Gary Brooks; O-1(a)..O-4(a)). Merged in [PR #62](https://github.com/GBrooks1970/orangehrm-pim-automation/pull/62) (`d5cb640`); `main` Docker `e2e` + `deploy-pages` [`51292265803`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/51292265803) PASS, live HTTP 200; superseded Dependabot PRs `#55` & `#61` closed. |
| LIFECYCLE-P7-B2 | [Development workflow v1](2026-12-08_lifecycle-p7-b2-workflow.md) | Implemented. Approved by the project owner on 2026-12-08. Verified 2026-12-09 in [PR 57](https://github.com/GBrooks1970/orangehrm-pim-automation/pull/57). |
| ORH-MAINT-01 | [Playwright and Serenity alignment](2026-11-03_orh-maint-01-playwright-alignment.md) | Approved and implemented 2026-11-03; [PR #50](https://github.com/GBrooks1970/orangehrm-pim-automation/pull/50) CI run `41695679629` green |
| ORH-MAINT-02 | [Dependency proposals and report gates](2026-11-07_orh-maint-02-dependencies-and-report-gates.md) | [PR #52](https://github.com/GBrooks1970/orangehrm-pim-automation/pull/52) merged 2026-11-07; exact-main CI and live report verified 2026-11-08 |
| ORH-MAINT-02 closure | [Post-merge status reconciliation](2026-11-08_orh-maint-02-postmerge-closure.md) | Authorised documentation repair 2026-11-08 |
| ORH-MAINT-03 | [Employee-row refresh race](2026-11-08_orh-maint-03-row-refresh-race.md) | [PR #53](https://github.com/GBrooks1970/orangehrm-pim-automation/pull/53) merged 2026-11-11; exact-main CI run `43099673702` green |
