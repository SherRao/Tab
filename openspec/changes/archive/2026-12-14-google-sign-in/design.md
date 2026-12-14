# Design

## Context

Auth is hand-rolled and small (`src/lib/auth.ts`, about 260 lines):

- `auth_tokens` holds hashed, single-use, 15-minute tokens with purpose
  `signin` or `invite`. `peekLoginToken` / `consumeLoginToken` read them, for
  any purpose.
- `/auth/verify` (route handler) peeks the token. If an account exists, it
  consumes the token and calls `createSession`. Otherwise it puts the token in
  the `tab_signup` cookie (httpOnly, path `/auth/signup`) and redirects to
  `/auth/signup`. That page peeks the cookie's token to show the email, and
  `completeSignUpAction` consumes it, inserts the user, and creates the session.
- Both then call `claimInvite` (`src/lib/invite-claim.ts`) when the token
  carries a participant. A conflict never blocks sign-in; it is logged and shown
  on the invited event's page. Google tokens never carry a participant, so this
  path doesn't change.
- `/signin` sends a signed-in visitor on to `next` unless the URL has an
  `error`, so a `google_*` error still renders for them.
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

### 1. `openid-client` for the protocol, our code for everything else

`openid-client` v6 (OpenID-certified, maintained, runs on Node 20 and later)
builds the authorization URL, makes the state and PKCE values, exchanges the
code, and validates the ID token. It stores nothing. We keep state and the
verifier in our own cookie and decide linking ourselves. Only
`src/lib/google-oauth.ts` imports it.

