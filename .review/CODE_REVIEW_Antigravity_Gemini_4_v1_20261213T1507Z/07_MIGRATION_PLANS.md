# Migration Plans

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T1507Z.md) | [Next: Annex ->](ANNEX/DEPENDENCY_SECURITY_AND_VERIFICATION.md)

**Reviewer:** AI assistant (Antigravity Gemini 4)
**Date:** 2026-12-13T15:07Z

Each plan follows the repository's approval workflow in [README.md](../../README.md) (`Development Workflow`): save and index an implementation plan under `docs/implementation-plans/`, obtain explicit owner approval before editing code, verify locally and on PR CI, and close only on exact-main acceptance.

---

## 1. Single Source of Truth for Features (and Test Oracle / Doc Synchronisation)

- **Audit and decouple `When` vs `Then` step semantics (R-01):** Separate list navigation/search from row presence assertion so `Find an existing employee by name` verifies the actual results of `When I search the employee list for "Odis"` rather than discarding them via a fresh `SearchForEmployee.selecting(physicalName)`.
- **Consolidate row-anchored XPath selectors and shared utilities (R-02, R-03):** Extract `xpathLiteral()` and shared timeout constants (`RENDER` / `SETTLE`) into a single helper module; build `EmployeeListPage.editButtonFor(name)` and `deleteButtonFor(name)` from the same browser-native row predicate as `EmployeeListRows.matching(name)` and remove dead `resultRows` and `middleNameField`.
- **Add negative-control browser contracts before refactoring UI steps:** Extend [employee-list-rows.contract.ts](../../tests/contract/employee-list-rows.contract.ts) to prove stale row-1 buttons fail without row anchoring and pass with row-anchored selectors during a 500-row table replacement, and verify the post-delete empty banner markup against live OrangeHRM 5.8.1 before wiring `noRecordsBanner`.
- **Strengthen persistence verification for nationality updates (R-03):** Reload the Personal Details page after saving nationality (once the save spinner settles) so `PersonalDetails.nationality()` proves database persistence identically to `PersonalDetails.name()`.
- **Harden `ScenarioOwnership` as the single identity source (R-05):** Move bounded `<= 40`-char username generation, distinct per-key `employeeId(logicalId)` allocation, and pre-submission pending-name tracking into [ScenarioOwnership.ts](../../src/support/ScenarioOwnership.ts) with unit tests in `tests/unit/scenario-ownership.test.ts`.
- **Reconcile guides against `docs/backlog.md` in the same PR (R-07):** Update `docs/architecture.md`, `docs/screenplay-guide.md`, `src/config/screenshots.ts`, and `README.md` Run instructions so feature counts, gate lists, `HEADLESS` semantics, REST write headers, and maintenance closure history share one consistent truth.

---

## 2. Docker Compose for Local Development (and Provisioning / Image Governance)

- **Preserve the digest-pinned `linux/amd64` Compose baseline:** Keep [docker-compose.yml](../../docker-compose.yml) pinned to reviewed immutable manifests (`mysql:8.0.46@sha256:62fb...` and `orangehrm/orangehrm:5.8.1@sha256:5eb2...`) and keep Compose healthchecks transport-only, never downgrading them to mutable tags.
- **Close the `authenticate()` retry-caching bug in the readiness path (R-04):** Enforce 3xx redirect status and non-empty `Location` checking inside `OrangeHrm.authenticate()`, reset cached sessions on failed readiness probes in [verify-orangehrm-readiness.ts](../../scripts/verify-orangehrm-readiness.ts), and cover 500/403/missing-Location recovery in a new unit test file.
- **Verify local volume cleanliness after timeout failures (R-05):** After wiring pre-submission pending-name tracking into `After` cleanup, run two consecutive `test:api-contract` + `npm test` passes against one persistent local volume (referencing Docker storage on `E:\_DockerData` per workspace operational rules) and confirm baseline employee and enabled-user counts hold steady.
- **Harden the offline Phase A provisioning script (R-08):** Add a loopback guard on `BASE` and a non-zero exit error if the 40-attempt post-install HTTP 200 poll in [phase-a-install.mjs](../../provisioning/phase-a-install.mjs) never succeeds, while keeping it strictly outside CI and test runs.
- **Follow the documented clean-volume upgrade checklist for any future SUT/MySQL bump:** When upgrading MySQL 8.0.x or OrangeHRM 5.x, execute the full `docker compose down -v -> pull -> up -d --wait -> test:readiness -> test:api-contract -> npm test -> test:report -> down -v` sequence from [docker-image-decision.md](../../docs/docker-image-decision.md) (lines 153-191) and re-check `db/seed.sql` / `provisioning/Conf.php` compatibility.
- **Keep local `node_modules` synchronised with `package-lock.json`:** Document `npm ci` after any pull that bumps `package-lock.json` so local developer loops (`test:ui-contract`, `typecheck`) never silently run against stale installed packages (`3.47.2` / `1.63.0` vs `3.49.0` / `1.64.1`).

