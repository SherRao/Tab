# Design

## Context

See proposal.md for motivation. What shapes the approach:

- `IDENTICON_PALETTE` in `src/lib/identicon.ts` holds eight foreground/background pairs. `identicon(userId)` picks one by hash, so people on one tab can collide.
- In a trial, sixteen evenly spaced pill colors were readable (text at least 7.8:1), but some neighbors were hard to tell apart, such as two oranges, two teals, and two pinks.
- `src/app/(app)/e/[token]/page.tsx` builds `avatarOf`, a map of participant id to `AvatarSource`, and passes it to `BalanceList`, `ClaimRequests`, and `PaymentsPanel`. `ReceiptList` gets names only.
- `people` is ordered by participant id, which is the order people were added.
- `globals.css` writes ink as `rgb(28 26 23 / …)`, so borders, hovers, and ghost buttons cannot follow a surface with light text.

## Goals / Non-Goals

**Goals:** color assigned in one pure function on the server; the band's colors changeable in one place.

**Non-Goals:** a general theming system. Only what the bands need becomes a token.

## Decisions

**Read the color from the picture's pixels, in `src/lib/picture-color.ts`.** `pictureHue(rgba)` is pure: it takes pixels, weighs each by how colorful it is, and returns the hue of the strongest group, or null for a grey picture. Taking pixels rather than a file means it works on the server or in a browser. A trial on the 24 animals found a hue for every one.

**Use the hue to rank the sixteen colors, not as the color itself.** Raw colors give unreadable pills, and near-identical ones for two orange animals. Ranking keeps every pill readable and lets a clash fall to the next closest color. Alternative: keep the exact hue and fix its lightness. Rejected, because 10 of the 24 animals are orange and would look alike.

**Read once per picture, never while rendering a page.** The animals' hues are recorded in `src/lib/avatar-preset-hues.ts`, and a test reads every file again and fails if they differ, so a new animal cannot be added with a wrong or missing hue. A future upload would call the same function and save the hue on the account. Alternative: reading at request time. Rejected: it decodes an image per person on every tab view.

**Sixteen colors, one set, in `src/lib/identicon.ts`.** `IDENTICON_PALETTE` becomes sixteen entries at evenly spaced hues, each with the same lightness and chroma in OKLCH so none stands out. Each has `fg` (the picture), `bg` (the picture's ground and the pill), and `text` (a name on `bg`), written out as hex so nothing is computed at runtime. `identicon` takes the hash modulo sixteen. The existing eight are not kept, because they aren't evenly spaced and would leave gaps. Alternative: sixteen for pills and eight for pictures. Rejected, since the user is fine with pictures changing, and one set lets a picture keep its own color on a tab.

**Assign colors with a pure function, `personColors`, in `src/lib/person-colors.ts`.** It takes people in added order with their picture's hue or null. Everyone with a hue goes first, each taking the closest free color, then everyone without one, each taking the free color farthest from those in use so guests spread around the wheel. While any color has no used neighbor, a color next to a used one is not free; this keeps tabs of up to eight clearly distinct while still matching pictures closely. After sixteen, colors repeat. A generated picture uses its own color's hue, so it keeps that color when it is free. Greens and oranges are allowed: holding them back would give 10 animals the wrong color, and pills are pale with a name on them while amounts are plain text with "Owes" or "Gets back" beside them.

**Carry the color in `AvatarSource`.** The event page sets `color` on `identicon` and `initial` sources, so `Avatar` draws them with no new props and all three lists agree. `initial` gains an optional `color`; without one it stays grey. The map from `personColors` goes to `ReceiptList` only. Alternative, used in the prototype: CSS overriding the SVG's fills by data attribute. Rejected as fragile.

**A `ui/person-chip` primitive** renders a name on its color, used by receipt lines and the landing demo. Two domains need it, which is the rule for `ui/`. `IDENTICON_PALETTE` gains a darker `text` value per pair, since some foregrounds miss 4.5:1 on their background. A visually hidden comma separates names for screen readers.

**A `band` utility in `globals.css`.** It paints past its column with `border-image`, which needs no wrapper and adds no horizontal scroll, and it resets `--foreground`, the muted greys, and the button colors for what sits on it. `--band`, `--band-ink`, `--band-muted`, and `--band-accent` hold the colors. Paper cards and receipts on a band restore the page's own values. The `rgb(28 26 23 / …)` inks become `--foreground` based, which renders the same off a band. Alternative: full-width wrapper elements. Rejected, because the header and tab title sit inside `AppFrame`'s column.

**The band starts as `#0a5c3f`, the existing `--accent-strong`.** This keeps new colors out of a structural change; changing it later means editing the `--band-*` tokens.

There is no schema or migration, and no change to who can read or write what.

## Risks / Trade-offs

- [Every generated picture changes color once] → Accepted by the user; patterns are unchanged.
- [With red-green color blindness, sixteen colors fall into a few groups] → Names are always shown; color never stands alone.

- [Someone's color in a tab can differ from their header picture] → Only when another person on the tab already has it; the pattern is unchanged.
- [A clash leaves someone's animal and pill in different colors] → The next closest color is used, and the artwork is not recolored.
- [Changing a picture, adding someone with one, or removing someone can shift other people's colors, guests most often] → Acceptable: names are always shown and nothing is stored.
- [`border-image` and relative colors need recent browsers] → Tailwind v4 already requires them; check in Chrome, Safari, and Firefox.
