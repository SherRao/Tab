"use client";

import type { PaymentHandle } from "@/lib/payment-handle-rules";
import { CopyButton } from "@/components/ui/copy-button";
import { fill } from "@/content/format";
import { common } from "@/content/en/common";
import { event } from "@/content/en/event";

const copy = event.paymentHandles;

/**
 * How the recipient of a transfer likes to be paid, under a transfer the
 * viewer pays. Renders nothing when they saved no handle.
 */
export function PaymentHandles({ handles }: { handles: PaymentHandle[] | undefined }) {
  if (!handles?.length) return null;
  return (
    <ul className="mt-2 space-y-2">
      {handles.map(({ service, label, handle }) => {
        const name = label ?? common.paymentServices[service];
        return (
          <li key={service} className="flex items-center justify-between gap-3">
            <span className="min-w-0 text-sm">
              <span className="block text-stone-500">{name}</span>
              <span className="block font-mono wrap-anywhere">{handle}</span>
            </span>
            <span className="shrink-0">
              <CopyButton
                getText={() => handle}
                labels={copy.copy}
                idleLabel={fill(copy.copyService, { service: name })}
              />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
