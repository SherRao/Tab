import { describe, expect, it } from "vitest";
import { fill, fillParts, fillPlural, plural } from "@/content/format";

describe("fill", () => {
  it("fills multiple named placeholders", () => {
    expect(fill("{from} paid {to}", { from: "Maya", to: "Dev" })).toBe("Maya paid Dev");
  });

  it("stringifies numeric values and repeated slots", () => {
    expect(fill("{n} of {total} assigned ({n})", { n: 2, total: 5 })).toBe("2 of 5 assigned (2)");
  });

  it("leaves templates without placeholders unchanged", () => {
    expect(fill("Settle up", {})).toBe("Settle up");
  });

  it("throws when a placeholder has no value", () => {
    expect(() => fill("Hi {name}", {})).toThrow(/Missing copy variable "name"/);
  });

  it("does not treat inherited properties as values", () => {
    expect(() => fill("{toString}", {})).toThrow(/Missing copy variable/);
  });
});

describe("fillParts", () => {
  it("splits literal text from slot values in order", () => {
    const strong = { tag: "strong" };
    expect(fillParts("{from} paid {to} {amount}", { from: strong, to: "Dev", amount: 5 })).toEqual([
      strong,
      " paid ",
      "Dev",
      " ",
      5,
    ]);
  });

  it("throws when a placeholder has no value", () => {
    expect(() => fillParts("{a} and {b}", { a: 1 })).toThrow(/Missing copy variable "b"/);
  });
});

describe("plural", () => {
  const forms = { one: "person", other: "people" };

  it("selects one for exactly one", () => {
    expect(plural(1, forms)).toBe("person");
  });

  it("selects other for zero and many", () => {
    expect(plural(0, forms)).toBe("people");
    expect(plural(3, forms)).toBe("people");
  });

  it("fills the chosen form with the count", () => {
    const receipts = { one: "{count} receipt on file", other: "{count} receipts on file" };
    expect(fillPlural(1, receipts)).toBe("1 receipt on file");
    expect(fillPlural(4, receipts)).toBe("4 receipts on file");
  });
});
