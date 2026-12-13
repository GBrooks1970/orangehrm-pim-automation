# Risks and Issues

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T1507Z.md) | [Next: Project Review ->](03_PROJECT_REVIEWS/PROJECT_001_ORANGEHRM_PIM_AUTOMATION.md)

**Reviewer:** AI assistant (Antigravity Gemini 4)
**Date:** 2026-12-13T15:07Z

Risks are ordered from highest to lowest severity based on evidence inspected at `main` (`d131718a863d71aceaab48df32846d2625621abf`).

---

## R-01 (HIGH): Smoke search scenario discards its own `When` step and never asserts partial-name search

- **Risk Description / Explanation:**
  The sole `smoke` scenario -- `Find an existing employee by name` -- searches the Employee List by first name (`"Odis"`), then invokes the shared `Then` step `the employee "Odis Adalwin" should appear in the employee list`. However, that `Then` step unconditionally navigates back to the Employee List URL and performs a brand-new search using the full physical name (`"Odis Adalwin<suffix>"`), wiping out the page state produced by the `When` step before any assertion runs.

- **Evidence Outline:**
  - [pim-employee-management.feature](../../features/pim-employee-management.feature) (lines 10-12):
    ```gherkin
    Scenario: Find an existing employee by name
      When I search the employee list for "Odis"
      Then the employee "Odis Adalwin" should appear in the employee list
    ```
  - [management.steps.ts](../../src/step-definitions/management.steps.ts) (lines 14-19):
    ```typescript
    // src/step-definitions/management.steps.ts (lines 14-19)
    When('I search the employee list for {string}', async (term: string) => {
        const physicalTerm = scenarioOwnership().resolveEmployeeName(term);
        await actorCalled('User').attemptsTo(
            SearchForEmployee.selecting(physicalTerm),
        );
    });
    ```
  - [add-employee.steps.ts](../../src/step-definitions/add-employee.steps.ts) (lines 37-43):
    ```typescript
    // src/step-definitions/add-employee.steps.ts (lines 37-43)
    Then('the employee {string} should appear in the employee list', async (name: string) => {
        const physicalName = scenarioOwnership().resolveEmployeeName(name);
        await actorCalled('User').attemptsTo(
            SearchForEmployee.selecting(physicalName),
            Wait.upTo(SETTLE).until(EmployeeListRows.matching(physicalName), isPresent()),
        );
    });
    ```
  - [SearchForEmployee.ts](../../src/tasks/SearchForEmployee.ts) (lines 13-21): `SearchForEmployee.selecting(name)` starts with `Navigate.to(EmployeeListPage.url())`, resetting the list and discarding the prior search.
  - [ScenarioOwnership.ts](../../src/support/ScenarioOwnership.ts) (lines 57-60) and [scenario-ownership.test.ts](../../tests/unit/scenario-ownership.test.ts) (line 14): `resolveEmployeeName('Odis')` returns `'Odis'` unchanged, so the `When` step selects whichever autocomplete entry happens to appear first for `"Odis"`.

- **Impact Analysis:**
  The `When I search the employee list for "Odis"` behaviour is never actually verified. If partial-name autocomplete failed to match the newly seeded employee, selected an orphaned `"Odis"` record from a persistent volume, or returned wrong rows after clicking `Search`, the scenario would still pass because the `Then` step reloads the page and executes a different, exact full-name search. As this scenario is the repository's entire `smoke` subset, a broken partial-name search would go undetected while every run pays double navigation latency.

- **Refactor Recommendation and Strategy:**
  1. Separate **navigating/filtering** from **asserting presence** so `Then` steps stay read-only assertions where a preceding `When` already drove the search (for example, keep `Then the employee {string} should appear in the search results` pure with `Wait.upTo(SETTLE).until(EmployeeListRows.matching(physicalName), isPresent())`, and use an explicit search-and-confirm phrasing or explicit `When I search...` step in `pim-add-employee.feature`).
  2. When filtering by a partial term such as `"Odis"`, ensure the autocomplete selector can select an option containing the scenario-owned physical name (or verify that typing the partial term returns the scenario-owned row without relying on a fresh full-name re-search).
  3. Prove the defect with a negative control (for instance, temporarily pointing the `When` step at a non-matching term and confirming the search scenario fails rather than passing via the `Then` step).

