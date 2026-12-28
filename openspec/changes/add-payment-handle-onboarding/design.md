# Design

## Context

See proposal.md for motivation.

- Signup is `SignUpForm`, a server component posting `completeSignUpAction`. A rejection redirects to `/auth/signup?error=<code>`, which renders an empty form.
- Handle rules are in `src/lib/payment-handle-rules.ts` (pure, client-safe). The inputs live inside `components/account/payment-handles-form.tsx`, and `savePaymentHandle` in `lib/account.ts` writes through `db`.
- The event page computes `transfers` and `viewerParticipantId` and renders `YourMove`. `getPaymentHandles(userId)` reads a user's own handles.

## Decisions

### Return rejections as state, not redirects
`completeSignUpAction(state, formData)` is used with `useActionState`. A validation failure returns `{ error, values }`, and the form takes its defaults from `values`, keyed by attempt so it remounts with them (including the `PicturePicker`'s `initial` and the selected service). A rejected picture that isn't a preset falls back to `null`. `SignUpForm` becomes a client component, and the page stops reading `?error=`. Expired tokens and success still redirect.

- Query parameters were rejected: they would put the handle in the address, history, and logs.
- Browser-only checks were rejected: they can't cover a taken username.
- React resets a form after its action, so relying on inputs keeping their own state isn't enough.

### Shared inputs in `ui/`
Move the service, service name, and handle inputs to `components/ui/payment-handle-fields.tsx`, since `account/` and `auth/` both use them. `required` is a prop: on for the account page, off for signup. The account form keeps controlling its values; signup prefills from the rejected `values`. Both forms show the card-number note (`noCards`), which the payment-handles spec requires on the field; the "replaces" text is the account form's alone. Each form places its own hints, so the ids the handle input points to (`aria-describedby`) come from the caller. Copy stays in `account.preferences.paymentHandles`, as `ui/picture-picker` does with `account.picture`.

### Validate before consuming the token, insert in one transaction
"Blank" means both the handle and the service name are empty after trimming; anything else goes through `parsePaymentHandle`. This runs with the other field checks, before `consumeLoginToken`. The user and handle rows are inserted in one `db.transaction`, with the unique-violation handling around it. When an existing account is found instead, nothing is written.

- Calling `savePaymentHandle` after the insert was rejected: a failure would leave an account without the handle and a used token.

### Prompt decided on the server
A pure helper beside `payableRecipientIds` in `lib/viewer-transfers.ts` says whether the viewer is paid by any suggestion (false on a draft or off the tab). Only then does the page call `getPaymentHandles(viewer.id)`, and pass `YourMove` a boolean.

- The snapshot already includes every linked participant's handles, so open tabs notice the change and `getTabSnapshot` needs nothing new.
- The link goes to `/account#payment-handles`, an anchor on the handles block with room for the header.

## Access

No schema change. Signup writes a handle only for the account it is creating, on proof of the email. The prompt reads only the viewer's own handles and sends the browser a boolean.

## Risks / Trade-offs

- [Cash-only people see the line on each tab where they're owed] → Accepted; dismissal can be added later.
- [`completeSignUpAction` changes shape] → Update every test that calls it in the same task; those that mock `db` also need `transaction` once the insert uses it.
- [Without JavaScript, choosing "Other" shows no name field until the form is rejected once] → Accepted.
