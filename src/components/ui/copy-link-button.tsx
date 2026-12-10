"use client";

import { useState } from "react";
import { common } from "@/content/en/common";

export default function CopyLinkButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const el = document.createElement("textarea");
      el.value = url;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="label-mono rounded-md border border-foreground/25 px-3 py-1.5 transition hover:border-accent hover:text-accent-strong active:scale-[0.97]"
    >
      {copied ? common.copyLink.copied : common.copyLink.idle}
    </button>
  );
}
