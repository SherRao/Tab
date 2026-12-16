import { describe, expect, it } from "vitest";
import cafe from "../__fixtures__/azure-receipts/cafe-cad.json";
import izakaya from "../__fixtures__/azure-receipts/izakaya-jpy.json";
import { toReceiptDraft, type AzureField, type AzureFields } from "../receipt-draft";

const money = (amount: number): AzureField => ({ type: "currency", valueCurrency: { amount } });
const text = (valueString: string): AzureField => ({ type: "string", valueString });
const count = (valueNumber: number): AzureField => ({ type: "number", valueNumber });
const list = (...lines: AzureFields[]): AzureField => ({
  type: "array",
  valueArray: lines.map((valueObject) => ({ type: "object", valueObject })),
});

const itemsOf = (currency: string, ...lines: AzureFields[]) =>
  toReceiptDraft({ Items: list(...lines) }, currency).items;

describe("toReceiptDraft", () => {
  it("reads a CAD receipt in cents", () => {
    expect(toReceiptDraft(cafe.analyzeResult.documents[0].fields, "CAD")).toEqual({
      merchant: "Maple Street Cafe",
      occurredOn: "2026-08-21",
      occurredTime: "12:42",
      items: [
        { name: "Latte", amountCents: 900, quantity: 2 },
        { name: "Croissant", amountCents: 425, quantity: 0 },
        { name: "Avocado Toast", amountCents: 1250, quantity: 0 },
      ],
      taxCents: 206,
      tipCents: 400,
      totalCents: 3181,
      usable: true,
    });
  });

  it("reads a JPY receipt in whole yen", () => {
    expect(toReceiptDraft(izakaya.analyzeResult.documents[0].fields, "JPY")).toEqual({
      merchant: "居酒屋 さくら",
      occurredOn: "2026-07-04",
      occurredTime: "19:42",
      items: [
        { name: "焼き鳥", amountCents: 1200, quantity: 2 },
        { name: "生ビール", amountCents: 550, quantity: 0 },
      ],
      taxCents: 175,
      tipCents: 0,
      totalCents: 1925,
      usable: true,
    });
  });

  it("is empty and unusable when nothing was read", () => {
    expect(toReceiptDraft({}, "CAD")).toEqual({
      merchant: "",
      occurredOn: "",
      occurredTime: "",
      items: [],
      taxCents: 0,
      tipCents: 0,
      totalCents: 0,
      usable: false,
    });
  });

  it("is usable with only a total, but not with only a merchant", () => {
    expect(toReceiptDraft({ Total: money(20) }, "CAD").usable).toBe(true);
    expect(toReceiptDraft({ MerchantName: text("Cafe") }, "CAD").usable).toBe(false);
  });
});

describe("amounts", () => {
  it("leaves out an amount with more decimals than the currency has", () => {
    const draft = toReceiptDraft(
      { Items: list({ TotalPrice: money(1.2) }, { TotalPrice: money(1200) }), Total: money(1.2) },
      "JPY",
    );
    expect(draft.totalCents).toBe(0);
    expect(draft.items.map((i) => i.amountCents)).toEqual([1200]);
    expect(toReceiptDraft({ Total: money(12.345) }, "CAD").totalCents).toBe(0);
  });

  it("converts without float error", () => {
    // 1.15 * 100 and 8.2 * 100 are not whole numbers in floating point.
    expect(toReceiptDraft({ Total: money(1.15) }, "CAD").totalCents).toBe(115);
    expect(toReceiptDraft({ Total: money(8.2) }, "CAD").totalCents).toBe(820);
  });

  it("leaves out numbers too large or small to be money", () => {
    expect(toReceiptDraft({ Total: money(1e21) }, "CAD").totalCents).toBe(0);
    expect(toReceiptDraft({ Total: money(1e-7) }, "CAD").totalCents).toBe(0);
  });

  it("multiplies a unit price by the quantity when the line has no total", () => {
    const items = itemsOf("CAD", { Price: money(3.33), Quantity: count(3) });
    expect(items).toEqual([{ name: "", amountCents: 999, quantity: 3 }]);
  });

  it("uses the unit price alone when there is no quantity", () => {
    expect(itemsOf("CAD", { Price: money(3.33) })[0].amountCents).toBe(333);
  });

  it("keeps a 1 cent difference between the items and the total", () => {
    const thirds = [3.33, 3.33, 3.33].map((amount) => ({ TotalPrice: money(amount) }));
    const draft = toReceiptDraft({ Items: list(...thirds), Total: money(10) }, "CAD");
    expect(draft.items.reduce((sum, i) => sum + i.amountCents, 0)).toBe(999);
    expect(draft.totalCents).toBe(1000);
  });

  it("drops lines with a negative, zero, or missing amount", () => {
    const items = itemsOf(
      "CAD",
      { Description: text("Discount"), TotalPrice: money(-2) },
      { Description: text("Water"), TotalPrice: money(0) },
      { Description: text("Thank you") },
      { Description: text("Soup"), TotalPrice: money(6) },
    );
    expect(items.map((i) => i.name)).toEqual(["Soup"]);
  });

  it("leaves a negative total blank", () => {
    expect(toReceiptDraft({ Total: money(-20) }, "CAD").totalCents).toBe(0);
  });
});

