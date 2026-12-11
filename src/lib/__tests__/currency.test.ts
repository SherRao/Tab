import { describe, expect, it } from "vitest";
import {
  CURRENCIES,
  DEFAULT_CURRENCY,
  canChangeCurrency,
  currencyDecimals,
  isCurrencyCode,
} from "@/lib/currency";

describe("CURRENCIES", () => {
  it("lists each code once and includes the default", () => {
    expect(new Set(CURRENCIES).size).toBe(CURRENCIES.length);
    expect(CURRENCIES).toContain(DEFAULT_CURRENCY);
    expect(DEFAULT_CURRENCY).toBe("CAD");
  });

  it("has the expected decimals for every code", () => {
    const zero = new Set(["JPY", "KRW"]);
    for (const code of CURRENCIES) {
      expect([code, currencyDecimals(code)]).toEqual([code, zero.has(code) ? 0 : 2]);
    }
  });
});

describe("isCurrencyCode", () => {
  it("accepts listed codes", () => {
    expect(isCurrencyCode("CAD")).toBe(true);
    expect(isCurrencyCode("JPY")).toBe(true);
  });

  it("rejects anything that isn't an exact listed code", () => {
    for (const value of ["usd", "USD ", " CAD", "XYZ", "BHD", "", null, undefined, 1]) {
      expect(isCurrencyCode(value)).toBe(false);
    }
  });
});

describe("canChangeCurrency", () => {
  it("allows same-decimals changes with or without money", () => {
    expect(canChangeCurrency("CAD", "EUR", true)).toBe(true);
    expect(canChangeCurrency("CAD", "EUR", false)).toBe(true);
    expect(canChangeCurrency("JPY", "KRW", true)).toBe(true);
  });

  it("allows a change of decimals only without money", () => {
    expect(canChangeCurrency("CAD", "JPY", false)).toBe(true);
    expect(canChangeCurrency("JPY", "CAD", false)).toBe(true);
    expect(canChangeCurrency("CAD", "JPY", true)).toBe(false);
    expect(canChangeCurrency("JPY", "USD", true)).toBe(false);
  });
});
