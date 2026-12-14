# Architecture Assessment

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T1507Z.md) | [Next: Migration Plans ->](07_MIGRATION_PLANS.md)

**Reviewer:** AI assistant (Antigravity Gemini 4)
**Date:** 2026-12-13T15:07Z

---

## 1. Test Pyramid

- **Alignment:** The repository exhibits a genuinely well-shaped automation pyramid for a UI-showcase project:
  - **Base (37 fast SUT-independent unit tests + 3 static contracts):** Cover cookie parsing, loopback safety, API lookup/duplicate classification, exact fixture identity, readiness retry/deadline logic, scenario ownership, Playwright/Serenity peer compatibility, and CI report-publication rules in ~15 seconds without Docker or a browser.
  - **Middle (4 Chromium HTML UI contracts + 1 live REST API fixture contract):** Isolate the populated-table refresh selector contract (`test:ui-contract`, no Docker) and live OrangeHRM employee create/reuse/delete semantics (`test:api-contract`, before E2E).
  - **Top (7 focused E2E journeys):** Exercise the end-to-end PIM workflows through a real browser against a digest-pinned local OrangeHRM + MySQL stack.
- **Gaps:**
  - `OrangeHrm.authenticate()` and `systemUsersFor()` in [OrangeHrmApiClient.ts](../../src/api/OrangeHrmApiClient.ts) remain outside the unit-tested `EmployeeFixtureClient` seam (R-04).
  - The CI report-data shell check (`ORH-CAND-01`) and meta-contract scripts (`ORH-CAND-02`) lack executable negative-control unit tests.
  - E2E oracle quality lags base-layer test quality in three places (R-01, R-02, R-03).

---

## 2. SOLID Principles

- **Single Responsibility Principle (SRP):**
  - *Strengths:* Clear separation between pure policy (`OrangeHrmApiPolicy.ts`, `target-safety.ts`, `readiness.ts`, `playwright-compatibility.ts`, `ci-report-contract.ts`) and side-effecting adapters (`OrangeHrmApiClient.ts`, `browser.hooks.ts`, `scripts/verify-*.ts`).
  - *Gaps:* [add-employee.steps.ts](../../src/step-definitions/add-employee.steps.ts) (lines 37-43) mixes navigation/filtering into a `Then` assertion step (R-01), and [OrangeHrmApiClient.ts](../../src/api/OrangeHrmApiClient.ts) combines both the injectable `EmployeeFixtureClient` class and the global-state `OrangeHrm` singleton (with `authenticate`, `verifyEmployeeApiReady`, `systemUsersFor`, and fixture wrappers) in one 572-line file.
- **Open/Closed Principle (OCP):**
  - *Strengths:* Adding a new Screenplay Task, Question, or PageElement map requires minimal changes to existing layers; `photographer()` in [screenshots.ts](../../src/config/screenshots.ts) plugs cleanly into the Serenity crew without touching tasks or hooks.
  - *Gaps:* [ValidationMessage.ts](../../src/questions/ValidationMessage.ts) (lines 7-18) uses a hard-coded `switch` statement over field names, and [verify-local-target-contract.ts](../../scripts/verify-local-target-contract.ts) (lines 14-18) intentionally hard-codes `[ 'default', 'smoke' ]` to force review when profiles change (a deliberate fail-closed trade-off).
- **Liskov Substitution Principle (LSP):**
  - *Strengths:* `EmployeeFixtureClient` cleanly accepts any `FetchLike` implementation and `UrlBuilder` callback; `waitForReadiness` accepts deterministic fake `now`/`wait` clocks with identical semantics to real `Date.now`/`timers/promises`.
  - *Gaps:* `ScenarioOwnership.employeeId(logicalId)` violates caller expectations of a key-to-distinct-value mapping by returning identical physical IDs for different logical keys within one scenario (R-05).
- **Interface Segregation Principle (ISP):**
  - *Strengths:* Interfaces are compact and purpose-specific (`Cookie`, `EmployeeRecordIdentity`, `RequestedEmployeeIdentity`, `ScenarioNotes`, `ReadinessOptions`, `PackageManifestInput`, `LockfileInput`).
  - *Gaps:* Minor -- `EmployeeListPage` exports unused `resultRows` and `noRecordsBanner` members alongside active locators, and `AddEmployeePage` exports unused `middleNameField`.
- **Dependency Inversion Principle (DIP):**
  - *Strengths:* `EmployeeFixtureClient` and `waitForReadiness` invert I/O and clock dependencies through constructor/option injection; `verifyPlaywrightSerenityCompatibility` and `verifyReportPublicationContract` accept parsed inputs/strings rather than reading the filesystem directly.
  - *Gaps:* `OrangeHrm.authenticate()`, `OrangeHrm.verifyEmployeeApiReady()`, and `systemUsersFor()` depend directly on global `fetch`, `BASE_URL`, and module-level mutable `session`; `browser.hooks.ts` depends directly on `playwright`'s concrete `chromium` launcher.

---

## 3. KISS (Keep It Simple, Stupid)

- **Alignment:** The repository avoids unnecessary abstraction layers. Keeping API setup in a plain module-level client rather than forcing `CallAnApi` through the actor model ([ADR-0003](../../docs/adr/0003-api-driven-setup.md)) is a strong KISS decision, as is using Node's built-in `node:test` runner rather than adding Jest or Vitest.
- **Gaps:** In `Find an existing employee by name`, forcing reuse of a navigation-embedded `Then` step produced an accidental double search instead of a simpler pure assertion (R-01). Similarly, duplicating `const RENDER = Duration.ofSeconds(15)` / `SETTLE` across nine files adds small boilerplate compared to one shared `src/config/timeouts.ts` constant.

