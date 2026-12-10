# Design

## Context

See proposal.md for motivation. The current state that shapes the approach:

- `users` has `email`, `username`, and `displayName`, set once by
  `completeSignUpAction` (`src/lib/auth-actions.ts`), which also holds the
  only copy of the username rule (`/^[a-z0-9_]{2,24}$/`, lowercased) and the
  display-name rule (required after trimming, at most 60 characters).
- `getEventByToken` (`src/lib/queries.ts`) already left-joins `users` for
  `userDisplayName`, and the event page derives every name from
  `p.userDisplayName ?? p.name`. The account search (`searchAccounts` in
  `src/lib/participants.ts`) returns `id`, `username`, and `displayName`.
- `getSessionUser` resolves the `tab_session` cookie by token hash. It
  doesn't expose the session id.
- The tab settings page (`src/app/(app)/e/[token]/settings/page.tsx`,
  `event-settings-form.tsx`) is the pattern this change follows: a server
  page that checks access, errors as `?error=<code>` mapped to copy, and
  planned controls rendered `disabled` with no `name`.
- The preset pictures come from the IP as Logo library
  (`github.com/s1dashu/ip-as-logo-skill`, MIT; its site states the logos are
  free to download and use commercially). Each logo is available as a 512px
  WebP (about 6 KB) at
  `https://cdn.ipaslogo.com/display-512/<hash>-<slug>.webp`. Each is a big
  simple face on a solid background, readable at 24px.

## Goals / Non-Goals

**Goals:**

- One `ui/avatar` primitive that every surface uses, fed by one serializable
  description of "what to draw", so server and client components share it.
- No new dependencies and no third-party requests at render time.

**Non-Goals:**

- Uploading pictures, changing email, and the other disabled controls have no
  storage, columns, or actions in this change.
- No device names or last-seen data for sessions; only "sign out the others".
- Account deletion is deferred and rendered disabled. The decisions already
  made for it are recorded in proposal.md (Non-goals) so the follow-up change
  can start from them.

## Decisions

### Storage: one nullable `users.avatar` column

`avatar text` (nullable). `null` means the generated identicon;
`preset:<slug>` means a preset. Uploads would later add `upload:<key>`
without another column.

- Alternative: an `avatar_kind` enum plus `avatar_value`. Two columns that
  must agree, for one string's worth of information.
- Alternative: store the identicon at signup. That would need a backfill for
  existing users and stores something we can recompute. Leaving `null` as the
  default gives every existing account a picture with no data migration.

A stored preset slug that's no longer in the preset list (a preset removed in
a later release) resolves to the identicon rather than a broken image.

### What to draw: `resolveAvatar` in `src/lib/avatars.ts`

A pure function returns a plain, serializable description:

```
resolveAvatar({ userId, avatar, name })
  userId == null            -> { kind: "initial", letter: "S" }
  avatar = "preset:<known>" -> { kind: "preset", slug, src: "/avatars/<slug>.webp" }
  otherwise                 -> { kind: "identicon", userId }
```

The letter is the first character of the trimmed name, uppercased with
`toLocaleUpperCase`, taken by code point so a name starting with an emoji
doesn't split a surrogate pair. The event page builds one `AvatarSource` per
participant next to `nameOf` and passes it down; client components
(`payment-editor`, `search-chooser`) receive the same plain objects.

The preset list lives in `src/lib/avatar-presets.ts` as an ordered array of
slugs (the picker order). `isPresetSlug` validates input. Not copy: slugs are
identifiers. Picker labels for screen readers (e.g. "Otter") go in
`content/en/account.ts`, keyed by slug, with a test that every slug has a
label.

### Identicon: pure, isomorphic, drawn as SVG

`src/lib/identicon.ts` exports `identicon(userId)` that returns
`{ hue, cells }`: a 5x5 grid mirrored left to right (15 bits decide the
grid), and a color index into a fixed palette of 8 muted colors chosen to
sit on the paper background. The seed is a small deterministic integer hash
(FNV-1a over `"tab:" + id`), not `node:crypto`, so the same function runs in
client components (`search-chooser`). The grid always has at least one cell
on: an empty result is replaced by a fixed pattern.

- Seeded by id, not username or email: id never changes (spec: stable across
  edits) and reveals nothing. The search API already returns ids.
- Alternative: a library (`jdenticon`, `boring-avatars`). A runtime
  dependency for about 40 lines; the palette also has to match the design
  system.

