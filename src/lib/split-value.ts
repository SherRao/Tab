/**
 * The editor's one split: who shares an amount and how, for the whole receipt,
 * a line, or an itemized receipt's leftover ("Everything else"). Pure state
 * changes, plus the `expense_shares` rows a split saves. `expense-hydrate.ts`
 * reads those rows back.
 */
import type { WeightType } from "@/db/schema";
import { toBasisPoints, toCents } from "./format";
import { unitShares } from "./item-shares";

/** `amount`: a person left blank takes an equal part of what the others leave. */
export type SplitKind = "equal" | "percent" | "amount" | "units";

/** A share row without its scope; the caller adds the line it belongs to. */
export interface SplitRow {
  participantId?: number;
  groupId?: number;
  weightType: WeightType;
  weightValue: number;
  quantity?: number;
}

export interface SplitValue {
  /**
   * `everyone` is equal shares for everybody on the tab. `proportional`, only
   * for a leftover, follows what each person had and saves no rows. `mixed` is
   * a stored split of fixed amounts with percents of the rest, which the picker
   * can show and keep but not build.
   */
  who: "everyone" | "chosen" | "proportional" | "mixed";
  participantIds: number[];
  groupIds: number[];
  kind: SplitKind;
  /** What was typed for each person, in the unit `kind` calls for. */
  values: Record<number, string>;
  /**
   * The rows this split was loaded with, until someone changes it, so an
   * untouched split is saved as it was. An empty list is a line nobody was
   * assigned to, which stays that way.
   */
  stored?: SplitRow[];
}

export interface SplitContext {
  /** Everyone on the tab, in tab order. */
  peopleIds: number[];
  currency: string;
  /** Units on the line; 0 without a quantity. */
  quantity?: number;
}

const EQUAL = { weightType: "equal", weightValue: 10000 } as const;

export const EVERYONE: SplitValue = {
  who: "everyone",
  participantIds: [],
  groupIds: [],
  kind: "equal",
  values: {},
};

export const PROPORTIONAL: SplitValue = { ...EVERYONE, who: "proportional" };

/** Groups split evenly, so a kind picked before one was added waits until it is cleared. */
export function kindOf(split: SplitValue): SplitKind {
  return split.groupIds.length > 0 ? "equal" : split.kind;
}

/** Whether the shares are anything but equal. */
export function isCustom(split: SplitValue): boolean {
  return split.who === "mixed" || kindOf(split) !== "equal";
}

/** Everyone the split reaches, in tab order; nobody in particular when proportional. */
export function splitPeople(
  split: SplitValue,
  peopleIds: number[],
  membersOf: (groupId: number) => number[],
): number[] {
  if (split.who === "everyone") return peopleIds;
  const reached = new Set([...split.participantIds, ...split.groupIds.flatMap(membersOf)]);
  return peopleIds.filter((id) => reached.has(id));
}

/** Equal shares for exactly the people on the tab are Everyone, and so is an empty choice. */
export function choose(
  split: Pick<SplitValue, "participantIds" | "groupIds" | "kind" | "values">,
  peopleIds: number[],
): SplitValue {
  const { participantIds, groupIds, kind, values } = split;
  if (participantIds.length === 0 && groupIds.length === 0) return EVERYONE;
  const all =
    participantIds.length === peopleIds.length &&
    peopleIds.every((id) => participantIds.includes(id));
  if (all && groupIds.length === 0 && kind === "equal") return EVERYONE;
  return { who: "chosen", participantIds, groupIds, kind, values };
}

/**
 * The split a chip tap changes, when it names people or groups. A `mixed` one
 * can't be rebuilt, so changing who is in it makes the shares equal.
 */
function namedSplit(split: SplitValue): SplitValue | null {
  if (split.who === "chosen") return split;
  return split.who === "mixed" ? { ...split, kind: "equal", values: {} } : null;
}

export function togglePerson(split: SplitValue, id: number, peopleIds: number[]): SplitValue {
  const named = namedSplit(split);
  // Everyone narrows to the one person tapped; so does a split with no names to toggle.
  if (!named) return choose({ ...EVERYONE, participantIds: [id] }, peopleIds);
  const participantIds = named.participantIds.includes(id)
    ? named.participantIds.filter((x) => x !== id)
    : [...named.participantIds, id];
  return choose({ ...named, participantIds }, peopleIds);
}

