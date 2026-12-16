"use client";

import { useId, useState } from "react";
import { transferOwnershipAction } from "@/lib/actions";
import { Modal } from "@/components/ui/modal";
import { SectionCard } from "@/components/ui/section-card";
import { SettingRow } from "@/components/ui/setting-row";
import { SubmitButton } from "@/components/ui/submit-button";
import { common } from "@/content/en/common";
import { fill } from "@/content/format";
import { event } from "@/content/en/event";

const copy = event.settings.sharing;

/**
 * The owner's handover control. It is its own form, separate from the
 * settings save, and asks for confirmation before it transfers the tab.
 */
export function TransferOwnerForm({
  token,
  ownerName,
  candidates,
}: {
  token: string;
  ownerName: string;
  candidates: { id: number; name: string }[];
}) {
  const [chosen, setChosen] = useState("");
  const [confirming, setConfirming] = useState(false);
  const titleId = useId();
  const chosenName = candidates.find((c) => String(c.id) === chosen)?.name ?? "";

  return (
    <SectionCard heading={copy.owner}>
      <p className="text-sm leading-relaxed text-stone-500">{copy.ownerHint}</p>
      {candidates.length === 0 ? (
        <p className="mt-4 text-sm leading-relaxed text-stone-500">{copy.ownerNoCandidates}</p>
      ) : (
        <form action={transferOwnershipAction} className="mt-4">
          <input type="hidden" name="token" value={token} />
          <SettingRow label={copy.ownerNew} htmlFor="settings-owner">
            <div className="flex items-center gap-3">
              <select
                id="settings-owner"
                name="participantId"
                required
                value={chosen}
                onChange={(e) => setChosen(e.target.value)}
                className="input-ink"
              >
                <option value="" disabled>
                  {fill(copy.ownerCurrent, { name: ownerName })}
                </option>
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={chosen === ""}
                onClick={() => setConfirming(true)}
                className="btn-ghost btn-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                {copy.ownerHand}
              </button>
            </div>
          </SettingRow>
          {confirming && (
            <Modal titleId={titleId} onClose={() => setConfirming(false)}>
              <h3 id={titleId} className="text-lg font-medium break-words">
                {fill(copy.ownerConfirm, { name: chosenName })}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-500">
                {copy.ownerConfirmDetail}
              </p>
              <div className="mt-6 flex gap-3">
                <SubmitButton pendingText={common.pending.saving} className="btn-ink flex-1">
                  {copy.ownerConfirmAction}
                </SubmitButton>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setConfirming(false)}
                  className="btn-ghost"
                >
                  {common.actions.cancel}
                </button>
              </div>
            </Modal>
          )}
        </form>
      )}
    </SectionCard>
  );
}
