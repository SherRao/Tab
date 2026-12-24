import type { ReactNode } from "react";

/** Disabled-control look for settings that aren't built yet. */
export const PLANNED = "disabled:cursor-not-allowed disabled:opacity-50";

/** Small tag beside a label, e.g. marking a control that isn't built yet. */
export function SettingNote({ children }: { children: ReactNode }) {
  return (
    <span className="label-mono ml-2 inline-block rounded-sm border border-dashed border-foreground/20 px-1.5 text-stone-500">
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
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-32">
        <label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
        </label>
        {note && <SettingNote>{note}</SettingNote>}
        {hint && (
          <p className="mt-0.5 text-sm leading-relaxed break-words text-stone-500">{hint}</p>
        )}
      </div>
      <div className="max-w-full min-w-0">{children}</div>
    </div>
  );
}
