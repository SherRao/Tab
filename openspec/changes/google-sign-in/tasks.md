# Tasks

## 1. Schema and dependency

- [x] 1.1 In `src/db/schema.ts`, add the `user_identities` table (`user_id` → `users.id` on delete cascade, `provider`, `subject`, `email`, `created_at`, unique `(provider, subject)` and `(user_id, provider)`) with relations. Add nullable `provider` / `subject` to `auth_tokens` and `google_signup` to `AUTH_TOKEN_PURPOSES`. Run `pnpm db:generate` and commit the SQL in `drizzle/` in the same commit. Verify: the generated migration only adds things, and `pnpm db:migrate` applies cleanly to the dev database.
- [x] 1.2 Add `openid-client` to `package.json` with `pnpm add openid-client` (it replaced `arctic`, deprecated in July 2026; design.md, Decision 1), and note the reason for the dependency in the PR's Implementation Notes. Verify: `pnpm install --frozen-lockfile` succeeds and `pnpm build` passes.

## 2. Token plumbing for Google signups

- [x] 2.1 In `src/lib/auth.ts`, add `createGoogleSignupToken(email, subject)`. Have `peekLoginToken` / `consumeLoginToken` accept an allowed-purposes argument (default `signin` and `invite`), and have the consumed token return its Google subject. Make `loginTokenRateOk` count only `signin` and `invite`. Verify: unit and integration tests show a `google_signup` token is not counted by the rate limit and is returned with its subject.
- [x] 2.2 `src/app/auth/verify/route.ts` accepts only `signin` and `invite` tokens, through the default. In `src/app/auth/signup/page.tsx`, accept `google_signup` too. Verify: an integration test shows a `google_signup` token sent to `/auth/verify` redirects to `/signin?error=expired`.
- [x] 2.3 In `src/lib/auth-actions.ts` `completeSignUpAction`, when the consumed token has a Google subject, insert the `user_identities` row for the new (or race-found existing) user, and ignore a unique violation. Verify: an integration test completes signup from a `google_signup` token and asserts one user plus one identity with that subject.

## 3. Google provider and linking rules

- [x] 3.1 Create `src/lib/google-oauth.ts`, the only importer of `openid-client`, with `googleEnabled()`, the Google client (redirect URI from `appBaseUrl()`), a reader/writer for the `tab_oauth` cookie (state, verifier, intent, and next or the connecting user's id; httpOnly, `sameSite=lax`, path `/auth/oauth`, 10 minutes), and the claim checks in design.md, Decision 1. Create `src/lib/oauth.ts` with `resolveGoogleSignIn(claims, intent)` returning the outcomes in design.md §5. Verify: `src/lib/__tests__/oauth.integration.test.ts` covers returning user by subject, changed Google email, verified email linking to an existing account (case-insensitive), unverified email refused for both a matching account and no account, new user → `signUp` token, connect success, connect to a subject owned by another user → `google_in_use`, a second different Google on the same user → `google_already_connected`, signing in with a second Google whose email matches keeps the first connected, and an idempotent re-connect. Seed users with emails and usernames unique to the file.
- [x] 3.2 Add `startGoogleSignInAction` to `src/lib/auth-actions.ts`, and `connectGoogleAction` / `disconnectGoogleAction` (both `requireSession`, never taking a user id from the form) to `src/lib/account-actions.ts`. Verify: an integration test shows `disconnectGoogleAction` deletes only the session user's Google identity and leaves their sessions in place.
- [x] 3.3 Create `src/app/auth/oauth/google/callback/route.ts`: read and clear the cookie, check state, handle `?error=access_denied` as a cancel, require the session user who started a connect, exchange the code, call `resolveGoogleSignIn`, and map each outcome to `createSession` / `setSignupToken` / a redirect as in design.md §5. Verify: integration tests of the route with Google's token endpoint stubbed (sign-in, signup, link, a mismatched or missing state → `google_failed`; a cancel → `/signin` or `/account` with no error; a connect finished by another user or signed out → nothing connected; wrong `aud` / `iss` / `exp` refused; nothing secret logged), plus the manual check in 5.2.

- [x] 3.4 When the Google request can't be built (`NEXT_APP_URL` missing in production), have `startGoogleRequest` log the cause and return null, and have `startGoogleSignInAction` and `connectGoogleAction` redirect to `google_failed`. Verify: a unit test and an integration test of both actions with `NODE_ENV=production` and no `NEXT_APP_URL`.

## 4. UI and copy

- [x] 4.1 Add Google copy to `src/content/en/auth.ts` (button, "or" divider, `google_unverified`, `google_failed`, updated page body), and add a Continue with Google form button to `src/components/auth/sign-in-form.tsx`, rendered only when `src/app/signin/page.tsx` passes `googleEnabled`. Verify: `/signin` shows the button with credentials set and hides it without them. Error codes render their messages.
- [x] 4.2 Add a Google row to `src/components/account/sign-in-card.tsx` (connected email with Disconnect, or Connect), fed by a read query in `src/lib/queries.ts` for the user's Google identity. Add copy to `src/content/en/account.ts` (`saved.google_connected`, `saved.google_disconnected`, `errors.google_in_use`, `errors.google_already_connected`, `errors.google_failed`). Verify: the account page shows each state and its notices. `src/content/__tests__/client-imports.test.ts` still passes.
- [x] 4.3 Update `AGENTS.md` (the auth routes under `/auth/oauth/google`, `src/lib/google-oauth.ts`, `src/lib/oauth.ts`, the `user_identities` table, the Google account actions in Account writes) and `.env.example` (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, preview `NEXT_APP_URL`), plus the README's environment table. Verify: the files mention each item and `pnpm lint:format` passes.

## 5. Previews and end-to-end checks

- [x] 5.1 In `.github/workflows/preview.yml`, after the deployment is READY, alias it to `vars.PREVIEW_ALIAS` through `POST /v2/deployments/{id}/aliases` (skip if the variable is unset; warn and carry on if the call fails) and include the alias in the PR comment. Verify: `actionlint` (or a careful read) passes. It takes effect only after merge to `main`, which the PR notes.
- [ ] 5.2 Manual QA with a dev Google client on `localhost:3000`: new Google user → `/auth/signup` → `/tabs`; sign out and back in → same account; an existing magic-link account with the same email gets connected, not duplicated; connect and disconnect on `/account`; the magic link still works for a Google-created account; "sign out other sessions" ends a Google session. Verify: the steps are listed in the PR's Testing Notes. Preview QA needs a human with Vercel and Google console access, so leave it unchecked and flag it in the PR if not done.
- [x] 5.3 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`, and run integration tests with `POSTGRES_URL` set, `pnpm test`. Verify: all pass, and the integration run is noted in Testing Notes.

## Workflow follow-up

- Create both Google OAuth clients, set the Vercel env vars per environment, set the `PREVIEW_ALIAS` repo variable (human).
- Archive the change with `/opsx:archive` after the implementation PR merges.
