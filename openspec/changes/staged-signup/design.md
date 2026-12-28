# Design

## Context

See proposal.md. `SignUpForm` is a client component on `useActionState`; a rejection remounts the form (`StepForm`, keyed by `attempt`) from the returned values.

## Decisions

### Steps are visibility only
All three steps stay mounted inside the one `<form>`; inactive ones are hidden. `Field`, `PicturePicker`, `PaymentHandleFields`, and `SubmitButton` are reused as they are. `completeSignUpAction`, the token flow, and the field names don't change. Separate routes or unmounting steps were rejected: the first needs a way to carry proof of email between requests (why the old second page was removed), the second drops values from the submission.

### Navigation
- The current step is state inside the keyed `StepForm`, so each rejection starts it again from `stepOfError(error)`, a pure function in `src/lib/signup-steps.ts`. State in `SignUpForm` itself would survive the remount.
- Next, Back, and Skip are `type="button"`. Next calls `reportValidity()` on the current step's inputs, stopping at the first that fails.
- Create account stays mounted on every step, hidden before the last. Enter in a field only submits a form that has a submit button. On an earlier step, `onSubmit` calls `preventDefault()`, which stops React 19 from running the action, and advances.
- Skip clears the handle and service name with `flushSync`, then calls `form.requestSubmit()`, so the form is read after the clear. Like `SubmitButton`, it's disabled while the form is pending.
- Next and Back move focus to the new step's heading, which carries the step number, once the step is visible. On load and after a rejection the heading doesn't take focus; the error message keeps it.
- The error message shows only on the step it opened.

### No-JavaScript fallback
Inactive steps and Create account are hidden with a class. A `<style>` inside `<noscript>` reveals them and hides Next, Back, Skip, and the step headings. It also reveals the line above the payment handle, which only the single page needs. Being unlayered, it overrides Tailwind v4's utilities without `!important`. The `hidden` attribute isn't used because Tailwind's preflight makes it `!important`. Rendering everything and collapsing after hydration was rejected: the page would jump.

## Access

No schema change and no change to who can read or write anything.

## Risks / Trade-offs

- [Pressing Enter before the page hydrates submits from step 1, creating the account with no picture or handle] → Both are optional and editable on `/account`.
- [A taken username shows only at the end] → The form returns to step 1 with everything kept.
- [The browser's back gesture leaves signup and loses the entries, as today] → Accepted.
