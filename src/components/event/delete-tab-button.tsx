"use client";

import { useState } from "react";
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
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!window.confirm(fill(copy.deleteConfirm, { name: eventName }))) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteEventAction(token);
    } catch (e) {
      setError(e instanceof Error ? e.message : copy.deleteFailed);
      setDeleting(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={deleting}
        onClick={handleDelete}
        className="btn-ghost px-4 py-2.5 text-sm text-red-600 border-red-600/40 hover:bg-red-600/5 disabled:cursor-not-allowed"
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
