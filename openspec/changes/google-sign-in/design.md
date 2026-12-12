# Design

## Context

Auth is hand-rolled and small (`src/lib/auth.ts`, about 260 lines):

- `auth_tokens` holds hashed, single-use, 15-minute tokens with purpose
  `signin` or `invite`. `peekLoginToken` / `consumeLoginToken` read them.
- `/auth/verify` (route handler) peeks the token. If an account exists, it
  consumes the token and calls `createSession`. Otherwise it puts the token in
  the `tab_signup` cookie (httpOnly, path `/auth/signup`) and redirects to
  `/auth/signup`. That page peeks the cookie's token to show the email, and
  `completeSignUpAction` consumes it, inserts the user, and creates the session.
- `createSession` / `getSessionUser` / `requireSession` / `destroySession` key
  everything off the `tab_session` cookie and the `sessions` table. Nothing
  downstream knows how a session started.
- `appBaseUrl()` prefers `NEXT_APP_URL`, then `VERCEL_URL` on previews.

See proposal.md for why. The behavior is in `specs/authentication` and
`specs/account-settings`.

## Goals / Non-Goals

**Goals:**

- Google reaches the existing `createSession` and the existing signup page.
  No second session or user model.
- Linking rules live in one pure-ish function that integration tests can
  call directly, without mocking Google.
- Adding another provider later means a provider config and a route pair, not
  a new design.

**Non-Goals:**

- Verifying ID token signatures against Google's JWKS (see Decision 3).
- Prefilling the signup display name from Google's profile. It's easy later,
  but it would need another column on the pending token.

## Decisions

### 1. `arctic` for the protocol, our code for everything else

`arctic` (v3) builds the authorization URL with PKCE, validates nothing
on its own, stores nothing, and exchanges the code. We keep state and the
verifier in our own cookie and decide linking ourselves.

Alternatives considered: Better Auth (its own users, sessions, accounts, and
verification tables, and its own cookie. It would mean either two auth systems
or migrating everything and signing everyone out), Auth.js v5 (still beta,
same table-ownership issue), and no library at all (we'd hand-write PKCE and
the token exchange, which is exactly the error-prone part).

### 2. Schema

```
user_identities
  id          serial pk
  user_id     int  -> users.id  on delete cascade
  provider    text  ('google')
  subject     text  (Google `sub`)
  email       text  (Google email when last seen; display only)
  created_at  timestamp
  unique (provider, subject)
  unique (user_id, provider)      -- one Google account per Tab account

auth_tokens  (existing)
  + provider  text null
  + subject   text null
  purpose enum gains 'google_signup'
```

`users.email` stays the account's key and its email-link address. The
identity's `email` is only shown on the account page and is refreshed on each
Google sign-in.

**Pending signup reuses `auth_tokens`.** I said in exploration that I leaned
towards a new table. Reusing the existing one is smaller. A `google_signup`
token is just another pending credential that resolves to an email. It plugs
into the same `tab_signup` cookie, the same `peekLoginToken` on the signup
page, the same atomic `consumeLoginToken` in `completeSignUpAction`, and the
same `purgeStaleAuthTokens`. On consume, if `provider`/`subject` are set,
`completeSignUpAction` inserts the `user_identities` row in the same flow. Two
guards keep the purposes apart:

- `/auth/verify` accepts only `signin` and `invite` tokens. A
  `google_signup` token is never emailed, but it must not work as a magic link
  either.
- `loginTokenRateOk` counts only `signin` and `invite` rows, so Google
  sign-ins don't use up someone's email-link quota.

Alternative: a separate `pending_identities` table. It's cleaner in the
abstract, but it would mean a second lookup path in the signup page and the
signup action.

### 3. Trust the ID token from the token endpoint without JWKS

The ID token comes back directly from Google's token endpoint over TLS, in
exchange for our client secret and PKCE verifier. OIDC Core 3.1.3.7 allows
using TLS server validation instead of the signature check in this flow. We
read `sub`, `email`, `email_verified` with `arctic`'s `decodeIdToken` and
check `aud` equals our client id and `iss` is Google. Scopes are
`openid email`.

### 4. Routes and the OAuth cookie

```
POST  startGoogleSignInAction(next)        (src/lib/auth-actions.ts)
POST  connectGoogleAction()                (src/lib/account-actions.ts, requireSession)
        |  state, codeVerifier = arctic.generate*()
        |  cookie tab_oauth = {state, verifier, intent, next}
        |     httpOnly, sameSite=lax, path=/auth/oauth, maxAge 10 min
        v
     redirect -> accounts.google.com
        v
GET   /auth/oauth/google/callback          (route handler)
        |  read + clear tab_oauth; compare state; handle ?error=
        |  arctic.validateAuthorizationCode(code, verifier)
        |  claims = decodeIdToken(...)
        v
     resolveGoogleSignIn(claims, intent, sessionUserId)  (src/lib/oauth.ts)
        v
     redirect per outcome
```

Both entry points are POST server actions, not GET links. A third-party page
can't start a connect flow for a signed-in user. `sameSite=lax` still sends
`tab_oauth` on Google's top-level redirect back. The redirect URI is
`${appBaseUrl()}/auth/oauth/google/callback`.

