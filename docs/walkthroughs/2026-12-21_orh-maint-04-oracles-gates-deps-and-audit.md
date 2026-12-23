---
version: 1
created: 2026-12-22T00:05Z
project: orangehrm-pim-automation
type: walkthrough
language: en-GB
---

# Walkthrough: ORH-MAINT-04 - Smoke search oracle, row-anchored actions, audit/contract hardening, and dependency alignment

## Summary of changes

Implemented owner-approved Tranche 2 child plan `ORH-MAINT-04 v1` on branch
`maint/orh-maint-04-oracles-gates-deps-audit` from `main` (`31eb8a165a76a89386acf61b3ad7d414b244c11a`)
and opened unmerged [PR #62](https://github.com/GBrooks1970/orangehrm-pim-automation/pull/62):

1. **Commit 1 (`cb83c99`) - Approval-first governance:** Recorded verbatim owner approval
   (`2026-12-21`, Gary Brooks, `O-1(a)..O-4(a)`, owner retains merge authority) in the plan and
   plan index before touching code or dependencies.
2. **Commit 2 (`e1a7e63`) - Isolated dependency alignment:** Updated all six `@serenity-js/*`
   packages to `3.50.0`, `playwright` to `1.66.1`, `@types/node` to `24.19.5`, `.github/dependabot.yml`
   Playwright hold to `>=1.67.0` (retaining `CODEX-13` TypeScript `>=6.0.0`), and added scoped
   `"overrides": { "semver": "7.8.6" }` (clearing `GHSA-rfgr-cjwv-66j6` to `0` prod / `0` total
   vulnerabilities), documented in `docs/dependency-policy.md`.
3. **Commits 3 & 6 (`a5c4f6c`, `9e484a6`) - Workstreams 1 & 2 (`R-01..R-05`):**
   - Extracted shared `src/interactions/xpath.ts` (`xpathLiteral`, `employeeRowXpath`,
     `autocompleteOptionXpath`).
   - Decoupled `Then the employee {string} should appear in the employee list` into a pure read-only
     assertion and added scenario-owned partial autocomplete matching (`R-01`).
   - Replaced unanchored `[1]` buttons with row-anchored `editButtonFor(name)` and
     `deleteButtonFor(name)`, scoped `noRecordsBanner` to `.orangehrm-paper-container`, and added
     real-Chromium refresh-race and empty-banner contracts (`R-02`).
   - Waited for `PUT .../personal-details` completion and reloaded Personal Details before asserting
     nationality persistence (`R-03`).
   - Extracted transport-injected `OrangeHrmSessionClient` requiring 3xx + non-empty `Location`,
     added `resetSession()` on readiness retry failure, and added unit tests (`R-04`).
   - Added pre-save pending UI-created cleanup tracking, distinct `<= 10`-char Employee Ids
     (`C10<5-char><2-digit>`), bounded `<= 40`-char usernames, `try/finally` in `After`, and
     `{ empNumber }` cleanup read-back recognising OrangeHRM 5.8.1's `422 invalidParamKeys: ["empNumber"]`
     (`R-05`).
4. **Commit 4 (`99a0cc3`) - Workstream 3 (`ORH-CAND-01`, `ORH-CAND-02`, `R-08`):** Extracted
   `scripts/verify-report-data.ts` (`npm run test:report-data`) with unit tests, added YAML/TS
   comment stripping and bad-input unit tests across all four contract/compatibility scripts, and
   hardened `provisioning/phase-a-install.mjs` with a loopback guard and non-zero poll-exhaustion
   failure.
5. **Commit 5 (`0fba97d`) - Workstreams 4 & 5 (`R-06`, `R-07`, `XPS-01` D6):** Pinned all Actions
   in `.github/workflows/ci.yml` and new weekly `.github/workflows/dependency-audit.yml` to 40-char
   commit SHAs, added `id: run-suite` + `if: always() && steps.run-suite.outcome != 'skipped'`,
   enforced fail-fast `SCREENSHOTS` validation, moved `topBar` to `TopBar.header`, dropped dead
   `resultRows`/`middleNameField`, and reconciled all maintained docs while preserving `default=7` / `smoke=1`.

## Local verification evidence

Executed on Node `v24.18.0` / npm `11.16.0` (Docker Desktop stopped locally; full Docker suite
verified on hosted Linux PR CI):

- `npm ci`: added 207 packages, audited 208 packages, `found 0 vulnerabilities`.
- `npm run test:compatibility`: `Serenity/JS 3.50.0 and Playwright 1.66.1 compatibility verified: single core satisfies ~1.66.1.`
- `npm run typecheck`: exit `0` (0 diagnostics).
- `npm run test:unit`: **78/78 pass**, 0 fail, 0 skipped (32.49s).
- `npm audit --omit=dev`: `found 0 vulnerabilities`.
- `npm audit --audit-level=high`: `found 0 vulnerabilities`.
- `npm audit` (full): `found 0 vulnerabilities`.
- `npm run test:target-contract`: pass.
- `npm run test:project-contract`: pass (`default=7, smoke=1, 10 CI script calls, ordered gates, SHA-pinned Actions, Node/images/report paths, historical-plan marker, and 36 Markdown files`; re-verified after adding log and walkthrough).
- `npm run test:ui-contract` (real Playwright 1.66.1 Chromium): **11/11 pass**, 0 fail, 0 skipped (19.47s).

## Mandatory negative controls proven

1. **`R-01` smoke search oracle:** Pure `EmployeeListRows.matching` presence check rejects with
   `Timeout of 300ms has expired` when a non-matching search leaves the results empty, and
   `ScenarioOwnership.findOwnedEmployeeMatching('NoSuchPerson')` returns `undefined` so `When`
   queries the non-matching term without `Then` re-searching.
2. **`R-02` row-anchored actions:** On the real-Chromium populated-table refresh fixture, the legacy
   unanchored `[1]` XPath clicked `edit-stale` instead of `edit-target`, while `editButtonFor(name)`
   and `deleteButtonFor(name)` waited through table replacement and clicked `edit-target` / `delete-target`.
3. **`R-04` authentication & retry:** `OrangeHrmSessionClient` rejected HTTP `500`, `403`, `200`,
   missing/blank `Location`, `/auth/login`, and `/installer` without caching `session`; readiness
   retry cleared the session with `resetSession()` and recovered on attempt 2.
4. **`R-05` ownership bounds:** `employeeId('A') !== employeeId('B')` (`C10ABC1201` vs `C10ABC1202`,
   length 10 `<= 10`), and long 34+43-char names produced a bounded 40-char username (`<= 40`).
5. **`ORH-CAND-01` report-data gate:** `verifyReportDataDirectory` threw (and CLI exited non-zero)
   on missing folder, empty folder, and `<= 2`-byte `{}` placeholder JSON, and passed on valid
   `scenario-*.json`.
6. **`ORH-CAND-02`, `R-07`, `R-08` bad inputs:** Commented-out `# run: npm run test:unit` failed
   `verifyCiCommandOrder`; empty/broken workflow failed `verifyReportPublicationContract`; empty
   lockfile and missing Serenity/core entries failed `verifyPlaywrightSerenityCompatibility`;
   floating Action tag `@v7` failed `verifyWorkflowActionPinning`; `SCREENSHOTS=failure` threw;
   non-loopback `BASE_URL` caused `provisioning/phase-a-install.mjs` to exit non-zero before
   launching Chromium.

## Hosted GitHub Actions PR CI outcome

- Initial push (`0fba97d`):
  - `dependency-audit` run [`50929048769`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50929048769): **PASS** (20s).
  - `e2e` run [`50929048636`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50929048636): **FAIL** at `Verify employee fixture API contract` (`HTTP 422 invalidParamKeys: ["empNumber"]` on post-delete `?empNumber=3` read-back); notably confirmed `Verify report data exists` was cleanly skipped because `Run suite` was skipped.
- Repaired head (`9e484a6`):
  - `dependency-audit` run [`50930445758`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50930445758): **PASS** (17s) - `0` prod / `0` high vulnerabilities; uploaded `dependency-audit-evidence` (`620 bytes`, Artifact ID `17492108634`).
  - `e2e` run [`50930445958`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50930445958): **PASS** (3m0s) - 78/78 unit tests, 11/11 Chromium UI contracts, clean Docker readiness (1 attempt, 608ms), 1/1 API contract, **7/7 E2E scenarios** (`36s 928ms` total / `37s 315ms` real), `npm run test:report-data` (`7` scenario JSON files), Serenity HTML render + Pages artifact upload (`3,108,304 bytes`, Artifact ID `17493332694`), and teardown. `deploy-pages` correctly skipped on PR.

- Post-evidence CI race (`dae4560` -> `bf52096`):
  - `e2e` run [`50931480308`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50931480308)
    exposed a pre-search row-detachment race (`scrollIntoViewIfNeeded: Element is not attached to
    the DOM` 12-38 ms after clicking `Search` when the target employee already appeared in the
    unfiltered Employee List).
  - Commit `bf52096` added `submitSearch()` in `src/tasks/SearchForEmployee.ts` (awaiting
    `GET /api/v2/pim/employees` and `.oxd-table-loader` clearing before returning).
  - Verified on `bf52096`: `dependency-audit` run [`50932320114`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50932320114)
    (**PASS**, 15s, Artifact ID `17494006920`) and `e2e` run [`50932320186`](https://github.com/GBrooks1970/orangehrm-pim-automation/actions/runs/50932320186)
    (**PASS**, 2m57s: 78/78 unit, 11/11 Chromium UI contracts, 38 Markdown files, readiness 461ms,
    1/1 API contract, **7/7 E2E scenarios** in `36s 564ms` total / `36s 841ms` real, 7 scenario
    JSONs, Pages artifact `3,104,659 bytes`, Artifact ID `17494037866`, teardown).

## Operational state and next steps

- [PR #62](https://github.com/GBrooks1970/orangehrm-pim-automation/pull/62) remains **OPEN and UNMERGED** awaiting explicit owner merge authority from Gary Brooks.
- Open Dependabot PRs `#55` and `#61` remain untouched until post-merge exact-main CI and GitHub Pages verification pass.