---

## R-02 (HIGH): Unanchored first-row edit/delete buttons race table refresh, and delete verification ignores `noRecordsBanner`

- **Risk Description / Explanation:**
  `ORH-MAINT-03` fixed the populated-table refresh race inside `EmployeeListRows.matching()`, yet `OpenEmployeeRecord` and `DeleteEmployee` still locate row action buttons with an unanchored `[1]` XPath against the whole `.oxd-table-body` immediately after clicking `Search`. Conversely, the post-delete absence check waits for `not(isPresent())` immediately after clicking `Search` without waiting for the search results to settle, leaving `EmployeeListPage.noRecordsBanner` as unused dead code.

- **Evidence Outline:**
  - [EmployeeListPage.ts](../../src/interactions/EmployeeListPage.ts) (lines 29-43):
    ```typescript
    // src/interactions/EmployeeListPage.ts (lines 31-43)
    noRecordsBanner: PageElement.located(By.xpath(
        `//div[contains(@class,'oxd-table-body')]//*[normalize-space(.)='No Records Found']`))
        .describedAs('"No Records Found" banner'),

    firstRowEditButton: PageElement.located(By.xpath(
        `(//div[contains(@class,'oxd-table-body')]//button[.//i[contains(@class,'bi-pencil-fill')]])[1]`))
        .describedAs('edit (open record) button on the first row'),
    firstRowDeleteButton: PageElement.located(By.xpath(
        `(//div[contains(@class,'oxd-table-body')]//button[.//i[contains(@class,'bi-trash')]])[1]`))
        .describedAs('delete button on the first row'),
    ```
  - [OpenEmployeeRecord.ts](../../src/tasks/OpenEmployeeRecord.ts) (lines 14-21) and [DeleteEmployee.ts](../../src/tasks/DeleteEmployee.ts) (lines 13-22): both call `SearchForEmployee.selecting(name)` -- which ends immediately after `Click.on(EmployeeListPage.searchButton)` -- and then wait for `firstRowEditButton` or `firstRowDeleteButton` `isPresent()` before clicking it.
  - [SearchForEmployee.ts](../../src/tasks/SearchForEmployee.ts) (lines 26-33) and [management.steps.ts](../../src/step-definitions/management.steps.ts) (lines 50-56):
    ```typescript
    // src/step-definitions/management.steps.ts (lines 50-56)
    Then('the employee {string} should not appear in the employee list', async (name: string) => {
        const physicalName = scenarioOwnership().resolveEmployeeName(name);
        await actorCalled('User').attemptsTo(
            SearchForEmployee.byNameText(physicalName),
            Wait.upTo(SETTLE).until(EmployeeListRows.matching(physicalName), not(isPresent())),
        );
    });
    ```
  - Repository-wide symbol search across `src/`, `tests/`, and `scripts/` confirms `noRecordsBanner` (line 31) and `resultRows` (line 26) have zero callers.

- **Impact Analysis:**
  1. **Wrong-row edit/delete race:** When `EmployeeListPage.url()` loads, OrangeHRM renders the unfiltered employee list (which always contains baseline employee `"HR Admin"` plus any other records). Its first row already has both `bi-pencil-fill` and `bi-trash` buttons in the DOM before the `Search` API response replaces `.oxd-table-body`. Under CI CPU contention (the exact condition that triggered `ORH-MAINT-03`), `OpenEmployeeRecord` or `DeleteEmployee` can click row 1 *before* Vue re-renders the filtered result, opening or attempting to delete the wrong employee.
  2. **Vacuous post-delete pass:** In `SearchForEmployee.byNameText`, `.oxd-autocomplete-dropdown` appears immediately with `"Searching...."`, so `Click.on(searchButton)` can fire before autocomplete settles, and `Wait.upTo(SETTLE).until(EmployeeListRows.matching(physicalName), not(isPresent()))` succeeds immediately on poll 1 if the table is still loading or empty -- even if the delete had failed or the search response had not yet rendered.

- **Refactor Recommendation and Strategy:**
  1. Replace `firstRowEditButton` and `firstRowDeleteButton` with row-anchored selectors (e.g., `EmployeeListPage.editButtonFor(name)` and `EmployeeListPage.deleteButtonFor(name)`) built on the same browser-native XPath predicate as `EmployeeListRows.matching(name)` so the button cannot match until the target employee's row is in the DOM.
  2. Extend [employee-list-rows.contract.ts](../../tests/contract/employee-list-rows.contract.ts) with a real-Chromium refresh contract proving that row-anchored edit/delete actions wait through a populated-table replacement and act on the target row rather than stale row 1.
  3. In `Then the employee {string} should not appear in the employee list`, wait for a settled search state (such as `EmployeeListPage.noRecordsBanner` visible or a non-loading table completion signal -- verified against live OrangeHRM 5.8.1 markup, since `"No Records Found"` renders in `.orangehrm-horizontal-padding span` / table header on some 5.x views, which must be confirmed against the Docker target) before asserting `EmployeeListRows.matching(physicalName)` is `not(isPresent())`.

---

## R-03 (MEDIUM): Nationality edit assertion can pass on unsaved client-side state, and option XPath is unescaped

- **Risk Description / Explanation:**
  After selecting `"British"` in the Nationality dropdown and clicking `Save`, the update-nationality scenario asserts `PersonalDetails.nationality()` equals `"British"` immediately on the same page without reloading or re-opening the record. In addition, `PersonalDetailsPage.optionNamed(value)` interpolates `value` raw into single quotes in XPath.

- **Evidence Outline:**
  - [EditPersonalDetails.ts](../../src/tasks/EditPersonalDetails.ts) (lines 13-21):
    ```typescript
    // src/tasks/EditPersonalDetails.ts (lines 14-21)
    setNationality: (value: string) =>
        Task.where(`#actor sets the nationality to "${value}"`,
            Click.on(PersonalDetailsPage.nationalityDropdown),
            Wait.upTo(RENDER).until(PersonalDetailsPage.optionNamed(value), isPresent()),
            Click.on(PersonalDetailsPage.optionNamed(value)),
            Click.on(PersonalDetailsPage.saveButton),
            Wait.upTo(RENDER).until(PersonalDetailsPage.nationalityDropdown, isVisible()),
        ),
    ```
  - [management.steps.ts](../../src/step-definitions/management.steps.ts) (lines 34-40):
    ```typescript
    // src/step-definitions/management.steps.ts (lines 34-40)
    Then('the employee record should show the nationality {string}', async (value: string) => {
        await actorCalled('User').attemptsTo(
            Wait.upTo(SETTLE).until(PersonalDetails.nationality(), equals(value)),
        );
    });
    ```
  - Contrast with [add-employee.steps.ts](../../src/step-definitions/add-employee.steps.ts) (lines 47-53), which re-opens the record (`OpenEmployeeRecord.named`) before asserting `PersonalDetails.name()`.
  - [PersonalDetailsPage.ts](../../src/interactions/PersonalDetailsPage.ts) (lines 21-23):
    ```typescript
    // src/interactions/PersonalDetailsPage.ts (lines 21-23)
    optionNamed: (value: string) => PageElement.located(By.xpath(
        `//div[contains(@class,'oxd-select-option')][normalize-space(.)='${value}']`))
    ```
    Compare with [EmployeeListRows.ts](../../src/questions/EmployeeListRows.ts) (lines 3-5), which escapes apostrophes via `xpathLiteral()`.

- **Impact Analysis:**
  Because clicking the dropdown option immediately sets the displayed dropdown text to `"British"` in client-side Vue state *before* `Save` is clicked, and `nationalityDropdown` stays visible during the asynchronous `PUT`, `Wait.upTo(SETTLE).until(PersonalDetails.nationality(), equals('British'))` can resolve on poll 1 without proving the backend persisted the change. A broken `Save` button or HTTP 500 on update could therefore pass silently, contradicting the project's documented rule of asserting persisted state ([architecture.md](../../docs/architecture.md), lines 178-182). Separately, passing a nationality containing an apostrophe (for example `Cote d'Ivoire`) would fail with an XPath syntax error.

