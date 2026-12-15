"use client";

import { useEffect, type ReactNode } from "react";

const WIDTHS = { sm: "max-w-sm", lg: "max-w-lg" } as const;

/**
 * A centered dialog on a dimmed page. Escape or a click on the backdrop calls
 * `onClose`; `titleId` names the dialog after its heading. `width` is `sm`
 * for forms and `lg` for pickers with a grid.
 */
export function Modal({
  titleId,
  onClose,
  width = "sm",
  children,
}: {
  titleId: string;
  onClose: () => void;
  width?: keyof typeof WIDTHS;
  children: ReactNode;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`paper-card rise-in w-full ${WIDTHS[width]} p-6`}
      >
        {children}
      </div>
    </div>
  );
}
