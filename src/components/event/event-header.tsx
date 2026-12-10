import Link from "next/link";
import CopyLinkButton from "@/components/ui/copy-link-button";
import { formatCents } from "@/lib/format";
import { formatEventDates } from "@/lib/event-dates";
import { fillPlural } from "@/content/format";
import { event } from "@/content/en/event";

const copy = event.header;

export function EventHeader({
  token,
  eventName,
  viewerSignedIn,
  isOwner = false,
  receiptCount,
  grandTotalCents,
  startsOn = null,
  endsOn = null,
}: {
  token: string;
  eventName: string;
  viewerSignedIn: boolean;
  isOwner?: boolean;
  receiptCount: number;
  grandTotalCents: number;
  startsOn?: string | null;
  endsOn?: string | null;
}) {
  const dates = formatEventDates({ startsOn, endsOn }, { withYear: true });
  return (
    <header>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="display text-5xl sm:text-6xl">{eventName}</h1>
          {dates && (
            <p className="label-mono mt-3 text-stone-500" aria-label={copy.dates}>
              {dates}
            </p>
          )}
        </div>
        <div className="flex gap-3">
          {isOwner && (
            <Link href={`/e/${token}/settings`} className="btn-ghost px-4 py-2.5">
              {copy.settings}
            </Link>
          )}
          <Link href={`/e/${token}/expenses/new`} className="btn-ink px-4 py-2.5">
            {copy.addExpense}
          </Link>
        </div>
      </div>

      {/* share strip */}
      <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 border-y border-dashed border-foreground/25 py-2.5">
        <span className="label-mono text-stone-400">{copy.share}</span>
        <code className="min-w-0 flex-1 truncate font-mono text-sm text-stone-600">/e/{token}</code>
        <CopyLinkButton path={`/e/${token}`} />
      </div>

      {!viewerSignedIn && (
        <p className="paper-card mt-4 flex flex-wrap items-center justify-between gap-2 p-3 font-mono text-xs text-stone-500">
          <span>{copy.readOnly}</span>
          <Link
            href={`/signin?next=${encodeURIComponent(`/e/${token}`)}`}
            className="label-mono text-accent-strong hover:underline"
          >
            {copy.signInToEdit}
          </Link>
        </p>
      )}

      {receiptCount > 0 && (
        <div className="mt-4 flex items-baseline justify-between font-mono text-sm tabular-nums">
          <span className="label-mono text-stone-400">
            {fillPlural(receiptCount, copy.receiptCount)}
          </span>
          <span className="font-semibold">{formatCents(grandTotalCents)}</span>
        </div>
      )}
    </header>
  );
}
