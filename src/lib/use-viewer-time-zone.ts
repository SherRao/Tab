"use client";

import { useSyncExternalStore } from "react";
import { currentTimeZone, SERVER_TIME_ZONE } from "@/lib/timestamps";

// The browser's time zone doesn't change while a page is open, so there is
// nothing to subscribe to.
const subscribe = () => () => {};

/**
 * The viewer's time zone for formatting timestamps. The server render and
 * hydration both see `SERVER_TIME_ZONE`, so their markup matches; React then
 * re-renders with the browser's zone. Renders after hydration (client-side
 * navigation) get the browser's zone straight away.
 */
export function useViewerTimeZone(): string {
  return useSyncExternalStore(subscribe, currentTimeZone, () => SERVER_TIME_ZONE);
}
