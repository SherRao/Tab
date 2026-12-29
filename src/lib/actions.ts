"use server";

import { db } from "@/db";
import {
  expenses,
  expenseShares,
  groups,
  lineItems,
  participantClaims,
  participantGroup,
  participants,
  payments,
  SPLIT_MODES,
  type SplitMode,
  type WeightType,
  events,
  users,
} from "@/db/schema";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, isNull, not } from "drizzle-orm";
import {
  createEventRecord,
  getEventByToken,
  getGroupsForEvent,
  hasMoneySql,
  newShareToken,
  type EventDetail,
  getExpenses,
  getPaymentsForEvent,
} from "./queries";
import {
  requireSession,
  getSessionUser,
  appBaseUrl,
  createLoginToken,
  loginTokenRateOk,
} from "./auth";
import { sendEmail } from "./email";
import {
  addCreator,
  addParticipant as addParticipantRow,
  findLinkedParticipant,
  getEventOwnerId,
  linkClaimedGuest,
  ParticipantError,
  participantState,
  toAddParticipantInput,
  type CreateParticipantEntry,
  type ParticipantRow,
} from "./participants";
import { acceptInvitation, declineInvitation } from "./invite-claim";
import { eventErrorPath } from "./event-errors";
import { canEditEvent } from "./event-access";
import { isTransferCandidate } from "./ownership";
import {
  ActionError,
  MAX_AMOUNT_CENTS,
  MAX_DESCRIPTION_LEN,
  MAX_LINE_ITEMS,
  MAX_NAME_LEN,
  toActionResult,
  type ActionResult,
  type GroupErrorCode,
} from "./action-errors";
import { currencyDecimals, isCurrencyCode } from "./currency";
import {
  canModifyPayment,
  canRecordPayment,
  recordableSenders,
  type PaymentAccessContext,
} from "./payments-access";
import { buildItemShares } from "./item-shares";
import { readReceipt, ReceiptReadError, receiptScanEnabled } from "./azure-receipt";
import { MAX_PHOTO_BYTES } from "./image-preprocess";
import { toReceiptDraft, type ReceiptDraft } from "./receipt-draft";
import { releaseScan, reserveScan } from "./scan-limits";
import { assertValidShares } from "./share-rules";
import { parseEventDates } from "./event-dates";
import { parseEventDescription } from "./event-description";
import { parseOccurred } from "./expense-dates";
import {
  markClaimNotificationsRead,
  markTabReadyNotificationsRead,
  notify,
  paymentRecipients,
  tabReadyRecipients,
} from "./notifications";
import { groupMemberLookupFor, tabTransfers, toLedgerExpenses } from "./ledger-input";
import { settleEvent } from "./settle";
import { touchEvent } from "./tab-activity";
import { event as eventCopy } from "@/content/en/event";
import { invitationEmail } from "@/content/en/email";

