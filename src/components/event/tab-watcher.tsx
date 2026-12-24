"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { watchTab } from "@/lib/tab-watch";

/** Renders nothing; refreshes the event page when someone else changes the tab. */
export function TabWatcher({ token, version }: { token: string; version: string }) {
  const router = useRouter();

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
        refresh: () => router.refresh(),
        isDialogOpen: () => document.querySelector('[aria-modal="true"]') != null,
      }),
    [token, version, router],
  );

  return null;
}
