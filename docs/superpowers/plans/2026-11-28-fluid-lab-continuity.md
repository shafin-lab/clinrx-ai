# Fluid and laboratory continuity implementation plan

Goal: administered blood volume flows automatically into the dated fluid chart once; mapped laboratory results share a trend without losing source details.
Architecture: read the existing M10 catalog at the daily RF2 repository cutoff. Preserve exact source objects and the existing fluid owner for explicitly reconciled deliveries. Group mapped laboratory components by analyte and specimen; retain unmapped source codes and repeated components separately.
Constraints: preserve served builds, existing databases and browser storage; no clinical advice, new dependencies, migrations or original patient writes. Use isolated preview copy. Do not push or merge in this pass.

- [x] Add failing regressions for unlinked actual transfusion volume, exact linked fluid counted once, ambiguous overlap, corrected/withdrawn/missing volumes and source inspection.
- [x] Implement bounded source projection and exact-cutoff read in daily chart, retaining existing arithmetic and source histories.
- [x] Add failing overview regressions for sodium with differing labels/component IDs, specimen separation, identical-time results and corrections.
- [x] Group comparable mapped components without changing report contents; render one source-time trend.
- [x] Run focused and full tests, typecheck/build, independent review, isolated browser verification and preservation hashes.

Review focus: unknown/not-given amounts excluded; aggregate/constituent double counting; stale reconciliation pins; report components must never overwrite one another; different specimens and units must not become a numerical trend.
