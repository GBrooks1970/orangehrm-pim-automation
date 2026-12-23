---
version: 1
created: 2026-12-21T16:47Z
updated: 2026-12-23T10:48Z
project: orangehrm-pim-automation
type: implementation-plan
item: ORH-MAINT-04
status: implemented
approved: "2026-12-21"
approved-by: Gary Brooks
merge-authority: owner
delivered: "2026-12-23"
delivered-by: Antigravity (merged on owner authority)
pull-request: GBrooks1970/orangehrm-pim-automation#62
merge-commit: d5cb640
language: en-GB
---

# Implementation plan: ORH-MAINT-04 - Smoke search oracle, row-anchored actions, audit and contract hardening, and dependency alignment (v1)

**Goal.** Remediate all actionable findings (`R-01` through `R-07`, plus bounded `R-08` contract hardening) from the merged `Antigravity_Gemini_4_v1` code review (`.review/CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T1507Z/`), deliver P-15 backlog candidates `ORH-CAND-01` and `ORH-CAND-02`, clear the newly disclosed moderate `semver` audit chain (`10` entries), integrate the aligned Serenity/JS + Playwright + `@types/node` dependency batch (superseding open Dependabot PRs `#55` and `#61`), and add the portfolio-wide weekly scheduled dependency-audit workflow (`XPS-01` Decision D6) in one consolidated Tranche 2 pull request.

## Scope, exclusions and acceptance criteria

### In scope
1. **Workstream 1 - Theme 3 test-oracle and synchronisation fixes (`R-01`, `R-02`, `R-03`):**
   - `R-01` (HIGH): Separate navigation/search from presence assertion so `Find an existing employee by name` (the sole `@smoke` scenario) asserts the live filtered result of `When I search the employee list for "Odis"` rather than navigating away and re-searching by full physical name in `Then`. Support selecting the scenario-owned matching option when filtering by a partial term.
   - `R-02` (HIGH): Replace unanchored `EmployeeListPage.firstRowEditButton` and `firstRowDeleteButton` with row-anchored selectors (`editButtonFor(name)` and `deleteButtonFor(name)`) reusing the browser-native XPath row predicate from `EmployeeListRows.ts`, add real-Chromium refresh-race contract tests to `tests/contract/employee-list-rows.contract.ts`, and gate `Then the employee {string} should not appear in the employee list` on a settled empty-search state verified against live OrangeHRM 5.8.1 DOM markup (fixing or wiring `noRecordsBanner` cleanly).
   - `R-03` (MEDIUM): Prove database persistence of nationality edits by reloading the Personal Details page after save (waiting for loading state completion and `nameHeading` / `nationalityDropdown` visibility) before asserting `PersonalDetails.nationality()`, and extract shared `xpathLiteral()` from `EmployeeListRows.ts` into a shared selector helper used by `PersonalDetailsPage.optionNamed()`, `AddEmployeePage.inputByLabel()`, and `AddEmployeePage.errorUnderLabel()`.
2. **Workstream 2 - Stateful API auth and scenario-ownership hardening (`R-04`, `R-05`):**
   - `R-04` (MEDIUM): Require `validate.status >= 300 && validate.status < 400` and a non-empty, non-login/non-installer `Location` header in `OrangeHrm.authenticate()` before caching `session`; add `resetSession()` and clear cached state on readiness retry failure in `scripts/verify-orangehrm-readiness.ts`; extract transport-injected auth helper with unit tests covering HTTP 500/403/200/missing-`Location` and retry recovery.
   - `R-05` (MEDIUM): Register pending UI-created physical employee names in `ScenarioOwnership` before clicking `Save` so `After` removes persisted records even after a post-save UI wait timeout; derive distinct per-key physical Employee Ids (`<= 10` chars) in `ScenarioOwnership.employeeId(logicalId)`; generate bounded `<= 40`-character usernames from `ScenarioOwnership` (matching `ohrm_user.user_name varchar(40)`); wrap `After` cleanup in `try/finally` (`endScenarioOwnership()`); and evaluate `{ empNumber }` lookup in `deleteOwnedEmployee`.
