# Tasks

## 1. Keep input on a rejected signup

- [x] 1.1 Run `pnpm install --frozen-lockfile`, and read the forms / Server Actions guide under `node_modules/next/dist/docs/`. In `src/lib/auth-actions.ts`, `src/components/auth/sign-up-form.tsx`, and `src/app/auth/signup/page.tsx`, move `completeSignUpAction` to `useActionState`, returning `{ error, values }` for rejections. Update the tests that call it: `sign-up-picture.test.ts`, `sign-up-errors.test.ts`, `claim-conflict-log.test.ts`, and `google-signup.integration.test.ts` in `src/lib/__tests__/`, and `src/app/auth/oauth/google/callback/__tests__/route.integration.test.ts`. Verify: those tests pass with a database, and in the running app a taken username keeps the username, name, and picture.

## 2. Handle at signup

- [x] 2.1 Add `src/components/ui/payment-handle-fields.tsx` and use it in `src/components/account/payment-handles-form.tsx`. Verify: saving, replacing, and an "Other" handle work on `/account` as before.
- [x] 2.2 Add the optional fields to `src/components/auth/sign-up-form.tsx`, with their heading and visibility hint in `src/content/en/auth.ts` and the handle error messages taken from `account.errors`. In `completeSignUpAction` (`src/lib/auth-actions.ts`), validate before consuming the token and insert user and handle in one transaction; give the mocked `db` in `sign-up-picture.test.ts` and `sign-up-errors.test.ts` a `transaction`. Verify: new tests in `src/lib/__tests__/sign-up-payment-handle.test.ts` cover saved, blank, invalid, card number (under "Other"), name without handle, and existing account; `sign-up-payment-handle.integration.test.ts` beside it shows both rows saved, and no user row when the handle insert fails.
- [ ] 2.3 Check in the running app: signup with a handle, without one, with a bad one, and the Google path. Verify: results match `specs/authentication/spec.md`.

## 3. Prompt on the tab

- [x] 3.1 Add the helper to `src/lib/viewer-transfers.ts`. Verify: `src/lib/__tests__/viewer-transfers.test.ts` covers paid, paying only, both ways, draft, and off the tab.
- [x] 3.2 In `src/app/(app)/e/[token]/page.tsx`, `src/components/event/your-move.tsx`, and `src/content/en/event.ts`, show the prompt, and add the `payment-handles` anchor in `src/components/account/payment-handles-form.tsx`. Verify: `src/components/event/__tests__/event-markup.test.ts` covers shown and hidden, and in the running app the link lands on the handles and the line disappears after saving one.

## 4. Finish

- [x] 4.1 Update `AGENTS.md` (signup form now a client component, `ui/payment-handle-fields`, the summary's prompt). Verify: the notes match the code.
- [x] 4.2 Run `pnpm lint:ox`, `pnpm lint:format`, `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test` (with a database, so integration tests don't skip), and `pnpm build`. Verify: all pass.
