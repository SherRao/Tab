import { currencyDecimals } from "./currency";

export interface ReceiptDraftItem {
  name: string;
  amountCents: number;
}

export interface ReceiptDraft {
  items: ReceiptDraftItem[];
  taxCents: number;
  tipCents: number;
  totalCents: number;
  confidence: number;
  usable: boolean;
}

const AMOUNT_RE =
  /(?:[$€£])?\s*(\d{1,3}(?:\.\d{3})+,\d{2}|\d{1,3}(?:,\d{3})+\.\d{2}|\d+[.,]\d{2})(?!\d)/g;

/**
 * For currencies with no minor unit, a bare number is too common to match
 * anywhere: the amount has to end the line (bar a tax marker) and stand alone
 * or follow a currency symbol, so "03-1234-5678", "12:30", and "x2" never match.
 * A leading minus (a discount) doesn't match either.
 */
const WHOLE_AMOUNT_RE =
  /(?:(?<![-−])(?:[¥￥₩]|\b(?:JPY|KRW))\s*|(?<=^|\s))(\d{1,3}(?:[,.]\d{3})+|\d+)\s*(?:円|원)?(?=\s*[*※軽]?\s*$)/i;
/** A symbol or thousands separator: the number is written as money. */
const MONEY_MARK_RE = /[¥￥₩円원,.]|JPY|KRW/i;
/** An unmarked price: 3 to 7 digits, which leaves out quantities and barcodes. */
const UNMARKED_PRICE_RE = /^[1-9]\d{2,6}$/;
/** Lines where an unmarked trailing number is a date, time, phone number, or id. */
const NOT_A_PRICE_RE =
  /\b(?:tel|phone|fax|date|time|table|order|receipt|invoice|check|guests?|qty|reg(?:ister)?)\b|\bno\.|[#〒]|電話|\d{1,2}:\d{2}|\d{4}[/-]\d{1,2}|\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b.*\b(?:19|20)\d{2}$|\d{2,4}[)\s-]\s*\d{3,4}[\s-]\d{3,4}/i;

/**
 * Whole lines whose unmarked number isn't a price. Each is anchored so that a
 * longer name ("Room Service", "No Onion Ramen") still reads as an item.
 */
const NUMBERED_LINE_RES = [
  // A label and its number, nothing else: "No 1234", "Points: 1500", "Room 305".
  /^(?:no|trans(?:action)?|txn|year|room|points?(?:\s+(?:balance|earned))?)(?:\s+(?:no|id))?\s*[.:：]?\s*\d+$/i,
  // A tax rate and the amount it applies to: "8% 341", "(10%) 1500".
  /^[(（]?\s*\d{1,2}\s*[%％]\s*[)）]?\s*[:：]?\s*\d+$/,
  // A Japanese block address leading the line: "1-2-3 Dogenzaka 150".
  /^\d{1,2}[-−]\d{1,3}[-−]\d{1,3}\s+\D.*\d$/,
];

const SUBTOTAL_RE = /^sub\s?tot/i;
const TAX_RE = /^(?:sales\s)?tax\b|^imposta\b/i;
const TIP_RE = /^(?:suggested\s+)?tip\b|^gratuity\b|^servizio\b|^service\b/i;
const TOTAL_RE = /^total\b|^balance\s?due\b|^amount\s?due\b|^due\b|^totale\b|^grand\s?total\b/i;
const IGNORE_RE =
  /^(?:cash|change|visa|master(?:card)?|amex|discover|debit|credit|card|thank|order|table|check|server|guest|receipt|store|paid)\b/i;

// Japanese labels, matched with spaces and parentheticals removed ("合 計（税込）").
// Total and tax must be the whole label, so "消費税10%対象" (a taxable base) isn't tax.
const JA_TOTAL_RE = /^合計$/;
const JA_TAX_RE = /^消費税等?(?:\d+[%％])?$/;
/** Subtotal, cash tendered, change. */
const JA_IGNORE_RE = /^(?:小計|お預か?り|お釣|おつり)/;

const FILLER_RE = /\b(?:due|amount|usd|cad|eur)\b/gi;

function labelRemainderIsEmpty(name: string, labelMatch: RegExpMatchArray): boolean {
  const rest = cleanName(name.slice(labelMatch[0].length).replace(FILLER_RE, " "));
  return rest === "";
}

/** `cleaned` is an `AMOUNT_RE` capture: digits and separators only. */
function parseAmountCents(cleaned: string): number {
  let normalized: string;
  // European: 1.234,56 — dots are thousands, comma is decimal
  if (/^\d{1,3}(?:\.\d{3})+,\d{2}$/.test(cleaned)) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else if (cleaned.includes(".")) {
    normalized = cleaned.replace(/,/g, "");
  } else {
    normalized = cleaned.replace(/,/g, ".");
  }
  const value = Number(normalized);
  if (!Number.isFinite(value)) return NaN;
  return Math.round(value * 100);
}

function cleanName(raw: string): string {
  return raw
    .replace(/[\s\-–—:.•*·]+$/g, "")
    .replace(/^[\s\-–—:.•*·]+/g, "")
    .trim();
}

/** A price found on a line: where it starts and its value in minor units. */
interface LineAmount {
  index: number;
  amountCents: number;
}

/** The last two-decimal price on the line. */
function findDecimalAmount(line: string): LineAmount | null {
  const last = [...line.matchAll(AMOUNT_RE)].at(-1);
  return last ? { index: last.index, amountCents: parseAmountCents(last[1]) } : null;
}

/** The whole-number price ending the line, for currencies with no minor unit. */
function findWholeAmount(line: string): LineAmount | null {
  const match = WHOLE_AMOUNT_RE.exec(line);
  if (!match) return null;
  const [text, digits] = match;
  if (!MONEY_MARK_RE.test(text)) {
    const trimmed = line.trim();
    const numbered = NUMBERED_LINE_RES.some((re) => re.test(trimmed));
    if (!UNMARKED_PRICE_RE.test(digits) || NOT_A_PRICE_RE.test(trimmed) || numbered) return null;
  }
  return { index: match.index, amountCents: Number(digits.replace(/[,.]/g, "")) };
}

/**
 * Draft an expense from OCR text. Amounts are integers in the minor unit of
 * `currency`, the tab's ISO code.
 */
export function parseReceipt(text: string, currency: string): ReceiptDraft {
  const decimals = currencyDecimals(currency);
  // No price pattern for other scales; reading them as ×100 would be wrong.
  if (decimals !== 0 && decimals !== 2) {
    return { items: [], taxCents: 0, tipCents: 0, totalCents: 0, confidence: 0, usable: false };
  }
  const findAmount = decimals === 0 ? findWholeAmount : findDecimalAmount;
  const items: ReceiptDraftItem[] = [];
  let taxCents = 0;
  let tipCents = 0;
  let totalCents = 0;
  let japaneseTaxCents = 0;

  for (const line of text.split(/\r?\n/)) {
    const found = findAmount(line);
    if (!found || !Number.isFinite(found.amountCents)) continue;
    const { amountCents } = found;

    const name = cleanName(line.slice(0, found.index));
    const nameForClassify = name.replace(/\([^)]*\)/g, " ");
    const lower = nameForClassify.toLowerCase();

    const japaneseLabel = name.replace(/\([^)]*\)|（[^）]*）|\s/g, "");

    if (SUBTOTAL_RE.test(lower) || JA_IGNORE_RE.test(japaneseLabel)) {
      continue;
    }

    if (JA_TAX_RE.test(japaneseLabel)) {
      japaneseTaxCents += amountCents;
      continue;
    }

    if (JA_TOTAL_RE.test(japaneseLabel)) {
      totalCents = amountCents;
      continue;
    }

    if (TAX_RE.test(lower)) {
      taxCents += amountCents;
      continue;
    }

    if (TIP_RE.test(lower)) {
      tipCents += amountCents;
      continue;
    }

    const totalLabel = nameForClassify.match(TOTAL_RE);
    if (totalLabel && labelRemainderIsEmpty(nameForClassify, totalLabel)) {
      totalCents = amountCents;
      continue;
    }

    if (IGNORE_RE.test(lower)) {
      continue;
    }

    if (name === "") {
      continue;
    }

    items.push({ name, amountCents });
  }

  const itemsSum = items.reduce((a, b) => a + b.amountCents, 0);
  // 消費税 is often printed for information, already inside the prices. Adding it
  // then would overshoot the total, so it only counts when the total needs it.
  if (itemsSum + taxCents + tipCents !== totalCents) taxCents += japaneseTaxCents;
  const expected = itemsSum + taxCents + tipCents;
  const sumsMatch = totalCents > 0 && Math.abs(expected - totalCents) <= 2;

  const signals = [items.length > 0, totalCents > 0, sumsMatch];
  const confidence = signals.filter(Boolean).length / signals.length;
  const usable = items.length > 0 || totalCents > 0;

  return { items, taxCents, tipCents, totalCents, confidence, usable };
}
