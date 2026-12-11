"use client";

import { CHIP_ACTION } from "@/components/ui/chip-toggle-group";
import { fill } from "@/content/format";
import { expense } from "@/content/en/expense";

const copy = expense.groups;

export interface EditorGroup {
  id: number;
  name: string;
  memberIds: number[];
}

/**
 * Group shortcuts in the "Split between" row. Tapping a pill toggles the whole
 * group into the split (members resolve live at balance time); the small edit
 * affordance opens the group for renaming or membership changes.
 */
export function GroupPillRow({
  groups,
  selectedGroupIds,
  onToggle,
  onEdit,
  onNew,
}: {
  groups: EditorGroup[];
  selectedGroupIds: number[];
  onToggle: (groupId: number) => void;
  onEdit: (groupId: number) => void;
  onNew: () => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {groups.map((g) => {
        const on = selectedGroupIds.includes(g.id);
        return (
          <span
            key={g.id}
            className={`inline-flex items-center rounded-md border font-mono text-xs transition-colors ${
              on
                ? "border-accent-strong bg-accent/10 text-accent-strong"
                : "border-foreground/20 hover:border-accent hover:text-accent-strong"
            }`}
          >
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(g.id)}
              className="py-1.5 pr-1 pl-3"
            >
              {on && "✓ "}
              {fill(copy.pill, { name: g.name, count: g.memberIds.length })}
            </button>
            <button
              type="button"
              onClick={() => onEdit(g.id)}
              aria-label={fill(copy.editPill, { name: g.name })}
              className="py-1.5 pr-3 pl-1 opacity-60 transition-opacity hover:opacity-100"
            >
              ✎
            </button>
          </span>
        );
      })}
      <button type="button" onClick={onNew} className={`${CHIP_ACTION} text-xs`}>
        {copy.newGroup}
      </button>
    </div>
  );
}
