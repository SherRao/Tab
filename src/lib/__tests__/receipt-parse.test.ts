import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseReceipt } from "../receipt-parse";

const fixture = (name: string) =>
  readFileSync(path.join(__dirname, "../__fixtures__/receipts", name), "utf8");

describe("parseReceipt", () => {
  it("parses a clean receipt fully", () => {
    const draft = parseReceipt(fixture("clean.txt"), "CAD");
    expect(draft.items).toEqual([
      { name: "2x Latte", amountCents: 900 },
      { name: "1x Croissant", amountCents: 425 },
      { name: "Avocado Toast", amountCents: 1250 },
    ]);
    expect(draft.taxCents).toBe(206);
    expect(draft.tipCents).toBe(400);
    expect(draft.totalCents).toBe(3181);
    expect(draft.usable).toBe(true);
    expect(draft.confidence).toBe(1);
  });

  it("parses a no-tip receipt and ignores payment footer lines", () => {
    const draft = parseReceipt(fixture("no-tip.txt"), "CAD");
    expect(draft.items).toEqual([
      { name: "3x Street Tacos", amountCents: 1050 },
      { name: "Chips & Guac", amountCents: 675 },
      { name: "2x Horchata", amountCents: 700 },
      { name: "Margarita Pitcher", amountCents: 2200 },
    ]);
    expect(draft.taxCents).toBe(370);
    expect(draft.tipCents).toBe(0);
    expect(draft.totalCents).toBe(4995);
    expect(draft.items.some((i) => /^(cash|change)/i.test(i.name))).toBe(false);
  });

  it("handles comma-decimal amounts", () => {
    const draft = parseReceipt(fixture("comma-decimal.txt"), "CAD");
    expect(draft.items).toEqual([
      { name: "Spaghetti", amountCents: 1850 },
      { name: "Tiramisu", amountCents: 900 },
      { name: "Sparkling Water", amountCents: 500 },
    ]);
    expect(draft.taxCents).toBe(293);
    expect(draft.tipCents).toBe(488);
    expect(draft.totalCents).toBe(4031);
  });

  it("treats 'Total Nachos' as an item, not the grand total", () => {
    const draft = parseReceipt(fixture("total-named-items.txt"), "CAD");
    expect(draft.items).toContainEqual({ name: "Total Nachos", amountCents: 1125 });
    expect(draft.items).toContainEqual({ name: "2x Total Taos", amountCents: 950 });
    expect(draft.items).toContainEqual({ name: "Guacamole", amountCents: 800 });
    expect(draft.totalCents).toBe(3722);
    expect(draft.taxCents).toBe(231);
    expect(draft.tipCents).toBe(616);
    expect(draft.usable).toBe(true);
  });

  it("marks an unreadable receipt as unusable", () => {
    const draft = parseReceipt(fixture("unreadable.txt"), "CAD");
    expect(draft.items).toHaveLength(0);
    expect(draft.totalCents).toBe(0);
    expect(draft.usable).toBe(false);
    expect(draft.confidence).toBe(0);
  });

  it("uses the last total-labeled line when several exist", () => {
    const draft = parseReceipt("Subtotal 10.00\nTotal 5.00\nTotal 15.00\n", "CAD");
    expect(draft.totalCents).toBe(1500);
  });

  it("classifies tip-only + 'Total Due' receipts without creating line items", () => {
    const draft = parseReceipt(fixture("tip-total-only.txt"), "CAD");
    expect(draft.items).toHaveLength(0);
    expect(draft.tipCents).toBe(400);
    expect(draft.totalCents).toBe(3181);
    expect(draft.usable).toBe(true);
  });

  it("handles label variants: parentheticals, 'Suggested Tip', 'Due', 'Tax Due'", () => {
    expect(parseReceipt("Tip (18%) 4.00", "CAD").tipCents).toBe(400);
    expect(parseReceipt("Suggested Tip 4.00", "CAD").tipCents).toBe(400);
    expect(parseReceipt("Due 31.81", "CAD").totalCents).toBe(3181);
    expect(parseReceipt("Tax Due 2.06", "CAD").taxCents).toBe(206);
    expect(parseReceipt("Amount Due 31.81", "CAD").totalCents).toBe(3181);
    for (const line of ["Tip (18%) 4.00", "Suggested Tip 4.00", "Due 31.81", "Tax Due 2.06"]) {
      expect(parseReceipt(line, "CAD").items).toHaveLength(0);
    }
  });

  it("reads amounts with currency symbols and thousands separators", () => {
    const draft = parseReceipt("Banquet $1,234.56\nVino € 1.234,56\nPane £2,50\n", "CAD");
    expect(draft.items.map((i) => i.amountCents)).toEqual([123456, 123456, 250]);
  });
});