/** Money is integer cents end-to-end; reject anything that would break that. */
function assertSafeCents(value: number, label: string) {
  // The editor only sends whole minor units, but a typed amount can be out of range.
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${label} must be a whole number of cents`);
  }
  if (value < 0 || value > MAX_AMOUNT_CENTS) {
    throw new ActionError("expense_amount_out_of_range");
  }
}

// Upper bounds on user input so a single request can't persist unbounded data (C11).
const MAX_PARTICIPANTS = 100;
const MAX_EMAIL_LEN = 254; // RFC 5321 address limit

/**
 * Item-level shares are the one record of who had each line item. When an
 * itemized payload carries none (a caller that only sends `participantIds`),
 * derive them from the items with the editor's rule so the expense is never
 * stored without its assignments.
 */
function withItemShares(payload: ExpensePayload, validIds: Set<number>): ExpensePayload {
  if (payload.splitMode !== "itemized" || payload.shares.some((s) => s.itemIndex != null)) {
    return payload;
  }
  const derived = buildItemShares(
    payload.items.map((item) => ({
      participantIds: [...new Set(item.participantIds ?? [])].filter((id) => validIds.has(id)),
      groupIds: [...new Set(item.groupIds ?? [])],
      quantity: item.quantity ?? 0,
      participantQuantities: item.participantQuantities ?? {},
    })),
  );
  return { ...payload, shares: [...payload.shares, ...derived] };
}

/** A share's units must be a whole number within its line item's quantity. */
function assertShareQuantities(payload: ExpensePayload) {
  for (const s of payload.shares) {
    if (s.quantity == null) continue;
    const item = s.itemIndex != null ? payload.items[s.itemIndex] : undefined;
    if (!item) throw new Error("Share quantity needs a line item");
    if (s.weightType !== "percent" || s.participantId == null) {
      throw new Error("Share quantity is only valid on a participant's per-unit share");
    }
    if (!Number.isInteger(s.quantity) || s.quantity < 0) {
      throw new Error("Share quantity is out of range");
    }
    // Reachable: the editor keeps entered units when a line's quantity is lowered.
    if (s.quantity > (item.quantity ?? 0)) throw new ActionError("units_exceed_quantity");
  }
}

/** Reject an expense payload whose text/array sizes exceed the C11 caps. */
function assertPayloadWithinLimits(payload: ExpensePayload) {
  if (payload.description.length > MAX_DESCRIPTION_LEN)
    throw new ActionError("description_too_long");
  if (payload.splitMode === "itemized" && payload.items.length === 0)
    throw new ActionError("items_required");
  // A tab opened before receipts had a leftover split would erase it on save.
  if (payload.splitMode === "itemized" && payload.leftover == null)
    throw new ActionError("editor_outdated");
  if (payload.items.length > MAX_LINE_ITEMS) throw new ActionError("too_many_items");
  for (const item of payload.items) {
    if (item.name.length > MAX_NAME_LEN) throw new ActionError("item_name_too_long");
    const quantity = item.quantity ?? 0;
    if (!Number.isInteger(quantity) || quantity < 0) {
      throw new Error("Line item quantity must be a whole number, zero or more");
    }
  }
}

export async function createEventAction(formData: FormData) {
  const user = await requireSession("/");
  const name = String(formData.get("name") ?? "").trim();
  const rawJson = String(formData.get("participantsJson") ?? "");
  const rawLegacy = String(formData.get("participants") ?? "");

  let entries: CreateParticipantEntry[] = [];
  if (rawJson) {
    try {
      const parsed: unknown = JSON.parse(rawJson);
      if (!Array.isArray(parsed)) throw new Error("bad payload");
      entries = parsed.filter(
        (e): e is CreateParticipantEntry =>
          typeof e === "object" &&
          e !== null &&
          "mode" in e &&
          ["account", "guest", "invite"].includes(String((e as CreateParticipantEntry).mode)),
      );
    } catch {
      redirect("/create?error=payload");
    }
  } else {
    entries = rawLegacy
      .split(",")
      .map((n) => n.trim())
      .filter(Boolean)
      .map((n) => ({ mode: "guest" as const, name: n }));
  }

  const oversized = entries.some(
    (e) => (e.name?.length ?? 0) > MAX_NAME_LEN || (e.email?.length ?? 0) > MAX_EMAIL_LEN,
  );
  if (
    !name ||
    name.length > MAX_NAME_LEN ||
    entries.length < 1 ||
    entries.length > MAX_PARTICIPANTS ||
    oversized
  ) {
    redirect("/create?error=1");
  }

  const dates = parseEventDates(
    String(formData.get("startsOn") ?? ""),
    String(formData.get("endsOn") ?? ""),
  );
  if (!dates.ok) redirect("/create?error=dates");

  const currency = String(formData.get("currency") ?? "");
  if (!isCurrencyCode(currency)) redirect("/create?error=currency");

  const description = parseEventDescription(String(formData.get("description") ?? ""));
  if (!description.ok) redirect("/create?error=description");

  let event, created;
  try {
    ({ event, participants: created } = await createEventRecord(
      name,
      entries,
      user.id,
      { startsOn: dates.startsOn, endsOn: dates.endsOn },
      currency,
      description.description,
    ));
  } catch (e) {
    if (e instanceof ParticipantError) redirect("/create?error=1");
    throw e;
  }

  try {
    await addCreator(event.id, user);
  } catch {
    await addParticipantRow(event.id, {
      mode: "guest",
      name: user.displayName ?? user.username ?? eventCopy.ownerFallbackName,
    });
  }

  // Send invitation emails for any invited participants created up front.
  let inviteFailed = false;
  for (const person of created) {
    if (!(await sendInvitation(person, event))) inviteFailed = true;
  }
  await notifyInvited(created, user.id, event.id);

  revalidatePath("/");
  revalidatePath("/tabs");
  redirect(
    inviteFailed
      ? eventErrorPath(event.shareToken, "add", "invite_email_failed")
      : `/e/${event.shareToken}`,
  );
}

/** Tell each invited account. An invited email address only gets the invitation email. */
async function notifyInvited(people: ParticipantRow[], actorUserId: number, eventId: number) {
  await notify(
    people.flatMap(({ invitedUserId }) =>
      invitedUserId == null
        ? []
        : [{ type: "added_to_tab" as const, recipientUserId: invitedUserId, actorUserId, eventId }],
    ),
  );
}

/**
 * Email someone who was invited by email. Anyone else, and anyone over the
 * email rate limit, is skipped. Returns false only when a send failed.
 */
async function sendInvitation(
  person: ParticipantRow,
  event: { name: string; shareToken: string },
): Promise<boolean> {
  if (person.email == null || person.invitedAt == null) return true;
  if (!(await loginTokenRateOk(person.email))) return true;
  try {
    const token = await createLoginToken(person.email, person.id);
    const eventPath = `/e/${event.shareToken}`;
    return await sendEmail({
      to: person.email,
      ...invitationEmail({
        eventName: event.name,
        verifyUrl: `${appBaseUrl()}/auth/verify?token=${token}&next=${encodeURIComponent(eventPath)}`,
        eventUrl: appBaseUrl() + eventPath,
      }),
    });
  } catch (err) {
    console.error("invite email failed", err);
    return false;
  }
}

/** Adds everyone picked on the event page, or nobody if any one of them is refused. */
export async function addParticipantsAction(formData: FormData) {
  const user = await requireSession();
  const token = String(formData.get("token") ?? "");
  const detail = await getEventByToken(token);
  if (!detail) redirect("/");
  if (!canEditEvent(user.id, detail)) {
    redirect(eventErrorPath(token, "add", "not_on_tab"));
  }
  if (detail.event.settled) redirect(eventErrorPath(token, "add", "tab_settled"));

  let entries: unknown;
  try {
    entries = JSON.parse(String(formData.get("entries") ?? "[]"));
  } catch {
    return;
  }
  if (!Array.isArray(entries) || entries.length < 1 || entries.length > MAX_PARTICIPANTS) return;

  let inviteFailed = false;
  try {
    const inputs = (entries as CreateParticipantEntry[]).map(toAddParticipantInput);
    if (inputs.some((i) => i.mode === "account" && !Number.isInteger(i.userId))) return;

    const rows = await db.transaction(async (tx) => {
      const added: ParticipantRow[] = [];
      for (const input of inputs) added.push(await addParticipantRow(detail.event.id, input, tx));
      await touchEvent(detail.event.id, tx);
      return added;
    });
    for (const row of rows) {
      if (!(await sendInvitation(row, detail.event))) inviteFailed = true;
    }
    await notifyInvited(rows, user.id, detail.event.id);
  } catch (e) {
    if (!(e instanceof ParticipantError)) throw e;
    redirect(eventErrorPath(token, "add", e.code));
  }
  revalidatePath(`/e/${token}`);
  if (inviteFailed) {
    // The participants were added; only an email failed.
    redirect(eventErrorPath(token, "add", "invite_email_failed"));
  }
}

export interface ExpensePayload {
  payerId: number;
  description: string;
  taxCents: number;
  tipCents: number;
  totalCents: number;
  splitMode: SplitMode;
  /**
   * How an itemized receipt splits what its lines, tax, and tip leave of the
   * total: by the total-level `shares`, or in proportion to what each person
   * had, with no such shares. Required when itemized, so an editor that doesn't
   * know about leftovers is turned away.
   */
  leftover?: "shares" | "proportional";
  /** When the purchase happened (`YYYY-MM-DD` and `HH:MM`); missing means null. */
  occurredOn?: string | null;
  occurredTime?: string | null;
  items: {
    name: string;
    amountCents: number;
    /** Only read when no share names a line; see `withItemShares`. */
    participantIds?: number[];
    /** Groups the line is assigned to; their live members share it equally. */
    groupIds?: number[];
    quantity?: number;
    participantQuantities?: Record<number, number>;
  }[];
  shares: {
    participantId?: number;
    groupId?: number;
    /** Index into `items`, for weights scoped to a single line item. */
    itemIndex?: number;
    lineItemId?: number | null;
    weightType: WeightType;
    weightValue: number;
    /** Units on a per-unit line item; only valid on item-scoped shares. */
    quantity?: number;
  }[];
}

/** The purchase date columns. The editor catches bad values first, so one here is tampered. */
function occurredColumns(payload: ExpensePayload) {
  const occurred = parseOccurred(payload.occurredOn, payload.occurredTime);
  if (!occurred.ok) throw new Error(`Invalid purchase ${occurred.field}`);
  return { occurredOn: occurred.occurredOn, occurredTime: occurred.occurredTime };
}

async function insertExpenseShares(
  tx: Pick<typeof db, "insert">,
  expenseId: number,
  shares: ExpensePayload["shares"],
  lineItemIds: number[],
  validParticipantIds: Set<number>,
  validGroupIds: Set<number>,
) {
  if (shares.length === 0) return;
  for (const s of shares) {
    assertSafeCents(s.weightValue, "Share weight");
    if (s.participantId != null && !validParticipantIds.has(s.participantId)) {
      throw new Error("Share references a participant that is not in this event");
    }
    if (s.groupId != null && !validGroupIds.has(s.groupId)) {
      // Reachable when someone else deletes a selected group mid-edit.
      throw new ActionError("split_group_not_found");
    }
  }
  await tx.insert(expenseShares).values(
    shares.map((s) => ({
      expenseId,
      participantId: s.participantId ?? null,
      groupId: s.groupId ?? null,
      lineItemId: s.itemIndex != null ? lineItemIds[s.itemIndex] : null,
      weightType: s.weightType,
      weightValue: s.weightValue,
      quantity: s.quantity ?? null,
    })),
  );
}

export async function saveExpenseAction(
  token: string,
  payload: ExpensePayload,
): Promise<ActionResult> {
  return toActionResult(() => saveExpense(token, payload));
}

/** Load an event for a write that only people on the tab may make, and only until it's settled. */
async function requireEditableEvent(token: string) {
  const user = await requireSession();
  const detail = await getEventByToken(token);
  if (!detail) throw new ActionError("event_not_found");
  if (!canEditEvent(user.id, detail)) {
    throw new ActionError("not_on_tab");
  }
  if (detail.event.settled) throw new ActionError("tab_settled");
  return detail;
}

/**
 * Check a payload against its event and normalize it: the expense's columns,
 * plus what `insertLineItemsAndShares` needs.
 */
async function prepareExpense(detail: EventDetail, submitted: ExpensePayload) {
  if (!SPLIT_MODES.includes(submitted.splitMode)) throw new Error("Invalid split mode");
  const participantIds = new Set(detail.participants.map((p) => p.id));
  if (!participantIds.has(submitted.payerId)) {
    throw new Error("Payer is not a participant of this event");
  }
  assertPayloadWithinLimits(submitted);
  const occurred = occurredColumns(submitted);
  const payload = withItemShares(submitted, participantIds);

  assertSafeCents(payload.totalCents, "Total");
  assertSafeCents(payload.taxCents, "Tax");
  assertSafeCents(payload.tipCents, "Tip");
  for (const item of payload.items) {
    assertSafeCents(item.amountCents, "Item amount");
  }

  const lineCents = payload.items.map((item) => item.amountCents);
  const itemized = payload.splitMode === "itemized";
  assertValidShares(payload.shares, {
    totalCents: payload.totalCents,
    lineCents,
    leftoverCents: itemized
      ? payload.totalCents -
        payload.taxCents -
        payload.tipCents -
        lineCents.reduce((a, b) => a + b, 0)
      : null,
  });
  const hasTotalShares = payload.shares.some((s) => s.itemIndex == null);
  if (itemized && hasTotalShares !== (payload.leftover === "shares")) {
    throw new Error("Leftover split does not match its shares");
  }
  assertShareQuantities(payload);

  const groupIds = new Set((await getGroupsForEvent(detail.event.id)).map((g) => g.id));

  return {
    columns: {
      payerId: payload.payerId,
      description: payload.description,
      taxCents: payload.taxCents,
      tipCents: payload.tipCents,
      totalCents: payload.totalCents,
      splitMode: payload.splitMode,
      ...occurred,
    },
    items: payload.items,
    shares: payload.shares,
    participantIds,
    groupIds,
  };
}

async function insertLineItemsAndShares(
  tx: Pick<typeof db, "insert">,
  expenseId: number,
  { items, shares, participantIds, groupIds }: Awaited<ReturnType<typeof prepareExpense>>,
) {
  const lineItemIds: number[] = [];
  for (const item of items) {
    const [row] = await tx
      .insert(lineItems)
      .values({
        expenseId,
        name: item.name,
        amountCents: item.amountCents,
        quantity: item.quantity ?? 0,
      })
      .returning();
    lineItemIds.push(row.id);
  }

  await insertExpenseShares(tx, expenseId, shares, lineItemIds, participantIds, groupIds);
}

async function saveExpense(token: string, payload: ExpensePayload) {
  const detail = await requireEditableEvent(token);
  const prepared = await prepareExpense(detail, payload);

  await db.transaction(async (tx) => {
    const [expense] = await tx
      .insert(expenses)
      .values({ eventId: detail.event.id, ...prepared.columns })
      .returning();
    await insertLineItemsAndShares(tx, expense.id, prepared);
    await touchEvent(detail.event.id, tx);
  });

  revalidatePath(`/e/${token}`);
}

export async function updateExpenseAction(
  token: string,
  expenseId: number,
  payload: ExpensePayload,
): Promise<ActionResult> {
  return toActionResult(() => updateExpense(token, expenseId, payload));
}

async function updateExpense(token: string, expenseId: number, payload: ExpensePayload) {
  const detail = await requireEditableEvent(token);
  const [existing] = await db
    .select()
    .from(expenses)
    .where(and(eq(expenses.id, expenseId), eq(expenses.eventId, detail.event.id)));
  if (!existing) throw new ActionError("expense_not_found");
  const prepared = await prepareExpense(detail, payload);

  await db.transaction(async (tx) => {
    await tx.update(expenses).set(prepared.columns).where(eq(expenses.id, expenseId));
    await tx.delete(expenseShares).where(eq(expenseShares.expenseId, expenseId));
    await tx.delete(lineItems).where(eq(lineItems.expenseId, expenseId));
    await insertLineItemsAndShares(tx, expenseId, prepared);
    await touchEvent(detail.event.id, tx);
  });

  revalidatePath(`/e/${token}`);
}

/** Read a receipt photo (`photo` in the form) into a draft. Nothing about the receipt is stored. */
export async function scanReceiptAction(
  token: string,
  formData: FormData,
): Promise<ActionResult<{ draft: ReceiptDraft }>> {
  return toActionResult(() => scanReceipt(token, formData));
}

async function scanReceipt(token: string, formData: FormData): Promise<{ draft: ReceiptDraft }> {
  const user = await requireSession();
  const detail = await requireEditableEvent(token);
  if (!receiptScanEnabled()) throw new ActionError("scan_unavailable");
  const photo = formData.get("photo");
  if (!(photo instanceof Blob) || photo.size > MAX_PHOTO_BYTES || !(await isJpeg(photo))) {
    throw new ActionError("scan_photo_invalid");
  }

  const scanId = await reserveScan(user.id);
  try {
    return { draft: toReceiptDraft(await readReceipt(photo), detail.event.currency) };
  } catch (err) {
    if (!(err instanceof ReceiptReadError)) throw err;
    // Azure never took the photo, so it doesn't use up anyone's scans.
    if (!err.accepted) await releaseScan(scanId);
    throw new ActionError(err.code);
  }
}

/** Checks the file's first bytes, since the type a client sends can say anything. */
async function isJpeg(file: Blob): Promise<boolean> {
  const start = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  return start[0] === 0xff && start[1] === 0xd8 && start[2] === 0xff;
}

export async function deleteExpenseAction(formData: FormData) {
  const user = await requireSession();
  const token = String(formData.get("token") ?? "");
  const expenseId = Number(formData.get("expenseId"));
  const detail = await getEventByToken(token);
  if (!detail) return;
  if (!canEditEvent(user.id, detail)) redirect(eventErrorPath(token, "delete", "not_on_tab"));
  if (detail.event.settled) redirect(eventErrorPath(token, "delete", "tab_settled"));
  if (Number.isFinite(expenseId)) {
    await db
      .delete(expenses)
      .where(and(eq(expenses.id, expenseId), eq(expenses.eventId, detail.event.id)));
    await touchEvent(detail.event.id);
    revalidatePath(`/e/${token}`);
  }
}

export async function deleteEventAction(token: string) {
  await requireSession();
  const detail = await getEventByToken(token);
  if (!detail) redirect("/");

  const viewer = await getSessionUser();
  if (viewer == null || detail.event.ownerId !== viewer.id) {
    redirect(eventErrorPath(token, "delete", "only_owner"));
  }

  await db.transaction(async (tx) => {
    // Expenses and payments block deleting the participants they name, so they go first.
    await tx.delete(expenses).where(eq(expenses.eventId, detail.event.id));
    await tx.delete(payments).where(eq(payments.eventId, detail.event.id));
    await tx.delete(participants).where(eq(participants.eventId, detail.event.id));
    await tx.delete(events).where(eq(events.id, detail.event.id));
  });
  revalidatePath("/");
  revalidatePath("/tabs");
  redirect("/tabs");
}

/**
 * Owner-only: save the tab's name, description, date, currency, and
 * simplified-payments setting from `/e/[token]/settings`. Reads only those
 * fields; anything else in the form (the disabled planned settings, a forged
 * owner or token) is ignored. A currency with different decimals is refused
 * once the tab has money, and any other currency once it's settled, both checked
 * in the same statement as the write so a concurrent change can't slip past.
 */
export async function updateEventSettingsAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const settingsPath = `/e/${token}/settings`;
  const user = await requireSession(settingsPath);
  const detail = await getEventByToken(token);
  if (!detail) redirect("/");

  if (detail.event.ownerId !== user.id) {
    redirect(eventErrorPath(token, "settings", "only_owner_can_change_settings"));
  }

  const name = String(formData.get("name") ?? "").trim();
  if (!name || name.length > MAX_NAME_LEN) redirect(`${settingsPath}?error=name`);

  const dates = parseEventDates(
    String(formData.get("startsOn") ?? ""),
    String(formData.get("endsOn") ?? ""),
  );
  if (!dates.ok) redirect(`${settingsPath}?error=dates`);

  const currency = String(formData.get("currency") ?? "");
  if (!isCurrencyCode(currency)) redirect(`${settingsPath}?error=currency`);

  const description = parseEventDescription(String(formData.get("description") ?? ""));
  if (!description.ok) redirect(`${settingsPath}?error=description`);

  const currencyChange = currency !== detail.event.currency;
  const decimalsChange = currencyDecimals(currency) !== currencyDecimals(detail.event.currency);

  const saved = await db
    .update(events)
    .set({
      name,
      startsOn: dates.startsOn,
      endsOn: dates.endsOn,
      currency,
      description: description.description,
      simplifyDebts: formData.get("simplifyDebts") != null,
      // Even with nothing else changed: saving is how a warned owner keeps a tab open.
      lastActivityAt: new Date(),
    })
    .where(
      and(
        eq(events.id, detail.event.id),
        currencyChange ? eq(events.settled, false) : undefined,
        decimalsChange ? not(hasMoneySql(detail.event.id)) : undefined,
      ),
    )
    .returning({ id: events.id });
  if (saved.length === 0) {
    const settled = detail.event.settled || !decimalsChange;
    redirect(`${settingsPath}?error=${settled ? "currency_settled" : "currency_decimals"}`);
  }

  revalidatePath(`/e/${token}`);
  revalidatePath(settingsPath);
  revalidatePath("/tabs");
  redirect(`/e/${token}`);
}

/**
 * Owner-only: hand the tab to the account linked to `participantId`, from the
 * settings page's Owner control. Takes effect at once; the previous owner
 * stays a participant. The client sends a participant id, never a user id, so
 * the new owner is the account linked to that participant on this tab.
 */
export async function transferOwnershipAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const user = await requireSession(`/e/${token}/settings`);
  const detail = await getEventByToken(token);
  if (!detail) redirect("/");

  if (detail.event.ownerId !== user.id) {
    redirect(eventErrorPath(token, "settings", "only_owner_can_change_settings"));
  }

  const participantId = Number(formData.get("participantId"));
  const chosen = detail.participants.find((p) => p.id === participantId);
  if (!chosen) redirect(eventErrorPath(token, "settings", "participant_not_found"));
  // Handing the tab to yourself changes nothing.
  if (chosen.userId === user.id) redirect(`/e/${token}`);
  if (!isTransferCandidate(chosen, user.id)) {
    redirect(eventErrorPath(token, "settings", "owner_transfer_needs_account"));
  }

  // The ownerId guard keeps a concurrent transfer from being overwritten.
  const moved = await db
    .update(events)
    .set({ ownerId: chosen.userId, lastActivityAt: new Date() })
    .where(and(eq(events.id, detail.event.id), eq(events.ownerId, user.id)))
    .returning({ id: events.id });
  if (moved.length === 0) {
    redirect(eventErrorPath(token, "settings", "only_owner_can_change_settings"));
  }

  revalidatePath(`/e/${token}`);
  revalidatePath(`/e/${token}/settings`);
  revalidatePath("/tabs");
  redirect(`/e/${token}`);
}

/**
 * Owner-only: give the tab a new share link. The old one stops working for
 * everyone at once. It moves no money, so a settled tab allows it too.
 */
export async function regenerateShareLinkAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const user = await requireSession(`/e/${token}/settings`);
  const detail = await getEventByToken(token);
  if (!detail) redirect("/");

  if (detail.event.ownerId !== user.id) {
    redirect(eventErrorPath(token, "settings", "only_owner_can_change_settings"));
  }

  const newToken = newShareToken();
  // The guards keep a concurrent transfer or a second regenerate from being overwritten.
  const replaced = await db
    .update(events)
    .set({ shareToken: newToken, lastActivityAt: new Date() })
    .where(
      and(
        eq(events.id, detail.event.id),
        eq(events.ownerId, user.id),
        eq(events.shareToken, token),
      ),
    )
    .returning({ id: events.id });
  // The link this request came from may be dead by now, so don't go back to it.
  if (replaced.length === 0) redirect("/tabs");

  for (const link of [token, newToken]) {
    revalidatePath(`/e/${link}`);
    revalidatePath(`/e/${link}/settings`);
  }
  revalidatePath("/tabs");
  redirect(`/e/${newToken}/settings?regenerated=1`);
}

/**
 * Tell everyone with a suggested transfer that the tab is ready. The flag is
 * already saved and a retry would do nothing, so a failure here is only logged.
 */
async function notifyTabReady(detail: EventDetail, actorUserId: number) {
  try {
    const { event, participants: people } = detail;
    const [expenseRows, eventGroups, paymentRows] = await Promise.all([
      getExpenses(event.id),
      getGroupsForEvent(event.id),
      getPaymentsForEvent(event.id),
    ]);
    const transfers = tabTransfers({
      simplify: event.simplifyDebts,
      participants: people.map((p) => ({ id: p.id, name: p.userDisplayName ?? p.name })),
      expenses: toLedgerExpenses(expenseRows),
      groupMemberLookup: groupMemberLookupFor(eventGroups),
      payments: paymentRows,
    });
    await notify(
      tabReadyRecipients({ transfers, participants: people, actorUserId }).map(
        (recipientUserId) => ({
          type: "tab_ready" as const,
          recipientUserId,
          actorUserId,
          eventId: event.id,
        }),
      ),
    );
  } catch (err) {
    console.error("[notify] tab ready failed", err);
  }
}

/**
 * Owner-only: move the tab to draft or mark it ready to settle up. The form
 * sends the wanted state, so a stale page or a double submit changes nothing.
 * A settled tab is never a draft.
 */
export async function setDraftAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const user = await requireSession(`/e/${token}`);
  const detail = await getEventByToken(token);
  if (!detail) redirect("/");

  if (detail.event.ownerId !== user.id) {
    redirect(eventErrorPath(token, "settings", "only_owner_can_change_settings"));
  }
  const wanted = formData.get("draft");
  if (wanted !== "true" && wanted !== "false") return;
  const draft = wanted === "true";

  const changed = await db
    .update(events)
    .set({ draft, lastActivityAt: new Date() })
    .where(
      and(
        eq(events.id, detail.event.id),
        eq(events.ownerId, user.id),
        eq(events.draft, !draft),
        eq(events.settled, false),
      ),
    )
    .returning({ id: events.id });
  if (changed.length > 0) {
    if (draft) await markTabReadyNotificationsRead(detail.event.id);
    else await notifyTabReady(detail, user.id);
  }

  revalidatePath(`/e/${token}`);
  revalidatePath("/tabs");
}

/** The person invited joins the tab as the participant they were added as. */
export async function acceptInviteAction(formData: FormData) {
  const { user, token, eventId, participantId } = await requireInvitation(formData);
  try {
    await acceptInvitation(eventId, participantId, user.id);
  } catch (e) {
    if (!(e instanceof ParticipantError)) throw e;
    redirect(eventErrorPath(token, "invite", e.code));
  }
  revalidatePath(`/e/${token}`);
  revalidatePath("/tabs");
}

/** The person invited turns the tab down, which leaves a guest. */
export async function declineInviteAction(formData: FormData) {
  const { user, token, eventId, participantId } = await requireInvitation(formData);
  await declineInvitation(eventId, participantId, user);
  revalidatePath(`/e/${token}`);
  revalidatePath("/tabs");
}

/**
 * The invitation a form names, not yet checked to be the signed-in user's.
 * Answering doesn't need `canEditEvent`, since an invitee isn't on the tab.
 */
async function requireInvitation(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const user = await requireSession(`/e/${token}`);
  const participantId = Number(formData.get("participantId"));
  const detail = await getEventByToken(token);
  if (!detail || !Number.isInteger(participantId)) redirect("/");
  return { user, token, eventId: detail.event.id, participantId };
}

/**
 * Owner-only: mark the tab settled, which locks it, or reopen it. The form
 * sends the wanted state, so a stale page or a double submit changes nothing.
 */
export async function setSettledAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const settingsPath = `/e/${token}/settings`;
  const user = await requireSession(settingsPath);
  const detail = await getEventByToken(token);
  if (!detail) redirect("/");

  if (detail.event.ownerId !== user.id) {
    redirect(eventErrorPath(token, "settings", "only_owner_can_change_settings"));
  }
  const wanted = formData.get("settled");
  if (wanted !== "true" && wanted !== "false") return;

  const owned = eq(events.ownerId, user.id);
  if (wanted === "true") {
    await settleEvent(detail.event.id, owned);
  } else {
    await db
      .update(events)
      .set({ settled: false, lastActivityAt: new Date() })
      .where(and(eq(events.id, detail.event.id), owned, eq(events.settled, true)));
  }

  revalidatePath(`/e/${token}`);
  revalidatePath(settingsPath);
  revalidatePath("/tabs");
  redirect(`/e/${token}`);
}

/**
 * A signed-in user asks to claim a bare-name guest as themselves. They get one
 * pending claim per event; a denied claim frees them to ask for someone else.
 */
export async function requestClaimAction(formData: FormData) {
  const user = await requireSession();
  const token = String(formData.get("token") ?? "");
  const participantId = Number(formData.get("participantId"));
  const detail = await getEventByToken(token);
  if (!detail || !Number.isFinite(participantId)) redirect("/");

  const participant = detail.participants.find((p) => p.id === participantId);
  if (!participant || participantState(participant) !== "guest") {
    redirect(eventErrorPath(token, "claim", "cannot_claim"));
  }
  if (await findLinkedParticipant(detail.event.id, user.id)) {
    redirect(eventErrorPath(token, "claim", "already_participate"));
  }

  const pending = await db.transaction(async (tx) => {
    // Serialize this user's requests so two tabs can't each claim someone.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, user.id)).for("no key update");
    const [pending] = await tx
      .select({ participantId: participantClaims.participantId })
      .from(participantClaims)
      .innerJoin(participants, eq(participantClaims.participantId, participants.id))
      .where(
        and(
          eq(participants.eventId, detail.event.id),
          // A claim on someone linked to another account since can't succeed.
          isNull(participants.userId),
          eq(participantClaims.requesterUserId, user.id),
          eq(participantClaims.status, "pending"),
        ),
      );
    if (pending) return { participantId: pending.participantId, claimId: null };
    const [claim] = await tx
      .insert(participantClaims)
      .values({ participantId, requesterUserId: user.id })
      .returning({ id: participantClaims.id });
    await touchEvent(detail.event.id, tx);
    return { participantId, claimId: claim.id };
  });
  // Asking again for the same person is a harmless repeat.
  if (pending.participantId !== participantId) {
    redirect(eventErrorPath(token, "claim", "claim_pending"));
  }
  if (pending.claimId != null) {
    const ownerId = await getEventOwnerId(detail.event.id);
    if (ownerId != null) {
      await notify([
        {
          type: "claim_requested",
          recipientUserId: ownerId,
          actorUserId: user.id,
          eventId: detail.event.id,
          claimId: pending.claimId,
        },
      ]);
    }
  }
  revalidatePath(`/e/${token}`);
}

/** Owner approves a pending claim, linking the requester's account. */
export async function decideClaimAction(formData: FormData) {
  const user = await requireSession();
  const token = String(formData.get("token") ?? "");
  const claimId = Number(formData.get("claimId"));
  const decision = String(formData.get("decision") ?? "");
  const detail = await getEventByToken(token);
  if (!detail || !Number.isFinite(claimId)) redirect("/");

  const ownerId = await getEventOwnerId(detail.event.id);
  if (ownerId !== user.id) {
    redirect(eventErrorPath(token, "claim", "only_owner_can_decide_claims"));
  }

  const [claim] = await db
    .select({
      id: participantClaims.id,
      participantId: participantClaims.participantId,
      requesterUserId: participantClaims.requesterUserId,
    })
    .from(participantClaims)
    .innerJoin(participants, eq(participantClaims.participantId, participants.id))
    .where(
      and(
        eq(participantClaims.id, claimId),
        eq(participantClaims.status, "pending"),
        eq(participants.eventId, detail.event.id),
      ),
    );
  if (!claim) redirect(`/e/${token}`);

  if (decision === "approve") {
    try {
      // Linking and approving land together or not at all.
      await db.transaction(async (tx) => {
        await linkClaimedGuest(claim.participantId, claim.requesterUserId, tx);
        await tx
          .update(participantClaims)
          .set({ status: "approved", decidedAt: new Date() })
          .where(eq(participantClaims.id, claimId));
      });
    } catch (e) {
      if (!(e instanceof ParticipantError)) throw e;
      redirect(eventErrorPath(token, "claim", e.code));
    }
  } else if (decision === "deny") {
    await db
      .update(participantClaims)
      .set({ status: "denied", decidedAt: new Date() })
      .where(eq(participantClaims.id, claimId));
    // Approving already restarted the clock, by linking the account.
    await touchEvent(detail.event.id);
  }
  if (decision === "approve" || decision === "deny") {
    await notify([
      {
        type: decision === "approve" ? "claim_approved" : "claim_denied",
        recipientUserId: claim.requesterUserId,
        actorUserId: user.id,
        eventId: detail.event.id,
        claimId: claim.id,
      },
    ]);
    await markClaimNotificationsRead(claim.id);
  }
  revalidatePath(`/e/${token}`);
}

/**
 * Load an event by share token and validate a set of member ids against its
 * participants. Only people on the tab may write groups. Throws on any problem.
 */
async function requireEventForGroup(token: string, memberIds: number[]) {
  const detail = await requireEditableEvent(token);
  const validIds = new Set(detail.participants.map((p) => p.id));
  const members = [...new Set(memberIds)].filter((id) => validIds.has(id));
  if (members.length === 0) throw new Error("A group needs at least one member");
  return { detail, members };
}

export async function createGroupAction(
  token: string,
  name: string,
  memberIds: number[],
): Promise<ActionResult<{ id: number }, GroupErrorCode>> {
  return toActionResult(() => createGroup(token, name, memberIds));
}

async function createGroup(token: string, name: string, memberIds: number[]) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Group name is required");
  const { detail, members } = await requireEventForGroup(token, memberIds);

  const group = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(groups)
      .values({ eventId: detail.event.id, name: trimmed })
      .returning();
    await tx
      .insert(participantGroup)
      .values(members.map((participantId) => ({ groupId: created.id, participantId })));
    await touchEvent(detail.event.id, tx);
    return created;
  });

  revalidatePath(`/e/${token}`);
  return { id: group.id };
}

export async function updateGroupAction(
  token: string,
  groupId: number,
  name: string,
  memberIds: number[],
): Promise<ActionResult<object, GroupErrorCode>> {
  return toActionResult(() => updateGroup(token, groupId, name, memberIds));
}

async function updateGroup(token: string, groupId: number, name: string, memberIds: number[]) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Group name is required");
  const { detail, members } = await requireEventForGroup(token, memberIds);

  // The group must belong to this event, not just any event.
  const [group] = await db.select().from(groups).where(eq(groups.id, groupId));
  if (!group || group.eventId !== detail.event.id) throw new ActionError("group_not_found");

  await db.transaction(async (tx) => {
    await tx.update(groups).set({ name: trimmed }).where(eq(groups.id, groupId));
    await tx.delete(participantGroup).where(eq(participantGroup.groupId, groupId));
    await tx
      .insert(participantGroup)
      .values(members.map((participantId) => ({ groupId, participantId })));
    await touchEvent(detail.event.id, tx);
  });

  revalidatePath(`/e/${token}`);
}

export async function deleteGroupAction(
  token: string,
  groupId: number,
): Promise<ActionResult<object, GroupErrorCode>> {
  return toActionResult(() => deleteGroup(token, groupId));
}

async function deleteGroup(token: string, groupId: number) {
  const detail = await requireEditableEvent(token);

  const [group] = await db.select().from(groups).where(eq(groups.id, groupId));
  if (!group || group.eventId !== detail.event.id) throw new ActionError("group_not_found");

  // `expenseShares.groupId` is set-null on delete, so removing a group that a
  // receipt still splits by would silently drop that receipt's shares from the
  // balances. Block it and make the user reassign first.
  const [inUse] = await db
    .select({ id: expenseShares.id })
    .from(expenseShares)
    .where(eq(expenseShares.groupId, groupId))
    .limit(1);
  if (inUse) {
    throw new ActionError("group_in_use");
  }

  await db.delete(groups).where(eq(groups.id, groupId));
  await touchEvent(detail.event.id);
  revalidatePath(`/e/${token}`);
}

const MAX_PAYMENT_NOTE_LEN = 200;

export interface PaymentInput {
  /** Defaults to the viewer's linked participant. The owner may pick another sender. */
  fromParticipantId?: number;
  toParticipantId: number;
  amountCents: number;
  note?: string | null;
}

/**
 * Load what payment authorization needs for (session user, event). Who may
 * write which payment is decided by `payments-access.ts`; the client's choice
 * of sender is checked there, never trusted.
 */
async function requirePaymentContext(token: string) {
  const user = await requireSession(`/e/${token}`);
  const detail = await getEventByToken(token);
  if (!detail) throw new ActionError("event_not_found");
  const ctx: PaymentAccessContext = {
    viewerUserId: user.id,
    ownerUserId: detail.event.ownerId,
    participants: detail.participants.map((p) => ({ id: p.id, userId: p.userId })),
  };
  return { user, detail, ctx };
}

function normalizePaymentNote(note: string | null | undefined): string | null {
  if (note == null) return null;
  const trimmed = String(note).trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_PAYMENT_NOTE_LEN) {
    throw new Error("Payment note is too long");
  }
  return trimmed;
}

function assertPositiveCents(value: number, label: string) {
  // The editor blocks anything but a positive whole number; only the cap is reachable.
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive whole number of cents`);
  }
  if (value > MAX_AMOUNT_CENTS) throw new ActionError("payment_amount_out_of_range");
}

