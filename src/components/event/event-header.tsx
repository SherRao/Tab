import Link from "next/link";
import CopyLinkButton from "@/components/ui/copy-link-button";
import { Notice } from "@/components/ui/notice";
import { StatusTag } from "@/components/ui/status-tag";
import { formatCents } from "@/lib/format";
import { formatEventDates } from "@/lib/event-dates";
import { signInPath } from "@/lib/sign-in-path";
import { fillPlural } from "@/content/format";
import { event } from "@/content/en/event";

const copy = event.header;

export function EventHeader({
  token,
  eventName,
  description,
  viewerSignedIn,
  canEdit,
  invited,
  claimPending,
  isOwner,
  receiptCount,
  grandTotalCents,
  currency,
  startsOn,
  endsOn,
  draft = false,
  settled = false,
}: {
  token: string;
  eventName: string;
  /** Plain text from the owner; rendered as text only, never as markup. */
  description: string | null;
  viewerSignedIn: boolean;
  /** The viewer is the owner or on the tab, so may add and change things. */
  canEdit: boolean;
  /** The viewer has an invitation here to answer. */
  invited: boolean;
  claimPending: boolean;
  isOwner: boolean;
  receiptCount: number;
  grandTotalCents: number;
  currency: string;
  startsOn: string | null;
  endsOn: string | null;
  draft?: boolean;
  /** Closed: nobody can add or change receipts, whoever they are. */
  settled?: boolean;
}) {
  const dates = formatEventDates({ startsOn, endsOn }, { withYear: true });
  return (
    <header>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="display text-5xl sm:text-6xl">{eventName}</h1>
          {(draft || settled) && (
            <p className="mt-3">
              <StatusTag draft={draft} settled={settled} />
            </p>
          )}
          {dates && (
            <p className="label-mono mt-3 text-stone-500" aria-label={copy.dates}>
              {dates}
            </p>
          )}
          {description?.trim() && (
            <p className="mt-3 max-w-2xl whitespace-pre-line leading-relaxed text-stone-600">
              {description}
            </p>
          )}
        </div>
        <div className="flex gap-3">
          {isOwner && (
            <Link href={`/e/${token}/settings`} className="btn-ghost px-4 py-2.5">
              {copy.settings}
            </Link>
          )}
          {canEdit && !settled && (
            <Link href={`/e/${token}/expenses/new`} className="btn-ink px-4 py-2.5">
              {copy.addReceipt}
            </Link>
          )}
        </div>
      </div>

      {/* share strip */}
      <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 border-y border-dashed border-foreground/25 py-2.5">
        <span className="label-mono text-stone-500">{copy.share}</span>
        <code className="min-w-0 flex-1 truncate font-mono text-sm text-stone-600">/e/{token}</code>
        <CopyLinkButton path={`/e/${token}`} />
      </div>

      {settled && (
        <Notice tone="neutral" className="mt-4">
          {isOwner ? copy.settledOwner : copy.settled}
        </Notice>
      )}

      {!settled && !viewerSignedIn && (
        <Notice
          tone="neutral"
          className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
        >
          <span>{copy.readOnly}</span>
          <Link
            href={signInPath(`/e/${token}`)}
            className="font-medium text-accent-strong underline-offset-4 hover:underline"
          >
            {copy.signInToEdit}
          </Link>
        </Notice>
      )}

      {/* An invitee is told why by the invitation card. */}
      {!settled && viewerSignedIn && !canEdit && !invited && (
        <Notice tone="neutral" className="mt-4">
          {claimPending ? copy.claimPending : copy.notOnTab}
        </Notice>
      )}

      {receiptCount > 0 && (
        <div className="mt-4 flex items-baseline justify-between font-mono text-sm tabular-nums">
          <span className="label-mono text-stone-500">
            {fillPlural(receiptCount, copy.receiptCount)}
          </span>
          <span className="font-semibold">{formatCents(grandTotalCents, currency)}</span>
        </div>
      )}
    </header>
  );
}