3. **Workstream 3 - Theme 2 P-15 negative controls and CI report/contract guards (`R-06`, `ORH-CAND-01`, `ORH-CAND-02`, bounded `R-08`):**
   - `ORH-CAND-01`: Extract `Verify report data exists` from inline bash in `.github/workflows/ci.yml` into `scripts/verify-report-data.ts` (`npm run test:report-data`), gate the CI step on `if: always() && steps.run-suite.outcome != 'skipped'` (adding `id: run-suite` to `Run suite` so pre-E2E failures report one root cause), and add unit tests proving non-zero exit on missing directory, empty directory, and `<= 2`-byte placeholder JSON alongside passing valid `scenario-*.json`.
   - `ORH-CAND-02` & `R-08` contract hygiene: Strip `#` comment lines before checking command order in `scripts/verify-project-contract.ts`, add bad-input unit tests across `scripts/ci-report-contract.ts` (empty workflow, missing step, removed count check), `scripts/playwright-compatibility.ts` (no Serenity deps, missing lock entries, empty lockfile), `scripts/verify-project-contract.ts`, and `scripts/verify-local-target-contract.ts`. Add loopback guard and non-zero poll-exhaustion failure to `provisioning/phase-a-install.mjs`.
4. **Workstream 4 - Theme 1 & Theme 5 dependency alignment, `semver` audit fix, weekly audit workflow, and Action SHA pinning (`R-06`, `XPS-01` D6):**
   - Align `@serenity-js/*`, `playwright`, `@types/node`, and the `.github/dependabot.yml` Playwright hold in one compatible batch (see Decision `O-1`: `3.50.0` + `1.66.1` + `24.19.5` + hold `>=1.67.0` recommended, superseding Dependabot PRs `#55` and `#61`).
   - Clear all `10` moderate `npm audit` entries (`semver` `GHSA-rfgr-cjwv-66j6`, fixed in `7.8.6`) via scoped `"overrides": { "semver": "7.8.6" }` if upstream transitive pins still resolve `semver@7.8.5` (Decision `O-2`).
   - Add weekly scheduled `.github/workflows/dependency-audit.yml` (`XPS-01` D6, Mondays `06:00 UTC` + `workflow_dispatch`, running `npm ci`, `npm run test:compatibility`, `npm audit --omit=dev`, and `npm audit --audit-level=high` + JSON evidence upload) and pin all GitHub Actions across `.github/workflows/ci.yml` and `.github/workflows/dependency-audit.yml` to 40-char commit SHAs (updating `scripts/verify-project-contract.ts` to validate SHA-pinned Node `24.19.0` setup).
5. **Workstream 5 - Theme 4 documentation reconciliation, config validation, and dead locator cleanup (`R-07`):**
   - Reconcile `docs/architecture.md`, `docs/screenplay-guide.md`, `docs/qa-strategy.md`, `docs/dependency-policy.md`, `docs/backlog.md`, `README.md` Run instructions, and `src/config/screenshots.ts` (correcting the CI default comment and failing fast on unrecognised non-empty `SCREENSHOTS` values with unit test).
   - Remove unused locators (`EmployeeListPage.resultRows`, `AddEmployeePage.middleNameField`), move inline `topBar` from `LogInAsAdmin.ts` into `TopBar.ts`, and remove external sibling project prose references from `docs/architecture.md` and `docs/gherkin-style-guide.md`.

