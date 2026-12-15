"use client";

import { useState } from "react";
import type { ReceiptDraft } from "@/lib/receipt-parse";
import { toFixedMoney } from "@/lib/format";
import ExpenseEditor, {
  type EditorGroup,
  type EditorItem,
  type EditorParticipant,
  type ExpenseEditorProps,
} from "./expense-editor";
import { emptyItem } from "./line-item-row";
import ScanReceipt from "./scan-receipt";
import { Notice } from "@/components/ui/notice";
import { expense } from "@/content/en/expense";

const copy = expense.flow;

type Stage = "choose" | "editor";

export interface NewExpenseFlowProps {
  token: string;
  participants: EditorParticipant[];
  /** Starting "Paid by": the signed-in viewer's own participant, when they have one. */
  defaultPayerId?: number;
  groups?: EditorGroup[];
  eventName?: string;
  /** ISO code of the tab's currency. */
  currency: string;
}

export default function NewExpenseFlow({
  token,
  participants,
  defaultPayerId,
  groups = [],
  eventName = "",
  currency,
}: NewExpenseFlowProps) {
  const everyone = participants.map((p) => p.id);
  const blank: NonNullable<ExpenseEditorProps["initial"]> = {
    description: "",
    payerId: defaultPayerId,
    items: [emptyItem()],
    tax: "",
    tip: "",
    total: "",
    splitMode: "itemized",
    selectedParticipantIds: everyone,
  };
  const [initial, setInitial] = useState<ExpenseEditorProps["initial"]>(blank);
  const [stage, setStage] = useState<Stage>("choose");
  const [scanNotice, setScanNotice] = useState<{ ok: boolean; text: string } | null>(null);

  function applyDraft(draft: ReceiptDraft) {
    // Scanned items start shared by everyone, equally; people narrow them down
    // from there rather than assigning every line from scratch.
    const scannedItems: EditorItem[] = draft.items.map((i) => ({
      ...emptyItem(),
      name: i.name,
      amount: toFixedMoney(i.amountCents, currency),
      participantIds: everyone,
    }));
    setInitial({
      ...blank,
      items: scannedItems.length > 0 ? scannedItems : blank.items,
      tax: draft.taxCents ? toFixedMoney(draft.taxCents, currency) : "",
      tip: draft.tipCents ? toFixedMoney(draft.tipCents, currency) : "",
      total: draft.totalCents ? toFixedMoney(draft.totalCents, currency) : "",
    });
    setScanNotice({ ok: draft.usable, text: draft.usable ? copy.scanned : copy.unreadable });
    setStage("editor");
  }

  if (stage === "choose") {
    // The scan card's own "Enter manually" is the way past this step.
    return (
      <ScanReceipt currency={currency} onDone={applyDraft} onCancel={() => setStage("editor")} />
    );
  }

  return (
    <div className="space-y-4">
      {scanNotice && (
        <Notice
          tone={scanNotice.ok ? "success" : "warning"}
          className="flex items-start justify-between gap-3"
        >
          <span>{scanNotice.text}</span>
          <button
            type="button"
            onClick={() => {
              setScanNotice(null);
              setInitial(undefined);
              setStage("choose");
            }}
            className="shrink-0 font-medium underline-offset-4 transition-colors hover:underline"
          >
            {copy.rescan}
          </button>
        </Notice>
      )}
      <ExpenseEditor
        token={token}
        participants={participants}
        groups={groups}
        eventName={eventName}
        currency={currency}
        initial={initial}
      />
    </div>
  );
}
