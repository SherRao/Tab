"use client";

import { common } from "@/content/en/common";

const SIZE_CLASSES = {
  sm: "px-2.5 py-1 text-xs",
  md: "px-3 py-1.5 text-xs",
} as const;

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
          className={`rounded-md ${SIZE_CLASSES[size]} font-mono font-medium transition active:scale-[0.97] border ${
            allSelected
              ? "border-dashed border-accent-strong bg-accent/10 text-accent-strong"
              : "border-dashed border-stone-400 bg-transparent text-stone-500 hover:border-accent hover:text-accent-strong"
          }`}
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
            className={`rounded-md ${SIZE_CLASSES[size]} font-mono font-medium transition ${
              locked
                ? "border border-accent-strong/40 bg-accent/10 text-accent-strong opacity-60 cursor-not-allowed"
                : on
                  ? "border border-accent-strong/40 bg-accent/10 text-accent-strong active:scale-[0.97]"
                  : "border border-transparent bg-stone-200/70 text-stone-600 hover:bg-stone-300/70 active:scale-[0.97]"
            }`}
          >
            {on && "✓ "}
            {p.name}
          </button>
        );
      })}
    </>
  );
}