### Out of scope / exclusions
- Migrating off TypeScript `5.9.3` / `ts-node` 10 / `moduleResolution: "node"` (`TS5107` hold remains active under `CODEX-13` until a dedicated ESM/loader spike is proposed separately).
- Adding Firefox or WebKit cross-browser CI jobs or changing OrangeHRM/MySQL digest-pinned container versions.
- Expanding the 7-scenario active E2E contract unless explicitly opted in under Decision `O-3` (by default `default=7`, `smoke=1` is preserved and documented in `docs/qa-strategy.md`).
- Merging any PR autonomously or closing open Dependabot PRs `#55` and `#61` before owner merge of `ORH-MAINT-04` and exact-main CI verification.

### Acceptance criteria
- `npm ci`, `npm run test:compatibility`, `npm run typecheck`, `npm run test:unit`, `npm audit --omit=dev`, `npm audit --audit-level=high`, full `npm audit` (under `O-2(a)`), `npm run test:target-contract`, `npm run test:project-contract`, `npm run test:ui-contract`, `npm run test:report-data` (on a valid fixture), Docker `test:readiness`, `test:api-contract`, full `npm test` (`7/7` E2E), `npm run test:smoke:local` (`1/1`), and `npm run test:report` all pass cleanly.
- All mandatory failing negative controls listed below fail before the fix or on bad inputs and pass after the fix.
- Both `.github/workflows/ci.yml` (`e2e`) and `.github/workflows/dependency-audit.yml` pass on PR CI, and after owner merge exact-main `e2e` + `deploy-pages` pass with live GitHub Pages verified HTTP `200`.

## Current behaviour and evidence gathered before planning

All evidence was gathered read-only on `2026-12-21` against `main` at `31eb8a1` (`dirty=0`):

| Area | Empirical evidence on `main` (`31eb8a1`) | Consequence for the plan |
|---|---|---|
| Open GitHub PRs | 2 Dependabot PRs open: `#55` (`@serenity-js/* 3.49.1`, RED on `e2e` run `49654858103` due to `.github/dependabot.yml` hold `playwright >=1.65.0`) and `#61` (`@types/node 24.19.2 -> 24.19.5`, GREEN on `e2e` run `49654741498`, superseding earlier `#56`). | Aligned dependency batch supersedes `#55` and `#61` cleanly; close both only after `ORH-MAINT-04` merges and passes on `main`. |
| Live `npm audit` | `npm audit --package-lock-only --omit=dev` = `0` vulnerabilities. Full `npm audit --package-lock-only` = **`10` moderate** (`0` high, `0` critical): single root cause `semver` (`GHSA-rfgr-cjwv-66j6`, fixed in `7.8.6`) affecting `@cucumber/cucumber@13.3.0` and all `@serenity-js/*` packages. | Even though `npm audit --audit-level=high` exits `0`, full `npm audit` drifted red since `2026-12-13`; add `semver: 7.8.6` override (`O-2(a)`) and weekly `dependency-audit.yml` (`XPS-01` D6). |
| Latest compatible upstream versions | `npm view` reports `@serenity-js/playwright@3.50.0` (`peerDependencies: playwright-core ~1.66.1`), `@serenity-js/core@3.50.0`, `playwright@1.66.1`, `semver@7.8.6`. | Aligning directly to `3.50.0` + `playwright@1.66.1` + `@types/node@24.19.5` + hold `>=1.67.0` avoids upgrading twice (`3.49.1` then `3.50.0`). |
| Smoke search oracle (`R-01`) | `features/pim-employee-management.feature:10-12` runs `When I search the employee list for "Odis"` then `Then the employee "Odis Adalwin" should appear in the employee list`; `add-employee.steps.ts:37-43` unconditionally calls `SearchForEmployee.selecting(physicalName)` which navigates to `EmployeeListPage.url()` and discards the prior `When` search. | Must decouple search navigation from presence assertion so `When I search the employee list for "Odis"` is actually tested. |
| Row action & delete race (`R-02`) | `OpenEmployeeRecord.ts:18-19` and `DeleteEmployee.ts:17-18` click unanchored `[1]` XPath buttons (`firstRowEditButton`, `firstRowDeleteButton`); `management.steps.ts:50-56` asserts `not(isPresent())` immediately after clicking `Search` without a settled empty-state check; `noRecordsBanner` has zero callers. | Replace with row-anchored `editButtonFor(name)` / `deleteButtonFor(name)` + Chromium contract test + settled post-delete check verified against live OrangeHRM 5.8.1 DOM. |
| Nationality, auth & ownership (`R-03..R-05`) | `management.steps.ts:34-40` reads `PersonalDetails.nationality()` without reload; `PersonalDetailsPage.ts:22` interpolates unescaped single-quoted XPath; `OrangeHrmApiClient.ts:355-429` skips 3xx check and caches `session` across readiness retries; `ScenarioOwnership.ts:67` returns `C10${this.suffix}` for every `logicalId`; `AddEmployee.ts:45` does not cap username length at 40 chars; `browser.hooks.ts:110` sits outside `finally`. | All five defects are deterministic, low-risk fixes backed by fast unit tests plus live Docker E2E verification. |
| CI contract coupling (`R-06`, `ORH-CAND-01/02`) | `scripts/verify-project-contract.ts:85,88` asserts literal `actions/setup-node@v7` and `find docs/reports -name 'scenario-*.json'`, uses comment-blind `workflow.indexOf()`, and checks all relative Markdown links across `docs/`. `ci.yml` has floating `@v7`/`@v5` tags and no weekly audit workflow. | Update `verify-project-contract.ts` and `ci-report-contract.ts` in lockstep with `verify-report-data.ts` extraction and 40-char Action SHA pinning. |

