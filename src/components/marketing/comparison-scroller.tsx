"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

/** The longest the nudge slides, in pixels. */
const NUDGE = 40;

/** Table width still off to the right. The box's own end padding doesn't count. */
function hiddenWidth(box: HTMLElement) {
  const padding = parseFloat(getComputedStyle(box).paddingRight) || 0;
  return box.scrollWidth - box.clientWidth - box.scrollLeft - padding;
}

/**
 * The comparison table's sideways scroll box. While columns are off to the
 * right it shows a fade and a next-column arrow, and the first time it comes
 * into view it nudges once, unless the reader has already scrolled or pressed it.
 */
export function ComparisonScroller({
  nextLabel,
  children,
}: {
  nextLabel: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const arrow = useRef<HTMLButtonElement>(null);
  const [hasMore, setHasMore] = useState(false);
  /** How far the nudge slides; 0 while it isn't playing. */
  const [nudge, setNudge] = useState(0);

  useEffect(() => {
    const box = ref.current;
    const table = box?.firstElementChild;
    if (!box || !table) return;

    const update = () => {
      const more = hiddenWidth(box) > 1;
      // The arrow goes away at the end; pass its focus to the table, not the page.
      if (!more && arrow.current && document.activeElement === arrow.current) {
        box.tabIndex = -1;
        box.addEventListener("blur", () => box.removeAttribute("tabindex"), { once: true });
        box.focus({ preventScroll: true });
      }
      setHasMore(more);
    };
    const resize = new ResizeObserver(update);
    resize.observe(box);
    resize.observe(table);

    // Waits until the table is well up the screen, so the motion is seen.
    const view = new IntersectionObserver(
      ([entry]) => {
        const hidden = hiddenWidth(box);
        if (!entry.isIntersecting || hidden <= 1) return;
        setNudge(Math.min(NUDGE, hidden));
        view.disconnect();
      },
      { rootMargin: "0px 0px -35% 0px" },
    );
    view.observe(box);

    const stop = () => {
      view.disconnect();
      setNudge(0);
    };
    const onScroll = () => {
      update();
      if (box.scrollLeft > 0) stop();
    };
    box.addEventListener("scroll", onScroll, { passive: true });
    box.addEventListener("pointerdown", stop);

    return () => {
      resize.disconnect();
      view.disconnect();
      box.removeEventListener("scroll", onScroll);
      box.removeEventListener("pointerdown", stop);
    };
  }, []);

  function showNextColumn() {
    const box = ref.current;
    if (!box) return;
    const edge =
      box.getBoundingClientRect().left + (parseFloat(getComputedStyle(box).scrollPaddingLeft) || 0);
    const next = [...box.querySelectorAll("[data-column]")]
      .map((column) => column.getBoundingClientRect().left - edge)
      .find((offset) => offset > 1);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The browser clamps the last step to the end of the table.
    box.scrollBy({ left: next ?? box.clientWidth, behavior: still ? "auto" : "smooth" });
  }

  return (
    <div className="relative -mx-6 mt-10 lg:mx-0 lg:mt-12">
      {/* The table bleeds to the viewport edge on narrow screens. The scrollbar
          is hidden because macOS flashes it in while the page scrolls; the fade,
          arrow, and nudge say there is more. Snapped columns stop beside the
          pinned labels: 1.5rem padding + 9rem column + 1rem gap = 11.5rem
          (`ROW` in comparison.tsx). */}
      <div
        ref={ref}
        className="snap-x snap-mandatory scroll-pl-[11.5rem] overflow-x-auto px-6 [scrollbar-width:none] focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent lg:scroll-pl-0 lg:px-0 [&::-webkit-scrollbar]:hidden"
      >
        <div
          className={`min-w-[46rem] ${nudge ? "swipe-nudge" : ""}`}
          style={{ "--nudge": `${nudge}px` } as CSSProperties}
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) setNudge(0);
          }}
        >
          {children}
        </div>
      </div>

      {hasMore && (
        <div className="pointer-events-none absolute inset-y-0 right-0 w-14 bg-linear-to-l from-background to-transparent">
          <button
            ref={arrow}
            type="button"
            onClick={showNextColumn}
            aria-label={nextLabel}
            className="btn-ghost pointer-events-auto sticky top-1/2 mr-2 ml-auto flex size-10 bg-paper p-0 hover:bg-background"
          >
            <span aria-hidden="true">→</span>
          </button>
        </div>
      )}
    </div>
  );
}
