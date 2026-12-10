import type { ReactNode } from "react";

/** Disabled-control look for settings that aren't built yet. */
export const PLANNED = "disabled:cursor-not-allowed disabled:opacity-50";

/** Small tag beside a label, e.g. marking a control that isn't built yet. */
function SettingNote({ children }: { children: ReactNode }) {
  return (
    <span className="label-mono ml-2 rounded-sm border border-dashed border-foreground/20 px-1.5 py-0.5 text-xs text-stone-400">
      {children}
    </span>
  );
}

/**
 * A labelled settings row: label and hint on the left, the control on the
 * right. `note` adds a small tag after the label.
 */
export function SettingRow({
  label,
  hint,
  note,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  note?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <label htmlFor={htmlFor} className="label-mono text-stone-500">
          {label}
        </label>
        {note && <SettingNote>{note}</SettingNote>}
        {hint && <p className="mt-1 text-sm text-stone-500">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
