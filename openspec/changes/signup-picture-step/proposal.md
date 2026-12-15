# Proposal

## Why

New accounts start with the generated picture, and most never find the picture picker on `/account`. Every new person then looks anonymous in balances, claim requests, and participant lists, which makes it harder to tell who is who in a tab. Requested in [#345](https://github.com/SherRao/Tab/issues/345).

Signing up should stay quick, so the picture is an optional step, not a required field.

## What Changes

- After a new account's username and display name are saved, the person goes to `/auth/welcome` ("Pick a picture") before their destination. It shows the preset picker with the generated picture preselected.
- The picture step has a primary save button and a secondary "Skip for now" link. Keeping the generated picture and skipping both leave the account as it is today (`users.avatar` null).
- Google sign-up shows the same step.
- Signing in to an existing account, and the sign-up that finds its email already taken, are unchanged.
- No schema change.

Decisions on the issue's open questions:

- **After the display name.** The account is created first, then the picture step. No account exists before the first form is submitted, as today.
- **Google sign-up shows the step too.** Tab doesn't store a Google profile picture, so the choice is the generated picture or a preset.
- **A separate `/auth/welcome` route, not a second state on `/auth/signup`.** The signup token is consumed when the account is created, and `/auth/signup` only accepts a live token. A second step on that route would need a new way to prove the session, so the route belongs to the signed-in user instead.

## Non-goals

- Uploading a picture. That control stays planned on `/account`.
- Reading a Google profile picture.
- Reminding people who skipped. They can change the picture on `/account` as before.
- Changing the picker, the preset set, or who may write a picture.

## Capabilities

### Modified Capabilities

- `authentication`: a new account reaches the picture step after the username, before its destination.
- `profile-pictures`: adds the signup picture step.

## Impact

- `src/app/auth/welcome/page.tsx` (new), `src/components/auth/`, `src/lib/auth-actions.ts`, `src/content/en/auth.ts`, `src/content/en/meta.ts`.
- The picker and the write path are reused: `PicturePicker` and `updateProfile`. The step has its own action rather than `updateProfileAction`, because that action redirects to `/account`.
- `AGENTS.md` lists the new route.