- **Refactor Recommendation and Strategy:**
  1. Wait for the save spinner/loading indicator to finish and reload the Personal Details page (`Page.current().reload()` followed by waiting for `PersonalDetailsPage.nameHeading` and `PersonalDetailsPage.nationalityDropdown` to be visible) before asserting `PersonalDetails.nationality()`, so the assertion reads freshly fetched database state.
  2. Extract `xpathLiteral()` from [EmployeeListRows.ts](../../src/questions/EmployeeListRows.ts) into a shared selector helper and use it in `PersonalDetailsPage.optionNamed()`, `AddEmployeePage.inputByLabel()`, and `AddEmployeePage.errorUnderLabel()`.

---

## R-04 (MEDIUM): `OrangeHrm.authenticate()` ignores non-redirect HTTP statuses and caches an unauthenticated session across readiness retries

- **Risk Description / Explanation:**
  `OrangeHrm.authenticate()` checks `Location` header substrings for `/installer` and `/auth/login`, but never verifies that `POST auth/validate` actually returned a 3xx redirect response. It then unconditionally stores the cookie in a module-level `session` variable that short-circuits all subsequent `authenticate()` calls, including retries inside the readiness gate.

- **Evidence Outline:**
  - [OrangeHrmApiClient.ts](../../src/api/OrangeHrmApiClient.ts) (lines 355-356, 401-429):
    ```typescript
    // src/api/OrangeHrmApiClient.ts (lines 355-356, 419-429)
    authenticate: async (signal?: AbortSignal): Promise<void> => {
        if (session) return;
        ...
        const location = validate.headers.get('location') ?? '';
        if (isInstallerRoute(location)) { throw new Error(...); }
        if (isAuthenticationRejected(location)) { throw new Error(...); }
        session = cookie;
    },
    ```
  - [verify-orangehrm-readiness.ts](../../scripts/verify-orangehrm-readiness.ts) (lines 20-25):
    ```typescript
    // scripts/verify-orangehrm-readiness.ts (lines 20-25)
    const result = await waitForReadiness(
        async remainingMs => {
            const signal = AbortSignal.timeout(Math.max(1, Math.floor(remainingMs)));
            await OrangeHrm.authenticate(signal);
            return OrangeHrm.verifyEmployeeApiReady(signal);
        },
        ...
    );
    ```
  - Unlike `EmployeeFixtureClient` ([employee-fixture-client.test.ts](../../tests/unit/employee-fixture-client.test.ts)), `OrangeHrm.authenticate()` and `OrangeHrm.verifyEmployeeApiReady()` use global `fetch` and module-level mutable `session`, with no unit tests covering HTTP 500/403/200 validation responses or retry recovery.

