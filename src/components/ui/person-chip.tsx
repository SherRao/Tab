import { IDENTICON_PALETTE } from "@/lib/identicon";

/**
 * A person's name on their color for this tab (`src/lib/person-colors.ts`),
 * the same color as their picture. Without a color it is a quiet neutral chip.
 * The name always shows: color only helps tell people apart.
 */
export function PersonChip({
  name,
  color,
  className = "",
}: {
  name: string;
  /** Index into `IDENTICON_PALETTE`. */
  color: number | undefined;
  className?: string;
}) {
  const tone = color == null ? undefined : IDENTICON_PALETTE[color % IDENTICON_PALETTE.length];
  return (
    <span
      className={`inline-block rounded-md px-1.5 py-0.5 ${tone ? "" : "bg-foreground/5 text-stone-600"} ${className}`}
      style={tone && { background: tone.bg, color: tone.text }}
    >
      {name}
    </span>
  );
}
