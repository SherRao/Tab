# Tasks

## 1. Schema

- [x] 1.1 In `src/db/schema.ts`, add `avatar: text("avatar")` (nullable) to `users`. Run `pnpm db:generate` and commit the generated SQL in `drizzle/` in the same commit. Verify: the new migration only adds the column; `pnpm db:migrate` applies cleanly on a local database; `pnpm build` passes.

## 2. Avatar logic

- [x] 2.1 Add `src/lib/identicon.ts`: `identicon(userId)` returning a palette index and a 5x5 left-right mirrored grid from an FNV-1a hash of `"tab:" + id`, with a fixed fallback when no cell is on. No `node:crypto`, so it runs on the client. Add `src/lib/__tests__/identicon.test.ts`. Verify: tests show the same id gives the same result, every grid is mirrored and non-empty, and ids 1–200 give at least 150 distinct grids.
- [x] 2.2 Add `src/lib/avatar-presets.ts` (ordered `AVATAR_PRESETS` slug list, `isPresetSlug`) and `src/lib/avatars.ts` (`AvatarSource` type, `resolveAvatar({ userId, avatar, name })`, `presetValue(slug)` → `"preset:<slug>"`) as in design.md. Add `src/lib/__tests__/avatars.test.ts`. Verify: tests cover no user → initial (`"sam"` → `"S"`, a leading emoji kept whole, leading spaces trimmed), a known preset → preset with `/avatars/<slug>.webp`, an unknown or malformed stored value → identicon, and `null` → identicon.
- [x] 2.3 Move the username and display-name rules from `src/lib/auth-actions.ts` into `src/lib/account-rules.ts` (`USERNAME_PATTERN`, `normalizeUsername`, `isValidDisplayName`) and use them in `completeSignUpAction`. Add `src/lib/__tests__/account-rules.test.ts`. Verify: the tests cover the 2/24-character bounds, uppercase normalizing, invalid characters, and blank or 61-character display names; signup still accepts and rejects the same inputs.

## 3. Preset pictures

