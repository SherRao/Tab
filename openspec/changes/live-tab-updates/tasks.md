# Tasks

## 1. Tab version

- [x] 1.1 Add `getClaimsForEvent` and `getTabSnapshot` to `src/lib/queries.ts` and the pure `tabVersion` in `src/lib/tab-version.ts`. Verify: `src/lib/__tests__/tab-version.integration.test.ts` shows the version stays the same when nothing changes; changes for an added participant, an added, edited, and deleted receipt and payment, a group membership edit, a settings edit, the draft toggle, an ownership transfer, a claim requested and decided, and a linked account's new display name, picture, and payment handle; and ignores another tab's changes. The snapshot is null for an unknown token.
- [x] 1.2 Add `src/app/api/e/[token]/version/route.ts`. Verify: the same integration test calls `GET` without a session and gets only `{ version }` with `Cache-Control: no-store`, and 404 for an unknown token.
- [x] 1.3 Render `src/app/(app)/e/[token]/page.tsx` from `getTabSnapshot`, loading it again when `linkInvitesByEmail` links someone. Verify: existing tests pass, and the page looks the same signed out, as a participant, and as the owner with a pending claim.

## 2. Watching for changes

- [x] 2.1 Add `watchTab` in `src/lib/tab-watch.ts`. Verify: `src/lib/__tests__/tab-watch.test.ts`, with fake timers, covers no refresh on the same version; one refresh per new version; a restart with a new version noticing a return to an earlier one; no overlapping checks; no check when started hidden; pausing when hidden and checking on return; a dialog open before a check and one opened during it, each catching up after; backing off on errors and recovering; giving up on a check that never answers; stopping after a 404; and nothing running after stop.
- [x] 2.2 Add `src/components/event/tab-watcher.tsx` and render it from the event page with the snapshot's version. Verify: in the running app with two browsers, a receipt added in one appears in the other within 15 seconds with scroll, `?view=`, and half-typed add-people text kept; a "Mark as paid" dialog survives its transfer being recorded elsewhere; deleting the tab shows not-found; the network panel shows no checks while hidden.
- [x] 2.3 Check a new release. Verify: with `pnpm build && pnpm start`, open a tab, rebuild and restart, then change the tab from another browser; the open page reloads once, shows the change, and keeps checking without a loop.
- [x] 2.4 Update `AGENTS.md`: the new route, reads, modules, and component, the version endpoint in the viewing tier, and that data newly shown on the event page belongs in `getTabSnapshot`. Verify: each is named in its section.

- [x] 2.5 Show a note in `tab-watcher.tsx` after an update made elsewhere, with copy in `src/content/en/event.ts` and a `passing-note` utility in `globals.css`. Verify: in the running app, it shows when another browser changes the tab, disappears by itself (reduced motion included), never takes focus, and doesn't show for the viewer's own change.

## 3. Integration checks

- [x] 3.1 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build` with `POSTGRES_URL` set. Verify: all pass and no integration test is skipped.
