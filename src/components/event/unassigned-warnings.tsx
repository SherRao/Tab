import type { UnassignedItem } from "@/lib/warnings";
import { Notice } from "@/components/ui/notice";
import { fill } from "@/content/format";
import { event } from "@/content/en/event";

export function UnassignedWarnings({ warnings }: { warnings: UnassignedItem[] }) {
  if (warnings.length === 0) return null;

  return (
    <Notice tone="warning" className="mt-8 space-y-1">
      {warnings.map((w) => (
        <p key={w.itemId}>
          {fill(event.warnings.unassignedItem, {
            item: w.itemName,
            receipt: w.receipt ?? event.receipts.untitled,
          })}
        </p>
      ))}
    </Notice>
  );
}
