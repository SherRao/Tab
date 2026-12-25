"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { common } from "@/content/en/common";

/** Closest the bubble gets to the window's sides, in pixels. */
const EDGE = 8;

/**
 * A short explanation that opens on hover, keyboard focus, or tap, and closes
 * on Escape or a tap elsewhere. By default its trigger is a small "i". With
 * `children`, the trigger is that content: a control that can't be used right
 * now, which says why instead of going silent the way a `disabled` one does.
 */
export function InfoBadge({
  text,
  label = common.moreInfo,
  children,
  pressed,
  className = "",
  wrapperClassName = "",
}: {
  text: string;
  /** Accessible name of the "i"; the text itself is read as its description. */
  label?: string;
  children?: ReactNode;
  /** The unavailable control's own `aria-pressed`, when it has one. */
  pressed?: boolean;
  className?: string;
  wrapperClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const rootRef = useRef<HTMLSpanElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);

  // Blur isn't enough: Safari doesn't focus a button when it is tapped.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // Centered on the trigger, then nudged back inside the window.
  useLayoutEffect(() => {
    const bubble = bubbleRef.current;
    if (!open || !bubble) return;
    bubble.style.marginLeft = "0px";
    const { left, right } = bubble.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const shift = left < EDGE ? EDGE - left : Math.min(0, width - EDGE - right);
    bubble.style.marginLeft = `${shift}px`;
  }, [open]);

  const trigger = {
    type: "button",
    "aria-describedby": id,
    onClick: () => setOpen(true),
    onFocus: () => setOpen(true),
    onBlur: () => setOpen(false),
  } as const;

  return (
    <span
      ref={rootRef}
      className={`relative ${wrapperClassName || "inline-flex"}`}
      // A finger also "enters" and "leaves"; tapping is handled by the click.
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
    >
      {children == null ? (
        <button
          {...trigger}
          aria-label={label}
          className={`inline-flex size-6 items-center justify-center text-stone-500 transition-colors hover:text-foreground ${className}`.trim()}
        >
          <span
            aria-hidden="true"
            className="inline-flex size-4 items-center justify-center rounded-full border border-current font-mono text-xs leading-none"
          >
            i
          </span>
        </button>
      ) : (
        <button {...trigger} aria-disabled="true" aria-pressed={pressed} className={className}>
          {children}
        </button>
      )}
      <span
        ref={bubbleRef}
        id={id}
        role="tooltip"
        hidden={!open}
        className="absolute bottom-full left-1/2 z-20 w-max max-w-60 -translate-x-1/2 pb-1.5 text-left font-sans text-xs leading-snug font-normal whitespace-normal"
      >
        <span className="block rounded-md bg-foreground px-2.5 py-1.5 text-paper">{text}</span>
      </span>
    </span>
  );
}
