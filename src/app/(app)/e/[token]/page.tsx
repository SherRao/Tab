import {
  getTabSnapshot,
  getPaymentHandles,
  getPaymentHandlesFor,
  getPendingClaims,
  getClaimStatusesForUser,
} from "@/lib/queries";
import { tabVersion } from "@/lib/tab-version";
import {
  computeConsumption,
  computeNetBalances,
  computeParticipantBreakdown,
  totalSplitParticipantIds,
  type LedgerParticipant,
  type LedgerExpense,
  type LedgerPayment,
} from "@/lib/ledger";
import { addParticipantsAction } from "@/lib/actions";
import {
  allowedRecipients,
  canModifyPayment,
  recordableSenders,
  type PaymentAccessContext,
} from "@/lib/payments-access";
import { getSessionUser } from "@/lib/auth";
import { signInPath } from "@/lib/sign-in-path";
import { canEditEvent } from "@/lib/event-access";
import { notFound } from "next/navigation";
import { EventHeader } from "@/components/event/event-header";
import { EventTabs } from "@/components/event/event-tabs";
import { BalanceList, type BalancePerson } from "@/components/event/balance-list";
import type { ParticipantBreakdownView } from "@/components/event/balance-breakdown";
import { ClaimRequests, type ClaimRequestRow } from "@/components/event/claim-requests";
import { PaymentsPanel } from "@/components/event/payments-panel";
import { SettleModeStatus } from "@/components/event/settle-mode-status";
import { ReceiptList, type ReceiptCardData } from "@/components/event/receipt-list";
import { GroupManager } from "@/components/event/group-manager";
import { TabWatcher } from "@/components/event/tab-watcher";
import { UnassignedWarnings } from "@/components/event/unassigned-warnings";
import { InviteCard } from "@/components/event/invite-card";
import { YourMove } from "@/components/event/your-move";
import { ErrorNote } from "@/components/ui/error-note";
import { Notice } from "@/components/ui/notice";
import AppFrame from "@/components/layout/app-frame";
import { resolveEventError } from "@/lib/event-errors";
import { groupMemberLookupFor, tabTransfers, toLedgerExpenses } from "@/lib/ledger-input";
import { unassignedItemWarnings } from "@/lib/warnings";
import { isInvitationFor } from "@/lib/participants";
import { isViewerPaid, payableRecipientIds } from "@/lib/viewer-transfers";
import { resolveAvatar } from "@/lib/avatars";
import { tabPeople } from "@/lib/tab-people";
import type { ClaimStatus } from "@/db/schema";
import { meta } from "@/content/en/meta";
import { eventPageMetadata } from "@/lib/event-metadata";
import { event as copy } from "@/content/en/event";

