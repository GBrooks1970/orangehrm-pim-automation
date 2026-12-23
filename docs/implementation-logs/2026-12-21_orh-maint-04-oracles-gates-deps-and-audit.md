<!--
  AUDIENCE: Engineers and AI agents reviewing development session history.
  PURPOSE:  Record what was built, what was decided, what broke, and what was learned
            during a development session. Immutable once written - append only.
  LOCATION: docs/implementation-logs/2026-12-21_orh-maint-04-oracles-gates-deps-and-audit.md
  TEMPLATE: docs/templates/implementation-log.template.md
-->

# ORH-MAINT-04: Smoke search oracle, row-anchored actions, audit/contract hardening, and dependency alignment - 2026-12-21

## Session Summary

Implemented owner-approved Tranche 2 plan `ORH-MAINT-04 v1` on branch
`maint/orh-maint-04-oracles-gates-deps-audit` (starting from `main` at `31eb8a1`, opened as
unmerged [PR #62](https://github.com/GBrooks1970/orangehrm-pim-automation/pull/62)). All
actionable `Antigravity_Gemini_4_v1` review findings (`R-01` through `R-08`), P-15 candidates
`ORH-CAND-01` and `ORH-CAND-02`, aligned Serenity/JS `3.50.0` + Playwright `1.66.1` + `@types/node`
`24.19.5` + scoped `semver` `7.8.6` override (`0` prod / `0` total vulnerabilities), 40-char Action
SHA pinning across CI workflows, and weekly `.github/workflows/dependency-audit.yml` (`XPS-01` D6)
were delivered and verified locally and on full Docker-backed hosted GitHub Actions PR CI. Owner
(`Gary Brooks`) retains sole merge authority; Dependabot PRs `#55` and `#61` remain open until
post-merge exact-main CI and GitHub Pages verification.

---

## Objectives

1. Record verbatim owner approval (`2026-12-21`, `O-1(a)..O-4(a)`) and commit first before any code
   or dependency edits (`cb83c99`) - Complete.
2. Isolate dependency alignment (`@serenity-js/*@3.50.0`, `playwright@1.66.1`, `@types/node@24.19.5`,
   hold `>=1.67.0`, scoped `semver@7.8.6` override) in its own commit (`e1a7e63`) - Complete.
3. Remediate `R-01` (smoke search oracle), `R-02` (row-anchored edit/delete + settled empty-list
   check), `R-03` (nationality reload persistence + shared XPath escaping), `R-04` (`authenticate()`
   3xx/`Location` validation + `resetSession()`), and `R-05` (pre-save pending cleanup, distinct
   `<= 10`-char Employee Ids, bounded `<= 40`-char usernames, `try/finally` hook, `{ empNumber }`
   delete read-back) (`a5c4f6c`, `9e484a6`) - Complete.
4. Deliver `ORH-CAND-01` (`scripts/verify-report-data.ts` + unit tests), `ORH-CAND-02` (comment
   stripping + bad-input unit tests across all four contract/compatibility scripts), and `R-08`
   (`provisioning/phase-a-install.mjs` loopback guard + poll-exhaustion failure) (`99a0cc3`) -
   Complete.
5. Pin all GitHub Actions to 40-char commit SHAs, add weekly `dependency-audit.yml` (`XPS-01` D6),
   validate `SCREENSHOTS` strictly, clean dead/misplaced locators, and reconcile maintained docs
   (`0fba97d`) - Complete.
6. Verify all local checks, mandatory failing negative controls, and full Docker-backed hosted PR
   CI (`e2e` + `dependency-audit`) to 100% green without merging - Complete.

---

## Test Results

| Stack | Suite | Before (`31eb8a1`) | After (`9e484a6`) | Status |
|---|---|---|---|---|
| Node 24 / npm | `npm run test:compatibility` | Serenity `3.49.0` / Playwright `1.64.1` (`~1.64.0`) | Serenity `3.50.0` / Playwright `1.66.1` (`~1.66.1`) | PASS |
| TypeScript `5.9.3` | `npm run typecheck` | 0 diagnostics | 0 diagnostics | PASS |
| Node 24 test runner | `npm run test:unit` | 37/37 pass | 78/78 pass (0 fail, 0 skipped; 32.49s local) | PASS |
| npm audit | `npm audit --omit=dev` / full `npm audit` | 0 prod / 10 moderate (`semver` `GHSA-rfgr-cjwv-66j6`) | 0 prod / 0 high / 0 total | PASS |
| Target contract | `npm run test:target-contract` | Pass | Pass (comment-stripped + unit-tested) | PASS |
| Project contract | `npm run test:project-contract` | `default=7`, `smoke=1`, 9 CI script calls, 36 `.md` | `default=7`, `smoke=1`, 10 CI script calls, SHA-pinned Actions, 36 `.md` (38 after log/walkthrough) | PASS |
| Playwright Chromium | `npm run test:ui-contract` | 4/4 pass | 11/11 pass (0 fail, 0 skipped; 19.47s local) | PASS |
| Hosted CI `dependency-audit` | Run [`50930445758`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50930445758) | Did not exist | Pass (17s); `0` prod / `0` high; uploaded `dependency-audit-evidence` (620 bytes) | PASS |
| Hosted CI Docker `e2e` | Run [`50930445958`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50930445958) | Existing `main` baseline | Pass (3m0s): 78/78 unit, 11/11 UI contract, readiness 1 attempt/608ms, 1/1 API contract, 7/7 E2E (36.93s), 7 scenario JSONs, report render + upload (3,108,304 bytes), teardown | PASS |

---

## Changes Implemented

### Approval-first governance record (`cb83c99`)

**Files changed:**
- `docs/implementation-plans/2026-12-21_orh-maint-04-oracles-gates-deps-and-audit.md` - recorded
  verbatim owner approval (`2026-12-21`, Gary Brooks), resolved `O-1(a)..O-4(a)`, set status to
  `in-progress` and merge authority to `owner`.
- `docs/implementation-plans/_index.md` - updated `ORH-MAINT-04` row to `in-progress`.

### Isolated dependency alignment and audit remediation (`e1a7e63`)

**Files changed:**
- `package.json`, `package-lock.json` - aligned all six `@serenity-js/*` packages to `3.50.0`,
  `playwright` to `1.66.1`, `@types/node` to `24.19.5`, and added scoped `"overrides": { "semver": "7.8.6" }`.
- `.github/dependabot.yml` - advanced Playwright hold to `>=1.67.0` while preserving the `CODEX-13`
  TypeScript `>=6.0.0` hold.
- `docs/dependency-policy.md` - updated framework/peer/hold versions and documented the scoped
  `semver@7.8.6` override (`GHSA-rfgr-cjwv-66j6`) and its removal criteria.

### Workstreams 1 & 2: Test oracles, synchronisation, auth, and ownership (`a5c4f6c`, `9e484a6`)

**Files changed:**
- `src/interactions/xpath.ts` - extracted shared `xpathLiteral()`, `employeeRowXpath()`, and
  `autocompleteOptionXpath()`.
- `src/interactions/EmployeeListPage.ts`, `src/questions/EmployeeListRows.ts`,
  `src/interactions/PersonalDetailsPage.ts`, `src/interactions/AddEmployeePage.ts` - added
  row-anchored `editButtonFor(name)` and `deleteButtonFor(name)`, `autocompleteOptionMatching()`,
  `autocompleteSearching`, `tableLoader`, `orangehrm-paper-container`-scoped `noRecordsBanner`,
  `formLoader`, and escaped XPath predicates.
- `features/pim-add-employee.feature`, `src/step-definitions/add-employee.steps.ts`,
  `src/step-definitions/management.steps.ts`, `src/tasks/SearchForEmployee.ts`,
  `src/tasks/OpenEmployeeRecord.ts`, `src/tasks/DeleteEmployee.ts`,
  `src/tasks/EditPersonalDetails.ts`, `src/tasks/AddEmployee.ts` - decoupled `Then the employee
  {string} should appear in the employee list` into a pure read-only assertion (`R-01`), switched
  edit/delete actions to row-anchored locators and gated post-delete absence on `noRecordsBanner`
  (`R-02`), waited for `PUT .../personal-details` completion and reloaded Personal Details before
  asserting persisted nationality (`R-03`), and passed bounded scenario-owned usernames (`R-05`).
- `src/api/OrangeHrmApiClient.ts`, `src/api/OrangeHrmApiPolicy.ts`,
  `scripts/verify-orangehrm-readiness.ts` - extracted transport-injected `OrangeHrmSessionClient`
  enforcing 3xx + non-empty `Location` validation and `resetSession()` on readiness retry failure
  (`R-04`); added `findEmployee()` and `{ empNumber }` lookup in `deleteOwnedEmployee()` with
  parsed OrangeHRM 5.8.1 `422 invalidParamKeys: ['empNumber']` handling (`isEmployeeNumberNotFoundError`).
- `src/support/ScenarioOwnership.ts`, `src/hooks/browser.hooks.ts` - added
  `findOwnedEmployeeMatching()`, pre-save `expectEmployeeCreation()` / `pendingEmployeeNames()`
  cleanup lookup, distinct `<= 10`-char sequenced `employeeId()` (`C10` + 5-char token + 2-digit
  index), bounded `<= 40`-char `username()`, and `try/finally` around `endScenarioOwnership()` (`R-05`).
- `tests/unit/auth-session.test.ts`, `tests/unit/api-policy.test.ts`,
  `tests/unit/employee-fixture-client.test.ts`, `tests/unit/scenario-ownership.test.ts`,
  `tests/contract/employee-list-rows.contract.ts` - expanded unit and real-Chromium contract suites
  to cover all new positive paths and mandatory negative controls.

### Workstream 3: Report-data gate and contract bad-input controls (`99a0cc3`)

**Files changed:**
- `scripts/verify-report-data.ts`, `tests/unit/report-data.test.ts`, `package.json` - extracted
  `verifyReportDataDirectory()` and `npm run test:report-data` (`ORH-CAND-01`).
- `scripts/ci-report-contract.ts`, `scripts/verify-project-contract.ts`,
  `scripts/verify-local-target-contract.ts`, `tests/unit/ci-report-contract.test.ts`,
  `tests/unit/playwright-compatibility.test.ts`, `tests/unit/project-contract.test.ts`,
  `tests/unit/target-contract.test.ts` - stripped `#`/`//` comments, enforced token-bounded CI
  command matching, and added bad-input negative controls across all four scripts (`ORH-CAND-02`, `R-08`).
- `provisioning/phase-a-install.mjs` - added loopback `BASE_URL` guard, `try/finally` browser
  cleanup, and non-zero failure on 40-attempt poll exhaustion (`R-08`).

### Workstreams 4 & 5: SHA-pinned workflows, weekly audit, screenshots, locators, docs (`0fba97d`)

**Files changed:**
- `.github/workflows/ci.yml` - pinned all four Actions to verified 40-char commit SHAs, added
  `id: run-suite`, and gated `Verify report data exists` on
  `if: always() && steps.run-suite.outcome != 'skipped'` running `npm run test:report-data`.
- `.github/workflows/dependency-audit.yml` - added weekly Monday `06:00 UTC` + `workflow_dispatch` +
  PR path-triggered dependency audit workflow (`XPS-01` D6), SHA-pinned, `contents: read`, uploading
  7-day `npm-audit-prod.json` and `npm-audit-full.json` evidence.
- `src/config/screenshots.ts`, `tests/unit/screenshots.test.ts` - corrected CI default comments and
  added fail-fast validation for unrecognised non-empty `SCREENSHOTS` values.
- `src/interactions/TopBar.ts`, `src/tasks/LogInAsAdmin.ts`, `src/interactions/EmployeeListPage.ts`,
  `src/interactions/AddEmployeePage.ts` - moved `topBar` to `TopBar.header` and removed dead
  `resultRows` and `middleNameField`.
- `README.md`, `docs/architecture.md`, `docs/screenplay-guide.md`, `docs/gherkin-style-guide.md`,
  `docs/qa-strategy.md`, `docs/dependency-policy.md`, `docs/backlog.md` - reconciled all guides,
  removed external sibling prose references, and documented the bounded `default=7` / `smoke=1` scope.

---

## Technical Decisions

| Decision | Rationale | Alternatives rejected |
|---|---|---|
| Recognise OrangeHRM 5.8.1's `422 invalidParamKeys: ['empNumber']` via `isEmployeeNumberNotFoundError()` in `OrangeHrmApiPolicy.ts` | Live CI run `50929048636` proved `GET api/v2/pim/employees?empNumber=3` returns `200` while present and `422 invalidParamKeys: ["empNumber"]` after deletion; classifying that exact payload preserves `{ empNumber }` resilience to name edits without swallowing 401/500 or unrelated 422s | Reverting cleanup lookup back to `nameOrId`, or ignoring all HTTP 422 responses blindly |
| Wait on `PUT .../personal-details` response in `EditPersonalDetails.setNationality` before `Page.current().reload()` | Avoids a polling-window race against Serenity/JS's 500ms wait cadence while never asserting on HTTP status or transient toasts; `Then` proves persistence solely by reloading and reading database state | Polling `.oxd-form-loader` `isPresent()` (can miss fast saves), or waiting on `.oxd-toast` |
| Use token-boundary regex in `verifyCiCommandOrder()` | Plain `indexOf('npm run test:report')` matched the prefix of `npm run test:report-data`, causing a false ordering collision; boundary matching guarantees distinct commands | Searching only from `previousIndex + 1` (would still match substring prefixes of other scripts) |

---

## Documentation Updates

- `docs/implementation-plans/2026-12-21_orh-maint-04-oracles-gates-deps-and-audit.md` - recorded
  owner approval and empirical `## Outcome` while keeping `status: in-progress`.
- `docs/implementation-plans/_index.md` - indexed `ORH-MAINT-04` as `in-progress` with PR #62 link.
- `docs/dependency-policy.md` - updated Serenity `3.50.0` / Playwright `1.66.1` / hold `>=1.67.0`,
  scoped `semver@7.8.6` override, and weekly `dependency-audit.yml` policy.
- `docs/architecture.md`, `docs/screenplay-guide.md`, `docs/gherkin-style-guide.md`,
  `docs/qa-strategy.md`, `docs/backlog.md`, `README.md` - reconciled tooling, folder maps,
  Screenplay patterns, bounded `7/1` scope, and backlog status.
- `docs/implementation-logs/2026-12-21_orh-maint-04-oracles-gates-deps-and-audit.md` - this log.
- `docs/walkthroughs/2026-12-21_orh-maint-04-oracles-gates-deps-and-audit.md` - batch walkthrough.

---

## Lessons Learned

- Live Docker-backed CI caught a real OrangeHRM 5.8.1 API behaviour (`GET /api/v2/pim/employees?empNumber=<deleted>` returns `422 invalidParamKeys: ["empNumber"]` rather than `200 { data: [] }`) that mocked unit tests assumed returned an empty array. That first failed CI run (`50929048636`) also empirically proved the new `if: always() && steps.run-suite.outcome != 'skipped'` gate works: `Verify report data exists` was cleanly skipped instead of adding a second red step.
- Upgrading `@serenity-js/*` to `3.50.0` cleared 8 of the 10 moderate `semver` audit entries automatically; the remaining 2 (`@cucumber/cucumber@13.3.0 -> semver`) required the approved scoped `"overrides": { "semver": "7.8.6" }` to reach `0/0`.
- Adding `npm run test:report-data` ahead of `npm run test:report` exposed a subtle substring bug in `verifyCiCommandOrder` (`indexOf('npm run test:report')` matched `npm run test:report-data`), reinforcing why contract verifiers need negative tests for prefix collisions as well as comments.

---

## Recommendations / Next Steps

- [ ] Owner (`Gary Brooks`) reviews and decides whether to merge [PR #62](https://github.com/GBrooks1970/orangehrm-pim-automation/pull/62) - Owner / High
- [ ] After owner merge, verify exact-main `e2e` + `deploy-pages` CI green and live GitHub Pages HTTP `200`, then close superseded Dependabot PRs `#55` and `#61` and mark `ORH-MAINT-04` closed/implemented - Maintainer / High
- [ ] Track future `CODEX-13` TypeScript 6/7 + ESM/loader migration separately before lifting the `typescript >=6.0.0` hold - Low

---

## Post-evidence CI race fix addendum (`bf52096`)

On the documentation-commit CI run [`50931480308`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50931480308)
(`dae4560`), three scenarios failed with `locator.scrollIntoViewIfNeeded: Element is not attached to
the DOM` 12-38 ms after clicking `Search`: the newly created or seeded employee was already visible
in the initial unfiltered Employee List, so the row-anchored button matched the pre-search row and
detached mid-scroll when Vue replaced `.oxd-table-body` with the filtered results.

Commit `bf52096` updated `src/tasks/SearchForEmployee.ts` (`submitSearch()`) to wait for the
initial `EmployeeListPage.tableLoader` to settle, await the filtered `GET /api/v2/pim/employees`
response triggered by clicking `Search`, and wait for `EmployeeListPage.tableLoader` to clear before
returning. On `bf52096`:
- Hosted `dependency-audit` run [`50932320114`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50932320114)
  passed in **15s** (`0` prod / `0` high; Artifact ID `17494006920`).
- Hosted Docker `e2e` run [`50932320186`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50932320186)
  passed in **2m57s**: 78/78 unit, 11/11 Chromium UI contracts, project contract (38 Markdown files),
  readiness (1 attempt / 461 ms), 1/1 API contract, **7/7 E2E scenarios** (`36s 564ms` total /
  `36s 841ms` real), 7 scenario JSON files (`npm run test:report-data`), report render + Pages
  artifact upload (`3,104,659 bytes`, Artifact ID `17494037866`), and teardown.

---

*Session logged: 2026-12-21. Author: Antigravity, directed by Gary Brooks.*
