# Transition medication reconciliation

The user accepted a bounded ICU-to-ward medication reconciliation pass. Preserve every prior preview/database/build/storage origin. Use existing shared prescriptions, administrations and source-recorded transition decisions; no automatic prescription or handover changes.

One table for antimicrobial and other medication prescriptions: medicine/dose/route/frequency, latest recorded event, recorded continue/stop/hold/completed decision and unresolved reason. Each row retains exact source references and expandable history; distinct orders with the same medicine stay separate. Older prescription references, conflicting/cancelled/pending decisions and missing decisions require reassessment. Unlinked events/decisions remain explicitly unresolved. Never infer a missed dose or link by name.

Reuse existing seven-day antimicrobial history at the same cutoff, include its exact support and coverage in the M21 review signature, and keep generic medication history limited to the supplied shared catalog. Generic contracts currently record actual administrations and prescription status, not non-delivery events; disclose that limit. Add hold as an additive source decision enum, with no schema migration. This increment presents imported clinician decisions; a dedicated reconciliation-entry workflow is outside scope.

Use the same reconciliation model for the transition table and unresolved count in Patient overview. Saved handover reviews remain independent from actual completion and flag medication/decision changes. Verify continue, stop, hold, missing/stale/conflicting decisions, corrections, separate transfer/home scopes and reload on a new fictional origin.
