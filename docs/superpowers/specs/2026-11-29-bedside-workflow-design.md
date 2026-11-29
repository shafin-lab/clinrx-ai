# Connected bedside workflow

The user approved the clickable compact bedside design and requested implementation on 29 November 2026. The purpose is to understand one patient, inspect shared results, review actual medication events and save one assessment without re-entry. Existing detailed systems remain available through secondary navigation.

## Approach
A presentation layer over the existing confirmed shared snapshot is the chosen approach. Replacing the domain models would risk losing provenance and existing work; another independent demo would not meet the implementation request. Use existing React/TypeScript, source identity contracts, medication reconciliation model/history and append-only browser review store. No new dependencies, prescribing, diagnoses or dose recommendations.

## Approved experience
Five primary destinations: Overview, Chart, Results, Medicines, Review & handover. Compact overview displays latest recorded support, timestamped vitals/results, recorded changes and unresolved medication tasks. Results retain exact specimens, full ABG parameters and their sample-time support. Chart shows the respiratory support course. Medicines retain distinct prescriptions, actual given/held/missed events and existing source decisions. One bedside assessment with reviewer and next review is saved separately from prescriptions and handover completion. Saved assessments appear in overview, persist across reload and become historical when their supporting evidence changes.

## Constraints
Preserve every existing preview, database, browser origin/review and synced sources/ file. Publish a new candidate on a new port using an isolated SQLite backup of the same fictional case. Existing source files remain in version history; do not remove functionality. The bedside shell is enabled with VITE_BEDSIDE_WORKFLOW=true so existing immutable builds and legacy consumers remain unaffected. Values come exclusively from confirmed shared patient evidence, never mockup constants. No cross-specimen merging, name-based medication linking or missing-dose inference. Loading, conflicts, unavailable sources and changed evidence remain visible. Review uses a distinct BEDSIDE storage scope and cannot satisfy an M21 review or complete transfer.

## Verification
Regression coverage for scope/cutoff/period, latest eligible result selection, source corrections/conflicts, per-specimen ABG, exact medication continuity, reload, changed evidence and queued-save invalidation. Walk through the new fictional candidate without touching previous origins. Full frontend suite, typecheck/build and preservation hashes must pass before reporting completion. Backend behavior is unchanged. Mobile checks remain deferred.
