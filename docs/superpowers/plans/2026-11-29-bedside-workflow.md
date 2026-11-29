# Connected bedside workflow Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans for implementation and one independent final review.

**Goal:** Implement the approved compact bedside patient workflow using the existing shared evidence.
**Architecture:** An opt-in React shell and focused bedside model/panels reuse the catalog, respiratory display, medication continuity and browser review store. Original domain workspaces remain accessible. A new server/build/database copy supplies acceptance evidence.
**Tech Stack:** Existing React, TypeScript, Vitest and synthetic gateway.
**Spec:** docs/superpowers/specs/2026-11-29-bedside-workflow-design.md

## Global constraints
- Preserve existing previews, patient databases, browser storage and sources/.
- VITE_BEDSIDE_WORKFLOW=true enables the new shell only in the new candidate.
- Source times, specimen identity, scope and repository cutoff remain explicit.
- No prescribing, inferred administrations or automatic treatment decisions.
- Saved bedside reviews remain distinct from M21 transfer reviews.

## Review focus
- Equal-time or untimed evidence must not silently become a unique latest measurement.
- A pending lock must recheck the latest rendered evidence identity.
- Navigation must preserve an unfinished bedside assessment and all existing domain entry guards.
- Failed/retained feeds must not look current or enable saving.
- Old reviews must survive a source correction and remain historical after reload.

### Task 1: Shared bedside model
**Files:** Create frontend/src/bedside/model.ts; test frontend/tests/bedsideModel.test.ts.
**Interface:** bedsideModel(inputs: Inputs) produces validated catalog readings, support course, laboratory groups and source identity. It reuses dischargeModel for medication and feed confirmation; all view models are display-only.
- [ ] Write and run failing tests for wrong scope, correction/conflict, specimen separation and timestamp selection.
- [ ] Implement minimal model; run tests to green.

### Task 2: Connected shell and one saved review
**Files:** Create frontend/src/bedside/BedsideWorkspace.tsx, BedsideReview.tsx, BedsideMedicines.tsx, bedside.css. Modify PatientWorkspace.tsx and clinical/savedReviewStore.ts. Test frontend/tests/bedsideWorkflow.test.tsx.
**Interface:** BedsideWorkspace accepts existing catalog/bundle/devices/m10/current/requested plus selected page and navigation callbacks. BedsideReview uses existing useSavedReviews with BEDSIDE domain and a hashed source manifest. BedsideMedicines consumes transitionMedications output without changing the underlying records.
- [ ] Write and run failing interaction/persistence/change/queued-lock tests.
- [ ] Implement five primary screens and secondary system navigation, keeping the original workspace guard.
- [ ] Verify one review save, reload and historical flags; all original modules stay reachable.

### Task 3: Acceptance, review and preservation
**Files:** review-evidence/bedside-workflow-20261129/*; implementation handoff in docs.
- [ ] Build and serve a new isolated fictional candidate; preserve all previous build/database bytes.
- [ ] Verify Overview → Results → Medicines → Review → Overview, ABG and support course, history and reload/change flags in browser.
- [ ] Run full frontend suite, typecheck/build and whitespace checks.
- [ ] Independently review the completed diff; fix blockers with regressions.
- [ ] Record verification and preservation; show the user the new preview. No GitHub push/merge requested.
