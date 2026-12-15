# Proposal

## Why

New accounts start with the generated picture, and most never find the picture picker on `/account`. Every new person then looks anonymous in balances, claim requests, and participant lists, which makes it harder to tell who is who in a tab. Requested in [#345](https://github.com/SherRao/Tab/issues/345).

Signing up should stay quick, so the picture is an optional choice, not a required field, and it sits on the signup form instead of a second page.

## What Changes

- `/auth/signup` gets a picture picker under the username and display name, with the generated picture preselected. Submitting the form creates the account with the chosen picture (a preset) or the generated one, then signs the person in and sends them to their destination.
- The picker is the same one the account page uses (`PicturePicker`). Choosing nothing keeps the generated picture, which is stored as `users.avatar` null.
- Google sign-up shows the same form.
- A picture value outside the preset set is refused with a form error; the token stays in its cookie so the person can retry.
- Signing in to an existing account, and the sign-up that finds its email already taken, are unchanged.
- The `/auth/welcome` route from the first version of this change is removed; it never shipped outside this change.
- No schema change.

Decisions:

- **One form, not a second step.** The signup token is consumed when the account is created, so a second step would need a new way to prove the session. Putting the picture on the same form means the account is created once, with everything in it.
- **Google sign-up shows the picker too.** Tab doesn't store a Google profile picture, so the choice is the generated picture or a preset.

## Non-goals

- Uploading a picture. That control stays planned on `/account`.
- Reading a Google profile picture.
- Changing the picker, the preset set, or who may write a picture after signup.

## Capabilities

### Modified Capabilities

- `authentication`: the username step also chooses a picture; the account is created with it.
- `profile-pictures`: adds the picture choice at signup.

## Impact

- `src/app/auth/signup/page.tsx`, `src/components/auth/sign-up-form.tsx`, `src/lib/auth-actions.ts` (`completeSignUpAction` takes `avatar`), `src/content/en/auth.ts`, `src/content/en/meta.ts`.
- Removed: `src/app/auth/welcome/`, `src/components/auth/sign-up-picture-form.tsx`, `chooseSignUpPictureAction`, `SIGNUP_PICTURE_PATH`.
- `AGENTS.md` route and component notes.