---

## 3. GitHub Actions/Workflow (CI/CD Pipeline, Dependency Holds, and Report Gate Hardening)

- **Resolve open Dependabot PRs #55 and #56 as one aligned batch (R-06):** Advance `@serenity-js/*` (`3.49.0 -> 3.49.1`), `playwright` (`1.64.1 -> 1.65.1`), `@types/node` (`24.19.2 -> 24.19.4`), and the `.github/dependabot.yml` Playwright hold (`>=1.65.0 -> >=1.66.0`) together in one approved PR, verify `npm run test:compatibility` and full PR CI green, then close superseded Dependabot PRs.
- **Eliminate secondary failure noise on pre-suite CI stops (R-06):** Add `id: run-suite` to `Run suite` in [.github/workflows/ci.yml](../../.github/workflows/ci.yml) (line 87) and update `Verify report data exists` to `if: always() && steps.run-suite.outcome != 'skipped'` so early failures (such as PR #55's compatibility stop) report only the root failure while genuine failed E2E runs still render and publish failure evidence.
- **Action `ORH-CAND-01` (executable report-data guard negative controls):** Move the inline `find docs/reports -name 'scenario-*.json' -size +2c | wc -l` check into a dedicated TypeScript script (`scripts/verify-report-data.ts`) invoked by CI, with unit tests proving exit failure on missing directory, empty directory, and `<= 2`-byte stub files, and pass on valid scenario JSON.
- **Action `ORH-CAND-02` (negative controls and comment-safe checks for contract scripts):** Strip `#` YAML comments before checking CI command order in [verify-project-contract.ts](../../scripts/verify-project-contract.ts) and add unit tests covering missing/empty inputs across `ci-report-contract.ts`, `playwright-compatibility.ts`, `verify-project-contract.ts`, and `verify-local-target-contract.ts`.
- **Add a scheduled dependency-health workflow (optional):** Introduce a lightweight weekly `schedule` / `workflow_dispatch` job running `npm ci`, `npm run test:compatibility`, `npm run typecheck`, `npm run test:unit`, and `npm audit --audit-level=high` (no Docker needed) to surface newly disclosed advisories while the project is resting.
- **Stage the TypeScript 6/7 `moduleResolution` migration separately:** Track upgrading off `ts-node` 10 and `moduleResolution: "node"` (`TS5107`) as a self-contained spike (evaluating `tsx` or Node 24 native loader support with Cucumber and Serenity/JS) and lift the `.github/dependabot.yml` `typescript >=6.0.0` hold only after all static, exact 7/1 discovery, Docker 7/7, report, and live PR CI gates pass per [dependency-policy.md](../../docs/dependency-policy.md) (lines 39-48).

---

[<- Previous: Architecture Assessment](06_ARCHITECTURE_ASSESSMENT.md) | [Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T1507Z.md) | [Next: Annex ->](ANNEX/DEPENDENCY_SECURITY_AND_VERIFICATION.md)