`googleEnabled()` is true when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`
are both set. Pages pass it down to decide whether to render Google controls,
and the actions and callback refuse when it's false.

### 5. The linking function

`resolveGoogleSignIn` returns a discriminated union. The route turns it into
cookies and redirects. It is the one place the rules live:

```
intent = signin
  identity(google, sub) exists          -> { kind: "signIn", userId }   (refresh identity.email)
  !email_verified                       -> { kind: "error", code: "google_unverified" }
  user with normalized email exists     -> insert identity; { kind: "signIn", userId }
  else                                  -> create google_signup token; { kind: "signUp", token }

intent = connect   (sessionUserId required)
  identity exists for sessionUserId     -> { kind: "connected" }          (no-op)
  identity exists for another user      -> { kind: "error", code: "google_in_use" }
  sessionUserId already has a google    -> { kind: "error", code: "google_in_use" }  (different sub)
  else                                  -> insert identity; { kind: "connected" }
```

Route outcomes:

- `signIn`: `createSession(userId)`, then redirect to `next` or `/tabs`.
- `signUp`: `setSignupToken(token)`, then redirect to `/auth/signup?next=…`.
- `connected`: redirect to `/account?saved=google_connected`.
- `error`: redirect to `/signin?error=…` for signin, or `/account?error=…`
  for connect.
- Cancel (`?error=access_denied`): `/signin` or `/account` with no error.
- A bad or missing state, a failed exchange, or a disabled provider:
  `google_failed`.

A unique-index violation on insert, from two tabs racing, is caught and
re-resolved as "identity exists".

Disconnect is `disconnectGoogleAction`: `requireSession`, then delete the
`user_identities` row where `user_id = session user` and
`provider = 'google'`, then redirect to `/account?saved=google_disconnected`.
It never takes an id from the form, and it never touches sessions.

### 6. UI

- `sign-in-form.tsx`: a "Continue with Google" form button (`btn-ghost`)
  with a hidden `next`, above the email form with an "or" divider. It renders
  only when `googleEnabled`. The page body copy stops saying the magic link is
  the only way in.
- `/auth/signup` needs no changes beyond `peekLoginToken` accepting
  `google_signup`. It already shows "Signing up as {email}".
- `sign-in-card.tsx`: a new "Google" `SettingRow` showing the connected Google
  email and a Disconnect button, or a Connect button. The existing email
  row's hint keeps saying sign-in links go there.
- Copy goes in `content/en/auth.ts` (button, `google_unverified`,
  `google_failed`) and `content/en/account.ts` (row label, hints, buttons,
  `saved.google_connected`, `saved.google_disconnected`,
  `errors.google_in_use`, `errors.google_failed`).

### 7. Previews: a stable alias

Google only accepts exact redirect URIs. After a deployment is READY,
`preview.yml` calls `POST /v2/deployments/{id}/aliases` with a fixed
hostname from a repo variable (`PREVIEW_ALIAS`, e.g. `tab-preview.vercel.app`)
and posts that hostname in its comment as well as the unique URL. The Preview
environment sets `NEXT_APP_URL=https://<alias>`, so `appBaseUrl()` builds the
registered redirect URI, and emailed links point there too.

There are two Google OAuth clients. **Production** lists
`https://<prod>/auth/oauth/google/callback`. **Dev** is in Testing mode and
lists the alias and `http://localhost:3000/auth/oauth/google/callback`.

## Risks / Trade-offs

- [Only the most recent preview can finish Google sign-in] → previews are
  owner-triggered, one at a time in practice. Older previews still work with
  the email link.
- [Preview env `NEXT_APP_URL` makes emailed links on an older preview point at
  the alias, which now serves a newer deploy] → acceptable for previews, and
  noted in the PR.
- [Auto-linking by verified email trusts Google's `email_verified`] → this is
  the standard rule (Auth.js, Better Auth, and Clerk all require it). Google
  sets it only for addresses it has verified, and `@gmail.com` is always
  verified.
- [Someone connects a Google account from the account page whose email belongs
  to a different Tab account] → the identity is keyed by `sub`, so it only
  ever signs in to the account that connected it. The other account keeps its
  email link.
- [`arctic` stops being maintained] → it's a thin wrapper over a stable spec.
  Replacing it touches only `src/lib/oauth.ts`.
- [A Google outage or misconfiguration] → the email link is unaffected, and an
  unset client id hides the button.

## Migration Plan

1. Merge the schema change and its generated migration. It only adds things
   (a new table and nullable columns), so no backfill is needed and existing
   sessions are untouched.
2. Create both Google OAuth clients. Set `GOOGLE_CLIENT_ID` /
   `GOOGLE_CLIENT_SECRET` per Vercel environment, set the Preview
   `NEXT_APP_URL` to the alias, and set the `PREVIEW_ALIAS` repo variable.
3. Until the env vars are set, the Google button stays hidden, so the code can
   ship first.

**Rollback:** unset `GOOGLE_CLIENT_ID` to hide Google. Connected identities
stay in place and do nothing. Every account still signs in by email link.

## Open Questions

- The exact production hostname for the Google client. That's a config value
  and doesn't affect the code.
