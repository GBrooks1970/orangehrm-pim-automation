# QA strategy

## 1. Objectives

1. Demonstrate a non-flaky, API-setup plus UI-assertion E2E suite against the OrangeHRM PIM
   add-employee journey, the most stateful surface a new starter touches.
2. Show that the BDD feature files are a specification first and a harness second, evidenced
   by specs committed before step definitions.
3. Document and mitigate the OrangeHRM-specific traps: Vue SPA async rendering, the login
   gate, autocomplete debounce, and shared-demo non-determinism.
4. Produce living documentation a reviewer can read without running the suite.

## 2. Test inventory

| Feature file | Scenarios | Scope | Tags | CI status |
|---|---|---|---|---|
| `pim-add-employee.feature` | 2 | Add an employee; the credentials variant verifies the enabled account association and signs in as that employee | `@changesState` | Active |
| `pim-employee-management.feature` | 3 | Search (read-only UI query with API-seeded setup), update nationality, delete | `@changesState` on update and delete | Active |
| `pim-validation.feature` | 2 | Missing last name; duplicate employee id | `@localOnly` on both; `@seedsData` also on the duplicate-id scenario | Active |

**Active scenarios:** 7. **Deferred:** 0.
**Deliberate showcase scope (`O-3(a)`):** The active E2E contract is deliberately held at exactly
7 scenarios (`default=7`, `smoke=1`) focused on the core PIM employee lifecycle plus two
representative form rejections (missing required last name and duplicate Employee Id). Lower-level
and real-Chromium browser contracts (`test:unit`, `test:ui-contract`) cover boundary lengths
(`<= 10`-char Employee Id, `<= 40`-char login username), apostrophe/quote XPath escaping,
row-anchored action refresh races, and API/auth failure modes without inflating Docker E2E run time.
**Local smoke subset** (`smoke` profile, `not @deferred and not @changesState and not @localOnly
and not @seedsData`): exactly 1 scenario — employee search. Its feature Background creates a
unique employee through the API and `After` removes the exact owned record, so the profile is
local-only despite the read-only UI query. A fail-fast hook rejects every non-loopback target
before browser/API setup.

## 3. Automation gates

1. **Framework compatibility and TypeScript:** `npm run test:compatibility` checks the
   Serenity/Playwright single-core peer contract immediately after installation;
   `npm run typecheck` then requires zero compiler errors before browser download or Docker startup.
2. **Lower-level policy and contract tests:** `npm run test:unit`, deterministic and SUT-independent
   coverage for session-cookie parsing, loopback safety, `OrangeHrmSessionClient` 3xx/`Location`
   authentication and retry recovery, API response/duplicate classification, exact requested fixture
   identity, scenario ownership/username/Employee Id bounds, `SCREENSHOTS` validation, report-data
   directory checks (`ORH-CAND-01`), contract bad-input controls (`ORH-CAND-02`), and bounded
   readiness retry/deadline behaviour; run before browser download or Docker startup.
3. **Dependency audit:** `npm audit --audit-level=high` in PR/main CI plus weekly scheduled
   `.github/workflows/dependency-audit.yml` (`npm audit --omit=dev` and `npm audit --audit-level=high`
   with 7-day JSON evidence artifacts); no unaccepted High or Critical finding.
4. **Target contract:** `npm run test:target-contract`, every profile loads the pre-browser
   loopback guard and representative remote/malformed targets are rejected.
5. **Project contract:** `npm run test:project-contract`, real default/smoke dry-runs enforce the
   exact 7/1 counts; comment-stripped CI command order, SHA-pinned GitHub Actions, Node/image/report
   contracts, the historical-plan marker, and relative Markdown links are checked before browser
   installation.
6. **Browser UI contract:** `npm run test:ui-contract`, 11 local real-Chromium HTML fixture checks
   covering populated-table refresh, delayed insertion, absent/split names, literal quotes,
   row-anchored edit/delete refresh races, partial autocomplete matching, settled empty-results
   banner scoping, quoted nationality options, and R-01/R-02 negative controls. Runs after
   Chromium installation, before Docker, without a live SUT.
7. **Installed-application readiness:** `npm run test:readiness`, a bounded state poll that rejects
   installer redirects, resets cached session on retry failure, and requires both the installed
   login exchange and authenticated PIM API.
8. **Local employee API contract:** `npm run test:api-contract`, against the running Docker target;
   creates/reuses one unique fixture, proves its exact Employee Id/name/`empNumber` read-back, and
   deletes that exact owned record before returning.
9. **Active suite:** `npm test` (`--tags "not @deferred"`), all pass.
10. **Report data and living-documentation report:** `npm run test:report-data` (run only when
    `Run suite` was not skipped, requiring at least one `scenario-*.json` >2 bytes) followed by
    `npm run test:report`, no generation errors.

The `e2e` workflow enforces framework compatibility, TypeScript, lower-level, High-severity audit, target-contract,
project-contract, browser row contract, installed-readiness, local API contract, active-suite, and report gates on every push to `main`
and every pull request against local Dockerised OrangeHRM.
The cheap compatibility, TypeScript, lower-level, audit, target, and project-contract gates run immediately
after `npm ci`, before browser or Docker setup.

## 4. Metrics and reporting

- **Run artifacts:** Serenity JSON to `docs/reports/` via ArtifactArchiver.
- **Living documentation:** `npm run test:report` to HTML; CI publishes from `main` only
  after non-empty scenario data, successful rendering and successful artefact upload. A failed
  test run with real scenario evidence remains publishable; an early failure with no report
  preserves the last published report.
