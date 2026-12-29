import Image from "next/image";
import type { AvatarSource } from "@/lib/avatars";
import { IDENTICON_PALETTE, IDENTICON_SIZE, type Identicon } from "@/lib/identicon";

const SIZES = {
  sm: { px: 24, box: "size-6 rounded", text: "text-[0.6875rem]" },
  md: { px: 32, box: "size-8 rounded-md", text: "text-xs" },
  grid: { px: 48, box: "size-12 rounded-lg", text: "text-lg" },
  lg: { px: 80, box: "size-20 rounded-lg", text: "text-3xl" },
} as const;

type AvatarSize = keyof typeof SIZES;

/** Grid cells plus a one-cell margin on each side. */
const VIEWBOX = `-1 -1 ${IDENTICON_SIZE + 2} ${IDENTICON_SIZE + 2}`;

function IdenticonSvg({ color, cells }: Identicon) {
  const { fg, bg } = IDENTICON_PALETTE[color] ?? IDENTICON_PALETTE[0];
  return (
    <svg viewBox={VIEWBOX} className="size-full" shapeRendering="crispEdges">
      <rect x={-1} y={-1} width={IDENTICON_SIZE + 2} height={IDENTICON_SIZE + 2} fill={bg} />
      {cells.map((on, i) =>
        on ? (
          <rect
            key={i}
            x={i % IDENTICON_SIZE}
            y={Math.floor(i / IDENTICON_SIZE)}
            width={1}
            height={1}
            fill={fg}
          />
        ) : null,
      )}
    </svg>
  );
}

/**
 * A person's picture: their upload, their preset, their generated identicon,
 * or (for a participant with no account) the first letter of their name.
 * Decorative by default, since a name sits beside it; pass `label` when it
 * stands alone.
 */
export function Avatar({
  source,
  size,
  label,
  className = "",
}: {
  source: AvatarSource;
  size: AvatarSize;
  label?: string;
  className?: string;
}) {
  const { px, box, text } = SIZES[size];
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  const base = `inline-flex shrink-0 items-center justify-center overflow-hidden ${box}`;

  if (source.kind === "initial") {
    const tone = source.color == null ? undefined : IDENTICON_PALETTE[source.color];
    return (
      <span
        {...a11y}
        className={`${base} label-mono tracking-normal ${tone ? "" : "bg-stone-200 text-stone-600"} ${text} ${className}`}
        style={tone && { background: tone.bg, color: tone.text }}
      >
        {source.letter}
      </span>
    );
  }
  return (
    <span {...a11y} className={`${base} ${className}`}>
      {source.kind === "preset" || source.kind === "upload" ? (
        <Image
          src={source.src}
          alt=""
          width={px}
          height={px}
          // So the image optimizer keeps no copy of an upload that outlives its deletion.
          unoptimized={source.kind === "upload"}
          className="size-full"
        />
      ) : (
        <IdenticonSvg color={source.color} cells={source.cells} />
      )}
    </span>
  );
}
