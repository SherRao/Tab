"use client";

import { useId, useState } from "react";
import { currencySymbol, formatCents, toBasisPoints, toFixedMoney, toCents } from "@/lib/format";
import { Field } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { Modal } from "@/components/ui/modal";
import { common } from "@/content/en/common";
import { fill } from "@/content/format";
import type { WeightType } from "@/db/schema";
import type { TotalShare } from "@/lib/share-rules";
import { expense } from "@/content/en/expense";
import { EQUAL_WEIGHT } from "./share-state";

const copy = expense.shares;

export interface ShareConfig extends TotalShare {
  participantId: number;
}

interface TotalSharesPanelProps {
  participants: { id: number; name: string }[];
  shares: ShareConfig[];
  totalCents: number;
  onChange: (shares: ShareConfig[]) => void;
  /** ISO code of the tab's currency; amount weights are in its minor unit. */
  currency: string;
}

function shareLabel({ weightType, weightValue }: ShareConfig, currency: string): string {
  switch (weightType) {
    case "equal":
      return copy.equal;
    case "percent":
      return fill(copy.percentValue, { percent: weightValue / 100 });
    case "amount":
      return formatCents(weightValue, currency);
  }
}

export function TotalSharesPanel({
  participants,
  shares,
  totalCents,
  onChange,
  currency,
}: TotalSharesPanelProps) {
  const [editingId, setEditingId] = useState<number | null>(null);

  function updateShare(participantId: number, patch: Partial<ShareConfig>) {
    onChange(shares.map((s) => (s.participantId === participantId ? { ...s, ...patch } : s)));
  }

  return (
    <section>
      <h2 className="label-mono text-stone-500">{copy.heading}</h2>
      <ul className="mt-2 space-y-2">
        {shares.map((share) => {
          const participant = participants.find((p) => p.id === share.participantId);
          if (!participant) return null;

          return (
            <li
              key={share.participantId}
              className="flex items-center justify-between rounded-md border border-dashed border-foreground/20 bg-background/60 px-3 py-2"
            >
              <span className="text-sm font-medium">{participant.name}</span>
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-stone-500">
                  {shareLabel(share, currency)}
                </span>
                <button
                  type="button"
                  onClick={() => setEditingId(share.participantId)}
                  className="label-mono text-accent-strong underline-offset-4 transition-colors hover:underline"
                >
                  {copy.adjust}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {editingId != null && (
        <ShareEditorModal
          share={shares.find((s) => s.participantId === editingId)!}
          totalCents={totalCents}
          otherShares={shares.filter((s) => s.participantId !== editingId)}
          onSave={(updated) => {
            updateShare(editingId, updated);
            setEditingId(null);
          }}
          onCancel={() => setEditingId(null)}
          currency={currency}
        />
      )}
    </section>
  );
}

interface ShareEditorModalProps {
  share: ShareConfig;
  totalCents: number;
  otherShares: ShareConfig[];
  onSave: (share: ShareConfig) => void;
  onCancel: () => void;
  currency: string;
}

function ShareEditorModal({
  share,
  totalCents,
  otherShares,
  onSave,
  onCancel,
  currency,
}: ShareEditorModalProps) {
  const [weightType, setWeightType] = useState<WeightType>(share.weightType);
  const [percentValue, setPercentValue] = useState(
    share.weightType === "percent" ? String(share.weightValue / 100) : "",
  );
  const [amountValue, setAmountValue] = useState(
    share.weightType === "amount" ? toFixedMoney(share.weightValue, currency) : "",
  );

  const otherPercentTotal = otherShares
    .filter((s) => s.weightType === "percent")
    .reduce((a, s) => a + s.weightValue, 0);
  const otherAmountTotal = otherShares
    .filter((s) => s.weightType === "amount")
    .reduce((a, s) => a + s.weightValue, 0);

  const myPercent = weightType === "percent" ? toBasisPoints(percentValue) || 0 : 0;
  const myAmount = weightType === "amount" ? toCents(amountValue, currency) || 0 : 0;

  const titleId = useId();
  const remainingPercent = 10000 - otherPercentTotal - myPercent;
  const remainingAmount = totalCents - otherAmountTotal - myAmount;

  const isValid =
    weightType === "equal" ||
    (weightType === "percent" && myPercent > 0 && remainingPercent >= 0) ||
    (weightType === "amount" && myAmount > 0 && remainingAmount >= 0);

  function handleSave() {
    if (!isValid) return;
    onSave({
      participantId: share.participantId,
      weightType,
      weightValue:
        weightType === "equal"
          ? EQUAL_WEIGHT.weightValue
          : weightType === "percent"
            ? myPercent
            : myAmount,
    });
  }

  return (
    <Modal titleId={titleId} onClose={onCancel}>
      <h3 id={titleId} className="text-lg font-medium">
        {copy.modal.heading}
      </h3>

      <div className="mt-4 flex gap-2">
        {(["equal", "percent", "amount"] as const).map((wt) => (
          <button
            key={wt}
            type="button"
            aria-pressed={weightType === wt}
            onClick={() => setWeightType(wt)}
            className="chip flex-1 justify-center"
          >
            {wt === "amount" ? currencySymbol(currency) : copy.modal.weightTypes[wt]}
          </button>
        ))}
      </div>

      {weightType === "percent" && (
        <div className="mt-4">
          <Field label={copy.modal.percent}>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                type="number"
                min="0"
                max="100"
                value={percentValue}
                onChange={(e) => setPercentValue(e.target.value)}
                className="input-ink w-24"
              />
              <span className="font-mono text-xs text-stone-500">{copy.modal.percentUnit}</span>
            </div>
          </Field>
          <p className="label-mono mt-1.5 text-stone-500">
            {fill(copy.modal.remainingPercent, {
              percent: (remainingPercent / 100).toFixed(1),
            })}
          </p>
        </div>
      )}

      {weightType === "amount" && (
        <div className="mt-4">
          <Field label={copy.modal.amount}>
            <MoneyInput value={amountValue} onChange={setAmountValue} currency={currency} />
          </Field>
          <p className="label-mono mt-1.5 text-stone-500">
            {fill(copy.modal.remainingAmount, { amount: formatCents(remainingAmount, currency) })}
          </p>
        </div>
      )}

      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={!isValid}
          className="btn-ink flex-1 disabled:cursor-not-allowed"
        >
          {common.actions.save}
        </button>
        <button type="button" onClick={onCancel} className="btn-ghost">
          {common.actions.cancel}
        </button>
      </div>
    </Modal>
  );
}
