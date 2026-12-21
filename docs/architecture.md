# Architecture

## 1. Overview

- **Purpose:** demonstrate senior test-automation architecture against the OrangeHRM PIM
  add-employee journey, using Spec-Driven Development, BDD, and the Screenplay pattern.
- **SUT:** OrangeHRM Open Source (Starter). PHP back end, Vue.js single-page front end,
  MySQL, REST API v2.
- **Surface under test:** PIM. Add an employee, confirm them in the Employee List, verify an
  issued account's enabled employee association and login, and cover the adjacent search,
  edit, delete, and add-employee validation operations.
- **Stack:** TypeScript + Serenity/JS + Playwright + Cucumber.
- **Test target:** resolved from `BASE_URL` (defaults to `http://localhost:8080`, the local
  Dockerised OrangeHRM). Every executable profile is loopback-only; the shared public demo is
  not a supported execution target while selected setup can write.
- **Entry point:** `npm test`, running Cucumber with `--tags "not @deferred"`.

## 2. Project composition

### Test target (subject application)

OrangeHRM is external to this repository and not owned by it. The suite knows it through:

- **URL:** the `BASE_URL` environment variable.
- **Auth:** an HR administrator session. The seeded local target uses `Admin / admin123` for
  parity with the public demonstration environment. A vanilla install does not create that
  user; on the container it is set by hand in the web installer and captured in the seeded database
  snapshot. See `docs/docker-image-decision.md`.
- **Front end:** a Vue single-page application. Navigation and form steps re-render
  asynchronously from REST API v2 calls, so every transition waits on element state, never
  on a timer.
- **Setup data:** existing employees needed by the search, edit and delete scenarios are
  seeded through the API in the Background, not created by clicking through the form.

### Test runtime

Organised by Screenplay layer, one folder each:

- **Feature files:** `features/**/*.feature`, the specification, committed first.
- **Step definitions:** `src/step-definitions/`, thin glue between Gherkin and Tasks.
- **Interactions:** `src/interactions/`, `PageElement` definitions per PIM page area plus shared
  XPath escaping/row predicates (`xpath.ts`). Low-level `Interaction.where(...)` activities sit
  with their owning Tasks (`AddEmployee`, `EditPersonalDetails`, `IssuedAccount`).
- **Tasks:** `src/tasks/`, composed, intent-named activities.
- **Questions:** `src/questions/`, state reads.
- **Hooks:** `src/hooks/browser.hooks.ts`, browser launched once per run; per-scenario
  state reset, a fresh scenario notepad, and exact scenario-owned record cleanup.
- **API client:** `src/api/OrangeHrmApiClient.ts`, session-cookie auth plus employee creation,
  exact employee/account verification, and ownership-checked deletion against REST API v2.
- **API policy:** `src/api/OrangeHrmApiPolicy.ts`, pure cookie, lookup, duplicate, and identity
  decisions covered without a running SUT.
- **Scenario support:** `src/support/ScenarioNotes.ts` holds typed notes and masked credentials;
  `src/support/ScenarioOwnership.ts` maps readable Gherkin values to unique physical identities
  and retains the exact records created by the scenario.
- **Config:** `src/serenity.config.ts`, reporter crew only.

### Tooling

| Command | Purpose |
|---|---|
| `npm test` | Run the active suite (excludes `@deferred`) |
| `npm run test:unit` | Run the fast SUT-independent policy, auth, ownership, screenshot, report-data, and contract tests |
| `npm run test:ui-contract` | Run local real-Chromium HTML fixture contracts for row refresh, row-anchored actions, autocomplete, and empty-list settling |
| `npm run test:readiness` | Bounded proof of installed login plus authenticated PIM API readiness |
| `npm run test:api-contract` | Against local Docker, prove unique employee create/reuse/read-back/cleanup semantics |
| `npm run test:smoke:local` | Run the one-scenario local smoke selection |
| `npm run test:target-contract` | Prove every profile loads the pre-browser loopback guard |
| `npm run test:project-contract` | Prove 7/1 scenario counts, CI command order, SHA-pinned Actions, image/report contracts, and relative links |
| `npm run test:report-data` | Verify non-empty Serenity `scenario-*.json` (>2 bytes) exists before report rendering |
| `npm audit --omit=dev` | Confirm zero production dependency vulnerabilities |
| `npm audit --audit-level=high` | Gate the locked test/report toolchain against High advisories |
| `npm run test:compatibility` | Serenity/Playwright single-core peer check before compilation |
| `npm run typecheck` | TypeScript type check |
| `HEADLESS=false npm test` | Run with a visible browser for debugging |
| `npm run test:report` | Generate the Serenity living-documentation report |

## 3. Folder map

