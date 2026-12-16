"use client";

import { useState } from "react";
import type { Transfer } from "@/lib/ledger";
import {
  PaymentEditor,
  type PaymentEditorSetup,
  type PaymentEditorState,
} from "@/components/payment/payment-editor";
import { event } from "@/content/en/event";

const CLOSED: PaymentEditorState = { open: false };

/** Opens the payment editor filled in with one suggested transfer. */
export function MarkAsPaidButton({
  transfer,
  ...editor
}: { transfer: Transfer } & PaymentEditorSetup) {
  const [state, setState] = useState<PaymentEditorState>(CLOSED);

  return (
    <>
      <button
        type="button"
        onClick={() =>
          setState({
            open: true,
            initialFromId: transfer.fromId,
            initialToId: transfer.toId,
            initialAmountCents: transfer.amountCents,
          })
        }
        className="btn-ghost btn-sm"
      >
        {event.payments.markAsPaid}
      </button>
      <PaymentEditor {...editor} state={state} onClose={() => setState(CLOSED)} />
    </>
  );
}