---

## 4. YAGNI (You Aren't Gonna Need It)

- **Alignment:** Generally strong. The repo explicitly declined speculative page-object abstractions, declined building a custom OrangeHRM Dockerfile while official image + `seed.sql`/`Conf.php` suffices, removed unused `@serenity-js/rest` under `CODEX-03`, and keeps `src/actors/` empty rather than inventing wrapper classes around `Cast.where`.
- **Gaps:** Minor leftover dead code remains: `EmployeeListPage.resultRows` (line 26, superseded by `ORH-MAINT-03`), `EmployeeListPage.noRecordsBanner` (line 31, never wired into delete verification), `AddEmployeePage.middleNameField` (line 20, never filled), and `ensureEmployeeExists()` on `OrangeHrm` ([OrangeHrmApiClient.ts](../../src/api/OrangeHrmApiClient.ts), lines 554-557 -- unused outside unit tests; only `ensureEmployeeWithId()` is called by `employee-fixture.contract.ts`).

---

## 5. REST + OpenAPI

- **Alignment:** For an external open-source SUT without a bundled OpenAPI contract, the client applies solid REST discipline: proper query-string encoding via `URLSearchParams`, explicit `Content-Type: application/json` / `application/x-www-form-urlencoded`, manual redirect inspection on `auth/validate`, non-OK status propagation, strict payload validation via `isEmployeeRecordIdentity()`, and exact parsed `422` validation discrimination (`invalidParamKeys: ['employeeId']`).
- **Gaps:**
  - `OrangeHrm.authenticate()` fails to assert a 3xx HTTP status on `POST auth/validate` before accepting the session cookie (R-04).
  - `systemUsersFor()` ([OrangeHrmApiClient.ts](../../src/api/OrangeHrmApiClient.ts), lines 81-85) checks `Array.isArray(payload.data)` but does not validate required fields (`id`, `userName`, `deleted`, `status`, `employee.empNumber`, `employee.firstName`, `employee.lastName`) before dereferencing them.
  - `deleteOwnedEmployee()` queries by `nameOrId` with `limit=50` rather than by immutable `empNumber` (R-05).

---

## 6. ISTQB Strategies

- **Equivalence Partitioning:** Applied cleanly at the unit level (`api-policy.test.ts` partitions valid/malformed cookies, loopback/remote/malformed URLs, HTTP 200/401/500 lookups, and duplicate-employeeId 422 vs other-field 422 vs non-JSON/409/500) and at the E2E level for happy-path add vs missing last name vs duplicate Employee Id.
- **Boundary Value Analysis (BVA):** Applied well in `readiness.test.ts` (`timeoutMs: 0`, `intervalMs: 0`, exact 25 ms deadline split into `[10, 10, 5]`) and `playwright-compatibility.test.ts` (tilde/caret/exact semver boundaries `1.62.1`, `1.63.0`, `1.63.4`, `1.64.0`, `2.0.0`). *Gap:* E2E UI validation includes zero boundary-length tests for OrangeHRM's 30-char name, 10-char Employee Id, or 40-char username ceilings, and `ScenarioOwnership.employeeName()` truncation at 30 chars / `username` at 40 chars is not boundary-tested.
- **State Transition Testing:** Good coverage of employee lifecycle transitions (`absent -> created -> searchable -> nationality updated -> deleted -> absent`) and authentication state transitions (`admin session -> cleared -> employee session`). *Gap:* Transition verification is weakened when `updated` is not reload-verified (R-03) and `deleted -> absent` is not settled-state-verified (R-02).
- **Decision Table Testing:** Implicitly represented in `api-policy.test.ts` and `employee-fixture-client.test.ts` (HTTP status x payload shape x identity match matrix), and in `ci-report-contract.test.ts` (report-data x render x upload x deploy matrix). *Gap:* Missing negative-control rows for empty/missing `docs/reports/` (`ORH-CAND-01`) and missing/empty inputs in the contract scripts (`ORH-CAND-02`).
- **Use Case Testing:** Primary HR administrator PIM use cases (create employee, issue login credentials, search, edit nationality, delete, reject invalid forms) map cleanly 1:1 onto the 7 Gherkin scenarios, with the smoke search oracle bug (R-01) as the main defect to repair.

---

## 7. Pedagogical Comments

- **Alignment:** Inline comments consistently explain *why* rather than restating *what* -- for example why `BeforeAll` launches the browser once (`browser.hooks.ts`, lines 22-27), why `EmployeeListRows` resolves matches natively in XPath (`EmployeeListRows.ts`, lines 16-18), why `PersonalDetailsPage.nationalityDropdown` uses exact class-token matching (`PersonalDetailsPage.ts`, lines 11-14), and why `docker-compose.yml` treats Apache healthchecks as transport-only (`docker-compose.yml`, lines 63-65).
- **Gaps:** Two stale comments actively mislead learners:
  - [screenshots.ts](../../src/config/screenshots.ts) (lines 9-11) says CI screenshots are `OFF by default` right above code defaulting CI to `'failures'` (line 25).
  - [docker-compose.yml](../../docker-compose.yml) (lines 12-14) and [architecture.md](../../docs/architecture.md) (lines 26-28, 186-189) retain slightly outdated phrasing around Phase A and `ORH-MAINT-02`/`ORH-MAINT-03`.

---

[<- Previous: Recommendations](05_RECOMMENDATIONS.md) | [Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T1507Z.md) | [Next: Migration Plans ->](07_MIGRATION_PLANS.md)
