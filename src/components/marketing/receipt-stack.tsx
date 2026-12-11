import { currencySymbol } from "@/lib/format";
import { delayStyle } from "@/lib/motion";
import { landing } from "@/content/en/landing";
import type { SampleReceipt } from "@/content/types";

const { receipts } = landing.receiptStack;

/** The sample receipts show a bare `$`, which is how USD formats. */
const SAMPLE_CURRENCY = "USD";

function MiniReceipt({
  title,
  date,
  items,
  tax,
  total,
  className,
}: SampleReceipt & {
  className?: string;
}) {
  return (
    <div className={`receipt-card receipt-edge receipt-lined w-64 p-5 pb-7 ${className}`}>
      <p className="receipt-print text-center text-stone-500">{title}</p>
      <p className="receipt-print mt-1 text-center text-stone-400">{date}</p>
      <div className="rule-dashed mt-3" />
      <ul className="mt-2 space-y-1.5 font-mono text-xs tabular-nums">
        {items.map(({ name, price }) => (
          <li key={name} className="flex gap-2">
            <span className="truncate">{name}</span>
            <span className="leader-dots" />
            <span>{price}</span>
          </li>
        ))}
      </ul>
      <div className="rule-dashed mt-2" />
      {tax && (
        <p className="mt-2 flex justify-between font-mono text-xs tabular-nums text-stone-500">
          <span>{landing.receiptStack.taxLabel}</span>
          <span>{tax}</span>
        </p>
      )}
      <div className="mt-2 flex items-baseline justify-between font-mono text-sm font-semibold tabular-nums">
        <span>{landing.receiptStack.totalLabel}</span>
        <span>
          {currencySymbol(SAMPLE_CURRENCY)}
          {total}
        </span>
      </div>
    </div>
  );
}

export function ReceiptStack() {
  return (
    <div className="relative hidden min-h-150 select-none lg:col-span-5 lg:block">
      <div className="rise-in absolute top-0 left-0" style={delayStyle(200)}>
        <MiniReceipt {...receipts[0]} className="-rotate-6" />
      </div>
      <div className="rise-in absolute top-48 right-0" style={delayStyle(200)}>
        <MiniReceipt {...receipts[1]} className="rotate-3" />
      </div>
      <div className="rise-in absolute top-108 left-4" style={delayStyle(200)}>
        <MiniReceipt {...receipts[2]} className="-rotate-2" />
      </div>
      {/* The hero is on screen at load, so the stamp lands on a clock, not on
          scroll; a scroll reveal would leave it half-faded at the top. */}
      <span className="stamp stamp-pop absolute right-6 bottom-2" style={delayStyle(600)}>
        {landing.receiptStack.stamp}
      </span>
    </div>
  );
}
