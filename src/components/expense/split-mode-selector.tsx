"use client";

import { expense } from "@/content/en/expense";

export type SplitMode = "itemized" | "even";

export const MODES: ReadonlyArray<{ value: SplitMode; label: string; hint: string }> = [
  { value: "itemized", ...expense.splitModes.itemized },
  { value: "even", ...expense.splitModes.even },
];

export function SplitModeSelector({
  value,
  onChange,
}: {
  value: SplitMode;
  onChange: (mode: SplitMode) => void;
}) {
  return (
    <section>
      <label className="label-mono block text-stone-500">{expense.editor.splitQuestion}</label>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            aria-pressed={value === m.value}
            onClick={() => onChange(m.value)}
            className={`rounded-md border p-3 text-left transition-colors ${
              value === m.value
                ? "border-accent-strong bg-accent/10"
                : "border-foreground/20 hover:border-foreground/45"
            }`}
          >
            <span
              className={`block text-sm font-medium ${value === m.value ? "text-accent-strong" : ""}`}
            >
              {m.label}
            </span>
            <span className="mt-1 block text-xs leading-snug text-stone-500">{m.hint}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
