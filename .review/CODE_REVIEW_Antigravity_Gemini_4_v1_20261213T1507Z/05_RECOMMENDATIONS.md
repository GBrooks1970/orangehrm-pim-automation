# Recommendations

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T1507Z.md) | [Next: Architecture Assessment ->](06_ARCHITECTURE_ASSESSMENT.md)

**Reviewer:** AI assistant (Antigravity Gemini 4)
**Date:** 2026-12-13T15:07Z

---

## 1. Recommended Refactors

- **P1 -- Fix the smoke search test oracle and row-anchored actions (R-01, R-02):**
  Split navigation/filtering out of `Then the employee {string} should appear in the employee list` so `Find an existing employee by name` actually verifies the results of `When I search the employee list for "Odis"`. Replace `EmployeeListPage.firstRowEditButton` and `firstRowDeleteButton` with row-anchored selectors (`editButtonFor(name)`, `deleteButtonFor(name)`) backed by a populated-table refresh test in `tests/contract/employee-list-rows.contract.ts`, and gate the post-delete absence step on a verified settled-empty signal rather than polling `not(isPresent())` immediately after clicking `Search`.
- **P2 -- Prove nationality persistence and harden `OrangeHrm.authenticate()` (R-03, R-04):**
  Reload the Personal Details page after saving nationality (or verify via API/re-open) so `Then the employee record should show the nationality` cannot pass on unsaved client-side dropdown text, and extract a shared `xpathLiteral()` helper for `PersonalDetailsPage.optionNamed()`. In `OrangeHrmApiClient.ts`, require a 3xx redirect status and non-empty `Location` header in `authenticate()`, add a `resetSession()` seam for `verify-orangehrm-readiness.ts` retries, and unit-test authentication error branches via injected `fetch`.
- **P3 -- Close scenario-ownership cleanup and identity edge cases (R-05):**
  Register pending UI-created physical names in `ScenarioOwnership` before clicking `Save` so `After` cleans up records left behind by post-save render timeouts; wrap `After` cleanup in `try ... finally { endScenarioOwnership(); }`; make `ScenarioOwnership.employeeId(logicalId)` produce distinct <=10-character IDs per logical key; and bound generated login usernames to <=40 characters (matching `ohrm_user.user_name` in `db/seed.sql`).
- **P4 -- Harden CI report/contract gates and resolve open Dependabot PRs (R-06, `ORH-CAND-01`, `ORH-CAND-02`):**
  Gate `Verify report data exists` on `if: always() && steps.run-suite.outcome != 'skipped'` so pre-E2E failures report one clear red step; extract the report-file count into a unit-tested TypeScript helper covering missing/empty/<=2-byte/valid directories (`ORH-CAND-01`); add bad-input unit tests and comment-stripping YAML checks to the four contract scripts (`ORH-CAND-02`); and integrate Dependabot PRs #55 and #56 as one aligned batch (`@serenity-js/*@3.49.1` + `playwright@1.65.1` + `@types/node@24.19.4` + hold `>=1.66.0`).
- **P5 -- Reconcile documentation, config validation, and dead locators (R-07):**
  Bring `docs/architecture.md`, `docs/screenplay-guide.md`, `README.md` Run instructions, and `src/config/screenshots.ts` comments into exact agreement with `main` (`d131718`) and `docs/backlog.md`; fail fast on invalid `SCREENSHOTS` env values; move `topBar` from `LogInAsAdmin.ts` into `TopBar.ts`; and remove dead locators (`resultRows`, `middleNameField`).

---

## 2. Next Steps

- **Step 1 -- Owner triage of this review and open candidates:** Decide whether to keep the repository resting or authorise a bounded maintenance plan (`ORH-MAINT-04`) combining high-value oracle/reliability repairs (R-01, R-02, R-03, R-04) with `ORH-CAND-01` and `ORH-CAND-02`.
- **Step 2 -- Disposition open Dependabot PRs #55 and #56:** Because PR #55 has been failing CI since 2026-12-01 due to the `.github/dependabot.yml` Playwright `>=1.65.0` hold, either open an approved aligned dependency plan advancing Serenity/JS `3.49.1` + Playwright `1.65.1` + `@types/node` `24.19.4` together, or explicitly close PR #55 with a rationale if holding the resting baseline.
- **Step 3 -- Refresh local `node_modules` before local development:** Run `npm ci` in any local working copy that still carries pre-`ORH-MAINT-02` packages (`@serenity-js/*@3.47.2`, `playwright@1.63.0`) so local typecheck and `test:ui-contract` match `package-lock.json` (`3.49.0`, `1.64.1`).
- **Step 4 -- Follow repository approval workflow before editing code:** Per [README.md](../../README.md) (`Development Workflow`, lines 11-72), save and index a versioned implementation plan under `docs/implementation-plans/`, obtain explicit owner approval, commit the approval record first, and verify exact-main CI plus Pages deployment after merge.

---

## 3. Future Project Ideas

- **TypeScript 6/7 + NodeNext toolchain migration spike:** Plan a dedicated migration off `ts-node` 10 / `moduleResolution: "node"` (`TS5107`) to a Node 24-native or modern TypeScript loader (`tsx` or Node type-stripping / ESM loader) so the `typescript >=6.0.0` Dependabot hold can be retired cleanly.
- **Optional cross-browser matrix (Firefox / WebKit):** Parameterise browser engine selection in `src/hooks/browser.hooks.ts` (`BROWSER=chromium|firefox|webkit`) and run a scheduled or optional non-blocking Firefox job in CI to demonstrate cross-engine selector resilience without slowing PR feedback.
- **Expanded ISTQB validation and boundary coverage:** Add targeted scenarios for Create Login Details password-policy / confirm-password validation, missing first name, and a live E2E quoted-name scenario (promoting the existing HTML contract's `D'Arcy O'"Neil` case into a real end-to-end persistence check).
- **Scheduled weekly dependency/security health check:** Pair Dependabot with a lightweight weekly `workflow_dispatch` / `schedule` job running `npm audit --audit-level=high` and `npm run test:compatibility` so newly disclosed transitive advisories are caught even during resting periods with zero commits.

---

[<- Previous: Cross-Project Analysis](04_CROSS_PROJECT_ANALYSIS.md) | [Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T1507Z.md) | [Next: Architecture Assessment ->](06_ARCHITECTURE_ASSESSMENT.md)