describe("parseReceipt for a currency with no minor unit", () => {
  it("reads yen amounts as whole minor units", () => {
    const draft = parseReceipt(
      [
        "Ramen ¥1,200",
        "Gyoza ￥450",
        "Edamame 380円",
        "Highball 500",
        "Karaage¥680 ※",
        "Rice JPY 200",
        "Bag ¥5",
        "Subtotal ¥3,415",
        "Tax ¥341",
        "Total ¥3,756",
      ].join("\n"),
      "JPY",
    );
    expect(draft.items).toEqual([
      { name: "Ramen", amountCents: 1200 },
      { name: "Gyoza", amountCents: 450 },
      { name: "Edamame", amountCents: 380 },
      { name: "Highball", amountCents: 500 },
      { name: "Karaage", amountCents: 680 },
      { name: "Rice", amountCents: 200 },
      { name: "Bag", amountCents: 5 },
    ]);
    expect(draft.taxCents).toBe(341);
    expect(draft.totalCents).toBe(3756);
    expect(draft.confidence).toBe(1);
  });

  it("reads a price followed by the reduced-tax marker", () => {
    expect(parseReceipt("Ramen ¥1,200 軽", "JPY").items).toEqual([
      { name: "Ramen", amountCents: 1200 },
    ]);
  });

  it("reads won amounts with either thousands separator", () => {
    const draft = parseReceipt("Bibimbap ₩12,000\nSoju 5.000\nTotal 17,000원", "KRW");
    expect(draft.items.map((i) => i.amountCents)).toEqual([12000, 5000]);
    expect(draft.totalCents).toBe(17000);
  });

  it("does not take dates, times, phone numbers, ids, or quantities for prices", () => {
    const draft = parseReceipt(
      [
        "TEL 03-1234-5678",
        "Shibuya (03) 1234 5678",
        "Dec 11, 2026",
        "11 December 2026",
        "2026/12/11 19:30",
        "2026年12月11日",
        "Opened 19:30",
        "Table 112",
        "Receipt No. 004512",
        "Register #1042",
        "〒150-0002",
        "Beer x2",
        "Guests 12",
        "Coupon -¥100",
        "JAN 4901234567894",
      ].join("\n"),
      "JPY",
    );
    expect(draft.items).toEqual([]);
    expect(draft.totalCents).toBe(0);
    expect(draft.usable).toBe(false);
  });

  it.each([
    "No 1234",
    "TRANS 98765",
    "Trans No: 98765",
    "Year 2026",
    "Points 1500",
    "Points Balance: 1500",
    "Room 305",
    "1-2-3 Dogenzaka 150",
    "8% 341",
    "(10%) 1500",
  ])("does not read the numbered line %j as an item", (line) => {
    expect(parseReceipt(line, "JPY")).toMatchObject({ items: [], totalCents: 0, usable: false });
  });

  it.each([
    ["Ramen 1200", "Ramen", 1200],
    ["Room Service 1200", "Room Service", 1200],
    ["No Onion Ramen 850", "No Onion Ramen", 850],
    ["Year End Set 3000", "Year End Set", 3000],
    ["Points Card 300", "Points Card", 300],
    ["Trans Fat Free Chips 250", "Trans Fat Free Chips", 250],
    ["8% Beer 500", "8% Beer", 500],
    ["Milk 3.6% 198", "Milk 3.6%", 198],
    ["7-11 Coffee 150", "7-11 Coffee", 150],
    ["Room ¥305", "Room", 305],
    ["Points 1,500", "Points", 1500],
  ])("still reads %j as an item", (line, name, amountCents) => {
    expect(parseReceipt(line, "JPY").items).toEqual([{ name, amountCents }]);
  });

  it("does not apply the numbered-line rules to two-decimal prices", () => {
    expect(parseReceipt("Room 305.00\n8% 3.41", "CAD").items).toEqual([
      { name: "Room", amountCents: 30500 },
      { name: "8%", amountCents: 341 },
    ]);
  });

  it("leaves whole numbers alone on a two-decimal tab", () => {
    expect(parseReceipt("Ramen ¥1,200\nHighball 500", "CAD").usable).toBe(false);
  });
});

describe("parseReceipt with Japanese labels", () => {
  const parse = (...lines: string[]) => parseReceipt(lines.join("\n"), "JPY");

  it("fills total and tax, and ignores subtotal, tendered, and change", () => {
    const draft = parse(
      "ラーメン ¥1,200",
      "餃子 ¥300",
      "小計 ¥1,500",
      "消費税 ¥150",
      "合計 ¥1,650",
      "お預り ¥2,000",
      "お釣り ¥350",
    );
    expect(draft.items).toEqual([
      { name: "ラーメン", amountCents: 1200 },
      { name: "餃子", amountCents: 300 },
    ]);
    expect(draft.taxCents).toBe(150);
    expect(draft.totalCents).toBe(1650);
    expect(draft.confidence).toBe(1);
  });

  it("reads spaced and annotated labels", () => {
    const draft = parse(
      "定食 ¥1,000",
      "小　計 ¥1,000",
      "消費税等（10%） ¥100",
      "消費税8% ¥8",
      "合 計（税込） ¥1,108",
      "お預かり ¥2,000",
      "おつり ¥892",
    );
    expect(draft.items).toEqual([{ name: "定食", amountCents: 1000 }]);
    expect(draft.taxCents).toBe(108);
    expect(draft.totalCents).toBe(1108);
  });

  it("does not add tax that the prices already include", () => {
    const draft = parse("ラーメン ¥1,500", "合計 ¥1,500", "消費税 ¥136");
    expect(draft.taxCents).toBe(0);
    expect(draft.totalCents).toBe(1500);
    expect(draft.confidence).toBe(1);
  });

  it("does not take a taxable base for the tax", () => {
    expect(parse("消費税10%対象 ¥1,500").taxCents).toBe(0);
  });
});

describe("parseReceipt for a currency it has no price pattern for", () => {
  it("returns an unusable empty draft", () => {
    expect(parseReceipt("Shawarma 1.250\nCoffee 2.50\nTotal 3.750", "BHD")).toEqual({
      items: [],
      taxCents: 0,
      tipCents: 0,
      totalCents: 0,
      confidence: 0,
      usable: false,
    });
  });
});