```
orangehrm-pim-automation/
├── features/                          # Gherkin specifications — committed before implementation (SDD)
│   ├── _manifest.md
│   ├── pim-add-employee.feature       # Happy path: add employee → appears in list
│   ├── pim-employee-management.feature# Search, update nationality, delete
│   └── pim-validation.feature         # Missing last name; duplicate employee id
├── src/
│   ├── serenity.config.ts             # Reporter crew (no test logic)
│   ├── config/
│   │   ├── target-safety.ts           # Pure loopback classification + fail-fast guard
│   │   ├── readiness.ts               # Bounded state-poll policy with deterministic tests
│   │   └── screenshots.ts             # Photographer mode resolution with fail-fast validation
│   ├── hooks/
│   │   └── browser.hooks.ts           # Browser lifecycle; state reset, ownership, exact cleanup
│   ├── interactions/                  # PageElements (login, top bar, add form, list, details) + xpath.ts
│   ├── tasks/                         # Login, employee CRUD/search, and issued-account verification/login
│   ├── questions/                     # Employee list/details, validation messages, current signed-in user
│   ├── api/
│   │   ├── OrangeHrmApiClient.ts      # REST API v2 — session auth + employee/account verification
│   │   └── OrangeHrmApiPolicy.ts      # Pure cookie, response and fixture-identity decisions
│   ├── support/
│   │   ├── ScenarioNotes.ts           # Typed scenario-scoped issued account and employee identity
│   │   └── ScenarioOwnership.ts       # Unique aliases, bounded usernames, pending/owned records
│   ├── actors/                        # Reserved — actor setup via hooks
│   └── step-definitions/              # Thin Gherkin-to-Task glue
├── docs/
│   ├── adr/                           # Architecture Decision Records (0001–0003)
│   ├── implementation-plans/          # Versioned implementation plans and index
│   ├── implementation-logs/           # Immutable session implementation logs
│   ├── walkthroughs/                  # Durable evidence-grounded batch walkthroughs
│   ├── reports/                       # Serenity output (runtime — gitignored)
│   ├── architecture.md                # This file
│   ├── screenplay-guide.md
│   ├── gherkin-style-guide.md
│   ├── qa-strategy.md
│   ├── dependency-policy.md
│   ├── backlog.md
│   └── implementation-plan.md
├── .github/workflows/
│   ├── ci.yml                         # SHA-pinned checks → Chromium → Docker stack → suite → report
│   └── dependency-audit.yml           # SHA-pinned weekly scheduled dependency and security audit
├── scripts/
│   ├── playwright-compatibility.ts    # Pure Serenity/Playwright single-core peer verifier
│   ├── verify-playwright-compatibility.ts # CLI entry for test:compatibility
│   ├── ci-report-contract.ts          # Report publication workflow gate verifier
│   ├── verify-report-data.ts          # Non-empty Serenity scenario JSON (>2 bytes) gate
│   ├── verify-local-target-contract.ts # Static profile/guard contract check
│   ├── verify-project-contract.ts     # Dry-run 7/1, CI order, Action SHA pinning, links check
│   └── verify-orangehrm-readiness.ts  # Installed login + authenticated API probe
├── tests/
│   ├── unit/                          # Node test runner; deterministic and SUT-independent
│   └── contract/                      # Real-Chromium HTML fixture contracts + local Docker API contract
├── docker-compose.yml                 # Local OrangeHRM + MySQL stack
├── cucumber.js                        # Cucumber profile — paths, tags, format, ts-node
├── tsconfig.json
├── package.json
└── .gitignore
```

PIM needs no injected test fixture: its negative paths are reachable with ordinary inputs against
scenario-owned local data.

## 4. Runtime sequence

What happens in CI and then inside `npm test`:

1. CI installs dependencies, then checks framework compatibility before typecheck, lower-level tests, the High audit, and the
   target contract before downloading a browser or starting Docker.
2. `test:project-contract` executes both dry-run profiles and checks declared CI commands,
   SHA-pinned GitHub Actions, immutable image/report contracts, the historical-plan marker,
   and relative Markdown links.
3. CI installs Chromium, runs `test:ui-contract` against local real-Chromium HTML fixtures,
   and starts the pinned Compose services, whose healthchecks prove only database/Apache
   transport availability.
4. `test:readiness` rejects the installer/broken configuration and proves the installed login plus
   authenticated PIM API within a strict deadline.
5. `test:api-contract` proves unique create/reuse/read-back/cleanup against the running local API.
6. `npm test` starts: Cucumber discovers `features/**/*.feature`, skipping `@deferred` (none).
7. `ts-node/register` compiles TypeScript on the fly and `src/serenity.config.ts` configures the
   reporter crew.
8. `src/hooks/browser.hooks.ts` registers `BeforeAll`, `Before`, `After`, `AfterAll`.
9. Once per run: `BeforeAll` rejects a non-loopback `BASE_URL` before it launches Chromium or
   authenticates the API client, then holds the local admin session cookie.
