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

  // The page behind must not scroll while the dialog is open. Hiding the root's
  // overflow stops the viewport from scrolling. The gutter reserved for a
  // classic scrollbar (globals.css) is given up too, so the backdrop covers it,
  // and padded instead so the page doesn't shift sideways. Measured from the
  // root's box: `clientWidth` can report the full width on a short page.
  useEffect(() => {
    const root = document.documentElement;
    const { overflow, paddingRight, scrollbarGutter } = root.style;
    const gutter = window.innerWidth - root.getBoundingClientRect().width;
    root.style.overflow = "hidden";
    root.style.scrollbarGutter = "auto";
    if (gutter > 0) root.style.paddingRight = `${gutter}px`;
    return () => {
      root.style.overflow = overflow;
      root.style.paddingRight = paddingRight;
      root.style.scrollbarGutter = scrollbarGutter;
    };
  }, []);

  return (
    <div
      // Lenis (the page's smooth scroller) would otherwise take over wheel
      // input here and scroll the page; this hands it to the dialog's own
      // scrolling area instead.
      data-lenis-prevent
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
