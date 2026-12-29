/**
 * Rejections a person can run into through the UI. Next.js replaces the message
 * of an error thrown by a server action in production, so these actions return
 * a stable code instead, and the display text lives in `content/en/`. Anything
 * else (tampered payloads, bugs) still throws.
 */
import { account } from "@/content/en/account";
import { common } from "@/content/en/common";
import { expense } from "@/content/en/expense";
import { payment } from "@/content/en/payment";
import { fill, type TemplateValue } from "@/content/format";
import { formatCents } from "./format";

/** Largest amount a single money field accepts, in minor units. */
export const MAX_AMOUNT_CENTS = 100_000_000;

/** Longest text and most lines a save accepts; a scanned draft is cut to fit. */
export const MAX_NAME_LEN = 100;
export const MAX_DESCRIPTION_LEN = 200;
export const MAX_LINE_ITEMS = 200;

const MESSAGES = {
  event_not_found: common.errors.eventNotFound,
  not_on_tab: common.errors.notOnTab,
  tab_settled: common.errors.tabSettled,
  expense_not_found: expense.editor.errors.notFound,
  expense_amount_out_of_range: expense.editor.errors.amountOutOfRange,
  description_too_long: expense.editor.errors.descriptionTooLong,
  too_many_items: expense.editor.errors.tooManyItems,
  item_name_too_long: expense.editor.errors.itemNameTooLong,
  editor_outdated: expense.editor.errors.outdated,
  items_required: expense.editor.errors.itemsRequired,
  units_exceed_quantity: expense.editor.errors.unitsExceedQuantity,
  split_group_not_found: expense.editor.errors.splitGroupNotFound,
  group_not_found: expense.groups.errors.notFound,
  group_in_use: expense.groups.errors.inUse,
  scan_photo_invalid: expense.scan.errors.photoInvalid,
  scan_daily_limit: expense.scan.errors.dailyLimit,
  scan_monthly_limit: expense.scan.errors.monthlyLimit,
  scan_busy: expense.scan.errors.busy,
  scan_unavailable: expense.scan.errors.unavailable,
  picture_type: account.picture.errors.type,
  picture_too_large: account.picture.errors.tooLarge,
  picture_unreadable: account.picture.errors.unreadable,
  picture_unavailable: account.picture.errors.unavailable,
  payment_not_found: payment.errors.notFound,
  payment_amount_out_of_range: payment.errors.amountOutOfRange,
  payment_needs_claim: payment.needsClaim,
  payment_cannot_record: payment.errors.cannotRecord,
  payment_cannot_edit: payment.errors.cannotEdit,
  payment_cannot_delete: payment.errors.cannotDelete,
  payment_cannot_send: payment.errors.cannotSend,
  payment_tab_draft: payment.errors.tabDraft,
} as const;

export type ActionErrorCode = keyof typeof MESSAGES;

export type GroupErrorCode =
  | "event_not_found"
  | "not_on_tab"
  | "tab_settled"
  | "group_not_found"
  | "group_in_use";

export type PictureErrorCode = Extract<ActionErrorCode, `picture_${string}`>;

/** What a message needs filled in that only the server knows. */
type ErrorValues = Record<string, TemplateValue>;

export type ActionResult<T extends object = object, C extends ActionErrorCode = ActionErrorCode> =
  | ({ ok: true } & T)
  | { ok: false; code: C; values?: ErrorValues };

export class ActionError extends Error {
  constructor(
    readonly code: ActionErrorCode,
    readonly values?: ErrorValues,
  ) {
    super(code);
    this.name = "ActionError";
  }
}

/**
 * Run an action body, turning an `ActionError` into a returned result. Every
 * other throw, including `redirect()`, passes through untouched.
 */
export async function toActionResult<
  T extends object = object,
  C extends ActionErrorCode = ActionErrorCode,
>(body: () => Promise<T | void>): Promise<ActionResult<T, C>> {
  try {
    return { ok: true, ...((await body()) as T) };
  } catch (e) {
    if (!(e instanceof ActionError)) throw e;
    return { ok: false, code: e.code as C, values: e.values };
  }
}

/** Display text for a code. Amount limits are shown in the tab's currency. */
export function actionErrorMessage(code: GroupErrorCode | PictureErrorCode): string;
export function actionErrorMessage(
  code: ActionErrorCode,
  currency: string,
  values?: ErrorValues,
): string;
export function actionErrorMessage(
  code: ActionErrorCode,
  currency?: string,
  values?: ErrorValues,
): string {
  if (!currency) return MESSAGES[code];
  return fill(MESSAGES[code], {
    zero: formatCents(0, currency),
    limit: formatCents(MAX_AMOUNT_CENTS, currency),
    ...values,
  });
}
