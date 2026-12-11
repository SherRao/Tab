"use client";

import { useState } from "react";
import type { ReceiptDraft } from "@/lib/receipt-parse";
import { currencyDecimals } from "@/lib/currency";
import { toFixedMoney } from "@/lib/format";
import type { EditorItem } from "./expense-editor";
import ExpenseEditor, { type EditorParticipant, type EditorGroup } from "./expense-editor";
import ScanReceipt, { type ScanOutcome } from "./scan-receipt";
import { Notice } from "@/components/ui/notice";
import { expense } from "@/content/en/expense";

const copy = expense.flow;

type Stage = "choose" | "editor";

export interface NewExpenseFlowProps {
  token: string;
  participants: EditorParticipant[];
  groups?: EditorGroup[];
  eventName?: string;
  /** ISO code of the tab's currency. */
  currency: string;
  editorInitial?: {
    description: string;
    payerId: number | undefined;
    items: EditorItem[];
    tax: string;
    tip: string;
    total: string;
    splitMode: "itemized" | "even";
    selectedParticipantIds: number[];
  };
}

export default function NewExpenseFlow({
  token,
  participants,
  groups = [],
  eventName = "",
  currency,
  editorInitial,
}: NewExpenseFlowProps) {
  const [initial, setInitial] = useState<Parameters<typeof ExpenseEditor>[0]["initial"]>(
    editorInitial ?? {
      description: "",
      payerId: undefined,
      items: [
        { name: "", amount: "", participantIds: [], quantity: "", participantQuantities: {} },
      ],
      tax: "",
      tip: "",
      total: "",
      splitMode: "itemized",
      selectedParticipantIds: participants.map((p) => p.id),
    },
  );
  // The scanner reads two-decimal prices only (×100), so other currencies skip it.
  const [stage, setStage] = useState<Stage>(currencyDecimals(currency) === 2 ? "choose" : "editor");
  const [scanNotice, setScanNotice] = useState<{ ok: boolean; text: string } | null>(null);

  function applyDraft(
    draft: ReceiptDraft,
    outcome: Exclude<ScanOutcome, { status: "error" }>["status"],
  ) {
    // Scanned items start shared by everyone, equally; people narrow them down
    // from there rather than assigning every line from scratch.
    const everyone = participants.map((p) => p.id);
    const scannedItems: EditorItem[] = draft.items.map((i) => ({
      name: i.name,
      amount: toFixedMoney(i.amountCents, currency),
      participantIds: everyone,
      quantity: "",
      participantQuantities: {},
    }));
    setInitial({
      description: "",
      payerId: undefined,
      items:
        scannedItems.length > 0
          ? scannedItems
          : [{ name: "", amount: "", participantIds: [], quantity: "", participantQuantities: {} }],
      tax: draft.taxCents ? toFixedMoney(draft.taxCents, currency) : "",
      tip: draft.tipCents ? toFixedMoney(draft.tipCents, currency) : "",
      total: draft.totalCents ? toFixedMoney(draft.totalCents, currency) : "",
      splitMode: "itemized",
      selectedParticipantIds: participants.map((p) => p.id),
    });
    setScanNotice(
      outcome === "success"
        ? { ok: true, text: copy.scanned }
        : { ok: false, text: copy.unreadable },
    );
    setStage("editor");
  }

  function handleOutcome(outcome: ScanOutcome) {
    if (outcome.status === "error") return;
    applyDraft(outcome.draft, outcome.status);
  }

  if (stage === "choose") {
    // The scan card's own "Enter manually" is the way past this step.
    return <ScanReceipt onDone={handleOutcome} onCancel={() => setStage("editor")} />;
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
