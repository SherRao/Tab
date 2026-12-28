# Proposal

## Why

With the picture and payment handle, the signup form is too long to take in at once, especially on a phone. Showing it a step at a time keeps each screen short.

## What Changes

- `/auth/signup` shows three steps: (1) username and display name, (2) picture, (3) payment handle. Each says which step it is.
- "Next" moves on once the step's required fields are filled in; "Back" returns with everything kept. Step 3 offers "Skip" and "Create account".
- It is still one form with one submit: nothing is saved and the sign-in link isn't used until the last step.
- A rejected signup opens the step that holds the rejected field.
- Without JavaScript, the whole form shows on one page, as it did before steps.

## Non-goals

- One question per screen, or transition animations.
- Checking username availability before the final submit.
- Saving progress across a reload, or tying steps to browser history.
- Changing any field, rule, or what gets saved.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `authentication`: signup is presented in steps.

## Impact

`src/components/auth/sign-up-form.tsx`, a small step helper in `src/lib/`, `src/content/en/auth.ts`, tests, and `AGENTS.md`. No server, schema, or dependency change.
