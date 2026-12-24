# Design

## Context

`PreferencesCard` holds a disabled input. Suggested transfers render in `event/your-move.tsx` (server) and `event/payments-panel.tsx` (client), both fed by the event page, which already decides payment access server-side so user ids never reach the client.

## Goals / Non-Goals

**Goals:** adding a service later needs no migration; handles the viewer may not see never leave the server.

**Non-Goals:** see proposal.md.

## Decisions

- **Table `payment_handles`** (`user_id` FK cascade, `service` text, `label` text nullable, `handle` text, unique on `(user_id, service)`), over a JSON column on `users`: the unique index enforces one per service and account loads stay unaffected. `service` is a text column with a TypeScript enum, like `user_identities.provider`, so a new service needs no migration. Migration via `pnpm db:generate`; additive only.
- **Rules in `src/lib/payment-handle-rules.ts`** (pure, client-safe): service list, `parsePaymentHandle`, error codes. Labels and messages live in content.
- **Writes** follow the account tier: `account.ts` functions plus `savePaymentHandleAction` / `removePaymentHandleAction` in `account-actions.ts`, user id from `requireSession()` only, errors as `/account?error=<code>`. Removal deletes by `(session user, service)`.
- **Read access:** a pure `payableRecipientIds(transfers, viewerParticipantId, draft)` next to `viewerTransfers` picks the recipients; the page maps them to user ids, loads handles with one query in `queries.ts`, and passes `handlesOf` keyed by participant id to both components. Filtering on the client was rejected because props reach the browser.
- **UI:** a client `account/payment-handles-form.tsx` (saved list with remove; service select, name field for Other, handle input) replaces the disabled row in `PreferencesCard`. An `event/payment-handles.tsx` renders under each payable row in both lists. Copying reuses `lib/clipboard.ts`; extract the button state from `ui/copy-link-button.tsx` into `ui/copy-button.tsx` rather than duplicating it.
- **Visibility rule** (new read access): the payer only. It is narrower than "anyone on the tab", which was rejected by the product owner.

## Risks / Trade-offs

- [Someone who knows a username can add that person to a tab, make themselves owe them, and see the handles] → accepted; the account page hint says who sees handles, and being added sends a notification. A per-tab opt-in can be added later.
- [Simplified payments can make a viewer pay someone they never shared a receipt with] → that transfer is exactly when the handle is needed.
- [A handle may be wrong or someone else's] → shown as entered; the privacy page says Tab does not verify it.
- [Bank numbers in "Other"] → hint warns; only card numbers can be detected reliably.
