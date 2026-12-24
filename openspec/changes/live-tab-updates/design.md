# Design

## Context

See proposal.md - Why. The event page (`src/app/(app)/e/[token]/page.tsx`) is a server component that loads the tab through `src/lib/queries.ts` on each request. No table records when a tab last changed, and rows are really deleted, so timestamps can't reveal a deletion. Tab runs on Vercel, where holding a connection open per viewer is a poor fit.

## Goals / Non-Goals

**Goals:** one definition of "changed" shared by the page and the endpoint; no write path has to remember anything.

**Non-Goals:** minimizing database reads before there is a measured problem; a general polling framework.

## Decisions

- **The page and the endpoint share one loader.** `getTabSnapshot(token)` in `queries.ts` returns the event detail, expenses, groups, payments, claims, and payment handles, or null for an unknown token, by calling the existing loaders. A pure `tabVersion(snapshot)` in a new `src/lib/tab-version.ts` returns the SHA-256 of its JSON. The page renders from the snapshot it hashed, so the version describes exactly what is shown, and a change made during loading differs at the next check. Reusing the loaders covers new columns, deletions, and account names and pictures.
  - When `linkInvitesByEmail` links someone, the page loads the snapshot again, as it re-reads the event today.
  - An `events.revision` counter is cheaper to read, but about fifteen writes, account renames, and invite linking would each have to bump it, and a missed one fails silently.
  - A single SQL hash is cheaper too, but would drift from the loaders. It is the fallback if load becomes a problem.
- **Claims need one more read.** `getPendingClaims` and `getClaimStatusesForUser` depend on the viewer. `getClaimsForEvent(eventId)` returns every claim on the event (id, participant, requester, status) with the requester's username, display name, and picture, ordered by id, so the version is the same for everyone. The page keeps its two viewer-specific reads, after the snapshot; a claim landing in between costs one extra refresh.
- **Payment handles are in the hash but not passed on.** Only a payer may see a recipient's handles, so the page still loads its own through `payableRecipientIds`. The snapshot carries every linked participant's, in participant order, only so that a changed handle changes the version.
- **`GET /api/e/[token]/version`** answers `{ version }`, or 404, with `Cache-Control: no-store`. It uses no session, and `src/proxy.ts` already skips `/api`, so checking never renews a session cookie.
- **Polling logic is a plain function, `watchTab` in `src/lib/tab-watch.ts`.** It takes the version the page shows and the check, refresh, and "is a dialog open" functions, and returns a stop function. The repo has no DOM test environment, and this is where the mistakes would be. `src/components/event/tab-watcher.tsx` is a thin client component that wires in `router.refresh()`, and restarts the watch when the token or version prop changes, whether after a refresh or the viewer's own action.
- **Timing.** The first check runs 10 seconds after the watch starts, or on first becoming visible if the page opened in the background. Each next check is scheduled when the last one finishes, so they never overlap: 10 seconds normally, doubling to 2 minutes after failures. A check with no answer after 15 seconds is aborted and counts as a failure, since a stalled connection would otherwise hold up every later check. Hiding the page cancels the timer and any request in flight; showing it checks at once.
- **No refresh while a dialog is open**, found by `[aria-modal="true"]`, which `ui/modal.tsx` sets. It is tested before a check and again when the answer arrives, and a blocked version isn't counted as refreshed. `MarkAsPaidButton` keeps its dialog inside the transfer's row in `your-move.tsx`, so a refresh that drops the row would take the dialog and its text along.
- **Refresh once per version seen.** If the page and the endpoint ever disagree persistently, comparing only with the page's version would refresh every 10 seconds forever. The watch remembers the last version it refreshed for. Restarting on a new version prop clears that memory, so a tab that returns to an earlier state is still noticed; so does the page becoming visible again. A 404 refreshes once and stops.
- **A refresh can become a full page load, and that is accepted.** Next falls back to a browser navigation when the refresh request fails or the server runs a different build (`fetch-server-response.js`). So the first change seen after a release reloads the page and clears half-typed text outside dialogs. Avoiding it would need a deployment id in both answers and a check for unsaved input.
- **A short note says the page updated.** Balances that change by themselves look like a mistake. `TabWatcher` remembers the version its refresh is replacing and shows the note once the page has another one, so the viewer's own edits don't trigger it. It fades after 5 seconds, sits in a `role="status"` region, and takes no clicks. A "reload" message would ask people to do what the page can do itself. Naming who changed what isn't possible for receipts, which don't record who entered them.

## Risks / Trade-offs

- [Ten small queries per check, from every visible page] → checks pause when hidden, and the SQL hash above is the way out.
- [A page left visible on a desk keeps polling, and could keep a database that sleeps when idle awake] → accepted for now; stopping after inactivity is a small addition to `watchTab`.
- [The connection drops between a check and its refresh, and the browser shows its offline page] → accepted; the window is short, and reloading recovers.
- [A dialog opened while a refresh is already loading can still close with its row] → accepted; the window is one request, and `router.refresh()` can't be cancelled.
- [Checks don't renew a session, but refreshes do, like any page load] → accepted; a page left visible can stay signed in while others edit the tab.
- [The endpoint is unauthenticated and does real work] → it costs less than loading the page, which is equally open.
- [The hash covers participant emails and payment handles the viewer may not see] → it is one-way and also covers row ids and millisecond timestamps, so guesses can't be checked against it.
- [Data added to the page outside the snapshot wouldn't be noticed] → noted in AGENTS.md.
- [A new receipt above the viewer can shift what they're reading] → accepted; the note says why.
- [A check that answers between the viewer's own save and its response shows the note for their own change] → accepted; the window is one request.
- [An update that reloads the page shows no note] → accepted; it only follows a release or a failed request.

## Migration Plan

Nothing to migrate. After a rollback, pages still open get a 404 from the missing endpoint, reload once into the older build, and are then ordinary pages.
