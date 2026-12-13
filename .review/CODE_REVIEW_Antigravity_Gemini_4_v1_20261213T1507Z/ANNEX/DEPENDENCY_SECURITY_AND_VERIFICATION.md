# Annex: Dependency, Security, Licence, and Verification Evidence

[<- Back to Index](../00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T1507Z.md)

**Reviewer:** AI assistant (Antigravity Gemini 4)
**Date:** 2026-12-13T15:07Z
**Reviewed Commit:** `d131718a863d71aceaab48df32846d2625621abf` (`main`)

---

## 1. Dependency Inventory and Lockfile Freshness

All 11 direct dependencies in [package.json](../../../package.json) (lines 23-35) are `devDependencies` (test-automation repository). Observed via `npm ls --depth=0`, `npm outdated`, and `package-lock.json` on 2026-12-13:

| Package | `package.json` / Lockfile | Local `node_modules` | Registry Latest | Policy / Status |
|---|---|---|---|---|
| `@cucumber/cucumber` | `^13.3.0` (`13.3.0`) | `13.2.1` (stale local install) | `13.3.0` | Current in lockfile |
| `@serenity-js/console-reporter` | `3.49.0` | `3.47.2` (stale local install) | `3.49.1` | Open Dependabot PR #55 (CI red -- split core) |
| `@serenity-js/core` | `3.49.0` | `3.47.2` (stale local install) | `3.49.1` | Open Dependabot PR #55 (CI red -- split core) |
| `@serenity-js/cucumber` | `3.49.0` | `3.47.2` (stale local install) | `3.49.1` | Open Dependabot PR #55 (CI red -- split core) |
| `@serenity-js/playwright` | `3.49.0` | `3.47.2` (stale local install) | `3.49.1` | Open Dependabot PR #55 (peer `~1.65.1`) |
| `@serenity-js/serenity-bdd` | `3.49.0` | `3.47.2` (stale local install) | `3.49.1` | Open Dependabot PR #55 (CI red -- split core) |
| `@serenity-js/web` | `3.49.0` | `3.47.2` (stale local install) | `3.49.1` | Open Dependabot PR #55 (CI red -- split core) |
| `@types/node` | `24.19.2` | `24.13.3` (stale local install) | `26.6.12` | Held `<25` for Node 24; open green PR #56 (`24.19.4`) |
| `playwright` | `1.64.1` | `1.63.0` (stale local install) | `1.66.0` | Held `>=1.65.0` in `.github/dependabot.yml` (blocks PR #55) |
| `ts-node` | `^10.9.0` (`10.9.2`) | `10.9.2` | `10.9.2` | Current on 10.x; constrains TS 6/7 upgrade |
| `typescript` | `5.9.3` | `5.9.3` | `7.0.2` | Held `>=6.0.0` due to `TS5107` (`moduleResolution: "node"`) |

Notable locked transitive packages inspected in `package-lock.json`:
- `playwright-core`: `1.64.1` (single root entry `node_modules/playwright-core`)
- `@serenity-js/rest`: `3.49.0` (transitive under `@serenity-js/serenity-bdd`)
- `axios`: `1.20.0`
- `follow-redirects`: `1.16.2`
- `zod`, `express`, `body-parser`: not resolved in `package-lock.json`

### Open Dependabot PR Diagnostics (2026-12-13)

- **PR #55** (`build(deps-dev): bump the serenity-playwright group with 6 updates`, `3.49.0 -> 3.49.1`):
  - CI run `46755753357` (2026-12-01) failed at step 5 (`Verify Serenity and Playwright compatibility`) with:
    `AssertionError [ERR_ASSERTION]: Multiple or nested playwright-core versions resolved in package-lock.json (node_modules/playwright-core@1.65.1, node_modules/playwright/node_modules/playwright-core@1.64.1) for @serenity-js/playwright peer "~1.65.1"`
  - Step 18 (`Verify report data exists`) also reported `failure` because of `if: always()` (secondary noise); `deploy-pages` was `SKIPPED`.
- **PR #56** (`build(deps-dev): bump @types/node from 24.19.2 to 24.19.4`):
  - CI run `46755778166` (2026-12-01) passed `e2e` completely (`deploy-pages` correctly `SKIPPED` for a PR).

---

## 2. Security and Injection Surface Review

- **Vulnerability audit (`npm audit`):** Both `npm audit --audit-level=high` and unfiltered `npm audit` exited `0` with `found 0 vulnerabilities` against `package-lock.json` on 2026-12-13.
- **Secret and credential scan:** Regex scanning across all tracked non-archive files found zero private keys, GitHub PATs, AWS keys, API bearer tokens, or production credentials (four matches on `"bearer token"` were explanatory prose stating OrangeHRM Open Source has no static bearer token). The only committed credentials are explicitly documented local-Docker test defaults:
  - `Admin` / `admin123` (demo-parity local admin in `src/api/OrangeHrmApiClient.ts` lines 358-361, gated by `isLocalExecutionTarget(BASE_URL)`, plus bcrypt hash in `db/seed.sql`)
  - `rootpass` and `orangehrm` / `orangehrm` (local Docker MySQL defaults in `docker-compose.yml` lines 24-27 and `provisioning/Conf.php` lines 40-41)
  - `Admin@123` (one-off local installer password in `provisioning/phase-a-install.mjs` line 19)
  - `Str0ng@Pass1` (ephemeral employee test password in `src/tasks/AddEmployee.ts` line 12, redacted in Serenity reports via `Masked.valueOf(...)`)
- **Target-safety and execution boundary:** [target-safety.ts](../../../src/config/target-safety.ts) and [browser.hooks.ts](../../../src/hooks/browser.hooks.ts) (line 33) reject all non-loopback `BASE_URL` values before Chromium launch or authentication. Note that `provisioning/phase-a-install.mjs` (line 18) does not yet apply `assertLocalExecutionTarget` to `process.env.BASE_URL` (R-08).
- **Injection / escaping surfaces:**
  - `EmployeeListRows.ts` (lines 3-5) properly escapes XPath single quotes via `xpathLiteral()` and proves literal apostrophe/double-quote safety in `tests/contract/employee-list-rows.contract.ts` (lines 66-73).
  - `PersonalDetailsPage.optionNamed()` (line 22) and `AddEmployeePage.inputByLabel()` / `errorUnderLabel()` (lines 8-13) interpolate strings directly into single-quoted XPath predicates without escaping (R-03).
  - `OrangeHrmApiClient.ts` encodes query strings via `URLSearchParams` and JSON bodies via `JSON.stringify`, avoiding URL/JSON injection.
  - `.github/workflows/ci.yml` defines top-level `permissions: contents: read`, restricts `pages: write` / `id-token: write` to `deploy-pages`, pins action major versions (`@v7`, `@v5`), and uses no untrusted `${{ github.event.* }}` shell interpolation.

---

## 3. Licence Posture

- **Repository licence:** `GPL-3.0-or-later`, declared consistently across [LICENSE](../../../LICENSE) (GPL v3 full text), [package.json](../../../package.json) (line 5), [README.md](../../../README.md) (lines 169-176), and [THIRD_PARTY_NOTICES.md](../../../THIRD_PARTY_NOTICES.md).
- **Upstream attribution:** [THIRD_PARTY_NOTICES.md](../../../THIRD_PARTY_NOTICES.md) preserves OrangeHRM Inc.'s upstream copyright and GPL-3.0-or-later terms for `provisioning/Conf.php` and `db/seed.sql` and documents the 2026-06-23 local modifications.
- **Locked npm dependency licences (207 packages in `package-lock.json`, 0 missing):**

| Declared Licence | Package Count |
|---|---:|
| `MIT` | 159 |
| `Apache-2.0` | 17 |
| `ISC` | 16 |
| `(MIT OR CC0-1.0)` | 5 |
| `BSD-3-Clause` | 4 |
| `BSD-2-Clause` | 2 |
| `BlueOak-1.0.0` | 2 |
| `CC-BY-3.0` | 1 |
| `CC0-1.0` | 1 |
| **Missing / Unknown** | **0** |

All 207 locked packages carry explicit permissive licences compatible with `GPL-3.0-or-later` development/test usage.

---

## 4. Full Verification Command Log (2026-12-13)

Local environment: Windows host (`F:` drive), Node `v24.18.0`, npm `11.16.0`, `gh 2.92.0`. Docker Compose and live Docker E2E were explicitly skipped per Docker-free review rules.

| Command | Executed | Result | Measured Output / Evidence |
|---|---|---|---|
| `git status --short --branch` | Yes | PASS | Clean `main` synced with `origin/main` at `d131718` before branching |
| `npm ls --depth=0` | Yes | WARN (exit 1) | Local `node_modules` lags lockfile (`3.47.2`/`1.63.0`/`13.2.1`/`24.13.3` vs locked `3.49.0`/`1.64.1`/`13.3.0`/`24.19.2`) |
| `npm run test:compatibility` | Yes | PASS (exit 0) | `Serenity/JS 3.49.0 and Playwright 1.64.1 compatibility verified: single core satisfies ~1.64.0.` |
| `npm run typecheck` | Yes | PASS (exit 0) | Zero TypeScript errors |
| `npm run test:unit` | Yes | PASS (exit 0) | `tests 37, pass 37, fail 0, skipped 0, duration_ms 14391.6479` |
| `npm audit --audit-level=high` | Yes | PASS (exit 0) | `found 0 vulnerabilities` |
| `npm audit` | Yes | PASS (exit 0) | `found 0 vulnerabilities` |
| `npm outdated` | Yes | ADVISORY (exit 1) | Reports `playwright` (`1.66.0`), `@serenity-js/*` (`3.49.1`), `@types/node` (`26.6.12`), `typescript` (`7.0.2`) |
| `npm run test:target-contract` | Yes | PASS (exit 0) | `Local-only target contract verified for every Cucumber profile.` |
| `npm run test:project-contract` | Yes | PASS (exit 0) | `Project contract verified: default=7, smoke=1, 9 CI script calls, ordered gates, Node/images/report paths, historical-plan marker, and 35 Markdown files.` |
| `npm run test:ui-contract` | Yes | PASS (exit 0) | `tests 4, pass 4, fail 0, skipped 0, duration_ms 32075.8149` (ran against locally installed `playwright@1.63.0`) |
| `docker compose config --quiet` | Yes | PASS (exit 0) | Valid Compose configuration; no containers started |
| `gh run view 49120057494` | Yes | PASS (remote) | Exact `main` (`d131718`) CI run on 2026-12-13: `e2e` (all 21 steps) and `deploy-pages` succeeded |
| `HEAD https://gbrooks1970.github.io/orangehrm-pim-automation/` | Yes | PASS (remote) | HTTP `200`, `Last-Modified: Sun, 13 Dec 2026 14:16:31 GMT` |
| `docker compose up -d --wait`; `npm run test:readiness`; `npm run test:api-contract`; `npm test`; `npm run test:report` | **No** | **SKIPPED** | Intentionally excluded from this lightweight Docker-free review |

---

[<- Previous: Migration Plans](../07_MIGRATION_PLANS.md) | [Back to Index](../00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T1507Z.md)
