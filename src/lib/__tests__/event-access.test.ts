import { describe, expect, it } from "vitest";
import { canEditEvent } from "@/lib/event-access";

const people = [{ userId: 2 }, { userId: null }];

describe("canEditEvent", () => {
  it("allows the owner, even without a participant of their own", () => {
    expect(canEditEvent(1, 1, people)).toBe(true);
  });

  it("allows an account linked to a participant", () => {
    expect(canEditEvent(2, 1, people)).toBe(true);
  });

  it("refuses anyone else holding the link", () => {
    expect(canEditEvent(3, 1, people)).toBe(false);
    expect(canEditEvent(3, null, people)).toBe(false);
  });
});
