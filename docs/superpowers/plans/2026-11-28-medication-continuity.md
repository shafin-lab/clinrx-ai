# Medication continuity correction plan

Goal: prescriptions, actual administrations and explicit non-delivery events remain connected through source corrections in the existing clinician workflow.
Spec: docs/superpowers/specs/2026-11-28-medication-continuity-design.md

- [x] Reproduce course fragmentation and duplicate historical events with tests in therapyModel.test.ts; cover forks, exact link identity, held/missed events and distinct same-drug prescriptions.
- [x] Fix therapyModel.ts with explicit revision-chain selection and historical-reference disclosures; retain course key compatibility for existing dose reviews.
- [x] Test and fix typed prescription prefilling in AntibioticRecordEditor.tsx, keeping actual dose blank and preserving source-owned corrections/recovery.
- [x] Test and simplify PrescriptionChart.tsx history/status summaries, date filters, unknown time, stale reads and original-revision context.
- [x] Populate separate fictional prescriptions/events over several days; verify history, corrections, held/missed statuses and reload in a new preview.
- [x] Run full frontend suite, typecheck/build and independent checkpoint review, then compare protected preview/database hashes.

Review focus: no drug-name linking; no inferred missed dose; correction is not a new administration; no future/unknown time silently placed in a day; conflicting revision chains never select a preferred prescription; existing shared dose reviews and pending recovery remain intact.
