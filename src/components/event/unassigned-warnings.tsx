import type { UnassignedItem } from "@/lib/warnings";
import { fill } from "@/content/format";
import { event } from "@/content/en/event";

export function UnassignedWarnings({ warnings }: { warnings: UnassignedItem[] }) {
  if (warnings.length === 0) return null;

  return (
    <div className="mt-8 space-y-1 border border-amber-300/70 border-l-4 border-l-amber-500 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900 shadow-sm">
      {warnings.map((w) => (
        <p key={w.itemId} className="font-mono">
          !{" "}
          {fill(event.warnings.unassignedItem, {
            item: w.itemName,
            receipt: w.receipt ?? event.receipts.untitled,
          })}
        </p>
      ))}
    </div>
  );
}
