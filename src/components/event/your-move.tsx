import type { ReactNode } from "react";
import Link from "next/link";
import { formatCents } from "@/lib/format";
import type { AvatarSource } from "@/lib/avatars";
import type { Transfer } from "@/lib/ledger";
import type { PaymentHandle } from "@/lib/payment-handle-rules";
import { viewerTransfers } from "@/lib/viewer-transfers";
import { fillPlural, plural } from "@/content/format";
import { Fill } from "@/components/ui/fill";
import { PaymentHandles } from "@/components/event/payment-handles";
import { PersonName } from "@/components/event/person-name";
import { DraftControl } from "@/components/event/draft-control";
import { MarkAsPaidButton } from "@/components/payment/mark-as-paid-button";
import type { PaymentEditorSetup } from "@/components/payment/payment-editor";
import { event } from "@/content/en/event";

const copy = event.yourMove;

/**
 * The viewer's balance, and every suggested transfer they pay or are paid. On a
 * draft the balance is a running total with nobody to settle with, and on a
 * settled tab it's only what was left.
 */
export function YourMove({
  viewer,
  viewerParticipantId,
  invited = false,
  nets,
  transfers,
  pendingClaimCount,
  nameOf,
  avatarOf,
  handlesOf,
  needsPaymentHandle = false,
  editor,
  draft = false,
  settled = false,
  isOwner = false,
}: {
  viewer: { id: number } | null;
  viewerParticipantId: number | null;
  /** The viewer has an invitation here, shown above in place of "not in this tab". */
  invited?: boolean;
  nets: Map<number, number>;
  transfers: Transfer[];
  /** Claims waiting for the viewer to decide; zero unless they own the tab. */
  pendingClaimCount: number;
  nameOf: Map<number, string>;
  avatarOf: Map<number, AvatarSource>;
  /** Payment handles by participant id, only of the people the viewer pays. */
  handlesOf: Map<number, PaymentHandle[]>;
  /** Someone is suggested to pay the viewer, who has saved no payment handle. */
  needsPaymentHandle?: boolean;
  editor: PaymentEditorSetup;
  draft?: boolean;
  settled?: boolean;
  isOwner?: boolean;
}) {
  if (!viewer) return null;
  const waiting = invited && viewerParticipantId == null;
  // The owner still needs the draft switch and their claims.
  if (waiting && !isOwner) return null;

  const { outgoing, incoming } =
    viewerParticipantId == null || draft || settled
      ? { outgoing: [], incoming: [] }
      : viewerTransfers(transfers, viewerParticipantId);
  const net = viewerParticipantId == null ? 0 : (nets.get(viewerParticipantId) ?? 0);

  return (
    <div className="paper-card p-4 sm:p-5">
      <h2 className="label-mono text-stone-500">{copy.heading}</h2>
      {!waiting && (
        <p className="mt-2 text-base text-foreground">
          {viewerParticipantId == null ? (
            copy.notInTab
          ) : (
            <Fill
              template={
                settled
                  ? settledSentence(net)
                  : draft
                    ? draftSentence(net)
                    : sentence(net, outgoing.length, incoming.length)
              }
              values={{
                count: outgoing.length || incoming.length,
                amount: (
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      net > 0 ? "text-accent-strong" : "text-debit"
                    }`}
                  >
                    {formatCents(Math.abs(net), editor.currency)}
                  </span>
                ),
              }}
            />
          )}
        </p>
      )}
      {draft && <p className="mt-2 text-sm text-stone-500">{copy.draft.notReady}</p>}

      {outgoing.length + incoming.length > 0 && (
        <ul className="mt-4 divide-y divide-dashed divide-foreground/10 border-t border-dashed border-foreground/15">
          {outgoing.map((t) => (
            <TransferRow
              key={`to-${t.toId}`}
              transfer={t}
              template={copy.pay}
              name={<PersonName name={nameOf.get(t.toId)} avatar={avatarOf.get(t.toId)} />}
              handles={handlesOf.get(t.toId)}
              editor={editor}
            />
          ))}
          {incoming.map((t) => (
            <TransferRow
              key={`from-${t.fromId}`}
              transfer={t}
              template={copy.paysYou}
              name={<PersonName name={nameOf.get(t.fromId)} avatar={avatarOf.get(t.fromId)} />}
              editor={editor}
            />
          ))}
        </ul>
      )}

      {needsPaymentHandle && (
        <div className="mt-4">
          <p className="text-sm text-stone-500">{copy.paymentHandle.hint}</p>
          <Link href="/account#payment-handles" className="btn-ghost btn-sm mt-2">
            {copy.paymentHandle.add}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      )}

      {pendingClaimCount > 0 && (
        <Link
          href="#claims"
          className="label-mono mt-3 block text-accent-strong underline-offset-4 transition-colors hover:underline"
        >
          {fillPlural(pendingClaimCount, copy.claims)}
        </Link>
      )}

      {isOwner && !settled && <DraftControl token={editor.token} draft={draft} />}
    </div>
  );
}

function draftSentence(net: number): string {
  if (net === 0) return copy.draft.even;
  return net > 0 ? copy.draft.getBack : copy.draft.owe;
}

function settledSentence(net: number): string {
  if (net === 0) return copy.settled;
  return net > 0 ? copy.settledTab.getBack : copy.settledTab.owe;
}

/** With transfers both ways, the net isn't owed to a number of people. */
function sentence(net: number, outgoing: number, incoming: number): string {
  if (outgoing > 0 && incoming > 0) {
    if (net === 0) return copy.bothWays.even;
    return net > 0 ? copy.bothWays.getBack : copy.bothWays.owe;
  }
  if (outgoing > 0) return plural(outgoing, copy.owe);
  if (incoming > 0) return plural(incoming, copy.getBack);
  return copy.settled;
}

function TransferRow({
  transfer,
  template,
  name,
  handles,
  editor,
}: {
  transfer: Transfer;
  template: string;
  name: ReactNode;
  /** The recipient's, on a transfer the viewer pays. */
  handles?: PaymentHandle[];
  editor: PaymentEditorSetup;
}) {
  return (
    <li className="py-3 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
          <Fill template={template} values={{ name }} />
        </span>
        {/* Together, so a long name pushes both to the next line. */}
        <span className="ml-auto flex shrink-0 items-center gap-3">
          <span className="font-mono text-sm font-semibold tabular-nums">
            {formatCents(transfer.amountCents, editor.currency)}
          </span>
          <MarkAsPaidButton transfer={transfer} {...editor} />
        </span>
      </div>
      <PaymentHandles handles={handles} />
    </li>
  );
}