- **Impact Analysis:**
  If `POST auth/validate` fails transiently during cold boot (for example HTTP 500, 502, 503, or 403 without a `Location` header), `authenticate()` treats `location === ''` as a successful login and caches the anonymous login-page cookie in `session`. `verifyEmployeeApiReady()` then fails with HTTP 401, and on every subsequent retry inside `waitForReadiness()` the early `if (session) return;` skips re-authentication -- turning a recoverable 2-second transient error into a guaranteed 120-second readiness timeout.

- **Refactor Recommendation and Strategy:**
  1. Require `validate.status >= 300 && validate.status < 400` and a non-empty `Location` header (neither installer nor login) before assigning `session = cookie`; throw a descriptive error containing `validate.status` and response snippet otherwise.
  2. Add an explicit `resetSession()` or `authenticate({ force: true, signal })` option and clear the cached session when `verifyEmployeeApiReady()` fails inside `waitForReadiness()`.
  3. Extract the authentication exchange into a transport-injected helper (mirroring `EmployeeFixtureClient`) and add deterministic unit tests in `tests/unit/` for 500/403/missing-Location responses and retry recovery.

---

## R-05 (MEDIUM): Scenario-ownership cleanup gaps on UI timeouts, logical-ID collisions, and unbounded username length

- **Risk Description / Explanation:**
  While `ScenarioOwnership` and the `After` hook substantially improved isolation under `CODEX-10`, four edge cases remain: UI-created records are only registered *after* post-save UI waits succeed; `ScenarioOwnership.employeeId()` collapses distinct logical IDs in one scenario to the same physical ID; issued usernames are not length-bounded against MySQL's `varchar(40)` column; and `endScenarioOwnership()` is not inside a `finally` block.

