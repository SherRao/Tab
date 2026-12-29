# Design

## Context

`users.avatar` holds null or `preset:<slug>`, parsed in `src/lib/avatars.ts`; `resolveAvatar` and
`ui/avatar` draw it everywhere. `ui/picture-picker` (account page and signup) renders a disabled
upload button. `updateProfile` in `src/lib/account.ts` saves the picture with the name and
username. Receipt scanning is the pattern for an optional outside service: one file calls it, and
an env check hides it. Vercel Functions accept request bodies up to 4.5 MB, and
`next.config.ts` limits server actions to 2 MB.

## Goals / Non-Goals

**Goals:** nothing the browser sends is stored as sent; no schema change; the storage vendor is
reachable only through Tab's server.

**Non-Goals:** see proposal.md. No upload rate limit and no sweep for orphaned blobs.

## Decisions

**Two new files.** `src/lib/avatar-image.ts` is the pure pipeline (bytes in, `{ webp, hue }` or an
error code out). `src/lib/avatar-storage.ts` is the only file that imports `@vercel/blob`
(`avatarStorageEnabled`, `putAvatar`, `getAvatar`, `deleteAvatar`), so tests mock one module and
the vendor can be replaced.

**Enabled check.** `BLOB_READ_WRITE_TOKEN` or `BLOB_STORE_ID` is set. Vercel adds `BLOB_STORE_ID`
when a store is connected and the SDK authenticates with the deployment's OIDC token, which is not
reliably an env variable at runtime, so it is not part of the check. Elsewhere, set the token.

**Cap: 4 MB (4,194,304 bytes).** It leaves room for multipart overhead under Vercel's 4.5 MB.
`serverActions.bodySizeLimit` goes to `4.5mb`; it applies to every action, but the platform
already stops larger bodies. The browser checks the size before sending, only so the person gets
the message instead of a failed request; the server check decides. Rejected: a 5 MB cap (the
platform refuses it); Blob client uploads (the unprocessed photo, with its GPS, would be stored);
a route handler (it would lose the server action's origin check).

**Pipeline.** With `sharp`: read metadata and require format `jpeg`, `png`, or `webp` (the sent
content type and filename are ignored); cap input at 50 million pixels, enough for a 48 MP phone
photo; decode failing on errors; `rotate()` from EXIF; `resize(256, 256, { fit: "cover",
position: "centre" })`; encode WebP without keeping metadata. Only the first frame of an animated
file is read. `sharp` moves to `dependencies`.

**Key and hue.** The key is 16 random bytes as hex, followed by `-<hue>` when the processed
picture has a main color (`pictureHue` in `src/lib/picture-color.ts`). The blob is
`avatars/<key>.webp`, the value `upload:<key>`. This keeps the rule that a person's color comes
from their picture without a column or a blob read while rendering. Rejected: a new column
(schema change for one number); no color for uploads (breaks the existing requirement).

**Parsing.** `avatars.ts` accepts `upload:` only when the key matches
`^[0-9a-f]{32}(-\d{1,3})?$` with hue under 360. `AvatarSource` gains
`{ kind: "upload", src: "/api/avatars/<key>" }`; `avatarHue` reads the suffix and `inColor` leaves
it unchanged, as for presets. Any other value falls back to the generated picture. `ui/avatar`
renders it with `next/image` `unoptimized`, so `/_next/image` keeps no second copy that outlives
a deletion.

**Serving.** `GET /api/avatars/[key]` validates the key with the same rule before touching
storage, so it can't read other paths. It streams the blob with `Content-Type: image/webp`,
`Cache-Control: public, max-age=31536000, immutable`, and `nosniff`; anything else is a 404 with
`no-store`. It never redirects or returns the blob URL. It takes no session: tab pages show
pictures to anonymous viewers, and the unguessable key is the capability. It does no database
read; deleting the blob is what stops it being served. `src/proxy.ts` already skips `/api/`, so
no cookie lands on a cacheable response.

**Upload saves at once.** `uploadAvatarAction(formData)` uses `requireSession()`, reads only the
file, and returns `{ ok: false, code }` through `ActionError` / `toActionResult`
(`picture_type`, `picture_too_large`, `picture_unreadable`, `picture_unavailable`), with copy in
`content/en/account.ts`. A file can't travel with the profile form's redirect-based errors.

**The profile form and the upload.** The picker gets an optional upload prop; signup passes none
and shows no control. While the account has an upload, it is one of the choices and the form sends
`avatar=upload`, meaning "keep the stored upload": `updateProfile` accepts it only if the stored
value is an upload, and never takes a key from the form. Without this, saving a name change would
drop the picture. The page's `ProfileForm` key drops `avatar` and the picker follows a changed
`initial`, so an upload doesn't remount the form and lose unsaved name or username edits.

**Delete order.** Put the new blob, then update the row, then delete the old blob. Both
`uploadAvatar` and `updateProfile` read the old value under `SELECT … FOR UPDATE` in the same
transaction as the update, so concurrent saves can't orphan one. If the update fails or matches no
row, the new blob is deleted. `deleteAccount` takes the value from `DELETE … RETURNING` and deletes
the blob after commit, so a refused deletion keeps the picture. A failed blob delete is logged
without the key and doesn't fail the action.

## Risks / Trade-offs

- [A failed blob delete leaves an orphan, still served to anyone holding its address] → Logged;
  the key is unguessable and no page links it. Remove by hand.
- [Browsers that already loaded a picture keep it after removal] → Accepted with immutable
  caching; a new upload has a new address.
- [Phone photos over 4 MB are refused] → The message names the limit.
- [A preview sharing production's database but not its blob store shows broken uploads, and could
  delete or orphan them] → Use the same store for environments that share a database, or leave
  Preview unconfigured and don't edit pictures there.
- [Unlimited uploads cost processing time] → Signed-in only, and each replaces the last, so
  storage stays at one picture per account.

## Migration Plan

No schema change. Create a private Blob store and connect it to Production before or after the
release; until then the control stays hidden. Private access needs `@vercel/blob` 2.3 or later,
and 3.x needs Node 22, which CI runs. Rolling back leaves `upload:` values that older code draws
as the generated picture.
