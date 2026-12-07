"use client";

import { useState } from "react";
import type { ReceiptDraft } from "@/lib/receipt-parse";
import { toFixedMoney } from "@/lib/format";
import type { EditorItem } from "./expense-editor";
import ExpenseEditor, { type EditorParticipant, type EditorGroup } from "./expense-editor";
import ScanReceipt, { type ScanOutcome } from "./scan-receipt";
import { expense } from "@/content/en/expense";

const copy = expense.flow;

type Stage = "choose" | "editor";

export interface NewExpenseFlowProps {
  token: string;
  participants: EditorParticipant[];
  groups?: EditorGroup[];
  eventName?: string;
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
  const [stage, setStage] = useState<Stage>("choose");
  const [scanNotice, setScanNotice] = useState<string | null>(null);

  function applyDraft(
    draft: ReceiptDraft,
    outcome: Exclude<ScanOutcome, { status: "error" }>["status"],
  ) {
    // Scanned items start shared by everyone, equally; people narrow them down
    // from there rather than assigning every line from scratch.
    const everyone = participants.map((p) => p.id);
    const scannedItems: EditorItem[] = draft.items.map((i) => ({
      name: i.name,
      amount: toFixedMoney(i.amountCents),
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
      tax: draft.taxCents ? toFixedMoney(draft.taxCents) : "",
      tip: draft.tipCents ? toFixedMoney(draft.tipCents) : "",
      total: draft.totalCents ? toFixedMoney(draft.totalCents) : "",
      splitMode: "itemized",
      selectedParticipantIds: participants.map((p) => p.id),
    });
    setScanNotice(outcome === "success" ? copy.scanned : copy.unreadable);
    setStage("editor");
  }

  function handleOutcome(outcome: ScanOutcome) {
    if (outcome.status === "error") return;
    applyDraft(outcome.draft, outcome.status);
  }

  if (stage === "choose") {
    return (
      <div className="space-y-4">
        <ScanReceipt onDone={handleOutcome} onCancel={() => setStage("editor")} />
        <button type="button" onClick={() => setStage("editor")} className="btn-ghost w-full">
          {copy.skipScan}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {scanNotice && (
        <div className="flex items-start justify-between gap-3 border border-accent/40 bg-accent/10 px-4 py-3 font-mono text-xs text-accent-strong">
          <span>✓ {scanNotice}</span>
          <button
            type="button"
            onClick={() => {
              setScanNotice(null);
              setInitial(undefined);
              setStage("choose");
            }}
            className="shrink-0 px-2 py-0.5 font-semibold uppercase transition hover:underline"
          >
            {copy.rescan}
          </button>
        </div>
      )}
      <ExpenseEditor
        token={token}
        participants={participants}
        groups={groups}
        eventName={eventName}
        initial={initial}
      />
    </div>
  );
}