- **Evidence Outline:**
  - [add-employee.steps.ts](../../src/step-definitions/add-employee.steps.ts) (lines 17-33): `ownership.ownEmployee(await OrangeHrm.requireEmployee(...))` executes only after `AddEmployee.named` / `AddEmployee.withLoginDetails` finishes waiting 15 s for `PersonalDetailsPage.nameHeading`. Similarly, [IssuedAccount.ts](../../src/tasks/IssuedAccount.ts) (line 19) registers `ownUser` only in the second `Then` step.
  - [ScenarioOwnership.ts](../../src/support/ScenarioOwnership.ts) (lines 62-70):
    ```typescript
    // src/support/ScenarioOwnership.ts (lines 62-70)
    employeeId(logicalId: string): string {
        const existing = this.employeeIds.get(logicalId);
        if (existing) return existing;

        // OrangeHRM's configured Employee Id ceiling is ten characters.
        const allocated = `C10${this.suffix}`;
        this.employeeIds.set(logicalId, allocated);
        return allocated;
    }
    ```
    Calling `employeeId('ID-A')` and `employeeId('ID-B')` in the same scenario maps both keys to the identical `C10${this.suffix}` value.
  - [AddEmployee.ts](../../src/tasks/AddEmployee.ts) (line 45) vs [seed.sql](../../db/seed.sql) (line 4740): `ohrm_user.user_name` is `varchar(40)`. Line 45 builds `` `${firstName}.${lastName}.${Date.now().toString(36)}`.toLowerCase() `` where `lastName` is already suffixed up to 30 chars (plus `.` + 8-char base-36 timestamp), which works for `"Marcus"`/`"Hale"` (26 chars) but silently exceeds 40 characters for longer names.
  - [browser.hooks.ts](../../src/hooks/browser.hooks.ts) (lines 90-114): `endScenarioOwnership()` sits at line 110 outside a `try ... finally`, and [OrangeHrmApiClient.ts](../../src/api/OrangeHrmApiClient.ts) (lines 253, 279) queries pre-/post-delete read-back by `nameOrId: exactName` with `limit: '50'` instead of `{ empNumber: String(employee.empNumber) }` (which `verifyPersistedEmployee` already uses at line 206).

- **Impact Analysis:**
  A post-save UI render timeout leaves an orphaned employee (and enabled login user) on a persistent local Docker volume even though `After` runs. Any future scenario referencing two distinct Employee Ids or a longer employee name with login details will hit silent ID collisions or a 40-character form/database rejection.

- **Refactor Recommendation and Strategy:**
  1. Record allocated physical names as pending cleanup candidates in `ScenarioOwnership` before UI submission so `After` looks up and removes any persisted matching employee if the step failed before `ownEmployee()`.
  2. Derive distinct per-key physical Employee Ids inside `ScenarioOwnership.employeeId()` (for example `C10` + 5-char scenario token + 2-digit sequence index) within the 10-character ceiling, and add a unit test asserting `employeeId('A') !== employeeId('B')`.
  3. Generate bounded `<= 40`-character usernames from `ScenarioOwnership` (replacing `Date.now().toString(36)`), wrap `After` in `try { ... } finally { endScenarioOwnership(); }`, and check whether `{ empNumber }` can replace `nameOrId` in `deleteOwnedEmployee` so edits to an employee's name cannot evade cleanup.

---

## R-06 (MEDIUM): Recurring Dependabot split-core breakage (PR #55), secondary CI failure noise, and unproved report/contract negative controls (`ORH-CAND-01`/`02`)

