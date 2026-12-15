"use client";

import { CHIP_ACTION, ChipToggleGroup } from "@/components/ui/chip-toggle-group";
import { MoneyInput } from "@/components/ui/money-input";
import { common } from "@/content/en/common";
import { fill } from "@/content/format";
import { expense } from "@/content/en/expense";
import type { EditorGroup } from "./group-pill-row";

const copy = expense.lineItem;

export interface EditorItem {
  name: string;
  amount: string;
  participantIds: number[];
  /** Groups the line is assigned to; their live members share it equally. */
  groupIds: number[];
  quantity: string;
  participantQuantities: Record<number, number>;
}

export function emptyItem(): EditorItem {
  return {
    name: "",
    amount: "",
    participantIds: [],
    groupIds: [],
    quantity: "",
    participantQuantities: {},
  };
}

/** Whether anyone, directly or through a group, is assigned to the line. */
export function isAssigned(item: EditorItem): boolean {
  return item.participantIds.length > 0 || item.groupIds.length > 0;
}

export function LineItemRow({
  item,
  participants,
  groups,
  onPatch,
  onToggleAssignee,
  onToggleGroup,
  onAssignAll,
  onRemove,
  removable,
  currency,
}: {
  item: EditorItem;
  participants: { id: number; name: string }[];
  groups: EditorGroup[];
  onPatch: (patch: Partial<EditorItem>) => void;
  onToggleAssignee: (participantId: number) => void;
  onToggleGroup: (groupId: number) => void;
  onAssignAll: () => void;
  onRemove: () => void;
  removable: boolean;
  currency: string;
}) {
  const totalQuantity = parseInt(item.quantity) || 0;
  const hasQuantity = totalQuantity > 0;
  const assignedParticipants = participants.filter((p) => item.participantIds.includes(p.id));
  // A group takes the line as an equal split, so units only apply to people.
  const hasMultipleAssignees = assignedParticipants.length > 1 && item.groupIds.length === 0;
  const assignedTotal = assignedParticipants.reduce(
    (sum, p) => sum + (item.participantQuantities[p.id] || 0),
    0,
  );

  function setParticipantQuantity(pid: number, qty: number) {
    onPatch({
      participantQuantities: {
        ...item.participantQuantities,
        [pid]: Math.max(0, Math.min(qty, totalQuantity)),
      },
    });
  }

  return (
    <li className="rounded-lg border border-foreground/10 bg-background/60 p-3">
      <div className="flex flex-wrap gap-2 sm:flex-nowrap">
        <input
          value={item.name}
          onChange={(e) => onPatch({ name: e.target.value })}
          placeholder={copy.namePlaceholder}
          className="input-ink basis-full py-2 sm:basis-auto"
        />
        <MoneyInput
          value={item.amount}
          onChange={(amount) => onPatch({ amount })}
          wrapperClassName="relative min-w-0 flex-1 sm:w-28 sm:flex-none"
          symbolAt="left-3"
          currency={currency}
          className="py-2 pr-2"
        />
        <input
          value={item.quantity}
          onChange={(e) => {
            // `min` only limits the arrows; typed and pasted values need this.
            if (/^\d*$/.test(e.target.value)) onPatch({ quantity: e.target.value });
          }}
          placeholder={copy.qtyPlaceholder}
          type="number"
          min="0"
          className="input-ink w-16 shrink-0 px-2 py-2 text-center"
        />
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onAssignAll}
          className={`${CHIP_ACTION} px-2.5 py-1 text-xs`}
        >
          {common.actions.everyone}
        </button>
        <ChipToggleGroup
          size="sm"
          participants={participants}
          selectedIds={item.participantIds}
          onToggle={onToggleAssignee}
        />
        {groups.map((g) => {
          const on = item.groupIds.includes(g.id);
          return (
            <button
              key={g.id}
              type="button"
              aria-pressed={on}
              onClick={() => onToggleGroup(g.id)}
              className="chip px-2.5 py-1 text-xs"
            >
              {on && "✓ "}
              {fill(expense.groups.pill, { name: g.name, count: g.memberIds.length })}
            </button>
          );
        })}
        {removable && (
          <button
            type="button"
            onClick={onRemove}
            className="label-mono ml-auto rounded-md px-2 py-1 text-stone-500 transition-colors hover:text-red-700"
          >
            {copy.remove}
          </button>
        )}
      </div>
      {hasQuantity && hasMultipleAssignees && (
        <div className="mt-2.5 border-t border-dashed border-foreground/10 pt-2.5">
          <p className="label-mono text-stone-500">
            {fill(copy.assignQuantity, {
              quantity: totalQuantity,
              count: assignedParticipants.length,
            })}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {assignedParticipants.map((p) => (
              <label key={p.id} className="flex items-center gap-1.5">
                <span className="text-xs text-stone-600">{p.name}</span>
                <input
                  type="number"
                  min="0"
                  max={totalQuantity}
                  value={item.participantQuantities[p.id] ?? ""}
                  onChange={(e) => setParticipantQuantity(p.id, parseInt(e.target.value) || 0)}
                  className="input-ink w-14 py-1 text-center text-xs"
                />
              </label>
            ))}
          </div>
          {assignedTotal !== totalQuantity && (
            <p className="label-mono mt-1.5 text-amber-800">
              {fill(copy.assignedOf, { assigned: assignedTotal, quantity: totalQuantity })}
            </p>
          )}
        </div>
      )}
    </li>
  );
}
