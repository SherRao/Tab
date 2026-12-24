"use client";

import { useRef, useState } from "react";
import { copyText } from "@/lib/clipboard";

/** The button's text in each state, and what's announced when copying fails. */
export interface CopyButtonLabels {
  idle: string;
  copied: string;
  failed: string;
  failedHint: string;
}

/** Copies text to the clipboard and says whether it worked. */
export function CopyButton({
  getText,
  labels,
  idleLabel,
}: {
  /** Called on click, so it can read `window`. */
  getText: () => string;
  labels: CopyButtonLabels;
  /** Accessible name before copying, for a page with several copy buttons. */
  idleLabel?: string;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function copy() {
    clearTimeout(resetTimer.current);
    // Back to idle first, so a repeated failure is announced again.
    setStatus("idle");
    if (await copyText(getText())) {
      setStatus("copied");
      resetTimer.current = setTimeout(() => setStatus("idle"), 2000);
    } else {
      setStatus("failed");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        aria-label={status === "idle" ? idleLabel : undefined}
        className="btn-ghost btn-sm"
      >
        {labels[status]}
      </button>
      <span role="status" className="sr-only">
        {status === "failed" && labels.failedHint}
      </span>
    </>
  );
}
