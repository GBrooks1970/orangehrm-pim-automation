---
version: 1
created: 2026-12-08T20:35Z
updated: 2026-12-08T20:39Z
project: orangehrm-pim-automation
type: implementation-plan
item: LIFECYCLE-P7-B2
status: in-progress
approved: "2026-12-08"
approved-by: project owner
merge-authority: owner
delivered: in-progress
language: en-GB
---

# OrangeHRM PIM development workflow

## Goal and scope

A contributor with one checkout must be able to find the current decision,
verify a change and identify the next permitted action. Keep the existing
project status, specifications, pins, CI and product behaviour. This approval
covers documentation only. It does not reopen product work.

The project is resting. The [original roadmap](../implementation-plan.md)
records earlier design. Use the current plan index for approval. Check the
[QA strategy](../qa-strategy.md), [decisions](../adr/) and
[dependency policy](../dependency-policy.md). Review dependency changes
separately and recheck the base after any merge.

## Design and order

1. Commit this local edition and its [index](_index.md) before implementation.
   Preserve earlier rows and creation evidence.
2. Add Development Workflow to the [README](../../README.md). Link the
   [backlog](../backlog.md), decisions, checks and handover evidence. Keep
   local rules there to preserve the existing order of authority for gates.
3. Adapt the [plan template](../templates/implementation-plan.template.md).
   Explain exemptions, version approval, stop decisions, revision history,
   verification, rollback and delivery. Keep confidential decisions private.

## Verification

Check each new link against an isolated Git tree with exact spelling. Remove
the workflow heading and break the index link separately. Require both failures
and both repairs. Rehearse an indexed proposal and a linked replacement.
Missing or superseded authority must stop new, resumed and delegated work
without implementation edits. Check metadata, privacy, history and whitespace.

Use Node 24.19.0 and `npm ci`. Run the compatibility, type, unit, target and
project checks in CI order, including `npm audit --audit-level=high`. Install
Playwright Chromium and run `npm run test:ui-contract`.

Follow the [run instructions](../../README.md#run-instructions) on an isolated local target.
Check Docker storage first. Require Compose health, `npm run test:readiness`,
warm-up, the employee API contract and `npm test`. Check non-empty scenario
data and `npm run test:report`. Inspect the test result even if Pages deployed.
Clean up the stack you created and preserve existing volumes.

Where local prerequisites are missing, record the block and inspect equivalent
steps on the PR and merged revisions. Hold any uncovered requirement.

## Delivery and rollback

Submit a draft PR. Verify main CI, applicable Pages content and navigation
after the owner's merge decision. Record results, revisions and differences
in Outcome and update the index through review. Withdraw an unmerged draft
or revert guidance through review. Preserve the decision and valid navigation,
explain the reversal and repeat verification.

## Owner authorisation

The project owner approved version 1 for this scope on 8 December 2026.
This local edition was recorded afterwards. The maintainer holds the original
decision. Request it if authority is unclear. Each merge requires a separate
owner decision. Present material changes in a linked revision for fresh approval.

## Outcome

### 8 December 2026

Local approval record `940a9f8`.

With Node 24.19.0 the locked install, compatibility checks, types, 37 unit
tests, audit, target and project contracts and four Chromium UI contract
tests passed. Docker was unavailable locally. Check CI for readiness,
warm-up, the API contract, full journey and populated report. The owner
merge decision and main and Pages evidence remain outstanding.
