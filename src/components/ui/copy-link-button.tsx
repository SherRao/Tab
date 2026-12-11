"use client";

import { useRef, useState } from "react";
import { common } from "@/content/en/common";
import { copyText } from "@/lib/clipboard";

export default function CopyLinkButton({ path }: { path: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function copy() {
    clearTimeout(resetTimer.current);
    // Back to idle first, so a repeated failure is announced again.
    setStatus("idle");
    if (await copyText(`${window.location.origin}${path}`)) {
      setStatus("copied");
      resetTimer.current = setTimeout(() => setStatus("idle"), 2000);
    } else {
      setStatus("failed");
    }
  }

  return (
    <>
      <button type="button" onClick={copy} className="btn-ghost btn-sm">
        {common.copyLink[status]}
      </button>
      <span role="status" className="sr-only">
        {status === "failed" && common.copyLink.failedHint}
      </span>
    </>
  );
}
