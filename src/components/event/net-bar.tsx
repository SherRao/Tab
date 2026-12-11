/** Gap in px between the zero line and the start of a bar, so the line stays visible. */
const GAP = 2;

/**
 * One person's net balance as a thin diverging bar around a zero line: gets
 * back grows right in the accent, owes grows left in the debit color, both
 * scaled to the largest balance in the tab. Decorative, since the amount is
 * printed beside it.
 */
export function NetBar({ netCents, peakCents }: { netCents: number; peakCents: number }) {
  const share = peakCents > 0 ? Math.min(Math.abs(netCents) / peakCents, 1) : 0;
  // Never thinner than a dot, so a few cents still reads as a direction.
  const width = `max(4px, calc(${share * 50}% - ${GAP}px))`;
  const start = `calc(50% + ${GAP}px)`;

  return (
    <span aria-hidden="true" className="relative block h-3">
      {/* the track spans the largest balance each way; the zero line sits on it */}
      <span className="absolute inset-x-0 top-1 h-1 rounded-full bg-foreground/[0.06]" />
      <span className="absolute inset-y-0 left-1/2 w-px bg-foreground/30" />
      {netCents > 0 && (
        <span
          className="absolute top-1 h-1 rounded-r-full bg-accent"
          style={{ left: start, width }}
        />
      )}
      {netCents < 0 && (
        <span
          className="absolute top-1 h-1 rounded-l-full bg-debit"
          style={{ right: start, width }}
        />
      )}
    </span>
  );
}
