# Proposal

## Why

An account can only use a generated picture or a preset. The "Upload a picture" control has been
planned and disabled since the picker shipped (issue #201).

## What Changes

- A signed-in account can upload its own profile picture from the account page's picker. It is
  stored as `users.avatar = "upload:<key>"`, beside `preset:<slug>` and null (generated).
- The server processes every upload: JPEG, PNG, or WebP up to 4 MB, auto-rotated, center-cropped
  square, resized to 256px, re-encoded as WebP with no metadata (no EXIF, no GPS).
- Pictures are kept in Vercel Blob with private access. It is on the same platform as the app, so
  there is one provider and one billing account. Rejected: Cloudflare R2, a second vendor with its
  own S3 credentials.
- Pictures are served by a Tab route with long immutable cache headers, so the storage vendor never
  sees a viewer's IP and the blob URL is never revealed. Rejected: public blob URLs, which would
  tell the vendor who viewed every tab page.
- Replacing or removing an upload, and deleting the account, delete the stored picture.
- The upload control is hidden when storage is not configured, as receipt scanning is. It no
  longer shows as "coming later", including at signup.
- `/privacy` says the picture is kept in Vercel Blob and served by Tab.
- New runtime dependency: `@vercel/blob`. `sharp` moves from `devDependencies` to `dependencies`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `profile-pictures`: adds uploading, processing, serving, and removing an uploaded picture; the
  account page's choices now include the upload.
- `account-settings`: uploading a picture leaves the planned, disabled controls.
- `privacy-policy`: the page covers uploaded pictures.

## Non-goals

- Pictures for tabs or guest participants. Only accounts have uploads.
- Upload at signup.
- HEIC input, a crop interface (center crop only), and animated pictures.
- Email change and data export, which stay disabled.
- Moderation or reporting of uploaded pictures.

## Impact

- Code: `src/lib/avatars.ts`, `account.ts`, `account-actions.ts`, `action-errors.ts`, new
  `avatar-image.ts` and `avatar-storage.ts`, new route `src/app/api/avatars/[key]`,
  `ui/avatar`, `ui/picture-picker`, `account/profile-form`, `next.config.ts` (server action body
  limit), content in `account.ts` and `privacy.ts`, AGENTS.md, `.env.example`.
- Access: one new public read route. One new account write, on the session user's own row only.
- Schema: none. `users.avatar` is already text.
- Operations: a private Vercel Blob store must be created and connected to the Production project.
