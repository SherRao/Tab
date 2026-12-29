"use client";

import { useState } from "react";
import { formatCents } from "@/lib/format";
import type { Transfer } from "@/lib/ledger";
import type { PaymentHandle } from "@/lib/payment-handle-rules";
import { formatTimestampDay } from "@/lib/timestamps";
import { useViewerTimeZone } from "@/lib/use-viewer-time-zone";
import type { AvatarSource } from "@/lib/avatars";
import { PaymentHandles } from "@/components/event/payment-handles";
import { PersonName } from "@/components/event/person-name";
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

interface PanelPaymentRow {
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
  transfers: Transfer[];
  history: PanelPaymentRow[];
  participants: EditorParticipant[];
  nameOf: Map<number, string>;
  /** Pictures by participant id, shown beside each name. */
  avatarOf: Map<number, AvatarSource>;
  viewerParticipantId: number | null;
  /** Payment handles by participant id, only of the people the viewer pays. */
  handlesOf: Map<number, PaymentHandle[]>;
  /** Senders the viewer may record a payment for (just themselves unless they own the tab). */
  recordableSenderIds: number[];
  /** For each recordable sender, the recipients the viewer may pick. */
  recipientsBySender: Record<number, number[]>;
  /** The viewer's own participant when they may record for it, else null. */
  defaultSenderId: number | null;
  claimHref: string;
  /** Simplified-payments status (and the owner's toggle), rendered above the suggestions. */
  modeControl?: React.ReactNode;
  /** ISO code of the tab's currency; every amount here is in its minor unit. */
  currency: string;
  /** A draft suggests nothing and records nothing new; history stays. */
  draft?: boolean;
  /** So does a settled tab. */
  settled?: boolean;
}

const CLOSED: PaymentEditorState = { open: false };

function historyMeta(row: PanelPaymentRow, timeZone: string): string {
  const date = formatTimestampDay(row.createdAt, timeZone);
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
  avatarOf,
  viewerParticipantId,
  handlesOf,
  recordableSenderIds,
  recipientsBySender,
  defaultSenderId,
  claimHref,
  modeControl,
  currency,
  draft = false,
  settled = false,
}: PaymentsPanelProps) {
  const [state, setState] = useState<PaymentEditorState>(CLOSED);
  const timeZone = useViewerTimeZone();

  function openMarkAsPaid(transfer: Transfer) {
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

  return (
    <>
      {modeControl}

      {draft || settled ? (
        <p className="mt-4 rounded-md border border-dashed border-foreground/20 px-4 py-8 text-center text-sm text-stone-500">
          {settled ? copy.settled : copy.draft}
        </p>
      ) : transfers.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed border-foreground/20 px-4 py-8 text-center">
          <span className="stamp">{copy.allSettled}</span>
          <p className="mt-3 text-sm text-stone-500">{copy.nothingToTransfer}</p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-dashed divide-foreground/10 border-y border-dashed border-foreground/15">
          {transfers.map((t, i) => {
            const iCanPay = recipientsBySender[t.fromId]?.includes(t.toId);
            return (
              <li key={i} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <span className="flex flex-wrap items-center gap-y-1 text-sm">
                    <PersonName name={nameOf.get(t.fromId)} avatar={avatarOf.get(t.fromId)} />
                    <span aria-hidden="true" className="mx-2 text-stone-400">
                      →
                    </span>
                    <PersonName name={nameOf.get(t.toId)} avatar={avatarOf.get(t.toId)} />
                  </span>
                  <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">
                    {formatCents(t.amountCents, currency)}
                  </span>
                </div>
                {t.fromId === viewerParticipantId && (
                  <PaymentHandles handles={handlesOf.get(t.toId)} />
                )}
                {iCanPay && (
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => openMarkAsPaid(t)}
                      className="btn-ghost btn-sm"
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

      {/* Always rendered: the editor opens as a modal, so the card never reflows. */}
      {!draft && !settled && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setState({ open: true })}
            className="btn-ghost w-full py-2.5"
          >
            {payment.recordAPayment}
          </button>
        </div>
      )}

      <PaymentEditor
        token={token}
        state={state}
        onClose={() => setState(CLOSED)}
        participants={participants}
        recordableSenderIds={recordableSenderIds}
        recipientsBySender={recipientsBySender}
        defaultSenderId={defaultSenderId}
        claimHref={claimHref}
        currency={currency}
      />

      {history.length > 0 && (
        <div className="mt-6 border-t border-dashed border-foreground/15 pt-5">
          <h3 className="label-mono text-stone-600">{copy.historyHeading}</h3>
          <ul className="mt-3 divide-y divide-dashed divide-foreground/10">
            {history.map((row) => (
              <li
                key={row.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-3"
              >
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
                  <Fill
                    template={copy.historyLine}
                    values={{
                      from: (
                        <PersonName
                          name={nameOf.get(row.fromParticipantId)}
                          avatar={avatarOf.get(row.fromParticipantId)}
                        />
                      ),
                      to: (
                        <PersonName
                          name={nameOf.get(row.toParticipantId)}
                          avatar={avatarOf.get(row.toParticipantId)}
                        />
                      ),
                    }}
                  />
                </span>
                <span className="text-right font-mono text-sm tabular-nums">
                  {formatCents(row.amountCents, currency)}
                </span>
                <span className="font-mono text-xs text-stone-500">
                  {historyMeta(row, timeZone)}
                </span>
                {row.editable ? (
                  <button
                    type="button"
                    onClick={() => openEdit(row)}
                    className="btn-ghost btn-sm justify-self-end"
                  >
                    {common.actions.edit}
                  </button>
                ) : (
                  <span />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