`ui/avatar.tsx` renders all three kinds at a `size` (`sm` 24px for rows,
`md` 32px for the header, `lg` 80px for the account page) in a rounded
square (`rounded-md`, `overflow-hidden`). The logos peek in from the lower
left, which a circle would crop. Presets render through `next/image` from
`/avatars/<slug>.webp`. Initials are a `bg-stone-200 text-stone-600`
square with `label-mono` text. The element is `aria-hidden` by default
because a name always sits beside it; the header button supplies its own
label.

### Preset files

About 24 familiar animals in varied background colors, downloaded once from
the library's CDN as 512px WebP and committed to `public/avatars/<slug>.webp`
with `public/avatars/CREDITS.md` naming the library, its repository and
license, and the commercial-use statement. No resizing: 6 KB files are
already small and 512px stays sharp on the 80px account preview at high
pixel density. The set needs the owner's review before it's committed
(tasks call this out).

### Header menu: `<details>` in a server component

`site-header.tsx` stays a server component. The menu is a
`<details>`/`<summary>` with the avatar as the summary (labelled "Account
menu") and a small panel holding My tabs, Account, and the existing
sign-out form. It works without JavaScript and needs no client state.

- Trade-off: `<details>` doesn't close on outside click. Acceptable for
  three links; a small client wrapper can add it later without changing the
  markup.
- `getSessionUser` gains `avatar` so the header can resolve the picture
  without a second query.

### Account logic in `src/lib/account.ts`, actions in `src/lib/account-actions.ts`

Following `auth-actions.ts`, the server actions are thin: `requireSession()`,
read the form, call a plain function, then `revalidatePath` and redirect.
The plain functions take a user id and are what the integration tests call:

- `updateProfile(userId, { displayName, username, avatar })`: validates with
  the shared rules, then one `UPDATE`. A unique violation on `username`
  becomes a `username_taken` result (no pre-check needed; the index is the
  arbiter, and saving one's own unchanged username matches no other row).
  The three fields save together, one form, like tab settings.
- `signOutOtherSessions(userId, currentTokenHash)`: `DELETE FROM sessions
  WHERE user_id = $1 AND token_hash <> $2`.

The username and display-name rules move from `auth-actions.ts` to
`src/lib/account-rules.ts` (`USERNAME_PATTERN`, `normalizeUsername`,
`isValidDisplayName`) and signup uses them too, so the two can't drift.

Errors travel as `/account?error=<code>` (`display_name_required`,
`username_invalid`, `username_taken`, `avatar_invalid`), mapped to copy in `content/en/account.ts` the way
the settings page maps `copy.errors`. Success returns to
`/account?saved=profile` or `?saved=sessions`.

### Where pictures appear in a tab

All come from the `getEventByToken` participants, which gain `userAvatar`:

| Surface | Component |
|---|---|
| People and balances | `event/balance-list.tsx` |
| Settle-up suggestions, payment history | `event/payments-panel.tsx` |
| Claim requests | `event/claim-requests.tsx` (requester comes from `getPendingClaims`, which gains `requesterAvatar`) |
| Add-people search | `people/search-chooser.tsx` (search API adds `avatar`) |

The page builds a `Map<participantId, AvatarSource>` once (`avatarOf`), like
`nameOf`, and passes it to these sections.

### Planned controls

As on tab settings: rendered `disabled`, no `name`, a "coming later" note
from copy, in their groups. Upload sits beside the picker; change email sits
beside the read-only email; payment handles, default currency, and
notifications form a "Preferences" card; export and delete account form a
"Your data" card. Since they have no `name`, the profile action can't receive
them.

### Access

Every account action acts only on `requireSession().id`; no action takes a
user id from the form. Nothing about tab access changes.

## Risks / Trade-offs

- [A freed username can be claimed right away by someone else] → Accepted.
  Participants store names, not usernames, so tabs don't change; only search
  results move.
- [Third-party images could have unclear rights] → Only presets from the
  library's site, which states free commercial use; the repo is MIT; credits
  are committed. The set is reviewed by the owner before commit.
- [Identicon palette clashes with the theme] → The palette is a small fixed
  list in `identicon.ts`, easy to retune; it's checked on the account page
  and in a tab during manual QA.
- [`<details>` menu stays open after an outside click] → Accepted for now.

## Migration Plan

1. `pnpm db:generate` after editing `src/db/schema.ts`: adds the nullable
   `users.avatar` column. It's metadata-only on PostgreSQL; existing rows
   read `avatar = NULL` (identicon), so nothing is backfilled.
2. Deploy as usual; the migration runs before the new code serves requests.
3. Rollback: revert the commit and add a migration that drops `avatar`.
