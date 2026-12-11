import type { SelectHTMLAttributes } from "react";
import { CURRENCIES, type CurrencyCode } from "@/lib/currency";
import { fill } from "@/content/format";
import { common } from "@/content/en/common";

/** Picker over the supported currencies, labelled "Canadian dollar (CAD)". */
export function CurrencySelect({
  disabledCodes,
  className = "",
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> & {
  /** Codes shown but not selectable (for example, a change of decimals on a tab with money). */
  disabledCodes?: ReadonlySet<string>;
}) {
  return (
    <select {...props} className={`input-ink ${className}`.trim()}>
      {CURRENCIES.map((code) => (
        <option key={code} value={code} disabled={disabledCodes?.has(code)}>
          {currencyLabel(code)}
        </option>
      ))}
    </select>
  );
}

/** "Canadian dollar (CAD)". */
function currencyLabel(code: CurrencyCode): string {
  return fill(common.currency.option, { name: common.currency.names[code], code });
}
