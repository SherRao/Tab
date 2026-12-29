"use client";

import { useId, useState } from "react";
import { setSettledAction } from "@/lib/actions";
import { Modal } from "@/components/ui/modal";
import { Notice } from "@/components/ui/notice";
import { SectionCard } from "@/components/ui/section-card";
import { SubmitButton } from "@/components/ui/submit-button";
import { EVEN_DAYS, IDLE_DAYS, NOTICE_DAYS } from "@/lib/auto-settle-rules";
import { fill } from "@/content/format";
import { common } from "@/content/en/common";
import { event } from "@/content/en/event";

const copy = event.settings.settled;

/**
 * The owner's control to settle the tab, after a confirmation that warns of
 * unpaid balances, or to reopen it. It is its own form, separate from the
 * settings save.
 */
export function SettleTabForm({
  token,
  settled,
  hasUnpaid,
}: {
  token: string;
  settled: boolean;
  /** Someone's balance isn't zero. */
  hasUnpaid: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const titleId = useId();

  return (
    <SectionCard heading={settled ? copy.settledHeading : copy.heading}>
      <p className="text-sm leading-relaxed text-stone-500">
        {settled ? copy.reopenHint : copy.hint}
      </p>
      {!settled && (
        <p className="mt-2 text-sm leading-relaxed text-stone-500">
          {fill(copy.auto, { even: EVEN_DAYS, idle: IDLE_DAYS, notice: NOTICE_DAYS })}
        </p>
      )}
      <form action={setSettledAction} className="mt-4">
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="settled" value={String(!settled)} />
        {settled ? (
          <SubmitButton pendingText={common.pending.saving} className="btn-ghost">
            {copy.reopen}
          </SubmitButton>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="btn-ghost">
            {copy.settle}
          </button>
        )}
        {confirming && (
          <Modal titleId={titleId} onClose={() => setConfirming(false)}>
            <h3 id={titleId} className="text-lg font-medium">
              {copy.confirm}
            </h3>
            {hasUnpaid && (
              <Notice tone="warning" className="mt-3">
                {copy.unpaid}
              </Notice>
            )}
            <p className="mt-3 text-sm leading-relaxed text-stone-500">{copy.confirmDetail}</p>
            <div className="mt-6 flex gap-3">
              <SubmitButton pendingText={common.pending.saving} className="btn-ink flex-1">
                {copy.settle}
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
    </SectionCard>
  );
}
