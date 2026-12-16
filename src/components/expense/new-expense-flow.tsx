"use client";

import { useState } from "react";
import type { ReceiptDraft } from "@/lib/receipt-draft";
import { editorInitialFromDraft } from "./draft-initial";
import ExpenseEditor, {
  type EditorGroup,
  type EditorParticipant,
  type ExpenseEditorProps,
} from "./expense-editor";
import { emptyItem } from "./line-item-row";
import ScanReceipt from "./scan-receipt";
import { Notice } from "@/components/ui/notice";
import { expense } from "@/content/en/expense";

const copy = expense.flow;

export interface NewExpenseFlowProps {
  token: string;
  participants: EditorParticipant[];
  /** Starting "Paid by": the signed-in viewer's own participant, when they have one. */
  defaultPayerId?: number;
  groups?: EditorGroup[];
  eventName?: string;
  /** ISO code of the tab's currency. */
  currency: string;
  /** Whether this deployment can read receipts; without it the flow is the editor alone. */
  scanEnabled: boolean;
}

export default function NewExpenseFlow({
  token,
  participants,
  defaultPayerId,
  groups = [],
  eventName = "",
  currency,
  scanEnabled,
}: NewExpenseFlowProps) {
  const blank: NonNullable<ExpenseEditorProps["initial"]> = {
    description: "",
    payerId: defaultPayerId,
    items: [emptyItem()],
    tax: "",
    tip: "",
    total: "",
    splitMode: "itemized",
    selectedParticipantIds: participants.map((p) => p.id),
  };
  const [stage, setStage] = useState<"scan" | "editor">(scanEnabled ? "scan" : "editor");
  const [initial, setInitial] = useState(blank);
  const [scanNotice, setScanNotice] = useState<{ ok: boolean; text: string } | null>(null);

  function handleScanned(draft: ReceiptDraft) {
    setInitial(editorInitialFromDraft(draft, blank, currency));
    setScanNotice(
      draft.usable ? { ok: true, text: copy.scanned } : { ok: false, text: copy.unreadable },
    );
    setStage("editor");
  }

  if (stage === "scan") {
    // The scan card's own "Enter manually" is the way past this step.
    return (
      <ScanReceipt
        token={token}
        currency={currency}
        onScanned={handleScanned}
        onCancel={() => setStage("editor")}
      />
    );
  }

  return (
    <div className="space-y-4">
      {scanNotice && (
        <Notice
          tone={scanNotice.ok ? "success" : "warning"}
          role="status"
          className="flex items-start justify-between gap-3"
        >
          <span>{scanNotice.text}</span>
          <button
            type="button"
            onClick={() => {
              setScanNotice(null);
              setInitial(blank);
              setStage("scan");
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
