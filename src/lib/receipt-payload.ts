/**
 * Reads the receipt editor's form into what it saves: amounts in minor units,
 * the split mode it amounts to, the share rows, and anything that stops it
 * from being saved. The share preview and Save both use the result, so what is
 * previewed is what is saved.
 */
import type { ExpensePayload } from "./actions";
import { toCents, toFixedMoney } from "./format";
import {
  checkLeftoverShares,
  checkLineShares,
  checkTotalShares,
  type ShareProblem,
} from "./share-rules";
import { asWhole, kindOf, splitRows, unitsOf, type SplitRow, type SplitValue } from "./split-value";

export interface EditorItem {
  /** Identifies the line while editing; not a database id. */
  id: number;
  name: string;
  amount: string;
  quantity: string;
  split: SplitValue;
}

export interface ReceiptForm {
  items: EditorItem[];
  tax: string;
  tip: string;
  /** What was typed; null while the total follows the lines, tax, and tip. */
  enteredTotal: string | null;
  /** The whole receipt's split, or the leftover's once there are items. */
  overall: SplitValue;
  /** A stored whole split whose items are only listed, until "split by item". */
  listed: boolean;
}

/** `overall`, or a line's index in the form. */
export type SplitScope = "overall" | number;

export type ReceiptProblem =
  | { kind: "amount"; field: "tax" | "tip" | "total" }
  | { kind: "amount"; field: "line"; index: number }
  | { kind: "share_value"; scope: SplitScope; participantId: number }
  | { kind: "units_over"; scope: SplitScope }
  | { kind: "shares"; scope: SplitScope; problem: ShareProblem };

export interface ReceiptContext {
  /** Everyone on the tab, in tab order. */
  peopleIds: number[];
  membersOf: (groupId: number) => number[];
  currency: string;
}

export interface ReadReceipt {
  /** The Total field's text. */
  total: string;
  /**
   * What `overall` divides: the leftover, or the whole total. Zero or less
   * when the items, tax, and tip reach the total; NaN when an amount is unreadable.
   */
  overallCents: number;
  /** The first unreadable amount comes first, then problems with shares. */
  problems: ReceiptProblem[];
  payload: Pick<
    ExpensePayload,
    "taxCents" | "tipCents" | "totalCents" | "splitMode" | "leftover" | "shares"
  > & {
    items: { name: string; amountCents: number; quantity: number }[];
  };
  /** Each payload item's index in the form, since blank lines are dropped. */
  lineIndexes: number[];
}

/** Minor units, or NaN for text that isn't an amount of zero or more. */
function readCents(text: string, currency: string): number {
  const cents = toCents(text, currency);
  return cents < 0 ? NaN : cents;
}

function isBlank(item: EditorItem): boolean {
  return !item.name.trim() && !item.amount.trim();
}

function shareProblem(
  rows: SplitRow[],
  scope: SplitScope,
  check: () => ShareProblem | null,
): ReceiptProblem | null {
  const unreadable = rows.find((row) => Number.isNaN(row.weightValue));
  if (unreadable) {
    return { kind: "share_value", scope, participantId: unreadable.participantId! };
  }
  const problem = check();
  return problem && { kind: "shares", scope, problem };
}

export function readReceipt(form: ReceiptForm, context: ReceiptContext): ReadReceipt {
  const { currency, membersOf, peopleIds } = context;
  const problems: ReceiptProblem[] = [];

  const lines = form.items
    .map((item, index) => ({
      item,
      index,
      cents: readCents(item.amount, currency),
      quantity: Number.parseInt(item.quantity) || 0,
    }))
    .filter(({ item }) => !isBlank(item));
  for (const { index, cents } of lines) {
    if (Number.isNaN(cents)) problems.push({ kind: "amount", field: "line", index });
  }
  const taxCents = readCents(form.tax, currency);
  if (Number.isNaN(taxCents)) problems.push({ kind: "amount", field: "tax" });
  const tipCents = readCents(form.tip, currency);
  if (Number.isNaN(tipCents)) problems.push({ kind: "amount", field: "tip" });

  const listedCents = lines.reduce((sum, { cents }) => sum + (cents || 0), 0) + taxCents + tipCents;
  const total = form.enteredTotal ?? (listedCents > 0 ? toFixedMoney(listedCents, currency) : "");
  const totalCents = readCents(total, currency);
  if (Number.isNaN(totalCents)) problems.push({ kind: "amount", field: "total" });

  const itemized = !form.listed && lines.length > 0;
  const overall = itemized ? form.overall : asWhole(form.overall);
  const overallCents = problems.length > 0 ? NaN : itemized ? totalCents - listedCents : totalCents;

  const overallRows = splitRows(overall, membersOf, { peopleIds, currency });
  const shares: ExpensePayload["shares"] = [...overallRows];
  lines.forEach(({ item, index, cents, quantity }, itemIndex) => {
    // Rows a merely listed item was stored with are kept, but don't count.
    const rows = form.listed
      ? (item.split.stored ?? [])
      : splitRows(item.split, membersOf, { peopleIds, currency, quantity });
    shares.push(...rows.map((row) => ({ ...row, itemIndex })));
    if (form.listed) return;
    if (
      kindOf(item.split) === "units" &&
      Object.values(unitsOf(item.split)).some((units) => units > quantity)
    ) {
      problems.push({ kind: "units_over", scope: index });
      return;
    }
    const problem = shareProblem(rows, index, () =>
      Number.isNaN(cents) ? null : checkLineShares(rows, cents),
    );
    if (problem) problems.push(problem);
  });
  const problem = shareProblem(overallRows, "overall", () => {
    if (Number.isNaN(overallCents)) return null;
    return itemized
      ? checkLeftoverShares(overallRows, overallCents)
      : checkTotalShares(overallRows, overallCents);
  });
  if (problem) problems.push(problem);

  return {
    total,
    overallCents,
    problems,
    payload: {
      taxCents,
      tipCents,
      totalCents,
      splitMode: itemized ? "itemized" : "even",
      leftover: itemized ? (overallRows.length > 0 ? "shares" : "proportional") : undefined,
      items: lines.map(({ item, cents, quantity }) => ({
        name: item.name.trim(),
        amountCents: cents,
        quantity,
      })),
      shares,
    },
    lineIndexes: lines.map(({ index }) => index),
  };
}