- **Risk Description / Explanation:**
  The repository's dependency and CI governance gates are well designed, yet three operational cracks are visible right now: open Dependabot PR #55 has been failing CI since 2026-12-01 because `.github/dependabot.yml` blocks `playwright` from advancing alongside `@serenity-js/*`; an early CI failure triggers a second red step (`Verify report data exists`) due to unconditional `if: always()`; and the two 2026-12-13 backlog candidates (`ORH-CAND-01`, `ORH-CAND-02`) identify missing runtime negative controls on the report-data count and contract scripts.

- **Evidence Outline:**
  - Open GitHub PRs inspected on 2026-12-13:
    - **PR #55** (`@serenity-js/*` `3.49.0 -> 3.49.1`): CI run [`46755753357`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/46755753357) failed on 2026-12-01 at step 5 (`Verify Serenity and Playwright compatibility`) with `Multiple or nested playwright-core versions resolved in package-lock.json (node_modules/playwright-core@1.65.1, node_modules/playwright/node_modules/playwright-core@1.64.1) for @serenity-js/playwright peer "~1.65.1"`, because [.github/dependabot.yml](../../.github/dependabot.yml) (lines 26-28) ignores `playwright >=1.65.0`. Note that `npm audit` on `main` (`d131718`) reports **0 vulnerabilities** (the upstream `zod`/`body-parser` fixes mentioned in Serenity `3.49.1` release notes are not present in this repo's `package-lock.json`), but `playwright` (`1.64.1`) is now two minors behind `latest` (`1.66.0`).
    - **PR #56** (`@types/node` `24.19.2 -> 24.19.4`): CI run [`46755778166`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/46755778166) passed on 2026-12-01 and awaits disposition.
  - In that same failed run `46755753357`, step 18 (`Verify report data exists`, [.github/workflows/ci.yml](../../.github/workflows/ci.yml), lines 95-101) also recorded `conclusion: failure` because it declares `if: always()` without checking whether `Run suite` ever ran.
  - [backlog.md](../../docs/backlog.md) (lines 61-74): `ORH-CAND-01` (Medium) notes that the inline `find docs/reports -name 'scenario-*.json' -size +2c | wc -l` check has never been executed against an empty/missing directory; `ORH-CAND-02` (Low) notes missing bad-input unit tests across [ci-report-contract.ts](../../scripts/ci-report-contract.ts), [playwright-compatibility.ts](../../scripts/playwright-compatibility.ts), [verify-project-contract.ts](../../scripts/verify-project-contract.ts), and [verify-local-target-contract.ts](../../scripts/verify-local-target-contract.ts).
  - [tsconfig.json](../../tsconfig.json) (line 5) and [.github/dependabot.yml](../../.github/dependabot.yml) (lines 17-19): `moduleResolution: "node"` continues to hold TypeScript at `5.9.3` (latest `7.0.2`).
  - Local working-tree hygiene note: `npm ls --depth=0` exited 1 locally because untracked `node_modules/` still held `3.47.2`/`1.63.0` packages from before `ORH-MAINT-02`, whereas CI uses `npm ci`.

- **Impact Analysis:**
  Every Serenity/JS minor peer bump breaks Dependabot PRs until manually re-aligned; pre-suite CI failures show two red steps instead of one; and the report-data guard's actual shell logic remains unverified by executable negative controls.

- **Refactor Recommendation and Strategy:**
  1. Triage PR #55 and PR #56 in one approved maintenance batch: align `@serenity-js/*@3.49.1`, `playwright@1.65.1`, `@types/node@24.19.4`, and the `.github/dependabot.yml` hold (`>=1.66.0`), then verify full CI and close superseded Dependabot PRs.
  2. Add `id: run-suite` to `Run suite` in [.github/workflows/ci.yml](../../.github/workflows/ci.yml) (line 87) and gate `Verify report data exists` on `if: always() && steps.run-suite.outcome != 'skipped'` (updating [ci-report-contract.ts](../../scripts/ci-report-contract.ts) accordingly) so pre-suite failures report a single clear root cause while still rendering reports for failed E2E runs.
  3. Action `ORH-CAND-01` and `ORH-CAND-02` by extracting the report-data check into a small TypeScript script with unit tests for missing folder, empty folder, <=2-byte placeholder, and valid scenario JSON, plus bad-input unit tests for the contract scripts.
  4. Keep the TypeScript 6/7 `moduleResolution` migration tracked as a dedicated future toolchain spike (see [07_MIGRATION_PLANS.md](07_MIGRATION_PLANS.md)).

