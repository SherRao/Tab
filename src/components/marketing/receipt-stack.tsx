import { Reveal } from "@/components/ui/reveal";
import { Parallax } from "@/components/ui/parallax";
import type { CSSProperties } from "react";
import { landing } from "@/content/en/landing";
import type { SampleReceipt } from "@/content/types";

const SAMPLE_RECEIPTS = landing.receiptStack.receipts;

function MiniReceipt({
  title,
  date,
  items,
  total,
  className,
}: SampleReceipt & {
  className?: string;
}) {
  return (
    <div
      className={`receipt-card receipt-edge receipt-lined w-64 translate-y-0 p-5 pb-7 transition-transform duration-300 ease-out hover:-translate-y-1.5 hover:rotate-0 ${className}`}
    >
      <p className="label-mono text-center text-stone-500">{title}</p>
      <p className="label-mono mt-1 text-center text-stone-400">{date}</p>
      <div className="rule-dashed mt-3" />
      <ul className="mt-2 space-y-1.5 font-mono text-[11px] tabular-nums">
        {items.map(({ name, price }) => (
          <li key={name} className="flex gap-2">
            <span className="truncate">{name}</span>
            <span className="leader-dots" />
            <span>{price}</span>
          </li>
        ))}
      </ul>
      <div className="rule-dashed mt-2" />
      <div className="mt-2 flex items-baseline justify-between font-mono text-sm font-semibold tabular-nums">
        <span>{landing.receiptStack.totalLabel}</span>
        <span>${total}</span>
      </div>
    </div>
  );
}

export function ReceiptStack() {
  return (
    <div className="relative hidden min-h-[520px] select-none lg:col-span-5 lg:block">
      {/* Each slip drifts at its own rate as the hero scrolls away, so the
          stack separates into layers instead of moving as one block. */}
      <Parallax distance={-140} className="absolute top-0 left-2">
        <div className="rise-in" style={{ "--delay": "420ms" } as CSSProperties}>
          <div
            className="sway"
            style={{ "--sway-duration": "7s", "--sway-delay": "-2s" } as CSSProperties}
          >
            <MiniReceipt {...SAMPLE_RECEIPTS[0]} className="-rotate-6" />
          </div>
        </div>
      </Parallax>
      <Parallax distance={-260} className="absolute top-36 right-0">
        <div className="rise-in" style={{ "--delay": "540ms" } as CSSProperties}>
          <div
            className="sway"
            style={{ "--sway-duration": "9s", "--sway-delay": "-5s" } as CSSProperties}
          >
            <MiniReceipt {...SAMPLE_RECEIPTS[1]} className="rotate-3" />
          </div>
        </div>
      </Parallax>
      <Parallax distance={-60} className="absolute top-72 left-8">
        <div className="rise-in" style={{ "--delay": "660ms" } as CSSProperties}>
          <div
            className="sway"
            style={{ "--sway-duration": "8s", "--sway-delay": "-3.5s" } as CSSProperties}
          >
            <MiniReceipt {...SAMPLE_RECEIPTS[2]} className="rotate-[-2deg]" />
          </div>
        </div>
      </Parallax>
      <Reveal variant="stamp" delay={500} className="absolute right-6 bottom-2">
        <span className="stamp">{landing.receiptStack.stamp}</span>
      </Reveal>
    </div>
  );
}