## Proposed design, alternatives, trade-offs and risks

### Design choices
- **Smoke search separation (`R-01`):** Keep `Then the employee {string} should appear in the employee list` as a pure list-assertion step when preceded by `When I search the employee list for {string}` (or add an explicit search step before it in `pim-add-employee.feature` so both feature files stay crystal clear and every `Then` step is read-only). For partial-term search (`"Odis"`), `SearchForEmployee.selectingPartial(term, expectedOptionText)` or `SearchForEmployee.byNameText(term)` enters `"Odis"` and selects the option matching the scenario-owned physical employee (or clicks `Search` on the typed partial term without navigating away in `Then`) so a broken partial search or wrong term fails the `Then` assertion deterministically.
- **Row-anchored actions (`R-02`):** Extract `employeeRowXpath(name)` and `xpathLiteral(value)` into `src/interactions/xpath.ts` and compose `EmployeeListPage.editButtonFor(name)` and `EmployeeListPage.deleteButtonFor(name)` directly on the matched row XPath. Before implementing the post-delete settled-empty wait, inspect the live OrangeHRM 5.8.1 DOM inside Docker (`"No Records Found"` span/banner vs `.oxd-table-body` text) so the selector matches the real container markup rather than guessing.
- **Dependency alignment (`O-1` / `O-2`):** Move directly to `@serenity-js/*@3.50.0` + `playwright@1.66.1` + `@types/node@24.19.5` + `.github/dependabot.yml` hold `playwright >=1.67.0` (verified single `playwright-core` resolution via `test:compatibility`), with a scoped `"overrides": { "semver": "7.8.6" }` if `npm audit` still flags `semver@7.8.5`. Keep `docs/dependency-policy.md` and `verify-project-contract.ts` aligned in the same commit.
- **Report-data gate & weekly audit (`ORH-CAND-01`, `D6`):** Create `scripts/verify-report-data.ts` exporting `verifyReportDataDirectory(dir)` (pure/injectable) plus CLI entry `npm run test:report-data`, called from `.github/workflows/ci.yml` under `if: always() && steps.run-suite.outcome != 'skipped'`. Add `.github/workflows/dependency-audit.yml` (Mondays `06:00 UTC` + `workflow_dispatch`, `permissions: { contents: read }`, `timeout-minutes: 10`, 40-char SHA-pinned `actions/checkout`, `actions/setup-node`, `actions/upload-artifact`).

