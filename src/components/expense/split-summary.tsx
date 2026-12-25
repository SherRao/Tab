import { PersonChip } from "@/components/ui/person-chip";
import { common } from "@/content/en/common";
import { expense } from "@/content/en/expense";
import { isCustom, kindOf, splitPeople, type SplitValue } from "@/lib/split-value";
import type { TabPerson } from "@/lib/tab-people";

const copy = expense.splitPicker;

/** Who a split is for, in one line: "Everyone", or each name on its color. */
export function SplitSummary({
  split,
  people,
  membersOf,
  outlined = false,
}: {
  split: SplitValue;
  people: TabPerson[];
  membersOf: (groupId: number) => number[];
  /** Outline the chips, on a background that may be one person's own color. */
  outlined?: boolean;
}) {
  if (split.who === "everyone") return common.actions.everyone;
  if (split.who === "proportional") return copy.proportional;
  const ids = splitPeople(
    split,
    people.map((p) => p.id),
    membersOf,
  );
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {people
        .filter((p) => ids.includes(p.id))
        .map((p, i) => (
          <span key={p.id}>
            {/* Read as a list; the chips' gaps separate them on screen. */}
            {i > 0 && <span className="sr-only">, </span>}
            <PersonChip
              name={p.name}
              color={p.color}
              className={outlined ? "ring-1 ring-foreground/20 ring-inset" : ""}
            />
          </span>
        ))}
      {isCustom(split) && <span>{kindOf(split) === "units" ? copy.byUnits : copy.custom}</span>}
    </span>
  );
}
