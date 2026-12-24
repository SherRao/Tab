const CHECK_EVERY_MS = 10_000;
const MAX_WAIT_MS = 120_000;
const CHECK_TIMEOUT_MS = 15_000;

/**
 * Checks for a new version of a tab while the page is visible, and refreshes
 * the page once for each one it sees. Returns a function that stops it.
 */
export function watchTab({
  version,
  check,
  refresh,
  isDialogOpen,
}: {
  /** The version the page shows. */
  version: string;
  /** The tab's current version, or null when the tab is gone. Rejects when it can't tell. */
  check: (signal: AbortSignal) => Promise<string | null>;
  refresh: () => void;
  /** A refresh could close an open dialog and lose what was typed in it. */
  isDialogOpen: () => boolean;
}): () => void {
  let wait = CHECK_EVERY_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let request: AbortController | undefined;
  // Without this, a page that never matches the endpoint would refresh forever.
  let refreshedFor: string | undefined;

  function schedule() {
    timer = setTimeout(run, wait);
  }

  function pause() {
    clearTimeout(timer);
    request?.abort();
    request = undefined;
  }

  function stop() {
    pause();
    document.removeEventListener("visibilitychange", onVisibilityChange);
  }

  async function run() {
    if (isDialogOpen()) return schedule();

    const current = new AbortController();
    request = current;
    const timeout = setTimeout(() => current.abort(), CHECK_TIMEOUT_MS);
    let latest: string | null | undefined;
    try {
      latest = await check(current.signal);
      wait = CHECK_EVERY_MS;
    } catch {
      // Offline or a server error. The page is still readable, so only slow down.
      if (request === current) wait = Math.min(wait * 2, MAX_WAIT_MS);
    } finally {
      clearTimeout(timeout);
    }
    // Paused or stopped while waiting for the answer.
    if (request !== current) return;

    const changed = latest !== undefined && latest !== version && latest !== refreshedFor;
    if (changed && !isDialogOpen()) {
      refresh();
      if (latest === null) return stop();
      refreshedFor = latest;
    }
    schedule();
  }

  function onVisibilityChange() {
    pause();
    if (document.visibilityState !== "visible") return;
    refreshedFor = undefined;
    void run();
  }

  document.addEventListener("visibilitychange", onVisibilityChange);
  if (document.visibilityState === "visible") schedule();
  return stop;
}
