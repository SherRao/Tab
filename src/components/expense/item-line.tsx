"use client";

import { useId, useRef, type ReactNode } from "react";
import { InfoBadge } from "@/components/ui/info-badge";
import { MoneyInput } from "@/components/ui/money-input";
import { expense } from "@/content/en/expense";
import { fill } from "@/content/format";
import { IDENTICON_PALETTE } from "@/lib/identicon";
import type { EditorItem } from "@/lib/receipt-payload";

const copy = expense.item;

/** What tapping a line does while claiming. */
export interface LineClaim {
  /** Whether the person claiming already has the line. */
  claimed: boolean;
  /** The claimer's color on the tab. */
  color: number | undefined;
  /** Why the line can't be claimed, or null when it can. */
  blocked: string | null;
  onToggle: () => void;
}

/**
 * One line of an itemized receipt, collapsed to its name, amount, and who it is
 * for. It opens to `children`; while claiming, tapping it assigns it instead.
 */
export function ItemLine({
  name,
  quantity = 0,
  amount,
  who,
  badge,
  open,
  onToggle,
  claim,
  onRemove,
  children,
}: {
  name: string;
  quantity?: number;
  amount: string;
  who: ReactNode;
  /** Why the line affects nobody's share, when it doesn't. */
  badge?: string;
  open: boolean;
  onToggle: () => void;
  claim: LineClaim | null;
  /** Omitted for Everything else, which goes with the leftover. */
  onRemove?: () => void;
  children: ReactNode;
}) {
  const panelId = useId();
  const headerRef = useRef<HTMLButtonElement>(null);
  const headerClass =
    "flex w-full min-w-0 items-start gap-3 rounded-md px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-accent";
  const tone =
    claim?.claimed && claim.color != null ? IDENTICON_PALETTE[claim.color].bg : undefined;
  const header = (mark: ReactNode) => (
    <>
      <span className="min-w-0 flex-1">
        <span className="text-sm font-medium break-words">{name || copy.new}</span>
        {quantity > 1 && (
          <span className="label-mono ml-1.5 text-stone-500">{fill(copy.times, { quantity })}</span>
        )}
        {/* Read apart from the name. */}
        <span className="sr-only">, </span>
        <span className="label-mono mt-1 block text-stone-600">{who}</span>
      </span>
      <span className="shrink-0 font-mono text-sm tabular-nums">{amount}</span>
      <span
        aria-hidden="true"
        className="flex h-5 w-3 shrink-0 items-center justify-center text-stone-500"
      >
        {mark}
      </span>
    </>
  );

  return (
    <li className="relative rounded-lg border border-foreground/10 bg-background/60">
      <div className="flex items-start">
        {claim?.blocked ? (
          <InfoBadge
            text={claim.blocked}
            wrapperClassName="flex min-w-0 flex-1"
            className={`${headerClass} cursor-not-allowed opacity-60`}
          >
            {header(null)}
          </InfoBadge>
        ) : claim ? (
          <button
            type="button"
            aria-pressed={claim.claimed}
            onClick={claim.onToggle}
            className={`${headerClass} hover:bg-foreground/5`}
            style={tone ? { background: tone } : undefined}
          >
            {header(claim.claimed ? "✓" : "+")}
          </button>
        ) : (
          <button
            ref={headerRef}
            type="button"
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            onClick={onToggle}
            className={`${headerClass} hover:bg-foreground/5`}
          >
            {header(
              <svg
                viewBox="0 0 12 12"
                className={`size-3 transition-transform ${open ? "rotate-180" : ""}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M2.5 4.5 6 8l3.5-3.5" />
              </svg>,
            )}
          </button>
        )}
        {/* Under the chevron, so the amount stays in the column the other lines use. */}
        {badge && (
          <span className="absolute top-8 right-1.5 flex">
            <InfoBadge text={badge} />
          </span>
        )}
      </div>
      {open && !claim && (
        <div id={panelId} className="space-y-3 px-3 pt-1 pb-3">
          {children}
          <div className="flex items-center justify-between">
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                className="label-mono -ml-1 px-1 py-0.5 text-stone-500 transition-colors hover:text-red-700"
              >
                {copy.remove}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                headerRef.current?.focus();
                onToggle();
              }}
              className="label-mono -mr-1 ml-auto px-1 py-0.5 text-accent-strong underline-offset-4 transition-colors hover:underline"
            >
              {copy.done}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

/** An open line's name, amount, and quantity. */
export function ItemFields({
  item,
  onPatch,
  currency,
  autoFocus,
}: {
  item: EditorItem;
  onPatch: (patch: Partial<Pick<EditorItem, "name" | "amount" | "quantity">>) => void;
  currency: string;
  /** Put the cursor in the name, for a line that was just added. */
  autoFocus: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2 sm:flex-nowrap">
      <input
        value={item.name}
        onChange={(e) => onPatch({ name: e.target.value })}
        placeholder={copy.name}
        aria-label={copy.name}
        autoFocus={autoFocus}
        className="input-ink basis-full py-2 sm:basis-auto"
      />
      <MoneyInput
        value={item.amount}
        onChange={(amount) => onPatch({ amount })}
        ariaLabel={copy.amount}
        wrapperClassName="relative min-w-0 flex-1 sm:w-32 sm:flex-none"
        symbolAt="left-3"
        currency={currency}
        className="py-2 pr-2"
      />
      <input
        value={item.quantity}
        onChange={(e) => {
          // `min` only limits the arrows; typed and pasted values need this.
          if (/^\d*$/.test(e.target.value)) onPatch({ quantity: e.target.value });
        }}
        placeholder={copy.quantityPlaceholder}
        aria-label={copy.quantity}
        type="number"
        min="0"
        className="input-ink w-16 shrink-0 px-2 py-2 text-center"
      />
    </div>
  );
}
