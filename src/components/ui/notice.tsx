import type { ReactNode } from "react";

const TONES = {
  error: "border-red-700/15 bg-red-50/80 text-red-800",
  warning: "border-amber-700/20 bg-amber-50/80 text-amber-900",
  success: "border-accent/20 bg-accent/5 text-accent-strong",
  neutral: "border-foreground/10 bg-background/60 text-stone-600",
} as const;

export type NoticeTone = keyof typeof TONES;

/**
 * A short message box: an error, a warning, a confirmation, or a neutral note.
 * One quiet hairline box in the tone's color, sentence text in the sans.
 */
export function Notice({
  tone,
  role,
  className = "",
  children,
}: {
  tone: NoticeTone;
  /** `status` for a confirmation that should be announced politely. */
  role?: "status" | "alert";
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role={role}
      className={`rounded-md border px-4 py-3 text-sm leading-relaxed ${TONES[tone]} ${className}`.trim()}
    >
      {children}
    </div>
  );
}
