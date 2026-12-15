"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { requestClaimAction } from "@/lib/actions";
import { Modal } from "@/components/ui/modal";
import { SubmitButton } from "@/components/ui/submit-button";
import { common } from "@/content/en/common";
import { fill } from "@/content/format";
import { event } from "@/content/en/event";

const copy = event.balances.claim;

const TRIGGER_CLASS =
  "label-mono block text-left text-accent-strong underline-offset-4 transition-colors hover:underline";

/**
 * Asks to claim a guest as the viewer, after a confirmation. Once the request
 * is saved the page stops rendering this button, which closes the dialog too.
 *
 * Signed out, it's a link to sign in that comes back with `?claim=<id>`; the
 * page then sets `openOnLoad`, so the confirmation is already open.
 */
export function ClaimButton({
  token,
  participantId,
  name,
  signedIn,
  openOnLoad,
}: {
  token: string;
  participantId: number;
  name: string;
  signedIn: boolean;
  openOnLoad: boolean;
}) {
  const [confirming, setConfirming] = useState(openOnLoad);
  const titleId = useId();
  const router = useRouter();

  // Drop `?claim=` once it has opened the dialog, so a reload doesn't reopen it.
  useEffect(() => {
    if (openOnLoad) router.replace(`/e/${token}`, { scroll: false });
  }, [openOnLoad, router, token]);

  if (!signedIn) {
    const next = `/e/${token}?claim=${participantId}`;
    return (
      <Link href={`/signin?next=${encodeURIComponent(next)}`} className={TRIGGER_CLASS}>
        {fill(copy.request, { name })}
      </Link>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setConfirming(true)}
        className={TRIGGER_CLASS}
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