export function toggleGroup(split: SplitValue, id: number, peopleIds: number[]): SplitValue {
  const base = namedSplit(split) ?? EVERYONE;
  const groupIds = base.groupIds.includes(id)
    ? base.groupIds.filter((x) => x !== id)
    : [...base.groupIds, id];
  return choose({ ...base, groupIds }, peopleIds);
}

/** Everybody on the tab, keeping a custom kind and what was typed for it. */
export function chooseEveryone(split: SplitValue, peopleIds: number[]): SplitValue {
  const kind = split.who === "chosen" ? kindOf(split) : "equal";
  return choose({ participantIds: peopleIds, groupIds: [], kind, values: split.values }, peopleIds);
}

export function setKind(split: SplitValue, kind: SplitKind, peopleIds: number[]): SplitValue {
  const participantIds =
    split.who === "everyone" || split.who === "proportional" ? peopleIds : split.participantIds;
  return choose({ participantIds, groupIds: [], kind, values: {} }, peopleIds);
}

export function setShareValue(split: SplitValue, id: number, value: string): SplitValue {
  const { stored: _, ...rest } = split;
  return { ...rest, values: { ...split.values, [id]: value } };
}

/** Forget a deleted group. */
export function withoutGroup(split: SplitValue, id: number, peopleIds: number[]): SplitValue {
  return split.groupIds.includes(id) ? toggleGroup(split, id, peopleIds) : split;
}

/**
 * The split a receipt's total hands to its leftover when it gets its first
 * item. Saved with nobody in it, it means everyone; a leftover with no rows
 * would mean "in proportion".
 */
export function asLeftover(split: SplitValue): SplitValue {
  return split.stored?.length === 0 ? EVERYONE : split;
}

/** The split a leftover hands back when the last item goes. */
export function asWhole(split: SplitValue): SplitValue {
  return split.who === "proportional" ? EVERYONE : split;
}

/** One typed share as its row; the weight is NaN when it can't be read. */
function typedRow(
  participantId: number,
  kind: "percent" | "amount",
  value: string,
  currency: string,
): SplitRow {
  if (kind === "amount" && value.trim() === "") return { participantId, ...EQUAL };
  const weight = kind === "percent" ? toBasisPoints(value) : toCents(value, currency);
  return { participantId, weightType: kind, weightValue: weight < 0 ? NaN : weight };
}

/** The rows the split saves: the loaded ones while untouched, else built from the choices. */
export function splitRows(
  split: SplitValue,
  membersOf: (groupId: number) => number[],
  { peopleIds, currency, quantity = 0 }: SplitContext,
): SplitRow[] {
  if (split.stored) return split.stored;
  if (split.who === "proportional") return [];
  if (split.who === "everyone")
    return peopleIds.map((participantId) => ({ participantId, ...EQUAL }));

  const kind = kindOf(split);
  if (split.groupIds.length > 0) {
    // Someone picked by name and through a group counts once, through the group.
    const members = new Set(split.groupIds.flatMap(membersOf));
    return [
      ...split.groupIds.map((groupId) => ({ groupId, ...EQUAL })),
      ...split.participantIds
        .filter((id) => !members.has(id))
        .map((participantId) => ({ participantId, ...EQUAL })),
    ];
  }
  if (kind === "percent" || kind === "amount") {
    return split.participantIds.map((id) => typedRow(id, kind, split.values[id] ?? "", currency));
  }
  const byUnits =
    kind === "units" ? unitShares(split.participantIds, unitsOf(split), quantity) : null;
  return byUnits ?? split.participantIds.map((participantId) => ({ participantId, ...EQUAL }));
}

/** Typed units as whole numbers, by person. */
export function unitsOf(split: SplitValue): Record<number, number> {
  return Object.fromEntries(
    split.participantIds.map((id) => [id, Number.parseInt(split.values[id] ?? "") || 0]),
  );
}
