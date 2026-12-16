"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { actionErrorMessage } from "@/lib/action-errors";
import { scanReceiptAction } from "@/lib/actions";
import { preprocessReceiptImage } from "@/lib/image-preprocess";
import type { ReceiptDraft } from "@/lib/receipt-draft";
import { Notice } from "@/components/ui/notice";
import { expense } from "@/content/en/expense";

const copy = expense.scan;

export default function ScanReceipt({
  token,
  currency,
  onScanned,
  onCancel,
}: {
  token: string;
  /** ISO code of the tab's currency. */
  currency: string;
  /** Called with whatever was read, which may not be `usable`. */
  onScanned: (draft: ReceiptDraft) => void;
  onCancel: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<"idle" | "preparing" | "reading">("idle");
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const urlRef = useRef<string | null>(null);

  const revokeUrl = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
      setPreviewUrl(null);
    }
  }, []);

  useEffect(() => revokeUrl, [revokeUrl]);

  async function handleFile(file: File) {
    setError(null);
    revokeUrl();
    urlRef.current = URL.createObjectURL(file);
    setPreviewUrl(urlRef.current);

    const formData = new FormData();
    try {
      setPhase("preparing");
      formData.set("photo", await preprocessReceiptImage(file));
    } catch {
      setPhase("idle");
      setError(copy.errors.photoInvalid);
      return;
    }

    try {
      setPhase("reading");
      const result = await scanReceiptAction(token, formData);
      if (result.ok) {
        onScanned(result.draft);
        return;
      }
      setError(actionErrorMessage(result.code, currency, result.values));
    } catch (e) {
      unstable_rethrow(e);
      setError(copy.errors.unavailable);
    }
    setPhase("idle");
  }

  const busy = phase !== "idle";

  return (
    <div className="receipt-card receipt-edge">
      <div className="receipt-lined p-6 pb-8">
        <h2 className="text-lg font-medium">{copy.heading}</h2>
        <p className="mt-1 text-sm text-stone-500">{copy.intro}</p>
        <p className="mt-3 text-sm text-stone-600">{copy.disclosure}</p>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void handleFile(file);
          }}
        />

        {previewUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt={copy.previewAlt}
            className="mx-auto mt-4 max-h-48 rounded-md border border-foreground/10 object-contain"
          />
        )}

        {/* Always rendered, so screen readers announce the text when it changes. */}
        <p
          role="status"
          className={busy ? "label-mono mt-4 text-center text-stone-500" : undefined}
        >
          {phase === "preparing" && copy.preparing}
          {phase === "reading" && copy.reading}
        </p>

        {error && (
          <Notice tone="warning" role="alert" className="mt-4">
            {error}
          </Notice>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="btn-ink flex-1 disabled:cursor-not-allowed"
          >
            {busy ? copy.scanning : previewUrl ? copy.rescan : copy.choosePhoto}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              revokeUrl();
              onCancel();
            }}
            className="btn-ghost disabled:cursor-not-allowed disabled:bg-transparent disabled:opacity-50"
          >
            {copy.enterManually}
          </button>
        </div>
      </div>
    </div>
  );
}