### Alternatives considered
1. **Option A (Recommended): Consolidated `ORH-MAINT-04` PR covering `R-01..R-07`, `ORH-CAND-01/02`, aligned `3.50.0`/`1.66.1` + `semver@7.8.6`, and weekly `dependency-audit.yml`.**
   - *Pros:* Resolves all high-value runtime/oracle defects, P-15 candidates, red Dependabot PR #55, and `XPS-01` D6 in one cohesive, full-Docker CI-verified review.
   - *Cons:* Touches both test code and dependencies (mitigated by strict isolated commits: approval -> dependencies/audit -> oracle/API fixes -> P-15 contract gates -> workflows & docs).
2. **Option B: Split into two PRs (dependencies/CI first, then oracle/ownership fixes).**
   - *Pros:* Smaller diffs per PR.
   - *Cons:* Doubles owner review/merge cycles and duplicates `docs/backlog.md` and full Docker E2E/Pages runs.

### Risks and mitigations
- **Risk 1 - `@serenity-js/*@3.50.0` breaking API or Node range change:** Verify `npm view @serenity-js/core@3.50.0 engines` and run `test:compatibility`, `typecheck`, `test:unit`, `test:ui-contract`, and Docker E2E immediately after lockfile update; if `3.50.0` introduces an incompatible breaking change, fall back cleanly to `3.49.1` + `playwright@1.65.1` (hold `>=1.66.0`) and report the finding before continuing.
- **Risk 2 - Local Docker daemon availability:** Docker Desktop was stopped locally during Tranche 1; all static/unit/contract/Chromium checks run locally, while full Docker Compose E2E (`test:readiness`, `test:api-contract`, `npm test` `7/7`, `test:report`) runs either locally if Docker is started or cleanly on hosted PR CI (`ubuntu-latest`) before owner merge.

## Steps

1. After explicit owner approval, record the verbatim decision under `## Owner authorisation`, update `docs/implementation-plans/_index.md` (`version: 11`), cut branch `maint/orh-maint-04-oracles-gates-deps-audit` from `main` (`31eb8a1`), and commit the approval record first before editing code or dependencies.
2. **Commit 2 (Dependencies & audit - isolated for rollback):** Update `package.json`, `package-lock.json`, `.github/dependabot.yml`, and `docs/dependency-policy.md` per approved `O-1` and `O-2`; verify `npm ci`, `npm run test:compatibility`, `npm run typecheck`, `npm audit --omit=dev`, and `npm audit`.
3. **Commit 3 (Workstreams 1 & 2 - oracle, auth & ownership fixes):** Extract `src/interactions/xpath.ts`; fix `R-01` smoke search oracle, `R-02` row-anchored edit/delete + settled post-delete check + Chromium refresh contract test, `R-03` nationality reload persistence + escaped option XPath, `R-04` `authenticate()` 3xx/`Location` validation + `resetSession()` + unit tests, and `R-05` pending-cleanup registration + unique `employeeId()` + `<= 40`-char usernames + `try/finally` hook + unit tests.
4. **Commit 4 (Workstream 3 - `ORH-CAND-01`, `ORH-CAND-02` & `R-08` contract guards):** Extract `scripts/verify-report-data.ts` + unit tests, strip `#` comments in `scripts/verify-project-contract.ts`, add bad-input unit tests for all four contract/compatibility scripts, and harden `provisioning/phase-a-install.mjs`.
5. **Commit 5 (Workstreams 4 & 5 - workflows, docs & dead locators):** Pin all GitHub Actions to 40-char SHAs in `.github/workflows/ci.yml` (with `id: run-suite` and `steps.run-suite.outcome != 'skipped'`), add `.github/workflows/dependency-audit.yml` (`D6`), fail fast on invalid `SCREENSHOTS` in `src/config/screenshots.ts` + unit test, clean dead/misplaced locators (`LogInAsAdmin.ts`, `TopBar.ts`, `EmployeeListPage.ts`, `AddEmployeePage.ts`), and reconcile `docs/architecture.md`, `docs/screenplay-guide.md`, `docs/qa-strategy.md`, `docs/backlog.md`, and `README.md`.
6. Run the full verification sequence + mandatory negative controls, author an immutable implementation log (`docs/implementation-logs/2026-12-21_orh-maint-04-*.md`) and walkthrough, push the branch, open one unmerged PR, verify PR CI (`e2e` and `dependency-audit`) green, and stop for explicit owner merge authority.
7. After owner merge and exact-main `e2e` + `deploy-pages` verification, close superseded Dependabot PRs `#55` and `#61`, mark `ORH-MAINT-04` `implemented`, and update paired portfolio handover `v8` + `portfolio-prompts/registry.yml` in a follow-up close-out batch.

