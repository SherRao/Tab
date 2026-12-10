/**
 * The currencies a tab can use, in picker order. Codes are ISO 4217
 * identifiers, not copy: picker labels live in `content/en/common.ts`.
 * Every amount is an integer in its tab's currency's minor unit (cents for
 * CAD, whole yen for JPY), and nothing is ever converted between currencies.
 */
export const CURRENCIES = [
  "CAD",
  "USD",
  "EUR",
  "GBP",
  "AUD",
  "NZD",
  "JPY",
  "CNY",
  "HKD",
  "SGD",
  "KRW",
  "INR",
  "MXN",
  "BRL",
  "CHF",
  "SEK",
  "NOK",
  "DKK",
  "ZAR",
  "AED",
  "THB",
  "PHP",
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number];

/** New accounts, and data from before currencies existed, use this. */
export const DEFAULT_CURRENCY: CurrencyCode = "CAD";

const CODES: ReadonlySet<string> = new Set(CURRENCIES);

/** True only for an exact code from the list; no trimming or case folding. */
export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === "string" && CODES.has(value);
}

const decimalsCache = new Map<string, number>();

/** Digits after the decimal point in the currency's minor unit (ISO 4217): 2 for CAD, 0 for JPY. */
export function currencyDecimals(currency: string): number {
  let digits = decimalsCache.get(currency);
  if (digits === undefined) {
    digits = new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions()
      .maximumFractionDigits as number;
    decimalsCache.set(currency, digits);
  }
  return digits;
}

/**
 * Whether a tab may move from one currency to another. Stored amounts are
 * never rewritten, so a change of decimals is only safe while the tab has
 * no money in it.
 */
export function canChangeCurrency(from: string, to: string, hasMoney: boolean): boolean {
  return !hasMoney || currencyDecimals(from) === currencyDecimals(to);
}