describe("quantities", () => {
  it("keeps a weighed line's amount and leaves its quantity blank", () => {
    const line = { Quantity: count(0.45), Price: money(4), TotalPrice: money(1.8) };
    expect(itemsOf("CAD", line)).toEqual([{ name: "", amountCents: 180, quantity: 0 }]);
  });

  it("drops a weighed line with only a unit price, which isn't what was paid", () => {
    expect(itemsOf("CAD", { Quantity: count(0.45), Price: money(4) })).toEqual([]);
  });

  it("ignores a product code read as a quantity", () => {
    const line = { Quantity: count(4011), TotalPrice: money(1.8) };
    expect(itemsOf("CAD", line)[0].quantity).toBe(0);
  });
});

describe("tax", () => {
  const taxLines = list({ Amount: money(0.5) }, { Amount: money(0.99) });

  it("sums the tax lines when no total tax was read", () => {
    expect(toReceiptDraft({ TaxDetails: taxLines }, "CAD").taxCents).toBe(149);
  });

  it("prefers the total tax to the tax lines", () => {
    const fields = { TotalTax: money(1.5), TaxDetails: taxLines };
    expect(toReceiptDraft(fields, "CAD").taxCents).toBe(150);
  });

  it("is left blank when the prices already include it", () => {
    const yen = { Items: list({ TotalPrice: money(1200) }), TotalTax: money(109) };
    expect(toReceiptDraft({ ...yen, Total: money(1200) }, "JPY").taxCents).toBe(0);
    expect(toReceiptDraft({ ...yen, Total: money(1309) }, "JPY").taxCents).toBe(109);

    const euro = { Items: list({ TotalPrice: money(10) }), TotalTax: money(1.67), Tip: money(2) };
    expect(toReceiptDraft({ ...euro, Total: money(12) }, "EUR").taxCents).toBe(0);
  });

  it("is kept when nothing else was read", () => {
    expect(toReceiptDraft({ TotalTax: money(1.5) }, "CAD").taxCents).toBe(150);
  });
});

describe("date and time", () => {
  const NOW = new Date("2026-07-05T12:00:00Z");
  /** `valueDate` is what Azure made of the `printed` date. */
  const dayOf = (printed: string, valueDate?: string, now = NOW) =>
    toReceiptDraft({ TransactionDate: { type: "date", content: printed, valueDate } }, "CAD", now)
      .occurredOn;

  it.each([
    ["a full year", "04/07/2026", "2026-07-04", "2026-07-04"],
    ["an old receipt with its full year", "2019-03-02", "2019-03-02", "2019-03-02"],
    ["a Japanese era year", "令和8年7月4日", "2026-07-04", "2026-07-04"],
    ["today where the merchant is ahead of UTC", "2026-07-06", "2026-07-06", "2026-07-06"],
    ["short numbers with the year first", "26/07/04", "2026-07-04", "2026-07-04"],
    ["short numbers Azure took the wrong way round", "25/11/25", "2025-11-25", "2025-11-25"],
    ["short numbers with one order in the last year", "30.06.26", undefined, "2026-06-30"],
    ["the same day and month", "07/07/25", "2007-07-25", "2025-07-07"],
  ])("fills %s", (_name, printed, valueDate, expected) => {
    expect(dayOf(printed, valueDate)).toBe(expected);
  });

  it.each([
    ["short numbers with two likely orders", "04/07/26", "2004-07-26"],
    ["a future day", "2026-07-07", "2026-07-07"],
    ["an old day without its full year", "4 Jul 26", "2004-07-26"],
    ["a date Azure couldn't place", "Jul 4", undefined],
    ["an impossible day", "2026-02-30", "2026-02-30"],
  ])("leaves %s blank", (_name, printed, valueDate) => {
    expect(dayOf(printed, valueDate)).toBe("");
  });

  it("settles short numbers by which order is recent", () => {
    // 25 November 2026, which Azure reads as 26 November 2025.
    const december = new Date("2026-12-16T12:00:00Z");
    expect(dayOf("25/11/26", "2025-11-26", december)).toBe("2026-11-25");
  });

  const day: AzureField = { type: "date", content: "2026-07-04", valueDate: "2026-07-04" };
  const occurred = (TransactionDate?: AzureField, valueTime?: string) => {
    const TransactionTime = { type: "time", valueTime };
    return toReceiptDraft({ TransactionDate, TransactionTime }, "CAD", NOW);
  };

  it("drops the seconds, and keeps midnight", () => {
    expect(occurred(day, "19:42:10").occurredTime).toBe("19:42");
    expect(occurred(day, "00:00:00").occurredTime).toBe("00:00");
  });

  it("keeps the date when the time can't be used", () => {
    for (const time of [undefined, "25:00:00"]) {
      expect(occurred(day, time)).toMatchObject({ occurredOn: "2026-07-04", occurredTime: "" });
    }
  });

  it("leaves the time blank without a date", () => {
    expect(occurred(undefined, "19:42:00")).toMatchObject({ occurredOn: "", occurredTime: "" });
  });
});

describe("text", () => {
  it("collapses whitespace and cuts names to the save limits", () => {
    const draft = toReceiptDraft(
      {
        MerchantName: text(`  Corner\n Shop ${"x".repeat(300)}`),
        Items: list({ Description: text("y".repeat(150)), TotalPrice: money(1) }),
      },
      "CAD",
    );
    expect(draft.merchant).toMatch(/^Corner Shop x+$/);
    expect(draft.merchant).toHaveLength(200);
    expect(draft.items[0].name).toHaveLength(100);
  });

  it("keeps the first 200 items", () => {
    const lines = Array.from({ length: 250 }, () => ({ TotalPrice: money(1) }));
    expect(itemsOf("CAD", ...lines)).toHaveLength(200);
  });
});
