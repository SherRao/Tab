"use client";

import { useState } from "react";
import { formatCents } from "@/lib/format";
import { SectionHeading } from "@/components/ui/section-heading";
import {
  PaymentEditor,
  type EditorParticipant,
  type PaymentEditorState,
} from "@/components/payment/payment-editor";
import { Fill } from "@/components/ui/fill";
import { common } from "@/content/en/common";
import { fill } from "@/content/format";
import { event } from "@/content/en/event";
import { payment } from "@/content/en/payment";

const copy = event.payments;

export interface PanelTransfer {
  fromId: number;
  toId: number;
  amountCents: number;
}

export interface PanelPaymentRow {
  id: number;
  fromParticipantId: number;
  toParticipantId: number;
  amountCents: number;
  note: string | null;
  createdAt: Date;
  /** Set only when someone other than the payer recorded the payment. */
  recordedByName: string | null;
  /** Whether the current viewer may edit or delete this payment. */
  editable: boolean;
}

interface PaymentsPanelProps {
  token: string;
  transfers: PanelTransfer[];
  history: PanelPaymentRow[];
  participants: EditorParticipant[];
  nameOf: Map<number, string>;
  /** Senders the viewer may record a payment for (just themselves unless they own the tab). */
  recordableSenderIds: number[];
  /** For each recordable sender, the recipients the viewer may pick. */
  recipientsBySender: Record<number, number[]>;
  /** The viewer's own participant when they may record for it, else null. */
  defaultSenderId: number | null;
  claimHref: string;
  /** Simplified-payments status (and the owner's toggle), rendered under the heading. */
  modeControl?: React.ReactNode;
}

const CLOSED: PaymentEditorState = { open: false };

function formatWhen(d: Date): string {
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function historyMeta(row: PanelPaymentRow): string {
  const date = formatWhen(row.createdAt);
  const name = row.recordedByName;
  if (row.note && name) return fill(copy.recordedByWithNote, { date, note: row.note, name });
  if (row.note) return fill(copy.whenWithNote, { date, note: row.note });
  if (name) return fill(copy.recordedBy, { date, name });
  return date;
}

export function PaymentsPanel({
  token,
  transfers,
  history,
  participants,
  nameOf,
  recordableSenderIds,
  recipientsBySender,
  defaultSenderId,
  claimHref,
  modeControl,
}: PaymentsPanelProps) {
  const [state, setState] = useState<PaymentEditorState>(CLOSED);

  function openFreeForm() {
    setState({ open: true });
  }

  function openMarkAsPaid(transfer: PanelTransfer) {
    setState({
      open: true,
      initialFromId: transfer.fromId,
      initialToId: transfer.toId,
      initialAmountCents: transfer.amountCents,
    });
  }

  function openEdit(row: PanelPaymentRow) {
    setState({
      open: true,
      editingPaymentId: row.id,
      initialFromId: row.fromParticipantId,
      initialToId: row.toParticipantId,
      initialAmountCents: row.amountCents,
      initialNote: row.note,
    });
  }

  const canRecordTransfer = (t: PanelTransfer) =>
    recipientsBySender[t.fromId]?.includes(t.toId) ?? false;

  return (
    <section className="mt-12">
      <SectionHeading>{copy.heading}</SectionHeading>
      {modeControl}

      {transfers.length === 0 ? (
        <div className="receipt-card receipt-lined mt-4 p-8 pb-9 text-center">
          <span className="stamp">{copy.allSettled}</span>
          <p className="mt-3 font-mono text-xs text-stone-400">{copy.nothingToTransfer}</p>
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {transfers.map((t, i) => {
            const iCanPay = canRecordTransfer(t);
            return (
              <li key={i} className="paper-card flex items-center justify-between px-4 py-3">
                <span className="text-sm">
                  <strong>{nameOf.get(t.fromId)}</strong>
                  <span className="mx-2 inline-block -translate-y-[1px] font-mono text-accent">
                    ⟶
                  </span>
                  <strong>{nameOf.get(t.toId)}</strong>
                </span>
                <span className="flex items-center gap-2">
                  <span className="border border-accent-strong/60 px-2 py-0.5 font-mono text-sm font-semibold tabular-nums text-accent-strong">
                    {formatCents(t.amountCents)}
                  </span>
                  {iCanPay && (
                    <button
                      type="button"
                      onClick={() => openMarkAsPaid(t)}
                      className="btn-ghost px-2 py-1 text-xs"
                    >
                      {copy.markAsPaid}
                    </button>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-4">
        <button type="button" onClick={openFreeForm} className="btn-ink px-3 py-1.5 text-sm">
          {payment.recordAPayment}
        </button>
      </div>

      <PaymentEditor
        token={token}
        state={state}
        onClose={() => setState(CLOSED)}
        participants={participants}
        recordableSenderIds={recordableSenderIds}
        recipientsBySender={recipientsBySender}
        defaultSenderId={defaultSenderId}
        claimHref={claimHref}
      />

      {history.length > 0 && (
        <div className="mt-8">
          <h3 className="label-mono text-xs uppercase text-stone-500">{copy.historyHeading}</h3>
          <ul className="mt-3 space-y-2">
            {history.map((row) => {
              return (
                <li
                  key={row.id}
                  className="paper-card flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <span className="flex flex-col text-sm">
                    <span>
                      <Fill
                        template={copy.historyLine}
                        values={{
                          from: <strong>{nameOf.get(row.fromParticipantId)}</strong>,
                          to: <strong>{nameOf.get(row.toParticipantId)}</strong>,
                          amount: (
                            <span className="font-mono tabular-nums">
                              {formatCents(row.amountCents)}
                            </span>
                          ),
                        }}
                      />
                    </span>
                    <span className="font-mono text-[11px] text-stone-400">{historyMeta(row)}</span>
                  </span>
                  {row.editable && (
                    <button
                      type="button"
                      onClick={() => openEdit(row)}
                      className="btn-ghost px-2 py-1 text-xs"
                    >
                      {common.actions.edit}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
