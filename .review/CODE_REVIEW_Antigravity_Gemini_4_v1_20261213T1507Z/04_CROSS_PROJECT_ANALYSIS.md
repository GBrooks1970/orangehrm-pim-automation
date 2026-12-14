# Cross-Project Analysis (Internal Cross-Cutting Concerns)

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T1507Z.md) | [Next: Recommendations ->](05_RECOMMENDATIONS.md)

**Reviewer:** AI assistant (Antigravity Gemini 4)
**Date:** 2026-12-13T15:07Z

Because `orangehrm-pim-automation` is a single-project repository, this section analyses cross-cutting alignment across its internal subsystems: Gherkin specifications, Screenplay layers, REST API setup client, unit/browser contract suites, Docker provisioning, CI workflow, and documentation.

---

## 1. Tool-Agnostic Tests

- **Declarative Gherkin decouples specifications from Playwright and Serenity/JS:** None of the three feature files ([pim-add-employee.feature](../../features/pim-add-employee.feature), [pim-employee-management.feature](../../features/pim-employee-management.feature), [pim-validation.feature](../../features/pim-validation.feature)) mention CSS/XPath selectors, browser APIs, URLs, or timeouts, so the same specifications could drive Cypress, WebdriverIO, or a different Playwright runner without rewriting scenarios.
- **Step-definition coupling introduces one hidden tool/navigation assumption:** [add-employee.steps.ts](../../src/step-definitions/add-employee.steps.ts) (lines 37-43) embeds `SearchForEmployee.selecting(physicalName)` inside a `Then` assertion step, coupling the phrasing `the employee "..." should appear in the employee list` to full-page navigation rather than pure assertion (R-01).
- **SUT-independent unit suite avoids framework lock-in:** All 37 unit tests under `tests/unit/` run on Node's built-in `node:test` runner and `node:assert/strict` with zero Serenity/JS or Playwright dependency, keeping policy verification fast and portable across runners.
- **Browser contract tests explicitly bind Playwright + Serenity/JS:** [employee-list-rows.contract.ts](../../tests/contract/employee-list-rows.contract.ts) tests the real `BrowseTheWebWithPlaywright` + `EmployeeListRows` integration against Chromium, which is intentional for verifying the selector refresh behaviour rather than tool agnosticism.

---

## 2. Code-Agnostic Tests

- **Feature files are written strictly in HR domain language:** Scenarios speak in terms of adding employees, issuing login credentials, searching by name, setting nationality, deleting records, and rejecting invalid/duplicate inputs, making them directly portable to C#/Reqnroll, Python/pytest-bdd, or Java/Cucumber.
- **Logical-to-physical aliasing preserves readable Gherkin:** [ScenarioOwnership.ts](../../src/support/ScenarioOwnership.ts) (lines 41-74) lets feature files retain human-readable names (`"Aurora" "Vega"`, `"Odis Adalwin"`) and Employee Ids (`"C07DUP01"`) while isolating physical records at runtime, keeping test-data mechanics out of Gherkin.
- **One semantic leak from the OrangeHRM error wording remains minimal and reasonable:** [pim-validation.feature](../../features/pim-validation.feature) (lines 13, 20) checks business intent ("a required-field message on the last name", "a message that the employee id is already in use") while the exact English UI strings (`"Required"`, `"already exists"`) stay inside [validation.steps.ts](../../src/step-definitions/validation.steps.ts) (lines 39, 45).
- **One implicit single-word search assumption leaks between Gherkin and ownership resolution:** [pim-employee-management.feature](../../features/pim-employee-management.feature) (line 11) searches for `"Odis"` while the Background creates `"Odis Adalwin"`, and `ScenarioOwnership.resolveEmployeeName("Odis")` returns `"Odis"` unaliased -- an edge case masked today only because the `Then` step discards the search (R-01).

---

## 3. Single Source of Truth

- **Gherkin features and `verify-project-contract.ts` anchor scenario counts:** [verify-project-contract.ts](../../scripts/verify-project-contract.ts) (lines 27-46) executes real `default` and `smoke` Cucumber dry-runs to prove exact `7` and `1` scenario counts, preventing silent drift between `cucumber.js` tags and documented counts in [_manifest.md](../../features/_manifest.md) and [qa-strategy.md](../../docs/qa-strategy.md).
- **Node version, Docker image digests, and CI command order are contract-checked:** [verify-project-contract.ts](../../scripts/verify-project-contract.ts) (lines 48-107) cross-checks `.nvmrc`, `package.json` `engines.node`, `.github/workflows/ci.yml`, `docker-compose.yml` SHA-256 digests against `docs/docker-image-decision.md`, and `.github/dependabot.yml` against `docs/dependency-policy.md`.
- **Timeout constants and XPath escaping are duplicated rather than centralised:** `Duration.ofSeconds(15)` is re-declared independently across nine files (`RENDER` in six `src/tasks/*.ts` files, `SETTLE` in three `src/step-definitions/*.ts` files, plus inline in `LogInAsAdmin.ts` line 26), and `xpathLiteral()` lives only in [EmployeeListRows.ts](../../src/questions/EmployeeListRows.ts) (lines 3-5) instead of being shared with [PersonalDetailsPage.ts](../../src/interactions/PersonalDetailsPage.ts) (line 22) and [AddEmployeePage.ts](../../src/interactions/AddEmployeePage.ts) (lines 8-13).
- **Documentation still diverges where automated checks do not reach:** [architecture.md](../../docs/architecture.md) (lines 57-122, 186-189) and [screenplay-guide.md](../../docs/screenplay-guide.md) (lines 22, 66-93) have drifted from `main` (`d131718`) and [backlog.md](../../docs/backlog.md) because `verify-project-contract.ts` checks Markdown link resolution, not narrative currency (R-07).