export const generateMetadata = eventPageMetadata(meta.event.dashboard, meta.event);

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{
    addError?: string;
    claimError?: string;
    deleteError?: string;
    settingsError?: string;
    inviteError?: string;
    claim?: string;
  }>;
}) {
  const [{ token }, { addError, claimError, deleteError, settingsError, inviteError, claim }] =
    await Promise.all([params, searchParams]);
  const snapshot = await getTabSnapshot(token);
  if (!snapshot) {
    const error = resolveEventError(deleteError);
    if (error) {
      return (
        <AppFrame width="max-w-6xl" className="pb-20">
          <ErrorNote variant="page">{error}</ErrorNote>
        </AppFrame>
      );
    }
    notFound();
  }

  const errorMessage = resolveEventError(
    addError,
    claimError,
    deleteError,
    settingsError,
    inviteError,
  );

  const viewer = await getSessionUser();
  const isOwner = viewer != null && snapshot.event.ownerId === viewer.id;

  const {
    event,
    participants: people,
    expenses: expenseRows,
    groups: eventGroups,
    payments: paymentRows,
  } = snapshot;
  const [pendingClaims, viewerClaims] = await Promise.all([
    isOwner ? getPendingClaims(event.id) : Promise.resolve([]),
    viewer
      ? getClaimStatusesForUser(event.id, viewer.id)
      : Promise.resolve(new Map<number, ClaimStatus>()),
  ]);
  const groupMemberLookup = groupMemberLookupFor(eventGroups);
  const ledgerExpenses: LedgerExpense[] = toLedgerExpenses(expenseRows);

  // PaymentRow is structurally a LedgerPayment (extra eventId is ignored).
  const ledgerPayments: LedgerPayment[] = paymentRows;
  const shown = tabPeople(people);
  const ledgerParticipants: LedgerParticipant[] = shown.map(({ id, name }) => ({ id, name }));
  // The one rounding pass; everything below that shows a share reads this result.
  const consumption = computeConsumption(ledgerParticipants, ledgerExpenses, groupMemberLookup);
  const nets = computeNetBalances(
    ledgerParticipants,
    ledgerExpenses,
    groupMemberLookup,
    ledgerPayments,
    consumption,
  );
  const transfers = tabTransfers({
    simplify: event.simplifyDebts,
    participants: ledgerParticipants,
    expenses: ledgerExpenses,
    groupMemberLookup,
    payments: ledgerPayments,
    consumption,
    nets,
  });
  const viewerParticipantId = viewer
    ? (people.find((p) => p.userId === viewer.id)?.id ?? null)
    : null;
  const invitation = viewer ? people.find((p) => isInvitationFor(p, viewer)) : undefined;
  const canEdit = viewer != null && canEditEvent(viewer.id, snapshot);
  const editable = canEdit && !event.settled;
  // Neither a draft nor a settled tab suggests payments.
  const suggestsNothing = event.draft || event.settled;
  const nameOf = new Map(ledgerParticipants.map((p) => [p.id, p.name]));
  const colorOf = new Map(shown.flatMap((p) => (p.color == null ? [] : [[p.id, p.color]])));
  const avatarOf = new Map(shown.map((p) => [p.id, p.avatar]));

  // Payment access is decided here, on the server, so user ids never reach the client.
  const paymentCtx: PaymentAccessContext | null = viewer
    ? {
        viewerUserId: viewer.id,
        ownerUserId: event.ownerId,
        participants: people.map((p) => ({ id: p.id, userId: p.userId })),
      }
    : null;
  const recordableSenderIds = paymentCtx ? recordableSenders(paymentCtx) : [];
  const recipientsBySender: Record<number, number[]> = {};
  for (const id of recordableSenderIds) {
    recipientsBySender[id] = allowedRecipients(paymentCtx!, id);
  }
  // Shared by every control on the page that opens the payment editor.
  const paymentEditor = {
    token,
    participants: ledgerParticipants.map((p) => ({ id: p.id, displayName: p.name })),
    recordableSenderIds,
    recipientsBySender,
    defaultSenderId:
      viewerParticipantId != null && recordableSenderIds.includes(viewerParticipantId)
        ? viewerParticipantId
        : null,
    claimHref: signInPath(`/e/${token}`),
    currency: event.currency,
  };
  const userIdOf = new Map(people.map((p) => [p.id, p.userId]));
  // Handles reach the browser as props, so load only those this viewer may see.
  const payable = payableRecipientIds(transfers, viewerParticipantId, suggestsNothing).flatMap(
    (id) => {
      const userId = userIdOf.get(id);
      return userId == null ? [] : [{ id, userId }];
    },
  );
  const handlesByUser = await getPaymentHandlesFor(payable.map((p) => p.userId));
  const handlesOf = new Map(payable.map((p) => [p.id, handlesByUser.get(p.userId) ?? []]));
  const needsPaymentHandle =
    viewer != null &&
    isViewerPaid(transfers, viewerParticipantId, suggestsNothing) &&
    (await getPaymentHandles(viewer.id)).length === 0;
  const paymentHistory = paymentRows.map((row) => ({
    id: row.id,
    fromParticipantId: row.fromParticipantId,
    toParticipantId: row.toParticipantId,
    amountCents: row.amountCents,
    note: row.note,
    createdAt: row.createdAt,
    // Only name the recorder when it wasn't the payer.
    recordedByName:
      row.recordedByUserId != null && row.recordedByUserId !== userIdOf.get(row.fromParticipantId)
        ? row.recordedByName
        : null,
    editable: !event.settled && paymentCtx != null && canModifyPayment(paymentCtx, row),
  }));
  const grandTotal = expenseRows.reduce((sum, r) => sum + r.expense.totalCents, 0);
  const warnings = unassignedItemWarnings(expenseRows);

  const balancePeople: BalancePerson[] = people.map((p) => ({
    id: p.id,
    name: p.name,
    displayName: nameOf.get(p.id) ?? p.name,
    userId: p.userId,
    invitedUserId: p.invitedUserId,
    email: p.email,
    invitedAt: p.invitedAt,
  }));

  const claimRows: ClaimRequestRow[] = pendingClaims.map((c) => ({
    id: c.id,
    participantId: c.participantId,
    requesterUsername: c.requesterUsername,
    requesterAvatar: resolveAvatar({
      userId: c.requesterUserId,
      avatar: c.requesterAvatar,
      name: c.requesterDisplayName,
    }),
  }));
  const guestNameOf = (participantId: number) =>
    people.find((p) => p.id === participantId)?.name ?? "?";

  const receipts: ReceiptCardData[] = expenseRows.map(({ expense, items }, index) => ({
    expense: {
      id: expense.id,
      description: expense.description,
      payerId: expense.payerId,
      taxCents: expense.taxCents,
      tipCents: expense.tipCents,
      totalCents: expense.totalCents,
      splitMode: expense.splitMode,
      occurredOn: expense.occurredOn,
      occurredTime: expense.occurredTime,
    },
    items: items.map(({ item, participantIds: direct, groupIds }) => {
      // A group's current members count, so a line assigned to a group shows who has it.
      const participantIds = [...new Set([...direct, ...groupIds.flatMap(groupMemberLookup)])];
      return {
        id: item.id,
        name: item.name,
        amountCents: item.amountCents,
        participantIds,
        participantNames: participantIds.map((id) => nameOf.get(id) ?? "?"),
      };
    }),
    sharedWithIds: totalSplitParticipantIds(
      ledgerExpenses[index],
      ledgerParticipants.map((p) => p.id),
      groupMemberLookup,
    ),
    leftoverIsSplit: consumption.splits[index].everythingElseShareCents.size > 0,
    // Who bears the part of the total no line item, tax, or tip accounts for.
    unlistedParticipantIds: [
      ...consumption.splits[index].everythingElseShareCents,
      ...consumption.splits[index].otherExtrasShareCents,
    ]
      .filter(([, cents]) => cents !== 0)
      .map(([participantId]) => participantId),
  }));

  const breakdowns = new Map<number, ParticipantBreakdownView>();
  for (const p of people) {
    const b = computeParticipantBreakdown(
      ledgerParticipants,
      ledgerExpenses,
      p.id,
      groupMemberLookup,
      consumption,
      ledgerPayments,
    );
    breakdowns.set(p.id, {
      items: b.items,
      taxShareCents: b.taxShareCents,
      tipShareCents: b.tipShareCents,
      otherExtrasShareCents: b.otherExtrasShareCents,
      totalConsumedCents: b.totalConsumedCents,
      totalPaidCents: b.totalPaidCents,
      netCents: b.netCents,
    });
  }

  return (
    <AppFrame width="max-w-6xl" className="pb-20">
      <TabWatcher token={token} version={tabVersion(snapshot)} />

      <EventHeader
        token={token}
        eventName={event.name}
        description={event.description}
        viewerSignedIn={viewer != null}
        canEdit={canEdit}
        invited={invitation != null}
        claimPending={[...viewerClaims.values()].includes("pending")}
        isOwner={isOwner}
        receiptCount={expenseRows.length}
        grandTotalCents={grandTotal}
        currency={event.currency}
        startsOn={event.startsOn}
        endsOn={event.endsOn}
        draft={event.draft}
        settled={event.settled}
      />

      {errorMessage && <ErrorNote variant="page">{errorMessage}</ErrorNote>}

      <UnassignedWarnings warnings={warnings} />

      <div className="mt-8 lg:grid lg:grid-cols-[1fr_minmax(340px,420px)] lg:grid-rows-[auto_1fr] lg:gap-x-10">
        <div className="mb-10 empty:hidden lg:col-start-2 lg:mb-0">
          {invitation && (
            <InviteCard
              token={token}
              participantId={invitation.id}
              name={invitation.name}
              settled={event.settled}
            />
          )}
          <YourMove
            viewer={viewer ? { id: viewer.id } : null}
            viewerParticipantId={viewerParticipantId}
            invited={invitation != null}
            nets={nets}
            transfers={transfers}
            pendingClaimCount={claimRows.length}
            nameOf={nameOf}
            avatarOf={avatarOf}
            handlesOf={handlesOf}
            needsPaymentHandle={needsPaymentHandle}
            editor={paymentEditor}
            draft={event.draft}
            settled={event.settled}
            isOwner={isOwner}
          />
        </div>

        <div className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <ReceiptList
            token={token}
            receipts={receipts}
            nameOf={nameOf}
            colorOf={colorOf}
            canEdit={editable}
            currency={event.currency}
          />
        </div>

        <aside className="mt-10 lg:col-start-2 lg:row-start-2 lg:mt-0">
          <ClaimRequests
            token={token}
            claims={claimRows}
            guestNameOf={guestNameOf}
            avatarOf={avatarOf}
          />

          <EventTabs
            settleCount={suggestsNothing ? 0 : transfers.length}
            groupsCount={eventGroups.length}
            balances={
              <>
                {event.draft && (
                  <Notice tone="neutral" className="mb-4">
                    {copy.balances.draftNote}
                  </Notice>
                )}
                <BalanceList
                  token={token}
                  people={balancePeople}
                  nets={nets}
                  viewerClaims={viewerClaims}
                  signedIn={viewer != null}
                  canEdit={editable}
                  settled={event.settled}
                  viewerParticipantId={viewerParticipantId}
                  viewerInvited={invitation != null}
                  claimOnLoad={claim}
                  addAction={addParticipantsAction}
                  breakdowns={breakdowns}
                  avatarOf={avatarOf}
                  currency={event.currency}
                />
              </>
            }
            settle={
              <PaymentsPanel
                {...paymentEditor}
                transfers={transfers}
                history={paymentHistory}
                draft={event.draft}
                settled={event.settled}
                nameOf={nameOf}
                avatarOf={avatarOf}
                viewerParticipantId={viewerParticipantId}
                handlesOf={handlesOf}
                modeControl={<SettleModeStatus simplifyDebts={event.simplifyDebts} />}
              />
            }
            groups={
              <>
                <p className="mb-4 text-sm leading-relaxed text-stone-500">{copy.groups.intro}</p>
                <GroupManager
                  token={token}
                  eventName={event.name}
                  participants={ledgerParticipants}
                  groups={eventGroups}
                  canEdit={editable}
                />
              </>
            }
          />
        </aside>
      </div>
    </AppFrame>
  );
}
