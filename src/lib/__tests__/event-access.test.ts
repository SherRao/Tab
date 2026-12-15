import { describe, expect, it } from "vitest";
import { canEditEvent } from "@/lib/event-access";

const participants = [{ userId: 2 }, { userId: null }];
const owned = { event: { ownerId: 1 }, participants };

describe("canEditEvent", () => {
  it("allows the owner, even without a participant of their own", () => {
    expect(canEditEvent(1, owned)).toBe(true);
  });

  it("allows an account linked to a participant", () => {
    expect(canEditEvent(2, owned)).toBe(true);
  });

  it("refuses anyone else holding the link", () => {
    expect(canEditEvent(3, owned)).toBe(false);
    expect(canEditEvent(3, { event: { ownerId: null }, participants })).toBe(false);
  });
});
