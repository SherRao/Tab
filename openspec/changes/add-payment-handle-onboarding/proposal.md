# Proposal

## Why

Payment handles can only be added from `/account`, so people who never open it are owed money with no way to tell the payer where to send it. Signup is the one moment every new account passes through, and a tab is where the gap matters.

## What Changes

- `/auth/signup` gets an optional payment handle (one service and handle), for both the emailed link and Google. Leaving it blank skips it.
- The handle is checked with the same rules as on the account page, and is saved together with the new account.
- A rejected signup form keeps everything that was entered, instead of coming back empty.
- On a tab, a signed-in participant who is owed money and has no handle sees one line in their summary that links to the payment handles on `/account`. It has no dismiss button and never shows on a draft.

## Non-goals

- More than one handle at signup, or a second signup screen.
- Entering a handle on the tab itself.
- Dismissing or remembering the prompt, and any email or notification about it.
- The prompt anywhere but the viewer's summary (not on Settle up or `/tabs`).
- Changing the services, their formats, or who can see a handle.
- Changing how the account page reports errors.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `authentication`: signup offers an optional payment handle, and a rejected form keeps what was entered.
- `viewer-summary`: the summary prompts a participant who is owed money and has no handle.

## Impact

- Signup: `src/app/auth/signup/page.tsx`, `src/components/auth/sign-up-form.tsx`, `completeSignUpAction` in `src/lib/auth-actions.ts`, and the tests that call it.
- Shared handle inputs, now used by the signup and account forms.
- Event page and `your-move`.
- Copy in `src/content/en/`, and `AGENTS.md`.
- No schema change and no new dependency.
