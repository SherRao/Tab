/**
 * Turns the fields Azure's `prebuilt-receipt` model read from a photo into a
 * draft for the expense editor. Pure: `azure-receipt.ts` does the talking.
 */
import { MAX_DESCRIPTION_LEN, MAX_LINE_ITEMS, MAX_NAME_LEN } from "./action-errors";
import { currencyDecimals } from "./currency";
import { toCents } from "./format";

export interface ReceiptDraftItem {
  name: string;
  amountCents: number;
  /** Units on the line; 0 when there was one, a weight, or none was read. */
  quantity: number;
}

/** A field that wasn't read is an empty string or 0. */
export interface ReceiptDraft {
  merchant: string;
  items: ReceiptDraftItem[];
  taxCents: number;
  tipCents: number;
  totalCents: number;
  /** Whether enough was read to be worth reviewing: an item or a total. */
  usable: boolean;
}

/** The parts of Azure's `DocumentField` that a receipt uses. */
export interface AzureField {
  type: string;
  content?: string;
  valueString?: string;
  valueNumber?: number;
  valueCurrency?: { amount: number; currencySymbol?: string; currencyCode?: string };
  valueArray?: AzureField[];
  valueObject?: AzureFields;
}

export type AzureFields = { [name: string]: AzureField | undefined };

/** A larger count is more likely a product code read as a quantity. */
const MAX_QUANTITY = 999;

/**
 * An amount in minor units, or null when there is none to use. One with more
 * decimals than the currency has is a misreading (1.2 yen is probably 1,200),
 * so it is left out instead of rounded.
 */
function readAmount(field: AzureField | undefined, currency: string): number | null {
  const amount = field?.valueCurrency?.amount;
  if (typeof amount !== "number") return null;
  const digits = String(amount);
  const decimals = digits.split(".")[1]?.length ?? 0;
  if (decimals > currencyDecimals(currency)) return null;
  const cents = toCents(digits, currency);
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Tab stores no negative amounts, so a refund or a discount counts as not read. */
function readPositive(field: AzureField | undefined, currency: string): number {
  return Math.max(readAmount(field, currency) ?? 0, 0);
}

function readText(field: AzureField | undefined, maxLength: number): string {
  const text = field?.valueString ?? field?.content ?? "";
  return text.replace(/\s+/g, " ").trim().slice(0, maxLength).trimEnd();
}

function readLineAmount(line: AzureFields, currency: string): number | null {
  const lineTotal = readAmount(line.TotalPrice, currency);
  if (lineTotal != null) return lineTotal;
  const unitPrice = readAmount(line.Price, currency);
  const quantity = line.Quantity?.valueNumber;
  if (unitPrice == null || quantity == null) return unitPrice;
  return Number.isInteger(quantity) ? unitPrice * quantity : null;
}

function readItem(line: AzureFields, currency: string): ReceiptDraftItem | null {
  const amountCents = readLineAmount(line, currency);
  if (amountCents == null || amountCents <= 0) return null;
  const quantity = line.Quantity?.valueNumber ?? 0;
  const counted = Number.isInteger(quantity) && quantity > 1 && quantity <= MAX_QUANTITY;
  return {
    name: readText(line.Description, MAX_NAME_LEN),
    amountCents,
    quantity: counted ? quantity : 0,
  };
}

function readTax(fields: AzureFields, currency: string): number {
  const total = readAmount(fields.TotalTax, currency);
  if (total != null) return Math.max(total, 0);
  const lines = fields.TaxDetails?.valueArray ?? [];
  return lines.reduce((sum, line) => sum + readPositive(line.valueObject?.Amount, currency), 0);
}

/** `fields` is `analyzeResult.documents[0].fields`; `currency` is the tab's. */
export function toReceiptDraft(fields: AzureFields, currency: string): ReceiptDraft {
  const items = (fields.Items?.valueArray ?? [])
    .map((line) => readItem(line.valueObject ?? {}, currency))
    .filter((item) => item != null)
    .slice(0, MAX_LINE_ITEMS);
  const taxCents = readTax(fields, currency);
  const tipCents = readPositive(fields.Tip, currency);
  const totalCents = readPositive(fields.Total, currency);

  const itemsAndTip = items.reduce((sum, item) => sum + item.amountCents, tipCents);
  const taxInPrices = totalCents > 0 && itemsAndTip === totalCents;

  return {
    merchant: readText(fields.MerchantName, MAX_DESCRIPTION_LEN),
    items,
    taxCents: taxInPrices ? 0 : taxCents,
    tipCents,
    totalCents,
    usable: items.length > 0 || totalCents > 0,
  };
}