---

## 4. API Contract Compliance

- **REST API v2 assumptions are explicitly validated rather than loosely trusted:** [OrangeHrmApiPolicy.ts](../../src/api/OrangeHrmApiPolicy.ts) (lines 23-31, 110-131) validates employee payload shapes (`empNumber`, `employeeId`, `firstName`, `lastName`) via a runtime type guard and restricts duplicate classification strictly to OrangeHRM 5.8.1's `HTTP 422` + `status: "422"` + `message: "Invalid Parameter"` + `invalidParamKeys: ["employeeId"]` signature.
- **No formal OpenAPI schema exists for OrangeHRM's internal REST API v2:** OrangeHRM Open Source 5.8.1 does not publish an OpenAPI spec consumed by this repository, so contract compliance is verified empirically via 14 unit tests in [employee-fixture-client.test.ts](../../tests/unit/employee-fixture-client.test.ts) / [api-policy.test.ts](../../tests/unit/api-policy.test.ts) and the live Docker test [employee-fixture.contract.ts](../../tests/contract/employee-fixture.contract.ts).
- **Two API client seams lack matching strictness:** `OrangeHrm.authenticate()` ([OrangeHrmApiClient.ts](../../src/api/OrangeHrmApiClient.ts), lines 401-429) omits a 3xx redirect status check on `POST auth/validate` (R-04), and `systemUsersFor()` (lines 67-92) casts `payload.data as SystemUser[]` without a field-level type guard analogous to `isEmployeeRecordIdentity()`.
- **Cleanup API calls query by `nameOrId` rather than `empNumber`:** [OrangeHrmApiClient.ts](../../src/api/OrangeHrmApiClient.ts) (lines 253, 279) uses `{ nameOrId: exactName }` during `deleteOwnedEmployee()` despite `verifyPersistedEmployee()` (line 206) using `{ empNumber: String(created.empNumber) }`, which could miss a record if a future scenario edits an employee's name.

---

## 5. Screenplay Parity

- **Single Screenplay implementation, evaluated internally across three feature areas:** There is only one Screenplay codebase in this repository (Serenity/JS + Playwright). Across `pim-add-employee`, `pim-employee-management`, and `pim-validation`, the step definitions remain thin and delegate cleanly to Tasks and Questions.
- **Asymmetry in verification depth between Add and Management journeys:** `pim-add-employee` re-opens the saved record (`OpenEmployeeRecord.named`) to verify persisted name and performs both an admin API check and a fresh login to verify issued credentials, whereas `pim-employee-management` neither isolates its partial-name search assertion (R-01) nor reloads the record to prove nationality persistence (R-03).
- **Asymmetry in selector safety across `EmployeeListPage` vs `EmployeeListRows`:** `EmployeeListRows.matching()` uses a browser-native, quote-escaped XPath row match (`ORH-MAINT-03`), whereas `EmployeeListPage.firstRowEditButton` and `firstRowDeleteButton` remain unanchored `[1]` XPaths (R-02) and `PersonalDetailsPage.optionNamed()` lacks quote escaping (R-03).
- **Nomenclature split between `src/interactions/` and `Interaction.where`:** Static `PageElement` maps live in `src/interactions/` (except `topBar`, defined inline in [LogInAsAdmin.ts](../../src/tasks/LogInAsAdmin.ts) line 12, and `EmployeeListRows.matching()`, defined in `src/questions/`), while executable `Interaction.where(...)` activities live inside `src/tasks/AddEmployee.ts` and `src/tasks/IssuedAccount.ts`.

---

## 6. Batch File Design

N/A - This single-project repository contains no Windows `.bat`/`.cmd` or PowerShell `.ps1` wrapper scripts; cross-platform execution is orchestrated through `package.json` npm scripts and TypeScript helpers under `scripts/`, with LF line endings enforced by `.gitattributes`.

---

## 7. Documentation Alignment

