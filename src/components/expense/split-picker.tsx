"use client";

import { useId } from "react";
import { ChipToggleGroup } from "@/components/ui/chip-toggle-group";
import { ErrorNote } from "@/components/ui/error-note";
import { MoneyInput } from "@/components/ui/money-input";
import { Notice } from "@/components/ui/notice";
import { common } from "@/content/en/common";
import { expense } from "@/content/en/expense";
import { fill, fillPlural } from "@/content/format";
import { currencySymbol, formatCents } from "@/lib/format";
import {
  chooseEveryone,
  kindOf,
  PROPORTIONAL,
  setKind,
  setShareValue,
  splitPeople,
  toggleGroup,
  togglePerson,
  unitsOf,
  type SplitKind,
  type SplitValue,
} from "@/lib/split-value";
import type { TabPerson } from "@/lib/tab-people";
import { GroupPillRow, type EditorGroup } from "./group-pill-row";

const copy = expense.splitPicker;
const CHIP = "chip px-3 py-1.5 text-xs";

/**
 * The one split picker: who shares an amount (everyone, people, groups) and
 * how (equal, percent, fixed amounts, and units on a line that has them). Used
 * for the whole receipt, each line, and Everything else.
 */
export function SplitPicker({
  split,
  onChange,
  people,
  groups,
  currency,
  quantity = 0,
  allowProportional = false,
  sharesCents,
  issue,
  onEditGroup,
  onNewGroup,
}: {
  split: SplitValue;
  onChange: (split: SplitValue) => void;
  people: TabPerson[];
  groups: EditorGroup[];
  currency: string;
  /** Units on the line; 0 when it has no quantity, or isn't a line. */
  quantity?: number;
  /** Offer "In proportion", for an itemized receipt's leftover. */
  allowProportional?: boolean;
  /** Cents each person bears of this amount; undefined while it can't be worked out. */
  sharesCents: Map<number, number> | undefined;
  /** Why this split can't be saved. */
  issue: string | null;
  onEditGroup: (groupId: number) => void;
  onNewGroup: () => void;
}) {
  const id = useId();
  const peopleIds = people.map((p) => p.id);
  const membersOf = (groupId: number) => groups.find((g) => g.id === groupId)?.memberIds ?? [];
  const reached = splitPeople(split, peopleIds, membersOf);
  const kind = kindOf(split);
  const usingGroups = split.groupIds.length > 0;
  const namesPeople = split.who === "chosen" || split.who === "mixed";
  const allChosen =
    split.who === "everyone" ||
    (split.who === "chosen" && !usingGroups && reached.length === people.length);

  const kinds: SplitKind[] = ["equal", "percent", "amount"];
  if (quantity > 1 || kind === "units") kinds.push("units");
  const assigned = Object.values(unitsOf(split)).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-3">
      <div role="group" aria-label={copy.people}>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            aria-pressed={allChosen}
            onClick={() => onChange(chooseEveryone(split, peopleIds))}
            className={CHIP}
          >
            {common.actions.everyone}
          </button>
          {allowProportional && (
            <button
              type="button"
              aria-pressed={split.who === "proportional"}
              onClick={() => onChange(PROPORTIONAL)}
              className={CHIP}
            >
              {copy.proportional}
            </button>
          )}
          <ChipToggleGroup
            participants={people}
            selectedIds={namesPeople ? split.participantIds : []}
            lockedIds={split.groupIds.flatMap(membersOf)}
            onToggle={(personId) => onChange(togglePerson(split, personId, peopleIds))}
          />
        </div>
        <GroupPillRow
          groups={groups}
          selectedGroupIds={split.groupIds}
          onToggle={(groupId) => onChange(toggleGroup(split, groupId, peopleIds))}
          onEdit={onEditGroup}
          onNew={onNewGroup}
        />
      </div>

      {usingGroups && split.who !== "mixed" ? (
        <Notice tone="neutral">{fillPlural(reached.length, copy.groupNote)}</Notice>
      ) : (
        <div role="group" aria-label={copy.how} className="flex flex-wrap gap-1.5">
          {kinds.map((k) => {
            const on = kind === k && split.who !== "proportional" && split.who !== "mixed";
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                aria-label={k === "amount" ? copy.amountLabel : undefined}
                onClick={() => {
                  // Tapping the kind already in use would only clear what was typed.
                  if (!on) onChange(setKind(split, k, peopleIds));
                }}
                className={CHIP}
              >
                {k === "amount" ? currencySymbol(currency) : copy.kinds[k]}
              </button>
            );
          })}
        </div>
      )}

      {split.who === "proportional" && (
        <p className="label-mono text-stone-500">{copy.proportionalNote}</p>
      )}
      {split.who === "mixed" && <Notice tone="neutral">{copy.mixedNote}</Notice>}

      {split.who === "chosen" && kind !== "equal" && (
        <ul className="space-y-2">
          {people
            .filter((p) => reached.includes(p.id))
            .map((p) => {
              const cents = sharesCents?.get(p.id);
              const value = split.values[p.id] ?? "";
              const setValue = (next: string) => onChange(setShareValue(split, p.id, next));
              const label = fill(copy.shareOf, { name: p.name });
              return (
                <li
                  key={p.id}
                  // Narrower on phones, so the name isn't cut to a few letters.
                  className={`grid items-center gap-2 text-sm sm:grid-cols-[minmax(0,1fr)_7.5rem_5.5rem] ${
                    kind === "amount"
                      ? "grid-cols-[minmax(0,1fr)_7rem_5rem]"
                      : "grid-cols-[minmax(0,1fr)_5rem_5rem]"
                  }`}
                >
                  <span className="truncate">{p.name}</span>
                  {kind === "amount" ? (
                    <MoneyInput
                      value={value}
                      onChange={setValue}
                      currency={currency}
                      ariaLabel={label}
                      placeholder={copy.theRest}
                      wrapperClassName="relative"
                      symbolAt="left-3"
                      className="py-1.5 pr-2 text-xs"
                    />
                  ) : (
                    <input
                      value={value}
                      onChange={(e) => {
                        if (kind === "units" && !/^\d*$/.test(e.target.value)) return;
                        setValue(e.target.value);
                      }}
                      inputMode={kind === "units" ? "numeric" : "decimal"}
                      placeholder="0"
                      aria-label={label}
                      aria-describedby={kind === "units" ? `${id}-units` : undefined}
                      className="input-ink py-1.5 text-right font-mono text-xs tabular-nums"
                    />
                  )}
                  <span className="text-right font-mono text-xs text-stone-500 tabular-nums">
                    {cents == null ? expense.summary.unknown : formatCents(cents, currency)}
                  </span>
                </li>
              );
            })}
        </ul>
      )}
      {split.who === "chosen" && kind === "units" && (
        <p
          id={`${id}-units`}
          className={`label-mono ${assigned === quantity ? "text-stone-500" : "text-amber-800"}`}
        >
          {fill(copy.unitsAssigned, { assigned, quantity })}
        </p>
      )}
      {issue && <ErrorNote variant="form">{issue}</ErrorNote>}
    </div>
  );
}