---

## R-07 (LOW): Documentation drift, contradictions with `docs/backlog.md`, and dead locator code

- **Risk Description / Explanation:**
  Several maintained guides, inline comments, and locator files have drifted behind the `ORH-MAINT-02`, `ORH-MAINT-03`, and `2026-12-13` backlog updates, creating factual contradictions between code, guides, and [backlog.md](../../docs/backlog.md).

- **Evidence Outline:**
  - [architecture.md](../../docs/architecture.md) (lines 57-122, 127-162, 186-189) vs [backlog.md](../../docs/backlog.md) (lines 48-74): `architecture.md` states `ORH-MAINT-02` in present tense ("integrates the next compatible dependency set"), never mentions `ORH-MAINT-03` (closed 2026-11-11), omits `npm run test:ui-contract` from the Tooling table and Runtime sequence, and omits `src/config/screenshots.ts`, `scripts/playwright-compatibility.ts`, `scripts/verify-playwright-compatibility.ts`, `scripts/ci-report-contract.ts`, `scripts/verify-project-contract.ts`, `docs/implementation-plans/`, `docs/implementation-logs/`, and `docs/walkthroughs/` from the Folder map.
  - [screenshots.ts](../../src/config/screenshots.ts) (lines 9-11 vs lines 24-25, 33-34): top comment claims screenshots in CI are `OFF by default`, directly contradicting line 25 (`return isCI ? 'failures' : 'all'`) and JSDoc line 33 (`'failures' in CI`). Invalid `SCREENSHOTS` values (for example `SCREENSHOTS=failure`) silently fall back instead of failing fast or warning.
  - [screenplay-guide.md](../../docs/screenplay-guide.md):
    - Line 22 snippet shows `headless: process.env.HEADLESS !== 'false'`, whereas [browser.hooks.ts](../../src/hooks/browser.hooks.ts) (line 36) uses `(process.env.HEADLESS ?? 'true') === 'true'`.
    - Lines 66-67 state REST API v2 authenticates `"with the logged-in session cookie (and a CSRF token on writes)"`, whereas [OrangeHrmApiClient.ts](../../src/api/OrangeHrmApiClient.ts) (lines 179-186, 266-273) sends only the `Cookie` header on REST API v2 writes (the CSRF `_token` is used only on `POST auth/validate`).
    - Line 77 omits `TopBar` from `src/interactions/`; line 88 incorrectly states `EditPersonalDetails.setNationality` opens the record; line 93 still describes `EmployeeListRows.matching` as plural (`The matching list rows`) even though `ORH-MAINT-03` changed it to a single `PageElement`.
  - [README.md](../../README.md) (lines 93-131): Run instructions omit `npm run test:ui-contract` (listed in `Development Workflow`, lines 53-54).
  - [architecture.md](../../docs/architecture.md) (line 125) and [gherkin-style-guide.md](../../docs/gherkin-style-guide.md) (line 22) retain references to external portfolio siblings (`"the Magento decline module"`, `"the reference project"`), contrasting with the standalone-checkout goal established by `LIFECYCLE-P7-B2` ([2026-12-08_lifecycle-p7-b2-workflow.md](../../docs/implementation-plans/2026-12-08_lifecycle-p7-b2-workflow.md), lines 23-24).
  - Dead/misplaced locators: [EmployeeListPage.ts](../../src/interactions/EmployeeListPage.ts) `resultRows` (line 26) and `noRecordsBanner` (line 31) and [AddEmployeePage.ts](../../src/interactions/AddEmployeePage.ts) `middleNameField` (line 20) are unused; [LogInAsAdmin.ts](../../src/tasks/LogInAsAdmin.ts) (line 12) defines an inline `topBar` `PageElement` instead of placing it in [TopBar.ts](../../src/interactions/TopBar.ts). Also `src/interactions/` holds static `PageElement` locator maps rather than Screenplay `Interaction` activities (actual `Interaction.where(...)` calls live in [AddEmployee.ts](../../src/tasks/AddEmployee.ts) line 15 and [IssuedAccount.ts](../../src/tasks/IssuedAccount.ts) line 13).