function assertRecipient(ctx: PaymentAccessContext, fromId: number, toId: number) {
  if (!ctx.participants.some((p) => p.id === toId)) {
    throw new Error("Recipient is not a participant of this event");
  }
  if (toId === fromId) {
    throw new Error("You can't record a payment to yourself");
  }
}

export async function createPaymentAction(
  token: string,
  input: PaymentInput,
): Promise<ActionResult> {
  return toActionResult(() => createPayment(token, input));
}

async function createPayment(token: string, input: PaymentInput) {
  const { user, detail, ctx } = await requirePaymentContext(token);

  let fromId = input.fromParticipantId;
  if (fromId == null) {
    const linked = ctx.participants.find((p) => p.userId === user.id);
    if (!linked) throw new ActionError("payment_needs_claim");
    fromId = linked.id;
  } else if (!ctx.participants.some((p) => p.id === fromId)) {
    throw new Error("Sender is not a participant of this event");
  }

  assertRecipient(ctx, fromId, input.toParticipantId);
  if (!canRecordPayment(ctx, fromId, input.toParticipantId)) {
    if (recordableSenders(ctx).length === 0) throw new ActionError("payment_needs_claim");
    throw new ActionError("payment_cannot_record");
  }
  if (detail.event.settled) throw new ActionError("tab_settled");
  if (detail.event.draft) throw new ActionError("payment_tab_draft");
  assertPositiveCents(input.amountCents, "Amount");
  const note = normalizePaymentNote(input.note);

  const [payment] = await db
    .insert(payments)
    .values({
      eventId: detail.event.id,
      fromParticipantId: fromId,
      toParticipantId: input.toParticipantId,
      amountCents: input.amountCents,
      note,
      recordedByUserId: user.id,
    })
    .returning({ id: payments.id });
  await touchEvent(detail.event.id);

  const userIdOf = (id: number) => ctx.participants.find((p) => p.id === id)?.userId ?? null;
  await notify(
    paymentRecipients({
      fromUserId: userIdOf(fromId),
      toUserId: userIdOf(input.toParticipantId),
      actorUserId: user.id,
    }).map((recipientUserId) => ({
      type: "payment_recorded" as const,
      recipientUserId,
      actorUserId: user.id,
      eventId: detail.event.id,
      paymentId: payment.id,
    })),
  );

  revalidatePath(`/e/${token}`);
}

