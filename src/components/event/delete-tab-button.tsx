"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { deleteEventAction } from "@/lib/actions";
import { ErrorNote } from "@/components/ui/error-note";
import { common } from "@/content/en/common";
import { fill } from "@/content/format";
import { event } from "@/content/en/event";

const copy = event.settings.danger;

export default function DeleteTabButton({
  token,
  eventName,
}: {
  token: string;
  eventName: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [deleting, startTransition] = useTransition();

  function handleDelete() {
    if (!window.confirm(fill(copy.deleteConfirm, { name: eventName }))) return;
    setError(null);
    startTransition(async () => {
      try {
        await deleteEventAction(token);
      } catch (e) {
        // A successful delete redirects, which arrives here as a rejection.
        unstable_rethrow(e);
        setError(copy.deleteFailed);
      }
    });
  }

  return (
    <div>
      <button
        type="button"
        disabled={deleting}
        onClick={handleDelete}
        className="btn-ghost border-red-700/30 px-4 py-2.5 text-red-700 hover:bg-red-700/5 disabled:cursor-not-allowed"
      >
        {deleting ? common.pending.deleting : copy.deleteTab}
      </button>
      {error && (
        <ErrorNote variant="form" className="mt-2">
          {error}
        </ErrorNote>
      )}
    </div>
  );
}
