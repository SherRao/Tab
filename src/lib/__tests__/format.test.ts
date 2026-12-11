import { describe, expect, it } from "vitest";
import { currencySymbol, formatCents, toBasisPoints, toCents, toFixedMoney } from "@/lib/format";

describe("formatCents", () => {
  it("uses the currency's full symbol and decimals", () => {
    expect(formatCents(123450, "CAD")).toBe("CA$1,234.50");
    expect(formatCents(123450, "USD")).toBe("$1,234.50");
    expect(formatCents(123450, "EUR")).toBe("€1,234.50");
    expect(formatCents(1235, "JPY")).toBe("¥1,235");
    expect(formatCents(1774, "CAD")).toBe("CA$17.74");
  });

  it("keeps the sign and single cents", () => {
    expect(formatCents(-5, "CAD")).toBe("-CA$0.05");
    expect(formatCents(0, "JPY")).toBe("¥0");
  });
});

describe("currencySymbol", () => {
  it("matches the formatter's symbol", () => {
    expect(currencySymbol("CAD")).toBe("CA$");
    expect(currencySymbol("USD")).toBe("$");
    expect(currencySymbol("JPY")).toBe("¥");
    expect(currencySymbol("CHF")).toBe("CHF");
  });
});

describe("toFixedMoney", () => {
  it("writes exactly the currency's decimals", () => {
    expect(toFixedMoney(1234, "CAD")).toBe("12.34");
    expect(toFixedMoney(5, "CAD")).toBe("0.05");
    expect(toFixedMoney(0, "CAD")).toBe("0.00");
    expect(toFixedMoney(-1234, "CAD")).toBe("-12.34");
    expect(toFixedMoney(1234, "JPY")).toBe("1234");
    expect(toFixedMoney(0, "JPY")).toBe("0");
  });
});

describe("toCents", () => {
  it("parses two-decimal amounts", () => {
    expect(toCents("12.34", "CAD")).toBe(1234);
    expect(toCents("12", "CAD")).toBe(1200);
    expect(toCents("12.3", "CAD")).toBe(1230);
    expect(toCents(".5", "CAD")).toBe(50);
    expect(toCents("1,234.50", "CAD")).toBe(123450);
    expect(toCents(" $1,234.50 ", "USD")).toBe(123450);
    expect(toCents("CA$17.74", "CAD")).toBe(1774);
  });

  it("rounds extra decimals half up on the digits, not through a float", () => {
    // 12.345 * 100 is 1234.4999… as a float; the string rule gives 1235.
    expect(toCents("12.345", "CAD")).toBe(1235);
    expect(toCents("12.344", "CAD")).toBe(1234);
    expect(toCents("0.005", "CAD")).toBe(1);
    expect(toCents("-12.345", "CAD")).toBe(-1235);
  });

  it("parses zero-decimal amounts", () => {
    expect(toCents("1,200", "JPY")).toBe(1200);
    expect(toCents("¥1,200", "JPY")).toBe(1200);
    expect(toCents("1200.6", "JPY")).toBe(1201);
    expect(toCents("1200.4", "JPY")).toBe(1200);
  });

  it("accepts commas only between groups of three digits before the point", () => {
    expect(toCents("1,250", "CAD")).toBe(125000);
    expect(toCents("1,234,567.50", "CAD")).toBe(123456750);
    expect(toCents("-CA$1,250.5", "CAD")).toBe(-125050);
    expect(toCents("¥1,234,567", "JPY")).toBe(1234567);
    for (const v of ["12,50", "1,25.00", "1,2500", "1250,000", "0,250", "1.250,00", ",50"]) {
      expect(toCents(v, "CAD"), v).toBeNaN();
    }
    for (const v of ["12,50", "1,", ",", "1,,250"]) expect(toCents(v, "JPY"), v).toBeNaN();
  });

  it("keeps negatives", () => {
    expect(toCents("-5", "CAD")).toBe(-500);
    expect(toCents("-CA$5", "CAD")).toBe(-500);
  });

  it("reads blank as 0 and junk as NaN", () => {
    expect(toCents("", "CAD")).toBe(0);
    expect(toCents("  ", "JPY")).toBe(0);
    expect(toCents("abc", "CAD")).toBeNaN();
    expect(toCents("1.2.3", "CAD")).toBeNaN();
    expect(toCents(".", "CAD")).toBeNaN();
    expect(toCents("-", "CAD")).toBeNaN();
  });
});

describe("toBasisPoints", () => {
  it("parses percentages into basis points", () => {
    expect(toBasisPoints("12.5")).toBe(1250);
    expect(toBasisPoints("12.5%")).toBe(1250);
    expect(toBasisPoints("100")).toBe(10000);
    expect(toBasisPoints("33.335")).toBe(3334);
    expect(toBasisPoints("")).toBe(0);
    expect(toBasisPoints("x")).toBeNaN();
    expect(toBasisPoints("1,000%")).toBe(100000);
    expect(toBasisPoints("12,5")).toBeNaN();
  });
});
