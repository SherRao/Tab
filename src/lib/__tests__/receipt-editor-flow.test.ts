import { describe, expect, it } from "vitest";
import { editorInitialFromDraft } from "@/components/expense/draft-initial";
import { toReceiptDraft } from "../receipt-draft";
import { readReceipt } from "../receipt-payload";
import { EVERYONE } from "../split-value";
import cafe from "../__fixtures__/azure-receipts/cafe-cad.json";
import izakaya from "../__fixtures__/azure-receipts/izakaya-jpy.json";

const PEOPLE = [1, 2, 3];
/** The flow's blank form, with the viewer (2) already chosen as the payer. */
const BLANK = {
  description: "",
  payerId: 2,
  items: [],
  tax: "",
  tip: "",
  total: "",
  overall: EVERYONE,
};
const read = (receipt: typeof cafe | typeof izakaya, currency: string) =>
  toReceiptDraft(receipt.analyzeResult.documents[0].fields, currency);

/** What saving the untouched draft would send. */
const submitted = (receipt: typeof cafe | typeof izakaya, currency: string) => {
  const { total, ...initial } = editorInitialFromDraft(read(receipt, currency), BLANK, currency);
  return readReceipt(
    { ...initial, enteredTotal: total, listed: false },
    { peopleIds: PEOPLE, membersOf: () => [], currency },
  );
};

describe("scanned draft feeds the expense editor", () => {
  it("fills the whole form from a clean receipt, keeping the default payer", () => {
    expect(editorInitialFromDraft(read(cafe, "CAD"), BLANK, "CAD")).toEqual({
      description: "Maple Street Cafe",
      payerId: 2,
      occurredOn: "2026-08-21",
      occurredTime: "12:42",
      items: [
        { id: 0, name: "Latte", amount: "9.00", quantity: "2", split: EVERYONE },
        { id: 1, name: "Croissant", amount: "4.25", quantity: "", split: EVERYONE },
        { id: 2, name: "Avocado Toast", amount: "12.50", quantity: "", split: EVERYONE },
      ],
      tax: "2.06",
      tip: "4.00",
      total: "31.81",
      overall: EVERYONE,
    });
  });

  it("shows yen without decimals and leaves a missing tip blank", () => {
    const initial = editorInitialFromDraft(read(izakaya, "JPY"), BLANK, "JPY");
    expect(initial.items.map((i) => i.amount)).toEqual(["1200", "550"]);
    expect(initial).toMatchObject({ tax: "175", tip: "", total: "1925" });
  });

  it.each([
    [cafe, "CAD"],
    [izakaya, "JPY"],
  ])("keeps items + tax + tip equal to the total", (receipt, currency) => {
    const draft = read(receipt, currency);
    const items = draft.items.reduce((sum, item) => sum + item.amountCents, 0);
    expect(items + draft.taxCents + draft.tipCents).toBe(draft.totalCents);
  });

  it("splits a line with a scanned quantity equally until someone assigns units", () => {
    const { payload } = submitted(cafe, "CAD");
    expect(payload.items[0]).toMatchObject({ name: "Latte", quantity: 2 });
    expect(payload.shares.filter((s) => s.itemIndex === 0)).toEqual(
      PEOPLE.map((participantId) => ({
        participantId,
        itemIndex: 0,
        weightType: "equal",
        weightValue: 10000,
      })),
    );
  });

  it("leaves nothing for Everything else when the receipt adds up, split between everyone", () => {
    const { payload, overallCents, problems } = submitted(cafe, "CAD");
    expect(overallCents).toBe(0);
    expect(problems).toEqual([]);
    expect(payload.leftover).toBe("shares");
    expect(payload.shares.filter((s) => s.itemIndex == null)).toHaveLength(3);
  });

  it("leaves the payer for a person to choose when the viewer isn't on the tab", () => {
    const blank = { ...BLANK, payerId: undefined };
    expect(editorInitialFromDraft(read(cafe, "CAD"), blank, "CAD").payerId).toBeUndefined();
  });

  it("opens on the total when nothing was read, keeping the merchant", () => {
    const draft = toReceiptDraft({ MerchantName: { type: "string", valueString: "Cafe" } }, "CAD");
    expect(editorInitialFromDraft(draft, BLANK, "CAD")).toMatchObject({
      description: "Cafe",
      items: [],
      total: "",
    });
  });
});
