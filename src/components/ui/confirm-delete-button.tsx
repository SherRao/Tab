"use client";

import { useFormStatus } from "react-dom";
import { common } from "@/content/en/common";

export function ConfirmDeleteButton({
  message = common.confirmDelete.message,
}: {
  message?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
      className="label-mono px-1 py-0.5 transition-colors hover:text-red-700 hover:underline disabled:cursor-not-allowed"
    >
      {pending ? common.pending.ellipsis : common.actions.delete}
    </button>
  );
}
