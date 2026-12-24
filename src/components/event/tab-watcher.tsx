"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { watchTab } from "@/lib/tab-watch";
import { event } from "@/content/en/event";

/** Refreshes the event page when the tab changes elsewhere, and says so for a moment. */
export function TabWatcher({ token, version }: { token: string; version: string }) {
  const router = useRouter();
  // The version a refresh is replacing. The note waits until the page shows another one.
  const [replaced, setReplaced] = useState<string | null>(null);

  useEffect(
    () =>
      watchTab({
        version,
        check: async (signal) => {
          const res = await fetch(`/api/e/${encodeURIComponent(token)}/version`, { signal });
          if (res.status === 404) return null;
          if (!res.ok) throw new Error(`Version check failed: ${res.status}`);
          return ((await res.json()) as { version: string }).version;
        },
        refresh: () => {
          setReplaced(version);
          router.refresh();
        },
        isDialogOpen: () => document.querySelector('[aria-modal="true"]') != null,
      }),
    [token, version, router],
  );

  return (
    // Always present, because screen readers only announce changes inside a region they know.
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-4"
    >
      {replaced != null && replaced !== version && (
        <p
          key={version}
          onAnimationEnd={() => setReplaced(null)}
          className="passing-note rounded-md bg-foreground px-4 py-3 text-sm text-paper"
        >
          {event.updated}
        </p>
      )}
    </div>
  );
}
