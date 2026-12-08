"use client";

import { useState } from "react";
import { formatCents } from "@/lib/format";
import { SectionCard } from "@/components/ui/section-card";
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
}

interface PaymentsPanelProps {
  token: string;
  transfers: PanelTransfer[];
  history: PanelPaymentRow[];
  participants: EditorParticipant[];
  nameOf: Map<number, string>;
  viewerParticipantId: number | null;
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

export function PaymentsPanel({
  token,
  transfers,
  history,
  participants,
  nameOf,
  viewerParticipantId,
  claimHref,
  modeControl,
}: PaymentsPanelProps) {
  const [state, setState] = useState<PaymentEditorState>(CLOSED);

  const viewerParticipant =
    viewerParticipantId != null
      ? (participants.find((p) => p.id === viewerParticipantId) ?? null)
      : null;
  const otherParticipants = participants.filter((p) => p.id !== viewerParticipantId);

  function openFreeForm() {
    setState({ open: true });
  }

  function openMarkAsPaid(transfer: PanelTransfer) {
    setState({
      open: true,
      initialToId: transfer.toId,
      initialAmountCents: transfer.amountCents,
    });
  }

  function openEdit(row: PanelPaymentRow) {
    setState({
      open: true,
      editingPaymentId: row.id,
      initialToId: row.toParticipantId,
      initialAmountCents: row.amountCents,
      initialNote: row.note,
    });
  }

  const canPayFromRow = (fromId: number) =>
    viewerParticipantId != null && fromId === viewerParticipantId;

  return (
    <SectionCard heading={copy.heading}>
      {modeControl}

      {transfers.length === 0 ? (
        <div className="mt-4 border border-dashed border-foreground/20 px-4 py-8 text-center">
          <span className="stamp">{copy.allSettled}</span>
          <p className="mt-3 font-mono text-xs text-stone-500">{copy.nothingToTransfer}</p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-dashed divide-foreground/10 border-y border-dashed border-foreground/15">
          {transfers.map((t, i) => {
            const iCanPay = canPayFromRow(t.fromId);
            return (
              <li key={i} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <span className="text-sm">
                    <strong>{nameOf.get(t.fromId)}</strong>
                    <span className="mx-2 inline-block -translate-y-[1px] font-mono text-accent">
                      ⟶
                    </span>
                    <strong>{nameOf.get(t.toId)}</strong>
                  </span>
                  <span className="shrink-0 border border-accent-strong/60 px-2 py-0.5 font-mono text-sm font-semibold tabular-nums text-accent-strong">
                    {formatCents(t.amountCents)}
                  </span>
                </div>
                {iCanPay && (
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => openMarkAsPaid(t)}
                      className="btn-ghost px-2 py-1 text-xs"
                    >
                      {copy.markAsPaid}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-4">
        <button type="button" onClick={openFreeForm} className="btn-ink w-full px-3 py-2 text-sm">
          {payment.recordAPayment}
        </button>
      </div>

      <PaymentEditor
        token={token}
        state={state}
        onClose={() => setState(CLOSED)}
        viewerParticipant={viewerParticipant}
        claimHref={claimHref}
        otherParticipants={otherParticipants}
      />

      {history.length > 0 && (
        <div className="mt-6 border-t border-dashed border-foreground/15 pt-5">
          <h3 className="label-mono text-stone-600">{copy.historyHeading}</h3>
          <ul className="mt-3 divide-y divide-dashed divide-foreground/10">
            {history.map((row) => {
              const mine =
                viewerParticipantId != null && row.fromParticipantId === viewerParticipantId;
              return (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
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
                    <span className="font-mono text-[11px] text-stone-500">
                      {row.note
                        ? fill(copy.whenWithNote, {
                            date: formatWhen(row.createdAt),
                            note: row.note,
                          })
                        : formatWhen(row.createdAt)}
                    </span>
                  </span>
                  {mine && (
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
    </SectionCard>
  );
}
