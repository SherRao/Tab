"use client";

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
            className={`inline-flex items-center rounded-md border font-mono text-xs font-medium transition ${
              on
                ? "border-accent-strong/40 bg-accent/10 text-accent-strong"
                : "border-transparent bg-stone-200/70 text-stone-600"
            }`}
          >
            <button
              type="button"
              onClick={() => onToggle(g.id)}
              className="py-1.5 pr-1 pl-3 transition active:scale-[0.97]"
            >
              {on && "✓ "}
              {fill(copy.pill, { name: g.name, count: g.memberIds.length })}
            </button>
            <button
              type="button"
              onClick={() => onEdit(g.id)}
              aria-label={fill(copy.editPill, { name: g.name })}
              className={`py-1.5 pr-3 pl-1 text-xs transition hover:opacity-100 ${
                on ? "opacity-80" : "opacity-50 hover:opacity-90"
              }`}
            >
              ✎
            </button>
          </span>
        );
      })}
      <button
        type="button"
        onClick={onNew}
        className="rounded-md border border-dashed border-stone-400 px-3 py-1.5 font-mono text-xs font-medium text-stone-500 transition hover:border-accent hover:text-accent-strong active:scale-[0.97]"
      >
        {copy.newGroup}
      </button>
    </div>
  );
}
