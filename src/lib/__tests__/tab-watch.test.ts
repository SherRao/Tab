import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchTab } from "../tab-watch";

const EVERY = 10_000;

let page: EventTarget & { visibilityState: "visible" | "hidden" };
let stop: () => void;

/** What the endpoint answers: a version, null for a 404, or an error. */
let answer: string | null | Error;
let dialogOpen: boolean;
const refresh = vi.fn();
const check = vi.fn<(signal: AbortSignal) => Promise<string | null>>();

function show(visibilityState: "visible" | "hidden") {
  page.visibilityState = visibilityState;
  page.dispatchEvent(new Event("visibilitychange"));
}

function watch(version = "a") {
  stop = watchTab({ version, check, refresh, isDialogOpen: () => dialogOpen });
}

const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

/** Holds the next check open until the returned function answers it. */
function holdCheck() {
  let resolve!: (version: string) => void;
  check.mockImplementationOnce(() => new Promise((r) => (resolve = r)));
  return (version: string) => resolve(version);
}

beforeEach(() => {
  vi.useFakeTimers();
  page = Object.assign(new EventTarget(), { visibilityState: "visible" as const });
  vi.stubGlobal("document", page);
  answer = "a";
  dialogOpen = false;
  refresh.mockReset();
  check.mockReset().mockImplementation(async () => {
    if (answer instanceof Error) throw answer;
    return answer;
  });
});

afterEach(() => {
  stop();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("watchTab", () => {
  it("checks every 10 seconds and leaves an unchanged page alone", async () => {
    watch();
    await pass(EVERY - 1);
    expect(check).not.toHaveBeenCalled();
    await pass(1);
    expect(check).toHaveBeenCalledTimes(1);
    await pass(EVERY * 2);
    expect(check).toHaveBeenCalledTimes(3);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("refreshes once per new version, even if the page never catches up", async () => {
    watch();
    answer = "b";
    await pass(EVERY * 5);
    expect(refresh).toHaveBeenCalledTimes(1);
    answer = "c";
    await pass(EVERY * 5);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("notices a return to an earlier version once restarted with a new one", async () => {
    watch("a");
    answer = "b";
    await pass(EVERY);
    stop();
    watch("b");
    answer = "a";
    await pass(EVERY);
    expect(refresh).toHaveBeenCalledTimes(2);
    stop();
    watch("a");
    answer = "b";
    await pass(EVERY);
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it("waits for a slow check instead of starting another", async () => {
    watch();
    const respond = holdCheck();
    await pass(EVERY + 9_000);
    expect(check).toHaveBeenCalledTimes(1);
    respond("a");
    await pass(EVERY - 1);
    expect(check).toHaveBeenCalledTimes(1);
    await pass(1);
    expect(check).toHaveBeenCalledTimes(2);
  });

  it("gives up on a check that never answers, and tries again", async () => {
    watch();
    check.mockImplementationOnce(
      (signal) =>
        new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason))),
    );
    await pass(EVERY + 15_000);
    answer = "b";
    await pass(EVERY * 2);
    expect(check).toHaveBeenCalledTimes(2);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("doesn't check a page opened in the background until it's shown", async () => {
    page.visibilityState = "hidden";
    watch();
    await pass(EVERY * 5);
    expect(check).not.toHaveBeenCalled();
    show("visible");
    expect(check).toHaveBeenCalledTimes(1);
  });

  it("pauses while hidden and checks at once on return", async () => {
    watch();
    await pass(EVERY);
    show("hidden");
    answer = "b";
    await pass(EVERY * 60);
    expect(check).toHaveBeenCalledTimes(1);
    show("visible");
    await pass(0);
    expect(check).toHaveBeenCalledTimes(2);
    expect(refresh).toHaveBeenCalledTimes(1);
    await pass(EVERY);
    expect(check).toHaveBeenCalledTimes(3);
  });

  it("aborts and ignores a check in flight when the page is hidden", async () => {
    watch();
    const respond = holdCheck();
    await pass(EVERY);
    show("hidden");
    expect(check.mock.calls[0][0].aborted).toBe(true);
    respond("b");
    await pass(EVERY * 5);
    expect(refresh).not.toHaveBeenCalled();
    expect(check).toHaveBeenCalledTimes(1);
  });

  it("skips checks while a dialog is open and catches up after", async () => {
    watch();
    dialogOpen = true;
    answer = "b";
    await pass(EVERY * 3);
    expect(check).not.toHaveBeenCalled();
    dialogOpen = false;
    await pass(EVERY);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("holds the refresh when a dialog opens during the check", async () => {
    watch();
    const respond = holdCheck();
    await pass(EVERY);
    dialogOpen = true;
    answer = "b";
    respond("b");
    await pass(EVERY * 3);
    expect(refresh).not.toHaveBeenCalled();
    dialogOpen = false;
    await pass(EVERY);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("backs off to 2 minutes on errors, then recovers", async () => {
    watch();
    answer = new Error("offline");
    await pass(EVERY);
    for (const [i, wait] of [20_000, 40_000, 80_000, 120_000, 120_000].entries()) {
      await pass(wait - 1);
      expect(check).toHaveBeenCalledTimes(i + 1);
      await pass(1);
      expect(check).toHaveBeenCalledTimes(i + 2);
    }
    expect(refresh).not.toHaveBeenCalled();
    answer = "b";
    await pass(120_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    const checks = check.mock.calls.length;
    await pass(EVERY);
    expect(check).toHaveBeenCalledTimes(checks + 1);
  });

  it("refreshes once and stops when the tab is gone", async () => {
    watch();
    answer = null;
    await pass(EVERY * 5);
    show("hidden");
    show("visible");
    await pass(EVERY * 5);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(check).toHaveBeenCalledTimes(1);
  });

  it("does nothing after it's stopped, even with a check in flight", async () => {
    watch();
    const respond = holdCheck();
    await pass(EVERY);
    stop();
    respond("b");
    show("hidden");
    show("visible");
    await pass(EVERY * 5);
    expect(check).toHaveBeenCalledTimes(1);
    expect(refresh).not.toHaveBeenCalled();
  });
});
