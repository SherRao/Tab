# Proposal

## Why

The only way into Tab is an emailed magic link. That's an extra step on every
sign-in, the email can land in spam, and when delivery fails there is no other
way in. Most people already have a Google account and expect "Continue with
Google" (issue #237).

## What Changes

- `/signin` gets a **Continue with Google** button next to the magic-link
  form. It appears only when Google sign-in is configured.
- A first Google sign-in with a verified email that has no account goes to
  `/auth/signup` to choose a username and display name, like a first magic
  link does. A returning Google user signs straight in.
- A Google sign-in whose verified email matches an existing account is
  **connected to that account**, not turned into a second one. A Google
  identity is remembered by Google's account id, so a later change of the
  Google email still reaches the same Tab account.
- A Google sign-in whose email Google has **not verified** is refused, and
  the person is pointed to the email link.
- The **magic link stays permanently**. Every account can always sign in
  through its email, so Google is optional and can be disconnected at any time.
- The account page's **Sign-in** card shows whether Google is connected and
  lets the person connect or disconnect it.
- Google sign-in produces the same session as the magic link. Sign-out,
  "sign out other sessions", and every access rule stay as they are.
- Previews: the `/preview` workflow also points a fixed preview hostname at
  the new deployment, so a single registered Google redirect URI works for
  the latest preview.
- The current sign-in behavior (magic link, signup step, sessions) gets a spec
  for the first time, so the Google rules have something to sit beside.

## Capabilities

### New Capabilities

- `authentication`: how people sign in and stay signed in: the magic link,
  the first-sign-in signup step, sessions, and Google sign-in with its
  account-linking and verified-email rules.

### Modified Capabilities

- `account-settings`: the Sign-in card gains connecting and disconnecting
  Google.

## Non-goals

- Providers other than Google (Apple, GitHub, generic OIDC). The design keeps
  room for them; each is its own change.
- Verifying an unverified Google email by sending a link to it. Refusing is
  the rule for now. This can follow without redoing anything.
- Merging two existing Tab accounts, or connecting Google to an account whose
  email differs from the Google email at sign-in time. (Connecting from the
  account page while signed in is allowed for any Google account.)
- Linking invites by Google email. Invites stay magic links to the invited
  address. A person invited at one address who signs in with Google at another
  gets a separate account, as with two email addresses today.
- Turning off email sign-in for an account, or Google-only accounts.
- Adopting an auth framework (Better Auth, Auth.js). Sessions and the users
  table stay ours.
- Changing email, which stays a planned, disabled control.

## Impact

- **Code:** `src/lib/auth.ts` (signup token learns about Google), new
  `src/lib/google-oauth.ts` (the protocol) and `src/lib/oauth.ts` (linking
  rules), `src/lib/auth-actions.ts`, `src/lib/account-actions.ts`,
  new routes under `src/app/auth/oauth/google/`, `src/app/auth/signup/page.tsx`,
  `src/app/signin/page.tsx`, `src/app/(app)/account/page.tsx`,
  `src/components/auth/sign-in-form.tsx`,
  `src/components/account/sign-in-card.tsx`, `src/content/en/auth.ts`,
  `src/content/en/account.ts`.
- **Schema:** new `user_identities` table; `auth_tokens` gains nullable
  `provider` and `subject` columns and a `google_signup` purpose. One
  generated migration.
- **Dependency:** `openid-client` (certified OAuth 2.0 / OIDC client; handles
  PKCE, the code exchange, and ID token checks, and stores nothing). It
  replaced `arctic`, which its author deprecated in July 2026; see design.md,
  Decision 1.
- **Config:** `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` for Production
  (one Google client) and Preview / local dev (a second client).
  `NEXT_APP_URL` set to the fixed preview hostname in the Preview environment.
- **CI:** `.github/workflows/preview.yml` adds an alias step. It only takes
  effect once merged to `main`.
- **Access rules:** unchanged. No new write path touches events, expenses, or
  payments. The new account actions act only on the session's own user.
