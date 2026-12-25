"use client";

import { InfoBadge } from "@/components/ui/info-badge";
import { common } from "@/content/en/common";

const CHIP_SIZE = "px-3 py-1.5 text-xs";

/** "New group" and the like: an action beside toggle chips, so it's dashed, never pressed. */
export const CHIP_ACTION = "chip border-dashed text-stone-600";

export function ChipToggleGroup({
  participants,
  selectedIds,
  onToggle,
  lockedIds = [],
}: {
  participants: { id: number; name: string }[];
  selectedIds: number[];
  onToggle: (id: number) => void;
  /** Ids that render as selected but can't be toggled (e.g. covered by a group), and say why. */
  lockedIds?: number[];
}) {
  return participants.map((p) => {
    if (lockedIds.includes(p.id)) {
      return (
        <InfoBadge
          key={p.id}
          text={common.chips.lockedByGroup}
          pressed
          className={`chip ${CHIP_SIZE} cursor-not-allowed opacity-60`}
        >
          ✓ {p.name}
        </InfoBadge>
      );
    }
    const on = selectedIds.includes(p.id);
    return (
      <button
        key={p.id}
        type="button"
        aria-pressed={on}
        onClick={() => onToggle(p.id)}
        className={`chip ${CHIP_SIZE}`}
      >
        {on && "✓ "}
        {p.name}
      </button>
    );
  });
}
