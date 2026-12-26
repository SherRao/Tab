import { toFixedMoney } from "@/lib/format";
import type { ReceiptDraft } from "@/lib/receipt-draft";
import { EVERYONE } from "@/lib/split-value";
import type { ExpenseEditorProps } from "./expense-editor";

export type EditorInitial = ExpenseEditorProps["initial"];

/**
 * The editor's starting form for a scanned receipt, laid over the `blank` one,
 * which keeps its default payer.
 */
export function editorInitialFromDraft(
  draft: ReceiptDraft,
  blank: EditorInitial,
  currency: string,
): EditorInitial {
  const money = (cents: number) => (cents ? toFixedMoney(cents, currency) : "");
  return {
    ...blank,
    description: draft.merchant,
    occurredOn: draft.occurredOn,
    occurredTime: draft.occurredTime,
    // Everyone shares each line at first; people narrow them down from there.
    items: draft.items.map((item, id) => ({
      id,
      name: item.name,
      amount: money(item.amountCents),
      quantity: item.quantity ? String(item.quantity) : "",
      split: EVERYONE,
    })),
    tax: money(draft.taxCents),
    tip: money(draft.tipCents),
    total: money(draft.totalCents),
  };
}
