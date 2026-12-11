"use client";

import { common } from "@/content/en/common";

const SIZE_CLASSES = {
  sm: "px-2.5 py-1 text-xs",
  md: "px-3 py-1.5 text-xs",
} as const;

/** "Everyone" / "None": an action on the whole row, so it's dashed, never pressed. */
export const CHIP_ACTION = "chip border-dashed text-stone-600";

export function ChipToggleGroup({
  participants,
  selectedIds,
  onToggle,
  size = "sm",
  showSelectAll = false,
  lockedIds = [],
}: {
  participants: { id: number; name: string }[];
  selectedIds: number[];
  onToggle: (id: number) => void;
  size?: keyof typeof SIZE_CLASSES;
  showSelectAll?: boolean;
  /** Ids that render as selected but can't be toggled (e.g. covered by a group). */
  lockedIds?: number[];
}) {
  const isLocked = (id: number) => lockedIds.includes(id);
  const allSelected =
    participants.length > 0 &&
    participants.every((p) => selectedIds.includes(p.id) || isLocked(p.id));

  return (
    <>
      {showSelectAll && (
        <button
          type="button"
          onClick={() => {
            // Locked ids are controlled by a group, so select-all leaves them be.
            if (allSelected) {
              for (const p of participants) {
                if (!isLocked(p.id) && selectedIds.includes(p.id)) onToggle(p.id);
              }
            } else {
              for (const p of participants) {
                if (!isLocked(p.id) && !selectedIds.includes(p.id)) onToggle(p.id);
              }
            }
          }}
          className={`${CHIP_ACTION} ${SIZE_CLASSES[size]}`}
        >
          {allSelected ? common.actions.none : common.actions.everyone}
        </button>
      )}
      {participants.map((p) => {
        const locked = isLocked(p.id);
        const on = locked || selectedIds.includes(p.id);
        return (
          <button
            key={p.id}
            type="button"
            disabled={locked}
            aria-pressed={on}
            onClick={() => onToggle(p.id)}
            title={locked ? common.chips.lockedByGroup : undefined}
            className={`chip ${SIZE_CLASSES[size]} ${locked ? "cursor-not-allowed opacity-60" : ""}`}
          >
            {on && "✓ "}
            {p.name}
          </button>
        );
      })}
    </>
  );
}
