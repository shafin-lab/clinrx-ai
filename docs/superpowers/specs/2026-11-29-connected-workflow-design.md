# Connected workflow acceptance correction

The user authorized the complete isolated patient walkthrough and correction of reproduced issues. Preserve all previous ports, databases, builds and browser review storage. One merged source tree, one new origin and database copy.

Observed defect: Respiratory overview shows Not assessed when a saved review has become historical after evidence changes. Investigation and regression show unchanged reload already restores matching reviews; the hidden review panel remains mounted. Its callback publishes only matching summaries and loses the distinction between no review and historical review. Extend that same callback path to publish whether a saved review needs reassessment. Show Review needed for retained historical evidence and Evidence unconfirmed during loading. No second store, source mutation, dose logic or new clinical assessment. Reuse the same receipts and exact pin matching.

Regression: save, unmount/remount in Overview, verify matching text; change a pin and verify review-needed; withdraw confirmation and verify unconfirmed. Finish the medication, shared-result and saved-review walkthrough on port5313.
