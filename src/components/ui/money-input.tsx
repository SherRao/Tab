"use client";

import { currencyDecimals } from "@/lib/currency";
import { currencySymbol, toFixedMoney } from "@/lib/format";

/** Money field in the tab's currency: its symbol sits inside the left edge. */
export function MoneyInput({
  value,
  onChange,
  onBlur,
  currency,
  wrapperClassName = "relative mt-1.5",
  symbolAt = "left-3.5",
  className = "",
  ariaLabel,
  placeholder = toFixedMoney(0, currency),
}: {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  /** ISO code of the tab's currency. */
  currency: string;
  wrapperClassName?: string;
  symbolAt?: string;
  className?: string;
  ariaLabel?: string;
  /** Shown while empty; zero in the currency by default. */
  placeholder?: string;
}) {
  const symbol = currencySymbol(currency);
  return (
    <div className={wrapperClassName}>
      <span
        className={`pointer-events-none absolute top-1/2 ${symbolAt} -translate-y-1/2 font-mono text-stone-400`}
      >
        {symbol}
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        inputMode={currencyDecimals(currency) === 0 ? "numeric" : "decimal"}
        aria-label={ariaLabel}
        // Leave room for symbols wider than "$" ("CA$", "CHF"); the field is mono, so 1ch is one glyph.
        style={{ paddingLeft: `calc(1.125rem + ${symbol.length}ch)` }}
        className={`input-ink text-right font-mono tabular-nums ${className}`.trim()}
      />
    </div>
  );
}
