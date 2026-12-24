import { describe, expect, it } from "vitest";
import { containsCardNumber, parsePaymentHandle } from "../payment-handle-rules";

const parse = (service: string, handle: string, label = "") =>
  parsePaymentHandle({ service, label, handle });

describe("parsePaymentHandle", () => {
  it.each([
    ["interac", "sam@example.com"],
    ["interac", "416-555-0199"],
    ["interac", "+1 (416) 555.0199"],
    ["interac", "(416) 555-0199"],
    ["interac", "123456789012345"],
    ["paypal", "sam@example.com"],
    ["paypal", "+44 20 7946 0958"],
    ["paypal", "SamRao1"],
    ["paypal", "s"],
    ["paypal", "a".repeat(20)],
    ["venmo", "4165550199"],
    ["venmo", "@sam-rao_1"],
    ["venmo", "samra"],
    ["venmo", `@${"a".repeat(30)}`],
  ])("accepts %s %j", (service, handle) => {
    expect(parse(service, handle)).toEqual({ ok: true, value: { service, label: null, handle } });
  });

  it.each([
    ["interac", ""],
    ["interac", "not an email"],
    ["interac", "samrao"],
    ["interac", "416-555-019"],
    ["interac", "1234567890123456"],
    ["interac", "1+4165550199"],
    ["interac", `${"a".repeat(250)}@example.com`],
    ["paypal", ""],
    ["paypal", "sam_rao"],
    ["paypal", "a".repeat(21)],
    ["paypal", "paypal.me/sam"],
    ["venmo", ""],
    ["venmo", "@sam"],
    ["venmo", "a".repeat(31)],
    ["venmo", "@@samrao"],
    ["venmo", "sam@example.com"],
    ["other", ""],
    ["other", "a".repeat(101)],
  ])("rejects %s %j", (service, handle) => {
    expect(parse(service, handle, "Wise")).toEqual({
      ok: false,
      error: `payment_${service}_invalid`,
    });
  });

  it("trims, and drops a name sent with a listed service", () => {
    expect(parse("interac", "  sam@example.com \n", "Wise")).toEqual({
      ok: true,
      value: { service: "interac", label: null, handle: "sam@example.com" },
    });
  });

  it("takes a name of 1 to 30 characters with an Other handle", () => {
    expect(parse("other", " @sam ", " Wise ")).toEqual({
      ok: true,
      value: { service: "other", label: "Wise", handle: "@sam" },
    });
    expect(parse("other", "a".repeat(100), "b".repeat(30)).ok).toBe(true);
    for (const label of ["", "   ", "b".repeat(31)]) {
      expect(parse("other", "@sam", label)).toEqual({ ok: false, error: "payment_other_invalid" });
    }
  });

  it.each(["", "zelle", "toString", "Venmo"])("rejects the unknown service %j", (service) => {
    expect(parse(service, "sam@example.com")).toEqual({
      ok: false,
      error: "payment_service_invalid",
    });
  });

  it("rejects a card number in an Other handle or name", () => {
    const rejected = { ok: false, error: "payment_card_number" };
    expect(parse("other", "4111 1111 1111 1111", "Card")).toEqual(rejected);
    expect(parse("other", "@sam", "4111-1111-1111-1111")).toEqual(rejected);
  });
});

describe("containsCardNumber", () => {
  it.each([
    "4111111111111111",
    "visa 4111-1111-1111-1111 exp 12/27",
    "4111 1111 1111 1111 123",
    "3782 822463 10005",
    "4222222222222",
  ])("finds one in %j", (text) => {
    expect(containsCardNumber(text)).toBe(true);
  });

  it.each([
    ["fails the Luhn check", "4111 1111 1111 1112"],
    ["has too few digits", "416-555-0199"],
    ["is split by other text", "41111111 and 11111111"],
  ])("ignores a number that %s", (_, text) => {
    expect(containsCardNumber(text)).toBe(false);
  });
});
