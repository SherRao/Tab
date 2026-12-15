import type { ResolvingMetadata } from "next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EventPreview } from "../queries";

const getEventPreviewByToken = vi.fn<(token: string) => Promise<EventPreview | null>>();
vi.mock("../queries", () => ({ getEventPreviewByToken }));

const { eventPageMetadata } = await import("../event-metadata");

const images = [{ url: "https://tab.test/opengraph-image.png" }];
const parent = Promise.resolve({
  openGraph: { siteName: "Tab", images },
}) as unknown as ResolvingMetadata;
const copy = {
  missing: "Tab not found",
  people: { one: "{count} person", other: "{count} people" },
};

const trip: EventPreview = {
  name: "Lisbon trip",
  startsOn: "2026-07-04",
  endsOn: null,
  currency: "EUR",
  participantCount: 4,
};

const metadataFor = (template: string) =>
  eventPageMetadata(template, copy)({ params: Promise.resolve({ token: "abc" }) }, parent);

describe("eventPageMetadata", () => {
  beforeEach(() => getEventPreviewByToken.mockReset());

  it("titles the page from the template and the preview from the tab's name", async () => {
    getEventPreviewByToken.mockResolvedValue(trip);
    const description = "Jul 4, 2026 · 4 people · EUR";
    expect(await metadataFor("Settings · {eventName}")).toEqual({
      title: "Settings · Lisbon trip",
      description,
      openGraph: { type: "website", siteName: "Tab", images, title: "Lisbon trip", description },
    });
    expect(getEventPreviewByToken).toHaveBeenCalledWith("abc");
  });

  it("leaves out the date of an undated tab", async () => {
    getEventPreviewByToken.mockResolvedValue({ ...trip, startsOn: null, participantCount: 1 });
    expect((await metadataFor("{eventName}")).description).toBe("1 person · EUR");
  });

  it("sets only the missing title, keeping the site preview, for an unknown token", async () => {
    getEventPreviewByToken.mockResolvedValue(null);
    expect(await metadataFor("{eventName}")).toEqual({ title: "Tab not found" });
  });
});
