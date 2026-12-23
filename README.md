# OrangeHRM PIM Automation

End-to-end test automation for the OrangeHRM **PIM** module, built to demonstrate
senior test-automation architecture against a real section journey using Spec-Driven
Development (SDD), BDD, and the Screenplay pattern.

The journey under test is **adding an employee in PIM**: create a new employee, confirm
they appear in the Employee List, and exercise the adjacent search, edit and delete
operations plus the form's validation rules.

## Development Workflow

The project is resting. The [original roadmap](docs/implementation-plan.md)
records earlier design. Use the current plan index for approval. Check the
[QA strategy](docs/qa-strategy.md), [decisions](docs/adr/) and
[dependency policy](docs/dependency-policy.md). Review dependency changes
separately and recheck the base after any merge.

When starting, resuming or delegating work, answer these questions.

  - **What is current?** Reconcile the [backlog](docs/backlog.md), branch, PRs,
    checks, latest handover and [plan index](docs/implementation-plans/_index.md).
    Ask the maintainer for missing evidence. Resolve conflicts before proceeding.
  - **Is a plan required?** Plan substantive changes, including dependencies and
    documentation policy. Within existing authority, read-only investigation,
    planning, meaning-preserving typos, factual status updates and routine records
    are exempt. Record why an exemption applies. Keep all local checks.
  - **Who approved this version?** Use the [template](docs/templates/implementation-plan.template.md).
    Save the design, index it, present it in full and stop for explicit owner
    approval. Record the decision and commit the approved plan and index before
    implementation. Keep private evidence with the maintainer.
  - **May work continue?** Check the item, version, scope, decision and approval
    commit each time. A worklist or passing build cannot grant approval. Stop on
    missing, stale, withdrawn or superseded authority. Respect all recorded holds.
    For material changes link a new version and seek fresh approval. Unattended
    workers must report the blocker and skip dependent work.

### Project checks

Use the [CI workflow](.github/workflows/ci.yml) and [weekly dependency-audit workflow](.github/workflows/dependency-audit.yml)
for the exact steps and SHA-pinned Actions.

Use Node 24.19.0 and `npm ci`. Run the following checks in order.

```sh
npm run test:compatibility
npm run typecheck
npm run test:unit
npm audit --omit=dev
npm audit --audit-level=high
npm run test:target-contract
npm run test:project-contract
```

Install
Playwright Chromium and run `npm run test:ui-contract`.

Follow the [run instructions](#run-instructions) on an isolated local target.
Check Docker storage first. Require Compose health, `npm run test:readiness`,
warm-up, `npm run test:api-contract` and `npm test`. Check non-empty scenario
data (`npm run test:report-data`) and `npm run test:report`. Inspect the test result even if Pages deployed.
Clean up the stack you created and preserve existing volumes.

### Delivery and handover

Work on a branch. Record the tested revision and every failed, blocked or skipped
check alongside passing evidence. Open a draft PR within the agreed scope.
The owner decides each merge separately. Verify the resulting main commit,
CI and applicable Pages content before recording delivery. Append actual
results and differences to the approved plan. Reconcile the index and affected
records. For handover, cite
[implementation logs](docs/implementation-logs/) and [walkthroughs](docs/walkthroughs/).
State the next permitted action and outstanding owner decisions.

## Why this journey

PIM is the heart of OrangeHRM. Adding an employee touches the parts that make a UI suite
flaky if handled naively: a Vue single-page front-end that re-renders asynchronously from
a REST API, a multi-section form, an autocomplete search, and list state that updates out
of band. It is a fair test of architecture, not just of clicking.

## Stack

- **Language:** TypeScript
- **Screenplay framework:** Serenity/JS
- **UI driver:** Playwright
- **BDD runner:** Cucumber
- **SUT:** OrangeHRM Open Source 5.8.1 with MySQL 8.0.46, provisioned locally from reviewed,
  immutable Linux/amd64 image manifests. Every executable profile is loopback-only; the shared
  public demo is reference material, not a test target.
- **Node.js:** 24.x (matches Serenity/JS, CI, `.nvmrc`, and `@types/node`).

## Run instructions

```bash
npm install

# Run the full active suite (excludes quarantined scenarios)
npm test

# Run the fast SUT-independent policy, auth, ownership, and contract unit tests
npm run test:unit

# Run the real-Chromium HTML fixture contracts (requires Playwright Chromium, no Docker)
npm run test:ui-contract

# With the local stack running, verify unique employee create/reuse/read-back/cleanup semantics
BASE_URL=http://localhost:8080 npm run test:api-contract

# Prove the installed login and authenticated PIM API are ready
BASE_URL=http://localhost:8080 npm run test:readiness

# Run the narrower one-scenario smoke selection against the local target
npm run test:smoke:local

# Verify that every profile loads the loopback guard
npm run test:target-contract

# Verify 7/1 scenario counts, CI command order, SHA-pinned Actions, image/report contracts, and links
npm run test:project-contract

# Audit production and locked development/test dependencies
npm audit --omit=dev
npm audit --audit-level=high

# Visible browser, for debugging
HEADLESS=false npm test

# Verify the framework peer contract before compilation
npm run test:compatibility

# Type check only
npm run typecheck

# Verify non-empty Serenity scenario JSON exists before rendering
npm run test:report-data

# Generate the Serenity living-documentation report from the last run
npm run test:report
```

The suite resolves its target from `BASE_URL` (defaults to `http://localhost:8080`, the
local Dockerised OrangeHRM). A fail-fast hook rejects public, shared, malformed, and other
non-loopback targets before launching Chromium or authenticating. The smoke profile remains
local-only because its selected search scenario creates and later removes an employee in its Background.
See `docs/architecture.md` for the full picture and
`docs/implementation-plan.md` for the historical build order (the suite has been green since
2026-06-23).

**Scenario cleanup and recovery.** Each scenario allocates collision-resistant employee/account
identities, captures the exact created records, and deletes only those owned records in `After`.
Repeated runs can therefore share a long-lived local Docker volume without growing test data or
passing against an earlier record. To recover from an interrupted run or reset to the seed:

```bash
docker compose down -v && docker compose up -d --wait   # wipes both volumes, restores seed
BASE_URL=http://localhost:8080 npm run test:readiness   # proves installed app, not just Apache
```

See `db/README.md` for the full provisioning detail,
`docs/docker-image-decision.md` for image provenance/update evidence, and
`docs/dependency-policy.md` for dependency/audit handling.

## Status

Implemented and green. All 7 active scenarios pass against the local Dockerised target
(`npm test` → 7/7, deterministic across re-runs), covering add-employee (with and without
login details), search, update nationality, delete, and the missing-last-name and duplicate-id
validations. Provisioning is automated (`docker compose up` restores the seeded target and
boots installed); captured scenario-owned records are removed after both passing and failing
cases. CI runs the fast lower-level and project-contract lanes before browser/Docker setup, then requires
the bounded installed-login/authenticated-API readiness gate before warm-up, the employee fixture
contract, or Cucumber. The framework compatibility gate runs before typecheck.
CI publishes the Serenity report only when scenario data exists, rendering succeeds
and the report artefact uploads; early failures preserve the last published report. See
`docs/implementation-plan.md` and `db/README.md`.

## Licence

[GNU General Public License v3.0 or later](LICENSE) — © 2026 Gary Brooks.

The repository includes OrangeHRM-derived provisioning artifacts under the same GPL-or-later
terms. Their upstream attribution, provenance, and local modification boundary are recorded in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Container images and installed dependencies
remain subject to their respective licence terms.