- **Core status source (`docs/backlog.md`) vs `docs/architecture.md`:** [backlog.md](../../docs/backlog.md) (lines 48-74) closes `ORH-MAINT-02` (2026-11-08) and `ORH-MAINT-03` (2026-11-11) and adds unauthorised candidates `ORH-CAND-01` and `ORH-CAND-02` (2026-12-13); [architecture.md](../../docs/architecture.md) (lines 57-122, 186-189) still portrays `ORH-MAINT-02` as in flight, omits `ORH-MAINT-03` completely, and omits `test:ui-contract` and four scripts from its tables and folder map.
- **Code comments vs executable behaviour in `screenshots.ts`:** [screenshots.ts](../../src/config/screenshots.ts) (lines 9-11) states CI screenshots are `OFF by default`, directly contradicting line 25 (`return isCI ? 'failures' : 'all'`) and [backlog.md](../../docs/backlog.md) (line 11).
- **Screenplay guide vs source code:** [screenplay-guide.md](../../docs/screenplay-guide.md) drifts on `HEADLESS` parsing (line 22 vs `browser.hooks.ts` line 36), REST API v2 write CSRF tokens (lines 66-67 vs `OrangeHrmApiClient.ts`), `TopBar` omission (line 77), `EditPersonalDetails` scope (line 88), and `EmployeeListRows` return type (line 93).
- **README and external portfolio metadata alignment:** [README.md](../../README.md) (lines 53-54 vs lines 93-131) includes `test:ui-contract` in `Development Workflow` but omits it from `Run instructions`; relative link integrity across all 35 Markdown files outside `.review/` is actively verified by `test:project-contract` (passing on `d131718`).

---

## 8. Logging Alignment

- **Single stdout formatter rule respected:** [cucumber.js](../../cucumber.js) (line 20) registers only `@serenity-js/cucumber` as the Cucumber formatter while [serenity.config.ts](../../src/serenity.config.ts) (lines 29-36) wires `ArtifactArchiver` (`./docs/reports`), `SerenityBDDReporter`, `ConsoleReporter`, and optional `Photographer` as Serenity crew members, avoiding formatter starvation.
- **Credential redaction is implemented where passwords enter Serenity reports:** [AddEmployee.ts](../../src/tasks/AddEmployee.ts) (lines 56-57) and [IssuedAccount.ts](../../src/tasks/IssuedAccount.ts) (line 28) wrap passwords in `Masked.valueOf(...)` so Serenity living-documentation reports redact secret strings.
- **Contract and readiness scripts log concise, structured verification lines:** `verify-playwright-compatibility.ts`, `verify-local-target-contract.ts`, `verify-project-contract.ts`, and `verify-orangehrm-readiness.ts` emit crisp single-line pass summaries and descriptive `AssertionError`/`Error` diagnostics on failure.
- **Minor observability gaps:** `verify-orangehrm-readiness.ts` logs only the final outcome (or last error on timeout) without emitting per-attempt retry progress in verbose mode, and `screenshots.ts` logs nothing when an invalid `SCREENSHOTS` value falls back to defaults.

---

## 9. Test Coverage Metrics

- **Multi-layer test inventory (verified at `d131718`):**
  - **Unit tests (`npm run test:unit`):** 37 tests across 6 files (`api-policy.test.ts`: 9, `ci-report-contract.test.ts`: 5, `employee-fixture-client.test.ts`: 10, `playwright-compatibility.test.ts`: 6, `readiness.test.ts`: 4, `scenario-ownership.test.ts`: 3) -- **37/37 passed locally** (14.39 s).
  - **Browser UI contract tests (`npm run test:ui-contract`):** 4 real-Chromium HTML fixture tests (`employee-list-rows.contract.ts`) covering populated-table refresh, delayed insertion, split/outside-table false positives, and quoted names -- **4/4 passed locally** (32.08 s).
  - **Static contract scripts:** 3 standalone scripts (`test:compatibility`, `test:target-contract`, `test:project-contract`) -- **3/3 passed locally** (verifying 7/1 Cucumber dry-runs, 9 CI script calls, 35 Markdown files, and single `playwright-core`).
  - **Live Docker gates (not run locally; green in remote `main` run `49120057494` on 2026-12-13):** 1 installed-readiness gate (`test:readiness`), 1 live REST API fixture contract (`test:api-contract`), and **7 active E2E Cucumber scenarios** across 3 features (`pim-add-employee`: 2, `pim-employee-management`: 3, `pim-validation`: 2; **0 `@deferred`**; **1 `smoke`**).
- **Coverage quality gap:** Quantitative pass counts are healthy (49 automated checks across unit, UI contract, static contract, API contract, and E2E), but effective defect-detection power on the E2E layer is reduced by R-01 (smoke search oracle bypassed), R-02 (delete absence check unanchored to settled empty state), and R-03 (nationality save not reload-verified), alongside the unproved negative controls noted in `ORH-CAND-01` and `ORH-CAND-02`.

---

[<- Previous: Project Review](03_PROJECT_REVIEWS/PROJECT_001_ORANGEHRM_PIM_AUTOMATION.md) | [Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T1507Z.md) | [Next: Recommendations ->](05_RECOMMENDATIONS.md)