- **Flake monitoring:** `@deferred` quarantines anything not yet runnable (none today). A
  scenario that starts flaking is tagged and annotated with the trigger rather than left to
  fail intermittently.
- **Baseline:** all active scenarios pass on every local run; zero tolerance for intermittent
  failures.

Screenshots are configurable by environment (`SCREENSHOTS=off|failures|all`), captured by the
Photographer crew member. They are artifacts, not assertions: a capture failure is logged and
never fails a step.

## 5. Risk-based focus

| Tier | Area | Risk | Mitigation |
|---|---|---|---|
| High | Vue SPA async render | Steps fire before the SPA re-renders, causing element-not-found or stale-element errors | Explicit `Wait.until(element, isVisible())` at every transition; zero hard waits |
| High | Shared-demo mutation/non-determinism | The public demo is shared, and even the smoke Background creates then removes a scenario-owned employee | Every profile is loopback-only; a pre-browser guard and static contract test reject remote targets |
| Medium | Login session coupling | An expired or unshared session breaks both UI and API setup | Authenticate once per run; reset browser state per scenario |
| Medium | False-ready container | Apache can answer while OrangeHRM serves the installer or cannot reach its configured database | Keep Compose health transport-only, then require a bounded installed-login plus authenticated-API probe before warm-up/tests |
| Medium | Issued-account false positive | Employee creation succeeds but the requested login account is absent, disabled, linked to another employee, or unusable | Retain the generated username in scenario notes, verify the exact enabled association through the admin API, then clear the admin session and sign in as the employee; mask the password in all activities |
| Medium | Autocomplete debounce | Asserting before the debounced search renders gives a false negative | Wait on the result row before asserting |
| Medium | Employee Id uniqueness | The duplicate-id case is meaningless if the seeded id did not take | Seed the exact id via API and verify before the UI step |
| Medium | Fixture API ambiguity | Lookup/auth failures or unrelated validation errors can masquerade as an absent/duplicate fixture | Fail non-OK lookup immediately; accept only the parsed 5.8.1 duplicate signature; read back exact identity |
| Low | Persistent-volume record leakage | Stable fixture names accumulate or let later scenarios pass against earlier records | Allocate unique physical identities per scenario; capture exact employee/user ids; ownership-check deletion; prove counts stay at baseline across repeated runs |
| Low | Record vs toast | Asserting on the fading success toast races the UI | Assert on the persisted record and list row |

### Settled-state assertions

The Employee List can briefly lag a create or delete. Assert what the list settles to: where
needed, reload the list and poll for the row to appear or disappear, rather than trusting the
first render after the mutation.

Match rows with a browser-native selector on each poll. Sequential text filtering over a captured
collection can keep reading removed rows after a search replaces the table, exhausting the wait
even when the correct row is present. `test:ui-contract` reproduces and protects this boundary.

## 6. Execution recipes

### Local developer loop

```bash
npm install
npm run test:unit                           # fast; no SUT or browser required
npm run test:target-contract                 # no SUT; verifies every profile's loopback guard
npm run test:project-contract                # no SUT/browser; verifies counts, CI/docs and links
npm run test:ui-contract                     # local HTML fixtures; installed Chromium, no SUT
BASE_URL=http://localhost:8080 npm run test:readiness     # bounded installed-app gate
BASE_URL=http://localhost:8080 npm run test:api-contract  # requires the local stack
npm test                                   # full active suite
npm run test:smoke:local                   # one-scenario local smoke selection
HEADLESS=false npm test                    # visible browser
npx cucumber-js --profile default features/pim-add-employee.feature
npx tsc --noEmit
npm run test:report
```

Run the API contract and active suite twice against the same persistent volume when changing
ownership or cleanup. Employee and enabled-user counts must return to their pre-run baseline after
each pass. `docker compose down -v` remains the recovery path for records left by an interrupted
process; it is not required between healthy runs.

### CI

```bash
# 1. Fail cheaply before browser installation or Docker
npm ci
npm run test:compatibility
npm run typecheck
npm run test:unit
npm audit --audit-level=high
npm run test:target-contract
npm run test:project-contract

# 2. Install Chromium, then block on DB and Apache transport health
npx playwright install --with-deps chromium
npm run test:ui-contract
docker compose up -d --wait

# 3. Reject installer/broken Conf.php and prove authenticated API readiness
BASE_URL=http://localhost:8080 npm run test:readiness

# 4. Warm up the cold SPA outside any assertion
curl -sf http://localhost:8080/web/index.php/auth/login -o /dev/null

# 5. Prove the fixture boundary, then run the active suite
BASE_URL=http://localhost:8080 npm run test:api-contract
BASE_URL=http://localhost:8080 npm test

# 6. Require non-empty scenario JSON, render, upload, deploy from main, and tear down
npm run test:report-data
npm run test:report
docker compose down -v
```

## 7. Backlog status

Tracked in `docs/backlog.md` — Items #1–#6, CODEX-01–13, ORH-MAINT-01, ORH-MAINT-02, and
ORH-MAINT-03 are closed against verified main acceptance. `ORH-MAINT-04` is in progress pending
owner merge, remediating `Antigravity_Gemini_4_v1` review findings (`R-01..R-08`), delivering
`ORH-CAND-01` and `ORH-CAND-02`, aligning dependencies to Serenity/JS 3.50.0 / Playwright 1.66.1
/ `@types/node` 24.19.5 with a `semver` 7.8.6 override, pinning Actions to commit SHAs, and adding
the weekly `dependency-audit.yml` workflow.
