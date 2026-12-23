import { common } from "@/content/en/common";

/** Marks a tab that isn't ready to pay yet. */
export function DraftTag() {
  return (
    <span className="inline-block rounded-md border border-foreground/25 px-1.5 py-px font-mono text-xs text-stone-600">
      {common.draftTag}
    </span>
  );
}