## Verification (including mandatory failing negative controls)

- **Positive checks:**
  - `npm ci && npm run test:compatibility && npm run typecheck && npm run test:unit`
  - `npm audit --omit=dev && npm audit --audit-level=high` (and full `npm audit` = `0` under `O-2(a)`)
  - `npm run test:target-contract && npm run test:project-contract && npm run test:ui-contract`
  - Docker-backed (local if Docker is running, and mandatory on hosted PR CI): `test:readiness`, `test:api-contract`, `npm test` (`7/7` E2E), `npm run test:smoke:local` (`1/1`), `npm run test:report-data`, `npm run test:report`, teardown, and `dependency-audit.yml`.
- **Mandatory failing negative controls:**
  1. `R-01` smoke-search probe: temporarily supply a non-matching term in the smoke search scenario -> scenario **must fail** (proving `Then` no longer masks `When`).
  2. `R-02` Chromium row-anchor contract: real-Chromium HTML fixture with stale row-1 buttons replaced after 100 ms -> old `[1]` selector clicks stale row 1 (fails), row-anchored selector waits and clicks the target row (passes).
  3. `R-04` auth unit tests: HTTP `500`, `403`, `200`, or missing `Location` on `POST auth/validate` throws and does not populate `session`; retry after `resetSession()` succeeds.
  4. `R-05` ownership unit tests: `employeeId('A') !== employeeId('B')`, length `<= 10`; long-name username length `<= 40`.
  5. `ORH-CAND-01` unit tests: `verifyReportDataDirectory` exits non-zero / throws on missing folder, empty folder, and `<= 2`-byte placeholder JSON, and passes on valid `scenario-*.json`.
  6. `ORH-CAND-02` unit tests: commented-out `# npm run test:unit` fails `verify-project-contract`; empty/broken workflow fails `ci-report-contract`; empty lockfile or missing Serenity entries fail `playwright-compatibility`; invalid `SCREENSHOTS=failure` throws.

## Delivery

- Single topic branch `maint/orh-maint-04-oracles-gates-deps-audit` in `GBrooks1970/orangehrm-pim-automation` targeting `main`, unmerged PR; **Gary Brooks** retains sole merge authority.
- Superseded Dependabot PRs `#55` and `#61` are closed only after owner merge and exact-main CI verification.

## Rollback

- Single revert PR (`git revert -m 1 <merge-sha>`) restores `main` cleanly.
- Because the dependency alignment commit (Step 2) is isolated from oracle/contract fixes (Steps 3-5), the toolchain bump can be reverted independently without losing `R-01..R-05` or `ORH-CAND-01/02` fixes.

## Decisions put to the owner

