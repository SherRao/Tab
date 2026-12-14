import { describe, expect, it } from "vitest";
import { editorInitialFromDraft } from "@/components/expense/draft-initial";
import { buildItemShares } from "../item-shares";
import { toReceiptDraft } from "../receipt-draft";
import cafe from "../__fixtures__/azure-receipts/cafe-cad.json";
import izakaya from "../__fixtures__/azure-receipts/izakaya-jpy.json";

const EVERYONE = [1, 2, 3];
const read = (receipt: typeof cafe | typeof izakaya, currency: string) =>
  toReceiptDraft(receipt.analyzeResult.documents[0].fields, currency);

describe("scanned draft feeds the expense editor", () => {
  it("fills the whole form from a clean receipt, except who paid", () => {
    const line = { participantIds: EVERYONE, participantQuantities: {} };
    expect(editorInitialFromDraft(read(cafe, "CAD"), EVERYONE, "CAD")).toEqual({
      description: "Maple Street Cafe",
      payerId: undefined,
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
    const initial = editorInitialFromDraft(read(izakaya, "JPY"), EVERYONE, "JPY");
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
    const { items } = editorInitialFromDraft(read(cafe, "CAD"), EVERYONE, "CAD");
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

  it("opens on one blank line when nothing was read, keeping the merchant", () => {
    const draft = toReceiptDraft({ MerchantName: { type: "string", valueString: "Cafe" } }, "CAD");
    expect(editorInitialFromDraft(draft, EVERYONE, "CAD")).toMatchObject({
      description: "Cafe",
      items: [{ name: "", amount: "", participantIds: [] }],
      total: "",
    });
  });
});