**It replaced `arctic`**, the first choice, before this change shipped.
`arctic` was deprecated in July 2026 with no maintenance promised (npm marks
every version, and its `@oslojs/crypto` and `@oslojs/jwt` dependencies, as no
longer supported; https://pilcrowonpaper.com/blog/18). Sign-in code shouldn't
depend on a package nobody will fix. `arctic` also only decoded the ID token,
so every claim check was ours.

What each side checks, read from the installed 6.9.1 source:

| Check | Who |
| --- | --- |
| State matches | Our callback, before anything else; the library again at the exchange |
| Callback's `iss`, if sent, is Google; `state` and `code` appear once | Library |
| ID token present, `alg` is RS256, `iat` present, no unexpected `nonce` | Library |
| `iss` is exactly `https://accounts.google.com` | Library |
| `exp` is in the future | Library, with its 30-second default tolerance set to 0 |
| `aud` is our client id | Library, plus ours: it accepts several audiences when `azp` is us, and we don't |
| `sub` and `email` not empty, `email_verified === true` | Ours |

Google's docs allow `iss` without `https://` too, and the `arctic` version
accepted both. The library accepts only the issuer Google publishes in its
discovery document.

**Google's endpoints are fixed in the code, not discovered.** Discovery would
add a request to Google to the first sign-in on every cold serverless instance,
and the button would fail or hang whenever that request did. Starting a sign-in
makes no request today and should stay that way. The three values have to match
Google's discovery document; `arctic` hardcoded the endpoints as well. The cost
is that a moved endpoint needs a code change. The metadata leaves out Google's
`authorization_response_iss_parameter_supported`, so a callback without `iss`
still works. Requiring it defends against mixing up several providers, and we
have one.

**The redirect URI is always `appBaseUrl()` plus the callback path.** The
library derives the exchange's `redirect_uri` from the callback URL it is given,
minus the query. Behind Vercel's proxy or the preview alias, the incoming
request's host can differ from the one Google was sent, so we build that URL
ourselves and copy in only the query.

**Errors** carry Google's response, the callback's parameters, or the claims in
`cause`, so we log only the message (fixed text in the library) and an error
code, through `describeGoogleError`.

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
  purpose enum gains 'google_signup'   (TypeScript only; the column is text)
```

`users.email` stays the account's key and its email-link address. The
identity's `email` is only shown on the account page and is refreshed on each
Google sign-in.

**Pending signup reuses `auth_tokens`.** I said in exploration that I leaned
towards a new table. Reusing the existing one is smaller. A `google_signup`
token is just another pending credential that resolves to an email. It plugs
into the same `tab_signup` cookie, the same `peekLoginToken` on the signup
page, the same atomic `consumeLoginToken` in `completeSignUpAction`, and the
same `purgeStaleAuthTokens`. On consume, if the token has a Google subject,
`completeSignUpAction` inserts the `user_identities` row in the same flow. Two
guards keep the purposes apart:

- `peekLoginToken` / `consumeLoginToken` take the allowed purposes and default
  to `signin` and `invite`, so `/auth/verify` refuses a `google_signup` token.
  Only the signup page and `completeSignUpAction` opt in to it. Such a token is
  never emailed or put in a URL, but it must not work as a magic link either.
- `loginTokenRateOk` counts only `signin` and `invite` rows, so Google
  sign-ins don't use up someone's email-link quota.

Alternative: a separate `pending_identities` table. It's cleaner in the
abstract, but it would mean a second lookup path in the signup page and the
signup action.

### 3. Trust the ID token from the token endpoint without JWKS

The ID token comes back directly from Google's token endpoint over TLS, in
exchange for our client secret and PKCE verifier. OIDC Core 3.1.3.7 allows
using TLS server validation instead of the signature check in this flow, and
`openid-client` does the same unless told otherwise. Decision 1 lists the claim
checks. `email_verified` counts only when it is the boolean `true`.

Scopes are `openid email`. The request also sends `prompt=select_account`:
without it, Google silently reuses a browser's only Google session, so someone
refused with one account could never pick another.

### 4. Routes and the OAuth cookie

```
POST  startGoogleSignInAction(next)        (src/lib/auth-actions.ts)
POST  connectGoogleAction()                (src/lib/account-actions.ts, requireSession)
        |  state, verifier = random; PKCE S256
        |  cookie tab_oauth = {state, verifier, intent, next | userId}
        |     httpOnly, sameSite=lax, path=/auth/oauth, maxAge 10 min
        v
     redirect -> accounts.google.com
        v
GET   /auth/oauth/google/callback          (route handler)
        |  read + clear tab_oauth; compare state, then handle ?error=
        |  connect: the session user must be the cookie's userId
        |  exchange the code and check the claims (Decision 1)
        v
     resolveGoogleSignIn(claims, intent)                 (src/lib/oauth.ts)
        v
     redirect per outcome
```

Both entry points are POST server actions, not GET links. A third-party page
can't start a connect flow for a signed-in user. `sameSite=lax` still sends
`tab_oauth` on Google's top-level redirect back. The redirect URI is
`${appBaseUrl()}/auth/oauth/google/callback`.

A connect is bound to the user who started it: their id is in the cookie, and a
callback that finds a different session user, or none, changes nothing. State is
compared before `?error=` is read, so a forged callback can't pose as a cancel.
`next` goes through `safeNextPath` both when it is stored and when it is used.
A failed exchange logs the error's message and code only, never the
authorization code, verifier, or tokens.

If the request can't be built, which happens when `NEXT_APP_URL` is missing in
production, `startGoogleRequest` logs the cause and returns null, and both
actions redirect to `google_failed`. They redirect outside the `try`, because
Next's `redirect` works by throwing.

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
  user with normalized email exists     -> insert identity unless the user already has
                                           one; { kind: "signIn", userId }
  else                                  -> create google_signup token; { kind: "signUp", token }

intent = connect   (carries the session user's id)
  identity exists for sessionUserId     -> { kind: "connected" }          (no-op)
  identity exists for another user      -> { kind: "error", code: "google_in_use" }
  sessionUserId already has a google    -> { kind: "error", code: "google_already_connected" }
  else                                  -> insert identity; { kind: "connected" }
```

Two Google accounts can meet one Tab account. If the account already has Google
account B connected and its owner continues with Google account A, whose verified
email is the Tab account's email, they are signed in and B stays connected: A
proves the same thing a magic link does, and one account holds one Google
identity. Connecting a second one from the account page is refused with its own
code, because "used by another account" would be untrue there.

Route outcomes:

- `signIn`: `createSession(userId)`, then redirect to `next` or `/tabs`.
- `signUp`: `setSignupToken(token)`, then redirect to `/auth/signup?next=…`.
- `connected`: redirect to `/account?saved=google_connected`.
- `error`: redirect to `/signin?error=…` for signin, or `/account?error=…`
  for connect (`/signin?error=google_failed&next=/account` if the session
  ended meanwhile, since `/account` would drop the error).
- Cancel (`?error=access_denied`): `/signin` or `/account` with no error.
- A bad or missing state, a failed exchange, or a disabled provider:
  `google_failed`.

Inserts use `on conflict do nothing` and then read the row that won, so two
tabs racing resolve as "identity exists".

Disconnect is `disconnectGoogleAction`: `requireSession`, then delete the
`user_identities` row where `user_id = session user` and
`provider = 'google'`, then redirect to `/account?saved=google_disconnected`.
It never takes an id from the form, and it never touches sessions.

### 6. UI

- `sign-in-form.tsx`: a "Continue with Google" form button (`btn-ghost`)
  with a hidden `next`, above the email form with an "or" divider. It renders
  only when `googleEnabled`. The page body mentions Google only then too.
- `/auth/signup` asks `peekLoginToken` to accept `google_signup` too, and wraps
  a long email. It already shows "Signing up as {email}".
- `sign-in-card.tsx`: a new "Google" `SettingRow` showing the connected Google
  email and a Disconnect button, or a Connect button. The existing email
  row's hint says a link sent there always works.
- Copy goes in `content/en/auth.ts` (button, `google_unverified`,
  `google_failed`) and `content/en/account.ts` (row label, hints, buttons,
  `saved.google_connected`, `saved.google_disconnected`,
  `errors.google_in_use`, `errors.google_already_connected`,
  `errors.google_failed`).

### 7. Previews: a stable alias

Google only accepts exact redirect URIs. After a deployment is READY,
`preview.yml` calls `POST /v2/deployments/{id}/aliases` with a fixed
hostname from a repo variable (`PREVIEW_ALIAS`, e.g. `tab-preview.vercel.app`)
and posts that hostname in its comment as well as the unique URL. Vercel's
current docs confirm the endpoint: the body is `{"alias": "<hostname>"}`, and an
alias held by another deployment moves to the new one. If the alias call fails,
the job warns and still posts the unique URL, since the preview itself works. The Preview
environment sets `NEXT_APP_URL=https://<alias>`, so `appBaseUrl()` builds the
registered redirect URI, and emailed links point there too.

Google sign-in has to start on the alias. The `tab_oauth` cookie belongs to the
host that set it, so starting on a deployment's unique URL returns to the alias
without it and ends in `google_failed`. The comment says which URL to use.

There are two Google OAuth clients. **Production** lists
`https://<prod>/auth/oauth/google/callback`. **Dev** lists
the alias and `http://localhost:3000/auth/oauth/google/callback`. Both are in one
Google Cloud project, so they share its publishing status.

## Risks / Trade-offs

- [Only the most recent preview, opened at the alias, can finish Google
  sign-in] → previews are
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
- [Google moves an endpoint, see Decision 1] → sign-in with Google fails with
  `google_failed` until the constant is updated; the email link still works.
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