| Decision | Options | Recommended | Owner's answer |
|---|---|---|---|
| **O-1 - Serenity/JS and Playwright alignment batch (superseding PRs `#55` and `#61`)** | (a) Align directly to `@serenity-js/*@3.50.0` + `playwright@1.66.1` + `@types/node@24.19.5` + Dependabot hold `>=1.67.0` (falling back to `3.49.1` + `1.65.1` only if `3.50.0` breaks compatibility); (b) Align only to PR #55's `3.49.1` + `playwright@1.65.1` + `@types/node@24.19.5` + hold `>=1.66.0`; (c) Hold at `3.49.0` / `1.64.1` and close PR `#55`. | **(a)** Align directly to `3.50.0` + `1.66.1` + `24.19.5` so the repo is current in one cycle rather than immediately behind again. | **(a)** Approved 2026-12-21 (`3.50.0` + `1.66.1` + `24.19.5` + hold `>=1.67.0`; fallback to `3.49.1` + `1.65.1` + `>=1.66.0` only on breakage; preserve `CODEX-13` TS `<6.0.0` hold). |
| **O-2 - Newly disclosed moderate `semver` (`GHSA-rfgr-cjwv-66j6`, 10 entries)** | (a) Add scoped `"overrides": { "semver": "7.8.6" }` if transitive pins still resolve `semver@7.8.5`, restoring `0/0` full `npm audit`; (b) Leave moderate `semver` unpatched under `--audit-level=high` and record in `docs/dependency-policy.md`. | **(a)** Scoped `semver: 7.8.6` patch override restores `0` vulnerabilities across all severities with negligible compatibility risk. | **(a)** Approved 2026-12-21 (scoped `"overrides": { "semver": "7.8.6" }` if needed to achieve `0` prod / `0` total vulnerabilities, documented in `docs/dependency-policy.md`). |
| **O-3 - E2E scenario count (`R-08` validation breadth)** | (a) Keep the exact `default=7` / `smoke=1` showcase contract (documenting the bounded validation scope explicitly in `docs/qa-strategy.md`) and focus E2E changes on fixing `R-01..R-03`; (b) Add 2-3 new ISTQB validation E2E scenarios (updating `verify-project-contract.ts` from `7` to `9` or `10`). | **(a)** Keep `default=7` / `smoke=1` bounded and rock-solid during this Tranche 2 maintenance pass. | **(a)** Approved 2026-12-21 (preserve exact `default=7` / `smoke=1` scenario contract). |
| **O-4 - Plan approval** | (a) Approve `ORH-MAINT-04 v1` as proposed with `O-1..O-3` above (owner retains explicit merge authority); (b) Request revisions before implementation; (c) Defer. | **(a)** Approve `ORH-MAINT-04 v1`. | **(a)** Approved 2026-12-21 by Gary Brooks; owner retains sole merge authority; Dependabot PRs `#55` and `#61` remain open until post-merge exact-main CI passes. |

## Owner authorisation

- **Approved date:** `2026-12-21`
- **Approved by:** `Gary Brooks`
- **Merge authority:** `owner` (explicit owner merge authority required; PR must remain unmerged until authorised)
- **Approved choices:** `O-1(a)`, `O-2(a)`, `O-3(a)`, `O-4(a)`
- **Verbatim approval record:**

> Plan approved:
> 1 - auth-separation-screenplay-poc
> 2 - bfx-ws-screenplay
> 3 - auth-separation
> 4 - saleor-graphql-automation
> 5 - orangehrm-pim-automation

Open Dependabot PRs `#55` and `#61` are deliberately left open until after the owner merges this pull request and exact-main CI passes.

## Outcome

