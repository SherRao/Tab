"use client";

import { useEffect } from "react";
import Lenis from "lenis";

/**
 * Mounts Lenis smooth scrolling on the window. Renders nothing, so it can sit
 * in the root layout without wrapping the tree in an extra element.
 *
 * Lenis honors `prefers-reduced-motion` on its own (it forces `lerp` to 1 and
 * makes programmatic scrolls instant), so there is no separate opt-out here.
 */
export function SmoothScroll() {
  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.085,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.6,
      // Let `href="#how"` links glide instead of jumping.
      anchors: { offset: -24 },
      autoRaf: true,
      // Stop a glide when a link starts a route change, so its offset doesn't
      // carry over to the next page.
      stopInertiaOnNavigate: true,
    });

    // A form submit starts a client-side navigation too, but Lenis can't see
    // it as a link. Reset before the router handles the submit, while the
    // glide is still in flight; otherwise Lenis re-applies this page's offset
    // after the redirect, and the next page opens partway down.
    const resetOnSubmit = () => lenis.reset();
    document.addEventListener("submit", resetOnSubmit, true);

    return () => {
      document.removeEventListener("submit", resetOnSubmit, true);
      lenis.destroy();
    };
  }, []);

  return null;
}
