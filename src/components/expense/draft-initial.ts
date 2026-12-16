import { toFixedMoney } from "@/lib/format";
import type { ReceiptDraft } from "@/lib/receipt-draft";
import type { ExpenseEditorProps } from "./expense-editor";
import { emptyItem } from "./line-item-row";

export type EditorInitial = NonNullable<ExpenseEditorProps["initial"]>;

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
    items:
      draft.items.length > 0
        ? draft.items.map((item) => ({
            ...emptyItem(),
            name: item.name,
            amount: money(item.amountCents),
            // Everyone shares each line at first; people narrow them down from there.
            participantIds: blank.selectedParticipantIds,
            quantity: item.quantity ? String(item.quantity) : "",
          }))
        : blank.items,
    tax: money(draft.taxCents),
    tip: money(draft.tipCents),
    total: money(draft.totalCents),
  };
}
