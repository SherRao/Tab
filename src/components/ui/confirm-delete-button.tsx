"use client";

import { useId, useState } from "react";
import { useFormStatus } from "react-dom";
import { Modal } from "@/components/ui/modal";
import { common } from "@/content/en/common";

/**
 * A "Delete" control inside a form. It opens a confirmation dialog; the
 * dialog's own submit button sends the form, so this must sit inside one.
 */
export function ConfirmDeleteButton({
  message = common.confirmDelete.message,
}: {
  message?: string;
}) {
  const { pending } = useFormStatus();
  const [confirming, setConfirming] = useState(false);
  const titleId = useId();
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        disabled={pending}
        onClick={() => setConfirming(true)}
        className="label-mono px-1 py-0.5 transition-colors hover:text-red-700 hover:underline disabled:cursor-not-allowed"
      >
        {pending ? common.pending.ellipsis : common.actions.delete}
      </button>
      {confirming && (
        <Modal titleId={titleId} onClose={() => setConfirming(false)}>
          <h3 id={titleId} className="text-lg font-medium break-words">
            {message}
          </h3>
          <div className="mt-6 flex gap-3">
            <button
              type="submit"
              disabled={pending}
              className="btn-ink flex-1 disabled:cursor-not-allowed"
            >
              {pending ? common.pending.deleting : common.actions.delete}
            </button>
            <button
              type="button"
              autoFocus
              disabled={pending}
              onClick={() => setConfirming(false)}
              className="btn-ghost"
            >
              {common.actions.cancel}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
