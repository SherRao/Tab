import type { UnassignedItem } from "@/lib/warnings";
import { fill } from "@/content/format";
import { event } from "@/content/en/event";

export function UnassignedWarnings({ warnings }: { warnings: UnassignedItem[] }) {
  if (warnings.length === 0) return null;

  return (
    <div className="paper-card mt-8 space-y-1 border-l-4 border-l-amber-400 p-4 font-mono text-xs leading-relaxed text-amber-800">
      {warnings.map((w) => (
        <p key={w.itemId}>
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
