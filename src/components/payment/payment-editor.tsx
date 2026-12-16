"use client";

import { useId, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { MoneyInput } from "@/components/ui/money-input";
import { ErrorNote } from "@/components/ui/error-note";
import { Modal } from "@/components/ui/modal";
import { formatCents, toCents, toFixedMoney } from "@/lib/format";
import { fill } from "@/content/format";
import { actionErrorMessage, type ActionResult } from "@/lib/action-errors";
import { createPaymentAction, deletePaymentAction, updatePaymentAction } from "@/lib/actions";
import { common } from "@/content/en/common";
import { payment as copy } from "@/content/en/payment";

// Mirrors the server-side cap in actions.ts; if this ever drifts, the server rejects long notes.
const MAX_NOTE_LEN = 200;

export interface EditorParticipant {
  id: number;
  displayName: string;
}

export interface PaymentEditorState {
  open: boolean;
  editingPaymentId?: number;
  initialFromId?: number;
  initialToId?: number;
  initialAmountCents?: number;
  initialNote?: string | null;
}

interface PaymentEditorProps {
  token: string;
  state: PaymentEditorState;
  onClose: () => void;
  participants: EditorParticipant[];
  /** Senders the viewer may record for; empty means they need to sign in or claim. */
  recordableSenderIds: number[];
  recipientsBySender: Record<number, number[]>;
  /** Pre-selected sender for a new payment (the viewer's own participant, if any). */
  defaultSenderId: number | null;
  claimHref: string;
  /** ISO code of the tab's currency; the amount is in its minor unit. */
  currency: string;
}

/** What every control that opens the editor passes it, besides its open state. */
export type PaymentEditorSetup = Omit<PaymentEditorProps, "state" | "onClose">;

/**
 * Identifies what the form was opened for, so opening a different payment or
 * transfer resets it. It reads only the opening values, so re-renders and
 * typing never reset the form.
 */
export function editorKey(state: PaymentEditorState): string {
  if (state.editingPaymentId != null) return `edit:${state.editingPaymentId}`;
  return `new:${state.initialFromId ?? ""}:${state.initialToId ?? ""}:${state.initialAmountCents ?? ""}`;
}

export function PaymentEditor(props: PaymentEditorProps) {
  if (!props.state.open) return null;
  return <PaymentEditorOpen key={editorKey(props.state)} {...props} />;
}

function PaymentEditorOpen({
  token,
  state,
  onClose,
  participants,
  recordableSenderIds,
  recipientsBySender,
  defaultSenderId,
  claimHref,
  currency,
}: PaymentEditorProps) {
  const [fromId, setFromId] = useState<number | null>(
    state.initialFromId ?? defaultSenderId ?? recordableSenderIds[0] ?? null,
  );
  const [toId, setToId] = useState<number | null>(state.initialToId ?? null);
  const [amount, setAmount] = useState<string>(
    state.initialAmountCents != null ? toFixedMoney(state.initialAmountCents, currency) : "",
  );
  const [note, setNote] = useState<string>(state.initialNote ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const titleId = useId();

  const isEditing = state.editingPaymentId != null;
  const nameOf = (id: number | null) => participants.find((p) => p.id === id)?.displayName ?? "";
  const senders = participants.filter((p) => recordableSenderIds.includes(p.id));
  const allowedTo =
    fromId == null
      ? []
      : (recipientsBySender[fromId] ?? participants.map((p) => p.id).filter((id) => id !== fromId));
  const recipients = participants.filter((p) => allowedTo.includes(p.id));

  function changeSender(id: number | null) {
    setFromId(id);
    if (id == null || !(recipientsBySender[id] ?? []).includes(toId ?? -1)) setToId(null);
  }

  if (!isEditing && recordableSenderIds.length === 0) {
    return (
      <Modal titleId={titleId} onClose={onClose}>
        <h3 id={titleId} className="text-sm font-medium">
          {copy.recordAPayment}
        </h3>
        <p className="mt-3 text-sm leading-relaxed text-stone-600">{copy.needsClaim}</p>
        <div className="mt-4 flex gap-2">
          <a href={claimHref} className="btn-ink btn-sm">
            {common.nav.signIn}
          </a>
          <button type="button" onClick={onClose} className="btn-ghost btn-sm">
            {common.actions.close}
          </button>
        </div>
      </Modal>
    );
  }

  /** Run a payment write, then close the editor or show why it failed. */
  function write(action: () => Promise<ActionResult>) {
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) onClose();
        else setError(actionErrorMessage(result.code, currency));
      } catch (e) {
        unstable_rethrow(e);
        setError(common.errors.generic);
      }
    });
  }

  function submit() {
    setError(null);
    const cents = toCents(amount, currency);
    if (!Number.isFinite(cents) || cents <= 0) {
      setError(fill(copy.errors.amount, { zero: formatCents(0, currency) }));
      return;
    }
    if (fromId == null) {
      setError(copy.errors.sender);
      return;
    }
    if (toId == null) {
      setError(copy.errors.recipient);
      return;
    }
    const details = { toParticipantId: toId, amountCents: cents, note: note.trim() || null };
    write(() =>
      isEditing
        ? updatePaymentAction(token, state.editingPaymentId!, details)
        : createPaymentAction(token, { fromParticipantId: fromId, ...details }),
    );
  }

  function remove() {
    if (!isEditing) return;
    if (!confirm(copy.deleteConfirm)) return;
    setError(null);
    write(() => deletePaymentAction(token, state.editingPaymentId!));
  }

  return (
    <Modal titleId={titleId} onClose={onClose}>
      <div className="mb-4 flex items-center justify-between">
        <h3 id={titleId} className="text-lg font-medium">
          {isEditing ? copy.editPayment : copy.recordAPayment}
        </h3>
        <button type="button" onClick={onClose} className="btn-ghost btn-sm" disabled={pending}>
          {common.actions.cancel}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3">
        <label className="block">
          <span className="label-mono text-stone-500">{copy.fields.from}</span>
          {!isEditing && senders.length > 1 ? (
            <select
              value={fromId ?? ""}
              onChange={(e) => changeSender(e.target.value ? Number(e.target.value) : null)}
              className="input-ink mt-1.5"
              aria-label={copy.fields.senderLabel}
            >
              <option value="">{copy.fields.pickPerson}</option>
              {senders.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName}
                </option>
              ))}
            </select>
          ) : (
            <div className="input-ink mt-1.5 bg-stone-50 text-stone-700">{nameOf(fromId)}</div>
          )}
        </label>

        <label className="block">
          <span className="label-mono text-stone-500">{copy.fields.to}</span>
          <select
            value={toId ?? ""}
            onChange={(e) => setToId(e.target.value ? Number(e.target.value) : null)}
            className="input-ink mt-1.5"
            aria-label={copy.fields.recipientLabel}
          >
            <option value="">{copy.fields.pickPerson}</option>
            {recipients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.displayName}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="label-mono text-stone-500">{copy.fields.amount}</span>
          <MoneyInput
            value={amount}
            onChange={setAmount}
            currency={currency}
            ariaLabel={copy.fields.amount}
          />
        </label>

        <label className="block">
          <span className="label-mono text-stone-500">{copy.fields.note}</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={copy.fields.notePlaceholder}
            maxLength={MAX_NOTE_LEN}
            className="input-ink mt-1.5"
            aria-label={copy.fields.noteLabel}
          />
        </label>
      </div>

      {error && (
        <div className="mt-3">
          <ErrorNote variant="form">{error}</ErrorNote>
        </div>
      )}

      <div className="mt-6 flex items-center justify-between">
        {isEditing ? (
          <button
            type="button"
            onClick={remove}
            className="btn-ghost btn-sm text-red-700 hover:bg-red-700/5"
            disabled={pending}
          >
            {common.actions.delete}
          </button>
        ) : (
          <span />
        )}
        <button type="button" onClick={submit} className="btn-ink px-4 py-2" disabled={pending}>
          {pending ? common.pending.saving : isEditing ? common.actions.saveChanges : copy.submit}
        </button>
      </div>
    </Modal>
  );
}