Implementation completed on branch `maint/orh-maint-04-oracles-gates-deps-audit` and opened as
unmerged [PR #62](https://github.com/GBrooks1970/orangehrm-pim-automation/pull/62). Status remains
`in-progress` (`delivered: in-progress`) pending explicit owner merge authority and post-merge
exact-main CI + GitHub Pages verification.

- **Commit sequence:** `cb83c99` (approval-first record) -> `e1a7e63` (isolated dependency alignment
  + `semver@7.8.6` override) -> `a5c4f6c` (Workstreams 1 & 2) -> `99a0cc3` (Workstream 3) ->
  `0fba97d` (Workstreams 4 & 5) -> `9e484a6` (OrangeHRM 5.8.1 `422 invalidParamKeys: ["empNumber"]`
  cleanup read-back classification discovered on live CI run `50929048636`) -> `dae4560` (initial
  evidence/log commit) -> `bf52096` (`SearchForEmployee.ts` `submitSearch()` post-search settle
  fix for pre-search row detachment caught on live CI run `50931480308`) -> final evidence addendum.
- **Local verification (Node `v24.18.0`, Docker stopped locally):**
  - `npm ci`: 207 packages added, 208 audited, `0` vulnerabilities.
  - `npm run test:compatibility`: `Serenity/JS 3.50.0` + `Playwright 1.66.1` single core `~1.66.1`.
  - `npm run typecheck`: exit `0`.
  - `npm run test:unit`: **78/78 pass** (0 fail, 0 skipped, 32.49s).
  - `npm audit --omit=dev`: `0` vulnerabilities; `npm audit --audit-level=high`: `0` vulnerabilities;
    full `npm audit`: `0` vulnerabilities.
  - `npm run test:target-contract`: pass.
  - `npm run test:project-contract`: pass (`default=7`, `smoke=1`, 10 CI script calls, ordered
    gates, SHA-pinned Actions, all relative Markdown links verified).
  - `npm run test:ui-contract` (real Chromium): **11/11 pass** (0 fail, 0 skipped, 19.47s).
  - All six mandatory negative controls (`R-01`, `R-02`, `R-04`, `R-05`, `ORH-CAND-01`,
    `ORH-CAND-02`/`R-07`/`R-08`) empirically proven.
- **Hosted GitHub Actions PR CI (full Docker Compose OrangeHRM 5.8.1 + MySQL 8.0.46):**
  - On `9e484a6`: `dependency-audit` run [`50930445758`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50930445758)
    **PASS** (17s) and `e2e` run [`50930445958`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50930445958)
    **PASS** (3m0s, 7/7 E2E).
  - On `bf52096` (after fixing the pre-search row detachment race observed in `50931480308`):
    `dependency-audit` run [`50932320114`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50932320114)
    **PASS** (15s, `0` prod / `0` high, uploaded `dependency-audit-evidence`, 620 bytes) and `e2e`
    run [`50932320186`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50932320186)
    **PASS** (2m57s, 78/78 unit, 11/11 Chromium UI contracts, 38 Markdown files, Docker readiness
    1 attempt / 461ms, 1/1 API contract, **7/7 E2E scenarios** in `36s 564ms` total / `36s 841ms`
    real, `npm run test:report-data` 7 JSONs, Serenity HTML report render and Pages artifact upload
    `3,104,659 bytes`, teardown; `deploy-pages` correctly skipped on PR).
- **Records:** See [implementation log](../implementation-logs/2026-12-21_orh-maint-04-oracles-gates-deps-and-audit.md)
  and [walkthrough](../walkthroughs/2026-12-21_orh-maint-04-oracles-gates-deps-and-audit.md).
- **Merge & exact-head `main` verification (2026-12-23):** Final PR head `fb5ffb2` passed `e2e` ([`50933115829`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50933115829), 7/7 Docker E2E) and `dependency-audit` ([`50933115849`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50933115849)). Owner authorised merge of [PR #62](https://github.com/GBrooks1970/orangehrm-pim-automation/pull/62) into `main` at `d5cb640` (`2026-12-23`). Exact-head post-merge `main` `e2e` run [`51292265803`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/51292265803) passed (`3m7s`, Docker 7/7 + `deploy-pages` `9s`), live GitHub Pages (`https://gbrooks1970.github.io/orangehrm-pim-automation/`) returned HTTP `200` (`66,110` bytes — `Serenity Reports`), and Dependabot automatically closed superseded PRs `#55` and `#61` (zero open PRs remain). Plan closed (`status: implemented`, `delivered: "2026-12-23"`).
