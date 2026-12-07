import type { SplitMode } from "@/lib/ledger";
import { fill } from "@/content/format";
import { event } from "@/content/en/event";
import { expense } from "@/content/en/expense";

/** "By items", or "As a total · Equal|Custom" for receipts split as a total. */
export function splitModeLabel(mode: SplitMode, customWeights: boolean): string {
  if (mode === "itemized") return expense.splitModes.itemized.label;
  const { weighted, weightings } = event.receipts;
  return fill(weighted, {
    mode: expense.splitModes.even.label,
    weighting: customWeights ? weightings.custom : weightings.equal,
  });
}