- [x] 3.1 Pick about 24 familiar animals with varied background colours from the IP as Logo library, download each 512px WebP from `https://cdn.ipaslogo.com/display-512/` into `public/avatars/<slug>.webp`, and fill `AVATAR_PRESETS` in that order. Add `public/avatars/CREDITS.md` (library name, `github.com/s1dashu/ip-as-logo-skill`, MIT, the site's free-commercial-use statement, and the source key for each file). Verify: every slug has a file and every file has a slug (a test in `avatars.test.ts` reads `public/avatars/`). **Human step:** the project owner approves the set before it's committed.
  - The implementing agent picked the set when applying the change; the owner's approval is
    requested in the implementation PR, so review the set there before merging.

## 4. Avatar primitive

- [x] 4.1 Add `src/components/ui/avatar.tsx` (`Avatar`: `source: AvatarSource`, `size: "sm" | "md" | "lg"`, optional `label`): a rounded square that draws the identicon as inline SVG, a preset through `next/image`, or an initial on `bg-stone-200`. `aria-hidden` unless `label` is given. No copy inside. Verify: `pnpm build` passes; checked visually in 6.2 and 7.3.

## 5. Account logic and actions

- [x] 5.1 Add `src/lib/account.ts` with `updateProfile(userId, { displayName, username, avatar })`, and `signOutOtherSessions(userId, currentTokenHash)`, as in design.md: profile returns `display_name_required` / `username_invalid` / `username_taken` (from the unique violation) / `avatar_invalid`. Verify: `pnpm build` passes.
- [x] 5.2 Add `src/lib/__tests__/account.integration.test.ts` with file-unique emails and usernames. Cover: renaming shows in `getEventByToken`; a taken username is rejected and nothing changes; saving an unchanged username succeeds; an unknown preset is rejected; sign-out-others keeps only the current session and leaves other users' sessions alone. Verify: `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test src/lib/__tests__/account.integration.test.ts` passes against a local database.
- [x] 5.3 Add `src/lib/account-actions.ts` (`"use server"`): `updateProfileAction` and `signOutOtherSessionsAction`. Each calls `requireSession("/account")`, reads only its own form fields, never takes a user id from the form, redirects to `/account?error=<code>` or `/account?saved=<what>`, and revalidates the layout. Add `avatar` to `SessionUser` in `src/lib/auth.ts`. Verify: `pnpm build` passes; `src/lib/__tests__/accounts-flow.integration.test.ts` still passes against a local database.

## 6. Account page and header

- [x] 6.1 Add `src/content/en/account.ts`: page heading, sections (profile, picture with a label for each preset slug and for the generated picture, sign-in, preferences, your data), field labels and hints, the planned-control labels (including export and delete account) and the "coming later" note, saved notices, and `errors` for every code in 5.1. Add `common.nav.account` and `common.nav.accountMenu`. Add a test in `src/content/__tests__/` that every `AVATAR_PRESETS` slug has a label. Verify: `pnpm test src/content` passes.
- [x] 6.2 Add `src/components/account/`: `profile-form.tsx` (display name, username, a radio grid of the generated picture plus presets drawn with `Avatar`, a disabled upload control, save), `sign-in-card.tsx` (read-only email with a disabled Change control, sign-out-others form), `preferences-card.tsx` (disabled payment handles, default currency, notifications), and `data-card.tsx` (disabled Export my data and disabled Delete account). Planned controls are `disabled` with no `name`. Use `SectionCard`, `input-ink`, `btn-ink`, `btn-ghost`, `label-mono`, `chip` with `aria-pressed`. Verify: `pnpm build` passes.
- [x] 6.3 Add `src/app/(app)/account/page.tsx`: `requireSession("/account")`, load the user, map `?error=` and `?saved=` to copy, and render `AppFrame` + heading + the four cards. Verify by hand in `pnpm dev`: signed out sends you to sign in and back; editing the name, username, and picture saves and shows; taken and invalid usernames show errors; sign-out-others signs out a second browser and keeps this one; disabled controls, including Delete account, can't be changed.
- [x] 6.4 Replace the header links in `src/components/layout/site-header.tsx` with a `<details>` menu: `Avatar` (size `md`, labelled with `common.nav.accountMenu`) as the summary, then My tabs, Account, and the existing sign-out form. Verify by hand: the menu opens and closes with mouse and keyboard, each item works, and signed-out visitors still see Sign in.

## 7. Pictures inside tabs

- [x] 7.1 Return the avatar from the queries: `userAvatar` on `getEventByToken` participants, `requesterAvatar` (plus requester user id) on `getPendingClaims`, and `avatar` from `searchAccounts` and `src/app/api/accounts/search/route.ts`. Verify: `pnpm build` passes; existing integration tests pass against a local database.
- [x] 7.2 In `src/app/(app)/e/[token]/page.tsx`, build `avatarOf` (participant id → `AvatarSource`) with `resolveAvatar`, and pass it to `balance-list`, `payments-panel` (suggestions and history), and `claim-requests`. Render `Avatar` (`sm`) beside each name there and beside each result in `src/components/people/search-chooser.tsx`. Verify: `pnpm build` passes.
- [ ] 7.3 Check by hand in `pnpm dev` with two accounts and a guest in one tab: linked people show their picture and the guest shows an initial in balances, settle-up, payment history, and claim requests; changing a picture on `/account` shows in the tab after reload; a screen reader (VoiceOver) reads each name once. Record these checks in the PR's Testing Notes.
  - Checked in a browser against `pnpm dev`: pictures and initials in balances, settle-up, payment
    history, claim requests, and account search; a picture change shows in the tab after reload;
    the accessibility tree names each person once with every picture hidden. A real VoiceOver pass
    is left to a human, so this task stays open.

## 8. Docs and checks

- [x] 8.1 Update `AGENTS.md`: add `/account` to the routes, the `account/` component folder, `ui/avatar` to the primitives, `account.ts` to the content modules, `src/lib/avatars.ts` / `identicon.ts` / `avatar-presets.ts` / `account-rules.ts` / `account.ts` / `account-actions.ts` to the lib notes, `users.avatar` to the schema notes, account actions (self-only) under access tiers, and `public/avatars/` with its credits file. Verify: every file and route it names exists.
- [x] 8.2 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`, plus the full suite with `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test`. Verify: all pass; record the integration run in the PR's Testing Notes.

## Workflow follow-up

- Archive the change after the implementation PR merges to main.
- Leave 3.1's approval and the manual checks in 6.3, 6.4, and 7.3 to a human if an agent can't do them, and say so in the PR.
