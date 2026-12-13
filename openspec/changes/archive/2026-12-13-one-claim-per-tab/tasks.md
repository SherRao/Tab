# Tasks

- [x] 1.1 Limit `requestClaimAction` to one pending claim per event, with a `claim_pending` error code and copy. Verify: `accounts-flow.integration.test.ts` covers a second guest, a repeat, simultaneous requests, a denial, a guest who went to someone else, and another tab.
- [x] 1.2 Replace `claimedParticipantIdsForUser` with `getClaimStatusesForUser` and use it to hide the other guests' claim buttons and show pending or denied. Verify: `event-markup.test.ts`.
- [x] 1.3 Add `claim-button` with the confirmation dialog and list it in `AGENTS.md`. Verify by hand: cancel and Escape send nothing; confirming sends one request and closes the dialog.
- [x] 1.4 Run lint, format, build, and the full suite against a local database.
