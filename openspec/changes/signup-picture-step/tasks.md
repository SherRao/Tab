# Tasks

The first version of this change put the picture on its own `/auth/welcome` step. Section 4 moves it onto the signup form, and the earlier sections describe what shipped before that.

## 1. Copy and route (superseded by 4)

- [x] 1.1 Add `auth.signUp.picture` (page heading and body, save, pending, skip, and the picture error) to `src/content/en/auth.ts`, and `meta.signUpPicture` to `src/content/en/meta.ts`. Verify: `pnpm build` passes.
- [x] 1.2 Add `src/app/auth/welcome/page.tsx`, which requires a session and renders the picker with the generated picture preselected. Add `src/components/auth/sign-up-picture-form.tsx` with the primary save button and the secondary skip link. Verify in the running app: the step shows after a new sign-up, and skip goes to the destination.

## 2. Saving (superseded by 4)

- [x] 2.1 In `src/lib/auth-actions.ts`, have `completeSignUpAction` send only a newly created account to `/auth/welcome`, carrying its destination in `next`. Add `chooseSignUpPictureAction`, which writes through `updateProfile` with the session's own name and username.
- [x] 2.2 Update the redirect expectations of the existing signup tests for new accounts (`google-signup.integration.test.ts`, the Google callback route test).

## 3. Docs

- [x] 3.1 Add `/auth/welcome` to the route list in `AGENTS.md`. (Replaced by 4.4.)
- [ ] 3.2 Archive this change after it merges, with `/opsx:archive`, so its deltas sync into `openspec/specs/`.

## 4. One signup page

- [x] 4.1 Put `PicturePicker` on `/auth/signup` (`src/components/auth/sign-up-form.tsx`), with the generated picture as the preview. Pass the generated picture from `src/app/auth/signup/page.tsx`.
- [x] 4.2 In `completeSignUpAction`, read `avatar`, refuse anything but `""` or a preset slug with `error=picture` (token kept), and insert the account with its picture. Redirect straight to the destination.
- [x] 4.3 Remove `/auth/welcome`, `sign-up-picture-form.tsx`, `chooseSignUpPictureAction`, `SIGNUP_PICTURE_PATH`, and the picture-step copy and meta. Update the redirect expectations of the Google signup tests to the destination.
- [x] 4.4 Update `AGENTS.md`. Add unit coverage in `src/lib/__tests__/sign-up-picture.test.ts`.
- [ ] 4.5 Check in the running app: a new sign-up with a preset, one with the generated picture, and one with a preset missing from the set; the Google path.
- [ ] 4.6 Archive this change after it merges (see 3.2).
