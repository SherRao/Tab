# Proposal

## Why

An open tab page never picks up what other people do. Someone at the same table adds a receipt or records a payment, and everyone else keeps reading old balances until they reload, sometimes paying an amount that has already changed.

## What Changes

- While the event page is open and visible, it checks about every 10 seconds, and as soon as the viewer comes back to it, whether the tab changed.
- When it did, the page updates in place, without a reload, and a small note says so for a few seconds. Scroll position, the selected section, and anything being typed are kept.
- No update starts while a dialog is open; the page catches up after it closes.
- The first update after a new Tab release may be a full reload, because the framework can't merge pages from two builds.
- A new read-only endpoint answers with a short version of the tab. Like the page, it needs only the share link.

## Non-goals

- Stopping a stale edit from overwriting a newer one. Two people editing the same receipt still overwrite each other (last save wins). This is a separate follow-up change.
- Live updates on the receipt editor, settings, `/tabs`, or `/notifications`.
- Updating the notification bell by itself. It catches up only when the page refreshes.
- Instant delivery (WebSocket, server-sent events, or a hosted realtime service), and showing who else is viewing or what changed.

## Capabilities

### New Capabilities

- `live-updates`: how an open event page notices changes made elsewhere and shows them.

### Modified Capabilities

None.

## Impact

- Code: a new route under `src/app/api/`, two reads in `src/lib/queries.ts`, two small modules in `src/lib/`, one client component in `src/components/event/`, and the event page.
- Access: one new read at the existing viewing tier. It returns only a hash.
- Load: each visible event page makes a small request about every 10 seconds, each reading the tab from the database (ten small queries). Loading the page itself gains two queries.
- No schema change, dependency, outside service, or cookie, so the privacy page doesn't change.
