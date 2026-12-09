import type { ReactNode } from "react";

/** Disabled-control look for settings that aren't built yet. */
export const PLANNED = "disabled:cursor-not-allowed disabled:opacity-50";

/** A labelled settings row: label and hint on the left, the control on the right. */
export function SettingRow({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <label htmlFor={htmlFor} className="label-mono text-stone-500">
          {label}
        </label>
        {hint && <p className="mt-1 text-sm text-stone-500">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
