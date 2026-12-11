import { beforeEach, describe, expect, it, vi } from "vitest";

const getEventNameByToken = vi.fn<(token: string) => Promise<string | null>>();
vi.mock("../queries", () => ({ getEventNameByToken }));

const { eventPageMetadata } = await import("../event-metadata");

describe("eventPageMetadata", () => {
  beforeEach(() => getEventNameByToken.mockReset());

  it("fills the template with the tab's name", async () => {
    getEventNameByToken.mockResolvedValue("Lisbon trip");
    const metadata = await eventPageMetadata(
      Promise.resolve({ token: "abc" }),
      "Settings · {eventName}",
      "Tab not found",
    );
    expect(getEventNameByToken).toHaveBeenCalledWith("abc");
    expect(metadata).toEqual({ title: "Settings · Lisbon trip" });
  });

  it("uses the missing title when the token matches no tab", async () => {
    getEventNameByToken.mockResolvedValue(null);
    const metadata = await eventPageMetadata(
      Promise.resolve({ token: "gone" }),
      "{eventName}",
      "Tab not found",
    );
    expect(metadata).toEqual({ title: "Tab not found" });
  });
});
