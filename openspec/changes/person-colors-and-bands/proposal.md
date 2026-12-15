# Proposal

## Why

Tab's pages are almost all cream, paper, and ink, so nothing draws the eye, and on a busy receipt the only way to see who had what is to read every name. Tab already gives generated pictures a color, but there are only eight and they only show in 24px squares.

## What Changes

- **Sixteen colors:** the eight picture colors become sixteen, spread evenly around the color wheel. Generated pictures use them too, so every existing generated picture changes color once; its pattern stays the same.
- **People:** inside a tab, each person gets one of the sixteen. Two people only get neighboring colors once every clearly different one is in use, and nobody shares one until all sixteen are. It colors their generated picture or initial, and sits behind their name on each receipt line.
- **The color comes from the person's picture.** It is read from the picture's pixels, and the closest of the sixteen that is free is used. Animal pictures work this way now, and uploaded pictures can later without changing how colors are picked.
- Guests and invited people get a color too, instead of the neutral grey square. Preset pictures are unchanged.
- The landing page's ledger demo shows its sample people the same way.
- **Bands:** the site header, the landing hero, the tab title block, and "How it works" sit on a full-width band of color. The band's color is one token, so a later palette change is a small edit.
- The torn edge on receipts is drawn upside down today (a strip floating under the card). Cream on cream hides it; a band does not, so it is fixed here.

## Non-goals

- Choosing Tab's overall colors. The band starts as the green already in the palette (`--accent-strong`); the new mint, sky, and other trial colors are not part of this.
- The other trial changes: green headings and buttons, a solid "Your balance" card, balances colored by direction, tinted sections.
- A dark theme.
- Uploading pictures. That change will need to read and save a picture's color when it is uploaded; this one only makes the reading reusable.
- Letting people choose their color, or coloring names in the expense editor, `/tabs`, emails, or the header menu.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `profile-pictures`: generated pictures draw from sixteen colors, and their color can differ inside a tab; guests and invited people get a colored square; new requirement for distinct colors within a tab.
- `expenses`: a receipt's lines show each assignee's name in that person's color.

The bands and the torn edge are styling only, so they have no spec change.

## Impact

- Event page, balances, claim requests, settle-up, receipts, and the landing page components; `src/app/globals.css`; `src/lib/identicon.ts` and `src/lib/avatars.ts`.
- `sharp`, already installed through Next.js, becomes a direct dev dependency so a test can read the animal pictures. Nothing is added at runtime.
- No schema, query, money, or access change. No new data reaches the browser beyond a color index per person.
