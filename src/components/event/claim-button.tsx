"use client";

import { useId, useState } from "react";
import { requestClaimAction } from "@/lib/actions";
import { Modal } from "@/components/ui/modal";
import { SubmitButton } from "@/components/ui/submit-button";
import { common } from "@/content/en/common";
import { fill } from "@/content/format";
import { event } from "@/content/en/event";

const copy = event.balances.claim;

/**
 * Asks to claim a guest as the viewer, after a confirmation. Once the request
 * is saved the page stops rendering this button, which closes the dialog too.
 */
export function ClaimButton({
  token,
  participantId,
  name,
}: {
  token: string;
  participantId: number;
  name: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const titleId = useId();

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setConfirming(true)}
        className="label-mono block text-left text-accent-strong underline-offset-4 transition-colors hover:underline"
      >
        {fill(copy.request, { name })}
      </button>
      {confirming && (
        <Modal titleId={titleId} onClose={() => setConfirming(false)}>
          <h3 id={titleId} className="text-lg font-medium break-words">
            {fill(copy.confirm.title, { name })}
          </h3>
          <p className="mt-2 text-sm leading-relaxed break-words text-stone-500">
            {fill(copy.confirm.body, { name })}
          </p>
          <form action={requestClaimAction} className="mt-6 flex gap-3">
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="participantId" value={participantId} />
            <SubmitButton className="btn-ink flex-1" pendingText={copy.confirm.requesting}>
              {copy.confirm.submit}
            </SubmitButton>
            <button
              type="button"
              autoFocus
              onClick={() => setConfirming(false)}
              className="btn-ghost"
            >
              {common.actions.cancel}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
