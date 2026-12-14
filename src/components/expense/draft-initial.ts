import { toFixedMoney } from "@/lib/format";
import type { ReceiptDraft } from "@/lib/receipt-draft";
import type { ExpenseEditorProps } from "./expense-editor";

/** The editor's starting form for a scanned receipt. The payer is left for a person to choose. */
export function editorInitialFromDraft(
  draft: ReceiptDraft,
  participantIds: number[],
  currency: string,
): NonNullable<ExpenseEditorProps["initial"]> {
  const money = (cents: number) => (cents ? toFixedMoney(cents, currency) : "");
  return {
    description: draft.merchant,
    payerId: undefined,
    items:
      draft.items.length > 0
        ? draft.items.map((item) => ({
            name: item.name,
            amount: money(item.amountCents),
            // Everyone shares each line at first; people narrow them down from there.
            participantIds,
            quantity: item.quantity ? String(item.quantity) : "",
            participantQuantities: {},
          }))
        : [{ name: "", amount: "", participantIds: [], quantity: "", participantQuantities: {} }],
    tax: money(draft.taxCents),
    tip: money(draft.tipCents),
    total: money(draft.totalCents),
    splitMode: "itemized",
    selectedParticipantIds: participantIds,
  };
}
