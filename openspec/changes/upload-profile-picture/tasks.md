# Tasks

## 1. Image pipeline and picture values

- [x] 1.1 Move `sharp` to `dependencies` and add `@vercel/blob` with pnpm (`package.json`, `pnpm-lock.yaml`). Verify: `pnpm install --frozen-lockfile` passes and no `package-lock.json` exists.
- [x] 1.2 Add `src/lib/avatar-image.ts` (byte and pixel caps, format by content, decode, EXIF rotate, center crop, 256px WebP, hue) with `src/lib/__tests__/avatar-image.test.ts`, building fixtures with `sharp`. Cover: 4,194,304 bytes accepted and one more refused; GIF, SVG, HEIF (an AVIF fixture reports that format), and a renamed file refused; a truncated file refused; an 800×400 image keeps its center; EXIF orientation applied; input with EXIF GPS, XMP, and ICC comes out with none; output is 256×256, single-frame WebP from an animated input; hue for a blue image and null for grey. Verify: `pnpm test avatar-image`.
- [x] 1.3 In `src/lib/avatars.ts`, parse and build `upload:<key>`, add the `upload` source, and read its hue in `avatarHue`; `inColor` leaves it alone. Extend `src/lib/__tests__/avatars.test.ts`: valid keys with and without hue, hue 360, path characters, unknown prefixes, and a guest. Update the column comment in `src/db/schema.ts`. Verify: `pnpm test avatars` passes and `pnpm db:generate` creates no migration.
- [x] 1.4 Render the upload source in `src/components/ui/avatar.tsx` with `next/image` `unoptimized`. Verify: `pnpm build` type-checks.

## 2. Storage and serving

- [x] 2.1 Add `src/lib/avatar-storage.ts` (the only `@vercel/blob` import; `avatarStorageEnabled`, private put, get, best-effort delete that logs without the key) and document `BLOB_READ_WRITE_TOKEN` / `BLOB_STORE_ID` in `.env.example`. Verify: a unit test covers the enabled check for each variable and neither.
- [x] 2.2 Add `src/app/api/avatars/[key]/route.ts` with a test that mocks storage: 200 with `image/webp`, the immutable cache header, and `nosniff`; 404 with `no-store` for a missing blob, a malformed key (storage not called), and unconfigured storage; no blob URL in any header or body. Verify: the test passes. Read the route handler guide in `node_modules/next/dist/docs/` first.

## 3. Writes

- [x] 3.1 Add `uploadAvatar` to `src/lib/account.ts` and `uploadAvatarAction` to `account-actions.ts` (session user only, `toActionResult`), with the four codes in `src/lib/action-errors.ts` and their copy in `src/content/en/account.ts`. Set `serverActions.bodySizeLimit` to `4.5mb` in `next.config.ts` and update its comment. Verify: `pnpm test action-errors` passes.
- [x] 3.2 Make `updateProfile` accept `upload` only when the stored value is an upload, and delete a replaced upload after the update commits; make `deleteAccount` delete the blob from `DELETE … RETURNING` after commit. Verify: task 3.3's tests.
- [x] 3.3 Add `src/lib/__tests__/avatar-upload.integration.test.ts`, storage mocked, assertions scoped to users seeded by this file: upload sets the value; a second upload deletes the first; signed out stores nothing; a rejected file changes nothing; preset and generated delete the upload; `upload` keeps it; `upload` without one is `avatar_invalid`; a taken username keeps it; account deletion deletes it, and a deletion refused for owned tabs doesn't. Verify: `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test`, with the new tests run, not skipped.

## 4. Account page

- [x] 4.1 In `src/components/ui/picture-picker.tsx`, take an optional upload prop: with it, show a file input behind "Upload a picture" (accepting JPEG, PNG, WebP), a pending state, the size check, and errors; offer the current upload as a choice submitting `upload`; follow a changed `initial`. Without it, show no upload control. Verify: `pnpm test` (picker and signup tests) and both pickers by hand.
- [ ] 4.2 Pass the prop from `src/app/(app)/account/page.tsx` through `account/profile-form.tsx` only when `avatarStorageEnabled()`, and drop `avatar` from the form's `key`. Put all new copy in `src/content/en/account.ts`. Verify in the running app with a store token: upload, replace, switch to a preset, keep typed name edits across an upload, a tab shows the picture and its color; without a token there is no control.

## 5. Privacy and docs

- [ ] 5.1 Update `src/content/en/privacy.ts` (what Tab keeps, who can see it, Vercel Blob and the Tab route, how long, what you can do, the date). Verify: `/privacy` covers each point of the privacy-policy delta.
- [ ] 5.2 Update AGENTS.md: the account page no longer lists upload as disabled, the two new lib files and the `@vercel/blob` rule, the `upload:` value, the public `/api/avatars/[key]` route under Access tiers, the delete-on-replace rule, and the variables. Verify: each matches the code.

## 6. Integration checks

- [ ] 6.1 Run `pnpm lint:ox`, `pnpm lint:format`, `pnpm test`, and `pnpm build`. Verify: all four pass.
- [ ] 6.2 Capture before and after screenshots (account picker, upload error, signup picker, `/privacy`) with a synthetic account for the PR, and record the `@vercel/blob` reason in Implementation Notes. Verify: the PR description shows them.

## Workflow follow-up

- A maintainer creates a private Vercel Blob store and connects it to Production (and to any Preview that shares its database), then uploads once there.
- Remove the `planned-setting` label from GitHub issue #201 when the change ships.
- Archive after merge, following `delete-account`: both modify the same `account-settings` requirement.