- **Impact Analysis:**
  Documentation contradictions erode reviewer confidence in a portfolio repository whose explicit goal is senior architectural craft, and dead/misplaced locators accumulate maintenance noise.

- **Refactor Recommendation and Strategy:**
  1. Reconcile [architecture.md](../../docs/architecture.md), [screenplay-guide.md](../../docs/screenplay-guide.md), [screenshots.ts](../../src/config/screenshots.ts), and [README.md](../../README.md) Run instructions against `main` (`d131718`) and [backlog.md](../../docs/backlog.md).
  2. Fail fast on unrecognised non-empty `SCREENSHOTS` environment values in [screenshots.ts](../../src/config/screenshots.ts) and add a unit test.
  3. Move `topBar` from `LogInAsAdmin.ts` into `TopBar.ts`, remove unused `resultRows` and `middleNameField` (retaining `noRecordsBanner` only if wired under R-02), and clarify in `docs/screenplay-guide.md` why `src/interactions/` stores `PageElement` targets (or rename to `src/ui/` in a dedicated refactor).

---

## R-08 (LOW): Narrow ISTQB validation breadth, Chromium-only coverage, and substring fragility in meta-contract checks

- **Risk Description / Explanation:**
  The E2E validation feature tests only two negative paths on one browser engine (Chromium), while the project/target contract scripts rely on raw substring `indexOf` checks that do not ignore YAML/TypeScript comments, and the offline installer helper lacks an explicit failure assertion if polling exhausts.

- **Evidence Outline:**
  - [pim-validation.feature](../../features/pim-validation.feature) (lines 1-20): covers only missing last name and duplicate Employee Id. Missing first name, field length boundaries (30-char name, 10-char Employee Id, 40-char username), Create Login Details password-policy / mismatched-confirm-password rejections, and special-character names (tested in HTML fixture [employee-list-rows.contract.ts](../../tests/contract/employee-list-rows.contract.ts) line 69, not E2E) are uncovered.
  - [browser.hooks.ts](../../src/hooks/browser.hooks.ts) (line 35): hard-codes `chromium.launch(...)` with no browser-selection env variable; CI tests Chromium on `ubuntu-latest` only.
  - [verify-project-contract.ts](../../scripts/verify-project-contract.ts) (lines 60-83): checks CI command order via `workflow.indexOf(command)`, which would match a commented-out `# npm run test:unit` line. Similarly, [verify-local-target-contract.ts](../../scripts/verify-local-target-contract.ts) (lines 28-29) relies on `hooksSource.indexOf(...)`.
  - [phase-a-install.mjs](../../provisioning/phase-a-install.mjs) (lines 18, 81-87): does not guard `BASE` against non-loopback URLs and exits cleanly (exit 0) even if the 40-attempt post-install HTTP 200 poll never succeeds.

- **Impact Analysis:**
  The suite proves the core PIM workflow well, but leaves login-subform validation rules and boundary inputs untested, offers no cross-browser proof, and could allow a commented-out CI command to satisfy `verify-project-contract.ts`.

- **Refactor Recommendation and Strategy:**
  1. Either add 2-3 targeted ISTQB validation scenarios (missing first name, mismatched confirm password, and a boundary/quoted-name check) or document the deliberate 7-scenario showcase scope explicitly in [qa-strategy.md](../../docs/qa-strategy.md).
  2. Strip `#` comment lines before checking command order in [verify-project-contract.ts](../../scripts/verify-project-contract.ts) (aligning with `ORH-CAND-02`).
  3. Add a non-zero exit/throw at the end of [phase-a-install.mjs](../../provisioning/phase-a-install.mjs) if HTTP 200 is not observed within 40 attempts, plus a loopback guard on `BASE`.

---

[<- Previous: Executive Summary](01_EXECUTIVE_SUMMARY.md) | [Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T1507Z.md) | [Next: Project Review ->](03_PROJECT_REVIEWS/PROJECT_001_ORANGEHRM_PIM_AUTOMATION.md)
