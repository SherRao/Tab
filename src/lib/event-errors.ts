/**
 * Query-string errors shown on /e/[token]. Producers must use these strings.
 * Display text lives in `content/en/event.ts`; the add/claim values double as
 * the URL wire format, so they stay the exact display strings for now.
 */
import { event } from "@/content/en/event";

const { errors } = event;

export const EVENT_ERRORS = {
  accountNotFound: errors.accountNotFound,
  accountAlreadyInEvent: errors.accountAlreadyInEvent,
  nameRequired: errors.nameRequired,
  invalidEmail: errors.invalidEmail,
  emailAlreadyInvited: errors.emailAlreadyInvited,
  participantNotFound: errors.participantNotFound,
  alreadyLinked: errors.alreadyLinked,
  alreadyParticipate: errors.alreadyParticipate,
  cannotClaim: errors.cannotClaim,
  onlyOwnerCanDecideClaims: errors.onlyOwnerCanDecideClaims,
};

export const DELETE_ERROR_ONLY_OWNER = "only_owner";
export const DELETE_ERRORS = {
  [DELETE_ERROR_ONLY_OWNER]: errors.deleteOnlyOwner,
};

const KNOWN_EVENT_ERRORS = new Set<string>(Object.values(EVENT_ERRORS));

export function resolveEventError(
  addError?: string,
  claimError?: string,
  deleteError?: string,
): string | undefined {
  const message = addError ?? claimError;
  if (message && KNOWN_EVENT_ERRORS.has(message)) return message;
  if (deleteError && Object.hasOwn(DELETE_ERRORS, deleteError)) {
    return DELETE_ERRORS[deleteError as keyof typeof DELETE_ERRORS];
  }
  return undefined;
}