export interface PaymentUpdateInput {
  amountCents?: number;
  note?: string | null;
  toParticipantId?: number;
}

export async function updatePaymentAction(
  token: string,
  paymentId: number,
  input: PaymentUpdateInput,
): Promise<ActionResult> {
  return toActionResult(() => updatePayment(token, paymentId, input));
}

async function updatePayment(token: string, paymentId: number, input: PaymentUpdateInput) {
  const { detail, ctx } = await requirePaymentContext(token);
  const [row] = await db.select().from(payments).where(eq(payments.id, paymentId));
  if (!row || row.eventId !== detail.event.id) throw new ActionError("payment_not_found");
  if (!canModifyPayment(ctx, row)) {
    throw new ActionError("payment_cannot_edit");
  }
  if (detail.event.settled) throw new ActionError("tab_settled");

  const patch: Partial<typeof payments.$inferInsert> = {};
  if (input.amountCents != null) {
    assertPositiveCents(input.amountCents, "Amount");
    patch.amountCents = input.amountCents;
  }
  if (input.toParticipantId != null) {
    assertRecipient(ctx, row.fromParticipantId, input.toParticipantId);
    if (!canModifyPayment(ctx, row, { toParticipantId: input.toParticipantId })) {
      throw new ActionError("payment_cannot_send");
    }
    patch.toParticipantId = input.toParticipantId;
  }
  if (input.note !== undefined) {
    patch.note = normalizePaymentNote(input.note);
  }
  if (Object.keys(patch).length === 0) return;

  await db.update(payments).set(patch).where(eq(payments.id, paymentId));
  await touchEvent(detail.event.id);
  revalidatePath(`/e/${token}`);
}

export async function deletePaymentAction(token: string, paymentId: number): Promise<ActionResult> {
  return toActionResult(() => deletePayment(token, paymentId));
}

async function deletePayment(token: string, paymentId: number) {
  const { detail, ctx } = await requirePaymentContext(token);
  const [row] = await db.select().from(payments).where(eq(payments.id, paymentId));
  if (!row || row.eventId !== detail.event.id) throw new ActionError("payment_not_found");
  if (!canModifyPayment(ctx, row)) {
    throw new ActionError("payment_cannot_delete");
  }
  if (detail.event.settled) throw new ActionError("tab_settled");
  await db.delete(payments).where(eq(payments.id, paymentId));
  await touchEvent(detail.event.id);
  revalidatePath(`/e/${token}`);
}