10. Per scenario: `Before` creates an ownership registry, resets browser state, and engages the
   actor with `BrowseTheWebWithPlaywright` plus an empty `TakeNotes` notepad. API setup
   (authentication and unique employee creation) runs through a dedicated module-level client,
   deliberately outside the actor model (ADR-0003).
11. Cucumber matches steps to `src/step-definitions/`.
12. Step definitions call `actorCalled('User').attemptsTo(Task...)` or
   `Ensure.that(Question, matcher)`.
13. Tasks decompose to Interactions against Playwright.
14. `Wait.upTo(...).until(element, isVisible())` guards every async Vue transition; the
    default ceiling is too short for a cold SPA, so it is set explicitly.
15. Per scenario: `After` deletes only exact employee records captured by that registry and
    verifies any captured user is no longer enabled; already UI-deleted records are accepted.
16. Once per run: `AfterAll` closes the browser.
17. The ArtifactArchiver writes Serenity JSON to `docs/reports/`. When `Run suite` executed,
    `npm run test:report-data` verifies non-empty `scenario-*.json` files (>2 bytes) exist, and
    `npm run test:report` renders the HTML living documentation. CI publishes it only after the
    scenario-data, render and upload gates succeed, including reports from genuine failed tests.
    An early failure that skips `Run suite` leaves the published site unchanged and reports one
    root cause.

## 5. SUT-specific constraints

| Area | Constraint | Reason | Decision |
|---|---|---|---|
| Vue SPA async render | Wait on element state at every step and route transition; no hard waits | The PIM screens re-render asynchronously from REST API v2 calls | ADR-0001, screenplay-guide |
| Login gate | Every scenario starts authenticated | PIM is behind login; the session cookie also authorises the API client | `LogInAsAdmin` / API auth in `BeforeAll` |
| Installed readiness | Treat Compose web health as transport-only; poll installed login and authenticated PIM API to a fixed deadline before warm-up/tests | Apache can answer while the installer or a broken `Conf.php` is being served | `readiness.ts`, `verify-orangehrm-readiness.ts`, CI ordering |
| Issued employee account | Retain the unique username and employee identity per scenario; mask the password; verify the exact enabled admin-API association, then perform a fresh employee login | Creating the employee record alone does not prove that OrangeHRM created a usable account | `ScenarioNotes`, `IssuedAccount`, `CurrentUser` |
| Employee Id auto-fill | Read or override the auto-filled Employee Id deliberately | The form pre-fills the next Id; assertions and the duplicate-id case depend on a known value | `AddEmployee` task |
| Autocomplete search | Wait for the result option to render before selecting | The employee-name search is a debounced async autocomplete | Task-level wait |
| Prerequisite data setup | Create prerequisite employees through REST API v2, not the UI | UI creation is slow and is the behaviour under test in the add-employee scenarios | ADR-0003 |
| Fixture identity | Treat only a successful empty lookup as absent; parse the duplicate validation payload; read back exact Employee Id/name/`empNumber` | HTTP 422 also represents unrelated validation errors, and stale records can satisfy loose lookup logic | `EmployeeFixtureClient`, unit + API contract tests |
| Persistent-volume isolation | Generate a unique physical name/Employee Id for every scenario, retain exact created `empNumber` and user id, and delete only after matching the captured identity | Stable human-readable fixtures accumulate and can make a later run pass against earlier data | `ScenarioOwnership`, `After` cleanup, unit + repeated-volume tests |
| Shared demo non-determinism | Reject every non-loopback execution target before browser/API setup | The public demo is shared and even the smoke Background creates then removes a scenario-owned record | ADR-0002, `target-safety.ts` |
| Stable assertion | Assert on employee identity (full name + Employee Id), not transient toasts | The post-save success toast is timing-sensitive and disappears; the record and list row are stable | questions, gherkin-style-guide |

The core assertion rule for PIM is: assert the persisted record (name, nationality after page
reload, and Employee Id on the personal-details page and the list row), never the transient
success toast that flashes after save.

## 6. Known issues and technical debt

The original Items #1–#6, CODEX-01–13, ORH-MAINT-01, ORH-MAINT-02, and ORH-MAINT-03 are closed
with verified main evidence in `docs/backlog.md`. `ORH-MAINT-04` (in progress pending owner merge)
remediates the `Antigravity_Gemini_4_v1` review findings (`R-01` through `R-08`), actions
`ORH-CAND-01` and `ORH-CAND-02`, aligns Serenity/JS `3.50.0` / Playwright `1.66.1` / `@types/node`
`24.19.5` with a scoped `semver` `7.8.6` override, pins workflow Actions to commit SHAs, and adds
the weekly scheduled `dependency-audit.yml` workflow. The historical build order is recorded in
`docs/implementation-plan.md`.
