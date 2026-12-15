# Tasks

## 1. Copy and route

- [x] 1.1 Add `auth.signUp.picture` (page heading and body, save, pending, skip, and the picture error) to `src/content/en/auth.ts`, and `meta.signUpPicture` to `src/content/en/meta.ts`. Verify: `pnpm build` passes.
- [x] 1.2 Add `src/app/auth/welcome/page.tsx`, which requires a session and renders the picker with the generated picture preselected. Add `src/components/auth/sign-up-picture-form.tsx` with the primary save button and the secondary skip link. Verify in the running app: the step shows after a new sign-up, and skip goes to the destination.

## 2. Saving

- [x] 2.1 In `src/lib/auth-actions.ts`, have `completeSignUpAction` send only a newly created account to `/auth/welcome`, carrying its destination in `next`. Add `chooseSignUpPictureAction`, which writes through `updateProfile` with the session's own name and username. Verify: `src/lib/__tests__/signup-picture.integration.test.ts` passes with `POSTGRES_URL` set.
- [x] 2.2 Update the redirect expectations of the existing signup tests for new accounts (`google-signup.integration.test.ts`, the Google callback route test). Verify: the affected files pass with `POSTGRES_URL` set.

## 3. Docs

- [x] 3.1 Add `/auth/welcome` to the route list in `AGENTS.md`.
- [ ] 3.2 Archive this change after it merges, with `/opsx:archive`, so its deltas sync into `openspec/specs/`.
