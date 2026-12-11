import { currencyDecimals } from "./currency";

/*
 * Money is an integer count of the currency's minor unit everywhere. The
 * `cents` names predate other currencies: read them as "minor units" (cents
 * for CAD, whole yen for JPY). Every helper takes the ISO currency code.
 */

const formatters = new Map<string, Intl.NumberFormat>();

function formatter(currency: string): Intl.NumberFormat {
  let f = formatters.get(currency);
  if (!f) {
    f = new Intl.NumberFormat("en-US", { style: "currency", currency });
    formatters.set(currency, f);
  }
  return f;
}

/** Display formatting for minor units: full symbol, thousands-separated (`CA$1,234.50`, `¥1,235`). */
export function formatCents(cents: number, currency: string): string {
  return formatter(currency).format(cents / 10 ** currencyDecimals(currency));
}

/** The symbol shown beside money inputs, matching `formatCents` (`CA$`, `$`, `¥`). */
export function currencySymbol(currency: string): string {
  return (
    formatter(currency)
      .formatToParts(0)
      .find((p) => p.type === "currency")?.value ?? currency
  );
}

/** Editor-string formatting for minor units, with exactly the currency's decimals ("12.34", "1234"). */
export function toFixedMoney(cents: number, currency: string): string {
  const digits = currencyDecimals(currency);
  const sign = cents < 0 ? "-" : "";
  const abs = String(Math.abs(Math.round(cents)));
  if (digits === 0) return sign + abs;
  const padded = abs.padStart(digits + 1, "0");
  return `${sign}${padded.slice(0, -digits)}.${padded.slice(-digits)}`;
}

/** Commas as thousands separators: groups of three, before the decimal point. */
const GROUPED_RE = /^-?[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/;

/**
 * Parse a decimal string into an integer scaled by 10^digits, rounding half
 * away from zero on the digits themselves (no float multiply, so "12.345"
 * becomes 1235). Blank input is 0; anything else unparseable is NaN, including
 * a comma that isn't a thousands separator ("12,50" is not 1250).
 */
function parseScaled(cleaned: string, digits: number): number {
  if (cleaned === "") return 0;
  if (cleaned.includes(",") && !GROUPED_RE.test(cleaned)) return NaN;
  const m = /^(-?)(\d*)(?:\.(\d*))?$/.exec(cleaned.replaceAll(",", ""));
  if (!m || (m[2] === "" && !m[3])) return NaN;
  const [, sign, whole, frac = ""] = m;
  const kept = frac.slice(0, digits).padEnd(digits, "0");
  let n = Number((whole || "0") + kept);
  if (frac.length > digits && frac.charCodeAt(digits) >= 53 /* "5" */) n += 1;
  return sign && n !== 0 ? -n : n;
}

/** Parse a user-entered money string into minor units of `currency`; NaN when unparseable. */
export function toCents(v: string, currency: string): number {
  const cleaned = v
    .replace(/\s/g, "")
    .replace(/\p{Sc}/gu, "")
    .replace(/^(-?)[A-Za-z]+/, "$1");
  // Only a symbol or code ("CA$", "abc") is not a blank field.
  if (cleaned === "" && v.trim() !== "") return NaN;
  return parseScaled(cleaned, currencyDecimals(currency));
}

/** Parse a user-entered percentage ("12.5", "12.5%") into basis points (1250); NaN when unparseable. */
export function toBasisPoints(v: string): number {
  return parseScaled(v.replace(/[\s%]/g, ""), 2);
}
