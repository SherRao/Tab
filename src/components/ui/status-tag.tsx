import { common } from "@/content/en/common";

const STYLES = {
  draft: "border-foreground/25 text-stone-600",
  settled: "border-accent/40 text-accent-strong",
} as const;

/** Marks a tab that isn't ready to pay yet, or one that's settled; nothing on any other tab. */
export function StatusTag({ draft, settled }: { draft: boolean; settled: boolean }) {
  const status = settled ? "settled" : draft ? "draft" : null;
  if (!status) return null;
  return (
    <span
      className={`inline-block rounded-sm border px-1.5 py-px font-mono text-xs ${STYLES[status]}`}
    >
      {common.statusTags[status]}
    </span>
  );
}
