import { describe, expect, it } from "vitest";
import { editorInitialFromDraft } from "@/components/expense/draft-initial";
import { emptyItem } from "@/components/expense/line-item-row";
import { buildItemShares } from "../item-shares";
import { toReceiptDraft } from "../receipt-draft";
import cafe from "../__fixtures__/azure-receipts/cafe-cad.json";
import izakaya from "../__fixtures__/azure-receipts/izakaya-jpy.json";

const EVERYONE = [1, 2, 3];
/** The flow's blank form, with the viewer (2) already chosen as the payer. */
const BLANK = {
  description: "",
  payerId: 2,
  items: [emptyItem()],
  tax: "",
  tip: "",
  total: "",
  splitMode: "itemized" as const,
  selectedParticipantIds: EVERYONE,
};
const read = (receipt: typeof cafe | typeof izakaya, currency: string) =>
  toReceiptDraft(receipt.analyzeResult.documents[0].fields, currency);

describe("scanned draft feeds the expense editor", () => {
  it("fills the whole form from a clean receipt, keeping the default payer", () => {
    const line = { participantIds: EVERYONE, groupIds: [], participantQuantities: {} };
    expect(editorInitialFromDraft(read(cafe, "CAD"), BLANK, "CAD")).toEqual({
      description: "Maple Street Cafe",
      payerId: 2,
      occurredOn: "2026-08-21",
      occurredTime: "12:42",
      items: [
        { name: "Latte", amount: "9.00", quantity: "2", ...line },
        { name: "Croissant", amount: "4.25", quantity: "", ...line },
        { name: "Avocado Toast", amount: "12.50", quantity: "", ...line },
      ],
      tax: "2.06",
      tip: "4.00",
      total: "31.81",
      splitMode: "itemized",
      selectedParticipantIds: EVERYONE,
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
    const { items } = editorInitialFromDraft(read(cafe, "CAD"), BLANK, "CAD");
    const shares = buildItemShares([{ ...items[0], quantity: Number(items[0].quantity) }]);
    expect(shares).toEqual(
      EVERYONE.map((participantId) => ({
        participantId,
        itemIndex: 0,
        weightType: "equal",
        weightValue: 10000,
      })),
    );
  });

  it("leaves the payer for a person to choose when the viewer isn't on the tab", () => {
    const blank = { ...BLANK, payerId: undefined };
    expect(editorInitialFromDraft(read(cafe, "CAD"), blank, "CAD").payerId).toBeUndefined();
  });

  it("opens on one blank line when nothing was read, keeping the merchant", () => {
    const draft = toReceiptDraft({ MerchantName: { type: "string", valueString: "Cafe" } }, "CAD");
    expect(editorInitialFromDraft(draft, BLANK, "CAD")).toMatchObject({
      description: "Cafe",
      items: [{ name: "", amount: "", participantIds: [] }],
      total: "",
    });
  });
});
